// RuleTestVectors.v1 types: contracts v1.5.4, contracts/v1.5.4/schemas/RuleTestVectors.v1.json (ADR-013).
//
// A hand-maintained TypeScript view of the schema. The schema is the contract of
// record and wins on any difference. Erasable syntax only (ADR-011).
// - Named parts of a schema are `<Schema><Def>` (CandidateSetHospital); Common.v1
//   parts keep their own names (HospitalId, LabelCode), and inline enums equal to a
//   Common enum use the Common type.
// - Patterns, lengths, numeric bounds and conditional rules (allOf if/then, oneOf,
//   anyOf of `required`) are not expressed here: the contract checker enforces them.
// - First drafted mechanically from the schema by a throwaway script (not shipped),
//   then edited by hand. types.test.ts checks every property name and enum value
//   against the schema copy; WP-12's tsc checks the examples against these types.

import type { DateConfidence, IsoDate, ItemFlag, ItemStatus, NoticeCode, PayTo, RecordId, RequiredConfirmation, RuleOutcome, WarningCode } from './common.ts';

/** v1.4 (A-8): the nested fact objects are closed ($defs of the schema). */
export type RuleTestVectorsSpan = { from: IsoDate; to: IsoDate };
export type RuleTestVectorsFollowup = { date_confidence: DateConfidence; source_kind: 'HOSPITAL_DOCUMENT' | 'PROTOCOL' | 'NONE' };
export type RuleTestVectorsChosenStay = { id: RecordId; step_free: boolean; accessible_room: boolean };
export type RuleTestVectorsChosenTransfer = { id: RecordId; wheelchair_vehicle: boolean };
export type RuleTestVectorsFlightLegTask = { leg: 'OUTBOUND' | 'RETURN'; required_confirmations: RequiredConfirmation[] };
export type RuleTestVectorsCareItem = { flags: ItemFlag[]; status: ItemStatus; plan_line_ref: string | null };
export type RuleTestVectorsFlightPayee = { pay_to: PayTo; booking_fee_minor: number };

/**
 * Per-rule fact names: the closed lists in the schema's allOf (T02-m8). Required
 * facts have no `?`. The schema leaves scalar fact values untyped, so they are `unknown`
 * here; WP-03 types them in its rule functions. v1.4 (A-8): the nested objects are typed.
 */
export type RuleTestVectorsFacts = {
  D1: { arrival_date: unknown; first_appointment_date: unknown; arrival_buffer_days?: unknown };
  D2: { arrival_date: unknown; departure_date: unknown; attendants: unknown; attendant_stay_in_hospital: unknown; stays: RuleTestVectorsSpan[]; inpatient: RuleTestVectorsSpan | null };
  D3: { return_fixed_date: unknown; return_flags: unknown; discharge_confirmed_date: unknown; clearance_confirmed_date: unknown };
  D4: { as_of: unknown; arrival_date: unknown; route: unknown; apply_min_days: unknown; apply_max_days: unknown; processing_buffer_days: unknown };
  D5: { interpreter_needed: unknown; visits_low?: unknown; hours_per_visit?: unknown; interpreter_hours_low?: unknown; interpreter_available?: unknown };
  D6: { pickup_date: unknown; pickup_airport?: unknown; flight_arrival_date?: unknown; flight_arrival_airport?: unknown; flight_details_known?: unknown; pickup_status?: unknown };
  D7: { followups: RuleTestVectorsFollowup[] };
  D8: { budget_max_minor: unknown; option_low_minor: unknown };
  D9: { tourism_items: unknown; tourism_requested: unknown; clinician_clearance: unknown };
  D10: { mobility: unknown; chosen_stays?: RuleTestVectorsChosenStay[]; chosen_transfers?: RuleTestVectorsChosenTransfer[]; accessible_stay_available?: unknown; accessible_transfer_available?: unknown };
  D11: { flight_arrival_date: unknown; first_appointment_date: unknown; min_days?: unknown };
  D12: { return_status: unknown; return_fare_type: unknown; clearance_confirmed: unknown; return_flags: unknown };
  D13: { mobility: unknown; post_op_return: unknown; flights: RuleTestVectorsFlightLegTask[] };
  D14: { as_of: unknown; route: unknown; processing_buffer_days: unknown; apply_min_days?: unknown; arrival_date?: unknown; timing_mode?: unknown; timing_from?: unknown; timing_to?: unknown; earliest_first_appointment?: unknown };
  D15: { attendants_requested: unknown; attendant_limit: unknown; attendants_planned: unknown; route?: unknown; attendant_limit_default?: unknown };
  D16: { arrival_date: unknown; departure_latest_date: unknown; threshold_days?: unknown; required_confirmations?: unknown };
  D17: { plan_mode: unknown; care_items: RuleTestVectorsCareItem[] };
  D18: { origin_country: unknown; default_hubs: unknown; active_hubs: unknown; preferred_hub: unknown; plan_hub: unknown };
  D19: { origin_wave: unknown; nationality_wave: unknown; plan_produced?: unknown };
  D20: { wave4_no_flight_packages: unknown; package_includes_flights?: unknown; flights?: RuleTestVectorsFlightPayee[] };
};

export type RuleTestVectorsRuleId = keyof RuleTestVectorsFacts;

/** One vector for one rule: the facts are that rule's closed list. */
export type RuleTestVectorsVector = {
  [R in RuleTestVectorsRuleId]: {
    id: string;
    rule: R;
    /** PASS = the rule holds (outcome PASS or NOT_APPLICABLE). FAIL = the rule fires (FLAG, WARN or BLOCK). */
    kind: 'PASS' | 'FAIL';
    /** Default AI_DRAFT. Some rules give a softer outcome after a user edit (decision table column 6, per outcome since v1.4: a FLAG never changes, A-3). */
    context?: 'AI_DRAFT' | 'USER_EDIT';
    title: string;
    /** v1.2 (T02-m8): per-rule fact names are closed lists (see allOf), so a misspelt fact fails validation instead of silently giving NOT_APPLICABLE. */
    input: RuleTestVectorsFacts[R];
    expect: {
      outcome: RuleOutcome;
      codes: (WarningCode | NoticeCode | ItemFlag | RequiredConfirmation)[];
    };
  };
}[RuleTestVectorsRuleId];

/** Each vector is one call of a pure rule function: facts in, outcome and codes out. Fact field names match the Inputs column of rules/dependency-rules.md. Rule functions never read the clock: 'as_of' is always a fact. */
export type RuleTestVectors = {
  schema_version: 'RuleTestVectors.v1';
  rules_version: string;
  note?: string;
  config_defaults: {
    arrival_buffer_days: number;
    flight_min_days_before_first_appointment: number;
    interpreter_hours_per_visit: number;
    frro_threshold_days: number;
    max_travellers_online: number;
    attendant_limit_default: number;
  };
  vectors: RuleTestVectorsVector[];
};
