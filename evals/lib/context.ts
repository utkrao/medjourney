// Eval harness context (WP-09): the contract schemas, the lexicon and the validator
// dependencies, built from the frozen contracts copy (contracts/v1.3). Harness code may do
// I/O (it is not src/core); it never opens a socket, reads a key or reads the environment.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createChecker, type Checker } from '../../src/core/contracts/checker.ts';
import { compileLexicon, type CompiledLexicon, type Lexicon } from '../../src/core/safety/lexicon.ts';
import type { ValidatorDeps } from '../../src/core/validator/validator.ts';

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
};

const readJson = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));

/** Builds the context from `<root>/contracts/v1.3`. */
export function loadContext(root: string = REPO_ROOT): EvalContext {
  const contracts = join(root, 'contracts', 'v1.3');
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
