// Review U-1 (T-057 cross-review of T-053; API v1.2.4 §2.7, §2.10, P16): the run is bounded, not only its model calls.
// A flag-store read is bounded by planner.kill_switch.read_timeout_s (no answer = kill switch on, K-8). Reads, store
// calls and retrieval that hang are covered by the run watchdog (planner.run.grace_s after the run's deadline) and by
// the grace after a P16. Hangs are gates the test never opens or opens late; time moves on the harness clock only.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { Recording } from '../../llm/replay.ts';
import { endTurn } from '../../llm/test-support/recordings.ts';
import type { PlannerLlm } from '../../llm/types.ts';
import { createMemoryStore } from './memory-store.ts';
import type { PlanStore } from './store.ts';
import { apiChecker, streamProblems } from './test-support/api-contracts.ts';
import { configWith } from './test-support/config.ts';
import { apiHarness, compE01, cookieOf, E01_IDS, gate, ORIGIN, type HarnessOptions } from './test-support/harness.ts';
import { readEvents, readUntil } from './test-support/sse.ts';
import type { PlanEvent } from './types.ts';

const PLAN = 'pln_E01_example';
const T03 = { option_set_id: 'opt_A', slot: 'STAY_RECOVERY', candidate_id: 'stay_ccu_T03', reason_codes: ['LOWEST_RANGE'], explanation: 'A lower cost stay.' };
const valid = (list: PlanEvent[]) => {
  for (const e of list) assert.deepEqual(apiChecker.check('PlanEvent.v1.json', e), [], `${e.type} at seq ${e.seq}`);
  assert.deepEqual(streamProblems(list), []);
};
const kinds = (list: PlanEvent[]) => list.map((e) => (e.type === 'tool_status' ? `${(e.data as { tool: string }).tool}:${(e.data as { state: string }).state}` : e.type === 'message' ? `message:${(e.data as { role: string }).role}` : e.type === 'notice' ? `notice:${(e.data as { code: string }).code}` : e.type));
const doneOf = (list: PlanEvent[]) => list.at(-1)?.data as { result: string; no_change_reason: string | null; model_called: boolean; outcome: string | null };
const never = () => new Promise<never>(() => {});
const STALLED = { code: 'INTERNAL_ERROR', retryable: true, retry_after_s: null };
async function errorCode(res: Response): Promise<[number, string | null]> {
  if (res.status === 200) {
    await res.body?.cancel();
    return [200, null];
  }
  return [res.status, ((await res.json()) as { error: { code: string } }).error.code];
}
/** A pending read until the terminal event: `done()` says whether it has finished (checked after event-loop turns). */
function pending(res: Response) {
  let got: PlanEvent[] | null = null;
  const all = readUntil((res.body as ReadableStream<Uint8Array>).getReader(), (e) => e.type === 'done' || e.type === 'error').then((l) => (got = l));
  return { all, now: async () => { for (let i = 0; i < 10; i++) await turn(); return got; } };
}
/** The memory store with one method held behind a gate once `when(n)` holds for its n-th call (set `hold.when` later if needed). */
function holdingStore(method: 'appendMessages' | 'getItinerary', when: (n: number) => boolean) {
  const inner = createMemoryStore();
  const held = gate();
  let n = 0;
  const reached = gate();
  const store = { ...inner } as PlanStore;
  const original = inner[method].bind(inner) as (...a: unknown[]) => Promise<unknown>;
  const hold = { store, held, reached: reached.wait, when };
  (store as unknown as Record<string, unknown>)[method] = async (...a: unknown[]) => {
    if (hold.when(++n)) {
      reached.open();
      await held.wait;
    }
    return original(...a);
  };
  return hold;
}
const cancelOf = (h: ReturnType<typeof apiHarness>, plan: string, run: string, cookie: string) => h.api.handle(new Request(`${ORIGIN}/api/v1/plans/${plan}/runs/${run}/cancel`, { method: 'POST', headers: { origin: ORIGIN, 'idempotency-key': h.newKey(), cookie } }));
const turn = () => new Promise<void>((resolve) => setImmediate(resolve));

/** A planned E01 (version 1) whose later P5 and P7 calls answer from `recordings`. */
async function planned(recordings: Recording[], o: HarnessOptions = {}) {
  const h = apiHarness({ ids: E01_IDS, ...o, recordings: [{ route: 'compose', response: endTurn(compE01) }, ...recordings] });
  const res = await h.create();
  const cookie = cookieOf(res);
  await readEvents(res.body);
  const chat = (text: string) => h.post(`/api/v1/plans/${PLAN}/messages`, { base_version: 1, text }, { cookie });
  const regenerate = () => h.post(`/api/v1/plans/${PLAN}/items/it_A_stay_recovery/regenerate`, { base_version: 1, change_type: 'CHEAPER', constraints: ['LOWER_COST'] }, { cookie });
  return { h, cookie, chat, regenerate };
}

describe('review U-1 (1): a flag read with no answer within planner.kill_switch.read_timeout_s counts as on (K-8)', () => {
  test('P1: the hung read ends in the KILL_SWITCH hand-off version after 2 s, with no model call and a FLAG_STORE_ERROR alert (codes only)', { timeout: 10_000 }, async () => {
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }] });
    let reads = 0;
    h.flags.killSwitch = () => { reads++; return never(); };
    const r = ((await h.create()).body as ReadableStream<Uint8Array>).getReader();
    const before = await readUntil(r, (e) => (e.data as { label_key?: string }).label_key === 'pricing');
    for (let i = 0; i < 20 && reads === 0; i++) await turn();
    h.advance(1_999);
    await turn();
    h.advance(1);
    const list = [...before, ...(await readUntil(r, (e) => e.type === 'done'))];
    valid(list);
    assert.deepEqual([kinds(list).filter((k) => k !== 'progress'), doneOf(list).outcome, doneOf(list).model_called, h.transport.calls.length], [['notice:KILL_SWITCH', 'done'], 'COORDINATOR_FALLBACK', false, 0]);
    assert.deepEqual(h.alerts.map((a) => [a.code, a.error]), [['FLAG_STORE_ERROR', 'FlagReadTimeout']]);
  });

  test('P5 and P7: the hung read gives the TURN kill-switch notice after 2 s, no model call', { timeout: 10_000 }, async () => {
    const { h, chat, regenerate } = await planned([{ route: 'chat', response: endTurn('x') }, { route: 'regenerate', response: endTurn(T03) }]);
    h.flags.killSwitch = never;
    for (const send of [() => chat('What are my options?'), regenerate]) {
      const r = ((await send()).body as ReadableStream<Uint8Array>).getReader();
      const read = readUntil(r, (e) => e.type === 'done');
      for (let i = 0; i < 20; i++) await turn();
      h.advance(2_000);
      const list = await read;
      valid(list);
      assert.deepEqual([kinds(list).filter((k) => k !== 'message:USER'), doneOf(list).no_change_reason, doneOf(list).model_called], [['notice:KILL_SWITCH', 'done'], 'KILL_SWITCH', false]);
    }
    assert.equal(h.transport.calls.filter((c) => c.route !== 'compose').length, 0);
    assert.deepEqual(h.alerts.map((a) => a.error), ['FlagReadTimeout', 'FlagReadTimeout']);
  });

  test('a read that answers within the bound is used as before; its timer is cleared', { timeout: 10_000 }, async () => {
    const { h, chat } = await planned([{ route: 'chat', response: endTurn('You can compare the options in your plan.') }]);
    const list = await readEvents((await chat('What are my options?')).body);
    valid(list);
    assert.deepEqual([doneOf(list).no_change_reason, h.alerts, h.timers.timeouts()], ['ANSWERED', [], 0]);
  });
});

describe('review U-1 (2), (3) and decision (b): compose runs (P1) bounded as runs', () => {
  test('decision (b): a compose run\'s budget starts with the run; retrieval slow past it (answering within the grace) ends in the stored hand-off version with model_called false and no call', { timeout: 10_000 }, async () => {
    const late = gate();
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }], retrieval: (inner) => ({ ...inner, candidates: async (r) => { await late.wait; return inner.candidates(r); } }) });
    const res = await h.create();
    const read = pending(res);
    await read.now();
    assert.equal(h.timers.timeouts(), 2, 'the budget and the watchdog run from the start');
    h.advance(60_000);
    assert.equal(await read.now(), null, 'no model call to abort: the run waits on retrieval');
    late.open();
    const list = await read.all;
    valid(list);
    assert.deepEqual([kinds(list).filter((k) => k !== 'progress'), doneOf(list).outcome, doneOf(list).model_called, h.transport.calls.length], [['notice:COORDINATOR_FALLBACK', 'done'], 'COORDINATOR_FALLBACK', false, 0]);
    await h.api.idle();
    const [trace] = await h.store.listTraces(res.headers.get('mj-plan-id') as string);
    assert.deepEqual([trace?.attempts, (trace?.flags as { fallback_reason: string }).fallback_reason, h.timers.timeouts()], [0, 'RUN_BUDGET', 0]);
  });

  test('U-1 (3): a P1 hung in retrieval past the budget and the grace is ended by the watchdog: error INTERNAL_ERROR, the slot back, the daily plan back, the run FAILED, RUN_STALLED alerted; retrieval answering later stores nothing', { timeout: 10_000 }, async () => {
    const late = gate();
    const h = apiHarness({ config: configWith({ max_concurrent_generations: 1, anon_plans_per_device_per_day: 1 }), recordings: [{ route: 'compose', response: endTurn(compE01), times: 2 }], retrieval: (inner) => ({ ...inner, candidates: async (r) => { if (h.retrievals.length <= 2) await late.wait; return inner.candidates(r); } }) });
    const res = await h.create();
    const cookie = cookieOf(res);
    const read = pending(res);
    await read.now();
    h.advance(61_999);
    assert.equal(await read.now(), null);
    assert.deepEqual(await errorCode(await h.create()), [503, 'SERVICE_UNAVAILABLE'], 'the slot is held until the watchdog');
    h.advance(1);
    const list = await read.all;
    valid(list);
    assert.deepEqual([list.at(-1)?.type, list.at(-1)?.data], ['error', STALLED]);
    await h.api.idle();
    assert.deepEqual([(await h.store.getRun(res.headers.get('mj-run-id') as string))?.state, h.alerts.map((a) => [a.code, a.error])], ['FAILED', [['RUN_STALLED', 'RunStalled']]]);
    // The daily plan was given back (limit 1 per device): the same device starts a new plan, and the slot is free.
    const again = await h.create(undefined, { cookie });
    assert.equal(again.status, 200);
    late.open();
    await readEvents(again.body);
    await h.api.idle();
    assert.deepEqual([h.transport.calls.length, await h.store.getVersion('iti_SYN_2', 1)], [1, null], 'the stalled run, resumed, made no call and stored no version; the new run made its one call');
  });

  test('U-1 (2): P16 on a P1 hung in retrieval ends the stream at once and frees the slot at once, exactly once', { timeout: 10_000 }, async () => {
    const late = gate();
    const h = apiHarness({ config: configWith({ max_concurrent_generations: 1 }), recordings: [{ route: 'compose', response: endTurn(compE01), times: 2 }], retrieval: (inner) => ({ ...inner, candidates: async (r) => { if (h.retrievals.length <= 2) await late.wait; return inner.candidates(r); } }) });
    const res = await h.create();
    const read = pending(res);
    await read.now();
    assert.equal((await cancelOf(h, res.headers.get('mj-plan-id') as string, res.headers.get('mj-run-id') as string, cookieOf(res))).status, 202);
    const list = await read.all;
    assert.deepEqual([list.at(-1)?.type, (list.at(-1)?.data as { result: string }).result], ['done', 'CANCELLED']);
    await turn();
    const b = await h.create();
    assert.equal(b.status, 200, 'the slot came back without waiting for retrieval');
    assert.deepEqual(await errorCode(await h.create()), [503, 'SERVICE_UNAVAILABLE'], 'released once, not twice');
    late.open();
    await readEvents(b.body);
    await h.api.idle();
    assert.equal(h.transport.calls.length, 1, 'the cancelled run made no call once retrieval answered');
  });
});

describe('review U-1 (3): P5 and P7 turns hung outside a model call can be cancelled and are ended by the watchdog; the plan is unlocked', () => {
  const HEALTH_TEXT = 'Is it safe to fly with a swollen leg?';

  test('P5 hung storing its HEALTH_DETAIL_REMINDER row: P16 ends it CANCELLED after planner.run.grace_s; the run row CANCELLED; the next turn is accepted', { timeout: 10_000 }, async () => {
    const hold = holdingStore('appendMessages', (n) => n === 2);
    const { h, chat, cookie } = await planned([{ route: 'chat', response: endTurn('You can compare the options in your plan.'), times: 2 }], { store: hold.store });
    const res = await chat(HEALTH_TEXT);
    const read = pending(res);
    await hold.reached;
    const runId = res.headers.get('mj-run-id') as string;
    assert.equal((await cancelOf(h, PLAN, runId, cookie)).status, 202);
    h.advance(1_999);
    assert.equal(await read.now(), null, 'the turn is still waiting on the store');
    h.advance(1);
    const list = await read.all;
    valid(list);
    assert.deepEqual([kinds(list), (list.at(-1)?.data as { result: string; model_called: boolean }).result, (list.at(-1)?.data as { model_called: boolean }).model_called], [['message:USER', 'done'], 'CANCELLED', false]);
    await turn();
    assert.equal((await hold.store.getRun(runId))?.state, 'CANCELLED', 'the plan is unlocked');
    hold.held.open();
    await h.api.idle();
    assert.equal(h.transport.calls.filter((c) => c.route === 'chat').length, 0, 'the resumed turn sent nothing');
    assert.equal((await chat('What are my options?')).status, 200, 'the next turn is accepted (no 409 RUN_IN_PROGRESS)');
  });

  test('P5 hung before its first model call, no cancel: the watchdog (from the turn\'s start) ends it with error after budget_s + grace_s; the run FAILED; RUN_STALLED', { timeout: 10_000 }, async () => {
    const hold = holdingStore('appendMessages', (n) => n === 2);
    const { h, chat } = await planned([{ route: 'chat', response: endTurn('x') }], { store: hold.store });
    const res = await chat(HEALTH_TEXT);
    const read = pending(res);
    await hold.reached;
    h.advance(61_999);
    assert.equal(await read.now(), null);
    h.advance(1);
    const list = await read.all;
    valid(list);
    assert.deepEqual([kinds(list), list.at(-1)?.data], [['message:USER', 'error'], STALLED]);
    await turn();
    assert.deepEqual([(await hold.store.getRun(res.headers.get('mj-run-id') as string))?.state, h.alerts.map((a) => a.code)], ['FAILED', ['RUN_STALLED']]);
    hold.held.open();
    await h.api.idle();
    assert.equal(h.transport.calls.filter((c) => c.route === 'chat').length, 0);
  });

  test('P7 hung building its version after the model answered: past the budget and the grace, open tool_status FAILED then error; nothing stored after; P16 in the same spot ends it CANCELLED', { timeout: 10_000 }, async () => {
    for (const how of ['STALL', 'CANCEL'] as const) {
      const hold = holdingStore('getItinerary', () => false);
      const { h, regenerate, cookie } = await planned([{ route: 'regenerate', response: endTurn(T03) }], { store: hold.store });
      hold.when = () => h.transport.calls.some((c) => c.route === 'regenerate'); // the read that builds the version
      const res = await regenerate();
      const read = pending(res);
      await hold.reached;
      const runId = res.headers.get('mj-run-id') as string;
      if (how === 'CANCEL') {
        assert.equal((await cancelOf(h, PLAN, runId, cookie)).status, 202);
        h.advance(2_000);
      } else h.advance(62_000);
      const list = await read.all;
      valid(list);
      assert.deepEqual(kinds(list), ['regenerate_item:STARTED', 'regenerate_item:FAILED', how === 'CANCEL' ? 'done' : 'error'], how);
      await turn();
      assert.equal((await hold.store.getRun(runId))?.state, how === 'CANCEL' ? 'CANCELLED' : 'FAILED', how);
      hold.held.open();
      await h.api.idle();
      assert.equal((await hold.store.getItinerary(PLAN))?.current_version_n, 1, `${how}: no version stored after the run was closed`);
    }
  });
});

describe('review U-5: the run bound holds for any PlannerLlm, also one that drops the signal and hangs', () => {
  /** A model that ignores its signal and never answers (it doesn't go through createPlannerLlm). */
  const deaf = (inner: PlannerLlm): PlannerLlm => ({ ...inner, compose: () => never(), chat: () => never(), regenerate: () => never() });

  test('P1: the budget can\'t end the call, but the watchdog ends the run (error) and the slot comes back; P16 on such a run frees the slot at once', { timeout: 10_000 }, async () => {
    const h = apiHarness({ config: configWith({ max_concurrent_generations: 1 }), llm: deaf });
    const a = await h.create();
    const read = pending(a);
    await read.now();
    h.advance(60_000);
    assert.equal(await read.now(), null, 'the budget fired, the deaf call goes on');
    h.advance(2_000);
    const list = await read.all;
    assert.deepEqual(list.at(-1)?.data, STALLED);
    await turn();
    const b = await h.create();
    assert.equal(b.status, 200, 'the slot came back');
    const rb = pending(b);
    await rb.now();
    assert.equal((await cancelOf(h, b.headers.get('mj-plan-id') as string, b.headers.get('mj-run-id') as string, cookieOf(b))).status, 202);
    assert.equal(((await rb.all).at(-1)?.data as { result: string }).result, 'CANCELLED');
    await turn();
    const c = await h.create();
    assert.equal(c.status, 200, 'P16 freed the slot at once');
    await c.body?.cancel();
  });

  test('P5: the watchdog ends a turn whose model ignores its signal (error); the plan is unlocked', { timeout: 10_000 }, async () => {
    const { h, chat } = await planned([], { llm: (inner) => ({ ...inner, chat: () => never() }) });
    const res = await chat('What are my options?');
    const read = pending(res);
    await read.now();
    h.advance(62_000);
    const list = await read.all;
    valid(list);
    assert.deepEqual([kinds(list), list.at(-1)?.data], [['message:USER', 'error'], STALLED]);
    await turn();
    assert.equal((await h.store.getRun(res.headers.get('mj-run-id') as string))?.state, 'FAILED');
  });
});

describe('review V-7 (T-058; F-46 (2), API v1.2.5 §2.10): a flag-store answer that is not a boolean counts as unreadable: the kill switch is on', () => {
  const shapes: [string, unknown][] = [['the string "true"', 'true'], ['the string "false"', 'false'], ['1', 1], ['0', 0], ['null', null], ['undefined', undefined], ['an object', { on: false }]];
  test('P1: each non-boolean answer gives the KILL_SWITCH hand-off, no model call, a FLAG_STORE_ERROR alert (FlagValueInvalid; the value never travels)', { timeout: 10_000 }, async () => {
    for (const [label, value] of shapes) {
      const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }] });
      h.flags.killSwitch = async () => value as boolean;
      const list = await readEvents((await h.create()).body);
      valid(list);
      assert.deepEqual([kinds(list).filter((k) => k !== 'progress'), (list.at(-1)?.data as { outcome: string }).outcome, h.transport.calls.length], [['notice:KILL_SWITCH', 'done'], 'COORDINATOR_FALLBACK', 0], label);
      assert.deepEqual(h.alerts.map((a) => [a.code, a.error]), [['FLAG_STORE_ERROR', 'FlagValueInvalid']], label);
    }
  });

  test('P5 and P7: a non-boolean answer gives the TURN kill-switch notice, no model call; true and false keep their meaning', { timeout: 10_000 }, async () => {
    const { h, chat, regenerate } = await planned([{ route: 'chat', response: endTurn('You can compare the options in your plan.') }, { route: 'regenerate', response: endTurn(T03) }]);
    h.flags.killSwitch = async () => 'false' as unknown as boolean;
    for (const send of [() => chat('What are my options?'), regenerate]) {
      const list = await readEvents((await send()).body);
      valid(list);
      assert.deepEqual([kinds(list).filter((k) => k !== 'message:USER'), doneOf(list).no_change_reason], [['notice:KILL_SWITCH', 'done'], 'KILL_SWITCH']);
    }
    assert.equal(h.transport.calls.filter((c) => c.route !== 'compose').length, 0);
    h.flags.killSwitch = async () => false;
    const off = await readEvents((await chat('What are my options?')).body);
    assert.equal(doneOf(off).no_change_reason, 'ANSWERED', 'false: off, the model answers');
    h.flags.killSwitch = async () => true;
    const on = await readEvents((await chat('What are my options?')).body);
    assert.equal(doneOf(on).no_change_reason, 'KILL_SWITCH', 'true: on');
    assert.deepEqual(h.alerts.map((a) => a.error), ['FlagValueInvalid', 'FlagValueInvalid'], 'true and false raise no alert');
  });
});
