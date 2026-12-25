-- 0003 reference data (Data Model v1 §3; §8 step 2: hubs, countries, visa_rules,
-- treatments) plus visa_fees (DM-2). WP-11, T-024. Written, not run (WP-14).
--
-- Provenance (Data Model §1): every verified-data row carries source_ref, verified_at,
-- verified_by and valid_until, and a record status. Planner tools return only rows with
-- status = 'ACTIVE' and valid_until null or in the future. "No source, no row"
-- (planner-data-templates README rule 1): an ACTIVE row must have source_ref and
-- verified_at (CHECK *_active_needs_source). VERIFY is allowed for reference rows seeded
-- from the templates (Common.v1 record_status) and shows as a [VERIFY] note in plans.
-- Money is integer minor units (bigint) with a currency (ADR-007); never floats.

create table hubs (
  code text primary key,
  city text not null,
  state text,
  airports text[] not null default '{}',
  languages text[] not null default '{}',
  status text not null,
  -- B-11 (T-030): CandidateSet.v1 hub requires source_ref and verified_at, so they are stored, not guessed.
  -- An ACTIVE hub is MedJourney's own decision of record (D2), cited as its source. [VERIFY in WP-14]
  source_ref text,
  verified_at date,
  constraint hubs_code_format check (code ~ '^[A-Z]{3}$'),
  constraint hubs_status check (status in ('ACTIVE', 'PLANNED')),
  constraint hubs_active_needs_source check (status <> 'ACTIVE' or (source_ref is not null and verified_at is not null))
);
comment on table hubs is 'P. Launch and planned hubs (Data Model v1 section 3): CCU, BOM; later DEL, MAA. Languages are BCP-47 codes.';

create table countries (
  iso2 char(2) primary key,
  name_en text not null,
  name_local text,
  wave market_wave not null,
  wave4_no_flight_packages boolean not null default false,
  default_hubs text[] not null default '{}',
  languages text[] not null default '{}',
  currency char(3) not null,
  payment_methods text[] not null default '{}',
  legal_flags jsonb not null default '{}',
  source_ref text,
  verified_at date,
  verified_by text,
  valid_until date,
  status text not null,
  constraint countries_iso2_format check (iso2 ~ '^[A-Z]{2}$'),
  constraint countries_currency_format check (currency ~ '^[A-Z]{3}$'),
  constraint countries_legal_flags_object check (jsonb_typeof(legal_flags) = 'object'),
  constraint countries_status check (status in ('ACTIVE', 'VERIFY', 'EXPIRED', 'SUSPENDED')),
  constraint countries_active_needs_source check (status <> 'ACTIVE' or (source_ref is not null and verified_at is not null))
);
comment on table countries is 'P. Source countries (Data Model v1 section 3). wave HOLD drives rule D19; wave4_no_flight_packages drives D20; default_hubs orders D18.';
comment on column countries.default_hubs is 'Hub codes in D18 order. Element references to hubs(code) are not enforced (Postgres has no array foreign keys); the seed test checks them.';

create table visa_rules (
  id text primary key,
  nationality_iso2 char(2) not null references countries (iso2),
  route visa_route not null,
  apply_min_days integer,
  apply_max_days integer,
  processing_buffer_days integer not null,
  attendant_limit integer,
  attendant_scheme_note text,
  validity_note text,
  extension_note text,
  in_person_location text,
  source_ref text,
  verified_at date,
  verified_by text,
  valid_until date,
  status text not null,
  constraint visa_rules_id_format check (id ~ '^visa_[a-z]{2}_v[0-9]+$'),
  constraint visa_rules_days_non_negative check (
    coalesce(apply_min_days, 0) >= 0 and coalesce(apply_max_days, 0) >= 0
    and processing_buffer_days >= 0 and coalesce(attendant_limit, 0) >= 0),
  constraint visa_rules_apply_window check (apply_min_days is null or apply_max_days is null or apply_min_days <= apply_max_days),
  constraint visa_rules_status check (status in ('ACTIVE', 'VERIFY', 'EXPIRED', 'SUSPENDED')),
  constraint visa_rules_active_needs_source check (status <> 'ACTIVE' or (source_ref is not null and verified_at is not null))
);
create index visa_rules_nationality_idx on visa_rules (nationality_iso2);
comment on table visa_rules is 'P. Visa playbook per nationality (Data Model v1 section 3). DM-6: route may be UNKNOWN. attendant_scheme_note is required by CandidateSet.v1 (contracts v1.3).';

-- DM-2: visa fees had no table. C-06 C1: a missing fee is a missing row (the plan shows
-- VISA_FEE_UNKNOWN and leaves it out of totals), never a guessed amount.
create table visa_fees (
  id text primary key,
  visa_rule_id text not null references visa_rules (id),
  traveller_role text not null,
  fee_minor bigint not null,
  currency char(3) not null,
  pay_to pay_to not null default 'OFFICIAL_PORTAL',
  conditions text,
  source_ref text,
  verified_at date,
  verified_by text,
  valid_until date,
  status text not null,
  constraint visa_fees_role check (traveller_role in ('PATIENT', 'ATTENDANT')),
  constraint visa_fees_fee_non_negative check (fee_minor >= 0),
  constraint visa_fees_currency_format check (currency ~ '^[A-Z]{3}$'),
  constraint visa_fees_pay_to_portal check (pay_to = 'OFFICIAL_PORTAL'),
  constraint visa_fees_status check (status in ('ACTIVE', 'VERIFY', 'EXPIRED', 'SUSPENDED')),
  constraint visa_fees_active_needs_source check (status <> 'ACTIVE' or (source_ref is not null and verified_at is not null))
);
create index visa_fees_rule_idx on visa_fees (visa_rule_id);
comment on table visa_fees is 'P. Official visa fees per rule and traveller role (DM-2). Paid to the official portal, never through MedJourney.';

create table treatments (
  code text primary key,
  specialty text not null,
  name_en text not null,
  name_bn text,
  summary_md text,
  clinician_reviewed_at date,
  planner_supported boolean not null default false,
  is_surgical boolean not null,
  source_ref text,
  verified_at date,
  constraint treatments_code_format check (code ~ '^[A-Z][A-Z0-9]*(_[A-Z0-9]+)*$'),
  -- B-11: a treatment the planner plans (planner_supported) is verified data: no source, no row. [VERIFY in WP-14]
  constraint treatments_supported_needs_source check (not planner_supported or (source_ref is not null and verified_at is not null))
);
comment on table treatments is 'P. Treatment catalogue (Data Model v1 section 3). planner_supported is true for orthopaedics at launch. DM-4: is_surgical drives rule D13.';
