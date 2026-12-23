import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CODE_ROOTS, isTestCode, isUnder, repoRoot, SKIP_DIRS, walkFiles } from './repo.ts';
import { testArgs } from '../run-tests.ts';

test('the walk finds repo files and never enters skipped folders', () => {
  const files = walkFiles(repoRoot);
  assert.ok(files.includes('package.json'));
  assert.ok(files.includes('scripts/lib/repo.ts'));
  for (const f of files) {
    const top = f.split('/');
    assert.ok(!top.some((seg) => SKIP_DIRS.has(seg)), f);
  }
});

test('the test run uses one glob per code root and never .worktrees', () => {
  const args = testArgs(['--test-reporter=dot']);
  assert.deepEqual(args, ['--test', '--test-reporter=dot', ...CODE_ROOTS.map((r) => `${r}/**/*.test.ts`)]);
  assert.ok(!args.some((a) => a.includes('.worktrees')));
  assert.ok(SKIP_DIRS.has('.worktrees'));
});

test('isTestCode and isUnder', () => {
  assert.equal(isTestCode('src/core/money/money.test.ts'), true);
  assert.equal(isTestCode('src/core/contracts/test-support/load.ts'), true);
  assert.equal(isTestCode('src/core/money/money.ts'), false);
  assert.equal(isUnder('src/core/x.ts', ['src']), true);
  assert.equal(isUnder('srcx/a.ts', ['src']), false);
  assert.equal(isUnder('tests/e2e/a.ts', ['tests/e2e']), true);
});
