// Review R-1 (T-046): P16 stops a P5 chat turn and a P7 regenerate as API §4 P16 says. The run ends `done` CANCELLED at
// once, nothing is stored after the cancel point (no version, no reply, no notice row), and a model call already in
// flight is discarded when it returns, its trace written then (P1's rule; no abort yet, the J-1(b) gate). Review R-4: a
// P13 during such a run keeps the paid call's trace (stored erased), with no alert.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { endTurn, toolCall } from '../../llm/test-support/recordings.ts';
import type { Recording } from '../../llm/replay.ts';
import { createMemoryStore } from './memory-store.ts';
import type { AiTraceRecord, PlanStore } from './store.ts';
import { apiChecker, streamProblems } from './test-support/api-contracts.ts';
import { apiHarness, compE01, cookieOf, E01_IDS, gate, ORIGIN } from './test-support/harness.ts';
import { readEvents, readUntil } from './test-support/sse.ts';
import type { PlanEvent } from './types.ts';

const PLAN = 'pln_E01_example';
const T03 = { option_set_id: 'opt_A', slot: 'STAY_RECOVERY', candidate_id: 'stay_ccu_T03', reason_codes: ['LOWEST_RANGE'], explanation: 'A lower cost stay.' };

/** A planned E01 whose chat or regenerate call waits for `held.open()`; the store double records every trace written. */
async function heldAt(route: 'chat' | 'regenerate', recordings: Recording[]) {
  const held = gate();
  const inner = createMemoryStore();
  const written: AiTraceRecord[] = [];
  const store: PlanStore = { ...inner, async insertTrace(t) { written.push(t); return inner.insertTrace(t); } };
  const h = apiHarness({
    ids: E01_IDS,
    store,
    recordings: [{ route: 'compose', response: endTurn(compE01) }, ...recordings],
    llm: (llm) => (route === 'chat' ? { ...llm, chat: async (r) => { await held.wait; return llm.chat(r); } } : { ...llm, regenerate: async (r) => { await held.wait; return llm.regenerate(r); } }),
  });
  const res = await h.create();
  const cookie = cookieOf(res);
  await readEvents(res.body);
  written.length = 0;
  const cancel = (runId: string, headers: Record<string, string> = {}) => h.api.handle(new Request(`${ORIGIN}/api/v1/plans/${PLAN}/runs/${runId}/cancel`, { method: 'POST', headers: { origin: ORIGIN, 'idempotency-key': h.newKey(), cookie, ...headers } }));
  return { h, cookie, held, written, cancel, inner };
}
const valid = (list: PlanEvent[]) => {
  for (const e of list) assert.deepEqual(apiChecker.check('PlanEvent.v1.json', e), [], `${e.type} at seq ${e.seq}`);
  assert.deepEqual(streamProblems(list), []);
};
const kinds = (list: PlanEvent[]) => list.map((e) => (e.type === 'tool_status' ? `${(e.data as { tool: string }).tool}:${(e.data as { state: string }).state}` : e.type === 'message' ? `message:${(e.data as { role: string }).role}` : e.type));

describe('review R-1: P16 cancels a P7 regenerate', () => {
  test('during the model call: 202; STARTED → FAILED → done CANCELLED at once; no version; the late call is traced (cancelled)', { timeout: 10_000 }, async () => {
    const { h, cookie, held, written, cancel } = await heldAt('regenerate', [{ route: 'regenerate', response: endTurn(T03) }]);
    const res = await h.post(`/api/v1/plans/${PLAN}/items/it_A_stay_recovery/regenerate`, { base_version: 1, change_type: 'CHEAPER', constraints: ['LOWER_COST'] }, { cookie });
    const runId = res.headers.get('mj-run-id') as string;
    const reader = (res.body as ReadableStream<Uint8Array>).getReader();
    const before = await readUntil(reader, (e) => e.type === 'tool_status');
    assert.equal((await cancel(runId)).status, 202);
    const list = [...before, ...(await readUntil(reader, (e) => e.type === 'done'))];
    valid(list);
    assert.deepEqual(kinds(list), ['regenerate_item:STARTED', 'regenerate_item:FAILED', 'done']);
    assert.deepEqual(list.at(-1)?.data, { result: 'CANCELLED', version: null, parent_version: null, outcome: null, option_count: null, review_state: null, no_change_reason: null, model_called: true });
    held.open();
    await h.api.idle();
    assert.deepEqual([(await h.store.getItinerary(PLAN))?.current_version_n, (await h.store.getRun(runId))?.state], [1, 'CANCELLED'], 'nothing stored');
    assert.deepEqual(written.map((t) => [t.stage, t.attempts, (t.flags as { cancelled: boolean }).cancelled, t.output]), [['REGENERATE', 1, true, null]], 'the paid call is on record; its answer is not used');
  });
});

describe('review R-1: P16 cancels a P5 chat turn', () => {
  test('during the chat call: message(USER) → done CANCELLED; no reply row; the late call is traced (cancelled)', { timeout: 10_000 }, async () => {
    const { h, cookie, held, written, cancel } = await heldAt('chat', [{ route: 'chat', response: endTurn('Your plan has three options.') }]);
    const res = await h.post(`/api/v1/plans/${PLAN}/messages`, { base_version: 1, text: 'What are my options?' }, { cookie });
    const runId = res.headers.get('mj-run-id') as string;
    const reader = (res.body as ReadableStream<Uint8Array>).getReader();
    const before = await readUntil(reader, (e) => e.type === 'message');
    assert.equal((await cancel(runId)).status, 202);
    const list = [...before, ...(await readUntil(reader, (e) => e.type === 'done'))];
    valid(list);
    assert.deepEqual(kinds(list), ['message:USER', 'done']);
    assert.equal((list.at(-1)?.data as { result: string }).result, 'CANCELLED');
    held.open();
    await h.api.idle();
    assert.deepEqual((await h.store.listMessages(PLAN, { afterTurn: null, limit: 9 })).map((r) => r.role), ['USER'], 'no reply after the cancel point');
    assert.equal((await h.store.getRun(runId))?.state, 'CANCELLED');
    assert.deepEqual(written.map((t) => [t.stage, t.attempts, (t.flags as { cancelled: boolean }).cancelled]), [['CHAT', 1, true]]);
  });

  test('during a chat change\'s regenerate: the open tool_status pair closes FAILED, done CANCELLED, no version; both calls traced', { timeout: 10_000 }, async () => {
    const { h, cookie, held, written, cancel } = await heldAt('regenerate', [
      { route: 'chat', response: toolCall('request_plan_change', { change_type: 'CHEAPER', option_set_id: 'opt_A', slot: 'STAY_RECOVERY', constraints: ['LOWER_COST'] }) },
      { route: 'regenerate', response: endTurn(T03) },
    ]);
    const res = await h.post(`/api/v1/plans/${PLAN}/messages`, { base_version: 1, text: 'A cheaper recovery stay please.' }, { cookie });
    const reader = (res.body as ReadableStream<Uint8Array>).getReader();
    const before = await readUntil(reader, (e) => e.type === 'tool_status' && (e.data as { tool: string }).tool === 'regenerate_item');
    assert.equal((await cancel(res.headers.get('mj-run-id') as string)).status, 202);
    const list = [...before, ...(await readUntil(reader, (e) => e.type === 'done'))];
    valid(list);
    assert.deepEqual(kinds(list), ['message:USER', 'request_plan_change:STARTED', 'regenerate_item:STARTED', 'regenerate_item:FAILED', 'request_plan_change:FAILED', 'done']);
    held.open();
    await h.api.idle();
    assert.equal((await h.store.getItinerary(PLAN))?.current_version_n, 1);
    assert.deepEqual(written.map((t) => t.stage).sort(), ['CHAT', 'REGENERATE']);
  });
});

describe('review R-4: P13 during an in-flight P5 or P7 run keeps the paid call\'s trace (stored erased), with no alert', () => {
  for (const route of ['regenerate', 'chat'] as const) {
    test(`P13 while the ${route} call is held: 204; the run ends with error PLAN_NOT_FOUND; the late trace is stored erased; no alert`, { timeout: 10_000 }, async () => {
      const recordings: Recording[] = route === 'chat' ? [{ route: 'chat', response: endTurn('Your plan has three options.') }] : [{ route: 'regenerate', response: endTurn(T03) }];
      const { h, cookie, held, written, inner } = await heldAt(route, recordings);
      const res = route === 'chat'
        ? await h.post(`/api/v1/plans/${PLAN}/messages`, { base_version: 1, text: 'What are my options?' }, { cookie })
        : await h.post(`/api/v1/plans/${PLAN}/items/it_A_stay_recovery/regenerate`, { base_version: 1, change_type: 'CHEAPER', constraints: ['LOWER_COST'] }, { cookie });
      const reader = (res.body as ReadableStream<Uint8Array>).getReader();
      await readUntil(reader, (e) => e.type === (route === 'chat' ? 'message' : 'tool_status'));
      const del = await h.api.handle(new Request(`${ORIGIN}/api/v1/plans/${PLAN}`, { method: 'DELETE', headers: { origin: ORIGIN, 'idempotency-key': h.newKey(), cookie } }));
      assert.equal(del.status, 204);
      const rest = await readUntil(reader, (e) => e.type === 'done' || e.type === 'error');
      assert.deepEqual(rest.at(-1)?.data, { code: 'PLAN_NOT_FOUND', retryable: false, retry_after_s: null });
      held.open();
      await h.api.idle();
      assert.equal(written.length, 1, 'the paid call is on record');
      const stored = await inner.getTrace(written[0]?.id as string);
      assert.deepEqual([stored?.stage, stored?.plan_session_id, stored?.run_id, stored?.output, stored?.erased_at !== null], [route === 'chat' ? 'CHAT' : 'REGENERATE', null, null, null, true]);
      assert.deepEqual(h.alerts, []);
    });
  }
});
