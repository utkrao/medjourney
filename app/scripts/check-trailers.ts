// Commit-trailer check for CI (T-049; C-52). Network-free. The rule is scripts/lib/commit-msg.ts,
// the same one the commit-msg hook applies. In the whole-folder repository a commit made with the
// old `-c core.hooksPath=scripts/hooks`, or without the flag, runs no hooks at all (git gives no
// warning), so CI checks every commit a push or pull request adds.
//
//   node scripts/check-trailers.ts                  in GitHub Actions: the commits this push or pull
//                                                   request adds (GITHUB_EVENT_NAME, GITHUB_REF,
//                                                   GITHUB_SHA and the event file GITHUB_EVENT_PATH)
//   node scripts/check-trailers.ts <revision>...    any commits git rev-list takes, e.g. origin/main..HEAD
//
// Which commits, in GitHub Actions (the checkout needs the full history, fetch-depth: 0):
// - pull request: the pull request's head commit and its ancestors that aren't on origin/main
//   (never GitHub's own merge commit, which has no trailer);
// - push to main: the pushed range, before..after; the whole history of main when `before` is
//   all zeros or isn't in the repository;
// - push to any other branch: the pushed commit and its ancestors that aren't on origin/main.
// Merge commits count like any other commit (the CEO's merges carry the trailer).
// Exit code 1 if a commit fails or git can't list the commits; 2 for a usage error.

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { checkCommitMessage } from './lib/commit-msg.ts';
import { repoRoot } from './lib/repo.ts';
import { withoutGitLocation, workTreeTop } from './scan-secrets.ts';

/** The branch every other branch is measured against, as the CI checkout names it. */
export const MAIN_REF = 'origin/main';

export type GithubEvent = { name: string; ref: string; sha: string; before?: string; prHeadSha?: string };

export type Range = { revisions: string[]; label: string };

const isSha = (s: string | undefined): s is string => s !== undefined && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(s);
const isZero = (s: string): boolean => /^0+$/.test(s);

/** The commits to check for one GitHub event. `hasCommit` says whether a SHA is in the repository. */
export function rangeFor(ev: Readonly<GithubEvent>, hasCommit: (sha: string) => boolean): Range {
  if (ev.name === 'pull_request') {
    if (!isSha(ev.prHeadSha)) throw new Error('pull_request event without pull_request.head.sha');
    return { revisions: [ev.prHeadSha, `^${MAIN_REF}`], label: `pull request head ${ev.prHeadSha.slice(0, 7)}, commits not on ${MAIN_REF}` };
  }
  if (ev.name === 'push') {
    if (!isSha(ev.sha)) throw new Error('push event without a commit SHA (GITHUB_SHA)');
    if (ev.ref === 'refs/heads/main') {
      if (isSha(ev.before) && !isZero(ev.before) && hasCommit(ev.before)) {
        return { revisions: [`${ev.before}..${ev.sha}`], label: `push to main, ${ev.before.slice(0, 7)}..${ev.sha.slice(0, 7)}` };
      }
      return { revisions: [ev.sha], label: `push to main, whole history to ${ev.sha.slice(0, 7)} (no earlier push to compare with)` };
    }
    return { revisions: [ev.sha, `^${MAIN_REF}`], label: `push to ${ev.ref.replace(/^refs\/heads\//, '')}, commits not on ${MAIN_REF}` };
  }
  throw new Error(`event ${JSON.stringify(ev.name)} is not one the workflow runs on (push, pull_request)`);
}

/** The GitHub event from Actions' own variables and event file. */
export function eventFromEnv(env: NodeJS.ProcessEnv): GithubEvent {
  const { GITHUB_EVENT_NAME: name, GITHUB_REF: ref, GITHUB_SHA: sha, GITHUB_EVENT_PATH: path } = env;
  if (name === undefined || ref === undefined || sha === undefined || path === undefined) {
    throw new Error('GITHUB_EVENT_NAME, GITHUB_REF, GITHUB_SHA and GITHUB_EVENT_PATH must all be set');
  }
  const payload = JSON.parse(readFileSync(path, 'utf8')) as { before?: unknown; pull_request?: { head?: { sha?: unknown } } };
  const ev: GithubEvent = { name, ref, sha };
  if (typeof payload.before === 'string') ev.before = payload.before;
  const head = payload.pull_request?.head?.sha;
  if (typeof head === 'string') ev.prHeadSha = head;
  return ev;
}

export type Commit = { sha: string; message: string };

/** The commits `revisions` name, newest first, read in the work tree `top`; null if git fails. */
export function listCommits(top: string, revisions: readonly string[], env: NodeJS.ProcessEnv): Commit[] | null {
  try {
    const out = execFileSync('git', ['log', '-z', '--format=%H%n%B', '--end-of-options', ...revisions], {
      cwd: top,
      env: withoutGitLocation(env),
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    }).toString('utf8');
    return out
      .split('\0')
      .filter((r) => r !== '')
      .map((r) => {
        const i = r.indexOf('\n');
        return i < 0 ? { sha: r, message: '' } : { sha: r.slice(0, i), message: r.slice(i + 1) };
      });
  } catch {
    return null;
  }
}

export function hasCommitIn(top: string, env: NodeJS.ProcessEnv): (sha: string) => boolean {
  return (sha) => {
    try {
      execFileSync('git', ['cat-file', '-e', `${sha}^{commit}`], { cwd: top, env: withoutGitLocation(env), stdio: 'ignore' });
      return true;
    } catch {
      return false;
    }
  };
}

/**
 * The commits a CI check covers: the revisions on the command line, or in GitHub Actions the
 * event's range (rangeFor). Shared with scripts/scan-commits.ts, so both checks see the same commits.
 * Prints the reason and returns an exit code (1 blocked, 2 usage) when there is no range.
 */
export function resolveRange(script: string, argv: readonly string[], env: NodeJS.ProcessEnv, top: string | null): Range | number {
  if (top === null) {
    console.error(`BLOCKED: git could not find the work tree that holds ${repoRoot}`);
    return 1;
  }
  if (argv.length > 0) return { revisions: [...argv], label: argv.join(' ') };
  if (env.GITHUB_ACTIONS === 'true') {
    try {
      return rangeFor(eventFromEnv(env), hasCommitIn(top, env));
    } catch (err) {
      console.error(`BLOCKED: ${(err as Error).message}`);
      return 1;
    }
  }
  console.error(`usage: node scripts/${script} <revision>...   (e.g. origin/main..HEAD; no arguments only in GitHub Actions)`);
  return 2;
}

export function main(argv: readonly string[], env: NodeJS.ProcessEnv = process.env, top: string | null = workTreeTop(repoRoot)): number {
  const range = resolveRange('check-trailers.ts', argv, env, top);
  if (typeof range === 'number' || top === null) return typeof range === 'number' ? range : 1;
  const commits = listCommits(top, range.revisions, env);
  if (commits === null) {
    console.error(`BLOCKED: git could not list the commits for ${range.label}; CI needs the full history (fetch-depth: 0)`);
    return 1;
  }
  const failing = commits.flatMap((c) => {
    const verdict = checkCommitMessage(c.message);
    const subject = c.message.split('\n')[0] ?? '';
    return verdict.ok ? [] : [`${c.sha.slice(0, 12)} "${subject}": ${verdict.reason}`];
  });
  if (failing.length === 0) {
    console.log(`trailers: ${commits.length} commit(s) checked (${range.label}); every one ends with the trailer`);
    return 0;
  }
  for (const f of failing) console.error(`BLOCKED: ${f}`);
  console.error(`trailers: ${failing.length} of ${commits.length} commit(s) fail the commit-msg rule (${range.label}). Convention: docs/git-workflow.md §2`);
  return 1;
}

if (import.meta.main) process.exitCode = main(process.argv.slice(2));
