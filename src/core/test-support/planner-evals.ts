// Test support (WP-06/07, repointed in WP-09 and T-032a): reads the frozen planner eval set (EVALS_SPEC) for the
// tests that check code against its scenarios (generator, rules, cost, validator mocks,
// pipeline sweep). Test code may do I/O.
//
// The eval set is the in-repo frozen copy `evals/v1.4.1/` (WP-09; MANIFEST.json, checked
// against Sprint-1/planner/evals by `node scripts/check-manifest.ts --evals`). It is found
// by walking up from this file to the first folder that holds `evals/v1.4.1/MANIFEST.json`.
// The walk stops at the repository root (the first folder with a package.json), so no
// test reads an eval file outside `app/`: from a worktree or the pre-commit snapshot it
// finds that tree's own copy. If the copy is missing the tests are SKIPPED with a reason,
// never passed, and the manifest step of check.sh fails.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';

const EVALS_REL = join('evals', 'v1.4.1');

const isFile = (p: string): boolean => {
  try {
    return statSync(p).isFile();
  } catch {
    return false;
  }
};

/** The in-repo eval-set copy at or above `start`, never above the repository root; null when absent. */
export function findEvalsDir(start: string): string | null {
  let dir = start;
  for (;;) {
    if (isFile(join(dir, EVALS_REL, 'MANIFEST.json'))) return join(dir, EVALS_REL);
    if (isFile(join(dir, 'package.json'))) return null; // the repository root: never walk out of app/
    const up = dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}

/** Absolute path of evals/v1.4.1 in this repository (or snapshot), or null when the copy is missing. */
export const EVALS_DIR: string | null = findEvalsDir(import.meta.dirname);

/** Parsed JSON of a file in the eval set, e.g. readEval('scenarios/E106.json'). Throws if the copy was not found. */
export function readEval(rel: string): unknown {
  if (EVALS_DIR === null) throw new Error(`${EVALS_REL} not found in this repository`);
  return JSON.parse(readFileSync(join(EVALS_DIR, rel), 'utf8'));
}

/** Sorted JSON file names in a folder of the eval set, e.g. listEval('scenarios'). Throws if the copy was not found. */
export function listEval(folder: string): string[] {
  if (EVALS_DIR === null) throw new Error(`${EVALS_REL} not found in this repository`);
  return readdirSync(join(EVALS_DIR, folder)).filter((f) => f.endsWith('.json')).sort();
}

/** The skip reason for tests that need the eval set, or false when it is present. */
export const EVALS_SKIP: string | false = EVALS_DIR === null ? `${EVALS_REL} (the in-repo eval-set copy) not found: eval-scenario tests skipped; check.sh's eval-set manifest step fails` : false;
