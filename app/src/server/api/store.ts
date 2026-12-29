// Planner storage behind one interface (WP-16 part 1; brief T-038; REPLAN option A, F-31).
//
// `PlanStore` is shaped on the WP-11 tables (db/migrations 0005, 0006, 0008): plan_sessions, itineraries,
// itinerary_versions, plan_runs, idempotency_keys, ai_traces and consent_records. Record fields are the column
// names, so the Postgres implementation (WP-14, when packages are possible) maps them one to one. Part 1 ships the
// in-memory implementation (memory-store.ts), which enforces the same table rules (ID formats, the one-running-run
// index, version numbering, append-only rows, margin_minor null) so tests catch what the database would refuse.
//
// Two notes on the mapping:
// - A version is stored as the whole RenderedPlan (`plan`). WP-14 splits it into itinerary_versions (plan_meta,
//   rendered), itinerary_options and itinerary_items, and rebuilds it on read (freezing stored rows, C-27).
// - The run's event buffer is not here: in production it lives in the job store (Redis, DM-20); in part 1 it is
//   the in-process run registry (runs.ts).
// Every method is async, as a database call is.

import type { IsoDateTime, Language, NoticeCode, ReviewState } from '../../core/contracts/types/common.ts';
import type { PlanRequest } from '../../core/contracts/types/plan-request.ts';
import type { RenderedPlan } from '../../core/contracts/types/rendered-plan.ts';
import type { WorkingSet } from '../planner/pipeline.ts';
import type { PlanDiff, RunKind } from './types.ts';

/** plan_sessions (0006; DM-16). */
export type PlanSessionRecord = {
  id: string;
  user_id: string | null;
  /** Keyed hash of the device cookie (never the cookie); binds access to an anonymous plan (API §2.4). */
  anon_device_hash: string | null;
  language: Language;
  /** The PlanRequest as submitted (P1: `request` stored unchanged). */
  inputs: PlanRequest;
  consent_c8_at: IsoDateTime | null;
  chat_turns: number;
  price_variant: string | null;
  created_at: IsoDateTime;
  expires_at: IsoDateTime | null;
  claimed_at: IsoDateTime | null;
  last_activity_at: IsoDateTime;
};

/** itineraries (0006). */
export type ItineraryRecord = {
  id: string;
  plan_session_id: string | null;
  journey_id: string | null;
  origin: 'AI_PLANNER' | 'STEP_BY_STEP' | 'COORDINATOR';
  current_version_n: number | null;
  created_at: IsoDateTime;
};

/** itinerary_versions (0006; DM-11, DM-21), append-only, with the whole version as rendered. */
export type VersionRecord = {
  id: string;
  itinerary_id: string;
  n: number;
  parent_n: number | null;
  created_by: 'AI' | 'USER' | 'COORDINATOR';
  /** PlanDiff.v1; null for version 1. */
  diff: PlanDiff | null;
  ai_trace_id: string | null;
  review_state: ReviewState;
  plan: RenderedPlan;
  /**
   * What the version was built from (pipeline WorkingSet: candidate set, option sets, composition, costs), or null (a
   * NOTICE_ONLY or COORDINATOR_FALLBACK version). Internal: never sent. WP-16 part 2 resolves chat placeholders with it
   * and T-042b edits with it. WP-14 stores it as JSON with the version (proposed DM-24).
   */
  working_set: WorkingSet | null;
  created_at: IsoDateTime;
};

export type RunState = 'RUNNING' | 'DONE' | 'CANCELLED' | 'FAILED';

/** plan_runs (0006; DM-20). */
export type RunRecord = {
  id: string;
  plan_session_id: string;
  kind: RunKind;
  state: RunState;
  started_at: IsoDateTime;
  ended_at: IsoDateTime | null;
  last_seq: number;
  /** The terminal event's result: VERSION_CREATED, NO_CHANGE, CANCELLED or the error code. */
  result: string | null;
  /** WP-16 part 2: the terminal event's `data` (P5, P7), so a replay after the buffer is gone rebuilds it exactly (proposed DM-20 column); null for P1, which rebuilds from version 1. */
  terminal?: Record<string, unknown> | null;
};

/** plan_messages (DM-15, DM-18), append-only: redacted text only, never raw text (T05-M1). */
export type PlanMessageRecord = {
  id: string;
  plan_session_id: string;
  run_id: string | null;
  turn_n: number;
  role: 'USER' | 'ASSISTANT' | 'NOTICE';
  /** USER: the text after redaction and health-term stripping (WP-06 text_redacted). */
  text_redacted: string | null;
  /** USER: class -> count, no values (lower-case API classes). */
  redaction_counts: Record<string, number> | null;
  /** USER: the screen's notice code, or null. */
  screen_result: NoticeCode | null;
  /** ASSISTANT: the validated reply with placeholders unresolved (history never shows the model a number). */
  text: string | null;
  /** ASSISTANT: the reply as shown (resolved by code); NOTICE: the notice text as shown (T05-m6). */
  text_shown: string | null;
  notice_code: NoticeCode | null;
  notice_template_id: string | null;
  /** Rows are never updated: the USER row is written with false; the row that ends the turn carries the turn's value. */
  model_called: boolean;
  /** USER: the turn's base_version; ASSISTANT and NOTICE: the version current when written. */
  based_on_version_n: number | null;
  created_at: IsoDateTime;
};

/** idempotency_keys (0006; DM-19): hashes and IDs only, kept 24 h (DM-23). */
export type IdempotencyRecord = {
  scope_hash: string;
  route: string;
  key: string;
  request_hash: string;
  response_status: number | null;
  /** A JSON route's response body, replayed for the same key and body. */
  response_ref: Record<string, unknown> | null;
  /** A stream route's run, re-attached for the same key and body. */
  run_id: string | null;
  created_at: IsoDateTime;
  expires_at: IsoDateTime;
};

/** ai_traces (0008; Data Model §5, DM-12, DM-17): one row per model stage run, pseudonymised, append-only. */
export type AiTraceRecord = {
  id: string;
  stage: 'INTAKE' | 'COMPOSE' | 'REGENERATE' | 'COPILOT' | 'CHAT';
  plan_session_id: string | null;
  run_id: string | null;
  prompt_version: string | null;
  model: string | null;
  answered_by_model: string | null;
  effort: string | null;
  schema_version: string | null;
  engine_versions: Record<string, unknown>;
  flags: Record<string, unknown>;
  inputs_hash: string | null;
  retrieved_ids: string[];
  output: Record<string, unknown> | null;
  refusal: Record<string, unknown> | null;
  validation: Record<string, unknown>;
  attempts: number;
  latency_ms: number | null;
  input_tokens: number | null;
  output_tokens: number | null;
  cache_read_tokens: number | null;
  cache_creation_tokens: number | null;
  cost_minor: number | null;
  cost_currency: string;
  reviewer_id: string | null;
  created_at: IsoDateTime;
  erased_at: IsoDateTime | null;
};

/** consent_records (0005), append-only. C8 is recorded with the plan session and the text version. */
export type ConsentRecord = {
  id: string;
  subject_user_id: string | null;
  plan_session_id: string | null;
  type: 'C1' | 'C2' | 'C3' | 'C4' | 'C5' | 'C6' | 'C7' | 'C8' | 'C9' | 'C10';
  text_version_hash: string;
  scope: Record<string, unknown>;
  granted_at: IsoDateTime;
  withdrawn_at: IsoDateTime | null;
  recorded_at: IsoDateTime;
};

/**
 * journeys (Data Model §4; DM-22) as P12 writes it: the hand-off to the coordinator queue. IDs, codes and the hospitals
 * the patient picked; no money (C-12: no margin figure), nothing booked, charged or sent (G-9).
 */
export type JourneyRecord = {
  id: string;
  user_id: string;
  plan_session_id: string;
  itinerary_id: string;
  plan_version_n: number;
  option_id: string;
  state: 'PLANNING';
  hospital_ids: string[];
  role: 'SELF' | 'CAREGIVER';
  created_at: IsoDateTime;
};

/**
 * An enquiry behind a notice that promises contact (API v1.2.1 P17; C-44; F-15): the plan, the notice code, the email
 * address to answer and its contact consent. Personal data (the address): never logged or sent anywhere by the API, and
 * erased with the plan (P13).
 */
export type EnquiryRecord = {
  id: string;
  plan_session_id: string;
  plan_version_n: number;
  notice_code: NoticeCode;
  contact_email: string;
  consent_id: string;
  created_at: IsoDateTime;
};

/** audit_events (Data Model v1 §8): what happened, by whom, IDs and codes only (API §2.12: P12, P13, P14), append-only. */
export type AuditRecord = {
  id: string;
  action: 'PLAN_SESSION_DELETED' | 'JOURNEY_REQUESTED' | 'PLAN_CLAIMED';
  plan_session_id: string;
  journey_id: string | null;
  user_id: string | null;
  at: IsoDateTime;
};

/**
 * Trace flags that are metrics (planner cost and quality reports), the only ones an erased trace keeps (P13, DM-17).
 * The rest name the user's choices or the plan's records (chosen hospitals, locks, slots, the base version, tool names)
 * and go with the plan.
 */
export const METRIC_TRACE_FLAGS: readonly string[] = Object.freeze(['kill_switch', 'explanation_shown', 'cancelled', 'fault', 'error_code', 'outcome', 'fallback_reason', 'transport_error', 'text_dropped']);

/**
 * P13 erasure of one ai_traces row (API §4 P13; DM-17; review J-10): no output, inputs hash, refusal, session or run;
 * metric flags only; `erased_at` set. `dropRetrievedIds` is the J-10 setting (`erasure_drop_retrieved_ids`, pending
 * counsel FA-3, DM-17): retrieved record IDs name the procedure (trt_…, prot_hosp_…_<procedure>), so they go unless
 * counsel agrees they may stay. Stage, model and engine versions, attempts, tokens, cost, latency and validation codes stay.
 */
export function metricsOnly(t: AiTraceRecord, at: IsoDateTime, dropRetrievedIds: boolean): AiTraceRecord {
  return {
    ...t,
    plan_session_id: null,
    run_id: null,
    inputs_hash: null,
    output: null,
    refusal: null,
    retrieved_ids: dropRetrievedIds ? [] : [...t.retrieved_ids],
    flags: Object.fromEntries(Object.entries(t.flags).filter(([k]) => METRIC_TRACE_FLAGS.includes(k))),
    erased_at: t.erased_at ?? at,
  };
}

/** P13: everything of one plan session, in one transaction (API §4 P13). */
export type EraseSessionInput = {
  planSessionId: string;
  at: IsoDateTime;
  /** The C8 withdrawal, appended (consent rows are never updated; it keeps IDs and times only). */
  withdrawal: ConsentRecord;
  audit: AuditRecord;
  /** P13's own key, kept (scoped to the caller, not to the plan), so a retry replays 204. */
  idempotency: IdempotencyRecord;
  /** Review J-10, pending counsel (FA-3, DM-17): drop `retrieved_ids` from the session's traces. */
  dropRetrievedIds: boolean;
};
// eraseSession also deletes the session's enquiries (their addresses are personal data linked to the plan).

/** What P1 writes before its stream opens, in one transaction (API §2.5: the key is claimed with the run). */
export type BeginComposeInput = {
  session: PlanSessionRecord;
  itinerary: ItineraryRecord;
  consent: ConsentRecord;
  run: RunRecord;
  idempotency: IdempotencyRecord;
};

/** The key was new and everything was written, or the key already existed (nothing written; replay it). */
export type ClaimResult = { created: true } | { created: false; existing: IdempotencyRecord };

/** A write the tables would refuse (a CHECK or foreign key of the WP-11 migrations). The message names the rule, never a value. */
export class StoreConstraintError extends Error {
  override name = 'StoreConstraintError';
}

/** A run of P5 or P7: its row (RUNNING) and its key in one transaction; refused while another run of the session runs. */
export type BeginRunResult = { created: true; turn_n: number | null } | { created: false; existing: IdempotencyRecord } | { created: false; busy: RunRecord };

/** P8 (later P9, P11): the version and its JSON key in one transaction. */
export type CommitVersionResult = { created: true } | { created: false; existing: IdempotencyRecord } | { created: false; current_version: number | null };

export type PlanStore = {
  /** P1: session, itinerary, C8 record, run and idempotency key in one transaction; nothing is written if the key exists. */
  beginCompose(input: BeginComposeInput): Promise<ClaimResult>;
  getSession(planId: string): Promise<PlanSessionRecord | null>;
  getItinerary(planSessionId: string): Promise<ItineraryRecord | null>;
  /** Appends version n = current + 1 (or 1) and moves the itinerary's current version, in one transaction. */
  appendVersion(version: VersionRecord): Promise<void>;
  /**
   * P1's end, in one transaction: version 1, the run's COMPOSE trace and the run's end (DONE, with the seq of the
   * `done` event the stream will send). Nothing is written if any part is refused, so no version exists without its
   * trace and no event is sent before both are stored (API §2.8: nothing shown is ever taken back).
   */
  commitCompose(p: { version: VersionRecord; trace: AiTraceRecord; run: { id: string; ended_at: IsoDateTime; last_seq: number; /** P10 recompose: its `done` data, for a replay once the buffer is gone. */ terminal?: Record<string, unknown> | null } }): Promise<void>;
  getVersion(itineraryId: string, n: number): Promise<VersionRecord | null>;
  /** Newest first; `before` (exclusive) pages back. */
  listVersions(itineraryId: string, page: { before: number | null; limit: number }): Promise<VersionRecord[]>;
  getRun(runId: string): Promise<RunRecord | null>;
  /** The session's RUNNING run, if any (the one-run lock). */
  activeRun(planSessionId: string): Promise<RunRecord | null>;
  /** RUNNING → DONE, CANCELLED or FAILED, once. */
  finishRun(runId: string, end: { state: Exclude<RunState, 'RUNNING'>; ended_at: IsoDateTime; last_seq: number; result: string }): Promise<void>;
  /** The live key (not expired at `now`), or null. */
  getIdempotencyKey(scopeHash: string, route: string, key: string, now: IsoDateTime): Promise<IdempotencyRecord | null>;
  /** A JSON route's key with its stored response; nothing is written if a live key exists. */
  claimIdempotencyKey(record: IdempotencyRecord): Promise<ClaimResult>;
  insertTrace(trace: AiTraceRecord): Promise<void>;
  getTrace(id: string): Promise<AiTraceRecord | null>;
  listTraces(planSessionId: string): Promise<AiTraceRecord[]>;
  listConsents(planSessionId: string): Promise<ConsentRecord[]>;
  /**
   * P5, P7: the run (RUNNING) and its idempotency key, in one transaction. Nothing is written if the key exists
   * (replay it) or another run of the session is RUNNING (409 RUN_IN_PROGRESS). `chatTurn`: plan_sessions.chat_turns + 1
   * and last_activity_at, and the new turn number is returned.
   */
  beginRun(input: { run: RunRecord; idempotency: IdempotencyRecord; chatTurn: boolean }): Promise<BeginRunResult>;
  /**
   * P5's emergency turn (API v1.2 P5 build rules): the run, already ended, its key, the chat count and the turn's rows in
   * one transaction. Another running run never refuses it. Returns the turn number the rows were filed under.
   */
  recordScreenedTurn(input: { run: RunRecord; idempotency: IdempotencyRecord; messages: Omit<PlanMessageRecord, 'turn_n'>[] }): Promise<{ created: true; turn_n: number } | { created: false; existing: IdempotencyRecord }>;
  /**
   * Appends chat rows (never updated). Review V-2 (T-058, T-061): a row of a run that is no longer RUNNING is refused in
   * the same step (the server may have ended the run while the write waited); only the trace insert stays allowed.
   */
  appendMessages(rows: readonly PlanMessageRecord[]): Promise<void>;
  /** Oldest first; `afterTurn` (exclusive) pages forward. */
  listMessages(planSessionId: string, page: { afterTurn: number | null; limit: number }): Promise<PlanMessageRecord[]>;
  /** RUNNING → DONE, CANCELLED or FAILED with the run's trace, in one transaction (P5, P7). */
  finishRunWithTrace(runId: string, end: { state: Exclude<RunState, 'RUNNING'>; ended_at: IsoDateTime; last_seq: number; result: string; terminal: Record<string, unknown> | null }, trace: AiTraceRecord | null): Promise<void>;
  /** P8: version n = current + 1 and its JSON key, in one transaction; nothing is written if the key exists or `version.parent_n` is no longer current. */
  commitVersion(p: { version: VersionRecord; idempotency: IdempotencyRecord }): Promise<CommitVersionResult>;
  /**
   * P7 (and a P5 change, a P10 recompute): version n = current + 1 and the run's trace (if a model was called), in one
   * transaction; nothing is written if `version.parent_n` is no longer current. Review V-2 (T-058, T-061): refused when
   * `run_id`'s run is no longer RUNNING (the server ended it while the write waited).
   */
  appendRunVersion(p: { version: VersionRecord; trace: AiTraceRecord | null; run_id: string }): Promise<{ created: true } | { created: false; current_version: number | null }>;
  /**
   * P13 (API §4 P13; DM-17; review J-10): delete the session's messages, versions (with their working sets), runs,
   * keys, itinerary and the session (with its inputs); rewrite its traces to metrics only (metricsOnly); append the C8
   * withdrawal and the audit row; claim P13's key. Nothing is written if the key exists. The session's ID stays as a
   * tombstone, so a late write of one of its runs ends quietly: a run end is a no-op and a trace is stored erased.
   */
  eraseSession(p: EraseSessionInput): Promise<ClaimResult>;
  /** The audit rows (IDs and codes only), oldest first. */
  listAudit(): Promise<AuditRecord[]>;
  /**
   * P12 (API §4 P12; DM-22): the journey, its consent records (C2, one C3 per hospital, C7), the audit row and the key, in
   * one transaction; the itinerary gets the journey's ID. Nothing is written if the key exists (replay), if the session
   * already has a journey (`exists`), or if `journey.plan_version_n` is no longer current.
   */
  createJourney(p: { journey: JourneyRecord; consents: ConsentRecord[]; audit: AuditRecord; idempotency: IdempotencyRecord }): Promise<ClaimResult | { created: false; journey_exists: true } | { created: false; current_version: number | null }>;
  getJourney(planSessionId: string): Promise<JourneyRecord | null>;
  /**
   * P14 (API §4 P14; B-8): the session becomes the user's (user_id, claimed_at, expires_at null), the C8 record is linked
   * to the user (a new row; consent rows are never updated), the audit row and the key, in one transaction. No version,
   * no plan_messages write. `claimed_by_other` when someone else holds it.
   */
  claimSession(p: { planSessionId: string; userId: string; at: IsoDateTime; consent: ConsentRecord | null; audit: AuditRecord; idempotency: IdempotencyRecord }): Promise<ClaimResult | { created: false; claimed_by_other: true }>;
  /** P17 (enquiries): the enquiry, its contact consent and the key, in one transaction; nothing is written if the key exists. */
  createEnquiry(p: { enquiry: EnquiryRecord; consent: ConsentRecord; idempotency: IdempotencyRecord }): Promise<ClaimResult>;
  /** The session's enquiries, oldest first (the console, later). */
  listEnquiries(planSessionId: string): Promise<EnquiryRecord[]>;
};
