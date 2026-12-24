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

import type { IsoDateTime, Language, ReviewState } from '../../core/contracts/types/common.ts';
import type { PlanRequest } from '../../core/contracts/types/plan-request.ts';
import type { RenderedPlan } from '../../core/contracts/types/rendered-plan.ts';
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
  commitCompose(p: { version: VersionRecord; trace: AiTraceRecord; run: { id: string; ended_at: IsoDateTime; last_seq: number } }): Promise<void>;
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
};
