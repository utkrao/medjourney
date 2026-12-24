-- 0004 partners, hospitals, protocols, rate cards, packages, FX (Data Model v1 §3; §8
-- step 3) plus hospital_procedures (DM-5), hospital_packages (DM-1), planner_config
-- (DM-13) and the flight-estimate cache. WP-11, T-024. Written, not run (WP-14).
--
-- Provenance and "no source, no row" as in 0003. A hospital is VERIFIED only with
-- source_ref and verified_at; procedure protocols and package ranges come from the
-- hospital in writing (G-6) and are ACTIVE only with a written source.
-- source_doc_id columns point at documents(id); that foreign key is added in 0007,
-- where documents is created.

create table partner_orgs (
  id text primary key,
  type partner_type not null,
  hub_code text references hubs (code),
  name text not null,
  licence_ref text,
  accessibility jsonb not null default '{}',
  languages text[] not null default '{}',
  attributes jsonb not null default '{}',
  verification_status text not null,
  source_ref text,
  verified_at date,
  verified_by text,
  valid_until date,
  performance jsonb not null default '{}',
  contact jsonb,
  constraint partner_orgs_accessibility_object check (jsonb_typeof(accessibility) = 'object'),
  constraint partner_orgs_attributes_object check (jsonb_typeof(attributes) = 'object'),
  constraint partner_orgs_performance_object check (jsonb_typeof(performance) = 'object'),
  constraint partner_orgs_verification_status check (verification_status in ('CANDIDATE', 'IN_REVIEW', 'VERIFIED', 'SUSPENDED')),
  constraint partner_orgs_verified_needs_source check (verification_status <> 'VERIFIED' or (source_ref is not null and verified_at is not null)),
  -- B-10: target of invoice_lines (supplier_ref, supplier_type), so an invoice line names a typed supplier.
  constraint partner_orgs_id_type_uq unique (id, type)
);
comment on table partner_orgs is 'B. Stays, cab operators, interpreters, care providers and the travel agent (Data Model v1 section 3). contact is business contact data, never shown publicly.';
comment on column partner_orgs.attributes is 'Type-specific facts CandidateSet.v1 needs and Data Model v1 has no column for: stay features and distances to hospitals, cab wheelchair_vehicle, care services, agent iata_accredited.';

create table hospitals (
  id text primary key,
  hub_code text not null references hubs (code),
  legal_name text,
  display_name text not null,
  address text,
  accreditations jsonb not null default '[]',
  mha_portal_registered_at date,
  languages text[] not null default '{}',
  services text[] not null default '{}',
  intl_desk_contact jsonb,
  verification_status text not null,
  verified_at date,
  next_review_at date,
  source_ref text,
  verified_by text,
  valid_until date,
  -- Data Model §3 "Generated: VERIFIED and all checklist items present". The PRD-3 §17.3
  -- checklist mostly has no columns yet (T-008 gaps), so this covers the columns that
  -- exist; WP-19 extends it with the checklist columns.
  publishable boolean generated always as (
    verification_status = 'VERIFIED'
    and mha_portal_registered_at is not null
    and source_ref is not null
    and verified_at is not null
  ) stored,
  constraint hospitals_id_format check (id ~ '^hosp_[a-z]{3}_[A-Za-z0-9]+$'),
  constraint hospitals_id_matches_hub check (substr(id, 6, 3) = lower(hub_code)),
  constraint hospitals_accreditations_array check (jsonb_typeof(accreditations) = 'array'),
  constraint hospitals_verification_status check (verification_status in ('CANDIDATE', 'IN_REVIEW', 'VERIFIED', 'SUSPENDED')),
  constraint hospitals_verified_needs_source check (verification_status <> 'VERIFIED' or (source_ref is not null and verified_at is not null))
);
comment on table hospitals is 'P/B. Hospital profiles (P) with the international desk contact (B, never public) (Data Model v1 section 3). Only VERIFIED and publishable hospitals reach the planner. Re-verify every 6 months.';

-- DM-5: which hospital offers which procedure. price_basis (CandidateSet.v1) is derived at
-- retrieval for the plan's as_of date, not stored: PACKAGE_RANGE when an ACTIVE,
-- unexpired hospital_packages row exists; QUOTE_ONLY when quote_only; else UNKNOWN
-- ("Awaiting quote", excluded from totals, G-6).
create table hospital_procedures (
  hospital_id text not null references hospitals (id),
  procedure_code text not null references treatments (code),
  quote_only boolean not null default false,
  source_ref text,
  verified_at date,
  primary key (hospital_id, procedure_code),
  -- B-11 (T-030): which hospital offers which procedure is a hospital-supplied fact the planner
  -- retrieves on (CandidateSet hospitals[].procedure_codes). The table has no status, so every
  -- row needs its source. [VERIFY in WP-14]
  constraint hospital_procedures_needs_source check (source_ref is not null and verified_at is not null)
);
comment on table hospital_procedures is 'B. Procedures a hospital offers (DM-5). price_basis is derived at retrieval (see the migration comment).';

create table procedure_protocols (
  id text primary key,
  hospital_id text not null references hospitals (id),
  procedure_code text not null references treatments (code),
  is_current boolean not null default true,
  preop_days_low integer,
  preop_days_high integer,
  inpatient_nights_low integer,
  inpatient_nights_high integer,
  stay_before_travel_days_low integer,
  stay_before_travel_days_high integer,
  first_appointment_lead_days integer,
  followup_schedule jsonb not null default '[]',
  supplied_by_name text,
  supplied_by_role text,
  source_doc_id text,
  source_ref text,
  verified_at date,
  verified_by text,
  valid_until date,
  status text not null,
  constraint procedure_protocols_ranges check (
    coalesce(preop_days_low, 0) >= 0 and coalesce(inpatient_nights_low, 0) >= 0
    and coalesce(stay_before_travel_days_low, 0) >= 0 and coalesce(first_appointment_lead_days, 0) >= 0
    and (preop_days_low is null or preop_days_high is null or preop_days_low <= preop_days_high)
    and (inpatient_nights_low is null or inpatient_nights_high is null or inpatient_nights_low <= inpatient_nights_high)
    and (stay_before_travel_days_low is null or stay_before_travel_days_high is null
         or stay_before_travel_days_low <= stay_before_travel_days_high)),
  constraint procedure_protocols_followups_array check (jsonb_typeof(followup_schedule) = 'array'),
  constraint procedure_protocols_status check (status in ('ACTIVE', 'VERIFY', 'EXPIRED', 'SUSPENDED')),
  constraint procedure_protocols_active_needs_source check (
    status <> 'ACTIVE' or ((source_doc_id is not null or source_ref is not null) and verified_at is not null))
);
-- Data Model §8: unique (hospital_id, procedure_code) where current.
create unique index procedure_protocols_current_uq on procedure_protocols (hospital_id, procedure_code) where is_current;
comment on table procedure_protocols is 'B. Attributed hospital statements of stay durations (Data Model v1 section 3), in writing. DM-3: first_appointment_lead_days (EARLIEST). Stale after 6 months (STALE_DATA flag). Never our own estimate.';

create table rate_cards (
  id text primary key,
  partner_id text not null references partner_orgs (id),
  service text not null,
  unit text not null,
  low_minor bigint not null,
  high_minor bigint not null,
  currency char(3) not null,
  valid_from date,
  valid_until date,
  source_ref text,
  verified_at date,
  verified_by text,
  status text not null,
  constraint rate_cards_service check (service in (
    'ROOM_SINGLE_NIGHT', 'ROOM_DOUBLE_NIGHT', 'ROOM_ACCESSIBLE_NIGHT', 'AIRPORT_TRANSFER', 'DAILY_CAB',
    'WHEELCHAIR_CAB_TRIP', 'INTERPRETER_HOUR', 'PHYSIO_HOME_SESSION', 'NURSING_VISIT', 'WALKER_RENTAL_WEEK',
    'WHEELCHAIR_RENTAL_WEEK', 'FLIGHT_BOOKING_FEE')),
  constraint rate_cards_unit check (unit in ('NIGHT', 'TRIP', 'DAY', 'HOUR', 'SESSION', 'VISIT', 'WEEK', 'TICKET')),
  constraint rate_cards_range check (low_minor >= 0 and low_minor <= high_minor),
  constraint rate_cards_currency_format check (currency ~ '^[A-Z]{3}$'),
  constraint rate_cards_validity check (valid_from is null or valid_until is null or valid_from <= valid_until),
  constraint rate_cards_status check (status in ('ACTIVE', 'VERIFY', 'EXPIRED', 'SUSPENDED')),
  constraint rate_cards_active_needs_source check (status <> 'ACTIVE' or (source_ref is not null and verified_at is not null))
);
-- Data Model §8: rate_cards (partner_id, service, valid_until).
create index rate_cards_partner_service_valid_idx on rate_cards (partner_id, service, valid_until);
comment on table rate_cards is 'B. Partner price ranges per service (Data Model v1 section 3). Service codes from planner-data-templates README.';

-- DM-1: the hospital's own package range for a procedure (Engine Spec §6-§7). Always a
-- hospital-supplied range (PROVIDER_INDICATIVE); a written quote for one patient goes in
-- quotes, not here. valid_until is required: expired rows are never retrieved.
create table hospital_packages (
  id text primary key,
  hospital_id text not null references hospitals (id),
  procedure_code text not null references treatments (code),
  option_code text not null,
  low_minor bigint not null,
  high_minor bigint not null,
  currency char(3) not null,
  inclusions text[] not null default '{}',
  exclusions text[] not null default '{}',
  valid_until date not null,
  supplied_by_name text,
  supplied_by_role text,
  source_doc_id text,
  source_ref text,
  verified_at date,
  verified_by text,
  status text not null,
  constraint hospital_packages_range check (low_minor >= 0 and low_minor <= high_minor),
  constraint hospital_packages_currency_format check (currency ~ '^[A-Z]{3}$'),
  constraint hospital_packages_status check (status in ('ACTIVE', 'VERIFY', 'EXPIRED', 'SUSPENDED')),
  constraint hospital_packages_active_needs_source check (
    status <> 'ACTIVE' or ((source_doc_id is not null or source_ref is not null) and verified_at is not null))
);
create index hospital_packages_hospital_procedure_idx on hospital_packages (hospital_id, procedure_code);
comment on table hospital_packages is 'B. Hospital package price ranges per procedure and option (DM-1). Inclusions and exclusions are verbatim, rendered (G-6), never sent to the model.';

create table package_prices (
  id text primary key,
  tier package_tier not null,
  variant text not null,
  fee_minor bigint not null,
  currency char(3) not null,
  effective_from date not null,
  effective_to date,
  active boolean not null default false,
  source_ref text,
  -- B-11: CandidateSet.v1 package_price requires verified_at; an active fee needs its source
  -- (the founder's pricing decision of record, P-01). Never active by default. [VERIFY in WP-14]
  verified_at date,
  constraint package_prices_active_needs_source check (not active or (source_ref is not null and verified_at is not null)),
  constraint package_prices_variant check (variant ~ '^([A-C]|-)$'),
  constraint package_prices_fee_non_negative check (fee_minor >= 0),
  constraint package_prices_currency_format check (currency ~ '^[A-Z]{3}$'),
  constraint package_prices_effective check (effective_to is null or effective_to >= effective_from),
  constraint package_prices_tier_variant_from_uq unique (tier, variant, effective_from)
);
comment on table package_prices is 'B. MedJourney package fees and price-test arms (Data Model v1 section 3; P-01). Fee lines, never pass-through lines.';

create table fx_rates (
  id text primary key,
  base char(3) not null default 'USD',
  quote char(3) not null,
  rate numeric(18, 8) not null,
  as_of date not null,
  source text not null,
  constraint fx_rates_rate_positive check (rate > 0),
  constraint fx_rates_currency_format check (base ~ '^[A-Z]{3}$' and quote ~ '^[A-Z]{3}$'),
  constraint fx_rates_pair_day_source_uq unique (base, quote, as_of, source)
);
comment on table fx_rates is 'P. FX rates as exact decimals (numeric(18,8)), quote per one base (Data Model v1 section 3). Every converted amount stores its fx_rate_id.';

create table flight_estimates (
  id text primary key,
  origin_iata char(3) not null,
  dest_iata char(3) not null,
  leg text,
  window_start date not null,
  window_end date not null,
  pax integer not null,
  cabin text,
  fare_type text,
  nonstop boolean,
  low_minor bigint not null,
  high_minor bigint not null,
  currency char(3) not null,
  unit text not null default 'PER_TRAVELLER_PER_LEG',
  source text not null,
  fetched_at timestamptz not null,
  ttl_seconds integer not null,
  offer_ref text,
  constraint flight_estimates_iata_format check (origin_iata ~ '^[A-Z]{3}$' and dest_iata ~ '^[A-Z]{3}$'),
  constraint flight_estimates_leg check (leg in ('OUTBOUND', 'RETURN')),
  constraint flight_estimates_cabin check (cabin in ('ECONOMY', 'PREMIUM_ECONOMY', 'BUSINESS')),
  constraint flight_estimates_fare_type check (fare_type in ('STANDARD', 'FLEXIBLE')),
  constraint flight_estimates_window check (window_start <= window_end),
  constraint flight_estimates_pax_positive check (pax > 0),
  constraint flight_estimates_range check (low_minor >= 0 and low_minor <= high_minor),
  constraint flight_estimates_currency_format check (currency ~ '^[A-Z]{3}$'),
  constraint flight_estimates_unit check (unit = 'PER_TRAVELLER_PER_LEG'),
  constraint flight_estimates_source check (source in ('FARE_API', 'HISTORY')),
  constraint flight_estimates_ttl_positive check (ttl_seconds > 0)
);
-- Data Model §8: flight_estimates (origin_iata, dest_iata, window_start).
create index flight_estimates_route_window_idx on flight_estimates (origin_iata, dest_iata, window_start);
comment on table flight_estimates is 'P. Fare estimate cache (Data Model v1 section 3). Estimates only; never treated as held fares. leg, fare_type and nonstop are required by CandidateSet.v1.';

-- DM-13: configurable planning buffers and limits (contracts README §6.2 defaults; API
-- contract §2.7 keys). A null hub_code or procedure_code means "all". Values marked [E]
-- are set by ops or the CEO before G1; they are planning buffers, not clinical statements.
create table planner_config (
  id text primary key,
  hub_code text references hubs (code),
  procedure_code text references treatments (code),
  key text not null,
  value jsonb not null,
  effective_from date not null,
  source_ref text,
  constraint planner_config_key_format check (key ~ '^[a-z][A-Za-z0-9_.]*$'),
  -- B-11: configuration, not verified third-party data, so no verified_at; but every value
  -- names the decision or document that set it (e.g. F-19 buffers, F-15 reply_time). [VERIFY in WP-14]
  constraint planner_config_needs_source check (source_ref is not null)
);
create unique index planner_config_scope_uq on planner_config (coalesce(hub_code, ''), coalesce(procedure_code, ''), key, effective_from);
comment on table planner_config is 'B. Planner configuration per hub and procedure (DM-13): planning buffers, limits, reply_time (F-15). Not seeded from the templates.';
