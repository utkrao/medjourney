// Frozen-copy and SHA-256 manifest rules (WP-02; 05-build-plan.md §1, §3; WP-09 reuses
// them for the eval set). Pure functions: file bytes in, manifest or problems out. File
// access lives in scripts/check-manifest.ts.
//
// Two frozen copies use these rules, each described by a CopySpec:
// - contracts/v1.5.4/: Sprint-1/planner/{schemas,examples,rules,safety,prompts} plus the root
//   files README.md and spike-runbook.md (T-041; since T-032a, review R-5: the README defines
//   the validator precedence, the exact E27 set and the synthetic rule, so it is frozen too);
// - evals/v1.4.1/: Sprint-1/planner/evals/{scenarios,fixtures} plus the root files README.md,
//   coverage.md and human-rubric.md (eval set v1.4.1, T-047; since v1.4, T-041, review H-8: the eval README holds
//   rules the harness implements, so it is frozen like the contracts README);
// - contracts/api-v1.2.5/: Sprint-2/api/{schemas,examples} plus api-contract-v1.md (API contract v1.2.5, T-063: W-2 and
//   V-5 wording, the W-5 and V-7 fail-safe rules, no schema rule changes; earlier API v1.2.4, T-053: the run
//   budget and the abort signal, review J-1(b) closed, no schema rule changes; earlier API v1.2.3, the T-042
//   fix pass 2 after QA T-046: the OUT_OF_SCOPE text pattern and the R-1 to R-7 behaviours; earlier API v1.2.2, the
//   T-042 fix pass of the T-045 review: the OUT_OF_SCOPE pin, Q27, and the fix-pass behaviours; earlier API v1.2.1, T-042c:
//   contracts v1.5.1, the 30-character no-bracket patterns, the E29 examples, P10/P12/P13/P14 as built, P17 enquiries;
//   earlier copies contracts/api-v1.2, T-042a: contracts v1.5 adopted, H-2, J-11, K-2, K-5, K-6, K-8, PlanVersionList
//   and PlanMessageList; and
//   contracts/api-v1.1.1, API contract
//   v1.1, T-032b, with T-035's nits H-4 and H-6; v1.1.1 adds T-039's documentation lines J-1, J-4,
//   J-6; T-038 freezes it for WP-16's contract tests).
// A copy is never edited in place: a spec change goes to Sprint-1/planner/ first, with a
// version bump, and is copied into a new <dir>/<version>/ folder. Every function takes the
// spec last and defaults to the contracts copy, so WP-02 callers are unchanged.

import { createHash } from 'node:crypto';

export const CONTRACTS_VERSION = 'v1.5.4';
export const CONTRACTS_DIR = `contracts/${CONTRACTS_VERSION}`;
export const SOURCE_DIR = 'Sprint-1/planner';
export const COPIED_FOLDERS = ['schemas', 'examples', 'rules', 'safety', 'prompts'] as const;
/** Files at the source root that are frozen with the folders (review R-5). */
export const COPIED_ROOT_FILES = ['README.md', 'spike-runbook.md'] as const;
export const MANIFEST_FILE = 'MANIFEST.json';

/** One frozen copy: where it lives, where it comes from, which folders it holds, and its version. */
export type CopySpec = {
  /** Gate wording, e.g. "contract manifest". */
  label: string;
  /** The copy, relative to the repository root. */
  dir: string;
  /** The source, relative to the folder found by walking up (the MedJourney folder). */
  source: string;
  /** Top-level folders of the source that are copied. */
  folders: readonly string[];
  /** Files at the source root that are copied too (R-5). Nothing else belongs in the copy. */
  rootFiles: readonly string[];
  /** The manifest key that records the version. */
  versionKey: 'contracts_version' | 'evalset_version' | 'api_contract_version';
  version: string;
  note: string;
};

export const CONTRACTS_SPEC: Readonly<CopySpec> = Object.freeze({
  label: 'contract manifest',
  dir: CONTRACTS_DIR,
  source: SOURCE_DIR,
  folders: COPIED_FOLDERS,
  rootFiles: COPIED_ROOT_FILES,
  versionKey: 'contracts_version',
  version: CONTRACTS_VERSION,
  note: 'Frozen copy. Never edit these files here: change Sprint-1/planner first (with a version bump), then copy into a new contracts/<version>/ folder.',
});

/** Eval set v1.4.1 (T-047, bound to contracts v1.5.1): scenarios and fixtures (mocks are under fixtures/mock), plus the eval README, coverage and rubric (H-8). */
export const EVALSET_VERSION = 'evalset-1.4.1';
export const EVALS_SPEC: Readonly<CopySpec> = Object.freeze({
  label: 'eval-set manifest',
  dir: 'evals/v1.4.1',
  source: 'Sprint-1/planner/evals',
  folders: Object.freeze(['scenarios', 'fixtures']),
  rootFiles: Object.freeze(['README.md', 'coverage.md', 'human-rubric.md']),
  versionKey: 'evalset_version',
  version: EVALSET_VERSION,
  note: 'Frozen copy of eval set v1.4.1. Never edit these files here: change Sprint-1/planner/evals first (new eval set version), then copy into a new evals/<version>/ folder.',
});

/**
 * API contract v1.1 (T-032b; nits H-4 and H-6 applied in T-038): the PlanEvent, PlanDiff and PlanView schemas, their
 * examples and the contract text. WP-16 checks every event and response against these schemas (API §9). From WP-16 on,
 * a schema change bumps the schema file's version (C-32) and is copied into a new contracts/api-<version>/ folder.
 */
export const API_CONTRACT_VERSION = 'api-v1.2.5';
export const API_SPEC: Readonly<CopySpec> = Object.freeze({
  label: 'API contract manifest',
  dir: `contracts/${API_CONTRACT_VERSION}`,
  source: 'Sprint-2/api',
  folders: Object.freeze(['schemas', 'examples']),
  rootFiles: Object.freeze(['api-contract-v1.md']),
  versionKey: 'api_contract_version',
  version: API_CONTRACT_VERSION,
  note: 'Frozen copy of API contract v1.2.5 (T-063: W-2, W-5, V-5, V-7, on contracts v1.5.4). Never edit these files here: change Sprint-2/api first (schema files keep their *.v1.json names until data is persisted or an outside client exists, C-41), then copy into a new contracts/api-<version>/ folder.',
});

/** OS clutter that is never part of a contract and never counts as drift. */
const IGNORED_NAMES: ReadonlySet<string> = new Set(['.DS_Store', 'Thumbs.db']);

export type ManifestEntry = { path: string; bytes: number; sha256: string };

export type Manifest = {
  manifest_version: 1;
  /** Set on the contracts copy (CONTRACTS_SPEC.versionKey). */
  contracts_version?: string;
  /** Set on the eval-set copy (EVALS_SPEC.versionKey). */
  evalset_version?: string;
  /** Set on the API contract copy (API_SPEC.versionKey). */
  api_contract_version?: string;
  source: string;
  folders: string[];
  note: string;
  files: ManifestEntry[];
};

/** `sha256:<hex>` of the bytes (the `sha256:` prefix keeps the synthetic-data scan off hex digits). */
export function sha256(bytes: Uint8Array): string {
  return `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
}

/** True if a copy-relative path belongs in the copy: a copied root file, or inside a copied folder and not OS clutter. */
export function isContractPath(rel: string, spec: Readonly<CopySpec> = CONTRACTS_SPEC): boolean {
  const segments = rel.split('/');
  const top = segments[0] ?? '';
  const base = segments[segments.length - 1] ?? '';
  if (segments.length === 1) return spec.rootFiles.includes(rel);
  return spec.folders.includes(top) && !IGNORED_NAMES.has(base);
}

/** The manifest for a set of files (paths relative to the copy folder). Sorted by path. */
export function buildManifest(files: ReadonlyMap<string, Uint8Array>, spec: Readonly<CopySpec> = CONTRACTS_SPEC): Manifest {
  const entries = [...files.entries()]
    .filter(([path]) => isContractPath(path, spec))
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([path, bytes]) => ({ path, bytes: bytes.length, sha256: sha256(bytes) }));
  // Key order: manifest_version, the version key, source, folders, note, files (the contracts manifest is unchanged byte for byte).
  return {
    manifest_version: 1,
    [spec.versionKey]: spec.version,
    source: spec.source,
    folders: [...spec.folders],
    note: spec.note,
    files: entries,
  } as Manifest;
}

/** Serialised manifest: two-space JSON with a final newline, so re-serialising is byte-stable. */
export function serialiseManifest(manifest: Manifest): string {
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

/** Parses and shape-checks MANIFEST.json. Throws with a reason on anything unexpected. */
export function parseManifest(text: string, spec: Readonly<CopySpec> = CONTRACTS_SPEC): Manifest {
  const raw: unknown = JSON.parse(text);
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new Error('manifest is not a JSON object');
  const m = raw as Record<string, unknown>;
  if (m['manifest_version'] !== 1) throw new Error('manifest_version must be 1');
  if (m[spec.versionKey] !== spec.version) {
    throw new Error(`${spec.versionKey} is ${String(m[spec.versionKey])}, expected ${spec.version}`);
  }
  if (!Array.isArray(m['files'])) throw new Error('files must be an array');
  const seen = new Set<string>();
  for (const entry of m['files'] as unknown[]) {
    const e = entry as Record<string, unknown>;
    if (typeof e?.['path'] !== 'string' || typeof e['bytes'] !== 'number' || typeof e['sha256'] !== 'string') {
      throw new Error('every file entry needs path (string), bytes (number) and sha256 (string)');
    }
    if (!/^sha256:[0-9a-f]{64}$/.test(e['sha256'])) throw new Error(`${e['path']}: sha256 must be sha256:<64 hex>`);
    if (!isContractPath(e['path'], spec)) throw new Error(`${e['path']}: not inside a copied folder`);
    if (seen.has(e['path'])) throw new Error(`${e['path']}: listed twice`);
    seen.add(e['path']);
  }
  return raw as Manifest;
}

/** Offset of the first differing byte, or -1 if equal. A length difference counts at the shorter length. */
export function firstDifference(a: Uint8Array, b: Uint8Array): number {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return i;
  return a.length === b.length ? -1 : n;
}

/**
 * Problems between the manifest and the files in the copy: missing files, edited
 * files (size or hash differ) and files the manifest doesn't list.
 */
export function compareCopyToManifest(manifest: Manifest, copy: ReadonlyMap<string, Uint8Array>, spec: Readonly<CopySpec> = CONTRACTS_SPEC): string[] {
  const problems: string[] = [];
  const listed = new Set<string>();
  for (const entry of manifest.files) {
    listed.add(entry.path);
    const bytes = copy.get(entry.path);
    if (bytes === undefined) {
      problems.push(`${entry.path}: listed in ${MANIFEST_FILE} but missing from the copy`);
      continue;
    }
    const actual = sha256(bytes);
    if (bytes.length !== entry.bytes || actual !== entry.sha256) {
      problems.push(
        `${entry.path}: copy differs from ${MANIFEST_FILE} (${bytes.length} bytes, ${actual.slice(0, 19)}…; manifest ${entry.bytes} bytes, ${entry.sha256.slice(0, 19)}…). The copy is frozen: restore it`,
      );
    }
  }
  for (const path of [...copy.keys()].sort()) {
    if (isContractPath(path, spec) && !listed.has(path)) problems.push(`${path}: in the copy but not listed in ${MANIFEST_FILE}`);
  }
  return problems;
}

/**
 * Problems between the copy and its source folder (spec.source, e.g. Sprint-1/planner): a
 * file that changed, appeared or disappeared in the source since the copy. Each is drift:
 * copy the new version into a new <version>/ folder instead of editing this one.
 * An edited copy (source still matches the manifest) is located to the byte here.
 */
export function compareCopyToSource(manifest: Manifest, source: ReadonlyMap<string, Uint8Array>, copy: ReadonlyMap<string, Uint8Array>, spec: Readonly<CopySpec> = CONTRACTS_SPEC): string[] {
  const problems: string[] = [];
  const listed = new Set(manifest.files.map((e) => e.path));
  for (const entry of manifest.files) {
    const src = source.get(entry.path);
    if (src === undefined) {
      problems.push(`${entry.path}: no longer in ${spec.source} (drift)`);
      continue;
    }
    const cp = copy.get(entry.path);
    if (sha256(src) !== entry.sha256) {
      const at = cp === undefined ? '' : ` (first difference at byte offset ${firstDifference(src, cp)})`;
      problems.push(`${entry.path}: ${spec.source} has changed since the copy${at} (drift)`);
    } else if (cp !== undefined && firstDifference(src, cp) !== -1) {
      problems.push(`${entry.path}: the copy was edited; first difference from ${spec.source} at byte offset ${firstDifference(src, cp)}`);
    }
  }
  for (const path of [...source.keys()].sort()) {
    if (isContractPath(path, spec) && !listed.has(path)) problems.push(`${path}: new in ${spec.source}, not in the copy (drift)`);
  }
  return problems;
}

/**
 * The first directory at or above `start` for which `hasSource(dir)` is true, or null.
 * `parent(dir)` returns the parent directory; the walk stops when it stops changing.
 */
export function findUp(start: string, hasSource: (dir: string) => boolean, parent: (dir: string) => string): string | null {
  let dir = start;
  for (;;) {
    if (hasSource(dir)) return dir;
    const up = parent(dir);
    if (up === dir) return null;
    dir = up;
  }
}
