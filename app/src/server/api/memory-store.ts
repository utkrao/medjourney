// In-memory PlanStore (WP-16 part 1; REPLAN option A). Not persistent: everything is lost when the process ends,
// like Phase A. It enforces the WP-11 table rules a write could break, so a handler that the Postgres store would
// refuse fails here too:
// - ID formats (pln_, iti_, run_, trc_), enums and the CHECKs of plan_sessions, plan_runs, itinerary_versions,
//   idempotency_keys, ai_traces and consent_records;
// - foreign keys the handlers rely on (a run, version, trace or consent names an existing session or itinerary);
// - one RUNNING run per session (plan_runs_one_running_uq), version n = current + 1 with parent n − 1 and a diff
//   exactly when n > 1, and C-12: every item's cost.margin_minor is null (itinerary_items_margin_null_c12);
// - append-only: versions, traces and consents have no update path; a run ends once.
// Records are deep-copied in and out, so no caller can change a stored row.

import type { IsoDateTime } from '../../core/contracts/types/common.ts';
import { metricsOnly, StoreConstraintError, type AiTraceRecord, type AuditRecord, type JourneyRecord, type EnquiryRecord, type BeginComposeInput, type ClaimResult, type ConsentRecord, type IdempotencyRecord, type ItineraryRecord, type PlanMessageRecord, type PlanSessionRecord, type PlanStore, type RunRecord, type RunState, type VersionRecord } from './store.ts';

const copy = <T>(value: T): T => structuredClone(value);

const ID = { plan: /^pln_[A-Za-z0-9_]+$/, itinerary: /^iti_[A-Za-z0-9_]+$/, run: /^run_[A-Za-z0-9_]+$/, trace: /^trc_[A-Za-z0-9_]+$/, option: /^opt_[A-Z]$/, message: /^pmsg_[A-Za-z0-9_]+$/ };
const RUN_KINDS = ['COMPOSE', 'CHAT', 'REGENERATE', 'REQUEST_CHANGE'];
const RUN_STATES: readonly RunState[] = ['RUNNING', 'DONE', 'CANCELLED', 'FAILED'];
const TRACE_STAGES = ['INTAKE', 'COMPOSE', 'REGENERATE', 'COPILOT', 'CHAT'];
const CONSENT_TYPES = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9', 'C10'];

function rule(ok: boolean, name: string): void {
  if (!ok) throw new StoreConstraintError(`refused by ${name}`);
}

function checkSession(s: PlanSessionRecord): void {
  rule(ID.plan.test(s.id), 'plan_sessions_id_format');
  rule(s.language === 'en' || s.language === 'bn', 'plan_sessions_language');
  rule(s.inputs !== null && typeof s.inputs === 'object' && !Array.isArray(s.inputs), 'plan_sessions_inputs_object');
  rule(Number.isSafeInteger(s.chat_turns) && s.chat_turns >= 0, 'plan_sessions_chat_turns_non_negative');
  rule(s.price_variant === null || /^([A-C]|-)$/.test(s.price_variant), 'plan_sessions_price_variant');
  rule((s.user_id === null) === (s.claimed_at === null), 'plan_sessions_claim_consistent');
  rule((s.user_id === null) === (s.expires_at !== null), 'plan_sessions_anonymous_expires');
  rule(s.user_id !== null || s.anon_device_hash !== null, 'plan_sessions_anonymous_has_device');
}

function checkRun(r: RunRecord): void {
  rule(ID.run.test(r.id), 'plan_runs_id_format');
  rule(RUN_KINDS.includes(r.kind), 'plan_runs_kind');
  rule(RUN_STATES.includes(r.state), 'plan_runs_state');
  rule((r.state === 'RUNNING') === (r.ended_at === null), 'plan_runs_ended_when_not_running');
  rule(Number.isSafeInteger(r.last_seq) && r.last_seq >= 0, 'plan_runs_last_seq_non_negative');
}

function checkVersion(v: VersionRecord): void {
  rule(Number.isSafeInteger(v.n) && v.n >= 1, 'itinerary_versions_n_positive');
  rule((v.n === 1 && v.parent_n === null) || (v.n > 1 && v.parent_n === v.n - 1), 'itinerary_versions_parent');
  rule(['AI', 'USER', 'COORDINATOR'].includes(v.created_by), 'itinerary_versions_created_by');
  rule((v.n === 1) === (v.diff === null), 'itinerary_versions_diff_after_first');
  rule(v.plan.version === v.n && v.plan.parent_version === v.parent_n && v.plan.created_by === v.created_by, 'the stored plan is the version it is filed as');
  for (const o of v.plan.options) {
    rule(ID.option.test(o.option_id), 'itinerary_options_id_format');
    for (const it of o.items) rule(it.cost === null || it.cost.margin_minor === null || it.cost.margin_minor === undefined, 'itinerary_items_margin_null_c12 (C-12)');
  }
}

function checkTrace(t: AiTraceRecord): void {
  rule(ID.trace.test(t.id), 'ai_traces_id_format');
  rule(TRACE_STAGES.includes(t.stage), 'ai_traces_stage');
  rule(Number.isSafeInteger(t.attempts) && t.attempts >= 0 && t.attempts <= 3, 'ai_traces_attempts_range');
  for (const n of [t.latency_ms, t.input_tokens, t.output_tokens, t.cache_read_tokens, t.cache_creation_tokens, t.cost_minor]) rule(n === null || (Number.isSafeInteger(n) && n >= 0), 'ai_traces_counts_non_negative');
  rule(/^[A-Z]{3}$/.test(t.cost_currency), 'ai_traces_cost_currency_format');
  rule(t.erased_at === null || (t.output === null && t.inputs_hash === null && t.refusal === null && t.plan_session_id === null && t.run_id === null), 'ai_traces_erased_has_no_content');
  for (const o of [t.engine_versions, t.flags, t.validation]) rule(o !== null && typeof o === 'object' && !Array.isArray(o), 'ai_traces_*_object');
}

function checkConsent(c: ConsentRecord): void {
  rule(c.subject_user_id !== null || c.plan_session_id !== null, 'consent_records_has_subject');
  rule(CONSENT_TYPES.includes(c.type), 'consent_type');
  rule(c.withdrawn_at === null || c.withdrawn_at >= c.granted_at, 'consent_records_withdrawn_after_grant');
}

/** plan_messages (DM-15, DM-18): redacted rows only, each role with its own columns. */
function checkMessage(m: PlanMessageRecord): void {
  rule(ID.message.test(m.id), 'plan_messages_id_format');
  rule(Number.isSafeInteger(m.turn_n) && m.turn_n >= 1, 'plan_messages_turn_positive');
  rule(['USER', 'ASSISTANT', 'NOTICE'].includes(m.role), 'plan_messages_role');
  if (m.role === 'USER') rule(typeof m.text_redacted === 'string' && m.text === null && m.notice_code === null && m.model_called === false, 'plan_messages_user_row (redacted text; model_called written false, rows are never updated)');
  if (m.role === 'ASSISTANT') rule(typeof m.text === 'string' && typeof m.text_shown === 'string' && m.text_redacted === null && m.notice_code === null && m.model_called === true, 'plan_messages_assistant_row');
  if (m.role === 'NOTICE') rule(m.notice_code !== null && typeof m.notice_template_id === 'string' && typeof m.text_shown === 'string' && m.text_redacted === null && m.text === null, 'plan_messages_notice_row (DM-18 text_shown, T05-m6)');
}

function checkKey(k: IdempotencyRecord): void {
  rule(k.expires_at > k.created_at, 'idempotency_keys_expiry');
  rule(k.response_ref === null || (typeof k.response_ref === 'object' && !Array.isArray(k.response_ref)), 'idempotency_keys_response_ref_object');
}

/** A PlanStore that keeps everything in this process. */
export function createMemoryStore(): PlanStore {
  const sessions = new Map<string, PlanSessionRecord>();
  const itineraries = new Map<string, ItineraryRecord>();
  const versions = new Map<string, VersionRecord[]>(); // by itinerary ID, in n order
  const runs = new Map<string, RunRecord>();
  const keys = new Map<string, IdempotencyRecord>();
  const traces = new Map<string, AiTraceRecord>();
  const consents: ConsentRecord[] = [];
  const messages: PlanMessageRecord[] = [];
  const audit: AuditRecord[] = [];
  const journeys = new Map<string, JourneyRecord>(); // by plan session
  const enquiries: EnquiryRecord[] = [];
  /** P13 tombstones: an erased session's ID (with its J-10 setting) and its runs' IDs. IDs only. */
  const erased = new Map<string, { dropRetrievedIds: boolean; at: IsoDateTime }>();
  const erasedRuns = new Set<string>();
  const keyOf = (scope: string, route: string, key: string) => JSON.stringify([scope, route, key]);
  const live = (k: IdempotencyRecord | undefined, now: IsoDateTime): IdempotencyRecord | null => (k !== undefined && k.expires_at > now ? k : null);

  return {
    async beginCompose(input: BeginComposeInput): Promise<ClaimResult> {
      const { session, itinerary, consent, run, idempotency } = input;
      const existing = live(keys.get(keyOf(idempotency.scope_hash, idempotency.route, idempotency.key)), idempotency.created_at);
      if (existing !== null) return { created: false, existing: copy(existing) };
      // Check every row before writing any: one transaction.
      checkSession(session);
      rule(!sessions.has(session.id), 'plan_sessions_pkey');
      rule(ID.itinerary.test(itinerary.id) && !itineraries.has(itinerary.id), 'itineraries_id_format / pkey');
      rule(itinerary.plan_session_id === session.id && itinerary.current_version_n === null, 'itineraries_plan_session_id_fkey (a new itinerary has no version)');
      checkConsent(consent);
      rule(consent.plan_session_id === session.id, 'consent_records: the C8 record names the new session');
      checkRun(run);
      rule(run.plan_session_id === session.id && run.state === 'RUNNING' && !runs.has(run.id), 'plan_runs_plan_session_id_fkey / pkey');
      checkKey(idempotency);
      rule(idempotency.run_id === run.id, 'idempotency_keys: a stream route names its run');
      sessions.set(session.id, copy(session));
      itineraries.set(itinerary.id, copy(itinerary));
      versions.set(itinerary.id, []);
      consents.push(copy(consent));
      runs.set(run.id, copy(run));
      keys.set(keyOf(idempotency.scope_hash, idempotency.route, idempotency.key), copy(idempotency));
      return { created: true };
    },

    async getSession(planId) {
      const s = sessions.get(planId);
      return s === undefined ? null : copy(s);
    },

    async getItinerary(planSessionId) {
      const found = [...itineraries.values()].find((i) => i.plan_session_id === planSessionId);
      return found === undefined ? null : copy(found);
    },

    async appendVersion(version) {
      const itinerary = itineraries.get(version.itinerary_id);
      rule(itinerary !== undefined, 'itinerary_versions_itinerary_id_fkey');
      checkVersion(version);
      const list = versions.get(version.itinerary_id) ?? [];
      rule(version.n === list.length + 1, 'itinerary_versions_itinerary_n_uq (the next version is current + 1)');
      rule(!list.some((v) => v.id === version.id), 'itinerary_versions_pkey');
      list.push(copy(version));
      versions.set(version.itinerary_id, list);
      (itinerary as ItineraryRecord).current_version_n = version.n;
    },

    async commitCompose({ version, trace, run }) {
      // Check all three before writing any: one transaction.
      const r = runs.get(run.id);
      rule(r !== undefined && r.state === 'RUNNING', 'a run ends once');
      const ended: RunRecord = { ...(r as RunRecord), state: 'DONE', ended_at: run.ended_at, last_seq: run.last_seq, result: 'VERSION_CREATED', ...(run.terminal === undefined ? {} : { terminal: run.terminal }) };
      checkRun(ended);
      const itinerary = itineraries.get(version.itinerary_id);
      rule(itinerary !== undefined && itinerary.plan_session_id === ended.plan_session_id, 'itinerary_versions_itinerary_id_fkey (the run\'s own itinerary)');
      checkVersion(version);
      rule(version.n === (versions.get(version.itinerary_id) ?? []).length + 1, 'itinerary_versions_itinerary_n_uq (the next version is current + 1)');
      checkTrace(trace);
      rule(!traces.has(trace.id) && trace.run_id === run.id && trace.plan_session_id === ended.plan_session_id, 'ai_traces: the run\'s own trace, once');
      rule(version.ai_trace_id === trace.id, 'the version names its trace');
      (versions.get(version.itinerary_id) as VersionRecord[]).push(copy(version));
      (itinerary as ItineraryRecord).current_version_n = version.n;
      traces.set(trace.id, copy(trace));
      runs.set(run.id, ended);
    },

    async getVersion(itineraryId, n) {
      const v = (versions.get(itineraryId) ?? []).find((x) => x.n === n);
      return v === undefined ? null : copy(v);
    },

    async listVersions(itineraryId, page) {
      const all = [...(versions.get(itineraryId) ?? [])].reverse();
      return all.filter((v) => page.before === null || v.n < page.before).slice(0, page.limit).map(copy);
    },

    async getRun(runId) {
      const r = runs.get(runId);
      return r === undefined ? null : copy(r);
    },

    async activeRun(planSessionId) {
      const r = [...runs.values()].find((x) => x.plan_session_id === planSessionId && x.state === 'RUNNING');
      return r === undefined ? null : copy(r);
    },

    async finishRun(runId, end) {
      if (erasedRuns.has(runId)) return; // P13 deleted the run (an UPDATE that matches no row)
      const r = runs.get(runId);
      rule(r !== undefined, 'plan_runs_pkey (no such run)');
      rule((r as RunRecord).state === 'RUNNING', 'a run ends once');
      const next: RunRecord = { ...(r as RunRecord), ...end };
      checkRun(next);
      rule(end.state !== 'RUNNING', 'plan_runs_state');
      runs.set(runId, next);
    },

    async getIdempotencyKey(scopeHash, route, key, now) {
      const k = live(keys.get(keyOf(scopeHash, route, key)), now);
      return k === null ? null : copy(k);
    },

    async claimIdempotencyKey(record) {
      const existing = live(keys.get(keyOf(record.scope_hash, record.route, record.key)), record.created_at);
      if (existing !== null) return { created: false, existing: copy(existing) };
      checkKey(record);
      keys.set(keyOf(record.scope_hash, record.route, record.key), copy(record));
      return { created: true };
    },

    async insertTrace(input) {
      // P13: a late trace of an erased session (its run was still finishing) is stored erased, never with its content.
      const tomb = input.plan_session_id === null ? undefined : erased.get(input.plan_session_id);
      const trace = tomb === undefined ? input : metricsOnly(input, tomb.at, tomb.dropRetrievedIds);
      checkTrace(trace);
      rule(!traces.has(trace.id), 'ai_traces_pkey');
      rule(trace.plan_session_id === null || sessions.has(trace.plan_session_id), 'ai_traces_plan_session_id_fkey');
      rule(trace.run_id === null || runs.has(trace.run_id), 'ai_traces_run_id_fkey');
      traces.set(trace.id, copy(trace));
    },

    async getTrace(id) {
      const t = traces.get(id);
      return t === undefined ? null : copy(t);
    },

    async listTraces(planSessionId) {
      return [...traces.values()].filter((t) => t.plan_session_id === planSessionId).map(copy);
    },

    async listConsents(planSessionId) {
      return consents.filter((c) => c.plan_session_id === planSessionId).map(copy);
    },

    async beginRun({ run, idempotency, chatTurn }) {
      const existing = live(keys.get(keyOf(idempotency.scope_hash, idempotency.route, idempotency.key)), idempotency.created_at);
      if (existing !== null) return { created: false, existing: copy(existing) };
      const session = sessions.get(run.plan_session_id);
      rule(session !== undefined, 'plan_runs_plan_session_id_fkey');
      const busy = [...runs.values()].find((r) => r.plan_session_id === run.plan_session_id && r.state === 'RUNNING');
      if (busy !== undefined) return { created: false, busy: copy(busy) }; // plan_runs_one_running_uq
      checkRun(run);
      rule(run.state === 'RUNNING' && !runs.has(run.id), 'plan_runs: a new run is RUNNING (pkey)');
      checkKey(idempotency);
      rule(idempotency.run_id === run.id, 'idempotency_keys: a stream route names its run');
      runs.set(run.id, copy(run));
      keys.set(keyOf(idempotency.scope_hash, idempotency.route, idempotency.key), copy(idempotency));
      let turn: number | null = null;
      if (chatTurn) {
        const s = session as PlanSessionRecord;
        s.chat_turns += 1;
        s.last_activity_at = run.started_at;
        turn = s.chat_turns;
      }
      return { created: true, turn_n: turn };
    },

    async recordScreenedTurn({ run, idempotency, messages: rows }) {
      const existing = live(keys.get(keyOf(idempotency.scope_hash, idempotency.route, idempotency.key)), idempotency.created_at);
      if (existing !== null) return { created: false, existing: copy(existing) };
      const session = sessions.get(run.plan_session_id);
      rule(session !== undefined, 'plan_runs_plan_session_id_fkey');
      checkRun(run);
      rule(run.state === 'DONE' && !runs.has(run.id), 'plan_runs: a screened turn is filed as an ended run (pkey)');
      checkKey(idempotency);
      const turn = (session as PlanSessionRecord).chat_turns + 1;
      const filed = rows.map((m) => ({ ...m, turn_n: turn }) as PlanMessageRecord);
      for (const m of filed) {
        checkMessage(m);
        rule(m.plan_session_id === run.plan_session_id && !messages.some((x) => x.id === m.id), 'plan_messages_plan_session_id_fkey / pkey');
      }
      runs.set(run.id, copy(run));
      keys.set(keyOf(idempotency.scope_hash, idempotency.route, idempotency.key), copy(idempotency));
      (session as PlanSessionRecord).chat_turns = turn;
      (session as PlanSessionRecord).last_activity_at = run.started_at;
      messages.push(...filed.map(copy));
      return { created: true, turn_n: turn };
    },

    async appendMessages(rows) {
      for (const m of rows) {
        checkMessage(m);
        rule(sessions.has(m.plan_session_id) && !messages.some((x) => x.id === m.id), 'plan_messages_plan_session_id_fkey / pkey');
        rule(m.run_id === null || runs.has(m.run_id), 'plan_messages_run_id_fkey');
        // Review V-2 (T-061): a run that is no longer RUNNING takes no new rows (in the same step as the write).
        rule(m.run_id === null || runs.get(m.run_id)?.state === 'RUNNING', 'a run that has ended takes no new rows');
      }
      messages.push(...rows.map(copy));
    },

    async listMessages(planSessionId, page) {
      return messages.filter((m) => m.plan_session_id === planSessionId && (page.afterTurn === null || m.turn_n > page.afterTurn)).slice(0, page.limit).map(copy);
    },

    async finishRunWithTrace(runId, end, trace) {
      if (erasedRuns.has(runId)) {
        if (trace !== null) await this.insertTrace(trace);
        return;
      }
      const r = runs.get(runId);
      rule(r !== undefined && r.state === 'RUNNING', 'a run ends once');
      const next: RunRecord = { ...(r as RunRecord), ...end };
      checkRun(next);
      rule(end.state !== 'RUNNING', 'plan_runs_state');
      if (trace !== null) {
        checkTrace(trace);
        rule(!traces.has(trace.id) && trace.run_id === runId && trace.plan_session_id === next.plan_session_id, "ai_traces: the run's own trace, once");
      }
      runs.set(runId, copy(next));
      if (trace !== null) traces.set(trace.id, copy(trace));
    },

    async appendRunVersion({ version, trace, run_id }) {
      const itinerary = itineraries.get(version.itinerary_id);
      rule(itinerary !== undefined, 'itinerary_versions_itinerary_id_fkey');
      // Review V-2 (T-061): a run that is no longer RUNNING stores no version (in the same step as the write).
      rule(runs.get(run_id)?.state === 'RUNNING', 'a run that has ended stores no version');
      const list = versions.get(version.itinerary_id) ?? [];
      if (version.parent_n !== list.length || version.n !== list.length + 1) return { created: false, current_version: list.length === 0 ? null : list.length };
      checkVersion(version);
      rule(!list.some((v) => v.id === version.id), 'itinerary_versions_pkey');
      if (trace !== null) {
        checkTrace(trace);
        rule(!traces.has(trace.id) && (trace.run_id === null || runs.has(trace.run_id)), 'ai_traces_pkey / run_id_fkey');
        rule(version.ai_trace_id === trace.id, 'the version names its trace');
      }
      list.push(copy({ ...version, working_set: version.working_set ?? null }));
      versions.set(version.itinerary_id, list);
      (itinerary as ItineraryRecord).current_version_n = version.n;
      if (trace !== null) traces.set(trace.id, copy(trace));
      return { created: true };
    },

    async eraseSession(p) {
      const existing = live(keys.get(keyOf(p.idempotency.scope_hash, p.idempotency.route, p.idempotency.key)), p.idempotency.created_at);
      if (existing !== null) return { created: false, existing: copy(existing) };
      const session = sessions.get(p.planSessionId);
      rule(session !== undefined, 'plan_sessions_pkey (no such session)');
      checkConsent(p.withdrawal);
      rule(p.withdrawal.type === 'C8' && p.withdrawal.withdrawn_at !== null && p.withdrawal.plan_session_id === p.planSessionId, 'consent_records: the C8 withdrawal names the session');
      checkKey(p.idempotency);
      rule(p.audit.action === 'PLAN_SESSION_DELETED' && p.audit.plan_session_id === p.planSessionId, 'audit_events: the deletion names the session');
      // Checked; now one transaction.
      const sessionRuns = [...runs.values()].filter((r) => r.plan_session_id === p.planSessionId).map((r) => r.id);
      for (const id of sessionRuns) {
        runs.delete(id);
        erasedRuns.add(id);
      }
      for (const [id, it] of [...itineraries]) {
        if (it.plan_session_id !== p.planSessionId) continue;
        versions.delete(id);
        itineraries.delete(id);
      }
      for (let i = messages.length - 1; i >= 0; i--) if (messages[i]?.plan_session_id === p.planSessionId) messages.splice(i, 1);
      for (let i = enquiries.length - 1; i >= 0; i--) if (enquiries[i]?.plan_session_id === p.planSessionId) enquiries.splice(i, 1);
      const planPath = `/plans/${p.planSessionId}`;
      for (const [k, v] of [...keys]) if (v.route.includes(`${planPath}/`) || v.route.endsWith(planPath) || (v.run_id !== null && sessionRuns.includes(v.run_id))) keys.delete(k);
      for (const [id, t] of traces) if (t.plan_session_id === p.planSessionId) traces.set(id, metricsOnly(t, p.at, p.dropRetrievedIds));
      sessions.delete(p.planSessionId);
      erased.set(p.planSessionId, { dropRetrievedIds: p.dropRetrievedIds, at: p.at });
      consents.push(copy(p.withdrawal));
      audit.push(copy(p.audit));
      keys.set(keyOf(p.idempotency.scope_hash, p.idempotency.route, p.idempotency.key), copy(p.idempotency));
      return { created: true };
    },

    async listAudit() {
      return audit.map(copy);
    },

    async createJourney({ journey, consents: rows, audit: row, idempotency }) {
      const existing = live(keys.get(keyOf(idempotency.scope_hash, idempotency.route, idempotency.key)), idempotency.created_at);
      if (existing !== null) return { created: false, existing: copy(existing) };
      const session = sessions.get(journey.plan_session_id);
      const itinerary = itineraries.get(journey.itinerary_id);
      rule(session !== undefined && itinerary !== undefined && itinerary.plan_session_id === journey.plan_session_id, 'journeys_plan_session_id_fkey / itinerary_id_fkey');
      rule(/^jrn_[A-Za-z0-9_]+$/.test(journey.id) && ID.option.test(journey.option_id), 'journeys_id_format / option_id_format');
      rule((session as PlanSessionRecord).user_id === journey.user_id, 'journeys: only the account that claimed the plan requests its journey (API §2.4)');
      if (journeys.has(journey.plan_session_id)) return { created: false, journey_exists: true };
      const current = (itinerary as ItineraryRecord).current_version_n;
      if (current !== journey.plan_version_n) return { created: false, current_version: current };
      for (const c of rows) {
        checkConsent(c);
        rule(c.plan_session_id === journey.plan_session_id && c.subject_user_id === journey.user_id, 'consent_records: P12 consents name the session and the user');
      }
      rule(row.action === 'JOURNEY_REQUESTED' && row.journey_id === journey.id, 'audit_events: JOURNEY_REQUESTED names the journey');
      checkKey(idempotency);
      journeys.set(journey.plan_session_id, copy(journey));
      (itinerary as ItineraryRecord).journey_id = journey.id;
      consents.push(...rows.map(copy));
      audit.push(copy(row));
      keys.set(keyOf(idempotency.scope_hash, idempotency.route, idempotency.key), copy(idempotency));
      return { created: true };
    },

    async createEnquiry({ enquiry, consent, idempotency }) {
      const existing = live(keys.get(keyOf(idempotency.scope_hash, idempotency.route, idempotency.key)), idempotency.created_at);
      if (existing !== null) return { created: false, existing: copy(existing) };
      rule(sessions.has(enquiry.plan_session_id), 'enquiries_plan_session_id_fkey');
      rule(/^enq_[A-Za-z0-9_]+$/.test(enquiry.id) && !enquiries.some((e) => e.id === enquiry.id), 'enquiries_id_format / pkey');
      rule(enquiry.contact_email.length > 0 && enquiry.contact_email.length <= 254, 'enquiries_contact_email_length');
      checkConsent(consent);
      rule(consent.id === enquiry.consent_id && consent.plan_session_id === enquiry.plan_session_id, 'consent_records: the enquiry\'s contact consent names it');
      checkKey(idempotency);
      enquiries.push(copy(enquiry));
      consents.push(copy(consent));
      keys.set(keyOf(idempotency.scope_hash, idempotency.route, idempotency.key), copy(idempotency));
      return { created: true };
    },

    async listEnquiries(planSessionId) {
      return enquiries.filter((e) => e.plan_session_id === planSessionId).map(copy);
    },

    async getJourney(planSessionId) {
      const j = journeys.get(planSessionId);
      return j === undefined ? null : copy(j);
    },

    async claimSession({ planSessionId, userId, at, consent, audit: row, idempotency }) {
      const existing = live(keys.get(keyOf(idempotency.scope_hash, idempotency.route, idempotency.key)), idempotency.created_at);
      if (existing !== null) return { created: false, existing: copy(existing) };
      const session = sessions.get(planSessionId);
      rule(session !== undefined, 'plan_sessions_pkey (no such session)');
      const s = session as PlanSessionRecord;
      if (s.user_id !== null && s.user_id !== userId) return { created: false, claimed_by_other: true };
      const next: PlanSessionRecord = s.user_id === userId ? s : { ...s, user_id: userId, claimed_at: at, expires_at: null, last_activity_at: at };
      checkSession(next);
      if (consent !== null) {
        checkConsent(consent);
        rule(consent.type === 'C8' && consent.subject_user_id === userId && consent.plan_session_id === planSessionId, 'consent_records: the C8 link names the user and the session');
      }
      rule(row.action === 'PLAN_CLAIMED' && row.plan_session_id === planSessionId && row.user_id === userId, 'audit_events: PLAN_CLAIMED names the session and the user');
      checkKey(idempotency);
      if (s.user_id === null) {
        sessions.set(planSessionId, copy(next));
        if (consent !== null) consents.push(copy(consent));
        audit.push(copy(row));
      }
      keys.set(keyOf(idempotency.scope_hash, idempotency.route, idempotency.key), copy(idempotency));
      return { created: true };
    },

    async commitVersion({ version, idempotency }) {
      const existing = live(keys.get(keyOf(idempotency.scope_hash, idempotency.route, idempotency.key)), idempotency.created_at);
      if (existing !== null) return { created: false, existing: copy(existing) };
      const itinerary = itineraries.get(version.itinerary_id);
      rule(itinerary !== undefined, 'itinerary_versions_itinerary_id_fkey');
      const list = versions.get(version.itinerary_id) ?? [];
      if (version.parent_n !== list.length || version.n !== list.length + 1) return { created: false, current_version: list.length === 0 ? null : list.length };
      checkVersion(version);
      checkKey(idempotency);
      rule(!list.some((v) => v.id === version.id), 'itinerary_versions_pkey');
      list.push(copy({ ...version, working_set: version.working_set ?? null }));
      versions.set(version.itinerary_id, list);
      (itinerary as ItineraryRecord).current_version_n = version.n;
      keys.set(keyOf(idempotency.scope_hash, idempotency.route, idempotency.key), copy(idempotency));
      return { created: true };
    },
  };
}
