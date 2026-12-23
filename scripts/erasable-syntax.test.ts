// Erasable-syntax check (WP-01; 05-build-plan.md §3). There is no type-checker
// until WP-12, so every .ts module is imported here at least once: Node's type
// stripping rejects enums, namespaces with values, parameter properties and other
// non-erasable syntax at import time (ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX).
//
// Rule this relies on: modules are import-safe. A CLI runs its main only under
// `if (import.meta.main)`.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { CODE_ROOTS, isUnder, RESERVED_TS_DIRS, repoRoot, walkFiles } from './lib/repo.ts';

const tsLike = walkFiles(repoRoot).filter((p) => /\.(?:ts|mts|cts|tsx)$/.test(p));

test('TypeScript lives in .ts files under the code roots, so the test run sees it', () => {
  const misplaced = tsLike.filter(
    (p) => !isUnder(p, RESERVED_TS_DIRS) && (!p.endsWith('.ts') || !isUnder(p, CODE_ROOTS)),
  );
  assert.deepEqual(misplaced, [], `move these under ${CODE_ROOTS.join(', ')} as .ts files`);
});

test('every .ts module loads under type stripping (erasable syntax only)', async (t) => {
  const modules = tsLike.filter((p) => p.endsWith('.ts') && !p.endsWith('.test.ts') && isUnder(p, CODE_ROOTS));
  assert.ok(modules.length > 0);
  for (const rel of modules) {
    await t.test(rel, async () => {
      await import(pathToFileURL(join(repoRoot, rel)).href);
    });
  }
});
