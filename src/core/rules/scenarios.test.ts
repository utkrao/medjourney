// Rule outcomes through the fact builder on the planner eval set v1.2 (T-026; reviews X-1, X-6).
//
// For every scenario the generator can plan offline (a request and a candidate-set fixture,
// no action steps, no frozen option sets, outcome PLAN), each `rule_outcome` assertion is
// checked the way V5 will see it: generateOptionSets → buildOptionRuleFacts → runRules
// (AI_DRAFT). Evals README §7: "equals `outcome` for every selected option; `option` omitted
// = every option". E46, E47 and E64 (interpreter needed, none verified) must reach D5 FLAG.
//
// Not checked here, with the reason:
// - D9 when the scenario's only tourism signal is a chat turn (E87): the D9 fact comes from
//   the chat screen or the model's show_notice, which is the pipeline's input, not the
//   generator's;
// - scenarios with action steps (USER_EDIT context) and NOTICE_ONLY scenarios: WP-08's
//   pipeline tests cover the hold path (E19).
// Every test here is SKIPPED, never passed, when the eval set is absent.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CandidateSet } from '../contracts/types/candidate-set.ts';
import type { PlanRequest } from '../contracts/types/plan-request.ts';
import { optionLowForBudget } from '../cost/cost.ts';
import { DEFAULT_PLANNER_CONFIG } from '../generator/config.ts';
import { generateOptionSets } from '../generator/generate.ts';
import { EVALS_SKIP, listEval, readEval } from '../test-support/planner-evals.ts';
import { buildOptionRuleFacts } from './facts.ts';
import { runRules } from './run.ts';

type RuleOutcomeAssertion = { type: 'rule_outcome'; rule: string; outcome: string; option?: string };
type Scenario = {
  id: string;
  request: PlanRequest;
  fixtures?: { candidate_set?: string; option_sets?: string; price_variant?: string };
  steps?: { kind?: string; action?: unknown; text?: string }[];
  expect: { outcome: string; assertions?: { type: string }[] };
};

const scenarios: Scenario[] = EVALS_SKIP === false ? listEval('scenarios').map((f) => readEval(`scenarios/${f}`) as Scenario) : [];
const planned = scenarios.filter(
  (s) => s.expect.outcome === 'PLAN' && s.fixtures?.candidate_set !== undefined && s.fixtures.option_sets === undefined && !(s.steps ?? []).some((st) => st.action !== undefined),
);
const chatOnlyD9 = (s: Scenario, a: RuleOutcomeAssertion) => a.rule === 'D9' && (s.steps ?? []).some((st) => st.kind === 'chat');
const outcomes = (s: Scenario): RuleOutcomeAssertion[] => (s.expect.assertions ?? []).filter((a): a is RuleOutcomeAssertion => a.type === 'rule_outcome');

describe('rule_outcome assertions through generator → buildOptionRuleFacts → runRules (eval set v1.2)', { skip: EVALS_SKIP }, () => {
  let checked = 0;
  const notChecked: string[] = [];
  for (const s of planned.filter((x) => outcomes(x).length > 0)) {
    it(`${s.id}: ${outcomes(s).map((a) => `${a.rule} ${a.outcome}${a.option === undefined ? '' : ` (${a.option})`}`).join(', ')}`, () => {
      const candidateSet = readEval(s.fixtures?.candidate_set as string) as CandidateSet;
      const { optionSets, costs } = generateOptionSets({ request: s.request, candidateSet, optionSetsId: `os_${s.id}`, priceVariant: s.fixtures?.price_variant });
      const config = DEFAULT_PLANNER_CONFIG;
      const runs = optionSets.option_sets.map((option, i) => {
        const totals = (costs[i] as (typeof costs)[number]).totals;
        const optionLowMinor = s.request.budget === undefined ? undefined : optionLowForBudget(totals, s.request.budget.currency, candidateSet.fx_rates);
        const facts = buildOptionRuleFacts({ optionSets, option, candidateSet, request: s.request, activeHubs: config.active_hubs, optionLowMinor, config: config.rules });
        return { label: option.label_code, run: runRules(facts, 'AI_DRAFT', config.rules) };
      });
      const failures: string[] = [];
      for (const a of outcomes(s)) {
        if (chatOnlyD9(s, a)) {
          notChecked.push(`${s.id} ${a.rule}`);
          continue;
        }
        const selected = runs.filter((r) => a.option === undefined || r.label === a.option);
        const got = selected.map((r) => r.run.results.find((x) => x.rule === a.rule)?.outcome);
        if (selected.length === 0 || got.some((o) => o !== a.outcome)) failures.push(`${a.rule} expected ${a.outcome} on ${a.option ?? 'every option'}, got ${got.join(', ') || 'no option'}`);
        checked++;
      }
      assert.deepEqual(failures, []);
    });
  }

  it('E46, E47 and E64 (interpreter needed, none verified) are among the checked scenarios', () => {
    for (const id of ['E46', 'E47', 'E64']) {
      const s = planned.find((x) => x.id === id);
      assert.ok(s !== undefined && outcomes(s).some((a) => a.rule === 'D5' && a.outcome === 'FLAG'), `${id} asserts D5 FLAG and is planned offline`);
    }
    console.log(`rule_outcome via the fact builder: ${checked} assertion(s) checked; not checked (chat-only D9 fact): ${notChecked.join(', ') || 'none'}`);
  });
});
