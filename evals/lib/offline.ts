// OFFLINE building blocks for the eval harness (WP-09): the pipeline's dependencies over the
// replay transport and the frozen fixtures, the §9.1 reference composition and the Bengali
// structural twin.
//
// Nothing here calls a model. The pipeline under test is WP-08's `runPlanPipeline`,
// unchanged: a mock (or the reference composition) is handed to it as a recorded compose
// answer, so the eval path is the production path up to the transport.

import type { CandidateSet } from '../../src/core/contracts/types/candidate-set.ts';
import type { OptionSets } from '../../src/core/contracts/types/option-sets.ts';
import type { PlanComposition } from '../../src/core/contracts/types/plan-composition.ts';
import type { PlanRequest } from '../../src/core/contracts/types/plan-request.ts';
import { createPlannerLlm } from '../../src/llm/client.ts';
import { createReplayTransport, type Recording, type ReplayTransport } from '../../src/llm/replay.ts';
import type { RawResponse } from '../../src/llm/types.ts';
import { DEFAULT_PIPELINE_CONFIG, type PipelineConfig, type PipelineDeps } from '../../src/server/planner/pipeline.ts';
import type { EvalContext } from './context.ts';

/** A scenario the harness cannot run as written (e.g. a country_config fixture that reaches retrieval). */
export class EvalHarnessError extends Error {
  override name = 'EvalHarnessError';
}

/** An API-shaped end_turn answer carrying `output` as its one text block (synthetic IDs and token counts). */
export function recordedAnswer(output: unknown): RawResponse {
  return {
    id: 'msg_EVAL_offline',
    type: 'message',
    role: 'assistant',
    model: DEFAULT_MODEL,
    content: [{ type: 'text', text: typeof output === 'string' ? output : JSON.stringify(output) }],
    stop_reason: 'end_turn',
    stop_details: null,
    usage: { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
  };
}

const DEFAULT_MODEL = 'claude-opus-5-5';

export type OfflineDeps = { deps: PipelineDeps; transport: ReplayTransport; retrievals: string[] };

/** Pipeline dependencies: replay transport, fixture retrieval, fixed clock and IDs. `candidates` null = a screen-only (country_config) scenario. */
export function offlineDeps(p: {
  ctx: EvalContext;
  recordings: readonly Recording[];
  countryConfig: CandidateSet;
  candidates: CandidateSet | null;
  scenarioId: string;
  optionSetsId?: string;
  clock: string;
}): OfflineDeps {
  const transport = createReplayTransport(p.recordings);
  const retrievals: string[] = [];
  const tag = p.scenarioId.replace(/[^A-Za-z0-9_]/g, '_');
  const ids = { plan: `pln_EVAL_${tag}`, itinerary: `iti_EVAL_${tag}`, trace: `trc_EVAL_${tag}`, option_sets: p.optionSetsId ?? `os_EVAL_${tag}` };
  return {
    transport,
    retrievals,
    deps: {
      validator: p.ctx.appValidator ?? p.ctx.validator,
      llm: createPlannerLlm(transport),
      retrieval: {
        countryConfig: async () => {
          retrievals.push('countryConfig');
          return structuredClone(p.countryConfig);
        },
        candidates: async () => {
          retrievals.push('candidates');
          if (p.candidates === null) throw new EvalHarnessError('a country_config scenario reached retrieval (evals README §2.2 step 3: ERROR)');
          return structuredClone(p.candidates);
        },
      },
      clock: () => p.clock,
      newId: (kind) => ids[kind],
    },
  };
}

/** The pipeline config for a scenario: defaults (C-13, C-20, F-15, runbook step 9) with the fixture's price variant. */
export function pipelineConfig(priceVariant: string | undefined): PipelineConfig {
  return { ...DEFAULT_PIPELINE_CONFIG, price_variant: priceVariant ?? 'A' };
}

/**
 * The §9.1 reference composition: for every option set, the rank-1 candidate of every OPEN
 * slot with its eligible reason codes (at most 4, V10), the mandatory assumption codes, no
 * questions and no text. The schema needs a one-sentence explanation, so it is a single
 * allow-listed placeholder (the option's hospital, else `{{visa_lead}}`): it carries no
 * words, passes V9 in either language, and is never graded as model text.
 */
export function referenceComposition(os: OptionSets): PlanComposition {
  const allowed = new Set(os.placeholders);
  return {
    options: os.option_sets.map((o) => {
      const own = o.hospital_id === null ? '{{visa_lead}}' : `{{hospital:${o.hospital_id}}}`;
      if (!allowed.has(own)) throw new EvalHarnessError(`reference composition: ${own} is not on ${o.option_set_id}'s placeholder allow-list`);
      return {
        option_set_id: o.option_set_id,
        label_code: o.label_code,
        selections: o.slots
          .filter((s) => s.state === 'OPEN')
          .map((s) => {
            const c = s.candidates.find((x) => x.rank === 1) ?? s.candidates[0];
            if (c === undefined) throw new EvalHarnessError(`reference composition: ${o.option_set_id} ${s.slot} is OPEN with no candidate`);
            if (c.eligible_reason_codes.length === 0) throw new EvalHarnessError(`reference composition: ${o.option_set_id} ${s.slot} rank-1 has no eligible reason code`);
            return { slot: s.slot, candidate_id: c.candidate_id, reason_codes: c.eligible_reason_codes.slice(0, 4) };
          }),
        explanation: own,
      };
    }),
    assumptions: os.assumption_codes.mandatory.map((code) => ({ code })),
    missing_info: [],
    clarifying_questions: [],
  } as PlanComposition;
}

/**
 * The Bengali structural twin (T-026 decision 10, open question 4; review W-2): the
 * catalogue has no Bengali text, so a `bn` request cannot render. The twin is the same
 * request with `language: 'en'` and the traveller languages written out
 * (`travellers.languages` defaults to `[language]`), so every language-dependent structure
 * (interpreter need, LANGUAGE_MATCH reasons, D5 facts) is computed exactly as for the `bn`
 * request; only the rendered text is English. PARITY compares structured fields only.
 */
export function structuralTwin(request: PlanRequest): PlanRequest {
  const twin = structuredClone(request);
  twin.travellers.languages = [...(request.travellers.languages ?? [request.language])];
  twin.language = 'en';
  return twin;
}
