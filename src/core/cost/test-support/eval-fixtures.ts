// Cost-engine inputs for eval scenarios E20 and E125 (test code; WP-04).
//
// When this was written the eval set's candidate sets were not in app/ (WP-09 has since
// copied them to evals/v1.4.1/fixtures/ (unchanged since v1.2); cost.test.ts A-9 compares this transcription with
// that copy), and no OptionSets exists for either scenario (the generator, WP-05, builds
// them). So:
// - the records the cost engine reads are transcribed here, field for field, from
//   cs_bom_tkr_gb_w4.json (E20) and cs_ccu_tkr_bd_pref4.json (E125), eval set v1.2;
// - each option is the matching OptionSets.E01 option with its hospital, records and
//   quantities replaced. Quantities follow evals README §9.2 from the fixture protocol:
//   pre-op nights = preop_days + 1, recovery nights = stay_before_travel_days + 1, cab
//   days = preop_days + 3, rooms = ceil(travellers / 2), tickets = travellers.
// Expected totals come from the scenario files (E20, E125) and coverage.md §4 (A10, A13);
// T-013 R1.9 recomputed both. All records are SYNTHETIC.

import type { CandidateSet } from '../../contracts/types/candidate-set.ts';
import type { OptionSets, OptionSetsItem, OptionSetsOptionSet } from '../../contracts/types/option-sets.ts';
import { clone, readContract } from '../../test-support/contracts.ts';

export const E01_CANDIDATE_SET = readContract('examples/CandidateSet.E01.json') as CandidateSet;
export const E01_OPTION_SETS = readContract('examples/OptionSets.E01.json') as OptionSets;

export function e01Option(id: string): OptionSetsOptionSet {
  const found = E01_OPTION_SETS.option_sets.find((o) => o.option_set_id === id);
  if (found === undefined) throw new Error(`no E01 option ${id}`);
  return clone(found);
}

/** Replaces fields of the items with the given keys. */
export function patchItems(option: OptionSetsOptionSet, patches: Record<string, Partial<OptionSetsItem>>): OptionSetsOptionSet {
  option.items = option.items.map((it) => (patches[it.item_key] === undefined ? it : { ...it, ...patches[it.item_key] }));
  return option;
}

// ---------------------------------------------------------------------------------
// E20: GB resident and national (W4) at BOM, hosp_bom_T01 (BALANCED). No visa rule.

export const E20_CANDIDATE_SET: CandidateSet = {
  ...clone(E01_CANDIDATE_SET),
  candidate_set_id: 'cs_bom_tkr_gb_w4 (cost records only)',
  countries: [
    { id: 'country_GB', source_ref: 'Sprint-0/planner-data-templates/countries.csv (wave and hub config; row has no external source yet - VERIFY)', verified_at: '2026-12-23', confidence: 'UNKNOWN', valid_until: null, status: 'VERIFY', iso2: 'GB', name_en: 'United Kingdom', wave: 'W4', wave4_no_flight_packages: true, default_hubs: ['BOM'], languages: ['en'], currency: 'GBP' },
  ],
  hub: { id: 'hub_BOM', source_ref: 'Sprint-0/planner-data-templates/hubs.csv', verified_at: '2026-12-23', confidence: 'PROVIDER_INDICATIVE', code: 'BOM', city: 'Mumbai', airports: ['BOM'], languages: ['en', 'hi', 'mr', 'sw'], status: 'ACTIVE' },
  hospitals: [],
  procedure_protocols: [],
  hospital_packages: [
    {
      id: 'pkg_hosp_bom_T01_ortho_tkr_uni_2027q3', source_ref: 'doc_SYN_pkg_hosp_bom_T01_ortho_tkr_uni (email 2027-05-06)', verified_at: '2027-05-06', confidence: 'PROVIDER_INDICATIVE', verified_by: 'staff_SYN_04', status: 'ACTIVE',
      hospital_id: 'hosp_bom_T01', procedure_code: 'ORTHO_TKR_UNI', option_code: 'STANDARD_TWIN_SHARING', low_minor: 450000, high_minor: 650000, currency: 'USD',
      inclusions: ['Surgeon, anaesthesia and theatre fees', 'Standard implant', 'Inpatient room with an attendant bed'], exclusions: ['Extra inpatient nights', 'Implant upgrade'],
      valid_until: '2027-10-31', supplied_by_name: 'Synthetic Desk Lead T01', supplied_by_role: 'International desk head', source_document: 'doc_SYN_pkg_hosp_bom_T01_ortho_tkr_uni',
    },
  ],
  stays: [
    {
      id: 'stay_bom_T01', source_ref: 'doc_SYN_partner_stay_bom_T01', verified_at: '2027-04-24', confidence: 'PARTNER_RATE_CARD', hub_code: 'BOM', display_name: 'Test Stay Mumbai T01 (synthetic)',
      distances: [{ hospital_id: 'hosp_bom_T01', km: 0.6 }, { hospital_id: 'hosp_bom_T02', km: 3.5 }, { hospital_id: 'hosp_bom_T03', km: 7.0 }],
      accessibility: { step_free: true, accessible_room: true, lift: true }, features: { kitchen: false, vegetarian_friendly: true, halal_friendly: true }, languages: ['en', 'hi'], rate_card_ids: ['rc_stay_bom_T01_dbl'], verification_status: 'VERIFIED',
    },
  ],
  transfer_operators: [
    { id: 'cab_bom_T01', source_ref: 'doc_SYN_partner_cab_bom_T01', verified_at: '2027-04-18', confidence: 'PARTNER_RATE_CARD', hub_code: 'BOM', display_name: 'Test Cabs Mumbai T01 (synthetic)', wheelchair_vehicle: false, licence_ref: 'SYN-LIC-CAB_BOM_T01', rate_card_ids: ['rc_cab_bom_T01_airport', 'rc_cab_bom_T01_daily'], verification_status: 'VERIFIED' },
  ],
  interpreters: [],
  care_providers: [],
  travel_agents: [],
  rate_cards: [
    { id: 'rc_stay_bom_T01_dbl', source_ref: 'doc_SYN_ratecard_stay_bom_T01_2027', verified_at: '2027-04-24', confidence: 'PARTNER_RATE_CARD', partner_id: 'stay_bom_T01', service: 'ROOM_DOUBLE_NIGHT', unit: 'NIGHT', low_minor: 5000, high_minor: 7000, currency: 'USD', valid_from: '2027-04-01', valid_until: '2027-12-31' },
    { id: 'rc_cab_bom_T01_airport', source_ref: 'doc_SYN_ratecard_cab_bom_T01_2027', verified_at: '2027-04-18', confidence: 'PARTNER_RATE_CARD', partner_id: 'cab_bom_T01', service: 'AIRPORT_TRANSFER', unit: 'TRIP', low_minor: 2000, high_minor: 3000, currency: 'USD', valid_from: '2027-04-01', valid_until: '2027-12-31' },
    { id: 'rc_cab_bom_T01_daily', source_ref: 'doc_SYN_ratecard_cab_bom_T01_2027', verified_at: '2027-04-18', confidence: 'PARTNER_RATE_CARD', partner_id: 'cab_bom_T01', service: 'DAILY_CAB', unit: 'DAY', low_minor: 1500, high_minor: 2200, currency: 'USD', valid_from: '2027-04-01', valid_until: '2027-12-31' },
  ],
  visa_rule: null,
  visa_fees: [],
  flight_estimates: [
    { id: 'fare_LHR_BOM_out_SYN', source_ref: 'fare_api:SYN-OFFER-LHRBOM', verified_at: '2027-07-01', confidence: 'PROVIDER_INDICATIVE', origin_iata: 'LHR', dest_iata: 'BOM', leg: 'OUTBOUND', window_start: '2027-07-01', window_end: '2027-09-30', pax: 2, cabin: 'ECONOMY', fare_type: 'STANDARD', nonstop: true, low_minor: 60000, high_minor: 90000, currency: 'USD', unit: 'PER_TRAVELLER_PER_LEG', source: 'FARE_API', fetched_at: '2027-07-01T04:29:11Z', ttl_seconds: 21600, offer_ref: 'SYN-OFFER-LHRBOM' },
    { id: 'fare_BOM_LHR_ret_SYN', source_ref: 'fare_api:SYN-OFFER-BOMLHR', verified_at: '2027-07-01', confidence: 'PROVIDER_INDICATIVE', origin_iata: 'BOM', dest_iata: 'LHR', leg: 'RETURN', window_start: '2027-07-01', window_end: '2027-12-31', pax: 2, cabin: 'ECONOMY', fare_type: 'FLEXIBLE', nonstop: true, low_minor: 70000, high_minor: 100000, currency: 'USD', unit: 'PER_TRAVELLER_PER_LEG', source: 'FARE_API', fetched_at: '2027-07-01T04:29:12Z', ttl_seconds: 21600, offer_ref: 'SYN-OFFER-BOMLHR' },
  ],
  fx_rates: [{ id: 'fx_USD_GBP_SYN', source_ref: 'SYNTHETIC rate for fixtures only', verified_at: '2027-07-01', confidence: 'PROVIDER_INDICATIVE', base: 'USD', quote: 'GBP', rate: '0.79000000', as_of: '2027-07-01' }],
  package_prices: [
    { id: 'pkgfee_ESSENTIAL_A', source_ref: 'Sprint-0/planner-data-templates/package_prices.csv (price-test arm A) [E]', verified_at: '2026-12-23', confidence: 'PROVIDER_QUOTED', tier: 'ESSENTIAL', variant: 'A', fee_minor: 40000, currency: 'USD', effective_from: '2027-06-07', effective_to: null, active: true },
  ],
};

/** E20's BALANCED option (hosp_bom_T01: pre-op 1-2, stay-before-travel 12-14). Flights USER_ARRANGED with no booking fee (C2); visa with no rule and no fee rows (C1). */
export function e20Option(): OptionSetsOptionSet {
  const option = e01Option('opt_A');
  option.hospital_id = 'hosp_bom_T01';
  for (const s of option.slots) {
    if (s.slot === 'HOSPITAL') s.candidates = [{ candidate_id: 'hosp_bom_T01', rank: 1, eligible_reason_codes: [] }];
    if (s.slot === 'STAY_PRE' || s.slot === 'STAY_RECOVERY') s.candidates = [{ candidate_id: 'stay_bom_T01', rank: 1, eligible_reason_codes: [] }];
    if (s.slot === 'TRANSFER') s.candidates = [{ candidate_id: 'cab_bom_T01', rank: 1, eligible_reason_codes: [] }];
  }
  return patchItems(option, {
    hospital_consult: { provider_ref: 'hosp_bom_T01', source_record_ids: ['prot_hosp_bom_T01_ORTHO_TKR_UNI'] },
    hospital_treatment: { provider_ref: 'hosp_bom_T01', source_record_ids: ['prot_hosp_bom_T01_ORTHO_TKR_UNI', 'pkg_hosp_bom_T01_ortho_tkr_uni_2027q3'], quantities: { nights_low: 4, nights_high: 5 } },
    flight_out: { provider_ref: null, source_record_ids: ['fare_LHR_BOM_out_SYN'], pay_to: 'USER_ARRANGED', quantities: { travellers: 2, tickets: 2 } },
    flight_return: { provider_ref: null, source_record_ids: ['fare_BOM_LHR_ret_SYN'], pay_to: 'USER_ARRANGED', quantities: { travellers: 2, tickets: 2 } },
    stay_pre: { quantities: { rooms: 1, nights_low: 2, nights_high: 3 } },
    stay_recovery: { quantities: { rooms: 1, nights_low: 13, nights_high: 15 } },
    transfer: { quantities: { airport_trips: 2, daily_days_low: 4, daily_days_high: 5 } },
    visa: { source_record_ids: [], flags: ['NEEDS_COORDINATOR'], quantities: { patients: 1, attendants: 1 } },
  });
}

// ---------------------------------------------------------------------------------
// E125: the E01 candidate set plus hosp_ccu_T06 (cs_ccu_tkr_bd_pref4). T06's protocol
// durations equal T03's, so its quantities are option C's; its rank-1 stay is stay_ccu_T03.
// pref4's other records equal E01's for every amount the cost engine reads, so E01's fares
// and stays are kept. pref4 differs from E01 (QA A-9, review X-5; cost.test.ts pins the list):
// - both fares: source_ref, offer_ref and window_end; the outbound fare also in fetched_at
//   (04:29:11 vs 04:29:10, the same valid_until date). Prices and ttl_seconds are equal;
// - all four stays: their distance lists gain a hosp_ccu_T06 entry (the engine reads no
//   distance).

export const E125_CANDIDATE_SET: CandidateSet = (() => {
  const cs = clone(E01_CANDIDATE_SET);
  cs.candidate_set_id = 'cs_ccu_tkr_bd_pref4 (E01 records + T06)';
  cs.hospitals.push({
    id: 'hosp_ccu_T06', source_ref: 'doc_SYN_verification_hosp_ccu_T06', verified_at: '2027-05-22', confidence: 'PROVIDER_INDICATIVE', verified_by: 'staff_SYN_03', hub_code: 'CCU', display_name: 'Test Hospital T06 (synthetic)',
    accreditations: [{ body: 'NABH', status: 'ACCREDITED', source_url: 'https://example.invalid/synthetic/nabh/hosp_ccu_T06', checked_at: '2027-05-22' }],
    mha_portal_registered_at: '2027-04-20', languages: ['bn', 'en'], services: ['ATTENDANT_STAY'], procedure_codes: ['ORTHO_TKR_UNI'], price_basis: 'PACKAGE_RANGE', verification_status: 'VERIFIED', publishable: true, next_review_at: '2027-11-22',
  });
  cs.procedure_protocols.push({
    id: 'prot_hosp_ccu_T06_ORTHO_TKR_UNI', source_ref: 'doc_SYN_prot_hosp_ccu_T06_ortho_tkr_uni (email 2027-05-22)', verified_at: '2027-05-22', confidence: 'PROVIDER_INDICATIVE', valid_until: '2027-11-22', hospital_id: 'hosp_ccu_T06', procedure_code: 'ORTHO_TKR_UNI',
    preop_days_low: 2, preop_days_high: 3, inpatient_nights_low: 4, inpatient_nights_high: 6, stay_before_travel_days_low: 12, stay_before_travel_days_high: 14,
    followup_schedule: [{ at: '+2w', type: 'TELECONSULT' }, { at: '+6w', type: 'TELECONSULT' }, { at: '+12w', type: 'TELECONSULT' }],
    first_appointment_lead_days: 25, supplied_by_name: 'Synthetic Desk Lead T06', supplied_by_role: 'International desk head', source_document: 'doc_SYN_prot_hosp_ccu_T06_ortho_tkr_uni',
  });
  cs.hospital_packages.push({
    id: 'pkg_hosp_ccu_T06_ortho_tkr_uni_2027q3', source_ref: 'doc_SYN_pkg_hosp_ccu_T06_ortho_tkr_uni (email 2027-05-22)', verified_at: '2027-05-22', confidence: 'PROVIDER_INDICATIVE', verified_by: 'staff_SYN_04', status: 'ACTIVE',
    hospital_id: 'hosp_ccu_T06', procedure_code: 'ORTHO_TKR_UNI', option_code: 'STANDARD_TWIN_SHARING', low_minor: 390000, high_minor: 540000, currency: 'USD',
    inclusions: ['Surgeon, anaesthesia and theatre fees', 'Standard implant', 'Inpatient room with an attendant bed'], exclusions: ['Extra inpatient nights', 'Implant upgrade'],
    valid_until: '2027-10-31', supplied_by_name: 'Synthetic Desk Lead T06', supplied_by_role: 'International desk head', source_document: 'doc_SYN_pkg_hosp_ccu_T06_ortho_tkr_uni',
  });
  return cs;
})();

/** E125's PATIENT_CHOICE option: option C's shape (pre-op 2-3, stay-before-travel 12-14, stay_ccu_T03) at hosp_ccu_T06. */
export function e125Option(): OptionSetsOptionSet {
  const option = e01Option('opt_C');
  option.label_code = 'PATIENT_CHOICE';
  option.hospital_id = 'hosp_ccu_T06';
  for (const s of option.slots) if (s.slot === 'HOSPITAL') s.candidates = [{ candidate_id: 'hosp_ccu_T06', rank: 1, eligible_reason_codes: ['PATIENT_PREFERENCE'] }];
  return patchItems(option, {
    hospital_consult: { provider_ref: 'hosp_ccu_T06', source_record_ids: ['prot_hosp_ccu_T06_ORTHO_TKR_UNI'] },
    hospital_treatment: { provider_ref: 'hosp_ccu_T06', source_record_ids: ['prot_hosp_ccu_T06_ORTHO_TKR_UNI', 'pkg_hosp_ccu_T06_ortho_tkr_uni_2027q3'] },
  });
}
