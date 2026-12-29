// Commit hooks when app/ is the repository root (an app/-only clone; T-048): the same cases
// as the whole-folder layout, through scripts/hooks. Cases: test-support/hook-suite.ts.
// Also the isolation the hook tests rely on (test-support/hook-repo.ts).

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isolatedEnv, realSnapshotScanLine, stubCheck } from './test-support/hook-repo.ts';
import { hookSuite } from './test-support/hook-suite.ts';

hookSuite('app-only');

test('isolatedEnv: no inherited GIT_*, MJ_* or NODE_TEST_CONTEXT; no global or system git config', () => {
  const inherited = {
    PATH: '/usr/bin',
    GIT_DIR: '/x/.git/worktrees/w',
    GIT_INDEX_FILE: '.git/index',
    GIT_CONFIG_PARAMETERS: "'core.hooksPath'='app/scripts/hooks'",
    GIT_CONFIG_COUNT: '1',
    GIT_CONFIG_KEY_0: 'core.hooksPath',
    GIT_CONFIG_VALUE_0: 'app/scripts/hooks',
    GIT_CONFIG_SYSTEM: '/x/system.gitconfig',
    GIT_AUTHOR_NAME: 'x',
    MJ_CHECK_SNAPSHOT: '1',
    MJ_SNAPSHOT_TOP: '/x/.git/mj-precommit.y',
    NODE_TEST_CONTEXT: 'child-v8',
  };
  assert.deepEqual(isolatedEnv('/tmp/h', inherited), {
    PATH: '/usr/bin',
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
    HOME: '/tmp/h',
    XDG_CONFIG_HOME: '/tmp/h/.config',
  });
});

test('the stub gate runs the real check.sh snapshot secret-scan line and never the test suite', () => {
  const line = realSnapshotScanLine();
  assert.match(line, /node scripts\/scan-secrets\.ts --dir \$\{MJ_SNAPSHOT_TOP:\+"\$MJ_SNAPSHOT_TOP"\}$/);
  const stub = stubCheck();
  assert.ok(stub.includes(`\n${line}\n`));
  assert.doesNotMatch(stub, /run-tests|evals\/run/);
});
