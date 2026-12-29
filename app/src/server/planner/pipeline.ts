// The offline planner pipeline (WP-08; contracts README §2; Engine Spec v1 §1; spike runbook
// step 2). Orchestration lives here, in src/server (05 build plan §1), so src/core stays pure:
// every I/O (retrieval, the model transport, the clock, ID minting) is passed in.
//
//   request ─schema─▶ language (W-2: only RENDER_LANGUAGES) ─▶ screen (country config: D19, stretcher, >5 travellers) ─▶ NOTICE_ONLY, or
//   retrieval (candidate set) ─▶ treatment screen ─▶ generator (WP-05) ─▶ projections P0–P2,
//   checked against ModelView (WP-06) ─▶ compose (WP-10 transport) ─▶ validator V0–V14 (WP-07)
//   ─▶ cost (WP-04) on the model's picks ─▶ rules D1–D20 (WP-03) ─▶ V5/V12/V16 ─▶ renderer
//   ─▶ RenderedPlan.v1, checked against its schema.
//
// Validation failures retry up to 2 times with block R (built by code, S15), then
// COORDINATOR_FALLBACK (README §5.1). A refusal goes straight to COORDINATOR_FALLBACK: the
// catalogue's trigger "a refusal no fallback answered", runbook step 9b. A server-side
// fallback answer serves users only when its model is listed in `allowed_fallback_models`
// (runbook step 9: none until that model passes the eval hard gates); otherwise
// COORDINATOR_FALLBACK, with the answering model recorded. A transport error (no recording,
// provider error, timeout) is COORDINATOR_FALLBACK too. Every attempt goes to the trace
// (ai_traces.validation, WP-16 writes it).
//
// WP-16 (T-038) adds optional run controls (`deps.control`), absent for every WP-08 caller:
// - `onStage(stage, hub)` as each Engine Spec §1 stage starts, for the API's progress events (§5.1);
// - `killSwitch()` (FLAG-1), read before every model call: on → COORDINATOR_FALLBACK with the
//   KILL_SWITCH notice and no call (API §2.10);
// - `cancelled()`, read at every stage and before and after every model call: true →
//   PipelineCancelledError, no plan (P16).
// A ProjectionError (a record breaks the ModelView projection, before any call) is the coordinator
// hand-off too: COORDINATOR_FALLBACK, fallback_reason PROJECTION_ERROR (API §2.6; T-030 §5 note).
// T-053 (C-39, review J-1(b); API v1.2.4 §2.7, P16) adds the run's abort signal and budget to the controls:
// - `callSignal()`, asked right before each model call and passed to it, so a cancel (P16, P13) or the run budget
//   stops the call itself; the run starts its budget at the first ask;
// - `budgetSpent()`, read before every model call after the kill switch (which wins): true → COORDINATOR_FALLBACK,
//   fallback_reason RUN_BUDGET, no call;
// - a call the signal stops (LlmAbortedError) ends the attempts at once: `cancelled()` true → PipelineCancelledError,
//   else RUN_BUDGET. The attempt stays in the trace with `aborted` and the usage the transport had reported.
// The trace now carries the generator's label audit, so an unplaced preferred hospital is on record
// (review H-1, C-34), the retrieved record IDs and the accepted composition (ai_traces).

import type { CandidateSet } from '../../core/contracts/types/candidate-set.ts';
import type { HubCode, IsoDateTime, NoticeCode, ReviewState } from '../../core/contracts/types/common.ts';
import type { OptionSets, OptionSetsWarning } from '../../core/contracts/types/option-sets.ts';
import type { PlanComposition } from '../../core/contracts/types/plan-composition.ts';
import type { PlanRequest } from '../../core/contracts/types/plan-request.ts';
import type { RenderedPlan } from '../../core/contracts/types/rendered-plan.ts';
import { COST_ENGINE_VERSION, costOption, optionLowForBudget, type OptionCost } from '../../core/cost/cost.ts';
import { DEFAULT_PLANNER_CONFIG, GENERATOR_VERSION, type PlannerConfig } from '../../core/generator/config.ts';
import { generateOptionSets, planHub, type GenerateResult } from '../../core/generator/generate.ts';
import { runRulesWithPins, type LockedOption, type PinAudit } from '../../core/generator/pins.ts';
import type { RemovedServices } from '../../core/generator/removed.ts';
import { screenRecordText, type RefusedRecord } from '../../core/generator/record-text.ts';
import { buildComposeView, DEFAULT_PROJECTION_CONFIG, ProjectionError, type ProjectionConfig } from '../../core/projections/projections.ts';
import { canRender, RENDER_LANGUAGES, renderNoticePlan, renderPlan, type PlanIds, type RenderConfig } from '../../core/render/render.ts';
import { screenRequest, screenTreatment, type ScreenStop } from '../../core/render/request-screen.ts';
import { buildOptionRuleFacts } from '../../core/rules/facts.ts';
import { runRules, type RuleRun } from '../../core/rules/run.ts';
import { RULES_VERSION } from '../../core/rules/types.ts';
import type { CheckId, Failure } from '../../core/validator/codes.ts';
import { buildRetryMessage } from '../../core/validator/retry.ts';
import { validateComposition, validatePostCosting, type ValidatorDeps } from '../../core/validator/validator.ts';
import { deepFreeze } from '../../core/freeze.ts';
import { LlmAbortedError, LlmTransportError, type LlmResult, type PlannerLlm, type TransportErrorCode } from '../../llm/types.ts';

export type Retrieval = {
  /** The country configuration (`countries[]`, `as_of`), read before retrieval (README §2; the eval set's country_config fixtures). */
  countryConfig(request: PlanRequest): Promise<CandidateSet>;
  /** Everything retrieval returns for a request that passed the screen (the candidate fixture offline). */
  candidates(request: PlanRequest): Promise<CandidateSet>;
};

export type PipelineDeps = {
  validator: ValidatorDeps;
  llm: PlannerLlm;
  retrieval: Retrieval;
  /** The current time (RFC 3339); read only here, never in src/core. */
  clock: () => IsoDateTime;
  /** Mints a new ID of each kind (plan `pln_…`, itinerary `iti_…`, trace `trc_…`, option sets `os_…`). */
  newId: (kind: 'plan' | 'itinerary' | 'trace' | 'option_sets') => string;
  /** WP-16 run controls (progress, kill switch, cancel). Absent: the pipeline runs as in WP-08. */
  control?: PipelineControl;
};

/** Engine Spec §1 steps 3–10, as the API's progress events name them (API §5.1). */
export type PipelineStage = 'screening' | 'retrieving' | 'scheduling' | 'generating_options' | 'composing' | 'validating' | 'costing' | 'rendering';

/** Optional run controls (WP-16). Each is read by the pipeline; none may change the plan's content. */
export type PipelineControl = {
  /** Called as each stage starts (again on a retry), with the plan's hub when known (D18; null for a hold-list or hubless country). */
  onStage?: (stage: PipelineStage, hub: HubCode | null) => void;
  /** FLAG-1, read before every model call (API §2.10). true → COORDINATOR_FALLBACK with the KILL_SWITCH notice, no call. */
  killSwitch?: () => boolean | Promise<boolean>;
  /** P16: read at every stage and before and after every model call. true → PipelineCancelledError. */
  cancelled?: () => boolean;
  /**
   * T-053 (C-39, review J-1(b)): the run's abort signal, asked for right before each model call and passed to it, so a
   * cancel (P16, P13) or the run budget stops the call itself. The run starts its budget at the first ask.
   */
  callSignal?: () => AbortSignal;
  /**
   * T-053: the run budget (`planner.run.budget_s`) is spent. Read before every model call, after the kill switch (the
   * kill switch wins). true → COORDINATOR_FALLBACK (RUN_BUDGET), with no call.
   */
  budgetSpent?: () => boolean;
};

export type PipelineConfig = {
  planner: PlannerConfig;
  projection: ProjectionConfig;
  render: RenderConfig;
  /** The session's price-test variant (FLAG-1). */
  price_variant: string;
  /** Closed beta: every AI plan waits for a coordinator (Engine Spec §1 step 11). */
  review_state: ReviewState;
  /** Runbook step 9: models whose fallback answers may serve users. Empty until one passes the eval hard gates. */
  allowed_fallback_models: readonly string[];
};

// Deep-frozen (review W-3): allowed_fallback_models (runbook step 9) and render.explanation_shown (C-20) are safety
// settings, so no caller can change them for later runs; pass a new PipelineConfig instead.
export const DEFAULT_PIPELINE_CONFIG: Readonly<PipelineConfig> = deepFreeze({
  planner: DEFAULT_PLANNER_CONFIG,
  projection: DEFAULT_PROJECTION_CONFIG,
  render: {
    reply_time: 'within 2 business days', // F-15
    hotline: null, // C-13, F-15: hidden until a line is staffed
    emergency_number: null, // C-28: India's number, set by ops (112 [VERIFY])
    explanation_shown: false, // C-20
    attendant_limit_default: DEFAULT_PLANNER_CONFIG.rules.attendant_limit_default,
    local_rounding_major_units: DEFAULT_PLANNER_CONFIG.cost.local_rounding_major_units,
    stale_after_months: DEFAULT_PLANNER_CONFIG.stale_after_months, // contracts v1.4 [STALE_PERIOD]
  },
  price_variant: 'A',
  review_state: 'PENDING_COORDINATOR',
  allowed_fallback_models: [],
});

/** One compose attempt, for ai_traces. The refusal explanation is never stored or shown; the category is. */
export type AttemptTrace = {
  attempt: number;
  stop_reason: string | null;
  requested_model: string | null;
  answered_by_model: string | null;
  fallback: LlmResult['fallback'];
  refusal_category: string | null;
  usage: LlmResult['usage'] | null;
  failures: Failure[];
  /** Set when the transport failed (no answer): its code, never its message (review J-9). */
  transport_error: TransportErrorCode | null;
  /**
   * T-053: present when the run's signal stopped this call in flight: by a cancel (P16, P13) or the run budget. It has
   * no answer; `usage` is what the transport had reported when the abort landed (or null).
   */
  aborted?: 'CANCEL' | 'BUDGET';
};

/** KILL_SWITCH (FLAG-1 on before a model call) and PROJECTION_ERROR (API §2.6) are WP-16's; RUN_BUDGET (planner.run.budget_s spent) is T-053's. */
export type FallbackReason = 'VALIDATION_FAILED' | 'REFUSAL' | 'FALLBACK_MODEL_NOT_CLEARED' | 'TRANSPORT_ERROR' | 'KILL_SWITCH' | 'PROJECTION_ERROR' | 'RUN_BUDGET';

/** The generator's label audit (README §6.1): superlatives skipped, and preferred hospitals that got no option (H-1). */
export type LabelAudit = GenerateResult['labels'];

export type PipelineTrace = {
  outcome: RenderedPlan['outcome'];
  /** Why the run ended in COORDINATOR_FALLBACK, else null. */
  fallback_reason: FallbackReason | null;
  attempts: AttemptTrace[];
  /** Review H-1: the generator's label audit, null when the generator didn't run (a screen stop). */
  labels: LabelAudit | null;
  /** IDs of the records retrieval returned (country configuration, then the candidate set), sorted (ai_traces.retrieved_ids). */
  retrieved_ids: string[];
  /** The composition the plan was rendered from (ai_traces.output); null when no attempt passed. */
  composition: PlanComposition | null;
  /** PC-7 (P10 recompose): the locks kept and dropped; null when the generator didn't run or no lock was given. */
  pins?: PinAudit | null;
  /** Review X-5: records refused by the record-text rule (contracts v1.5.2 §5.2 rule 4), IDs only; absent when none. */
  records_refused?: RefusedRecord[];
};

/**
 * What a PLAN or LOGISTICS_ONLY version was built from (WP-16 part 2, T-042a): the candidate set, the generator's option
 * sets, the accepted composition and the cost engine's result per option. The API stores it with the version, never
 * sends it, and uses it to resolve a chat reply's placeholders exactly as the version's own texts (API v1.2 P5) and,
 * in T-042b, to edit the version (P9, as evals/lib/edit.ts does on the same four inputs).
 */
export type WorkingSet = {
  candidateSet: CandidateSet;
  optionSets: OptionSets;
  composition: PlanComposition;
  costs: OptionCost[];
  /**
   * Review X-6 (contracts v1.5.2 §7.4): a P10 recompute's own generator run, every item in the generator's form
   * (removed items included), so ADD_ITEM restores from the latest generator run. On a P10 recompose that left out
   * services the patient removed (R-7, v1.5.4), the run's option sets with those services put back. Absent on any other
   * compose version, whose `optionSets` are the generator's.
   */
  generated?: OptionSets;
};

export type PipelineResult = { plan: RenderedPlan; trace: PipelineTrace; optionSets: OptionSets | null; workingSet: WorkingSet | null };

/** A request or a produced plan that fails its schema. Paths and keywords only, never values (they may be personal data). */
export class PipelineSchemaError extends Error {
  override name = 'PipelineSchemaError';
}

/** The part of a trace a run reaches before it stops early (a cancel or a code fault). */
export type TraceSoFar = Omit<PipelineTrace, 'outcome' | 'fallback_reason' | 'composition'>;

const FAULT_TRACES = new WeakMap<object, TraceSoFar>();

/** Review J-2: the trace a run had reached when a code fault ended it (attempts, labels, retrieved IDs), or null. */
export function faultTrace(error: unknown): TraceSoFar | null {
  return error !== null && typeof error === 'object' ? (FAULT_TRACES.get(error) ?? null) : null;
}

/** P16: the run was cancelled at a checkpoint. No plan; the trace so far, so the API writes one when a model call had started. */
export class PipelineCancelledError extends Error {
  override name = 'PipelineCancelledError';
  readonly trace: TraceSoFar;
  constructor(trace: TraceSoFar) {
    super(`run cancelled after ${trace.attempts.length} model call(s)`);
    this.trace = trace;
  }
}

/**
 * The request's language has no catalogue text yet (only `RENDER_LANGUAGES` render; Bengali after FA-8). Raised right
 * after the schema check, before the screen, retrieval or any model call (review W-2), so no call is spent on a plan
 * that can never render and no English text is shown as Bengali. WP-16 maps it to 422 LANGUAGE_NOT_AVAILABLE (API v1.1 §2.6).
 */
export class LanguageNotAvailableError extends Error {
  override name = 'LanguageNotAvailableError';
  readonly language: string;
  constructor(language: string) {
    super(`no catalogue text in ${language} yet; the planner renders ${RENDER_LANGUAGES.join(', ')} only`);
    this.language = language;
  }
}

const MAX_ATTEMPTS = 3; // one call + at most two retries (README §5.1)

function assertSchema(deps: PipelineDeps, schema: string, value: unknown, what: string): void {
  const errors = deps.validator.checker.check(schema, value);
  if (errors.length > 0) throw new PipelineSchemaError(`${what} fails ${schema} at ${errors.map((e) => `${e.path || '(root)'} (${e.keyword})`).join(', ')}`);
}

const byNumber = (checks: Iterable<CheckId>): CheckId[] => [...new Set(checks)].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));

/** The record IDs a candidate set holds (its own ID, top-level records and lists of records), for ai_traces.retrieved_ids. */
export function recordIds(cs: CandidateSet): string[] {
  const ids = new Set<string>([cs.candidate_set_id]);
  const add = (v: unknown): void => {
    if (v !== null && typeof v === 'object' && !Array.isArray(v) && typeof (v as { id?: unknown }).id === 'string') ids.add((v as { id: string }).id);
  };
  for (const value of Object.values(cs)) {
    if (Array.isArray(value)) value.forEach(add);
    else add(value);
  }
  return [...ids].sort();
}

/**
 * What a compose run on an existing plan adds (API P10 recompose): the parent version's locked items (PC-7, §7.3) and
 * the services the patient removed (R-7, contracts v1.5.4 §7.3, §7.4), which the generator leaves out.
 */
export type PipelineExtras = { locked?: readonly LockedOption[]; removed?: readonly RemovedServices[] };

/** Runs one plan request through the offline pipeline. */
export async function runPlanPipeline(request: PlanRequest, deps: PipelineDeps, config: PipelineConfig = DEFAULT_PIPELINE_CONFIG, extras: PipelineExtras = {}): Promise<PipelineResult> {
  assertSchema(deps, 'PlanRequest.v1.json', request, 'the plan request');
  // 0. Review W-2: a language the catalogue can't render stops here, before the screen, retrieval or any model call.
  if (!canRender(request.language)) throw new LanguageNotAvailableError(request.language);
  const planner = config.planner;
  const control = deps.control ?? {};
  const ids: PlanIds = { plan_id: deps.newId('plan'), itinerary_id: deps.newId('itinerary'), ai_trace_id: deps.newId('trace') };
  const versions = { generator_version: GENERATOR_VERSION, rules_version: RULES_VERSION, cost_engine_version: COST_ENGINE_VERSION, explanation_shown: config.render.explanation_shown };
  const attempts: AttemptTrace[] = [];
  const retrieved = new Set<string>();
  let labels: LabelAudit | null = null;
  let pins: PinAudit | null = null;
  let refused: RefusedRecord[] = [];
  let hub: HubCode | null = null;
  const sofar = () => ({ attempts, labels, retrieved_ids: [...retrieved].sort() });
  const traceOf = (outcome: RenderedPlan['outcome'], fallback_reason: FallbackReason | null, composition: PlanComposition | null): PipelineTrace => ({ outcome, fallback_reason, ...sofar(), composition, ...(pins === null ? {} : { pins }), ...(refused.length === 0 ? {} : { records_refused: refused }) });
  // P16 checkpoints: a cancelled run stops before its next stage or model call, and discards an answer that arrives after it.
  const checkpoint = (): void => {
    if (control.cancelled?.() === true) throw new PipelineCancelledError(sofar());
  };
  const stage = (s: PipelineStage): void => {
    checkpoint();
    control.onStage?.(s, hub);
  };
  const finish = (plan: RenderedPlan, trace: PipelineTrace, optionSets: OptionSets | null, workingSet: WorkingSet | null = null): PipelineResult => {
    assertSchema(deps, 'RenderedPlan.v1.json', plan, 'the rendered plan');
    return { plan, trace, optionSets, workingSet };
  };
  const noticeOnly = (stop: ScreenStop, asOf: string): PipelineResult =>
    finish(
      renderNoticePlan({
        ids, created_at: deps.clock(), review_state: 'NOT_REQUIRED', request, outcome: 'NOTICE_ONLY', notices: stop.notices, warnings: stop.warnings, as_of: asOf,
        generated_by: { mode: 'NONE', model: null, answered_by_model: null, effort: null, prompt_version: null, schema_version: null, ...versions },
        validation: { passed: true, attempts: 0, checks_run: [], failures: [] }, plan_currency: planner.plan_currency, config: config.render,
      }),
      traceOf('NOTICE_ONLY', null, null),
      null,
    );

  // Review J-2: a code fault (RenderError, a plan that fails its schema …) keeps the trace the run had reached, so the
  // API still writes ai_traces for any model call it paid for. The error itself is rethrown unchanged.
  try {
    // 1. Screen, before retrieval: the country configuration only. The hub (D18) is known from it already.
    const countryConfig = await deps.retrieval.countryConfig(request);
    for (const id of recordIds(countryConfig)) retrieved.add(id);
    const residence = countryConfig.countries.find((c) => c.iso2 === request.origin.country);
    hub = residence === undefined ? null : planHub(request, residence, planner.active_hubs);
    stage('screening');
    const stop = screenRequest(request, countryConfig.countries);
    if (stop !== null) return noticeOnly(stop, countryConfig.as_of);

    // 2. Retrieval, then the treatment screen.
    stage('retrieving');
    const retrievedSet = await deps.retrieval.candidates(request);
    for (const id of recordIds(retrievedSet)) retrieved.add(id);
    // Review X-5: a record whose shown text breaks the record-text rule doesn't enter the run (record-text.ts); one the
    // run can't do without sends it to the coordinator hand-off below. Never a stream error.
    const screened = screenRecordText(retrievedSet);
    const cs = screened.candidateSet;
    refused = [...screened.dropped, ...screened.blocking];
    hub = cs.hub?.code ?? hub;
    const treatmentStop = screenTreatment(request, cs.treatment);
    if (treatmentStop !== null) return noticeOnly(treatmentStop, cs.as_of);

    // 3. Generator: skeleton (scheduling) and options; its label audit goes to the trace (H-1).
    stage('scheduling');
    const locked = extras.locked ?? [];
    const removed = extras.removed ?? [];
    const generated = generateOptionSets({ request, candidateSet: cs, optionSetsId: deps.newId('option_sets'), priceVariant: config.price_variant, config: planner, ...(locked.length > 0 ? { locked } : {}), ...(removed.length > 0 ? { removed } : {}) });
    const os = generated.optionSets;
    labels = generated.labels;
    if (locked.length > 0) pins = generated.pins;
    // PC-7 (§7.3): V5 runs the rules with the locked-item exception on options that kept locks (none without `locked`).
    const pinsOf = new Map(generated.pins.options.map((o) => [o.option_id, o]));
    stage('generating_options');
    const displayCurrency = cs.countries.find((c) => c.iso2 === request.origin.country)?.currency ?? null;

    // 5. Compose, validate, cost, rules, V5/V12/V16; retry with block R.
    const failures: RenderedPlan['validation']['failures'] = [];
    const checks: CheckId[] = [];
    let retry: string | null = null;
    let last: LlmResult | null = null;
    const fallback = (reason: FallbackReason): PipelineResult => {
      // API §2.10: the kill switch's own notice (PLAN scope, ntc_kill_switch.v2); every other reason is COORDINATOR_FALLBACK.
      const notices: NoticeCode[] = [reason === 'KILL_SWITCH' ? 'KILL_SWITCH' : 'COORDINATOR_FALLBACK'];
      const warnings: OptionSetsWarning[] = [];
      return finish(
        renderNoticePlan({
          ids, created_at: deps.clock(), review_state: config.review_state, request, outcome: 'COORDINATOR_FALLBACK', notices, warnings, as_of: os.as_of,
          generated_by: {
            mode: 'COORDINATOR',
            model: last?.requested_model ?? null,
            answered_by_model: last?.answered_by_model ?? null,
            effort: last?.effort ?? null,
            prompt_version: last?.prompt_version ?? null,
            schema_version: last?.schema_version ?? null,
            ...versions,
          },
          validation: { passed: false, attempts: attempts.length, checks_run: byNumber(checks), failures },
          context: { candidateSet: cs, optionSets: os, planCurrency: planner.plan_currency }, plan_currency: planner.plan_currency, config: config.render,
        }),
        traceOf('COORDINATOR_FALLBACK', reason, null),
        os,
      );
    };

    // 4. Projections P0–P2, checked against ModelView before any call. A record that breaks them goes to a coordinator
    //    (API §2.6: a ProjectionError is the coordinator hand-off, never a raw exception; the API raises the alert).
    if (screened.blocking.length > 0) return fallback('PROJECTION_ERROR');
    let view: ReturnType<typeof buildComposeView>;
    try {
      view = buildComposeView({ request, candidateSet: cs, optionSets: os }, deps.validator.checker, config.projection);
    } catch (e) {
      if (e instanceof ProjectionError) return fallback('PROJECTION_ERROR');
      throw e;
    }

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      // FLAG-1 is read before every model call (API §2.10): on → the coordinator hand-off, with no call.
      checkpoint();
      if ((await control.killSwitch?.()) === true) return fallback('KILL_SWITCH');
      // T-053: one run budget covers every attempt; spent before a retry, the run hands off with no call (the kill switch above wins).
      if (control.budgetSpent?.() === true) return fallback('RUN_BUDGET');
      stage('composing');
      const trace: AttemptTrace = { attempt, stop_reason: null, requested_model: null, answered_by_model: null, fallback: null, refusal_category: null, usage: null, failures: [], transport_error: null };
      attempts.push(trace);
      let result: LlmResult;
      const signal = control.callSignal?.();
      try {
        const composeRequest = { view, language: request.language, attempt, retry_message: retry };
        result = await (signal === undefined ? deps.llm.compose(composeRequest) : deps.llm.compose(composeRequest, { signal }));
      } catch (e) {
        if (e instanceof LlmAbortedError) {
          // T-053: the run aborted the call (a cancel or the budget). No answer and no further attempt; a call that was
          // sent stays on record with what the transport had reported (P1's rule: a paid call is always on record).
          if (e.call.sent) {
            trace.requested_model = e.call.requested_model;
            trace.usage = e.call.usage;
            trace.aborted = control.cancelled?.() === true ? 'CANCEL' : 'BUDGET';
          } else attempts.pop();
          checkpoint();
          return fallback('RUN_BUDGET');
        }
        if (!(e instanceof LlmTransportError)) throw e;
        trace.transport_error = e.code;
        checkpoint();
        return fallback('TRANSPORT_ERROR');
      }
      Object.assign(trace, { stop_reason: result.stop_reason, requested_model: result.requested_model, answered_by_model: result.answered_by_model, fallback: result.fallback, refusal_category: result.refusal?.category ?? null, usage: result.usage });
      // P16: an answer that arrives after a cancel is discarded (the trace keeps the call, marked aborted CANCEL).
      if (control.cancelled?.() === true) trace.aborted = 'CANCEL';
      checkpoint();
      // Review V-1 (T-058, T-061): an answer that arrives after the run's signal fired or its budget was spent is an
      // aborted call, whatever model interface produced it (one that ignores its signal included): its usage stays in
      // the trace, the answer is not validated, costed or stored, and the run hands off (RUN_BUDGET). Review W-3
      // (T-062): before `last = result`, so the hand-off version names no model of the discarded answer.
      if (signal?.aborted === true || control.budgetSpent?.() === true) {
        trace.aborted = 'BUDGET';
        return fallback('RUN_BUDGET');
      }
      last = result;
      if (result.fallback !== null && !config.allowed_fallback_models.includes(result.answered_by_model)) return fallback('FALLBACK_MODEL_NOT_CLEARED');

      const record = (list: readonly Failure[], ran: readonly CheckId[]) => {
        trace.failures.push(...list);
        failures.push(...list.map((f) => ({ attempt, check: f.check, code: f.code, path: f.path.slice(0, 200) })));
        checks.push(...ran);
      };
      stage('validating');
      const stage1 = validateComposition({ response: { stop_reason: result.stop_reason, output: result.output }, option_sets: os, language: request.language }, deps.validator);
      if (!stage1.passed || stage1.value === null) {
        record(stage1.failures, stage1.checks_run);
        if (result.stop_reason === 'refusal') return fallback('REFUSAL');
        retry = buildRetryMessage(stage1.failures);
        continue;
      }
      const comp: PlanComposition = stage1.value;
      stage('costing');
      const computedAt = deps.clock();
      const picks = os.option_sets.map((o) => Object.fromEntries((comp.options.find((c) => c.option_set_id === o.option_set_id)?.selections ?? []).map((s) => [s.slot, s.candidate_id])));
      const costs: OptionCost[] = os.option_sets.map((option, i) => costOption({ option, selections: picks[i], candidateSet: cs, planCurrency: planner.plan_currency, displayCurrency, computedAt, config: planner.cost }));
      const runs: RuleRun[] = os.option_sets.map((option, i) => {
        const totals = (costs[i] as OptionCost).totals;
        const optionLowMinor = request.budget === undefined ? undefined : optionLowForBudget(totals, request.budget.currency, cs.fx_rates);
        const facts = buildOptionRuleFacts({ optionSets: os, option, candidateSet: cs, request, selections: picks[i], activeHubs: planner.active_hubs, optionLowMinor, config: planner.rules });
        const pinned = pinsOf.get(option.option_set_id);
        return pinned === undefined ? runRules(facts, 'AI_DRAFT', planner.rules) : runRulesWithPins(facts, planner.rules, pinned);
      });
      const stage2 = validatePostCosting(stage1, {
        rule_results: runs.flatMap((run, i) => run.results.map((r) => ({ option_id: os.option_sets[i]?.option_set_id ?? null, rule: r.rule, outcome: r.outcome, codes: r.codes }))),
        costed_options: os.option_sets.map((o, i) => ({
          option_id: o.option_set_id,
          label_code: o.label_code,
          incl_indicative_hospital: (costs[i] as OptionCost).totals.incl_indicative_hospital,
          first_appointment: o.items.find((it) => it.item_key === 'hospital_consult')?.dates.start ?? o.anchors.first_appointment.earliest,
        })),
      });
      record(stage2.failures, stage2.checks_run);
      if (!stage2.passed) {
        retry = buildRetryMessage(stage2.failures);
        continue;
      }

      // 6. Render, then check the plan against its schema.
      stage('rendering');
      const plan = renderPlan({
        ids, created_at: deps.clock(), review_state: config.review_state, request, candidateSet: cs, optionSets: os, composition: comp, costs, runs,
        generated_by: { mode: 'AI_DRAFT', model: result.requested_model, answered_by_model: result.answered_by_model, effort: result.effort, prompt_version: result.prompt_version, schema_version: result.schema_version, ...versions },
        validation: { passed: true, attempts: attempt, checks_run: byNumber(checks), failures },
        config: config.render,
      });
      // R-7: a service the generator left out keeps its generator form in the working set, for ADD_ITEM (§7.4, X-6).
      return finish(plan, traceOf(plan.outcome, null, comp), os, { candidateSet: cs, optionSets: os, composition: comp, costs, ...(generated.restorable === null ? {} : { generated: generated.restorable }) });
    }
    return fallback('VALIDATION_FAILED');
  } catch (e) {
    if (e !== null && typeof e === 'object' && !(e instanceof PipelineCancelledError)) FAULT_TRACES.set(e, sofar());
    throw e;
  }
}
