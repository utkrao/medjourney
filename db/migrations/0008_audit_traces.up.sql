-- 0008 audit and traces (Data Model v1 §5; §8 step 7, last). WP-11, T-024.
-- Written, not run (WP-14).
--
-- Both tables are append-only (Data Model §1). audit_events holds IDs only and no foreign
-- keys, so the audit trail outlives the records it describes (Data Model §1 Deletion:
-- "audit rows keep IDs only"). ai_traces allows one update, the DM-17 erasure (0002).

create table ai_traces (
  id text primary key,
  stage text not null,
  plan_session_id text references plan_sessions (id),
  run_id text references plan_runs (id),
  prompt_version text,
  model text,
  answered_by_model text,
  effort text,
  schema_version text,
  engine_versions jsonb not null default '{}',
  flags jsonb not null default '{}',
  inputs_hash text,
  retrieved_ids text[] not null default '{}',
  output jsonb,
  refusal jsonb,
  validation jsonb not null default '{}',
  attempts integer not null,
  latency_ms integer,
  input_tokens integer,
  output_tokens integer,
  cache_read_tokens integer,
  cache_creation_tokens integer,
  cost_minor bigint,
  cost_currency char(3) not null default 'USD',
  reviewer_id text references users (id),
  created_at timestamptz not null default now(),
  erased_at timestamptz,
  constraint ai_traces_id_format check (id ~ '^trc_[A-Za-z0-9_]+$'),
  -- DM-17: CHAT added to Data Model §5's stages.
  constraint ai_traces_stage check (stage in ('INTAKE', 'COMPOSE', 'REGENERATE', 'COPILOT', 'CHAT')),
  constraint ai_traces_engine_versions_object check (jsonb_typeof(engine_versions) = 'object'),
  constraint ai_traces_flags_object check (jsonb_typeof(flags) = 'object'),
  constraint ai_traces_validation_object check (jsonb_typeof(validation) = 'object'),
  constraint ai_traces_attempts_range check (attempts between 0 and 3),
  constraint ai_traces_counts_non_negative check (
    coalesce(latency_ms, 0) >= 0 and coalesce(input_tokens, 0) >= 0 and coalesce(output_tokens, 0) >= 0
    and coalesce(cache_read_tokens, 0) >= 0 and coalesce(cache_creation_tokens, 0) >= 0 and coalesce(cost_minor, 0) >= 0),
  constraint ai_traces_cost_currency_format check (cost_currency ~ '^[A-Z]{3}$'),
  constraint ai_traces_erased_has_no_content check (
    erased_at is null or (output is null and inputs_hash is null and refusal is null and plan_session_id is null and run_id is null))
);
create index ai_traces_plan_session_idx on ai_traces (plan_session_id);
create index ai_traces_run_idx on ai_traces (run_id);
create index ai_traces_created_idx on ai_traces (created_at);
comment on table ai_traces is 'B, append-only. One row per model stage run (Data Model v1 section 5): pseudonymised inputs hash, retrieved record IDs, output, validation, tokens and cost. DM-12 adds answered_by_model, refusal, schema_version, engine_versions, flags, cache_creation_tokens, attempts; DM-17 adds CHAT, plan_session_id, run_id, erased_at. Kept 12 months (section 7).';
comment on column ai_traces.erased_at is 'DM-17 (P13): set once when the plan session is erased; output, inputs_hash, refusal, plan_session_id and run_id are nulled in the same update and the metrics stay. [COUNSEL] confirms metrics-only rows may stay.';

create trigger ai_traces_append_only
  before update or delete on ai_traces
  for each row execute function mj_ai_traces_append_only();
create trigger ai_traces_no_truncate
  before truncate on ai_traces
  for each statement execute function mj_ai_traces_append_only();

create table audit_events (
  id text primary key,
  actor_id text,
  action text not null,
  object_type text not null,
  object_id text,
  reason text,
  ip_hash text,
  at timestamptz not null default now()
);
create index audit_events_object_idx on audit_events (object_type, object_id);
create index audit_events_at_idx on audit_events (at);
comment on table audit_events is 'SEC, append-only. Every state transition and sensitive read (Data Model v1 sections 1 and 4). IDs and codes only, no personal data; no foreign keys so the trail survives deletion. Kept 3 years [VERIFY] (section 7).';

create trigger audit_events_append_only
  before update or delete on audit_events
  for each row execute function mj_append_only();
create trigger audit_events_no_truncate
  before truncate on audit_events
  for each statement execute function mj_append_only();
