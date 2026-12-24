// The planner output validator (WP-07; contracts README §5, §5.1–§5.3; evals README
// §2.2 step 7, §10). Pure: the caller passes the parsed schemas, the compiled lexicon,
// the model response and the generator's OptionSets.
//
// Stage 1, `validateComposition`: V0–V4, V6–V11, V13, V14 under the §5.2 precedence.
//   V0 fails → only V0. V1 fails → only V1 (the shape can't be trusted). Otherwise every
//   other stage-1 check runs and reports; the result is the union.
// Stage 2, `validatePostCosting`: V5, V12, V16, only on a composition that passed
//   stage 1 (§5.2 rule 6), over injected rule results and costed totals.
// The regenerate route (V15 and its siblings) is in regenerate.ts.
//
// On failure the caller retries up to 2 times with `buildRetryMessage(failures)` as
// block R, then falls back to the coordinator (COORDINATOR_FALLBACK). Every attempt
// goes to ai_traces.validation.

import type { Checker } from '../contracts/checker.ts';
import type { OptionSets } from '../contracts/types/option-sets.ts';
import type { PlanComposition } from '../contracts/types/plan-composition.ts';
import type { CompiledLexicon } from '../safety/lexicon.ts';
import type { OutputLanguage } from '../safety/output-check.ts';
import { dedupe, pairsOf, type CheckId, type Failure } from './codes.ts';
import { checkRules, checkLabels, type PostCostingInput } from './post-costing.ts';
import { checkV0, checkV1, checkV10, type ModelResponse } from './schema-checks.ts';
import { checkAssumptions, checkMissingInfo, checkOptionsAndSelections } from './structure.ts';
import { checkModelText, checkPlaceholders } from './text-checks.ts';

export const COMPOSE_SCHEMA_ID = 'PlanComposition.v1.json';
export const COMPOSE_VALIDATOR_SCHEMA_ID = 'PlanComposition.v1.validator.json';
export const REGENERATE_SCHEMA_ID = 'RegenerateItem.v1.json';

export type ValidatorDeps = {
  checker: Checker;
  lexicon: CompiledLexicon;
  /** Parsed PlanComposition.v1.json (V0 walks it to normalise enum case). */
  composeSchema: unknown;
  /** Parsed RegenerateItem.v1.json. */
  regenerateSchema: unknown;
};

export type ValidationResult<T = PlanComposition> = {
  passed: boolean;
  /** Every failure, with its JSON Pointer path (for ai_traces). Repeats removed. */
  failures: Failure[];
  /** Sorted, unique `check:code` pairs: what the eval compares. */
  pairs: string[];
  /** Checks that ran, in V-number order (RenderedPlan.validation.checks_run). */
  checks_run: CheckId[];
  /** The output after V0's enum-case normalisation, when it parsed and passed V1; else null. */
  value: T | null;
};

const STAGE1_AFTER_V1: readonly CheckId[] = ['V2', 'V3', 'V4', 'V6', 'V7', 'V8', 'V9', 'V10', 'V11', 'V13', 'V14'];

function byNumber(checks: readonly CheckId[]): CheckId[] {
  return [...new Set(checks)].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
}

export function makeResult<T>(failures: readonly Failure[], checks: readonly CheckId[], value: T | null): ValidationResult<T> {
  const f = dedupe(failures);
  return { passed: f.length === 0, failures: f, pairs: pairsOf(f), checks_run: byNumber(checks), value };
}

function assertSchemaDoc(doc: unknown, id: string): void {
  if (typeof doc !== 'object' || doc === null || (doc as { $id?: unknown }).$id !== id) {
    throw new TypeError(`validator: expected the parsed ${id} document`);
  }
}

export type ComposeValidationInput = {
  response: ModelResponse;
  option_sets: OptionSets;
  /** The run language (request.language). */
  language: OutputLanguage;
};

/** Stage 1: V0–V4, V6–V11, V13, V14 on a compose-route response. */
export function validateComposition(input: ComposeValidationInput, deps: ValidatorDeps): ValidationResult {
  assertSchemaDoc(deps.composeSchema, COMPOSE_SCHEMA_ID);
  const v0 = checkV0(input.response, deps.composeSchema);
  if (v0.failures.length > 0) return makeResult(v0.failures, ['V0'], null);
  const v1 = checkV1(deps.checker, COMPOSE_SCHEMA_ID, v0.value);
  if (v1.length > 0) return makeResult(v1, ['V0', 'V1'], null);

  const comp = v0.value as PlanComposition;
  const failures: Failure[] = [];
  const structure = checkOptionsAndSelections(comp, input.option_sets);
  failures.push(...structure.failures);

  const allow = new Set(input.option_sets.placeholders);
  comp.options.forEach((o, i) => {
    const path = `/options/${i}/explanation`;
    const known = structure.entries[i]?.set !== null && structure.entries[i]?.set !== undefined;
    const letter = known ? o.option_set_id.slice(-1) : null;
    failures.push(...checkPlaceholders(o.explanation, path, allow, letter));
    failures.push(...checkModelText(o.explanation, path, input.language, deps.lexicon));
  });
  comp.clarifying_questions.forEach((q, j) => {
    const path = `/clarifying_questions/${j}`;
    failures.push(...checkPlaceholders(q, path, allow, null));
    failures.push(...checkModelText(q, path, input.language, deps.lexicon));
  });
  failures.push(...checkV10(deps.checker, COMPOSE_VALIDATOR_SCHEMA_ID, comp));
  failures.push(...checkAssumptions(comp, input.option_sets));
  failures.push(...checkMissingInfo(comp, input.option_sets.missing_info_fields.allowed)); // v1.5, Q13
  return makeResult(failures, ['V0', 'V1', ...STAGE1_AFTER_V1], comp);
}

/**
 * Stage 2: V5, V12 and V16 after costing. Only for a composition that passed stage 1;
 * anything else throws, because §5.2 rule 6 forbids running these checks on it.
 */
export function validatePostCosting(stage1: ValidationResult, input: PostCostingInput): ValidationResult {
  if (!stage1.passed || stage1.value === null) throw new RangeError('V5, V12 and V16 run only on a composition that passed V0-V14 (contracts README §5.2 rule 6)');
  const order = stage1.value.options.map((o) => o.option_set_id);
  const failures = [...checkRules(input.rule_results, order), ...checkLabels(input.costed_options, order)];
  return makeResult(failures, [...stage1.checks_run, 'V5', 'V12', 'V16'], stage1.value);
}
