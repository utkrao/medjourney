// scripts/scan-secrets.ts (T-048): the --dir root rule, git's location variables and the
// command line. The modes against real repositories, in both layouts and through the
// hooks, are in hooks-whole-folder.test.ts and hooks-app-only.test.ts.

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test, type TestContext } from 'node:test';
import { EXPORT_SKIP_DIRS, repoRoot, walkFiles } from './lib/repo.ts';
import { dirRoot, GIT_LOCATION_VARS, main, scan, withoutGitLocation } from './scan-secrets.ts';

const base = mkdtempSync(join(tmpdir(), 'mj-scan-'));
after(() => rmSync(base, { recursive: true, force: true }));

function capture(t: TestContext): string[] {
  const lines: string[] = [];
  t.mock.method(console, 'log', (...a: unknown[]) => lines.push(a.join(' ')));
  t.mock.method(console, 'error', (...a: unknown[]) => lines.push(a.join(' ')));
  return lines;
}

test('--dir <path> must hold this app/ folder, so the scan never covers less than app/', () => {
  const app = realpathSync(repoRoot);
  assert.equal(dirRoot(repoRoot), app);
  assert.equal(dirRoot(dirname(repoRoot)), dirname(app));
  assert.equal(dirRoot(join(repoRoot, 'scripts')), null);
  assert.equal(dirRoot(base), null);
  assert.equal(dirRoot(join(base, 'missing')), null);
  assert.equal(dirRoot(join(repoRoot, 'package.json')), null, 'a file is not a folder');
});

test('--dir with a folder that does not hold app/ is blocked; a bad command line is a usage error', (t) => {
  const lines = capture(t);
  assert.equal(main(['--dir', join(repoRoot, 'scripts')]), 1);
  assert.match(lines.join('\n'), /BLOCKED: --dir .*scripts: not a folder that holds /);
  assert.equal(main(['--tree', 'extra']), 2);
  assert.equal(main(['--staged-paths', 'extra']), 2);
  assert.equal(main(['--dir', 'a', 'b']), 2);
  assert.equal(main([]), 2);
});

test('git location variables are removed for --tree; everything else is kept', () => {
  const env = { PATH: '/usr/bin', GIT_CONFIG_GLOBAL: '/dev/null', ...Object.fromEntries(GIT_LOCATION_VARS.map((n) => [n, 'x'])) };
  assert.deepEqual(withoutGitLocation(env), { PATH: '/usr/bin', GIT_CONFIG_GLOBAL: '/dev/null' });
  assert.deepEqual([...GIT_LOCATION_VARS].sort(), [
    'GIT_ALTERNATE_OBJECT_DIRECTORIES',
    'GIT_COMMON_DIR',
    'GIT_DIR',
    'GIT_INDEX_FILE',
    'GIT_OBJECT_DIRECTORY',
    'GIT_PREFIX',
    'GIT_WORK_TREE',
  ]);
});

test('an index export is walked without the SKIP_DIRS exceptions: force-added build output is read', () => {
  const exp = join(base, 'export');
  for (const rel of ['app/dist/bundle.js', 'app/coverage/x.txt', 'ops/notes.md']) {
    mkdirSync(dirname(join(exp, rel)), { recursive: true });
    writeFileSync(join(exp, rel), 'synthetic\n');
  }
  assert.deepEqual(walkFiles(exp, '', EXPORT_SKIP_DIRS), ['app/coverage/x.txt', 'app/dist/bundle.js', 'ops/notes.md']);
  assert.deepEqual(walkFiles(exp), ['ops/notes.md'], 'the default walk still skips installs and build output');
  writeFileSync(join(exp, 'app/dist/bundle.js'), `const k = "${['gh', 'p_', '0'.repeat(36)].join('')}";\n`);
  assert.deepEqual(scan(exp, walkFiles(exp, '', EXPORT_SKIP_DIRS), true), ['app/dist/bundle.js:1: possible GitHub token (ghp_…, github_pat_…)']);
});
