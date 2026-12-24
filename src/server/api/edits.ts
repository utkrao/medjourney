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
import type { HandlerContext } from './context.ts';
import { ApiError, canonicalJson, isoAt, jsonResponse, parseObject, readBody, sha256Text, unknownFields, type FieldError, type ResponseContext } from './http.ts';
import type { IdempotencyRecord, VersionRecord } from './store.ts';
import type { PlanDiff } from './types.ts';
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

/** The edit checks every change of P8 (and later P9, P11) shares, in the contract's order after access. */
export async function editableCurrent(hc: HandlerContext, p: { session: Awaited<ReturnType<HandlerContext['ownedSession']>>; base: number; device: string }): Promise<Awaited<ReturnType<HandlerContext['viewOf']>> & { current: VersionRecord }> {
  const view = await hc.viewOf(p.session);
  const { current } = view;
  if (current !== null && NOT_EDITABLE.includes(current.plan.outcome)) throw new ApiError('PLAN_READ_ONLY', { reason: 'NOT_EDITABLE_OUTCOME' });
  if (p.session.consent_c8_at === null) throw new ApiError('CONSENT_REQUIRED', { consent: { type: 'C8', reason: 'MISSING' } });
  if (current === null || current.n !== p.base) throw new ApiError('VERSION_CONFLICT', current === null ? {} : { current_version: current.n });
  const active = await hc.deps.store.activeRun(p.session.id);
  if (active !== null) throw new ApiError('RUN_IN_PROGRESS', { run_id: active.id });
  const nowMs = hc.deps.now();
  const burst = await hc.deps.rates.take(`burst:${p.device}`, hc.config.burst_writes_per_minute, MINUTE_MS, nowMs);
  if (!burst.allowed) throw new ApiError('RATE_LIMITED', { limit: 'BURST', limit_value: hc.config.burst_writes_per_minute, retry_after_s: burst.retry_after_s });
  return { ...view, current };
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
  const diff: PlanDiff = {
    schema_version: 'PlanDiff.v1',
    plan_id: session.id,
    from_version: current.n,
    to_version: n,
    created_at: at,
    created_by: 'USER',
    rule_context: 'USER_EDIT',
    cause: { action: 'SET_LOCK', via: 'UI', option_id: option.option_id, item_id: route.item, locked },
    undoable: true,
    // One `locked` change per item whose lock changed, in the version's item order (§6). No rendered text shows a lock.
    changes: planOption.items.filter((it) => changed.has(it.item_id)).map((it) => ({ option_id: option.option_id, item_id: it.item_id, milestone_id: null, field: 'locked', before: !locked, after: locked, before_text: null, after_text: null, moved_by: null })),
    totals: [],
    warnings_added: [],
    warnings_removed: [],
  };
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
