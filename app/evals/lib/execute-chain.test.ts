// Review N-5 (T-045): the harness carries the relabelled composition from one user edit to the next, as the API stores
// it (T-042b decision 6). Before, a MOVE step carried the pre-relabel composition, so a second move on an option that
// had become CUSTOM brought its superlative "Why this?" code back. No eval scenario chains two moves; this one does.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { EvalScenario } from '../../src/core/contracts/types/eval-scenario.ts';
import { loadContext } from './context.ts';
import { openEvalSet } from './evalset.ts';
import { executeRun } from './execute.ts';

const ctx = loadContext();
const set = openEvalSet();

describe('review N-5: chained user edits carry the relabelled composition', () => {
  test('two moves on the EARLIEST option: after the first it is CUSTOM without EARLIEST_AVAILABLE, and the second move keeps it that way', async () => {
    const s = structuredClone(set.read('scenarios/E172.json') as EvalScenario);
    const night = { kind: 'action', action: 'MOVE_ITEM_DATE', option: 'opt_B', item_key: 'stay_recovery', date_field: 'end', offset_days: -1 };
    (s as { steps: unknown[] }).steps = [night, { ...night }];
    const r = await executeRun(s, set, ctx, 'en', 0);
    const hospitalCodes = (k: number) => r.steps[k]?.plan?.options.find((o) => o.option_id === 'opt_B')?.items.find((i) => i.item_key === 'hospital_treatment')?.explain.reason_codes ?? null;
    assert.ok(hospitalCodes(0)?.includes('EARLIEST_AVAILABLE'), 'the reference plan: option B is EARLIEST');
    assert.deepEqual([r.steps[1]?.ran, r.steps[2]?.ran], [true, true]);
    for (const k of [1, 2]) {
      assert.equal(r.steps[k]?.plan?.options.find((o) => o.option_id === 'opt_B')?.label_code, 'CUSTOM', `step ${k}`);
      assert.equal(hospitalCodes(k)?.includes('EARLIEST_AVAILABLE'), false, `step ${k}: no superlative on a CUSTOM option`);
    }
    assert.deepEqual(r.steps[2]?.composition, r.steps[1]?.composition, 'the second move carries the first one\'s relabelled composition');
  });
});
