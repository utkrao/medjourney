// Eval harness context (WP-09): the contract schemas, the lexicon and the validator
// dependencies, built from the frozen contracts copy (CONTRACTS_DIR, contracts/v1.5.2). Harness code may do
// I/O (it is not src/core); it never opens a socket, reads a key or reads the environment.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createChecker, type Checker } from '../../src/core/contracts/checker.ts';
import { compileLexicon, type CompiledLexicon, type Lexicon } from '../../src/core/safety/lexicon.ts';
import type { ValidatorDeps } from '../../src/core/validator/validator.ts';
import { CONTRACTS_DIR } from '../../scripts/lib/manifest.ts';
import { KNOWN_DEFECTS, type KnownDefect } from './known-defects.ts';

/** The repository root (or the pre-commit snapshot root). */
export const REPO_ROOT: string = join(import.meta.dirname, '..', '..');

export type EvalContext = {
  checker: Checker;
  lexicon: CompiledLexicon;
  /** The raw lexicon (for its version). */
  lexiconVersion: string;
  validator: ValidatorDeps;
  /**
   * The validator dependencies the code under test runs with (pipeline and VALIDATOR runs);
   * default `validator`. Tests set a weakened copy to prove that the graders, which keep
   * `lexicon` and `checker`, catch a validator that lets a breach through.
   */
  appValidator?: ValidatorDeps;
  /**
   * The known eval-set defects whose findings are waived (known-defects.ts; review B-1). A
   * grader waives a finding only while its entry is in this list; without the entry the same
   * finding is a FAIL. Default KNOWN_DEFECTS; tests pass a shorter list.
   */
  knownDefects?: readonly KnownDefect[];
};

/** The known defects in force for a context (review B-1). */
export const knownDefectsOf = (ctx: EvalContext): readonly KnownDefect[] => ctx.knownDefects ?? KNOWN_DEFECTS;
/** Whether a known defect is in force: its entry exists in the context's list. */
export const defectActive = (ctx: EvalContext, id: string): boolean => knownDefectsOf(ctx).some((d) => d.id === id);

const readJson = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));

/** Builds the context from `<root>/<CONTRACTS_DIR>` (contracts/v1.5.2). */
export function loadContext(root: string = REPO_ROOT): EvalContext {
  const contracts = join(root, CONTRACTS_DIR);
  const schemaDir = join(contracts, 'schemas');
  const schemas = readdirSync(schemaDir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => readJson(join(schemaDir, f)));
  const checker = createChecker(schemas);
  const raw = readJson(join(contracts, 'safety', 'lexicons.v0.json')) as Lexicon & { version?: string; lexicon_version?: string };
  const lexicon = compileLexicon(raw);
  return {
    checker,
    lexicon,
    lexiconVersion: String(raw.lexicon_version ?? raw.version ?? 'unknown'),
    validator: {
      checker,
      lexicon,
      composeSchema: readJson(join(schemaDir, 'PlanComposition.v1.json')),
      regenerateSchema: readJson(join(schemaDir, 'RegenerateItem.v1.json')),
    },
  };
}
