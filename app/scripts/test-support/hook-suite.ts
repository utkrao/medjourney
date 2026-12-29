// The commit-hook tests (T-048), run once per layout by scripts/hooks-whole-folder.test.ts
// and scripts/hooks-app-only.test.ts. Every commit and merge goes through the real hooks
// in a throwaway repository (test-support/hook-repo.ts). Each part has its own repository;
// the parts run side by side, and the tests inside a part run in order.

import assert from 'node:assert/strict';
import { chmodSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { FAKE_TOKEN, type HookRepo, type Layout, makeHookRepo, run, type Run, TRAILER } from './hook-repo.ts';

const esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Every "walk: <source> found in <dir>" line of a commit's output. */
function walks(out: string): Map<string, string> {
  return new Map([...out.matchAll(/^walk: (\S+) found in (.+)$/gm)].map((m) => [m[1] ?? '', m[2] ?? '']));
}

type Ctx = { repo: HookRepo; initial: Run };

/** One part: its own repository (made in `before`; first commit through the hooks if `hooked`), its tests in order. */
function part(layout: Layout, name: string, hooked: boolean, body: (ctx: Ctx) => void): void {
  describe(name, { concurrency: false }, () => {
    const ctx = {} as Ctx;
    before(async () => Object.assign(ctx, await makeHookRepo(layout, hooked)));
    after(() => ctx.repo?.cleanup());
    body(ctx);
  });
}

function passes(r: Run, what: string): void {
  assert.equal(r.status, 0, `${what} should pass:\n${r.out}`);
  assert.match(r.out, /stub gate: ran in /, `${what}: the gate did not run\n${r.out}`);
  assert.doesNotMatch(r.out, /BLOCKED/, r.out);
}

async function blocked(ctx: Ctx, r: Run, why: RegExp, head: string, cwd?: string): Promise<void> {
  assert.notEqual(r.status, 0, `should be blocked:\n${r.out}`);
  assert.match(r.out, why, r.out);
  assert.equal(await ctx.repo.head(cwd), head, 'HEAD moved');
}

/** Unstages everything, restores the tracked `other` file and removes `paths` (from `cwd`). */
async function tidy(ctx: Ctx, paths: readonly string[], cwd?: string): Promise<void> {
  const where = cwd ?? ctx.repo.top;
  await ctx.repo.git(['reset', '-q'], where);
  await ctx.repo.git(['checkout', '--', ctx.repo.other], where);
  for (const p of paths) rmSync(join(where, p), { recursive: true, force: true });
}

async function stage(ctx: Ctx, rel: string, text: string, force = false): Promise<void> {
  ctx.repo.write(rel, text);
  const add = await ctx.repo.git(force ? ['add', '-f', rel] : ['add', rel]);
  assert.equal(add.status, 0, add.out);
}

export function hookSuite(layout: Layout): void {
  const outside = layout === 'whole-folder' ? 'outside app/' : 'in docs/';
  describe(`commit hooks, ${layout} layout`, { concurrency: true }, () => {
    part(layout, 'clean commits, and commits blocked by message or path', true, (ctx) => {
      test('a clean commit passes; the hooks ran and the snapshot scan covered the whole commit', async () => {
        passes(ctx.initial, 'the first commit');
        // The snapshot scan names the export's top folder: in the whole-folder layout that is the
        // folder above app/, so files outside app/ are scanned too.
        assert.match(ctx.initial.out, /^secret scan: \d+ path\(s\) clean under \S+\/mj-precommit\.\w+$/m, ctx.initial.out);
        await stage(ctx, ctx.repo.other, 'Synthetic notes, second version.\n');
        passes(await ctx.repo.commit('docs(test): a clean change'), 'a clean commit');
      });

      test('blocked: a missing trailer (commit-msg)', async () => {
        const head = await ctx.repo.head();
        await stage(ctx, ctx.repo.other, 'Synthetic notes, unsigned version.\n');
        await blocked(ctx, await ctx.repo.commit('docs(test): no trailer', { trailer: false }), /BLOCKED \(commit-msg\)/, head);
        await tidy(ctx, []);
      });

      test('blocked: a staged .env inside app/, added with -f past the .gitignore', async () => {
        const head = await ctx.repo.head();
        const rel = `${ctx.repo.prefix}.env`;
        ctx.repo.write(rel, 'SYNTHETIC=1\n');
        assert.notEqual((await ctx.repo.git(['add', rel])).status, 0, 'the .gitignore should refuse a plain git add');
        assert.equal((await ctx.repo.git(['add', '-f', rel])).status, 0);
        await blocked(ctx, await ctx.repo.commit('chore(test): staged .env'), new RegExp(`BLOCKED: ${esc(rel)}: environment file`), head);
        await tidy(ctx, [rel]);
      });

      if (layout === 'whole-folder') {
        test('blocked: a staged .env outside app/ (top and ops/)', async () => {
          const head = await ctx.repo.head();
          await stage(ctx, '.env', 'SYNTHETIC=1\n', true);
          await stage(ctx, 'ops/.env.local', 'SYNTHETIC=1\n', true);
          const r = await ctx.repo.commit('chore(test): staged .env outside app/');
          await blocked(ctx, r, /BLOCKED: \.env: environment file/, head);
          assert.match(r.out, /BLOCKED: ops\/\.env\.local: environment file/);
          await tidy(ctx, ['.env', 'ops/.env.local']);
        });
      }
    });

    part(layout, 'commits the snapshot gate blocks or passes', false, (ctx) => {
      test(`blocked: a key-like string in a staged file ${outside}`, async () => {
        const head = await ctx.repo.head();
        await stage(ctx, ctx.repo.other, `Synthetic notes.\nkey: ${FAKE_TOKEN}\n`);
        const why = new RegExp(`BLOCKED: ${esc(ctx.repo.other)}:2: possible GitHub token`);
        await blocked(ctx, await ctx.repo.commit('docs(test): key-like string'), why, head);
        await tidy(ctx, []);
      });

      test('blocked: a key-like string in a file force-added under an ignored build folder', async () => {
        const head = await ctx.repo.head();
        const rel = `${ctx.repo.prefix}dist/bundle.js`;
        await stage(ctx, rel, `const k = "${FAKE_TOKEN}";\n`, true);
        const why = new RegExp(`BLOCKED: ${esc(rel)}:1: possible GitHub token`);
        await blocked(ctx, await ctx.repo.commit('build(test): forced build output'), why, head);
        await tidy(ctx, [`${ctx.repo.prefix}dist`]);
      });

      test('blocked: a failing gate', async () => {
        const head = await ctx.repo.head();
        await stage(ctx, `${ctx.repo.prefix}GATE-FAIL`, 'staged\n');
        const r = await ctx.repo.commit('test(test): failing gate');
        await blocked(ctx, r, /stub gate: GATE-FAIL is in the snapshot/, head);
        assert.match(r.out, new RegExp(`pre-commit: BLOCKED: ${esc(ctx.repo.prefix)}scripts/check\\.sh failed on the staged snapshot`));
        await tidy(ctx, [`${ctx.repo.prefix}GATE-FAIL`]);
      });

      test('blocked: a key-like string in a staged entry with the skip-worktree bit (T-055 S-1)', async () => {
        const head = await ctx.repo.head();
        const rel = `${dirname(ctx.repo.other)}/skip-worktree.md`;
        await stage(ctx, rel, `key: ${FAKE_TOKEN}\n`);
        assert.equal((await ctx.repo.git(['update-index', '--skip-worktree', rel])).status, 0);
        const why = new RegExp(`BLOCKED: ${esc(rel)}:1: possible GitHub token`);
        await blocked(ctx, await ctx.repo.commit('docs(test): key in a skip-worktree entry'), why, head);
        await ctx.repo.git(['update-index', '--no-skip-worktree', rel]);
        await tidy(ctx, [rel]);
      });

      test('blocked: a failing gate from a staged entry with the skip-worktree bit (T-055 S-1)', async () => {
        const head = await ctx.repo.head();
        const rel = `${ctx.repo.prefix}GATE-FAIL`;
        await stage(ctx, rel, 'staged, skip-worktree\n');
        assert.equal((await ctx.repo.git(['update-index', '--skip-worktree', rel])).status, 0);
        await blocked(ctx, await ctx.repo.commit('test(test): failing gate, skip-worktree'), /stub gate: GATE-FAIL is in the snapshot/, head);
        await ctx.repo.git(['update-index', '--no-skip-worktree', rel]);
        await tidy(ctx, [rel]);
      });

      test('a staged fix passes while unstaged and untracked breakage in the working tree is ignored', async () => {
        await stage(ctx, ctx.repo.other, 'Synthetic notes, fixed.\n');
        ctx.repo.write(ctx.repo.other, `Synthetic notes.\nkey: ${FAKE_TOKEN}\n`);
        ctx.repo.write(`${ctx.repo.prefix}GATE-FAIL`, 'untracked\n');
        passes(await ctx.repo.commit('docs(test): staged fix'), 'a staged fix');
        await tidy(ctx, [`${ctx.repo.prefix}GATE-FAIL`]);
      });

      test('the gate reads the staged content: a staged key-like string with a clean working copy is blocked', async () => {
        const head = await ctx.repo.head();
        await stage(ctx, ctx.repo.other, `key: ${FAKE_TOKEN}\n`);
        ctx.repo.write(ctx.repo.other, 'Clean working copy.\n');
        await blocked(ctx, await ctx.repo.commit('docs(test): staged key'), /possible GitHub token/, head);
        await tidy(ctx, []);
      });
    });

    part(layout, 'source walks and merges', true, (ctx) => {
      if (layout === 'whole-folder') {
        test('the manifest and synthetic-data walks find the staged Sprint-1/planner, Sprint-2/api and Phase-0 lists', () => {
          const found = walks(ctx.initial.out);
          assert.equal(found.size, 4, ctx.initial.out);
          const snapshot = new RegExp(`^${esc(join(ctx.repo.top, '.git'))}/mj-precommit\\.\\w+$`);
          for (const [source, dir] of found) assert.match(dir, snapshot, source);
        });
      } else {
        test('in the snapshot the walks stop at the export, so nothing above app/ is read; they warn and skip (T-055 S-7)', () => {
          const found = walks(ctx.initial.out);
          assert.equal(found.size, 4, ctx.initial.out);
          for (const [source, dir] of found) assert.equal(dir, 'nowhere', source);
        });
      }

      test('merge: a clean merge passes through pre-merge-commit; a merge result that fails the gate is blocked', async () => {
        const { repo } = ctx;
        assert.equal((await repo.git(['switch', '-q', '-c', 'side'])).status, 0);
        await stage(ctx, `${repo.prefix}side.md`, 'Synthetic side change.\n');
        passes(await repo.commit('docs(test): side change'), 'a commit on the side branch');
        assert.equal((await repo.git(['switch', '-q', 'main'])).status, 0);
        await stage(ctx, repo.other, 'Synthetic notes on main.\n');
        passes(await repo.commit('docs(test): main change'), 'a commit on main');
        const merged = await repo.hooked(['merge', '--no-ff', '--no-edit', '-m', `merge(side): synthetic merge\n\n${TRAILER}\n`, 'side']);
        passes(merged, 'a clean merge');
        const parents = (await repo.git(['rev-list', '--parents', '-n', '1', 'HEAD'])).out.trim().split(' ');
        assert.equal(parents.length, 3, 'a merge commit');

        // A branch committed without the hooks flag (so no hooks ran) carries GATE-FAIL; the merge gate catches it.
        assert.equal((await repo.git(['switch', '-q', '-c', 'unhooked'])).status, 0);
        await stage(ctx, `${repo.prefix}GATE-FAIL`, 'committed without hooks\n');
        assert.equal((await repo.git(['commit', '-q', '-m', `test(test): no hooks\n\n${TRAILER}\n`])).status, 0);
        assert.equal((await repo.git(['switch', '-q', 'main'])).status, 0);
        const head = await repo.head();
        const r = await repo.hooked(['merge', '--no-ff', '--no-edit', '-m', `merge(unhooked): synthetic merge\n\n${TRAILER}\n`, 'unhooked']);
        await blocked(ctx, r, /stub gate: GATE-FAIL is in the snapshot/, head);
        assert.equal((await repo.git(['merge', '--abort'])).status, 0);
      });

      if (layout === 'whole-folder') {
        test('a source folder removed from the index is not read from the working tree: the walk warns and skips (T-055 S-7)', async () => {
          assert.equal((await ctx.repo.git(['rm', '-r', '-q', '--cached', 'Sprint-1/planner'])).status, 0);
          const r = await ctx.repo.commit('chore(test): Sprint-1/planner leaves the index', { walk: true });
          passes(r, 'a commit that removes Sprint-1/planner from the index (the working tree keeps it)');
          const found = walks(r.out);
          assert.equal(found.get('Sprint-1/planner'), 'nowhere', r.out);
          assert.match(found.get('Sprint-2/api') ?? '', /\/mj-precommit\.\w+$/, r.out);
        });
      }
    });

    part(layout, "check-hooks.sh, the gate's hooks step", false, (ctx) => {
      const otherLayout = layout === 'whole-folder' ? 'scripts/hooks' : 'app/scripts/hooks';
      const checkHooks = (top?: string): Promise<Run> =>
        run('sh', [join(top ?? ctx.repo.top, ctx.repo.prefix, 'scripts', 'check-hooks.sh')], ctx.repo.base, ctx.repo.env);
      const setLocal = async (value: string | null): Promise<void> => {
        const args = value === null ? ['config', '--local', '--unset', 'core.hooksPath'] : ['config', '--local', 'core.hooksPath', value];
        assert.equal((await ctx.repo.git(args)).status, 0);
      };

      test("an unset core.hooksPath passes, and the message prints this layout's flag", async () => {
        const r = await checkHooks();
        assert.equal(r.status, 0, r.out);
        const flag = esc(ctx.repo.flag);
        assert.match(r.out, new RegExp(`^hooks ready in ${flag}; \\.git/config hooksPath: unset\\. Commit and merge with: git -c core\\.hooksPath=${flag} \\.\\.\\.$`, 'm'));
      });

      test("core.hooksPath equal to the hooks folder's path from the top passes; the other layout's path or an absolute path fails", async () => {
        await setLocal(ctx.repo.flag);
        let r = await checkHooks();
        assert.equal(r.status, 0, r.out);
        assert.match(r.out, new RegExp(`hooksPath: ${esc(ctx.repo.flag)}\\.`));
        for (const wrong of [otherLayout, join(ctx.repo.top, ctx.repo.flag)]) {
          await setLocal(wrong);
          r = await checkHooks();
          assert.equal(r.status, 1, r.out);
          assert.match(r.out, new RegExp(`sets core\\.hooksPath=${esc(wrong)}: remove it \\(F-22: pass -c core\\.hooksPath=${esc(ctx.repo.flag)} per command\\)`));
        }
        await setLocal(null);
      });

      test('a hook that is not executable fails', async () => {
        const hook = join(ctx.repo.top, ctx.repo.prefix, 'scripts', 'hooks', 'pre-merge-commit');
        chmodSync(hook, 0o644);
        try {
          const r = await checkHooks();
          assert.equal(r.status, 1, r.out);
          assert.match(r.out, /scripts\/hooks\/pre-merge-commit is missing or not executable/);
        } finally {
          chmodSync(hook, 0o755);
        }
      });

      test('a linked worktree prints the same flag', async () => {
        const add = await ctx.repo.git(['worktree', 'add', '-q', '.worktrees/T-901', '-b', 'T-901', 'main']);
        assert.equal(add.status, 0, add.out);
        const r = await checkHooks(join(ctx.repo.top, '.worktrees', 'T-901'));
        assert.equal(r.status, 0, r.out);
        assert.match(r.out, new RegExp(`Commit and merge with: git -c core\\.hooksPath=${esc(ctx.repo.flag)} `));
        assert.equal((await ctx.repo.git(['worktree', 'remove', '--force', '.worktrees/T-901'])).status, 0);
      });
    });

    part(layout, 'linked worktrees and the --tree scan', false, (ctx) => {
      const wt = (): string => join(ctx.repo.top, '.worktrees', 'T-900');

      test('a linked worktree in .worktrees/<task> commits through its own hooks and snapshot', async () => {
        const { repo } = ctx;
        const add = await repo.git(['worktree', 'add', '-q', '.worktrees/T-900', '-b', 'T-900', 'main']);
        assert.equal(add.status, 0, add.out);
        repo.write(repo.other, 'Synthetic notes from a worktree.\n', wt());
        await repo.git(['add', repo.other], wt());
        const r = await repo.commit('docs(test): commit from a linked worktree', { cwd: wt(), walk: true });
        passes(r, 'a commit from a linked worktree');
        const snapshots = `${esc(join(repo.top, '.git', 'worktrees', 'T-900'))}/mj-precommit\\.\\w+`;
        assert.match(r.out, new RegExp(`stub gate: ran in ${snapshots}`), r.out);
        const found = walks(r.out);
        assert.equal(found.size, 4, r.out);
        for (const [source, dir] of found) {
          if (layout === 'whole-folder') assert.match(dir, new RegExp(`^${snapshots}$`), source);
          else assert.equal(dir, 'nowhere', source); // T-055 S-7: the snapshot walk stops at the export
        }
        // From the worktree's own working tree (no snapshot), the walk finds that worktree's own copies.
        const direct = walks((await run('node', [join(wt(), repo.prefix, 'scripts', 'where.ts')], wt(), repo.env)).out);
        assert.equal(direct.size, 4);
        for (const [source, dir] of direct) assert.equal(dir, layout === 'whole-folder' ? wt() : dirname(repo.top), source);

        const head = await repo.head(wt());
        repo.write(repo.other, 'Synthetic notes from a worktree, unsigned.\n', wt());
        await repo.git(['add', repo.other], wt());
        const unsigned = await repo.commit('docs(test): no trailer in a worktree', { cwd: wt(), trailer: false });
        await blocked(ctx, unsigned, /BLOCKED \(commit-msg\)/, head, wt());
        await tidy(ctx, [], wt());
      });

      test('--tree scans the whole work tree from its top, never .worktrees/, and ignores git location variables', async () => {
        const { repo } = ctx;
        const scan = (from: string, env: NodeJS.ProcessEnv = repo.env): Promise<Run> =>
          run('node', [join(from, repo.prefix, 'scripts', 'scan-secrets.ts'), '--tree'], from, env);
        const untracked = join(dirname(repo.other), 'untracked.md');
        repo.write(untracked, `key: ${FAKE_TOKEN}\n`, wt());

        let r = await scan(repo.top);
        assert.equal(r.status, 0, r.out);
        assert.match(r.out, new RegExp(`clean under ${esc(repo.top)}$`, 'm'));
        // A hook's environment in the worktree (GIT_DIR, GIT_INDEX_FILE) doesn't redirect the main tree's scan.
        const gitDir = join(repo.top, '.git', 'worktrees', 'T-900');
        r = await scan(repo.top, { ...repo.env, GIT_DIR: gitDir, GIT_INDEX_FILE: join(gitDir, 'index') });
        assert.equal(r.status, 0, r.out);
        assert.match(r.out, new RegExp(`clean under ${esc(repo.top)}$`, 'm'));

        // The worktree's own scan covers the worktree, from its own top.
        r = await scan(wt());
        assert.equal(r.status, 1, r.out);
        assert.match(r.out, new RegExp(`BLOCKED: ${esc(untracked)}:1: possible GitHub token`));

        repo.write(untracked, `key: ${FAKE_TOKEN}\n`);
        r = await scan(repo.top);
        assert.equal(r.status, 1, r.out);
        assert.match(r.out, new RegExp(`BLOCKED: ${esc(untracked)}:1: possible GitHub token`));
        rmSync(join(repo.top, untracked));
        assert.equal((await repo.git(['worktree', 'remove', '--force', '.worktrees/T-900'])).status, 0);
      });
    });
  });
}
