// P8 · Lock or unlock an item (WP-16 part 2, T-042a; API contract v1.2 §4 P8 and its build rules; §2.11).
//
//   PUT /api/v1/plans/{plan_id}/items/{item_id}/lock   {"base_version", "locked"}  →  PlanView (new version and diff)
//
// A lock changes no date or cost, so no rule runs: the new version copies its parent and changes only `locked` (both
// hospital items when the hospital is locked), plus the version fields of §2.11. Labels, warnings, `rendered` and the
// review state are kept (a lock alone is not a change). The diff names each item whose lock changed. A request for the
// state the item is already in answers 200 with the current version and writes nothing new. JSON-route idempotency
// (§2.5): the key is stored with its response in the same transaction as the version.

import type { RenderedPlan } from '../../core/contracts/types/rendered-plan.ts';
import { TIME_ZONE } from '../../core/render/render.ts';
import type { HandlerContext } from './context.ts';
import { ApiError, canonicalJson, isoAt, jsonResponse, parseObject, readBody, sha256Text, unknownFields, type FieldError, type ResponseContext } from './http.ts';
import type { IdempotencyRecord, PlanSessionRecord, VersionRecord } from './store.ts';
import { carryUserMarks, planDiff, type MovedBy } from './diff.ts';
import type { OptionSets } from '../../core/contracts/types/option-sets.ts';
import { addItem, costAndRules, moveItemDate, picksOf, removeItem, renderUserVersion, type EditRefusal } from '../planner/user-edit.ts';
import { NOT_EDITABLE, planSessionView, planView } from './views.ts';

const ITEM_ID = /^it_[A-Z]_[a-z0-9_]+$/;
const MINUTE_MS = 60_000;
const KEY_TTL_MS = 86_400_000; // §2.5: keys kept 24 h

type Item = RenderedPlan['options'][number]['items'][number];

/** Item types a user may lock (API §4 P8). TELECONSULT is the hospital's, like HOSPITAL_CONSULT. */
export const LOCKABLE_TYPES: readonly Item['type'][] = Object.freeze(['HOSPITAL_TREATMENT', 'FLIGHT', 'GROUND_TRAVEL', 'ACCOMMODATION', 'TRANSFER', 'INTERPRETER', 'CARE_SERVICE', 'EQUIPMENT']);

/** A body member that must be a whole version number (≥ 1). */
export function versionField(body: Record<string, unknown>, name: string, fields: FieldError[]): number {
  const v = body[name];
  if (v === undefined) fields.push({ path: `/${name}`, reason: 'REQUIRED' });
  else if (typeof v !== 'number' || !Number.isSafeInteger(v)) fields.push({ path: `/${name}`, reason: 'TYPE' });
  else if (v < 1) fields.push({ path: `/${name}`, reason: 'RANGE' });
  return v as number;
}

/** §2.5: the stored response of a JSON route for the same key and body; another body is 422. */
export function replayJson(k: IdempotencyRecord, requestHash: string, ctx: ResponseContext): Response {
  if (k.request_hash !== requestHash) throw new ApiError('IDEMPOTENCY_KEY_REUSED');
  return jsonResponse(k.response_status ?? 200, k.response_ref, ctx);
}

/**
 * The checks every change shares after access (API §4 P7–P11): read-only, C8, base_version, the one-run lock. `undo`:
 * P11 may undo a NOTICE_ONLY or COORDINATOR_FALLBACK version that P10 recomposed (API §4 P10: Undo returns to the plan).
 */
export async function editableChecks(hc: HandlerContext, p: { session: Awaited<ReturnType<HandlerContext['ownedSession']>>; base: number; undo?: boolean }): Promise<Awaited<ReturnType<HandlerContext['viewOf']>> & { current: VersionRecord }> {
  const view = await hc.viewOf(p.session);
  const { current } = view;
  if (view.sessionView.journey_id !== null) throw new ApiError('PLAN_READ_ONLY', { reason: 'JOURNEY_REQUESTED' });
  const recomposedNotice = p.undo === true && current?.diff?.cause.action === 'RECOMPOSE';
  if (current !== null && NOT_EDITABLE.includes(current.plan.outcome) && !recomposedNotice) throw new ApiError('PLAN_READ_ONLY', { reason: 'NOT_EDITABLE_OUTCOME' });
  if (p.session.consent_c8_at === null) throw new ApiError('CONSENT_REQUIRED', { consent: { type: 'C8', reason: 'MISSING' } });
  if (current === null || current.n !== p.base) throw new ApiError('VERSION_CONFLICT', current === null ? {} : { current_version: current.n });
  const active = await hc.deps.store.activeRun(p.session.id);
  if (active !== null) throw new ApiError('RUN_IN_PROGRESS', { run_id: active.id });
  return { ...view, current };
}

/** editableChecks plus the burst limit of P8, P9 and P11 (429 BURST). */
export async function editableCurrent(hc: HandlerContext, p: { session: Awaited<ReturnType<HandlerContext['ownedSession']>>; base: number; device: string; undo?: boolean }): Promise<Awaited<ReturnType<HandlerContext['viewOf']>> & { current: VersionRecord }> {
  const checked = await editableChecks(hc, p);
  const nowMs = hc.deps.now();
  const burst = await hc.deps.rates.take(`burst:${p.device}`, hc.config.burst_writes_per_minute, MINUTE_MS, nowMs);
  if (!burst.allowed) throw new ApiError('RATE_LIMITED', { limit: 'BURST', limit_value: hc.config.burst_writes_per_minute, retry_after_s: burst.retry_after_s });
  return checked;
}

/** P8. */
export async function lockItem(hc: HandlerContext, request: Request, url: URL, route: { plan: string; item: string }, device: string | null, ctx: ResponseContext): Promise<Response> {
  const key = hc.writeChecks(request);
  const body = parseObject(await readBody(request));
  const fields: FieldError[] = unknownFields(body, ['base_version', 'locked']);
  const base = versionField(body, 'base_version', fields);
  if (body['locked'] === undefined) fields.push({ path: '/locked', reason: 'REQUIRED' });
  else if (typeof body['locked'] !== 'boolean') fields.push({ path: '/locked', reason: 'TYPE' });
  if (fields.length > 0) throw new ApiError('VALIDATION_FAILED', { fields });
  const locked = body['locked'] as boolean;
  const session = await hc.ownedSession(route.plan, device);
  const scope = device as string;
  const keyRoute = `PUT ${url.pathname}`;
  const requestHash = sha256Text(canonicalJson(body));
  const existing = await hc.deps.store.getIdempotencyKey(scope, keyRoute, key, hc.nowIso());
  if (existing !== null) return replayJson(existing, requestHash, ctx);

  const { itinerary, current, sessionView } = await editableCurrent(hc, { session, base, device: scope });
  if (!ITEM_ID.test(route.item)) throw new ApiError('ITEM_NOT_FOUND');
  const option = current.plan.options.find((o) => o.items.some((it) => it.item_id === route.item));
  const item = option?.items.find((it) => it.item_id === route.item);
  if (option === undefined || item === undefined) throw new ApiError('ITEM_NOT_FOUND');
  if (!LOCKABLE_TYPES.includes(item.type)) throw new ApiError('EDIT_NOT_ALLOWED', { reason: 'NOT_LOCKABLE' });
  // Locking the hospital locks the option's hospital: the consult and the treatment (API §4 P8).
  const targets = item.type === 'HOSPITAL_TREATMENT' ? option.items.filter((it) => it.type === 'HOSPITAL_CONSULT' || it.type === 'HOSPITAL_TREATMENT') : [item];
  const nowMs = hc.deps.now();
  const at = isoAt(nowMs);
  const keyRecord = (response: Record<string, unknown>): IdempotencyRecord => ({ scope_hash: scope, route: keyRoute, key, request_hash: requestHash, response_status: 200, response_ref: response, run_id: null, created_at: at, expires_at: isoAt(nowMs + KEY_TTL_MS) });

  if (targets.every((t) => t.locked === locked)) {
    // Already in that state: 200 with the current version, no new version (API §4 P8).
    const response = planView(sessionView, current) as unknown as Record<string, unknown>;
    const claim = await hc.deps.store.claimIdempotencyKey(keyRecord(response));
    if (!claim.created) return replayJson(claim.existing, requestHash, ctx);
    return jsonResponse(200, response, ctx);
  }

  const n = current.n + 1;
  const plan = structuredClone(current.plan);
  const changed = new Set(targets.filter((t) => t.locked !== locked).map((t) => t.item_id));
  const planOption = plan.options.find((o) => o.option_id === option.option_id) as RenderedPlan['options'][number];
  for (const it of planOption.items) if (changed.has(it.item_id)) it.locked = locked;
  Object.assign(plan, { version: n, parent_version: current.n, created_at: at, created_by: 'USER', ai_trace_id: null, validation: { passed: true, attempts: 0, checks_run: [], failures: [] } });
  const diff = planDiff({ parent: current.plan, child: plan, cause: { action: 'SET_LOCK', via: 'UI', option_id: option.option_id, item_id: route.item, locked }, created_at: at, undoable: true });

  const version: VersionRecord = { id: hc.newId('ver'), itinerary_id: (itinerary as NonNullable<typeof itinerary>).id, n, parent_n: current.n, created_by: 'USER', diff, ai_trace_id: null, review_state: current.review_state, plan, working_set: current.working_set ?? null, created_at: at };
  const turns = sessionView.chat.turns_today;
  const response = planView(planSessionView({ session, current: version, activeRunId: null, chatTurnsToday: turns, chatTurnsLimit: hc.config.chat_turns_per_plan_per_day }), version) as unknown as Record<string, unknown>;
  const commit = await hc.deps.store.commitVersion({ version, idempotency: keyRecord(response) });
  if (!commit.created) {
    if ('existing' in commit) return replayJson(commit.existing, requestHash, ctx);
    throw new ApiError('VERSION_CONFLICT', commit.current_version === null ? {} : { current_version: commit.current_version });
  }
  return jsonResponse(200, response, ctx);
}

// ---------------------------------------------------------------------------------------------------------- P9
//
//   POST /api/v1/plans/{plan_id}/edits   {"base_version", "edit": {kind, item_id, ...}}  →  PlanView (new version)
//
// API v1.2 §4 P9: MOVE_ITEM_DATE, REMOVE_ITEM and ADD_ITEM on the version's working set, through the one user-edit
// engine the eval harness also runs (src/server/planner/user-edit.ts), so P9 and evals/lib/edit.ts can't drift.
// The API's own checks come first (§4 P9: movable keys, IN_THE_PAST); the engine's refusals map to §2.6; a rule BLOCK
// in USER_EDIT on any option refuses every kind (409 EDIT_BLOCKED, X-5); locks and earlier user edits are carried
// over; the diff comes from the one diff engine.

const MOVABLE_KEYS: readonly string[] = ['flight_out', 'ground_travel_out', 'stay_pre', 'stay_recovery', 'transfer', 'interpreter'];
const NOT_MOVABLE: Readonly<Record<string, string>> = {
  hospital_consult: 'HOSPITAL_DECIDES',
  hospital_treatment: 'HOSPITAL_DECIDES',
  followup: 'HOSPITAL_DECIDES',
  flight_return: 'SET_BY_CLEARANCE',
  ground_travel_return: 'SET_BY_CLEARANCE',
  visa: 'SET_BY_RULES',
  care_physio: 'CARE_FROM_DISCHARGE_PLAN',
  care_nursing: 'CARE_FROM_DISCHARGE_PLAN',
  package_fee: 'NO_DATES',
  contingency: 'NO_DATES',
  equipment: 'NO_DATES',
  stay_attendant_inpatient: 'HOSPITAL_DECIDES',
};

type Edit = { kind: 'MOVE_ITEM_DATE' | 'REMOVE_ITEM' | 'ADD_ITEM'; item_id: string; date_field?: 'start' | 'end'; new_date?: string; offset_days?: number; candidate_id?: string | null };

/** The closed `edit` member (API §4 P9): paths and reasons only. */
function checkEdit(edit: unknown, fields: FieldError[]): Edit | null {
  if (edit === undefined) {
    fields.push({ path: '/edit', reason: 'REQUIRED' });
    return null;
  }
  if (edit === null || typeof edit !== 'object' || Array.isArray(edit)) {
    fields.push({ path: '/edit', reason: 'TYPE' });
    return null;
  }
  const e = edit as Record<string, unknown>;
  const kind = e['kind'];
  const allowed = kind === 'MOVE_ITEM_DATE' ? ['kind', 'item_id', 'date_field', 'new_date', 'offset_days'] : kind === 'ADD_ITEM' ? ['kind', 'item_id', 'candidate_id'] : ['kind', 'item_id'];
  fields.push(...unknownFields(e, allowed, '/edit'));
  if (kind !== 'MOVE_ITEM_DATE' && kind !== 'REMOVE_ITEM' && kind !== 'ADD_ITEM') fields.push({ path: '/edit/kind', reason: kind === undefined ? 'REQUIRED' : 'ENUM' });
  if (typeof e['item_id'] !== 'string') fields.push({ path: '/edit/item_id', reason: e['item_id'] === undefined ? 'REQUIRED' : 'TYPE' });
  else if (!ITEM_ID.test(e['item_id'])) fields.push({ path: '/edit/item_id', reason: 'PATTERN' });
  if (kind === 'MOVE_ITEM_DATE') {
    if (e['date_field'] !== 'start' && e['date_field'] !== 'end') fields.push({ path: '/edit/date_field', reason: e['date_field'] === undefined ? 'REQUIRED' : 'ENUM' });
    const hasDate = e['new_date'] !== undefined;
    const hasOffset = e['offset_days'] !== undefined;
    if (hasDate === hasOffset) fields.push({ path: '/edit', reason: 'CONSTRAINT' }); // exactly one of new_date or offset_days
    if (hasDate && (typeof e['new_date'] !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(e['new_date']) || Number.isNaN(Date.parse(`${e['new_date']}T00:00:00Z`)))) fields.push({ path: '/edit/new_date', reason: 'FORMAT' });
    if (hasOffset && (typeof e['offset_days'] !== 'number' || !Number.isSafeInteger(e['offset_days']))) fields.push({ path: '/edit/offset_days', reason: 'TYPE' });
    else if (hasOffset && ((e['offset_days'] as number) < -60 || (e['offset_days'] as number) > 60)) fields.push({ path: '/edit/offset_days', reason: 'RANGE' });
  }
  if (kind === 'ADD_ITEM' && e['candidate_id'] !== undefined && e['candidate_id'] !== null && (typeof e['candidate_id'] !== 'string' || !/^[a-z]+_[A-Za-z0-9_]+$/.test(e['candidate_id']))) fields.push({ path: '/edit/candidate_id', reason: 'PATTERN' });
  return e as Edit;
}

/**
 * What ADD_ITEM puts items back from (contracts v1.5.2 §7.4; review X-6): the latest generator run for the plan, which
 * is the compose run (an AI version's option sets) or a P10 recompute (its working set's `generated`), and the latest
 * AI version's plan, whose rendered anchors say which item an added item's start follows.
 */
export async function addOrigin(hc: HandlerContext, itineraryId: string, from: number): Promise<{ os: OptionSets; plan: RenderedPlan } | null> {
  let os: OptionSets | null = null;
  for (let n = from; n >= 1; n--) {
    const v = await hc.deps.store.getVersion(itineraryId, n);
    const ws = v?.working_set;
    if (v === null || ws == null) continue;
    if (os === null && ws.generated !== undefined) os = ws.generated;
    if (v.created_by === 'AI') return { os: os ?? ws.optionSets, plan: v.plan };
  }
  return null;
}

/** P9. */
export async function editItem(hc: HandlerContext, request: Request, url: URL, route: { plan: string }, device: string | null, ctx: ResponseContext): Promise<Response> {
  const key = hc.writeChecks(request);
  const body = parseObject(await readBody(request));
  const fields: FieldError[] = unknownFields(body, ['base_version', 'edit']);
  const base = versionField(body, 'base_version', fields);
  const edit = checkEdit(body['edit'], fields);
  if (fields.length > 0 || edit === null) throw new ApiError('VALIDATION_FAILED', { fields });
  const session = await hc.ownedSession(route.plan, device);
  const scope = device as string;
  const keyRoute = `POST ${url.pathname}`;
  const requestHash = sha256Text(canonicalJson(body));
  const existing = await hc.deps.store.getIdempotencyKey(scope, keyRoute, key, hc.nowIso());
  if (existing !== null) return replayJson(existing, requestHash, ctx);

  const { itinerary, current, sessionView } = await editableCurrent(hc, { session, base, device: scope });
  const ws = current.working_set;
  if (ws == null || itinerary === null) throw new ApiError('PLAN_READ_ONLY', { reason: 'NOT_EDITABLE_OUTCOME' });
  const letter = edit.item_id.slice(3, 4);
  const optionId = `opt_${letter}`;
  const optionIndex = current.plan.options.findIndex((o) => o.option_id === optionId);
  const item = current.plan.options[optionIndex]?.items.find((it) => it.item_id === edit.item_id);
  const clock = hc.nowIso();
  // The request the version answers (P10 may have changed it since P1; T-042c).
  const answers = current.plan.inputs_snapshot;
  const common = { plan: current.plan, os: ws.optionSets, comp: ws.composition, cs: ws.candidateSet, request: answers, config: hc.config.pipeline, clock };

  let result: ReturnType<typeof moveItemDate>;
  if (edit.kind === 'ADD_ITEM') {
    if (optionIndex < 0) throw new ApiError('EDIT_NOT_ALLOWED', { reason: 'NOT_IN_OPTION' });
    const origin = await addOrigin(hc, itinerary.id, current.n);
    const originItem = origin?.os.option_sets.find((o) => o.option_set_id === optionId)?.items.find((it) => it.item_id === edit.item_id);
    if (origin === null || originItem === undefined) throw new ApiError('EDIT_NOT_ALLOWED', { reason: 'NOT_IN_OPTION' });
    result = addItem({ ...common, step: { kind: 'action', action: 'ADD_ITEM', option: optionId, item_key: originItem.item_key, item_id: edit.item_id, ...(edit.candidate_id == null ? {} : { candidate_id: edit.candidate_id }) }, origin });
  } else {
    if (item === undefined) throw new ApiError('ITEM_NOT_FOUND');
    if (edit.kind === 'MOVE_ITEM_DATE') {
      if (item.locked) throw new ApiError('ITEM_LOCKED');
      if (!MOVABLE_KEYS.includes(item.item_key)) throw new ApiError('EDIT_NOT_ALLOWED', { reason: NOT_MOVABLE[item.item_key] ?? 'FIELD_NOT_CHANGEABLE' });
      result = moveItemDate({ ...common, step: { kind: 'action', action: 'MOVE_ITEM_DATE', option: optionId, item_key: item.item_key as never, item_id: edit.item_id, date_field: edit.date_field, ...(edit.new_date !== undefined ? { new_date: edit.new_date } : { offset_days: edit.offset_days }) } as Parameters<typeof moveItemDate>[0]['step'] });
    } else {
      result = removeItem({ ...common, step: { kind: 'action', action: 'REMOVE_ITEM', option: optionId, item_key: item.item_key, item_id: edit.item_id } });
    }
  }
  if (result.refusal !== null) throw refusalOf(result.refusal);
  const plan = result.plan;
  // §4 P9: no resulting date before today, the API's own check, so before the rules (review N-3). Today is the hub's
  // date (both hubs are in India: the plan's time zone, Asia/Kolkata), not UTC's; ISO dates compare as strings.
  const today = hubDate(clock);
  if (edit.kind === 'MOVE_ITEM_DATE' && plan.options[optionIndex]?.items.some((it) => result.moved_item_ids.includes(it.item_id) && it.dates.start !== null && it.dates.start < today)) throw new ApiError('EDIT_NOT_ALLOWED', { reason: 'IN_THE_PAST' });
  // X-5: a rule BLOCK in USER_EDIT on any option refuses every kind (the engine checks it for REMOVE and ADD only).
  const check = costAndRules({ os: result.optionSets, cs: ws.candidateSet, request: answers, picks: picksOf(result.optionSets, result.composition), config: hc.config.pipeline, computedAt: clock, context: 'USER_EDIT' });
  if (check.runs.some((r) => r.blocked.length > 0)) throw new ApiError('EDIT_BLOCKED');
  carryUserMarks(current.plan, plan, new Map(result.moved_item_ids.map((id) => [id, 'USER' as const])));
  Object.assign(plan, { ai_trace_id: null, validation: { passed: true, attempts: 0, checks_run: [], failures: [] } });
  const moved = new Map<string, MovedBy>(result.moved_item_ids.map((id) => [id, id === edit.item_id ? 'DIRECT' : 'ANCHOR']));
  const cause =
    edit.kind === 'MOVE_ITEM_DATE'
      ? { action: 'MOVE_ITEM_DATE', via: 'UI', option_id: optionId, item_id: edit.item_id, date_field: edit.date_field, new_date: edit.new_date ?? null, offset_days: edit.offset_days ?? null }
      : edit.kind === 'REMOVE_ITEM'
        ? { action: 'REMOVE_ITEM', via: 'UI', option_id: optionId, item_id: edit.item_id }
        : { action: 'ADD_ITEM', via: 'UI', option_id: optionId, item_id: edit.item_id, candidate_id: edit.candidate_id ?? null };
  const diff = planDiff({ parent: current.plan, child: plan, cause, created_at: clock, undoable: true, moved });
  const version: VersionRecord = { id: hc.newId('ver'), itinerary_id: itinerary.id, n: current.n + 1, parent_n: current.n, created_by: 'USER', diff, ai_trace_id: null, review_state: plan.review_state, plan, working_set: { candidateSet: ws.candidateSet, optionSets: result.optionSets, composition: result.composition, costs: result.costs ?? ws.costs }, created_at: clock };
  return commitAndView(hc, { session, version, sessionView, scope, keyRoute, key, requestHash, ctx });
}

/** The calendar date of an RFC 3339 instant in the plan's time zone (RenderedPlan `tz`, the hubs' Asia/Kolkata). */
export function hubDate(instant: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(instant));
}

/** The engine's refusals as §2.6 errors (API §4 P9). */
function refusalOf(r: EditRefusal): ApiError {
  if (r === 'ITEM_NOT_IN_VERSION') return new ApiError('ITEM_NOT_FOUND');
  if (r === 'ITEM_LOCKED') return new ApiError('ITEM_LOCKED');
  if (r === 'EDIT_BLOCKED') return new ApiError('EDIT_BLOCKED');
  return new ApiError('EDIT_NOT_ALLOWED', { reason: r });
}

/** A user version and its JSON key in one transaction; the response is the new PlanView (§3). */
export async function commitAndView(hc: HandlerContext, p: { session: PlanSessionRecord; version: VersionRecord; sessionView: { chat: { turns_today: number } }; scope: string; keyRoute: string; key: string; requestHash: string; ctx: ResponseContext }): Promise<Response> {
  const nowMs = hc.deps.now();
  const response = planView(planSessionView({ session: p.session, current: p.version, activeRunId: null, chatTurnsToday: p.sessionView.chat.turns_today, chatTurnsLimit: hc.config.chat_turns_per_plan_per_day }), p.version) as unknown as Record<string, unknown>;
  const commit = await hc.deps.store.commitVersion({ version: p.version, idempotency: { scope_hash: p.scope, route: p.keyRoute, key: p.key, request_hash: p.requestHash, response_status: 200, response_ref: response, run_id: null, created_at: isoAt(nowMs), expires_at: isoAt(nowMs + KEY_TTL_MS) } });
  if (!commit.created) {
    if ('existing' in commit) return replayJson(commit.existing, p.requestHash, p.ctx);
    throw new ApiError('VERSION_CONFLICT', commit.current_version === null ? {} : { current_version: commit.current_version });
  }
  return jsonResponse(200, response, p.ctx);
}

// ---------------------------------------------------------------------------------------------------------- P11
//
//   POST /api/v1/plans/{plan_id}/undo   {"base_version"}  →  PlanView (new version)
//
// API v1.2 §4 P11: version n+1 copies the content of the current version's parent (n−1), not recomputed: its option
// sets, composition and costs (the working set) and so its labels, items and locks. Rules re-run in USER_EDIT on that
// content to refresh the warnings (they read today's date); a BLOCK is 409 EDIT_BLOCKED. Cause UNDO (undoes n,
// restores n−1), `undoable` false: an undo can't be undone, and the next change makes Undo available again.

/** P11. */
export async function undo(hc: HandlerContext, request: Request, url: URL, route: { plan: string }, device: string | null, ctx: ResponseContext): Promise<Response> {
  const key = hc.writeChecks(request);
  const body = parseObject(await readBody(request));
  const fields: FieldError[] = unknownFields(body, ['base_version']);
  const base = versionField(body, 'base_version', fields);
  if (fields.length > 0) throw new ApiError('VALIDATION_FAILED', { fields });
  const session = await hc.ownedSession(route.plan, device);
  const scope = device as string;
  const keyRoute = `POST ${url.pathname}`;
  const requestHash = sha256Text(canonicalJson(body));
  const existing = await hc.deps.store.getIdempotencyKey(scope, keyRoute, key, hc.nowIso());
  if (existing !== null) return replayJson(existing, requestHash, ctx);

  const { itinerary, current, sessionView } = await editableCurrent(hc, { session, base, device: scope, undo: true });
  if (!sessionView.undo.available || itinerary === null || current.parent_n === null) throw new ApiError('UNDO_NOT_AVAILABLE');
  const parent = await hc.deps.store.getVersion(itinerary.id, current.parent_n);
  const ws = parent?.working_set;
  if (parent === null || ws == null) throw new ApiError('UNDO_NOT_AVAILABLE');
  const clock = hc.nowIso();
  // Content copied (option sets, composition, costs); only the rule runs are fresh, for the warnings.
  // The parent's own answers come back with its content (an undone P10 restores the request it changed).
  const answers = parent.plan.inputs_snapshot;
  const { runs } = costAndRules({ os: ws.optionSets, cs: ws.candidateSet, request: answers, picks: picksOf(ws.optionSets, ws.composition), config: hc.config.pipeline, computedAt: clock, context: 'USER_EDIT' });
  if (runs.some((r) => r.blocked.length > 0)) throw new ApiError('EDIT_BLOCKED');
  const { plan } = renderUserVersion({ plan: parent.plan, os: ws.optionSets, comp: ws.composition, cs: ws.candidateSet, request: answers, config: hc.config.pipeline, clock, costs: ws.costs, runs, editedItemIds: new Set() });
  // The restored version's own marks (locks, edited_by), item by item.
  for (const o of plan.options) for (const it of o.items) {
    const was = parent.plan.options.find((x) => x.option_id === o.option_id)?.items.find((x) => x.item_id === it.item_id);
    if (was !== undefined) Object.assign(it, { locked: was.locked, edited_by: was.edited_by });
  }
  Object.assign(plan, { version: current.n + 1, parent_version: current.n, created_by: 'USER', ai_trace_id: null, validation: { passed: true, attempts: 0, checks_run: [], failures: [] } });
  const diff = planDiff({ parent: current.plan, child: plan, cause: { action: 'UNDO', via: 'UI', undoes_version: current.n, restores_version: parent.n }, created_at: clock, undoable: false });
  const version: VersionRecord = { id: hc.newId('ver'), itinerary_id: itinerary.id, n: current.n + 1, parent_n: current.n, created_by: 'USER', diff, ai_trace_id: null, review_state: plan.review_state, plan, working_set: structuredClone(ws), created_at: clock };
  return commitAndView(hc, { session, version, sessionView, scope, keyRoute, key, requestHash, ctx });
}
