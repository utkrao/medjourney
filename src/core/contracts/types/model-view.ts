// ModelView.v1 types: contracts v1.5.3, contracts/v1.5.3/schemas/ModelView.v1.json (ADR-013).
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

import type { AssumptionCode, Bcp47, Confidence, DateConfidence, DurationSource, HospitalId, HubCode, Iso2, ItemFlag, ItemId, ItemKey, LabelCode, MilestoneId, MilestoneKey, MissingField, NoticeCode, OptionId, PackageTier, ProcedureCode, ReasonCode, RecordId, RecordStatus, RequiredConfirmation, Slot, VisaRoute, WarningCode } from './common.ts';

/** Letters and punctuation only: no digits. */
export type ModelViewWordText = string;

export type ModelViewId = RecordId;

/** Request projection. No counts (has_attendants is a boolean), no dates, no budget amount, no age band. */
export type ModelViewP0 = {
  origin_country: Iso2;
  nationality: Iso2;
  procedure_code: ProcedureCode;
  procedure_not_sure: boolean;
  has_attendants: boolean;
  mobility: ('WALKING_AID' | 'WHEELCHAIR' | 'STRETCHER_NEEDED' | 'NONE')[];
  languages: Bcp47[];
  timing_mode: 'EXACT' | 'WINDOW' | 'FLEXIBLE';
  budget_given: boolean;
  priority: 'BALANCED' | 'EARLIEST' | 'LOWEST_COST' | 'ACCREDITATION' | null;
  stay_preferences: ('NEAR_HOSPITAL' | 'KITCHEN' | 'ACCESSIBLE' | 'VEGETARIAN_FRIENDLY' | 'HALAL_FRIENDLY')[];
  package: PackageTier;
  preferred_hospital_ids: HospitalId[];
};

/** Candidate projection: attributes only. No display names, prices, rates, km, dates, URLs, supplier names, inclusions or exclusions. */
export type ModelViewP1 = {
  hub: {
    code: HubCode;
    city: ModelViewWordText;
  } | null;
  treatment: {
    code: ProcedureCode;
    name_en: ModelViewWordText;
  } | null;
  self_booked_flights_only: boolean;
  visa: {
    route: VisaRoute;
    in_person_location: ModelViewWordText | null;
    source_status: RecordStatus;
  } | null;
  hospitals: {
    id: HospitalId;
    accreditation_bodies: ('JCI' | 'NABH' | 'NABL')[];
    languages: Bcp47[];
    services: ('PICKUP' | 'INTERPRETER' | 'ATTENDANT_STAY' | 'INTL_DESK')[];
    price_basis: 'PACKAGE_RANGE' | 'QUOTE_ONLY' | 'UNKNOWN';
  }[];
  stays: {
    id: ModelViewId;
    near_hospital_ids: HospitalId[];
    step_free: boolean;
    accessible_room: boolean;
    kitchen: boolean;
    languages: Bcp47[];
  }[];
  transfer_operators: {
    id: ModelViewId;
    wheelchair_vehicle: boolean;
  }[];
  interpreters: {
    id: ModelViewId;
    languages: Bcp47[];
  }[];
  care_providers: {
    id: ModelViewId;
    services: ('PHYSIO_HOME_SESSION' | 'NURSING_VISIT' | 'WALKER_RENTAL_WEEK' | 'WHEELCHAIR_RENTAL_WEEK')[];
  }[];
  flights: {
    leg: 'OUTBOUND' | 'RETURN';
    nonstop: boolean;
    fare_type: 'STANDARD' | 'FLEXIBLE';
    confidence: Confidence;
  }[];
};

/** Option-set projection. No dates, money, scores, ranks or quantities. Candidates are listed in rank order. */
export type ModelViewP2 = {
  hub: HubCode | null;
  package_tier: PackageTier;
  interpreter_needed: boolean;
  visa_route: VisaRoute;
  duration_source: DurationSource;
  warning_codes: WarningCode[];
  /** v1.5 (Q13): OptionSets.missing_info_fields.allowed, the only fields the model may name in missing_info (validator V14). */
  missing_info_fields: MissingField[];
  option_sets: {
    option_set_id: OptionId;
    label_code: LabelCode;
    hospital_id: HospitalId | null;
    hospital_state: 'SELECTED' | 'UNSELECTED';
    flags: ItemFlag[];
    items: {
      item_id: ItemId;
      item_key: ItemKey;
      date_confidence: DateConfidence;
      flags: ItemFlag[];
      required_confirmations: RequiredConfirmation[];
    }[];
    milestones: {
      milestone_id: MilestoneId;
      milestone_key: MilestoneKey;
    }[];
    slots: {
      slot: Slot;
      item_id: ItemId;
      state: 'OPEN' | 'NONE_AVAILABLE' | 'NOT_NEEDED';
      candidates: {
        candidate_id: ModelViewId;
        eligible_reason_codes: ReasonCode[];
      }[];
    }[];
  }[];
};

/** Plan summary for the chat route. No numbers, dates or names. */
export type ModelViewP3 = {
  options: {
    option_id: OptionId;
    label_code: LabelCode;
    hospital_id: HospitalId | null;
    selections: {
      slot: Slot;
      candidate_id: ModelViewId;
    }[];
    items: {
      item_id: ItemId;
      item_key: ItemKey;
      flags: ItemFlag[];
      locked: boolean;
    }[];
    milestones: {
      milestone_id: MilestoneId;
      milestone_key: MilestoneKey;
    }[];
  }[];
  assumption_codes: AssumptionCode[];
  notice_codes: NoticeCode[];
};

/** Built in code from PlanRequest, CandidateSet, OptionSets and RenderedPlan (README section 4). */
export type ModelView = {
  schema_version: 'ModelView.v1';
  compose: {
    P0: ModelViewP0;
    P1: ModelViewP1;
    P2: ModelViewP2;
    placeholders: string[];
    assumption_codes: {
      mandatory: AssumptionCode[];
      allowed: AssumptionCode[];
    };
  };
  chat?: {
    P3: ModelViewP3;
  };
};
