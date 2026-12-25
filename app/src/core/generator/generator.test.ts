// WP-05 unit tests on variations of the E01 contract fixtures (no eval set needed):
// guards, LOGISTICS_ONLY, labels and ties, buffers, visa routes, Wave-4, Complete care,
// interpreters, accessibility, stale data, budget, assumptions and rules feedback.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CandidateSet } from '../contracts/types/candidate-set.ts';
import type { OptionSets, OptionSetsItem, OptionSetsOptionSet } from '../contracts/types/option-sets.ts';
import type { PlanRequest } from '../contracts/types/plan-request.ts';
import { createChecker, formatErrors } from '../contracts/checker.ts';
import { clone, loadSchemas, readContract } from '../test-support/contracts.ts';
import { twelveMonthsBefore } from './candidates.ts';
import { DEFAULT_PLANNER_CONFIG, GeneratorInputError, type PlannerConfig } from './config.ts';
import { generateOptionSets, planHub, type GenerateResult } from './generate.ts';
import { assignLabels, balancedScores, type HospitalMetrics } from './labels.ts';
import { followupOffsetDays } from './options.ts';
import { monthsBefore, staleRecordIds } from './stale.ts';

const REQUEST = readContract('examples/PlanRequest.E01.json') as PlanRequest;
const CS = readContract('examples/CandidateSet.E01.json') as CandidateSet;
const checker = createChecker(loadSchemas());

function gen(edit: (r: PlanRequest, cs: CandidateSet) => void = () => {}, config?: PlannerConfig, priceVariant?: string): GenerateResult {
  const request = clone(REQUEST);
  const cs = clone(CS);
  edit(request, cs);
  const result = generateOptionSets({ request, candidateSet: cs, optionSetsId: 'os_unit_test', priceVariant, config });
  const errors = checker.check('OptionSets.v1.json', result.optionSets);
  assert.equal(errors.length, 0, formatErrors(errors));
  return result;
}
const labels = (os: OptionSets) => os.option_sets.map((o) => `${o.label_code}:${o.hospital_id}`);
const item = (o: OptionSetsOptionSet | undefined, key: string): OptionSetsItem | undefined => o?.items.find((i) => i.item_key === key);
const fails = (edit: (r: PlanRequest, cs: CandidateSet) => void, pattern: RegExp, config?: PlannerConfig, variant?: string) =>
  assert.throws(() => gen(edit, config, variant), (e: unknown) => e instanceof GeneratorInputError && pattern.test(e.message));

describe('generator guards: what the screen or retrieval must stop', () => {
  it('refuses hold-list countries, unsupported procedures, stretchers, over 5 travellers and country_config sets', () => {
    fails((_r, cs) => { (cs.countries[0] as { wave: string }).wave = 'HOLD'; }, /D19/);
    fails((_r, cs) => { (cs.treatment as { planner_supported: boolean }).planner_supported = false; }, /UNSUPPORTED_PROCEDURE/);
    fails((r) => { r.travellers.mobility = ['STRETCHER_NEEDED']; }, /STRETCHER/);
    fails((r) => { r.travellers.attendants = 5; }, /TOO_MANY_TRAVELLERS/);
    fails((_r, cs) => { (cs as { hub: unknown }).hub = null; }, /country_config/);
    fails((r) => { r.nationality = 'NP'; }, /no country record for the nationality NP/);
  });

  it('checks the hub (D18), the visa rule nationality, the package price, fares and the IATA agent', () => {
    fails((r) => { r.preferences = { ...r.preferences, hub: 'BOM' }; }, /D18: the plan hub must be BOM/);
    fails((_r, cs) => { (cs.visa_rule as { nationality_iso2: string }).nationality_iso2 = 'NP'; }, /visa rule visa_bd_v1 is for NP/);
    fails(() => {}, /no active ESSENTIAL package price for variant B/, undefined, 'B');
    fails((_r, cs) => { cs.flight_estimates = cs.flight_estimates.filter((f) => f.leg !== 'OUTBOUND'); }, /no OUTBOUND fare.*C-27/);
    fails((_r, cs) => { cs.travel_agents = []; }, /IATA-accredited agent/);
  });

  it('never emits an infeasible option: a rule BLOCK fails the run (D12 with no flexible return fare)', () => {
    fails((_r, cs) => { for (const f of cs.flight_estimates) f.fare_type = 'STANDARD'; }, /breaks D12 RETURN_FARE_NOT_FLEXIBLE/);
  });
});

describe('LOGISTICS_ONLY (README §6.1)', () => {
  it('no verified hospital: one option, hospital UNSELECTED + NEEDS_COORDINATOR, planning buffers, attendant stay', () => {
    const { optionSets: os, costs } = gen((_r, cs) => { cs.hospitals = []; });
    assert.deepEqual(labels(os), ['LOGISTICS_ONLY:null']);
    const o = os.option_sets[0] as OptionSetsOptionSet;
    assert.equal(o.hospital_state, 'UNSELECTED');
    assert.deepEqual(item(o, 'hospital_treatment')?.flags, ['NEEDS_COORDINATOR', 'UNSELECTED']);
    assert.equal(o.slots[0]?.state, 'NONE_AVAILABLE');
    assert.equal(o.duration_source, 'PLANNING_BUFFER');
    assert.deepEqual(o.selection_basis, { metric: 'LOGISTICS_ONLY', value: 'NO_VERIFIED_HOSPITAL', balanced_score_milli: null });
    // First appointment = max(window start, visa anchor + 2) = 14 Jul; buffers 1-2, 3-5, 10-21.
    assert.deepEqual([o.anchors.first_appointment.earliest, o.anchors.admission.earliest, o.anchors.admission.latest, o.anchors.discharge.latest, o.anchors.departure.latest], ['2027-07-14', '2027-07-15', '2027-07-16', '2027-07-21', '2027-08-12']);
    assert.match(o.anchors.clearance.basis ?? '', /planning buffer/);
    const attendant = item(o, 'stay_attendant_inpatient');
    assert.deepEqual(attendant?.quantities, { rooms: 1, nights_low: 3, nights_high: 5 });
    assert.equal(attendant?.slot, 'STAY_PRE');
    assert.deepEqual(os.screen.notices, ['MISSING_DATA_NO_VERIFIED_HOSPITAL']);
    assert.ok(os.assumption_codes.mandatory.includes('PLANNING_BUFFER_NOT_MEDICAL_ADVICE'));
    assert.ok(!os.assumption_codes.mandatory.includes('PROTOCOL_DURATIONS'));
    assert.deepEqual(costs[0]?.totals.excluded_item_ids, ['it_A_hospital_treatment']);
    assert.ok(!os.placeholders.some((p) => p.startsWith('{{hospital:') || p.startsWith('{{distance:')));
  });

  it('"not sure" procedure: PROCEDURE_NOT_DECIDED instead of the no-hospital notice; no attendant stay without attendants', () => {
    const { optionSets: os } = gen((r) => { r.procedure = { code: 'ORTHO_TKR_UNI', not_sure: true }; r.travellers.attendants = 0; });
    assert.deepEqual(labels(os), ['LOGISTICS_ONLY:null']);
    assert.equal(os.option_sets[0]?.selection_basis.value, 'PROCEDURE_NOT_DECIDED');
    assert.deepEqual(os.screen.notices, ['PROCEDURE_NOT_DECIDED']);
    assert.equal(item(os.option_sets[0], 'stay_attendant_inpatient'), undefined);
    assert.deepEqual(item(os.option_sets[0], 'visa')?.source_record_ids, ['visa_bd_v1', 'visafee_bd_emed_patient']);
  });
});

describe('labels, ties and preferences (C-06, C-19, C-21, C-24)', () => {
  it('a single hospital gets BALANCED only: superlatives skipped on the full tie, no EARLIEST_AVAILABLE or LOWEST_RANGE', () => {
    const { optionSets: os, labels: audit } = gen((_r, cs) => { cs.hospitals = cs.hospitals.filter((h) => h.id === 'hosp_ccu_T02'); });
    assert.deepEqual(labels(os), ['BALANCED:hosp_ccu_T02']);
    assert.deepEqual(audit.skipped, [{ label: 'EARLIEST', reason: 'FULL_TIE' }, { label: 'LOWEST_COST', reason: 'FULL_TIE' }]);
    assert.deepEqual(os.option_sets[0]?.slots[0]?.candidates[0]?.eligible_reason_codes, ['ACCREDITED_VERIFIED', 'LANGUAGE_MATCH', 'NONSTOP_FLIGHTS']);
    assert.equal(os.option_sets[0]?.selection_basis.value, '4.000'); // every criterion ties: 1 each
  });

  it('priority ACCREDITATION comes first; the next labels follow', () => {
    const { optionSets: os, labels: audit } = gen((r) => { r.preferences = { ...r.preferences, priority: 'ACCREDITATION' }; });
    assert.deepEqual(labels(os), ['ACCREDITATION:hosp_ccu_T01', 'BALANCED:hosp_ccu_T02', 'LOWEST_COST:hosp_ccu_T03']);
    assert.deepEqual(audit.skipped, [{ label: 'EARLIEST', reason: 'BEST_TAKEN' }]);
    assert.deepEqual(os.option_sets[0]?.selection_basis, { metric: 'ACCREDITATION', value: '2', balanced_score_milli: 2714 });
  });

  it('UNKNOWN price: LOWEST_COST still goes to the cheapest known price; the unknown hospital scores 0 on cost', () => {
    const { optionSets: os } = gen((_r, cs) => { cs.hospital_packages = cs.hospital_packages.filter((p) => p.hospital_id !== 'hosp_ccu_T01'); });
    assert.deepEqual(labels(os), ['BALANCED:hosp_ccu_T01', 'EARLIEST:hosp_ccu_T02', 'LOWEST_COST:hosp_ccu_T03']);
    assert.equal(os.option_sets[0]?.selection_basis.balanced_score_milli, 2714);
    assert.equal(os.option_sets[0]?.provisional_totals.incl_midpoint_minor, null);
    assert.ok(os.assumption_codes.mandatory.includes('HOSPITAL_PRICE_UNKNOWN'));
    assert.ok(os.screen.notices.includes('MISSING_DATA_HOSPITAL_PRICE'));
  });

  it('review G-3: a preferred hospital never replaces the priority option; with no other non-preferred option it is not placed (T-025 probe P3)', () => {
    // E01 plus a fourth verified hospital T06 that wins no label, preferred together with T02 and T03.
    const { optionSets: os, labels: audit } = gen((r, cs) => {
      const t03 = cs.hospitals.find((h) => h.id === 'hosp_ccu_T03') as CandidateSet['hospitals'][number];
      cs.hospitals.push({ ...structuredClone(t03), id: 'hosp_ccu_T06', display_name: 'Test Hospital T06 (synthetic)', accreditations: [] });
      r.preferences = { ...r.preferences, hospital_ids: ['hosp_ccu_T02', 'hosp_ccu_T03', 'hosp_ccu_T06'] };
    });
    assert.deepEqual(labels(os), ['BALANCED:hosp_ccu_T01', 'EARLIEST:hosp_ccu_T02', 'LOWEST_COST:hosp_ccu_T03']);
    assert.deepEqual(audit.unplacedPreferred, ['hosp_ccu_T06']);
    // With priority LOWEST_COST the priority option is T03 (preferred); T06 replaces the last non-preferred option after it.
    const { optionSets: lc } = gen((r, cs) => {
      const t03 = cs.hospitals.find((h) => h.id === 'hosp_ccu_T03') as CandidateSet['hospitals'][number];
      cs.hospitals.push({ ...structuredClone(t03), id: 'hosp_ccu_T06', display_name: 'Test Hospital T06 (synthetic)', accreditations: [] });
      r.preferences = { ...r.preferences, priority: 'LOWEST_COST', hospital_ids: ['hosp_ccu_T06'] };
    });
    assert.equal(lc.option_sets[0]?.label_code, 'LOWEST_COST');
    assert.ok(lc.option_sets.some((o) => o.label_code === 'PATIENT_CHOICE' && o.hospital_id === 'hosp_ccu_T06'));
    // Contracts v1.5 (Q17): the unplaced choice is told to the user; a placed one is not.
    assert.ok(os.screen.notices.includes('PREFERRED_HOSPITAL_NOT_PLACED'));
    assert.ok(!lc.screen.notices.includes('PREFERRED_HOSPITAL_NOT_PLACED'));
  });

  it('review L-5 (C-43; contracts v1.5.1 §6.1): a chosen hospital outside the considered set is unplaced too, so the Q17 notice follows', () => {
    // Unknown (retrieval returns only verified hospitals, so an unverified choice arrives as unknown), not publishable,
    // in another hub, and not offering the procedure: each is listed, in request order, and the plan is as without it.
    const plain = gen().optionSets;
    const { optionSets: os, labels: audit } = gen((r, cs) => {
      const by = (id: string) => cs.hospitals.find((h) => h.id === id) as CandidateSet['hospitals'][number];
      cs.hospitals.push({ ...structuredClone(by('hosp_ccu_T03')), id: 'hosp_ccu_T07', display_name: 'Test Hospital T07 (synthetic)', publishable: false });
      cs.hospitals.push({ ...structuredClone(by('hosp_ccu_T03')), id: 'hosp_ccu_T08', display_name: 'Test Hospital T08 (synthetic)', hub_code: 'BOM' });
      cs.hospitals.push({ ...structuredClone(by('hosp_ccu_T03')), id: 'hosp_ccu_T09', display_name: 'Test Hospital T09 (synthetic)', procedure_codes: [] });
      r.preferences = { ...r.preferences, hospital_ids: ['hosp_ccu_T99', 'hosp_ccu_T07', 'hosp_ccu_T08', 'hosp_ccu_T09'] };
    });
    assert.deepEqual(audit.unplacedPreferred, ['hosp_ccu_T99', 'hosp_ccu_T07', 'hosp_ccu_T08', 'hosp_ccu_T09']);
    assert.ok(os.screen.notices.includes('PREFERRED_HOSPITAL_NOT_PLACED'));
    assert.deepEqual(labels(os), labels(plain), 'the labelled options are as without the choices');
    // A considered choice is placed as before, with no notice; mixed with an unknown one, only the unknown one is unplaced.
    const { optionSets: mixed, labels: mixedAudit } = gen((r) => {
      r.preferences = { ...r.preferences, hospital_ids: ['hosp_ccu_T02', 'hosp_ccu_T99'] };
    });
    assert.deepEqual(mixedAudit.unplacedPreferred, ['hosp_ccu_T99']);
    assert.ok(mixed.screen.notices.includes('PREFERRED_HOSPITAL_NOT_PLACED'));
    const { optionSets: placed } = gen((r) => {
      r.preferences = { ...r.preferences, hospital_ids: ['hosp_ccu_T02'] };
    });
    assert.ok(!placed.screen.notices.includes('PREFERRED_HOSPITAL_NOT_PLACED'));
  });

  it('contracts v1.5 (Q13): the option sets carry the missing-information allow-list from the request', () => {
    assert.deepEqual(gen().optionSets.missing_info_fields, { allowed: ['hospital_choice', 'budget', 'stay_preferences'] });
    const { optionSets: os } = gen((r) => {
      r.budget = { currency: 'USD', max: 9000 };
      r.timing = { mode: 'FLEXIBLE' };
    });
    assert.deepEqual(os.missing_info_fields.allowed, ['hospital_choice', 'travel_dates', 'stay_preferences']);
    assert.deepEqual(checker.check('OptionSets.v1.json', os), []);
  });

  it('review A-4 / C-22: VISA_ATTENDANT_LIMIT is mandatory when the default limit is applied, also with no companion', () => {
    const { optionSets: os } = gen((r, cs) => {
      r.travellers.attendants = 0;
      Object.assign(cs.visa_rule as object, { route: 'PAPER_MEDICAL', attendant_limit: null });
    });
    assert.equal(os.travellers.attendants_planned, 0);
    assert.ok(os.assumption_codes.mandatory.includes('VISA_ATTENDANT_LIMIT'));
  });

  it('review G-1: an expired package is not the hospital package: not cited, no STALE_DATA flag, MISSING_DATA_HOSPITAL_PRICE', () => {
    const pkgId = 'pkg_hosp_ccu_T01_tkr_2027q3';
    for (const edit of [
      (p: CandidateSet['hospital_packages'][number]) => { p.valid_until = '2027-06-30'; }, // the day before as_of
      (p: CandidateSet['hospital_packages'][number]) => { (p as { status: string }).status = 'EXPIRED'; },
    ]) {
      const { optionSets: os } = gen((_r, cs) => { edit(cs.hospital_packages.find((p) => p.id === pkgId) as CandidateSet['hospital_packages'][number]); });
      const t01 = os.option_sets.find((o) => o.hospital_id === 'hosp_ccu_T01');
      const treatment = item(t01, 'hospital_treatment');
      assert.ok(treatment !== undefined);
      assert.ok(!treatment.source_record_ids.includes(pkgId), 'the expired package is not cited');
      assert.ok(!treatment.flags.includes('STALE_DATA'), 'no "we will check again" flag on a package nobody may use');
      assert.ok(os.screen.notices.includes('MISSING_DATA_HOSPITAL_PRICE'));
      assert.ok(!os.screen.notices.includes('STALE_DATA'));
      assert.ok(os.assumption_codes.mandatory.includes('HOSPITAL_PRICE_UNKNOWN'));
    }
  });

  it('balancedScores: an UNKNOWN value scores 0; a criterion where all known values tie scores 1', () => {
    const m = (id: string, km: number | null, mid: number | null): HospitalMetrics => ({ id, accreditations: 1, stayKm: km, inclMidpoint: mid, firstAppointmentDay: 10 });
    const scores = balancedScores([m('hosp_ccu_X1', 1, null), m('hosp_ccu_X2', 1, 500), m('hosp_ccu_X3', 2, 700)]);
    assert.deepEqual([...scores], [['hosp_ccu_X1', 3000], ['hosp_ccu_X2', 4000], ['hosp_ccu_X3', 2000]]);
  });

  it('PATIENT_CHOICE: appended under 3 options, replaces the last non-preferred option, or cannot be placed', () => {
    const m = (id: string, day: number, mid: number): HospitalMetrics => ({ id, accreditations: 1, stayKm: 1, inclMidpoint: mid, firstAppointmentDay: day });
    const metrics = [m('hosp_ccu_A1', 1, 300), m('hosp_ccu_A2', 2, 200), m('hosp_ccu_A3', 3, 100), m('hosp_ccu_A4', 4, 400)];
    const scores = balancedScores(metrics);
    const run = (preferred: string[], max = 3) => assignLabels({ metrics, scores, priority: 'BALANCED', preferred, maxOptions: max }).options.map((o) => `${o.label}:${o.hospitalId}`);
    // Scores tie at 3333 for A1-A3 (A4 2000): BALANCED takes A1 by candidate order; EARLIEST's best (A1) is taken.
    assert.deepEqual(run([]), ['BALANCED:hosp_ccu_A1', 'LOWEST_COST:hosp_ccu_A3']);
    assert.deepEqual(run(['hosp_ccu_A4']), ['BALANCED:hosp_ccu_A1', 'LOWEST_COST:hosp_ccu_A3', 'PATIENT_CHOICE:hosp_ccu_A4']);
    assert.deepEqual(run(['hosp_ccu_A4'], 2), ['BALANCED:hosp_ccu_A1', 'PATIENT_CHOICE:hosp_ccu_A4']);
    const full = assignLabels({ metrics, scores, priority: 'LOWEST_COST', preferred: ['hosp_ccu_A3', 'hosp_ccu_A1', 'hosp_ccu_A4'], maxOptions: 2 });
    assert.deepEqual(full.options.map((o) => o.hospitalId), ['hosp_ccu_A3', 'hosp_ccu_A1']);
    assert.deepEqual(full.unplacedPreferred, ['hosp_ccu_A4']);
    const none = assignLabels({ metrics: metrics.map((x) => ({ ...x, inclMidpoint: null })), scores, priority: 'LOWEST_COST', preferred: [] });
    // Review G-3 (contracts v1.4 §6.1): the priority option is never replaced. A2 and A3 preferred hold
    // EARLIEST/LOWEST_COST-like slots; the only non-preferred option is the priority option, so A4 is not placed.
    const kept = assignLabels({ metrics, scores, priority: 'BALANCED', preferred: ['hosp_ccu_A3', 'hosp_ccu_A4'], maxOptions: 2 });
    assert.deepEqual(kept.options.map((o) => `${o.label}:${o.hospitalId}`), ['BALANCED:hosp_ccu_A1', 'LOWEST_COST:hosp_ccu_A3']);
    assert.deepEqual(kept.unplacedPreferred, ['hosp_ccu_A4']);
    assert.deepEqual(none.skipped, [{ label: 'LOWEST_COST', reason: 'NO_KNOWN_VALUE' }, { label: 'EARLIEST', reason: 'BEST_TAKEN' }]);
  });
});

describe('skeleton variants: buffers, timing modes, visa routes', () => {
  it('no protocol: planning buffers, PLANNING_BUFFER items capped, both duration assumptions, MISSING_DATA_NO_PROTOCOL', () => {
    const { optionSets: os, costs } = gen((_r, cs) => { cs.procedure_protocols = cs.procedure_protocols.filter((p) => p.hospital_id !== 'hosp_ccu_T01'); });
    const t01 = os.option_sets.find((o) => o.hospital_id === 'hosp_ccu_T01') as OptionSetsOptionSet;
    assert.equal(t01.duration_source, 'PLANNING_BUFFER');
    assert.deepEqual(item(t01, 'hospital_consult')?.source_record_ids, []);
    assert.deepEqual(item(t01, 'stay_recovery')?.quantities, { rooms: 1, nights_low: 11, nights_high: 22 });
    assert.equal(costs[os.option_sets.indexOf(t01)]?.items.find((i) => i.item_key === 'stay_recovery')?.confidence, 'PLATFORM_ESTIMATE');
    assert.deepEqual(os.assumption_codes.mandatory.slice(0, 2), ['PROTOCOL_DURATIONS', 'PLANNING_BUFFER_NOT_MEDICAL_ADVICE']);
    assert.ok(os.screen.notices.includes('MISSING_DATA_NO_PROTOCOL'));
  });

  it('FLEXIBLE and EXACT timing: no WINDOW_DATES_TBD; first appointment from the visa anchor or the preferred date', () => {
    const flexible = gen((r) => { r.timing = { mode: 'FLEXIBLE' }; }).optionSets;
    assert.ok(!flexible.assumption_codes.mandatory.includes('WINDOW_DATES_TBD'));
    assert.equal(flexible.option_sets[0]?.anchors.first_appointment.basis, 'max(visa decision + 2, as_of + hospital lead days)');
    const exact = gen((r) => { r.timing = { mode: 'EXACT', from: '2027-07-25' }; }).optionSets;
    assert.ok(exact.option_sets.every((o) => o.anchors.first_appointment.earliest >= '2027-07-25'));
    assert.match(exact.option_sets[0]?.anchors.first_appointment.basis ?? '', /^max\(preferred date, /);
  });

  it('no visa rule: route UNKNOWN, 45-day buffer, coordinator visa item, dates tie so EARLIEST is skipped', () => {
    const { optionSets: os } = gen((_r, cs) => { cs.visa_rule = null; cs.visa_fees = []; });
    assert.deepEqual(os.visa, { visa_rule_id: null, route: 'UNKNOWN', apply_min_days: null, apply_max_days: null, processing_buffer_days: 45, earliest_arrival: '2027-08-16' });
    assert.ok(os.option_sets.every((o) => o.anchors.first_appointment.earliest === '2027-08-17'));
    assert.deepEqual(labels(os), ['BALANCED:hosp_ccu_T01', 'LOWEST_COST:hosp_ccu_T03']);
    const visa = item(os.option_sets[0], 'visa');
    assert.deepEqual([visa?.flags, visa?.source_record_ids, visa?.dates.date_confidence], [['NEEDS_COORDINATOR'], [], 'TBD']);
    assert.ok(os.warnings.some((w) => w.code === 'VISA_ROUTE_UNKNOWN' && w.rule_ref === 'D14'));
    assert.ok(os.screen.notices.includes('MISSING_DATA_VISA_ROUTE'));
    assert.ok(os.assumption_codes.mandatory.includes('VISA_FEE_UNKNOWN') && !os.assumption_codes.mandatory.includes('VISA_ROUTE'));
    assert.ok(!os.assumption_codes.allowed.includes('VISA_FEE_GRATIS_AIR'));
  });

  it('no visa needed: no visa item and no visa-lead placeholder; a medical route without a limit applies the default (C-22)', () => {
    const none = gen((_r, cs) => { Object.assign(cs.visa_rule as object, { route: 'NONE_REQUIRED', apply_min_days: null, apply_max_days: null, processing_buffer_days: 0, attendant_limit: null }); cs.visa_fees = []; }).optionSets;
    assert.equal(item(none.option_sets[0], 'visa'), undefined);
    assert.ok(!none.placeholders.includes('{{visa_lead}}'));
    const paper = gen((r, cs) => { r.travellers.attendants = 3; Object.assign(cs.visa_rule as object, { route: 'PAPER_MEDICAL', attendant_limit: null }); }).optionSets;
    assert.equal(paper.travellers.attendants_planned, 2);
    assert.ok(paper.assumption_codes.mandatory.includes('VISA_ATTENDANT_LIMIT'));
    assert.ok(paper.warnings.some((w) => w.code === 'ATTENDANT_LIMIT_EXCEEDED' && w.severity === 'WARN'));
  });

  it('a stay over the FRRO threshold carries the FRRO_REGISTRATION task (D16 FLAG, not BLOCK)', () => {
    const config = { ...DEFAULT_PLANNER_CONFIG, stay_before_travel_days_buffer: { low: 190, high: 200 } };
    const { optionSets: os, rules } = gen((_r, cs) => { cs.procedure_protocols = []; }, config);
    assert.ok(item(os.option_sets[0], 'visa')?.required_confirmations.includes('FRRO_REGISTRATION'));
    assert.equal(rules[0]?.results.find((r) => r.rule === 'D16')?.outcome, 'FLAG');
  });
});

describe('Wave-4, Complete, interpreters, accessibility, stale data, budget, assumptions', () => {
  it('Wave-4 residents book their own flights: USER_ARRANGED, no agent, no booking fee, notice and assumption (D20)', () => {
    const { optionSets: os, costs } = gen((_r, cs) => { (cs.countries[0] as { wave4_no_flight_packages: boolean }).wave4_no_flight_packages = true; });
    const out = item(os.option_sets[0], 'flight_out');
    assert.deepEqual([out?.pay_to, out?.provider_ref, out?.source_record_ids, out?.required_confirmations], ['USER_ARRANGED', null, ['fare_DAC_CCU_out_SYN'], []]);
    assert.ok(os.screen.notices.includes('WAVE4_BOOK_OWN_FLIGHTS'));
    assert.ok(os.assumption_codes.mandatory.includes('WAVE4_BOOK_OWN_FLIGHTS'));
    assert.deepEqual(costs[0]?.totals.user_arranged, { low_minor: 40000, high_minor: 62000 });
  });

  it('Complete: care to be confirmed by the hospital (D17) and unpriced protocol follow-ups (C-27, D7)', () => {
    const { optionSets: os, costs } = gen((r, cs) => { r.preferences = { package: 'COMPLETE' }; cs.package_prices.push({ ...(cs.package_prices[0] as CandidateSet['package_prices'][number]), id: 'pkgfee_COMPLETE_A', tier: 'COMPLETE', fee_minor: 90000 }); });
    const a = os.option_sets[0];
    const care = item(a, 'care_physio');
    assert.deepEqual([care?.flags, care?.quantities, care?.required_confirmations], [['TO_BE_CONFIRMED_BY_HOSPITAL'], { sessions_low: 4, sessions_high: 8 }, ['CARE_PLAN_FROM_HOSPITAL']]);
    assert.deepEqual(a?.slots.find((s) => s.slot === 'CARE_PHYSIO')?.candidates, [{ candidate_id: 'care_ccu_T01', rank: 1, eligible_reason_codes: ['ONLY_VERIFIED_OPTION'] }]);
    const followups = a?.items.filter((i) => i.item_key === 'followup') ?? [];
    assert.deepEqual(followups.map((f) => [f.item_id, f.type, f.dates.start, f.dates.start_latest, f.dates.date_confidence]), [
      ['it_A_followup_1', 'TELECONSULT', '2027-08-04', '2027-08-06', 'TBD'],
      ['it_A_followup_2', 'TELECONSULT', '2027-09-01', '2027-09-03', 'TBD'],
      ['it_A_followup_3', 'TELECONSULT', '2027-10-13', '2027-10-15', 'TBD'],
    ]);
    assert.ok(costs[0]?.items.filter((i) => i.item_key === 'followup').every((i) => i.cost === null));
    assert.ok(os.assumption_codes.mandatory.includes('CARE_TO_BE_CONFIRMED'));
    assert.equal(os.package_tier, 'COMPLETE');
  });

  it('interpreter needed: NONE_AVAILABLE with a coordinator item and INTERPRETER_MISSING; OPEN when one speaks the language', () => {
    const missing = gen((r, cs) => { r.travellers.languages = ['sw']; cs.stays.forEach((s) => s.languages.push('sw')); }).optionSets;
    const a = missing.option_sets[0];
    assert.equal(a?.slots.find((s) => s.slot === 'INTERPRETER')?.state, 'NONE_AVAILABLE');
    assert.deepEqual([item(a, 'interpreter')?.flags, item(a, 'interpreter')?.quantities], [['NEEDS_COORDINATOR'], { hours_low: 12, hours_high: 15 }]);
    assert.ok(missing.warnings.some((w) => w.code === 'INTERPRETER_MISSING' && w.option_id === 'opt_A'));
    assert.ok(missing.screen.notices.includes('MISSING_DATA_NO_INTERPRETER'));
    assert.equal(missing.travellers.interpreter_needed, true);
    assert.ok(!missing.assumption_codes.allowed.includes('NO_INTERPRETER_NEEDED'));
    const found = gen((r, cs) => {
      r.travellers.languages = ['sw'];
      cs.interpreters = [{ id: 'int_ccu_T01', source_ref: 'doc_SYN_partner_int_ccu_T01', verified_at: '2027-04-30', confidence: 'PARTNER_RATE_CARD', hub_code: 'CCU', display_name: 'Test Interpreter T01 (synthetic)', languages: ['sw', 'en'], rate_card_ids: ['rc_int_ccu_T01_hour'], verification_status: 'VERIFIED' }];
      cs.rate_cards.push({ ...(cs.rate_cards[0] as CandidateSet['rate_cards'][number]), id: 'rc_int_ccu_T01_hour', partner_id: 'int_ccu_T01', service: 'INTERPRETER_HOUR', unit: 'HOUR', low_minor: 800, high_minor: 1200 });
    });
    assert.deepEqual(found.optionSets.option_sets[0]?.slots.find((s) => s.slot === 'INTERPRETER')?.candidates, [{ candidate_id: 'int_ccu_T01', rank: 1, eligible_reason_codes: ['LANGUAGE_MATCH', 'ONLY_VERIFIED_OPTION'] }]);
    assert.equal(found.rules[0]?.results.find((r) => r.rule === 'D5')?.outcome, 'PASS');
  });

  it('D10 filters before ranking: wheelchair keeps accessible stays and the wheelchair cab; MEDIF on both legs', () => {
    const { optionSets: os } = gen((r) => { r.travellers.mobility = ['WHEELCHAIR']; });
    for (const o of os.option_sets) {
      assert.deepEqual(o.slots.find((s) => s.slot === 'STAY_PRE')?.candidates.map((c) => c.candidate_id).sort(), ['stay_ccu_T01', 'stay_ccu_T02']);
      assert.deepEqual(o.slots.find((s) => s.slot === 'TRANSFER')?.candidates, [{ candidate_id: 'cab_ccu_T02', rank: 1, eligible_reason_codes: ['ACCESSIBLE', 'ONLY_VERIFIED_OPTION'] }]);
      assert.ok(item(o, 'flight_out')?.required_confirmations.includes('AIRLINE_ASSISTANCE_MEDIF'));
      assert.deepEqual(item(o, 'stay_pre')?.rule_refs, ['D2', 'D10']);
    }
    const none = gen((r, cs) => { r.travellers.mobility = ['WALKING_AID']; for (const s of cs.stays) s.accessibility.step_free = false; }).optionSets;
    assert.ok(none.option_sets.every((o) => item(o, 'stay_pre')?.flags.includes('NEEDS_COORDINATOR') && item(o, 'stay_recovery')?.flags.includes('NEEDS_COORDINATOR')));
    assert.ok(none.warnings.some((w) => w.code === 'ACCESSIBLE_OPTION_MISSING'));
    assert.ok(none.screen.notices.includes('MISSING_DATA_NO_ACCESSIBLE_STAY'));
  });

  it('stale records are still used, flagged STALE_DATA, with a warning, the notice and STALE_DATA_PRESENT', () => {
    const { optionSets: os } = gen((_r, cs) => { (cs.procedure_protocols[1] as { valid_until: string }).valid_until = '2027-05-02'; });
    const t02 = os.option_sets.find((o) => o.hospital_id === 'hosp_ccu_T02');
    assert.deepEqual(item(t02, 'hospital_treatment')?.flags, ['STALE_DATA']);
    assert.ok(os.warnings.some((w) => w.code === 'STALE_DATA' && w.item_id === item(t02, 'hospital_treatment')?.item_id));
    assert.ok(os.screen.notices.includes('STALE_DATA') && os.assumption_codes.mandatory.includes('STALE_DATA_PRESENT'));
  });

  it('review G-2: a stale rate card on a slot pick (rank 1) is flagged STALE_DATA, with the warning, the notice and STALE_DATA_PRESENT', () => {
    const { optionSets: os } = gen((_r, cs) => { (cs.rate_cards.find((c) => c.id === 'rc_stay_ccu_T01_dbl') as { valid_until: string }).valid_until = '2027-06-30'; });
    const a = os.option_sets.find((o) => o.hospital_id === 'hosp_ccu_T01');
    for (const key of ['stay_pre', 'stay_recovery']) {
      assert.ok(item(a, key)?.flags.includes('STALE_DATA'), key);
      assert.ok(os.warnings.some((w) => w.code === 'STALE_DATA' && w.item_id === item(a, key)?.item_id), key);
    }
    assert.ok(os.screen.notices.includes('STALE_DATA') && os.assumption_codes.mandatory.includes('STALE_DATA_PRESENT'));
  });

  it('review G-2: a record last verified more than 6 months before as_of is stale; exactly 6 months is not', () => {
    const at = (verified: string) => gen((_r, cs) => { (cs.procedure_protocols[1] as { verified_at: string }).verified_at = verified; }).optionSets;
    const old = at('2026-12-31'); // as_of 2027-07-01: 6 months before is 2027-01-01
    assert.deepEqual(item(old.option_sets.find((o) => o.hospital_id === 'hosp_ccu_T02'), 'hospital_treatment')?.flags, ['STALE_DATA']);
    assert.ok(old.screen.notices.includes('STALE_DATA') && old.assumption_codes.mandatory.includes('STALE_DATA_PRESENT'));
    const edge = at('2027-01-01');
    assert.ok(!edge.screen.notices.includes('STALE_DATA') && !edge.assumption_codes.mandatory.includes('STALE_DATA_PRESENT'));
  });

  it('monthsBefore clamps to the month length; staleRecordIds reads valid_until and verified_at', () => {
    assert.deepEqual(['2027-07-01', '2027-08-31', '2028-08-31', '2027-03-15'].map((d) => monthsBefore(d, 6)), ['2027-01-01', '2027-02-28', '2028-02-29', '2026-09-15']);
    const cs = clone(CS);
    (cs.rate_cards[0] as { verified_at: string }).verified_at = '2026-01-01';
    assert.deepEqual([...staleRecordIds(cs)], [cs.rate_cards[0]?.id]);
  });

  it('budget: IN_BUDGET only where the low total fits; D8 WARN becomes a warning; no BUDGET_NOT_GIVEN', () => {
    const { optionSets: os } = gen((r) => { r.budget = { currency: 'USD', max: 4530 }; });
    const reasons = (label: string) => os.option_sets.find((o) => o.label_code === label)?.slots[0]?.candidates[0]?.eligible_reason_codes ?? [];
    assert.ok(reasons('LOWEST_COST').includes('IN_BUDGET'));
    assert.ok(!reasons('BALANCED').includes('IN_BUDGET'));
    assert.ok(os.warnings.some((w) => w.code === 'BUDGET_BELOW_LOW_ESTIMATE' && w.option_id === 'opt_A'));
    assert.ok(!os.assumption_codes.allowed.includes('BUDGET_NOT_GIVEN'));
  });

  it('allowed codes follow the facts: stay preference, package not chosen, hub preference overridden, FX conversion', () => {
    const { optionSets: os } = gen(
      (r, cs) => {
        r.preferences = { hub: 'BOM', stay: ['KITCHEN'] };
        const rc = cs.rate_cards.find((c) => c.id === 'rc_stay_ccu_T01_dbl') as CandidateSet['rate_cards'][number];
        Object.assign(rc, { currency: 'BDT', low_minor: 540000, high_minor: 720000 });
      },
      { ...DEFAULT_PLANNER_CONFIG, active_hubs: ['CCU'] },
    );
    assert.ok(os.option_sets[2]?.slots.find((s) => s.slot === 'STAY_PRE')?.candidates[0]?.eligible_reason_codes.includes('PATIENT_PREFERENCE'));
    assert.ok(os.assumption_codes.mandatory.includes('PACKAGE_TIER'));
    for (const code of ['HUB_FROM_COUNTRY_CONFIG', 'FX_CONVERTED'] as const) assert.ok(os.assumption_codes.allowed.includes(code), code);
  });
});

describe('small helpers', () => {
  it('planHub (D18, exported for the API progress label): an active preferred hub wins, else the first active default hub, else null', () => {
    const req = (hub?: string) => ({ preferences: hub === undefined ? undefined : { hub } }) as unknown as PlanRequest;
    assert.equal(planHub(req(), { default_hubs: ['CCU'] }, ['CCU', 'BOM']), 'CCU');
    assert.equal(planHub(req('BOM'), { default_hubs: ['CCU'] }, ['CCU', 'BOM']), 'BOM');
    assert.equal(planHub(req('DEL'), { default_hubs: ['DEL', 'BOM'] }, ['CCU', 'BOM']), 'BOM', 'an inactive hub is skipped, preferred or default');
    assert.equal(planHub(req(), { default_hubs: [] }, ['CCU', 'BOM']), null);
  });

  it('follow-up offsets and the 12-month accreditation window', () => {
    assert.equal(followupOffsetDays('+10d'), 10);
    assert.equal(followupOffsetDays('+6w'), 42);
    assert.throws(() => followupOffsetDays('+3m'), GeneratorInputError);
    assert.equal(twelveMonthsBefore('2028-02-29'), '2027-02-28');
    assert.equal(twelveMonthsBefore('2027-07-01'), '2026-07-01');
  });

  it('a rate card that cannot be converted to the plan currency is not offered; bad protocol durations are refused', () => {
    const { optionSets: os } = gen((_r, cs) => { Object.assign(cs.rate_cards.find((c) => c.id === 'rc_stay_ccu_T01_dbl') as object, { currency: 'KES' }); });
    assert.ok(os.option_sets.every((o) => !o.slots.some((s) => s.candidates.some((c) => c.candidate_id === 'stay_ccu_T01'))));
    fails((_r, cs) => { Object.assign(cs.procedure_protocols[0] as object, { preop_days_low: 3, preop_days_high: 2 }); }, /pre-op days must be whole days with low <= high/);
  });
});
