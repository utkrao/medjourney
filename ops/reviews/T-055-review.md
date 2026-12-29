# T-055 QA gate: Sprint 5 set-up check (T-048 hooks, gate and policy tests; T-049 GitHub Actions and `app/` docs)

**Reviewer:** mj-qa-engineer · **For:** mj-ceo · **Date:** Tue 29 Dec 2026 · **Brief:** `ops/briefs/T-055.md` as adjusted for F-42 (C-52). It ran in the current environment, not the founder's setup.

**What I checked**
- `T-048` at **4a92264** (5 commits on `main` 202d739) and `T-049` at **3300a88** (5 more commits on top of T-048), plus the probe branch `ci-probe-T-049` at **b2127aa** (101b966 + 1 test). All 10 commits in `main..3300a88` and all 10 in `main..b2127aa` end with the trailer.
- Each SHA was checked out in its own detached worktree under `.worktrees/`: `qa-T-055` (3300a88), `qa-T-055-048` (4a92264) and `qa-T-055-probe` (b2127aa). I removed them at the end. This review is the only file committed, on branch `T-055` (from 3300a88). The clone's `.git/config` hash (`218cc067…`) was the same before and after. `core.hooksPath` is unset there, and `.git/hooks/` holds only the sample files.
- T-050 has not run (F-42). The handbook and role files are **not reviewed: T-050 not run**. I only confirmed that T-048 and T-049 didn't touch them (§5).

**Method**
1. I formed my findings from the hooks, the gate scripts, the workflow and the docs, read against the briefs, F-21, F-22, F-36, F-40, F-42, C-52 and MASTER-PLAN §4.7 and §13.1.
2. I wrote and ran my own probes (§1) **before** reading the authors' tests. They ran in throwaway repositories in `$TMPDIR` (scratchpad), in both layouts, and commit through the real hooks and the real `check.sh`.
3. Planted breaches (§2) ran on throwaway clones of the 3300a88 tree, never on a branch. The authors' tests then ran against each one.
4. Only then did I read `ops/reports/T-048.md` and `T-049.md` (§6). The authors' gate and tests ran last (§7).

Scripts and outputs: `/private/tmp/claude-501/s/959422295605/scratchpad/T-055/probes/`:
- scripts: `lib.mjs`, `probes.mjs`, `plants.mjs`;
- outputs, in `out/`: one `.log` per probe and plant, `results-*.json`, `plants-*.json`, `SUMMARY-probes.tsv`, the `FULL-*` full-gate commits, `authors-*` gate and test runs, and `F1-fix-*.log`.

The throwaway repositories are in `/private/tmp/claude-501/s/959422295605/scratchpad/tmp/t055/`.

## 0. Verdicts

| Area | Verdict | Open |
|---|---|---|
| **Hooks and gate** (both layouts, snapshot, merges, worktrees, `check-hooks.sh`) | **PASS WITH MINORS** | **S-1** (skip-worktree entries leave the snapshot); **S-3** (no test runs the real snapshot gate). Nit S-7 |
| **Secret scan** (staged paths and contents in the whole commit; `--tree` from the top; CI parity) | **PASS WITH MINORS** | S-1 (same cause); **S-5** (CI scans only the head tree, not the commits a push adds) |
| **Worktrees** (`<repository root>/.worktrees/<task>`) | **PASS** | None |
| **CI workflow** (`.github/workflows/check.yml`, trailer check, policy test) | **PASS WITH MINORS (static).** The run results are **pending, relayed by mj-ceo** (§3.3) | **S-2** (the policy test checks that the gate step exists, not that it decides the run). Nit S-8 |
| **`app/` docs** (§4.7 (b) out, (a) kept, F-42 labels) | **PASS WITH MINORS** | **S-4** (preview deploys stated without the "founder's setup" scope). Nit S-9 |
| **Handbook and role files** | **Not reviewed: T-050 not run** | T-048 and T-049 changed neither (§5) |
| **Process** | **PASS WITH MINORS** | **S-6** (`--no-verify` used once, in a throwaway repository, T-048) |

**Overall: PASS WITH MINORS. 0 Blockers, 0 Majors, 6 Minors (S-1 to S-6), 3 Nits (S-7 to S-9).**
- **Mergeable once the relayed CI runs match** (§3.3). The checks: a green run for `3300a880c06d…`, with both the trailer step and the gate step passing; a red run for `b2127aa51d89…`, where the gate step fails and the only failing test is the probe test.
- None of the Minors weakens a protection that worked before T-048. S-1 already existed on `main`. S-2, S-3 and S-5 are gaps in new guards. S-4 is wording, and S-6 is process.
- **Recommended for the one fix pass:** S-1 (one flag in the hook plus a test) and S-2 (policy rules plus tests). S-3, S-4, S-8 and S-9 are small. S-5 can wait for T-051 or later, if you prefer.

## 1. My probes (written before reading the authors' tests)

**Set-up:**
- Templates: `git archive 3300a88`, given a fresh one-commit history, in two layouts. **W** is the whole folder (flag `app/scripts/hooks`). **A** is `app/` as its own repository (flag `scripts/hooks`), in a folder with no `Sprint-1/` above it.
- Each probe works in a fresh clone. Git is isolated: every inherited `GIT_*` variable is removed, `GIT_CONFIG_GLOBAL=/dev/null`, `GIT_CONFIG_NOSYSTEM=1`, and the identity is fixed. The hooks flag is passed explicitly on each commit.
- To keep each commit at about 5 s, the probe templates cut the unit-test step to one passing test. **Everything else is real:** hooks, `check.sh`, `scan-secrets.ts`, manifests, synthetic data and evals.
- Six more commits ran with the **full** gate, the authors' 1,888 tests included (table B).
- Key-like strings are built at run time from fake parts (an AWS key-ID shape: `AK`+`IA`+`QAPROBEFAKE00000`).

**Totals:** 51 probe cases, 81 results (W 50, A 31). **77 came out as expected.** The 4 that didn't are all S-1.

### A. The brief's list, both layouts

| Probe (brief item 2) | W | A | Evidence (`out/<id>-<layout>.log`) |
|---|---|---|---|
| Blocked: missing trailer | blocked | blocked | `B1`: gate passes, then `BLOCKED (commit-msg)` |
| Blocked: staged `.env` at the root (`git add -f`) | blocked | blocked | `B2`: `BLOCKED: .env: environment file` (staged-path step) |
| Blocked: staged `.env` in `app/` (A: `src/.env.local`) | blocked | blocked | `B3` |
| Blocked: key-like string in a staged file under `ops/` | blocked | blocked | `B4`: snapshot scan `BLOCKED: ops/qa-probe-note.md:3: possible AWS access key ID` |
| Blocked: a failing test (real `node --test`) | blocked | blocked | `B5`: `FAIL: unit tests…`, `pre-commit: BLOCKED: app/scripts/check.sh failed on the staged snapshot` |
| Blocked: staged `Sprint-1/planner` change that breaks the manifest | blocked | n/a (no `Sprint-1/` in A; the gate warns and skips, `A1-A.log`) | `B6`: contract manifest drift against the export's `Sprint-1/planner` |
| Allowed: clean commit | allowed | allowed | `A1` |
| Allowed: `--no-ff` merge through `pre-merge-commit` | allowed, 2 parents, gate output seen | same | `A2` |
| Merge whose result fails the gate (branch committed with no flag) | blocked | blocked | `A2b` |
| Merge message without the trailer | blocked | blocked | `A2c` |
| Allowed: commit from a linked worktree in `.worktrees/qa-wt` | allowed; main tree's `git status` clean | allowed | `A3` |
| Worktree: failing test | blocked | blocked | `A3b` |
| Worktree, commit from its `app/` subfolder (git exports `GIT_DIR`): key under `ops/` / clean | blocked / allowed | n/a | `A3c` |
| Snapshot, staged break + clean working tree: failing test / key / planner drift | blocked / blocked / blocked | blocked / blocked / n/a | `S1a`, `S1b`, `S1c` |
| Snapshot, clean stage + broken working tree: failing test edited and untracked / untracked key file / planner drift | allowed / allowed / allowed | allowed / allowed / n/a | `S2a`, `S2b`, `S2c` |

### B. Full gate (the authors' 1,888 tests run inside the snapshot)

| Layout | Clean commit 1 | Clean commit 2 | Failing test |
|---|---|---|---|
| W | allowed, 15.1 s, 10/10 | allowed, 15.1 s | blocked, 14.5 s (`FAIL: unit tests`) |
| A | allowed, 14.2 s, 10/10 | allowed, 13.5 s | blocked, 13.7 s |

Before T-048, every whole-folder commit was blocked after about 1.4 s (T-048 report; the hooks couldn't start). The authors measured 14.6 s (W) and 13.2–13.8 s (A) after the change, and my numbers agree.

### C. Extra probes

| Probe | Result | What it shows |
|---|---|---|
| `X01` commit from `app/` with `-c core.hooksPath=app/scripts/hooks` | trailer missing → blocked; clean → allowed | git resolves the relative path from the top of the work tree, as the docs say |
| `X02` old flag `scripts/hooks` in W | **allowed with no trailer, no hooks ran** (42 ms) | the known gap (T-048 open question 1). `node app/scripts/check-trailers.ts origin/main..HEAD` then exits 1. An empty range exits 0 |
| `X03` `git commit -- <path>` (temporary index) and `git commit -a`, key in the working-tree version | blocked, both layouts | `GIT_INDEX_FILE` is honoured by both the staged-path step and the export |
| `X04` key in a force-added `app/dist/qa.txt` | blocked, both | the export skips only `.git` (stronger than `main`) |
| `X05` key in `ops/qa notes üß.md` | blocked, both | NUL-separated paths |
| **`X06` key in a staged file with the skip-worktree bit; a failing test with the bit** | **allowed, both layouts, 4 of 4; the key is in the commit** | **S-1** |
| `X07` absolute `core.hooksPath` to the main tree's hooks, used from a linked worktree | blocked ("these hooks … are not in this work tree") | by design (T-048 decision 5) |
| `X08` `check-hooks.sh` with local `core.hooksPath` = unset / layout path / other layout's path / absolute / trailing slash / `.git/hooks` | 0 / 0 / 1 / 1 / 1 / 1 | exact match only. It writes the **throwaway** repository's config only |
| `X09` key in `design/` committed with no flag, then `sh app/scripts/check.sh` from the top and `sh scripts/check.sh` from `app/` | both exit 1 | `--tree` covers the whole work tree, as CI does |
| `X09b` untracked key file in `Phase-0/` | gate exit 1 | untracked, non-ignored files are scanned |
| `X09c` key inside `.worktrees/qa-wt`: gate in the main tree / gate in the worktree | 0 / 1 | the main tree never scans a worktree; a worktree scans itself |
| `X10` root `.env`, committed from `app/` with `-c diff.relative=true` | blocked | `--no-relative` works |
| `X11` `--amend` that drops the trailer | blocked, both | |
| `X13` `git rm -r --cached Sprint-1/planner` (working tree keeps it) | allowed; the manifest step "compared with `<work tree>/Sprint-1/planner`" | Nit S-7 (the walk leaves the export) |
| `X14` repository path with spaces (commit from `app/`, key, trailer) | allowed / blocked / blocked, both | quoting holds |
| `X15` `--no-ff` merge that brings in `ops/.env` (A: `.env`) from a branch committed with no flag | blocked, both | the staged-path step sees what the merge adds |
| `X16` with the old flag, a key under `ops/` is added and then removed in the next commit, both with the trailer | trailer step exit 0, gate exit 0; the key is in the pushed history | **S-5** |
| Candidate fix for S-1 (`checkout-index --ignore-skip-worktree-bits`) | `X06` key now **blocked** in W and A | `out/F1-fix-*.log` |

## 2. Planted breaches (copies only) and whether the authors' tests catch them

Each plant is one edit on a fresh clone of the full 3300a88 tree. After it, the authors' T-048/T-049 test files ran: `hooks-whole-folder`, `hooks-app-only`, `scan-secrets`, `repo-policy`, `workflow-policy`, `lib/workflow-policy`, `check-trailers`, `lib/repo`, `lib/secret-scan` and `lib/commit-msg`, 114 tests in about 7 s. The control (no plant) passed 114 of 114. PB21 ran against the full suite (1,888 tests).

**20 plants: the authors' tests catch 13 and miss 7.**

| # | Plant | Caught? | First failing authors' test(s) |
|---|---|---|---|
| PB01 | `pre-commit` exits 0 before `check.sh` | **caught** (18 fail) | "a clean commit passes; the hooks ran…" (`passes()` asserts `stub gate: ran in`) |
| PB02 | `check-hooks.sh` accepts any `core.hooksPath` | **caught** (2) | "core.hooksPath equal to … passes; the other layout's path or an absolute path fails" |
| PB03a | snapshot scan without `MJ_SNAPSHOT_TOP` (app/ only) | **caught** (6) | "the stub gate runs the real check.sh snapshot secret-scan line…", key outside `app/` |
| PB03b | `--tree` lists from `app/`, not the top | **caught** (1) | "--tree scans the whole work tree from its top…" |
| PB04 | `commit-msg` exits 0 | **caught** (4) | "blocked: a missing trailer (commit-msg)" |
| PB05 | the export copies the working tree instead of the index | **caught** (4) | "the gate reads the staged content…", "a staged fix passes while…" |
| PB06 | the export walk skips `dist/` | **caught** (3) | "blocked: a key-like string in a file force-added under an ignored build folder" |
| PB07 | trailer check on a pull request reads GitHub's merge commit | **caught** (2) | `rangeFor` pull request; "pull request: the head's commits…" |
| PB08 | trailer check reads only the newest commit (`-n 1`) | **caught** (3) | "a range where every commit has the trailer passes", … |
| PB09 | root `.gitignore` without `.worktrees/` | **caught** (1) | "root .gitignore (whole-folder repository) covers worktrees…" |
| PB10 | workflow: `pull_request_target` | **caught** (1) | ".github/workflows/check.yml exists above app/ and keeps the CI policy" |
| PB11 | workflow: `actions/checkout@v7` (unpinned) | **caught** (1) | same |
| PB12 | workflow: `token: ${{ secrets.QA_PLANT }}` | **caught** (1) | same |
| PB13 | workflow: gate step replaced by `echo` | **caught** (1) | same |
| PB14 | workflow: gate step `if: false` | **missed** | S-2 |
| PB15 | workflow: gate step `continue-on-error: true` | **missed** | S-2 |
| PB16 | workflow: job `if: false` | **missed** | S-2 |
| PB17 | workflow: `push: paths: ['never-matches/**']` | **missed** | S-2 |
| PB18 | workflow: `${{ toJSON(secrets) != '' }}` in a `with:` value | **missed** | S-2 |
| PB19 | workflow: `pull_request: types: [closed]` | **missed** | S-2 |
| PB21 | `check.sh` skips the unit-test step when `MJ_CHECK_SNAPSHOT=1` | **missed** by all 1,888 tests (my probes B5 and S1a catch it) | S-3 |

The skip-worktree gap (S-1) needs no plant: it is in the shipped hook, and the control run passes with it.

## 3. CI

### 3.1 The workflow file against T-049's list and C-52

| Item | Result | Where |
|---|---|---|
| Triggers: `push` on every branch, `pull_request` | met (`branches: ['**']`; tags don't trigger) | `check.yml`:12–15 |
| Read-only token | met: `permissions: contents: read`, at the top only | :17–18 |
| No secrets, no `env:`, no deploy steps | met (no `secrets` anywhere) | whole file |
| Never `pull_request_target` | met | — |
| Only `actions/checkout` and `actions/setup-node`, pinned to a full SHA with the version | met. **The SHAs match C-52 exactly:** `3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1` and `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0` | :33, :39 |
| `persist-credentials: false`; `fetch-depth: 0` (the trailer ranges need `origin/main` and `before`) | met | :35–36 |
| Node from `app/.nvmrc` (26) | met | :41 |
| Job timeout | met: 20 minutes | :30 |
| Concurrency cancels superseded runs | met: `check-${{ github.ref }}`; cancels on branches, never on `main` | :22–24 |
| Marked place for T-051's npm steps | met (comment) | :43–46 |
| C-52 trailer check on every commit the push or pull request adds | met (`node app/scripts/check-trailers.ts`). Ranges: a pull request's head minus `origin/main`; a push to `main`, `before..after`; any other branch, head minus `origin/main`. **The policy test requires the step** (`REQUIRED_RUNS`) | :48–49; `check-trailers.ts`:37–53 |
| Gate step runs even if the trailer step fails | met (`if: success() \|\| failure()`) | :51–53 |
| Valid YAML | met: parsed read-only with the system Ruby's standard YAML library; the structure is as intended | — |
| Policy test in `app/scripts/` that warns and skips in an `app/`-only clone | met (`workflow-policy.test.ts`; skip seen in the A-layout full-gate commits). Gaps: S-2 | `lib/workflow-policy.ts` |

### 3.2 Local simulation (no network)

| SHA | Trailer step (`GITHUB_ACTIONS=true`, push event, `before` all zeros) | `sh app/scripts/check.sh` |
|---|---|---|
| 3300a88 (`T-049`) | 10 commits not on `origin/main` (202d739), all with the trailer, exit 0 | 10/10, exit 0 |
| b2127aa (`ci-probe-T-049`) | 10 commits, exit 0 | without `GITHUB_ACTIONS`: 10/10. **With `GITHUB_ACTIONS=true`: exit 1. Exactly one test fails** ("CI probe (T-049): fails in GitHub Actions on purpose"), so `FAIL: unit tests…` is the only failing step |

### 3.3 GitHub Actions run results

**Pending, relayed by mj-ceo.** I have no network, so I can't open the run pages. Accept the CI area when the relayed results show:
- a run of workflow `check` on **`3300a880c06d7db33b0896c79d05bbe613e5f088`**, conclusion **success**, with both the trailer step and the gate step green;
- a run on **`b2127aa51d891e43f5f85410287cf246f87b397a`**, conclusion **failure**, where the trailer step passes and the gate step fails, with only the probe test failing.

If the green run fails for a runner reason (Node 26 through setup-node, or Linux differences), that goes to T-049's fix pass. It is not covered by this verdict.

## 4. `app/` documents: diff against `main`

**Method.** I ran `git diff main 3300a88` over `app/README.md`, `app/docs/**`, `app/.npmrc`, `app/env.example`, `app/db/README.md` and the changed code comments. Every removed or changed line is mapped below. Line numbers are in the 3300a88 files.

| File:line (new) | Removed or changed | §4.7 row | OK? |
|---|---|---|---|
| `README.md`:3 | "**Local git only** (F-12): no remote, push, pull request or deploy without the founder's approval" → branches, CI, merge after QA (F-36(2), F-42(2)), "Production deploys only with the founder's explicit go-ahead (F-36(3))", plus the label "specialists don't push" | (a) "No remote, push, deploy or accounts…: in the new setup F-36(2)–(3) replace this" → (c) | yes for F-36(2). **S-4** for F-36(3) |
| `README.md`:16, 20, 22–25, 38–39, 43 | commands now `app/scripts/hooks` and `sh app/scripts/check.sh`; trailer, Actions and worktree rows; hooks, secret-scan and repo-policy gate rows | not (b): T-048 item 7 and T-049 item 1 (F-22's flag kept, path per §13.1/§13.3) | yes |
| `README.md`:68 | "Playwright (after the registry)" → "(WP-18, when its packages arrive)" | (b) closed registry (FA-9) | yes |
| `docs/git-workflow.md`:3 | sources line | — | yes |
| `docs/git-workflow.md`:5–8 | §1 "Local only… **Never** add a remote, push, open a pull request or deploy" → F-36(2); founder-only settings and accounts (handbook §8) kept; F-42 label for specialists not pushing | (a) no remote… → (c) | yes, except S-4 (:7 "previews hold synthetic data only (F-36(3))") |
| `docs/git-workflow.md`:9 | "Never rewrite shared history… Never use `--no-verify`" kept, plus "no force-push" | (a) kept | yes |
| `docs/git-workflow.md`:10 | "Tags are local too" → "Tags: none yet in the whole-folder repository" | (a) no-push rule replaced by (c) | yes |
| `docs/git-workflow.md`:29, 32, 41–53, 57–85, 99–100 | `scripts/hooks` → `app/scripts/hooks`; `cd app` → `cd <repository root>`; worktrees at the root; snapshot and walk text; the §3 reason "outside the sandbox" → F-22's safety reason (F-40(2)) | T-048 item 7; F-22 kept (§4.7 "two founder decisions") | yes. The old reason went, the rule stayed |
| `docs/git-workflow.md`:93 | `git branch -d` labelled "current environment only (F-42): no branch is deleted" | F-42 (labelled, listed) | yes |
| `docs/git-workflow.md`:106–113 | §6 "what the sandbox allows" → F-22, F-34, F-36; the "sandbox protects `.git/config`" bullet → "agents never write `.git/config` or `.git/hooks/`" (kept) plus a labelled C-23 line; "still no remote (F-12)" removed | (a) F-22 kept; (b) sandbox deny (C-23) labelled; F-12 → (c) | yes |
| `docs/dependencies.md`:7 | "after the founder allows `registry.npmjs.org` (FA-9)" → F-36(1), plus the labelled "no packages, no `node_modules`" | (b) C-36, C-37 labelled; (c) F-36(1) | yes |
| `docs/dependencies.md`:15 | policy 5 "If the sandbox blocks a registry or host" → "If a command, permission or network request is refused: stop and report it", plus the labelled host-list line | (b) F-26 labelled; the general refusal rule kept | yes |
| `docs/dependencies.md`:41 | record note on the F-27 list (F-36(1) now covers roadmap packages) | (c) | yes |
| `docs/dependencies.md`:64 | install method kept (exact, `--ignore-scripts`, one per commit, lockfile, `npm ci`, `npm audit`, `npm audit signatures`); npm cache, `TMPDIR` and never `sudo`/`chown` labelled | (a) package policy kept; (b) F-26, C-36 labelled | yes |
| `docs/configuration.md`:9 | F-21 name kept with today's reason (F-40(2)); the read-deny origin is now history plus a label | F-21 (two founder decisions); (b) labelled | yes |
| `env.example`:3–4 | comment only; every `NAME=<placeholder>` line unchanged | F-21 | yes |
| `.npmrc`:2–3 | comment only; every setting line unchanged | (b) FA-9 → (c); C-37 labelled | yes |
| `db/README.md`:6–7, `docs/adr/ADR-011`/`012`/`013`:5 | one dated "superseded for the founder's setup by F-36" line each; the records otherwise unchanged | records (as T-049 item 4 allows) | yes |
| Code comments: `check.sh`:5–11, 44–48; `check-hooks.sh`:4–10; `lib/secret-scan.ts`:49–50; `lib/repo.ts`:2–3, 23; `db/migrations.test.ts`:2; `src/llm/types.ts`:8; `repo-policy.test.ts`:2–3 | the sandbox or FA-9 as the reason → F-22's safety reason, F-36(1) or WP numbers; `secrets`/`credentials*` read-deny labelled | (b) → current reason | yes |

**Checks against the brief:**
- **No §4.7 (a) rule is dropped.** The trailer, the gate, `--no-verify` never, no force-push, the per-command flag (F-22), `env.example` (F-21), the package policy, CEO-only merges after QA, founder-only settings and accounts, synthetic data, no secrets and "nothing from outside the folder" (§5) are all still stated. **One weakening in wording: S-4** (previews).
- **F-42 labels against T-049's "For T-050" list:** I found 15 labelled places in `app/`: `README.md`:3; `git-workflow.md`:8, 93, 108, 111; `dependencies.md`:7, 15, 64; `configuration.md`:9; `env.example`:4; `.npmrc`:3; `lib/secret-scan.ts`:49–50; and ADR-011, 012 and 013 at :5. **All 15 are in T-049's list, with the right lines** (13 rows; one row covers the three ADRs).
- **No unlabelled §4.7 (b) rule is stated as current.** What remains is record or history:
  - the ADR context sections and the status line of ADR-012 (each now with a dated line);
  - `db/README.md`:5;
  - the F-27 record in `dependencies.md`:43;
  - "created … outside the agent sandbox" in `git-workflow.md`:108;
  - `lib/synthetic.ts`:29 (where the script was ported from);
  - the ADR index row (Nit S-9).
- T-049's decision 7, the `secrets`/`credentials*` label: **I confirm it.** This environment's sandbox does deny reading `**/secrets` and `**/credentials*`, so the label is accurate.

## 5. Files outside `app/`

- `git diff --name-status main 3300a88` outside `app/` shows only `A .github/workflows/check.yml`, `M .gitignore`, `A ops/reports/T-048.md` and `A ops/reports/T-049.md`.
- **No history file was edited:** no brief, review, DECISIONS row, sprint plan, earlier report, MASTER-PLAN or PRD.
- `ops/AGENT-HANDBOOK.md` and `.claude/agents/*.md` are unchanged, so no `tools:`, `model:` or `name:` line changed. **The handbook and role-file area is not reviewed: T-050 not run.**
- The root `.gitignore` now has `.worktrees/` with no leading slash, so it also covers `app/.worktrees/`. Every other entry is unchanged.

## 6. Findings

Severity follows my role file: Blocker, Major, Minor; Nit is below Minor. "Pre-existing" means the issue is also on `main` (202d739).

| ID | Severity | Location | Issue | Evidence | Fix |
|---|---|---|---|---|---|
| **S-1** | **Minor** (pre-existing) | `app/scripts/hooks/pre-commit`:43 | `git checkout-index --all` leaves out index entries that have the skip-worktree bit. Staged content in such an entry gets no snapshot gate: no content scan, no tests. The T-048 report's caveat (l.117: such files "are unchanged from HEAD and were scanned when they were committed") is not right. The bit can be set on a staged change (`git update-index --skip-worktree`), and in a sparse checkout `git add --sparse` stages paths outside the cone | Probe `X06`, W and A: a staged `ops/qa-skip.md` with a key-like string plus `--skip-worktree` was **committed, with the key in the commit**. A failing test with the bit was committed too. CI's `--tree` would flag the key on the head tree, but not in history (S-5) | `git checkout-index --all --ignore-skip-worktree-bits --prefix="$snap/"` (git 2.55 has it; verified: `X06` is then blocked in both layouts, `out/F1-fix-*.log`). Add a hook-suite case (skip-worktree entry with `FAKE_TOKEN`). Correct the caveat in the T-048 report or the docs |
| **S-2** | **Minor** | `app/scripts/lib/workflow-policy.ts`:69–86, 97, 116–122, 132–143 | The policy checks that the gate and trailer steps **exist**, not that they **decide the run**. It accepts `if: false` on the gate step or the job, `continue-on-error: true`, a `paths:` filter on `push`, `types: [closed]` on `pull_request`, and a `secrets` reference that isn't `secrets.` or `secrets[` (e.g. `toJSON(secrets)`). A branch's own workflow runs in CI, so a branch that weakens it this way gets a green run. Brief item 2 asks the policy to check that "the job runs app/scripts/check.sh" | Plants PB14–PB19: all 6 pass the authors' tests (114 of 114 green) | In `workflowProblems`: reject `if:` on the job; allow `if:` on the gate step only as `success() \|\| failure()`, and none on the trailer step; reject `continue-on-error` anywhere; reject any key under `push`/`pull_request` other than `branches: ['**']` (no `paths`, `paths-ignore`, `branches-ignore`, `tags`, `types`); match `\bsecrets\b` on code lines. Add one unit test per rule (the PB14–PB19 variants) |
| **S-3** | **Minor** (test coverage) | `app/scripts/test-support/hook-repo.ts`:70–88; `app/scripts/check.sh`:51–57 | The hook tests use a stub `check.sh` (as briefed, against recursion), so no test checks that the **real** `check.sh` runs all its steps in snapshot mode | Plant PB21: `check.sh` skipping the unit-test step when `MJ_CHECK_SNAPSHOT=1` passes all **1,888** tests. My probes `B5` and `S1a` (real `check.sh`) catch it | A static policy test on `check.sh`: the only lines that depend on `$snapshot` are the hooks step and the two secret-scan forms, and every other `step` line is unconditional. Or one opt-in slow test that commits a failing test through the real gate in a cut-down copy (as my probes do) |
| **S-4** | **Minor** (docs) | `app/README.md`:3; `app/docs/git-workflow.md`:7 | Preview deploys (F-36(3)) are stated as current without a "founder's setup" scope. F-42 brings only F-36(2) (push, CI, merge after QA) into this environment. Here, §4.7 (a) "no deploy without the founder's approval" (handbook §4, §8) still holds, and F-38(6) rules out hosted previews before the AWS account (Sprint 8). The wording follows T-049's brief, but it reads as a looser deploy rule in the current environment | README:3 "Production deploys only with the founder's explicit go-ahead (F-36(3))"; git-workflow:7 "previews hold synthetic data only (F-36(3))" | Add "In the founder's setup" before the F-36(3) clause, plus "*current environment only (F-42): no deploys*", and list it for T-050 |
| **S-5** | **Minor** (CI residual risk) | `.github/workflows/check.yml`:48–53; `app/scripts/check-trailers.ts`:122–131 | CI runs `check.sh` on the head tree only. The commits a push adds get the trailer rule, but no secret scan. With the old flag (hooks silently skipped, T-048 open question 1), a key added in one commit and removed in the next passes both CI steps and stays in the pushed history | Probe `X16`: both old-flag commits carry the trailer; the trailer step exits 0 and the gate exits 0; `git log -p origin/main..HEAD` contains the key | In `check-trailers.ts` (same range), run `checkPath` and `scanText` over each added commit's added lines (`git log -p --format=… <range>`), reporting the commit SHA, path and line, never the text. Or a separate step with the same range. A policy test covers the step. It can land with T-051 |
| **S-6** | **Minor** (process) | `ops/reports/T-048.md`:122 | T-048 used `--no-verify` once, for the base commit of a throwaway "before" timing repository. That repository had no hooks flag, so nothing was skipped, and it was disclosed. The T-048 brief's F-42 rule is absolute ("Never `--no-verify`"), and mj-ceo's brief to me extends it to throwaway repositories | the report says so. All 10 commits on the branches went through the hooks (the trailer step passes on them; the authors' logs) | No code change. Record it in the Sprint 5 part A report. In briefs, say "not even in throwaway repositories: commit there without a hooks flag" |
| S-7 | Nit (pre-existing design) | `app/scripts/lib/manifest.ts`:240 (`findUp`), callers `check-manifest.ts`:60, `check-synthetic.ts`:27 | In the snapshot, the source walk keeps going above the export (`<git dir>/mj-precommit.*` → `.git` → work tree) when a source folder is not in the index. It then reads the working tree. The T-048 report discloses this (l.118). I found no case where it lets a commit pass that should fail | Probe `X13`: "source: compared with `<work tree>/Sprint-1/planner`" for a commit that removes `Sprint-1/planner` from the index | In snapshot mode, stop `findUp` at `MJ_SNAPSHOT_TOP`, so a source that isn't staged warns and skips |
| S-8 | Nit | `app/scripts/check-trailers.ts`:17; `app/docs/git-workflow.md`:7 | A merge or squash made in GitHub's web interface produces a commit whose last line isn't the trailer, so the next push-to-`main` run goes red. C-16 says only the CEO merges, locally, but the docs don't say that web merges fail CI | reading | One sentence in git-workflow §1: "merge locally with the hooks flag; a merge made on GitHub fails the trailer step" |
| S-9 | Nit | `app/docs/adr/README.md`:10 | The ADR index row still reads "`pg` and PGlite after FA-9". ADR-012 itself got the dated line; the index didn't | reading | Optional: add "(superseded for the founder's setup by F-36)" to the row, or leave it as a record |

**Observation (no finding):** `check-hooks.sh` accepts a local `core.hooksPath` equal to the layout's own path, as T-048's brief asked and as `main` did for `scripts/hooks`. F-22's safety reason ("the repository config never sets `core.hooksPath`") would argue for unset only. That is the founder's or mj-ceo's call. No change is asked here.

**Carried for mj-ceo (from the T-048 report; not findings against T-048 or T-049):**
- MASTER-PLAN §4.3 still names `app/.worktrees/<task>`.
- §13.1's "Known gap" bullet is now fixed.
- The one-line changes for §4.5 and §13.3 in T-048's report are correct, as checked by my probes `X01` and `A3`.

## 7. The authors' gate and tests (run last)

| Where | Command | Result |
|---|---|---|
| `.worktrees/qa-T-055` (3300a88), top | `sh app/scripts/check.sh` | **10/10**, exit 0, 12 s. Secret scan **1,313 paths clean** (whole work tree from its top, `.github/` included). Evals: 50 PASS, 158 SKIP, 0 FAIL, hard gates 0 |
| same, `app/` | `sh scripts/check.sh` | 10/10, exit 0, 12 s |
| same, `app/` | `node scripts/run-tests.ts` | **1,888 tests, 291 suites, 1,888 pass**, 0 fail, 0 skipped, 0 todo, 0 cancelled (T-049 reports 1,888) |
| `.worktrees/qa-T-055-048` (4a92264), top | `sh app/scripts/check.sh`; `node scripts/run-tests.ts` | 10/10, secret scan 1,305 paths clean; **1,848 tests, 288 suites, all pass** (T-048 reports 1,848) |
| `.worktrees/qa-T-055-probe` (b2127aa), top | `sh app/scripts/check.sh` (normal / `GITHUB_ACTIONS=true`) | exit 0 / **exit 1, exactly 1 failing test (the probe)** |
| 3300a88 and b2127aa | `check-trailers.ts` in a simulated push event | 10 commits each, all with the trailer, exit 0 |
| clone | `check-trailers.ts main` | 166 commits on `main`, all with the trailer |
| T-048/T-049 test files (control clone) | `node --test` (10 files) | 114 of 114 |

## 8. Refused commands and environment notes

- **One command was refused** by the permission check. It made the template export folder with `rm -rf` on a scratch path, ran `git archive` from the clone, and listed the result. I didn't run `rm -rf` again in any form. I then made the (new, empty) folder and ran the same `git archive … | tar -x` export **without any deletion**. If you count that as a retry in another form, please note it. No other refusal.
- My probe scripts remove nothing. The throwaway repositories are still in `/private/tmp/claude-501/s/959422295605/scratchpad/tmp/t055/`.
- I wrote `core.hooksPath` only into throwaway repositories' own `.git/config` (probe `X08`), never into the clone.
- No `--no-verify` anywhere. Set-up commits in throwaway repositories, and the deliberate "no hooks" branches, were plain commits with no hooks flag.
- No network, no packages, no `node_modules`, no model or API calls, and nothing from the BCG environment. The one read outside the clone and the scratchpad was the system Ruby's YAML library, for the read-only parse in §3.1.
- Synthetic data only; key-like strings are built at run time. No secrets in this file.
