// WP-03 definition of done: every vector in contracts/v1.5.4/rules/rule-test-vectors.json
// passes, one test per vector, named by its ID. The vectors are read from the frozen
// contracts copy through WP-02's loader, never re-typed here (C-24: 76 vectors; contracts v1.4: 85; v1.5: 90).

import assert from 'node:assert/strict';
import { after, describe, test } from 'node:test';
import type { RuleTestVectors } from '../contracts/types/rule-test-vectors.ts';
import { readContract } from '../test-support/contracts.ts';
import { RULES } from './rules.ts';
import type { RuleFacts, RuleId } from './types.ts';

const file = readContract('rules/rule-test-vectors.json') as RuleTestVectors;
const EXPECTED_VECTOR_COUNT = 90; // C-24: v1.3 adds D11-F2 and D14-F5 to v1.2's 74; v1.4 adds 9 (A-3, A-4); v1.5 adds 5 (PC-10)

let passed = 0;

describe(`rule vectors (${file.rules_version}, contracts v1.5)`, () => {
  test(`the contracts copy holds ${EXPECTED_VECTOR_COUNT} vectors, every rule has a PASS-kind and a FAIL-kind vector`, () => {
    assert.equal(file.vectors.length, EXPECTED_VECTOR_COUNT);
    const ids = new Set(file.vectors.map((v) => v.id));
    assert.equal(ids.size, file.vectors.length, 'vector IDs are unique');
    for (const rule of Object.keys(RULES)) {
      const kinds = new Set(file.vectors.filter((v) => v.rule === rule).map((v) => v.kind));
      assert.deepEqual([...kinds].sort(), ['FAIL', 'PASS'], rule);
    }
  });

  for (const vector of file.vectors) {
    test(vector.id, () => {
      const rule = vector.rule as RuleId;
      const fn = RULES[rule] as (facts: RuleFacts[RuleId], context: 'AI_DRAFT' | 'USER_EDIT', config: RuleTestVectors['config_defaults']) => unknown;
      const actual = fn(vector.input as RuleFacts[RuleId], vector.context ?? 'AI_DRAFT', file.config_defaults);
      assert.deepEqual(actual, vector.expect, `${vector.id}: ${vector.title}`);
      // PASS kind = PASS or NOT_APPLICABLE; FAIL kind = FLAG, WARN or BLOCK.
      const fired = !['PASS', 'NOT_APPLICABLE'].includes(vector.expect.outcome);
      assert.equal(fired, vector.kind === 'FAIL', `${vector.id}: kind ${vector.kind}`);
      passed += 1;
    });
  }

  after(() => {
    console.log(`rule vectors: ${passed}/${file.vectors.length} passed (${file.rules_version})`);
  });
});
