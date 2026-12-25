// Rule functions beyond the 76 vectors (WP-03): closed fact lists equal to the schema,
// config defaults equal to the vectors file, typed-fact errors, the user-edit column for
// every rule, and the decision-table branches no vector reaches. Inputs here are built
// from a vector of the same rule (looked up by ID) with one fact changed, so the vector
// file stays the single source of the base cases.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { RuleTestVectors, RuleTestVectorsVector } from '../contracts/types/rule-test-vectors.ts';
import { clone, readContract } from '../test-support/contracts.ts';
import { FACT_KEYS, RuleFactsError } from './facts-check.ts';
import { d10, d12, d13, d14, d15, d16, d17, d18, d19, d2, d20, d3, d5, d6, d9, RULES, visaAttendantLimitAssumption } from './rules.ts';
import { DEFAULT_RULES_CONFIG, RULE_IDS, RULES_VERSION, type RuleFacts, type RuleId } from './types.ts';

const file = readContract('rules/rule-test-vectors.json') as RuleTestVectors;
const schema = readContract('schemas/RuleTestVectors.v1.json') as {
  properties: { vectors: { items: { allOf: { if: { properties: { rule: { const: string } } }; then: { properties: { input: { required: string[]; properties: Record<string, unknown> } } } }[] } } };
};

/** The input facts of a vector, deep-copied, with `changes` applied. */
function factsOf<R extends RuleId>(id: string, changes: Record<string, unknown> = {}): RuleFacts[R] {
  const v = file.vectors.find((x: RuleTestVectorsVector) => x.id === id);
  if (v === undefined) throw new Error(`no vector ${id}`);
  return { ...clone(v.input as Record<string, unknown>), ...changes } as RuleFacts[R];
}

describe('rule set and config', () => {
  test('20 rules in decision-table order', () => {
    assert.deepEqual(Object.keys(RULES), [...RULE_IDS]);
    assert.equal(RULE_IDS.length, 20);
  });

  test('DEFAULT_RULES_CONFIG equals the vectors file config_defaults', () => {
    assert.deepEqual({ ...DEFAULT_RULES_CONFIG }, file.config_defaults);
  });

  test('RULES_VERSION equals the vectors file rules_version (RenderedPlan generated_by.rules_version)', () => {
    assert.equal(RULES_VERSION, file.rules_version);
  });

  test('FACT_KEYS equals the schema closed list of every rule (required and optional)', () => {
    const allOf = schema.properties.vectors.items.allOf;
    assert.equal(allOf.length, 20);
    for (const branch of allOf) {
      const rule = branch.if.properties.rule.const as RuleId;
      const input = branch.then.properties.input;
      const required = [...input.required].sort();
      const optional = Object.keys(input.properties).filter((k) => !input.required.includes(k)).sort();
      assert.deepEqual([...FACT_KEYS[rule].required].sort(), required, `${rule} required`);
      assert.deepEqual([...FACT_KEYS[rule].optional].sort(), optional, `${rule} optional`);
    }
  });
});

describe('fact errors throw (a bad fact never becomes a PASS)', () => {
  test('unknown, missing and non-object facts', () => {
    assert.throws(() => RULES.D1(factsOf('D1-P1', { arrival_dat: '2027-07-15' })), /D1: unknown fact\(s\) arrival_dat/);
    const missing = factsOf<'D1'>('D1-P1') as Record<string, unknown>;
    delete missing.first_appointment_date;
    assert.throws(() => RULES.D1(missing as RuleFacts['D1']), /D1: missing fact\(s\) first_appointment_date/);
    assert.throws(() => RULES.D7(null as unknown as RuleFacts['D7']), /D7: facts must be an object/);
    assert.throws(() => RULES.D7([] as unknown as RuleFacts['D7']), RuleFactsError);
  });

  test('wrong value types and malformed dates', () => {
    assert.throws(() => RULES.D1(factsOf('D1-P1', { arrival_date: '2027-7-15' })), /arrival_date must be an ISO date/);
    assert.throws(() => RULES.D1(factsOf('D1-P1', { arrival_date: 20270715 })), /arrival_date must be an ISO date or null/);
    assert.throws(() => RULES.D1(factsOf('D1-P1', { arrival_buffer_days: 1.5 })), /non-negative integer/);
    assert.throws(() => RULES.D2(factsOf('D2-P1', { attendant_stay_in_hospital: 'yes' })), /true or false/);
    assert.throws(() => RULES.D2(factsOf('D2-P1', { stays: {} })), /stays must be an array/);
    assert.throws(() => RULES.D2(factsOf('D2-P1', { stays: [7] })), /stays\[0\] must be an object/);
    assert.throws(() => RULES.D2(factsOf('D2-P1', { inpatient: { from: '2027-07-21', to: '2027-07-17' } })), /inpatient ends before it starts/);
    assert.throws(() => RULES.D2(factsOf('D2-P1', { departure_date: '2027-07-14' })), /departure_date is before arrival_date/);
    assert.throws(() => RULES.D3(factsOf('D3-P1', { return_flags: [1] })), /array of strings/);
    assert.throws(() => RULES.D4(factsOf('D4-P1', { route: 'E_TOURIST' })), /route must be one of/);
    assert.throws(() => RULES.D4(factsOf('D4-P1', { as_of: null })), /as_of must be an ISO date/);
    assert.throws(() => RULES.D6(factsOf('D6-P1', { pickup_airport: 7 })), /string or null/);
    assert.throws(() => RULES.D7(factsOf('D7-P1', { followups: [{ date_confidence: 'SOON', source_kind: 'NONE' }] })), /date_confidence must be one of/);
    assert.throws(() => RULES.D10(factsOf('D10-P1', { mobility: ['CRUTCHES'] })), /mobility must be one of/);
    assert.throws(() => RULES.D19(factsOf('D19-P1', { origin_wave: 'W9' })), /origin_wave must be one of/);
  });

  test('an unknown context throws', () => {
    for (const rule of RULE_IDS) {
      const vector = file.vectors.find((v) => v.rule === rule);
      assert.ok(vector);
      const fn = RULES[rule] as (f: unknown, c: unknown) => unknown;
      assert.throws(() => fn(clone(vector.input), 'COORDINATOR'), /context must be AI_DRAFT or USER_EDIT/, rule);
    }
  });
});

describe('user-edit column (decision table column 6)', () => {
  test('every FAIL vector run under the other context: only D1, D2, D4, D5, D11, D12, D14 soften BLOCK to WARN', () => {
    const softening = new Set(['D1', 'D2', 'D4', 'D5', 'D11', 'D12', 'D14']);
    for (const v of file.vectors.filter((x) => x.kind === 'FAIL')) {
      const fn = RULES[v.rule as RuleId] as (f: unknown, c: string) => { outcome: string; codes: string[] };
      const draft = fn(clone(v.input), 'AI_DRAFT');
      const edit = fn(clone(v.input), 'USER_EDIT');
      if (draft.outcome === 'BLOCK' && softening.has(v.rule)) assert.equal(edit.outcome, 'WARN', v.id);
      else assert.equal(edit.outcome, draft.outcome, v.id);
    }
  });

  test('user-edit codes add CONFLICT for D1, D2 and D11 only', () => {
    assert.deepEqual(RULES.D2(factsOf('D2-F1'), 'USER_EDIT'), { outcome: 'WARN', codes: ['NIGHT_GAP', 'CONFLICT'] });
    assert.deepEqual(RULES.D4(factsOf('D4-F2'), 'USER_EDIT'), { outcome: 'WARN', codes: ['VISA_TIMING_AT_RISK'] });
    assert.deepEqual(RULES.D5(factsOf('D5-F1'), 'USER_EDIT'), { outcome: 'WARN', codes: ['INTERPRETER_HOURS_SHORT'] });
    assert.deepEqual(RULES.D12(factsOf('D12-F2'), 'USER_EDIT'), { outcome: 'WARN', codes: ['RETURN_FARE_NOT_FLEXIBLE'] });
    assert.deepEqual(RULES.D14(factsOf('D14-F2'), 'USER_EDIT'), { outcome: 'WARN', codes: ['VISA_LEAD_NOT_MET'] });
  });
});

describe('decision-table branches no vector reaches', () => {
  test('D1 and D11: a missing date is NOT_APPLICABLE; the config buffer applies when the fact is absent', () => {
    assert.equal(RULES.D1(factsOf('D1-P1', { first_appointment_date: null })).outcome, 'NOT_APPLICABLE');
    const noBuffer = factsOf<'D1'>('D1-F1') as Record<string, unknown>;
    delete noBuffer.arrival_buffer_days;
    assert.equal(RULES.D1(noBuffer as RuleFacts['D1'], 'AI_DRAFT', { ...DEFAULT_RULES_CONFIG, arrival_buffer_days: 0 }).outcome, 'PASS');
    assert.equal(RULES.D11(factsOf('D11-P1', { first_appointment_date: null })).outcome, 'NOT_APPLICABLE');
  });

  test('D2: attendant covered by a stay; no attendant; nothing to cover; missing dates', () => {
    assert.equal(d2(factsOf('D2-F1', { attendants: 0 })).outcome, 'PASS');
    assert.equal(d2(factsOf('D2-F1', { stays: [{ from: '2027-07-15', to: '2027-08-01' }] })).outcome, 'PASS');
    assert.equal(d2(factsOf('D2-P1', { inpatient: null })).outcome, 'BLOCK');
    assert.equal(d2(factsOf('D2-P1', { departure_date: '2027-07-15' })).outcome, 'PASS');
    assert.equal(d2(factsOf('D2-P1', { departure_date: null })).outcome, 'NOT_APPLICABLE');
  });

  test('D3: both dates known and no fixed date is FLAG; a dateless return without UNSCHEDULED BLOCKs', () => {
    assert.deepEqual(d3(factsOf('D3-P1', { return_fixed_date: null })), { outcome: 'FLAG', codes: ['RETURN_UNSCHEDULED', 'UNSCHEDULED'] });
    assert.deepEqual(d3(factsOf('D3-F1', { return_flags: [] })), { outcome: 'BLOCK', codes: ['RETURN_UNSCHEDULED'] });
    assert.equal(d3(factsOf('D3-P1', { return_fixed_date: '2027-08-02' })).outcome, 'PASS');
    assert.equal(d3(factsOf('D3-P1'), 'USER_EDIT').outcome, 'PASS');
  });

  test('D4: arrivals beyond apply_max_days, no arrival, no route', () => {
    // 1 Dec is 153 days after as_of: decision = (1 Dec - 120) + 4 + 7 = 13 Aug < 1 Dec
    assert.equal(RULES.D4(factsOf('D4-P1', { arrival_date: '2027-12-01' })).outcome, 'PASS');
    assert.equal(RULES.D4(factsOf('D4-P1', { arrival_date: null })).outcome, 'NOT_APPLICABLE');
    assert.equal(RULES.D4(factsOf('D4-P1', { route: null })).outcome, 'NOT_APPLICABLE');
    assert.equal(RULES.D4(factsOf('D4-P1', { route: 'NOT_SUPPORTED' })).outcome, 'NOT_APPLICABLE');
  });

  test('D5: no item while an interpreter is available BLOCKs; config hours per visit; unknown visits', () => {
    assert.deepEqual(d5(factsOf('D5-F2', { interpreter_available: true })), { outcome: 'BLOCK', codes: ['INTERPRETER_MISSING'] });
    assert.deepEqual(d5(factsOf('D5-F2', { interpreter_available: true }), 'USER_EDIT'), { outcome: 'WARN', codes: ['INTERPRETER_MISSING'] });
    assert.equal(d5(factsOf('D5-F2'), 'USER_EDIT').outcome, 'FLAG');
    assert.equal(d5({ interpreter_needed: true }).outcome, 'FLAG');
    const noRate = factsOf<'D5'>('D5-P2') as Record<string, unknown>;
    delete noRate.hours_per_visit;
    assert.equal(d5(noRate as RuleFacts['D5'], 'AI_DRAFT', { ...DEFAULT_RULES_CONFIG, interpreter_hours_per_visit: 4 }).outcome, 'BLOCK');
    assert.equal(d5(factsOf('D5-F1', { visits_low: null })).outcome, 'PASS');
  });

  test('D6: airport mismatch, no flight, booked pickup without details', () => {
    assert.deepEqual(d6(factsOf('D6-P1', { flight_arrival_airport: 'BOM' })), { outcome: 'BLOCK', codes: ['PICKUP_MISMATCH'] });
    assert.deepEqual(d6(factsOf('D6-F1', { flight_arrival_date: null })), { outcome: 'BLOCK', codes: ['PICKUP_MISMATCH'] });
    assert.deepEqual(d6(factsOf('D6-F1', { pickup_status: 'RESERVED' })), { outcome: 'BLOCK', codes: ['FLIGHT_DETAILS_FOR_PICKUP'] });
    assert.equal(d6(factsOf('D6-F1', { pickup_airport: null })).outcome, 'FLAG');
    assert.equal(d6({ pickup_date: null }).outcome, 'NOT_APPLICABLE');
  });

  test('D9: a tourism item with clearance passes', () => {
    assert.equal(d9(factsOf('D9-F1', { clinician_clearance: true })).outcome, 'PASS');
  });

  test('D10: walking aid needs step-free only; a failing cab; both conditions keep both codes', () => {
    const walker = { mobility: ['WALKING_AID'], chosen_stays: [{ id: 's', step_free: true, accessible_room: false }], chosen_transfers: [{ id: 'c', wheelchair_vehicle: false }] };
    assert.equal(d10(walker as RuleFacts['D10']).outcome, 'PASS');
    assert.equal(d10({ ...walker, accessible_transfer_available: false } as RuleFacts['D10']).outcome, 'PASS');
    assert.deepEqual(d10(factsOf('D10-P2', { chosen_transfers: [{ id: 'c', wheelchair_vehicle: false }] })), { outcome: 'BLOCK', codes: ['ACCESSIBILITY_NOT_MET'] });
    assert.deepEqual(d10(factsOf('D10-F1', { accessible_transfer_available: false })), {
      outcome: 'BLOCK',
      codes: ['ACCESSIBILITY_NOT_MET', 'ACCESSIBLE_OPTION_MISSING', 'NEEDS_COORDINATOR'],
    });
    assert.equal(d10(factsOf('D10-F2'), 'USER_EDIT').outcome, 'FLAG');
  });

  test('D12: booked flexible return flagged UNSCHEDULED passes; inactive statuses and no return are NOT_APPLICABLE', () => {
    assert.equal(d12(factsOf('D12-F1', { return_fare_type: 'FLEXIBLE' })).outcome, 'PASS');
    assert.equal(d12(factsOf('D12-F1', { return_fare_type: 'FLEXIBLE', return_flags: [] })).outcome, 'BLOCK');
    assert.equal(d12(factsOf('D12-F1'), 'USER_EDIT').outcome, 'WARN');
    assert.equal(d12(factsOf('D12-F2', { return_status: 'QUOTED' })).outcome, 'BLOCK');
    assert.equal(d12(factsOf('D12-F2', { return_status: 'USER_BOOKED_EXTERNALLY' })).outcome, 'NOT_APPLICABLE');
    assert.equal(d12(factsOf('D12-F2', { return_status: null, return_fare_type: null })).outcome, 'NOT_APPLICABLE');
  });

  test('D13: no flight legs to carry the task is NOT_APPLICABLE', () => {
    assert.equal(d13(factsOf('D13-F1', { flights: [] })).outcome, 'NOT_APPLICABLE');
    assert.equal(d13(factsOf('D13-F1', { flights: [{ leg: 'OUTBOUND', required_confirmations: [] }] })).outcome, 'NOT_APPLICABLE');
  });

  test('D14: unsupported or missing route FLAGs; EXACT timing; lead not met and dates pushed together', () => {
    const unknown = { outcome: 'FLAG', codes: ['VISA_ROUTE_UNKNOWN', 'NEEDS_COORDINATOR', 'MISSING_DATA_VISA_ROUTE'] };
    assert.deepEqual(d14(factsOf('D14-F3', { route: 'NOT_SUPPORTED' })), unknown);
    assert.deepEqual(d14(factsOf('D14-F3', { route: null })), unknown);
    assert.deepEqual(d14(factsOf('D14-P2', { timing_mode: 'EXACT', timing_from: '2027-07-10' })), { outcome: 'WARN', codes: ['VISA_LEAD_PUSHES_DATES'] });
    assert.equal(d14(factsOf('D14-P2', { timing_mode: 'EXACT', timing_from: '2027-07-14' })).outcome, 'PASS');
    assert.deepEqual(d14(factsOf('D14-F1', { arrival_date: '2027-07-08' })), { outcome: 'BLOCK', codes: ['VISA_LEAD_NOT_MET', 'VISA_LEAD_PUSHES_DATES'] });
    assert.deepEqual(d14(factsOf('D14-F1', { arrival_date: '2027-07-08' }), 'USER_EDIT'), { outcome: 'WARN', codes: ['VISA_LEAD_NOT_MET', 'VISA_LEAD_PUSHES_DATES'] });
    assert.equal(d14({ as_of: '2027-07-01', route: 'E_MEDICAL', processing_buffer_days: 7 }).outcome, 'PASS');
  });

  test('D15: requested over the limit with fewer planned than the limit, and planned below requested, BLOCK', () => {
    assert.equal(d15(factsOf('D15-F1', { attendants_planned: 1 })).outcome, 'BLOCK');
    assert.equal(d15(factsOf('D15-P1', { attendants_planned: 0 })).outcome, 'BLOCK');
    assert.equal(d15(factsOf('D15-P2'), 'AI_DRAFT', { ...DEFAULT_RULES_CONFIG, attendant_limit_default: 0 }).outcome, 'PASS', 'the default fact in the input wins over config');
    const noDefault = factsOf<'D15'>('D15-P2') as Record<string, unknown>;
    delete noDefault.attendant_limit_default;
    assert.equal(d15(noDefault as RuleFacts['D15'], 'AI_DRAFT', { ...DEFAULT_RULES_CONFIG, attendant_limit_default: 0 }).outcome, 'BLOCK');
  });

  test('D15 assumption VISA_ATTENDANT_LIMIT (C-22): default applied, or more requested than the limit', () => {
    assert.equal(visaAttendantLimitAssumption(factsOf('D15-P2')), true, 'default applied, not binding');
    assert.equal(visaAttendantLimitAssumption(factsOf('D15-F3')), true, 'default applied and binding');
    assert.equal(visaAttendantLimitAssumption(factsOf('D15-F1')), true, 'rule limit exceeded');
    assert.equal(visaAttendantLimitAssumption(factsOf('D15-P1')), false, 'rule limit, not exceeded');
    assert.equal(visaAttendantLimitAssumption(factsOf('D15-P3')), false, 'no visa needed');
  });

  test('D16: a missing date is NOT_APPLICABLE; config threshold applies when the fact is absent', () => {
    assert.equal(d16(factsOf('D16-P1', { departure_latest_date: null })).outcome, 'NOT_APPLICABLE');
    assert.equal(d16({ arrival_date: '2027-07-15', departure_latest_date: '2027-08-07' }, 'AI_DRAFT', { ...DEFAULT_RULES_CONFIG, frro_threshold_days: 20 }).outcome, 'BLOCK');
  });

  test('D17: a confirmed care item without a plan line BLOCKs', () => {
    assert.deepEqual(d17(factsOf('D17-P2', { care_items: [{ flags: [], status: 'CONFIRMED', plan_line_ref: null }] })), { outcome: 'BLOCK', codes: ['CARE_NOT_FROM_DISCHARGE_PLAN'] });
    assert.equal(d17(factsOf('D17-F1', { care_items: [{ flags: ['TO_BE_CONFIRMED_BY_HOSPITAL'], status: 'REQUESTED', plan_line_ref: null }] })).outcome, 'BLOCK');
  });

  test('D18: active preferred hub wins; an inactive preference falls back; a hub where none is expected BLOCKs', () => {
    assert.equal(d18(factsOf('D18-F1', { preferred_hub: 'BOM' })).outcome, 'PASS');
    assert.equal(d18(factsOf('D18-P1', { preferred_hub: 'DEL' })).outcome, 'PASS');
    assert.deepEqual(d18(factsOf('D18-F2', { plan_hub: 'BOM' })), { outcome: 'BLOCK', codes: ['HUB_MISMATCH'] });
  });

  test('D19: residence alone on hold BLOCKs, whatever plan_produced says', () => {
    assert.equal(d19(factsOf('D19-P1', { origin_wave: 'HOLD' })).outcome, 'BLOCK');
    assert.equal(d19({ origin_wave: 'HOLD', nationality_wave: 'W1' }).outcome, 'BLOCK');
  });

  test('D20: a booking fee or a flight-inclusive package BLOCKs; no flights is still FLAG', () => {
    assert.equal(d20(factsOf('D20-F1', { flights: [{ pay_to: 'USER_ARRANGED', booking_fee_minor: 1500 }] })).outcome, 'BLOCK');
    assert.equal(d20(factsOf('D20-F1', { package_includes_flights: true })).outcome, 'BLOCK');
    assert.equal(d20({ wave4_no_flight_packages: true }).outcome, 'FLAG');
  });

  test('results are fresh objects: changing one never changes the next', () => {
    const a = RULES.D20(factsOf('D20-F1'));
    a.codes.push('CONFLICT');
    assert.deepEqual(RULES.D20(factsOf('D20-F1')).codes, ['WAVE4_FLIGHTS_SELF_BOOKED', 'WAVE4_BOOK_OWN_FLIGHTS']);
  });
});
