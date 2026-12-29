// Planner API configuration (WP-16 part 1; API contract v1.1 §2.7). Values are configuration, not code: the
// defaults here are the contract's [E] defaults, set by ops before G1. No value here is a secret.
//
// Fail closed at start-up (`assertStartable`):
// - review H-3 (decided in C-34): the server refuses to start while `emergency_number` is empty, so a turn that
//   reaches the emergency screen can never end in an error (the number stays empty until FA-13 verifies it);
//   review J-3 (T-039): it must also be dialable, so a placeholder ("112 [VERIFY]", "TBD", an invisible character)
//   can never reach the one safety-critical sentence; review K-2 (T-040, C-40): a number whose digits are all zeros
//   (the synthetic-data form, "0000-0000") is refused unless the test-only setting allow_synthetic_emergency_number is
//   on, so a test or demo configuration copied into a real environment can't start; a configured hotline must be
//   dialable too (it fills the same sentence);
// - C-20: the model's explanation stays hidden, because PlanView.v1 and PlanEvent.v1 pin explanation_shown false;
// - the current C8 text version and the Origin allow-list must be set (P1 checks both).

import { DEFAULT_PIPELINE_CONFIG, type PipelineConfig } from '../planner/pipeline.ts';

export type ApiConfig = {
  /** The `MJ-Contract` header of every response (API §2.1). */
  contract: string;
  /** Origins allowed to send writes (API §2.4: cookie-authenticated writes need one of these in `Origin`). */
  allowed_origins: readonly string[];
  /** The current C8 notice text version (`c8_text_version`); P1 refuses any other (403 CONSENT_REQUIRED, OUTDATED). */
  c8_text_version: string;
  /** `planner.anon.plans_per_device_per_day` (PRD-2 §11.2): on the next P1, 429 DAILY_PLANS. */
  anon_plans_per_device_per_day: number;
  /** `planner.chat.turns_per_plan_per_day`: P5 counts every accepted turn (429 CHAT_TURNS above it; an emergency is never refused); shown in PlanView `chat.turns_limit`. */
  chat_turns_per_plan_per_day: number;
  /** `planner.burst.writes_per_minute`: P8, P9, P11 per device; above it 429 BURST. */
  burst_writes_per_minute: number;
  /** `planner.regenerate.per_plan_per_hour`: P7 and chat changes; above it 429 REGENERATIONS. */
  regenerate_per_plan_per_hour: number;
  /** `planner.chat.max_slots_per_change`: slots one chat change may regenerate (API §4 P5). */
  chat_max_slots_per_change: number;
  /** `planner.max_concurrent_generations` (PRD-3 §15.6): above it, 503 with Retry-After. */
  max_concurrent_generations: number;
  /** Retry-After of a 503 (back-pressure). The contract names no value: 30 s [E]. */
  unavailable_retry_after_s: number;
  /** `planner.run.buffer_ttl_s`: how long P15 can replay a run after it ends. */
  run_buffer_ttl_s: number;
  /**
   * `planner.run.budget_s` (T-053; C-39, review J-1(b); API v1.2.4 §2.7): the run budget, one deadline per run covering
   * every model call and retry in it. A compose run (P1, the P10 recompose) starts it when the run starts; a P5 or P7
   * turn at its first model call (review T-057 decision (b)). When it fires the call in flight is aborted and the run
   * ends with its route's fallback: a stored COORDINATOR_FALLBACK version (P1, P10) or the TURN notice (P5, P7).
   * Review U-4: 1 to RUN_BUDGET_MAX_S seconds.
   */
  run_budget_s: number;
  /**
   * `planner.run.grace_s` (review U-1, T-057): how long a run may stay open after its deadline (a hung retrieval, store
   * or flag read) or after a P16 cancel before the server ends it itself (`error` INTERNAL_ERROR, or `done` CANCELLED
   * after a cancel), freeing its slot and unlocking the plan. 1 to 60 seconds.
   */
  run_grace_s: number;
  /**
   * `planner.kill_switch.read_timeout_s` (review U-1 (1), T-057): a flag-store read with no answer by then counts as
   * unreadable, so the kill switch is on (K-8) and FLAG_STORE_ERROR is alerted. 1 to 30 seconds.
   */
  kill_switch_read_timeout_s: number;
  /** `planner.sse.heartbeat_s`: a `: ping` comment line on every open stream. */
  sse_heartbeat_s: number;
  /** `planner.anon.session_days` (PRD-2 §11.2): `expires_at` of an anonymous session. */
  anon_session_days: number;
  /** `planner.kill_switch` (FLAG-1): the start-up value of the flag store; `PLANNER_KILL_SWITCH` sets it (docs/configuration.md). */
  kill_switch: boolean;
  /** Review K-2, TEST-ONLY: lets an all-zero synthetic emergency_number ("0000-0000") start the server. Tests and the local demo set it; a deployed configuration never does. */
  allow_synthetic_emergency_number: boolean;
  /**
   * Review J-10 — PENDING COUNSEL (FA-3, DM-17): whether P13's erasure drops `ai_traces.retrieved_ids` (record IDs that
   * name the procedure, e.g. trt_ORTHO_TKR_UNI). true (default) drops them, so an erased trace keeps metrics only; false
   * keeps them for the planner quality reports, and only counsel's written answer may set it. Not final until then.
   */
  erasure_drop_retrieved_ids: boolean;
  /**
   * The current consent text versions: C1 for the enquiry route's contact consent (C-44: its wording waits for counsel),
   * C2, C3 and C7 for P12 (Module A, WP-20). null = no current text yet, so no consent can be current and the route
   * answers 403 CONSENT_REQUIRED (fail closed until counsel's texts exist).
   */
  consent_text_versions: { c1: string | null; c2: string | null; c3: string | null; c7: string | null };
  /** The WP-08 pipeline's configuration, including `render` (reply_time, hotline, emergency_number, explanation_shown). */
  pipeline: PipelineConfig;
};

/**
 * The `MJ-Contract` header (API §2.1): the API contract and the planner contracts this server implements. T-041
 * adopted contracts v1.5, so the header names them (T-042a cross-review X-1); a test ties it to the manifest constants.
 * T-047 adopted contracts v1.5.1; T-042c froze API contract v1.2.1; T-045 adopted contracts v1.5.2 (API §2.1 names it in the
 * next API version). T-053 froze API contract v1.2.4 (the run budget and the abort signal; no schema rule changes); T-063 froze v1.2.5
 * (W-2, W-5, V-5, V-7; no schema rule changes).
 */
export const MJ_CONTRACT = 'api-v1.2.5; contracts-v1.5.4';

/** The contract's defaults. `c8_text_version`, `allowed_origins` and `pipeline.render.emergency_number` have none: ops sets them. */
export const DEFAULT_API_CONFIG: Readonly<Omit<ApiConfig, 'c8_text_version' | 'allowed_origins'>> = Object.freeze({
  contract: MJ_CONTRACT,
  anon_plans_per_device_per_day: 3,
  chat_turns_per_plan_per_day: 30,
  burst_writes_per_minute: 30,
  regenerate_per_plan_per_hour: 20,
  chat_max_slots_per_change: 3,
  max_concurrent_generations: 50,
  unavailable_retry_after_s: 30,
  run_buffer_ttl_s: 600,
  run_budget_s: 60,
  run_grace_s: 2,
  kill_switch_read_timeout_s: 2,
  sse_heartbeat_s: 15,
  anon_session_days: 30,
  kill_switch: false,
  allow_synthetic_emergency_number: false,
  erasure_drop_retrieved_ids: true, // J-10: pending counsel (FA-3, DM-17)
  consent_text_versions: Object.freeze({ c1: null, c2: null, c3: null, c7: null }),
  pipeline: DEFAULT_PIPELINE_CONFIG,
});

/** The server must not start with this configuration. The message names the setting, never a value. */
export class ApiStartupError extends Error {
  override name = 'ApiStartupError';
}

const positiveInt = (n: number): boolean => Number.isSafeInteger(n) && n > 0;

/**
 * Review U-4 (T-057): the largest run budget, 600 s (10 minutes) [E]. A planner run that needs longer is not a plan the
 * patient waits for, and the bound keeps every run timer far below Node's limit (2^31 − 1 ms, ≈ 24.8 days), above which
 * a timer fires at once.
 */
export const RUN_BUDGET_MAX_S = 600;

/** Whole seconds between the limits, inclusive (the run timers' settings, review U-4). */
const secondsWithin = (n: number, min: number, max: number): boolean => Number.isSafeInteger(n) && n >= min && n <= max;

/** Review J-3: ASCII digits, an optional leading "+", single spaces or hyphens between digit groups. */
export const EMERGENCY_NUMBER_SHAPE = /^\+?[0-9]+(?:[ -][0-9]+)*$/;

/**
 * True when `value` can be dialled as written: the shape above with 2 to 15 digits in all (E.164's maximum).
 * Letters, brackets ("[VERIFY]"), other punctuation, leading or trailing spaces and invisible characters
 * (zero-width, no-break space, tab) all fail, because only ASCII digits, "+", " " and "-" are allowed.
 */
export function isDialable(value: string): boolean {
  if (!EMERGENCY_NUMBER_SHAPE.test(value)) return false;
  const digits = value.replace(/[^0-9]/g, '').length;
  return digits >= 2 && digits <= 15;
}

/** Review K-2: every digit is a zero ("0000-0000", "00"): the synthetic-data rule's form, never a real number. */
export function isZeroFilled(value: string): boolean {
  return /^[^1-9]*$/.test(value) && /0/.test(value);
}

/** Throws ApiStartupError if the server must not start (H-3, C-20 and the settings P1 needs). */
export function assertStartable(config: ApiConfig): void {
  const problems: string[] = [];
  const emergency = config.pipeline.render.emergency_number;
  if (emergency === null || emergency.trim() === '') problems.push("emergency_number is empty: the planner server doesn't start without it (review H-3, C-34; India's number after FA-13)");
  else if (!isDialable(emergency)) problems.push('emergency_number is not a dialable number: digits only, an optional leading +, single spaces or hyphens between digit groups, 2 to 15 digits (review J-3)');
  else if (isZeroFilled(emergency) && config.allow_synthetic_emergency_number !== true) problems.push('emergency_number is a zero-filled synthetic value: only tests and the local demo may use one, with the test-only setting allow_synthetic_emergency_number (review K-2)');
  const hotline = config.pipeline.render.hotline;
  if (hotline !== null && (!isDialable(hotline) || (isZeroFilled(hotline) && config.allow_synthetic_emergency_number !== true))) problems.push('hotline, when set, must be a dialable number like emergency_number (review K-2, API §2.7 v1.2)');
  if (config.pipeline.render.explanation_shown) problems.push('explanation_shown must be false: PlanView.v1 and PlanEvent.v1 pin it (C-20, C-18)');
  if (config.c8_text_version.trim() === '') problems.push('c8_text_version is empty: P1 needs the current C8 text version');
  if (config.allowed_origins.length === 0 || config.allowed_origins.some((o) => !/^https?:\/\/[^/\s]+$/.test(o))) problems.push('allowed_origins must list at least one origin (scheme://host[:port], no path)');
  for (const key of ['anon_plans_per_device_per_day', 'chat_turns_per_plan_per_day', 'burst_writes_per_minute', 'regenerate_per_plan_per_hour', 'chat_max_slots_per_change', 'max_concurrent_generations', 'unavailable_retry_after_s', 'run_buffer_ttl_s', 'sse_heartbeat_s', 'anon_session_days'] as const) {
    if (!positiveInt(config[key])) problems.push(`${key} must be a positive integer`);
  }
  // Review U-4 (T-057): the run timers' settings have a range, so a typo can't make a timer overflow (and fire at once).
  for (const [key, max] of [['run_budget_s', RUN_BUDGET_MAX_S], ['run_grace_s', 60], ['kill_switch_read_timeout_s', 30]] as const) {
    if (!secondsWithin(config[key], 1, max)) problems.push(`${key} must be a whole number of seconds from 1 to ${max}`);
  }
  if (problems.length > 0) throw new ApiStartupError(`the planner API can't start: ${problems.join('; ')}`);
}
