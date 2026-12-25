// P7's re-rank (contracts v1.5.1 README §7.5, T-047), checked by hand on E01 (CCU). Stays by night rate
// (low + high, US$ minor): T01 45–60 (10500), T02 40–55 (9500), T03 30–42 (7200), T04 50–70 (12000). Distances to
// hosp_ccu_T01: T01 0.5 km, T04 0.8, T02 3.0, T03 6.5. Accessible (step-free + accessible room): T01, T02. Kitchen: T03,
// T04. Halal: T01, T02, T04. Cabs: T01 (no wheelchair vehicle) is cheaper than T02 (wheelchair vehicle).

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { CandidateSet } from '../contracts/types/candidate-set.ts';
import type { OptionSets } from '../contracts/types/option-sets.ts';
import type { PlanRequest } from '../contracts/types/plan-request.ts';
import { deepFreeze } from '../freeze.ts';
import { clone, readContract } from '../test-support/contracts.ts';
import { EVALS_SKIP, readEval } from '../test-support/planner-evals.ts';
import { generateOptionSets } from './generate.ts';
import { effectiveConstraints, rerankSlot, type RerankInput } from './rerank.ts';

const CS = deepFreeze(readContract('examples/CandidateSet.E01.json') as CandidateSet);
const OS = deepFreeze(readContract('examples/OptionSets.E01.json') as OptionSets);

const run = (over: Partial<RerankInput>) =>
  rerankSlot({ candidateSet: CS, optionSets: OS, optionSetId: 'opt_A', slot: 'STAY_RECOVERY', changeType: 'DIFFERENT_PROVIDER', constraints: [], currentPick: 'stay_ccu_T01', locked: false, ...over });
const ranked = (r: ReturnType<typeof rerankSlot>) => (r.outcome === 'RANKED' ? r.candidates.map((c) => `${c.candidate_id}:${c.eligible_reason_codes.join('+')}`) : r.outcome);

describe('rerankSlot (contracts v1.5.1 §7.5): E01 stays', () => {
  test('E29 "a cheaper stay after discharge" on option A: strictly cheaper than T01, by price: T03 then T02; LOWEST_RANGE is T03', () => {
    const r = run({ changeType: 'CHEAPER' });
    assert.equal(r.outcome, 'RANKED');
    assert.deepEqual(r.constraints, ['LOWER_COST'], 'CHEAPER implies LOWER_COST');
    // T04 (12000) is dearer and T01 is the current pick, so both are out. T02 is no longer the cheapest: no LOWEST_RANGE.
    assert.deepEqual(ranked(r), ['stay_ccu_T03:KITCHEN+LANGUAGE_MATCH+LOWEST_RANGE', 'stay_ccu_T02:ACCESSIBLE+LANGUAGE_MATCH']);
  });

  test('DIFFERENT_PROVIDER with no constraint: the option\'s own order (distance to T01) without the current pick', () => {
    assert.deepEqual(ranked(run({ slot: 'STAY_PRE' })), ['stay_ccu_T04:NEAR_HOSPITAL+KITCHEN+LANGUAGE_MATCH', 'stay_ccu_T02:ACCESSIBLE+LANGUAGE_MATCH', 'stay_ccu_T03:KITCHEN+LANGUAGE_MATCH+LOWEST_RANGE']);
  });

  test('the LOWEST_COST option ranks by price even without LOWER_COST (option C, current T03)', () => {
    assert.deepEqual(ranked(run({ optionSetId: 'opt_C', currentPick: 'stay_ccu_T03' })), ['stay_ccu_T02:ACCESSIBLE+LANGUAGE_MATCH+LOWEST_RANGE', 'stay_ccu_T01:ACCESSIBLE+LANGUAGE_MATCH', 'stay_ccu_T04:KITCHEN+LANGUAGE_MATCH']);
  });

  test('filters: KITCHEN, NEAR_HOSPITAL, HALAL_FRIENDLY; a stay constraint the stay meets is PATIENT_PREFERENCE; one candidate is not ONLY_VERIFIED_OPTION', () => {
    assert.deepEqual(ranked(run({ constraints: ['KITCHEN'] })), ['stay_ccu_T04:NEAR_HOSPITAL+KITCHEN+LANGUAGE_MATCH+PATIENT_PREFERENCE', 'stay_ccu_T03:KITCHEN+LANGUAGE_MATCH+LOWEST_RANGE+PATIENT_PREFERENCE']);
    assert.deepEqual(ranked(run({ constraints: ['NEAR_HOSPITAL'] })), ['stay_ccu_T04:NEAR_HOSPITAL+KITCHEN+LANGUAGE_MATCH+PATIENT_PREFERENCE']);
    assert.deepEqual(ranked(run({ constraints: ['HALAL_FRIENDLY', 'LOWER_COST'] })), ['stay_ccu_T02:ACCESSIBLE+LANGUAGE_MATCH+PATIENT_PREFERENCE'], 'halal and cheaper than T01: T02 only (T03 is not halal)');
  });

  test('ACCESSIBILITY implies ACCESSIBLE: another accessible stay (T02); the request\'s own stay preferences still count', () => {
    const r = run({ changeType: 'ACCESSIBILITY', stayPreferences: ['NEAR_HOSPITAL'] });
    assert.deepEqual(r.constraints, ['ACCESSIBLE']);
    assert.deepEqual(ranked(r), ['stay_ccu_T02:ACCESSIBLE+LANGUAGE_MATCH+PATIENT_PREFERENCE']);
  });

  test('nothing fits a preference: NO_ALTERNATIVE (option C\'s T03 is already the cheapest stay)', () => {
    assert.equal(run({ optionSetId: 'opt_C', currentPick: 'stay_ccu_T03', changeType: 'CHEAPER' }).outcome, 'NO_ALTERNATIVE');
  });

  test('a need nobody meets is NEED_UNMET (flag, stay notice); a need only the current pick meets is NO_ALTERNATIVE', () => {
    const noAccessible = clone(CS) as CandidateSet;
    for (const s of noAccessible.stays) s.accessibility.accessible_room = false;
    const r = run({ candidateSet: noAccessible, changeType: 'ACCESSIBILITY' });
    assert.deepEqual(r, { outcome: 'NEED_UNMET', slot: 'STAY_RECOVERY', constraints: ['ACCESSIBLE'], item_flag: 'NEEDS_COORDINATOR', notice: 'MISSING_DATA_NO_ACCESSIBLE_STAY' });
    const onlyCurrent = clone(CS) as CandidateSet;
    for (const s of onlyCurrent.stays) if (s.id !== 'stay_ccu_T01') s.accessibility.accessible_room = false;
    assert.equal(run({ candidateSet: onlyCurrent, changeType: 'ACCESSIBILITY' }).outcome, 'NO_ALTERNATIVE', 'the plan already meets the need');
  });

  test('D10 always applies: for a wheelchair traveller only accessible stays are in the pool', () => {
    const os = clone(OS) as OptionSets;
    os.travellers.mobility = ['WHEELCHAIR'];
    assert.deepEqual(ranked(run({ optionSets: os, changeType: 'CHEAPER' })), ['stay_ccu_T02:ACCESSIBLE+LANGUAGE_MATCH'], 'T03 is cheaper but has steps');
  });
});

describe('rerankSlot: cabs, refusals, purity', () => {
  test('cabs: ACCESSIBILITY → the wheelchair cab; CHEAPER from the cheapest cab → NO_ALTERNATIVE; WHEELCHAIR_VEHICLE from it → NO_ALTERNATIVE', () => {
    assert.deepEqual(ranked(run({ slot: 'TRANSFER', currentPick: 'cab_ccu_T01', changeType: 'ACCESSIBILITY' })), ['cab_ccu_T02:ACCESSIBLE']);
    assert.equal(run({ slot: 'TRANSFER', currentPick: 'cab_ccu_T01', changeType: 'CHEAPER' }).outcome, 'NO_ALTERNATIVE');
    assert.equal(run({ slot: 'TRANSFER', currentPick: 'cab_ccu_T02', constraints: ['WHEELCHAIR_VEHICLE'] }).outcome, 'NO_ALTERNATIVE');
    const noWheelchair = clone(CS) as CandidateSet;
    for (const c of noWheelchair.transfer_operators) c.wheelchair_vehicle = false;
    assert.deepEqual(run({ candidateSet: noWheelchair, slot: 'TRANSFER', currentPick: 'cab_ccu_T01', changeType: 'ACCESSIBILITY' }), { outcome: 'NEED_UNMET', slot: 'TRANSFER', constraints: ['ACCESSIBLE'], item_flag: 'NEEDS_COORDINATOR', notice: null });
  });

  test('refusals, in order: HOSPITAL, a slot the option does not plan, a locked slot, a constraint that does not apply', () => {
    const reason = (over: Partial<RerankInput>) => {
      const r = run(over);
      return r.outcome === 'REFUSED' ? r.reason : r.outcome;
    };
    assert.equal(reason({ slot: 'HOSPITAL' }), 'NOT_REGENERABLE');
    assert.equal(reason({ slot: 'INTERPRETER' }), 'NOT_IN_OPTION', 'E01 needs no interpreter');
    assert.equal(reason({ slot: 'CARE_NURSING' }), 'NOT_IN_OPTION');
    assert.equal(reason({ slot: 'EQUIPMENT' }), 'NOT_IN_OPTION');
    assert.equal(reason({ locked: true }), 'SLOT_LOCKED');
    assert.equal(reason({ constraints: ['WHEELCHAIR_VEHICLE'] }), 'CONSTRAINT_NOT_APPLICABLE');
    assert.equal(reason({ slot: 'TRANSFER', currentPick: 'cab_ccu_T01', constraints: ['KITCHEN'] }), 'CONSTRAINT_NOT_APPLICABLE');
    assert.equal(reason({ optionSetId: 'opt_Z' }), 'NOT_IN_OPTION');
  });

  test('pure and deterministic: frozen inputs, the same answer twice; effective constraints are unique and in enum order', () => {
    const input: RerankInput = { candidateSet: CS, optionSets: OS, optionSetId: 'opt_B', slot: 'STAY_PRE', changeType: 'CHEAPER', constraints: ['HALAL_FRIENDLY', 'LOWER_COST'], currentPick: 'stay_ccu_T02', locked: false };
    assert.deepEqual(rerankSlot(deepFreeze(input)), rerankSlot(input));
    assert.deepEqual(effectiveConstraints('ACCESSIBILITY', ['LOWER_COST', 'ACCESSIBLE', 'KITCHEN']), ['LOWER_COST', 'KITCHEN', 'ACCESSIBLE']);
  });
});

describe('rerankSlot: interpreter and home physio (Kenya, Swahili speaker, Complete; eval fixture)', { skip: EVALS_SKIP }, () => {
  test('INTERPRETER and CARE_PHYSIO take LOWER_COST only; any other constraint does not apply', () => {
    const scenario = readEval('scenarios/E32.json') as { request: PlanRequest };
    const request = clone(scenario.request);
    request.preferences = { ...request.preferences, package: 'COMPLETE' };
    const cs = readEval('fixtures/cs_bom_tkr_ke_base.json') as CandidateSet;
    const os = generateOptionSets({ request, candidateSet: cs, optionSetsId: 'os_rerank_test' }).optionSets;
    for (const slot of ['INTERPRETER', 'CARE_PHYSIO'] as const) {
      const s = os.option_sets[0]!.slots.find((x) => x.slot === slot)!;
      const current = s.candidates[0]!.candidate_id;
      const base: RerankInput = { candidateSet: cs, optionSets: os, optionSetId: 'opt_A', slot, changeType: 'DIFFERENT_PROVIDER', constraints: [], currentPick: current, locked: false };
      const r = rerankSlot(base);
      assert.ok(r.outcome === 'RANKED' || r.outcome === 'NO_ALTERNATIVE', `${slot}: ${r.outcome}`);
      if (r.outcome === 'RANKED') assert.ok(r.candidates.every((c) => c.candidate_id !== current), `${slot}: the current pick is left out`);
      const k = rerankSlot({ ...base, constraints: ['KITCHEN'] });
      assert.equal(k.outcome === 'REFUSED' && k.reason, 'CONSTRAINT_NOT_APPLICABLE');
      const a = rerankSlot({ ...base, changeType: 'ACCESSIBILITY' });
      assert.equal(a.outcome === 'REFUSED' && a.reason, 'CONSTRAINT_NOT_APPLICABLE', `${slot}: ACCESSIBILITY does not apply`);
    }
  });
});
