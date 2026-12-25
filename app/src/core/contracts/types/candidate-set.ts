// CandidateSet.v1 types: contracts v1.5.4, contracts/v1.5.4/schemas/CandidateSet.v1.json (ADR-013).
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

import type { Bcp47, Confidence, Currency, HospitalId, HubCode, Iata, Iso2, IsoDate, IsoDateTime, MarketWave, MinorUnits, PackageTier, ProcedureCode, RecordId, RecordStatus, SourceRef, ValidUntil, VerifiedAt, VerifiedBy, VisaRoute } from './common.ts';

export type CandidateSetCountry = {
  id: RecordId;
  source_ref: SourceRef;
  verified_at: VerifiedAt;
  confidence: Confidence;
  valid_until?: ValidUntil;
  status: RecordStatus;
  iso2: Iso2;
  name_en: string;
  wave: MarketWave;
  wave4_no_flight_packages: boolean;
  default_hubs: HubCode[];
  languages: Bcp47[];
  currency: Currency;
};

export type CandidateSetHub = {
  id: RecordId;
  source_ref: SourceRef;
  verified_at: VerifiedAt;
  confidence: Confidence;
  code: HubCode;
  city: string;
  airports: Iata[];
  languages: Bcp47[];
  status: 'ACTIVE' | 'PLANNED';
};

export type CandidateSetTreatment = {
  id: RecordId;
  source_ref: SourceRef;
  verified_at: VerifiedAt;
  confidence: Confidence;
  code: ProcedureCode;
  specialty: string;
  name_en: string;
  planner_supported: boolean;
  /** Proposed treatments column. true => the return flight is post-operative (D13 airline assistance and MEDIF check task). A category flag, not clinical advice. */
  is_surgical: boolean;
};

export type CandidateSetAccreditation = {
  body: 'JCI' | 'NABH' | 'NABL';
  status: 'ACCREDITED' | 'EXPIRED' | 'UNVERIFIED';
  source_url: string;
  checked_at: IsoDate;
};

export type CandidateSetHospital = {
  id: HospitalId;
  source_ref: SourceRef;
  verified_at: VerifiedAt;
  confidence: Confidence;
  verified_by?: VerifiedBy;
  hub_code: HubCode;
  display_name: string;
  accreditations: CandidateSetAccreditation[];
  mha_portal_registered_at: IsoDate | null;
  languages: Bcp47[];
  services: ('PICKUP' | 'INTERPRETER' | 'ATTENDANT_STAY' | 'INTL_DESK')[];
  /** Proposed hospital_procedures link. Procedures the hospital has confirmed it offers. */
  procedure_codes: ProcedureCode[];
  /** PACKAGE_RANGE => a hospital_packages row exists; otherwise the hospital line is UNKNOWN ('Awaiting quote') and excluded from totals. */
  price_basis: 'PACKAGE_RANGE' | 'QUOTE_ONLY' | 'UNKNOWN';
  verification_status: 'VERIFIED';
  publishable: true;
  next_review_at: IsoDate;
};

export type CandidateSetProcedureProtocol = {
  id: RecordId;
  source_ref: SourceRef;
  verified_at: VerifiedAt;
  /** An attributed hospital statement. */
  confidence: 'PROVIDER_INDICATIVE';
  /** verified_at + 6 months; after it the protocol is STALE_DATA. */
  valid_until: IsoDate;
  hospital_id: HospitalId;
  procedure_code: ProcedureCode;
  preop_days_low: number;
  preop_days_high: number;
  inpatient_nights_low: number;
  inpatient_nights_high: number;
  stay_before_travel_days_low: number;
  stay_before_travel_days_high: number;
  followup_schedule: {
    at: string;
    type: 'TELECONSULT' | 'FOLLOWUP_VISIT';
  }[];
  /** Proposed column: days after a complete request before the hospital typically offers a first appointment. Hospital-stated. null => only the visa anchor applies. */
  first_appointment_lead_days: number | null;
  /** Business contact at the hospital desk. Never sent to the model. */
  supplied_by_name: string;
  supplied_by_role: string;
  /** documents.id of the hospital's written statement. */
  source_document: RecordId;
};

/** NEW (proposed table hospital_packages; template hospital_packages.csv from T-008). */
export type CandidateSetHospitalPackage = {
  id: RecordId;
  source_ref: SourceRef;
  verified_at: VerifiedAt;
  confidence: 'PROVIDER_INDICATIVE';
  verified_by?: VerifiedBy;
  status: RecordStatus;
  hospital_id: HospitalId;
  procedure_code: ProcedureCode;
  /** The hospital's own package variant, e.g. STANDARD_TWIN_SHARING. */
  option_code: string;
  low_minor: MinorUnits;
  high_minor: MinorUnits;
  currency: Currency;
  /** Hospital's own words, shown verbatim. Never sent to the model. */
  inclusions: string[];
  /** Hospital's own words, shown verbatim. Never sent to the model. */
  exclusions: string[];
  valid_until: IsoDate;
  supplied_by_name: string;
  supplied_by_role: string;
  source_document: RecordId;
};

export type CandidateSetStay = {
  id: RecordId;
  source_ref: SourceRef;
  verified_at: VerifiedAt;
  confidence: Confidence;
  hub_code: HubCode;
  display_name: string;
  distances: {
    hospital_id: HospitalId;
    km: number;
  }[];
  accessibility: {
    step_free: boolean;
    accessible_room: boolean;
    lift: boolean;
    grab_rails?: boolean;
  };
  features: {
    kitchen: boolean;
    vegetarian_friendly?: boolean;
    halal_friendly?: boolean;
  };
  languages?: Bcp47[];
  rate_card_ids: RecordId[];
  verification_status: 'VERIFIED';
};

export type CandidateSetTransferOperator = {
  id: RecordId;
  source_ref: SourceRef;
  verified_at: VerifiedAt;
  confidence: Confidence;
  hub_code: HubCode;
  display_name: string;
  wheelchair_vehicle: boolean;
  licence_ref?: string;
  rate_card_ids: RecordId[];
  verification_status: 'VERIFIED';
};

export type CandidateSetInterpreter = {
  id: RecordId;
  source_ref: SourceRef;
  verified_at: VerifiedAt;
  confidence: Confidence;
  hub_code: HubCode;
  display_name: string;
  languages: Bcp47[];
  rate_card_ids: RecordId[];
  verification_status: 'VERIFIED';
};

export type CandidateSetCareProvider = {
  id: RecordId;
  source_ref: SourceRef;
  verified_at: VerifiedAt;
  confidence: Confidence;
  hub_code: HubCode;
  display_name: string;
  services: ('PHYSIO_HOME_SESSION' | 'NURSING_VISIT' | 'WALKER_RENTAL_WEEK' | 'WHEELCHAIR_RENTAL_WEEK')[];
  licence_ref: string;
  rate_card_ids: RecordId[];
  verification_status: 'VERIFIED';
};

export type CandidateSetTravelAgent = {
  id: RecordId;
  source_ref: SourceRef;
  verified_at: VerifiedAt;
  confidence: Confidence;
  display_name: string;
  /** D4: flights through an IATA-accredited partner agent. */
  iata_accredited: true;
  rate_card_ids: RecordId[];
  verification_status: 'VERIFIED';
};

export type CandidateSetRateCard = {
  id: RecordId;
  source_ref: SourceRef;
  verified_at: VerifiedAt;
  confidence: 'PARTNER_RATE_CARD';
  partner_id: RecordId;
  service: 'ROOM_SINGLE_NIGHT' | 'ROOM_DOUBLE_NIGHT' | 'ROOM_ACCESSIBLE_NIGHT' | 'AIRPORT_TRANSFER' | 'DAILY_CAB' | 'WHEELCHAIR_CAB_TRIP' | 'INTERPRETER_HOUR' | 'PHYSIO_HOME_SESSION' | 'NURSING_VISIT' | 'WALKER_RENTAL_WEEK' | 'WHEELCHAIR_RENTAL_WEEK' | 'FLIGHT_BOOKING_FEE';
  unit: 'NIGHT' | 'TRIP' | 'DAY' | 'HOUR' | 'SESSION' | 'VISIT' | 'WEEK' | 'TICKET';
  low_minor: MinorUnits;
  high_minor: MinorUnits;
  currency: Currency;
  valid_from: IsoDate;
  valid_until: IsoDate;
};

export type CandidateSetVisaRule = {
  id: string;
  source_ref: SourceRef;
  verified_at: VerifiedAt;
  confidence: Confidence;
  status: RecordStatus;
  nationality_iso2: Iso2;
  route: VisaRoute;
  apply_min_days: number | null;
  apply_max_days: number | null;
  processing_buffer_days: number;
  attendant_limit: number | null;
  /** e.g. Bangladesh gratis air scheme: up to 3 attendants (template source; VERIFY). */
  attendant_scheme_note: string | null;
  validity_note: string | null;
  extension_note: string | null;
  in_person_location: string | null;
};

/** NEW (proposed table visa_fees). Official fee per nationality, route and traveller role. Paid to the official portal. */
export type CandidateSetVisaFee = {
  id: RecordId;
  source_ref: SourceRef;
  verified_at: VerifiedAt;
  confidence: Confidence;
  status: RecordStatus;
  visa_rule_id: string;
  traveller_role: 'PATIENT' | 'ATTENDANT';
  fee_minor: MinorUnits;
  currency: Currency;
  pay_to: 'OFFICIAL_PORTAL';
  conditions: string;
};

export type CandidateSetFlightEstimate = {
  id: RecordId;
  source_ref: SourceRef;
  verified_at: VerifiedAt;
  /** G-6: live search = PROVIDER_INDICATIVE (not held); history = RANGE_FROM_HISTORY. */
  confidence: 'PROVIDER_INDICATIVE' | 'RANGE_FROM_HISTORY';
  origin_iata: Iata;
  dest_iata: Iata;
  leg: 'OUTBOUND' | 'RETURN';
  window_start: IsoDate;
  window_end: IsoDate;
  pax: number;
  cabin: 'ECONOMY' | 'PREMIUM_ECONOMY' | 'BUSINESS';
  /** RETURN legs use FLEXIBLE fares (PRD-2 section 10.3 item 4, D12). */
  fare_type: 'STANDARD' | 'FLEXIBLE';
  nonstop: boolean;
  low_minor: MinorUnits;
  high_minor: MinorUnits;
  currency: Currency;
  unit: 'PER_TRAVELLER_PER_LEG';
  source: 'FARE_API' | 'HISTORY';
  fetched_at: IsoDateTime;
  ttl_seconds: number;
  offer_ref: string | null;
};

export type CandidateSetFxRate = {
  id: RecordId;
  source_ref: SourceRef;
  verified_at: VerifiedAt;
  confidence: Confidence;
  base: Currency;
  quote: Currency;
  /** Decimal string, numeric(18,8) in the database. Never a float in JSON. */
  rate: string;
  as_of: IsoDate;
};

export type CandidateSetPackagePrice = {
  id: RecordId;
  source_ref: SourceRef;
  verified_at: VerifiedAt;
  /** MedJourney's own fixed, disclosed fee. */
  confidence: 'PROVIDER_QUOTED';
  tier: PackageTier;
  variant: string;
  fee_minor: MinorUnits;
  currency: Currency;
  effective_from: IsoDate;
  effective_to: IsoDate | null;
  active: boolean;
};

/** Built by the orchestrator's retrieval step (Engine Spec section 1 step 4, section 10) from ACTIVE, unexpired, verified rows only. */
export type CandidateSet = {
  schema_version: 'CandidateSet.v1';
  candidate_set_id: string;
  /** The 'today' of this plan. All lead-time arithmetic uses it. Frozen in fixtures. */
  as_of: IsoDate;
  /** true for fixtures. Synthetic records use placeholder providers (hosp_ccu_T01...) and invented prices. */
  synthetic: boolean;
  fixture_note?: string;
  /** Hash of the normalised PlanRequest; also ai_traces.inputs_hash. */
  request_hash: string;
  retrieved_at: IsoDateTime;
  /** Residence country and, if different, nationality. */
  countries: CandidateSetCountry[];
  /** null only for screen-only fixtures (hold list, unsupported procedure): EvalScenario G-6. */
  hub: CandidateSetHub | null;
  /** null only for screen-only fixtures. */
  treatment: CandidateSetTreatment | null;
  hospitals: CandidateSetHospital[];
  procedure_protocols: CandidateSetProcedureProtocol[];
  hospital_packages: CandidateSetHospitalPackage[];
  stays: CandidateSetStay[];
  transfer_operators: CandidateSetTransferOperator[];
  interpreters: CandidateSetInterpreter[];
  care_providers: CandidateSetCareProvider[];
  travel_agents: CandidateSetTravelAgent[];
  rate_cards: CandidateSetRateCard[];
  /** null when no visa_rules row exists for the nationality (route UNKNOWN): the plan gets MISSING_DATA_VISA_ROUTE and the visa item NEEDS_COORDINATOR. Never guessed. */
  visa_rule: CandidateSetVisaRule | null;
  visa_fees: CandidateSetVisaFee[];
  flight_estimates: CandidateSetFlightEstimate[];
  fx_rates: CandidateSetFxRate[];
  /** Rows for the price-test variant assigned to this session only. */
  package_prices: CandidateSetPackagePrice[];
};
