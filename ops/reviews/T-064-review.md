# T-064 QA gate: T-063, API contract v1.2.5 with the W-5 and V-7 fail-safe changes

**Reviewer:** mj-qa-engineer · **For:** mj-ceo · **Date:** Wed 30 Dec 2026 · **Brief of record:** `ops/briefs/T-064.md` on `ceo-T-063` (F-45, F-46, C-58; F-42's environment rules).

**What I reviewed**
- **Branch.** `T-063` at **b569858e2d21d3848c178d5522e8e7b3e72e2a21**, 6 commits on `main` 793d93d. Every commit has the trailer and the "MedJourney agent team" identity, with summaries of 23–69 characters. Checked out in the detached worktree `.worktrees/qa-T-064`, removed at the end.
- **Read.** The brief and T-063's brief; F-45, F-46, C-57, C-58; my T-058 §4 (V-5, V-7) and T-062 §4 (W-2, W-5); `Sprint-2/api/` on the branch against v1.2.4 on `main`.
- **Method.**
  1. Findings from the diff.
  2. Probes: my earlier suites re-run, plus 10 new route and checker probes (`a5-t063.test.ts`) and one timing probe (`w5c.ts`).
  3. 14 planted breaches on copies.
  4. Only then `ops/reports/T-063.md`.
  5. The authors' gate and tests last.
- **Constraints.** No port, network, package or model call. Synthetic data only. Every run was time-limited.
- **CI for b569858: pending, relayed by mj-ceo.**

Scripts and outputs: `/private/tmp/claude-501/s/959422295605/scratchpad/T-064/` (`probes/`, `plants/`, `out/`).

## 0. Verdicts

| Item | Verdict | Open |
|---|---|---|
| **W-2** (wording) | **PASS** | None |
| **W-5** (built) | **PASS WITH MINORS** | X-1, X-3 (Nits) |
| **V-5** (wording and checker) | **PASS WITH MINORS** | X-2 (Nit) |
| **V-7** (built) | **PASS** | None |
| **Version bump** (v1.2.5 frozen, manifest, references) | **PASS** | None |
| **Regression** | **PASS** | None |
| **T-063 overall** | **PASS WITH MINORS** | 0 Blockers, 0 Majors, 0 Minors, 3 Nits. Merge once CI is green |

**Counts.** 95 probe tests pass on b569858 (64 T-058, 21 T-062, 10 new), plus `w5c.ts`. All 14 plants are caught by both my probes and the authors' suite. Gate: `check.sh` exit 0 three times; 2,028 tests pass, 0 fail; evals unchanged.

## 1. Contract against code

| v1.2.5 sentence | Code that makes it true | Probe evidence |
|---|---|---|
| **W-2**: the near-cancel EMERGENCY is sent as an ALERT first, and its row is stored while the run is open. If the server has ended the run, or the write fails, the row is refused and STORE_ERROR is alerted; P6, and a replay after the buffer, may lack it; P15 replays the ALERT. Only EMERGENCY goes out before its row | `chat.ts` `end()` (~271–297): `urgent` sent first, then `appendMessages`. On failure, STORE_ERROR when `urgent`. Non-urgent events follow only if the rows landed (`rowsLost`). The memory store refuses rows of an ended run | T13b, N5 (ALERT → `done` CANCELLED; no NOTICE row; P6 shows USER only; STORE_ERROR); N6 (ALERT → `error`); N7, N7b (a CLINICAL_QUESTION is never sent early). All pass |
| **W-5**: a P5 chat answer the guard discards that carries an EMERGENCY `show_notice` still shows the ALERT. Nothing else in it is used. The call stays stopped (BUDGET, usage). Trace `notice_code` is EMERGENCY. Ending: ALERT → COORDINATOR_FALLBACK (TURN) → `done` NO_CHANGE FALLBACK, or ALERT → VERSION_CREATED after a stored change. Same checks as an answer in time | `cancel.ts:144` (`RunBudgetSpent` carries the answer); `chat.ts:386` (first `show_notice`, no refusal, cleared fallback model); `chat.ts:512–520` (the two endings); `chatTraceRow` `notice_code` | W5-1, W5-2 (N8e re-run: now ALERT → VERSION_CREATED); W5-3 (text + EMERGENCY + `request_plan_change` + `get_stays` → only ALERT and fallback; no tool status, version, reply or regenerate call); W5-3b (late reply, late CLINICAL_QUESTION, CLINICAL-then-EMERGENCY, refusal, uncleared fallback model: no ALERT); W5-4 (failed rows: ALERT only, `done` FALLBACK) |
| W-5: "if the rows can't be stored, only the ALERT has gone out … and the turn ends with the same `done`" | `end()` with `rowsLost` | True for a failed write (W5-4). **Not** when the server has ended the turn (W5-5: watchdog → `error`, P16 + grace → `done` CANCELLED). **X-1** |
| W-5: with a cancel, C-54 gives the ending; a P16 after a discarded EMERGENCY came back is too late for it (commit 4) | `cancelOutranked` (`chat.ts:539`); V-3 (a) in `cancel.ts:125`, `:138` | W5-6 (P16 at microtask depths 0–12): every timing shows the ALERT, and a late reply never leaks. Plant R07 (commit 4 reverted) is caught by W5-6. With the cancel first, the turn ends NOTICE_SHOWN and the trace doesn't show that the budget had fired (**X-3**) |
| W-5 scope: regenerate answers carry no `show_notice` (P7, §2.7) | `client.ts:163` (`tool_calls` only on the chat route); `regenerate.ts` never reads `tool_calls` | True in code for any transport. The phrase "offers the model no tools" is a T-054 adapter duty, untested until then (noted in §3) |
| **V-5**: a turn stopped before its USER row sends only `error` (watchdog) or `done` CANCELLED (P16 + grace) | `supervise.ts` `closeStuckRun`; checker `api-contracts.ts` (one-event rule; W-5 pair at `:120`) | T4, T6 now report no stream problems. V5-1: accepts a lone `error`, a lone `done` CANCELLED and the W-5 pair. Refuses a lone `done` NO_CHANGE or VERSION_CREATED, a notice without USER, the pair twice, CLINICAL-then-fallback and a PLAN-scope fallback. Looser in one case: **X-2** |
| **V-7**: a non-boolean answer counts as the kill switch on, with FLAG_STORE_ERROR and the value never logged; `true` on, `false` off | `api.ts` `killSwitchOn` (~196–202, `FlagValueInvalid`), the only flag-read site | V7-1: `"true"`, `"false"`, `1`, `0`, `null`, `undefined`, `{}`, `[]`, `NaN` and a Boolean object give KILL_SWITCH with no model call on P1, P5, P7 and the P10 recompose, with `FlagValueInvalid` alerted. V7-2: the same at a P5 change's regenerate; `true` and `false` raise no alert. The flag-read bound (C9) still holds |
| **Version** | Contract and copy both v1.2.5 | Every check passes (list below) |

Version checks:
- `contracts/api-v1.2.5` is identical to `Sprint-2/api` apart from `MANIFEST.json`, and the gate's manifest step shows 19 of 19 files.
- `MJ-Contract` is `api-v1.2.5; contracts-v1.5.4`.
- No `api-v1.2.4` reference is left outside the contract's own history, and the old copy is removed, as in earlier version bumps.
- In the 5 schemas only the `$comment` line changed.

## 2. Planted breaches (14 on copies of b569858, one file changed each)

| Plant | Breaks | Authors' suite | QA |
|---|---|---|---|
| R01 | `RunBudgetSpent` doesn't carry the answer (no ALERT) | Caught (5) | W5-1 to W5-6 |
| R02 | Any discarded answer raises the ALERT | Caught (2) | W5-3b |
| R03 | Cleared-fallback-model check dropped | Caught (1) | W5-3b |
| R04 | No fallback notice after the ALERT | Caught (2) | W5-1, W5-3 |
| R05 | Fallback notice also after a stored change | Caught (1) | W5-2 |
| R06 | Fallback notice sent although the rows failed | Caught (1) | W5-4 |
| R07 | Commit 4 reverted (a cancel after the discarded EMERGENCY ends CANCELLED) | Caught (1) | W5-6 |
| S01 | V-7 reverted (non-boolean counts as off) | Caught (2) | V7-1, V7-2 |
| S02 | Only strings count as on | Caught (1) | V7-1 |
| S03 | Truthiness (`0` and `null` count as off) | Caught (2) | V7-1 |
| S04 | On, but no FLAG_STORE_ERROR | Caught (2) | V7-1 |
| S05 | `null` and `undefined` count as off | Caught (1) | V7-1 |
| U01 | V-5 checker accepts any single terminal event | Caught (1) | V5-1 |
| U02 | W-5 checker exception without the EMERGENCY-before check | Caught (1) | V5-1 |

**Result:** W-5 had 7 plants and V-7 had 5 (the brief asked for at least 4 each); the V-5 checker had 2 more. **The authors' suite catches 14 of 14, and so do my probes.** Each authors' run took about 2 s.

## 3. What mj-ceo asked about

- **The ALERT always reaches the person.** It does, in every W-5 ending: budget alone, after a change, failed rows, watchdog, P16 + grace, and P16 at 13 microtask timings.
- **Nothing else leaks.** Nothing else from the discarded answer gets out: no reply, other notice, change or tool round (W5-3, W5-3b, W5-6).
- **The fallback notice is never sent without its row** (W5-4, W5-5; plant R06).
- **Commit 4 is safe.** It can't let a non-EMERGENCY answer through: the plain budget fallback with a cancel still ends CANCELLED, or "too late". It only keeps the budget's ending for the discarded EMERGENCY. The fallback notice it lets out after the cancel point is the budget's own ending, as the contract says (W5-6).
- **The scope fact holds in code** (`client.ts:163`). "The route offers no tools" describes the request body T-054 will build. I'd add one line to T-054's acceptance: the regenerate request carries no tools.
- **The rebuilt branch** (T-061) isn't in scope here. This branch has 6 linear commits on 793d93d.
- **The author's process slip** was disclosed. One `rm -r` removed only an untracked folder that the copy tool had just generated in the author's own worktree, and nothing tracked was touched. It had no effect. It's for the record against the brief's no-destructive-commands rule.

## 4. New findings

| ID | Severity | Where | Finding and evidence | Fix |
|---|---|---|---|---|
| X-1 | Nit (wording) | `Sprint-2/api/api-contract-v1.md:496` (P5 build rules, W-5 bullet) | "If the rows can't be stored, only the ALERT has gone out … and the turn ends with the same `done`." That holds for a failed write. But when the server ended the turn during that write, the ending is the server's: `error` after the watchdog, `done` CANCELLED after P16 + grace (W5-5). The author's report table shows this, but the contract doesn't | Add: "…unless the server has already ended the turn (its `error` or `done` CANCELLED)". Next API commit |
| X-2 | Nit (test-side checker) | `test-support/api-contracts.ts:120` | The W-5 exception accepts ALERT → TURN fallback even after a change block (`… option, notice EMERGENCY, notice COORDINATOR_FALLBACK, done VERSION_CREATED`). v1.2.5 says no fallback notice after a stored change, and the server never sends one (W5-2). The two one-event streams are as stated; a lone `error` of any code is fine ("any run may end with `error`") | Refuse the pair when a `plan_changed` came earlier in the turn. With the next checker change |
| X-3 | Nit (trace accuracy) | `cancel.ts:125`, `:138` (V-3 (a) runs before the V-1 guard); `chat.ts` V-3 (a) branch | Sometimes the budget has fired and a P16 lands with the late EMERGENCY answer in hand. Then the V-3 (a) path treats it as an answer in time: the turn ends NOTICE_SHOWN and the trace records an answered call, with no `aborted` BUDGET entry and no fallback reason (`w5c.ts`: `{"attempts":1,"aborted":null,"fallback_reason":null,"notice_code":"EMERGENCY"}`). Plain W-5 with no cancel, or the cancel later, gives `aborted` BUDGET and FALLBACK. The ALERT reaches the person either way, and the contract's "C-54 gives the ending" covers the ending. The trace just loses the fact that the budget fired | When the budget had fired before the answer came back, record the handed-back answer as a stopped call (BUDGET, its usage) even on the V-3 (a) path. Or state in v1.2.5 that the cancel's path records it as answered. Next API commit, or T-054 |

**Checked and fine:**
- The emergency route, X-1, R-1, R-9, the V-1 guard, the kill switch with its read bound, the budget fallback on every route, slots (50 + 1) and erasure all hold: the T-058 and T-062 suites pass, 85 of 85.
- `killSwitchOn` is the only flag-read site.
- The V-7 alert carries the error name only, never the value.

## 5. The author's report, read last

`ops/reports/T-063.md` matches the code and my probes. Its W-5 table, including the watchdog row, its 18 plants and its contract check agree with what I found, apart from:
- **X-1:** the report's table has the watchdog ending, but the contract sentence doesn't.
- **Decision 4:** the report says the W-5 pair is accepted "only as EMERGENCY followed at once by one COORDINATOR_FALLBACK (TURN)". That's true, but it doesn't exclude the after-change case (X-2).
- **The cancel row:** the report doesn't mention X-3's trace effect.

I agree with its decisions 1–3.

## 6. Gate and tests (run last, on `.worktrees/qa-T-064`)

| Run | Result |
|---|---|
| `sh app/scripts/check.sh`, three runs in a row | **exit 0 ×3**, 10/10 steps (14 s, 12 s, 12 s); API manifest: `contracts/api-v1.2.5` matches `MANIFEST.json` and `Sprint-2/api` |
| `node app/scripts/run-tests.ts` | **2,028 tests, 319 suites: 2,028 pass, 0 fail**, 0 cancelled |
| Evals | 208 runs: 50 PASS, 158 SKIP, 0 FAIL; hard gates 0 (unchanged) |
| Worktree | Clean before and after |
| CI for b569858 | **Pending, relayed by mj-ceo** |

## 7. Process

- **Worktrees.** `.worktrees/qa-T-064` (detached at b569858) is removed. `.worktrees/T-064` (branch `T-064` from `main` 793d93d) is kept for mj-ceo. The main clone stayed on `main` 793d93d, and I touched no other worktree.
- **Commit.** One commit on `T-064`: this file only, through `app/scripts/hooks`, with the trailer.
- **Nothing else.** Nothing pushed, fetched or merged. No `gh`, no package, no port, no model call. My earlier probe originals are unchanged; copies are in `T-064/probes/`.
- **Refused commands:** none.
