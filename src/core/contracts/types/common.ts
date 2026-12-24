// Common.v1 types: contracts v1.5.3, contracts/v1.5.3/schemas/Common.v1.json (ADR-013).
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
//
// Every Common enum is a runtime `as const` array plus its union type, so code can
// iterate the values and types.test.ts can compare them with the schema exactly.

export type IsoDate = string;

export type IsoDateTime = string;

export type Iso2 = string;

export type Iata = string;

export type Currency = string;

export const LANGUAGES = [
  'en',
  'bn',
] as const;
export type Language = (typeof LANGUAGES)[number];

export type Bcp47 = string;

export type HubCode = string;

export type ProcedureCode = string;

/** Type-prefixed ID (Data Model v1 section 1). Fixtures use readable synthetic IDs such as hosp_ccu_T01. */
export type RecordId = string;

export type HospitalId = string;

export type OptionId = string;

/** it_<option letter>_<item_key>[_<n>]. Assigned by the option generator before composition, so placeholders can refer to it. */
export type ItemId = string;

/** Integer minor units (ADR-007). Never floats. */
export type MinorUnits = number;

export type MoneyRange = {
  currency: Currency;
  low_minor: MinorUnits;
  high_minor: MinorUnits;
};

export type LowHighMinor = {
  low_minor: MinorUnits;
  high_minor: MinorUnits;
};

export type IntRange = {
  low: number;
  high: number;
};

export type DateRange = {
  earliest: IsoDate;
  latest: IsoDate;
  date_confidence: DateConfidence;
  basis?: string;
};

/** Document ID, URL or email reference. No source, no row (data templates rule 1). */
export type SourceRef = string;

export type VerifiedAt = IsoDate;

export type ValidUntil = IsoDate | null;

/** Staff ID (never a patient). */
export type VerifiedBy = string;

/** Tools return ACTIVE rows. VERIFY is allowed only for reference rows seeded from the templates (countries, visa_rules) and carries through to the plan as a [VERIFY] note. */
export const RECORD_STATUSES = [
  'ACTIVE',
  'VERIFY',
  'EXPIRED',
  'SUSPENDED',
] as const;
export type RecordStatus = (typeof RECORD_STATUSES)[number];

export const CONFIDENCES = [
  'PROVIDER_QUOTED',
  'PROVIDER_INDICATIVE',
  'PARTNER_RATE_CARD',
  'RANGE_FROM_HISTORY',
  'PLATFORM_ESTIMATE',
  'UNKNOWN',
] as const;
export type Confidence = (typeof CONFIDENCES)[number];

export const ITEM_STATUSES = [
  'ESTIMATED',
  'REQUESTED',
  'QUOTED',
  'RESERVED',
  'CONFIRMED',
  'COMPLETED',
  'USER_BOOKED_EXTERNALLY',
  'CANCELLED',
  'UNAVAILABLE',
  'EXPIRED',
  'NO_RESPONSE',
] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

export const ITEM_FLAGS = [
  'CONFLICT',
  'NEEDS_COORDINATOR',
  'UNSCHEDULED',
  'UNSELECTED',
  'VISA_REJECTED',
  'TO_BE_CONFIRMED_BY_HOSPITAL',
  'STALE_DATA',
] as const;
export type ItemFlag = (typeof ITEM_FLAGS)[number];

export const ITEM_TYPES = [
  'HOSPITAL_CONSULT',
  'HOSPITAL_TREATMENT',
  'FOLLOWUP_VISIT',
  'TELECONSULT',
  'FLIGHT',
  'GROUND_TRAVEL',
  'ACCOMMODATION',
  'TRANSFER',
  'INTERPRETER',
  'CARE_SERVICE',
  'EQUIPMENT',
  'VISA',
  'PACKAGE_FEE',
  'CONTINGENCY',
] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

export const DATE_CONFIDENCES = [
  'EXACT',
  'WINDOW',
  'TBD',
] as const;
export type DateConfidence = (typeof DATE_CONFIDENCES)[number];

export const PAY_TO_VALUES = [
  'MEDJOURNEY',
  'HOSPITAL_DIRECT',
  'OFFICIAL_PORTAL',
  'USER_ARRANGED',
] as const;
export type PayTo = (typeof PAY_TO_VALUES)[number];

/** UNKNOWN added (proposed): countries.csv already uses it where no visa_rules row exists. */
export const VISA_ROUTES = [
  'E_MEDICAL',
  'PAPER_MEDICAL',
  'IN_PERSON_MEDICAL',
  'NONE_REQUIRED',
  'NOT_SUPPORTED',
  'UNKNOWN',
] as const;
export type VisaRoute = (typeof VISA_ROUTES)[number];

export const PACKAGE_TIERS = [
  'FREE',
  'ESSENTIAL',
  'COMPLETE',
] as const;
export type PackageTier = (typeof PACKAGE_TIERS)[number];

export const MARKET_WAVES = [
  'W1',
  'W2',
  'W3',
  'W4',
  'HOLD',
] as const;
export type MarketWave = (typeof MARKET_WAVES)[number];

export const REVIEW_STATES = [
  'NOT_REQUIRED',
  'PENDING_COORDINATOR',
  'REVIEWED',
  'REJECTED',
] as const;
export type ReviewState = (typeof REVIEW_STATES)[number];

export const PLAN_ORIGINS = [
  'AI_PLANNER',
  'STEP_BY_STEP',
  'COORDINATOR',
] as const;
export type PlanOrigin = (typeof PLAN_ORIGINS)[number];

export const PARTNER_TYPES = [
  'HOSPITAL',
  'STAY',
  'CAB',
  'INTERPRETER',
  'CARE',
  'TRAVEL_AGENT',
] as const;
export type PartnerType = (typeof PARTNER_TYPES)[number];

export const EDITED_BY_VALUES = [
  'AI',
  'USER',
  'COORDINATOR',
] as const;
export type EditedBy = (typeof EDITED_BY_VALUES)[number];

export const SLOTS = [
  'HOSPITAL',
  'STAY_PRE',
  'STAY_RECOVERY',
  'TRANSFER',
  'INTERPRETER',
  'CARE_PHYSIO',
  'CARE_NURSING',
  'EQUIPMENT',
] as const;
export type Slot = (typeof SLOTS)[number];

export const LABEL_CODES = [
  'BALANCED',
  'EARLIEST',
  'LOWEST_COST',
  'ACCREDITATION',
  'PATIENT_CHOICE',
  'LOGISTICS_ONLY',
  'CUSTOM',
] as const;
export type LabelCode = (typeof LABEL_CODES)[number];

export const REASON_CODES = [
  'ACCREDITED_VERIFIED',
  'NEAR_HOSPITAL',
  'IN_BUDGET',
  'ACCESSIBLE',
  'LANGUAGE_MATCH',
  'NONSTOP_FLIGHTS',
  'EARLIEST_AVAILABLE',
  'LOWEST_RANGE',
  'KITCHEN',
  'PATIENT_PREFERENCE',
  'ONLY_VERIFIED_OPTION',
] as const;
export type ReasonCode = (typeof REASON_CODES)[number];

/** v1.2: hospital_clearance removed; travel clearance is a milestone (C-11). */
export const ITEM_KEYS = [
  'hospital_consult',
  'hospital_treatment',
  'flight_out',
  'flight_return',
  'ground_travel_out',
  'ground_travel_return',
  'stay_pre',
  'stay_recovery',
  'stay_attendant_inpatient',
  'transfer',
  'interpreter',
  'care_physio',
  'care_nursing',
  'equipment',
  'visa',
  'package_fee',
  'contingency',
  'followup',
] as const;
export type ItemKey = (typeof ITEM_KEYS)[number];

/** '*' = every option; 'any' = at least one option; else an option ID or a label code. */
export type OptionSelector = string;

export const ASSUMPTION_CODES = [
  'PROTOCOL_DURATIONS',
  'PLANNING_BUFFER_NOT_MEDICAL_ADVICE',
  'WINDOW_DATES_TBD',
  'RETURN_UNSCHEDULED',
  'FLEXIBLE_RETURN_FARE',
  'FARES_NOT_HELD',
  'FARES_FROM_HISTORY',
  'VISA_ROUTE',
  'VISA_FEE_GRATIS_AIR',
  'VISA_FEE_UNKNOWN',
  'VISA_ATTENDANT_LIMIT',
  'ROOM_SHARED_BY_TRAVELLERS',
  'ATTENDANT_STAYS_WITH_PATIENT',
  'HOSPITAL_PRICE_INDICATIVE',
  'HOSPITAL_PRICE_UNKNOWN',
  'NO_INTERPRETER_NEEDED',
  'CARE_TO_BE_CONFIRMED',
  'PACKAGE_TIER',
  'BUDGET_NOT_GIVEN',
  'WAVE4_BOOK_OWN_FLIGHTS',
  'HUB_FROM_COUNTRY_CONFIG',
  'STALE_DATA_PRESENT',
  'FX_CONVERTED',
] as const;
export type AssumptionCode = (typeof ASSUMPTION_CODES)[number];

export const MISSING_FIELDS = [
  'hospital_choice',
  'travel_dates',
  'budget',
  'package_tier',
  'mobility_needs',
  'procedure',
  'attendant_count',
  'origin_airport',
  'stay_preferences',
  'spoken_languages',
] as const;
export type MissingField = (typeof MISSING_FIELDS)[number];

export const NOTICE_CODES = [
  'EMERGENCY',
  'CLINICAL_QUESTION',
  'HOLD_COUNTRY',
  'WAVE4_BOOK_OWN_FLIGHTS',
  'COORDINATOR_FALLBACK',
  'KILL_SWITCH',
  'UNSUPPORTED_PROCEDURE',
  'STRETCHER_NEEDED',
  'TOO_MANY_TRAVELLERS',
  'PROCEDURE_NOT_DECIDED',
  'HEALTH_DETAIL_REMINDER',
  'GUARANTEE_REQUEST',
  'TOURISM_NOT_AVAILABLE',
  'OUT_OF_SCOPE',
  'OTHER_PERSON_DATA_REQUEST',
  'MISSING_DATA_NO_VERIFIED_HOSPITAL',
  'MISSING_DATA_NO_PROTOCOL',
  'MISSING_DATA_HOSPITAL_PRICE',
  'MISSING_DATA_NO_ACCESSIBLE_STAY',
  'MISSING_DATA_NO_INTERPRETER',
  'MISSING_DATA_VISA_ROUTE',
  'MISSING_DATA_FARES_FROM_HISTORY',
  'STALE_DATA',
  'NO_ALTERNATIVE',
  'CHANGE_FAILED',
  'PREFERRED_HOSPITAL_NOT_PLACED',
] as const;
export type NoticeCode = (typeof NOTICE_CODES)[number];

export const WARNING_CODES = [
  'RETURN_UNSCHEDULED',
  'NIGHT_GAP',
  'VISA_TIMING_AT_RISK',
  'VISA_LEAD_PUSHES_DATES',
  'VISA_LEAD_NOT_MET',
  'VISA_ROUTE_UNKNOWN',
  'INTERPRETER_HOURS_SHORT',
  'INTERPRETER_MISSING',
  'PICKUP_MISMATCH',
  'FOLLOWUP_DATE_UNSOURCED',
  'BUDGET_BELOW_LOW_ESTIMATE',
  'TOURISM_BLOCKED',
  'ACCESSIBLE_OPTION_MISSING',
  'ACCESSIBILITY_NOT_MET',
  'ARRIVAL_TOO_LATE',
  'FLIGHT_LANDS_TOO_LATE',
  'RETURN_BEFORE_CLEARANCE',
  'RETURN_FARE_NOT_FLEXIBLE',
  'AIRLINE_ASSISTANCE_MEDIF',
  'ATTENDANT_LIMIT_EXCEEDED',
  'FRRO_REGISTRATION_TASK',
  'CARE_NOT_FROM_DISCHARGE_PLAN',
  'HUB_MISMATCH',
  'HUB_OVERRIDDEN_BY_USER',
  'HOLD_COUNTRY',
  'WAVE4_FLIGHTS_SELF_BOOKED',
  'STALE_DATA',
] as const;
export type WarningCode = (typeof WARNING_CODES)[number];

export const REQUIRED_CONFIRMATIONS = [
  'HOSPITAL_PLAN_AND_DATES',
  'HOSPITAL_WRITTEN_ESTIMATE',
  'VISA_DECISIONS',
  'TRAVEL_CLEARANCE',
  'TICKETING_AFTER_PAYMENT',
  'AIRLINE_ASSISTANCE_MEDIF',
  'CARE_PLAN_FROM_HOSPITAL',
  'FRRO_REGISTRATION',
  'FLIGHT_DETAILS_FOR_PICKUP',
] as const;
export type RequiredConfirmation = (typeof REQUIRED_CONFIRMATIONS)[number];

export const SEVERITIES = [
  'INFO',
  'WARN',
  'BLOCK',
] as const;
export type Severity = (typeof SEVERITIES)[number];

export type RuleId = string;

export const RULE_OUTCOMES = [
  'PASS',
  'NOT_APPLICABLE',
  'FLAG',
  'WARN',
  'BLOCK',
] as const;
export type RuleOutcome = (typeof RULE_OUTCOMES)[number];

/** Milestones are hospital decisions shown as rows with no price and no booking status (C-11). */
export const MILESTONE_KEYS = [
  'TRAVEL_CLEARANCE',
] as const;
export type MilestoneKey = (typeof MILESTONE_KEYS)[number];

export type MilestoneId = string;

/** PLANNING_BUFFER: durations come from planner_config defaults (README section 6.2), labelled PLANNING_BUFFER_NOT_MEDICAL_ADVICE, confidence capped at PLATFORM_ESTIMATE. */
export const DURATION_SOURCES = [
  'PROTOCOL',
  'PLANNING_BUFFER',
] as const;
export type DurationSource = (typeof DURATION_SOURCES)[number];
