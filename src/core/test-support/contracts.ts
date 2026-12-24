// Test support (WP-02): reads the frozen contracts copy for tests in src/core.
// Test code may do I/O; runtime core code never imports this (import boundary rule 4).

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Absolute path of contracts/v1.5.3 in this repository (or in the pre-commit snapshot). */
export const CONTRACTS_DIR = join(import.meta.dirname, '..', '..', '..', 'contracts', 'v1.5.3');

/** Parsed JSON of a file in the contracts copy, e.g. readContract('examples/PlanRequest.E01.json'). */
export function readContract(rel: string): unknown {
  return JSON.parse(readFileSync(join(CONTRACTS_DIR, rel), 'utf8'));
}

/** Sorted file names in a folder of the copy, filtered by extension. */
export function contractFiles(folder: string, extension = '.json'): string[] {
  return readdirSync(join(CONTRACTS_DIR, folder), { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith(extension))
    .map((e) => e.name)
    .sort();
}

/** Every schema document in contracts/v1.5.3/schemas, parsed. */
export function loadSchemas(): unknown[] {
  return contractFiles('schemas').map((f) => readContract(`schemas/${f}`));
}

/** The schema `$id` an example file is written against: `PlanRequest.E01.json` → `PlanRequest.v1.json`. */
export function schemaIdFor(exampleFile: string): string {
  const name = exampleFile.split('/').pop() ?? exampleFile;
  return `${name.split('.')[0]}.v1.json`;
}

/** A deep copy of parsed JSON, for mutation tests. */
export function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
