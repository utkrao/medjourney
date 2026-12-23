// Contract copy and SHA-256 manifest rules (WP-02; 05-build-plan.md §1, §3).
// Pure functions: file bytes in, manifest or problems out. File access lives in
// scripts/check-manifest.ts.
//
// contracts/v1.3/ is a frozen copy of Sprint-1/planner/{schemas,examples,rules,
// safety,prompts} (not evals/: WP-09 copies those). It is never edited in place:
// a spec change goes to Sprint-1/planner/ first, with a version bump, and is
// copied into a new contracts/<version>/ folder.

import { createHash } from 'node:crypto';

export const CONTRACTS_VERSION = 'v1.3';
export const CONTRACTS_DIR = `contracts/${CONTRACTS_VERSION}`;
export const SOURCE_DIR = 'Sprint-1/planner';
export const COPIED_FOLDERS = ['schemas', 'examples', 'rules', 'safety', 'prompts'] as const;
export const MANIFEST_FILE = 'MANIFEST.json';

/** OS clutter that is never part of a contract and never counts as drift. */
const IGNORED_NAMES: ReadonlySet<string> = new Set(['.DS_Store', 'Thumbs.db']);

export type ManifestEntry = { path: string; bytes: number; sha256: string };

export type Manifest = {
  manifest_version: 1;
  contracts_version: string;
  source: string;
  folders: string[];
  note: string;
  files: ManifestEntry[];
};

/** `sha256:<hex>` of the bytes (the `sha256:` prefix keeps the synthetic-data scan off hex digits). */
export function sha256(bytes: Uint8Array): string {
  return `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
}

/** True if a repo-relative path belongs in the copy: inside a copied folder and not OS clutter. */
export function isContractPath(rel: string): boolean {
  const segments = rel.split('/');
  const top = segments[0] ?? '';
  const base = segments[segments.length - 1] ?? '';
  return segments.length > 1 && (COPIED_FOLDERS as readonly string[]).includes(top) && !IGNORED_NAMES.has(base);
}

/** The manifest for a set of files (paths relative to the contracts folder). Sorted by path. */
export function buildManifest(files: ReadonlyMap<string, Uint8Array>): Manifest {
  const entries = [...files.entries()]
    .filter(([path]) => isContractPath(path))
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([path, bytes]) => ({ path, bytes: bytes.length, sha256: sha256(bytes) }));
  return {
    manifest_version: 1,
    contracts_version: CONTRACTS_VERSION,
    source: SOURCE_DIR,
    folders: [...COPIED_FOLDERS],
    note: 'Frozen copy. Never edit these files here: change Sprint-1/planner first (with a version bump), then copy into a new contracts/<version>/ folder.',
    files: entries,
  };
}

/** Serialised manifest: two-space JSON with a final newline, so re-serialising is byte-stable. */
export function serialiseManifest(manifest: Manifest): string {
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

/** Parses and shape-checks MANIFEST.json. Throws with a reason on anything unexpected. */
export function parseManifest(text: string): Manifest {
  const raw: unknown = JSON.parse(text);
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new Error('manifest is not a JSON object');
  const m = raw as Record<string, unknown>;
  if (m['manifest_version'] !== 1) throw new Error('manifest_version must be 1');
  if (m['contracts_version'] !== CONTRACTS_VERSION) {
    throw new Error(`contracts_version is ${String(m['contracts_version'])}, expected ${CONTRACTS_VERSION}`);
  }
  if (!Array.isArray(m['files'])) throw new Error('files must be an array');
  const seen = new Set<string>();
  for (const entry of m['files'] as unknown[]) {
    const e = entry as Record<string, unknown>;
    if (typeof e?.['path'] !== 'string' || typeof e['bytes'] !== 'number' || typeof e['sha256'] !== 'string') {
      throw new Error('every file entry needs path (string), bytes (number) and sha256 (string)');
    }
    if (!/^sha256:[0-9a-f]{64}$/.test(e['sha256'])) throw new Error(`${e['path']}: sha256 must be sha256:<64 hex>`);
    if (!isContractPath(e['path'])) throw new Error(`${e['path']}: not inside a copied folder`);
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
export function compareCopyToManifest(manifest: Manifest, copy: ReadonlyMap<string, Uint8Array>): string[] {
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
    if (isContractPath(path) && !listed.has(path)) problems.push(`${path}: in the copy but not listed in ${MANIFEST_FILE}`);
  }
  return problems;
}

/**
 * Problems between the copy and the source folder (Sprint-1/planner): a file that
 * changed, appeared or disappeared in the source since the copy. Each is drift: copy
 * the new version into a new contracts/<version>/ folder instead of editing this one.
 * An edited copy (source still matches the manifest) is located to the byte here.
 */
export function compareCopyToSource(manifest: Manifest, source: ReadonlyMap<string, Uint8Array>, copy: ReadonlyMap<string, Uint8Array>): string[] {
  const problems: string[] = [];
  const listed = new Set(manifest.files.map((e) => e.path));
  for (const entry of manifest.files) {
    const src = source.get(entry.path);
    if (src === undefined) {
      problems.push(`${entry.path}: no longer in ${SOURCE_DIR} (drift)`);
      continue;
    }
    const cp = copy.get(entry.path);
    if (sha256(src) !== entry.sha256) {
      const at = cp === undefined ? '' : ` (first difference at byte offset ${firstDifference(src, cp)})`;
      problems.push(`${entry.path}: ${SOURCE_DIR} has changed since the copy${at} (drift)`);
    } else if (cp !== undefined && firstDifference(src, cp) !== -1) {
      problems.push(`${entry.path}: the copy was edited; first difference from ${SOURCE_DIR} at byte offset ${firstDifference(src, cp)}`);
    }
  }
  for (const path of [...source.keys()].sort()) {
    if (isContractPath(path) && !listed.has(path)) problems.push(`${path}: new in ${SOURCE_DIR}, not in the copy (drift)`);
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
