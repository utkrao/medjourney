// Throwaway git repositories for the hook tests (T-048), in the OS temp folder.
//
// Two layouts:
// - 'whole-folder': the repository is the MedJourney folder and app/ is a subfolder (F-34);
//   commits and merges pass `-c core.hooksPath=app/scripts/hooks`.
// - 'app-only': app/ is the repository, inside a plain folder that holds Sprint-1/planner,
//   Sprint-2/api and the Phase-0 lists (the layout before F-34); `-c core.hooksPath=scripts/hooks`.
//
// Each repository gets the real hooks and secret-scan, commit-message, manifest and
// synthetic-data scripts from this app/ folder, but a stub check.sh, so a test commit never
// runs the real suite (no recursion). The stub runs the real check.sh's snapshot secret-scan
// line (copied from scripts/check.sh, so the two can't drift), prints where the manifest and
// synthetic-data walks find their sources (for a commit made with `walk: true`), and fails
// while a GATE-FAIL file is in the snapshot.
//
// Git is isolated: every inherited GIT_* variable is removed (a test that runs inside a real
// commit inherits GIT_INDEX_FILE, and GIT_CONFIG_PARAMETERS with core.hooksPath, from git),
// so are MJ_* and NODE_TEST_CONTEXT; no global or system config, HOME in the throwaway folder,
// an explicit identity, and `-c core.hooksPath=…` passed explicitly on every commit and merge.
// Key-like strings are built at run time from zero-filled parts.

import { spawn } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { repoRoot } from '../lib/repo.ts';

export type Layout = 'whole-folder' | 'app-only';

export const TRAILER = 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>';

/** A zero-filled GitHub-token-shaped string, assembled at run time (never a real key). */
export const FAKE_TOKEN: string = ['gh', 'p_', '0'.repeat(36)].join('');

/** Real files copied into the throwaway app/ folder, relative to app/. */
export const COPIED: readonly string[] = [
  'scripts/hooks/pre-commit',
  'scripts/hooks/commit-msg',
  'scripts/hooks/pre-merge-commit',
  'scripts/check-hooks.sh',
  'scripts/check-commit-msg.ts',
  'scripts/lib/commit-msg.ts',
  'scripts/scan-secrets.ts',
  'scripts/lib/secret-scan.ts',
  'scripts/lib/repo.ts',
  'scripts/check-manifest.ts',
  'scripts/lib/manifest.ts',
  'scripts/check-synthetic.ts',
  'scripts/lib/synthetic.ts',
];

/** Folders and lists the gate's walks look for above app/ (Sprint-1/planner, Sprint-2/api, Phase-0/06, /07). */
export const WALKED: readonly string[] = [
  'Sprint-1/planner/README.md',
  'Sprint-2/api/README.md',
  'Phase-0/06-Mumbai-Hospital-Targets.md',
  'Phase-0/07-Kolkata-Hospital-Targets.md',
];

const IGNORE = '.env\n.env.*\n!.env.example\n.worktrees/\ndist/\n';

/** The one snapshot secret-scan step of the real scripts/check.sh, verbatim. */
export function realSnapshotScanLine(): string {
  const text = readFileSync(join(repoRoot, 'scripts', 'check.sh'), 'utf8');
  const lines = text.split('\n').filter((l) => /^\s*step .*node scripts\/scan-secrets\.ts --dir\b/.test(l));
  if (lines.length !== 1) throw new Error(`scripts/check.sh: expected one snapshot secret-scan step, found ${lines.length}`);
  return (lines[0] ?? '').trim();
}

export function stubCheck(): string {
  return [
    '#!/bin/sh',
    '# Stub gate for the hook tests (T-048): never runs the real suite.',
    'set -u',
    'cd "$(dirname "$0")/.." || exit 2',
    'failed=0',
    'step() { shift; "$@" || failed=1; }',
    'echo "stub gate: ran in $(pwd -P)"',
    realSnapshotScanLine(),
    'if [ "${HOOK_TEST_WALK:-0}" = 1 ]; then node scripts/where.ts || failed=1; fi',
    'if [ -e GATE-FAIL ]; then',
    '  echo "stub gate: GATE-FAIL is in the snapshot"',
    '  failed=1',
    'fi',
    'exit "$failed"',
    '',
  ].join('\n');
}

const WHERE = `import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { findSourceRoot } from './check-manifest.ts';
import { HOSPITAL_LISTS } from './check-synthetic.ts';
import { API_SPEC, CONTRACTS_SPEC, findUp } from './lib/manifest.ts';
import { repoRoot, walkParent } from './lib/repo.ts';
for (const spec of [CONTRACTS_SPEC, API_SPEC]) console.log(\`walk: \${spec.source} found in \${findSourceRoot(repoRoot, spec) ?? 'nowhere'}\`);
for (const list of HOSPITAL_LISTS) console.log(\`walk: \${list} found in \${findUp(repoRoot, (d) => existsSync(join(d, list)), walkParent()) ?? 'nowhere'}\`);
`;

/**
 * The environment for a nested git: no inherited GIT_* or MJ_* variable (GIT_DIR,
 * GIT_INDEX_FILE, GIT_CONFIG_PARAMETERS, GIT_CONFIG_COUNT/KEY_n/VALUE_n, MJ_CHECK_SNAPSHOT, …)
 * and no NODE_TEST_CONTEXT; no global or system git config; HOME and XDG_CONFIG_HOME in `home`.
 */
export function isolatedEnv(home: string, env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const out: NodeJS.ProcessEnv = {};
  for (const [name, value] of Object.entries(env)) {
    if (name.startsWith('GIT_') || name.startsWith('MJ_') || name === 'NODE_TEST_CONTEXT') continue;
    out[name] = value;
  }
  out.GIT_CONFIG_GLOBAL = '/dev/null';
  out.GIT_CONFIG_NOSYSTEM = '1';
  out.HOME = home;
  out.XDG_CONFIG_HOME = join(home, '.config');
  return out;
}

export type Run = { status: number; out: string };

export type HookRepo = {
  layout: Layout;
  /** The throwaway folder; `cleanup` removes it. */
  base: string;
  /** Top of the main work tree (real path). */
  top: string;
  /** "app/" in the whole-folder layout, "" when app/ is the repository root. */
  prefix: string;
  /** The core.hooksPath for this layout: the hooks folder's path from the top of the work tree. */
  flag: string;
  /** A tracked text file outside app/ (whole-folder) or, in the app-only layout, outside scripts/. */
  other: string;
  env: NodeJS.ProcessEnv;
  /** Plain git (no hooks), in `cwd` (default: top). */
  git(args: readonly string[], cwd?: string): Promise<Run>;
  /** git with `-c core.hooksPath=<flag>`: the way agents commit and merge (F-22). */
  hooked(args: readonly string[], cwd?: string, extraEnv?: NodeJS.ProcessEnv): Promise<Run>;
  /**
   * A commit through the hooks; the message ends with the trailer unless `trailer` is false.
   * With `walk`, the stub gate also prints where the manifest and synthetic-data walks look.
   */
  commit(summary: string, opts?: { trailer?: boolean; cwd?: string; walk?: boolean }): Promise<Run>;
  write(rel: string, text: string, cwd?: string): void;
  head(cwd?: string): Promise<string>;
  cleanup(): void;
};

/** Runs a command without blocking, so the parts of a suite can run side by side; stdout and stderr together. */
export function run(cmd: string, args: readonly string[], cwd: string, env: NodeJS.ProcessEnv): Promise<Run> {
  return new Promise((resolve) => {
    let out = '';
    let done = false;
    const finish = (status: number): void => {
      if (!done) resolve({ status, out });
      done = true;
    };
    const child = spawn(cmd, [...args], { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.on('data', (d: Buffer) => (out += d.toString('utf8')));
    child.stderr.on('data', (d: Buffer) => (out += d.toString('utf8')));
    child.on('error', (err) => {
      out += String(err);
      finish(-1);
    });
    child.on('close', (code) => finish(code ?? -1));
  });
}

const IDENTITY = ['-c', 'user.name=MedJourney hook test', '-c', 'user.email=hook-test@medjourney.invalid', '-c', 'commit.gpgsign=false'];

/**
 * Builds a repository in `layout` and makes its first commit (`initial`): through the hooks,
 * with the walk report, when `hooked` is true; otherwise a plain commit, to save time.
 */
export async function makeHookRepo(layout: Layout, hooked = true): Promise<{ repo: HookRepo; initial: Run }> {
  const base = realpathSync(mkdtempSync(join(tmpdir(), `mj-hooks-${layout}-`)));
  const folder = join(base, layout === 'whole-folder' ? 'repo' : 'folder');
  const top = layout === 'whole-folder' ? folder : join(folder, 'app');
  const app = join(folder, 'app');
  const prefix = layout === 'whole-folder' ? 'app/' : '';
  const env = isolatedEnv(base);
  mkdirSync(join(base, '.config'), { recursive: true });

  const put = (path: string, text: string): void => {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  };
  for (const rel of COPIED) {
    const target = join(app, rel);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(join(repoRoot, rel), target);
    chmodSync(target, statSync(join(repoRoot, rel)).mode & 0o777);
  }
  put(join(app, 'scripts', 'check.sh'), stubCheck());
  put(join(app, 'scripts', 'where.ts'), WHERE);
  put(join(app, '.gitignore'), IGNORE);
  put(join(app, 'README.md'), '# Synthetic app for the hook tests\n');
  for (const rel of WALKED) put(join(folder, rel), 'Synthetic placeholder for the hook tests.\n');
  const other = layout === 'whole-folder' ? 'ops/notes.md' : 'docs/notes.md';
  put(join(top, other), 'Synthetic notes for the hook tests.\n');
  if (layout === 'whole-folder') put(join(top, '.gitignore'), IGNORE);

  const flag = `${prefix}scripts/hooks`;
  const repo: HookRepo = {
    layout,
    base,
    top,
    prefix,
    flag,
    other,
    env,
    git: (args, cwd = top) => run('git', [...IDENTITY, ...args], cwd, env),
    hooked: (args, cwd = top, extraEnv = {}) => run('git', [...IDENTITY, '-c', `core.hooksPath=${flag}`, ...args], cwd, { ...env, ...extraEnv }),
    commit: (summary, opts = {}) => {
      const message = opts.trailer === false ? `${summary}\n\nSynthetic test commit.\n` : `${summary}\n\nSynthetic test commit.\n\n${TRAILER}\n`;
      return repo.hooked(['commit', '-m', message], opts.cwd ?? top, opts.walk === true ? { HOOK_TEST_WALK: '1' } : {});
    },
    write: (rel, text, cwd = top) => put(join(cwd, rel), text),
    head: async (cwd = top) => (await run('git', ['rev-parse', 'HEAD'], cwd, env)).out.trim(),
    cleanup: () => rmSync(base, { recursive: true, force: true }),
  };
  const init = await repo.git(['init', '-q', '-b', 'main']);
  if (init.status !== 0) throw new Error(`git init failed: ${init.out}`);
  await repo.git(['add', '-A']);
  const summary = 'chore(test): synthetic repository for the hook tests';
  const initial = hooked
    ? await repo.commit(summary, { walk: true })
    : await repo.git(['commit', '-q', '-m', `${summary}\n\n${TRAILER}\n`]);
  if (initial.status !== 0) throw new Error(`the first commit failed: ${initial.out}`);
  return { repo, initial };
}
