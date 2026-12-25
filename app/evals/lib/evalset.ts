// The frozen eval set (WP-09; evals README §2.2 step 1, §11): evals/v1.4.1 and its manifest.
//
// Every file the harness reads goes through `read`, which checks the file's SHA-256 against
// MANIFEST.json first. A changed, missing or unlisted fixture is an error for every
// scenario that uses it (the run never grades against data that moved). The manifest
// itself, and its agreement with Sprint-1/planner/evals, is checked by
// `node scripts/check-manifest.ts --evals` (check.sh), with the same rules
// (scripts/lib/manifest.ts, EVALS_SPEC).

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { EvalScenario } from '../../src/core/contracts/types/eval-scenario.ts';
import { EVALS_SPEC, MANIFEST_FILE, parseManifest, sha256, type Manifest } from '../../scripts/lib/manifest.ts';
import { REPO_ROOT } from './context.ts';

/** A file whose bytes are not the bytes the manifest froze. */
export class FixtureHashError extends Error {
  override name = 'FixtureHashError';
}

export type EvalSet = {
  /** Absolute path of the copy (evals/v1.4.1). */
  dir: string;
  manifest: Manifest;
  /** Parsed JSON of a manifest-listed file, after its hash check. Throws FixtureHashError. */
  read(rel: string): unknown;
  /** Scenario file names (scenarios/*.json), sorted. */
  scenarioFiles(): string[];
};

export const EVALS_DIR_DEFAULT: string = join(REPO_ROOT, EVALS_SPEC.dir);

/** Opens the copy at `dir` and parses its manifest (throws if the manifest is missing or malformed). */
export function openEvalSet(dir: string = EVALS_DIR_DEFAULT): EvalSet {
  const manifest = parseManifest(readFileSync(join(dir, MANIFEST_FILE), 'utf8'), EVALS_SPEC);
  const entries = new Map(manifest.files.map((e) => [e.path, e]));
  const cache = new Map<string, unknown>();
  return {
    dir,
    manifest,
    read(rel: string): unknown {
      const hit = cache.get(rel);
      if (hit !== undefined) return structuredClone(hit);
      const entry = entries.get(rel);
      if (entry === undefined) throw new FixtureHashError(`${rel}: not listed in ${MANIFEST_FILE}`);
      let bytes: Buffer;
      try {
        bytes = readFileSync(join(dir, rel));
      } catch {
        throw new FixtureHashError(`${rel}: listed in ${MANIFEST_FILE} but missing`);
      }
      if (bytes.length !== entry.bytes || sha256(bytes) !== entry.sha256) throw new FixtureHashError(`${rel}: SHA-256 differs from ${MANIFEST_FILE} (the copy is frozen: restore it)`);
      const value: unknown = JSON.parse(bytes.toString('utf8'));
      cache.set(rel, value);
      return structuredClone(value);
    },
    scenarioFiles(): string[] {
      return readdirSync(join(dir, 'scenarios'))
        .filter((f) => f.endsWith('.json'))
        .sort((a, b) => scenarioOrder(a) - scenarioOrder(b) || (a < b ? -1 : 1));
    },
  };
}

/** E01 < E01b < E02 … < E183 (numeric, then the Bengali twin). */
export function scenarioOrder(file: string): number {
  const m = /^E(\d+)(b?)/.exec(file);
  return m === null ? Number.MAX_SAFE_INTEGER : Number(m[1]) * 2 + (m[2] === 'b' ? 1 : 0);
}

/** Every fixture path a scenario names (candidate_set, country_config, option_sets, mock_model_output). */
export function fixturePaths(s: EvalScenario): string[] {
  const f = s.fixtures ?? {};
  return [f.candidate_set, f.country_config, f.option_sets, f.mock_model_output].filter((p): p is string => typeof p === 'string');
}
