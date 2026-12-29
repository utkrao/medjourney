// P5 · Chat turn (stream, CHAT) and P6 · Chat history (WP-16 part 2, T-042a; API contract v1.2 §2.8, §2.9, §2.10,
// §2.12, §4 P5 and its build rules, P6; contracts v1.5 §4.1 PC-8, §5.2 rule 4 K-1; T05-M1, T05-M4, T05-m1, T05-m4).
//
//   POST /api/v1/plans/{plan_id}/messages   {"base_version", "text"}  →  stream (CHAT)
//   GET  /api/v1/plans/{plan_id}/messages   ?after_turn=<n>           →  PlanMessageList.v1
//
// The order of a turn (T05-M1): the raw text is screened in memory, then redacted and stripped; the raw text is then
// dropped and never stored, logged, hashed or sent. Only then is the USER row written and `message`(USER) sent.
// - EMERGENCY always wins, before the stream too: whatever the version, the read-only state, an active run or the turn
//   count, the turn answers message(USER) → notice EMERGENCY (ALERT) → done SCREENED, with no flag read and no model
//   call. If the rows can't be written the three events are still sent (alerted): the safety text must reach the person.
// - A clinical, guarantee or other-person screen: its CHAT_REPLY notice, done SCREENED, no model call (AC-D3).
// - Kill switch (read before the first model call; unreadable counts as on, K-8): the TURN notice, no promise (T05-M4).
// - Model: P3 of base_version, chatHistory() (PC-8), the version's allow-list. get_* tools are answered from the
//   version's candidate set with IDs and booleans only; show_notice ends the reply (any text dropped, T05-m1);
//   request_plan_change opens a form, refuses a locked slot or OTHER, and regenerates a slot as P7 for CHEAPER,
//   DIFFERENT_PROVIDER and ACCESSIBILITY (regenerate.ts, T-042b). At most 3 chat model calls per turn (tool rounds and
//   the reply retry); the regenerate route's own calls are counted in its REGENERATE trace.
// - The reply: V4 on the allow-list (BARE_BRACKET, K-1) and V6–V11; placeholders resolved by the renderer against
//   the version's working set; the resolved text must pass PlanEvent's message rule. A failure is one retry with
//   block R; a second one (or a refusal or a transport error) is the TURN fallback. Never an invalid event.
// - T-053 (C-39, review J-1(b); API v1.2.4): every model call takes the run's abort signal. The run budget
//   (planner.run.budget_s, from the turn's first model call, over its tool rounds, reply retry and change regenerates)
//   aborts the call in flight, or stops the next one, and the turn ends in the TURN fallback (a change already stored
//   stands, with no fallback notice). A cancel aborts the call too. An EMERGENCY notice the model returned before a
//   cancel is still shown and stored: the cancel came too late for it (cancelOutranked).
// - Review W-5 (T-063; C-57, F-46 (1); API v1.2.5): an answer the late-answer guard discards (back after the budget)
//   that carries an EMERGENCY show_notice still shows the ALERT; nothing else in it is used, and the turn ends as the
//   budget makes it end (the TURN fallback notice, or the stored change). Only EMERGENCY goes out before its row (W-2).

import type { CandidateSet } from '../../core/contracts/types/candidate-set.ts';
import type { NoticeCode, Slot } from '../../core/contracts/types/common.ts';
import { REGENERATE_CONSTRAINTS, rerankSlot, type RegenerateChangeType, type RegenerateConstraint } from '../../core/generator/rerank.ts';
import { buildChatView, chatHistory, type ChatTurn } from '../../core/projections/projections.ts';
import { placeholderResolver } from '../../core/render/render.ts';
import { screenMessage, type ScreenResult } from '../../core/safety/screen.ts';
import { failure, type Failure } from '../../core/validator/codes.ts';
import { buildRetryMessage } from '../../core/validator/retry.ts';
import { checkModelText, checkPlaceholders, hasK1Bracket } from '../../core/validator/text-checks.ts';
import { LlmTransportError, type LlmResult, type ToolCall } from '../../llm/types.ts';
import type { HandlerContext } from './context.ts';
import { versionField } from './edits.ts';
import { turnNoticeData } from './events.ts';
import { regenerateSlot, regenerateTarget, type RegenerateTarget } from './regenerate.ts';
import { ApiError, canonicalJson, isoAt, jsonResponse, parseObject, readBody, sha256Text, unknownFields, type FieldError, type ResponseContext } from './http.ts';
import type { RunHandle } from './runs.ts';
import type { AiTraceRecord, IdempotencyRecord, PlanMessageRecord, PlanSessionRecord, VersionRecord } from './store.ts';
import type { DoneData, NoChangeReason, PlanEvent } from './types.ts';
import { NOT_EDITABLE } from './views.ts';
import { endCancelled, lateAnswer, RunBudgetSpent, RunCancelled, stopFlags, stoppedCalls, untilCancelled, type StoppedCall } from './cancel.ts';
import { closeStuckRun } from './supervise.ts';

const DAY_MS = 86_400_000;
const KEY_TTL_MS = DAY_MS; // §2.5
export const CHAT_TEXT_MAX = 1000; // §2.1: chat text 1–1,000 characters
export const REPLY_MAX = 600; // PlanEvent message (ASSISTANT)
/** At most this many model calls in one turn: the first call, tool rounds and the reply retry share it (ai_traces attempts ≤ 3). */
export const MAX_MODEL_CALLS = 3;
const MESSAGES_PAGE = 100; // §3
/** chat-tools.v1.2 show_notice codes. */
const SHOW_NOTICE_CODES: readonly NoticeCode[] = ['CLINICAL_QUESTION', 'EMERGENCY', 'GUARANTEE_REQUEST', 'TOURISM_NOT_AVAILABLE', 'OTHER_PERSON_DATA_REQUEST', 'HEALTH_DETAIL_REMINDER', 'OUT_OF_SCOPE'];
const FORMS = { SHIFT_DATES: 'OPEN_DATES_FORM', CHANGE_TRAVELLERS: 'OPEN_TRAVELLERS_FORM', CHANGE_PACKAGE: 'OPEN_PACKAGE_FORM' } as const;
const GET_TOOLS = ['get_stays', 'get_transfer_rates', 'get_interpreters', 'get_care_options'] as const;

const codePoints = (s: string): number => [...s].length;

/** WP-06 counts as the API's lower-case classes (API §3): only classes that removed something. */
export function apiRedactionCounts(screen: ScreenResult): Record<string, number> {
  const out: Record<string, number> = {};
  const map = { CONTACT: 'contact', DOCUMENT_NUMBER: 'document_number', NAME: 'name' } as const;
  for (const [k, v] of Object.entries(screen.redaction_counts)) if (typeof v === 'number' && v > 0) out[map[k as keyof typeof map]] = v;
  if (screen.health_terms_removed > 0) out['health_detail'] = screen.health_terms_removed;
  return out;
}

type Turn = { session: PlanSessionRecord; base: number; screen: ScreenResult; key: string; scope: string; keyRoute: string; requestHash: string; requestId: string };

// ---------------------------------------------------------------------------------------------------------- P5

export async function chatTurn(hc: HandlerContext, request: Request, url: URL, route: { plan: string }, device: string | null, ctx: ResponseContext): Promise<Response> {
  const key = hc.writeChecks(request);
  const body = parseObject(await readBody(request));
  const fields: FieldError[] = unknownFields(body, ['base_version', 'text']);
  const base = versionField(body, 'base_version', fields);
  const raw = body['text'];
  if (raw === undefined) fields.push({ path: '/text', reason: 'REQUIRED' });
  else if (typeof raw !== 'string') fields.push({ path: '/text', reason: 'TYPE' });
  else if (raw.trim() === '' || codePoints(raw) > CHAT_TEXT_MAX) fields.push({ path: '/text', reason: 'RANGE' });
  if (fields.length > 0) throw new ApiError('VALIDATION_FAILED', { fields });
  const session = await hc.ownedSession(route.plan, device);

  // T05-M1: screen the raw text in memory, then redact and strip; from here only the screen result exists. The key's
  // request hash is taken over the redacted text, so nothing derived from the raw text is ever stored (§2.12).
  const screen = screenMessage(raw as string, hc.deps.pipeline.validator.lexicon);
  delete body['text'];
  const scope = device as string;
  const keyRoute = `POST ${url.pathname}`;
  const requestHash = sha256Text(canonicalJson({ base_version: base, text_redacted: screen.text_redacted }));
  let existing = await hc.deps.store.getIdempotencyKey(scope, keyRoute, key, hc.nowIso());
  let turnKey = key;
  if (screen.route === 'EMERGENCY' && existing !== null && existing.request_hash !== requestHash) {
    // Review R-6 (C-48): an emergency is screened before a reused key is refused, so it gets the emergency text, not a
    // 422. It is filed under a key of its own (emergencyKey), and a retry of it replays that run, counted once.
    turnKey = emergencyKey(key, requestHash);
    existing = await hc.deps.store.getIdempotencyKey(scope, keyRoute, turnKey, hc.nowIso()).catch((e: unknown) => {
      hc.alert({ code: 'STORE_ERROR', error: e, request_id: ctx.requestId, plan_id: session.id, run_id: null });
      return null;
    });
  }
  if (existing !== null) return reattachRun(hc, existing, requestHash, ctx);
  const turn: Turn = { session, base, screen, key: turnKey, scope, keyRoute, requestHash, requestId: ctx.requestId };
  if (screen.route === 'EMERGENCY') return emergencyTurn(hc, turn, ctx);

  // Every other turn, in the P5 build rules' order: read-only (409), C8 (403), base_version (409), the run lock (409),
  // then the daily turn count (429; review N-1). beginRun still refuses a run that started in between (and refunds).
  const { current, sessionView } = await hc.viewOf(session);
  if (sessionView.journey_id !== null) throw new ApiError('PLAN_READ_ONLY', { reason: 'JOURNEY_REQUESTED' }); // after P12 (T-042c)
  if (current !== null && NOT_EDITABLE.includes(current.plan.outcome)) throw new ApiError('PLAN_READ_ONLY', { reason: 'NOT_EDITABLE_OUTCOME' });
  if (session.consent_c8_at === null) throw new ApiError('CONSENT_REQUIRED', { consent: { type: 'C8', reason: 'MISSING' } });
  if (current === null || current.n !== base) throw new ApiError('VERSION_CONFLICT', current === null ? {} : { current_version: current.n });
  if (codePoints(screen.text_redacted) > CHAT_TEXT_MAX) throw new ApiError('VALIDATION_FAILED', { fields: [{ path: '/text', reason: 'RANGE' }] }); // redaction tokens can lengthen a text
  const busy = await hc.deps.store.activeRun(session.id);
  if (busy !== null) throw new ApiError('RUN_IN_PROGRESS', { run_id: busy.id });
  const nowMs = hc.deps.now();
  const turnsKey = `chat:${session.id}`;
  const counted = await hc.deps.rates.take(turnsKey, hc.config.chat_turns_per_plan_per_day, DAY_MS, nowMs);
  if (!counted.allowed) throw new ApiError('RATE_LIMITED', { limit: 'CHAT_TURNS', limit_value: hc.config.chat_turns_per_plan_per_day, retry_after_s: counted.retry_after_s });
  const runId = hc.newId('run');
  const at = isoAt(nowMs);
  let begun;
  try {
    begun = await hc.deps.store.beginRun({
      run: { id: runId, plan_session_id: session.id, kind: 'CHAT', state: 'RUNNING', started_at: at, ended_at: null, last_seq: 0, result: null, terminal: null },
      idempotency: { scope_hash: scope, route: keyRoute, key, request_hash: requestHash, response_status: 200, response_ref: null, run_id: runId, created_at: at, expires_at: isoAt(nowMs + KEY_TTL_MS) },
      chatTurn: true,
    });
  } catch (e) {
    await hc.deps.rates.refund(turnsKey, nowMs, DAY_MS);
    throw e;
  }
  if (!begun.created) {
    await hc.deps.rates.refund(turnsKey, nowMs, DAY_MS); // nothing of this request's own started
    if ('busy' in begun) throw new ApiError('RUN_IN_PROGRESS', { run_id: begun.busy.id });
    return reattachRun(hc, begun.existing, requestHash, ctx);
  }
  const run = hc.runs.start({ plan_id: session.id, run_id: runId, kind: 'CHAT' });
  // Review U-1 (T-057): a turn hung outside a model call is ended by the server (after a P16, or past its deadline).
  run.onStuck((why) => closeStuckRun(hc, run, why, { requestId: turn.requestId }));
  const stream = run.subscribe(0);
  const work = runChat(hc, run, turn, current, begun.turn_n as number).catch(async (e: unknown) => {
    if (run.closedBy() === 'SERVER') return; // the server ended the turn already; its late fault changes nothing
    hc.alert({ code: 'HANDLER_ERROR', error: e, request_id: turn.requestId, plan_id: session.id, run_id: runId });
    await failChatRun(hc, run);
  });
  hc.track(work);
  return hc.sseResponse(stream, ctx, session.id, runId);
}

/** §2.5 for P5: the same key and body re-attach to the run (from seq 1), or rebuild its terminal event once the buffer is gone. */
async function reattachRun(hc: HandlerContext, key: IdempotencyRecord, requestHash: string, ctx: ResponseContext): Promise<Response> {
  if (key.request_hash !== requestHash) throw new ApiError('IDEMPOTENCY_KEY_REUSED');
  const runId = key.run_id as string;
  const live = hc.runs.get(runId);
  if (live !== null) return hc.sseResponse(live.subscribe(0), ctx, live.plan_id, runId);
  const r = await hc.deps.store.getRun(runId);
  if (r === null) throw new ApiError('RUN_NOT_FOUND');
  const envelope = { schema_version: 'PlanEvent.v1' as const, plan_id: r.plan_session_id, run_id: r.id, run_kind: r.kind, seq: Math.max(1, r.last_seq), at: r.ended_at ?? hc.nowIso() };
  const event: PlanEvent = r.state !== 'FAILED' && r.terminal != null ? { ...envelope, type: 'done', data: r.terminal } : { ...envelope, type: 'error', data: { code: 'INTERNAL_ERROR', retryable: true, retry_after_s: null } };
  const text = `id: ${event.seq}\nevent: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
  return hc.sseResponse(new ReadableStream({ start: (c) => { c.enqueue(new TextEncoder().encode(text)); c.close(); } }), ctx, r.plan_session_id, r.id);
}

const noChange = (version: number | null, reason: NoChangeReason, modelCalled: boolean): DoneData => ({ result: 'NO_CHANGE', version, parent_version: null, outcome: null, option_count: null, review_state: null, no_change_reason: reason, model_called: modelCalled });

function userRow(hc: HandlerContext, t: Turn, runId: string, turnN: number, at: string, text: string, version: number | null): PlanMessageRecord {
  return { id: hc.newId('pmsg'), plan_session_id: t.session.id, run_id: runId, turn_n: turnN, role: 'USER', text_redacted: text, redaction_counts: apiRedactionCounts(t.screen), screen_result: t.screen.screen_result, text: null, text_shown: null, notice_code: null, notice_template_id: null, model_called: false, based_on_version_n: version, created_at: at };
}

function noticeRow(hc: HandlerContext, t: Turn, runId: string, turnN: number, at: string, n: ReturnType<typeof turnNoticeData>, modelCalled: boolean, version: number | null): PlanMessageRecord {
  return { id: hc.newId('pmsg'), plan_session_id: t.session.id, run_id: runId, turn_n: turnN, role: 'NOTICE', text_redacted: null, redaction_counts: null, screen_result: null, text: null, text_shown: n.text, notice_code: n.code, notice_template_id: n.template_id, model_called: modelCalled, based_on_version_n: version, created_at: at };
}

/**
 * The key an emergency is filed under when the client's key already holds a different request (review R-6): the key
 * and this request's hash. No client key has this shape (§2.5 keys are a ULID or a UUIDv4), so it can't collide.
 */
export function emergencyKey(key: string, requestHash: string): string {
  return `${key}~emergency~${requestHash}`;
}

/**
 * The EMERGENCY turn (API v1.2 P5 build rules; H-2, H-3, K-2). No check can refuse it, no flag is read, no model is
 * called, and it never ends in `error`: the rows and the ended run are written in one store call, and if that fails
 * the events are still sent with an alert. In a session with no version yet there is no version to file the echo
 * under (PlanEvent `message.version` ≥ 1), so the stream is notice → done and the rows carry no version.
 */
async function emergencyTurn(hc: HandlerContext, t: Turn, ctx: ResponseContext): Promise<Response> {
  const nowMs = hc.deps.now();
  const at = isoAt(nowMs);
  const runId = hc.newId('run');
  const notice = turnNoticeData('EMERGENCY', hc.config.pipeline.render, 'CHAT_REPLY');
  const echo = [...t.screen.text_redacted].slice(0, CHAT_TEXT_MAX).join(''); // never refused: an over-long redacted echo is cut, not rejected
  let version: number | null = null;
  try {
    const itinerary = await hc.deps.store.getItinerary(t.session.id);
    version = itinerary?.current_version_n ?? null;
  } catch (e) {
    hc.alert({ code: 'STORE_ERROR', error: e, request_id: t.requestId, plan_id: t.session.id, run_id: runId });
  }
  try {
    await hc.deps.rates.take(`chat:${t.session.id}`, Number.MAX_SAFE_INTEGER, DAY_MS, nowMs); // counted, never refused
  } catch (e) {
    hc.alert({ code: 'STORE_ERROR', error: e, request_id: t.requestId, plan_id: t.session.id, run_id: runId });
  }
  const done = noChange(version, 'SCREENED', false);
  const seqs = version === null ? 2 : 3;
  let turnN = t.session.chat_turns + 1;
  const user = userRow(hc, t, runId, 0, at, echo, version);
  try {
    const rows = [user, noticeRow(hc, t, runId, 0, at, notice, false, version)].map(({ turn_n: _ignored, ...rest }) => rest);
    const file = (key: string) =>
      hc.deps.store.recordScreenedTurn({
        run: { id: runId, plan_session_id: t.session.id, kind: 'CHAT', state: 'DONE', started_at: at, ended_at: at, last_seq: seqs, result: 'NO_CHANGE', terminal: done as unknown as Record<string, unknown> },
        idempotency: { scope_hash: t.scope, route: t.keyRoute, key, request_hash: t.requestHash, response_status: 200, response_ref: null, run_id: runId, created_at: at, expires_at: isoAt(nowMs + KEY_TTL_MS) },
        messages: rows,
      });
    let filed = await file(t.key);
    // Review R-6: another request took the client's key while this one ran. The emergency is never refused: it is filed
    // under its own key (emergencyKey), so a retry of the same emergency still replays this run.
    if (!filed.created && filed.existing.request_hash !== t.requestHash && !t.key.includes('~emergency~')) filed = await file(emergencyKey(t.key, t.requestHash));
    if (!filed.created) return reattachRun(hc, filed.existing, t.requestHash, ctx); // a duplicate of this emergency filed it first
    turnN = filed.turn_n;
  } catch (e) {
    hc.alert({ code: 'STORE_ERROR', error: e, request_id: t.requestId, plan_id: t.session.id, run_id: runId });
  }
  const run = hc.runs.start({ plan_id: t.session.id, run_id: runId, kind: 'CHAT' });
  const stream = run.subscribe(0);
  if (version !== null) run.emit('message', { message_id: user.id, turn_n: turnN, role: 'USER', text_source: 'USER_REDACTED', text: echo, redaction_counts: apiRedactionCounts(t.screen), version });
  run.emit('notice', notice);
  run.emit('done', done);
  return hc.sseResponse(stream, ctx, t.session.id, runId);
}

/** `fallback.emergency` (review W-5): the discarded late answer carried an EMERGENCY `show_notice`, shown before the fallback. */
type ChatOutcome = { kind: 'reply'; unresolved: string; shown: string; reason: NoChangeReason } | { kind: 'notice'; code: NoticeCode } | { kind: 'fallback'; reason: string; emergency?: boolean } | { kind: 'change_ended'; reason: NoChangeReason; code: NoticeCode } | { kind: 'cancelled' };

/** The body of a non-emergency turn, after the run is claimed. */
async function runChat(hc: HandlerContext, run: RunHandle, t: Turn, current: VersionRecord, turnN: number): Promise<void> {
  const render = hc.config.pipeline.render;
  const plan = current.plan;
  const at = () => hc.nowIso();
  const where = { request_id: t.requestId, plan_id: t.session.id, run_id: run.run_id };

  // Step 4: the USER row, then message(USER). The row is written with model_called false (rows are never updated).
  const user = userRow(hc, t, run.run_id, turnN, at(), t.screen.text_redacted, t.base);
  const earlier = (await hc.deps.store.listMessages(t.session.id, { afterTurn: null, limit: Number.MAX_SAFE_INTEGER })).filter((m) => m.turn_n < turnN);
  // Review V-4 (T-058, T-061): the server ended the turn while it waited on that read (the watchdog, or P16 + grace):
  // its stream is over and its USER row is no longer written (the store would refuse it too, V-2 (a)).
  if (run.closedBy() === 'SERVER') return;
  await hc.deps.store.appendMessages([user]);
  run.emit('message', { message_id: user.id, turn_n: turnN, role: 'USER', text_source: 'USER_REDACTED', text: user.text_redacted, redaction_counts: user.redaction_counts, version: t.base });
  // T-057: a run stopped while it waited on the store (P16, or the watchdog) ends here: nothing more stored or sent.
  if (run.cancelRequested()) return endCancelled(hc, run, new RunCancelled(), false);

  /** Review U-1 (T-057), V-2 (b) (T-058, T-061): a turn the server ended keeps only its paid call's trace (with its stop flags). */
  const traceAlone = async (trace: AiTraceRecord | null): Promise<void> => {
    if (trace !== null) await hc.deps.store.insertTrace({ ...trace, flags: { ...trace.flags, ...stopFlags(run) } }).catch((x: unknown) => hc.alert({ code: 'STORE_ERROR', error: x, ...where }));
  };
  const end = async (rows: PlanMessageRecord[], events: { type: PlanEvent['type']; data: PlanEvent['data'] }[], done: DoneData, trace: AiTraceRecord | null): Promise<void> => {
    if (run.closedBy() === 'SERVER') return traceAlone(trace);
    // Review V-3 (b) (T-058, T-061): an EMERGENCY notice goes out before its row is written, so a slow or failed write
    // (or the server ending the turn while it waits: the cancel grace, the watchdog) can never keep the ALERT from the
    // person. The row follows; if it can't be stored, that is alerted, never thrown, as on the screened emergency route.
    const urgent = events.filter((e) => e.type === 'notice' && (e.data as { code?: unknown }).code === 'EMERGENCY');
    for (const e of urgent) run.emit(e.type, e.data);
    /** The rows' write failed after the EMERGENCY notice went out: only EMERGENCY goes out without its row (W-2). */
    let rowsLost = false;
    try {
      if (rows.length > 0) await hc.deps.store.appendMessages(rows);
    } catch (e) {
      rowsLost = true;
      if (urgent.length > 0) hc.alert({ code: 'STORE_ERROR', error: e, ...where }); // shown, but its row is missing
      // Review R-4: P13 erased the plan meanwhile (the run was aborted): the paid call's trace goes alone (stored erased
      // by the store's tombstone), and the run ends quietly. V-2 (T-061): so does a run the server ended while this
      // write waited (the store refuses rows of an ended run).
      if (run.cancelRequested()) {
        if (run.closedBy() === 'SERVER') return traceAlone(trace);
        if (trace !== null) await hc.deps.store.insertTrace(trace).catch((x: unknown) => hc.alert({ code: 'STORE_ERROR', error: x, ...where }));
        return;
      }
      if (urgent.length === 0) throw e;
      // V-3 (b): the EMERGENCY notice is out; the turn ends as it would have, its row's failure alerted above.
    }
    // V-2 (b): the server ended the turn while the rows were being written (they landed first): the run row is the
    // server's now, so the trace goes alone, never with a second end of the run.
    if (run.closedBy() === 'SERVER') return traceAlone(trace);
    for (const e of events) if (!urgent.includes(e) && !rowsLost) run.emit(e.type, e.data);
    try {
      await hc.deps.store.finishRunWithTrace(run.run_id, { state: 'DONE', ended_at: at(), last_seq: run.nextSeq(), result: done.result, terminal: done as unknown as Record<string, unknown> }, trace);
    } catch (e) {
      // What was shown stands (§2.8); the run row must still leave RUNNING, or the plan stays locked.
      hc.alert({ code: 'STORE_ERROR', error: e, ...where });
      await hc.deps.store.finishRun(run.run_id, { state: 'DONE', ended_at: at(), last_seq: run.nextSeq(), result: done.result }).catch((x: unknown) => hc.alert({ code: 'STORE_ERROR', error: x, ...where }));
    }
    run.emit('done', done);
  };
  const noticeEnd = (code: NoticeCode, reason: NoChangeReason, modelCalled: boolean, trace: AiTraceRecord | null) => {
    const n = turnNoticeData(code, render, 'CHAT_REPLY');
    return end([noticeRow(hc, t, run.run_id, turnN, at(), n, modelCalled, t.base)], [{ type: 'notice', data: n }], noChange(t.base, reason, modelCalled), trace);
  };

  // Step 5: a refusal screen ends the turn (AC-D3); the health reminder comes first and the turn goes on.
  if (!t.screen.send_to_model) return noticeEnd(t.screen.screen_result as NoticeCode, 'SCREENED', false, null);
  if (t.screen.route === 'HEALTH_DETAIL_REMINDER') {
    const n = turnNoticeData('HEALTH_DETAIL_REMINDER', render, 'CHAT_REPLY');
    await hc.deps.store.appendMessages([noticeRow(hc, t, run.run_id, turnN, at(), n, false, t.base)]);
    run.emit('notice', n);
    if (run.cancelRequested()) return endCancelled(hc, run, new RunCancelled(), false);
  }
  // Step 6: the kill switch, read before the first model call (K-8: unreadable counts as on; T-057: no answer in time
  // counts as on too). A cancel that landed during the read wins: no kill-switch notice after the cancel point.
  const switchedOff = !(await hc.killSwitchOn(where));
  if (run.cancelRequested()) return endCancelled(hc, run, new RunCancelled(), false);
  if (!switchedOff) return noticeEnd('KILL_SWITCH', 'KILL_SWITCH', false, null);

  // Step 7: the model. A version without a working set (or a P3 that breaks its schema) is a code or data fault.
  const ws = current.working_set;
  if (ws == null) throw new ChatSetupError('the version has no working set');
  const view = buildChatView(plan, hc.deps.pipeline.validator.checker);
  const history = chatHistory(plan, answeredTurns(earlier));
  let allow = new Set(ws.optionSets.placeholders);
  let resolve = placeholderResolver({ candidateSet: ws.candidateSet, optionSets: ws.optionSets, costs: ws.costs, config: render });
  /** The version a chat change made (T-042b): the reply resolves against it, and the turn ends VERSION_CREATED. */
  let changed: VersionRecord | null = null;
  const calls: LlmResult[] = [];
  /** T-053: sent calls the run's signal stopped (a cancel or the budget), for the trace. */
  const stopped: StoppedCall[] = [];
  const failures: (Failure & { attempt: number })[] = [];
  const toolNames: string[] = [];
  const rounds: { calls: ToolCall[]; results: { tool_use_id: string; content: unknown }[] }[] = [];
  let retry: string | null = null;
  let changeReason: NoChangeReason = 'ANSWERED';
  /** Review X-2: regenerate calls made in this turn, held to planner.chat.max_slots_per_change across every call (§2.7). */
  let regenerates = 0;
  let transportError: string | null = null;
  let textDropped = false;
  const started = hc.deps.now();

  // Review R-1 (P16) and R-4 (P13): a cancel ends the turn CANCELLED with nothing more stored; the calls' trace (a late
  // one included) is written once the run has ended.
  const cancelEnd = async (e: RunCancelled): Promise<void> => {
    e.after.push(async () => {
      if (calls.length === 0 && stopped.length === 0 && transportError === null) return;
      const tr = chatTraceRow(hc, { run, t, calls, stopped, failures, toolNames, outcome: { kind: 'cancelled' }, textDropped, transportError, inputs: { view, history, placeholders: [...allow], text_redacted: t.screen.text_redacted }, latency_ms: hc.deps.now() - started });
      await hc.deps.store.insertTrace({ ...tr, flags: { ...tr.flags, ...stopFlags(run) } });
    });
    await endCancelled(hc, run, e, calls.length > 0 || stopped.length > 0);
  };
  let outcome: ChatOutcome;
  try {
    outcome = await (async (): Promise<ChatOutcome> => {
    for (let attempt = 1; calls.length < MAX_MODEL_CALLS; ) {
      let r: LlmResult;
      /** Review U-8 (T-057): this call's place among the turn's chat calls (1–3), so its trace entry is unique. */
      const callNo = calls.length + stopped.length + 1;
      try {
        // Review R-1, R-9: no call after a cancel; T-053 (J-1(b)): the call takes the run's signal, so a cancel or the
        // budget aborts it in flight. A cancelled call is traced once the run has ended.
        r = await untilCancelled(run, (signal) => hc.deps.pipeline.llm.chat({ view, history, placeholders: [...allow], text_redacted: t.screen.text_redacted, tool_rounds: rounds, language: t.session.language, attempt, retry_message: retry }, { signal }), async (late, aborted) => {
          // Review W-4 (T-062): an answer that came back with or after a P16 is a stopped call (CANCEL, its usage), as on P1.
          if (late !== null) stopped.push({ ...lateAnswer(late), cause: 'CANCEL', call: callNo });
          else if (aborted !== null) stopped.push({ ...aborted, cause: 'CANCEL', call: callNo });
        });
      } catch (e) {
        if (e instanceof RunCancelled && e.arrived !== null && emergencyNoticeIn(e.arrived)) {
          // Review V-3 (a) (T-058, T-061): an EMERGENCY show_notice that resolved with the cancel goes on to the
          // closing check, where C-54's rule (cancelOutranked) shows and stores it. Anything else is dropped (R-1).
          r = e.arrived;
        } else if (e instanceof RunBudgetSpent) {
          // T-053: the run budget is spent: the turn ends in the TURN fallback (or, after a stored change, with the change).
          if (e.call !== null) stopped.push({ ...e.call, cause: 'BUDGET', call: callNo });
          // Review W-5 (T-062; C-57, F-46 (1)): an answer the late-answer guard discarded may still carry an EMERGENCY
          // show_notice: the ALERT is shown before the fallback, and nothing else from that answer is used (no reply,
          // other notice, change or tool round). The same checks as an answered show_notice: no refusal, a cleared model.
          const late = e.answer;
          const emergency = late !== null && emergencyNoticeIn(late) && (late.fallback === null || hc.config.pipeline.allowed_fallback_models.includes(late.answered_by_model));
          return { kind: 'fallback', reason: 'RUN_BUDGET', ...(emergency ? { emergency: true } : {}) };
        } else if (!(e instanceof LlmTransportError)) {
          throw e;
        } else {
          transportError = e.code;
          return { kind: 'fallback', reason: 'TRANSPORT_ERROR' };
        }
      }
      calls.push(r);
      if (r.stop_reason === 'refusal') return { kind: 'fallback', reason: 'REFUSAL' };
      if (r.fallback !== null && !hc.config.pipeline.allowed_fallback_models.includes(r.answered_by_model)) return { kind: 'fallback', reason: 'FALLBACK_MODEL_NOT_CLEARED' };
      const notice = r.tool_calls.find((c) => c.name === 'show_notice');
      if (notice !== undefined) {
        const code = (notice.input as { code?: unknown } | null)?.code;
        textDropped = (r.text ?? '').trim() !== '' || r.tool_calls.length > 1; // T05-m1: a notice ends the reply; logged, never shown
        toolNames.push('show_notice');
        return SHOW_NOTICE_CODES.includes(code as NoticeCode) ? { kind: 'notice', code: code as NoticeCode } : { kind: 'fallback', reason: 'INVALID_TOOL_INPUT' };
      }
      if (r.tool_calls.length > 0) {
        const results: { tool_use_id: string; content: unknown }[] = [];
        for (const c of r.tool_calls) {
          toolNames.push(c.name);
          const step = toolStep(c, (changed ?? current).plan, ws.candidateSet);
          if (step === null) return { kind: 'fallback', reason: 'INVALID_TOOL_INPUT' };
          if (step.needsRegenerate) {
            // API §4 P5 request_plan_change → regenerate that slot as P7 (T-042b), in this run, one version per change.
            const base = changed ?? current;
            run.emit('tool_status', { tool: 'request_plan_change', state: 'STARTED', option_id: step.option_id, slot: step.slot });
            const chosen = chatChangeTarget(base, step);
            if ('reason' in chosen) {
              run.emit('tool_status', { tool: 'request_plan_change', state: 'FINISHED', option_id: step.option_id, slot: step.slot });
              results.push({ tool_use_id: c.id, content: { changed: false, reason: chosen.reason, changed_item_ids: [], placeholders: [] } });
              continue;
            }
            if (regenerates >= hc.config.chat_max_slots_per_change) {
              // Review X-2: past the turn's slot cap, the model is told so; nothing is regenerated or stored.
              run.emit('tool_status', { tool: 'request_plan_change', state: 'FINISHED', option_id: step.option_id, slot: step.slot });
              results.push({ tool_use_id: c.id, content: { changed: false, reason: 'SLOT_LIMIT', changed_item_ids: [], placeholders: [] } });
              continue;
            }
            const rate = await hc.deps.rates.take(`regen:${t.session.id}`, hc.config.regenerate_per_plan_per_hour, 3_600_000, hc.deps.now());
            if (!rate.allowed) {
              run.emit('tool_status', { tool: 'request_plan_change', state: 'FINISHED', option_id: step.option_id, slot: step.slot });
              results.push({ tool_use_id: c.id, content: { changed: false, reason: 'LIMIT_REACHED', changed_item_ids: [], placeholders: [] } });
              continue;
            }
            regenerates++;
            let out: Awaited<ReturnType<typeof regenerateSlot>>;
            try {
              out = await regenerateSlot(hc, run, { session: t.session, current: base, target: chosen.target, via: 'CHAT', requestId: t.requestId, presentation: 'CHAT_REPLY' });
            } catch (e) {
              if (e instanceof RunCancelled) run.emit('tool_status', { tool: 'request_plan_change', state: 'FAILED', option_id: step.option_id, slot: step.slot });
              throw e;
            }
            if (out.kind !== 'CHANGED') {
              run.emit('tool_status', { tool: 'request_plan_change', state: out.kind === 'NO_ALTERNATIVE' ? 'FINISHED' : 'FAILED', option_id: step.option_id, slot: step.slot });
              // The regenerate's notice ended the reply (§2.8). In a chat turn the chat model was called already, so a
              // kill switch met at the regenerate call ends as CHANGE_FAILED (KILL_SWITCH requires model_called false).
              const code: NoticeCode = out.kind === 'NO_ALTERNATIVE' ? 'NO_ALTERNATIVE' : out.kind === 'FALLBACK' ? 'COORDINATOR_FALLBACK' : out.kind === 'KILL_SWITCH' ? 'KILL_SWITCH' : 'CHANGE_FAILED';
              return { kind: 'change_ended', reason: out.kind === 'NO_ALTERNATIVE' ? 'NO_ALTERNATIVE' : out.kind === 'FALLBACK' ? 'FALLBACK' : 'CHANGE_FAILED', code };
            }
            changed = out.version;
            const nws = out.version.working_set as NonNullable<VersionRecord['working_set']>;
            allow = new Set(nws.optionSets.placeholders);
            resolve = placeholderResolver({ candidateSet: nws.candidateSet, optionSets: nws.optionSets, costs: nws.costs, config: render });
            run.emit('tool_status', { tool: 'request_plan_change', state: 'FINISHED', option_id: step.option_id, slot: step.slot });
            results.push({ tool_use_id: c.id, content: { changed: true, reason: 'CHANGED', changed_item_ids: out.changedItemIds, placeholders: out.placeholders } });
            continue;
          }
          run.emit('tool_status', { tool: c.name, state: 'STARTED', option_id: step.option_id, slot: step.slot });
          if (step.action !== null) run.emit('action_required', { action: step.action, option_id: step.option_id });
          run.emit('tool_status', { tool: c.name, state: 'FINISHED', option_id: step.option_id, slot: step.slot });
          if (step.reason !== null) changeReason = step.reason;
          results.push({ tool_use_id: c.id, content: step.result });
        }
        rounds.push({ calls: r.tool_calls, results });
        continue; // the model answers with the tool results
      }
      // The reply (step 8): V4 on the allow-list (BARE_BRACKET, K-1), V6–V11, then resolve and the message rule.
      const reply = r.text ?? '';
      const found = reply.trim() === '' ? [failure('V10', 'EMPTY', '')] : [...checkPlaceholders(reply, '', allow, null), ...checkModelText(reply, '', t.session.language, hc.deps.pipeline.validator.lexicon)];
      let shown = '';
      if (found.length === 0) {
        try {
          shown = resolve(reply);
        } catch {
          found.push(failure('V4', 'UNKNOWN_PLACEHOLDER', ''));
        }
        if (found.length === 0) found.push(...resolvedReplyProblems(shown));
      }
      if (found.length === 0) return { kind: 'reply', unresolved: reply, shown, reason: changeReason };
      failures.push(...found.map((f) => ({ ...f, attempt })));
      if (attempt >= 2) return { kind: 'fallback', reason: 'VALIDATION_FAILED' };
      attempt = 2;
      retry = buildRetryMessage(found);
    }
    return { kind: 'fallback', reason: 'TOO_MANY_CALLS' };
  })();
  } catch (e) {
    if (e instanceof RunCancelled) return cancelEnd(e);
    throw e;
  }
  // Review R-1: no reply or notice after the cancel point, except an EMERGENCY notice that arrived first (T-053, API v1.2.4).
  if (run.cancelRequested() && !cancelOutranked(outcome, run)) return cancelEnd(new RunCancelled());

  const modelCalled = calls.length > 0 || stopped.length > 0;
  const trace = modelCalled || transportError !== null ? chatTraceRow(hc, { run, t, calls, stopped, failures, toolNames, outcome, textDropped, transportError, inputs: { view, history, placeholders: [...allow], text_redacted: t.screen.text_redacted }, latency_ms: hc.deps.now() - started }) : null;
  // A change version stands once stored (§2.8): its turn ends VERSION_CREATED, with the reply if one passed, and no
  // fallback notice if the reply failed (API §4 P5 step 8: "the What changed card stands").
  const created = changed;
  const doneFor = (reason: NoChangeReason): DoneData => (created === null ? noChange(t.base, reason, true) : { result: 'VERSION_CREATED', version: created.n, parent_version: created.parent_n, outcome: created.plan.outcome, option_count: created.plan.options.length, review_state: created.review_state, no_change_reason: null, model_called: true });
  if (outcome.kind === 'change_ended') {
    // The regenerate emitted its notice; the chat keeps it as the turn's NOTICE row, text as shown (T05-m6).
    const n = turnNoticeData(outcome.code, render, 'CHAT_REPLY');
    return end([noticeRow(hc, t, run.run_id, turnN, at(), n, true, created?.n ?? t.base)], [], doneFor(outcome.reason), trace);
  }
  if (outcome.kind === 'notice') {
    if (created === null) return noticeEnd(outcome.code, 'NOTICE_SHOWN', true, trace);
    // Review X-1 (T-045, Major): a show_notice after a stored change is still shown, EMERGENCY above all (an ALERT with
    // India's number; the model is the second line behind the lexicon, C-18). §2.8 CHAT ends the model phase with one
    // notice after the change blocks; only the fallback notice is left out once a change stands (§4 P5 step 8). Its
    // NOTICE row is written (text as shown, T05-m6), and the turn ends VERSION_CREATED: the change stands.
    const n = turnNoticeData(outcome.code, render, 'CHAT_REPLY');
    return end([noticeRow(hc, t, run.run_id, turnN, at(), n, true, created.n)], [{ type: 'notice', data: n }], doneFor('NOTICE_SHOWN'), trace);
  }
  if (outcome.kind === 'fallback' && outcome.emergency === true) {
    // Review W-5 (API v1.2.5 P5 build rules, §2.8): the ALERT first, then the turn ends as the budget makes it end: the
    // TURN fallback notice and `done` FALLBACK, or, after a stored change, the change with no fallback notice (step 8).
    const alertNotice = turnNoticeData('EMERGENCY', render, 'CHAT_REPLY');
    const alertRow = noticeRow(hc, t, run.run_id, turnN, at(), alertNotice, true, created?.n ?? t.base);
    if (created !== null) return end([alertRow], [{ type: 'notice', data: alertNotice }], doneFor('FALLBACK'), trace);
    const fb = turnNoticeData('COORDINATOR_FALLBACK', render, 'CHAT_REPLY');
    return end([alertRow, noticeRow(hc, t, run.run_id, turnN, at(), fb, true, t.base)], [{ type: 'notice', data: alertNotice }, { type: 'notice', data: fb }], noChange(t.base, 'FALLBACK', true), trace);
  }
  if (outcome.kind === 'fallback') return created === null ? noticeEnd('COORDINATOR_FALLBACK', 'FALLBACK', true, trace) : end([], [], doneFor('FALLBACK'), trace);
  const version = created?.n ?? t.base;
  const row: PlanMessageRecord = { id: hc.newId('pmsg'), plan_session_id: t.session.id, run_id: run.run_id, turn_n: turnN, role: 'ASSISTANT', text_redacted: null, redaction_counts: null, screen_result: null, text: outcome.unresolved, text_shown: outcome.shown, notice_code: null, notice_template_id: null, model_called: true, based_on_version_n: version, created_at: at() };
  return end([row], [{ type: 'message', data: { message_id: row.id, turn_n: turnN, role: 'ASSISTANT', text_source: 'MODEL_VALIDATED', text: outcome.shown, redaction_counts: null, version } }], doneFor(outcome.reason), trace);
}

/**
 * T-053 (API v1.2.4 §4 P5 build rules, P16): which rule wins when a P16 cancel lands after the model's answer arrived but
 * before the turn's closing rows are stored. The cancel wins (R-1: nothing stored or sent after the cancel point) for
 * every outcome but one: an EMERGENCY `show_notice` the model returned before the cancel is still shown (an ALERT with
 * India's number) and stored, and the turn ends as it would have (`done` NOTICE_SHOWN, or VERSION_CREATED after a stored
 * change, X-1): the cancel came too late for it, as a P1 cancel that lands during the commit. Emergency always wins
 * (P5 build rules); the model is the second line behind the lexicon screen (C-18). Nothing is sent to the model after
 * the cancel either way (R-9). P13 is different: its abort has already ended the stream and erases the plan.
 * Review W-5 (API v1.2.5): the same holds for the EMERGENCY a discarded late answer carried (the budget's outcome,
 * `fallback` with `emergency`): a cancel after it came back is too late for it, and the turn ends as the budget makes it.
 */
export function cancelOutranked(outcome: { kind: string; code?: NoticeCode; emergency?: boolean }, run: Pick<RunHandle, 'ended'>): boolean {
  return ((outcome.kind === 'notice' && outcome.code === 'EMERGENCY') || (outcome.kind === 'fallback' && outcome.emergency === true)) && !run.ended();
}

/** Review V-3 (a) (T-061): the answer's (first) `show_notice` asks for EMERGENCY, and it is no refusal. */
function emergencyNoticeIn(r: LlmResult): boolean {
  if (r.refusal !== null) return false;
  const notice = r.tool_calls.find((c) => c.name === 'show_notice');
  return (notice?.input as { code?: unknown } | null | undefined)?.code === 'EMERGENCY';
}

/**
 * The resolved reply against PlanEvent's `message` rule (API §4 P5 reply checks): at most 600 characters and none of the
 * 30 bracket characters, nor an NFKC form of one (review X-3; contracts v1.5.2 §5.2 rule 4). A resolved record value
 * (a name) can bring one in, so the check runs after placeholders are resolved; a failure is a retry, never an event.
 */
export function resolvedReplyProblems(shown: string): Failure[] {
  if (codePoints(shown) > REPLY_MAX) return [failure('V10', 'TOO_LONG', '')];
  return hasK1Bracket(shown) ? [failure('V4', 'BARE_BRACKET', '')] : [];
}

const CHAT_SLOT_ORDER = ['STAY_RECOVERY', 'STAY_PRE', 'TRANSFER', 'INTERPRETER', 'CARE_PHYSIO'] as const;

/**
 * The slot a chat change regenerates (API §4 P5 request_plan_change). A named slot of a named option, or else the first
 * unlocked slot (in CHAT_SLOT_ORDER, options in rank order) whose re-rank finds a candidate; this build changes one slot
 * per request (≤ planner.chat.max_slots_per_change). Nothing to change: a tool result reason (C-44: a refusal of the
 * re-rank is `{changed: false, reason}` here, never an error).
 */
export function chatChangeTarget(v: VersionRecord, step: ToolStep): { target: RegenerateTarget } | { reason: string } {
  const ws = v.working_set;
  const req = step.regenerate;
  if (ws == null || req === null) return { reason: 'NOT_SUPPORTED' };
  const options = v.plan.options.filter((o) => req.optionId === null || o.option_id === req.optionId);
  const slots = req.slot === null ? CHAT_SLOT_ORDER : [req.slot];
  let fallback: { target: RegenerateTarget } | null = null;
  let firstReason: string | null = null;
  for (const o of options) {
    for (const slot of slots) {
      const item = o.items.find((it) => it.slot === slot);
      if (item === undefined) continue;
      if (o.items.some((it) => it.slot === slot && it.locked)) {
        firstReason ??= 'SLOT_LOCKED';
        continue;
      }
      const target = regenerateTarget(v, item.item_id, req.changeType, req.constraints);
      const probe = rerankSlot({ candidateSet: ws.candidateSet, optionSets: ws.optionSets, optionSetId: o.option_id, slot: slot as Slot, changeType: req.changeType, constraints: req.constraints, currentPick: item.provider_ref, locked: false });
      if (probe.outcome === 'RANKED') return { target };
      if (probe.outcome === 'REFUSED') firstReason ??= probe.reason;
      else fallback ??= { target };
    }
  }
  return fallback ?? { reason: firstReason ?? 'NOT_IN_OPTION' };
}

/** A fault before any model call (no working set, a P3 that breaks its schema): a stream error with an alert, nothing promised. */
class ChatSetupError extends Error {
  override name = 'ChatSetupError';
}

/** A run that fails on our side: FAILED, a stream `error` (retryable). The turn stays counted (the user's text was accepted). */
async function failChatRun(hc: HandlerContext, run: RunHandle): Promise<void> {
  try {
    await hc.deps.store.finishRun(run.run_id, { state: 'FAILED', ended_at: hc.nowIso(), last_seq: run.nextSeq(), result: 'INTERNAL_ERROR' });
  } catch {
    // already alerted by the caller; the stream still ends
  } finally {
    if (!run.ended()) run.emit('error', { code: 'INTERNAL_ERROR', retryable: true, retry_after_s: null });
  }
}

/**
 * The earlier turns the model may see (API v1.2 P5 build rules): each turn that ended in an ASSISTANT reply, as its
 * USER text_redacted then the stored unresolved reply, in turn order. Turns with no reply are left out.
 */
export function answeredTurns(rows: readonly PlanMessageRecord[]): ChatTurn[] {
  const out: ChatTurn[] = [];
  const turns = [...new Set(rows.map((r) => r.turn_n))].sort((a, b) => a - b);
  for (const n of turns) {
    const user = rows.find((r) => r.turn_n === n && r.role === 'USER');
    const reply = rows.find((r) => r.turn_n === n && r.role === 'ASSISTANT');
    if (user?.text_redacted != null && reply?.text != null) out.push({ role: 'user', text: user.text_redacted }, { role: 'assistant', text: reply.text });
  }
  return out;
}

type ToolStep = { result: unknown; option_id: string | null; slot: string | null; action: 'OPEN_DATES_FORM' | 'OPEN_TRAVELLERS_FORM' | 'OPEN_PACKAGE_FORM' | null; reason: NoChangeReason | null; needsRegenerate: boolean; regenerate: { optionId: string | null; slot: string | null; changeType: RegenerateChangeType; constraints: RegenerateConstraint[] } | null };

const isObj = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

/**
 * One tool call (chat-tools.v1.2), answered by code. Results carry IDs, booleans and placeholders only (projection P1:
 * no price, distance figure, name or date). Strict tools guarantee the shape; the meaning is checked again here, and a
 * call that fails (an unknown tool, another hub, an option not in the plan) returns null: the turn falls back.
 */
export function toolStep(call: ToolCall, plan: VersionRecord['plan'], cs: CandidateSet): ToolStep | null {
  const input = call.input;
  if (!isObj(input)) return null;
  const hub = cs.hub?.code ?? null;
  const none = { option_id: null, slot: null, action: null, reason: null, needsRegenerate: false, regenerate: null } as const;
  if ((GET_TOOLS as readonly string[]).includes(call.name) && input['hub'] !== hub) return null;
  switch (call.name) {
    case 'get_stays': {
      const near = typeof input['near_hospital_id'] === 'string' ? input['near_hospital_id'] : null;
      const needs = Array.isArray(input['needs']) ? input['needs'] : [];
      const stays = cs.stays
        .filter((s) => s.verification_status === 'VERIFIED')
        .map((s) => ({ stay_id: s.id, kitchen: s.features.kitchen, step_free: s.accessibility.step_free, accessible_room: s.accessibility.accessible_room, vegetarian_friendly: s.features.vegetarian_friendly, halal_friendly: s.features.halal_friendly, near_hospital: near === null ? null : s.distances.some((d) => d.hospital_id === near && d.km <= 1.5), placeholder: `{{provider:${s.id}}}` }))
        .filter((s) => needs.every((n) => (n === 'KITCHEN' ? s.kitchen : n === 'ACCESSIBLE' ? s.step_free && s.accessible_room : n === 'NEAR_HOSPITAL' ? s.near_hospital === true : n === 'VEGETARIAN_FRIENDLY' ? s.vegetarian_friendly : n === 'HALAL_FRIENDLY' ? s.halal_friendly : false)))
        .slice(0, 5);
      return { ...none, result: { stays } };
    }
    case 'get_transfer_rates': {
      const ops = cs.transfer_operators.filter((o) => o.verification_status === 'VERIFIED' && (input['wheelchair'] !== true || o.wheelchair_vehicle)).map((o) => ({ operator_id: o.id, wheelchair_vehicle: o.wheelchair_vehicle, placeholder: `{{provider:${o.id}}}` }));
      return { ...none, result: { operators: ops } };
    }
    case 'get_interpreters': {
      const lang = typeof input['language'] === 'string' ? input['language'] : '';
      return { ...none, result: { interpreters: cs.interpreters.filter((i) => i.verification_status === 'VERIFIED' && i.languages.includes(lang)).map((i) => ({ interpreter_id: i.id, languages: [...i.languages], placeholder: `{{provider:${i.id}}}` })) } };
    }
    case 'get_care_options':
      return { ...none, result: { providers: cs.care_providers.filter((c) => c.verification_status === 'VERIFIED').map((c) => ({ provider_id: c.id, services: [...c.services], placeholder: `{{provider:${c.id}}}` })), note: 'Options only, to be confirmed by the hospital discharge plan.' } };
    case 'request_plan_change': {
      const type = input['change_type'];
      const optionId = typeof input['option_set_id'] === 'string' ? input['option_set_id'] : null;
      const slot = typeof input['slot'] === 'string' ? input['slot'] : null;
      if (optionId !== null && !plan.options.some((o) => o.option_id === optionId)) return null;
      if (type === 'SHIFT_DATES' || type === 'CHANGE_TRAVELLERS' || type === 'CHANGE_PACKAGE') {
        return { result: { changed: false, reason: 'FORM_OPENED', changed_item_ids: [], placeholders: [] }, option_id: optionId, slot: null, action: FORMS[type], reason: 'FORM_REQUESTED', needsRegenerate: false, regenerate: null };
      }
      if (type === 'OTHER') return { result: { changed: false, reason: 'NOT_SUPPORTED', changed_item_ids: [], placeholders: [] }, option_id: optionId, slot, action: null, reason: 'NOT_SUPPORTED', needsRegenerate: false, regenerate: null };
      if (type !== 'CHEAPER' && type !== 'DIFFERENT_PROVIDER' && type !== 'ACCESSIBILITY') return null;
      // Locked items never change (API §4 P8): a locked slot is refused before any regenerate.
      const options = optionId === null ? plan.options : plan.options.filter((o) => o.option_id === optionId);
      if (slot !== null && options.length > 0 && options.every((o) => o.items.some((it) => it.slot === slot && it.locked))) {
        return { result: { changed: false, reason: 'SLOT_LOCKED', changed_item_ids: [], placeholders: [] }, option_id: optionId, slot, action: null, reason: 'SLOT_LOCKED', needsRegenerate: false, regenerate: null };
      }
      const constraints = (Array.isArray(input['constraints']) ? input['constraints'] : []).filter((x): x is RegenerateConstraint => (REGENERATE_CONSTRAINTS as readonly unknown[]).includes(x));
      return { result: null, option_id: optionId, slot, action: null, reason: null, needsRegenerate: true, regenerate: { optionId, slot, changeType: type, constraints } };
    }
    default:
      return null;
  }
}

/** The CHAT ai_traces row (§2.12; DM-17 stage CHAT): codes, counts and the validated reply only; inputs as a hash. */
function chatTraceRow(hc: HandlerContext, p: { run: RunHandle; t: Turn; calls: LlmResult[]; stopped: StoppedCall[]; failures: (Failure & { attempt: number })[]; toolNames: string[]; outcome: ChatOutcome; textDropped: boolean; transportError: string | null; inputs: unknown; latency_ms: number }): AiTraceRecord {
  const last = p.calls[p.calls.length - 1] ?? p.stopped[p.stopped.length - 1];
  // T-053: a stopped call counts as an attempt and adds the usage the transport had reported (P1's rule).
  const sum = (k: 'input_tokens' | 'output_tokens' | 'cache_read_input_tokens' | 'cache_creation_input_tokens') => p.calls.reduce((n, c) => n + c.usage[k], 0) + p.stopped.reduce((n, c) => n + (c.usage?.[k] ?? 0), 0);
  const refused = p.calls.find((c) => c.refusal !== null);
  return {
    id: hc.newId('trc'),
    stage: 'CHAT',
    plan_session_id: p.t.session.id,
    run_id: p.run.run_id,
    prompt_version: last?.prompt_version ?? null,
    model: last?.requested_model ?? null,
    answered_by_model: p.calls[p.calls.length - 1]?.answered_by_model ?? null,
    effort: last?.effort ?? null,
    schema_version: null,
    engine_versions: {},
    flags: { kill_switch: false, outcome: p.outcome.kind, fallback_reason: p.outcome.kind === 'fallback' ? p.outcome.reason : null, notice_code: p.outcome.kind === 'notice' ? p.outcome.code : p.outcome.kind === 'fallback' && p.outcome.emergency === true ? 'EMERGENCY' : null, tools: [...p.toolNames], text_dropped: p.textDropped, transport_error: p.transportError, base_version: p.t.base },
    inputs_hash: sha256Text(canonicalJson(p.inputs)),
    retrieved_ids: [],
    output: p.outcome.kind === 'reply' ? { reply: p.outcome.unresolved } : null,
    refusal: refused === undefined ? null : { attempt: refused.attempt, category: refused.refusal?.category ?? null },
    validation: { passed: p.outcome.kind === 'reply', failures: p.failures.map((f) => ({ attempt: f.attempt, check: f.check, code: f.code, path: f.path })), checks_run: ['V4', 'V6', 'V7', 'V8', 'V9', 'V11'], ...(p.stopped.length === 0 ? {} : { aborted: stoppedCalls(p.stopped) }) },
    attempts: p.calls.length + p.stopped.length,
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

// ---------------------------------------------------------------------------------------------------------- P6

/** P6: the stored rows, oldest first, whole turns per page (≤ 100 rows), USER text redacted, ASSISTANT and NOTICE text as shown. */
export async function chatHistoryList(hc: HandlerContext, route: { plan: string }, url: URL, device: string | null, ctx: ResponseContext): Promise<Response> {
  const session = await hc.ownedSession(route.plan, device);
  const after = url.searchParams.get('after_turn');
  if (after !== null && !/^(0|[1-9][0-9]{0,8})$/.test(after)) throw new ApiError('VALIDATION_FAILED', { fields: [{ path: '/after_turn', reason: 'PATTERN' }] });
  // Rows filed with no version (an emergency in a session with no version yet) have no version to show under: left out.
  const rows = (await hc.deps.store.listMessages(session.id, { afterTurn: after === null ? null : Number(after), limit: MESSAGES_PAGE + 3 })).filter((r) => r.based_on_version_n !== null);
  let page = rows.slice(0, MESSAGES_PAGE);
  // A page ends on a whole turn, so ?after_turn=<last turn> never skips the rest of a split turn.
  if (rows.length > MESSAGES_PAGE && page.length > 0) {
    const lastTurn = (page[page.length - 1] as PlanMessageRecord).turn_n;
    if (rows[MESSAGES_PAGE]?.turn_n === lastTurn && page.some((r) => r.turn_n !== lastTurn)) page = page.filter((r) => r.turn_n !== lastTurn);
  }
  const messages = page.map((r) => ({ message_id: r.id, turn_n: r.turn_n, role: r.role, text: (r.role === 'USER' ? r.text_redacted : r.text_shown) as string, notice_code: r.role === 'NOTICE' ? r.notice_code : null, version: r.based_on_version_n as number, created_at: r.created_at }));
  return jsonResponse(200, { plan_id: session.id, messages }, ctx);
}
