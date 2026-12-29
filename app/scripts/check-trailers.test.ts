// scripts/check-trailers.ts (T-049; C-52): which commits a push or pull request adds, and the
// commit-msg rule over them, in a throwaway repository in the OS temp folder. Its commits are made
// with plain git (no hooks): one of them deliberately has no trailer, as a commit made with the
// wrong hooks flag would. Git is isolated as in the hook tests (test-support/hook-repo.ts).

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test, type TestContext } from 'node:test';
import { eventFromEnv, type GithubEvent, main, MAIN_REF, rangeFor } from './check-trailers.ts';
import { isolatedEnv, TRAILER } from './test-support/hook-repo.ts';

const A = 'a'.repeat(40);
const B = 'b'.repeat(40);
const C = 'c'.repeat(40);

describe('rangeFor: the commits a push or pull request adds', () => {
  const has = (sha: string): boolean => sha === A;
  const push = (ref: string, sha: string, before?: string): GithubEvent => (before === undefined ? { name: 'push', ref, sha } : { name: 'push', ref, sha, before });

  test("pull request: the head commit's ancestors not on origin/main, never GitHub's merge commit", () => {
    assert.deepEqual(rangeFor({ name: 'pull_request', ref: 'refs/pull/7/merge', sha: C, prHeadSha: B }, has).revisions, [B, `^${MAIN_REF}`]);
  });
  test('push to main: the pushed range', () => {
    assert.deepEqual(rangeFor(push('refs/heads/main', B, A), has).revisions, [`${A}..${B}`]);
  });
  test("push to main: the whole history when 'before' is zeros or not in the repository", () => {
    assert.deepEqual(rangeFor(push('refs/heads/main', B, '0'.repeat(40)), has).revisions, [B]);
    assert.deepEqual(rangeFor(push('refs/heads/main', B, C), has).revisions, [B]);
    assert.deepEqual(rangeFor(push('refs/heads/main', B), has).revisions, [B]);
  });
  test('push to another branch: the commits not on origin/main, whatever "before" is', () => {
    assert.deepEqual(rangeFor(push('refs/heads/T-049', B, A), has).revisions, [B, `^${MAIN_REF}`]);
    assert.match(rangeFor(push('refs/heads/T-049', B, A), has).label, /push to T-049/);
  });
  test('anything else is refused', () => {
    assert.throws(() => rangeFor({ name: 'pull_request', ref: 'refs/pull/7/merge', sha: C }, has), /head\.sha/);
    assert.throws(() => rangeFor({ name: 'workflow_dispatch', ref: 'refs/heads/main', sha: B }, has), /not one the workflow runs on/);
    assert.throws(() => rangeFor(push('refs/heads/main', 'HEAD'), has), /commit SHA/);
  });
});

describe('check-trailers in a throwaway repository', () => {
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'mj-trailers-')));
  const top = join(base, 'repo');
  // No inherited GITHUB_* variables: in GitHub Actions they would describe the real run, not this repository.
  const env = Object.fromEntries(Object.entries(isolatedEnv(base)).filter(([name]) => !name.startsWith('GITHUB_')));
  const sha: Record<string, string> = {};
  const git = (...args: string[]): string =>
    execFileSync('git', ['-c', 'user.name=MedJourney trailer test', '-c', 'user.email=trailer-test@medjourney.invalid', '-c', 'commit.gpgsign=false', ...args], {
      cwd: top,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    }).toString('utf8').trim();
  const commit = (name: string, trailer: boolean): void => {
    writeFileSync(join(top, `${name}.md`), `Synthetic ${name}.\n`);
    git('add', `${name}.md`);
    git('commit', '-q', '-m', trailer ? `docs(test): ${name}\n\n${TRAILER}\n` : `docs(test): ${name}\n\nNo trailer.\n`);
    sha[name] = git('rev-parse', 'HEAD');
  };
  const capture = (t: TestContext): string[] => {
    const lines: string[] = [];
    t.mock.method(console, 'log', (...a: unknown[]) => lines.push(a.join(' ')));
    t.mock.method(console, 'error', (...a: unknown[]) => lines.push(a.join(' ')));
    return lines;
  };
  /** main() as GitHub Actions runs it, for one event. */
  const inActions = (name: string, ref: string, githubSha: string, payload: object): number => {
    const path = join(base, `event-${name}-${githubSha.slice(0, 7)}.json`);
    writeFileSync(path, JSON.stringify(payload));
    return main([], { ...env, GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: name, GITHUB_REF: ref, GITHUB_SHA: githubSha, GITHUB_EVENT_PATH: path }, top);
  };

  before(() => {
    // c1 ← origin/main, c2 pushed to main after it; feature: f1 (trailer), f2 (none);
    // pr-merge: GitHub-style merge of f1 into origin/main, with no trailer.
    mkdirSync(top);
    git('init', '-q', '-b', 'main');
    commit('c1', true);
    git('update-ref', `refs/remotes/${MAIN_REF}`, sha.c1 ?? '');
    commit('c2', true);
    git('switch', '-q', '-c', 'feature');
    commit('f1', true);
    commit('f2', false);
    git('switch', '-q', '--detach', sha.c1 ?? '');
    git('merge', '-q', '--no-ff', '-m', 'Merge f1 into main (GitHub pull request merge commit)', sha.f1 ?? '');
    sha.merge = git('rev-parse', 'HEAD');
    git('switch', '-q', 'feature');
  });
  after(() => rmSync(base, { recursive: true, force: true }));

  test('a range where every commit has the trailer passes', (t) => {
    const out = capture(t);
    assert.equal(main([`${MAIN_REF}..${sha.f1}`], env, top), 0);
    assert.match(out.join('\n'), /trailers: 2 commit\(s\) checked .*every one ends with the trailer/);
  });

  test('a commit without the trailer fails, named by SHA and subject', (t) => {
    const out = capture(t);
    assert.equal(main([`${MAIN_REF}..${sha.f2}`], env, top), 1);
    const text = out.join('\n');
    assert.match(text, new RegExp(`BLOCKED: ${(sha.f2 ?? '').slice(0, 12)} "docs\\(test\\): f2": the last non-empty line must be exactly`));
    assert.match(text, /1 of 3 commit\(s\) fail the commit-msg rule/);
  });

  test('push to main: only the pushed range; the whole history after a first push', (t) => {
    const out = capture(t);
    assert.equal(inActions('push', 'refs/heads/main', sha.c2 ?? '', { before: sha.c1 }), 0);
    assert.match(out.join('\n'), /1 commit\(s\) checked \(push to main, /);
    assert.equal(inActions('push', 'refs/heads/main', sha.c2 ?? '', { before: '0'.repeat(40) }), 0);
    assert.match(out.join('\n'), /2 commit\(s\) checked \(push to main, whole history/);
  });

  test('push to a branch: every commit not on origin/main', (t) => {
    capture(t);
    assert.equal(inActions('push', 'refs/heads/feature', sha.f1 ?? '', { before: sha.c2 }), 0);
    assert.equal(inActions('push', 'refs/heads/feature', sha.f2 ?? '', { before: sha.f1 }), 1, 'f2 has no trailer');
  });

  test("pull request: the head's commits, not GitHub's merge commit (which has no trailer)", (t) => {
    capture(t);
    assert.equal(inActions('pull_request', 'refs/pull/1/merge', sha.merge ?? '', { pull_request: { head: { sha: sha.f1 } } }), 0);
    assert.equal(inActions('pull_request', 'refs/pull/1/merge', sha.merge ?? '', { pull_request: { head: { sha: sha.f2 } } }), 1);
  });

  test('outside GitHub Actions it needs a range; a range git cannot list is blocked', (t) => {
    const out = capture(t);
    assert.equal(main([], env, top), 2);
    assert.equal(main(['no-such-branch'], env, top), 1);
    assert.match(out.join('\n'), /BLOCKED: git could not list the commits for no-such-branch/);
  });

  test('eventFromEnv reads the event file; a missing variable is refused', () => {
    const path = join(base, 'event.json');
    writeFileSync(path, JSON.stringify({ before: A, pull_request: { head: { sha: B } } }));
    const ev = eventFromEnv({ GITHUB_EVENT_NAME: 'pull_request', GITHUB_REF: 'refs/pull/1/merge', GITHUB_SHA: C, GITHUB_EVENT_PATH: path });
    assert.deepEqual(ev, { name: 'pull_request', ref: 'refs/pull/1/merge', sha: C, before: A, prHeadSha: B });
    assert.throws(() => eventFromEnv({ GITHUB_EVENT_NAME: 'push' }), /must all be set/);
  });
});
