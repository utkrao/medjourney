// Import boundary and purity check for src/core (WP-01), and the outbound rule for
// src/server (review R-2, T-046). Network-free.
//   node scripts/check-imports.ts
// Rules live in scripts/lib/import-boundary.ts. Exit code 1 on any violation.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CORE_DIR, SERVER_DIR, checkCoreExtension, checkCoreFile, checkServerFile } from './lib/import-boundary.ts';
import { repoRoot, walkFiles } from './lib/repo.ts';

export function main(): number {
  const problems: string[] = [];
  const counts: string[] = [];
  for (const { dir, check } of [
    { dir: CORE_DIR, check: checkCoreFile },
    { dir: SERVER_DIR, check: checkServerFile },
  ]) {
    if (!existsSync(join(repoRoot, dir))) {
      counts.push(`no ${dir} folder yet`);
      continue;
    }
    let checked = 0;
    for (const rel of walkFiles(join(repoRoot, dir)).map((p) => `${dir}/${p}`)) {
      if (dir === CORE_DIR) {
        const ext = checkCoreExtension(rel);
        if (ext !== null) problems.push(`${rel}: ${ext}`);
      }
      if (!rel.endsWith('.ts')) continue;
      checked++;
      for (const v of check(rel, readFileSync(join(repoRoot, rel), 'utf8'))) {
        problems.push(`${rel}:${v.line}: ${v.message}`);
      }
    }
    counts.push(`${checked} .ts file(s) in ${dir}`);
  }
  if (problems.length === 0) {
    console.log(`import boundary: ${counts.join(', ')} clean`);
    return 0;
  }
  for (const p of problems) console.error(`BLOCKED: ${p}`);
  return 1;
}

if (import.meta.main) process.exitCode = main();
