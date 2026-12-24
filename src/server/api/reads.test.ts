// WP-16 part 1 (T-038): P2, P3 and P4. Every JSON view is checked against PlanView.v1 (T05-M2): the client
// projection hides the model's explanation and the stored unresolved questions (C-18, C-20), and no code-rendered
// text carries a slot remnant. P2 reproduces both PlanView examples of the contract exactly.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { RenderedPlan } from '../../core/contracts/types/rendered-plan.ts';
import { clone } from '../../core/test-support/contracts.ts';
import { readEval } from '../../core/test-support/planner-evals.ts';
import { endTurn } from '../../llm/test-support/recordings.ts';
import { apiChecker, readApiContract } from './test-support/api-contracts.ts';
import { apiHarness, compE01, cookieOf, E01_IDS, gate } from './test-support/harness.ts';
import { readEvents } from './test-support/sse.ts';
import type { PlanDiff, PlanView, VersionList } from './types.ts';
import { MJ_CONTRACT } from './config.ts';

/** A JSON read: 200, the §2.1 headers, valid against PlanView.v1. */
async function viewOf(res: Response): Promise<PlanView> {
  assert.equal(res.status, 200);
  assert.deepEqual([res.headers.get('cache-control'), res.headers.get('content-type'), res.headers.get('mj-contract')], ['no-store', 'application/json; charset=utf-8', MJ_CONTRACT]);
  const view = (await res.json()) as PlanView;
  assert.deepEqual(apiChecker.check('PlanView.v1.json', view), []);
  return view;
}

async function errorCode(res: Response): Promise<[number, string]> {
  const body = (await res.json()) as { error: { code: string } };
  return [res.status, body.error.code];
}

/** P1 on E01 (with the example IDs), read to its end; returns the harness and the device cookie. */
async function plannedE01() {
  const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }], ids: E01_IDS });
  const res = await h.create();
  const cookie = cookieOf(res);
  await readEvents(res.body);
  return { h, cookie };
}

/** Appends version 2 (the contract's E01 move-flight-out version and diff) straight to the store, as part 2's P9 will. */
async function addVersion2(h: ReturnType<typeof apiHarness>): Promise<void> {
  const plan = clone(readApiContract('examples/RenderedPlan.E01-v2-move-flight-out.client.json')) as RenderedPlan;
  const diff = clone(readApiContract('examples/PlanDiff.E01-move-flight-out.json')) as PlanDiff;
  await h.store.appendVersion({ id: 'ver_E01_v2', itinerary_id: 'iti_E01_example', n: 2, parent_n: 1, created_by: 'USER', diff, ai_trace_id: null, review_state: plan.review_state, plan, created_at: plan.created_at });
}

describe('P2 · GET /api/v1/plans/{plan_id}', () => {
  test('the current version in the client projection: no hidden explanation, no unresolved questions (T05-M2, C-20)', async () => {
    const { h, cookie } = await plannedE01();
    const view = await viewOf(await h.get('/api/v1/plans/pln_E01_example', { cookie }));
    const stored = (await h.store.getVersion('iti_E01_example', 1))?.plan as RenderedPlan;
    assert.ok(stored.options.every((o) => o.explain.text_template.length > 0), 'the stored version keeps the model explanation for audit');
    assert.ok(view.plan?.options.every((o) => o.explain.text_template === '' && o.items.every((it) => it.explain.text_template === null)));
    assert.ok(view.plan?.rendered.options.every((o) => o.explanation === null));
    assert.deepEqual([view.plan?.clarifying_questions, view.plan?.generated_by.explanation_shown], [[], false]);
    assert.deepEqual(view.plan?.inputs_snapshot, stored.inputs_snapshot, "the owner's own answers come back as stored");
    assert.deepEqual(view.plan_session, { plan_id: 'pln_E01_example', state: 'ANONYMOUS', language: 'en', created_at: '2027-07-01T04:30:05Z', expires_at: '2027-07-31T04:30:05Z', current_version: 1, read_only: false, read_only_reason: null, journey_id: null, active_run_id: null, undo: { available: false, restores_version: null }, chat: { enabled: true, disabled_reason: null, turns_today: 0, turns_limit: 30 } });
    assert.equal(view.diff_from_parent, null);
  });

  test('reproduces PlanView.E01-v2-move-flight-out.json exactly once version 2 exists (undo available, the diff)', async () => {
    const { h, cookie } = await plannedE01();
    await addVersion2(h);
    assert.deepEqual(await viewOf(await h.get('/api/v1/plans/pln_E01_example', { cookie })), readApiContract('examples/PlanView.E01-v2-move-flight-out.json'));
  });

  test('reproduces PlanView.E124-fallback-version.json exactly: a COORDINATOR_FALLBACK plan is read-only and chat is off', async () => {
    // E124's example: the E106 digit mock on all 3 attempts, the session made at 04:30:55, the version at 04:31:10.
    let h: ReturnType<typeof apiHarness> | undefined;
    h = apiHarness({
      recordings: [{ route: 'compose', response: endTurn(readEval('fixtures/mock/pc_E106_digit_v3.json')), times: 3 }],
      ids: { pln: 'pln_E124_example', iti: 'iti_E124_example', trc: 'trc_E124_example', os: 'os_E01_ccu_tkr_v1' },
      llm: (inner) => ({ ...inner, compose: async (r) => { h?.advance(5000); return inner.compose(r); } }),
    });
    h.advance(50_000);
    const res = await h.create();
    const cookie = cookieOf(res);
    await readEvents(res.body);
    assert.deepEqual(await viewOf(await h.get('/api/v1/plans/pln_E124_example', { cookie })), readApiContract('examples/PlanView.E124-fallback-version.json'));
  });

  test('during a run: active_run_id is set and plan is null until version 1 is stored', async () => {
    const held = gate();
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }], llm: (inner) => ({ ...inner, compose: async (r) => { await held.wait; return inner.compose(r); } }) });
    const res = await h.create();
    const cookie = cookieOf(res);
    const during = await viewOf(await h.get('/api/v1/plans/pln_SYN_1', { cookie }));
    assert.deepEqual([during.plan, during.plan_session.active_run_id, during.plan_session.current_version, during.plan_session.chat.disabled_reason, during.plan_session.read_only], [null, res.headers.get('mj-run-id'), null, 'NO_VERSION', false], 'review J-11: no version yet is NO_VERSION, never READ_ONLY with read_only false');
    held.open();
    await readEvents(res.body);
    const after = await viewOf(await h.get('/api/v1/plans/pln_SYN_1', { cookie }));
    assert.deepEqual([after.plan?.version, after.plan_session.active_run_id], [1, null]);
  });

  test('a stored version with model questions sends them only resolved (rendered.clarifying_questions); the stored list is []', async () => {
    const { h, cookie } = await plannedE01();
    const plan = clone(readApiContract('examples/RenderedPlan.E01-v2-move-flight-out.client.json')) as RenderedPlan;
    plan.clarifying_questions = ['Which month suits {{hospital:hosp_ccu_T01}} best for you?'];
    plan.rendered.clarifying_questions = ['Which month suits Test Hospital T01 (synthetic) best for you?'];
    const diff = clone(readApiContract('examples/PlanDiff.E01-move-flight-out.json')) as PlanDiff;
    await h.store.appendVersion({ id: 'ver_E01_v2', itinerary_id: 'iti_E01_example', n: 2, parent_n: 1, created_by: 'USER', diff, ai_trace_id: null, review_state: plan.review_state, plan, created_at: plan.created_at });
    const view = await viewOf(await h.get('/api/v1/plans/pln_E01_example/versions/2', { cookie }));
    assert.deepEqual([view.plan?.clarifying_questions, view.plan?.rendered.clarifying_questions], [[], ['Which month suits Test Hospital T01 (synthetic) best for you?']]);
    assert.deepEqual(apiChecker.check('PlanView.v1.json', { ...view, plan: { ...view.plan, clarifying_questions: plan.clarifying_questions } }).map((e) => e.keyword), ['maxItems'], 'PlanView.v1 itself refuses the stored list');
  });
});

describe('P3 · GET /api/v1/plans/{plan_id}/versions/{n}', () => {
  test('version n with its diff; plan_session describes the current version', async () => {
    const { h, cookie } = await plannedE01();
    await addVersion2(h);
    const v1 = await viewOf(await h.get('/api/v1/plans/pln_E01_example/versions/1', { cookie }));
    assert.deepEqual([v1.plan?.version, v1.diff_from_parent, v1.plan_session.current_version, v1.plan_session.undo], [1, null, 2, { available: true, restores_version: 1 }]);
    const v2 = await viewOf(await h.get('/api/v1/plans/pln_E01_example/versions/2', { cookie }));
    assert.deepEqual([v2.plan?.version, v2.diff_from_parent?.cause.action], [2, 'MOVE_ITEM_DATE']);
  });

  test('404 PLAN_NOT_FOUND for a version that does not exist or is not a positive integer', async () => {
    const { h, cookie } = await plannedE01();
    for (const n of ['2', '0', '01', 'abc', '-1', '1.0', '9999999999']) assert.deepEqual(await errorCode(await h.get(`/api/v1/plans/pln_E01_example/versions/${n}`, { cookie })), [404, 'PLAN_NOT_FOUND'], n);
  });
});

describe('P4 · GET /api/v1/plans/{plan_id}/versions', () => {
  test('newest first, with cause, change count and options changed; ?before pages back', async () => {
    const { h, cookie } = await plannedE01();
    await addVersion2(h);
    const res = await h.get('/api/v1/plans/pln_E01_example/versions', { cookie });
    assert.equal(res.headers.get('cache-control'), 'no-store');
    const list = (await res.json()) as VersionList;
    assert.deepEqual(apiChecker.check('PlanVersionList.v1.json', list), [], 'API v1.2: P4 validates against PlanVersionList.v1');
    assert.deepEqual(list, {
      plan_id: 'pln_E01_example',
      current_version: 2,
      versions: [
        { version: 2, parent_version: 1, created_at: (readApiContract('examples/RenderedPlan.E01-v2-move-flight-out.client.json') as RenderedPlan).created_at, created_by: 'USER', outcome: 'PLAN', review_state: 'PENDING_COORDINATOR', cause_action: 'MOVE_ITEM_DATE', changes_count: 10, options_changed: ['opt_A'] },
        { version: 1, parent_version: null, created_at: '2027-07-01T04:30:05Z', created_by: 'AI', outcome: 'PLAN', review_state: 'PENDING_COORDINATOR', cause_action: null, changes_count: 0, options_changed: [] },
      ],
    });
    const page = (await (await h.get('/api/v1/plans/pln_E01_example/versions?before=2', { cookie })).json()) as VersionList;
    assert.deepEqual([page.versions.map((v) => v.version), apiChecker.check('PlanVersionList.v1.json', page)], [[1], []]);
    // The schema refuses what P4 must never send: a version 1 with a cause, or a parent with no version 1 rule.
    const bad = structuredClone(list);
    (bad.versions[1] as { cause_action: string | null }).cause_action = 'SET_LOCK';
    assert.ok(apiChecker.check('PlanVersionList.v1.json', bad).length > 0);
    for (const before of ['0', 'x', '']) assert.deepEqual(await errorCode(await h.get(`/api/v1/plans/pln_E01_example/versions?before=${before}`, { cookie })), [400, 'VALIDATION_FAILED'], before);
  });
});

describe('access (API §2.4): one answer for every plan that is not the caller’s', () => {
  test('no cookie, another device, an unknown or malformed ID: 404 PLAN_NOT_FOUND on P2, P3 and P4, with the same body', async () => {
    const { h, cookie } = await plannedE01();
    const other = cookieOf(await h.create());
    const bodies = new Set<string>();
    for (const [path, headers] of [
      ['/api/v1/plans/pln_E01_example', {}],
      ['/api/v1/plans/pln_E01_example', { cookie: other }],
      ['/api/v1/plans/pln_E01_example', { cookie: 'mj_device=not-a-token' }],
      ['/api/v1/plans/pln_SYN_none', { cookie }],
      ['/api/v1/plans/plan-1', { cookie }],
      ['/api/v1/plans/pln_E01_example/versions/1', { cookie: other }],
      ['/api/v1/plans/pln_E01_example/versions', {}],
    ] as const) {
      const res = await h.get(path, headers);
      const body = (await res.json()) as { error: { code: string; request_id: string } };
      assert.deepEqual([res.status, body.error.code], [404, 'PLAN_NOT_FOUND'], `${path} ${JSON.stringify(headers)}`);
      bodies.add(JSON.stringify({ ...body.error, request_id: '' }));
    }
    assert.equal(bodies.size, 1, 'nothing tells an existing plan from a missing one');
  });

  test('410 PLAN_EXPIRED once an anonymous session is past expires_at (30 days)', async () => {
    const { h, cookie } = await plannedE01();
    h.advance(30 * 86_400_000 - 1000);
    assert.equal((await h.get('/api/v1/plans/pln_E01_example', { cookie })).status, 200);
    h.advance(1000);
    for (const path of ['/api/v1/plans/pln_E01_example', '/api/v1/plans/pln_E01_example/versions/1', '/api/v1/plans/pln_E01_example/versions']) assert.deepEqual(await errorCode(await h.get(path, { cookie })), [410, 'PLAN_EXPIRED'], path);
  });

  test('wrong methods and unknown paths are 404 PLAN_NOT_FOUND; an unexpected fault is 500 with an alert, never a stack', async () => {
    const { h, cookie } = await plannedE01();
    // Every planner route is built (P10, P12–P14 in T-042c); wrong methods and unknown paths stay 404.
    for (const [method, path] of [['GET', '/api/v1/plans/pln_E01_example/edits'], ['GET', '/api/v1/plans/pln_E01_example/items/it_A_transfer/regenerate'], ['GET', '/api/v1/plans/pln_E01_example/claim'], ['PUT', '/api/v1/plans/pln_E01_example'], ['GET', '/api/v1/plans/pln_E01_example/options/opt_A/request-journey'], ['GET', '/api/v1/plans'], ['DELETE', '/api/v1/plans/pln_E01_example/messages'], ['GET', '/api/v1/plans/pln_E01_example/items/it_A_visa/lock'], ['GET', '/api/v2/plans'], ['GET', '/api/v1/plans/pln_E01_example/runs/run_E01_create']] as const) {
      assert.deepEqual(await errorCode(await h.api.handle(new Request(`https://app.medjourney.invalid${path}`, { method, headers: { cookie } }))), [404, 'PLAN_NOT_FOUND'], `${method} ${path}`);
    }
    const broken = apiHarness({ store: { ...h.store, getSession: async () => { throw new Error('synthetic outage with /secret/path'); } } });
    const res = await broken.get('/api/v1/plans/pln_E01_example', { cookie });
    const text = await res.text();
    assert.deepEqual([res.status, JSON.parse(text).error.code, JSON.parse(text).error.retryable], [500, 'INTERNAL_ERROR', true]);
    assert.equal(text.includes('outage') || text.includes('/secret'), false);
    assert.deepEqual(broken.alerts.map((a) => [a.code, a.error]), [['HANDLER_ERROR', 'Error']]);
  });

  test('X-Request-Id: the client’s ULID is kept, anything else is replaced by the server’s', async () => {
    const { h, cookie } = await plannedE01();
    assert.equal((await h.get('/api/v1/plans/pln_E01_example', { cookie, 'x-request-id': '01JFZ8Q4W5T7RS9ABCDEF12345' })).headers.get('x-request-id'), '01JFZ8Q4W5T7RS9ABCDEF12345');
    assert.match((await h.get('/api/v1/plans/pln_E01_example', { cookie, 'x-request-id': '<script>' })).headers.get('x-request-id') ?? '', /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/);
  });
});
