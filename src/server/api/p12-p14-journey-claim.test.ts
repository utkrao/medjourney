// WP-16 part 2 (T-042c): P14 `POST /api/v1/plans/{plan_id}/claim` and P12
// `POST /api/v1/plans/{plan_id}/options/{option_id}/request-journey` (API v1.2 §2.4, §2.12, §4 P12, P14; C-12; G-9).
// Accounts are WP-20's; here a synthetic account header stands in for an account session (test harness only).

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { endTurn } from '../../llm/test-support/recordings.ts';
import { apiChecker } from './test-support/api-contracts.ts';
import { apiHarness, compE01, cookieOf, E01_IDS, ORIGIN, SYNTHETIC_USER_HEADER } from './test-support/harness.ts';
import { readEvents } from './test-support/sse.ts';
import type { PlanView } from './types.ts';

const PLAN = 'pln_E01_example';
const USER = 'usr_SYN_A';
const OTHER = 'usr_SYN_B';
const CONSENTS = { c2_text_version: 'c2.en.v1', c3: [{ hospital_id: 'hosp_ccu_T01', text_version: 'c3.en.v1' }], c7_text_version: null };
const JOURNEY = { base_version: 1, hospital_ids: ['hosp_ccu_T01'], role: 'SELF', consents: CONSENTS };

async function planned() {
  const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }], ids: E01_IDS, accounts: true });
  const res = await h.create();
  const cookie = cookieOf(res);
  await readEvents(res.body);
  const as = (user: string | null, withCookie = true): Record<string, string> => ({ ...(withCookie ? { cookie } : {}), ...(user === null ? {} : { [SYNTHETIC_USER_HEADER]: user }) });
  const claim = (headers: Record<string, string>, body: unknown = {}) => h.post(`/api/v1/plans/${PLAN}/claim`, body, headers);
  const journey = (headers: Record<string, string>, body: unknown = JOURNEY, option = 'opt_A') => h.post(`/api/v1/plans/${PLAN}/options/${option}/request-journey`, body, headers);
  return { h, cookie, as, claim, journey };
}
async function errorOf(res: Response): Promise<[number, string, Record<string, unknown>]> {
  const body = (await res.json()) as { error: Record<string, unknown> };
  return [res.status, String(body.error['code']), body.error];
}
async function view(res: Response): Promise<PlanView> {
  assert.equal(res.status, 200, res.status === 200 ? '' : await res.clone().text());
  const v = (await res.json()) as PlanView;
  assert.deepEqual(apiChecker.check('PlanView.v1.json', v), []);
  return v;
}

describe('P14 claim', () => {
  test('an account plus the cookie that made the plan: CLAIMED, no expiry, no new version, the C8 record linked, the audit row; then only the account opens it', async () => {
    const { h, as, claim } = await planned();
    const before = await h.store.getVersion('iti_E01_example', 1);
    const v = await view(await claim(as(USER)));
    assert.deepEqual([v.plan_session.state, v.plan_session.expires_at, v.plan_session.current_version, v.plan?.version], ['CLAIMED', null, 1, 1]);
    assert.deepEqual(await h.store.getVersion('iti_E01_example', 1), before, 'the plan is unchanged (AC-D12, E93)');
    assert.equal(await h.store.getVersion('iti_E01_example', 2), null, 'no new version');
    const s = await h.store.getSession(PLAN);
    assert.deepEqual([s?.user_id, s?.claimed_at !== null, s?.expires_at], [USER, true, null]);
    const c8 = (await h.store.listConsents(PLAN)).filter((c) => c.type === 'C8');
    assert.deepEqual(c8.map((c) => [c.subject_user_id, c.scope]), [[null, {}], [USER, { links: c8[0]?.id }]]);
    assert.deepEqual((await h.store.listAudit()).map((a) => [a.action, a.user_id]), [['PLAN_CLAIMED', USER]]);
    assert.deepEqual(await h.store.listMessages(PLAN, { afterTurn: null, limit: 10 }), [], 'no plan_messages write (B-8)');
    await view(await h.get(`/api/v1/plans/${PLAN}`, as(USER, false)));
    assert.deepEqual((await errorOf(await h.get(`/api/v1/plans/${PLAN}`, as(null)))).slice(0, 2), [404, 'PLAN_NOT_FOUND'], 'the device cookie no longer opens a claimed plan');
    assert.deepEqual((await errorOf(await h.get(`/api/v1/plans/${PLAN}`, as(OTHER)))).slice(0, 2), [404, 'PLAN_NOT_FOUND']);
    assert.equal((await view(await claim(as(USER)))).plan_session.state, 'CLAIMED', 'by this user again: 200 (idempotent)');
    assert.deepEqual((await errorOf(await claim(as(OTHER)))).slice(0, 2), [409, 'ALREADY_CLAIMED']);
    assert.equal((await h.store.listAudit()).length, 1);
  });

  test('errors: 401 without an account, 404 without the cookie or from another device, 410 expired, 400 a member, 403, 415', async () => {
    const { h, as, claim } = await planned();
    assert.deepEqual((await errorOf(await claim(as(null)))).slice(0, 2), [401, 'UNAUTHENTICATED']);
    assert.deepEqual((await errorOf(await claim(as(USER, false)))).slice(0, 2), [404, 'PLAN_NOT_FOUND'], 'the cookie proves possession');
    assert.deepEqual((await errorOf(await claim({ cookie: 'mj_device=AAAA', [SYNTHETIC_USER_HEADER]: USER }))).slice(0, 2), [404, 'PLAN_NOT_FOUND']);
    assert.deepEqual((await errorOf(await claim(as(USER), { user: 'x' }))).slice(0, 2), [400, 'VALIDATION_FAILED']);
    assert.deepEqual((await errorOf(await claim({ ...as(USER), origin: 'https://evil.invalid' }))).slice(0, 2), [403, 'ORIGIN_NOT_ALLOWED']);
    assert.deepEqual((await errorOf(await claim({ ...as(USER), 'content-type': 'text/plain' }))).slice(0, 2), [415, 'UNSUPPORTED_MEDIA_TYPE']);
    h.advance(31 * 86_400_000);
    assert.deepEqual((await errorOf(await claim(as(USER)))).slice(0, 2), [410, 'PLAN_EXPIRED']);
    assert.equal((await h.store.getSession(PLAN))?.user_id, null);
  });
});

describe('P12 request the journey', () => {
  test('201 with the journey ID; PLANNING journey, C2 and C3 recorded, the audit row; the plan is read-only (JOURNEY_REQUESTED); no money figure; the key replays 201', async () => {
    const { h, as, claim, journey } = await planned();
    await view(await claim(as(USER)));
    const key = h.newKey();
    const res = await journey({ ...as(USER, false), 'idempotency-key': key });
    const body = (await res.json()) as Record<string, unknown>;
    const jid = String(body['journey_id']);
    assert.match(jid, /^jrn_[A-Za-z0-9_]+$/);
    assert.deepEqual([res.status, body], [201, { journey_id: jid, state: 'PLANNING', plan_id: PLAN, version: 1, option_id: 'opt_A' }]);
    const j = await h.store.getJourney(PLAN);
    assert.deepEqual([j?.state, j?.option_id, j?.plan_version_n, j?.hospital_ids, j?.role, j?.user_id], ['PLANNING', 'opt_A', 1, ['hosp_ccu_T01'], 'SELF', USER]);
    assert.equal(JSON.stringify([body, j]).includes('margin'), false, 'C-12: no margin figure');
    assert.deepEqual((await h.store.listConsents(PLAN)).filter((c) => c.type !== 'C8').map((c) => [c.type, c.subject_user_id, c.scope]), [['C2', USER, { journey_id: jid }], ['C3', USER, { journey_id: jid, hospital_id: 'hosp_ccu_T01' }]]);
    assert.deepEqual((await h.store.listAudit()).map((a) => [a.action, a.journey_id]), [['PLAN_CLAIMED', null], ['JOURNEY_REQUESTED', jid]]);
    const v = await view(await h.get(`/api/v1/plans/${PLAN}`, as(USER, false)));
    assert.deepEqual([v.plan_session.journey_id, v.plan_session.read_only, v.plan_session.read_only_reason, v.plan_session.chat.disabled_reason, v.plan_session.undo.available, v.plan?.version], [jid, true, 'JOURNEY_REQUESTED', 'READ_ONLY', false, 1]);
    const again = await journey({ ...as(USER, false), 'idempotency-key': key });
    assert.deepEqual([again.status, await again.json()], [201, body], 'the same key replays its 201');
    assert.deepEqual((await errorOf(await journey(as(USER, false)))).slice(0, 2), [409, 'JOURNEY_EXISTS']);
    // Every patient change is refused now; later changes are the coordinator's.
    const lock = await h.api.handle(new Request(`${ORIGIN}/api/v1/plans/${PLAN}/items/it_A_stay_recovery/lock`, { method: 'PUT', headers: { 'content-type': 'application/json', origin: ORIGIN, 'idempotency-key': h.newKey(), [SYNTHETIC_USER_HEADER]: USER }, body: JSON.stringify({ base_version: 1, locked: true }) }));
    const [ls, lc, le] = await errorOf(lock);
    assert.deepEqual([ls, lc, le['reason']], [409, 'PLAN_READ_ONLY', 'JOURNEY_REQUESTED'], 'lock');
    for (const [path, b] of [['edits', { base_version: 1, edit: { kind: 'REMOVE_ITEM', item_id: 'it_A_transfer' } }], ['undo', { base_version: 1 }], ['request-changes', { base_version: 1, changes: { travellers: { attendants: 2 } } }], ['messages', { base_version: 1, text: 'Can you find a cheaper stay?' }]] as const) {
      const [status, code, err] = await errorOf(await h.post(`/api/v1/plans/${PLAN}/${path}`, b, as(USER, false)));
      assert.deepEqual([status, code, err['reason']], [409, 'PLAN_READ_ONLY', 'JOURNEY_REQUESTED'], path);
    }
    const del = await h.api.handle(new Request(`${ORIGIN}/api/v1/plans/${PLAN}`, { method: 'DELETE', headers: { origin: ORIGIN, 'idempotency-key': h.newKey(), [SYNTHETIC_USER_HEADER]: USER } }));
    assert.deepEqual((await errorOf(del)).slice(0, 2), [409, 'PLAN_HAS_JOURNEY'], 'after a journey, withdrawal follows the C2 flow (AC-A3)');
  });

  test('a caregiver needs C7; consents are checked against the current text versions (403 MISSING or OUTDATED)', async () => {
    const { as, claim, journey } = await planned();
    await view(await claim(as(USER)));
    const u = as(USER, false);
    assert.deepEqual((await errorOf(await journey(u, { ...JOURNEY, role: 'CAREGIVER' })))[2]['consent'], { type: 'C7', reason: 'MISSING' });
    assert.deepEqual((await errorOf(await journey(u, { ...JOURNEY, consents: { ...CONSENTS, c2_text_version: null } })))[2]['consent'], { type: 'C2', reason: 'MISSING' });
    assert.deepEqual((await errorOf(await journey(u, { ...JOURNEY, consents: { ...CONSENTS, c3: [{ hospital_id: 'hosp_ccu_T01', text_version: 'c3.en.v0' }] } })))[2]['consent'], { type: 'C3', reason: 'OUTDATED' });
    assert.deepEqual((await errorOf(await journey(u, { ...JOURNEY, consents: { ...CONSENTS, c3: [] } })))[2]['consent'], { type: 'C3', reason: 'MISSING' });
    const res = await journey(u, { ...JOURNEY, role: 'CAREGIVER', consents: { ...CONSENTS, c7_text_version: 'c7.en.v1' } });
    assert.equal(res.status, 201);
  });

  test('errors: 401 on an anonymous plan (sign up first), 404 for another account, OPTION_NOT_FOUND, hospitals not of the plan, none on a hospital option, VERSION_CONFLICT, body shape', async () => {
    const { h, as, claim, journey } = await planned();
    assert.deepEqual((await errorOf(await journey(as(null)))).slice(0, 2), [401, 'UNAUTHENTICATED'], 'anonymous: sign up first (UX 07-F)');
    assert.deepEqual((await errorOf(await journey(as(USER)))).slice(0, 2), [401, 'UNAUTHENTICATED'], 'signed in, but the plan is not claimed yet');
    await view(await claim(as(USER)));
    const u = as(USER, false);
    assert.deepEqual((await errorOf(await journey(as(OTHER, false)))).slice(0, 2), [404, 'PLAN_NOT_FOUND']);
    assert.deepEqual((await errorOf(await journey(u, JOURNEY, 'opt_Z'))).slice(0, 2), [404, 'OPTION_NOT_FOUND']);
    const notOfPlan = await errorOf(await journey(u, { ...JOURNEY, hospital_ids: ['hosp_ccu_T99'], consents: { ...CONSENTS, c3: [{ hospital_id: 'hosp_ccu_T99', text_version: 'c3.en.v1' }] } }));
    assert.deepEqual([notOfPlan[0], notOfPlan[1], notOfPlan[2]['fields']], [400, 'VALIDATION_FAILED', [{ path: '/hospital_ids/0', reason: 'CONSTRAINT' }]]);
    assert.deepEqual((await errorOf(await journey(u, { ...JOURNEY, hospital_ids: [], consents: { ...CONSENTS, c3: [] } })))[2]['fields'], [{ path: '/hospital_ids', reason: 'RANGE' }]);
    assert.deepEqual((await errorOf(await journey(u, { ...JOURNEY, base_version: 2 }))).slice(0, 2), [409, 'VERSION_CONFLICT']);
    for (const [body, path, reason] of [
      [{ ...JOURNEY, hospital_ids: ['hosp_ccu_T01', 'hosp_ccu_T01'] }, '/hospital_ids/1', 'CONSTRAINT'],
      [{ ...JOURNEY, hospital_ids: ['a', 'b', 'c', 'd'] }, '/hospital_ids', 'RANGE'],
      [{ ...JOURNEY, role: 'FRIEND' }, '/role', 'ENUM'],
      [{ ...JOURNEY, consents: undefined }, '/consents', 'REQUIRED'],
      [{ ...JOURNEY, note: 'call me' }, '/note', 'UNKNOWN_FIELD'],
    ] as const) {
      const [status, code, err] = await errorOf(await journey(u, body));
      assert.deepEqual([status, code], [400, 'VALIDATION_FAILED'], path);
      assert.ok((err['fields'] as { path: string; reason: string }[]).some((f) => f.path === path && f.reason === reason), `${path} ${JSON.stringify(err['fields'])}`);
    }
    assert.equal(await h.store.getJourney(PLAN), null, 'nothing written');
  });
});
