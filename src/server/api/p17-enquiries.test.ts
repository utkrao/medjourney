// WP-16 part 2 (T-042c): the enquiry route `POST /api/v1/plans/{plan_id}/enquiries` (API v1.2.1 P17, §7, §12 T05-m7;
// C-44; F-15, F-30). Synthetic addresses only, on the reserved `.invalid` domain (RFC 2606): never deliverable.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { NoticeCode } from '../../core/contracts/types/common.ts';
import { clone } from '../../core/test-support/contracts.ts';
import { NOTICE_TEMPLATES, text } from '../../core/render/catalogue.ts';
import { endTurn } from '../../llm/test-support/recordings.ts';
import { CONTACT_NOTICES } from './enquiries.ts';
import { CHAT_REPLY_CODES } from './events.ts';
import { configWith } from './test-support/config.ts';
import { apiHarness, bodyE01, compE01, cookieOf, ORIGIN, requestE01, type HarnessOptions } from './test-support/harness.ts';
import { readEvents } from './test-support/sse.ts';

const ADDRESS = 'patient.synthetic@example.invalid';
const BODY = (notice: string, over: Record<string, unknown> = {}) => ({ contact_email: ADDRESS, notice_code: notice, consent: { c1_text_version: 'c1.en.v1' }, ...over });

/** A plan whose version carries a notice that promises contact: a stretcher screen (NOTICE_ONLY, STRETCHER_NEEDED). */
async function stretcherPlan(o: HarnessOptions = {}) {
  const h = apiHarness(o);
  const request = clone(requestE01);
  request.travellers.mobility = ['STRETCHER_NEEDED'];
  const res = await h.create(bodyE01({ request }));
  const cookie = cookieOf(res);
  const events = await readEvents(res.body);
  const plan = events[0]?.plan_id as string;
  const enquire = (body: unknown, headers: Record<string, string> = {}) => h.post(`/api/v1/plans/${plan}/enquiries`, body, { cookie, ...headers });
  return { h, cookie, plan, enquire };
}
async function errorOf(res: Response): Promise<[number, string, Record<string, unknown>]> {
  const body = (await res.json()) as { error: Record<string, unknown> };
  return [res.status, String(body.error['code']), body.error];
}

describe('P17 enquiries: the record behind a contact promise', () => {
  test('201: the enquiry is stored with the plan, the notice code and its contact consent; the log transport gets IDs and the code, never the address; the key replays', async () => {
    const { h, plan, enquire } = await stretcherPlan();
    const key = h.newKey();
    const res = await enquire(BODY('STRETCHER_NEEDED'), { 'idempotency-key': key });
    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(res.status, 201);
    assert.deepEqual(body, { enquiry_id: body['enquiry_id'], plan_id: plan, notice_code: 'STRETCHER_NEEDED', state: 'RECEIVED' });
    assert.match(String(body['enquiry_id']), /^enq_/);
    assert.equal(JSON.stringify(body).includes('@'), false, 'the address is never echoed');
    const stored = await h.store.listEnquiries(plan);
    assert.deepEqual(stored.map((e) => [e.id, e.notice_code, e.contact_email, e.plan_version_n]), [[body['enquiry_id'], 'STRETCHER_NEEDED', ADDRESS, 1]]);
    const c1 = (await h.store.listConsents(plan)).filter((c) => c.type === 'C1');
    assert.deepEqual(c1.map((c) => [c.id, c.scope]), [[stored[0]?.consent_id, { enquiry_id: body['enquiry_id'], notice_code: 'STRETCHER_NEEDED' }]]);
    assert.deepEqual(h.enquiryLog.entries.map((e) => [e.enquiry_id, e.plan_id, e.notice_code]), [[body['enquiry_id'], plan, 'STRETCHER_NEEDED']]);
    assert.equal(JSON.stringify(h.enquiryLog.entries).includes('@'), false, 'no address in the log (API §2.12)');
    const again = await enquire(BODY('STRETCHER_NEEDED'), { 'idempotency-key': key });
    assert.deepEqual([again.status, await again.json()], [201, body]);
    assert.equal((await h.store.listEnquiries(plan)).length, 1);
    assert.deepEqual(h.alerts, []);
  });

  test('the kill switch\'s coordinator hand-off ("our team will prepare your plan") takes an enquiry too', async () => {
    const h = apiHarness({ config: configWith({ kill_switch: true }) });
    const res = await h.create();
    const cookie = cookieOf(res);
    const plan = (await readEvents(res.body))[0]?.plan_id as string;
    assert.equal((await h.post(`/api/v1/plans/${plan}/enquiries`, BODY('KILL_SWITCH'), { cookie })).status, 201);
  });

  test('P13 erases the plan\'s enquiries with it', async () => {
    const { h, cookie, plan, enquire } = await stretcherPlan();
    assert.equal((await enquire(BODY('STRETCHER_NEEDED'))).status, 201);
    const del = await h.api.handle(new Request(`${ORIGIN}/api/v1/plans/${plan}`, { method: 'DELETE', headers: { origin: ORIGIN, 'idempotency-key': h.newKey(), cookie } }));
    assert.equal(del.status, 204);
    assert.deepEqual(await h.store.listEnquiries(plan), []);
  });

  test('CONTACT_NOTICES matches the catalogue: every plan notice whose text says our team will act is listed, and each listed text says so', () => {
    for (const [code, id] of Object.entries(NOTICE_TEMPLATES) as [NoticeCode, string][]) {
      const t = text(id);
      const promises = /our team (will|can|plans)/i.test(t) && !/when you request this journey/i.test(t) && !CHAT_REPLY_CODES.includes(code);
      assert.equal(CONTACT_NOTICES.includes(code), promises, `${code}: ${t}`);
    }
  });
});

describe('P17 errors', () => {
  test('400 paths only (the address never echoed), a notice the version lacks or that promises nothing, 403 consent, 404, 403 origin', async () => {
    const { enquire, h } = await stretcherPlan();
    for (const [body, path, reason] of [
      [BODY('STRETCHER_NEEDED', { contact_email: 'not an address +8801700000000' }), '/contact_email', 'FORMAT'],
      [BODY('STRETCHER_NEEDED', { contact_email: undefined }), '/contact_email', 'REQUIRED'],
      [BODY('STRETCHER_NEEDED', { consent: undefined }), '/consent', 'REQUIRED'],
      [BODY('STRETCHER_NEEDED', { phone: '+8801700000000' }), '/phone', 'UNKNOWN_FIELD'],
      [BODY('hello'), '/notice_code', 'PATTERN'],
      [BODY('HOLD_COUNTRY'), '/notice_code', 'CONSTRAINT'],
    ] as const) {
      const res = await enquire(body);
      const raw = await res.clone().text();
      const [status, code, err] = await errorOf(res);
      assert.deepEqual([status, code], [400, 'VALIDATION_FAILED'], path);
      assert.ok((err['fields'] as { path: string; reason: string }[]).some((f) => f.path === path && f.reason === reason), `${path}: ${JSON.stringify(err['fields'])}`);
      assert.equal(raw.includes('1700') || raw.includes('not an address'), false, 'no value echoed');
    }
    const [status, code, err] = await errorOf(await enquire(BODY('STRETCHER_NEEDED', { consent: { c1_text_version: 'c1.en.v0' } })));
    assert.deepEqual([status, code, err['consent']], [403, 'CONSENT_REQUIRED', { type: 'C1', reason: 'OUTDATED' }]);
    assert.deepEqual((await errorOf(await h.post('/api/v1/plans/pln_SYN_1/enquiries', BODY('STRETCHER_NEEDED')))).slice(0, 2), [404, 'PLAN_NOT_FOUND']);
    assert.deepEqual((await errorOf(await enquire(BODY('STRETCHER_NEEDED'), { origin: 'https://evil.invalid' }))).slice(0, 2), [403, 'ORIGIN_NOT_ALLOWED']);
    assert.deepEqual(h.enquiryLog.entries, []);
  });

  test('an ordinary plan has no contact notice (400); with no current contact-consent text the route fails closed (403, C-44)', async () => {
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }] });
    const res = await h.create();
    const cookie = cookieOf(res);
    const plan = (await readEvents(res.body))[0]?.plan_id as string;
    assert.deepEqual((await errorOf(await h.post(`/api/v1/plans/${plan}/enquiries`, BODY('STRETCHER_NEEDED'), { cookie }))).slice(0, 2), [400, 'VALIDATION_FAILED']);
    const closed = await stretcherPlan({ config: configWith({ consent_text_versions: { c1: null, c2: null, c3: null, c7: null } }) });
    const [status, code] = await errorOf(await closed.enquire(BODY('STRETCHER_NEEDED')));
    assert.deepEqual([status, code], [403, 'CONSENT_REQUIRED']);
  });
});
