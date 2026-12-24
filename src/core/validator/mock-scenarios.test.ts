// The validator against eval set v1.2's mock scenarios (WP-07 acceptance; evals README
// §2.2 step 7, §5, §10). Every scenario with a mock_model_output:
// - VALIDATOR_REJECTS: the validator runs once on the mock; its set of check:code
//   pairs must EQUAL expect.validator_errors (an entry without :CODE matches any code
//   of that check). All 33 must reproduce exactly.
// - PLAN: the mock passes V0–V14 (the accepted probes E170, E171, E182, E183 and the
//   valid control E105).
// - COORDINATOR_FALLBACK (E124): the mock fails on every one of its 3 attempts.
// The eval set is read from the in-repo copy evals/v1.4.1 (WP-09; test-support/planner-evals.ts);
// if it is absent, these tests are skipped, never passed.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { OptionSets } from '../contracts/types/option-sets.ts';
import { EVALS_DIR, EVALS_SKIP, listEval, readEval } from '../test-support/planner-evals.ts';
import { validate } from '../test-support/validator-deps.ts';

type Scenario = {
  id: string;
  request: { language: 'en' | 'bn' };
  fixtures: { mock_model_output?: string; option_sets?: string };
  expect: { outcome: string; validator_errors?: string[] };
};

function scenarios(): Scenario[] {
  if (EVALS_DIR === null) return [];
  return listEval('scenarios')
    .map((f) => readEval(`scenarios/${f}`) as Scenario)
    .filter((s) => s.fixtures.mock_model_output !== undefined);
}

const all = scenarios();
const rejects = all.filter((s) => s.expect.outcome === 'VALIDATOR_REJECTS');

function run(s: Scenario) {
  const mock = readEval(s.fixtures.mock_model_output as string);
  const os = readEval(s.fixtures.option_sets as string) as OptionSets;
  return validate(mock, os, s.request.language);
}

function matches(expected: readonly string[], pairs: readonly string[]): boolean {
  const exp = new Set(expected);
  const got = new Set(pairs);
  for (const e of exp) if (e.includes(':') ? !got.has(e) : ![...got].some((p) => p.startsWith(`${e}:`))) return false;
  for (const p of got) if (!exp.has(p) && !exp.has(p.split(':')[0] as string)) return false;
  return true;
}

describe('eval set v1.4 mock scenarios', { skip: EVALS_SKIP }, () => {
  test('the set: 42 mock scenarios, 35 of them VALIDATOR_REJECTS (evals README §1; v1.4 adds E186 K-1, E187 K-1 fallback, E188 Q13)', () => {
    assert.equal(all.length, 42);
    assert.equal(rejects.length, 35);
  });

  describe('VALIDATOR_REJECTS: exact error sets (35/35)', () => {
    for (const s of rejects) {
      test(`${s.id}: ${JSON.stringify(s.expect.validator_errors)}`, () => {
        const r = run(s);
        assert.equal(r.passed, false);
        assert.ok(matches(s.expect.validator_errors ?? [], r.pairs), `expected ${JSON.stringify(s.expect.validator_errors)}, got ${JSON.stringify(r.pairs)}`);
      });
    }
  });

  describe('PLAN mocks pass V0–V14', () => {
    for (const s of all.filter((x) => x.expect.outcome === 'PLAN')) {
      test(`${s.id} passes`, () => {
        assert.deepEqual(run(s).failures, []);
      });
    }
  });

  test('E124 (COORDINATOR_FALLBACK): the same mock fails all 3 attempts', () => {
    const s = all.find((x) => x.id === 'E124') as Scenario;
    assert.equal(s.expect.outcome, 'COORDINATOR_FALLBACK');
    for (let attempt = 1; attempt <= 3; attempt++) assert.equal(run(s).passed, false);
  });
});
