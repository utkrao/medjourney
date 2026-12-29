// Secret scan (WP-01; T-048). Network-free. Rules live in scripts/lib/secret-scan.ts.
//
//   node scripts/scan-secrets.ts --staged-paths  staged paths only, anywhere in the repository (pre-commit,
//                                                before the snapshot). Run it inside the work tree: the
//                                                hook runs it from the top, with git's own variables.
//   node scripts/scan-secrets.ts --tree          the whole work tree that holds this app/ folder, listed from
//                                                its top: tracked + untracked, non-ignored files, paths and
//                                                contents (scripts/check.sh, and so CI)
//   node scripts/scan-secrets.ts --dir [<path>]  every file under <path>: paths and contents. <path> must hold
//                                                this app/ folder. The pre-commit hook passes the top of its
//                                                index export, where every file is staged content, so only
//                                                .git and symbolic links are skipped there. Without
//                                                <path>: this app/ folder, skipping SKIP_DIRS (lib/repo.ts).
//
// Exit code 1 if anything is found. Output names files, lines and rules, never the matched text.
// Paths are printed from the scanned root: the top of the work tree or of the export.

import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { EXPORT_SKIP_DIRS, repoRoot, walkFiles } from './lib/repo.ts';
import { checkPath, isBinary, scanText } from './lib/secret-scan.ts';

/**
 * Git's location variables. A hook gets some of them from git (GIT_INDEX_FILE; GIT_DIR in a
 * linked worktree), and a git call made from app/ with them set takes app/ for the top of the
 * work tree. `--tree` removes them, so git finds the work tree from app/ itself.
 */
export const GIT_LOCATION_VARS = [
  'GIT_DIR',
  'GIT_WORK_TREE',
  'GIT_INDEX_FILE',
  'GIT_PREFIX',
  'GIT_OBJECT_DIRECTORY',
  'GIT_ALTERNATE_OBJECT_DIRECTORIES',
  'GIT_COMMON_DIR',
] as const;

/** `env` without git's location variables. */
export function withoutGitLocation(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const out: NodeJS.ProcessEnv = { ...env };
  for (const name of GIT_LOCATION_VARS) delete out[name];
  return out;
}

function git(args: readonly string[], cwd: string, env: NodeJS.ProcessEnv = process.env): string | null {
  try {
    const out = execFileSync('git', [...args], { cwd, env, maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
    return out.toString('utf8');
  } catch {
    return null;
  }
}

const nulList = (out: string | null): string[] | null => (out === null ? null : out.split('\0').filter((p) => p !== ''));

/** The top of the work tree that holds `dir`, as git finds it from `dir` (location variables removed); null outside git. */
export function workTreeTop(dir: string): string | null {
  const out = git(['rev-parse', '--show-toplevel'], dir, withoutGitLocation(process.env));
  return out === null || out.trim() === '' ? null : realpathSync(out.trim());
}

/** True if `inner` is `outer` or below it (both real paths). */
function holds(outer: string, inner: string): boolean {
  const rel = relative(outer, inner);
  return rel === '' || (!isAbsolute(rel) && rel.split(sep)[0] !== '..');
}

/** The folder `--dir <arg>` scans: a real folder that holds this app/ folder, or null. */
export function dirRoot(arg: string): string | null {
  let dir: string;
  try {
    dir = realpathSync(resolve(arg));
    if (!statSync(dir).isDirectory()) return null;
  } catch {
    return null;
  }
  return holds(dir, realpathSync(repoRoot)) ? dir : null;
}

/** Problems found in `paths` (relative to `root`); contents are read only when `readContent` is true. */
export function scan(root: string, paths: readonly string[], readContent: boolean): string[] {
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
      bytes = readFileSync(join(root, path));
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
  let root = repoRoot;
  let paths: string[] | null;
  let readContent = true;
  if (mode === '--staged-paths' && argv.length === 1) {
    // Git names index paths from the top of the work tree; --no-relative overrides a diff.relative setting.
    paths = nulList(git(['diff', '--cached', '--name-only', '-z', '--no-relative', '--diff-filter=ACMR'], process.cwd()));
    readContent = false;
    root = process.cwd();
  } else if (mode === '--tree' && argv.length === 1) {
    const top = workTreeTop(repoRoot);
    if (top === null || !holds(top, realpathSync(repoRoot))) {
      console.error(`BLOCKED: git could not find the work tree that holds ${repoRoot}; run inside the repository`);
      return 1;
    }
    root = top;
    paths = nulList(git(['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--full-name'], top, withoutGitLocation(process.env)));
  } else if (mode === '--dir' && argv.length <= 2) {
    const arg = argv[1];
    if (arg === undefined) {
      paths = walkFiles(repoRoot);
    } else {
      const dir = dirRoot(arg);
      if (dir === null) {
        console.error(`BLOCKED: --dir ${arg}: not a folder that holds ${repoRoot}`);
        return 1;
      }
      root = dir;
      paths = walkFiles(dir, '', EXPORT_SKIP_DIRS);
    }
  } else {
    console.error('usage: node scripts/scan-secrets.ts --staged-paths | --tree | --dir [<path>]');
    return 2;
  }
  if (paths === null) {
    console.error(`BLOCKED: git could not list files in ${root}; run inside the repository`);
    return 1;
  }
  const problems = scan(root, paths, readContent);
  if (problems.length === 0) {
    console.log(`secret scan: ${paths.length} path(s) clean under ${root}`);
    return 0;
  }
  for (const p of problems) console.error(`BLOCKED: ${p}`);
  console.error('Remove it from the commit. If a real key was exposed, the founder rotates it (01-security-baseline Part A).');
  return 1;
}

if (import.meta.main) process.exitCode = main(process.argv.slice(2));
