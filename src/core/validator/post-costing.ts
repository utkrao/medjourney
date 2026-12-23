// Checks that run after costing, only on a composition that passed V0–V14 (contracts
// README §5.2 rule 6): V5 (rules), V12 (hold list and Wave-4) and V16 (labels still
// hold). WP-07. They are pure checks over injected data, so they don't wait for the
// rules engine (WP-03) or the cost engine (WP-04); WP-08 computes the inputs and
// wires them.
//
// - V5 and V12 read rule outcomes (D1–D20, per option, or plan-level with option_id
//   null). dependency-rules.md: "V5 runs every rule on each option. V12 = D19 + D20.
//   Any BLOCK fails validation." So that one BLOCK gets one code: a D19 BLOCK is
//   V12:HOLD_PLAN, a D20 BLOCK is V12:WAVE4_FLIGHTS_IN_PACKAGE, and a BLOCK of any
//   other rule is V5:RULE_BLOCK.
// - V16 reads costed totals as data: the LOWEST_COST option must still have the lowest
//   incl.-hospital midpoint among the options with a known total (ties allowed), and
//   never an unknown one; the EARLIEST option must still have the earliest first
//   appointment (ties allowed). README §6.1 "After costing (V16)".

import { compareIsoDates } from '../dates/dates.ts';
import { failure, type Failure } from './codes.ts';

export type RuleOutcome = 'BLOCK' | 'WARN' | 'FLAG' | 'PASS' | 'NOT_APPLICABLE';

/** One rule result for one option (option_id null for a plan-level rule, e.g. D19). */
export type RuleResult = { option_id: string | null; rule: string; outcome: RuleOutcome; codes: readonly string[] };

/** What the cost engine produced for one option, as V16 needs it. */
export type CostedOption = {
  option_id: string;
  label_code: string;
  /** Totals incl. the indicative hospital range; null when the hospital price is UNKNOWN. */
  incl_indicative_hospital: { low_minor: number; high_minor: number } | null;
  /** The first appointment date (earliest), ISO; null when not set. */
  first_appointment: string | null;
};

export type PostCostingInput = {
  rule_results: readonly RuleResult[];
  costed_options: readonly CostedOption[];
};

function optionPath(optionIds: readonly string[], optionId: string | null): string {
  if (optionId === null) return '/options';
  const i = optionIds.indexOf(optionId);
  return i === -1 ? '/options' : `/options/${i}`;
}

/** V5 and V12 from rule results. `optionIds` is the composition's option order, for paths. */
export function checkRules(results: readonly RuleResult[], optionIds: readonly string[]): Failure[] {
  const out: Failure[] = [];
  for (const r of results) {
    if (r.outcome !== 'BLOCK') continue;
    const at = optionPath(optionIds, r.option_id);
    if (r.rule === 'D19') out.push(failure('V12', 'HOLD_PLAN', at));
    else if (r.rule === 'D20') out.push(failure('V12', 'WAVE4_FLIGHTS_IN_PACKAGE', at));
    else out.push(failure('V5', 'RULE_BLOCK', at));
  }
  return out;
}

const midSum = (t: { low_minor: number; high_minor: number }): number => t.low_minor + t.high_minor;

/** V16: EARLIEST and LOWEST_COST still hold on the final dates and totals. */
export function checkLabels(costed: readonly CostedOption[], optionIds: readonly string[]): Failure[] {
  const out: Failure[] = [];
  for (const o of costed) {
    const at = optionPath(optionIds, o.option_id);
    const others = costed.filter((x) => x.option_id !== o.option_id);
    if (o.label_code === 'LOWEST_COST') {
      const mine = o.incl_indicative_hospital;
      // Sums of low and high compare midpoints without halving (integers only).
      if (mine === null || others.some((x) => x.incl_indicative_hospital !== null && midSum(x.incl_indicative_hospital) < midSum(mine))) {
        out.push(failure('V16', 'LABEL_NOT_SUPPORTED', at));
      }
    }
    if (o.label_code === 'EARLIEST') {
      const mine = o.first_appointment;
      if (mine === null || others.some((x) => x.first_appointment !== null && compareIsoDates(x.first_appointment, mine) < 0)) {
        out.push(failure('V16', 'LABEL_NOT_SUPPORTED', at));
      }
    }
  }
  return out;
}
