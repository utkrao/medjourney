// Writes the synthetic seed (WP-11, T-024): Sprint-0 planner data templates → fixtures/seed/.
//
//   node scripts/seed/seed.ts            convert and write fixtures/seed/<table>.json
//   node scripts/seed/seed.ts --check    convert and compare; exit 1 if a file differs
//   node scripts/seed/seed.ts --templates <dir> --out <dir>
//
// The templates are found by walking up from the repository root to
// Sprint-0/planner-data-templates. Nothing is written unless every template converts
// without an error. Network-free; no database (WP-14 loads the files).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { findUp } from '../lib/manifest.ts';
import { repoRoot, walkParent } from '../lib/repo.ts';
import { convertTemplates, serialiseSeed, TABLE_SPECS, TEMPLATES_DIR } from './convert.ts';

export const SEED_DIR = 'fixtures/seed';

/**
 * Review K-10 (T-040; T-042c): the seed's reference rows (visa rules, package fees) keep their template IDs (convert.ts:
 * "reference rows keep their values and provenance"), and the contract and eval fixtures name some of the same IDs with
 * other content. Neither side can be renamed here: the seed must equal the converter's output for the Sprint-0
 * templates, the fixtures are frozen copies of Sprint-1/planner, and `visa_rules_id_format` leaves no room for a seed
 * scope. So the rule for WP-14's loader is ONE SET PER DATABASE: a development database loads the seed, a test database
 * the fixtures, never both. This lists the records that would clash (same ID, different content; provenance fields
 * aside), so the loader can refuse a mixed load and a test pins the list.
 */
export const PROVENANCE_FIELDS: readonly string[] = Object.freeze(['source_ref', 'verified_at', 'confidence', 'synthetic']);

export function referenceClashes(seedRows: readonly Record<string, unknown>[], fixtureRows: readonly Record<string, unknown>[]): { id: string; fields: string[] }[] {
  const out = new Map<string, Set<string>>();
  for (const s of seedRows) {
    for (const f of fixtureRows) {
      if (typeof s['id'] !== 'string' || s['id'] !== f['id']) continue;
      for (const k of new Set([...Object.keys(s), ...Object.keys(f)])) {
        if (PROVENANCE_FIELDS.includes(k) || JSON.stringify(s[k] ?? null) === JSON.stringify(f[k] ?? null)) continue;
        out.set(s['id'], (out.get(s['id']) ?? new Set()).add(k));
      }
    }
  }
  return [...out].map(([id, fields]) => ({ id, fields: [...fields].sort() })).sort((a, b) => (a.id < b.id ? -1 : 1));
}

/** The templates folder above `root`, or null when it isn't there (e.g. a copy outside the MedJourney folder). */
export function findTemplates(root: string): string | null {
  const base = findUp(root, (dir) => existsSync(join(dir, TEMPLATES_DIR)), walkParent());
  return base === null ? null : join(base, TEMPLATES_DIR);
}

/** Reads every template the converter knows from `dir` (missing ones are left out and reported by the converter). */
export function readTemplates(dir: string): Map<string, string> {
  const texts = new Map<string, string>();
  for (const spec of TABLE_SPECS) {
    const path = join(dir, spec.template);
    if (existsSync(path)) texts.set(spec.template, readFileSync(path, 'utf8'));
  }
  return texts;
}

export function main(argv: readonly string[], root: string = repoRoot): number {
  const check = argv.includes('--check');
  const opt = (name: string): string | undefined => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const templates = opt('--templates') ?? findTemplates(root);
  if (templates === null) {
    console.error(`BLOCKED: ${TEMPLATES_DIR} not found above ${root}; pass --templates <dir>`);
    return 1;
  }
  const out = opt('--out') ?? join(root, SEED_DIR);
  const { files, errors } = convertTemplates(readTemplates(templates));
  if (errors.length > 0) {
    for (const e of errors) console.error(`BLOCKED: ${e}`);
    console.error(`seed: ${errors.length} error(s); nothing written`);
    return 1;
  }
  const stale: string[] = [];
  for (const file of files) {
    const path = join(out, `${file.table}.json`);
    const text = serialiseSeed(file);
    if (check) {
      if (!existsSync(path) || readFileSync(path, 'utf8') !== text) stale.push(path);
    } else {
      mkdirSync(out, { recursive: true });
      writeFileSync(path, text);
    }
  }
  const summary = files.map((f) => `${f.table} ${f.rows.length}${f.skipped_rows.length > 0 ? ` (+${f.skipped_rows.length} example skipped)` : ''}`).join(', ');
  if (check && stale.length > 0) {
    for (const p of stale) console.error(`STALE: ${p}: run node scripts/seed/seed.ts`);
    return 1;
  }
  console.log(`seed: ${check ? 'up to date' : 'written'} in ${out}: ${summary}`);
  return 0;
}

if (import.meta.main) process.exitCode = main(process.argv.slice(2));
