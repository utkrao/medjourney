// Secret scan (WP-01). Network-free. Rules live in scripts/lib/secret-scan.ts.
//
//   node scripts/scan-secrets.ts --staged-paths  staged paths only (pre-commit, before the snapshot)
//   node scripts/scan-secrets.ts --tree          tracked + untracked, non-ignored files: paths and contents
//   node scripts/scan-secrets.ts --dir           every file under the repo root: paths and contents
//                                                (pre-commit runs this inside the index snapshot)
//
// Exit code 1 if anything is found. Output names files, lines and rules, never the matched text.

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { repoRoot, walkFiles } from './lib/repo.ts';
import { checkPath, isBinary, scanText } from './lib/secret-scan.ts';

function gitPaths(args: readonly string[]): string[] | null {
  try {
    const out = execFileSync('git', [...args], { cwd: repoRoot, maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
    return out.toString('utf8').split('\0').filter((p) => p !== '');
  } catch {
    return null;
  }
}

/** Problems found in `paths`; contents are read only when `readContent` is true. */
export function scan(paths: readonly string[], readContent: boolean): string[] {
  const problems: string[] = [];
  for (const path of paths) {
    const why = checkPath(path);
    if (why !== null) {
      problems.push(`${path}: ${why}`);
      continue;
    }
    if (!readContent) continue;
    let bytes: Buffer;
    try {
      bytes = readFileSync(join(repoRoot, path));
    } catch (err) {
      const code = (err as { code?: string }).code ?? 'error';
      if (code === 'ENOENT') continue; // deleted in the working tree
      problems.push(`${path}: cannot read (${code}); the scan can't vouch for this file`);
      continue;
    }
    if (isBinary(bytes)) continue;
    for (const f of scanText(bytes.toString('utf8'))) problems.push(`${path}:${f.line}: possible ${f.label}`);
  }
  return problems;
}

export function main(argv: readonly string[]): number {
  const mode = argv[0];
  let paths: string[] | null;
  let readContent = true;
  if (mode === '--staged-paths') {
    paths = gitPaths(['diff', '--cached', '--name-only', '-z', '--diff-filter=ACMR']);
    readContent = false;
  } else if (mode === '--tree') {
    paths = gitPaths(['ls-files', '-z', '--cached', '--others', '--exclude-standard']);
  } else if (mode === '--dir') {
    paths = walkFiles(repoRoot);
  } else {
    console.error('usage: node scripts/scan-secrets.ts --staged-paths | --tree | --dir');
    return 2;
  }
  if (paths === null) {
    console.error(`BLOCKED: git could not list files in ${repoRoot}; run inside the repository`);
    return 1;
  }
  const problems = scan(paths, readContent);
  if (problems.length === 0) {
    console.log(`secret scan: ${paths.length} path(s) clean`);
    return 0;
  }
  for (const p of problems) console.error(`BLOCKED: ${p}`);
  console.error('Remove it from the commit. If a real key was exposed, the founder rotates it (01-security-baseline Part A).');
  return 1;
}

if (import.meta.main) process.exitCode = main(process.argv.slice(2));
