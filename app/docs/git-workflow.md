# Git workflow

**For:** every engineering agent, the CEO (merges) and the founder. *WP-01, 23 Dec 2026; F-22 adopted 24 Dec 2026; whole-folder repository commands T-048, 29 Dec 2026.* Sources: handbook §4, decisions F-12, C-16, F-22, F-34, F-36, F-40 and F-42, `Sprint-1/engineering/03-lifting-F-04.md` §2, `Sprint-2/SPRINT-PLAN.md` §2.

## 1. Branches, CI and merges (F-36(2))

- The repository is the founder's private GitHub repository (F-34). Agents work on branches and push them; GitHub Actions runs the trailer check, the commit secret scan and `sh app/scripts/check.sh` on every push and pull request (`.github/workflows/check.yml`, T-049); the CEO merges into `main` only after QA and a green run; the founder can review any change (F-36(2); F-42(2) applies the same in the current environment). Merge locally with the hooks flag (§4): a merge or squash made on GitHub's website doesn't end with the trailer, so the trailer step fails the next run on `main`. In the founder's setup, previews hold synthetic data only and every production deploy needs the founder's explicit go-ahead (F-36(3)); *current environment only (F-42):* no deploys. Repository, GitHub and account settings (enabling Actions, branch protection) and any new cloud or third-party account are the founder's (handbook §8).
- *Current environment only (F-42):* specialists don't push, fetch or use `gh`; the CEO pushes branches and relays the Actions result for a head SHA. No branch is deleted.
- Never rewrite shared history (`main`, or a branch someone else is reviewing): no force-push. Never use `--no-verify`. If a hook blocks you, fix the cause.
- Tags: none yet in the whole-folder repository (WP-02's `contracts-v1.3` tag stayed in the old local repository).

## 2. Commit convention

```
<type>(<scope>): <summary>

<body: what changed and why; the WP number; every deviation from the specs, or "Deviations: none">

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

- **type:** `feat`, `fix`, `test`, `docs`, `build` (tooling, gate, hooks, package files), `chore` (tree, housekeeping), `refactor`, `merge` (CEO merges).
- **scope:** the area, e.g. `money`, `rules`, `gate`, `adr`, or the task ID for merges (`merge(T-022)`).
- **summary:** imperative, ≤ 72 characters for the whole first line.
- **body:** lists every deviation from the specs (05 build plan, contracts, data model). The reviewer checks it.
- **Last line, exactly:** `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. The commit-msg hook blocks anything else.
- Small, meaningful commits. One dependency per commit (WP-12 onwards).

Non-interactive form (agents have no editor; the `-c` flag runs the hooks, §3). In the whole-folder repository the flag is `app/scripts/hooks` from any folder of the work tree, `app/` included:

```sh
git -c core.hooksPath=app/scripts/hooks commit -F - <<'MSG'
feat(money): add outward rounding to 10 units

WP-02. Deviations: none.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
MSG
```

## 3. Hooks

Hooks live in `app/scripts/hooks/` and are versioned with the code. **They run only when the command passes the flag** (F-22, kept by F-40): `-c core.hooksPath=app/scripts/hooks` in the whole-folder repository (F-34), or `-c core.hooksPath=scripts/hooks` in a clone of `app/` on its own. Git reads a relative hooks path from the top of the work tree, whatever the current folder, so **in the whole-folder repository `scripts/hooks` names a folder that doesn't exist and git silently runs no hooks**. The repository config never sets `core.hooksPath`, so nothing agent-written runs automatically when anyone runs git without the flag: the founder's own git, an editor, any other tool (F-22's safety reason, kept by F-40(2)). Because a commit made without the flag, or with the wrong one, runs no hooks, CI checks the trailer on every commit a push or pull request adds (C-52; `scripts/check-trailers.ts`) and runs the secret-scan rules on every file each of those commits adds or changes (T-055 S-5; `scripts/scan-commits.ts`), so a key added and then removed still turns the run red. **Every agent `git commit` and `git merge` passes the flag.** `scripts/check.sh` (its hooks step, `scripts/check-hooks.sh`) checks that the hooks exist and are executable, that `.git/config` leaves `core.hooksPath` unset or sets exactly the layout's path, and prints the flag to use.

The hooks find `app/` from their own path, not from the current folder, so the same files work in both layouts (T-048). Every git call in them runs at the top of the work tree.

| Hook | Runs | Blocks |
|---|---|---|
| `pre-commit` | `scripts/scan-secrets.ts --staged-paths` over every staged path in the repository, then exports the whole index to a temporary folder inside the git dir and runs `scripts/check.sh` in the export's `app/` folder | `.env*` paths anywhere in the repository (only a file named exactly `.env.example` passes), key and certificate files, reserved names; then anything `check.sh` fails, including key-like strings in the staged contents of every file in the commit (inside and outside `app/`, force-added build output too) and failing tests |
| `commit-msg` | `scripts/check-commit-msg.ts` | A message whose last non-empty line isn't the trailer, or that has no summary line |
| `pre-merge-commit` | Same as `pre-commit` | A merge result that fails the gate |

Because the gate runs on the exported index, unstaged edits and untracked files can't make a broken commit pass, and the manifest and synthetic-data steps compare with the staged `Sprint-1/planner`, `Sprint-2/api` and `Phase-0` lists. Stage everything the commit needs. `sh app/scripts/check.sh` from the top of the repository runs the same gate as `sh scripts/check.sh` from `app/`; outside the snapshot its secret scan lists the whole work tree from its top (tracked and untracked, non-ignored files), as CI does (T-049).

## 4. Parallel builders, reviews and merges (C-16)

**One builder at a time works on `main`.** Builders who run in parallel each get a worktree and a branch in **`<repository root>/.worktrees/<task>`** (T-048): next to `app/`, gitignored by the root `.gitignore`. Each worktree is a whole copy of the folder, so its `app/` finds its own `Sprint-1/planner`, `Sprint-2/api` and `Phase-0` lists. The test run (it globs `app/`'s code roots only), every walk (`.worktrees` is skipped at any depth) and the main tree's secret scan never enter it. Worktrees made earlier in `app/.worktrees/` still work and stay ignored; make new ones at the root.

**Builder (parallel run):**

```sh
cd <repository root>                           # the main worktree: the folder with app/, ops/, Sprint-*/
git worktree add .worktrees/T-022 -b T-022 main
cd .worktrees/T-022
# build, then: sh app/scripts/check.sh
git add <files>
git -c core.hooksPath=app/scripts/hooks commit -F - <<'MSG' ... MSG   # hooks run on this branch's own app/scripts/hooks
git log --oneline main..T-022                  # report the branch and head SHA to the CEO
```

**Reviewer (cross-review or QA):** check the exact SHA under review in a detached worktree, never the moving branch.

```sh
cd <repository root>
git worktree add --detach .worktrees/review-T-022 <sha>
cd .worktrees/review-T-022 && sh app/scripts/check.sh
# review; write findings to ops/reviews/T-<id>-cross-review.md in the main worktree
cd ../.. && git worktree remove .worktrees/review-T-022
```

**CEO only: merge after acceptance.**

```sh
cd <repository root>                           # main worktree, on main, clean
git -c core.hooksPath=app/scripts/hooks merge --no-ff T-022 -F - <<'MSG'
merge(T-022): WP-03 rules D1-D20 and WP-04 cost engine

Accepted after cross-review <ref> and QA <ref>.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
MSG
git worktree remove .worktrees/T-022
git branch -d T-022                            # founder's setup; current environment only (F-42): no branch is deleted
```

With the flag, `git merge` runs `pre-merge-commit` and `commit-msg`, so the merge result passes the same gate. Nobody else merges into `main`.

**Notes:**
- In a worktree, the relative `-c core.hooksPath=app/scripts/hooks` resolves to that worktree's own `app/scripts/hooks`. A branch that weakens a hook or `check.sh` therefore runs its weakened gate, locally and in CI (which runs the branch's own files). Reviewers read every diff under `app/scripts/` and `.github/`.
- The checks that look for `Sprint-1/planner`, `Sprint-2/api` and the `Phase-0` lists walk up from `app/`: in a worktree they find that worktree's own copies. In the pre-commit snapshot they look no higher than the export's top, so they use the staged copies and never the working tree; a folder that isn't staged (or a clone of `app/` on its own) makes them warn and skip that half of the check (T-055 S-7).

## 5. Never commit

Secrets of any kind; `.env*` files (the settings template is `env.example`, names and placeholders only, F-21: see `docs/configuration.md`); key or certificate files; files named `secrets` or `credentials*`; real patient, person, hospital-verified or price data; anything copied from outside the MedJourney folder.

## 6. The repository (F-22, F-34, F-36)

The founder's approved run created the repository outside the agent sandbox on 24 Dec 2026 (decision F-22): `git init -b main` in `app/`, with `user.name "MedJourney agent team"` and `user.email "agents@medjourney.invalid"`. On 25 Dec 2026 it became **one repository for the whole MedJourney folder** (F-34; MASTER-PLAN §13.1): `app/`'s full history (ending at ee2d808), then one commit (423925d) that moves it under `app/` and adds the rest of the folder with a root `.gitignore`. It lives in the founder's private GitHub repository; agents work in clones of it and push branches (F-36(2)); *current environment only (F-42):* only the CEO pushes. **`core.hooksPath` is not set in the repository config** (F-22, kept by F-40(2)), so hooks run only when a command asks for them (§3).

- Agents never write `.git/config` (and its lock file) or `.git/hooks/` at the top of the repository: no `git config` writes, no `git init`, no files in `.git/hooks/`. If a clone's config has no `user.*`, pass the F-22 identity per command (`-c user.name=… -c user.email=…`, or the `GIT_AUTHOR_*`/`GIT_COMMITTER_*` variables), never by writing the config.
- *Current environment only (F-42):* the agent sandbox may deny writes to `.git/config` and `.git/hooks/` (C-23); commits, merges, worktrees and tags write only objects, refs, the index and logs, which it allows.
- Hooks run per command (§3), with `-c core.hooksPath=app/scripts/hooks`. Reviews re-run `sh app/scripts/check.sh` on the SHA under review.
- The first ten commits (WP-01 and WP-02) were made this way on 24 Dec 2026 (T-021 stage 3); the first commits through the hooks in the whole-folder repository were T-048's, on 29 Dec 2026.
