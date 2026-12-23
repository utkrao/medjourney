// runRules and buildOptionRuleFacts on the contract's E01 (WP-03): the facts built from
// OptionSets.E01 + CandidateSet.E01 + PlanRequest.E01 reproduce the vectors that quote
// E01, every option gives the outcomes of E01 worked example §9 ("Options B and C give
// the same outcomes. No rule BLOCKs."), and the two MOVE_ITEM_DATE examples of README
// §7.1 give their user-edit WARNs.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { CandidateSet } from '../contracts/types/candidate-set.ts';
import type { OptionSets, OptionSetsOptionSet } from '../contracts/types/option-sets.ts';
import type { PlanRequest } from '../contracts/types/plan-request.ts';
import type { RuleTestVectors } from '../contracts/types/rule-test-vectors.ts';
import { addDays } from '../dates/dates.ts';
import { clone, readContract } from '../test-support/contracts.ts';
import { buildOptionRuleFacts, type OptionFactsInput } from './facts.ts';
import { combineResults, runRules, type OptionRuleFacts, type RuleFactSet } from './run.ts';
import type { RuleId, RuleResult } from './types.ts';

const optionSets = readContract('examples/OptionSets.E01.json') as OptionSets;
const candidateSet = readContract('examples/CandidateSet.E01.json') as CandidateSet;
const request = readContract('examples/PlanRequest.E01.json') as PlanRequest;
const vectors = (readContract('rules/rule-test-vectors.json') as RuleTestVectors).vectors;
const ACTIVE_HUBS = ['CCU', 'BOM'] as const; // D2 launch hubs (DECISIONS D2)

function option(id: string): OptionSetsOptionSet {
  const found = optionSets.option_sets.find((o) => o.option_set_id === id);
  assert.ok(found, id);
  return clone(found);
}

function input(opt: OptionSetsOptionSet, extra: Partial<OptionFactsInput> = {}): OptionFactsInput {
  return { optionSets: clone(optionSets), option: opt, candidateSet: clone(candidateSet), request: clone(request), activeHubs: ACTIVE_HUBS, ...extra };
}

function vectorInput(id: string): unknown {
  const v = vectors.find((x) => x.id === id);
  assert.ok(v, id);
  return v.input;
}

/** E01 worked example §9 (contracts v1.3), the same for options A, B and C. */
const E01_SECTION_9: Record<RuleId, RuleResult> = {
  D1: { outcome: 'PASS', codes: [] },
  D2: { outcome: 'PASS', codes: [] },
  D3: { outcome: 'FLAG', codes: ['RETURN_UNSCHEDULED', 'UNSCHEDULED'] },
  D4: { outcome: 'PASS', codes: [] },
  D5: { outcome: 'NOT_APPLICABLE', codes: [] },
  D6: { outcome: 'FLAG', codes: ['FLIGHT_DETAILS_FOR_PICKUP'] },
  D7: { outcome: 'NOT_APPLICABLE', codes: [] },
  D8: { outcome: 'NOT_APPLICABLE', codes: [] },
  D9: { outcome: 'NOT_APPLICABLE', codes: [] },
  D10: { outcome: 'NOT_APPLICABLE', codes: [] },
  D11: { outcome: 'PASS', codes: [] },
  D12: { outcome: 'PASS', codes: [] },
  D13: { outcome: 'FLAG', codes: ['AIRLINE_ASSISTANCE_MEDIF'] },
  D14: { outcome: 'PASS', codes: [] },
  D15: { outcome: 'PASS', codes: [] },
  D16: { outcome: 'PASS', codes: [] },
  D17: { outcome: 'NOT_APPLICABLE', codes: [] },
  D18: { outcome: 'PASS', codes: [] },
  D19: { outcome: 'NOT_APPLICABLE', codes: [] },
  D20: { outcome: 'NOT_APPLICABLE', codes: [] },
};

describe('buildOptionRuleFacts on E01 reproduces the vectors that quote E01', () => {
  const a = buildOptionRuleFacts(input(option('opt_A')));
  const b = buildOptionRuleFacts(input(option('opt_B')));

  test('D1-P1, D11-P1, D19-P1: option A', () => {
    assert.deepEqual(a.low.D1, vectorInput('D1-P1'));
    assert.deepEqual(a.low.D11, vectorInput('D11-P1'));
    assert.deepEqual(a.low.D19, vectorInput('D19-P1'));
  });

  test('D13-F1 (E01): same legs and trigger; the vector lists a subset of each leg\'s confirmations', () => {
    const v = vectorInput('D13-F1') as typeof a.low.D13;
    assert.equal(a.low.D13.post_op_return, v.post_op_return);
    assert.deepEqual(a.low.D13.mobility, v.mobility);
    assert.deepEqual(a.low.D13.flights.map((f) => f.leg), v.flights.map((f) => f.leg));
    v.flights.forEach((f, i) => {
      for (const c of f.required_confirmations) assert.ok(a.low.D13.flights[i]?.required_confirmations.includes(c), `${f.leg} ${c}`);
    });
  });

  test('D2-P1 ("E01 option A low case") and D14-P1: option A, low scenario', () => {
    assert.deepEqual(a.low.D2, vectorInput('D2-P1'));
    assert.deepEqual(a.low.D14, vectorInput('D14-P1'));
  });

  test('D4-P1 ("E01 option B: decision expected 12 Jul, arrival 13 Jul")', () => {
    assert.deepEqual(b.low.D4, vectorInput('D4-P1'));
  });

  test('D16-P1 ("E01 stay of about three weeks") and D18-P1 (BD -> CCU)', () => {
    const d16 = vectorInput('D16-P1') as { arrival_date: string; departure_latest_date: string };
    assert.equal(a.low.D16.arrival_date, d16.arrival_date);
    assert.equal(a.low.D16.departure_latest_date, d16.departure_latest_date);
    assert.deepEqual(a.low.D18, vectorInput('D18-P1'));
  });

  test('high scenario: option A stays 15->18 Jul and 23 Jul->7 Aug, inpatient 18->23 Jul (worked example §9)', () => {
    assert.deepEqual(a.high.D2.stays, [{ from: '2027-07-15', to: '2027-07-18' }, { from: '2027-07-23', to: '2027-08-07' }]);
    assert.deepEqual(a.high.D2.inpatient, { from: '2027-07-18', to: '2027-07-23' });
    assert.equal(a.high.D2.departure_date, '2027-08-07');
  });
});

describe('runRules on E01 (worked example §9)', () => {
  for (const id of ['opt_A', 'opt_B', 'opt_C']) {
    test(`${id}: every rule as in §9, low and high; no BLOCK`, () => {
      const run = runRules(buildOptionRuleFacts(input(option(id))));
      assert.equal(run.results.length, 20);
      for (const r of run.results) {
        assert.deepEqual({ outcome: r.outcome, codes: r.codes }, E01_SECTION_9[r.rule], `${id} ${r.rule}`);
        assert.deepEqual(r.low, r.high, `${id} ${r.rule}: low and high agree on E01`);
      }
      assert.deepEqual(run.blocked, []);
      assert.deepEqual(run.assumptions, [], 'visa rule limit 2, 1 attendant: no VISA_ATTENDANT_LIMIT');
    });
  }
});

describe('MOVE_ITEM_DATE examples on option A (README §7.1), context USER_EDIT', () => {
  /** Moves flight_out by `days`, and the anchored dates one level (stay_pre start, transfer start), as §7.1 states. */
  function moveFlightOut(days: number): OptionSetsOptionSet {
    const opt = option('opt_A');
    for (const it of opt.items) {
      const d = it.dates;
      if (it.item_key === 'flight_out') {
        for (const k of ['start', 'start_latest', 'end', 'end_latest'] as const) d[k] = addDays(d[k] as string, days);
      }
      if (it.item_key === 'stay_pre' || it.item_key === 'transfer') {
        d.start = addDays(d.start as string, days);
        d.start_latest = addDays(d.start_latest as string, days);
      }
    }
    return opt;
  }
  const outcomes = (facts: OptionRuleFacts) => Object.fromEntries(runRules(facts, 'USER_EDIT').results.map((r) => [r.rule, { outcome: r.outcome, codes: r.codes }]));

  test('offset_days 1: arrival on the first-appointment day -> D1 and D11 WARN + CONFLICT; nothing BLOCKs', () => {
    const run = outcomes(buildOptionRuleFacts(input(moveFlightOut(1))));
    assert.deepEqual(run.D1, { outcome: 'WARN', codes: ['ARRIVAL_TOO_LATE', 'CONFLICT'] });
    assert.deepEqual(run.D11, { outcome: 'WARN', codes: ['FLIGHT_LANDS_TOO_LATE', 'CONFLICT'] });
    assert.deepEqual(run.D2, { outcome: 'PASS', codes: [] });
    assert.deepEqual(run.D6, { outcome: 'FLAG', codes: ['FLIGHT_DETAILS_FOR_PICKUP'] });
    assert.ok(Object.values(run).every((r) => r.outcome !== 'BLOCK'));
  });

  test('new_date 2027-07-11: D4 and D14 WARN; D2 still passes; D6 keeps its FLAG', () => {
    const run = outcomes(buildOptionRuleFacts(input(moveFlightOut(-4))));
    assert.deepEqual(run.D4, { outcome: 'WARN', codes: ['VISA_TIMING_AT_RISK'] });
    assert.deepEqual(run.D14, { outcome: 'WARN', codes: ['VISA_LEAD_NOT_MET'] });
    assert.deepEqual(run.D2, { outcome: 'PASS', codes: [] });
    assert.deepEqual(run.D6, { outcome: 'FLAG', codes: ['FLIGHT_DETAILS_FOR_PICKUP'] });
    assert.deepEqual(run.D1, { outcome: 'PASS', codes: [] });
  });

  test('the same edits under AI_DRAFT BLOCK (a model may not produce them)', () => {
    assert.deepEqual(runRules(buildOptionRuleFacts(input(moveFlightOut(1)))).blocked, ['D1', 'D11']);
    assert.deepEqual(runRules(buildOptionRuleFacts(input(moveFlightOut(-4)))).blocked, ['D4', 'D14']);
  });
});

describe('runRules mechanics', () => {
  const base = buildOptionRuleFacts(input(option('opt_A')));

  test('a gap only in the high scenario BLOCKs the option; low result kept for the report', () => {
    const facts: OptionRuleFacts = clone(base);
    const high = facts.high as RuleFactSet;
    high.D2.stays = [high.D2.stays[0] as { from: string; to: string }];
    const run = runRules(facts);
    const d2 = run.results.find((r) => r.rule === 'D2');
    assert.deepEqual(d2?.low, { outcome: 'PASS', codes: [] });
    assert.deepEqual(d2?.high, { outcome: 'BLOCK', codes: ['NIGHT_GAP'] });
    assert.equal(d2?.outcome, 'BLOCK');
    assert.deepEqual(run.blocked, ['D2']);
  });

  test('high defaults to low', () => {
    const run = runRules({ low: base.low });
    assert.ok(run.results.every((r) => r.low === r.high));
  });

  test('VISA_ATTENDANT_LIMIT is raised when the default limit applies (C-22)', () => {
    const facts: OptionRuleFacts = clone(base);
    facts.low.D15.attendant_limit = null;
    assert.deepEqual(runRules({ low: facts.low }).assumptions, ['VISA_ATTENDANT_LIMIT']);
  });

  test('missing or unknown rule facts throw: V5 runs every rule', () => {
    const missing = clone(base.low) as Partial<RuleFactSet>;
    delete missing.D7;
    assert.throws(() => runRules({ low: missing as RuleFactSet }), /no facts for D7/);
    assert.throws(() => runRules({ low: { ...base.low, D21: {} } as RuleFactSet }), /unknown rule\(s\) D21/);
    assert.throws(() => runRules({ low: base.low, high: null as unknown as RuleFactSet }), /high fact set must be an object/);
    assert.throws(() => runRules(null as unknown as OptionRuleFacts), /option facts must be an object/);
  });

  test('combineResults keeps the more severe outcome and the union of codes', () => {
    assert.deepEqual(combineResults({ outcome: 'FLAG', codes: ['UNSCHEDULED'] }, { outcome: 'BLOCK', codes: ['NIGHT_GAP', 'UNSCHEDULED'] }), {
      outcome: 'BLOCK',
      codes: ['UNSCHEDULED', 'NIGHT_GAP'],
    });
    assert.deepEqual(combineResults({ outcome: 'PASS', codes: [] }, { outcome: 'NOT_APPLICABLE', codes: [] }), { outcome: 'PASS', codes: [] });
  });
});

describe('buildOptionRuleFacts edge cases', () => {
  test('a budget needs the cost engine low total; with it, D8 compares in minor units', () => {
    const withBudget = { ...clone(request), budget: { currency: 'USD', max: 5000 } };
    assert.throws(() => buildOptionRuleFacts(input(option('opt_A'), { request: withBudget })), /D8 needs optionLowMinor/);
    const facts = buildOptionRuleFacts(input(option('opt_A'), { request: withBudget, optionLowMinor: 542000 }));
    assert.deepEqual(facts.low.D8, { budget_max_minor: 500000, option_low_minor: 542000 });
    assert.equal(runRules(facts).results.find((r) => r.rule === 'D8')?.outcome, 'WARN');
  });

  test('a missing country record or an unknown pick throws', () => {
    assert.throws(() => buildOptionRuleFacts(input(option('opt_A'), { request: { ...clone(request), nationality: 'NP' } })), /no country record for the nationality NP/);
    assert.throws(() => buildOptionRuleFacts(input(option('opt_A'), { selections: { STAY_PRE: 'stay_ccu_T99' } })), /STAY_PRE pick stay_ccu_T99/);
    assert.throws(() => buildOptionRuleFacts(input(option('opt_A'), { selections: { TRANSFER: 'cab_ccu_T99' } })), /TRANSFER pick cab_ccu_T99/);
  });

  test('wheelchair user: the picks feed D10; a non-accessible stay pick BLOCKs, NONE_AVAILABLE stays FLAG', () => {
    const sets = clone(optionSets);
    sets.travellers.mobility = ['WHEELCHAIR'];
    const ok = buildOptionRuleFacts(input(option('opt_A'), { optionSets: sets, selections: { TRANSFER: 'cab_ccu_T02' } }));
    assert.equal(runRules(ok).results.find((r) => r.rule === 'D10')?.outcome, 'PASS');
    const bad = buildOptionRuleFacts(input(option('opt_A'), { optionSets: sets, selections: { STAY_PRE: 'stay_ccu_T04', TRANSFER: 'cab_ccu_T02' } }));
    assert.deepEqual(bad.low.D10.chosen_stays?.[0], { id: 'stay_ccu_T04', step_free: false, accessible_room: false });
    assert.equal(runRules(bad).results.find((r) => r.rule === 'D10')?.outcome, 'BLOCK');
    const none = option('opt_A');
    for (const s of none.slots) if (s.slot === 'STAY_PRE' || s.slot === 'STAY_RECOVERY') s.state = 'NONE_AVAILABLE';
    const flagged = buildOptionRuleFacts(input(none, { optionSets: sets, selections: { TRANSFER: 'cab_ccu_T02' } }));
    assert.deepEqual(flagged.low.D10.chosen_stays, []);
    assert.deepEqual(runRules(flagged).results.find((r) => r.rule === 'D10')?.codes, ['ACCESSIBLE_OPTION_MISSING', 'NEEDS_COORDINATOR']);
  });

  test('travel by land: no flight, so D6, D11 and D12 are NOT_APPLICABLE and D13 has no leg', () => {
    const opt = option('opt_A');
    for (const it of opt.items) {
      if (it.item_key === 'flight_out') it.item_key = 'ground_travel_out';
      if (it.item_key === 'flight_return') it.item_key = 'ground_travel_return';
    }
    const run = runRules(buildOptionRuleFacts(input(opt)));
    const by = Object.fromEntries(run.results.map((r) => [r.rule, r.outcome]));
    assert.equal(by.D6, 'NOT_APPLICABLE');
    assert.equal(by.D11, 'NOT_APPLICABLE');
    assert.equal(by.D12, 'NOT_APPLICABLE');
    assert.equal(by.D13, 'NOT_APPLICABLE');
    assert.equal(by.D1, 'PASS', 'D1 still checks the land arrival');
    assert.equal(by.D3, 'FLAG');
  });

  test('a logistics-only option (no hospital): no attendant bed is assumed', () => {
    const opt = option('opt_A');
    opt.hospital_id = null;
    const facts = buildOptionRuleFacts(input(opt));
    assert.equal(facts.low.D2.attendant_stay_in_hospital, false);
  });

  test('follow-ups, care items and an interpreter item reach D7, D17 and D5', () => {
    const opt = option('opt_A');
    const template = opt.items.find((i) => i.item_key === 'hospital_consult');
    assert.ok(template);
    opt.items.push(
      { ...clone(template), item_id: 'it_A_followup', item_key: 'followup', type: 'TELECONSULT', dates: { start: null, start_latest: null, end: null, end_latest: null, date_confidence: 'TBD' } },
      { ...clone(template), item_id: 'it_A_followup_2', item_key: 'followup', type: 'FOLLOWUP_VISIT', source_record_ids: [], dates: { start: '2027-09-01', start_latest: '2027-09-01', end: '2027-09-01', end_latest: '2027-09-01', date_confidence: 'EXACT' } },
      { ...clone(template), item_id: 'it_A_care_physio', item_key: 'care_physio', type: 'CARE_SERVICE', flags: ['TO_BE_CONFIRMED_BY_HOSPITAL'] },
      { ...clone(template), item_id: 'it_A_interpreter', item_key: 'interpreter', type: 'INTERPRETER', slot: 'INTERPRETER', provider_ref: null, quantities: { hours_low: 12, hours_high: 15 } },
    );
    // An interpreter fills the slot, for a traveller whose language the hospital doesn't speak.
    opt.slots = opt.slots.map((s) => (s.slot === 'INTERPRETER' ? { slot: 'INTERPRETER', item_id: 'it_A_interpreter', required: true, state: 'OPEN', candidates: [{ candidate_id: 'int_ccu_T01', rank: 1, eligible_reason_codes: ['LANGUAGE_MATCH'] }] } : s));
    const sets = clone(optionSets);
    sets.travellers.interpreter_needed = true;
    const req = clone(request);
    req.travellers.languages = ['sw'];
    const facts = buildOptionRuleFacts(input(opt, { optionSets: sets, request: req }));
    assert.deepEqual(facts.low.D7.followups, [{ date_confidence: 'TBD', source_kind: 'PROTOCOL' }, { date_confidence: 'EXACT', source_kind: 'NONE' }]);
    assert.deepEqual(facts.low.D17.care_items, [{ flags: ['TO_BE_CONFIRMED_BY_HOSPITAL'], status: 'ESTIMATED', plan_line_ref: null }]);
    assert.equal(facts.low.D5.visits_low, 4, 'pre-op 1 day + 3');
    assert.equal(facts.low.D5.interpreter_hours_low, 12);
    const by = Object.fromEntries(runRules(facts).results.map((r) => [r.rule, r]));
    assert.deepEqual(by.D7?.codes, ['FOLLOWUP_DATE_UNSOURCED']);
    assert.equal(by.D17?.outcome, 'FLAG');
    assert.equal(by.D5?.outcome, 'PASS', '12 hours cover 4 visits at 3 hours');
  });

  test('X-1: D5 reads the option\'s own interpreter need (its hospital\'s languages), not the plan-level flag', () => {
    const d5 = (opt: OptionSetsOptionSet, sets: OptionSets, req: PlanRequest) => {
      const facts = buildOptionRuleFacts(input(opt, { optionSets: sets, request: req }));
      const r = runRules(facts).results.find((x) => x.rule === 'D5');
      return { needed: facts.low.D5.interpreter_needed, outcome: r?.outcome, codes: r?.codes };
    };
    // Plan flag true (another option needs one), but option A's hospital speaks Bengali: N/A.
    const flagged = clone(optionSets);
    flagged.travellers.interpreter_needed = true;
    assert.deepEqual(d5(option('opt_A'), flagged, clone(request)), { needed: false, outcome: 'NOT_APPLICABLE', codes: [] });
    // Plan flag false, but no hospital speaks the traveller's language and no interpreter was planned:
    // V5 must see the need (FLAG + coordinator), not N/A.
    const swahili = clone(request);
    swahili.travellers.languages = ['sw'];
    assert.deepEqual(d5(option('opt_B'), clone(optionSets), swahili), { needed: true, outcome: 'FLAG', codes: ['INTERPRETER_MISSING', 'NEEDS_COORDINATOR'] });
    // No traveller languages given: the request language is the traveller language.
    const noLanguages = clone(request);
    delete noLanguages.travellers.languages;
    noLanguages.language = 'en';
    assert.equal(d5(option('opt_C'), flagged, noLanguages).needed, false, 'T03 speaks en');
    // A logistics-only option has no hospital: the hub's languages decide (bn, en, hi in CCU).
    const logistics = option('opt_A');
    logistics.hospital_id = null;
    assert.equal(d5(logistics, flagged, clone(request)).needed, false);
    assert.equal(d5(logistics, clone(optionSets), swahili).needed, true);
  });

  test('X-6: an interpreter item whose slot has no candidate is no interpreter: D5 FLAG, not PASS', () => {
    // The OptionSets slot description: "NONE_AVAILABLE => item flagged NEEDS_COORDINATOR"; the
    // item schema still requires hours_low/hours_high (E46, E47, E64 expect D5 FLAG).
    const opt = option('opt_A');
    const template = opt.items.find((i) => i.item_key === 'hospital_consult');
    assert.ok(template);
    opt.items.push({ ...clone(template), item_id: 'it_A_interpreter', item_key: 'interpreter', type: 'INTERPRETER', slot: 'INTERPRETER', fixed_by: 'SLOT_SELECTION', provider_ref: null, source_record_ids: [], flags: ['NEEDS_COORDINATOR'], rule_refs: ['D5'], quantities: { hours_low: 12, hours_high: 15 } });
    opt.slots = opt.slots.map((s) => (s.slot === 'INTERPRETER' ? { slot: 'INTERPRETER', item_id: 'it_A_interpreter', required: true, state: 'NONE_AVAILABLE', candidates: [] } : s));
    const sets = clone(optionSets);
    sets.travellers.interpreter_needed = true;
    const req = clone(request);
    req.travellers.languages = ['sw'];
    const facts = buildOptionRuleFacts(input(opt, { optionSets: sets, request: req }));
    assert.equal(facts.low.D5.interpreter_hours_low, null, 'a coordinator task has no interpreter hours');
    assert.equal(facts.low.D5.interpreter_available, false);
    const d5 = runRules(facts).results.find((r) => r.rule === 'D5');
    assert.deepEqual({ outcome: d5?.outcome, codes: d5?.codes }, { outcome: 'FLAG', codes: ['INTERPRETER_MISSING', 'NEEDS_COORDINATOR'] });
    // The same item with an interpreter in an OPEN slot but still flagged NEEDS_COORDINATOR is no interpreter either.
    const flagged = clone(opt);
    flagged.slots = flagged.slots.map((s) => (s.slot === 'INTERPRETER' ? { ...s, state: 'OPEN', candidates: [{ candidate_id: 'int_ccu_T01', rank: 1, eligible_reason_codes: ['LANGUAGE_MATCH'] }] } : s));
    assert.equal(buildOptionRuleFacts(input(flagged, { optionSets: sets, request: req })).low.D5.interpreter_hours_low, null);
  });
});
