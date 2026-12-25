// Test runner (WP-01): `node --test` with one explicit glob per code root, so
// `.worktrees/` (parallel builders) and anything outside the roots is never run.
//   node scripts/run-tests.ts [node --test options, e.g. --experimental-test-coverage]

import { spawnSync } from 'node:child_process';
import { CODE_ROOTS, repoRoot } from './lib/repo.ts';

/** Arguments for `node`: options first, then one glob per code root. */
export function testArgs(options: readonly string[]): string[] {
  return ['--test', ...options, ...CODE_ROOTS.map((root) => `${root}/**/*.test.ts`)];
}

if (import.meta.main) {
  const result = spawnSync(process.execPath, testArgs(process.argv.slice(2)), { cwd: repoRoot, stdio: 'inherit' });
  process.exitCode = result.status ?? 1;
}
