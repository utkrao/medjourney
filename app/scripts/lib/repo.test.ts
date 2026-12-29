import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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

test('a linked worktree\'s .git file is skipped like the .git folder (T-022)', () => {
  const base = mkdtempSync(join(tmpdir(), 'mj-walk-'));
  try {
    writeFileSync(join(base, '.git'), 'gitdir: /elsewhere/.git/worktrees/x\n');
    writeFileSync(join(base, 'a.txt'), 'a');
    mkdirSync(join(base, 'node_modules'));
    writeFileSync(join(base, 'node_modules', 'b.txt'), 'b');
    assert.deepEqual(walkFiles(base), ['a.txt']);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('whole-folder layout (T-048): a walk from the top never enters <root>/.worktrees/<task>', () => {
  const base = mkdtempSync(join(tmpdir(), 'mj-walk-'));
  try {
    for (const rel of ['app/src/a.ts', '.worktrees/T-1/app/src/b.ts', 'app/.worktrees/T-2/app/src/c.ts']) {
      mkdirSync(join(base, rel, '..'), { recursive: true });
      writeFileSync(join(base, rel), 'export {};\n');
    }
    writeFileSync(join(base, '.worktrees', 'T-1', '.git'), 'gitdir: /elsewhere/.git/worktrees/T-1\n');
    assert.deepEqual(walkFiles(base), ['app/src/a.ts']);
  } finally {
    rmSync(base, { recursive: true, force: true });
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
