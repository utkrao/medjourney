-- 0002 append-only guard functions (Data Model v1 §1 "Append-only"). WP-11, T-024.
-- Written, not run (WP-14).
-- Not a §8 table step: the functions must exist before the first append-only table
-- (consent_records, 0005) attaches its triggers.
--
-- Why a trigger: Data Model §1 says hospital_messages, audit_events, consent_records,
-- itinerary_versions and ai_traces never update in place (corrections are new rows);
-- DM-15 adds plan_messages. A BEFORE UPDATE OR DELETE row trigger and a BEFORE
-- TRUNCATE statement trigger enforce that in the database, whatever the caller.
--
-- Deletion is still needed for the retention schedule (Data Model §7) and for plan
-- erasure (API contract P13, C8 withdrawal). Those jobs opt in per transaction with
--   SET LOCAL mj.retention_delete = 'on';
-- which lets DELETE (never UPDATE, never TRUNCATE) through for that transaction only.
-- This guards against accidental changes; it is not a privilege boundary. Least
-- privilege (no UPDATE or DELETE grants on these tables for the app role) comes with
-- the database roles in WP-14/WP-20.

create function mj_append_only() returns trigger
language plpgsql as $$
begin
  if tg_op = 'DELETE' and current_setting('mj.retention_delete', true) = 'on' then
    return old;
  end if;
  raise exception '% on % is not allowed: the table is append-only (Data Model v1 section 1)', tg_op, tg_table_name
    using errcode = 'restrict_violation',
          hint = 'Write a new row instead. Retention and erasure jobs delete after SET LOCAL mj.retention_delete = ''on''.';
end;
$$;

comment on function mj_append_only() is
  'Append-only guard (Data Model v1 section 1, DM-15). Rejects UPDATE and TRUNCATE; rejects DELETE unless the transaction set mj.retention_delete = on (retention schedule section 7, P13 erasure).';

-- ai_traces is append-only with one narrow exception, DM-17 (API contract P13): when a
-- plan session is erased, its traces keep metrics only. The single allowed UPDATE sets
-- erased_at (once) and nulls output, inputs_hash, refusal, plan_session_id and run_id;
-- every other column must stay exactly as it was. [COUNSEL] confirms that metrics-only
-- rows may stay (T-005 open question 3).
create function mj_ai_traces_append_only() returns trigger
language plpgsql as $$
declare
  erasable constant text[] := array['erased_at', 'output', 'inputs_hash', 'refusal', 'plan_session_id', 'run_id'];
begin
  -- Nested IFs: OLD and NEW are read only for the operation that has them.
  if tg_op = 'UPDATE' then
    if old.erased_at is null
       and new.erased_at is not null
       and new.output is null
       and new.inputs_hash is null
       and new.refusal is null
       and new.plan_session_id is null
       and new.run_id is null
       and (to_jsonb(new) - erasable) = (to_jsonb(old) - erasable) then
      return new;
    end if;
  elsif tg_op = 'DELETE' then
    if current_setting('mj.retention_delete', true) = 'on' then
      return old;
    end if;
  end if;
  raise exception '% on % is not allowed: the table is append-only except for the DM-17 erasure update', tg_op, tg_table_name
    using errcode = 'restrict_violation',
          hint = 'Erasure sets erased_at and nulls output, inputs_hash, refusal, plan_session_id and run_id, nothing else.';
end;
$$;

comment on function mj_ai_traces_append_only() is
  'Append-only guard for ai_traces (Data Model v1 section 1) with the DM-17 erasure exception (P13): metrics stay, content and session links go.';
