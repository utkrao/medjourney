// P10 · Change answers (WP-16 part 2, T-042c; API contract v1.2 §4 P10, §2.8 REQUEST_CHANGE order, §2.10, §2.11;
// contracts v1.5.1 §7.2 labels, §7.3 PC-7).
//
//   POST /api/v1/plans/{plan_id}/request-changes   {"base_version", "changes"}  →  stream
//
// `changes` is a JSON merge patch (RFC 7396) on the request the version answers (its `inputs_snapshot`); the merged
// request must pass PlanRequest.v1 and the normaliser rule; `language` and `consent_c8` can't change here (422
// FIELD_NOT_CHANGEABLE); a patch that changes nothing is a 400. The forms of P5's `action_required` submit here.
//
// Recompute (run kind REQUEST_CHANGE, no model) when every changed path is in timing.*, travellers.attendants,
// travellers.patient_age_band or budget.*, and the version is an editable plan with a working set:
//   1. the generator rebuilds the version's own options (same hospitals, labels and order: `layout`) for the new answers,
//      rules in USER_EDIT, locked items pinned (PC-7): new skeleton dates (user-moved dates that aren't locked are
//      rebuilt too; the diff shows it), quantities and items;
//   2. the version's picks are kept, each still a candidate of its slot (else it recomposes); slots keep the version's
//      candidates (a P7 re-rank stays); items the user removed stay removed;
//   3. reason codes re-checked, drop only (§2.11); assumption codes: those still allowed, plus any now mandatory (code-
//      rendered disclosures); missing-information fields still allowed (V14);
//   4. cost engine; rules in USER_EDIT (a BLOCK: 409 EDIT_BLOCKED before the stream, nothing stored); V16 on the
//      remaining EARLIEST and LOWEST_COST options against the options that are not CUSTOM, plus C-19's full-tie rule
//      (either fails: it recomposes); render; the diff (cause REQUEST_CHANGE with the changed paths; dates moved_by
//      RECOMPUTE). Labels are kept (§7.2).
//   Events: progress (visa_timing, composing) → notice* (the version's) → plan_changed → option+ → warning* → done.
// Otherwise it recomposes: P1's compose run (COMPOSE events, no plan_changed) on the merged request, version n + 1,
// cause RECOMPOSE, created_by AI, AI_DRAFT, locked items pinned (PC-7), and the services the patient removed left out
// (R-7, contracts v1.5.4 §7.3, §7.4: removedServices; ADD_ITEM can still put them back). Before the stream: the run's retrieval is read
// once and the generator is probed with the locks, so a lock the run can't keep is 409 EDIT_BLOCKED (`blocked_by`); then
// the daily plan limit (429 DAILY_PLANS) and a generation slot (503). The kill switch gives P1's coordinator hand-off
// version with the new answers (§2.10); a screen on the new answers gives a NOTICE_ONLY version and counts no plan.
// Undo (P11) returns to the version before either.
// `base_version` null only for a session with no version yet (a P1 cancelled before version 1, "Start again"): version 1.

import type { CandidateSet } from '../../core/contracts/types/candidate-set.ts';
import type { PlanComposition } from '../../core/contracts/types/plan-composition.ts';
import type { PlanRequest } from '../../core/contracts/types/plan-request.ts';
import type { RenderedPlan } from '../../core/contracts/types/rendered-plan.ts';
import { compareIsoDates } from '../../core/dates/dates.ts';
import { GeneratorInputError } from '../../core/generator/config.ts';
import { generateOptionSets, type GenerateResult } from '../../core/generator/generate.ts';
import { LockedItemBlockError, type LockedOption } from '../../core/generator/pins.ts';
import type { RemovedServices } from '../../core/generator/removed.ts';
import { screenRequest, screenTreatment } from '../../core/render/request-screen.ts';
import { checkLabels } from '../../core/validator/post-costing.ts';
import type { PipelineConfig, WorkingSet } from '../planner/pipeline.ts';
import { costAndRules, picksOf, REMOVABLE_ITEM_KEYS, renderUserVersion } from '../planner/user-edit.ts';
import type { HandlerContext } from './context.ts';
import { carryUserMarks, planDiff } from './diff.ts';
import { addOrigin } from './edits.ts';
import { createProgressTracker, optionData, planNoticeData, versionCreatedData, warningData } from './events.ts';
import { ApiError, canonicalJson, fieldsOf, isoAt, parseObject, readBody, sha256Text, unknownFields, type ErrorExtra, type FieldError, type ResponseContext } from './http.ts';
import { endRun, reattach } from './regenerate.ts';
import type { ItineraryRecord, PlanSessionRecord, VersionRecord } from './store.ts';
import type { PlanEvent } from './types.ts';
import { NOT_EDITABLE } from './views.ts';
import { closeStuckRun } from './supervise.ts';

const DAY_MS = 86_400_000;
const KEY_TTL_MS = DAY_MS;
/** API §4 P10: the request paths a recompute handles (no model). */
export const RECOMPUTE_PATHS: readonly string[] = Object.freeze(['timing', 'travellers.attendants', 'travellers.patient_age_band', 'budget']);
/** API §4 P10: paths P10 never changes (422 FIELD_NOT_CHANGEABLE). */
const NOT_CHANGEABLE: readonly string[] = ['language', 'consent_c8'];

const isObject = (x: unknown): x is Record<string, unknown> => x !== null && typeof x === 'object' && !Array.isArray(x);
const under = (path: string, roots: readonly string[]) => roots.some((r) => path === r || path.startsWith(`${r}.`));

/** RFC 7396 JSON merge patch: members set to null are removed, objects merge, anything else replaces. */
export function mergePatch(target: unknown, patch: unknown): unknown {
  if (!isObject(patch)) return structuredClone(patch);
  const out: Record<string, unknown> = isObject(target) ? structuredClone(target) : {};
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete out[k];
    else out[k] = mergePatch(out[k], v);
  }
  return out;
}

/** The dotted paths whose value differs between two requests (an array or a scalar is one value), sorted. */
export function changedPaths(a: unknown, b: unknown, prefix = ''): string[] {
  if (isObject(a) && isObject(b)) {
    return [...new Set([...Object.keys(a), ...Object.keys(b)])].sort().flatMap((k) => changedPaths(a[k], b[k], prefix === '' ? k : `${prefix}.${k}`));
  }
  return JSON.stringify(a) === JSON.stringify(b) ? [] : [prefix];
}

/** The version's locked items per option, with the WARNs it showed (PC-7 input; contracts §7.3). */
export function lockedOptions(plan: RenderedPlan): LockedOption[] {
  return plan.options
    .filter((o) => o.items.some((it) => it.locked))
    .map((o) => ({
      hospital_id: o.hospital_id,
      items: o.items.filter((it) => it.locked).map((it) => ({ item_key: it.item_key, provider_ref: it.provider_ref, dates: { start: it.dates.start, start_latest: it.dates.start_latest, end: it.dates.end, end_latest: it.dates.end_latest, date_confidence: it.dates.date_confidence } })),
      warns: plan.warnings.filter((w) => w.option_id === o.option_id && w.severity === 'WARN' && w.rule_ref != null).map((w) => ({ rule_ref: w.rule_ref as string, code: w.code })),
    }));
}

/**
 * R-7 (contracts v1.5.4 §7.3, §7.4; C-48): the services the patient removed from the current version, per option's
 * hospital: the removable items the latest generator run planned for the option (addOrigin, as ADD_ITEM reads it) that
 * the version no longer holds. A service the generator never planned is not "removed".
 */
export async function removedServices(hc: HandlerContext, itineraryId: string, current: VersionRecord): Promise<RemovedServices[]> {
  const origin = await addOrigin(hc, itineraryId, current.n);
  if (origin === null) return [];
  return current.plan.options.flatMap((o) => {
    const planned = origin.os.option_sets.find((g) => g.option_set_id === o.option_id);
    const keys = [...new Set((planned?.items ?? []).map((it) => it.item_key))].filter((k) => REMOVABLE_ITEM_KEYS.includes(k) && !o.items.some((it) => it.item_key === k));
    return keys.length === 0 ? [] : [{ hospital_id: o.hospital_id, item_keys: keys }];
  });
}

/** 409 EDIT_BLOCKED with the blocking rules (codes and IDs only, API §2.6 `blocked_by`). */
function editBlocked(blocked: readonly { option_id: string; rule: string; codes: readonly string[] }[]): ApiError {
  const list: NonNullable<ErrorExtra['blocked_by']> = blocked.flatMap((b) => (b.codes.length === 0 ? [{ rule_ref: b.rule, code: null, option_id: b.option_id, item_id: null }] : b.codes.map((code) => ({ rule_ref: b.rule, code, option_id: b.option_id, item_id: null }))));
  return new ApiError('EDIT_BLOCKED', { blocked_by: list });
}

type Recomputed = { kind: 'VERSION'; plan: RenderedPlan; ws: WorkingSet } | { kind: 'RECOMPOSE'; why: 'LAYOUT' | 'NEW_SLOT' | 'SLOT_CLOSED' | 'PICK_GONE' | 'V16' };

/** The recompute (steps 1–4 above). Throws 409 EDIT_BLOCKED; returns RECOMPOSE when the version's options can't stand. */
export function recompute(p: { current: VersionRecord; ws: WorkingSet; request: PlanRequest; locked: readonly LockedOption[]; config: PipelineConfig; clock: string }): Recomputed {
  const { ws, request, config } = p;
  const before = ws.optionSets;
  let generated: GenerateResult;
  try {
    generated = generateOptionSets({
      request, candidateSet: ws.candidateSet, optionSetsId: before.option_sets_id, priceVariant: before.price_variant, config: config.planner,
      locked: p.locked, layout: before.option_sets.map((o) => ({ label: o.label_code, hospital_id: o.hospital_id })), rule_context: 'USER_EDIT',
    });
  } catch (e) {
    if (e instanceof LockedItemBlockError) throw editBlocked(e.blocked);
    if (e instanceof GeneratorInputError) return { kind: 'RECOMPOSE', why: 'LAYOUT' };
    throw e;
  }
  const os = structuredClone(generated.optionSets);
  const comp: PlanComposition = structuredClone(ws.composition);
  for (const [i, next] of os.option_sets.entries()) {
    const was = before.option_sets[i] as (typeof before.option_sets)[number];
    next.selection_basis = structuredClone(was.selection_basis);
    // Items the user removed stay removed (contracts §7.4: only services can be removed).
    const removed = new Set(next.items.filter((it) => REMOVABLE_ITEM_KEYS.includes(it.item_key) && !was.items.some((x) => x.item_key === it.item_key)).map((it) => it.item_id));
    next.items = next.items.filter((it) => !removed.has(it.item_id));
    next.slots = next.slots.filter((s) => !removed.has(s.item_id));
    // Slots keep the version's candidates (a P7 re-rank stays); a pinned slot keeps its locked candidate; HOSPITAL its new codes.
    for (const s of next.slots) {
      if (s.slot === 'HOSPITAL' || s.state !== 'OPEN') continue;
      const old = was.slots.find((x) => x.slot === s.slot);
      if (old !== undefined && old.state === 'OPEN' && !next.items.some((it) => it.slot === s.slot && it.fixed_by === 'LOCKED_BY_USER')) s.candidates = structuredClone(old.candidates);
    }
    const entry = comp.options.find((c) => c.option_set_id === next.option_set_id);
    if (entry === undefined) return { kind: 'RECOMPOSE', why: 'LAYOUT' };
    const open = next.slots.filter((s) => s.state === 'OPEN');
    if (open.some((s) => !entry.selections.some((sel) => sel.slot === s.slot))) return { kind: 'RECOMPOSE', why: 'NEW_SLOT' };
    const kept: PlanComposition['options'][number]['selections'] = [];
    for (const sel of entry.selections) {
      const s = open.find((x) => x.slot === sel.slot);
      if (s === undefined) return { kind: 'RECOMPOSE', why: 'SLOT_CLOSED' };
      const candidate = s.candidates.find((c) => c.candidate_id === sel.candidate_id);
      if (candidate === undefined) return { kind: 'RECOMPOSE', why: 'PICK_GONE' };
      kept.push({ ...sel, reason_codes: sel.reason_codes.filter((r) => candidate.eligible_reason_codes.includes(r)) }); // drop only
    }
    entry.selections = kept;
  }
  // Assumption codes still allowed, plus the newly mandatory ones (catalogue sentences, rendered by code); V14 fields.
  const allowed = new Set(os.assumption_codes.allowed);
  const codes = comp.assumptions.map((a) => a.code).filter((c) => allowed.has(c));
  comp.assumptions = [...codes, ...os.assumption_codes.mandatory.filter((c) => !codes.includes(c))].map((code) => ({ code }));
  comp.missing_info = comp.missing_info.filter((m) => os.missing_info_fields.allowed.includes(m.field));
  // The generator's placeholders, plus the version's provider and distance placeholders for candidates still listed.
  const listed = new Set(os.option_sets.flatMap((o) => o.slots.flatMap((s) => s.candidates.map((c) => c.candidate_id))));
  os.placeholders = [...new Set([...os.placeholders, ...before.placeholders.filter((ph) => listed.has(/^\{\{(?:provider|distance):([^:}]+)/.exec(ph)?.[1] ?? ''))])];

  const { costs, runs } = costAndRules({ os, cs: ws.candidateSet, request, picks: picksOf(os, comp), config, computedAt: p.clock, context: 'USER_EDIT' });
  const blocked = runs.flatMap((r, i) => r.results.filter((x) => x.outcome === 'BLOCK').map((x) => ({ option_id: os.option_sets[i]?.option_set_id ?? '', rule: x.rule, codes: x.codes })));
  if (blocked.length > 0) throw editBlocked(blocked);
  const costed = os.option_sets
    .map((o, i) => ({ option_id: o.option_set_id, label_code: o.label_code, incl_indicative_hospital: costs[i]?.totals.incl_indicative_hospital ?? null, first_appointment: o.items.find((it) => it.item_key === 'hospital_consult')?.dates.start ?? o.anchors.first_appointment.earliest }))
    .filter((o) => o.label_code !== 'CUSTOM');
  if (checkLabels(costed, costed.map((o) => o.option_id)).length > 0 || superlativeTie(costed)) return { kind: 'RECOMPOSE', why: 'V16' };
  const { plan } = renderUserVersion({ plan: p.current.plan, os, comp, cs: ws.candidateSet, request, config, clock: p.clock, costs, runs, editedItemIds: new Set() });
  carryUserMarks(p.current.plan, plan, new Map());
  // Review N-7: `locked` follows the pin result (fixed_by LOCKED_BY_USER), not the parent: a lock the generator could not
  // keep is shown unlocked (its item flagged NEEDS_COORDINATOR), never locked on an item it replaced.
  for (const o of plan.options) for (const it of o.items) it.locked = os.option_sets.find((x) => x.option_set_id === o.option_id)?.items.find((x) => x.item_id === it.item_id)?.fixed_by === 'LOCKED_BY_USER';
  Object.assign(plan, { ai_trace_id: null, validation: { passed: true, attempts: 0, checks_run: [], failures: [] } });
  // Review X-6 (contracts v1.5.2 §7.4): the generator's form of every item, removed ones included, for ADD_ITEM.
  return { kind: 'VERSION', plan, ws: { candidateSet: ws.candidateSet, optionSets: os, composition: comp, costs, generated: structuredClone(generated.optionSets) } };
}

/**
 * C-19 applied to a recompute (T-042c decision): a remaining EARLIEST or LOWEST_COST whose metric now ties across every
 * suggested option (two or more, all known and equal) would imply the others are later or dearer, so the compose rule
 * would skip it; the recompute then recomposes instead of keeping the label. V16 alone allows ties.
 */
function superlativeTie(costed: readonly { label_code: string; incl_indicative_hospital: { low_minor: number; high_minor: number } | null; first_appointment: string | null }[]): boolean {
  if (costed.length < 2) return false;
  const tie = (values: readonly (string | number | null)[]) => values.every((v) => v !== null && v === values[0]);
  const mids = costed.map((o) => (o.incl_indicative_hospital === null ? null : o.incl_indicative_hospital.low_minor + o.incl_indicative_hospital.high_minor));
  return (costed.some((o) => o.label_code === 'EARLIEST') && tie(costed.map((o) => o.first_appointment))) || (costed.some((o) => o.label_code === 'LOWEST_COST') && tie(mids));
}

/** The closed body (API §4 P10): paths and reasons only. */
function checkBody(body: Record<string, unknown>): { base: number | null; changes: Record<string, unknown> } {
  const fields: FieldError[] = unknownFields(body, ['base_version', 'changes']);
  const b = body['base_version'];
  if (b === undefined) fields.push({ path: '/base_version', reason: 'REQUIRED' });
  else if (b !== null && (typeof b !== 'number' || !Number.isSafeInteger(b))) fields.push({ path: '/base_version', reason: 'TYPE' });
  else if (typeof b === 'number' && b < 1) fields.push({ path: '/base_version', reason: 'RANGE' });
  const c = body['changes'];
  if (c === undefined) fields.push({ path: '/changes', reason: 'REQUIRED' });
  else if (!isObject(c)) fields.push({ path: '/changes', reason: 'TYPE' });
  if (fields.length > 0) throw new ApiError('VALIDATION_FAILED', { fields });
  return { base: b as number | null, changes: c as Record<string, unknown> };
}

type Common = { session: PlanSessionRecord; itinerary: ItineraryRecord; current: VersionRecord | null; device: string; keyRoute: string; key: string; requestHash: string; ctx: ResponseContext };

/** P10. */
export async function requestChanges(hc: HandlerContext, request: Request, url: URL, route: { plan: string }, device: string | null, ctx: ResponseContext): Promise<Response> {
  const key = hc.writeChecks(request);
  const { base, changes } = checkBody(parseObject(await readBody(request)));
  const session = await hc.ownedSession(route.plan, device);
  const keyRoute = `POST ${url.pathname}`;
  const requestHash = sha256Text(canonicalJson({ base_version: base, changes }));
  const existing = await hc.deps.store.getIdempotencyKey(device as string, keyRoute, key, hc.nowIso());
  if (existing !== null) return reattach(hc, existing, requestHash, ctx);

  // Checks (as every change, §2.5): read-only after a journey, C8, base_version, the one-run lock. A NOTICE_ONLY or
  // COORDINATOR_FALLBACK version can take new answers: that is how it becomes a plan again.
  const { itinerary, current, sessionView } = await hc.viewOf(session);
  if (sessionView.journey_id !== null) throw new ApiError('PLAN_READ_ONLY', { reason: 'JOURNEY_REQUESTED' });
  if (session.consent_c8_at === null) throw new ApiError('CONSENT_REQUIRED', { consent: { type: 'C8', reason: 'MISSING' } });
  if (current === null ? base !== null : current.n !== base) throw new ApiError('VERSION_CONFLICT', current === null ? {} : { current_version: current.n });
  const active = await hc.deps.store.activeRun(session.id);
  if (active !== null) throw new ApiError('RUN_IN_PROGRESS', { run_id: active.id });
  if (itinerary === null) throw new ApiError('PLAN_NOT_FOUND');

  const answered = current?.plan.inputs_snapshot ?? session.inputs;
  const merged = mergePatch(answered, changes) as PlanRequest;
  const shape = fieldsOf(hc.deps.pipeline.validator.checker.check('PlanRequest.v1.json', merged), '/changes');
  if (shape.length > 0) throw new ApiError('VALIDATION_FAILED', { fields: shape });
  if (merged.timing.from !== undefined && merged.timing.to !== undefined && compareIsoDates(merged.timing.to, merged.timing.from) < 0) throw new ApiError('VALIDATION_FAILED', { fields: [{ path: '/changes/timing/to', reason: 'RANGE' }] });
  const paths = changedPaths(answered, merged);
  const fixed = paths.filter((p) => under(p, NOT_CHANGEABLE));
  if (fixed.length > 0) throw new ApiError('EDIT_NOT_ALLOWED', { reason: 'FIELD_NOT_CHANGEABLE', fields: fixed.map((p) => ({ path: `/changes/${p.replaceAll('.', '/')}`, reason: 'CONSTRAINT' as const })) });
  if (paths.length === 0) throw new ApiError('VALIDATION_FAILED', { fields: [{ path: '/changes', reason: 'CONSTRAINT' }] });

  const locked = current === null ? [] : lockedOptions(current.plan);
  const common: Common = { session, itinerary, current, device: device as string, keyRoute, key, requestHash, ctx };
  if (current !== null && current.working_set != null && !NOT_EDITABLE.includes(current.plan.outcome) && paths.every((p) => under(p, RECOMPUTE_PATHS))) {
    const r = recompute({ current, ws: current.working_set, request: merged, locked, config: hc.config.pipeline, clock: hc.nowIso() });
    if (r.kind === 'VERSION') return startRecompute(hc, { ...common, current, plan: r.plan, ws: r.ws, fields: paths });
  }
  return startRecompose(hc, { ...common, request: merged, locked, fields: paths });
}

/** The REQUEST_CHANGE run of a recompute: the version is built already; store it, then its events (§2.8). */
async function startRecompute(hc: HandlerContext, p: Common & { current: VersionRecord; plan: RenderedPlan; ws: WorkingSet; fields: string[] }): Promise<Response> {
  const { current, plan } = p;
  const clock = plan.created_at;
  const diff = planDiff({ parent: current.plan, child: plan, cause: { action: 'REQUEST_CHANGE', via: 'UI', fields: p.fields }, created_at: clock, undoable: true });
  const version: VersionRecord = { id: hc.newId('ver'), itinerary_id: p.itinerary.id, n: current.n + 1, parent_n: current.n, created_by: 'USER', diff, ai_trace_id: null, review_state: plan.review_state, plan, working_set: p.ws, created_at: clock };
  // Every payload before anything is stored (§2.8: nothing shown is ever taken back).
  const progress = createProgressTracker();
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const events: { type: PlanEvent['type']; data: PlanEvent['data'] }[] = [
    ...(['scheduling', 'composing'] as const).flatMap((stage) => {
      const data = progress.next(stage, p.ws.optionSets.hub);
      return data === null ? [] : [{ type: 'progress' as const, data }];
    }),
    ...planNoticeData(plan, hc.config.pipeline.render).map((data) => ({ type: 'notice' as const, data })),
    { type: 'plan_changed', data: { from_version: current.n, to_version: version.n, diff } },
    ...plan.options.map((_, i) => ({ type: 'option' as const, data: optionData(plan, i) })),
    ...plan.warnings.map((w, i) => ({ type: 'warning' as const, data: warningData(plan, i, diff.warnings_added.some((x) => same(x, w))) })),
  ];
  const nowMs = hc.deps.now();
  const runId = hc.newId('run');
  const at = isoAt(nowMs);
  const begun = await hc.deps.store.beginRun({ run: { id: runId, plan_session_id: p.session.id, kind: 'REQUEST_CHANGE', state: 'RUNNING', started_at: at, ended_at: null, last_seq: 0, result: null, terminal: null }, idempotency: { scope_hash: p.device, route: p.keyRoute, key: p.key, request_hash: p.requestHash, response_status: 200, response_ref: null, run_id: runId, created_at: at, expires_at: isoAt(nowMs + KEY_TTL_MS) }, chatTurn: false });
  if (!begun.created) {
    if ('busy' in begun) throw new ApiError('RUN_IN_PROGRESS', { run_id: begun.busy.id });
    return reattach(hc, begun.existing, p.requestHash, p.ctx);
  }
  const run = hc.runs.start({ plan_id: p.session.id, run_id: runId, kind: 'REQUEST_CHANGE' });
  // Review U-1 (T-057): a recompute hung in the store is ended by the server past its deadline (it calls no model).
  run.onStuck((why) => closeStuckRun(hc, run, why, { requestId: p.ctx.requestId }));
  const stream = run.subscribe(0);
  const fail = async () => {
    await hc.deps.store.finishRun(runId, { state: 'FAILED', ended_at: hc.nowIso(), last_seq: run.nextSeq(), result: 'INTERNAL_ERROR' }).catch(() => undefined);
    if (!run.ended()) run.emit('error', { code: 'INTERNAL_ERROR', retryable: true, retry_after_s: null });
  };
  const work = (async () => {
    const stored = await hc.deps.store.appendRunVersion({ version, trace: null, run_id: runId });
    if (!stored.created) return fail(); // another change landed first (a P8, P9 or P11 between the checks and the run)
    for (const e of events) run.emit(e.type, e.data);
    await endRun(hc, run, versionCreatedData(plan, false), 'VERSION_CREATED');
  })().catch(async (e: unknown) => {
    if (run.closedBy() === 'SERVER') return;
    hc.alert({ code: 'HANDLER_ERROR', error: e, request_id: p.ctx.requestId, plan_id: p.session.id, run_id: runId });
    await fail();
  });
  hc.track(work);
  return hc.sseResponse(stream, p.ctx, p.session.id, runId);
}

/** The recompose: P1's compose run on the merged request (COMPOSE events), after the pre-stream checks above. */
async function startRecompose(hc: HandlerContext, p: Common & { request: PlanRequest; locked: LockedOption[]; fields: string[] }): Promise<Response> {
  const { request, locked } = p;
  const retrieval = hc.deps.pipeline.retrieval;
  const removed = p.current === null ? [] : await removedServices(hc, p.itinerary.id, p.current);
  // Read once what the run reads, screen, and probe the generator with the locks (PC-7): a lock the run can't keep is
  // refused now, before any slot, count or model call. Any other generator fault is the run's (a stream error).
  const countryConfig = await retrieval.countryConfig(request);
  let candidates: CandidateSet | null = null;
  let screened = screenRequest(request, countryConfig.countries) !== null;
  if (!screened) {
    candidates = await retrieval.candidates(request);
    screened = screenTreatment(request, candidates.treatment) !== null;
    if (!screened && locked.length > 0) {
      try {
        generateOptionSets({ request, candidateSet: structuredClone(candidates), optionSetsId: 'os_probe', priceVariant: hc.config.pipeline.price_variant, config: hc.config.pipeline.planner, locked, ...(removed.length > 0 ? { removed } : {}) });
      } catch (e) {
        if (e instanceof LockedItemBlockError) throw editBlocked(e.blocked);
      }
    }
  }
  // §2.7: a recompose counts against the daily plan limit (a screen composes nothing, so it doesn't).
  const nowMs = hc.deps.now();
  const dailyKey = `plans:${p.device}`;
  let counted = false;
  if (!screened) {
    const daily = await hc.deps.rates.take(dailyKey, hc.config.anon_plans_per_device_per_day, DAY_MS, nowMs);
    if (!daily.allowed) throw new ApiError('RATE_LIMITED', { limit: 'DAILY_PLANS', limit_value: hc.config.anon_plans_per_device_per_day, retry_after_s: daily.retry_after_s });
    counted = true;
  }
  const refund = async () => {
    if (counted) await hc.deps.rates.refund(dailyKey, nowMs, DAY_MS);
    counted = false;
  };
  let slot: ReturnType<HandlerContext['takeSlot']>;
  try {
    slot = hc.takeSlot();
  } catch (e) {
    await refund();
    throw e;
  }
  let started = false;
  try {
    const at = isoAt(nowMs);
    const ids = { plan: p.session.id, itinerary: p.itinerary.id, trace: hc.newId('trc'), run: hc.newId('run') };
    const begun = await hc.deps.store.beginRun({ run: { id: ids.run, plan_session_id: p.session.id, kind: 'COMPOSE', state: 'RUNNING', started_at: at, ended_at: null, last_seq: 0, result: null, terminal: null }, idempotency: { scope_hash: p.device, route: p.keyRoute, key: p.key, request_hash: p.requestHash, response_status: 200, response_ref: null, run_id: ids.run, created_at: at, expires_at: isoAt(nowMs + KEY_TTL_MS) }, chatTurn: false });
    if (!begun.created) {
      await refund();
      if ('busy' in begun) throw new ApiError('RUN_IN_PROGRESS', { run_id: begun.busy.id });
      return await reattach(hc, begun.existing, p.requestHash, p.ctx);
    }
    const run = hc.runs.start({ plan_id: ids.plan, run_id: ids.run, kind: 'COMPOSE' });
    started = true;
    const stream = run.subscribe(0);
    const read = { countryConfig: async () => structuredClone(countryConfig), candidates: async () => structuredClone(candidates ?? (await retrieval.candidates(request))) };
    const work = hc
      .composeRun({ run, request, ids, startedMs: nowMs, requestId: p.ctx.requestId, slot, refund, parent: p.current, ...(p.current === null ? {} : { cause: { action: 'RECOMPOSE' as const, via: 'UI' as const, fields: p.fields } }), extras: { locked, removed }, retrieval: read, storeTerminal: true })
      .catch(async (e: unknown) => {
        hc.alert({ code: 'HANDLER_ERROR', error: e, request_id: p.ctx.requestId, plan_id: ids.plan, run_id: ids.run });
        if (!run.ended()) {
          run.emit('error', { code: 'INTERNAL_ERROR', retryable: true, retry_after_s: null });
          await refund();
        }
      });
    hc.track(work);
    return hc.sseResponse(stream, p.ctx, ids.plan, ids.run);
  } catch (e) {
    if (!started) await refund();
    throw e;
  } finally {
    slot.releaseUnlessHanded();
  }
}
