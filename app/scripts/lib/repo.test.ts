import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { CODE_ROOTS, isTestCode, isUnder, repoRoot, SKIP_DIRS, walkFiles, walkParent } from './repo.ts';
import { findUp } from './manifest.ts';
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

test('walkParent (T-055 S-7): in the snapshot the walk stops at MJ_SNAPSHOT_TOP; elsewhere it is dirname', () => {
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'mj-walkparent-')));
  try {
    // <base>/Sprint-1/planner sits above the "export" <base>/snap; the export holds Sprint-2/api.
    for (const rel of ['Sprint-1/planner', 'snap/app/scripts', 'snap/Sprint-2/api']) mkdirSync(join(base, rel), { recursive: true });
    const start = join(base, 'snap', 'app');
    const has = (rel: string) => (dir: string) => existsSync(join(dir, rel));
    const snapshot = { MJ_CHECK_SNAPSHOT: '1', MJ_SNAPSHOT_TOP: join(base, 'snap') };
    assert.equal(findUp(start, has('Sprint-1/planner'), walkParent(snapshot)), null, 'not staged: not found');
    assert.equal(findUp(start, has('Sprint-2/api'), walkParent(snapshot)), join(base, 'snap'), 'staged: found in the export');
    assert.equal(findUp(start, has('Sprint-1/planner'), walkParent({})), base, 'outside the snapshot: the plain walk');
    assert.equal(findUp(start, has('Sprint-1/planner'), walkParent({ MJ_CHECK_SNAPSHOT: '1' })), base, 'no MJ_SNAPSHOT_TOP (manual C-23 use): unchanged');
    assert.equal(findUp(start, has('Sprint-1/planner'), walkParent({ MJ_SNAPSHOT_TOP: join(base, 'snap') })), base, 'MJ_SNAPSHOT_TOP alone does nothing');
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('isTestCode and isUnder', () => {
  assert.equal(isTestCode('src/core/money/money.test.ts'), true);
  assert.equal(isTestCode('src/core/contracts/test-support/load.ts'), true);
  assert.equal(isTestCode('src/core/money/money.ts'), false);
  assert.equal(isUnder('src/core/x.ts', ['src']), true);
  assert.equal(isUnder('srcx/a.ts', ['src']), false);
  assert.equal(isUnder('tests/e2e/a.ts', ['tests/e2e']), true);
});
