# Git workflow

**For:** every engineering agent, the CEO (merges) and the founder. *WP-01, 23 Dec 2026; F-22 adopted 24 Dec 2026.* Sources: handbook §4, decisions F-12, C-16 and F-22, `Sprint-1/engineering/03-lifting-F-04.md` §2, `Sprint-2/SPRINT-PLAN.md` §2.

## 1. Local only

- This repository lives only on this machine. **Never** add a remote, push, open a pull request or deploy. Each of those is outward-facing and needs the founder's approval (handbook §8; `03-lifting-F-04.md` §3 lists the conditions).
- Never rewrite shared history (`main`, or a branch someone else is reviewing). Never use `--no-verify`. If a hook blocks you, fix the cause.
- Tags are local too. WP-02 tags the contracts copy `contracts-v1.3`.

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

Non-interactive form (agents have no editor; the `-c` flag runs the hooks, §3):

```sh
git -c core.hooksPath=scripts/hooks commit -F - <<'MSG'
feat(money): add outward rounding to 10 units

WP-02. Deviations: none.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
MSG
```

## 3. Hooks

Hooks live in `scripts/hooks/` and are versioned with the code. **They run only when the command passes `-c core.hooksPath=scripts/hooks`** (F-22). The repository config never sets `core.hooksPath`, so nothing agent-written runs automatically when git is used outside the sandbox. **Every agent `git commit` and `git merge` passes the flag.** `scripts/check.sh` checks that the hooks exist and are executable and that `.git/config` sets no other `hooksPath`.

| Hook | Runs | Blocks |
|---|---|---|
| `pre-commit` | `scripts/scan-secrets.ts --staged-paths`, then exports the index to a temporary folder inside the git dir and runs `scripts/check.sh` there | `.env*` paths (only a file named exactly `.env.example` passes), key and certificate files, reserved names; then anything `check.sh` fails, including key-like strings in the staged contents and failing tests |
| `commit-msg` | `scripts/check-commit-msg.ts` | A message whose last non-empty line isn't the trailer, or that has no summary line |
| `pre-merge-commit` | Same as `pre-commit` | A merge result that fails the gate |

Because the gate runs on the exported index, unstaged edits and untracked files can't make a broken commit pass. Stage everything the commit needs.

## 4. Parallel builders, reviews and merges (C-16)

**One builder at a time works on `main`.** Builders who run in parallel each get a worktree and a branch inside `app/.worktrees/` (gitignored; the test run and every walk skip it).

**Builder (parallel run):**

```sh
cd app                                         # the main worktree
git worktree add .worktrees/T-022 -b T-022 main
cd .worktrees/T-022
# build, then: sh scripts/check.sh
git add <files>
git -c core.hooksPath=scripts/hooks commit -F - <<'MSG' ... MSG   # hooks run on this branch's own scripts/hooks
git log --oneline main..T-022                  # report the branch and head SHA to the CEO
```

**Reviewer (cross-review or QA):** check the exact SHA under review in a detached worktree, never the moving branch.

```sh
cd app
git worktree add --detach .worktrees/review-T-022 <sha>
cd .worktrees/review-T-022 && sh scripts/check.sh
# review; write findings to ops/reviews/T-<id>-cross-review.md (outside app/)
cd ../.. && git worktree remove .worktrees/review-T-022
```

**CEO only: merge after acceptance.**

```sh
cd app                                         # main worktree, on main, clean
git -c core.hooksPath=scripts/hooks merge --no-ff T-022 -F - <<'MSG'
merge(T-022): WP-03 rules D1-D20 and WP-04 cost engine

Accepted after cross-review <ref> and QA <ref>.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
MSG
git worktree remove .worktrees/T-022
git branch -d T-022
```

With the flag, `git merge` runs `pre-merge-commit` and `commit-msg`, so the merge result passes the same gate. Nobody else merges into `main`.

**Notes:**
- In a worktree, the relative `-c core.hooksPath=scripts/hooks` resolves to that worktree's own `scripts/hooks`. A branch that weakens a hook or `check.sh` therefore runs its weakened gate. Reviewers read every diff under `scripts/`.
- Stage 2 checks that look for `Sprint-1/planner` walk up from the repository root. From `app/.worktrees/<task>` the walk still reaches the MedJourney folder.

## 5. Never commit

Secrets of any kind; `.env*` files (the settings template is `env.example`, names and placeholders only, F-21: see `docs/configuration.md`); key or certificate files; files named `secrets` or `credentials*`; real patient, person, hospital-verified or price data; anything copied from outside the MedJourney folder.

## 6. The repository (F-22) and what the sandbox allows

The founder's approved run created the repository outside the agent sandbox on 24 Dec 2026 (decision F-22): `git init -b main` in `app/`, with `user.name "MedJourney agent team"` and `user.email "agents@medjourney.invalid"`. **`core.hooksPath` is not set in the repository config**, and there is still no remote (F-12).

- The agent sandbox protects `app/.git/config` (and its lock file) and `app/.git/hooks/`. Agents never write either: no `git config` writes, no `git init`, no files in `.git/hooks/`.
- Commits, merges, worktrees and tags write only objects, refs, the index and logs, which the sandbox allows.
- Hooks run per command (§3). Reviews re-run `scripts/check.sh` on the SHA under review.
- The first ten commits (WP-01 and WP-02) were made this way on 24 Dec 2026 (T-021 stage 3).
