// The real scripts/check.sh keeps the gate policy (T-055 S-3): every step runs in every mode, and
// only the secret scan differs between the pre-commit snapshot and the working tree. The hook tests
// use a stub check.sh, so this is the test that would notice a real check.sh skipping a step.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { gateProblems } from './lib/gate-policy.ts';
import { repoRoot } from './lib/repo.ts';

test('scripts/check.sh runs every step in every mode (only the secret scan depends on the snapshot)', () => {
  assert.deepEqual(gateProblems(readFileSync(join(repoRoot, 'scripts', 'check.sh'), 'utf8')), []);
});
