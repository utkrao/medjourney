// runRules (WP-03): every rule D1-D20 on one option, for the validator (V5, V12), the
// option generator and the plan editor.
//
// "Ranges. Hospital-dependent dates are ranges (earliest/latest). Date rules run twice:
// on the all-low scenario and on the all-high scenario. Both must pass." So an option's
// facts come as two complete fact sets, `low` and `high` (equal for rules that read no
// hospital-dependent date). Each rule runs on both; its outcome is the more severe one,
// and its codes are the union (low first). Any BLOCK fails the option (V5:RULE_BLOCK).
// `facts.ts` builds the two fact sets from an OptionSets option.

import type { AssumptionCode } from '../contracts/types/common.ts';
import { RuleFactsError } from './facts-check.ts';
import { RULES, visaAttendantLimitAssumption } from './rules.ts';
import {
  DEFAULT_RULES_CONFIG,
  RULE_IDS,
  type RuleCode,
  type RuleContext,
  type RuleFacts,
  type RuleId,
  type RuleResult,
  type RulesConfig,
} from './types.ts';

/** One complete fact set: the facts of every rule. */
export type RuleFactSet = { [R in RuleId]: RuleFacts[R] };

/** The facts of one option: the all-low and all-high date scenarios. `high` defaults to `low`. */
export type OptionRuleFacts = { low: RuleFactSet; high?: RuleFactSet };

export type RuleRunEntry = RuleResult & { rule: RuleId; low: RuleResult; high: RuleResult };

export type RuleRun = {
  context: RuleContext;
  /** One entry per rule, D1-D20 in order. */
  results: RuleRunEntry[];
  /** Rules whose combined outcome is BLOCK; empty means the option passes V5. */
  blocked: RuleId[];
  /** Assumptions the rules raise (C-22: VISA_ATTENDANT_LIMIT). */
  assumptions: AssumptionCode[];
};

/** Severity order used to combine the two scenarios. */
export const OUTCOME_SEVERITY: Readonly<Record<RuleResult['outcome'], number>> = {
  NOT_APPLICABLE: 0,
  PASS: 1,
  FLAG: 2,
  WARN: 3,
  BLOCK: 4,
};

/** The more severe of two results, with the codes of both (first one's first). */
export function combineResults(a: RuleResult, b: RuleResult): RuleResult {
  const outcome = OUTCOME_SEVERITY[b.outcome] > OUTCOME_SEVERITY[a.outcome] ? b.outcome : a.outcome;
  const codes: RuleCode[] = [...a.codes];
  for (const c of b.codes) if (!codes.includes(c)) codes.push(c);
  return { outcome, codes };
}

function factSet(option: unknown, scenario: 'low' | 'high'): Record<string, unknown> {
  const set = (option as Record<string, unknown>)[scenario];
  if (set === null || typeof set !== 'object' || Array.isArray(set)) throw new RuleFactsError(`runRules: the ${scenario} fact set must be an object`);
  const record = set as Record<string, unknown>;
  const missing = RULE_IDS.filter((r) => !Object.hasOwn(record, r));
  const extra = Object.keys(record).filter((k) => !(RULE_IDS as readonly string[]).includes(k));
  if (missing.length > 0) throw new RuleFactsError(`runRules: the ${scenario} fact set has no facts for ${missing.join(', ')} (V5 runs every rule)`);
  if (extra.length > 0) throw new RuleFactsError(`runRules: unknown rule(s) ${extra.join(', ')} in the ${scenario} fact set`);
  return record;
}

/** Runs D1-D20 on one option, low and high scenarios. Pure: no clock, no I/O. */
export function runRules(option: OptionRuleFacts, context: RuleContext = 'AI_DRAFT', config: RulesConfig = DEFAULT_RULES_CONFIG): RuleRun {
  if (option === null || typeof option !== 'object') throw new RuleFactsError('runRules: option facts must be an object');
  const low = factSet(option, 'low');
  const high = option.high === undefined ? low : factSet(option, 'high');
  const results: RuleRunEntry[] = RULE_IDS.map((rule) => {
    const fn = RULES[rule] as (facts: unknown, context: RuleContext, config: RulesConfig) => RuleResult;
    const lowResult = fn(low[rule], context, config);
    const highResult = high === low ? lowResult : fn(high[rule], context, config);
    return { rule, ...combineResults(lowResult, highResult), low: lowResult, high: highResult };
  });
  const assumptions: AssumptionCode[] = [];
  if (visaAttendantLimitAssumption(low.D15 as RuleFacts['D15'], config) || visaAttendantLimitAssumption(high.D15 as RuleFacts['D15'], config)) {
    assumptions.push('VISA_ATTENDANT_LIMIT');
  }
  return { context, results, blocked: results.filter((r) => r.outcome === 'BLOCK').map((r) => r.rule), assumptions };
}
