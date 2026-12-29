// T-053 (C-39, review J-1(b); API v1.2.4 §2.7, §4 P1, P10, P13, P16): the run budget and the abort signal on compose runs.
// A hung compose call ends at `planner.run.budget_s` with a stored COORDINATOR_FALLBACK version; a cancel (P16) or an
// erasure (P13) aborts the call itself; either way the pipeline settles at once and the generation slot comes back,
// exactly once. Calls hang in the replay transport (it sees the abort); the budget fires when the test moves the
// harness clock (manual timers): no test waits for real time. Review U-9 (T-057): every test has a 10 s timeout, so a
// regression that leaves a run hanging fails with the test's name instead of stalling the gate.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { PlanRequest } from '../../core/contracts/types/plan-request.ts';
import { generateOptionSets } from '../../core/generator/generate.ts';
import { clone, readContract } from '../../core/test-support/contracts.ts';
import type { Recording } from '../../llm/replay.ts';
import { endTurn } from '../../llm/test-support/recordings.ts';
import { referenceComposition } from '../planner/test-support/harness.ts';
import { createMemoryStore } from './memory-store.ts';
import { mergePatch } from './request-changes.ts';
import type { AiTraceRecord, PlanStore } from './store.ts';
import { apiChecker, streamProblems } from './test-support/api-contracts.ts';
import { configWith } from './test-support/config.ts';
import { apiHarness, compE01, cookieOf, csE01, E01_IDS, ORIGIN, requestE01 } from './test-support/harness.ts';
import { readEvents, readUntil } from './test-support/sse.ts';
import type { PlanEvent } from './types.ts';

const REPORTED = { input_tokens: 4900, cache_read_input_tokens: 1600 };
/** A compose call that never answers by itself (only its abort ends it), reporting its input tokens at once. */
const HANG: Recording = { route: 'compose', response: endTurn(compE01), hang: true, reported_usage: REPORTED };
const injection = readContract('examples/invalid/PlanComposition.E27-injection.json');

const composing = (e: PlanEvent) => (e.data as { label_key?: string }).label_key === 'composing';
const turn = () => new Promise<void>((resolve) => setImmediate(resolve));
const valid = (list: PlanEvent[]) => {
  for (const e of list) assert.deepEqual(apiChecker.check('PlanEvent.v1.json', e), [], `${e.type} at seq ${e.seq}`);
  assert.deepEqual(streamProblems(list), []);
};
const kinds = (list: PlanEvent[]) => list.map((e) => (e.type === 'notice' ? `notice:${(e.data as { code: string }).code}` : e.type));
const doneOf = (list: PlanEvent[]) => list.at(-1)?.data as { result: string; version: number | null; outcome: string | null; option_count: number | null; model_called: boolean };
async function errorCode(res: Response): Promise<[number, string]> {
  return [res.status, ((await res.json()) as { error: { code: string } }).error.code];
}
/** A P1 whose run has reached its (held) compose call: the reader stays open after the `composing` progress. */
async function heldP1(h: ReturnType<typeof apiHarness>) {
  const res = await h.create();
  assert.equal(res.status, 200);
  const reader = (res.body as ReadableStream<Uint8Array>).getReader();
  const before = await readUntil(reader, composing);
  return { res, reader, before, cookie: cookieOf(res), plan: res.headers.get('mj-plan-id') as string, run: res.headers.get('mj-run-id') as string };
}
const cancel = (h: ReturnType<typeof apiHarness>, plan: string, run: string, cookie: string) => h.api.handle(new Request(`${ORIGIN}/api/v1/plans/${plan}/runs/${run}/cancel`, { method: 'POST', headers: { origin: ORIGIN, 'idempotency-key': h.newKey(), cookie } }));

describe('T-053: the run budget ends a hung P1 compose call in COORDINATOR_FALLBACK', () => {
  test('the call is aborted at budget_s (the transport sees it); a stored fallback version, notice COORDINATOR_FALLBACK (PLAN), the trace RUN_BUDGET with the reported usage; the slot comes back once', { timeout: 10_000 }, async () => {
    const config = configWith({ max_concurrent_generations: 1 });
    const h = apiHarness({ config, recordings: [HANG, HANG] });
    const a = await heldP1(h);
    assert.deepEqual([h.transport.inFlight(), h.timers.timeouts()], [1, 2], 'the call is in flight; the budget and its watchdog are running');
    assert.deepEqual(await errorCode(await h.create()), [503, 'SERVICE_UNAVAILABLE'], 'the one slot is held');
    config.run_budget_s = 1; // K-7: the server copied its settings at start
    h.advance(59_999);
    assert.equal(h.transport.inFlight(), 1, 'one millisecond before the budget the call is still running');
    h.advance(1);
    const rest = await readUntil(a.reader, (e) => e.type === 'done');
    const list = [...a.before, ...rest];
    valid(list);
    assert.deepEqual(kinds(rest), ['notice:COORDINATOR_FALLBACK', 'done']);
    const notice = rest[0]?.data as { scope: string; template_id: string };
    assert.deepEqual([notice.scope, notice.template_id], ['PLAN', 'ntc_coordinator_fallback.v2']);
    assert.deepEqual([doneOf(list).result, doneOf(list).version, doneOf(list).outcome, doneOf(list).option_count, doneOf(list).model_called], ['VERSION_CREATED', 1, 'COORDINATOR_FALLBACK', 0, true]);
    assert.deepEqual([h.transport.aborted, h.transport.inFlight(), h.timers.timeouts()], [[0], 0, 0]);
    await h.api.idle();
    const [trace] = await h.store.listTraces(a.plan);
    const validation = trace?.validation as { attempts: { attempt: number; aborted?: string; stop_reason: string | null }[] };
    assert.deepEqual([trace?.attempts, (trace?.flags as { fallback_reason: string }).fallback_reason, validation.attempts, trace?.input_tokens, trace?.cache_read_tokens, trace?.output_tokens, trace?.model], [1, 'RUN_BUDGET', [{ attempt: 1, stop_reason: null, fallback: null, transport_error: null, failures: [], aborted: 'BUDGET' }], 4900, 1600, 0, 'claude-opus-5-5']);
    // The slot came back exactly once: the next P1 runs, and the one after it is refused again.
    const b = await heldP1(h);
    assert.deepEqual(await errorCode(await h.create()), [503, 'SERVICE_UNAVAILABLE'], 'released once, not twice');
    h.advance(60_000);
    await readUntil(b.reader, (e) => e.type === 'done');
    await h.api.idle();
    assert.equal(h.transport.inFlight(), 0);
  });

  test('review U-3 (T-057): a run registry passed in deps.runs, with no limits of its own, still gets the frozen budget: a hung call ends at budget_s', { timeout: 10_000 }, async () => {
    const h = apiHarness({ runRegistry: true, recordings: [HANG] });
    const a = await heldP1(h);
    assert.equal(h.runs?.get(a.run)?.run_id, a.run, 'the run lives in the injected registry');
    h.advance(60_000);
    const rest = await readUntil(a.reader, (e) => e.type === 'done');
    valid([...a.before, ...rest]);
    assert.deepEqual([kinds(rest), h.transport.aborted, doneOf(rest).outcome], [['notice:COORDINATOR_FALLBACK', 'done'], [0], 'COORDINATOR_FALLBACK']);
  });

  test('a budget spent between a call and its retry: no retry is sent; the fallback version keeps attempt 1 and its failures', { timeout: 10_000 }, async () => {
    // Attempt 1 answers (invalid) at 59 s; the budget fires at 60 s, during the flag read before the retry (within its
    // own 2 s bound, review U-1 (1)), so the retry is never sent.
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(injection), delay_ms: 59_000 }, { route: 'compose', response: endTurn(injection), times: 2 }] });
    const read = h.flags.killSwitch.bind(h.flags);
    let reads = 0;
    h.flags.killSwitch = async () => {
      if (++reads === 2) h.advance(1_000);
      return read();
    };
    const res = await h.create();
    const r = (res.body as ReadableStream<Uint8Array>).getReader();
    const before = await readUntil(r, composing);
    h.advance(59_000);
    const list = [...before, ...(await readUntil(r, (e) => e.type === 'done'))];
    valid(list);
    assert.deepEqual(kinds(list).filter((k) => k !== 'progress'), ['notice:COORDINATOR_FALLBACK', 'done']);
    assert.deepEqual([h.transport.calls.length, reads, doneOf(list).outcome, doneOf(list).model_called], [1, 2, 'COORDINATOR_FALLBACK', true]);
    const plan = res.headers.get('mj-plan-id') as string;
    const v1 = await h.store.getVersion('iti_SYN_2', 1);
    assert.deepEqual([v1?.plan.validation.attempts, v1?.plan.validation.failures.every((f) => f.attempt === 1), (v1?.plan.validation.failures.length ?? 0) > 0], [1, true, true]);
    const [trace] = await h.store.listTraces(plan);
    assert.deepEqual([trace?.attempts, (trace?.flags as { fallback_reason: string }).fallback_reason, (trace?.validation as { attempts: { aborted?: string }[] }).attempts[0]?.aborted], [1, 'RUN_BUDGET', undefined], 'the call answered before the deadline: it was not aborted');
  });

  test('the kill switch still wins: on when the budget is spent before a retry → the KILL_SWITCH hand-off', { timeout: 10_000 }, async () => {
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(injection), delay_ms: 59_000 }, { route: 'compose', response: endTurn(injection), times: 2 }] });
    let reads = 0;
    h.flags.killSwitch = async () => {
      if (++reads === 2) h.advance(1_000); // the budget fires during this read
      return reads === 2;
    };
    const r = ((await h.create()).body as ReadableStream<Uint8Array>).getReader();
    const before = await readUntil(r, composing);
    h.advance(59_000);
    const list = [...before, ...(await readUntil(r, (e) => e.type === 'done'))];
    valid(list);
    assert.deepEqual([kinds(list).filter((k) => k !== 'progress'), h.transport.calls.length], [['notice:KILL_SWITCH', 'done'], 1]);
  });
});

describe('T-053: P16 and P13 abort a hung compose call (J-1(b)); the slot comes back at once', () => {
  test('P16 during the call: the transport sees the abort; done CANCELLED at once; the trace (cancelled) has the aborted attempt and its usage; the next P1 gets the slot', { timeout: 10_000 }, async () => {
    const h = apiHarness({ config: configWith({ max_concurrent_generations: 1 }), recordings: [HANG, { route: 'compose', response: endTurn(compE01) }] });
    const a = await heldP1(h);
    assert.equal((await cancel(h, a.plan, a.run, a.cookie)).status, 202);
    const rest = await readUntil(a.reader, (e) => e.type === 'done');
    valid([...a.before, ...rest]);
    assert.deepEqual(rest.map((e) => e.data), [{ result: 'CANCELLED', version: null, parent_version: null, outcome: null, option_count: null, review_state: null, no_change_reason: null, model_called: true }]);
    await turn();
    assert.deepEqual([h.transport.aborted, h.transport.inFlight(), h.timers.timeouts()], [[0], 0, 0], 'the call itself stopped; the budget is cleared');
    const next = await h.create();
    assert.equal(next.status, 200, 'the slot came back without waiting for the call');
    await readEvents(next.body);
    await h.api.idle();
    const [trace] = await h.store.listTraces(a.plan);
    assert.deepEqual([trace?.attempts, (trace?.flags as { cancelled: boolean }).cancelled, (trace?.validation as { attempts: { aborted?: string }[] }).attempts[0]?.aborted, trace?.input_tokens, trace?.output], [1, true, 'CANCEL', 4900, null]);
    assert.equal((await h.store.getRun(a.run))?.state, 'CANCELLED');
  });

  test('P13 during the call: 204; the call is aborted; the stream ends with error PLAN_NOT_FOUND; the paid call\'s trace is stored erased with its usage; no alert', { timeout: 10_000 }, async () => {
    const inner = createMemoryStore();
    const written: AiTraceRecord[] = [];
    const store: PlanStore = { ...inner, async insertTrace(t) { written.push(t); return inner.insertTrace(t); } };
    const h = apiHarness({ store, recordings: [HANG] });
    const a = await heldP1(h);
    const del = await h.api.handle(new Request(`${ORIGIN}/api/v1/plans/${a.plan}`, { method: 'DELETE', headers: { origin: ORIGIN, 'idempotency-key': h.newKey(), cookie: a.cookie } }));
    assert.equal(del.status, 204);
    const rest = await readUntil(a.reader, (e) => e.type === 'done' || e.type === 'error');
    assert.deepEqual(rest.at(-1)?.data, { code: 'PLAN_NOT_FOUND', retryable: false, retry_after_s: null });
    await h.api.idle();
    assert.deepEqual([h.transport.aborted, h.transport.inFlight()], [[0], 0]);
    assert.equal(written.length, 1, 'the paid call is on record');
    const stored = await inner.getTrace(written[0]?.id as string);
    assert.deepEqual([stored?.plan_session_id, stored?.run_id, stored?.output, stored?.erased_at !== null, stored?.input_tokens, (stored?.validation as { attempts: { aborted?: string }[] }).attempts[0]?.aborted], [null, null, null, true, 4900, 'CANCEL']);
    assert.deepEqual(h.alerts, []);
  });

  test('50 concurrent hung P1 runs hold every slot (planner.max_concurrent_generations); the 51st gets 503 until one is aborted, then its slot; the slot comes back exactly once', { timeout: 10_000 }, async () => {
    const h = apiHarness({ recordings: [{ ...HANG, times: 51 }] });
    assert.equal(h.config.max_concurrent_generations, 50);
    const held: Awaited<ReturnType<typeof heldP1>>[] = [];
    for (let i = 0; i < 50; i++) held.push(await heldP1(h));
    assert.equal(h.transport.inFlight(), 50, 'every run is waiting on its model call');
    assert.deepEqual(await errorCode(await h.create()), [503, 'SERVICE_UNAVAILABLE']);
    const first = held[0] as Awaited<ReturnType<typeof heldP1>>;
    assert.equal((await cancel(h, first.plan, first.run, first.cookie)).status, 202);
    assert.equal(doneOf(await readUntil(first.reader, (e) => e.type === 'done')).result, 'CANCELLED');
    await turn();
    assert.deepEqual([h.transport.aborted, h.transport.inFlight()], [[0], 49]);
    const late = await heldP1(h); // the 51st request now gets the freed slot
    assert.deepEqual(await errorCode(await h.create()), [503, 'SERVICE_UNAVAILABLE'], 'one slot came back, not two');
    // The budget ends the other 50 (armed when the clock stood still), each with its fallback version.
    h.advance(60_000);
    for (const r of [...held.slice(1), late]) assert.equal(doneOf(await readUntil(r.reader, (e) => e.type === 'done')).outcome, 'COORDINATOR_FALLBACK');
    await h.api.idle();
    assert.deepEqual([h.transport.inFlight(), h.transport.aborted.length, h.timers.timeouts()], [0, 51, 0]);
    const reasons = (await Promise.all([...held, late].map((r) => h.store.listTraces(r.plan)))).flat().map((t) => ((t.flags as { cancelled: boolean }).cancelled ? 'cancelled' : (t.flags as { fallback_reason: string }).fallback_reason));
    assert.deepEqual([reasons.length, reasons.filter((x) => x === 'RUN_BUDGET').length, reasons.filter((x) => x === 'cancelled').length], [51, 50, 1]);
    const again = await h.create();
    assert.equal(again.status, 200, 'every slot is free again');
    await readEvents(again.body);
  });
});

describe('T-053: the P10 recompose under the run budget', () => {
  test('a hung recompose call ends at budget_s with a COORDINATOR_FALLBACK version holding the new answers (cause RECOMPOSE); the trace RUN_BUDGET; the slot comes back', { timeout: 10_000 }, async () => {
    const next = mergePatch(clone(requestE01), { travellers: { languages: ['en'] } }) as PlanRequest;
    const os = generateOptionSets({ request: next, candidateSet: clone(csE01), optionSetsId: 'os_probe', priceVariant: 'A', config: configWith().pipeline.planner }).optionSets;
    const h = apiHarness({ config: configWith({ max_concurrent_generations: 1 }), ids: E01_IDS, recordings: [{ route: 'compose', response: endTurn(compE01) }, HANG, { route: 'compose', response: endTurn(referenceComposition(os)) }] });
    const created = await h.create();
    const cookie = cookieOf(created);
    await readEvents(created.body);
    const res = await h.post('/api/v1/plans/pln_E01_example/request-changes', { base_version: 1, changes: { travellers: { languages: ['en'] } } }, { cookie });
    assert.equal(res.status, 200);
    const reader = (res.body as ReadableStream<Uint8Array>).getReader();
    const before = await readUntil(reader, composing);
    assert.deepEqual(await errorCode(await h.create()), [503, 'SERVICE_UNAVAILABLE'], 'the recompose holds the slot');
    h.advance(60_000);
    const list = [...before, ...(await readUntil(reader, (e) => e.type === 'done'))];
    valid(list);
    assert.equal(list[0]?.run_kind, 'COMPOSE');
    assert.deepEqual(kinds(list).filter((k) => k !== 'progress'), ['notice:COORDINATOR_FALLBACK', 'done']);
    assert.deepEqual([doneOf(list).version, doneOf(list).outcome, doneOf(list).model_called], [2, 'COORDINATOR_FALLBACK', true]);
    await h.api.idle();
    const v2 = await h.store.getVersion('iti_E01_example', 2);
    assert.deepEqual([v2?.plan.inputs_snapshot.travellers.languages, v2?.created_by, v2?.diff?.cause.action, v2?.plan.outcome], [['en'], 'AI', 'RECOMPOSE', 'COORDINATOR_FALLBACK']);
    const trace = (await h.store.listTraces('pln_E01_example')).find((t) => t.id === v2?.ai_trace_id);
    assert.deepEqual([(trace?.flags as { fallback_reason: string }).fallback_reason, trace?.input_tokens, h.transport.aborted], ['RUN_BUDGET', 4900, [1]]);
    const after = await h.create();
    assert.equal(after.status, 200, 'the slot came back');
    await readEvents(after.body);
  });
});
