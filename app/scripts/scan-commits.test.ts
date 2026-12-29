// scripts/scan-commits.ts (T-055 S-5): the gate's secret-scan rules over every file the commits of a
// push or pull request add or change, in a throwaway repository in the OS temp folder. Its commits
// are made with plain git (no hooks), as commits made with the wrong hooks flag would be. The key-like
// string is built at run time from zero-filled parts. Git is isolated as in the hook tests.

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, describe, test, type TestContext } from 'node:test';
import { MAIN_REF } from './check-trailers.ts';
import { main, scanCommits } from './scan-commits.ts';
import { FAKE_TOKEN, isolatedEnv, TRAILER } from './test-support/hook-repo.ts';

describe('scan-commits in a throwaway repository', () => {
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'mj-scan-commits-')));
  const top = join(base, 'repo');
  // No inherited GITHUB_* variables: in GitHub Actions they would describe the real run.
  const env = Object.fromEntries(Object.entries(isolatedEnv(base)).filter(([name]) => !name.startsWith('GITHUB_')));
  const sha: Record<string, string> = {};
  const git = (...args: string[]): string =>
    execFileSync('git', ['-c', 'user.name=MedJourney scan test', '-c', 'user.email=scan-test@medjourney.invalid', '-c', 'commit.gpgsign=false', ...args], {
      cwd: top,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    }).toString('utf8').trim();
  const put = (rel: string, text: string | Buffer): void => {
    mkdirSync(dirname(join(top, rel)), { recursive: true });
    writeFileSync(join(top, rel), text);
  };
  const commit = (name: string): void => {
    git('commit', '-q', '-m', `docs(test): ${name}\n\n${TRAILER}\n`);
    sha[name] = git('rev-parse', 'HEAD');
  };
  const short = (name: string): string => (sha[name] ?? '').slice(0, 12);
  const capture = (t: TestContext): string[] => {
    const lines: string[] = [];
    t.mock.method(console, 'log', (...a: unknown[]) => lines.push(a.join(' ')));
    t.mock.method(console, 'error', (...a: unknown[]) => lines.push(a.join(' ')));
    return lines;
  };

  before(() => {
    // base ← origin/main; then: key added (key-add), key removed (key-rm), .env added and removed,
    // a clean change, a binary file with a key-shaped run after a NUL, and on a side branch an
    // "evil" merge whose only key comes from the merge itself.
    mkdirSync(top);
    git('init', '-q', '-b', 'main');
    put('ops/notes.md', 'Synthetic notes.\n');
    git('add', '-A');
    commit('base');
    git('update-ref', `refs/remotes/${MAIN_REF}`, sha.base ?? '');
    put('ops/notes.md', `Synthetic notes.\nkey: ${FAKE_TOKEN}\n`);
    git('add', '-A');
    commit('key-add');
    put('ops/notes.md', 'Synthetic notes.\n');
    git('add', '-A');
    commit('key-rm');
    put('app/.env', 'SYNTHETIC=1\n');
    git('add', '-f', 'app/.env');
    commit('env-add');
    git('rm', '-q', '--cached', 'app/.env');
    rmSync(join(top, 'app/.env'));
    commit('env-rm');
    put('docs/clean.md', 'Synthetic and clean.\n');
    git('add', '-A');
    commit('clean');
    put('design/blob.bin', Buffer.concat([Buffer.from([0, 1, 2]), Buffer.from(` ${FAKE_TOKEN}\n`)]));
    git('add', '-A');
    commit('binary');
    git('switch', '-q', '-c', 'side', sha.base ?? '');
    put('docs/side.md', 'Synthetic side change.\n');
    git('add', '-A');
    commit('side');
    git('switch', '-q', 'main');
    git('merge', '-q', '--no-ff', '--no-commit', 'side');
    put('docs/side.md', `Synthetic side change.\nmerged: ${FAKE_TOKEN}\n`);
    git('add', '-A');
    commit('evil-merge');
  });
  after(() => rmSync(base, { recursive: true, force: true }));

  test('a key added in one commit and removed in the next is found, by commit, path and line (QA X16)', (t) => {
    const out = capture(t);
    assert.equal(main([`${MAIN_REF}..${sha['key-rm']}`], env, top), 1);
    const text = out.join('\n');
    assert.match(text, new RegExp(`BLOCKED: ${short('key-add')} ops/notes\\.md:2: possible GitHub token`));
    assert.doesNotMatch(text, new RegExp(`BLOCKED: ${short('key-rm')}`), 'the removing commit adds nothing to report');
    assert.ok(!text.includes(FAKE_TOKEN), 'the matched text is never printed');
  });

  test('a path the rules forbid is found even after a later commit removes it', (t) => {
    const out = capture(t);
    assert.equal(main([`${sha['key-rm']}..${sha['env-rm']}`], env, top), 1);
    assert.match(out.join('\n'), new RegExp(`BLOCKED: ${short('env-add')} app/\\.env: environment file`));
  });

  test('clean commits pass; binary contents are skipped as in the gate', (t) => {
    const out = capture(t);
    assert.equal(main([`${sha['env-rm']}..${sha.binary}`], env, top), 0);
    assert.match(out.join('\n'), /commit scan: 2 commit\(s\), 2 added or changed file\(s\) clean/);
  });

  test('a merge is checked for what it brings in against its first parent, so a key added in the merge itself is found', () => {
    const { problems } = scanCommits(top, [`${sha.binary}..${sha['evil-merge']}`], env);
    assert.deepEqual(problems, [`${short('evil-merge')} docs/side.md:2: possible GitHub token (ghp_…, github_pat_…)`]);
  });

  test('in GitHub Actions it scans the same commits as the trailer check (a push to a branch: not on origin/main)', (t) => {
    capture(t);
    const path = join(base, 'event.json');
    writeFileSync(path, JSON.stringify({ before: sha['key-add'] }));
    const actions = { ...env, GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/heads/feature', GITHUB_SHA: sha['key-rm'] ?? '', GITHUB_EVENT_PATH: path };
    assert.equal(main([], actions, top), 1, '"before" is ignored on a branch: every commit not on origin/main is scanned');
  });

  test('outside GitHub Actions it needs a range; a range git cannot list is blocked', (t) => {
    const out = capture(t);
    assert.equal(main([], env, top), 2);
    assert.equal(main(['no-such-branch'], env, top), 1);
    assert.match(out.join('\n'), /BLOCKED: git could not read the commits for no-such-branch/);
  });
});
