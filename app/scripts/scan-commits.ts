// Secret scan of the commits a push or pull request adds (T-049 fix pass; T-055 S-5). Network-free.
// CI's check.sh scans the head tree only, so a key added in one commit and removed in the next
// would pass it and stay in the pushed history (a commit made without the hooks flag runs no
// hooks). This applies the gate's own path and content rules (scripts/lib/secret-scan.ts) to every
// file each commit adds or changes, over the same commits as the trailer check (check-trailers.ts).
//
//   node scripts/scan-commits.ts                  in GitHub Actions: the range check-trailers.ts uses
//   node scripts/scan-commits.ts <revision>...    any commits git rev-list takes, e.g. origin/main..HEAD
//
// Each commit is compared with its first parent (a root commit with nothing), so a merge is checked
// for everything it brings in. A file is read once per content and path, at the oldest commit that
// has it. Binary contents are skipped as in the gate; submodule entries have no content.
// Output names the commit, the path and the line, never the matched text.
// Exit code 1 if anything is found or git fails; 2 for a usage error.

import { execFileSync } from 'node:child_process';
import { resolveRange } from './check-trailers.ts';
import { repoRoot } from './lib/repo.ts';
import { checkPath, isBinary, scanText } from './lib/secret-scan.ts';
import { withoutGitLocation, workTreeTop } from './scan-secrets.ts';

export type Change = { path: string; blob: string };

function git(top: string, args: readonly string[], env: NodeJS.ProcessEnv, input?: string): Buffer {
  return execFileSync('git', [...args], {
    cwd: top,
    env: withoutGitLocation(env),
    input,
    maxBuffer: 1024 * 1024 * 1024,
    stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'],
  });
}

/** The commits `revisions` name, oldest first, each with its first parent (null for a root commit). */
export function commitsOf(top: string, revisions: readonly string[], env: NodeJS.ProcessEnv): { sha: string; parent: string | null }[] {
  const out = git(top, ['rev-list', '--reverse', '--parents', '--end-of-options', ...revisions], env).toString('utf8');
  return out
    .split('\n')
    .filter((l) => l !== '')
    .map((l) => {
      const [sha = '', parent] = l.split(' ');
      return { sha, parent: parent ?? null };
    });
}

/** Files the commit adds or changes against `parent` (no rename detection), with their new blob. */
export function changesOf(top: string, sha: string, parent: string | null, env: NodeJS.ProcessEnv): Change[] {
  const range = parent === null ? ['--root', sha] : [parent, sha];
  const tokens = git(top, ['diff-tree', '-r', '-z', '--no-commit-id', '--no-renames', '--diff-filter=AMT', ...range], env)
    .toString('utf8')
    .split('\0');
  const changes: Change[] = [];
  for (let i = 0; i + 1 < tokens.length; i += 2) {
    // ":<old mode> <new mode> <old blob> <new blob> <status>", then the path
    const [, newMode = '', , newBlob = ''] = (tokens[i] ?? '').replace(/^:/, '').split(' ');
    if (newMode === '160000') continue; // a submodule: no content here
    changes.push({ path: tokens[i + 1] ?? '', blob: newBlob });
  }
  return changes;
}

/** Blob contents by SHA, read in one `git cat-file --batch`. */
export function readBlobs(top: string, blobs: readonly string[], env: NodeJS.ProcessEnv): Map<string, Buffer> {
  const out = new Map<string, Buffer>();
  if (blobs.length === 0) return out;
  const buf = git(top, ['cat-file', '--batch'], env, blobs.map((b) => `${b}\n`).join(''));
  let at = 0;
  for (const blob of blobs) {
    const eol = buf.indexOf(0x0a, at);
    const header = buf.subarray(at, eol).toString('utf8'); // "<sha> blob <size>"
    const size = Number(header.split(' ')[2]);
    if (!Number.isInteger(size)) throw new Error(`git cat-file: unexpected answer for ${blob}: ${header}`);
    out.set(blob, buf.subarray(eol + 1, eol + 1 + size));
    at = eol + 1 + size + 1;
  }
  return out;
}

/** Findings for the commits `revisions` name: "<sha> <path>[:<line>]: <why>", never the matched text. */
export function scanCommits(top: string, revisions: readonly string[], env: NodeJS.ProcessEnv): { commits: number; files: number; problems: string[] } {
  const commits = commitsOf(top, revisions, env);
  const todo: { sha: string; change: Change }[] = [];
  const seen = new Set<string>();
  for (const c of commits) {
    for (const change of changesOf(top, c.sha, c.parent, env)) {
      const key = `${change.blob}\0${change.path}`;
      if (seen.has(key)) continue;
      seen.add(key);
      todo.push({ sha: c.sha, change });
    }
  }
  const pathOk = todo.filter(({ change }) => checkPath(change.path) === null);
  const contents = readBlobs(top, [...new Set(pathOk.map(({ change }) => change.blob))], env);
  const problems: string[] = [];
  for (const { sha, change } of todo) {
    const where = `${sha.slice(0, 12)} ${change.path}`;
    const why = checkPath(change.path);
    if (why !== null) {
      problems.push(`${where}: ${why}`);
      continue;
    }
    const bytes = contents.get(change.blob);
    if (bytes === undefined || isBinary(bytes)) continue;
    for (const f of scanText(bytes.toString('utf8'))) problems.push(`${where}:${f.line}: possible ${f.label}`);
  }
  return { commits: commits.length, files: todo.length, problems };
}

export function main(argv: readonly string[], env: NodeJS.ProcessEnv = process.env, top: string | null = workTreeTop(repoRoot)): number {
  const range = resolveRange('scan-commits.ts', argv, env, top);
  if (typeof range === 'number' || top === null) return typeof range === 'number' ? range : 1;
  let result: ReturnType<typeof scanCommits>;
  try {
    result = scanCommits(top, range.revisions, env);
  } catch {
    console.error(`BLOCKED: git could not read the commits for ${range.label}; CI needs the full history (fetch-depth: 0)`);
    return 1;
  }
  if (result.problems.length === 0) {
    console.log(`commit scan: ${result.commits} commit(s), ${result.files} added or changed file(s) clean (${range.label})`);
    return 0;
  }
  for (const p of result.problems) console.error(`BLOCKED: ${p}`);
  console.error(
    `commit scan: ${result.problems.length} finding(s) in ${result.commits} commit(s) (${range.label}). A later commit that removes it does not take it out of the history: the CEO decides how the branch is replaced (agents never force-push). If a real key was exposed, the founder rotates it (01-security-baseline Part A).`,
  );
  return 1;
}

if (import.meta.main) process.exitCode = main(process.argv.slice(2));
