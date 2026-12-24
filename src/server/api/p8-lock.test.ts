// WP-16 part 2 (T-042a): P8 `PUT /api/v1/plans/{plan_id}/items/{item_id}/lock` (API contract v1.2 §4 P8 and its build
// rules, §2.11). Every view is checked against PlanView.v1 (its diff against PlanDiff.v1 through it) and P4 against
// PlanVersionList.v1.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { RenderedPlan } from '../../core/contracts/types/rendered-plan.ts';
import { endTurn } from '../../llm/test-support/recordings.ts';
import { apiChecker } from './test-support/api-contracts.ts';
import { configWith } from './test-support/config.ts';
import { apiHarness, compE01, cookieOf, E01_IDS, gate, ORIGIN, type HarnessOptions } from './test-support/harness.ts';
import { readEvents } from './test-support/sse.ts';
import type { PlanView, VersionList } from './types.ts';

const PLAN = 'pln_E01_example';

async function planned(o: HarnessOptions = {}) {
  const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }], ids: E01_IDS, ...o });
  const res = await h.create();
  const cookie = cookieOf(res);
  await readEvents(res.body);
  const lock = (item: string, body: unknown, headers: Record<string, string> = {}) =>
    h.api.handle(new Request(`${ORIGIN}/api/v1/plans/${PLAN}/items/${item}/lock`, { method: 'PUT', headers: { 'content-type': 'application/json', origin: ORIGIN, 'idempotency-key': h.newKey(), cookie, ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) }));
  return { h, cookie, lock };
}

async function viewOf(res: Response): Promise<PlanView> {
  assert.equal(res.status, 200, res.status === 200 ? '' : await res.clone().text());
  const view = (await res.json()) as PlanView;
  assert.deepEqual(apiChecker.check('PlanView.v1.json', view), []);
  return view;
}

async function errorOf(res: Response): Promise<[number, string, Record<string, unknown>]> {
  const body = (await res.json()) as { error: Record<string, unknown> };
  return [res.status, String(body.error['code']), body.error];
}

const item = (plan: RenderedPlan | null, id: string) => plan?.options.flatMap((o) => o.items).find((it) => it.item_id === id);

describe('P8 success', () => {
  test('lock the transfer: version 2 with only `locked` changed, a SET_LOCK diff, Undo to 1; labels, warnings, rendered and review state kept', async () => {
    const { h, lock } = await planned();
    const before = (await h.store.getVersion('iti_E01_example', 1))?.plan as RenderedPlan;
    const view = await viewOf(await lock('it_A_transfer', { base_version: 1, locked: true }));
    const p = view.plan as RenderedPlan;
    assert.deepEqual([p.version, p.parent_version, p.created_by, p.ai_trace_id, p.review_state], [2, 1, 'USER', null, before.review_state]);
    assert.deepEqual(p.validation, { passed: true, attempts: 0, checks_run: [], failures: [] });
    assert.equal(item(p, 'it_A_transfer')?.locked, true);
    // Nothing else of the version moved (the projection aside): a lock alone is not a change (§2.11).
    const strip = (x: RenderedPlan) => ({ ...x, version: 0, parent_version: 0, created_at: '', created_by: '', ai_trace_id: null, validation: null, options: x.options.map((o) => ({ ...o, explain: null, items: o.items.map((it) => ({ ...it, locked: false, explain: null })) })), rendered: { ...x.rendered, options: x.rendered.options.map((r) => ({ ...r, explanation: null })) }, clarifying_questions: [], generated_by: { ...x.generated_by, explanation_shown: false } });
    assert.deepEqual(strip(p), strip(before));
    assert.equal(p.options[0]?.label_code, 'BALANCED', 'no CUSTOM for a lock');
    assert.deepEqual(view.diff_from_parent?.cause, { action: 'SET_LOCK', via: 'UI', option_id: 'opt_A', item_id: 'it_A_transfer', locked: true });
    assert.deepEqual(view.diff_from_parent?.changes, [{ option_id: 'opt_A', item_id: 'it_A_transfer', milestone_id: null, field: 'locked', before: false, after: true, before_text: null, after_text: null, moved_by: null }]);
    assert.deepEqual([view.diff_from_parent?.undoable, view.diff_from_parent?.totals, view.diff_from_parent?.warnings_added, view.diff_from_parent?.warnings_removed], [true, [], [], []]);
    assert.deepEqual(view.plan_session.undo, { available: true, restores_version: 1 });
    const stored = await h.store.getVersion('iti_E01_example', 2);
    assert.ok(stored?.working_set !== null && stored?.working_set !== undefined, 'the working set carries over (chat placeholders, T-042b edits)');
  });

  test('lock the hospital: the consult and the treatment are both locked; unlock again makes version 3', async () => {
    const { lock } = await planned();
    const v2 = await viewOf(await lock('it_A_hospital_treatment', { base_version: 1, locked: true }));
    assert.deepEqual([item(v2.plan, 'it_A_hospital_consult')?.locked, item(v2.plan, 'it_A_hospital_treatment')?.locked], [true, true]);
    assert.deepEqual(v2.diff_from_parent?.changes.map((c) => c.item_id), ['it_A_hospital_consult', 'it_A_hospital_treatment']);
    const v3 = await viewOf(await lock('it_A_hospital_treatment', { base_version: 2, locked: false }));
    assert.deepEqual([v3.plan?.version, item(v3.plan, 'it_A_hospital_consult')?.locked, item(v3.plan, 'it_A_hospital_treatment')?.locked], [3, false, false]);
  });

  test('already in that state: 200 with the current version and no new version', async () => {
    const { h, lock } = await planned();
    const view = await viewOf(await lock('it_A_transfer', { base_version: 1, locked: false }));
    assert.deepEqual([view.plan?.version, view.diff_from_parent, (await h.store.getItinerary(PLAN))?.current_version_n], [1, null, 1]);
  });

  test('P4 lists the lock version (PlanVersionList.v1): cause SET_LOCK, one change, option A', async () => {
    const { h, cookie, lock } = await planned();
    await viewOf(await lock('it_A_stay_recovery', { base_version: 1, locked: true }));
    const list = (await (await h.get(`/api/v1/plans/${PLAN}/versions`, { cookie })).json()) as VersionList;
    assert.deepEqual(apiChecker.check('PlanVersionList.v1.json', list), []);
    assert.deepEqual(list.versions.map((v) => [v.version, v.cause_action, v.changes_count, v.options_changed]), [[2, 'SET_LOCK', 1, ['opt_A']], [1, null, 0, []]]);
  });
});

describe('P8 errors (API §2.6) and idempotency (§2.5)', () => {
  test('422 NOT_LOCKABLE, 404 ITEM_NOT_FOUND, 409 VERSION_CONFLICT, 400 bodies; 403, 415, 400 key; another device 404', async () => {
    const { cookie, lock } = await planned();
    for (const id of ['it_A_visa', 'it_A_package_fee', 'it_A_contingency', 'it_A_hospital_consult']) {
      const [s, c, e] = await errorOf(await lock(id, { base_version: 1, locked: true }));
      assert.deepEqual([s, c, e['reason']], [422, 'EDIT_NOT_ALLOWED', 'NOT_LOCKABLE'], id);
    }
    for (const id of ['it_Z_transfer', 'nope', 'it_A_flight_out_9']) assert.deepEqual((await errorOf(await lock(id, { base_version: 1, locked: true }))).slice(0, 2), [404, 'ITEM_NOT_FOUND'], id);
    const [s, c, e] = await errorOf(await lock('it_A_transfer', { base_version: 3, locked: true }));
    assert.deepEqual([s, c, e['current_version']], [409, 'VERSION_CONFLICT', 1]);
    for (const [body, path, reason] of [[{ base_version: 1 }, '/locked', 'REQUIRED'], [{ base_version: 1, locked: 'yes' }, '/locked', 'TYPE'], [{ locked: true }, '/base_version', 'REQUIRED'], [{ base_version: 1, locked: true, why: 'x' }, '/why', 'UNKNOWN_FIELD']] as const) {
      const [st, co, er] = await errorOf(await lock('it_A_transfer', body));
      assert.deepEqual([st, co, (er['fields'] as { path: string; reason: string }[]).some((f) => f.path === path && f.reason === reason)], [400, 'VALIDATION_FAILED', true], JSON.stringify(body));
    }
    assert.deepEqual((await errorOf(await lock('it_A_transfer', { base_version: 1, locked: true }, { origin: 'https://evil.invalid' }))).slice(0, 2), [403, 'ORIGIN_NOT_ALLOWED']);
    assert.deepEqual((await errorOf(await lock('it_A_transfer', { base_version: 1, locked: true }, { 'content-type': 'text/plain' }))).slice(0, 2), [415, 'UNSUPPORTED_MEDIA_TYPE']);
    assert.deepEqual((await errorOf(await lock('it_A_transfer', { base_version: 1, locked: true }, { 'idempotency-key': 'x' }))).slice(0, 2), [400, 'IDEMPOTENCY_KEY_REQUIRED']);
    assert.deepEqual((await errorOf(await lock('it_A_transfer', { base_version: 1, locked: true }, { cookie: `mj_device=${'Q'.repeat(43)}` }))).slice(0, 2), [404, 'PLAN_NOT_FOUND']);
    assert.ok(cookie.startsWith('mj_device='));
  });

  test('409 PLAN_READ_ONLY on a COORDINATOR_FALLBACK version; 409 RUN_IN_PROGRESS during a chat run; 429 BURST', async () => {
    const fb = apiHarness({ recordings: [] });
    const r = await fb.create();
    const c = cookieOf(r);
    await readEvents(r.body);
    const res = await fb.api.handle(new Request(`${ORIGIN}/api/v1/plans/pln_SYN_1/items/it_A_transfer/lock`, { method: 'PUT', headers: { 'content-type': 'application/json', origin: ORIGIN, 'idempotency-key': fb.newKey(), cookie: c }, body: JSON.stringify({ base_version: 1, locked: true }) }));
    const [s1, c1, e1] = await errorOf(res);
    assert.deepEqual([s1, c1, e1['reason']], [409, 'PLAN_READ_ONLY', 'NOT_EDITABLE_OUTCOME']);

    const held = gate();
    const { h, cookie, lock } = await planned({ recordings: [{ route: 'compose', response: endTurn(compE01) }, { route: 'chat', response: endTurn('Hello.') }], llm: (inner) => ({ ...inner, chat: async (q) => { await held.wait; return inner.chat(q); } }) });
    const chat = await h.post(`/api/v1/plans/${PLAN}/messages`, { base_version: 1, text: 'Hello' }, { cookie });
    const [s2, c2, e2] = await errorOf(await lock('it_A_transfer', { base_version: 1, locked: true }));
    assert.deepEqual([s2, c2, e2['run_id']], [409, 'RUN_IN_PROGRESS', chat.headers.get('mj-run-id')]);
    held.open();
    await readEvents(chat.body);

    const b = await planned({ config: configWith({ burst_writes_per_minute: 2 }) });
    await viewOf(await b.lock('it_A_transfer', { base_version: 1, locked: true }));
    await viewOf(await b.lock('it_A_transfer', { base_version: 2, locked: false }));
    const [s3, c3, e3] = await errorOf(await b.lock('it_A_transfer', { base_version: 3, locked: true }));
    assert.deepEqual([s3, c3, e3['limit'], e3['limit_value']], [429, 'RATE_LIMITED', 'BURST', 2]);
  });

  test('the same key and body replay the stored response; another body is 422; two locks on one base: the second is 409', async () => {
    const { h, lock } = await planned();
    const key = '01JFZ8Q4W5T7RS9ABCDEF12310';
    const a = await viewOf(await lock('it_A_transfer', { base_version: 1, locked: true }, { 'idempotency-key': key }));
    const b = await viewOf(await lock('it_A_transfer', { base_version: 1, locked: true }, { 'idempotency-key': key }));
    assert.deepEqual(b, a);
    assert.equal((await h.store.getItinerary(PLAN))?.current_version_n, 2, 'one version');
    assert.deepEqual((await errorOf(await lock('it_A_transfer', { base_version: 1, locked: false }, { 'idempotency-key': key }))).slice(0, 2), [422, 'IDEMPOTENCY_KEY_REUSED']);
    const pair = await Promise.all([lock('it_A_stay_pre', { base_version: 2, locked: true }), lock('it_A_stay_recovery', { base_version: 2, locked: true })]);
    assert.deepEqual(pair.map((r) => r.status).sort(), [200, 409], 'only one change can win a base version');
  });
});
