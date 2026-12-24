-- 0006 plan sessions and itineraries (Data Model v1 §4; §8 step 5) plus plan_runs
-- (DM-20), idempotency_keys (DM-19) and plan_messages (DM-15, DM-18). WP-11, T-024.
-- Written, not run (WP-14).
--
-- Plan erasure (API contract P13) deletes the session in one transaction; children
-- cascade. itinerary_versions and plan_messages are append-only, so that transaction
-- first runs SET LOCAL mj.retention_delete = 'on' (0002), and erases the session's
-- ai_traces (DM-17) before the delete: ai_traces.plan_session_id has no ON DELETE action,
-- so an un-erased trace blocks the delete.
--
-- Plan-local IDs (opt_A, it_A_flight_out) repeat in every version of a plan (contracts
-- README §3; API §2.2), so options and items are keyed by (version_id, id).

create table plan_sessions (
  id text primary key,
  user_id text references users (id),
  anon_device_hash text,
  language text not null,
  inputs jsonb not null,
  consent_c8_at timestamptz,
  chat_turns integer not null default 0,
  price_variant text,
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  claimed_at timestamptz,
  last_activity_at timestamptz not null default now(),
  constraint plan_sessions_id_format check (id ~ '^pln_[A-Za-z0-9_]+$'),
  constraint plan_sessions_language check (language in ('en', 'bn')),
  constraint plan_sessions_inputs_object check (jsonb_typeof(inputs) = 'object'),
  constraint plan_sessions_chat_turns_non_negative check (chat_turns >= 0),
  constraint plan_sessions_price_variant check (price_variant is null or price_variant ~ '^([A-C]|-)$'),
  -- Anonymous (user_id null) sessions expire; a claim sets user_id and claimed_at and
  -- clears expires_at (P14). An anonymous session is reachable only through its device hash.
  constraint plan_sessions_claim_consistent check ((user_id is null) = (claimed_at is null)),
  constraint plan_sessions_anonymous_expires check ((user_id is null) = (expires_at is not null)),
  constraint plan_sessions_anonymous_has_device check (user_id is not null or anon_device_hash is not null)
);
create index plan_sessions_user_idx on plan_sessions (user_id);
create index plan_sessions_expires_idx on plan_sessions (expires_at);
comment on table plan_sessions is 'PD (pseudonymised). Planner sessions (Data Model v1 section 4). inputs is the PlanRequest: no names, contacts, passports or symptoms. Anonymous: 30 days unless claimed (section 7).';
comment on column plan_sessions.anon_device_hash is 'Keyed hash of the device cookie (never the cookie). Used for rate limits and, DM-16, to bind access to an anonymous plan (API contract section 2.4).';
comment on column plan_sessions.price_variant is 'DM-14: price-test arm before a journey exists.';
comment on column plan_sessions.last_activity_at is 'DM-16: claimed retention runs from the last activity (DM-15r).';

-- DM-20: one row per streamed request (P1, P5, P7, P10), for the one-run lock, resume and
-- cancel. The event buffer itself lives in the job store (Redis), 10 minutes (DM-23).
create table plan_runs (
  id text primary key,
  plan_session_id text not null references plan_sessions (id) on delete cascade,
  kind text not null,
  state text not null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  last_seq integer not null default 0,
  result text,
  constraint plan_runs_id_format check (id ~ '^run_[A-Za-z0-9_]+$'),
  constraint plan_runs_kind check (kind in ('COMPOSE', 'CHAT', 'REGENERATE', 'REQUEST_CHANGE')),
  constraint plan_runs_state check (state in ('RUNNING', 'DONE', 'CANCELLED', 'FAILED')),
  constraint plan_runs_ended_when_not_running check ((state = 'RUNNING') = (ended_at is null)),
  constraint plan_runs_last_seq_non_negative check (last_seq >= 0)
);
-- API contract §2.5: one run at a time per plan.
create unique index plan_runs_one_running_uq on plan_runs (plan_session_id) where state = 'RUNNING';
comment on table plan_runs is 'PD. Planner runs (DM-20): one-run lock, resume (P15), cancel (P16).';

-- DM-19: Idempotency-Key store (API contract §2.5), kept 24 hours (DM-23). Scoped to the
-- caller (device hash or user ID, hashed) and the route. response_ref holds IDs only
-- (plan_id, version), never a response body.
create table idempotency_keys (
  scope_hash text not null,
  route text not null,
  key text not null,
  request_hash text not null,
  response_status integer,
  response_ref jsonb,
  run_id text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  primary key (scope_hash, route, key),
  constraint idempotency_keys_expiry check (expires_at > created_at),
  constraint idempotency_keys_response_ref_object check (response_ref is null or jsonb_typeof(response_ref) = 'object')
);
create index idempotency_keys_expires_idx on idempotency_keys (expires_at);
comment on table idempotency_keys is 'B. Idempotency keys (DM-19), purged after 24 hours (DM-23). Hashes and IDs only.';

-- DM-15 (+ DM-18): chat messages, redacted only. Raw chat text is never stored or logged
-- (API contract §2.12); model input rebuilds history from text_redacted.
-- B-8 (T-030, C-30): no per-row expiry column. Message expiry is derived from the session:
-- anonymous messages go when the anonymous session is purged (plan_sessions.expires_at;
-- ON DELETE CASCADE under SET LOCAL mj.retention_delete), and a claimed plan's messages are
-- kept as the plan session, at most 12 months after plan_sessions.last_activity_at (DM-15r).
-- So a claim (API P14) changes only plan_sessions and never UPDATEs this append-only table.
-- [VERIFY in WP-14: the cascade under the retention flag; the claimed purge job.]
create table plan_messages (
  id text primary key,
  plan_session_id text not null references plan_sessions (id) on delete cascade,
  run_id text,
  turn_n integer not null,
  role text not null,
  text_redacted text,
  text_shown text,
  redaction_counts jsonb not null default '{}',
  screen_result text,
  notice_template_id text,
  model_called boolean not null default false,
  based_on_version_n integer,
  created_at timestamptz not null default now(),
  constraint plan_messages_id_format check (id ~ '^pmsg_[A-Za-z0-9_]+$'),
  constraint plan_messages_turn_positive check (turn_n >= 1),
  constraint plan_messages_role check (role in ('USER', 'ASSISTANT', 'NOTICE')),
  -- text_shown: the ASSISTANT reply as shown (DM-18) and, API v1.1 (T05-m6), a NOTICE's text as shown, so P6
  -- serves what was promised, never a re-render with today's configuration. USER rows never carry it. [VERIFY in WP-14]
  constraint plan_messages_text_shown_reply_only check (role in ('ASSISTANT', 'NOTICE') or text_shown is null),
  constraint plan_messages_notice_has_template check (role <> 'NOTICE' or (notice_template_id is not null and text_shown is not null)),
  constraint plan_messages_redaction_counts_object check (jsonb_typeof(redaction_counts) = 'object'),
  constraint plan_messages_version_positive check (based_on_version_n is null or based_on_version_n >= 1)
);
create index plan_messages_session_turn_idx on plan_messages (plan_session_id, turn_n);
comment on table plan_messages is 'PD, append-only. Planner chat messages, redacted and health-stripped text only (DM-15); run_id, based_on_version_n and text_shown (ASSISTANT replies as shown) are DM-18; a NOTICE row stores its text as shown in text_shown too (API v1.1, T05-m6). redaction_counts holds class to count, never values. Retention (DM-15r): anonymous session 30 days unless claimed; claimed plan at most 12 months after last activity [VERIFY with counsel]. Expiry is derived from plan_sessions (expires_at, last_activity_at), never stored per row (B-8).';

create trigger plan_messages_append_only
  before update or delete on plan_messages
  for each row execute function mj_append_only();
create trigger plan_messages_no_truncate
  before truncate on plan_messages
  for each statement execute function mj_append_only();

create table itineraries (
  id text primary key,
  plan_session_id text references plan_sessions (id) on delete cascade,
  journey_id text,
  origin plan_origin not null,
  current_version_n integer,
  created_at timestamptz not null default now(),
  constraint itineraries_id_format check (id ~ '^iti_[A-Za-z0-9_]+$'),
  constraint itineraries_has_owner check (plan_session_id is not null or journey_id is not null),
  constraint itineraries_current_version_positive check (current_version_n is null or current_version_n >= 1)
);
create index itineraries_plan_session_idx on itineraries (plan_session_id);
comment on table itineraries is 'PD. One itinerary per plan session or journey (Data Model v1 section 4). The journey_id foreign key is added in 0007.';

create table itinerary_versions (
  id text primary key,
  itinerary_id text not null references itineraries (id) on delete cascade,
  n integer not null,
  parent_n integer,
  created_by text not null,
  diff jsonb,
  ai_trace_id text,
  review_state review_state not null,
  plan_meta jsonb not null default '{}',
  rendered jsonb not null default '{}',
  created_at timestamptz not null default now(),
  constraint itinerary_versions_itinerary_n_uq unique (itinerary_id, n),
  constraint itinerary_versions_n_positive check (n >= 1),
  constraint itinerary_versions_parent check ((n = 1 and parent_n is null) or (n > 1 and parent_n = n - 1)),
  constraint itinerary_versions_created_by check (created_by in ('AI', 'USER', 'COORDINATOR')),
  constraint itinerary_versions_diff_after_first check ((n = 1) = (diff is null)),
  constraint itinerary_versions_plan_meta_object check (jsonb_typeof(plan_meta) = 'object'),
  constraint itinerary_versions_rendered_object check (jsonb_typeof(rendered) = 'object')
);
comment on table itinerary_versions is 'PD, append-only. Every change to a plan is a new version (Data Model v1 section 4; API contract section 2.11). diff holds PlanDiff.v1 (DM-21; null for version 1). plan_meta and rendered (exact text shown, per language) are DM-11.';
comment on column itinerary_versions.ai_trace_id is 'ID only, no foreign key: traces and versions have different retention (Data Model section 7).';

create trigger itinerary_versions_append_only
  before update or delete on itinerary_versions
  for each row execute function mj_append_only();
create trigger itinerary_versions_no_truncate
  before truncate on itinerary_versions
  for each statement execute function mj_append_only();

create table itinerary_options (
  version_id text not null references itinerary_versions (id) on delete cascade,
  id text not null,
  label_code text not null,
  hospital_id text references hospitals (id),
  totals jsonb not null,
  rank integer not null,
  flags item_flag[] not null default '{}',
  explain jsonb not null default '{}',
  milestones jsonb not null default '[]',
  primary key (version_id, id),
  constraint itinerary_options_version_rank_uq unique (version_id, rank),
  constraint itinerary_options_id_format check (id ~ '^opt_[A-Z]$'),
  -- DM-7: ACCREDITATION, PATIENT_CHOICE and LOGISTICS_ONLY added to Data Model §4's list.
  constraint itinerary_options_label_code check (label_code in (
    'BALANCED', 'EARLIEST', 'LOWEST_COST', 'ACCREDITATION', 'PATIENT_CHOICE', 'LOGISTICS_ONLY', 'CUSTOM')),
  constraint itinerary_options_rank_positive check (rank >= 1),
  constraint itinerary_options_totals_object check (jsonb_typeof(totals) = 'object'),
  constraint itinerary_options_explain_object check (jsonb_typeof(explain) = 'object'),
  constraint itinerary_options_milestones_array check (jsonb_typeof(milestones) = 'array')
);
comment on table itinerary_options is 'PD. Up to 3 options per version (Data Model v1 section 4). totals: section 6.2 shape plus DM-10 confidence, local_display, user_arranged. flags, explain and milestones (C-11) are DM-7.';

create table itinerary_items (
  version_id text not null,
  option_id text not null,
  id text not null,
  item_key text not null,
  slot text,
  type item_type not null,
  provider_ref text,
  status item_status not null default 'ESTIMATED',
  flags item_flag[] not null default '{}',
  confidence confidence not null,
  source_ref text,
  last_verified_at date,
  dates jsonb not null,
  cost jsonb,
  pay_to pay_to,
  depends_on text[] not null default '{}',
  rule_refs text[] not null default '{}',
  locked boolean not null default false,
  edited_by text not null default 'AI',
  explain jsonb not null default '{}',
  primary key (version_id, id),
  -- AC-L2 (B-10): target of invoice_lines (item_version_id, item_id, item_type, item_pay_to).
  constraint itinerary_items_version_id_type_pay_to_uq unique (version_id, id, type, pay_to),
  constraint itinerary_items_option_fk foreign key (version_id, option_id)
    references itinerary_options (version_id, id) on delete cascade,
  constraint itinerary_items_id_format check (id ~ '^it_[A-Z]_[a-z0-9_]+$'),
  -- DM-8: item_key and slot (Common.v1 item_key and slot).
  constraint itinerary_items_item_key check (item_key in (
    'hospital_consult', 'hospital_treatment', 'flight_out', 'flight_return', 'ground_travel_out',
    'ground_travel_return', 'stay_pre', 'stay_recovery', 'stay_attendant_inpatient', 'transfer',
    'interpreter', 'care_physio', 'care_nursing', 'equipment', 'visa', 'package_fee', 'contingency', 'followup')),
  constraint itinerary_items_slot check (slot is null or slot in (
    'HOSPITAL', 'STAY_PRE', 'STAY_RECOVERY', 'TRANSFER', 'INTERPRETER', 'CARE_PHYSIO', 'CARE_NURSING', 'EQUIPMENT')),
  constraint itinerary_items_edited_by check (edited_by in ('AI', 'USER', 'COORDINATOR')),
  constraint itinerary_items_dates_object check (jsonb_typeof(dates) = 'object'),
  constraint itinerary_items_cost_object check (cost is null or jsonb_typeof(cost) = 'object'),
  constraint itinerary_items_explain_object check (jsonb_typeof(explain) = 'object'),
  -- C-12: no margin figure until the founder sets a margin policy; margin_minor stays null.
  constraint itinerary_items_margin_null_c12 check (
    cost is null or coalesce(cost -> 'margin_minor', 'null'::jsonb) = 'null'::jsonb)
);
-- Data Model §8: itinerary_items (option_id) and (status). Options are keyed per version,
-- so the option index leads with version_id.
create index itinerary_items_option_idx on itinerary_items (version_id, option_id);
create index itinerary_items_status_idx on itinerary_items (status);
comment on table itinerary_items is 'PD. Plan items (Data Model v1 section 4). dates: section 6.1 plus DM-9 start_latest, end_latest. cost: section 6.2 plus DM-10 raw_low_minor, raw_high_minor, valid_until, inclusions, exclusions; margin_minor always null (C-12). Status transitions (section 4 table) are enforced by the service layer with 409 and an audit event.';
