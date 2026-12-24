// T-042c item 7: review K-7 (the configuration is a deep-frozen copy taken at start) and K-9 (P16 without a body).
// K-4 is tested where each route checks its body (http.test.ts, p1-create.test.ts and the route tests); K-10 in
// scripts/seed/seed.test.ts.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { endTurn } from '../../llm/test-support/recordings.ts';
import type { ApiConfig } from './config.ts';
import { SYNTHETIC_CONFIG, SYNTHETIC_EMERGENCY_NUMBER } from './test-support/config.ts';
import { apiHarness, compE01, cookieOf, gate, ORIGIN } from './test-support/harness.ts';
import { readEvents } from './test-support/sse.ts';

describe('review K-7: the server keeps a deep-frozen copy of its configuration', () => {
  test('changing the caller\'s config object after start changes nothing: the emergency number, the hidden explanation and the limits hold', async () => {
    const cfg = structuredClone(SYNTHETIC_CONFIG) as ApiConfig;
    const h = apiHarness({ config: cfg, recordings: [{ route: 'compose', response: endTurn(compE01) }] });
    (cfg.pipeline.render as { emergency_number: string | null }).emergency_number = '';
    (cfg.pipeline.render as { explanation_shown: boolean }).explanation_shown = true;
    cfg.anon_plans_per_device_per_day = 0;
    const res = await h.create();
    assert.equal(res.status, 200, 'the daily limit is still 3');
    const cookie = cookieOf(res);
    const plan = (await readEvents(res.body))[0]?.plan_id as string;
    const v1 = await h.store.getVersion((await h.store.getItinerary(plan))?.id as string, 1);
    assert.equal(v1?.plan.generated_by.explanation_shown, false);
    const turn = await readEvents((await h.post(`/api/v1/plans/${plan}/messages`, { base_version: 1, text: 'My father collapsed, help' }, { cookie })).body);
    const notice = turn.find((e) => e.type === 'notice')?.data as { code: string; text: string };
    assert.deepEqual([notice.code, notice.text.includes(`call ${SYNTHETIC_EMERGENCY_NUMBER}.`)], ['EMERGENCY', true]);
  });
});

describe('review K-9: P16 cancel takes no body', () => {
  test('a bodiless POST with no Content-Type is 202; a body that is not JSON is still 415', async () => {
    const held = gate();
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }], llm: (inner) => ({ ...inner, compose: async (r) => { await held.wait; return inner.compose(r); } }) });
    const res = await h.create();
    const cookie = cookieOf(res);
    const path = `/api/v1/plans/pln_SYN_1/runs/${res.headers.get('mj-run-id')}/cancel`;
    const bodiless = await h.api.handle(new Request(`${ORIGIN}${path}`, { method: 'POST', headers: { origin: ORIGIN, 'idempotency-key': h.newKey(), cookie } }));
    assert.deepEqual([bodiless.status, await bodiless.json()], [202, { run_id: res.headers.get('mj-run-id') }]);
    const textBody = await h.api.handle(new Request(`${ORIGIN}${path}`, { method: 'POST', headers: { origin: ORIGIN, 'idempotency-key': h.newKey(), cookie, 'content-type': 'text/plain' }, body: 'stop' }));
    assert.equal(textBody.status, 415);
    held.open();
    await readEvents(res.body);
    await h.api.idle();
  });
});
