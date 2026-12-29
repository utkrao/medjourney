// The CI workflow (T-049; F-36(2), C-52): .github/workflows/check.yml at the top of the whole-folder
// repository keeps the policy in scripts/lib/workflow-policy.ts. It must exist there; in a clone of
// app/ on its own there is no workflow above app/, and the test warns and skips.

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { WORKFLOW_PATH, workflowProblems } from './lib/workflow-policy.ts';
import { aboveApp, skipOutsideApp } from './test-support/layout.ts';

if (skipOutsideApp !== false) console.log(`WARN: ${WORKFLOW_PATH} not checked: ${skipOutsideApp}`);

test(`${WORKFLOW_PATH} exists above app/ and keeps the CI policy`, { skip: skipOutsideApp }, () => {
  const path = join(aboveApp, WORKFLOW_PATH);
  assert.ok(existsSync(path), `${WORKFLOW_PATH} is missing: every push and pull request must run the gate (F-36(2))`);
  assert.deepEqual(workflowProblems(readFileSync(path, 'utf8')), []);
});
