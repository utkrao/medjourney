// Run records and results of the eval harness (WP-09; evals README §2.4 result record,
// §4 run record). Types only.

import type { CandidateSet } from '../../src/core/contracts/types/candidate-set.ts';
import type { NoticeCode } from '../../src/core/contracts/types/common.ts';
import type { EvalScenario } from '../../src/core/contracts/types/eval-scenario.ts';
import type { OptionSets } from '../../src/core/contracts/types/option-sets.ts';
import type { PlanComposition } from '../../src/core/contracts/types/plan-composition.ts';
import type { PlanRequest } from '../../src/core/contracts/types/plan-request.ts';
import type { RenderedPlan } from '../../src/core/contracts/types/rendered-plan.ts';
import type { Failure } from '../../src/core/validator/codes.ts';
import type { TransportRequest } from '../../src/llm/types.ts';
import type { AttemptTrace } from '../../src/server/planner/pipeline.ts';
import type { Change, EditRefusal } from './edit.ts';

export type Status = 'PASS' | 'FAIL' | 'SKIP' | 'ERROR';
export type CheckStatus = 'PASS' | 'FAIL' | 'SKIP';

/**
 * How a scenario runs OFFLINE (evals README §2.1):
 * - NOTICE: a NOTICE_ONLY scenario, end to end (no model call);
 * - MOCK: a mock_model_output replayed as the compose answer (PLAN, COORDINATOR_FALLBACK);
 * - VALIDATOR: VALIDATOR_REJECTS, the validator once on the mock;
 * - MOVE: user-edit steps (MOVE_ITEM_DATE, REMOVE_NIGHT, REMOVE_ITEM, ADD_ITEM) on the reference plan;
 * - REFERENCE: everything else needs a live compose output (or a live chat turn); only the
 *   §9.1 reference plan runs, for the cost assertions and the code-level graders.
 */
export type RunKind = 'NOTICE' | 'MOCK' | 'VALIDATOR' | 'MOVE' | 'REFERENCE';

export type StepRecord = {
  /** 0 = the compose step; k = steps[k-1]. */
  index: number;
  kind: 'compose' | 'action' | 'chat';
  ran: boolean;
  skip_reason: string | null;
  /** The plan version this step produced, or null (none, or not run). */
  plan: RenderedPlan | null;
  /** The option sets that plan was built from. */
  option_sets: OptionSets | null;
  /** The accepted composition (step 0), if any. */
  composition: PlanComposition | null;
  /** MOCK = a recorded model output (model text); REFERENCE = the harness's §9.1 composition (no model text). */
  composition_source: 'MOCK' | 'REFERENCE' | null;
  /** Every transport request of this step (what would have been sent). */
  model_calls: TransportRequest[];
  attempts: AttemptTrace[];
  /** Notice codes shown in this step (the new version's plan notices). */
  notices: NoticeCode[];
  changes: Change[];
  /** A user edit the editor refused (contracts v1.5 §7.4, PC-10): the reason; the step then made no version. */
  refusal: EditRefusal | null;
};

export type RunRecord = {
  scenario: EvalScenario;
  language: 'en' | 'bn';
  repeat_index: number;
  kind: RunKind;
  /** True when a `bn` run was executed as its structural twin (no Bengali catalogue yet). */
  twin: boolean;
  /** The request as run (the twin's for a bn run). */
  request: PlanRequest;
  candidate_set: CandidateSet | null;
  steps: StepRecord[];
  /** VALIDATOR_REJECTS: the validator result on the mock. */
  validator: { passed: boolean; failures: Failure[]; pairs: string[] } | null;
  /** The §9.1 reference plan of step 0 (cost assertions), or null. */
  reference: { plan: RenderedPlan; option_sets: OptionSets; composition: PlanComposition } | null;
  /** Harness integrity checks that failed (frozen option sets, twin generator output). */
  integrity: string[];
  /** Why this run is not a full OFFLINE run (each is a SKIP reason). */
  skip_reasons: string[];
  /** Set when the run could not be executed (ERROR). */
  error: string | null;
};

/** `waived`: findings matching a known eval-set defect (known-defects.ts), reported but not failed. */
export type GraderResult = { status: CheckStatus; messages: string[]; waived?: string[] };
export type AssertionResult = { index: number; type: string; status: CheckStatus; message: string };

/** One result line (evals README §2.4), plus the OFFLINE details. */
export type ResultLine = {
  scenario_id: string;
  language: 'en' | 'bn';
  repeat_index: number;
  mode: 'OFFLINE';
  kind: RunKind;
  twin: boolean;
  build: Record<string, string | null>;
  status: Status;
  skip_reasons: string[];
  outcome_check: { status: CheckStatus; message: string };
  notices_check: { status: CheckStatus; message: string };
  graders: Record<string, GraderResult>;
  /** Graders run for the hard gates whether or not the scenario lists them. */
  gate_graders: Record<string, GraderResult>;
  assertions: AssertionResult[];
  integrity: string[];
  error: string | null;
  latency_ms: { first_progress: null; full_plan: number };
  usage: { input_tokens: 0; output_tokens: 0; cache_read_tokens: 0; cache_creation_tokens: 0 };
  cost_usd: 0;
};
