// T-061 (F-44; QA T-058's V-1, V-2, V-3, V-4): late answers, late writes and an EMERGENCY notice near a cancel.
// - V-2 (b): a run the server ended during its closing write keeps its paid call's trace, written alone; no late row or
//   version lands (V-2 (a), the store refuses writes of an ended run); V-4: no late USER row.
// - V-1: an answer that comes back after the budget is never used, also from a model interface that ignores its signal.
// - V-3: an EMERGENCY notice that resolved with a cancel is still shown (a); it goes out before its row is written, so a
//   slow write and the cancel grace can't hold it back (b). C-54's rule stands: anything else after a cancel is dropped.
// T-063 (F-46 (1), C-57): W-5: an EMERGENCY show_notice in an answer the late-answer guard discards is still shown
//   (ALERT); nothing else in that answer is used, and the turn ends as the budget makes it end.
// V-5 (API v1.2.5 §2.8): a P5 turn stopped before its USER row sends only `error` or `done` CANCELLED.
// Hangs are gates the test opens late; time moves on the harness clock only; every test has a 10 s timeout (U-9).

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { Recording } from '../../llm/replay.ts';
import { endTurn, fallbackAnswer, toolCall } from '../../llm/test-support/recordings.ts';
import type { LlmResult } from '../../llm/types.ts';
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
import { cancelOutranked } from './chat.ts';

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

describe('review V-3 (T-058, T-061): an EMERGENCY notice near a cancel reaches the person (C-54)', () => {
  const ASK = 'What should we do next?';
  /** P5 whose chat answer is `code`'s show_notice; the cancel lands as the answer comes back ('sync': before the wrapper returns; 'microtask': one microtask after). */
  async function cancelWithAnswer(code: string, when: 'sync' | 'microtask') {
    let h: ReturnType<typeof apiHarness> | undefined;
    const p = await planned([{ route: 'chat', response: toolCall('show_notice', { code }) }], {
      runRegistry: true,
      llm: (inner) => ({
        ...inner,
        chat: async (r, o): Promise<LlmResult> => {
          const out = await inner.chat(r, o); // the model's answer is in hand
          const run = await h?.store.activeRun(PLAN);
          const handle = h?.runs?.get(run?.id as string);
          if (when === 'sync') handle?.requestCancel();
          else queueMicrotask(() => handle?.requestCancel());
          return out;
        },
      }),
    });
    h = p.h;
    const res = await p.chat(ASK);
    const list = await readEvents(res.body);
    valid(list);
    await p.h.api.idle();
    return { h: p.h, list, runId: res.headers.get('mj-run-id') as string, rows: (await p.h.store.listMessages(PLAN, { afterTurn: null, limit: 9 })).map((m) => [m.role, m.notice_code]) };
  }

  for (const when of ['sync', 'microtask'] as const) {
    test(`(a) the cancel lands ${when === 'sync' ? 'with' : 'one microtask after'} the answer: an EMERGENCY show_notice is still shown (ALERT) and stored, done NOTICE_SHOWN; a CLINICAL_QUESTION in the same spot is dropped (CANCELLED)`, { timeout: 10_000 }, async () => {
      const em = await cancelWithAnswer('EMERGENCY', when);
      assert.deepEqual([kinds(em.list), (em.list.find((e) => e.type === 'notice')?.data as { presentation: string }).presentation, (em.list.at(-1)?.data as { no_change_reason: string }).no_change_reason], [['message:USER', 'notice:EMERGENCY', 'done'], 'ALERT', 'NOTICE_SHOWN']);
      assert.deepEqual([em.rows, (await em.h.store.getRun(em.runId))?.state, em.h.runs?.get(em.runId)?.cancelRequested()], [[['USER', null], ['NOTICE', 'EMERGENCY']], 'DONE', true]);
      const cq = await cancelWithAnswer('CLINICAL_QUESTION', when);
      assert.deepEqual([kinds(cq.list), (cq.list.at(-1)?.data as { result: string }).result, cq.rows], [['message:USER', 'done'], 'CANCELLED', [['USER', null]]]);
    });
  }

  test('(b) EMERGENCY in hand, P16, and its NOTICE row write held past planner.run.grace_s: the ALERT has gone out before the server ends the turn (done CANCELLED); the late row is refused and alerted; the trace is kept', { timeout: 10_000 }, async () => {
    const hold = holding('appendMessages');
    hold.when = (n) => n === 2; // the turn's NOTICE row
    const { h, chat, cookie } = await planned([{ route: 'chat', response: toolCall('show_notice', { code: 'EMERGENCY' }) }], { store: hold.store });
    const res = await chat(ASK);
    const runId = res.headers.get('mj-run-id') as string;
    const read = readEvents(res.body);
    await hold.reached;
    const cancel = await h.api.handle(new Request(`${ORIGIN}/api/v1/plans/${PLAN}/runs/${runId}/cancel`, { method: 'POST', headers: { origin: ORIGIN, 'idempotency-key': h.newKey(), cookie } }));
    assert.equal(cancel.status, 202);
    h.advance(2_000);
    const list = await read;
    valid(list);
    assert.deepEqual([kinds(list), (list.find((e) => e.type === 'notice')?.data as { presentation: string }).presentation, (list.at(-1)?.data as { result: string }).result], [['message:USER', 'notice:EMERGENCY', 'done'], 'ALERT', 'CANCELLED']);
    hold.held.open();
    await h.api.idle();
    assert.deepEqual((await hold.inner.listMessages(PLAN, { afterTurn: null, limit: 9 })).map((m) => m.role), ['USER'], 'the run had ended: the store refuses the late row (V-2 (a))');
    assert.deepEqual(h.alerts.map((a) => a.code), ['STORE_ERROR'], 'the missing EMERGENCY row is alerted');
    const traces = (await hold.inner.listTraces(PLAN)).filter((t) => t.stage === 'CHAT');
    assert.deepEqual(traces.map((t) => [(t.flags as { notice_code: string }).notice_code, (t.flags as { cancelled: boolean }).cancelled]), [['EMERGENCY', true]]);
  });

  test('(b) the EMERGENCY NOTICE row\'s write fails (no cancel): the ALERT still reaches the person; the failure is alerted; the turn ends NOTICE_SHOWN, run DONE, trace stored', { timeout: 10_000 }, async () => {
    const inner = createMemoryStore();
    let appends = 0;
    const store: PlanStore = { ...inner, async appendMessages(rows) { if (++appends === 2) throw new Error('synthetic store failure'); return inner.appendMessages(rows); } };
    const { h, chat } = await planned([{ route: 'chat', response: toolCall('show_notice', { code: 'EMERGENCY' }) }], { store });
    const res = await chat(ASK);
    const list = await readEvents(res.body);
    valid(list);
    assert.deepEqual([kinds(list), (list.at(-1)?.data as { no_change_reason: string }).no_change_reason], [['message:USER', 'notice:EMERGENCY', 'done'], 'NOTICE_SHOWN']);
    await h.api.idle();
    assert.deepEqual([h.alerts.map((a) => a.code), (await inner.getRun(res.headers.get('mj-run-id') as string))?.state, (await inner.listTraces(PLAN)).filter((t) => t.stage === 'CHAT').length], [['STORE_ERROR'], 'DONE', 1]);
  });
});

describe('review W-1 (T-062): the V-3 rules pinned against QA\'s plants Q10, Q11 and Q12', () => {
  const ASK = 'What should we do next?';
  const GET_STAYS = toolCall('get_stays', { hub: 'CCU', near_hospital_id: 'hosp_ccu_T01', needs: ['KITCHEN'] });
  type When = 'in-hand' | 'micro-after-cancel';
  /** P5 whose chat answer is `response`; 'in-hand': the cancel lands as the answer comes back; 'micro-after-cancel': the cancel lands first and the answer resolves 10 microtasks later (the same macrotask). */
  async function around(response: Recording['response'], when: When) {
    let h: ReturnType<typeof apiHarness> | undefined;
    const p = await planned([{ route: 'chat', response }, { route: 'chat', response: endTurn('A second answer.') }], {
      runRegistry: true,
      llm: (inner) => ({
        ...inner,
        chat: async (r, o): Promise<LlmResult> => {
          const out = await inner.chat(r, o);
          const run = await h?.store.activeRun(PLAN);
          h?.runs?.get(run?.id as string)?.requestCancel();
          if (when === 'micro-after-cancel') for (let i = 0; i < 10; i++) await Promise.resolve();
          return out;
        },
      }),
    });
    h = p.h;
    const res = await p.chat(ASK);
    const list = await readEvents(res.body);
    valid(list);
    await p.h.api.idle();
    return { list, rows: (await p.h.store.listMessages(PLAN, { afterTurn: null, limit: 9 })).map((m) => m.role), chatCalls: p.h.transport.calls.filter((c) => c.route === 'chat').length };
  }

  for (const when of ['in-hand', 'micro-after-cancel'] as const) {
    test(`Q10: an answer that came with the cancel (${when}) and is not an EMERGENCY notice is dropped: CLINICAL_QUESTION, GUARANTEE_REQUEST, a reply, a get_stays round: nothing sent after the cancel point (no notice, no tool_status), nothing stored, no further call`, { timeout: 10_000 }, async () => {
      const cases: [string, Recording['response']][] = [['CLINICAL_QUESTION', toolCall('show_notice', { code: 'CLINICAL_QUESTION' })], ['GUARANTEE_REQUEST', toolCall('show_notice', { code: 'GUARANTEE_REQUEST' })], ['reply', endTurn('Here is a plain answer.')], ['get_stays', GET_STAYS]];
      for (const [label, response] of cases) {
        const r = await around(response, when);
        assert.deepEqual([r.list.map((e) => e.type), (r.list.at(-1)?.data as { result: string }).result, r.rows, r.chatCalls], [['message', 'done'], 'CANCELLED', ['USER'], 1], `${when} ${label}`);
      }
    });
  }

  test('Q12: an EMERGENCY answer that resolves 10 microtasks after the cancel (the same macrotask) is still shown (ALERT) and stored, done NOTICE_SHOWN', { timeout: 10_000 }, async () => {
    const r = await around(toolCall('show_notice', { code: 'EMERGENCY' }), 'micro-after-cancel');
    assert.deepEqual([kinds(r.list), (r.list.find((e) => e.type === 'notice')?.data as { presentation: string } | undefined)?.presentation, (r.list.at(-1)?.data as { no_change_reason: string }).no_change_reason, r.rows], [['message:USER', 'notice:EMERGENCY', 'done'], 'ALERT', 'NOTICE_SHOWN', ['USER', 'NOTICE']]);
  });

  test('Q11: only an EMERGENCY notice goes out before its row: a CLINICAL_QUESTION whose NOTICE row write fails is not shown, and the turn ends in error as a store fault', { timeout: 10_000 }, async () => {
    const inner = createMemoryStore();
    let appends = 0;
    const store: PlanStore = { ...inner, async appendMessages(rows) { if (++appends === 2) throw new Error('synthetic store failure'); return inner.appendMessages(rows); } };
    const { h, chat } = await planned([{ route: 'chat', response: toolCall('show_notice', { code: 'CLINICAL_QUESTION' }) }], { store });
    const list = await readEvents((await chat(ASK)).body);
    valid(list);
    assert.deepEqual([kinds(list), list.at(-1)?.data], [['message:USER', 'error'], STALLED], 'no notice before (or without) its row');
    await h.api.idle();
    assert.deepEqual((await inner.listMessages(PLAN, { afterTurn: null, limit: 9 })).map((m) => m.role), ['USER']);
  });
});

describe('reviews W-3 and W-4 (T-062): a late answer leaves no trace of being used', () => {
  test('W-3: the hand-off version made by the V-1 guard names no model of the discarded answer (generated_by nulls); the trace still records the call', { timeout: 10_000 }, async () => {
    const late = gate();
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01, 'claude-late-model-x') }], llm: (inner) => ({ ...inner, compose: async (r) => { await late.wait; return inner.compose(r); } }) });
    const res = await h.create();
    const read = readEvents(res.body);
    for (let i = 0; i < 20; i++) await turn();
    h.advance(61_000);
    late.open();
    valid(await read);
    await h.api.idle();
    const g = (await h.store.getVersion('iti_SYN_2', 1))?.plan.generated_by;
    assert.deepEqual([g?.mode, g?.model, g?.answered_by_model, g?.effort, g?.prompt_version], ['COORDINATOR', null, null, null, null]);
    const [t] = await h.store.listTraces(res.headers.get('mj-plan-id') as string);
    assert.deepEqual([t?.model, t?.attempts, (t?.validation as { attempts: { aborted?: string }[] }).attempts[0]?.aborted, t?.input_tokens], ['claude-opus-5-5', 1, 'BUDGET', 4900]);
  });

  test('W-4: on P5 and P7, an answer that comes back after a P16 (from a model that ignores its signal) is recorded as a stopped call (CANCEL, its usage), as on P1', { timeout: 10_000 }, async () => {
    const T03 = { option_set_id: 'opt_A', slot: 'STAY_RECOVERY', candidate_id: 'stay_ccu_T03', reason_codes: ['LOWEST_RANGE'], explanation: 'A lower cost stay.' };
    for (const route of ['chat', 'regenerate'] as const) {
      const held = gate();
      const recordings: Recording[] = route === 'chat' ? [{ route: 'chat', response: endTurn('You can compare the options in your plan.') }] : [{ route: 'regenerate', response: endTurn(T03) }];
      const { h, cookie, chat } = await planned(recordings, { llm: (inner) => (route === 'chat' ? { ...inner, chat: async (r) => { await held.wait; return inner.chat(r); } } : { ...inner, regenerate: async (r) => { await held.wait; return inner.regenerate(r); } }) });
      const res = route === 'chat' ? await chat('What are my options?') : await h.post(`/api/v1/plans/${PLAN}/items/it_A_stay_recovery/regenerate`, { base_version: 1, change_type: 'CHEAPER', constraints: ['LOWER_COST'] }, { cookie });
      const read = readEvents(res.body);
      for (let i = 0; i < 20; i++) await turn();
      const cancel = await h.api.handle(new Request(`${ORIGIN}/api/v1/plans/${PLAN}/runs/${res.headers.get('mj-run-id')}/cancel`, { method: 'POST', headers: { origin: ORIGIN, 'idempotency-key': h.newKey(), cookie } }));
      assert.equal(cancel.status, 202);
      assert.equal(((await read).at(-1)?.data as { result: string }).result, 'CANCELLED', route);
      held.open();
      await h.api.idle();
      const [t] = (await h.store.listTraces(PLAN)).filter((x) => x.stage === (route === 'chat' ? 'CHAT' : 'REGENERATE'));
      assert.deepEqual([t?.attempts, t?.input_tokens, t?.output, t?.answered_by_model, (t?.validation as { aborted?: unknown }).aborted, (t?.flags as { cancelled: boolean }).cancelled], [1, 4900, null, null, [{ call: 1, attempt: 1, cause: 'CANCEL' }], true], route);
    }
  });
});

describe('review W-5 (T-062; C-57, F-46 (1)): an EMERGENCY notice in an answer the late-answer guard discards is still shown', () => {
  const ASK = 'What should we do next?';
  const T03 = { option_set_id: 'opt_A', slot: 'STAY_RECOVERY', candidate_id: 'stay_ccu_T03', reason_codes: ['LOWEST_RANGE'], explanation: 'A lower cost stay.' };
  const STAYS = { hub: 'CCU', near_hospital_id: 'hosp_ccu_T01', needs: ['KITCHEN'] };
  const use = (id: string, name: string, input: unknown) => ({ type: 'tool_use', id, name, input });
  /** An EMERGENCY show_notice with a reply text and a get_stays call beside it: nothing but the ALERT may be used. */
  const MIXED: Recording['response'] = { ...toolCall('show_notice', { code: 'EMERGENCY' }), content: [{ type: 'text', text: 'Here is a plain answer.' }, use('toolu_SYN_0001', 'show_notice', { code: 'EMERGENCY' }), use('toolu_SYN_0002', 'get_stays', STAYS)] };
  const presentation = (list: PlanEvent[]) => (list.find((e) => e.type === 'notice')?.data as { presentation: string }).presentation;
  const status = (list: PlanEvent[]) => list.map((e) => (e.type === 'tool_status' ? `${(e.data as { tool: string }).tool}:${(e.data as { state: string }).state}` : kinds([e])[0])).filter((k) => k !== 'warning');
  /**
   * A planned E01 whose `heldCall`-th chat call (a model that ignores its signal) answers at 61 s, after the 60 s budget
   * and before the watchdog. Returns the turn's events, its rows and its CHAT trace.
   */
  async function lateChat(recordings: Recording[], heldCall: number, o: HarnessOptions = {}) {
    const reached = gate();
    const late = gate();
    let chats = 0;
    const p = await planned(recordings, { ...o, llm: (inner) => ({ ...inner, chat: async (r) => { if (++chats === heldCall) { reached.open(); await late.wait; } return inner.chat(r); } }) });
    const res = await p.chat(ASK);
    const read = readEvents(res.body);
    await reached.wait;
    for (let i = 0; i < 20; i++) await turn();
    p.h.advance(60_000);
    p.h.advance(1_000);
    late.open();
    const list = await read;
    valid(list);
    await p.h.api.idle();
    const rows = (await p.h.store.listMessages(PLAN, { afterTurn: null, limit: 9 })).map((m) => [m.role, m.notice_code, m.based_on_version_n]);
    const [t] = (await p.h.store.listTraces(PLAN)).filter((x) => x.stage === 'CHAT');
    const trace = [t?.attempts, t?.input_tokens, t?.output, (t?.validation as { aborted?: unknown }).aborted, (t?.flags as { fallback_reason: string }).fallback_reason, (t?.flags as { notice_code: string | null }).notice_code, (t?.flags as { tools: string[] }).tools];
    return { h: p.h, list, rows, trace, chatCalls: p.h.transport.calls.filter((c) => c.route === 'chat').length };
  }

  test('P5: the late answer is an EMERGENCY show_notice with a reply text and a get_stays call: the ALERT, then the TURN fallback and done FALLBACK; no reply, no tool round; both NOTICE rows; the call stays a stopped call (BUDGET, its usage)', { timeout: 10_000 }, async () => {
    const r = await lateChat([{ route: 'chat', response: MIXED }, { route: 'chat', response: endTurn('A second answer.') }], 1);
    assert.deepEqual([status(r.list), presentation(r.list), r.list.at(-1)?.data], [['message:USER', 'notice:EMERGENCY', 'notice:COORDINATOR_FALLBACK', 'done'], 'ALERT', { result: 'NO_CHANGE', version: 1, parent_version: null, outcome: null, option_count: null, review_state: null, no_change_reason: 'FALLBACK', model_called: true }]);
    assert.deepEqual([r.rows, r.chatCalls], [[['USER', null, 1], ['NOTICE', 'EMERGENCY', 1], ['NOTICE', 'COORDINATOR_FALLBACK', 1]], 1]);
    assert.deepEqual(r.trace, [1, 4900, null, [{ call: 1, attempt: 1, cause: 'BUDGET' }], 'RUN_BUDGET', 'EMERGENCY', []]);
  });

  test('P5 tool round: after a get_stays round, the late answer is an EMERGENCY show_notice: the ALERT, then the TURN fallback; the stopped call is call 2', { timeout: 10_000 }, async () => {
    const r = await lateChat([{ route: 'chat', response: toolCall('get_stays', STAYS) }, { route: 'chat', response: toolCall('show_notice', { code: 'EMERGENCY' }) }, { route: 'chat', response: endTurn('A third answer.') }], 2);
    assert.deepEqual([status(r.list), presentation(r.list), (r.list.at(-1)?.data as { no_change_reason: string }).no_change_reason], [['message:USER', 'get_stays:STARTED', 'get_stays:FINISHED', 'notice:EMERGENCY', 'notice:COORDINATOR_FALLBACK', 'done'], 'ALERT', 'FALLBACK']);
    assert.deepEqual([r.rows, r.chatCalls], [[['USER', null, 1], ['NOTICE', 'EMERGENCY', 1], ['NOTICE', 'COORDINATOR_FALLBACK', 1]], 2]);
    assert.deepEqual(r.trace, [2, 9800, null, [{ call: 2, attempt: 1, cause: 'BUDGET' }], 'RUN_BUDGET', 'EMERGENCY', ['get_stays']]);
  });

  test('P5 after a stored change: the late answer is an EMERGENCY show_notice: the ALERT after the change block, done VERSION_CREATED (no fallback notice, step 8); its NOTICE row on version 2', { timeout: 10_000 }, async () => {
    const change = toolCall('request_plan_change', { change_type: 'CHEAPER', option_set_id: 'opt_A', slot: 'STAY_RECOVERY', constraints: ['LOWER_COST'] });
    const r = await lateChat([{ route: 'chat', response: change }, { route: 'regenerate', response: endTurn(T03) }, { route: 'chat', response: toolCall('show_notice', { code: 'EMERGENCY' }) }], 2);
    assert.deepEqual([status(r.list), presentation(r.list)], [['message:USER', 'request_plan_change:STARTED', 'regenerate_item:STARTED', 'plan_changed', 'option', 'regenerate_item:FINISHED', 'request_plan_change:FINISHED', 'notice:EMERGENCY', 'done'], 'ALERT']);
    const done = r.list.at(-1)?.data as { result: string; version: number; model_called: boolean };
    assert.deepEqual([done.result, done.version, done.model_called, r.rows], ['VERSION_CREATED', 2, true, [['USER', null, 1], ['NOTICE', 'EMERGENCY', 2]]]);
    assert.deepEqual(r.trace.slice(3, 6), [[{ call: 2, attempt: 1, cause: 'BUDGET' }], 'RUN_BUDGET', 'EMERGENCY']);
  });

  test('no ALERT when the late answer carries no EMERGENCY a reply could show: a CLINICAL_QUESTION notice, or an EMERGENCY from a fallback model not cleared: the TURN fallback alone (V-1)', { timeout: 10_000 }, async () => {
    const uncleared: Recording['response'] = { ...fallbackAnswer('x'), content: [{ type: 'fallback', from_model: 'claude-opus-5-5', to_model: 'claude-opus-5' }, use('toolu_SYN_0001', 'show_notice', { code: 'EMERGENCY' })], stop_reason: 'tool_use' };
    for (const [label, response] of [['CLINICAL_QUESTION', toolCall('show_notice', { code: 'CLINICAL_QUESTION' })], ['uncleared fallback', uncleared]] as const) {
      const r = await lateChat([{ route: 'chat', response }], 1);
      assert.deepEqual([status(r.list), r.rows, r.trace[5]], [['message:USER', 'notice:COORDINATOR_FALLBACK', 'done'], [['USER', null, 1], ['NOTICE', 'COORDINATOR_FALLBACK', 1]], null], label);
    }
  });

  test('W-2: the ALERT goes out before its row; when the rows\' write fails, only the ALERT has gone out (no fallback notice without its row): done FALLBACK, STORE_ERROR alerted, run DONE', { timeout: 10_000 }, async () => {
    const inner = createMemoryStore();
    let appends = 0;
    const store: PlanStore = { ...inner, async appendMessages(rows) { if (++appends === 2) throw new Error('synthetic store failure'); return inner.appendMessages(rows); } };
    const r = await lateChat([{ route: 'chat', response: toolCall('show_notice', { code: 'EMERGENCY' }) }], 1, { store });
    assert.deepEqual([status(r.list), (r.list.at(-1)?.data as { no_change_reason: string }).no_change_reason, r.rows], [['message:USER', 'notice:EMERGENCY', 'done'], 'FALLBACK', [['USER', null, 1]]]);
    assert.deepEqual([r.h.alerts.map((a) => a.code), r.trace[5]], [['STORE_ERROR'], 'EMERGENCY']);
  });

  test('W-2: the rows\' write held past the watchdog (62 s): the ALERT went out before it, the server ends the turn (`error`); the late rows are refused (P6 lacks them) and alerted; the trace is kept', { timeout: 10_000 }, async () => {
    const hold = holding('appendMessages');
    hold.when = (n) => n === 2; // the turn's NOTICE rows
    const late = gate();
    const { h, chat } = await planned([{ route: 'chat', response: toolCall('show_notice', { code: 'EMERGENCY' }) }], { store: hold.store, llm: (inner) => ({ ...inner, chat: async (r) => { await late.wait; return inner.chat(r); } }) });
    const res = await chat(ASK);
    const read = readEvents(res.body);
    for (let i = 0; i < 20; i++) await turn();
    h.advance(60_000);
    h.advance(1_000);
    late.open();
    await hold.reached;
    h.advance(1_000);
    const list = await read;
    valid(list);
    assert.deepEqual([status(list), presentation(list), list.at(-1)?.data], [['message:USER', 'notice:EMERGENCY', 'error'], 'ALERT', STALLED]);
    hold.held.open();
    await h.api.idle();
    assert.deepEqual((await hold.inner.listMessages(PLAN, { afterTurn: null, limit: 9 })).map((m) => m.role), ['USER'], 'the run had ended: the store refuses the late rows (V-2 (a))');
    assert.deepEqual(h.alerts.map((a) => a.code).sort(), ['RUN_STALLED', 'STORE_ERROR']);
    const traces = (await hold.inner.listTraces(PLAN)).filter((t) => t.stage === 'CHAT');
    assert.deepEqual(traces.map((t) => [(t.flags as { notice_code: string }).notice_code, (t.validation as { aborted?: unknown }).aborted]), [['EMERGENCY', [{ call: 1, attempt: 1, cause: 'BUDGET' }]]]);
  });

  test('C-54 with W-5: a cancel that lands after the discarded EMERGENCY answer came back is too late for it (the budget\'s ending stands); a plain budget fallback and an ended run are not outranked', () => {
    const open = { ended: () => false };
    assert.deepEqual([cancelOutranked({ kind: 'fallback', emergency: true }, open), cancelOutranked({ kind: 'fallback' }, open), cancelOutranked({ kind: 'fallback', emergency: true }, { ended: () => true }), cancelOutranked({ kind: 'notice', code: 'EMERGENCY' }, open), cancelOutranked({ kind: 'notice', code: 'CLINICAL_QUESTION' }, open)], [true, false, false, true, false]);
  });

  test('P7 (and a P5 change\'s regenerate call): the regenerate route reads structured output only, so a late answer holding a show_notice tool block carries no notice: no ALERT, the V-1 ending', { timeout: 10_000 }, async () => {
    const late = gate();
    const notice: Recording['response'] = { ...endTurn(T03), content: [{ type: 'text', text: JSON.stringify(T03) }, use('toolu_SYN_0001', 'show_notice', { code: 'EMERGENCY' })] };
    const { h, cookie } = await planned([{ route: 'regenerate', response: notice }], { llm: (inner) => ({ ...inner, regenerate: async (r) => { await late.wait; return inner.regenerate(r); } }) });
    const res = await h.post(`/api/v1/plans/${PLAN}/items/it_A_stay_recovery/regenerate`, { base_version: 1, change_type: 'CHEAPER', constraints: ['LOWER_COST'] }, { cookie });
    const read = readEvents(res.body);
    for (let i = 0; i < 20; i++) await turn();
    h.advance(60_000);
    h.advance(1_000);
    late.open();
    const list = await read;
    valid(list);
    assert.deepEqual(status(list), ['regenerate_item:STARTED', 'notice:COORDINATOR_FALLBACK', 'regenerate_item:FAILED', 'done']);
  });
});

describe('review V-5 (T-058; API v1.2.5 §2.8): a P5 turn stopped before its USER row is stored sends only its terminal event, and the stream checker accepts it', () => {
  test('hung in listMessages: the watchdog sends `error` alone; P16 plus the cancel grace sends `done` CANCELLED alone; both pass the §2.8 checker', { timeout: 10_000 }, async () => {
    for (const stop of ['watchdog', 'cancel'] as const) {
      const hold = holding('listMessages');
      hold.when = (n) => n === 1;
      const { h, chat, cookie } = await planned([{ route: 'chat', response: endTurn('x') }], { store: hold.store });
      const res = await chat('What are my options?');
      const read = readEvents(res.body);
      await hold.reached;
      if (stop === 'watchdog') h.advance(62_000);
      else {
        const cancel = await h.api.handle(new Request(`${ORIGIN}/api/v1/plans/${PLAN}/runs/${res.headers.get('mj-run-id')}/cancel`, { method: 'POST', headers: { origin: ORIGIN, 'idempotency-key': h.newKey(), cookie } }));
        assert.equal(cancel.status, 202);
        h.advance(2_000);
      }
      const list = await read;
      valid(list);
      assert.deepEqual(list.map((e) => [e.type, (e.data as { result?: string }).result ?? (e.data as { code?: string }).code]), [stop === 'watchdog' ? ['error', 'INTERNAL_ERROR'] : ['done', 'CANCELLED']], stop);
      hold.held.open();
      await h.api.idle();
    }
  });
});
