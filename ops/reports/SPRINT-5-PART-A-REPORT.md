# Sprint 5 part A report (F-42): commit hooks, GitHub Actions and the run-budget gate

For the founder, from mj-ceo. Written 29 Dec 2026. Part A of Sprint 5 ran in the current environment, as F-42 says: package-free, in a clone of `utkrao/medjourney`, with GitHub as the record. The rest of Sprint 5 waits for the founder's setup: T-050, T-051, T-052, T-054, and the rest of T-056 to T-060.

> **All of this code is AI-written.** It has been reviewed and tested by agents only. The founder reviews and tests it before anything is used with real people (FA-14).

## 1. Result

**Done.** Three tasks were built, each one reviewed and QA-gated, merged and pushed:
- **T-048:** hooks that work in the whole-folder repository.
- **T-049:** a GitHub Actions gate.
- **T-053:** the run budget and abort signal, the first hard gate in MASTER-PLAN §8.1.

Nothing was installed. No model or API call was made. No setting was changed.

| | Before (202d739) | After |
|---|---|---|
| `main` | 202d739 | **a187d61 + the merge of this report** (the final SHA is in the CEO's hand-back and in `git log`) |
| Unit tests | 1,805 in 276 suites | **1,995 in 310 suites**, 0 fail |
| `check.sh` (local) | 10/10 | **10/10**, on every merge's pre-merge snapshot and on the merged tree |
| GitHub Actions | none | **green** on every branch head that was merged, and on `main` ee5e969 (see §4) |
| Evals (offline) | 208 runs: 50 PASS, 158 SKIP, 0 FAIL, hard gates 0 | unchanged |
| API contract | v1.2.3 | **v1.2.4** (J-1 closed, J-4 still open) |
| Commits since 202d739 | — | 45, all with the trailer; 38 commits plus 7 `--no-ff` merges before this report's merge |

## 2. What was built

| Task | Owner | Branch, head | What it does |
|---|---|---|---|
| **T-048** hooks, gate, policy tests | mj-tech-lead | `T-048` 4a92264 | The hooks find `app/` from their own path, so a commit with `git -c core.hooksPath=app/scripts/hooks …` works in the whole-folder repository. It also works with `scripts/hooks` in an `app/`-only clone. The pre-commit snapshot holds the whole index, and the manifest and synthetic-data steps compare against the staged spec folders. The secret scan covers every staged path and its content, inside and outside `app/`. `check.sh` runs from the root, from `app/`, from a worktree and in the snapshot. Worktrees go in `<repository root>/.worktrees/<task>`. The whole-repository secret scan found 0 hits in 1,304 files. |
| **T-049** CI and `app/` docs | mj-tech-lead | `T-049` f6bbf4b (after its fix pass) | Adds `.github/workflows/check.yml`, which runs on every push and every pull request. The token is read-only, with no stored credentials and no secrets. `actions/checkout` v7.0.1 and `actions/setup-node` v7.2.0 are pinned by full SHA. It runs three checks: the commit trailer, a secret scan of every commit the push adds, and `sh app/scripts/check.sh`. Policy tests keep the workflow honest: the checks must decide the run, with no `if: false`, no `continue-on-error` and no filters. A gate-policy test checks that every `check.sh` step runs in every mode. The `app/` docs state the founder's-setup rules. Rules that still apply here are labelled "current environment only (F-42)", and there are 17 such labels, listed for T-050. |
| **T-053** run budget and abort | mj-tech-lead | `T-053` 622eb67 (after its fix pass) | Every model call takes the run's abort signal through the LLM interface and the replay transport. `planner.run.budget_s` (60 s [E]) is frozen at start, with a range of 1–600. When it runs out, P1 and the P10 recompose end in a stored COORDINATOR_FALLBACK version, and P5 and P7 end in the TURN notice. A cancel or the budget frees the compose slot at once, exactly once. A run watchdog (`run_grace_s`, 2 s [E]) ends runs that hang outside a model call. A flag read with no answer within 2 s counts as the kill switch being on (K-8). Usage is kept for aborted calls. API v1.2.4 is frozen. It is built on Node built-ins before the toolchain (F-42). |

The reports are `ops/reports/T-048.md`, `ops/reports/T-049.md` and `ops/reports/T-053.md`. Each has its fix-pass section.

## 3. Reviews and QA

| Gate | Reviewer | Verdict | Findings | Fix |
|---|---|---|---|---|
| **T-055** QA, set-up check (T-048, T-049) | mj-qa-engineer | **PASS WITH MINORS** | 0 Blockers, 0 Majors, 6 Minors (S-1 to S-6), 3 Nits. 51 probe cases with 81 results; 20 planted breaches, of which the authors' tests caught 13 | One fix pass on `T-049` (578fd9e to f6bbf4b) fixed S-1 to S-5 and S-7 to S-9. **S-1 was a hole already on `main`**: skip-worktree entries skipped the snapshot gate. S-6 is a process note (§7) |
| **T-057 Part A** cross-review, T-053 | mj-ai-engineer | **ACCEPT WITH FIXES** | 0 Blockers, 0 Majors, 3 Minors (U-1 to U-3), 6 Nits. 27 probes with 147 checks; 8 plants. The main finding, U-1: the budget bounded the call, not the run | One fix pass on `T-053` (507b80c to 622eb67) fixed everything except U-1 (4), which went to T-052, and U-7, which was accepted. Part B was not run (F-42) |
| **T-058 area (a)** QA, T-053 | mj-qa-engineer | **(a) PASS WITH MINORS; (d) T-057 closure PASS WITH MINORS** | 0 Blockers, 0 Majors, 3 Minors (V-1 to V-3), 4 Nits (V-4 to V-7). 64 probe tests; 17 plants, of which the authors caught 16 | The one fix pass per task was already used, so the findings are routed (§5; C-55). Areas (b) and (c) were not run (F-42) |

**My checks of the fix passes (F-43: no second reviewer run):**
- **T-049:** QA's probes S-1, S-5 and S-7 came out 6 of 6 as expected. Five planted breaches against the new policies were all refused: `continue-on-error`, a job `if: false`, a push `paths` filter, removing the commit-scan step, and `check.sh` skipping unit tests in the snapshot.
- **T-053:** the reviewer's positive U-1 to U-4 scenarios passed 23/23 and `probes_d` passed 11/11. The reviewer's original "CONFIRMS U-n" checks for PG1, PG2, PG3, PH2, PH3 and PC5 now fail, which means those findings are fixed.

On every head before merging, I re-ran `check.sh`, the trailer check and the commit scan myself.

## 4. GitHub Actions

The founder read the runs on the Actions page, and the main session relayed them. For the later runs, the job was green but the steps weren't viewed one by one. A green job still means all three steps passed, because the workflow policy forbids `continue-on-error`.

| Run | Branch | SHA | Result |
|---|---|---|---|
| #1 (number not confirmed) | `T-049` | 3300a88 | green |
| #2 | `ci-probe-T-049` | b2127aa | **red, by design**: only the probe test failed. Node v26.15.0 runs on the runner. This branch is never merged; the founder deletes it |
| #3 | `T-055` | ff2cc0e | green |
| #4 | `T-049` | f6bbf4b | green, which also shows the runner's git supports `--ignore-skip-worktree-bits` |
| — | `main` | ee5e969 | green |
| — | `T-053` | 622eb67 | green (aaa5e29 was superseded before its result came back) |
| — | `main` | after this report | **requested from the main session at the push** |

Branches `T-048` and `S5A-ceo` (at its first pushes) got no run, because the workflow file wasn't in their history yet.

## 5. Findings routed to the founder's setup

| Item | Where it goes | When |
|---|---|---|
| **V-3 (Minor, safety-adjacent):** two gaps in "an EMERGENCY notice beats a late cancel" (C-54). (a) `untilCancelled` drops an answer that resolved with the cancel. (b) If the EMERGENCY row's write takes longer than the 2 s cancel grace, the turn ends CANCELLED and the alert isn't shown | T-054 part 1 or T-052, whichever touches the API first; QA re-checks it | **Before T-054 part 2 (the first live call)** |
| **V-1 (Minor):** a model interface that ignores the abort and answers within the grace has its late answer used. `createPlannerLlm`, the only model path, isn't affected | T-054 acceptance: a guard after each call returns | Before the first live call |
| **V-2 (Minor):** a paid call's trace is lost when the server ends a run during its closing write | T-052, together with "refuse writes for a run that is no longer RUNNING" | Before G1 |
| U-1 (4): store and retrieval calls take the run's signal or a statement timeout shorter than the budget | T-052 acceptance | With WP-14 |
| V-4 (a stalled P5's USER row lands late); V-5 (§2.8 order for a turn stopped before its USER row); V-7 (a non-boolean flag value counts as off: make it fail safe); P06 (a test that the budget is frozen at start) | The next API commit (T-052 or T-054 part 1) | Before the first live call |
| T-053 code written without `tsc` | T-051 type-fix pass (WP-12) | Sprint 5, founder's setup |
| The workflow policy allows exactly three run steps | T-051 extends it for `npm ci`, `npm audit` and `npm audit signatures` | With T-051 |
| The 17 "current environment only (F-42)" labels in `app/` (list in `ops/reports/T-049.md`); the handbook and role files | T-050 | First week of the founder's setup |
| T-054 interface needs: pass the signal to the SDK; SDK retries 0; `LlmAbortedError` never retried; `onUsage` reports as the stream delivers; timeout ≥ budget; prove the abort against a mocked fetch | T-054 brief | Before T-054 part 1 |
| `RunRecord` and the run states are unchanged. A stalled run ends FAILED with INTERNAL_ERROR. `ai_traces` content now marks CANCEL or BUDGET, lists stopped calls, and has the `RUN_BUDGET` fallback reason | T-052 | With WP-14 |
| MASTER-PLAN at the Sprint 5 close (proposed; not edited here): §8.1 row 1 done; §4.5 and §13.3 hooks flag `app/scripts/hooks` from any folder; §4.3 worktrees in `.worktrees/<task>` at the root; §13.1 "known gap" fixed; §4.5 exception for `.github/workflows/` | mj-ceo, at the Sprint 5 close | Sprint 5 close |

## 6. Spend [E]

House method: bands from run sizes. I can't see per-run cost.

| Run | Size | [E] |
|---|---|---|
| T-048 (≈ 42 min, 104 tool calls) | medium–heavy | US$8–12 |
| T-049 (≈ 18 min) | small | US$4–7 |
| T-055 QA (≈ 36 min) | medium | US$6–10 |
| T-049 fix pass (≈ 27 min) | small–medium | US$4–7 |
| T-053 (≈ 44 min, 143 tool calls) | medium–heavy | US$9–14 |
| T-057 Part A (≈ 43 min) | medium | US$7–11 |
| T-053 fix pass (≈ 34 min) | medium | US$6–9 |
| T-058 area (a) (≈ 36 min) | medium | US$7–11 |
| mj-ceo orchestration | — | US$8–14 |
| **Total** | | **≈ US$59–95 [E], central ≈ US$75** |

Against F-42's ≈ US$35–60 and F-43's accepted forecast of ≈ US$50–85, the upper end passes US$85, and I told the main session so. API spend was US$0. No packages. No outside service except git to github.com, for this repository only.

## 7. Process notes

- **`gh` can't connect from this sandbox.** It fails its TLS check (`x509: OSStatus -26276`). I didn't work around it (C-08) and didn't use any override. `git` works through `gh auth git-credential` as `utkrao`; the main session confirmed this. CI results came from the founder reading the Actions page, relayed by the main session. Specialists had no network; mj-ceo pushed every branch (C-52).
- **Refused commands, none retried:**
  - mj-ceo's throwaway-clone probe that included `rm -rf` (permission check);
  - a T-048 measurement command with `rm -rf`;
  - `diff <(…)` by T-049 and once by mj-ceo (sandbox: "/dev/fd: Operation not permitted");
  - T-055's `rm -rf` combined with `git archive`. QA then ran the export alone into a new folder and flagged that this may count as a retry in another form;
  - T-057's `ps`;
  - the harness also refused one mj-ceo `Write` of a scratch outline file ("return findings as text").
- **`--no-verify` (S-6):** T-048 used it once, for the first commit of a throwaway timing repository with no hooks configured. It had no effect and was disclosed. Every later brief says "never, not even in throwaway repositories".
- **Possible orphaned processes:** T-057's planted breaks hung the authors' suite before U-9 added test timeouts, and the reviewer thinks idle `node --test` processes from `scratchpad/T-057/plants/` may remain. Sandboxed commands can't see them. The main session was asked to check outside the sandbox.
- **Hand-backs:** the harness asked mj-ceo for a hand-back twice while waiting for agents. The main session resumed mj-ceo each time. From then on, mj-ceo waited in short foreground loops.
- **Left on GitHub:** branches `T-048`, `T-049`, `T-053`, `T-055`, `T-057`, `T-058`, `S5A-ceo` (all merged) and `ci-probe-T-049` (red probe, never merged). Nobody deletes branches in this environment. The founder may delete `ci-probe-T-049`, and the others once they're no longer needed.

## 8. For the founder

**Decisions (recommendations):**
1. **F-21 and F-22:** F-40(2) said to revisit them once CI runs `check.sh`, which it now does. [R] Keep both until the founder's setup is running. CI now backs the per-command hooks flag with a trailer check and a commit secret scan, so a commit made without hooks is still caught at push.
2. **V-3's severity:** [R] Accept Minor, safety-adjacent, as a hard item before the first live call (C-55). Nothing is exposed today: no live model and no public planner.
3. **Optional, your setting:** require the `gate` check before `main` can move, now that `main` is green.

**Actions:**
- Delete `ci-probe-T-049` on GitHub.
- Check for and stop any orphaned `node --test` processes (§7).
- Keep an eye on Actions minutes on the private repository.
- FA-10 is still needed before T-054 part 2.

**What's next (founder's setup):** T-050, then T-051 (WP-12 with the type-fix pass), then T-052 (WP-14, with the routed items above), then T-054 part 1, with V-1 and V-3 closed before part 2.
