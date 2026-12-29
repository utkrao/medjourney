// T-061 (F-44; QA T-058's V-1, V-2, V-3, V-4): late answers, late writes and an EMERGENCY notice near a cancel.
// - V-2 (b): a run the server ended during its closing write keeps its paid call's trace, written alone; no late row or
//   version lands (V-2 (a), the store refuses writes of an ended run); V-4: no late USER row.
// Hangs are gates the test opens late; time moves on the harness clock only; every test has a 10 s timeout (U-9).

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { Recording } from '../../llm/replay.ts';
import { endTurn } from '../../llm/test-support/recordings.ts';
import { createMemoryStore } from './memory-store.ts';
import type { PlanStore } from './store.ts';
import { apiChecker, streamProblems } from './test-support/api-contracts.ts';
import { configWith } from './test-support/config.ts';
import { apiHarness, compE01, cookieOf, E01_IDS, gate, ORIGIN, requestE01, csE01, type HarnessOptions } from './test-support/harness.ts';
import { readEvents, readUntil } from './test-support/sse.ts';
import type { PlanEvent } from './types.ts';
import { generateOptionSets } from '../../core/generator/generate.ts';
import { clone } from '../../core/test-support/contracts.ts';
import type { PlanRequest } from '../../core/contracts/types/plan-request.ts';
import { referenceComposition } from '../planner/test-support/harness.ts';
import { mergePatch } from './request-changes.ts';

const PLAN = 'pln_E01_example';
const STALLED = { code: 'INTERNAL_ERROR', retryable: true, retry_after_s: null };
const turn = () => new Promise<void>((resolve) => setImmediate(resolve));
const valid = (list: PlanEvent[]) => {
  for (const e of list) assert.deepEqual(apiChecker.check('PlanEvent.v1.json', e), [], `${e.type} at seq ${e.seq}`);
  assert.deepEqual(streamProblems(list), []);
};
const kinds = (list: PlanEvent[]) => list.map((e) => (e.type === 'message' ? `message:${(e.data as { role: string }).role}` : e.type === 'notice' ? `notice:${(e.data as { code: string }).code}` : e.type));

type Held = 'appendMessages' | 'commitCompose' | 'listMessages';
/**
 * The memory store with one method held behind a gate once `when(n)` holds for its n-th call: `before` holds it before
 * the write reaches the store (so the store judges it after the hold), `after` lets the write land and holds its answer.
 */
function holding(method: Held, where: 'before' | 'after' = 'before') {
  const inner = createMemoryStore();
  const held = gate();
  const reached = gate();
  let n = 0;
  const store = { ...inner } as PlanStore;
  const original = (inner[method] as (...a: unknown[]) => Promise<unknown>).bind(inner);
  const hold = { inner, store, held, reached: reached.wait, when: (_n: number) => false };
  (store as unknown as Record<string, unknown>)[method] = async (...a: unknown[]) => {
    const now = hold.when(++n);
    if (now && where === 'before') {
      reached.open();
      await held.wait;
    }
    const out = await original(...a);
    if (now && where === 'after') {
      reached.open();
      await held.wait;
    }
    return out;
  };
  return hold;
}

/** A planned E01 (version 1) whose later calls answer from `recordings`. */
async function planned(recordings: Recording[], o: HarnessOptions = {}) {
  const h = apiHarness({ ids: E01_IDS, ...o, recordings: [{ route: 'compose', response: endTurn(compE01) }, ...recordings] });
  const res = await h.create();
  const cookie = cookieOf(res);
  await readEvents(res.body);
  const chat = (text: string) => h.post(`/api/v1/plans/${PLAN}/messages`, { base_version: 1, text }, { cookie });
  return { h, cookie, chat };
}

describe('review V-2 (b) (T-058, T-061): a run the server ended during its closing write keeps its paid call\'s trace, alone', () => {
  for (const where of ['before', 'after'] as const) {
    test(`P5: the reply rows' write ${where === 'before' ? 'held before it lands (the store refuses it)' : 'landed, its answer held'} past the deadline + grace: error; the CHAT trace written alone (fault RunStalled), never with a second end of the run; no store alert`, { timeout: 10_000 }, async () => {
      const hold = holding('appendMessages', where);
      hold.when = (n) => n === 2; // n 1 is the USER row; n 2 the turn's closing rows
      const { h, chat } = await planned([{ route: 'chat', response: endTurn('You can compare the options in your plan.') }], { store: hold.store });
      const res = await chat('What are my options?');
      const read = readUntil((res.body as ReadableStream<Uint8Array>).getReader(), (e) => e.type === 'done' || e.type === 'error');
      await hold.reached;
      h.advance(62_000);
      const list = await read;
      valid(list);
      assert.deepEqual([kinds(list), list.at(-1)?.data], [['message:USER', 'error'], STALLED]);
      hold.held.open();
      await h.api.idle();
      const rows = (await hold.inner.listMessages(PLAN, { afterTurn: null, limit: 9 })).map((m) => m.role);
      assert.deepEqual(rows, where === 'before' ? ['USER'] : ['USER', 'ASSISTANT'], where === 'before' ? 'the late row is refused' : 'the row had landed before the run ended (a write in flight, KL-1)');
      const traces = (await hold.inner.listTraces(PLAN)).filter((t) => t.stage === 'CHAT');
      assert.deepEqual(traces.map((t) => [t.attempts, t.input_tokens, (t.flags as { fault: string }).fault, (t.flags as { cancelled: boolean }).cancelled]), [[1, 4900, 'RunStalled', false]], 'the paid call is on record');
      assert.deepEqual([(await hold.inner.getRun(res.headers.get('mj-run-id') as string))?.state, h.alerts.map((a) => a.code)], ['FAILED', ['RUN_STALLED']], 'the run stays FAILED; no STORE_ERROR from a second end of the run');
    });
  }

  test('P1: the commit held past the deadline + grace: error; no version after; the COMPOSE trace written alone (fault RunStalled, the call\'s usage, no output)', { timeout: 10_000 }, async () => {
    const hold = holding('commitCompose');
    hold.when = (n) => n === 1;
    const h = apiHarness({ store: hold.store, recordings: [{ route: 'compose', response: endTurn(compE01) }] });
    const res = await h.create();
    const plan = res.headers.get('mj-plan-id') as string;
    const read = readEvents(res.body);
    await hold.reached;
    h.advance(62_000);
    const list = await read;
    valid(list);
    assert.deepEqual(list.at(-1)?.data, STALLED);
    hold.held.open();
    await h.api.idle();
    assert.equal(await hold.inner.getVersion('iti_SYN_2', 1), null, 'the late commit is refused');
    const traces = await hold.inner.listTraces(plan);
    assert.deepEqual(traces.map((t) => [t.attempts, t.input_tokens, t.output, (t.flags as { fault: string }).fault, (t.flags as { cancelled: boolean }).cancelled]), [[1, 4900, null, 'RunStalled', false]]);
    assert.deepEqual(h.alerts.map((a) => a.code), ['RUN_STALLED']);
  });

  test('P10 recompose: the commit held, P16, the grace passes: done CANCELLED; no version 2 after; the trace written alone, flagged cancelled', { timeout: 10_000 }, async () => {
    const next = mergePatch(clone(requestE01), { travellers: { languages: ['en'] } }) as PlanRequest;
    const os = generateOptionSets({ request: next, candidateSet: clone(csE01), optionSetsId: 'os_probe', priceVariant: 'A', config: configWith().pipeline.planner }).optionSets;
    const hold = holding('commitCompose');
    hold.when = (n) => n === 2; // n 1 is version 1's commit
    const { h, cookie } = await planned([{ route: 'compose', response: endTurn(referenceComposition(os)) }], { store: hold.store });
    const res = await h.post(`/api/v1/plans/${PLAN}/request-changes`, { base_version: 1, changes: { travellers: { languages: ['en'] } } }, { cookie });
    const read = readEvents(res.body);
    await hold.reached;
    const cancel = await h.api.handle(new Request(`${ORIGIN}/api/v1/plans/${PLAN}/runs/${res.headers.get('mj-run-id')}/cancel`, { method: 'POST', headers: { origin: ORIGIN, 'idempotency-key': h.newKey(), cookie } }));
    assert.equal(cancel.status, 202);
    h.advance(2_000);
    const list = await read;
    valid(list);
    assert.equal((list.at(-1)?.data as { result: string }).result, 'CANCELLED');
    hold.held.open();
    await h.api.idle();
    assert.deepEqual([await hold.inner.getVersion('iti_E01_example', 2), (await hold.inner.getItinerary(PLAN))?.current_version_n], [null, 1]);
    const traces = (await hold.inner.listTraces(PLAN)).filter((t) => t.run_id === res.headers.get('mj-run-id'));
    assert.deepEqual(traces.map((t) => [t.attempts, (t.flags as { cancelled: boolean }).cancelled, (t.flags as { fault: string | null }).fault]), [[1, true, null]]);
  });
});

describe('review V-4 (T-058, T-061): a P5 turn ended while hung in listMessages stores no USER row afterwards', () => {
  test('hung in listMessages past budget_s + grace_s from the turn\'s start: error; when the read resumes, no USER row is written; no alert but RUN_STALLED', { timeout: 10_000 }, async () => {
    const hold = holding('listMessages');
    hold.when = (n) => n === 1;
    const { h, chat } = await planned([{ route: 'chat', response: endTurn('x') }], { store: hold.store });
    const res = await chat('What are my options?');
    const read = readEvents(res.body);
    await hold.reached;
    h.advance(62_000);
    assert.deepEqual((await read).at(-1)?.data, STALLED);
    hold.held.open();
    await h.api.idle();
    for (let i = 0; i < 5; i++) await turn();
    assert.deepEqual(await hold.inner.listMessages(PLAN, { afterTurn: null, limit: 9 }), [], 'no USER row after the end (P6 shows nothing)');
    assert.deepEqual([h.alerts.map((a) => a.code), h.transport.calls.filter((c) => c.route === 'chat').length], [['RUN_STALLED'], 0]);
  });
});

describe('review V-1 (T-058, T-061): an answer that comes back after the budget is never used, whatever model interface produced it', () => {
  const T03 = { option_set_id: 'opt_A', slot: 'STAY_RECOVERY', candidate_id: 'stay_ccu_T03', reason_codes: ['LOWEST_RANGE'], explanation: 'A lower cost stay.' };
  /** Moves past the 60 s budget, then lets the held model answer at 61 s (before the watchdog's 62 s). */
  async function answerAt61(h: ReturnType<typeof apiHarness>, late: { open(): void }): Promise<void> {
    for (let i = 0; i < 20; i++) await turn();
    h.advance(60_000);
    h.advance(1_000);
    late.open();
  }

  test('P1: a model that ignores its signal answers at 61 s: the answer is not used; the stored version is the COORDINATOR_FALLBACK hand-off; the call is on record (aborted BUDGET, its usage)', { timeout: 10_000 }, async () => {
    const late = gate();
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }], llm: (inner) => ({ ...inner, compose: async (r) => { await late.wait; return inner.compose(r); } }) });
    const res = await h.create();
    const read = readEvents(res.body);
    await answerAt61(h, late);
    const list = await read;
    valid(list);
    assert.deepEqual([kinds(list).filter((k) => k !== 'progress'), (list.at(-1)?.data as { outcome: string }).outcome], [['notice:COORDINATOR_FALLBACK', 'done'], 'COORDINATOR_FALLBACK']);
    await h.api.idle();
    const v1 = await h.store.getVersion('iti_SYN_2', 1);
    assert.deepEqual([v1?.plan.outcome, v1?.plan.generated_by.mode, v1?.plan.options.length], ['COORDINATOR_FALLBACK', 'COORDINATOR', 0], 'no AI_DRAFT plan from the late answer');
    const [t] = await h.store.listTraces(res.headers.get('mj-plan-id') as string);
    assert.deepEqual([t?.attempts, (t?.flags as { fallback_reason: string }).fallback_reason, (t?.validation as { attempts: { aborted?: string }[] }).attempts[0]?.aborted, t?.input_tokens, t?.output], [1, 'RUN_BUDGET', 'BUDGET', 4900, null]);
  });

  test('P5: a chat model that ignores its signal answers at 61 s: no reply sent or stored; the TURN fallback; the call is on record (stopped, BUDGET, its usage)', { timeout: 10_000 }, async () => {
    const late = gate();
    const { h, chat } = await planned([{ route: 'chat', response: endTurn('You can compare the options in your plan.') }], { llm: (inner) => ({ ...inner, chat: async (r) => { await late.wait; return inner.chat(r); } }) });
    const res = await chat('What are my options?');
    const read = readEvents(res.body);
    await answerAt61(h, late);
    const list = await read;
    valid(list);
    assert.deepEqual([kinds(list), (list.at(-1)?.data as { no_change_reason: string }).no_change_reason], [['message:USER', 'notice:COORDINATOR_FALLBACK', 'done'], 'FALLBACK']);
    await h.api.idle();
    assert.deepEqual((await h.store.listMessages(PLAN, { afterTurn: null, limit: 9 })).map((m) => m.role), ['USER', 'NOTICE'], 'no ASSISTANT row');
    const [t] = (await h.store.listTraces(PLAN)).filter((x) => x.stage === 'CHAT');
    assert.deepEqual([t?.attempts, t?.output, (t?.flags as { fallback_reason: string }).fallback_reason, (t?.validation as { aborted?: unknown }).aborted, t?.input_tokens], [1, null, 'RUN_BUDGET', [{ call: 1, attempt: 1, cause: 'BUDGET' }], 4900]);
  });

  test('P7: a regenerate model that ignores its signal answers at 61 s: no version; COORDINATOR_FALLBACK (TURN), tool_status FAILED; the call is on record', { timeout: 10_000 }, async () => {
    const late = gate();
    const { h, cookie } = await planned([{ route: 'regenerate', response: endTurn(T03) }], { llm: (inner) => ({ ...inner, regenerate: async (r) => { await late.wait; return inner.regenerate(r); } }) });
    const res = await h.post(`/api/v1/plans/${PLAN}/items/it_A_stay_recovery/regenerate`, { base_version: 1, change_type: 'CHEAPER', constraints: ['LOWER_COST'] }, { cookie });
    const read = readEvents(res.body);
    await answerAt61(h, late);
    const list = await read;
    valid(list);
    assert.deepEqual(list.map((e) => (e.type === 'tool_status' ? `tool_status:${(e.data as { state: string }).state}` : e.type === 'notice' ? `notice:${(e.data as { code: string }).code}` : e.type)), ['tool_status:STARTED', 'notice:COORDINATOR_FALLBACK', 'tool_status:FAILED', 'done']);
    await h.api.idle();
    assert.equal((await h.store.getItinerary(PLAN))?.current_version_n, 1, 'no version from the late answer');
    const [t] = (await h.store.listTraces(PLAN)).filter((x) => x.stage === 'REGENERATE');
    assert.deepEqual([t?.output, (t?.validation as { aborted?: unknown }).aborted, t?.input_tokens], [null, [{ call: 1, attempt: 1, cause: 'BUDGET' }], 4900]);
  });
});
