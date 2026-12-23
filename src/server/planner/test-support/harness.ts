// Test support (WP-08): pipeline dependencies over the replay transport and fixtures, and a
// reference composition built from an OptionSets (rank-1 pick per OPEN slot, eligible reason
// codes only, the mandatory assumption codes), the evals' reference reading.

import type { CandidateSet } from '../../../core/contracts/types/candidate-set.ts';
import type { OptionSets } from '../../../core/contracts/types/option-sets.ts';
import type { PlanComposition } from '../../../core/contracts/types/plan-composition.ts';
import { deps as validatorDeps } from '../../../core/test-support/validator-deps.ts';
import { createPlannerLlm } from '../../../llm/client.ts';
import { createReplayTransport, type Recording, type ReplayTransport } from '../../../llm/replay.ts';
import type { PipelineDeps } from '../pipeline.ts';

export type Harness = { deps: PipelineDeps; transport: ReplayTransport; retrievals: string[] };

/** Pipeline deps: a replay transport with `recordings`, fixture retrieval, a fixed clock and fixed IDs. */
export function harness(p: {
  recordings: readonly Recording[];
  countryConfig: CandidateSet;
  candidates?: CandidateSet;
  ids?: Partial<Record<'plan' | 'itinerary' | 'trace' | 'option_sets', string>>;
  clock?: string;
}): Harness {
  const transport = createReplayTransport(p.recordings);
  const retrievals: string[] = [];
  const ids = { plan: 'pln_SYN_test', itinerary: 'iti_SYN_test', trace: 'trc_SYN_test', option_sets: 'os_SYN_test', ...p.ids };
  return {
    transport,
    retrievals,
    deps: {
      validator: validatorDeps,
      llm: createPlannerLlm(transport),
      retrieval: {
        countryConfig: async () => {
          retrievals.push('countryConfig');
          return p.countryConfig;
        },
        candidates: async () => {
          retrievals.push('candidates');
          if (p.candidates === undefined) throw new Error('test: no candidate set for this request');
          return p.candidates;
        },
      },
      clock: () => p.clock ?? '2027-07-01T04:30:21Z',
      newId: (kind) => ids[kind],
    },
  };
}

/** A composition that passes V0–V14 for `os`: rank-1 picks, up to 4 eligible reason codes each, the mandatory assumption codes. */
export function referenceComposition(os: OptionSets): PlanComposition {
  return {
    options: os.option_sets.map((o) => ({
      option_set_id: o.option_set_id,
      label_code: o.label_code,
      selections: o.slots
        .filter((s) => s.state === 'OPEN')
        .map((s) => {
          const c = s.candidates.find((x) => x.rank === 1) ?? s.candidates[0];
          if (c === undefined) throw new Error(`${o.option_set_id} ${s.slot} is OPEN with no candidate`);
          return { slot: s.slot, candidate_id: c.candidate_id, reason_codes: c.eligible_reason_codes.slice(0, 4) };
        }),
      explanation: o.hospital_id === null ? 'This option plans the travel, stay and visa.' : `This option uses {{hospital:${o.hospital_id}}}.`,
    })),
    assumptions: os.assumption_codes.mandatory.map((code) => ({ code })),
    missing_info: [],
    clarifying_questions: [],
  } as PlanComposition;
}
