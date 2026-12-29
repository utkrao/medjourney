# T-062 QA gate: T-061 safety fix (V-3, V-1, V-2's in-memory part, V-4)

**Reviewer:** mj-qa-engineer · **For:** mj-ceo · **Date:** Wed 30 Dec 2026 · **Brief of record:** `ops/briefs/T-062.md` on `ceo-T-061` (F-44, C-56; F-42's environment rules).

**What I reviewed**
- Branch `T-061` at **ca48e918d3859172e03e5b1dd677228527b89b24**: 5 commits on `main` 2bd451f. Checked out in the detached worktree `.worktrees/qa-T-062`, removed at the end.
- Read: handbook; my role file; F-44, C-54, C-55, C-56 (`ceo-T-061`); my T-058 review §4; API v1.2.4 §2.7, §2.8, P5, P16 (unchanged by T-061); the T-061 brief.
- **Method.** (1) Findings from the diff, against the brief and C-54. (2) Probes: my T-058 probes re-run (copies, `APP` at this head), then 21 new ones. I didn't read T-061's tests first. (3) 13 planted breaches on copies. (4) Only then `ops/reports/T-061.md`. (5) The authors' gate and tests last.
- No port, no network, no package, no model call. Synthetic data only. Every run was time-limited.
- **CI for ca48e91: pending, relayed by mj-ceo.**

Scripts and outputs: `/private/tmp/claude-501/s/959422295605/scratchpad/T-062/` (`probes/`, `plants/`, `out/`).

## 0. Verdicts

| Item | Verdict | Evidence | Open |
|---|---|---|---|
| **V-3 (a)** EMERGENCY that resolves with a cancel | **PASS WITH MINORS** | T13c; N1 in four timings; N2; N3, N3b | W-1 (test gap) |
| **V-3 (b)** EMERGENCY row slower than the grace or the watchdog, or failing | **PASS WITH MINORS** | T13b, N5, N6, N7, N7b | W-2 (the contract says "shown and stored"); W-1 |
| **V-1** late answer never used | **PASS WITH MINORS** | C6, T18, N8a–N8d | W-3, W-4 (Nits); W-5 (policy Nit) |
| **V-2 (a)** an ended run takes no writes, the trace insert allowed | **PASS** | N9, N11, N13, C18 (v2 no longer lands) | — |
| **V-2 (b)** the paid call's trace kept | **PASS** | T19, C17, C14b, C14c, N10, N12 | — |
| **V-4** no late USER row | **PASS** | T4 | — |
| **No regression** (screened emergency, X-1, R-1, R-9, kill switch, budget fallback on every route, slots) | **PASS** | T-058 suite 64/64 | — |
| **T-061 overall** | **PASS WITH MINORS** | 85 probes, all pass; 13 plants: QA 12 (the 13th is an equivalent by design), authors 9 | W-1, W-2 (Minor); W-3 to W-5 (Nit) |

- **The fixes do what F-44 asks:**
  - **EMERGENCY reaches the person.** It is shown if it resolves with the cancel, even a few microtasks after it. If its row write is slower than the 2 s grace or the watchdog, the ALERT is sent first. If the write fails, the turn still ends `done` NOTICE_SHOWN.
  - **R-1 still holds.** Everything else that resolves with a cancel is dropped: other notices, a reply, a tool round.
  - **Late answers are never used.** A model interface that ignores its signal and answers late gets no answer used on P1, P5, P7, a P5 change or the P10 recompose.
  - **Ended runs.** A run the server ended takes no new row, version, commit or end, yet keeps its paid call's trace on every route.
- **No Blocker, no Major.**
  - The two Minors are a gap in the authors' tests, and a contract sentence that the chosen V-3 (b) rule no longer meets in one case. Neither blocks the merge; route them as in §4.
- **Gate (run last):** `check.sh` exit 0 three times in a row (10/10 steps). Unit tests **2,009 pass, 0 fail**. Evals unchanged: 208 runs, 50 PASS, 158 SKIP, 0 FAIL, hard gates 0.
- **Recommendation:** merge `T-061` once CI is green on ca48e91. Before the first live call (T-054 part 2), add W-1's three tests and W-2's wording in the next API commit (with V-5 and V-7).

## 1. Probes

### 1.1 T-058 probes re-run on ca48e91 (64 tests: 64 pass; on 622eb67 it was 61)

| Probe | Result on ca48e91 |
|---|---|
| C6 (P1, a model that ignores its signal answers at 61 s) | **Pass:** COORDINATOR_FALLBACK (was: AI_DRAFT v1 stored) |
| T18 (the same on P5) | **Pass:** no `message`(ASSISTANT) |
| T13c (EMERGENCY in hand, the cancel processed before the turn reads it) | **Pass:** `{"EMERGENCY":"message notice:EMERGENCY done / NO_CHANGE","CLINICAL_QUESTION":"message done / CANCELLED"}` |
| T13b (EMERGENCY in hand, P16, NOTICE write past the grace) | `message notice:EMERGENCY done`: the ALERT is shown, but the late row is refused (no NOTICE row, W-2) |
| T19 (P5 closing write past the deadline + grace) | `CHAT traces stored: 1; rows: USER; run state: FAILED; alerts: RUN_STALLED` (was: 0 traces, ASSISTANT row landed) |
| C17 (P1 commit past the grace) | `version stored: false; traces readable: 1` (was 0) |
| C14b, C14c (P10 recompose commit; watchdog, P16 + grace) | `version 2 stored late: false; recompose traces stored: 1` (was 0) |
| C18 (P10 recompute store past 62 s) | `version 2 stored after the error: false` (was true) |
| T4 (hung in `listMessages`) | `rows stored after the server ended the turn: none` (was USER); stream still `error` alone (V-5, out of scope) |
| Regression set | Screened emergency T14; X-1 T12; R-1 T2; R-9 T3; kill switch C8, C9, C9b, C9c, T15, T15b; budget fallback C1, C12, T1, T7, T7b, T10, T11; slots C11 (50 + 1), C11b; erasure T16, T16b, T20: **all pass** |

### 1.2 New probes (`a4-t061.test.ts`: 21 tests, 65 assertion calls; all pass)

| # | What | Result |
|---|---|---|
| N1 ×4 | P5. The answer comes back and P16 lands in four orders: in hand before the cancel; the cancel one microtask after; the cancel first with the answer 10 microtasks later; the cancel first with the answer two event-loop turns later. Answers: EMERGENCY, CLINICAL_QUESTION, GUARANTEE_REQUEST, a reply, a `get_stays` tool call | In the first three orders, EMERGENCY is shown (ALERT), stored, `done` NOTICE_SHOWN. Two turns later it is dropped (`done` CANCELLED), as C-54 says. Every other answer, in all four orders: `message` → `done` CANCELLED, USER row only, no `tool_status`, no further call (R-1). |
| N2 | X-1 + cancel: change stored, then the EMERGENCY answer arrives with the cancel | ALERT after the change block, `done` VERSION_CREATED v2, row stored |
| N3, N3b | A P5 change regenerate, and P7, whose answer comes with the cancel | Dropped: statuses FAILED, `done` CANCELLED, no v2. Trace kept (cancelled, 1 attempt) |
| N5 | P16, then the EMERGENCY row write held past the grace | `message` → `notice` EMERGENCY (ALERT) → `done` CANCELLED (`model_called` true). Run CANCELLED. Row refused, STORE_ERROR. P6 lists USER only. After the run buffer expires, an idempotent replay rebuilds `done` CANCELLED only (W-2) |
| N6 | No cancel, the EMERGENCY row write held past the watchdog | `message` → `notice` EMERGENCY → `error`. Row refused, CHAT trace kept |
| N7 | CLINICAL_QUESTION in N5's place | Not sent before its row. `message` → `done` CANCELLED, row refused (nothing else is sent early) |
| N7b | The NOTICE row write fails, no cancel | EMERGENCY: ALERT shown, STORE_ERROR, `done` NOTICE_SHOWN, run DONE, trace kept (before T-061: `error`, no ALERT). CLINICAL_QUESTION: `error`, not shown (unchanged) |
| N8a | P7, a model that ignores its signal answers at 61 s | COORDINATOR_FALLBACK (TURN) → FAILED → `done` FALLBACK. No v2. Trace `aborted` [{call 1, attempt 1, BUDGET}], with the answer's usage, output null |
| N8b | P5 change regenerate, the same | `done` FALLBACK, no v2 |
| N8c | P10 recompose, the same | COORDINATOR_FALLBACK v2. Trace attempt `aborted` BUDGET, output null. The version's `generated_by` names the discarded answer's model (W-3) |
| N8d | P1, P5, P7: a model that ignores its signal answers after a P16 | Nothing used or stored. P1 marks the attempt `aborted` CANCEL. P5 and P7 count the call with its tokens but add **no** `validation.aborted` entry (W-4) |
| N8e | T-053's old X-1 placement: the client returns EMERGENCY after a stored change, then the budget fires before the turn reads it (manual clock) | `done` VERSION_CREATED with **no notice**: the EMERGENCY is dropped by V-1's guard (W-5; unreachable with real timers) |
| N9 | Store against an ended run (P1's run, DONE) and a running one | Refused because the run has ended: `appendMessages`, `appendRunVersion`, `commitCompose`, `finishRun`, `finishRunWithTrace`. Allowed: `insertTrace`, and `appendMessages` for a RUNNING run |
| N10 | P5 ASSISTANT rows land, then the store answers after the watchdog | No second end of the run (it stays FAILED). CHAT trace kept (`fault` RunStalled). Nothing sent after the `error` |
| N11 | P7 `appendRunVersion` held past the watchdog | `error`. Late version refused. REGENERATE trace kept (`fault` RunStalled) |
| N12 | P1 commit (watchdog); P10 recompose commit (watchdog, and P16 + grace) | No version. One COMPOSE trace each: RunStalled, or `cancelled` after P16 |
| N13 | P10 recompute `appendRunVersion` held past the watchdog | `error`. Late v2 refused |

## 2. Planted breaches (13, on copies of the ca48e91 tree, one file changed each)

| Plant | Breaks | Authors' suite | QA catches |
|---|---|---|---|
| Q01 | V-1 guard removed from the compose call | **Caught** (1, `run-late`) | C6, N8c |
| Q02 | V-1 guard removed from `untilCancelled` | **Caught** (3, `run-late`, `cancel`) | T18, N8a, N8b |
| Q03 | `untilCancelled` drops a value that resolves after the cancel won the race | **Caught** (1) | T13c, N1, N2 |
| Q04 | It drops the value in the "answer with the cancel" branch | **Caught** (1) | N1 |
| Q05 | EMERGENCY sent after the closing store (the old order) | **Caught** (2) | N5, N6, N7b |
| Q06 | `appendMessages` takes rows of an ended run | **Caught** (3, `memory-store`, `run-late`) | N5, N6, N7, N9 |
| Q07 | `appendRunVersion` stores a version of an ended run | **Caught** (1, `memory-store`) | N9, N11, N13 |
| Q08 | `end()` no longer re-checks `closedBy` after its rows landed | **Caught** (1) | N10 |
| Q09 | `composeRun` no longer writes the trace alone after a refused commit | **Caught** (2) | N12 |
| **Q10** | Any answer that came with the cancel goes on, not only EMERGENCY | **Missed** | N1 (`get_stays`: `tool_status` sent after the cancel point, an R-1 break) |
| **Q11** | Every closing notice sent before its row, not only EMERGENCY | **Missed** | N7, N7b (a CLINICAL_QUESTION shown though its row failed; `done` NOTICE_SHOWN instead of `error`) |
| **Q12** | `arrivedWithCancel` waits one microtask instead of one event-loop turn | **Missed** | N1 micro-after-cancel (EMERGENCY dropped) |
| Q13 | V-4 check removed | Missed | Missed. **Equivalent by design:** the store refusal (V-2 (a)) still keeps the row out, as the author's K06 says |

**Result:** QA 12/13; authors 9/13. Q13 is an equivalent plant. Every authors' run finished in about 2 s. Q10 to Q12 are W-1.

## 3. What mj-ceo asked me to look at hardest

- **V-3 (b)'s rule (EMERGENCY before its row).**
  - The person always gets the ALERT: through P16 + grace (N5), the watchdog (N6), and a failing write (N7b).
  - Nothing else goes early: N7, and plant Q11 shows what that would break.
  - A refused late row gives exactly the gap the author states, plus one more effect. P6 lacks the NOTICE row (stated). After the run buffer expires, the idempotent replay rebuilds `done` CANCELLED alone (not stated, but it follows from the same refusal). During the buffer, P15 replays the ALERT.
  - That conflicts with v1.2.4's "shown **and stored**": W-2.
- **V-3 (a) timings.**
  - Microtask and same-macrotask orders: the EMERGENCY is shown.
  - Two event-loop turns later: dropped, as C-54 says.
  - Non-EMERGENCY answers are dropped in every timing (N1). Q10 and Q12 show the authors' tests don't pin the last two points (W-1).
- **The changed X-1 test** (`run-budget-turns.test.ts`).
  - X-1's intent is still tested: the budget fires after the turn has the answer and before it ends, and the ALERT is still shown. That is my T12, which passes.
  - The old placement (budget between the client returning and the turn reading) now counts as a late answer by design. With a stored change the turn then ends with no notice (N8e).
  - Real timers can't fire inside that microtask window, so I judge the change **acceptable, not a weakening for reachable timings**. W-5 asks mj-ceo to state the budget/EMERGENCY policy explicitly.
- **The rebuilt branch.** Verified:
  - each replayed commit has the same tree as the one it replaces (7634246→5ecf34a, 7dfc281→ef6cdc4, 054f9ae→1145948);
  - only commit 2's summary changed (73 → 71 characters);
  - ca48e91 adds only `ops/reports/T-061.md`;
  - all 5 commits carry the trailer and the "MedJourney agent team" identity, with summaries of 23 to 71 characters.
  - Nothing was pushed before, so it is not a force-push.

## 4. New findings

| ID | Severity | Where | Finding and evidence | Fix (owner, when) |
|---|---|---|---|---|
| **W-1** | **Minor** (tests on a safety rule) | `src/server/api/run-late.test.ts` | Three plants of T-061's own rules pass the authors' suite: **Q10** (an answer that came with the cancel goes on: a `get_stays` round sends `tool_status` after the cancel point, an R-1 break); **Q11** (every closing notice sent before its row: a CLINICAL_QUESTION is shown though its row failed); **Q12** (a one-microtask wait: an EMERGENCY that resolves a few microtasks after the cancel is dropped). The code is right today (N1, N7, N7b); nothing stops a regression | Add three tests: N1's non-EMERGENCY cases with a `get_*` tool call and the micro-after-cancel timing; N7b's failing CLINICAL_QUESTION row (mj-tech-lead, next API commit, before T-054 part 2) |
| **W-2** | **Minor** (contract) | API v1.2.4 P5 build rules ("an EMERGENCY `show_notice` … is shown … and stored as the turn's NOTICE row") and P16 ("still shown and stored"); `chat.ts` `end()` | Under the chosen rule, when the server ends the turn first (P16 + grace, or the watchdog), the EMERGENCY is **shown but never stored**. The store refuses the row (N5, N6), so P6 never lists it, and once the run buffer expires a replay rebuilds `done` CANCELLED only. The author states the P6 part and offers a one-line v1.2.5. The screened route already says "events sent even if the write fails"; the model route doesn't | Write the rule into P5's build rules and P16: the ALERT is sent first, a missing row is alerted, and P6 may lack it. Or let the store accept an EMERGENCY NOTICE row as a second exception, so P6 matches what the person saw (mj-ceo's call; the author chose not to). Next API commit, with V-5 and V-7, before the first live call |
| W-3 | Nit | `pipeline.ts:415` (`last = result`) before the guard at `:423` | A COORDINATOR_FALLBACK version made by V-1's guard names the **discarded** answer in `generated_by`. With a 61 s answer from `claude-late-model-x`: model `claude-opus-5-5`, answered_by_model `claude-late-model-x`, effort, prompt. The abort path gives nulls for the same situation | Run the guard before `last = result` (one line moved) |
| W-4 | Nit | `cancel.ts` (the cancel-first branch's `after` hands a late value to `onLate`); `chat.ts`, `regenerate.ts` `onLate` (`calls.push(late)`) | A late answer after a P16, from a model that ignores its signal, is marked differently per route. P1 marks the attempt `aborted` CANCEL (`pipeline.ts:418`). P5 and P7 count it as an answered call with its tokens, with no `validation.aborted` entry (N8d) | In `onLate`, record such a value as a stopped call (cause CANCEL, its usage) |
| W-5 | Nit (policy) | `cancel.ts:138` (V-1 guard); C-54 | C-54's EMERGENCY exception covers a cancel, not the budget. An EMERGENCY the client returned is dropped by the guard if the budget fires before the turn reads it, and after a stored change the turn ends VERSION_CREATED with no notice at all (N8e). That window is microtasks wide, so real timers can't hit it through `createPlannerLlm`. Only a model interface that ignores its signal can reach it | mj-ceo decides whether the exception extends to the budget's guard for an EMERGENCY `show_notice`, and states it with W-2's wording |

**Checked and fine:**
- `untilCancelled` is now typed on `LlmResult`, and every call site matches.
- P13 and the watchdog still drop an EMERGENCY handed back after the stream ended (`cancelOutranked` checks `!run.ended()`).
- The one-turn wait delays only the cancel's own ending, not other runs.
- `appendRunVersion(… run_id)` is passed by both callers.
- Every stream in §1 is valid against PlanEvent.v1 and §2.8, except V-5's `error`-only case.

## 5. The author's report, read last

`ops/reports/T-061.md` matches the code and my probes. The 13 plants (K01–K13) and QA's 64/64 confirm what I see. Differences:
- **Item 5, "no wording change needed":** I disagree for V-3 (b) (W-2). The rule doesn't only change "the server's internal order": in one case a client-visible outcome (the stored row, P6, a late replay) now differs from v1.2.4's text. The author's fallback (fold it into the next API commit) is fine.
- **Plants:** the author's 13 cover the removals. They don't cover the "too wide" or "too short" variants (my Q10 to Q12), which is W-1.
- **Decision 3 (V-1 arrival point)** and the X-1 test change: agreed, with W-5 as a policy note.
- **For T-052:** the author's list is complete (the refusal inside the transaction, signal or statement timeout, `appendRunVersion(run_id)`).

## 6. Gate and tests (run last, on `.worktrees/qa-T-062`)

| Run | Result |
|---|---|
| `sh app/scripts/check.sh`, three runs in a row | **exit 0 ×3**, 10/10 steps (13 s, 12 s, 13 s) |
| `node app/scripts/run-tests.ts` | **2,009 tests, 314 suites: 2,009 pass, 0 fail**, 0 cancelled |
| Evals | 208 runs: 50 PASS, 158 SKIP, 0 FAIL, 0 ERROR; hard gates 0 (unchanged) |
| Worktree | Clean before and after |
| CI for ca48e91 | **Pending, relayed by mj-ceo** |

## 7. Process

- Worktrees:
  - `.worktrees/qa-T-062` (detached at ca48e91), removed at the end;
  - `.worktrees/T-062` (branch `T-062` from `main` 2bd451f), kept for mj-ceo.
- The main clone stayed on `main` 2bd451f; no other worktree touched.
- One commit on `T-062`: this file only, through `app/scripts/hooks`, with the trailer.
- Nothing pushed, fetched or merged. No `gh`, no package, no port, no model call.
- The T-058 probe originals are unchanged; copies are in `T-062/probes/`.
- **Refused commands: none.**
