// WP-05 definition of done: the generator builds OptionSets.E01 exactly from PlanRequest.E01
// and CandidateSet.E01, and its output passes the WP-02 checker against OptionSets.v1.
//
// Run-specific fields: none of OptionSets.v1's fields is a timestamp. option_sets_id is
// the run's ID, minted by the caller and passed in; request_hash and candidate_set_id
// come from the candidate set. So the comparison is a full deep-equal with nothing ignored.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CandidateSet } from '../contracts/types/candidate-set.ts';
import type { OptionSets } from '../contracts/types/option-sets.ts';
import type { PlanRequest } from '../contracts/types/plan-request.ts';
import { createChecker, formatErrors } from '../contracts/checker.ts';
import { costOption } from '../cost/cost.ts';
import { loadSchemas, readContract } from '../test-support/contracts.ts';
import { EVALS_SKIP, readEval } from '../test-support/planner-evals.ts';
import { generateOptionSets } from './generate.ts';

const request = readContract('examples/PlanRequest.E01.json') as PlanRequest;
const candidateSet = readContract('examples/CandidateSet.E01.json') as CandidateSet;
const expected = readContract('examples/OptionSets.E01.json') as OptionSets;
const result = generateOptionSets({ request, candidateSet, optionSetsId: expected.option_sets_id });
const got = result.optionSets;

describe('OptionSets.E01 (WP-05 definition of done)', () => {
  it('deep-equals the contract example, every field', () => {
    assert.deepEqual(got, expected);
    console.log(`E01 generator: OptionSets deep-equal (${got.option_sets.length} options, ${got.option_sets.reduce((n, o) => n + o.items.length, 0)} items, ${got.placeholders.length} placeholders; fields ignored: none)`);
  });

  it('matches part by part (diagnostics when the whole differs)', () => {
    for (const key of Object.keys(expected) as (keyof OptionSets)[]) {
      if (key !== 'option_sets') assert.deepEqual(got[key], expected[key], key);
    }
    expected.option_sets.forEach((want, i) => {
      const option = got.option_sets[i];
      assert.ok(option !== undefined, want.option_set_id);
      for (const key of Object.keys(want) as (keyof typeof want)[]) assert.deepEqual(option[key], want[key], `${want.option_set_id}.${key}`);
    });
  });

  it('passes the WP-02 checker against OptionSets.v1', () => {
    const errors = createChecker(loadSchemas()).check('OptionSets.v1.json', got);
    assert.equal(errors.length, 0, formatErrors(errors));
  });

  it('takes provisional totals from the WP-04 cost engine on the rank-1 picks', () => {
    got.option_sets.forEach((option, i) => {
      const cost = costOption({ option, candidateSet, planCurrency: 'USD', displayCurrency: 'BDT', computedAt: '2027-07-01T04:31:00Z' });
      assert.deepEqual(option.provisional_totals, cost.provisional_totals);
      assert.deepEqual(result.costs[i]?.provisional_totals, cost.provisional_totals);
    });
  });

  it('runs D1-D20 on every option with no BLOCK, as worked example §9 says', () => {
    for (const run of result.rules) {
      assert.deepEqual(run.blocked, []);
      const flagged = run.results.filter((r) => r.outcome === 'FLAG').map((r) => r.rule);
      assert.deepEqual(flagged, ['D3', 'D6', 'D13']);
    }
    assert.deepEqual(result.labels, { skipped: [], unplacedPreferred: [] });
  });

  it('reproduces the frozen eval fixture os_ccu_tkr_bd_base_v3 except its generator version (eval set v1.4: the Q13 allow-list; contracts §0)', { skip: EVALS_SKIP }, () => {
    const frozen = readEval('fixtures/os_ccu_tkr_bd_base_v3.json') as OptionSets;
    const fromFixture = generateOptionSets({ request, candidateSet: readEval('fixtures/cs_ccu_tkr_bd_base.json') as CandidateSet, optionSetsId: frozen.option_sets_id }).optionSets;
    assert.equal(frozen.generator_version, 'optgen-1.5.0', 'frozen with optgen-1.5.0; optgen-1.5.1 (L-5) changes nothing in it');
    assert.deepEqual(frozen.missing_info_fields.allowed, ['hospital_choice', 'budget', 'stay_preferences']);
    assert.deepEqual({ ...fromFixture, generator_version: 'optgen-1.5.0' }, frozen);
  });
});
