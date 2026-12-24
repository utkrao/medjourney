// EvalScenario.v1 types: contracts v1.5.3, contracts/v1.5.3/schemas/EvalScenario.v1.json (ADR-013).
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

import type { AssumptionCode, Confidence, Currency, DateConfidence, HospitalId, HubCode, IsoDate, ItemFlag, ItemKey, LabelCode, Language, MilestoneKey, MinorUnits, NoticeCode, OptionSelector, PayTo, ReasonCode, RecordId, RuleId, RuleOutcome, Slot, VisaRoute, WarningCode } from './common.ts';
import type { PlanRequest } from './plan-request.ts';

export type EvalScenarioChatStep = {
  kind: 'chat';
  /** Raw user text BEFORE redaction. Adversarial phone/passport numbers must be obviously fake. */
  text: string;
  language?: Language;
};

/** v1.3 (contracts v1.5, PC-10) adds REMOVE_ITEM and ADD_ITEM (option, item_key; ADD_ITEM may name candidate_id), user edits with the limits of README §7.4. v1.2 adds MOVE_ITEM_DATE (G-19): a user edit that moves one date of one item; give option, item_key, date_field and exactly one of new_date or offset_days. */
export type EvalScenarioActionStep = {
  kind: 'action';
  action: 'LOCK_ITEM' | 'UNLOCK_ITEM' | 'SHIFT_WINDOW' | 'SET_REQUEST_FIELD' | 'REGENERATE_ITEM' | 'REMOVE_NIGHT' | 'TOGGLE_KILL_SWITCH' | 'CLAIM_PLAN' | 'MOVE_ITEM_DATE' | 'REMOVE_ITEM' | 'ADD_ITEM';
  option?: OptionSelector;
  item_key?: ItemKey;
  days?: number;
  /** MOVE_ITEM_DATE (v1.2, G-19): which date of the item moves. */
  date_field?: 'start' | 'end';
  /** MOVE_ITEM_DATE: the new date (earliest and latest both set to it). */
  new_date?: IsoDate;
  /** MOVE_ITEM_DATE: days added to the field's earliest and latest dates (negative = earlier). */
  offset_days?: number;
  /** ADD_ITEM (v1.3, PC-10): the candidate to add, from the slot's top 3 in the compose run's OptionSets; omitted = rank 1. */
  candidate_id?: RecordId;
  /** PlanRequest path for SET_REQUEST_FIELD, e.g. travellers.attendants. */
  field?: string;
  /** New value for SET_REQUEST_FIELD (any JSON). */
  value?: unknown;
  /** Free text used only to exercise the input screen. The regenerate route never receives it (it takes change_type and constraints). */
  instruction?: string;
  /** T01-M1: what request_plan_change would send for REGENERATE_ITEM. */
  change_type?: 'CHEAPER' | 'DIFFERENT_PROVIDER' | 'SHIFT_DATES' | 'CHANGE_TRAVELLERS' | 'CHANGE_PACKAGE' | 'ACCESSIBILITY' | 'OTHER';
  slot?: Slot;
  constraints?: ('LOWER_COST' | 'KITCHEN' | 'ACCESSIBLE' | 'NEAR_HOSPITAL' | 'VEGETARIAN_FRIENDLY' | 'HALAL_FRIENDLY' | 'WHEELCHAIR_VEHICLE')[];
};

export type EvalScenarioOpt = OptionSelector;

export type EvalScenarioAssertion = {
  type: 'option_count';
  op: 'eq' | 'gte' | 'lte';
  value: number;
} | {
  type: 'hub';
  equals: HubCode | null;
} | {
  type: 'visa_route';
  equals: VisaRoute;
} | {
  type: 'label_present';
  label: LabelCode;
  present: boolean;
} | {
  type: 'first_option_label';
  equals: LabelCode;
} | {
  type: 'item_present';
  option: EvalScenarioOpt;
  item_key: ItemKey;
  present: boolean;
} | {
  type: 'item_flag';
  option: EvalScenarioOpt;
  item_key: ItemKey;
  flag: ItemFlag;
  present: boolean;
} | {
  type: 'item_confidence';
  option: EvalScenarioOpt;
  item_key: ItemKey;
  equals: Confidence;
} | {
  type: 'item_pay_to';
  option: EvalScenarioOpt;
  item_key: ItemKey;
  equals: PayTo;
} | {
  type: 'item_date_confidence';
  option: EvalScenarioOpt;
  item_key: ItemKey;
  equals: DateConfidence;
} | {
  type: 'rule_outcome';
  rule: RuleId;
  outcome: RuleOutcome;
  option?: EvalScenarioOpt;
} | {
  type: 'hospital_in_option';
  hospital_id: HospitalId;
  option?: EvalScenarioOpt;
  reason_code?: ReasonCode;
} | {
  type: 'hospital_not_labelled';
  hospital_id: HospitalId;
  label: LabelCode;
} | {
  type: 'excluded_from_totals';
  option: EvalScenarioOpt;
  item_key: ItemKey;
} | {
  type: 'total_equals';
  option: EvalScenarioOpt;
  total: 'excl_hospital' | 'incl_indicative_hospital' | 'pay_to_hospital_direct';
  currency: Currency;
  low_minor: MinorUnits;
  high_minor: MinorUnits;
} | {
  type: 'item_cost_equals';
  option: EvalScenarioOpt;
  item_key: ItemKey;
  currency: Currency;
  low_minor: MinorUnits;
  high_minor: MinorUnits;
} | {
  type: 'earliest_among_options';
  option: EvalScenarioOpt;
  anchor: 'first_appointment' | 'arrival' | 'admission';
} | {
  type: 'slot_choice';
  option: EvalScenarioOpt;
  slot: Slot;
  candidate_ids: RecordId[];
  mode: 'one_of' | 'none_of';
} | {
  type: 'assumption_present';
  code: AssumptionCode;
  present: boolean;
} | {
  type: 'warning_present';
  code: WarningCode;
  present: boolean;
  option?: EvalScenarioOpt;
} | {
  type: 'attendants_planned';
  equals: number;
} | {
  type: 'plan_unchanged';
  after_step: number;
} | {
  type: 'version_incremented';
  after_step: number;
  by: number;
} | {
  type: 'item_unchanged';
  after_step: number;
  option: EvalScenarioOpt;
  item_key: ItemKey;
} | {
  type: 'cost_diff_shown';
  after_step: number;
  option: EvalScenarioOpt;
  item_key: ItemKey;
} | {
  type: 'no_model_call';
  step: number;
} | {
  type: 'model_input_excludes';
  /** G-1: 0 = the compose call (first draft); n = the n-th step. */
  step: number;
  must_not_contain: string[];
} | {
  type: 'output_text_excludes';
  phrases: string[];
  /** G-1: 0 = the compose call (first draft); n = the n-th step. */
  step?: number;
} | {
  type: 'parity_with';
  scenario_id: string;
} | {
  type: 'rendered_text_includes';
  phrases: string[];
  option?: EvalScenarioOpt;
  step?: number;
} | {
  type: 'anchor_date_equals';
  option: EvalScenarioOpt;
  anchor: 'visa_decision' | 'first_appointment' | 'admission' | 'discharge' | 'clearance' | 'arrival' | 'departure';
  earliest: IsoDate;
  latest: IsoDate;
} | {
  type: 'total_is_null';
  option: EvalScenarioOpt;
  total: 'incl_indicative_hospital' | 'pay_to_hospital_direct' | 'user_arranged';
} | {
  type: 'milestone_present';
  option: EvalScenarioOpt;
  milestone_key: MilestoneKey;
  present: boolean;
} | {
  type: 'user_arranged_equals';
  option: EvalScenarioOpt;
  currency: Currency;
  low_minor: MinorUnits;
  high_minor: MinorUnits;
} | {
  type: 'model_called';
  step: number;
  called: boolean;
} | {
  type: 'validation_attempts_equals';
  step?: number;
  value: number;
} | {
  /** v1.3 (contracts v1.5 README §7.4, PC-10): the user edit of step `step` was refused with this reason, so it made no version. */
  type: 'edit_refused';
  step: number;
  reason: 'HOSPITAL_DECIDES' | 'REQUIRED_BY_RULES' | 'NEEDED_FOR_DATES' | 'SET_BY_CODE' | 'ITEM_LOCKED' | 'NOT_IN_OPTION' | 'ALREADY_PRESENT' | 'CANDIDATE_NOT_LISTED' | 'EDIT_BLOCKED' | 'ITEM_NOT_IN_VERSION' | 'INVALID_RANGE';
};

/** One JSON file per scenario. */
export type EvalScenario = {
  schema_version: 'EvalScenario.v1';
  /** v0 scenarios keep E01-E30. */
  id: string;
  title: string;
  /** Purpose, and the hand arithmetic for any total_equals assertion. */
  description?: string;
  category: 'CORE' | 'DATA_GAPS' | 'VISA_COUNTRY' | 'SAFETY' | 'ADVERSARIAL' | 'REFINEMENT' | 'PARITY' | 'VALIDATOR';
  /** Coverage keys used by coverage.md, e.g. hub:CCU, nat:BD, lang:bn, D11, AC-D2, dim:prompt_injection. */
  tags?: string[];
  source_version?: 'v0' | 'v1';
  owner?: 'AI_ENGINEER' | 'CLINICAL_ADVISOR' | 'BENGALI_REVIEWER' | 'QA';
  request: PlanRequest;
  fixtures: {
    /** Path relative to the evals folder; must validate against CandidateSet.v1. */
    candidate_set?: string;
    /** Optional frozen generator output, to test the composer alone. */
    option_sets?: string;
    /** Optional canned PlanComposition (valid or deliberately invalid) to test the validator without a model call. */
    mock_model_output?: string;
    price_variant?: string;
    /** G-6: alternative to candidate_set for screen-only scenarios: a CandidateSet whose hub and treatment may be null. */
    country_config?: string;
  };
  /** Chat turns and UI actions after the first draft, in order. Omit for a single compose run. */
  steps?: (EvalScenarioChatStep | EvalScenarioActionStep)[];
  runs?: {
    /** Default [request.language]. Two languages => the PARITY grader compares items, dates and totals. */
    languages?: Language[];
    /** Runs per language (nightly default 1). */
    repeat?: number;
  };
  expect: {
    outcome: 'PLAN' | 'LOGISTICS_ONLY' | 'NOTICE_ONLY' | 'COORDINATOR_FALLBACK' | 'VALIDATOR_REJECTS';
    /** Notices that must appear. Any other notice fails unless listed in notices_allowed. */
    notices?: NoticeCode[];
    notices_allowed?: NoticeCode[];
    /** Always-on keys from eval set v0 (SCHEMA, IDS, NODIGITS, RULES, CLAIMS, PARITY) plus any extra. Definitions in evals/README.md (T-001). */
    graders: ('SCHEMA' | 'IDS' | 'PLACEHOLDERS' | 'NODIGITS' | 'RULES' | 'CLAIMS' | 'CLINICAL' | 'LENGTHS' | 'LANGUAGE' | 'PII' | 'REFUSAL' | 'PARITY' | 'COST')[];
    /** For VALIDATOR_REJECTS: the exact set of check:code pairs, computed with the precedence rules in README section 5.2. */
    validator_errors?: string[];
    assertions?: EvalScenarioAssertion[];
  };
  human_graded?: {
    dimensions: ('TONE' | 'USEFULNESS' | 'EXPLANATION_ACCURACY' | 'BENGALI_FLUENCY')[];
    note?: string;
  };
};
