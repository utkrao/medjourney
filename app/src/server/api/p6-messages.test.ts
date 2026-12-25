// WP-16 part 2 (T-042a): P6 `GET /api/v1/plans/{plan_id}/messages` (API contract v1.2 §3, §4 P6). Every list is checked
// against PlanMessageList.v1. T05-m6: a NOTICE row serves the text as it was shown, never a re-render with today's
// configuration; USER rows serve the redacted text only (T05-M1).

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { endTurn } from '../../llm/test-support/recordings.ts';
import { createMemoryStore } from './memory-store.ts';
import { apiChecker } from './test-support/api-contracts.ts';
import { configWith } from './test-support/config.ts';
import { apiHarness, compE01, cookieOf, E01_IDS } from './test-support/harness.ts';
import { readEvents } from './test-support/sse.ts';

const PLAN = 'pln_E01_example';
type MessageList = { plan_id: string; messages: { message_id: string; turn_n: number; role: string; text: string; notice_code: string | null; version: number; created_at: string }[] };

async function listOf(res: Response): Promise<MessageList> {
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  const list = (await res.json()) as MessageList;
  assert.deepEqual(apiChecker.check('PlanMessageList.v1.json', list), []);
  return list;
}

describe('P6 · chat history', () => {
  test('USER rows show the redacted text, ASSISTANT rows the reply as shown, NOTICE rows their text; oldest first', async () => {
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }, { route: 'chat', response: endTurn('{{provider:stay_ccu_T01}} is close to the hospital.') }], ids: E01_IDS });
    const res = await h.create();
    const cookie = cookieOf(res);
    await readEvents(res.body);
    for (const text of ['Is the stay close? Call me on +880 1700 000000', 'Can you guarantee the price?']) await readEvents((await h.post(`/api/v1/plans/${PLAN}/messages`, { base_version: 1, text }, { cookie })).body);
    const list = await listOf(await h.get(`/api/v1/plans/${PLAN}/messages`, { cookie }));
    assert.deepEqual(list.messages.map((m) => [m.turn_n, m.role, m.notice_code, m.version]), [[1, 'USER', null, 1], [1, 'ASSISTANT', null, 1], [2, 'USER', null, 1], [2, 'NOTICE', 'GUARANTEE_REQUEST', 1]]);
    assert.equal(list.messages[0]?.text, 'Is the stay close? Call me on [contact]');
    assert.equal(list.messages[1]?.text, 'Test Stay T01 (synthetic) is close to the hospital.');
    assert.equal(list.messages[3]?.text, "We can't promise prices. The costs in this plan are estimates from our partners and hospitals. You get firm prices in a written quote before you pay anything.");
    assert.equal(JSON.stringify(list).includes('1700'), false);
    // ?after_turn pages forward; a bad value is 400; another device gets 404 (API §2.4).
    assert.deepEqual((await listOf(await h.get(`/api/v1/plans/${PLAN}/messages?after_turn=1`, { cookie }))).messages.map((m) => m.turn_n), [2, 2]);
    for (const bad of ['x', '-1', '']) assert.equal((await h.get(`/api/v1/plans/${PLAN}/messages?after_turn=${bad}`, { cookie })).status, 400, bad);
    assert.equal((await h.get(`/api/v1/plans/${PLAN}/messages`, { cookie: `mj_device=${'R'.repeat(43)}` })).status, 404);
    assert.deepEqual((await listOf(await h.get(`/api/v1/plans/${PLAN}/messages?after_turn=9`, { cookie }))).messages, []);
  });

  test('T05-m6: a NOTICE row keeps the text as shown when the configuration changes later (here the emergency number)', async () => {
    const store = createMemoryStore();
    const before = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }], ids: E01_IDS, store });
    const res = await before.create();
    const cookie = cookieOf(res);
    await readEvents(res.body);
    await readEvents((await before.post(`/api/v1/plans/${PLAN}/messages`, { base_version: 1, text: "He can't breathe, please help" }, { cookie })).body);
    // The same store behind a server started later with another number (a real deployment change of FA-13's value).
    const after = apiHarness({ store, config: configWith({ allow_synthetic_emergency_number: false, render: { emergency_number: '112' } }) });
    const list = await listOf(await after.get(`/api/v1/plans/${PLAN}/messages`, { cookie }));
    const notice = list.messages.find((m) => m.role === 'NOTICE');
    assert.equal(notice?.notice_code, 'EMERGENCY');
    assert.match(notice?.text ?? '', /call 0000-0000\.$/, 'what was promised is what is served, never a re-render');
  });

  test('a page holds at most 100 rows and ends on a whole turn, so ?after_turn never skips part of a turn', async () => {
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }], ids: E01_IDS, config: configWith({ chat_turns_per_plan_per_day: 60 }) });
    const res = await h.create();
    const cookie = cookieOf(res);
    await readEvents(res.body);
    for (let i = 0; i < 51; i++) await readEvents((await h.post(`/api/v1/plans/${PLAN}/messages`, { base_version: 1, text: 'Can you guarantee the price?' }, { cookie })).body); // 2 rows a turn
    const first = await listOf(await h.get(`/api/v1/plans/${PLAN}/messages`, { cookie }));
    assert.deepEqual([first.messages.length, first.messages.at(-1)?.turn_n], [100, 50]);
    const second = await listOf(await h.get(`/api/v1/plans/${PLAN}/messages?after_turn=50`, { cookie }));
    assert.deepEqual(second.messages.map((m) => `${m.turn_n}:${m.role}`), ['51:USER', '51:NOTICE']);
  });
});
