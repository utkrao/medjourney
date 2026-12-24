// WP-16 part 1 (T-038): P15 (resume a run's events with Last-Event-ID) and P16 (cancel a run), API §2.8, §4.
// Runs are held open with a gate on the model call or on retrieval, so a test can resume or cancel mid-run.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { endTurn } from '../../llm/test-support/recordings.ts';
import { apiChecker, streamProblems } from './test-support/api-contracts.ts';
import { apiHarness, bodyE01, compE01, cookieOf, gate } from './test-support/harness.ts';
import { readEvents, readFrames, readUntil } from './test-support/sse.ts';
import type { PlanEvent, PlanView } from './types.ts';

const valid = (events: PlanEvent[]) => {
  for (const e of events) assert.deepEqual(apiChecker.check('PlanEvent.v1.json', e), [], `${e.type} at seq ${e.seq}`);
};

/** A harness whose model call waits for `held.open()`. */
function heldAtModel() {
  const held = gate();
  const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }], llm: (inner) => ({ ...inner, compose: async (r) => { await held.wait; return inner.compose(r); } }) });
  return { h, held };
}

async function errorCode(res: Response): Promise<[number, string]> {
  return [res.status, ((await res.json()) as { error: { code: string } }).error.code];
}

describe('P15 · GET /api/v1/plans/{plan_id}/runs/{run_id}/events', () => {
  test('mid-run: Last-Event-ID 2 gets seq 3 onwards, live to the end, the same events the first stream got', async () => {
    const { h, held } = heldAtModel();
    const res = await h.create();
    const cookie = cookieOf(res);
    const runId = res.headers.get('mj-run-id') as string;
    const reader = (res.body as ReadableStream<Uint8Array>).getReader();
    const before = await readUntil(reader, (e) => (e.data as { label_key?: string }).label_key === 'composing');
    assert.deepEqual(before.map((e) => e.seq), [1, 2, 3, 4]);
    const resumed = await h.get(`/api/v1/plans/pln_SYN_1/runs/${runId}/events`, { cookie, 'last-event-id': '2' });
    assert.deepEqual([resumed.status, resumed.headers.get('content-type'), resumed.headers.get('mj-run-id'), resumed.headers.get('cache-control')], [200, 'text/event-stream; charset=utf-8', runId, 'no-store']);
    held.open();
    const rest = await readEvents(resumed.body);
    const first = [...before, ...(await readUntil(reader, (e) => e.type === 'done'))];
    valid(rest);
    assert.deepEqual(rest, first.slice(2));
    assert.deepEqual(streamProblems(first), []);
  });

  test('after the run (within planner.run.buffer_ttl_s): from a seq, or all without Last-Event-ID; then 404 RUN_NOT_FOUND', async () => {
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }] });
    const res = await h.create();
    const cookie = cookieOf(res);
    const path = `/api/v1/plans/pln_SYN_1/runs/${res.headers.get('mj-run-id')}/events`;
    const all = await readEvents(res.body);
    assert.deepEqual((await readEvents((await h.get(path, { cookie, 'last-event-id': '8' })).body)).map((e) => e.seq), [9, 10, 11]);
    assert.deepEqual(await readEvents((await h.get(path, { cookie })).body), all);
    assert.deepEqual(await readEvents((await h.get(path, { cookie, 'last-event-id': '11' })).body), []);
    h.advance(600_000);
    assert.deepEqual(await errorCode(await h.get(path, { cookie })), [404, 'RUN_NOT_FOUND'], 'the client reads the plan with P2 instead');
    assert.equal(((await (await h.get('/api/v1/plans/pln_SYN_1', { cookie })).json()) as PlanView).plan?.version, 1);
  });

  test('closing the stream does not cancel the run (§2.8): the version is stored and P15 replays every event', async () => {
    const { h, held } = heldAtModel();
    const res = await h.create();
    const cookie = cookieOf(res);
    await (res.body as ReadableStream<Uint8Array>).cancel();
    held.open();
    await h.api.idle();
    assert.equal((await h.store.getRun(res.headers.get('mj-run-id') as string))?.state, 'DONE');
    const replay = await readEvents((await h.get(`/api/v1/plans/pln_SYN_1/runs/${res.headers.get('mj-run-id')}/events`, { cookie })).body);
    assert.deepEqual([replay.length, replay.at(-1)?.type], [11, 'done']);
  });

  test('errors: 404 PLAN_NOT_FOUND (another device), 404 RUN_NOT_FOUND (unknown, malformed, another plan’s run), 400 (bad Last-Event-ID), 410', async () => {
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01), times: 2 }] });
    const a = await h.create();
    const b = await h.create();
    const [ca, cb] = [cookieOf(a), cookieOf(b)];
    await Promise.all([readEvents(a.body), readEvents(b.body)]);
    const runA = a.headers.get('mj-run-id') as string;
    const runB = b.headers.get('mj-run-id') as string;
    assert.deepEqual(await errorCode(await h.get(`/api/v1/plans/pln_SYN_1/runs/${runA}/events`, { cookie: cb })), [404, 'PLAN_NOT_FOUND']);
    for (const run of ['run_SYN_none', 'x', runB]) assert.deepEqual(await errorCode(await h.get(`/api/v1/plans/pln_SYN_1/runs/${run}/events`, { cookie: ca })), [404, 'RUN_NOT_FOUND'], run);
    for (const last of ['-1', 'abc', '1.5', '']) assert.deepEqual(await errorCode(await h.get(`/api/v1/plans/pln_SYN_1/runs/${runA}/events`, { cookie: ca, 'last-event-id': last })), [400, 'VALIDATION_FAILED'], last);
    h.advance(30 * 86_400_000);
    assert.deepEqual(await errorCode(await h.get(`/api/v1/plans/pln_SYN_1/runs/${runA}/events`, { cookie: ca })), [410, 'PLAN_EXPIRED']);
  });

  test('an open stream gets `: ping` on the heartbeat (planner.sse.heartbeat_s)', async () => {
    const { h, held } = heldAtModel();
    const res = await h.create();
    const frames = readFrames(res.body);
    await Promise.resolve();
    h.timers.fire();
    held.open();
    const kinds = (await frames).map((f) => (f.kind === 'comment' ? `:${f.text}` : f.event));
    assert.ok(kinds.includes(':ping'), kinds.join(' '));
    assert.equal(kinds.at(-1), 'done');
    assert.equal(h.timers.active(), 0, 'heartbeats stop with the run');
  });
});

describe('P16 · POST /api/v1/plans/{plan_id}/runs/{run_id}/cancel', () => {
  test('during the model call: 202, the stream ends at once with done CANCELLED, no version; the trace follows (a call had started)', async () => {
    const { h, held } = heldAtModel();
    const res = await h.create();
    const cookie = cookieOf(res);
    const runId = res.headers.get('mj-run-id') as string;
    const reader = (res.body as ReadableStream<Uint8Array>).getReader();
    const before = await readUntil(reader, (e) => (e.data as { label_key?: string }).label_key === 'composing');
    const cancel = await h.post(`/api/v1/plans/pln_SYN_1/runs/${runId}/cancel`, {}, { cookie });
    assert.deepEqual([cancel.status, await cancel.json(), cancel.headers.get('cache-control')], [202, { run_id: runId }, 'no-store']);
    const rest = await readUntil(reader, (e) => e.type === 'done');
    const events = [...before, ...rest];
    valid(events);
    assert.deepEqual(streamProblems(events), []);
    assert.deepEqual(rest.map((e) => e.data), [{ result: 'CANCELLED', version: null, parent_version: null, outcome: null, option_count: null, review_state: null, no_change_reason: null, model_called: true }]);
    assert.equal((await reader.read()).done, true);
    held.open();
    await h.api.idle();
    const view = (await (await h.get('/api/v1/plans/pln_SYN_1', { cookie })).json()) as PlanView;
    assert.deepEqual([view.plan, view.plan_session.current_version, view.plan_session.active_run_id], [null, null, null], '"Your answers are saved": a session with no version');
    assert.deepEqual(apiChecker.check('PlanView.v1.json', view), []);
    const run = await h.store.getRun(runId);
    assert.deepEqual([run?.state, run?.result, run?.last_seq], ['CANCELLED', 'CANCELLED', 5]);
    const traces = await h.store.listTraces('pln_SYN_1');
    assert.deepEqual(traces.map((t) => [t.attempts, (t.flags as { cancelled: boolean }).cancelled, t.output, t.run_id]), [[1, true, null, runId]]);
  });

  test('before any model call: done CANCELLED with model_called false, and no trace (no call started)', async () => {
    const held = gate();
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }], retrieval: (inner) => ({ ...inner, candidates: async (r) => { await held.wait; return inner.candidates(r); } }) });
    const res = await h.create();
    const cookie = cookieOf(res);
    const runId = res.headers.get('mj-run-id') as string;
    assert.equal((await h.post(`/api/v1/plans/pln_SYN_1/runs/${runId}/cancel`, {}, { cookie })).status, 202);
    const events = await readEvents(res.body);
    valid(events);
    assert.deepEqual(events.map((e) => e.type), ['progress', 'done']);
    assert.equal((events[1]?.data as { model_called: boolean }).model_called, false);
    held.open();
    await h.api.idle();
    assert.deepEqual([h.transport.calls.length, (await h.store.listTraces('pln_SYN_1')).length], [0, 0]);
  });

  test('the same key replays the 202; an empty body is {}; a run that has ended is left as it is (202)', async () => {
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }] });
    const res = await h.create();
    const cookie = cookieOf(res);
    const runId = res.headers.get('mj-run-id') as string;
    await readEvents(res.body);
    const key = '01JFZ8Q4W5T7RS9ABCDEF12345';
    const path = `/api/v1/plans/pln_SYN_1/runs/${runId}/cancel`;
    const once = await h.post(path, '', { cookie, 'idempotency-key': key });
    const twice = await h.post(path, {}, { cookie, 'idempotency-key': key });
    assert.deepEqual([once.status, await once.json(), twice.status, await twice.json()], [202, { run_id: runId }, 202, { run_id: runId }]);
    assert.deepEqual([(await h.store.getRun(runId))?.state, (await h.store.getVersion('iti_SYN_2', 1))?.n], ['DONE', 1]);
  });

  test('a cancelled P1 replayed with its key after the buffer is gone gets the rebuilt done CANCELLED', async () => {
    const { h, held } = heldAtModel();
    const key = '01JFZ8Q4W5T7RS9ABCDEF12345';
    const res = await h.create(bodyE01(), { 'idempotency-key': key });
    const cookie = cookieOf(res);
    const runId = res.headers.get('mj-run-id') as string;
    const reader = (res.body as ReadableStream<Uint8Array>).getReader();
    await readUntil(reader, (e) => (e.data as { label_key?: string }).label_key === 'composing');
    await h.post(`/api/v1/plans/pln_SYN_1/runs/${runId}/cancel`, {}, { cookie });
    const done = (await readUntil(reader, (e) => e.type === 'done')).at(-1);
    held.open();
    await h.api.idle();
    h.advance(600_000);
    const rebuilt = await readEvents((await h.create(bodyE01(), { 'idempotency-key': key, cookie })).body);
    assert.deepEqual(rebuilt, [{ ...done, at: rebuilt[0]?.at } as PlanEvent]);
    valid(rebuilt);
  });

  test('errors: 403 origin, 415, 400 key, 400 unknown body member, 404 PLAN_NOT_FOUND, 404 RUN_NOT_FOUND, 410', async () => {
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01), times: 2 }] });
    const a = await h.create();
    const b = await h.create();
    const [ca, cb] = [cookieOf(a), cookieOf(b)];
    await Promise.all([readEvents(a.body), readEvents(b.body)]);
    const path = `/api/v1/plans/pln_SYN_1/runs/${a.headers.get('mj-run-id')}/cancel`;
    assert.deepEqual(await errorCode(await h.post(path, {}, { cookie: ca, origin: 'https://elsewhere.invalid' })), [403, 'ORIGIN_NOT_ALLOWED']);
    assert.deepEqual(await errorCode(await h.post(path, {}, { cookie: ca, 'content-type': 'text/plain' })), [415, 'UNSUPPORTED_MEDIA_TYPE']);
    assert.deepEqual(await errorCode(await h.post(path, {}, { cookie: ca, 'idempotency-key': 'k' })), [400, 'IDEMPOTENCY_KEY_REQUIRED']);
    const extra = await h.post(path, { reason: 'changed my mind' }, { cookie: ca });
    assert.deepEqual([extra.status, ((await extra.json()) as { error: { fields: unknown } }).error.fields], [400, [{ path: '', reason: 'UNKNOWN_FIELD' }]], 'review K-4: never the member name');
    assert.deepEqual(await errorCode(await h.post(path, {}, { cookie: cb })), [404, 'PLAN_NOT_FOUND']);
    assert.deepEqual(await errorCode(await h.post(`/api/v1/plans/pln_SYN_1/runs/${b.headers.get('mj-run-id')}/cancel`, {}, { cookie: ca })), [404, 'RUN_NOT_FOUND']);
    h.advance(30 * 86_400_000);
    assert.deepEqual(await errorCode(await h.post(path, {}, { cookie: ca })), [410, 'PLAN_EXPIRED']);
  });
});
