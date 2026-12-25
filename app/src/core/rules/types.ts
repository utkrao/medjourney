// Rule engine types (WP-03; contracts v1.3 rules/dependency-rules.md, rules-1.2.0).
//
// Each rule is a pure function `facts -> { outcome, codes }`. Fact names are the
// closed lists in RuleTestVectors.v1 (WP-02's RuleTestVectorsFacts, typed `unknown`
// there); the types below give each fact its value type. Dates are ISO strings,
// money is integer minor units, `as_of` is always a fact (no clock).
// Erasable syntax only (ADR-011).

import type {
  IsoDate,
  ItemFlag,
  ItemStatus,
  NoticeCode,
  RequiredConfirmation,
  RuleOutcome,
  VisaRoute,
  WarningCode,
} from '../contracts/types/common.ts';
import type { RuleTestVectorsFacts } from '../contracts/types/rule-test-vectors.ts';

export const RULE_IDS = [
  'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10',
  'D11', 'D12', 'D13', 'D14', 'D15', 'D16', 'D17', 'D18', 'D19', 'D20',
] as const;
export type RuleId = (typeof RULE_IDS)[number];

/** AI_DRAFT (default) or USER_EDIT: column 5 or 6 of the decision table. */
export type RuleContext = 'AI_DRAFT' | 'USER_EDIT';

/** A rule code is a warning, notice, item flag or required confirmation (RuleTestVectors `expect.codes`). */
export type RuleCode = WarningCode | NoticeCode | ItemFlag | RequiredConfirmation;

/** What every rule function returns: exactly the shape of a vector's `expect`. */
export type RuleResult = { outcome: RuleOutcome; codes: RuleCode[] };

/**
 * Config defaults (decision table "Config defaults"; RuleTestVectors `config_defaults`).
 * Per hub and procedure in `planner_config` (DM-13), never hard-coded in a rule: a
 * fact given in the input wins over the config value.
 */
export type RulesConfig = {
  arrival_buffer_days: number;
  flight_min_days_before_first_appointment: number;
  interpreter_hours_per_visit: number;
  frro_threshold_days: number;
  max_travellers_online: number;
  attendant_limit_default: number;
};

/** The rules version of the decision table this module implements (RenderedPlan generated_by.rules_version; rules.test.ts checks it against the vectors file). */
export const RULES_VERSION = 'rules-1.2.0';

/** The decision table's defaults. rules.test.ts checks they equal the vectors file's `config_defaults`. */
export const DEFAULT_RULES_CONFIG: Readonly<RulesConfig> = Object.freeze({
  arrival_buffer_days: 1,
  flight_min_days_before_first_appointment: 1,
  interpreter_hours_per_visit: 3,
  frro_threshold_days: 180,
  max_travellers_online: 5,
  attendant_limit_default: 2,
});

export type Span = { from: IsoDate; to: IsoDate };
export type Mobility = 'WALKING_AID' | 'WHEELCHAIR' | 'STRETCHER_NEEDED' | 'NONE';
export type FlightLeg = 'OUTBOUND' | 'RETURN';
export type FollowupSourceKind = 'HOSPITAL_DOCUMENT' | 'PROTOCOL' | 'NONE';
export type TimingMode = 'EXACT' | 'WINDOW' | 'FLEXIBLE';

// Typed facts per rule. Each is `RuleTestVectorsFacts[R] & {...}`: the key set comes
// from WP-02 (the schema's closed list), the value types from the decision table.
// FACT_KEYS in facts-check.ts repeats the key sets for run-time checks, and
// facts-check.test.ts compares them with the schema copy.

export type D1Facts = RuleTestVectorsFacts['D1'] & { arrival_date: IsoDate | null; first_appointment_date: IsoDate | null; arrival_buffer_days?: number };
export type D2Facts = RuleTestVectorsFacts['D2'] & { arrival_date: IsoDate | null; departure_date: IsoDate | null; attendants: number; attendant_stay_in_hospital: boolean; stays: Span[]; inpatient: Span | null };
export type D3Facts = RuleTestVectorsFacts['D3'] & { return_fixed_date: IsoDate | null; return_flags: ItemFlag[]; discharge_confirmed_date: IsoDate | null; clearance_confirmed_date: IsoDate | null };
export type D4Facts = RuleTestVectorsFacts['D4'] & { as_of: IsoDate; arrival_date: IsoDate | null; route: VisaRoute | null; apply_min_days: number | null; apply_max_days: number | null; processing_buffer_days: number | null };
export type D5Facts = RuleTestVectorsFacts['D5'] & { interpreter_needed: boolean; visits_low?: number | null; hours_per_visit?: number; interpreter_hours_low?: number | null; interpreter_available?: boolean };
export type D6Facts = RuleTestVectorsFacts['D6'] & { pickup_date: IsoDate | null; pickup_airport?: string | null; flight_arrival_date?: IsoDate | null; flight_arrival_airport?: string | null; flight_details_known?: boolean; pickup_status?: ItemStatus };
export type D7Facts = RuleTestVectorsFacts['D7'] & { followups: { date_confidence: 'EXACT' | 'WINDOW' | 'TBD'; source_kind: FollowupSourceKind }[] };
export type D8Facts = RuleTestVectorsFacts['D8'] & { budget_max_minor: number | null; option_low_minor: number | null };
export type D9Facts = RuleTestVectorsFacts['D9'] & { tourism_items: number; tourism_requested: boolean; clinician_clearance: boolean };
export type D10Facts = RuleTestVectorsFacts['D10'] & {
  mobility: Mobility[];
  chosen_stays?: { id: string; step_free: boolean; accessible_room: boolean }[];
  chosen_transfers?: { id: string; wheelchair_vehicle: boolean }[];
  accessible_stay_available?: boolean;
  accessible_transfer_available?: boolean;
};
export type D11Facts = RuleTestVectorsFacts['D11'] & { flight_arrival_date: IsoDate | null; first_appointment_date: IsoDate | null; min_days?: number };
export type D12Facts = RuleTestVectorsFacts['D12'] & { return_status: ItemStatus | null; return_fare_type: 'STANDARD' | 'FLEXIBLE' | null; clearance_confirmed: boolean; return_flags: ItemFlag[] };
export type D13Facts = RuleTestVectorsFacts['D13'] & { mobility: Mobility[]; post_op_return: boolean; flights: { leg: FlightLeg; required_confirmations: RequiredConfirmation[] }[] };
export type D14Facts = RuleTestVectorsFacts['D14'] & {
  as_of: IsoDate;
  route: VisaRoute | null;
  processing_buffer_days: number | null;
  apply_min_days?: number | null;
  arrival_date?: IsoDate | null;
  timing_mode?: TimingMode;
  timing_from?: IsoDate | null;
  timing_to?: IsoDate | null;
  earliest_first_appointment?: IsoDate | null;
};
export type D15Facts = RuleTestVectorsFacts['D15'] & { attendants_requested: number; attendant_limit: number | null; attendants_planned: number; route?: VisaRoute | null; attendant_limit_default?: number };
export type D16Facts = RuleTestVectorsFacts['D16'] & { arrival_date: IsoDate | null; departure_latest_date: IsoDate | null; threshold_days?: number; required_confirmations?: RequiredConfirmation[] };
export type D17Facts = RuleTestVectorsFacts['D17'] & { plan_mode: 'DRAFT' | 'CONFIRMED'; care_items: { flags: ItemFlag[]; status: ItemStatus; plan_line_ref: string | null }[] };
export type D18Facts = RuleTestVectorsFacts['D18'] & { origin_country: string; default_hubs: string[]; active_hubs: string[]; preferred_hub: string | null; plan_hub: string | null };
export type D19Facts = RuleTestVectorsFacts['D19'] & { origin_wave: string; nationality_wave: string; plan_produced?: boolean };
export type D20Facts = RuleTestVectorsFacts['D20'] & { wave4_no_flight_packages: boolean; package_includes_flights?: boolean; flights?: { pay_to: string; booking_fee_minor: number }[] };

/** The typed facts of every rule, by rule ID. */
export type RuleFacts = {
  D1: D1Facts; D2: D2Facts; D3: D3Facts; D4: D4Facts; D5: D5Facts;
  D6: D6Facts; D7: D7Facts; D8: D8Facts; D9: D9Facts; D10: D10Facts;
  D11: D11Facts; D12: D12Facts; D13: D13Facts; D14: D14Facts; D15: D15Facts;
  D16: D16Facts; D17: D17Facts; D18: D18Facts; D19: D19Facts; D20: D20Facts;
};

/** A rule function: facts in, outcome and codes out. No clock, no I/O. */
export type RuleFn<R extends RuleId> = (facts: RuleFacts[R], context?: RuleContext, config?: RulesConfig) => RuleResult;
