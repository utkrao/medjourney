// WP-09: MOVE_ITEM_DATE on the reference plan (contracts v1.3 README §7.1), checked by hand
// against E01's option A: arrival 15 Jul, first appointment 16 Jul, admission 17–18 Jul,
// visa decision 12 Jul.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { EvalScenario, EvalScenarioActionStep } from '../../src/core/contracts/types/eval-scenario.ts';
import type { RenderedPlan } from '../../src/core/contracts/types/rendered-plan.ts';
import { loadContext } from './context.ts';
import { moveItemDate, optionIndex, stayNights } from './edit.ts';
import { openEvalSet } from './evalset.ts';
import { executeRun } from './execute.ts';
import { planRuleRuns } from './graders.ts';
import { pipelineConfig } from './offline.ts';
import type { RunRecord } from './types.ts';

const ctx = loadContext();
const set = openEvalSet();
const e01 = set.read('scenarios/E01.json') as EvalScenario;
const base = await executeRun(e01, set, ctx, 'en', 0);
const step0 = base.steps[0] as RunRecord['steps'][number];

const move = (over: Partial<EvalScenarioActionStep>) =>
  moveItemDate({
    step: { kind: 'action', action: 'MOVE_ITEM_DATE', option: 'opt_A', item_key: 'flight_out', date_field: 'start', ...over } as EvalScenarioActionStep,
    plan: step0.plan as RenderedPlan,
    os: step0.option_sets as NonNullable<typeof step0.option_sets>,
    comp: step0.composition as NonNullable<typeof step0.composition>,
    cs: base.candidate_set as NonNullable<typeof base.candidate_set>,
    request: base.request,
    config: pipelineConfig('A'),
    clock: '2027-07-01T05:00:00Z',
  });

const item = (plan: RenderedPlan, option: string, key: string) => plan.options.find((o) => o.option_id === option)?.items.find((it) => it.item_key === key);
const outcomes = (plan: RenderedPlan, os: ReturnType<typeof move>['optionSets']) => {
  const rec: RunRecord = { ...base, steps: [{ ...step0, index: 1, plan, option_sets: os }] };
  const runs = planRuleRuns(rec, rec.steps[0] as RunRecord['steps'][number]) ?? [];
  return (rule: string) => runs[0]?.results.find((r) => r.rule === rule)?.outcome;
};

describe('MOVE_ITEM_DATE (contracts §7.1)', () => {
  test('E01 step 0 is the reference plan: arrival 15 Jul, stay_pre 15 Jul for 2–3 nights', () => {
    const plan = step0.plan as RenderedPlan;
    assert.equal(item(plan, 'opt_A', 'flight_out')?.dates.start, '2027-07-15');
    assert.equal(item(plan, 'opt_A', 'stay_pre')?.dates.start, '2027-07-15');
    assert.deepEqual(stayNights(step0.option_sets?.option_sets[0]?.items.find((i) => i.item_key === 'stay_pre') as never), { nights_low: 2, nights_high: 3 });
  });

  test('offset +1 on flight_out: the flight (both ends), stay_pre and transfer start move; nights 1–2; D1 and D11 WARN with CONFLICT on the flight', () => {
    const r = move({ offset_days: 1 });
    const p = r.plan;
    assert.deepEqual([p.version, p.parent_version, p.created_by, p.ai_trace_id], [2, 1, 'USER', null]);
    const flight = item(p, 'opt_A', 'flight_out');
    assert.deepEqual([flight?.dates.start, flight?.dates.end, flight?.edited_by], ['2027-07-16', '2027-07-16', 'USER']);
    assert.deepEqual([item(p, 'opt_A', 'stay_pre')?.dates.start, item(p, 'opt_A', 'stay_pre')?.dates.end, item(p, 'opt_A', 'transfer')?.dates.start], ['2027-07-16', '2027-07-17', '2027-07-16']);
    assert.deepEqual(r.moved_item_ids.sort(), ['it_A_flight_out', 'it_A_stay_pre', 'it_A_transfer']);
    assert.deepEqual(r.optionSets.option_sets[0]?.items.find((i) => i.item_key === 'stay_pre')?.quantities, { rooms: 1, nights_low: 1, nights_high: 2 });
    assert.equal(item(p, 'opt_A', 'hospital_consult')?.dates.start, '2027-07-16', 'the first appointment stays where the hospital put it');
    assert.ok(flight?.flags.includes('CONFLICT'), 'G-21 reading: CONFLICT on the moved item');
    const o = outcomes(p, r.optionSets);
    assert.deepEqual([o('D1'), o('D11'), o('D2'), o('D6')], ['WARN', 'WARN', 'PASS', 'FLAG']);
    assert.ok(p.warnings.some((w) => w.code === 'ARRIVAL_TOO_LATE' && w.option_id === 'opt_A'));
    assert.ok(r.changes.some((c) => c.item_id === 'it_A_stay_pre' && c.field === 'cost'), 'one night fewer changes the stay cost');
    assert.deepEqual(item(p, 'opt_B', 'flight_out'), item(step0.plan as RenderedPlan, 'opt_B', 'flight_out'), 'other options untouched');
  });

  test('new_date 11 Jul on flight_out: D4 and D14 WARN, D2 still PASS, D6 keeps its FLAG; stay_pre 6–7 nights', () => {
    const r = move({ new_date: '2027-07-11' });
    const o = outcomes(r.plan, r.optionSets);
    assert.deepEqual([o('D4'), o('D14'), o('D2'), o('D6'), o('D1'), o('D11')], ['WARN', 'WARN', 'PASS', 'FLAG', 'PASS', 'PASS']);
    assert.deepEqual(r.optionSets.option_sets[0]?.items.find((i) => i.item_key === 'stay_pre')?.quantities, { rooms: 1, nights_low: 6, nights_high: 7 });
    assert.equal(item(r.plan, 'opt_A', 'flight_out')?.flags.includes('CONFLICT'), false);
  });

  test('a malformed step is refused', () => {
    assert.throws(() => move({ offset_days: 1, new_date: '2027-07-11' }), /exactly one of/);
    assert.throws(() => move({ offset_days: undefined }), /exactly one of/);
    assert.throws(() => move({ offset_days: 1, option: '*' }), /needs one option/);
    assert.throws(() => move({ offset_days: 1, option: 'opt_Z' }), /no option opt_Z/);
    assert.throws(() => move({ offset_days: 1, date_field: undefined }), /date_field/);
    assert.throws(() => move({ offset_days: 1, item_key: 'equipment' }), /has no equipment/);
    assert.throws(() => move({ offset_days: -30, item_key: 'stay_recovery', date_field: 'end' }), /negative number of nights/);
    assert.equal(optionIndex(step0.option_sets as never, 'LOWEST_COST'), 2);
  });
});
