// Import boundary and purity check for src/core (WP-01). Network-free.
//   node scripts/check-imports.ts
// Rules live in scripts/lib/import-boundary.ts. Exit code 1 on any violation.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CORE_DIR, checkCoreExtension, checkCoreFile } from './lib/import-boundary.ts';
import { repoRoot, walkFiles } from './lib/repo.ts';

export function main(): number {
  if (!existsSync(join(repoRoot, CORE_DIR))) {
    console.log(`import boundary: no ${CORE_DIR} folder yet`);
    return 0;
  }
  const files = walkFiles(join(repoRoot, CORE_DIR)).map((p) => `${CORE_DIR}/${p}`);
  const problems: string[] = [];
  let checked = 0;
  for (const rel of files) {
    const ext = checkCoreExtension(rel);
    if (ext !== null) problems.push(`${rel}: ${ext}`);
    if (!rel.endsWith('.ts')) continue;
    checked++;
    for (const v of checkCoreFile(rel, readFileSync(join(repoRoot, rel), 'utf8'))) {
      problems.push(`${rel}:${v.line}: ${v.message}`);
    }
  }
  if (problems.length === 0) {
    console.log(`import boundary: ${checked} .ts file(s) in ${CORE_DIR} clean`);
    return 0;
  }
  for (const p of problems) console.error(`BLOCKED: ${p}`);
  return 1;
}

if (import.meta.main) process.exitCode = main();
