import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { workflowProblems } from './workflow-policy.ts';

// A workflow that keeps the policy, with the same shape as .github/workflows/check.yml.
const SHA_A = 'a'.repeat(40);
const SHA_B = 'b'.repeat(40);
const GOOD = `name: check
on:
  push:
    branches: ['**']
  pull_request:
permissions:
  contents: read
concurrency:
  group: check-\${{ github.ref }}
  cancel-in-progress: \${{ github.ref != 'refs/heads/main' }}
jobs:
  gate:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    steps:
      - uses: actions/checkout@${SHA_A} # v7.0.1
        with:
          fetch-depth: 0
          persist-credentials: false
      - uses: actions/setup-node@${SHA_B} # v7.2.0
        with:
          node-version-file: app/.nvmrc
      - run: node app/scripts/check-trailers.ts
      - if: success() || failure()
        run: node app/scripts/scan-commits.ts
      - if: success() || failure()
        run: sh app/scripts/check.sh
`;

/** GOOD with one change; fails the test if `from` isn't in GOOD. */
function variant(from: string, to: string): string {
  assert.ok(GOOD.includes(from), `fixture has no ${JSON.stringify(from)}`);
  return GOOD.replace(from, to);
}

describe('workflowProblems', () => {
  test('a workflow that keeps the policy has no problems', () => {
    assert.deepEqual(workflowProblems(GOOD), []);
  });

  const cases: [string, string, string, RegExp][] = [
    ['no push trigger', "  push:\n    branches: ['**']\n", '', /no push trigger/],
    ['push on one branch only', "branches: ['**']", "branches: ['main']", /every branch/],
    ['no pull_request trigger', '  pull_request:\n', '', /no pull_request trigger/],
    ['pull_request_target', '  pull_request:\n', '  pull_request_target:\n', /pull_request_target/],
    ['write permission at the top', 'contents: read', 'contents: write', /exactly "contents: read"|write permission/],
    ['job-level permissions', '    runs-on: ubuntu-latest\n', '    runs-on: ubuntu-latest\n    permissions:\n      contents: read\n', /set once, at the top/],
    ['a stored credential', 'node-version-file: app/.nvmrc', 'node-version-file: ${{ secrets.X }}', /stored credential/],
    ['environment values', '      - run: node app/scripts/check-trailers.ts\n', '      - run: node app/scripts/check-trailers.ts\n        env:\n          X: y\n', /env: is not allowed/],
    ['an action pinned to a tag', `actions/checkout@${SHA_A}`, 'actions/checkout@v7', /not pinned to a 40-character commit SHA/],
    ['a third-party action', `actions/setup-node@${SHA_B}`, `someone/setup-node@${SHA_B}`, /not one of actions\/checkout, actions\/setup-node/],
    ['a pin without its version comment', `actions/setup-node@${SHA_B} # v7.2.0`, `actions/setup-node@${SHA_B}`, /version in a comment/],
    ['no gate step', 'run: sh app/scripts/check.sh', 'run: echo skipped', /no step runs "sh app\/scripts\/check\.sh"/],
    ['no trailer step', 'run: node app/scripts/check-trailers.ts', 'run: echo skipped', /no step runs "node app\/scripts\/check-trailers\.ts"/],
    ['no commit secret scan (T-055 S-5)', 'run: node app/scripts/scan-commits.ts', 'run: echo skipped', /no step runs "node app\/scripts\/scan-commits\.ts"/],
    ['an expression in a run step', 'run: sh app/scripts/check.sh', 'run: sh app/scripts/check.sh ${{ github.head_ref }}', /no expressions in run steps/],
    ['a multi-line run step', '      - run: node app/scripts/check-trailers.ts\n', '      - run: |\n          node app/scripts/check-trailers.ts\n', /single commands/],
    ['stored git credentials', 'persist-credentials: false', 'persist-credentials: true', /persist-credentials: false is missing/],
    ['a shallow checkout', 'fetch-depth: 0', 'fetch-depth: 1', /fetch-depth: 0 is missing/],
    ['Node not from .nvmrc', 'node-version-file: app/.nvmrc', 'node-version: 22', /node-version-file: app\/\.nvmrc is missing/],
    ['no timeout', '    timeout-minutes: 20\n', '', /timeout-minutes/],
    ['a self-hosted runner', 'runs-on: ubuntu-latest', 'runs-on: self-hosted', /GitHub-hosted Ubuntu runner/],
    ['no concurrency', "concurrency:\n  group: check-${{ github.ref }}\n  cancel-in-progress: ${{ github.ref != 'refs/heads/main' }}\n", '', /concurrency needs/],
    ['a second job', 'jobs:\n', 'jobs:\n  deploy:\n    runs-on: ubuntu-latest\n', /expected one job, found 2/],
  ];
  for (const [name, from, to, why] of cases) {
    test(`flags ${name}`, () => {
      const problems = workflowProblems(variant(from, to));
      assert.ok(problems.some((p) => why.test(p)), problems.join('\n') || '(no problems)');
    });
  }

  test('comments are not code: a comment may name pull_request_target and contain a #', () => {
    assert.deepEqual(workflowProblems(`# never pull_request_target\n${GOOD}`), []);
  });
});
