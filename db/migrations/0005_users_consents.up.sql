-- 0005 users and consents (Data Model v1 §5; §8 step 4). WP-11, T-024. Written, not run.
--
-- consent_records is append-only (Data Model §1): a grant, a withdrawal or a link to a
-- newly claimed account (API contract P14) is a new row; the current state is the latest
-- row per subject, type and scope. Its subject columns hold IDs without foreign keys on
-- purpose: consent evidence (who, what text version, when) must outlive the erasure of a
-- plan session (P13) or an account, keeping IDs and times only (Data Model §1 Deletion).

create table users (
  id text primary key,
  email text not null,
  role text not null,
  country_iso2 char(2),
  nationality_iso2 char(2),
  language text not null default 'en',
  mfa_enrolled_at timestamptz,
  created_at timestamptz not null default now(),
  -- FI-10 staff roles, plus patients and caregivers (Module A). Open intake: country
  -- columns are ISO codes, not foreign keys to the 26 seeded countries.
  constraint users_role check (role in (
    'PATIENT', 'CAREGIVER', 'ADMIN', 'COORDINATOR', 'TRAVEL_DESK', 'CARE_COORDINATOR',
    'DATA_EDITOR', 'CLINICAL_ADVISOR', 'ANALYST')),
  constraint users_iso2_format check (
    (country_iso2 is null or country_iso2 ~ '^[A-Z]{2}$') and (nationality_iso2 is null or nationality_iso2 ~ '^[A-Z]{2}$')),
  constraint users_language check (language in ('en', 'bn'))
);
create unique index users_email_uq on users (lower(email));
comment on table users is 'PD. Accounts: patients, caregivers and staff (Data Model v1 section 5). Staff need MFA (enforced by the auth layer, WP-20).';

create table consent_records (
  id text primary key,
  subject_user_id text,
  plan_session_id text,
  type consent_type not null,
  text_version_hash text not null,
  scope jsonb not null default '{}',
  granted_at timestamptz not null,
  withdrawn_at timestamptz,
  recorded_at timestamptz not null default now(),
  constraint consent_records_has_subject check (subject_user_id is not null or plan_session_id is not null),
  constraint consent_records_scope_object check (jsonb_typeof(scope) = 'object'),
  constraint consent_records_withdrawn_after_grant check (withdrawn_at is null or withdrawn_at >= granted_at)
);
create index consent_records_user_type_idx on consent_records (subject_user_id, type);
create index consent_records_session_type_idx on consent_records (plan_session_id, type);
comment on table consent_records is 'PD, append-only. Versioned consent C1-C10 (Module A): a change is a new row, never an update (trigger consent_records_append_only). Subject IDs carry no foreign keys so the evidence survives erasure.';
comment on column consent_records.scope is 'Per-consent scope: hospital_id (C3), doc_id (C4), partner_id. IDs only.';

-- Append-only protection (0002): UPDATE and TRUNCATE always fail; DELETE only for the
-- retention job's opted-in transaction.
create trigger consent_records_append_only
  before update or delete on consent_records
  for each row execute function mj_append_only();
create trigger consent_records_no_truncate
  before truncate on consent_records
  for each statement execute function mj_append_only();
