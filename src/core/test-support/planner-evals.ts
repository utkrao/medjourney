// Test support (WP-06/07): reads the planner eval set (Sprint-1/planner/evals, eval set
// v1.2) for the validator's mock-scenario tests. Test code may do I/O.
//
// The eval set is not part of the frozen contracts copy: WP-09 copies it into app/evals
// with its own fixture hashes. Until then these tests find it by walking up from this
// file, the way scripts/check-manifest.ts finds Sprint-1/planner (the walk also works
// from app/.worktrees/<task> and from the pre-commit snapshot inside app/.git). If it is
// not found, the tests that need it are SKIPPED with a reason, never passed.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';

const EVALS_REL = join('Sprint-1', 'planner', 'evals');

function findEvalsDir(start: string): string | null {
  let dir = start;
  for (;;) {
    try {
      if (statSync(join(dir, EVALS_REL, 'scenarios')).isDirectory()) return join(dir, EVALS_REL);
    } catch {
      // keep walking up
    }
    const up = dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}

/** Absolute path of Sprint-1/planner/evals, or null when it is not above this repository. */
export const EVALS_DIR: string | null = findEvalsDir(import.meta.dirname);

/** Parsed JSON of a file in the eval set, e.g. readEval('scenarios/E106.json'). Throws if the eval set was not found. */
export function readEval(rel: string): unknown {
  if (EVALS_DIR === null) throw new Error(`${EVALS_REL} not found above ${import.meta.dirname}`);
  return JSON.parse(readFileSync(join(EVALS_DIR, rel), 'utf8'));
}

/** Sorted JSON file names in a folder of the eval set, e.g. listEval('scenarios'). Throws if the eval set was not found. */
export function listEval(folder: string): string[] {
  if (EVALS_DIR === null) throw new Error(`${EVALS_REL} not found above ${import.meta.dirname}`);
  return readdirSync(join(EVALS_DIR, folder)).filter((f) => f.endsWith('.json')).sort();
}

/** The skip reason for tests that need the eval set, or false when it is present. */
export const EVALS_SKIP: string | false = EVALS_DIR === null ? `${EVALS_REL} not found above the repository: mock-scenario tests skipped (WP-09 will copy the eval set into app/evals)` : false;
