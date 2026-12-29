// P7 · Regenerate one item (WP-16 part 2, T-042b; API contract v1.2 §4 P7, §2.8 REGENERATE order, §2.11 with T05-m5;
// contracts v1.5.1 §7.5 re-rank; C-44).
//
//   POST /api/v1/plans/{plan_id}/items/{item_id}/regenerate   {"base_version", "change_type", "constraints"}  →  stream
//
// regenerateSlot is the one regenerate core, used by P7 and by a P5 chat change (`via` UI or CHAT):
// 1. rerankSlot (pure, contracts §7.5) on the version's working set. Its refusals are answered before the stream.
// 2. NO_ALTERNATIVE (a preference nothing else meets): `notice` NO_ALTERNATIVE (TURN), plan unchanged.
//    NEED_UNMET (a need nothing meets): a new version with the item flagged NEEDS_COORDINATOR and, for a stay, the PLAN
//    notice MISSING_DATA_NO_ACCESSIBLE_STAY. No model call in either.
// 3. RANKED: FLAG-1 is read before the model call (K-5; unreadable = on, K-8). On: the TURN kill-switch notice and no
//    tool_status. Else `tool_status` STARTED, the model on the new top 3 (regenerate route), validateRegeneration with
//    ≤ 2 retries (block R). Still failing: CHANGE_FAILED; the call itself failing: COORDINATOR_FALLBACK (TURN).
// 4. Apply: the slot's candidates become the re-ranked list, the composition takes the model's pick and reason codes;
//    cost engine; rules in USER_EDIT with T05-m5 (an outcome not present in the parent that would BLOCK under AI_DRAFT
//    is a BLOCK: CHANGE_FAILED, no version); checkRegenerationApplied (AC-D4); the label rule (§2.11; not on NEED_UNMET,
//    review X-4); render.
// 5. Store the version and the REGENERATE trace, then `plan_changed` → `option` → `warning`* → (`notice` PLAN)? →
//    `tool_status` FINISHED (after the change block, T05-n1). Nothing shown is ever taken back.
// T-053 (C-39, review J-1(b); API v1.2.4): each call takes the run's abort signal. The run budget aborts a call in flight
// (or stops a retry) and ends the change like a failed call: COORDINATOR_FALLBACK (TURN) → `tool_status` FAILED; a
// cancel aborts the call and ends the run CANCELLED. A stopped call stays in the trace with the reported usage.

import type { RecordId, Slot } from '../../core/contracts/types/common.ts';
import type { PlanComposition } from '../../core/contracts/types/plan-composition.ts';
import type { RenderedPlan } from '../../core/contracts/types/rendered-plan.ts';
import { effectiveConstraints, REGENERATE_CONSTRAINTS, rerankSlot, type RegenerateChangeType, type RegenerateConstraint, type RerankCandidate } from '../../core/generator/rerank.ts';
import { projectP1 } from '../../core/projections/projections.ts';
import type { Failure } from '../../core/validator/codes.ts';
import { checkRegenerationApplied, validateRegeneration } from '../../core/validator/regenerate.ts';
import { buildRetryMessage } from '../../core/validator/retry.ts';
import { LlmTransportError, type LlmResult } from '../../llm/types.ts';
import type { WorkingSet } from '../planner/pipeline.ts';
import { costAndRules, picksOf, relabelAfterUserChange, renderUserVersion } from '../planner/user-edit.ts';
import type { HandlerContext } from './context.ts';
import { carryUserMarks, planDiff } from './diff.ts';
import { editableChecks, versionField } from './edits.ts';
import { optionData, planNoticeData, turnNoticeData, warningData } from './events.ts';
import { ApiError, canonicalJson, isoAt, parseObject, readBody, sha256Text, unknownFields, type FieldError, type ResponseContext } from './http.ts';
import type { RunHandle } from './runs.ts';
import type { AiTraceRecord, IdempotencyRecord, PlanSessionRecord, VersionRecord } from './store.ts';
import type { DoneData, PlanEvent } from './types.ts';
import { checkpoint, endCancelled, lateAnswer, RunBudgetSpent, RunCancelled, stopFlags, stoppedCalls, untilCancelled, type StoppedCall } from './cancel.ts';
import { closeStuckRun } from './supervise.ts';

const HOUR_MS = 3_600_000;
const KEY_TTL_MS = 86_400_000;
const MAX_ATTEMPTS = 3; // the call and at most 2 retries (API §4 P7)
const ITEM_ID = /^it_[A-Z]_[a-z0-9_]+$/;
/** API §4 P7 / RegenerateItem.v1: the slots a user may regenerate. HOSPITAL never (422 NOT_REGENERABLE). */
export const REGENERABLE_SLOTS: readonly Slot[] = Object.freeze(['STAY_PRE', 'STAY_RECOVERY', 'TRANSFER', 'INTERPRETER', 'CARE_PHYSIO', 'CARE_NURSING', 'EQUIPMENT']);
const CHANGE_TYPES: readonly RegenerateChangeType[] = ['CHEAPER', 'DIFFERENT_PROVIDER', 'ACCESSIBILITY'];

type Item = RenderedPlan['options'][number]['items'][number];

/** The pre-stream refusals of a regenerate (API §2.6), from the re-rank and the item. */
export type RegenerateTarget = { optionIndex: number; optionId: string; itemId: string; slot: Slot; currentPick: RecordId | null; changeType: RegenerateChangeType; constraints: RegenerateConstraint[] };

/** The item, its slot and the re-rank's refusals → §2.6 errors; null when the item has no rerankable pool check yet. */
export function regenerateTarget(current: VersionRecord, itemId: string, changeType: RegenerateChangeType, constraints: readonly RegenerateConstraint[]): RegenerateTarget {
  if (!ITEM_ID.test(itemId)) throw new ApiError('ITEM_NOT_FOUND');
  const optionIndex = current.plan.options.findIndex((o) => o.items.some((it) => it.item_id === itemId));
  const option = current.plan.options[optionIndex];
  const item = option?.items.find((it) => it.item_id === itemId);
  if (option === undefined || item === undefined) throw new ApiError('ITEM_NOT_FOUND');
  if (item.slot === null || !REGENERABLE_SLOTS.includes(item.slot)) throw new ApiError('EDIT_NOT_ALLOWED', { reason: 'NOT_REGENERABLE' });
  if (option.items.some((it) => it.slot === item.slot && it.locked)) throw new ApiError('ITEM_LOCKED');
  return { optionIndex, optionId: option.option_id, itemId, slot: item.slot, currentPick: item.provider_ref, changeType, constraints: [...constraints] };
}

export type RegenerateOutcome =
  | { kind: 'CHANGED'; version: VersionRecord; changedItemIds: string[]; placeholders: string[]; modelCalled: boolean }
  | { kind: 'NO_ALTERNATIVE' | 'CHANGE_FAILED' | 'FALLBACK' | 'KILL_SWITCH'; modelCalled: boolean };

/**
 * The regenerate core (P7 and a P5 change). Emits its events into `run` (the caller emits `done`). Throws ApiError for a
 * re-rank refusal only when `preChecked` is false (P5 maps those to a tool result before calling).
 */
type SlotInput = { session: PlanSessionRecord; current: VersionRecord; target: RegenerateTarget; via: 'UI' | 'CHAT'; requestId: string; presentation: 'BANNER' | 'CHAT_REPLY' };
/** What a regenerate has done so far, for the cancel path (review R-1): its calls, failures and an open tool_status; T-053: the calls its run's signal stopped. */
type SlotProgress = { calls: LlmResult[]; stopped: StoppedCall[]; failures: (Failure & { attempt: number })[]; open: boolean; inputs: unknown; started: number };

export async function regenerateSlot(hc: HandlerContext, run: RunHandle, p: SlotInput): Promise<RegenerateOutcome> {
  const cx: SlotProgress = { calls: [], stopped: [], failures: [], open: false, inputs: null, started: hc.deps.now() };
  try {
    return await regenerateSlotRun(hc, run, p, cx);
  } catch (e) {
    if (!(e instanceof RunCancelled)) throw e;
    // Review R-1 (P16): the run stops here; the open tool_status closes FAILED and nothing more is stored. The calls'
    // trace (a late one included) is written once the run has ended.
    if (cx.open) run.emit('tool_status', { tool: 'regenerate_item', state: 'FAILED', option_id: p.target.optionId, slot: p.target.slot });
    if (cx.calls.length > 0 || cx.stopped.length > 0) e.modelCalled = true;
    e.after.push(async () => {
      const tr = regenerateTraceRow(hc, { session: p.session, run, target: p.target, calls: cx.calls, stopped: cx.stopped, failures: cx.failures, outcome: 'CANCELLED', transportError: null, inputs: cx.inputs, latency_ms: hc.deps.now() - cx.started });
      if (tr !== null) await hc.deps.store.insertTrace({ ...tr, flags: { ...tr.flags, ...stopFlags(run) } });
    });
    throw e;
  }
}

async function regenerateSlotRun(hc: HandlerContext, run: RunHandle, p: SlotInput, cx: SlotProgress): Promise<RegenerateOutcome> {
  const { current, target } = p;
  const ws = current.working_set as WorkingSet;
  const render = hc.config.pipeline.render;
  const where = { request_id: p.requestId, plan_id: p.session.id, run_id: run.run_id };
  const rr = rerankSlot({ candidateSet: ws.candidateSet, optionSets: ws.optionSets, optionSetId: target.optionId, slot: target.slot, changeType: target.changeType, constraints: target.constraints, currentPick: target.currentPick, locked: false, stayPreferences: current.plan.inputs_snapshot.preferences?.stay });
  if (rr.outcome === 'REFUSED') throw refusalError(rr.reason);
  const status = (state: 'STARTED' | 'FINISHED' | 'FAILED') => {
    cx.open = state === 'STARTED';
    run.emit('tool_status', { tool: 'regenerate_item', state, option_id: target.optionId, slot: target.slot });
  };

  if (rr.outcome === 'NO_ALTERNATIVE') {
    status('STARTED');
    run.emit('notice', turnNoticeData('NO_ALTERNATIVE', render, p.presentation));
    status('FINISHED');
    return { kind: 'NO_ALTERNATIVE', modelCalled: false };
  }

  const os = structuredClone(ws.optionSets);
  const option = os.option_sets[target.optionIndex] as (typeof os.option_sets)[number];
  let comp: PlanComposition = structuredClone(ws.composition);
  let trace: AiTraceRecord | null = null;
  let modelCalled = false;
  const marks = new Map<string, Item['edited_by']>();

  if (rr.outcome === 'NEED_UNMET') {
    // A need nothing meets: the item keeps its pick, flagged for a person; for a stay, the PLAN notice (contracts §7.5).
    const it = option.items.find((x) => x.item_id === target.itemId);
    if (it !== undefined && !it.flags.includes('NEEDS_COORDINATOR')) it.flags.push('NEEDS_COORDINATOR');
    if (rr.notice !== null && !os.screen.notices.includes(rr.notice)) os.screen.notices.push(rr.notice);
    status('STARTED');
  } else {
    // RANKED: FLAG-1 before the model call (K-5); on (or unreadable, K-8): the TURN notice, no tool_status (§2.8).
    // T-057: a cancel that landed during the read wins (nothing is sent after the cancel point).
    const switchedOn = await hc.killSwitchOn(where);
    checkpoint(run);
    if (switchedOn) {
      run.emit('notice', turnNoticeData('KILL_SWITCH', render, p.presentation));
      return { kind: 'KILL_SWITCH', modelCalled: false };
    }
    status('STARTED');
    const slotRecord = option.slots.find((s) => s.slot === target.slot);
    // T47-1 (contracts v1.5.2 §7.5 step 8; review N-2): the re-ranked candidates join the allow-list with the tokens the
    // generator gives any slot candidate: {{provider:…}}, and {{distance:…}} for a stay with a recorded distance to the
    // option's hospital.
    const stayTokens = (id: string): string[] => {
      const stay = target.slot === 'STAY_PRE' || target.slot === 'STAY_RECOVERY' ? ws.candidateSet.stays.find((x) => x.id === id) : undefined;
      return stay !== undefined && option.hospital_id !== null && stay.distances.some((d) => d.hospital_id === option.hospital_id) ? [`{{distance:${id}:${option.hospital_id}}}`] : [];
    };
    const placeholders = [...new Set([...os.placeholders, ...rr.candidates.flatMap((c) => [`{{provider:${c.candidate_id}}}`, ...stayTokens(c.candidate_id)])])];
    const ctx = { option_set_id: target.optionId, slot: target.slot, candidates: rr.candidates.map((c) => ({ candidate_id: c.candidate_id, eligible_reason_codes: c.eligible_reason_codes })), placeholders, items: current.plan.options[target.optionIndex]?.items.map((it) => ({ item_id: it.item_id, slot: it.slot, locked: it.locked, edited_by: it.edited_by })) ?? [], hospital_id: option.hospital_id };
    cx.inputs = ctx;
    const model = await callRegenerate(hc, run, cx, { ws, target, rr: rr.candidates, ctx, language: p.session.language });
    modelCalled = model.calls.length > 0 || cx.stopped.length > 0;
    trace = regenerateTraceRow(hc, { session: p.session, run, target, calls: model.calls, stopped: cx.stopped, failures: model.failures, outcome: model.kind, transportError: model.transportError, inputs: ctx, latency_ms: model.latency_ms });
    if (model.kind !== 'OK') {
      const code = model.kind === 'FALLBACK' ? 'COORDINATOR_FALLBACK' : 'CHANGE_FAILED';
      return await failChange(hc, run, { trace, code, presentation: p.presentation, status, where, modelCalled });
    }
    // Apply the pick: the slot's candidates become the re-ranked list (its working set), the composition takes the pick.
    if (slotRecord !== undefined) slotRecord.candidates = rr.candidates.map((c: RerankCandidate) => ({ candidate_id: c.candidate_id, rank: c.rank, eligible_reason_codes: [...c.eligible_reason_codes] }));
    os.placeholders = placeholders;
    const entry = comp.options.find((c) => c.option_set_id === target.optionId);
    const sel = entry?.selections.find((s) => s.slot === target.slot);
    if (entry !== undefined) {
      if (sel !== undefined) Object.assign(sel, { candidate_id: model.pick.candidate_id, reason_codes: [...model.pick.reason_codes] });
      else entry.selections.push({ slot: target.slot, candidate_id: model.pick.candidate_id, reason_codes: [...model.pick.reason_codes] });
    }
    marks.set(target.itemId, 'AI'); // §2.11: AI on an item whose candidate the model re-chose
  }

  // Cost, USER_EDIT rules with T05-m5, the label rule, render.
  const clock = hc.nowIso();
  const req = current.plan.inputs_snapshot; // the request the version answers (P10 may have changed it)
  const picks = picksOf(os, comp);
  const { costs, runs } = costAndRules({ os, cs: ws.candidateSet, request: req, picks, config: hc.config.pipeline, computedAt: clock, context: 'USER_EDIT' });
  const draft = costAndRules({ os, cs: ws.candidateSet, request: req, picks, config: hc.config.pipeline, computedAt: clock, context: 'AI_DRAFT' }).runs;
  const parentRuns = costAndRules({ os: ws.optionSets, cs: ws.candidateSet, request: req, picks: picksOf(ws.optionSets, ws.composition), config: hc.config.pipeline, computedAt: clock, context: 'AI_DRAFT' }).runs;
  if (t05m5Blocks(runs, draft, parentRuns).length > 0) return await failChange(hc, run, { trace, code: 'CHANGE_FAILED', presentation: p.presentation, status, where, modelCalled });
  // Review X-4 (contracts v1.5.2 §7.2, §7.5 step 7): a NEED_UNMET version changes a flag (and may add a notice), not a
  // provider, a date or a cost, so labels and reason codes stay; only a re-chosen provider relabels (§2.11).
  if (rr.outcome !== 'NEED_UNMET') comp = relabelAfterUserChange(os, comp, target.optionIndex, costs);
  const { plan } = renderUserVersion({ plan: current.plan, os, comp, cs: ws.candidateSet, request: req, config: hc.config.pipeline, clock, costs, runs, editedItemIds: new Set() });
  carryUserMarks(current.plan, plan, marks);
  Object.assign(plan, { ai_trace_id: trace?.id ?? null, validation: trace === null ? { passed: true, attempts: 0, checks_run: [], failures: [] } : { passed: true, attempts: trace.attempts, checks_run: ['V0', 'V1', 'V2', 'V3', 'V4', 'V6', 'V7', 'V8', 'V9', 'V10', 'V11', 'V13', 'V15'], failures: (trace.validation['failures'] as RenderedPlan['validation']['failures']) ?? [] } });
  const before = current.plan.options[target.optionIndex];
  const after = plan.options[target.optionIndex];
  if (before !== undefined && after !== undefined && rr.outcome === 'RANKED' && checkRegenerationApplied(before, after, target.itemId).length > 0) return await failChange(hc, run, { trace, code: 'CHANGE_FAILED', presentation: p.presentation, status, where, modelCalled });

  const diff = planDiff({ parent: current.plan, child: plan, cause: { action: 'REGENERATE_ITEM', via: p.via, option_id: target.optionId, item_id: target.itemId, slot: target.slot, change_type: target.changeType, constraints: effectiveConstraints(target.changeType, target.constraints) }, created_at: clock, undoable: true });
  const version: VersionRecord = { id: hc.newId('ver'), itinerary_id: (await hc.deps.store.getItinerary(p.session.id))?.id as string, n: current.n + 1, parent_n: current.n, created_by: 'USER', diff, ai_trace_id: plan.ai_trace_id, review_state: plan.review_state, plan, working_set: { candidateSet: ws.candidateSet, optionSets: os, composition: comp, costs }, created_at: clock };
  // Every payload is built before anything is stored (§2.8).
  const touched = [target.optionIndex];
  const events: { type: PlanEvent['type']; data: PlanEvent['data'] }[] = [
    { type: 'plan_changed', data: { from_version: current.n, to_version: version.n, diff } },
    ...touched.map((i, k) => ({ type: 'option' as const, data: { ...optionData(plan, i), index: k + 1, count: touched.length } })),
    ...plan.warnings.flatMap((w, i) => (w.option_id === target.optionId ? [{ type: 'warning' as const, data: warningData(plan, i, diff.warnings_added.some((x) => JSON.stringify(x) === JSON.stringify(w))) }] : [])),
    ...(rr.outcome === 'NEED_UNMET' && rr.notice !== null ? planNoticeData(plan, render).filter((n) => n.code === rr.notice).map((data) => ({ type: 'notice' as const, data })) : []),
  ];
  checkpoint(run); // review R-1: nothing is stored after a cancel
  let stored: Awaited<ReturnType<typeof hc.deps.store.appendRunVersion>>;
  try {
    stored = await hc.deps.store.appendRunVersion({ version, trace, run_id: run.run_id });
  } catch (e) {
    if (run.cancelRequested()) throw new RunCancelled(); // review R-4: P13 erased the plan meanwhile; the trace goes alone
    throw e;
  }
  if (!stored.created) return await failChange(hc, run, { trace: null, code: 'CHANGE_FAILED', presentation: p.presentation, status, where, modelCalled });
  for (const e of events) run.emit(e.type, e.data);
  status('FINISHED');
  const changedItemIds = diff.changes.filter((c) => c.item_id !== null).map((c) => c.item_id as string).filter((id, i, a) => a.indexOf(id) === i);
  const placeholders = rr.outcome === 'RANKED' ? [`{{provider:${plan.options[target.optionIndex]?.items.find((it) => it.item_id === target.itemId)?.provider_ref}}}`, `{{cost:${target.itemId}}}`, `{{total:${target.optionId}:excl_hospital}}`] : [];
  return { kind: 'CHANGED', version, changedItemIds, placeholders, modelCalled };
}

/** A failed change: its notice (TURN), `tool_status` FAILED, the trace kept with the run (written by the caller's end). */
async function failChange(hc: HandlerContext, run: RunHandle, p: { trace: AiTraceRecord | null; code: 'CHANGE_FAILED' | 'COORDINATOR_FALLBACK'; presentation: 'BANNER' | 'CHAT_REPLY'; status: (s: 'FAILED') => unknown; where: { request_id: string; plan_id: string; run_id: string }; modelCalled: boolean }): Promise<RegenerateOutcome> {
  if (p.trace !== null) await hc.deps.store.insertTrace(p.trace).catch((e: unknown) => hc.alert({ code: 'STORE_ERROR', error: e, ...p.where }));
  run.emit('notice', turnNoticeData(p.code, hc.config.pipeline.render, p.presentation));
  p.status('FAILED');
  return { kind: p.code === 'CHANGE_FAILED' ? 'CHANGE_FAILED' : 'FALLBACK', modelCalled: p.modelCalled };
}

/** T05-m5 (API §2.11): USER_EDIT BLOCKs, plus outcomes that would BLOCK under AI_DRAFT and were not present in the parent. */
export function t05m5Blocks(userRuns: readonly { results: { rule: string; outcome: string; codes: readonly string[] }[]; blocked: readonly unknown[] }[], draftRuns: typeof userRuns, parentDraft: typeof userRuns): string[] {
  const out: string[] = [];
  userRuns.forEach((r, i) => {
    if (r.blocked.length > 0) out.push(`USER_EDIT:${i}`);
    for (const x of draftRuns[i]?.results ?? []) {
      if (x.outcome !== 'BLOCK') continue;
      const had = parentDraft[i]?.results.some((y) => y.rule === x.rule && y.outcome === 'BLOCK' && JSON.stringify(y.codes) === JSON.stringify(x.codes)) ?? false;
      if (!had) out.push(`${x.rule}:${i}`);
    }
  });
  return out;
}

function refusalError(reason: 'NOT_REGENERABLE' | 'NOT_IN_OPTION' | 'SLOT_LOCKED' | 'CONSTRAINT_NOT_APPLICABLE'): ApiError {
  if (reason === 'NOT_IN_OPTION') return new ApiError('ITEM_NOT_FOUND');
  if (reason === 'SLOT_LOCKED') return new ApiError('ITEM_LOCKED');
  return new ApiError('EDIT_NOT_ALLOWED', { reason }); // C-44: CONSTRAINT_NOT_APPLICABLE is a 422
}

/** The regenerate route with ≤ 2 retries (block R). */
async function callRegenerate(hc: HandlerContext, run: RunHandle, cx: SlotProgress, p: { ws: WorkingSet; target: RegenerateTarget; rr: RerankCandidate[]; ctx: Parameters<typeof validateRegeneration>[0]['context']; language: 'en' | 'bn' }) {
  const { calls, failures } = cx;
  const started = hc.deps.now();
  const ids = new Set(p.rr.map((c) => c.candidate_id));
  const p1 = projectP1(p.ws.candidateSet, '');
  const candidates = { stays: p1.stays.filter((s) => ids.has(s.id)), transfer_operators: p1.transfer_operators.filter((t) => ids.has(t.id)), interpreters: p1.interpreters.filter((t) => ids.has(t.id)), care_providers: p1.care_providers.filter((t) => ids.has(t.id)) };
  const context = { change_request: { change_type: p.target.changeType, constraints: effectiveConstraints(p.target.changeType, p.target.constraints) }, slot: { option_set_id: p.target.optionId, slot: p.target.slot, current_candidate_id: p.target.currentPick, locked_item_ids: p.ctx.items.filter((i) => i.locked).map((i) => i.item_id), candidates: p.rr }, candidates, placeholders: p.ctx.placeholders };
  let retry: string | null = null;
  let transportError: string | null = null;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    let r: LlmResult;
    try {
      // Review R-1, R-9: no call after a cancel; T-053 (J-1(b)): the call takes the run's signal, so a cancel or the
      // budget aborts it in flight. A cancelled call is traced once the run has ended.
      r = await untilCancelled(run, (signal) => hc.deps.pipeline.llm.regenerate({ context, language: p.language, attempt, retry_message: retry }, { signal }), async (late, aborted) => {
        // Review W-4 (T-062): an answer that came back with or after a P16 is a stopped call (CANCEL, its usage), as on P1.
        if (late !== null) cx.stopped.push({ ...lateAnswer(late), cause: 'CANCEL', call: attempt });
        else if (aborted !== null) cx.stopped.push({ ...aborted, cause: 'CANCEL', call: attempt });
      });
    } catch (e) {
      if (e instanceof RunBudgetSpent) {
        // T-053: the run budget is spent: the change ends like a failed call (COORDINATOR_FALLBACK, TURN); no retry.
        if (e.call !== null) cx.stopped.push({ ...e.call, cause: 'BUDGET', call: attempt });
        return { kind: 'FALLBACK' as const, calls, failures, transportError, latency_ms: hc.deps.now() - started };
      }
      if (!(e instanceof LlmTransportError)) throw e;
      transportError = e.code;
      return { kind: 'FALLBACK' as const, calls, failures, transportError, latency_ms: hc.deps.now() - started };
    }
    calls.push(r);
    if (r.stop_reason === 'refusal' || (r.fallback !== null && !hc.config.pipeline.allowed_fallback_models.includes(r.answered_by_model))) return { kind: 'FALLBACK' as const, calls, failures, transportError, latency_ms: hc.deps.now() - started };
    const v = validateRegeneration({ response: { stop_reason: r.stop_reason, output: r.output }, context: p.ctx, language: p.language }, hc.deps.pipeline.validator);
    if (v.passed && v.value !== null) return { kind: 'OK' as const, pick: v.value, calls, failures, transportError, latency_ms: hc.deps.now() - started };
    failures.push(...v.failures.map((f) => ({ ...f, attempt })));
    retry = buildRetryMessage(v.failures);
  }
  return { kind: 'CHANGE_FAILED' as const, calls, failures, transportError, latency_ms: hc.deps.now() - started };
}

/** The REGENERATE ai_traces row (§2.12): codes, counts, the accepted pick; the explanation stays in `output`, never shown (C-20). */
function regenerateTraceRow(hc: HandlerContext, p: { session: PlanSessionRecord; run: RunHandle; target: RegenerateTarget; calls: LlmResult[]; stopped: StoppedCall[]; failures: (Failure & { attempt: number })[]; outcome: string; transportError: string | null; inputs: unknown; latency_ms: number }): AiTraceRecord | null {
  if (p.calls.length === 0 && p.stopped.length === 0 && p.transportError === null) return null;
  const answered = p.calls[p.calls.length - 1];
  const last = answered ?? p.stopped[p.stopped.length - 1];
  // T-053: a stopped call counts as an attempt and adds the usage the transport had reported (P1's rule).
  const sum = (k: 'input_tokens' | 'output_tokens' | 'cache_read_input_tokens' | 'cache_creation_input_tokens') => p.calls.reduce((n, c) => n + c.usage[k], 0) + p.stopped.reduce((n, c) => n + (c.usage?.[k] ?? 0), 0);
  const refused = p.calls.find((c) => c.refusal !== null);
  return {
    id: hc.newId('trc'),
    stage: 'REGENERATE',
    plan_session_id: p.session.id,
    run_id: p.run.run_id,
    prompt_version: last?.prompt_version ?? null,
    model: last?.requested_model ?? null,
    answered_by_model: answered?.answered_by_model ?? null,
    effort: last?.effort ?? null,
    schema_version: last?.schema_version ?? null,
    engine_versions: {},
    flags: { outcome: p.outcome, slot: p.target.slot, option_id: p.target.optionId, change_type: p.target.changeType, transport_error: p.transportError },
    inputs_hash: sha256Text(canonicalJson(p.inputs)),
    retrieved_ids: [],
    output: p.outcome === 'OK' && answered?.output != null ? (JSON.parse(answered.output) as Record<string, unknown>) : null,
    refusal: refused === undefined ? null : { attempt: refused.attempt, category: refused.refusal?.category ?? null },
    validation: { passed: p.outcome === 'OK', failures: p.failures.map((f) => ({ attempt: f.attempt, check: f.check, code: f.code, path: f.path.slice(0, 200) })), ...(p.stopped.length === 0 ? {} : { aborted: stoppedCalls(p.stopped) }) },
    attempts: Math.min(3, p.calls.length + p.stopped.length),
    latency_ms: Math.max(0, Math.round(p.latency_ms)),
    input_tokens: sum('input_tokens'),
    output_tokens: sum('output_tokens'),
    cache_read_tokens: sum('cache_read_input_tokens'),
    cache_creation_tokens: sum('cache_creation_input_tokens'),
    cost_minor: null,
    cost_currency: 'USD',
    reviewer_id: null,
    created_at: hc.nowIso(),
    erased_at: null,
  };
}

// ---------------------------------------------------------------------------------------------------------- P7

export async function regenerateItem(hc: HandlerContext, request: Request, url: URL, route: { plan: string; item: string }, device: string | null, ctx: ResponseContext): Promise<Response> {
  const key = hc.writeChecks(request);
  const body = parseObject(await readBody(request));
  const fields: FieldError[] = unknownFields(body, ['base_version', 'change_type', 'constraints']);
  const base = versionField(body, 'base_version', fields);
  const type = body['change_type'];
  if (type === undefined) fields.push({ path: '/change_type', reason: 'REQUIRED' });
  else if (!CHANGE_TYPES.includes(type as RegenerateChangeType)) fields.push({ path: '/change_type', reason: 'ENUM' });
  const cons = body['constraints'];
  if (cons === undefined) fields.push({ path: '/constraints', reason: 'REQUIRED' });
  else if (!Array.isArray(cons)) fields.push({ path: '/constraints', reason: 'TYPE' });
  else cons.forEach((c, i) => {
    if (!(REGENERATE_CONSTRAINTS as readonly unknown[]).includes(c)) fields.push({ path: `/constraints/${i}`, reason: 'ENUM' });
    else if (cons.indexOf(c) !== i) fields.push({ path: `/constraints/${i}`, reason: 'CONSTRAINT' });
  });
  if (fields.length > 0) throw new ApiError('VALIDATION_FAILED', { fields });
  const session = await hc.ownedSession(route.plan, device);
  const scope = device as string;
  const keyRoute = `POST ${url.pathname}`;
  const requestHash = sha256Text(canonicalJson(body));
  const existing = await hc.deps.store.getIdempotencyKey(scope, keyRoute, key, hc.nowIso());
  if (existing !== null) return reattach(hc, existing, requestHash, ctx);

  const { current } = await editableChecks(hc, { session, base });
  const target = regenerateTarget(current, route.item, type as RegenerateChangeType, cons as RegenerateConstraint[]);
  if (current.working_set == null) throw new ApiError('EDIT_NOT_ALLOWED', { reason: 'NOT_REGENERABLE' });
  // The re-rank's refusals are answered before the stream opens (C-44: CONSTRAINT_NOT_APPLICABLE is a 422).
  const probe = rerankSlot({ candidateSet: current.working_set.candidateSet, optionSets: current.working_set.optionSets, optionSetId: target.optionId, slot: target.slot, changeType: target.changeType, constraints: target.constraints, currentPick: target.currentPick, locked: false });
  if (probe.outcome === 'REFUSED') throw refusalError(probe.reason);
  const nowMs = hc.deps.now();
  const rateKey = `regen:${session.id}`;
  const rate = await hc.deps.rates.take(rateKey, hc.config.regenerate_per_plan_per_hour, HOUR_MS, nowMs);
  if (!rate.allowed) throw new ApiError('RATE_LIMITED', { limit: 'REGENERATIONS', limit_value: hc.config.regenerate_per_plan_per_hour, retry_after_s: rate.retry_after_s });
  const runId = hc.newId('run');
  const at = isoAt(nowMs);
  const begun = await hc.deps.store.beginRun({ run: { id: runId, plan_session_id: session.id, kind: 'REGENERATE', state: 'RUNNING', started_at: at, ended_at: null, last_seq: 0, result: null, terminal: null }, idempotency: { scope_hash: scope, route: keyRoute, key, request_hash: requestHash, response_status: 200, response_ref: null, run_id: runId, created_at: at, expires_at: isoAt(nowMs + KEY_TTL_MS) }, chatTurn: false });
  if (!begun.created) {
    await hc.deps.rates.refund(rateKey, nowMs, HOUR_MS);
    if ('busy' in begun) throw new ApiError('RUN_IN_PROGRESS', { run_id: begun.busy.id });
    return reattach(hc, begun.existing, requestHash, ctx);
  }
  const run = hc.runs.start({ plan_id: session.id, run_id: runId, kind: 'REGENERATE' });
  // Review U-1 (T-057): a regenerate hung outside a model call is ended by the server (after a P16, or past its deadline).
  run.onStuck((why) => closeStuckRun(hc, run, why, { requestId: ctx.requestId }));
  const stream = run.subscribe(0);
  const work = (async () => {
    let out: RegenerateOutcome;
    try {
      out = await regenerateSlot(hc, run, { session, current, target, via: 'UI', requestId: ctx.requestId, presentation: 'BANNER' });
    } catch (e) {
      if (e instanceof RunCancelled) return endCancelled(hc, run, e, false); // review R-1 (P16), R-4 (P13)
      throw e;
    }
    const done: DoneData =
      out.kind === 'CHANGED'
        ? { result: 'VERSION_CREATED', version: out.version.n, parent_version: current.n, outcome: out.version.plan.outcome, option_count: out.version.plan.options.length, review_state: out.version.review_state, no_change_reason: null, model_called: out.modelCalled }
        : { result: 'NO_CHANGE', version: current.n, parent_version: null, outcome: null, option_count: null, review_state: null, no_change_reason: out.kind, model_called: out.kind === 'FALLBACK' || out.kind === 'CHANGE_FAILED' ? true : out.modelCalled };
    await endRun(hc, run, done, out.kind === 'CHANGED' ? 'VERSION_CREATED' : 'NO_CHANGE');
  })().catch(async (e: unknown) => {
    if (run.closedBy() === 'SERVER') return; // the server ended the run already; its late fault changes nothing
    hc.alert({ code: 'HANDLER_ERROR', error: e, request_id: ctx.requestId, plan_id: session.id, run_id: runId });
    await hc.deps.store.finishRun(runId, { state: 'FAILED', ended_at: hc.nowIso(), last_seq: run.nextSeq(), result: 'INTERNAL_ERROR' }).catch(() => undefined);
    if (!run.ended()) run.emit('error', { code: 'INTERNAL_ERROR', retryable: true, retry_after_s: null });
  });
  hc.track(work);
  return hc.sseResponse(stream, ctx, session.id, runId);
}

/** Ends a P7 run: the run row (with its terminal event for replays), then `done`. A failed end is alerted; the run leaves RUNNING. */
export async function endRun(hc: HandlerContext, run: RunHandle, done: DoneData, result: string): Promise<void> {
  if (run.closedBy() === 'SERVER') return; // T-057: the server ended the run while it was hung (closeStuckRun)
  const where = { request_id: null, plan_id: run.plan_id, run_id: run.run_id };
  try {
    await hc.deps.store.finishRunWithTrace(run.run_id, { state: 'DONE', ended_at: hc.nowIso(), last_seq: run.nextSeq(), result, terminal: done as unknown as Record<string, unknown> }, null);
  } catch (e) {
    hc.alert({ code: 'STORE_ERROR', error: e, ...where });
  }
  run.emit('done', done);
}

/** §2.5 for a stream route with a stored terminal event (P7, P10): re-attach (live) or rebuild the terminal event (buffer gone). */
export async function reattach(hc: HandlerContext, key: IdempotencyRecord, requestHash: string, ctx: ResponseContext): Promise<Response> {
  if (key.request_hash !== requestHash) throw new ApiError('IDEMPOTENCY_KEY_REUSED');
  const live = hc.runs.get(key.run_id as string);
  if (live !== null) return hc.sseResponse(live.subscribe(0), ctx, live.plan_id, live.run_id);
  const r = await hc.deps.store.getRun(key.run_id as string);
  if (r === null) throw new ApiError('RUN_NOT_FOUND');
  const envelope = { schema_version: 'PlanEvent.v1' as const, plan_id: r.plan_session_id, run_id: r.id, run_kind: r.kind, seq: Math.max(1, r.last_seq), at: r.ended_at ?? hc.nowIso() };
  const event: PlanEvent = r.state !== 'FAILED' && r.terminal != null ? { ...envelope, type: 'done', data: r.terminal } : { ...envelope, type: 'error', data: { code: 'INTERNAL_ERROR', retryable: true, retry_after_s: null } };
  const text = `id: ${event.seq}\nevent: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
  return hc.sseResponse(new ReadableStream({ start: (c) => { c.enqueue(new TextEncoder().encode(text)); c.close(); } }), ctx, r.plan_session_id, r.id);
}
