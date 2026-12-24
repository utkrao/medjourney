// Planner API configuration (WP-16 part 1; API contract v1.1 §2.7). Values are configuration, not code: the
// defaults here are the contract's [E] defaults, set by ops before G1. No value here is a secret.
//
// Fail closed at start-up (`assertStartable`):
// - review H-3 (decided in C-34): the server refuses to start while `emergency_number` is empty, so a turn that
//   reaches the emergency screen can never end in an error (the number stays empty until FA-13 verifies it);
//   review J-3 (T-039): it must also be dialable, so a placeholder ("112 [VERIFY]", "TBD", an invisible character)
//   can never reach the one safety-critical sentence;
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
  /** `planner.chat.turns_per_plan_per_day`: shown in PlanView `chat.turns_limit` (P5 comes in part 2). */
  chat_turns_per_plan_per_day: number;
  /** `planner.max_concurrent_generations` (PRD-3 §15.6): above it, 503 with Retry-After. */
  max_concurrent_generations: number;
  /** Retry-After of a 503 (back-pressure). The contract names no value: 30 s [E]. */
  unavailable_retry_after_s: number;
  /** `planner.run.buffer_ttl_s`: how long P15 can replay a run after it ends. */
  run_buffer_ttl_s: number;
  /** `planner.sse.heartbeat_s`: a `: ping` comment line on every open stream. */
  sse_heartbeat_s: number;
  /** `planner.anon.session_days` (PRD-2 §11.2): `expires_at` of an anonymous session. */
  anon_session_days: number;
  /** `planner.kill_switch` (FLAG-1): the start-up value of the flag store; `PLANNER_KILL_SWITCH` sets it (docs/configuration.md). */
  kill_switch: boolean;
  /** The WP-08 pipeline's configuration, including `render` (reply_time, hotline, emergency_number, explanation_shown). */
  pipeline: PipelineConfig;
};

/**
 * The `MJ-Contract` header (API §2.1): the API contract and the planner contracts this server implements. T-041
 * adopted contracts v1.5, so the header names them (T-042a cross-review X-1); a test ties it to the manifest constants.
 */
export const MJ_CONTRACT = 'api-v1.1; contracts-v1.5';

/** The contract's defaults. `c8_text_version`, `allowed_origins` and `pipeline.render.emergency_number` have none: ops sets them. */
export const DEFAULT_API_CONFIG: Readonly<Omit<ApiConfig, 'c8_text_version' | 'allowed_origins'>> = Object.freeze({
  contract: MJ_CONTRACT,
  anon_plans_per_device_per_day: 3,
  chat_turns_per_plan_per_day: 30,
  max_concurrent_generations: 50,
  unavailable_retry_after_s: 30,
  run_buffer_ttl_s: 600,
  sse_heartbeat_s: 15,
  anon_session_days: 30,
  kill_switch: false,
  pipeline: DEFAULT_PIPELINE_CONFIG,
});

/** The server must not start with this configuration. The message names the setting, never a value. */
export class ApiStartupError extends Error {
  override name = 'ApiStartupError';
}

const positiveInt = (n: number): boolean => Number.isSafeInteger(n) && n > 0;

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

/** Throws ApiStartupError if the server must not start (H-3, C-20 and the settings P1 needs). */
export function assertStartable(config: ApiConfig): void {
  const problems: string[] = [];
  const emergency = config.pipeline.render.emergency_number;
  if (emergency === null || emergency.trim() === '') problems.push("emergency_number is empty: the planner server doesn't start without it (review H-3, C-34; India's number after FA-13)");
  else if (!isDialable(emergency)) problems.push('emergency_number is not a dialable number: digits only, an optional leading +, single spaces or hyphens between digit groups, 2 to 15 digits (review J-3)');
  if (config.pipeline.render.explanation_shown) problems.push('explanation_shown must be false: PlanView.v1 and PlanEvent.v1 pin it (C-20, C-18)');
  if (config.c8_text_version.trim() === '') problems.push('c8_text_version is empty: P1 needs the current C8 text version');
  if (config.allowed_origins.length === 0 || config.allowed_origins.some((o) => !/^https?:\/\/[^/\s]+$/.test(o))) problems.push('allowed_origins must list at least one origin (scheme://host[:port], no path)');
  for (const key of ['anon_plans_per_device_per_day', 'chat_turns_per_plan_per_day', 'max_concurrent_generations', 'unavailable_retry_after_s', 'run_buffer_ttl_s', 'sse_heartbeat_s', 'anon_session_days'] as const) {
    if (!positiveInt(config[key])) problems.push(`${key} must be a positive integer`);
  }
  if (problems.length > 0) throw new ApiStartupError(`the planner API can't start: ${problems.join('; ')}`);
}
