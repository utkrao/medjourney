// Contract manifest check (WP-02). Network-free. Rules live in scripts/lib/manifest.ts.
//
//   node scripts/check-manifest.ts          check contracts/v1.3 against MANIFEST.json (always)
//                                           and against Sprint-1/planner (when found by walking
//                                           up from the repo root; warns and skips otherwise)
//   node scripts/check-manifest.ts --copy   one-time copy from Sprint-1/planner into a NEW
//                                           contracts/<version>/ folder, and write its manifest.
//                                           Refuses if that folder already has a manifest: a
//                                           frozen copy is never refreshed in place.
//
// Exit code 1 on any problem.

import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  buildManifest,
  compareCopyToManifest,
  compareCopyToSource,
  CONTRACTS_DIR,
  COPIED_FOLDERS,
  findUp,
  isContractPath,
  MANIFEST_FILE,
  parseManifest,
  serialiseManifest,
  SOURCE_DIR,
} from './lib/manifest.ts';
import { repoRoot, walkFiles } from './lib/repo.ts';

/** Every contract file under `base` (the copied folders only), keyed by path relative to `base`. */
export function readContractFiles(base: string): Map<string, Uint8Array> {
  const files = new Map<string, Uint8Array>();
  for (const folder of COPIED_FOLDERS) {
    const dir = join(base, folder);
    if (!existsSync(dir)) continue;
    for (const rel of walkFiles(dir)) {
      const path = `${folder}/${rel}`;
      if (isContractPath(path)) files.set(path, readFileSync(join(dir, rel)));
    }
  }
  return files;
}

/** The directory that contains Sprint-1/planner, found by walking up from `start`, or null. */
export function findSourceRoot(start: string): string | null {
  const hasSource = (dir: string): boolean => {
    try {
      return statSync(join(dir, SOURCE_DIR)).isDirectory();
    } catch {
      return false;
    }
  };
  return findUp(start, hasSource, dirname);
}

export function check(root: string): number {
  const copyDir = join(root, CONTRACTS_DIR);
  const manifestPath = join(copyDir, MANIFEST_FILE);
  if (!existsSync(manifestPath)) {
    console.error(`BLOCKED: ${CONTRACTS_DIR}/${MANIFEST_FILE} not found`);
    return 1;
  }
  let manifest;
  try {
    manifest = parseManifest(readFileSync(manifestPath, 'utf8'));
  } catch (err) {
    console.error(`BLOCKED: ${CONTRACTS_DIR}/${MANIFEST_FILE}: ${(err as Error).message}`);
    return 1;
  }
  const copy = readContractFiles(copyDir);
  const problems = compareCopyToManifest(manifest, copy);
  console.log(`manifest: ${manifest.files.length} file(s) listed, ${copy.size} in ${CONTRACTS_DIR}`);

  const sourceRoot = findSourceRoot(root);
  if (sourceRoot === null) {
    console.log(`WARN: ${SOURCE_DIR} not found above ${root}; source comparison skipped (copy vs manifest still checked)`);
  } else {
    const sourceProblems = compareCopyToSource(manifest, readContractFiles(join(sourceRoot, SOURCE_DIR)), copy);
    console.log(`source: compared with ${join(sourceRoot, SOURCE_DIR)}`);
    problems.push(...sourceProblems);
  }
  if (problems.length === 0) {
    console.log(`contract manifest: ${CONTRACTS_DIR} matches ${MANIFEST_FILE}${sourceRoot === null ? '' : ` and ${SOURCE_DIR}`}`);
    return 0;
  }
  for (const p of problems) console.error(`BLOCKED: ${p}`);
  return 1;
}

export function copy(root: string): number {
  const copyDir = join(root, CONTRACTS_DIR);
  if (existsSync(join(copyDir, MANIFEST_FILE))) {
    console.error(`BLOCKED: ${CONTRACTS_DIR} is a frozen copy (it has a ${MANIFEST_FILE}). Copy a new version into a new folder instead.`);
    return 1;
  }
  const sourceRoot = findSourceRoot(root);
  if (sourceRoot === null) {
    console.error(`BLOCKED: ${SOURCE_DIR} not found above ${root}`);
    return 1;
  }
  const files = readContractFiles(join(sourceRoot, SOURCE_DIR));
  for (const path of files.keys()) {
    const target = join(copyDir, path);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(join(sourceRoot, SOURCE_DIR, path), target);
  }
  const manifest = buildManifest(readContractFiles(copyDir));
  writeFileSync(join(copyDir, MANIFEST_FILE), serialiseManifest(manifest));
  console.log(`copied ${files.size} file(s) from ${SOURCE_DIR} to ${CONTRACTS_DIR}; wrote ${MANIFEST_FILE}`);
  return 0;
}

export function main(argv: readonly string[]): number {
  if (argv.length === 0) return check(repoRoot);
  if (argv.length === 1 && argv[0] === '--copy') return copy(repoRoot);
  console.error('usage: node scripts/check-manifest.ts [--copy]');
  return 2;
}

if (import.meta.main) process.exitCode = main(process.argv.slice(2));
