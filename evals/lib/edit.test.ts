// WP-09: user edits on the reference plan (contracts README §7.1, §7.2; §7.4 for REMOVE_ITEM and ADD_ITEM), checked by hand
// against E01's option A: arrival 15 Jul, first appointment 16 Jul, admission 17–18 Jul,
// visa decision 12 Jul.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { EvalScenario, EvalScenarioActionStep } from '../../src/core/contracts/types/eval-scenario.ts';
import type { RenderedPlan } from '../../src/core/contracts/types/rendered-plan.ts';
import { loadContext } from './context.ts';
import { addItem, moveItemDate, NOT_REMOVABLE, optionIndex, relabelAfterUserChange, removeItem, stayNights, type ItemEditStep } from './edit.ts';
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

  test('a malformed step throws (the scenario schema stops it first); an absent item or a backwards range is a refusal (v1.5.1, L-2)', () => {
    assert.throws(() => move({ offset_days: 1, new_date: '2027-07-11' }), /exactly one of/);
    assert.throws(() => move({ offset_days: undefined }), /exactly one of/);
    assert.throws(() => move({ offset_days: 1, option: '*' }), /needs one option/);
    assert.throws(() => move({ offset_days: 1, option: 'opt_Z' }), /no option opt_Z/);
    assert.throws(() => move({ offset_days: 1, date_field: undefined }), /date_field/);
    assert.equal(move({ offset_days: 1, item_key: 'equipment' }).refusal, 'ITEM_NOT_IN_VERSION');
    assert.equal(move({ offset_days: -30, item_key: 'stay_recovery', date_field: 'end' }).refusal, 'INVALID_RANGE');
    assert.equal(optionIndex(step0.option_sets as never, 'LOWEST_COST'), 2);
  });
});

describe('contracts v1.4: labels after a user change (§7.2, PC-6) and CONFLICT placement (§7.1, G-21)', () => {
  test('the moved BALANCED option becomes CUSTOM with the CUSTOM headline and no superlative reason code; the others keep their labels', () => {
    const { plan } = move({ offset_days: 1 });
    assert.deepEqual(plan.options.map((o) => o.label_code), ['CUSTOM', 'EARLIEST', 'LOWEST_COST']);
    assert.equal(plan.options[0]?.explain.headline_template_id, 'hdl_custom.v1');
    assert.equal(plan.rendered.options[0]?.headline, 'Test Hospital T01 (synthetic): your changed plan');
    const hospitalReasons = item(plan, 'opt_A', 'hospital_treatment')?.explain.reason_codes ?? [];
    assert.ok(!hospitalReasons.some((r) => r === 'EARLIEST_AVAILABLE' || r === 'LOWEST_RANGE'), hospitalReasons.join(','));
  });

  test('the moved EARLIEST option loses EARLIEST_AVAILABLE on its hospital item (no superlative "Why this?" line); LOWEST_COST still holds', () => {
    const before = item(step0.plan as RenderedPlan, 'opt_B', 'hospital_treatment')?.explain.reason_codes ?? [];
    assert.ok(before.includes('EARLIEST_AVAILABLE'), before.join(','));
    const { plan } = move({ option: 'opt_B', offset_days: 1 });
    assert.deepEqual(plan.options.map((o) => o.label_code), ['BALANCED', 'CUSTOM', 'LOWEST_COST']);
    const after = item(plan, 'opt_B', 'hospital_treatment')?.explain.reason_codes ?? [];
    assert.deepEqual(after, before.filter((r) => r !== 'EARLIEST_AVAILABLE'));
    assert.ok(!plan.rendered.options[1]?.why_lines.some((l) => l.includes('earliest planned first appointment')));
  });

  test('CONFLICT goes on the moved item only: not on the anchored stay or pickup, never on a hospital item', () => {
    const { plan } = move({ offset_days: 1 });
    assert.ok(item(plan, 'opt_A', 'flight_out')?.flags.includes('CONFLICT'));
    for (const key of ['stay_pre', 'transfer', 'hospital_consult', 'hospital_treatment']) assert.ok(!item(plan, 'opt_A', key)?.flags.includes('CONFLICT'), key);
  });

  test('D32 in the edited plan: the D11 chip shows, the D1 chip is stored with shown false', () => {
    const { plan } = move({ offset_days: 1 });
    const w = (code: string) => plan.rendered.warnings.find((x) => x.code === code && x.option_id === 'opt_A');
    assert.deepEqual([w('FLIGHT_LANDS_TOO_LATE')?.shown, w('ARRIVAL_TOO_LATE')?.shown, w('ARRIVAL_TOO_LATE')?.text], [true, false, null]);
  });

  test('V16 after a user version: a changed PATIENT_CHOICE option that now beats LOWEST_COST becomes CUSTOM too; otherwise it keeps its label', () => {
    const os = structuredClone(step0.option_sets as NonNullable<typeof step0.option_sets>);
    const comp = step0.composition as NonNullable<typeof step0.composition>;
    os.option_sets[0]!.label_code = 'PATIENT_CHOICE';
    const costs = [180000, 160000, 150000].map((mid, i) => ({ option_id: os.option_sets[i]!.option_set_id, totals: { incl_indicative_hospital: { low_minor: mid, high_minor: mid } } })) as never;
    const beaten = structuredClone(os);
    relabelAfterUserChange(beaten, comp, 1, costs); // option 1 (EARLIEST) changed: becomes CUSTOM, nothing else moves
    assert.deepEqual(beaten.option_sets.map((o) => o.label_code), ['PATIENT_CHOICE', 'CUSTOM', 'LOWEST_COST']);
    const pc = structuredClone(os);
    const cheaper = [100000, 120000, 150000].map((mid, i) => ({ option_id: pc.option_sets[i]!.option_set_id, totals: { incl_indicative_hospital: { low_minor: mid, high_minor: mid } } })) as never;
    relabelAfterUserChange(pc, comp, 0, cheaper); // the PATIENT_CHOICE option changed and is now cheaper than LOWEST_COST
    assert.deepEqual(pc.option_sets.map((o) => o.label_code), ['CUSTOM', 'EARLIEST', 'LOWEST_COST']);
    const kept = structuredClone(os);
    relabelAfterUserChange(kept, comp, 0, costs); // still dearer than LOWEST_COST: keeps PATIENT_CHOICE
    assert.equal(kept.option_sets[0]!.label_code, 'PATIENT_CHOICE');
  });
});

describe('PC-10 (contracts v1.5 §7.4): REMOVE_ITEM and ADD_ITEM on E01, checked by hand', () => {
  const input = (step: ItemEditStep, from: { plan: RenderedPlan; os: NonNullable<typeof step0.option_sets>; comp: NonNullable<typeof step0.composition> } = { plan: step0.plan as RenderedPlan, os: step0.option_sets as NonNullable<typeof step0.option_sets>, comp: step0.composition as NonNullable<typeof step0.composition> }) => ({
    step,
    plan: from.plan,
    os: from.os,
    comp: from.comp,
    cs: base.candidate_set as NonNullable<typeof base.candidate_set>,
    request: base.request,
    config: pipelineConfig('A'),
    clock: '2027-07-01T05:00:00Z',
    origin: { os: step0.option_sets as NonNullable<typeof step0.option_sets>, plan: step0.plan as RenderedPlan },
  });
  const remove = (key: string, option = 'opt_A') => removeItem(input({ kind: 'action', action: 'REMOVE_ITEM', option, item_key: key }));

  test('remove the transfer from option A: item, slot and pick gone; contingency 110–190 → 100–180; total without hospital US$1,620–2,490 → 1,540–2,340; CUSTOM; D6 N/A', () => {
    const r = remove('transfer');
    assert.equal(r.refusal, null);
    const p = r.plan;
    assert.deepEqual([p.version, p.parent_version, p.created_by, p.ai_trace_id], [2, 1, 'USER', null]);
    assert.equal(item(p, 'opt_A', 'transfer'), undefined);
    assert.equal(r.optionSets.option_sets[0]?.slots.some((s) => s.slot === 'TRANSFER'), false);
    assert.equal(r.composition.options[0]?.selections.some((s) => s.slot === 'TRANSFER'), false);
    // Base without hospital and fee: 210+90+490+70+0+250 = 1,110 … 310+180+900+140+0+370 = 1,900; without the cab 1,040 … 1,760.
    assert.deepEqual([item(p, 'opt_A', 'contingency')?.cost?.low_minor, item(p, 'opt_A', 'contingency')?.cost?.high_minor], [10000, 18000]);
    assert.deepEqual(p.options[0]?.totals.excl_hospital, { low_minor: 154000, high_minor: 234000 });
    assert.deepEqual([p.options[0]?.totals.incl_indicative_hospital?.low_minor, p.options[0]?.totals.incl_indicative_hospital?.high_minor], [534000, 754000]);
    assert.equal(p.options[0]?.label_code, 'CUSTOM', 'the BALANCED option changed: CUSTOM (§7.2)');
    assert.deepEqual(p.options.slice(1).map((o) => o.label_code), ['EARLIEST', 'LOWEST_COST']);
    assert.deepEqual(item(p, 'opt_B', 'transfer'), item(step0.plan as RenderedPlan, 'opt_B', 'transfer'), 'other options untouched');
    assert.equal(outcomes(p, r.optionSets)('D6'), 'NOT_APPLICABLE', 'vector D6-P2: no pickup, nothing to match');
    assert.deepEqual(p.required_confirmations.find((c) => c.code === 'FLIGHT_DETAILS_FOR_PICKUP')?.item_ids, ['it_B_transfer', 'it_C_transfer']);
    assert.deepEqual(r.changes.map((c) => `${c.item_id} ${c.field} ${c.after === null ? 'null' : 'set'}`), ['it_A_contingency cost set', 'it_A_transfer provider_ref null', 'it_A_transfer cost null']);
    assert.ok(!p.rendered.options[0]?.why_lines.some((l) => l.includes('Cab')), 'no "Why this?" line names the removed cab');
  });

  test('add the transfer back: the rank-1 cab, edited_by USER, the step-0 totals again; D6 FLAG unchanged under USER_EDIT (vector D6-F4); no "Why this?" line without the model', () => {
    const r1 = remove('transfer');
    const r2 = addItem(input({ kind: 'action', action: 'ADD_ITEM', option: 'opt_A', item_key: 'transfer' }, { plan: r1.plan, os: r1.optionSets, comp: r1.composition }));
    assert.equal(r2.refusal, null);
    const t = item(r2.plan, 'opt_A', 'transfer');
    assert.deepEqual([r2.plan.version, t?.provider_ref, t?.edited_by, t?.dates.start], [3, 'cab_ccu_T01', 'USER', '2027-07-15']);
    assert.deepEqual(r2.plan.options[0]?.totals.excl_hospital, (step0.plan as RenderedPlan).options[0]?.totals.excl_hospital);
    assert.equal(r2.plan.options[0]?.label_code, 'CUSTOM', 'still a changed option; Undo (P11) is what restores the label');
    assert.equal(outcomes(r2.plan, r2.optionSets)('D6'), 'FLAG');
    assert.deepEqual(t?.explain.reason_codes, []);
    assert.deepEqual(r2.changes.map((c) => `${c.item_id} ${c.field} ${c.before === null ? 'from null' : 'changed'}`).sort(), ['it_A_contingency cost changed', 'it_A_transfer cost from null', 'it_A_transfer provider_ref from null']);
  });

  test('an added transfer follows its anchor: remove it, move the flight +1, add it back → pickup on the new arrival day (D6 still FLAG, not PICKUP_MISMATCH)', () => {
    const r1 = remove('transfer');
    const moved = moveItemDate({ step: { kind: 'action', action: 'MOVE_ITEM_DATE', option: 'opt_A', item_key: 'flight_out', date_field: 'start', offset_days: 1 } as EvalScenarioActionStep, plan: r1.plan, os: r1.optionSets, comp: r1.composition, cs: base.candidate_set as NonNullable<typeof base.candidate_set>, request: base.request, config: pipelineConfig('A'), clock: '2027-07-01T05:00:00Z' });
    const r2 = addItem(input({ kind: 'action', action: 'ADD_ITEM', option: 'opt_A', item_key: 'transfer' }, { plan: moved.plan, os: moved.optionSets, comp: moved.composition }));
    assert.equal(item(r2.plan, 'opt_A', 'transfer')?.dates.start, '2027-07-16');
    assert.equal(outcomes(r2.plan, r2.optionSets)('D6'), 'FLAG');
  });

  test('review L-2 (contracts v1.5.1 §7.4): an item the version does not hold is a refusal, never a harness error', () => {
    // Never planned on an Essential plan, never emitted by the generator, and already removed: all three refuse with no version.
    for (const key of ['care_physio', 'care_nursing', 'equipment', 'interpreter', 'stay_attendant_inpatient']) {
      const r = remove(key);
      assert.deepEqual([r.refusal, r.plan === step0.plan, r.changes.length], ['ITEM_NOT_IN_VERSION', true, 0], key);
    }
    const once = remove('transfer');
    const twice = removeItem(input({ kind: 'action', action: 'REMOVE_ITEM', option: 'opt_A', item_key: 'transfer' }, { plan: once.plan, os: once.optionSets, comp: once.composition }));
    assert.deepEqual([twice.refusal, twice.plan === once.plan], ['ITEM_NOT_IN_VERSION', true], 'a repeated "Remove" tap');
    const moveGone = moveItemDate({ step: { kind: 'action', action: 'MOVE_ITEM_DATE', option: 'opt_A', item_key: 'transfer', date_field: 'start', offset_days: 1 } as EvalScenarioActionStep, plan: once.plan, os: once.optionSets, comp: once.composition, cs: base.candidate_set as NonNullable<typeof base.candidate_set>, request: base.request, config: pipelineConfig('A'), clock: '2027-07-01T05:00:00Z' });
    assert.equal(moveGone.refusal, 'ITEM_NOT_IN_VERSION', 'MOVE_ITEM_DATE on a removed item');
  });

  test('review L-2 / X-5: a date move that leaves an item ending before it starts is INVALID_RANGE (negative nights), never a throw', () => {
    // stay_pre on option A runs 15 Jul to 17–18 Jul: its end three days earlier is 14–15 Jul, before its start.
    const r = move({ item_key: 'stay_pre', date_field: 'end', offset_days: -3 });
    assert.deepEqual([r.refusal, r.plan === step0.plan, r.changes.length], ['INVALID_RANGE', true, 0]);
    const ok = move({ item_key: 'stay_pre', date_field: 'end', offset_days: -1 });
    assert.equal(ok.refusal, null, 'one night fewer is still a valid stay (REMOVE_NIGHT)');
  });

  test('limits: what cannot be removed, and why (§7.4 table); a locked item; ADD_ITEM refusals', () => {
    const reasons = Object.fromEntries(['hospital_treatment', 'hospital_consult', 'visa', 'flight_out', 'stay_pre', 'stay_recovery', 'package_fee', 'contingency'].map((k) => [k, remove(k).refusal]));
    assert.deepEqual(reasons, { hospital_treatment: 'HOSPITAL_DECIDES', hospital_consult: 'HOSPITAL_DECIDES', visa: 'REQUIRED_BY_RULES', flight_out: 'NEEDED_FOR_DATES', stay_pre: 'NEEDED_FOR_DATES', stay_recovery: 'NEEDED_FOR_DATES', package_fee: 'SET_BY_CODE', contingency: 'SET_BY_CODE' });
    assert.equal(NOT_REMOVABLE['interpreter'], 'REQUIRED_BY_RULES', 'D5 requires an interpreter the generator planned');
    const refusedPlan = remove('visa');
    assert.equal(refusedPlan.plan, step0.plan, 'a refused edit makes no version');
    const locked = structuredClone(step0.plan as RenderedPlan);
    locked.options[0]!.items.find((i) => i.item_key === 'transfer')!.locked = true;
    assert.equal(removeItem(input({ kind: 'action', action: 'REMOVE_ITEM', option: 'opt_A', item_key: 'transfer' }, { plan: locked, os: step0.option_sets as never, comp: step0.composition as never })).refusal, 'ITEM_LOCKED');
    const add = (key: string, candidate_id?: string) => addItem(input({ kind: 'action', action: 'ADD_ITEM', option: 'opt_A', item_key: key, ...(candidate_id === undefined ? {} : { candidate_id }) })).refusal;
    assert.equal(add('transfer'), 'ALREADY_PRESENT');
    assert.equal(add('care_physio'), 'NOT_IN_OPTION', 'Essential plans have no care items: change the package instead (P10)');
    const r1 = remove('transfer');
    assert.equal(addItem(input({ kind: 'action', action: 'ADD_ITEM', option: 'opt_A', item_key: 'transfer', candidate_id: 'cab_ccu_T99' }, { plan: r1.plan, os: r1.optionSets, comp: r1.composition })).refusal, 'CANDIDATE_NOT_LISTED');
  });

  test('a rule BLOCK after the edit refuses it (EDIT_BLOCKED): a wheelchair traveller and a cab without a wheelchair vehicle (vector D10-F4; the real top 3 is D10-filtered)', () => {
    const r1 = remove('transfer');
    const os = structuredClone(r1.optionSets);
    os.travellers.mobility = ['WHEELCHAIR']; // D10 reads the generator's travellers
    const origin = structuredClone(step0.option_sets as NonNullable<typeof step0.option_sets>);
    const cs = base.candidate_set as NonNullable<typeof base.candidate_set>;
    const plainCab = cs.transfer_operators.find((c) => !c.wheelchair_vehicle);
    assert.ok(plainCab !== undefined, 'E01 has a cab without a wheelchair vehicle');
    const slot = origin.option_sets[0]!.slots.find((s) => s.slot === 'TRANSFER')!;
    slot.candidates = [{ ...slot.candidates[0]!, candidate_id: plainCab.id, rank: 1 }];
    const r = addItem({ ...input({ kind: 'action', action: 'ADD_ITEM', option: 'opt_A', item_key: 'transfer' }, { plan: r1.plan, os, comp: r1.composition }), origin: { os: origin, plan: step0.plan as RenderedPlan } });
    assert.equal(r.refusal, 'EDIT_BLOCKED');
    assert.equal(r.plan, r1.plan);
  });
});
