// PlanRequest.v1 types: contracts v1.5.3, contracts/v1.5.3/schemas/PlanRequest.v1.json (ADR-013).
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

import type { Bcp47, Currency, HospitalId, HubCode, Iata, Iso2, IsoDate, Language, ProcedureCode } from './common.ts';

/** Engine Spec v1 section 2, plus: travellers.languages (optional), date rules for timing modes, NONE exclusive in mobility, ID patterns. */
export type PlanRequest = {
  origin: {
    /** Country of residence. Drives hub (D18), hold list (D19) and Wave-4 rules (D20). */
    country: Iso2;
    airport?: Iata;
  };
  /** Drives the visa route (D14, D15). Defaults to origin.country in the form. */
  nationality: Iso2;
  procedure: {
    /** treatments.code (e.g. ORTHO_TKR_UNI). When not_sure is true, the specialty code (e.g. ORTHO): the hospital plan stays TBD. */
    code: ProcedureCode;
    not_sure?: boolean;
  };
  travellers: {
    /** Companions besides the patient. More than 5 travellers in total goes to a coordinator (PRD-2 section 10.4). */
    attendants: number;
    patient_age_band?: '0-17' | '18-39' | '40-59' | '60-74' | '75+';
    /** STRETCHER_NEEDED is screened out to a coordinator (STRETCHER_NEEDED notice). NONE cannot be combined with another value. */
    mobility?: ('WALKING_AID' | 'WHEELCHAIR' | 'STRETCHER_NEEDED' | 'NONE')[];
    /** Languages the travellers speak (BCP-47 primary tags). Defaults to [language]. Decides whether an interpreter is needed (D5). Added in v1.1. */
    languages?: Bcp47[];
  };
  /** EXACT: the patient's preferred first-appointment date in 'from' ('to' optional, equals 'from'). */
  timing: {
    mode: 'EXACT' | 'WINDOW' | 'FLEXIBLE';
    from?: IsoDate;
    to?: IsoDate;
  };
  budget?: {
    currency: Currency;
    /** MAJOR units as typed by the user (e.g. 9000 = US$9,000). The normaliser converts to minor units for D8. Kept as Engine Spec section 2 named it. */
    max: number;
  };
  preferences?: {
    hub?: HubCode;
    hospital_ids?: HospitalId[];
    priority?: 'BALANCED' | 'EARLIEST' | 'LOWEST_COST' | 'ACCREDITATION';
    stay?: ('NEAR_HOSPITAL' | 'KITCHEN' | 'ACCESSIBLE' | 'VEGETARIAN_FRIENDLY' | 'HALAL_FRIENDLY')[];
    package?: 'ESSENTIAL' | 'COMPLETE';
  };
  language: Language;
  consent_c8: true;
};
