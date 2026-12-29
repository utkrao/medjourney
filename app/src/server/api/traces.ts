// The ai_traces row of a COMPOSE run (WP-16 part 1; API contract v1.1 §2.12; Data Model §5, DM-12, DM-17;
// Engine Spec §1 step 12).
//
// One row per P1 run, even with no model call (a screen stop, the kill switch); for a cancelled run once a model
// call had started (P16; T-053: the call is aborted, and its attempt carries `aborted` and the reported usage); and for a run that a code fault ended after a model call (review J-2: `flags.fault` names
// the error, `flags.error_code` is the stream's INTERNAL_ERROR, `output` is null). It holds IDs, versions, codes, counts and the validated composition only:
// - `inputs_hash` is a hash of the canonical request, never the request;
// - `refusal` keeps the category, never the explanation (runbook S10);
// - `flags` carries the run's markers for the coordinator, including review H-1's label audit
//   (`unplaced_preferred`: a preferred hospital that got no option, C-34);
// - `cost_minor` is null: no price table exists offline (the WP-13 adapter adds one with the live model).

import type { PlanRequest } from '../../core/contracts/types/plan-request.ts';
import type { RenderedPlan } from '../../core/contracts/types/rendered-plan.ts';
import { COST_ENGINE_VERSION } from '../../core/cost/cost.ts';
import { GENERATOR_VERSION } from '../../core/generator/config.ts';
import { RULES_VERSION } from '../../core/rules/types.ts';
import type { AttemptTrace, FallbackReason, PipelineTrace } from '../planner/pipeline.ts';
import { canonicalJson, sha256Text } from './http.ts';
import type { AiTraceRecord } from './store.ts';

/** The pipeline's trace or, for a cancelled run, the part it reached (no outcome, no composition). */
export type TraceInput = Omit<PipelineTrace, 'outcome' | 'fallback_reason' | 'composition'> & { outcome: RenderedPlan['outcome'] | null; fallback_reason: FallbackReason | null; composition: PipelineTrace['composition'] };

const sum = (attempts: readonly AttemptTrace[], key: 'input_tokens' | 'output_tokens' | 'cache_read_input_tokens' | 'cache_creation_input_tokens'): number => attempts.reduce((n, a) => n + (a.usage?.[key] ?? 0), 0);

/**
 * The COMPOSE trace row. `plan` is the version the run stored (null when cancelled); `trace` is the pipeline's trace
 * (or, when cancelled, the part it reached).
 */
export function composeTraceRow(p: {
  id: string;
  plan_session_id: string;
  run_id: string;
  request: PlanRequest;
  plan: RenderedPlan | null;
  trace: TraceInput;
  cancelled: boolean;
  /** Review J-2: the name of the code fault that ended the run, or null. */
  fault?: string | null;
  latency_ms: number;
  created_at: string;
}): AiTraceRecord {
  const { plan, trace } = p;
  const last = trace.attempts[trace.attempts.length - 1];
  const refused = trace.attempts.find((a) => a.stop_reason === 'refusal');
  const g = plan?.generated_by;
  return {
    id: p.id,
    stage: 'COMPOSE',
    plan_session_id: p.plan_session_id,
    run_id: p.run_id,
    prompt_version: g?.prompt_version ?? null,
    model: g?.model ?? last?.requested_model ?? null,
    answered_by_model: g?.answered_by_model ?? last?.answered_by_model ?? null,
    effort: g?.effort ?? null,
    schema_version: g?.schema_version ?? null,
    engine_versions: { generator_version: g?.generator_version ?? GENERATOR_VERSION, rules_version: g?.rules_version ?? RULES_VERSION, cost_engine_version: g?.cost_engine_version ?? COST_ENGINE_VERSION },
    flags: {
      kill_switch: trace.fallback_reason === 'KILL_SWITCH',
      explanation_shown: g?.explanation_shown ?? false,
      cancelled: p.cancelled,
      fault: p.fault ?? null,
      error_code: p.fault === undefined || p.fault === null ? null : 'INTERNAL_ERROR',
      outcome: trace.outcome,
      fallback_reason: trace.fallback_reason,
      unplaced_preferred: [...(trace.labels?.unplacedPreferred ?? [])],
      labels_skipped: structuredClone(trace.labels?.skipped ?? []),
      // PC-7 (P10 recompose): locks the run could not keep, by item key and reason (contracts §7.3), for the coordinator.
      // Review X-5: records the record-text rule refused (kind and ID), for the data team.
      ...(trace.records_refused === undefined ? {} : { records_refused: trace.records_refused.map((r) => ({ kind: r.kind, id: r.id })) }),
      ...(trace.pins == null ? {} : { locks_kept: trace.pins.options.flatMap((o) => o.item_ids), locks_dropped: trace.pins.unpinned.map((u) => ({ hospital_id: u.hospital_id, item_key: u.item_key, reason: u.reason })) }),
    },
    inputs_hash: sha256Text(canonicalJson(p.request)),
    retrieved_ids: [...trace.retrieved_ids],
    output: trace.composition === null ? null : (structuredClone(trace.composition) as unknown as Record<string, unknown>),
    refusal: refused === undefined ? null : { attempt: refused.attempt, category: refused.refusal_category },
    validation: {
      passed: plan?.validation.passed ?? false,
      checks_run: [...(plan?.validation.checks_run ?? [])],
      failures: structuredClone(plan?.validation.failures ?? trace.attempts.flatMap((a) => a.failures.map((f) => ({ attempt: a.attempt, check: f.check, code: f.code, path: f.path.slice(0, 200) })))),
      // T-053: an attempt the run's signal stopped in flight says so (CANCEL or BUDGET); its tokens are the reported usage.
      attempts: trace.attempts.map((a) => ({ attempt: a.attempt, stop_reason: a.stop_reason, fallback: a.fallback, transport_error: a.transport_error, failures: a.failures.map((f) => ({ check: f.check, code: f.code, path: f.path.slice(0, 200) })), ...(a.aborted === undefined ? {} : { aborted: a.aborted }) })),
    },
    attempts: trace.attempts.length,
    latency_ms: Math.max(0, Math.round(p.latency_ms)),
    input_tokens: sum(trace.attempts, 'input_tokens'),
    output_tokens: sum(trace.attempts, 'output_tokens'),
    cache_read_tokens: sum(trace.attempts, 'cache_read_input_tokens'),
    cache_creation_tokens: sum(trace.attempts, 'cache_creation_input_tokens'),
    cost_minor: null,
    cost_currency: 'USD',
    reviewer_id: null,
    created_at: p.created_at,
    erased_at: null,
  };
}
