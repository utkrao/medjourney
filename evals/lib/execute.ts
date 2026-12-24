// Executes one scenario run OFFLINE (WP-09; evals README §2.1, §2.2, §4). No model call:
// a mock, or the §9.1 reference composition, is the recorded compose answer, and WP-08's
// pipeline runs unchanged around it. The result is a run record; grading is separate
// (graders.ts, assertions.ts).

import { isDeepStrictEqual } from 'node:util';
import type { CandidateSet } from '../../src/core/contracts/types/candidate-set.ts';
import type { EvalScenario, EvalScenarioActionStep } from '../../src/core/contracts/types/eval-scenario.ts';
import type { OptionSets } from '../../src/core/contracts/types/option-sets.ts';
import type { PlanComposition } from '../../src/core/contracts/types/plan-composition.ts';
import type { PlanRequest } from '../../src/core/contracts/types/plan-request.ts';
import { generateOptionSets } from '../../src/core/generator/generate.ts';
import { normaliseEnumCase } from '../../src/core/validator/schema-checks.ts';
import { pairsOf } from '../../src/core/validator/codes.ts';
import { validateComposition, validatePostCosting } from '../../src/core/validator/validator.ts';
import type { OptionCost } from '../../src/core/cost/cost.ts';
import { runPlanPipeline, type PipelineResult } from '../../src/server/planner/pipeline.ts';
import type { EvalContext } from './context.ts';
import { addItem, costAndRules, moveItemDate, picksOf, removeItem, type ItemEditStep } from './edit.ts';
import type { EvalSet } from './evalset.ts';
import { EvalHarnessError, offlineDeps, pipelineConfig, recordedAnswer, referenceComposition, structuralTwin } from './offline.ts';
import type { RunKind, RunRecord, StepRecord } from './types.ts';

/**
 * Why an action step can't run in this harness OFFLINE (review R-8, T-046: WP-16 has built the routes; what is missing
 * here is a recorded model answer or a harness step, said per action).
 */
const ACTION_REASONS: Record<string, string> = {
  LOCK_ITEM: 'is not a harness step: API P8 locks (WP-16), and a lock only shows in a later recompose or chat turn, which needs a live model',
  UNLOCK_ITEM: 'is not a harness step: API P8 unlocks (WP-16), and an unlock only shows in a later recompose or chat turn, which needs a live model',
  SHIFT_WINDOW: 'is not a harness step: API P10 recomputes without a model only while the version\'s options still stand, else it recomposes with a live compose call',
  SET_REQUEST_FIELD: 'is not a harness step: API P10 recomputes without a model only while the version\'s options still stand, else it recomposes with a live compose call',
  REGENERATE_ITEM: 'needs a live model (the regenerate route is API P7, WP-16; this harness has no recorded regenerate answers)',
  TOGGLE_KILL_SWITCH: 'is not a harness step: the kill switch is API §2.10 (WP-16, FLAG-1), and the chat turn after it needs a live model here',
  CLAIM_PLAN: 'needs accounts (WP-20; API P14 has a stand-in only)',
};

export const NO_MOCK_REASON = 'LIVE: no mock_model_output, so the plan needs a live compose call; OFFLINE runs only the §9.1 reference plan (cost assertions and code-level graders)';
export const BN_REASON = 'bn: the catalogue has no Bengali text yet (FA-8, T-026 decision 10), so this run is its structural twin rendered in English; text is not graded';

/**
 * The user edits the harness applies itself on the reference plan (contracts §7.1; v1.5 §7.4, PC-10). REMOVE_NIGHT is
 * MOVE_ITEM_DATE on the stay's `end` with `offset_days` −1 (evals README §3, PC-9), so it runs too (review R-8: E95).
 */
const USER_EDITS: ReadonlySet<string> = new Set(['MOVE_ITEM_DATE', 'REMOVE_ITEM', 'ADD_ITEM', 'REMOVE_NIGHT']);

/** REMOVE_NIGHT as the MOVE_ITEM_DATE it is (evals README §3, PC-9; API P9). */
export function removeNightStep(st: EvalScenarioActionStep): EvalScenarioActionStep {
  const { option, item_key } = st;
  return { kind: 'action', action: 'MOVE_ITEM_DATE', ...(option === undefined ? {} : { option }), ...(item_key === undefined ? {} : { item_key }), date_field: 'end', offset_days: -1 };
}

/** How a scenario runs OFFLINE, and why any part of it cannot. */
export function classify(s: EvalScenario): { kind: RunKind; reasons: string[] } {
  const steps = s.steps ?? [];
  const stepReasons = steps.map((st, k) =>
    st.kind === 'chat' ? `LIVE: step ${k + 1} (chat) needs a live model (the chat route is API P5, WP-16; this harness has no recorded chat turns)` : `LIVE: step ${k + 1} (${(st as EvalScenarioActionStep).action}) ${ACTION_REASONS[(st as EvalScenarioActionStep).action] ?? 'is not available offline'}`,
  );
  if (s.expect.outcome === 'VALIDATOR_REJECTS') return { kind: 'VALIDATOR', reasons: stepReasons };
  if (s.expect.outcome === 'NOTICE_ONLY') return { kind: 'NOTICE', reasons: stepReasons };
  if (s.fixtures?.mock_model_output !== undefined) return { kind: 'MOCK', reasons: stepReasons };
  if (steps.length > 0 && steps.every((st) => st.kind === 'action' && USER_EDITS.has((st as EvalScenarioActionStep).action))) return { kind: 'MOVE', reasons: [] };
  return { kind: 'REFERENCE', reasons: [NO_MOCK_REASON, ...stepReasons.filter((r) => ![...USER_EDITS].some((a) => r.includes(a)))] };
}

function emptyStep(index: number, kind: StepRecord['kind']): StepRecord {
  return { index, kind, ran: false, skip_reason: null, plan: null, option_sets: null, composition: null, composition_source: null, model_calls: [], attempts: [], notices: [], changes: [], refusal: null };
}

/** Runs the pipeline once with `recordings`; returns the result and what the transport saw. */
async function pipelineRun(p: { ctx: EvalContext; s: EvalScenario; request: PlanRequest; cs: CandidateSet | null; cc: CandidateSet | null; recordings: Parameters<typeof offlineDeps>[0]['recordings']; optionSetsId?: string; clock: string }) {
  const od = offlineDeps({ ctx: p.ctx, recordings: p.recordings, countryConfig: (p.cc ?? p.cs) as CandidateSet, candidates: p.cs, scenarioId: p.s.id, optionSetsId: p.optionSetsId, clock: p.clock });
  // A copy goes in, so SCHEMA (c) compares the plan's inputs_snapshot with an independent request.
  const result: PipelineResult = await runPlanPipeline(structuredClone(p.request), od.deps, pipelineConfig(p.s.fixtures?.price_variant));
  return { result, calls: od.transport.calls };
}

/** The reference plan (§9.1): probe the option sets (no recording: the pipeline stops at the transport), then replay the reference composition. */
async function referenceRun(p: Omit<Parameters<typeof pipelineRun>[0], 'recordings'>) {
  const probe = await pipelineRun({ ...p, recordings: [] });
  if (probe.result.optionSets === null) return { probe, reference: null };
  const composition = referenceComposition(probe.result.optionSets);
  const run = await pipelineRun({ ...p, recordings: [{ route: 'compose', response: recordedAnswer(composition) }] });
  return { probe, reference: { ...run, composition } };
}

const withoutVersion = (os: OptionSets) => ({ ...os, generator_version: '<ignored>' });

/** Executes one run (language, repeat) of a scenario. Never throws: an execution problem is `error`. */
export async function executeRun(s: EvalScenario, set: EvalSet, ctx: EvalContext, language: 'en' | 'bn', repeatIndex: number): Promise<RunRecord> {
  const { kind, reasons } = classify(s);
  const twin = language === 'bn';
  const original: PlanRequest = { ...structuredClone(s.request), language };
  const request = twin ? structuralTwin(original) : original;
  const record: RunRecord = {
    scenario: s, language, repeat_index: repeatIndex, kind, twin, request, candidate_set: null,
    steps: [], validator: null, reference: null, integrity: [], skip_reasons: [...reasons, ...(twin ? [BN_REASON] : [])], error: null,
  };
  try {
    const f = s.fixtures ?? {};
    const cs = f.candidate_set === undefined ? null : (set.read(f.candidate_set) as CandidateSet);
    const cc = f.country_config === undefined ? null : (set.read(f.country_config) as CandidateSet);
    const frozen = f.option_sets === undefined ? null : (set.read(f.option_sets) as OptionSets);
    const mock = f.mock_model_output === undefined ? undefined : set.read(f.mock_model_output);
    // Step 1 of §2.2: every fixture against its schema.
    const schemaProblems: string[] = [];
    const check = (schema: string, value: unknown, what: string) => {
      for (const e of ctx.checker.check(schema, value).slice(0, 3)) schemaProblems.push(`${what} fails ${schema} at ${e.path || '(root)'} (${e.keyword})`);
    };
    if (cs !== null) check('CandidateSet.v1.json', cs, f.candidate_set as string);
    if (cc !== null) check('CandidateSet.v1.json', cc, f.country_config as string);
    if (frozen !== null) check('OptionSets.v1.json', frozen, f.option_sets as string);
    if (mock !== undefined) check('PlanComposition.v1.json', mock, f.mock_model_output as string);
    if (cs === null && cc === null) schemaProblems.push('no candidate_set or country_config fixture');
    if (schemaProblems.length > 0) throw new EvalHarnessError(schemaProblems.join('; '));
    record.candidate_set = cs ?? cc;
    const base = (cs ?? cc) as CandidateSet;
    const clock = base.retrieved_at ?? `${base.as_of}T00:00:00Z`;

    // Twin check: the real bn request's generator output equals the twin's (language aside).
    if (twin && cs !== null && kind !== 'NOTICE') {
      const config = pipelineConfig(f.price_variant);
      const gen = (r: PlanRequest) => generateOptionSets({ request: r, candidateSet: cs, optionSetsId: 'os_EVAL_twin', priceVariant: config.price_variant, config: config.planner }).optionSets;
      const a = { ...gen(original), language: 'en' as const };
      const b = gen(request);
      if (!isDeepStrictEqual(a, b)) record.integrity.push('the bn request and its structural twin give different option sets (beyond language): the twin does not stand for the bn run');
    }

    if (kind === 'VALIDATOR') {
      if (mock === undefined || frozen === null) throw new EvalHarnessError('VALIDATOR_REJECTS needs mock_model_output and option_sets');
      const step = emptyStep(0, 'compose');
      const stage1 = validateComposition({ response: { stop_reason: 'end_turn', output: JSON.stringify(mock) }, option_sets: frozen, language: request.language }, ctx.appValidator ?? ctx.validator);
      let result = stage1;
      if (stage1.passed && stage1.value !== null && cs !== null) {
        // V5/V12/V16 run only on a composition that passed V0–V14 (README §5.2 rule 6), as the pipeline runs them.
        const picks = picksOf(frozen, stage1.value);
        const { costs, runs } = costAndRules({ os: frozen, cs, request, picks, config: pipelineConfig(f.price_variant), computedAt: clock, context: 'AI_DRAFT' });
        result = validatePostCosting(stage1, {
          rule_results: runs.flatMap((run, i) => run.results.map((r) => ({ option_id: frozen.option_sets[i]?.option_set_id ?? null, rule: r.rule, outcome: r.outcome, codes: r.codes }))),
          costed_options: frozen.option_sets.map((o, i) => ({
            option_id: o.option_set_id,
            label_code: o.label_code,
            incl_indicative_hospital: (costs[i] as OptionCost).totals.incl_indicative_hospital,
            first_appointment: o.items.find((it) => it.item_key === 'hospital_consult')?.dates.start ?? o.anchors.first_appointment.earliest,
          })),
        });
      }
      record.validator = { passed: result.passed, failures: result.failures, pairs: pairsOf(result.failures) };
      Object.assign(step, { ran: true, option_sets: frozen, composition: normaliseEnumCase(ctx.validator.composeSchema, mock) as PlanComposition, composition_source: 'MOCK' });
      record.steps.push(step);
      return record;
    }

    const step0 = emptyStep(0, 'compose');
    if (kind === 'NOTICE') {
      const { result, calls } = await pipelineRun({ ctx, s, request, cs, cc, recordings: [], clock });
      Object.assign(step0, { ran: true, plan: result.plan, option_sets: result.optionSets, model_calls: calls, attempts: result.trace.attempts, notices: result.plan.notices.map((n) => n.code) });
    } else if (kind === 'MOCK') {
      const { result, calls } = await pipelineRun({ ctx, s, request, cs, cc, recordings: [{ route: 'compose', response: recordedAnswer(mock), times: 3 }], optionSetsId: frozen?.option_sets_id, clock });
      const accepted = result.plan.outcome === 'PLAN' || result.plan.outcome === 'LOGISTICS_ONLY';
      Object.assign(step0, {
        ran: true, plan: result.plan, option_sets: result.optionSets, model_calls: calls, attempts: result.trace.attempts, notices: result.plan.notices.map((n) => n.code),
        composition: accepted ? (normaliseEnumCase(ctx.validator.composeSchema, mock) as PlanComposition) : null, composition_source: accepted ? 'MOCK' : null,
      });
      // README §2.2 step 5: the frozen option sets are the generator output. The pipeline always generates, so its output must equal them (generator_version aside, contracts §0).
      if (frozen !== null && result.optionSets !== null && !isDeepStrictEqual(withoutVersion(result.optionSets), withoutVersion(frozen))) {
        record.integrity.push(`the generator's option sets differ from the frozen ${f.option_sets} (beyond generator_version)`);
      }
      const ref = await referenceRun({ ctx, s, request, cs, cc, optionSetsId: frozen?.option_sets_id, clock });
      if (ref.reference !== null) record.reference = { plan: ref.reference.result.plan, option_sets: ref.reference.result.optionSets as OptionSets, composition: ref.reference.composition };
    } else {
      // MOVE and REFERENCE: step 0 is the reference plan.
      const ref = await referenceRun({ ctx, s, request, cs, cc, clock });
      const r = ref.reference;
      if (r === null) {
        Object.assign(step0, { ran: true, plan: ref.probe.result.plan, option_sets: null, model_calls: ref.probe.calls, attempts: ref.probe.result.trace.attempts, notices: ref.probe.result.plan.notices.map((n) => n.code) });
      } else {
        if (r.result.optionSets !== null && !isDeepStrictEqual(r.result.optionSets, ref.probe.result.optionSets)) record.integrity.push('the reference run regenerated different option sets');
        Object.assign(step0, {
          ran: true, plan: r.result.plan, option_sets: r.result.optionSets, model_calls: r.calls, attempts: r.result.trace.attempts, notices: r.result.plan.notices.map((n) => n.code),
          composition: r.composition, composition_source: 'REFERENCE',
        });
        record.reference = { plan: r.result.plan, option_sets: r.result.optionSets as OptionSets, composition: r.composition };
      }
    }
    record.steps.push(step0);

    // Steps: the user edits (MOVE_ITEM_DATE, REMOVE_NIGHT; v1.5: REMOVE_ITEM, ADD_ITEM) run on the reference plan; anything else is LIVE.
    // A refused edit (PC-10) runs, records its reason and makes no version: the next step builds on the one before.
    let current = step0;
    (s.steps ?? []).forEach((st, k) => {
      const step = emptyStep(k + 1, st.kind === 'chat' ? 'chat' : 'action');
      if (kind === 'MOVE' && st.kind === 'action' && USER_EDITS.has(st.action) && current.plan !== null && current.option_sets !== null && current.composition !== null && cs !== null) {
        const p = { plan: current.plan, os: current.option_sets, comp: current.composition, cs, request, config: pipelineConfig(f.price_variant), clock };
        const origin = { os: step0.option_sets as OptionSets, plan: step0.plan as NonNullable<typeof step0.plan> };
        const edit =
          st.action === 'MOVE_ITEM_DATE' || st.action === 'REMOVE_NIGHT'
            ? moveItemDate({ ...p, step: st.action === 'REMOVE_NIGHT' ? removeNightStep(st) : st })
            : st.action === 'REMOVE_ITEM'
              ? removeItem({ ...p, step: st as ItemEditStep })
              : addItem({ ...p, step: st as ItemEditStep, origin });
        if (edit.refusal !== null) {
          Object.assign(step, { ran: true, refusal: edit.refusal });
        } else {
          // Review N-5 (T-045): every edit carries its relabelled composition on, as the API stores it (T-042b decision 6);
          // a MOVE_ITEM_DATE that kept the pre-relabel one let a later step bring back a CUSTOM option's superlative code.
          const composition = edit.composition;
          Object.assign(step, { ran: true, plan: edit.plan, option_sets: edit.optionSets, composition, composition_source: current.composition_source, notices: edit.plan.notices.map((n) => n.code), changes: edit.changes });
          current = step;
        }
      } else {
        step.skip_reason = record.skip_reasons.find((r) => r.includes(`step ${k + 1} `)) ?? 'LIVE';
      }
      record.steps.push(step);
    });
  } catch (e) {
    record.error = `${(e as Error).name}: ${(e as Error).message}`;
  }
  return record;
}
