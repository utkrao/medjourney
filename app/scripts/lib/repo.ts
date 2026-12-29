// Repository layout facts shared by the gate scripts (WP-01).
// Every walk of a working folder and the test run use these lists, so `.worktrees/` is never
// scanned. The pre-commit hook's index export holds staged files only (EXPORT_SKIP_DIRS).

import { readdirSync } from 'node:fs';
import { join } from 'node:path';

/** Folders that hold code and tests. `node --test` gets one glob per root. */
export const CODE_ROOTS = ['src', 'scripts', 'evals', 'db', 'fixtures'] as const;

/** Folders that are never walked: VCS data, installs, worktrees, build and coverage output. */
export const SKIP_DIRS: ReadonlySet<string> = new Set([
  '.git',
  'node_modules',
  '.worktrees',
  'coverage',
  'dist',
  '.next',
]);

/**
 * Reserved for Playwright (WP-18). Its `.ts` files need packages, so the
 * erasable-syntax import check skips this folder until WP-18 brings its packages.
 */
export const RESERVED_TS_DIRS = ['tests/e2e'] as const;

/** Absolute path of the repository root (or of the pre-commit snapshot root). */
export const repoRoot: string = join(import.meta.dirname, '..', '..');

/** True if `rel` (POSIX, repo-relative) is inside one of `dirs`. */
export function isUnder(rel: string, dirs: readonly string[]): boolean {
  return dirs.some((d) => rel === d || rel.startsWith(d + '/'));
}

/** Test code: `*.test.ts` files and anything in a `test-support/` folder. */
export function isTestCode(rel: string): boolean {
  return rel.endsWith('.test.ts') || rel.split('/').includes('test-support');
}

/**
 * Only `.git` is skipped in the pre-commit hook's index export (T-048): every other file
 * there is staged content, including anything force-added under an ignored folder name.
 */
export const EXPORT_SKIP_DIRS: ReadonlySet<string> = new Set(['.git']);

/**
 * Every file below `base` as sorted, repo-relative POSIX paths.
 * Skips `skip` names (SKIP_DIRS by default), whether folder or file (in a linked worktree
 * `.git` is a file pointing at the main repository), and does not follow symbolic links.
 */
export function walkFiles(base: string, sub = '', skip: ReadonlySet<string> = SKIP_DIRS): string[] {
  const out: string[] = [];
  const entries = readdirSync(join(base, sub), { withFileTypes: true });
  entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    const rel = sub === '' ? entry.name : `${sub}/${entry.name}`;
    if (entry.isSymbolicLink() || skip.has(entry.name)) continue;
    if (entry.isDirectory()) {
      out.push(...walkFiles(base, rel, skip));
    } else if (entry.isFile()) {
      out.push(rel);
    }
  }
  return out;
}
