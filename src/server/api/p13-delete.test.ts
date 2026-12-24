// WP-16 part 2 (T-042c): P13 `DELETE /api/v1/plans/{plan_id}` (API v1.2 §4 P13, §2.12; DM-17; review J-10, its rule
// behind the one setting `erasure_drop_retrieved_ids`, pending counsel FA-3, DM-17).

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { endTurn } from '../../llm/test-support/recordings.ts';
import { METRIC_TRACE_FLAGS } from './store.ts';
import { apiChecker } from './test-support/api-contracts.ts';
import { configWith } from './test-support/config.ts';
import { apiHarness, compE01, cookieOf, E01_IDS, gate, ORIGIN, type HarnessOptions } from './test-support/harness.ts';
import { readEvents } from './test-support/sse.ts';

const PLAN = 'pln_E01_example';
const ITI = 'iti_E01_example';

async function planned(o: HarnessOptions = {}) {
  const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }], ids: E01_IDS, ...o });
  const res = await h.create();
  const cookie = cookieOf(res);
  await readEvents(res.body);
  const del = (headers: Record<string, string> = {}, body?: string, path = `/api/v1/plans/${PLAN}`) =>
    h.api.handle(new Request(`${ORIGIN}${path}`, { method: 'DELETE', headers: { origin: ORIGIN, 'idempotency-key': h.newKey(), cookie, ...headers }, ...(body === undefined ? {} : { body }) }));
  return { h, cookie, del };
}
async function errorOf(res: Response): Promise<[number, string]> {
  return [res.status, String(((await res.json()) as { error: { code: string } }).error.code)];
}

describe('P13 success: everything of the plan goes at once', () => {
  test('204 with no body; versions, working sets, chat rows, runs, keys, itinerary and session gone; every route 404; a retry with its key replays 204', async () => {
    const { h, cookie, del } = await planned();
    // A chat row (an emergency turn: no model call) and a second version (a lock), so there is something of each kind.
    const turn = await h.post(`/api/v1/plans/${PLAN}/messages`, { base_version: 1, text: 'My father collapsed, call me on +880 1700 000000' }, { cookie });
    await readEvents(turn.body);
    await h.api.handle(new Request(`${ORIGIN}/api/v1/plans/${PLAN}/items/it_A_stay_recovery/lock`, { method: 'PUT', headers: { 'content-type': 'application/json', origin: ORIGIN, 'idempotency-key': h.newKey(), cookie }, body: JSON.stringify({ base_version: 1, locked: true }) }));
    const traceId = (await h.store.getVersion(ITI, 1))?.ai_trace_id as string;
    const c8 = (await h.store.listConsents(PLAN))[0];
    const key = h.newKey();
    const res = await del({ 'idempotency-key': key });
    assert.deepEqual([res.status, await res.text(), res.headers.get('cache-control'), res.headers.get('content-type')], [204, '', 'no-store', null]);
    assert.deepEqual([await h.store.getSession(PLAN), await h.store.getItinerary(PLAN), await h.store.getVersion(ITI, 1), await h.store.getVersion(ITI, 2)], [null, null, null, null]);
    assert.deepEqual(await h.store.listMessages(PLAN, { afterTurn: null, limit: 100 }), []);
    assert.equal(await h.store.activeRun(PLAN), null);
    for (const path of ['', '/versions', '/versions/1', '/messages']) assert.deepEqual(await errorOf(await h.get(`/api/v1/plans/${PLAN}${path}`, { cookie })), [404, 'PLAN_NOT_FOUND'], path);
    assert.deepEqual(await errorOf(await del()), [404, 'PLAN_NOT_FOUND'], 'a new key: the plan is gone');
    const again = await del({ 'idempotency-key': key });
    assert.deepEqual([again.status, await again.text()], [204, ''], '§2.5: the same key replays its answer');
    // The C8 withdrawal (IDs and times only) and the audit row (IDs only).
    const consents = await h.store.listConsents(PLAN);
    assert.deepEqual(consents.map((c) => [c.type, c.withdrawn_at !== null, c.scope]), [['C8', false, {}], ['C8', true, { withdraws: c8?.id }]]);
    assert.deepEqual((await h.store.listAudit()).map((a) => [a.action, a.plan_session_id, a.journey_id, a.user_id]), [['PLAN_SESSION_DELETED', PLAN, null, null]]);
    assert.equal(JSON.stringify(await h.store.listAudit()).includes('1700'), false);
    // The trace keeps metrics only; J-10's default drops the retrieved record IDs.
    const t = await h.store.getTrace(traceId);
    assert.deepEqual([t?.plan_session_id, t?.run_id, t?.output, t?.inputs_hash, t?.refusal, t?.retrieved_ids, t?.erased_at !== null], [null, null, null, null, null, [], true]);
    assert.deepEqual([t?.stage, t?.attempts, typeof t?.input_tokens, t?.engine_versions['generator_version']], ['COMPOSE', 1, 'number', 'optgen-1.5.1'], 'metrics stay');
    assert.ok(Object.keys(t?.flags ?? {}).every((k) => METRIC_TRACE_FLAGS.includes(k)), 'only metric flags (no chosen hospitals, locks or slots)');
    assert.deepEqual(await h.store.listTraces(PLAN), [], 'no trace names the session');
  });

  test('J-10 setting (pending counsel FA-3, DM-17): erasure_drop_retrieved_ids false keeps the record IDs; everything else is still erased', async () => {
    const { h, del } = await planned({ config: configWith({ erasure_drop_retrieved_ids: false }) });
    const traceId = (await h.store.getVersion(ITI, 1))?.ai_trace_id as string;
    const before = (await h.store.getTrace(traceId))?.retrieved_ids;
    assert.equal((await del()).status, 204);
    const t = await h.store.getTrace(traceId);
    assert.ok((before?.length ?? 0) > 0);
    assert.deepEqual([t?.retrieved_ids, t?.output, t?.plan_session_id], [before, null, null]);
  });

  test('a bodiless DELETE with no Content-Type, and one with {} as JSON, both work (the body is optional)', async () => {
    const a = await planned();
    assert.equal((await a.del()).status, 204);
    const b = await planned();
    assert.equal((await b.del({ 'content-type': 'application/json' }, '{}')).status, 204);
  });
});

describe('P13 with a run in flight', () => {
  // QA re-check at 619a868: a timeout, so a P13 that leaves the run going fails here instead of hanging the suite.
  test('an active run ends at once with error PLAN_NOT_FOUND (not retryable); its late trace is stored erased, nothing else is written, no alert', { timeout: 10_000 }, async () => {
    const held = gate();
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }], llm: (inner) => ({ ...inner, compose: async (r) => { await held.wait; return inner.compose(r); } }) });
    const res = await h.create();
    const cookie = cookieOf(res);
    const del = await h.api.handle(new Request(`${ORIGIN}/api/v1/plans/pln_SYN_1`, { method: 'DELETE', headers: { origin: ORIGIN, 'idempotency-key': h.newKey(), cookie } }));
    assert.equal(del.status, 204);
    const list = await readEvents(res.body);
    const last = list.at(-1);
    assert.deepEqual([last?.type, last?.data], ['error', { code: 'PLAN_NOT_FOUND', retryable: false, retry_after_s: null }]);
    for (const e of list) assert.deepEqual(apiChecker.check('PlanEvent.v1.json', e), []);
    held.open();
    await h.api.idle();
    assert.deepEqual([await h.store.getSession('pln_SYN_1'), await h.store.getItinerary('pln_SYN_1'), await h.store.listTraces('pln_SYN_1')], [null, null, []]);
    assert.deepEqual(h.alerts, []);
  });
});

describe('P13 errors', () => {
  test('403 origin, 400 key, 415 a body that is not JSON, 400 a member, 404 another device or no cookie or no plan, 410 expired', async () => {
    const { h, del } = await planned();
    assert.deepEqual(await errorOf(await del({ origin: 'https://evil.invalid' })), [403, 'ORIGIN_NOT_ALLOWED']);
    assert.deepEqual(await errorOf(await del({ 'idempotency-key': 'nope' })), [400, 'IDEMPOTENCY_KEY_REQUIRED']);
    assert.deepEqual(await errorOf(await del({ 'content-type': 'text/plain' }, 'x')), [415, 'UNSUPPORTED_MEDIA_TYPE']);
    assert.deepEqual(await errorOf(await del({ 'content-type': 'application/json' }, '{"why":"x"}')), [400, 'VALIDATION_FAILED']);
    assert.deepEqual(await errorOf(await del({ cookie: 'mj_device=AAAA' })), [404, 'PLAN_NOT_FOUND']);
    assert.deepEqual(await errorOf(await del({ cookie: '' })), [404, 'PLAN_NOT_FOUND']);
    assert.deepEqual(await errorOf(await del({}, undefined, '/api/v1/plans/pln_nope')), [404, 'PLAN_NOT_FOUND']);
    h.advance(31 * 86_400_000);
    assert.deepEqual(await errorOf(await del()), [410, 'PLAN_EXPIRED']);
    assert.notEqual(await h.store.getSession(PLAN), null, 'nothing was erased');
  });
});
