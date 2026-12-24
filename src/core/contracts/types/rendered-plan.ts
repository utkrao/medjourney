// RenderedPlan.v1 types: contracts v1.5.3, contracts/v1.5.3/schemas/RenderedPlan.v1.json (ADR-013).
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

import type { AssumptionCode, Confidence, Currency, DateConfidence, EditedBy, HospitalId, HubCode, IsoDate, IsoDateTime, ItemFlag, ItemId, ItemKey, ItemStatus, ItemType, LabelCode, Language, LowHighMinor, MilestoneId, MilestoneKey, MinorUnits, MissingField, NoticeCode, OptionId, PayTo, PlanOrigin, ReasonCode, RecordId, RecordStatus, RequiredConfirmation, ReviewState, RuleId, Slot, VisaRoute, WarningCode } from './common.ts';
import type { PlanRequest } from './plan-request.ts';
import type { OptionSetsWarning } from './option-sets.ts';

/** Data Model section 6.1 shape + proposed start_latest/end_latest for ranges (earliest in start/end). */
export type RenderedPlanDates = {
  start: IsoDate | null;
  start_latest: IsoDate | null;
  end: IsoDate | null;
  end_latest: IsoDate | null;
  date_confidence: DateConfidence;
  anchor: null | {
    item_id: ItemId;
    field: 'start' | 'end';
    offset_days: number;
  };
  tz: 'Asia/Kolkata';
};

/** Data Model section 6.2 item cost shape + proposed raw_low_minor/raw_high_minor and G-6 valid_until/inclusions/exclusions (DM-10). margin_minor is always null (C-12). */
export type RenderedPlanCost = {
  currency: Currency;
  low_minor: MinorUnits;
  high_minor: MinorUnits;
  raw_low_minor: MinorUnits;
  raw_high_minor: MinorUnits;
  confidence: Confidence;
  /** Code-written formula, e.g. '13-18 nights x ROOM_DOUBLE_NIGHT US$45-60'. */
  basis: string;
  fx_rate_id: RecordId | null;
  /** Always null until the founder sets a margin policy (C-12, G-7). No margin is shown in the planner UI. */
  margin_minor: null;
  source_ref: string;
  /** G-6 validity: the source record's valid_until (package, rate card) or the fare's fetched_at + ttl date. null for fixed fees with no end date. */
  valid_until: IsoDate | null;
  /** G-6, verbatim from the provider (hospital_packages). Empty when the source has none. */
  inclusions: string[];
  exclusions: string[];
};

/** Data Model section 6.2 totals shape + proposed confidence roll-up and local_display. */
export type RenderedPlanTotals = {
  currency: Currency;
  excl_hospital: LowHighMinor;
  incl_indicative_hospital: LowHighMinor | null;
  excluded_item_ids: ItemId[];
  pay_to_hospital_direct: LowHighMinor | null;
  /** Weakest confidence among non-excluded items (Engine Spec section 7). */
  confidence: Confidence;
  local_display: null | {
    currency: Currency;
    fx_rate_id: RecordId;
    excl_hospital: LowHighMinor;
    incl_indicative_hospital: LowHighMinor | null;
    pay_to_hospital_direct: LowHighMinor | null;
  };
  computed_at: IsoDateTime;
  engine_version: string;
  /** C-06 C2: flights the user books themselves (Wave-4), excluded from every total and from the contingency base, shown separately as 'Flights you book'. */
  user_arranged: LowHighMinor | null;
};

/** itinerary_items row (Data Model section 4) + proposed item_key and slot. */
export type RenderedPlanItem = {
  item_id: ItemId;
  item_key: ItemKey;
  slot: Slot | null;
  type: ItemType;
  provider_ref: RecordId | null;
  status: ItemStatus;
  flags: ItemFlag[];
  confidence: Confidence;
  source_ref: string;
  last_verified_at: IsoDate | null;
  dates: RenderedPlanDates;
  /** null for items whose cost sits in another line (e.g. consult inside the hospital package). */
  cost: RenderedPlanCost | null;
  pay_to: PayTo | null;
  depends_on: ItemId[];
  rule_refs: RuleId[];
  locked: boolean;
  edited_by: EditedBy;
  explain: {
    reason_codes: ReasonCode[];
    text_template: string | null;
  };
};

/** itinerary_options row (Data Model section 4) + proposed explain JSONB and flags. */
export type RenderedPlanOption = {
  option_id: OptionId;
  label_code: LabelCode;
  rank: number;
  hospital_id: HospitalId | null;
  flags: ItemFlag[];
  explain: {
    /** v1.3 (C-18): catalogue section 4 headline template for the option's label. */
    headline_template_id: string;
    /** v1.3: the catalogue headline with {{hospital:H}} set to the option's hospital ID (no model text). */
    headline_template: string;
    /** The model's one-sentence explanation, stored for audit; shown only when generated_by.explanation_shown is true (C-20). */
    text_template: string;
    reason_codes: ReasonCode[];
  };
  totals: RenderedPlanTotals;
  items: RenderedPlanItem[];
  milestones: RenderedPlanMilestone[];
};

export type RenderedPlanRenderedItem = {
  item_id: ItemId;
  title: string;
  provider_text: string | null;
  date_text: string;
  cost_text: string;
  status_text: string;
  confidence_text: string;
  note: string | null;
  includes_text: string | null;
  excludes_text: string | null;
  valid_until_text: string | null;
};

/** Amount text shown after each total's catalogue label (notice-templates.md section 6): excl_hospital -> tot_without_hospital.v1, incl_indicative_hospital -> tot_with_hospital.v1, pay_to_hospital_direct -> tot_hospital_direct.v1, user_arranged -> tot_user_arranged.v1; local_* = the same in the display currency. */
export type RenderedPlanRenderedTotals = {
  excl_hospital: string;
  incl_indicative_hospital: string;
  pay_to_hospital_direct: string;
  local_excl_hospital: string | null;
  local_incl_indicative_hospital: string | null;
  local_pay_to_hospital_direct: string | null;
  /** v1.3 (G-18): totals.user_arranged as shown (Wave-4 flights the user books, not in totals); null when not Wave-4. */
  user_arranged: string | null;
  /** v1.3 (G-18): the same in the display currency; null when not Wave-4 or no display currency. */
  local_user_arranged: string | null;
};

/** Resolved, localised text exactly as shown (proposed itinerary_versions.rendered JSONB, one entry per language). Produced by code from templates + engine numbers. */
export type RenderedPlanRendered = {
  language: Language;
  disclaimer_text: string | null;
  /** v1.3 (G-17): catalogue visa lines (vis_*.v1) for the plan's visa rule, in order: route line, in-person location line (vis_in_person_location.v1, IN_PERSON_MEDICAL with a location), apply-window line. */
  visa_lines: string[];
  options: {
    option_id: OptionId;
    /** v1.3: the resolved catalogue headline (hdl_*.v1) for the option's label. */
    headline: string;
    /** Resolved model explanation; null when generated_by.explanation_shown is false. */
    explanation: string | null;
    totals_text: RenderedPlanRenderedTotals;
    items: RenderedPlanRenderedItem[];
    /** Code-rendered from the selected reason codes using the catalogue's 'Why this?' templates (notice-templates.md section 5). The safe default for the unsupported-claims gate (T01-M3). */
    why_lines: string[];
    milestones: RenderedPlanRenderedMilestone[];
  }[];
  /** v1.3: resolved catalogue sentences, in the order of the top-level assumptions[] (the badge comes from the same template ID). */
  assumptions: string[];
  /** v1.3: resolved catalogue lines, in the order of the top-level missing_info[]. */
  missing_info: string[];
  /** The model's questions with placeholders resolved: the only model-written text shown in a compose result (C-18). */
  clarifying_questions: string[];
  /** The notice text exactly as shown when this version was created, slots filled; never re-rendered (v1.4, T05-m6). */
  notices: {
    code: NoticeCode;
    text: string;
  }[];
  /** v1.4 (PC-2): one entry per top-level warnings[] entry, same order: the chip as shown, or shown false with text null. */
  warnings: RenderedPlanRenderedWarning[];
};

/** v1.4 (PC-2): one warning chip as the user saw it (catalogue section 2 display rules, D32). */
export type RenderedPlanRenderedWarning = {
  code: WarningCode;
  option_id: OptionId | null;
  item_id: ItemId | null;
  text: string | null;
  shown: boolean;
};

/** C-11: a hospital decision row with no price, no status and no confidence (proposed itinerary_options.milestones, DM-7). */
export type RenderedPlanMilestone = {
  milestone_id: MilestoneId;
  milestone_key: MilestoneKey;
  decided_by: 'HOSPITAL';
  dates: RenderedPlanDates;
  depends_on: ItemId[];
  rule_refs: RuleId[];
};

export type RenderedPlanRenderedMilestone = {
  milestone_id: MilestoneId;
  title: string;
  tag: string;
  date_text: string;
};

/** Structured plan (persisted in the Data Model v1 section 4 tables and section 6 JSONB shapes) plus the resolved text for one language under 'rendered'. */
export type RenderedPlan = {
  schema_version: 'RenderedPlan.v1';
  plan_id: string;
  itinerary_id: string;
  version: number;
  parent_version: number | null;
  created_at: IsoDateTime;
  created_by: EditedBy;
  origin: PlanOrigin;
  /** Closed beta: always PENDING_COORDINATOR. */
  review_state: ReviewState;
  ai_trace_id: string | null;
  generated_by: {
    mode: 'AI_DRAFT' | 'COORDINATOR' | 'STEP_BY_STEP' | 'NONE';
    model: string | null;
    /** Differs from model when server-side fallback answered (usage.iterations has a fallback_message entry). */
    answered_by_model: string | null;
    effort: 'low' | 'medium' | 'high' | 'xhigh' | 'max' | null;
    prompt_version: string | null;
    schema_version: string | null;
    generator_version: string;
    rules_version: string;
    cost_engine_version: string;
    /** Feature flag show_model_explanation (default false in v1.2; README section 5.4). When false the user sees only code-rendered 'Why this?' lines. */
    explanation_shown: boolean;
  };
  language: Language;
  /** NOTICE_ONLY: emergency, hold country, unsupported procedure etc. - options is empty. COORDINATOR_FALLBACK: generation or validation failed after retries, or the kill switch is on. */
  outcome: 'PLAN' | 'LOGISTICS_ONLY' | 'NOTICE_ONLY' | 'COORDINATOR_FALLBACK';
  disclaimer_code: 'AI_DRAFT_NOT_CONFIRMED' | 'COORDINATOR_DRAFT' | 'NONE';
  as_of: IsoDate;
  inputs_snapshot: PlanRequest;
  candidate_set_id: string | null;
  option_sets_id: string | null;
  hub: HubCode | null;
  visa: null | {
    route: VisaRoute;
    visa_rule_id: string | null;
    apply_min_days: number | null;
    apply_max_days: number | null;
    earliest_arrival: IsoDate | null;
    attendants_planned: number;
    source_status: RecordStatus;
    /** v1.3 (G-17): visa_rules.in_person_location, verbatim; rendered by vis_in_person_location.v1. */
    in_person_location: string | null;
  };
  currency: {
    plan_currency: Currency;
    display_currency: Currency | null;
    fx_rate_id: RecordId | null;
    fx_rate: string | null;
  };
  assumptions: {
    code: AssumptionCode;
    /** v1.3 (C-18): catalogue section 3 template; badge and sentence come from it. */
    template_id: string;
    /** v1.3: the catalogue sentence with its [SLOT]s unfilled (no model text). */
    text_template: string;
    source_ids: RecordId[];
  }[];
  missing_info: {
    field: MissingField;
    /** v1.3 (C-18): catalogue section 3a template. */
    template_id: string;
    /** v1.3: the catalogue line (no model text). */
    why_template: string;
  }[];
  /** Model text (validated by V4, V6-V11): the only model-written text shown to the user in a compose result (C-18). */
  clarifying_questions: string[];
  notices: {
    code: NoticeCode;
    template_id: string;
  }[];
  warnings: OptionSetsWarning[];
  required_confirmations: {
    code: RequiredConfirmation;
    item_ids: ItemId[];
  }[];
  options: RenderedPlanOption[];
  rendered: RenderedPlanRendered;
  validation: {
    passed: boolean;
    attempts: number;
    checks_run: string[];
    failures: {
      attempt: number;
      check: string;
      code: string;
      path: string;
    }[];
  };
};
