// Synthetic-data check (WP-02). Network-free. Rules live in scripts/lib/synthetic.ts.
//
//   node scripts/check-synthetic.ts
//
// Scans every file under contracts/ and fixtures/ with the contracts v1.4 README §3
// rule, using the redaction patterns of the lexicon in the contracts copy. Also checks
// `synthetic: true` where the format has the flag, and that no real hospital name from
// Phase-0/06 and /07 appears (found by walking up from the repo root; warns and skips
// that part if the lists aren't found). Exit code 1 on any finding.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CONTRACTS_DIR, findUp } from './lib/manifest.ts';
import { repoRoot, walkFiles, walkParent } from './lib/repo.ts';
import { isBinary } from './lib/secret-scan.ts';
import { compileRules, type Finding, type Lexicon, realHospitalTokens, scanJson, scanText, syntheticFlagFindings, syntheticFormats } from './lib/synthetic.ts';

export const SCAN_DIRS = ['contracts', 'fixtures'] as const;
export const LEXICON = `${CONTRACTS_DIR}/safety/lexicons.v0.json`;
export const HOSPITAL_LISTS = ['Phase-0/06-Mumbai-Hospital-Targets.md', 'Phase-0/07-Kolkata-Hospital-Targets.md'] as const;

/** Real hospital name tokens from the Phase-0 lists above `root`, and the lists not found. */
export function loadHospitalTokens(root: string): { tokens: string[]; missing: string[] } {
  const tokens = new Set<string>();
  const missing: string[] = [];
  for (const list of HOSPITAL_LISTS) {
    const base = findUp(root, (dir) => existsSync(join(dir, list)), walkParent());
    if (base === null) {
      missing.push(list);
      continue;
    }
    for (const t of realHospitalTokens(readFileSync(join(base, list), 'utf8'))) tokens.add(t);
  }
  return { tokens: [...tokens].sort(), missing };
}

export function main(root: string = repoRoot): number {
  const lexiconPath = join(root, LEXICON);
  if (!existsSync(lexiconPath)) {
    console.error(`BLOCKED: ${LEXICON} not found: the rule needs its redaction patterns`);
    return 1;
  }
  const lexicon = JSON.parse(readFileSync(lexiconPath, 'utf8')) as Lexicon;
  const { tokens, missing } = loadHospitalTokens(root);
  for (const list of missing) console.log(`WARN: ${list} not found above ${root}; real-hospital-name check skipped for that list`);
  const rules = compileRules(lexicon, tokens);
  const schemaDir = join(root, CONTRACTS_DIR, 'schemas');
  const formats = syntheticFormats(
    existsSync(schemaDir)
      ? readdirSync(schemaDir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(join(schemaDir, f), 'utf8')))
      : [],
  );

  const findings: Finding[] = [];
  let files = 0;
  for (const dir of SCAN_DIRS) {
    if (!existsSync(join(root, dir))) continue;
    for (const rel of walkFiles(join(root, dir))) {
      const path = `${dir}/${rel}`;
      const bytes = readFileSync(join(root, path));
      files++;
      if (isBinary(bytes)) {
        findings.push({ where: path, rule: 'unreadable', detail: 'binary file: the synthetic check cannot vouch for it' });
        continue;
      }
      const text = bytes.toString('utf8');
      if (path.endsWith('.json')) {
        let value: unknown;
        try {
          value = JSON.parse(text);
        } catch (err) {
          findings.push({ where: path, rule: 'unreadable', detail: `invalid JSON (${(err as Error).message})` });
          continue;
        }
        findings.push(...scanJson(value, path, rules), ...syntheticFlagFindings(value, path, formats));
      } else {
        text.split('\n').forEach((line, i) => findings.push(...scanText(line, `${path}:${i + 1}`, rules)));
      }
    }
  }

  const summary = `${files} file(s) in ${SCAN_DIRS.join('/, ')}/; lexicon ${rules.lexiconVersion}; ${tokens.length} real-hospital name token(s)`;
  if (findings.length === 0) {
    console.log(`synthetic-data check: ${summary}; 0 violations`);
    return 0;
  }
  for (const f of findings) console.error(`BLOCKED: ${f.where}: ${f.rule}: ${f.detail}`);
  console.error(`synthetic-data check: ${summary}; ${findings.length} violation(s). Contract files change in Sprint-1/planner first (README §3).`);
  return 1;
}

if (import.meta.main) process.exitCode = main();
