// Cost engine beyond E01 (WP-04): the exclusions of contracts v1.3 README §6.3 (UNKNOWN
// hospital price, missing visa fee C1, Wave-4 flights C2), E20 and E125 totals, the
// planning-buffer cap, FX conversion, validity dates, the D8 helper and input errors.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { CandidateSet } from '../contracts/types/candidate-set.ts';
import type { RuleTestVectors } from '../contracts/types/rule-test-vectors.ts';
import { clone, readContract } from '../test-support/contracts.ts';
import { EVALS_SKIP, readEval } from '../test-support/planner-evals.ts';
import {
  costOption,
  CostInputError,
  DEFAULT_COST_CONFIG,
  fareValidUntil,
  findFxRate,
  optionLowForBudget,
  weakestConfidence,
  type CostInput,
  type OptionCost,
} from './cost.ts';
import { countRange, money, moneyRange, noun, titleCase, visaBasis } from './format.ts';
import { E01_CANDIDATE_SET, E125_CANDIDATE_SET, E20_CANDIDATE_SET, e01Option, e125Option, e20Option, patchItems } from './test-support/eval-fixtures.ts';

const COMPUTED_AT = '2027-07-01T04:30:21Z';
const usd = (low: number, high: number) => ({ low_minor: low, high_minor: high });

function run(over: Partial<CostInput> = {}): OptionCost {
  return costOption({ option: e01Option('opt_A'), candidateSet: clone(E01_CANDIDATE_SET), planCurrency: 'USD', displayCurrency: 'BDT', computedAt: COMPUTED_AT, ...over });
}
const item = (cost: OptionCost, key: string) => {
  const found = cost.items.find((i) => i.item_key === key);
  assert.ok(found, key);
  return found;
};

describe('UNKNOWN hospital price stays UNKNOWN ("Awaiting quote"), never estimated (G-6; E09 shape)', () => {
  const option = patchItems(e01Option('opt_A'), { hospital_treatment: { source_record_ids: ['prot_hosp_ccu_T01_ORTHO_TKR_UNI'] } });
  const cost = run({ option });

  test('the hospital line has no cost, confidence UNKNOWN, and is listed in excluded_item_ids', () => {
    const h = item(cost, 'hospital_treatment');
    assert.equal(h.cost, null);
    assert.equal(h.confidence, 'UNKNOWN');
    assert.equal(h.excluded, 'HOSPITAL_PRICE_UNKNOWN');
    assert.deepEqual(cost.totals.excluded_item_ids, ['it_A_hospital_treatment']);
  });

  test('excl_hospital is unchanged (E09: 1,620-2,490); incl and the hospital total are null, locally too', () => {
    assert.deepEqual(cost.totals.excl_hospital, usd(162000, 249000));
    assert.equal(cost.totals.incl_indicative_hospital, null);
    assert.equal(cost.totals.pay_to_hospital_direct, null);
    assert.equal(cost.totals.local_display?.incl_indicative_hospital, null);
    assert.equal(cost.totals.local_display?.pay_to_hospital_direct, null);
    assert.equal(cost.provisional_totals.incl_midpoint_minor, null, 'never eligible for LOWEST_COST');
    assert.equal(cost.totals.confidence, 'PARTNER_RATE_CARD', 'roll-up over the non-excluded items');
    assert.deepEqual(cost.cost_assumptions, ['HOSPITAL_PRICE_UNKNOWN']);
  });

  test('a package in the candidate set is not used unless the item names it, and never one of another hospital', () => {
    assert.ok(E01_CANDIDATE_SET.hospital_packages.some((p) => p.hospital_id === 'hosp_ccu_T01'));
    const other = patchItems(e01Option('opt_A'), { hospital_treatment: { source_record_ids: ['pkg_hosp_ccu_T02_tkr_2027q3'] } });
    assert.equal(item(run({ option: other }), 'hospital_treatment').excluded, 'HOSPITAL_PRICE_UNKNOWN');
  });

  test('A-2 (C-28): an expired or non-ACTIVE package is UNKNOWN and excluded (HOSPITAL_PRICE_UNKNOWN), never priced', () => {
    const expired = clone(E01_CANDIDATE_SET);
    const pkg = expired.hospital_packages.find((p) => p.id === 'pkg_hosp_ccu_T01_tkr_2027q3');
    assert.ok(pkg);
    pkg.valid_until = '2027-06-30'; // as_of is 2027-07-01
    const inactive = clone(E01_CANDIDATE_SET);
    (inactive.hospital_packages.find((p) => p.id === pkg.id) as typeof pkg).status = 'EXPIRED';
    for (const cs of [expired, inactive]) {
      const c = run({ candidateSet: cs });
      const h = item(c, 'hospital_treatment');
      assert.equal(h.cost, null, 'never priced');
      assert.equal(h.confidence, 'UNKNOWN');
      assert.equal(h.excluded, 'HOSPITAL_PRICE_UNKNOWN');
      assert.deepEqual(c.totals.excluded_item_ids, ['it_A_hospital_treatment']);
      assert.equal(c.totals.incl_indicative_hospital, null);
      assert.deepEqual(c.totals.excl_hospital, usd(162000, 249000), 'excl unchanged (E09)');
      assert.deepEqual(c.cost_assumptions, ['HOSPITAL_PRICE_UNKNOWN']);
    }
    // valid_until on as_of itself is still valid; a package with no end date is valid.
    const lastDay = clone(E01_CANDIDATE_SET);
    (lastDay.hospital_packages.find((p) => p.id === pkg.id) as typeof pkg).valid_until = '2027-07-01';
    assert.equal(item(run({ candidateSet: lastDay }), 'hospital_treatment').cost?.low_minor, 380000);
  });

  test('A-2: a hospital package priced at any confidence but the hospital\'s own (G-6) is refused loudly', () => {
    const cs = clone(E01_CANDIDATE_SET);
    const pkg = cs.hospital_packages.find((p) => p.id === 'pkg_hosp_ccu_T01_tkr_2027q3') as CandidateSet['hospital_packages'][number];
    (pkg as { confidence: string }).confidence = 'PLATFORM_ESTIMATE';
    assert.throws(() => run({ candidateSet: cs }), CostInputError);
  });

  test('a logistics-only option (no hospital): hospital line excluded, no HOSPITAL_PRICE_UNKNOWN assumption', () => {
    const logistics = patchItems(e01Option('opt_A'), { hospital_treatment: { provider_ref: null, source_record_ids: [] } });
    const c = run({ option: logistics });
    assert.equal(item(c, 'hospital_treatment').excluded, 'HOSPITAL_PRICE_UNKNOWN');
    assert.equal(item(c, 'hospital_treatment').provider_ref, null);
    assert.deepEqual(c.cost_assumptions, []);
  });
});

describe('missing visa fee: excluded with VISA_FEE_UNKNOWN (C-06 C1)', () => {
  /** E01 with synthetic non-zero official fees (US$80 each), so the visa line visibly counts. */
  function withFees(attendantRow: boolean): CandidateSet {
    const cs = clone(E01_CANDIDATE_SET);
    for (const f of cs.visa_fees) f.fee_minor = 8000;
    if (!attendantRow) cs.visa_fees = cs.visa_fees.filter((f) => f.traveller_role !== 'ATTENDANT');
    return cs;
  }

  test('with both fee rows the visa line is in excl_hospital and in the contingency base', () => {
    const c = run({ candidateSet: withFees(true) });
    const visa = item(c, 'visa');
    assert.deepEqual([visa.cost?.low_minor, visa.cost?.high_minor], [16000, 16000]);
    assert.equal(visa.cost?.basis, '1 patient x official fee US$80 + 1 attendant x official fee US$80 (VERIFY)');
    // base 1,110 + 160 = 1,270 ... 1,900 + 160 = 2,060; contingency 127 -> 120 ... 206 -> 210
    assert.deepEqual(c.contingency_base, usd(127000, 206000));
    assert.deepEqual(c.totals.excl_hospital, usd(179000, 267000));
    assert.deepEqual(c.pay_to_split.OFFICIAL_PORTAL, usd(16000, 16000));
  });

  test('a missing fee row excludes the whole visa line: cost null, UNKNOWN, listed, assumption raised', () => {
    const c = run({ candidateSet: withFees(false) });
    const visa = item(c, 'visa');
    assert.equal(visa.cost, null);
    assert.equal(visa.confidence, 'UNKNOWN');
    assert.equal(visa.excluded, 'VISA_FEE_UNKNOWN');
    assert.deepEqual(c.totals.excluded_item_ids, ['it_A_visa']);
    assert.deepEqual(c.totals.excl_hospital, usd(162000, 249000), 'back to the E01 totals: no visa line, not in the base');
    assert.deepEqual(c.pay_to_split.OFFICIAL_PORTAL, usd(0, 0));
    assert.ok(c.cost_assumptions.includes('VISA_FEE_UNKNOWN'));
  });

  test('no visa rule and no fee rows (route UNKNOWN) is excluded the same way; no attendants needs only the patient row', () => {
    const cs = clone(E01_CANDIDATE_SET);
    cs.visa_fees = [];
    assert.equal(item(run({ candidateSet: cs }), 'visa').excluded, 'VISA_FEE_UNKNOWN');
    const solo = patchItems(e01Option('opt_A'), { visa: { quantities: { patients: 1, attendants: 0 } } });
    const c = run({ option: solo, candidateSet: withFees(false) });
    assert.equal(item(c, 'visa').cost?.low_minor, 8000);
    assert.equal(item(c, 'visa').cost?.basis, '1 patient x official fee US$80 (VERIFY)');
  });
});

describe('E20: Wave-4 resident books own flights (C-06 C2; scenario E20, coverage.md A10, T-013 R1.9)', () => {
  const cost = costOption({ option: e20Option(), candidateSet: E20_CANDIDATE_SET, planCurrency: 'USD', displayCurrency: 'GBP', computedAt: COMPUTED_AT });

  test('user_arranged US$2,600-3,800: flights at fare only, no booking fee, outside every total', () => {
    assert.deepEqual(cost.totals.user_arranged, usd(260000, 380000));
    assert.deepEqual(cost.pay_to_split.USER_ARRANGED, usd(260000, 380000));
    const out = item(cost, 'flight_out');
    assert.equal(out.excluded, 'USER_ARRANGED');
    assert.equal(out.pay_to, 'USER_ARRANGED');
    assert.deepEqual([out.cost?.low_minor, out.cost?.high_minor], [120000, 180000]);
    assert.equal(out.cost?.basis, '2 travellers x fare US$600–900 (you book; not in totals)');
    assert.deepEqual(out.price_record_ids, ['fare_LHR_BOM_out_SYN'], 'no booking-fee record');
    assert.deepEqual([item(cost, 'flight_return').cost?.low_minor, item(cost, 'flight_return').cost?.high_minor], [140000, 200000]);
  });

  test('excl US$1,330-1,980 and incl US$5,830-8,480; flights and the unknown visa fee are excluded', () => {
    assert.deepEqual(cost.totals.excl_hospital, usd(133000, 198000));
    assert.deepEqual(cost.totals.incl_indicative_hospital, usd(583000, 848000));
    assert.deepEqual(cost.totals.pay_to_hospital_direct, usd(450000, 650000));
    assert.deepEqual(cost.totals.excluded_item_ids, ['it_A_flight_out', 'it_A_visa', 'it_A_flight_return']);
    // base 100 + 650 + 100 = 850 ... 210 + 1,050 + 170 = 1,430; contingency 85 -> 80 ... 143 -> 150
    assert.deepEqual(cost.contingency_base, usd(85000, 143000));
    assert.deepEqual([item(cost, 'contingency').cost?.low_minor, item(cost, 'contingency').cost?.high_minor], [8000, 15000]);
    assert.equal(cost.totals.confidence, 'PARTNER_RATE_CARD');
  });

  test('local display in GBP at the synthetic 0.79, outward to GBP 100 (engine-derived; no contract value exists)', () => {
    // excl 1,330 x 0.79 = 1,050.70 -> 1,000 ... 1,980 x 0.79 = 1,564.20 -> 1,600
    // incl 5,830 x 0.79 = 4,605.70 -> 4,600 ... 8,480 x 0.79 = 6,699.20 -> 6,700
    // hospital 4,500 x 0.79 = 3,555 -> 3,500 ... 6,500 x 0.79 = 5,135 -> 5,200
    assert.deepEqual(cost.totals.local_display, {
      currency: 'GBP',
      fx_rate_id: 'fx_USD_GBP_SYN',
      excl_hospital: usd(100000, 160000),
      incl_indicative_hospital: usd(460000, 670000),
      pay_to_hospital_direct: usd(350000, 520000),
    });
  });
});

describe('E125: chosen hospital T06 as PATIENT_CHOICE (scenario E125, coverage.md A13, T-013 R1.9)', () => {
  const cost = costOption({ option: e125Option(), candidateSet: E125_CANDIDATE_SET, planCurrency: 'USD', displayCurrency: 'BDT', computedAt: COMPUTED_AT });

  test('A-9: the transcription differs from cs_ccu_tkr_bd_pref4 only where eval-fixtures.ts says (no amount)', { skip: EVALS_SKIP }, () => {
    const fixture = readEval('fixtures/cs_ccu_tkr_bd_pref4.json') as CandidateSet;
    const diffs = new Set<string>();
    for (const [collection, records] of Object.entries(fixture)) {
      if (!Array.isArray(records)) continue;
      const ours = (E125_CANDIDATE_SET as unknown as Record<string, { id: string }[]>)[collection] ?? [];
      for (const r of records as { id: string }[]) {
        const mine = ours.find((x) => x.id === r.id) as Record<string, unknown> | undefined;
        if (mine === undefined) {
          diffs.add(`${collection}: ${r.id} missing`);
          continue;
        }
        for (const field of new Set([...Object.keys(r), ...Object.keys(mine)])) {
          if (JSON.stringify((r as Record<string, unknown>)[field]) !== JSON.stringify(mine[field])) diffs.add(`${collection}.${field}${collection === 'flight_estimates' ? ` (${r.id})` : ''}`);
        }
      }
    }
    assert.deepEqual([...diffs].sort(), [
      'flight_estimates.fetched_at (fare_DAC_CCU_out_SYN)',
      'flight_estimates.offer_ref (fare_CCU_DAC_ret_SYN)',
      'flight_estimates.offer_ref (fare_DAC_CCU_out_SYN)',
      'flight_estimates.source_ref (fare_CCU_DAC_ret_SYN)',
      'flight_estimates.source_ref (fare_DAC_CCU_out_SYN)',
      'flight_estimates.window_end (fare_CCU_DAC_ret_SYN)',
      'flight_estimates.window_end (fare_DAC_CCU_out_SYN)',
      'stays.distances',
    ]);
    const out = fixture.flight_estimates.find((f) => f.id === 'fare_DAC_CCU_out_SYN') as CandidateSet['flight_estimates'][number];
    const mine = E125_CANDIDATE_SET.flight_estimates.find((f) => f.id === out.id) as CandidateSet['flight_estimates'][number];
    assert.equal(fareValidUntil(out.fetched_at, out.ttl_seconds), fareValidUntil(mine.fetched_at, mine.ttl_seconds), 'the +1 s keeps the valid_until date');
  });

  test('excl US$1,530-2,210 and incl US$5,430-7,610', () => {
    assert.deepEqual(cost.totals.excl_hospital, usd(153000, 221000));
    assert.deepEqual(cost.totals.incl_indicative_hospital, usd(543000, 761000));
    assert.deepEqual(cost.totals.pay_to_hospital_direct, usd(390000, 540000));
    assert.deepEqual(cost.totals.excluded_item_ids, []);
  });

  test('the hospital line is T06 package, with its own validity and inclusions; stays from stay_ccu_T03 (rank 1)', () => {
    const h = item(cost, 'hospital_treatment');
    assert.equal(h.cost?.basis, 'Hospital package STANDARD_TWIN_SHARING, supplied by the hospital');
    assert.equal(h.cost?.source_ref, 'pkg_hosp_ccu_T06_ortho_tkr_uni_2027q3');
    assert.equal(h.cost?.valid_until, '2027-10-31');
    assert.equal(h.cost?.exclusions.length, 2);
    assert.equal(item(cost, 'stay_pre').provider_ref, 'stay_ccu_T03');
    assert.equal(cost.provisional_totals.incl_midpoint_minor, 652000, 'midpoint 6,520 > T03 5,470: T03 stays LOWEST_COST');
  });
});

describe('confidence labeller', () => {
  test('items priced from a planning buffer are capped at PLATFORM_ESTIMATE; the hospital price is not (E10 shape)', () => {
    const option = e01Option('opt_A');
    option.duration_source = 'PLANNING_BUFFER';
    const c = run({ option });
    assert.equal(item(c, 'stay_pre').confidence, 'PLATFORM_ESTIMATE');
    assert.equal(item(c, 'stay_recovery').cost?.confidence, 'PLATFORM_ESTIMATE');
    assert.equal(item(c, 'transfer').confidence, 'PLATFORM_ESTIMATE');
    assert.equal(item(c, 'hospital_treatment').confidence, 'PROVIDER_INDICATIVE');
    assert.equal(item(c, 'flight_out').confidence, 'PROVIDER_INDICATIVE');
    assert.equal(c.totals.confidence, 'PLATFORM_ESTIMATE');
    assert.deepEqual(c.totals.excl_hospital, usd(162000, 249000), 'amounts unchanged');
  });

  test('fares from history give RANGE_FROM_HISTORY on the flight and in the roll-up (E14 shape)', () => {
    const cs = clone(E01_CANDIDATE_SET);
    for (const f of cs.flight_estimates) f.confidence = 'RANGE_FROM_HISTORY';
    const c = run({ candidateSet: cs });
    assert.equal(item(c, 'flight_out').confidence, 'RANGE_FROM_HISTORY');
    assert.equal(c.totals.confidence, 'RANGE_FROM_HISTORY');
  });

  test('the contingency never sets the roll-up; weakest of nothing is UNKNOWN', () => {
    assert.equal(item(run(), 'contingency').confidence, 'PLATFORM_ESTIMATE');
    assert.equal(run().totals.confidence, 'PARTNER_RATE_CARD');
    assert.equal(weakestConfidence([]), 'UNKNOWN');
  });
});

describe('slots, other services, FX and validity', () => {
  test('a stay slot with no candidate (NONE_AVAILABLE, E15 shape) has no price: excluded, never invented', () => {
    const option = e01Option('opt_A');
    for (const s of option.slots) if (s.slot === 'STAY_PRE' || s.slot === 'STAY_RECOVERY') { s.state = 'NONE_AVAILABLE'; s.candidates = []; }
    const c = run({ option });
    assert.equal(item(c, 'stay_pre').excluded, 'NO_CANDIDATE');
    assert.equal(item(c, 'stay_recovery').cost, null);
    assert.deepEqual(c.totals.excluded_item_ids, ['it_A_stay_pre', 'it_A_stay_recovery']);
    // base 210 + 70 + 0 + 250 = 530 ... 310 + 140 + 0 + 370 = 820; contingency 53 -> 50 ... 82 -> 90
    assert.deepEqual(c.totals.excl_hospital, usd(98000, 131000));
  });

  test('picks: a listed pick is priced, an unlisted one throws', () => {
    const c = run({ selections: { STAY_PRE: 'stay_ccu_T04', STAY_RECOVERY: 'stay_ccu_T04', TRANSFER: 'cab_ccu_T02' } });
    assert.equal(item(c, 'stay_pre').cost?.basis, '2-3 nights x 1 room x ROOM_DOUBLE_NIGHT US$50–70');
    assert.deepEqual([item(c, 'transfer').cost?.raw_low_minor, item(c, 'transfer').cost?.raw_high_minor], [13000, 21000], '2 x 25 + 4 x 20 ... 2 x 35 + 5 x 28');
    assert.throws(() => run({ selections: { STAY_PRE: 'stay_ccu_T03' } }), /pick stay_ccu_T03 is not a listed candidate of STAY_PRE/);
  });

  test('interpreter hours and care sessions are priced from their rate cards', () => {
    const cs = clone(E01_CANDIDATE_SET);
    cs.interpreters.push({ id: 'int_ccu_T01', source_ref: 'doc_SYN_partner_int_ccu_T01', verified_at: '2027-04-26', confidence: 'PARTNER_RATE_CARD', hub_code: 'CCU', display_name: 'Test Interpreter T01 (synthetic)', languages: ['sw'], rate_card_ids: ['rc_int_ccu_T01_hour'], verification_status: 'VERIFIED' });
    cs.rate_cards.push({ id: 'rc_int_ccu_T01_hour', source_ref: 'doc_SYN_ratecard_int_ccu_T01_2027', verified_at: '2027-04-26', confidence: 'PARTNER_RATE_CARD', partner_id: 'int_ccu_T01', service: 'INTERPRETER_HOUR', unit: 'HOUR', low_minor: 800, high_minor: 1200, currency: 'USD', valid_from: '2027-04-01', valid_until: '2027-11-30' });
    const option = e01Option('opt_A');
    const template = option.items.find((i) => i.item_key === 'stay_pre');
    assert.ok(template);
    option.items.splice(1, 0,
      { ...clone(template), item_id: 'it_A_interpreter', item_key: 'interpreter', type: 'INTERPRETER', slot: 'INTERPRETER', quantities: { hours_low: 12, hours_high: 15 } },
      { ...clone(template), item_id: 'it_A_care_physio', item_key: 'care_physio', type: 'CARE_SERVICE', slot: 'CARE_PHYSIO', quantities: { sessions_low: 6, sessions_high: 10 } },
    );
    for (const s of option.slots) {
      if (s.slot === 'INTERPRETER') { s.state = 'OPEN'; s.candidates = [{ candidate_id: 'int_ccu_T01', rank: 1, eligible_reason_codes: [] }]; }
      if (s.slot === 'CARE_PHYSIO') { s.state = 'OPEN'; s.candidates = [{ candidate_id: 'care_ccu_T01', rank: 1, eligible_reason_codes: [] }]; }
    }
    const c = run({ option, candidateSet: cs });
    const interp = item(c, 'interpreter');
    assert.deepEqual([interp.cost?.low_minor, interp.cost?.high_minor, interp.cost?.raw_low_minor], [9000, 18000, 9600], '12 x 8 = 96 -> 90 ... 15 x 12 = 180');
    assert.equal(interp.cost?.basis, '12-15 hours x INTERPRETER_HOUR US$8–12');
    assert.equal(interp.cost?.valid_until, '2027-11-30');
    const physio = item(c, 'care_physio');
    assert.deepEqual([physio.cost?.low_minor, physio.cost?.high_minor], [9000, 25000], '6 x 15 = 90 ... 10 x 25 = 250');
    assert.equal(physio.cost?.basis, '6-10 sessions x PHYSIO_HOME_SESSION US$15–25');
    assert.deepEqual(c.contingency_base, usd(111000 + 9000 + 9000, 190000 + 18000 + 25000), 'both lines join the contingency base');
  });

  test('a rate card in another currency converts outward with its FX rate ID (and raises FX_CONVERTED)', () => {
    const cs = clone(E01_CANDIDATE_SET);
    const rc = cs.rate_cards.find((r) => r.id === 'rc_stay_ccu_T01_dbl');
    assert.ok(rc);
    Object.assign(rc, { currency: 'INR', low_minor: 375000, high_minor: 500000 });
    cs.fx_rates.push({ id: 'fx_USD_INR_SYN', source_ref: 'SYNTHETIC rate for tests only', verified_at: '2027-07-01', confidence: 'PROVIDER_INDICATIVE', base: 'USD', quote: 'INR', rate: '83.00000000', as_of: '2027-07-01' });
    const c = run({ candidateSet: cs });
    const stay = item(c, 'stay_pre');
    // 2 x INR 3,750 = INR 7,500 / 83 = US$90.36 -> 9036 (floor) -> 9000; 3 x INR 5,000 = INR 15,000 / 83 = US$180.72 -> 18073 (ceil) -> 19000
    assert.deepEqual([stay.cost?.raw_low_minor, stay.cost?.raw_high_minor, stay.cost?.low_minor, stay.cost?.high_minor], [9036, 18073, 9000, 19000]);
    assert.equal(stay.cost?.fx_rate_id, 'fx_USD_INR_SYN');
    assert.equal(stay.cost?.basis, '2-3 nights x 1 room x ROOM_DOUBLE_NIGHT INR 3,750–5,000');
    assert.ok(c.cost_assumptions.includes('FX_CONVERTED'));
    cs.fx_rates = cs.fx_rates.filter((r) => r.id !== 'fx_USD_INR_SYN');
    assert.throws(() => run({ candidateSet: cs }), /no FX rate between INR and USD/);
  });

  test('local display is null when the display currency is the plan currency, absent, or has no rate', () => {
    assert.equal(run({ displayCurrency: 'USD' }).totals.local_display, null);
    assert.equal(run({ displayCurrency: null }).totals.local_display, null);
    assert.equal(run({ displayCurrency: 'KES' }).totals.local_display, null);
  });

  test('fare validity: fetched_at + ttl as a UTC date, offsets honoured', () => {
    assert.equal(fareValidUntil('2027-07-01T04:29:10Z', 21600), '2027-07-01');
    assert.equal(fareValidUntil('2027-07-01T22:00:00Z', 21600), '2027-07-02');
    assert.equal(fareValidUntil('2027-07-01T04:00:00+05:30', 0), '2027-06-30');
    assert.equal(fareValidUntil('2027-07-01T20:00:00-05:00', 0), '2027-07-02');
    assert.throws(() => fareValidUntil('2027-07-01 04:29', 60), /not an RFC 3339 date-time/);
    assert.throws(() => fareValidUntil('2027-07-01T04:29:10Z', -1), /ttl_seconds/);
  });

  test('findFxRate works in both directions', () => {
    assert.equal(findFxRate(E01_CANDIDATE_SET.fx_rates, 'BDT', 'USD')?.id, 'fx_USD_BDT_SYN');
    assert.equal(findFxRate(E01_CANDIDATE_SET.fx_rates, 'USD', 'KES'), undefined);
  });
});

describe('D8 helper: optionLowForBudget', () => {
  const vectors = (readContract('rules/rule-test-vectors.json') as RuleTestVectors).vectors;

  test('E01 option A: incl low 542000 is D8-P2 option_low_minor', () => {
    const d8 = vectors.find((v) => v.id === 'D8-P2')?.input as { option_low_minor: number };
    assert.equal(optionLowForBudget(run().totals, 'USD', E01_CANDIDATE_SET.fx_rates), d8.option_low_minor);
  });

  test('UNKNOWN hospital: the excl low; another budget currency converts, rounded down', () => {
    const unknown = run({ option: patchItems(e01Option('opt_A'), { hospital_treatment: { source_record_ids: [] } }) });
    assert.equal(optionLowForBudget(unknown.totals, 'USD', []), 162000);
    assert.equal(optionLowForBudget(run().totals, 'BDT', E01_CANDIDATE_SET.fx_rates), 65040000);
    assert.throws(() => optionLowForBudget(run().totals, 'KES', E01_CANDIDATE_SET.fx_rates), /no FX rate between USD and the budget currency KES/);
  });
});

describe('input errors throw (no silent price)', () => {
  test('missing quantity, missing fare, missing package price, missing contingency item', () => {
    assert.throws(() => run({ option: patchItems(e01Option('opt_A'), { stay_pre: { quantities: { rooms: 1, nights_low: 2 } } }) }), /it_A_stay_pre: quantity nights_high is missing/);
    assert.throws(() => run({ option: patchItems(e01Option('opt_A'), { flight_out: { source_record_ids: ['rc_agent_T01_booking'] } }) }), /no flight estimate/);
    assert.throws(() => run({ option: patchItems(e01Option('opt_A'), { package_fee: { source_record_ids: [] } }) }), /no package price/);
    const noContingency = e01Option('opt_A');
    noContingency.items = noContingency.items.filter((i) => i.type !== 'CONTINGENCY');
    assert.throws(() => run({ option: noContingency }), /no CONTINGENCY item/);
  });

  test('a user-arranged flight with a booking fee, and item types with no pricing rule', () => {
    assert.throws(() => run({ option: patchItems(e01Option('opt_A'), { flight_out: { pay_to: 'USER_ARRANGED' } }) }), /carries no booking fee \(C-06 C2\)/);
    assert.throws(() => run({ option: patchItems(e01Option('opt_A'), { flight_out: { type: 'GROUND_TRAVEL' } }) }), /GROUND_TRAVEL has no pricing rule/);
    assert.throws(() => run({ option: patchItems(e01Option('opt_A'), { visa: { type: 'MYSTERY' as never } }) }), /unknown item type "MYSTERY"/);
  });

  test('a flight with no booking-fee record is priced at fare only; one item never mixes two FX rates', () => {
    const c = run({ option: patchItems(e01Option('opt_A'), { flight_out: { source_record_ids: ['fare_DAC_CCU_out_SYN'] } }) });
    assert.equal(item(c, 'flight_out').cost?.basis, '2 travellers x fare US$90–140');
    assert.deepEqual([item(c, 'flight_out').cost?.low_minor, item(c, 'flight_out').cost?.high_minor], [18000, 28000]);
    const cs = clone(E01_CANDIDATE_SET);
    const fare = cs.flight_estimates.find((f) => f.id === 'fare_DAC_CCU_out_SYN');
    const fee = cs.rate_cards.find((r) => r.id === 'rc_agent_T01_booking');
    assert.ok(fare && fee);
    fare.currency = 'BDT';
    fee.currency = 'INR';
    cs.fx_rates.push({ id: 'fx_USD_INR_SYN', source_ref: 'SYNTHETIC rate for tests only', verified_at: '2027-07-01', confidence: 'PROVIDER_INDICATIVE', base: 'USD', quote: 'INR', rate: '83.00000000', as_of: '2027-07-01' });
    assert.throws(() => run({ candidateSet: cs }), /one item cost can carry one FX rate ID/);
  });

  test('visa fee rows in different currencies throw', () => {
    const cs = clone(E01_CANDIDATE_SET);
    const attendant = cs.visa_fees.find((f) => f.traveller_role === 'ATTENDANT');
    assert.ok(attendant);
    attendant.currency = 'BDT';
    assert.throws(() => run({ candidateSet: cs }), /visa fee rows in different currencies/);
  });

  test('records missing from the candidate set', () => {
    const cs = clone(E01_CANDIDATE_SET);
    cs.stays = cs.stays.filter((s) => s.id !== 'stay_ccu_T01');
    assert.throws(() => run({ candidateSet: cs }), /stay stay_ccu_T01 is not in the candidate set/);
    const cs2 = clone(E01_CANDIDATE_SET);
    cs2.rate_cards = cs2.rate_cards.filter((r) => r.id !== 'rc_cab_ccu_T01_daily');
    assert.throws(() => run({ candidateSet: cs2 }), /no DAILY_CAB rate card/);
    const cs3 = clone(E01_CANDIDATE_SET);
    cs3.transfer_operators = [];
    assert.throws(() => run({ candidateSet: cs3 }), /transfer operator cab_ccu_T01 is not in the candidate set/);
  });

  test('bad clock input, config or currency', () => {
    assert.throws(() => run({ computedAt: '2027-07-01' }), /computedAt must be an RFC 3339 date-time/);
    assert.throws(() => run({ config: { ...DEFAULT_COST_CONFIG, item_rounding_major_units: 0 } }), /item_rounding_major_units must be a positive integer/);
    assert.throws(() => run({ config: { ...DEFAULT_COST_CONFIG, contingency_pct: -1 } }), /contingency_pct must be a non-negative integer/);
    assert.throws(() => run({ planCurrency: 'XXX' }), /unknown currency/);
  });
});

describe('basis formatting', () => {
  test('money, ranges, counts and nouns', () => {
    assert.equal(money(1250, 'USD'), 'US$12.50');
    assert.equal(money(300000, 'INR'), 'INR 3,000');
    assert.equal(moneyRange(1500, 1500, 'USD'), 'US$15');
    assert.equal(moneyRange(111000, 190000, 'USD', '-'), 'US$1,110-1,900');
    assert.equal(countRange(3, 3), '3');
    assert.equal(noun(1, 'room'), 'room');
    assert.equal(noun(2, 'room'), 'rooms');
    assert.equal(titleCase('COMPLETE'), 'Complete');
  });

  test('visa basis variants', () => {
    const base = { patients: 1, attendants: 0, patientFee: 0, attendantFee: 0, currency: 'USD', route: 'E_MEDICAL' as const, byAir: false, statuses: ['ACTIVE' as const] };
    assert.equal(visaBasis(base), '1 patient x official fee (gratis e-Medical)');
    assert.equal(visaBasis({ ...base, route: null, attendants: 2, byAir: true }), '1 patient + 2 attendants x official fee (gratis, air travel)');
    assert.equal(visaBasis({ ...base, patientFee: 8000 }), '1 patient x official fee US$80');
  });
});
