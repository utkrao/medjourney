// OptionSets.v1 types: contracts v1.5.3, contracts/v1.5.3/schemas/OptionSets.v1.json (ADR-013).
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

import type { AssumptionCode, Bcp47, Currency, DateConfidence, DateRange, DurationSource, HospitalId, HubCode, IsoDate, ItemFlag, ItemId, ItemKey, ItemType, LabelCode, Language, LowHighMinor, MilestoneId, MilestoneKey, MissingField, NoticeCode, OptionId, PackageTier, PayTo, ReasonCode, RecordId, RequiredConfirmation, RuleId, Severity, Slot, VisaRoute, WarningCode } from './common.ts';

export type OptionSetsWarning = {
  code: WarningCode;
  severity: Severity;
  rule_ref: RuleId | null;
  option_id?: OptionId;
  item_id?: ItemId;
};

export type OptionSetsAnchors = {
  visa_decision: DateRange;
  first_appointment: DateRange;
  /** A_admission = A_surgery = first_appointment + preop_days. */
  admission: DateRange;
  discharge: DateRange;
  clearance: DateRange;
  arrival: DateRange;
  /** Earliest return = clearance + 1 day. Return stays UNSCHEDULED (D3, D12). */
  departure: DateRange;
};

export type OptionSetsItemDates = {
  start: IsoDate | null;
  start_latest: IsoDate | null;
  end: IsoDate | null;
  end_latest: IsoDate | null;
  date_confidence: DateConfidence;
};

/** Inputs for the cost engine. low pairs with the low rate, high with the high rate. */
export type OptionSetsQuantities = {
  travellers?: number;
  rooms?: number;
  nights_low?: number;
  nights_high?: number;
  airport_trips?: number;
  daily_days_low?: number;
  daily_days_high?: number;
  tickets?: number;
  hours_low?: number;
  hours_high?: number;
  sessions_low?: number;
  sessions_high?: number;
  patients?: number;
  attendants?: number;
};

/** v1.2 (T02-m8): each priced item type must carry the quantities the cost engine needs. */
export type OptionSetsItem = {
  item_id: ItemId;
  item_key: ItemKey;
  type: ItemType;
  slot: Slot | null;
  /** SLOT_SELECTION items get provider_ref from the model's selection. */
  fixed_by: 'GENERATOR' | 'SLOT_SELECTION' | 'LOCKED_BY_USER';
  provider_ref: RecordId | null;
  /** CandidateSet records this item is computed from (protocol, package, fare, rate card, visa rule...). */
  source_record_ids: RecordId[];
  dates: OptionSetsItemDates;
  flags: ItemFlag[];
  rule_refs: RuleId[];
  required_confirmations: RequiredConfirmation[];
  depends_on: ItemId[];
  quantities: OptionSetsQuantities;
  pay_to: PayTo;
};

export type OptionSetsSlotCandidate = {
  candidate_id: RecordId;
  rank: number;
  /** Computed by the generator (README section 6). The model may cite only these (validator V13). */
  eligible_reason_codes: ReasonCode[];
};

export type OptionSetsSlot = {
  slot: Slot;
  item_id: ItemId;
  required: boolean;
  /** NONE_AVAILABLE => item flagged NEEDS_COORDINATOR (e.g. no accessible stay, D10). NOT_NEEDED => no item (e.g. interpreter when languages match). */
  state: 'OPEN' | 'NONE_AVAILABLE' | 'NOT_NEEDED';
  not_needed_reason?: 'LANGUAGE_MATCH' | 'PACKAGE_TIER' | 'NO_MOBILITY_NEED';
  /** HOSPITAL has exactly one candidate (the generator's hospital for this label). */
  candidates: OptionSetsSlotCandidate[];
};

export type OptionSetsOptionSet = {
  option_set_id: OptionId;
  label_code: LabelCode;
  rank: number;
  hospital_id: HospitalId | null;
  hospital_state: 'SELECTED' | 'UNSELECTED';
  flags: ItemFlag[];
  selection_basis: {
    metric: 'BALANCED_SCORE' | 'EARLIEST_FIRST_APPOINTMENT' | 'LOWEST_INCL_MIDPOINT' | 'ACCREDITATION' | 'PATIENT_CHOICE' | 'LOGISTICS_ONLY';
    value: string;
    /** Equal-weight min-max score x 1000 (README section 6). Internal; never shown to the model. */
    balanced_score_milli: number | null;
  };
  anchors: OptionSetsAnchors;
  items: OptionSetsItem[];
  slots: OptionSetsSlot[];
  provisional_totals: {
    currency: Currency;
    excl_hospital: LowHighMinor;
    incl_indicative_hospital: LowHighMinor | null;
    pay_to_hospital_direct: LowHighMinor | null;
    /** Used to pick LOWEST_COST. null when the hospital price is UNKNOWN (not eligible for LOWEST_COST). */
    incl_midpoint_minor: number | null;
  };
  duration_source: DurationSource;
  milestones: OptionSetsMilestone[];
};

/** A hospital decision on the timeline (C-11). No price, no status, no confidence. */
export type OptionSetsMilestone = {
  milestone_id: MilestoneId;
  milestone_key: MilestoneKey;
  decided_by: 'HOSPITAL';
  dates: OptionSetsItemDates;
  depends_on: ItemId[];
  rule_refs: RuleId[];
  required_confirmations: RequiredConfirmation[];
};

/** Engine Spec sections 5-6. */
export type OptionSets = {
  schema_version: 'OptionSets.v1';
  option_sets_id: string;
  candidate_set_id: string;
  request_hash: string;
  generator_version: string;
  as_of: IsoDate;
  hub: HubCode;
  language: Language;
  package_tier: PackageTier;
  price_variant: string;
  travellers: {
    patients: 1;
    attendants_requested: number;
    /** min(requested, visa attendant_limit) - D15. */
    attendants_planned: number;
    /** ceil(travellers / 2) - Engine Spec section 7. */
    rooms: number;
    languages: Bcp47[];
    interpreter_needed: boolean;
    mobility: ('WALKING_AID' | 'WHEELCHAIR' | 'STRETCHER_NEEDED' | 'NONE')[];
  };
  visa: {
    visa_rule_id: string | null;
    route: VisaRoute;
    apply_min_days: number | null;
    apply_max_days: number | null;
    processing_buffer_days: number;
    /** v1.2 (T02-m1): visa anchor + 1 day = as_of + apply_min_days + processing_buffer_days + 1. Arrival must be strictly after the expected visa decision (D4 and D14 agree). */
    earliest_arrival: IsoDate;
  };
  screen: {
    result: 'OK' | 'EMERGENCY' | 'HOLD_COUNTRY' | 'UNSUPPORTED_PROCEDURE' | 'CLINICAL_QUESTION' | 'STRETCHER_NEEDED' | 'TOO_MANY_TRAVELLERS';
    notices: NoticeCode[];
  };
  assumption_codes: {
    /** The model must write one assumption for each (validator V14). */
    mandatory: AssumptionCode[];
    /** Superset of mandatory. The model may not use any other code. */
    allowed: AssumptionCode[];
  };
  /** v1.5 (Q13): the missing-information fields the model may name, computed from the request (README §6.4a); V14 refuses any other. */
  missing_info_fields: {
    allowed: MissingField[];
  };
  warnings: OptionSetsWarning[];
  option_sets: OptionSetsOptionSet[];
  /** Every placeholder the model may use in this run. Validator V4 checks against this list. */
  placeholders: string[];
};
