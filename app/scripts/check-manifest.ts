// Frozen-copy manifest check (WP-02; WP-09 adds the eval set). Network-free. Rules live in
// scripts/lib/manifest.ts.
//
//   node scripts/check-manifest.ts          check contracts/v1.5.4 against MANIFEST.json (always)
//                                           and against Sprint-1/planner (when found by walking
//                                           up from the repo root; warns and skips otherwise)
//   node scripts/check-manifest.ts --copy   one-time copy from Sprint-1/planner into a NEW
//                                           contracts/<version>/ folder, and write its manifest.
//                                           Refuses if that folder already has a manifest: a
//                                           frozen copy is never refreshed in place.
//   --evals (with or without --copy)        the same for the eval set: evals/v1.4.1 against
//                                           Sprint-1/planner/evals (scenarios, fixtures)
//   --api (with or without --copy)          the same for the API contract: contracts/api-v1.2.5
//                                           against Sprint-2/api (schemas, examples, contract)
//
// Exit code 1 on any problem.

import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  API_SPEC,
  buildManifest,
  compareCopyToManifest,
  compareCopyToSource,
  CONTRACTS_SPEC,
  EVALS_SPEC,
  findUp,
  isContractPath,
  MANIFEST_FILE,
  parseManifest,
  serialiseManifest,
  type CopySpec,
} from './lib/manifest.ts';
import { repoRoot, walkFiles, walkParent } from './lib/repo.ts';

/** Every file of a copy under `base` (the spec's root files and folders only), keyed by path relative to `base`. */
export function readContractFiles(base: string, spec: Readonly<CopySpec> = CONTRACTS_SPEC): Map<string, Uint8Array> {
  const files = new Map<string, Uint8Array>();
  for (const name of spec.rootFiles) if (existsSync(join(base, name))) files.set(name, readFileSync(join(base, name)));
  for (const folder of spec.folders) {
    const dir = join(base, folder);
    if (!existsSync(dir)) continue;
    for (const rel of walkFiles(dir)) {
      const path = `${folder}/${rel}`;
      if (isContractPath(path, spec)) files.set(path, readFileSync(join(dir, rel)));
    }
  }
  return files;
}

/** The directory that contains the spec's source (Sprint-1/planner by default), found by walking up from `start` (in the snapshot, no higher than its top: walkParent), or null. */
export function findSourceRoot(start: string, spec: Readonly<CopySpec> = CONTRACTS_SPEC): string | null {
  const hasSource = (dir: string): boolean => {
    try {
      return statSync(join(dir, spec.source)).isDirectory();
    } catch {
      return false;
    }
  };
  return findUp(start, hasSource, walkParent());
}

export function check(root: string, spec: Readonly<CopySpec> = CONTRACTS_SPEC): number {
  const copyDir = join(root, spec.dir);
  const manifestPath = join(copyDir, MANIFEST_FILE);
  if (!existsSync(manifestPath)) {
    console.error(`BLOCKED: ${spec.dir}/${MANIFEST_FILE} not found`);
    return 1;
  }
  let manifest;
  try {
    manifest = parseManifest(readFileSync(manifestPath, 'utf8'), spec);
  } catch (err) {
    console.error(`BLOCKED: ${spec.dir}/${MANIFEST_FILE}: ${(err as Error).message}`);
    return 1;
  }
  const copy = readContractFiles(copyDir, spec);
  const problems = compareCopyToManifest(manifest, copy, spec);
  console.log(`manifest: ${manifest.files.length} file(s) listed, ${copy.size} in ${spec.dir}`);

  const sourceRoot = findSourceRoot(root, spec);
  if (sourceRoot === null) {
    console.log(`WARN: ${spec.source} not found above ${root}; source comparison skipped (copy vs manifest still checked)`);
  } else {
    const sourceProblems = compareCopyToSource(manifest, readContractFiles(join(sourceRoot, spec.source), spec), copy, spec);
    console.log(`source: compared with ${join(sourceRoot, spec.source)}`);
    problems.push(...sourceProblems);
  }
  if (problems.length === 0) {
    console.log(`${spec.label}: ${spec.dir} matches ${MANIFEST_FILE}${sourceRoot === null ? '' : ` and ${spec.source}`}`);
    return 0;
  }
  for (const p of problems) console.error(`BLOCKED: ${p}`);
  return 1;
}

export function copy(root: string, spec: Readonly<CopySpec> = CONTRACTS_SPEC): number {
  const copyDir = join(root, spec.dir);
  if (existsSync(join(copyDir, MANIFEST_FILE))) {
    console.error(`BLOCKED: ${spec.dir} is a frozen copy (it has a ${MANIFEST_FILE}). Copy a new version into a new folder instead.`);
    return 1;
  }
  const sourceRoot = findSourceRoot(root, spec);
  if (sourceRoot === null) {
    console.error(`BLOCKED: ${spec.source} not found above ${root}`);
    return 1;
  }
  const files = readContractFiles(join(sourceRoot, spec.source), spec);
  for (const path of files.keys()) {
    const target = join(copyDir, path);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(join(sourceRoot, spec.source, path), target);
  }
  const manifest = buildManifest(readContractFiles(copyDir, spec), spec);
  writeFileSync(join(copyDir, MANIFEST_FILE), serialiseManifest(manifest));
  console.log(`copied ${files.size} file(s) from ${spec.source} to ${spec.dir}; wrote ${MANIFEST_FILE}`);
  return 0;
}

/** The copy a command line names: --evals, --api or (neither) the contracts; null when both are given. */
export function specFor(argv: readonly string[]): Readonly<CopySpec> | null {
  const evals = argv.includes('--evals');
  const api = argv.includes('--api');
  if (evals && api) return null;
  return evals ? EVALS_SPEC : api ? API_SPEC : CONTRACTS_SPEC;
}

export function main(argv: readonly string[], root: string = repoRoot): number {
  const spec = specFor(argv);
  const rest = argv.filter((a) => a !== '--evals' && a !== '--api');
  if (spec !== null && rest.length === 0) return check(root, spec);
  if (spec !== null && rest.length === 1 && rest[0] === '--copy') return copy(root, spec);
  console.error('usage: node scripts/check-manifest.ts [--evals | --api] [--copy]');
  return 2;
}

if (import.meta.main) process.exitCode = main(process.argv.slice(2));
