// T-053 (C-39, review J-1(b); API v1.2.4 §2.7, §4 P5, P7, P13, P16): the run budget and the abort signal on P5 chat turns
// and P7 regenerates. A hung call ends at `planner.run.budget_s` with the route's TURN fallback; a cancel (P16) or an
// erasure (P13) aborts the call itself; an aborted call is traced with the usage the transport had reported. Safety
// stays intact: an emergency never calls the model, the kill switch still wins, X-1 holds when the budget fires, and an
// EMERGENCY notice that arrived before a cancel is still shown. Calls hang in the replay transport; the budget fires
// when the test moves the harness clock (manual timers): no test waits for real time. Review U-9 (T-057): every test
// has a 10 s timeout, so a regression that leaves a run hanging fails with the test's name instead of stalling the gate.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { Recording } from '../../llm/replay.ts';
import { endTurn, toolCall } from '../../llm/test-support/recordings.ts';
import type { LlmResult } from '../../llm/types.ts';
import { createMemoryStore } from './memory-store.ts';
import type { AiTraceRecord, PlanStore } from './store.ts';
import { apiChecker, streamProblems } from './test-support/api-contracts.ts';
import { configWith } from './test-support/config.ts';
import { apiHarness, compE01, cookieOf, E01_IDS, gate, ORIGIN, type HarnessOptions } from './test-support/harness.ts';
import { readEvents, readUntil } from './test-support/sse.ts';
import type { PlanEvent } from './types.ts';

const PLAN = 'pln_E01_example';
const REPORTED = { input_tokens: 812, cache_read_input_tokens: 600 };
const T03 = { option_set_id: 'opt_A', slot: 'STAY_RECOVERY', candidate_id: 'stay_ccu_T03', reason_codes: ['LOWEST_RANGE'], explanation: 'A lower cost stay.' };
const EMERGENCY_TEXT = "He can't breathe and we are at the hotel. Call me on +880 1700 000000.";
const REGEN = { base_version: 1, change_type: 'CHEAPER', constraints: ['LOWER_COST'] };
const CHANGE = toolCall('request_plan_change', { change_type: 'CHEAPER', option_set_id: 'opt_A', slot: 'STAY_RECOVERY', constraints: ['LOWER_COST'] });
const hang = (route: 'chat' | 'regenerate'): Recording => ({ route, response: endTurn('never sent'), hang: true, reported_usage: REPORTED });

/** A planned E01 (version 1) whose later P5 and P7 calls answer from `recordings`; every trace written is recorded. */
async function planned(recordings: Recording[], o: HarnessOptions = {}) {
  const inner = createMemoryStore();
  const written: AiTraceRecord[] = [];
  const store: PlanStore = {
    ...inner,
    async insertTrace(t) { written.push(t); return inner.insertTrace(t); },
    async appendRunVersion(v) { if (v.trace !== null) written.push(v.trace); return inner.appendRunVersion(v); },
    async finishRunWithTrace(id, end, t) { if (t !== null) written.push(t); return inner.finishRunWithTrace(id, end, t); },
  };
  const h = apiHarness({ ids: E01_IDS, store, ...o, recordings: [{ route: 'compose', response: endTurn(compE01) }, ...recordings] });
  const res = await h.create();
  const cookie = cookieOf(res);
  await readEvents(res.body);
  written.length = 0;
  const chat = (text: string) => h.post(`/api/v1/plans/${PLAN}/messages`, { base_version: 1, text }, { cookie });
  const regenerate = () => h.post(`/api/v1/plans/${PLAN}/items/it_A_stay_recovery/regenerate`, REGEN, { cookie });
  const cancel = (runId: string) => h.api.handle(new Request(`${ORIGIN}/api/v1/plans/${PLAN}/runs/${runId}/cancel`, { method: 'POST', headers: { origin: ORIGIN, 'idempotency-key': h.newKey(), cookie } }));
  return { h, inner, cookie, written, chat, regenerate, cancel };
}
const valid = (list: PlanEvent[]) => {
  for (const e of list) assert.deepEqual(apiChecker.check('PlanEvent.v1.json', e), [], `${e.type} at seq ${e.seq}`);
  assert.deepEqual(streamProblems(list), []);
};
const kinds = (list: PlanEvent[]) => list.map((e) => (e.type === 'tool_status' ? `${(e.data as { tool: string }).tool}:${(e.data as { state: string }).state}` : e.type === 'message' ? `message:${(e.data as { role: string }).role}` : e.type === 'notice' ? `notice:${(e.data as { code: string }).code}` : e.type));
const doneOf = (list: PlanEvent[]) => list.at(-1)?.data as { result: string; no_change_reason: string | null; model_called: boolean; version: number | null };
const noticeOf = (list: PlanEvent[]) => list.find((e) => e.type === 'notice')?.data as { code: string; scope: string; presentation: string; template_id: string };
const reader = (res: Response) => (res.body as ReadableStream<Uint8Array>).getReader();
const aborted = (t: AiTraceRecord | undefined) => (t?.validation as { aborted?: unknown }).aborted;
/** Lets the turn run until its transport holds `n` calls in flight (event-loop turns, no real waiting). */
async function untilInFlight(h: ReturnType<typeof apiHarness>, n = 1): Promise<void> {
  for (let i = 0; i < 200 && h.transport.inFlight() < n; i++) await new Promise<void>((resolve) => setImmediate(resolve));
  assert.equal(h.transport.inFlight(), n, 'the call is in flight');
}

describe('T-053: the run budget on a P7 regenerate', () => {
  test('a hung regenerate call is aborted at budget_s: STARTED → notice COORDINATOR_FALLBACK (TURN, BANNER) → FAILED → done FALLBACK; no version; the call traced with its usage', { timeout: 10_000 }, async () => {
    const { h, written, regenerate } = await planned([hang('regenerate')]);
    const res = await regenerate();
    const r = reader(res);
    const before = await readUntil(r, (e) => e.type === 'tool_status');
    assert.deepEqual([h.transport.inFlight(), h.timers.timeouts()], [1, 2], 'the budget started with the call (and the watchdog moved to follow it)');
    h.advance(59_999);
    assert.equal(h.transport.inFlight(), 1);
    h.advance(1);
    const list = [...before, ...(await readUntil(r, (e) => e.type === 'done'))];
    valid(list);
    assert.deepEqual(kinds(list), ['regenerate_item:STARTED', 'notice:COORDINATOR_FALLBACK', 'regenerate_item:FAILED', 'done']);
    assert.deepEqual([noticeOf(list).scope, noticeOf(list).presentation, noticeOf(list).template_id], ['TURN', 'BANNER', 'ntc_coordinator_fallback_turn.v1']);
    assert.deepEqual([doneOf(list).result, doneOf(list).no_change_reason, doneOf(list).model_called], ['NO_CHANGE', 'FALLBACK', true]);
    await h.api.idle();
    assert.deepEqual([h.transport.aborted, h.timers.timeouts(), (await h.store.getItinerary(PLAN))?.current_version_n], [[1], 0, 1]);
    assert.deepEqual(written.map((t) => [t.stage, t.attempts, t.input_tokens, t.cache_read_tokens, (t.flags as { outcome: string }).outcome, aborted(t)]), [['REGENERATE', 1, 812, 600, 'FALLBACK', [{ call: 1, attempt: 1, cause: 'BUDGET' }]]]);
  });

  test('a budget spent between a call and its retry: the retry is never sent; the change ends in the TURN fallback', { timeout: 10_000 }, async () => {
    let h: ReturnType<typeof apiHarness> | undefined;
    const p = await planned([{ route: 'regenerate', response: endTurn({}) }, { route: 'regenerate', response: endTurn(T03) }], {
      llm: (llm) => ({ ...llm, regenerate: async (r, o) => { if ((r.attempt ?? 1) === 2) h?.advance(60_000); return llm.regenerate(r, o); } }),
    });
    h = p.h;
    const list = await readEvents((await p.regenerate()).body);
    valid(list);
    assert.deepEqual(kinds(list), ['regenerate_item:STARTED', 'notice:COORDINATOR_FALLBACK', 'regenerate_item:FAILED', 'done']);
    assert.deepEqual([p.h.transport.calls.filter((c) => c.route === 'regenerate').length, p.h.transport.remaining('regenerate')], [1, 1], 'attempt 2 was never sent');
    await p.h.api.idle();
    assert.deepEqual(p.written.map((t) => [t.stage, t.attempts, aborted(t), (t.validation as { failures: unknown[] }).failures.length > 0]), [['REGENERATE', 1, undefined, true]]);
  });
});

describe('T-053: P16 and P13 abort a hung P5 or P7 call (J-1(b)); the call is traced with what is known', () => {
  test('P7: P16 during the call: the transport sees the abort; STARTED → FAILED → done CANCELLED; the trace (cancelled) has the aborted call and its usage', { timeout: 10_000 }, async () => {
    const { h, written, regenerate, cancel } = await planned([hang('regenerate')]);
    const res = await regenerate();
    const r = reader(res);
    const before = await readUntil(r, (e) => e.type === 'tool_status');
    assert.equal((await cancel(res.headers.get('mj-run-id') as string)).status, 202);
    const list = [...before, ...(await readUntil(r, (e) => e.type === 'done'))];
    valid(list);
    assert.deepEqual(kinds(list), ['regenerate_item:STARTED', 'regenerate_item:FAILED', 'done']);
    assert.deepEqual([doneOf(list).result, doneOf(list).model_called], ['CANCELLED', true]);
    await h.api.idle();
    assert.deepEqual([h.transport.aborted, h.timers.timeouts()], [[1], 0]);
    assert.deepEqual(written.map((t) => [t.stage, t.attempts, t.input_tokens, (t.flags as { cancelled: boolean }).cancelled, t.output, aborted(t)]), [['REGENERATE', 1, 812, true, null, [{ call: 1, attempt: 1, cause: 'CANCEL' }]]]);
  });

  test('P5: P16 during the chat call: the transport sees the abort; message(USER) → done CANCELLED; the USER row only; the trace has the aborted call', { timeout: 10_000 }, async () => {
    const { h, written, chat, cancel } = await planned([hang('chat')]);
    const res = await chat('What are my options?');
    const r = reader(res);
    const before = await readUntil(r, (e) => e.type === 'message');
    await untilInFlight(h);
    assert.equal((await cancel(res.headers.get('mj-run-id') as string)).status, 202);
    const list = [...before, ...(await readUntil(r, (e) => e.type === 'done'))];
    valid(list);
    assert.deepEqual([kinds(list), doneOf(list).result, doneOf(list).model_called], [['message:USER', 'done'], 'CANCELLED', true]);
    await h.api.idle();
    assert.deepEqual([h.transport.aborted, (await h.store.listMessages(PLAN, { afterTurn: null, limit: 9 })).map((m) => m.role)], [[1], ['USER']]);
    assert.deepEqual(written.map((t) => [t.stage, t.attempts, t.input_tokens, (t.flags as { cancelled: boolean }).cancelled, aborted(t)]), [['CHAT', 1, 812, true, [{ call: 1, attempt: 1, cause: 'CANCEL' }]]]);
  });

  test('P13 during a chat call: 204; the call is aborted; error PLAN_NOT_FOUND; the trace is stored erased with its usage; no alert', { timeout: 10_000 }, async () => {
    const { h, inner, cookie, written, chat } = await planned([hang('chat')]);
    const res = await chat('What are my options?');
    const r = reader(res);
    await readUntil(r, (e) => e.type === 'message');
    await untilInFlight(h);
    const del = await h.api.handle(new Request(`${ORIGIN}/api/v1/plans/${PLAN}`, { method: 'DELETE', headers: { origin: ORIGIN, 'idempotency-key': h.newKey(), cookie } }));
    assert.equal(del.status, 204);
    assert.deepEqual((await readUntil(r, (e) => e.type === 'done' || e.type === 'error')).at(-1)?.data, { code: 'PLAN_NOT_FOUND', retryable: false, retry_after_s: null });
    await h.api.idle();
    assert.deepEqual([h.transport.aborted, written.length], [[1], 1]);
    const stored = await inner.getTrace(written[0]?.id as string);
    assert.deepEqual([stored?.stage, stored?.plan_session_id, stored?.erased_at !== null, stored?.input_tokens, aborted(stored ?? undefined)], ['CHAT', null, true, 812, [{ call: 1, attempt: 1, cause: 'CANCEL' }]]);
    assert.deepEqual(h.alerts, []);
  });
});

describe('T-053: the run budget on a P5 chat turn', () => {
  test('a hung chat call is aborted at budget_s: message(USER) → notice COORDINATOR_FALLBACK (TURN, CHAT_REPLY) → done FALLBACK; its NOTICE row; the trace RUN_BUDGET with the usage', { timeout: 10_000 }, async () => {
    const { h, written, chat } = await planned([hang('chat')]);
    const res = await chat('What are my options?');
    const r = reader(res);
    const before = await readUntil(r, (e) => e.type === 'message');
    await untilInFlight(h);
    h.advance(60_000);
    const list = [...before, ...(await readUntil(r, (e) => e.type === 'done'))];
    valid(list);
    assert.deepEqual(kinds(list), ['message:USER', 'notice:COORDINATOR_FALLBACK', 'done']);
    assert.deepEqual([noticeOf(list).scope, noticeOf(list).presentation, doneOf(list).no_change_reason, doneOf(list).model_called], ['TURN', 'CHAT_REPLY', 'FALLBACK', true]);
    await h.api.idle();
    assert.deepEqual([h.transport.aborted, (await h.store.listMessages(PLAN, { afterTurn: null, limit: 9 })).map((m) => [m.role, m.notice_code])], [[1], [['USER', null], ['NOTICE', 'COORDINATOR_FALLBACK']]]);
    assert.deepEqual(written.map((t) => [t.stage, t.attempts, t.input_tokens, (t.flags as { fallback_reason: string }).fallback_reason, aborted(t)]), [['CHAT', 1, 812, 'RUN_BUDGET', [{ call: 1, attempt: 1, cause: 'BUDGET' }]]]);
  });

  test('one deadline per turn: a change stored, then the budget fires during the next chat call: the change stands (VERSION_CREATED), no fallback notice', { timeout: 10_000 }, async () => {
    const { h, written, chat } = await planned([{ route: 'chat', response: CHANGE }, { route: 'regenerate', response: endTurn(T03) }, hang('chat')]);
    const res = await chat('A cheaper recovery stay please.');
    const r = reader(res);
    const before = await readUntil(r, (e) => e.type === 'tool_status' && (e.data as { tool: string; state: string }).tool === 'request_plan_change' && (e.data as { state: string }).state === 'FINISHED');
    assert.equal(h.transport.inFlight(), 1, 'the turn\'s next chat call is in flight');
    h.advance(60_000);
    const list = [...before, ...(await readUntil(r, (e) => e.type === 'done'))];
    valid(list);
    assert.equal(list.some((e) => e.type === 'notice'), false, 'once a change stands, no fallback notice (API §4 P5 step 8)');
    assert.deepEqual([doneOf(list).result, doneOf(list).version, doneOf(list).model_called], ['VERSION_CREATED', 2, true]);
    await h.api.idle();
    const chatTrace = written.find((t) => t.stage === 'CHAT');
    assert.deepEqual([chatTrace?.attempts, (chatTrace?.flags as { fallback_reason: string }).fallback_reason, aborted(chatTrace)], [2, 'RUN_BUDGET', [{ call: 2, attempt: 1, cause: 'BUDGET' }]], 'review U-8: the stopped call is the turn\'s second chat call (its first reply attempt)');
    assert.deepEqual(h.transport.aborted, [3], 'the hung second chat call (call 3 of the run, after compose) was aborted');
  });

  test('X-1 holds when the budget fires: a show_notice EMERGENCY the turn received before the deadline is still shown as an ALERT, after the change; done VERSION_CREATED', { timeout: 10_000 }, async () => {
    let h: ReturnType<typeof apiHarness> | undefined;
    let appends = 0;
    // The budget fires after the turn received its second chat answer, while the NOTICE row is being written. (T-061,
    // review V-1: an answer that comes back after the budget counts as a stopped call, so the deadline falls after
    // receipt here; before T-061 this test fired it inside the model wrapper, which now counts as a late answer.)
    const inner = createMemoryStore();
    const store: PlanStore = { ...inner, async appendMessages(rows) { if (++appends === 2) h?.advance(60_000); return inner.appendMessages(rows); } };
    const p = await planned([{ route: 'chat', response: CHANGE }, { route: 'regenerate', response: endTurn(T03) }, { route: 'chat', response: toolCall('show_notice', { code: 'EMERGENCY' }) }], { store });
    h = p.h;
    const t0 = p.h.now();
    const list = await readEvents((await p.chat('A cheaper recovery stay please.')).body);
    valid(list);
    const emergency = list.find((e) => e.type === 'notice')?.data as { code: string; presentation: string };
    assert.deepEqual([emergency?.code, emergency?.presentation], ['EMERGENCY', 'ALERT']);
    assert.ok(list.findIndex((e) => e.type === 'notice') > list.findIndex((e) => e.type === 'plan_changed'), 'after the change block');
    assert.deepEqual([doneOf(list).result, doneOf(list).version], ['VERSION_CREATED', 2]);
    await p.h.api.idle();
    assert.ok(appends === 2 && p.h.now() - t0 === 60_000, 'the clock passed the budget during the NOTICE row\'s write');
    assert.deepEqual((await inner.listMessages(PLAN, { afterTurn: null, limit: 9 })).map((m) => [m.role, m.notice_code]), [['USER', null], ['NOTICE', 'EMERGENCY']]);
  });
});

describe('T-053: an EMERGENCY notice that arrived just before a P16 cancel (API v1.2.4 §4 P5 build rules, P16)', () => {
  /**
   * The chat answer arrives, then the cancel lands while the turn reads it (before the closing rows are stored): the
   * answer's tool calls are read through a getter that cancels the run, through the run registry, at that exact point.
   */
  async function cancelAfterArrival(code: string) {
    const held = gate();
    let runId = '';
    let h: ReturnType<typeof apiHarness> | undefined;
    const p = await planned([{ route: 'chat', response: toolCall('show_notice', { code }) }], {
      runRegistry: true,
      llm: (llm) => ({
        ...llm,
        chat: async (r, o): Promise<LlmResult> => {
          await held.wait;
          const out = await llm.chat(r, o);
          const calls = out.tool_calls;
          let fired = false;
          Object.defineProperty(out, 'tool_calls', { get() { if (!fired) { fired = true; assert.equal(h?.runs?.get(runId)?.requestCancel(), true); } return calls; } });
          return out;
        },
      }),
    });
    h = p.h;
    const res = await p.chat('What should we do next?');
    runId = res.headers.get('mj-run-id') as string;
    held.open();
    const list = await readEvents(res.body);
    valid(list);
    await p.h.api.idle();
    return { ...p, list, runId, rows: (await p.h.store.listMessages(PLAN, { afterTurn: null, limit: 9 })).map((m) => [m.role, m.notice_code]) };
  }

  test('EMERGENCY wins: the notice is still shown (ALERT) and stored, and the turn ends NOTICE_SHOWN: the cancel came too late for it', { timeout: 10_000 }, async () => {
    const { h, list, runId, rows, written } = await cancelAfterArrival('EMERGENCY');
    assert.equal(h.runs?.get(runId)?.cancelRequested(), true, 'the cancel did land');
    assert.deepEqual(kinds(list), ['message:USER', 'notice:EMERGENCY', 'done']);
    assert.equal(noticeOf(list).presentation, 'ALERT');
    assert.deepEqual([doneOf(list).result, doneOf(list).no_change_reason, doneOf(list).model_called], ['NO_CHANGE', 'NOTICE_SHOWN', true]);
    assert.deepEqual(rows, [['USER', null], ['NOTICE', 'EMERGENCY']]);
    assert.deepEqual([(await h.store.getRun(runId))?.state, h.transport.calls.filter((c) => c.route === 'chat').length], ['DONE', 1]);
    assert.deepEqual(written.map((t) => [t.stage, (t.flags as { notice_code: string }).notice_code]), [['CHAT', 'EMERGENCY']]);
  });

  test('any other notice (CLINICAL_QUESTION) that arrived just before the cancel is dropped: done CANCELLED, the USER row only (R-1)', { timeout: 10_000 }, async () => {
    const { h, list, runId, rows, written } = await cancelAfterArrival('CLINICAL_QUESTION');
    assert.deepEqual([kinds(list), doneOf(list).result], [['message:USER', 'done'], 'CANCELLED']);
    assert.deepEqual(rows, [['USER', null]]);
    assert.equal((await h.store.getRun(runId))?.state, 'CANCELLED');
    assert.deepEqual(written.map((t) => [t.stage, (t.flags as { cancelled: boolean }).cancelled]), [['CHAT', true]]);
  });
});

describe('T-053: safety stays intact under the run budget', () => {
  test('an EMERGENCY turn never calls the model, never arms a budget and never errors, with a 1 s budget, the kill switch on and a hung model', { timeout: 10_000 }, async () => {
    const { h, chat } = await planned([hang('chat')], { config: configWith({ run_budget_s: 1, kill_switch: true }) });
    const res = await chat(EMERGENCY_TEXT);
    assert.equal(h.timers.timeouts(), 0, 'no model call, so no budget');
    h.advance(5_000);
    const list = await readEvents(res.body);
    valid(list);
    assert.deepEqual([kinds(list), doneOf(list).no_change_reason, doneOf(list).model_called], [['message:USER', 'notice:EMERGENCY', 'done'], 'SCREENED', false]);
    assert.deepEqual([h.transport.calls.filter((c) => c.route === 'chat').length, h.alerts], [0, []]);
  });

  test('the kill switch still wins on P5 and P7: its TURN notice, no call, no budget armed', { timeout: 10_000 }, async () => {
    const { h, chat, regenerate } = await planned([hang('chat'), hang('regenerate')], { config: configWith({ run_budget_s: 1 }) });
    h.flags.setKillSwitch(true);
    const turn = await readEvents((await chat('What are my options?')).body);
    const change = await readEvents((await regenerate()).body);
    valid(turn);
    valid(change);
    assert.deepEqual([kinds(turn), doneOf(turn).no_change_reason, kinds(change), doneOf(change).no_change_reason], [['message:USER', 'notice:KILL_SWITCH', 'done'], 'KILL_SWITCH', ['notice:KILL_SWITCH', 'done'], 'KILL_SWITCH']);
    assert.deepEqual([h.transport.calls.length, h.timers.timeouts()], [1, 0], 'the compose of version 1 only');
  });
});
