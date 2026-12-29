// Review U-1 (T-057 cross-review of T-053; API v1.2.4 §2.7, §2.10, P16): the run is bounded, not only its model calls.
// A flag-store read is bounded by planner.kill_switch.read_timeout_s (no answer = kill switch on, K-8). Reads, store
// calls and retrieval that hang are covered by the run watchdog (planner.run.grace_s after the run's deadline) and by
// the grace after a P16. Hangs are gates the test never opens or opens late; time moves on the harness clock only.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { Recording } from '../../llm/replay.ts';
import { endTurn } from '../../llm/test-support/recordings.ts';
import { apiChecker, streamProblems } from './test-support/api-contracts.ts';
import { apiHarness, compE01, cookieOf, E01_IDS, type HarnessOptions } from './test-support/harness.ts';
import { readEvents, readUntil } from './test-support/sse.ts';
import type { PlanEvent } from './types.ts';

const PLAN = 'pln_E01_example';
const T03 = { option_set_id: 'opt_A', slot: 'STAY_RECOVERY', candidate_id: 'stay_ccu_T03', reason_codes: ['LOWEST_RANGE'], explanation: 'A lower cost stay.' };
const valid = (list: PlanEvent[]) => {
  for (const e of list) assert.deepEqual(apiChecker.check('PlanEvent.v1.json', e), [], `${e.type} at seq ${e.seq}`);
  assert.deepEqual(streamProblems(list), []);
};
const kinds = (list: PlanEvent[]) => list.map((e) => (e.type === 'tool_status' ? `${(e.data as { tool: string }).tool}:${(e.data as { state: string }).state}` : e.type === 'message' ? `message:${(e.data as { role: string }).role}` : e.type === 'notice' ? `notice:${(e.data as { code: string }).code}` : e.type));
const doneOf = (list: PlanEvent[]) => list.at(-1)?.data as { result: string; no_change_reason: string | null; model_called: boolean; outcome: string | null };
const never = () => new Promise<never>(() => {});
const turn = () => new Promise<void>((resolve) => setImmediate(resolve));

/** A planned E01 (version 1) whose later P5 and P7 calls answer from `recordings`. */
async function planned(recordings: Recording[], o: HarnessOptions = {}) {
  const h = apiHarness({ ids: E01_IDS, ...o, recordings: [{ route: 'compose', response: endTurn(compE01) }, ...recordings] });
  const res = await h.create();
  const cookie = cookieOf(res);
  await readEvents(res.body);
  const chat = (text: string) => h.post(`/api/v1/plans/${PLAN}/messages`, { base_version: 1, text }, { cookie });
  const regenerate = () => h.post(`/api/v1/plans/${PLAN}/items/it_A_stay_recovery/regenerate`, { base_version: 1, change_type: 'CHEAPER', constraints: ['LOWER_COST'] }, { cookie });
  return { h, cookie, chat, regenerate };
}

describe('review U-1 (1): a flag read with no answer within planner.kill_switch.read_timeout_s counts as on (K-8)', () => {
  test('P1: the hung read ends in the KILL_SWITCH hand-off version after 2 s, with no model call and a FLAG_STORE_ERROR alert (codes only)', { timeout: 10_000 }, async () => {
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }] });
    let reads = 0;
    h.flags.killSwitch = () => { reads++; return never(); };
    const r = ((await h.create()).body as ReadableStream<Uint8Array>).getReader();
    const before = await readUntil(r, (e) => (e.data as { label_key?: string }).label_key === 'pricing');
    for (let i = 0; i < 20 && reads === 0; i++) await turn();
    h.advance(1_999);
    await turn();
    h.advance(1);
    const list = [...before, ...(await readUntil(r, (e) => e.type === 'done'))];
    valid(list);
    assert.deepEqual([kinds(list).filter((k) => k !== 'progress'), doneOf(list).outcome, doneOf(list).model_called, h.transport.calls.length], [['notice:KILL_SWITCH', 'done'], 'COORDINATOR_FALLBACK', false, 0]);
    assert.deepEqual(h.alerts.map((a) => [a.code, a.error]), [['FLAG_STORE_ERROR', 'FlagReadTimeout']]);
  });

  test('P5 and P7: the hung read gives the TURN kill-switch notice after 2 s, no model call', { timeout: 10_000 }, async () => {
    const { h, chat, regenerate } = await planned([{ route: 'chat', response: endTurn('x') }, { route: 'regenerate', response: endTurn(T03) }]);
    h.flags.killSwitch = never;
    for (const send of [() => chat('What are my options?'), regenerate]) {
      const r = ((await send()).body as ReadableStream<Uint8Array>).getReader();
      const read = readUntil(r, (e) => e.type === 'done');
      for (let i = 0; i < 20; i++) await turn();
      h.advance(2_000);
      const list = await read;
      valid(list);
      assert.deepEqual([kinds(list).filter((k) => k !== 'message:USER'), doneOf(list).no_change_reason, doneOf(list).model_called], [['notice:KILL_SWITCH', 'done'], 'KILL_SWITCH', false]);
    }
    assert.equal(h.transport.calls.filter((c) => c.route !== 'compose').length, 0);
    assert.deepEqual(h.alerts.map((a) => a.error), ['FlagReadTimeout', 'FlagReadTimeout']);
  });

  test('a read that answers within the bound is used as before; its timer is cleared', { timeout: 10_000 }, async () => {
    const { h, chat } = await planned([{ route: 'chat', response: endTurn('You can compare the options in your plan.') }]);
    const list = await readEvents((await chat('What are my options?')).body);
    valid(list);
    assert.deepEqual([doneOf(list).no_change_reason, h.alerts, h.timers.timeouts()], ['ANSWERED', [], 0]);
  });
});
