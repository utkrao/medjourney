// WP-05 against the planner eval set v1.3 (the in-repo copy evals/v1.4.1, WP-09, read through
// test-support/planner-evals.ts; every test here is SKIPPED, never passed, when it is absent).
//
// Runs the generator on every scenario without action steps whose inputs are the request
// and a candidate-set fixture, and checks each label, option-count, hospital-per-label,
// anchor-date and assumption assertion (plus earliest_among_options) on the step-0
// OptionSets (test-support/scenario-assertions.ts gives the readings). Chat-only scenarios
// are included: a chat step never changes the generator's output. Not run here:
// - scenarios with action steps (MOVE_ITEM_DATE, SHIFT_WINDOW, LOCK_ITEM, ...): they test
//   the plan editor and pipeline (WP-08);
// - scenarios with a frozen option_sets fixture (the validator mocks): the generator is
//   not used there (e01.test.ts checks that fixture separately);
// - NOTICE_ONLY scenarios: the screen stops them, and the generator refuses to plan them.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CandidateSet } from '../contracts/types/candidate-set.ts';
import type { PlanRequest } from '../contracts/types/plan-request.ts';
import { createChecker, formatErrors } from '../contracts/checker.ts';
import { loadSchemas } from '../test-support/contracts.ts';
import { EVALS_SKIP, listEval, readEval } from '../test-support/planner-evals.ts';
import { GeneratorInputError } from './config.ts';
import { generateOptionSets } from './generate.ts';
import { checkAssertion, GENERATOR_ASSERTION_TYPES, type Assertion } from './test-support/scenario-assertions.ts';

type Scenario = {
  id: string;
  request: PlanRequest;
  fixtures?: { candidate_set?: string; country_config?: string; option_sets?: string; price_variant?: string };
  steps?: { action?: unknown; text?: string }[];
  tags?: string[];
  expect: { outcome: string; assertions?: Assertion[] };
};

const scenarios: Scenario[] = EVALS_SKIP === false ? listEval('scenarios').map((f) => readEval(`scenarios/${f}`) as Scenario) : [];
const withActions = scenarios.filter((s) => (s.steps ?? []).some((st) => st.action !== undefined));
const frozen = scenarios.filter((s) => s.fixtures?.option_sets !== undefined && !withActions.includes(s));
const noticeOnly = scenarios.filter((s) => s.expect.outcome === 'NOTICE_ONLY' && !withActions.includes(s) && !frozen.includes(s));
const runnable = scenarios.filter((s) => !withActions.includes(s) && !frozen.includes(s) && !noticeOnly.includes(s) && s.fixtures?.candidate_set !== undefined);
const relevant = (s: Scenario) => (s.expect.assertions ?? []).filter((a) => (GENERATOR_ASSERTION_TYPES as readonly string[]).includes(a.type));

/** The 17 scenarios re-baselined by the C-19 tie rule (evals README §12), and the C-21 pair. */
const C19 = ['E16', 'E17', 'E18', 'E20', 'E47', 'E49', 'E50', 'E51', 'E54', 'E55', 'E56', 'E57', 'E63', 'E64', 'E65', 'E66', 'E126'];
const C21 = ['E176', 'E177'];

const tally = new Map<string, { pass: number; total: number }>(GENERATOR_ASSERTION_TYPES.map((t) => [t, { pass: 0, total: 0 }]));
const ran = new Set<string>();
const checker = createChecker(loadSchemas());

describe('generator on eval set v1.2 scenarios (request + candidate-set fixture)', { skip: EVALS_SKIP }, () => {
  for (const s of runnable) {
    it(`${s.id}: ${relevant(s).length} generator assertion(s), schema-valid output`, () => {
      const candidateSet = readEval(s.fixtures?.candidate_set as string) as CandidateSet;
      const { optionSets } = generateOptionSets({ request: s.request, candidateSet, optionSetsId: `os_${s.id}`, priceVariant: s.fixtures?.price_variant });
      const errors = checker.check('OptionSets.v1.json', optionSets);
      assert.equal(errors.length, 0, formatErrors(errors));
      const failures: string[] = [];
      for (const a of relevant(s)) {
        const verdict = checkAssertion(optionSets, a);
        const t = tally.get(a.type) as { pass: number; total: number };
        t.total++;
        if (verdict.pass) t.pass++;
        else failures.push(`${a.type}: ${verdict.message}`);
      }
      ran.add(s.id);
      assert.deepEqual(failures, []);
    });
  }

  for (const s of noticeOnly) {
    it(`${s.id}: NOTICE_ONLY, so the generator refuses to plan it`, () => {
      const fixture = s.fixtures?.candidate_set ?? s.fixtures?.country_config;
      assert.ok(fixture !== undefined, `${s.id} has no fixture`);
      assert.throws(() => generateOptionSets({ request: s.request, candidateSet: readEval(fixture) as CandidateSet, optionSetsId: `os_${s.id}` }), GeneratorInputError);
    });
  }

  it('counts n/n per assertion type and covers the C-19 and C-21 scenarios', () => {
    const lines = [...tally].map(([type, t]) => `${type} ${t.pass}/${t.total}`);
    console.log(`generator scenario assertions: ${lines.join(', ')} (${ran.size} scenarios run; not run offline: ${withActions.length} with action steps [${withActions.map((s) => s.id).join(', ')}], ${frozen.length} with frozen option sets, ${noticeOnly.length} NOTICE_ONLY)`);
    for (const [type, t] of tally) assert.equal(t.pass, t.total, type);
    for (const id of [...C19, ...C21]) {
      assert.ok(ran.has(id), `${id} was not run`);
      assert.ok(relevant(scenarios.find((s) => s.id === id) as Scenario).length > 0, `${id} has no generator assertion`);
    }
    assert.ok(ran.size > 100, `only ${ran.size} scenarios ran`);
  });
});
