# T-058 QA gate, area (a): T-053 run budget and abort signal (the first §8.1 hard gate), and (d) closure of T-057 Part A

**Reviewer:** mj-qa-engineer · **For:** mj-ceo · **Date:** Tue 29 Dec 2026 · **Brief of record:** the F-42-adjusted `T-058.md` (scratchpad copy; the same text is `ops/briefs/T-058.md` on `S5A-ceo`). It ran in the current environment (F-42, C-52, F-43). Areas (b) and (c) (T-052) are **not run (F-42)**.

**What I reviewed**
- Branch `T-053` at **622eb67b0634a82b0b80013eaffce3c78644e84a**: 15 commits on `main` ee5e969 (7 build commits to aaa5e29, then the T-057 fix pass 507b80c..622eb67). All 15 end with the trailer, all authored "MedJourney agent team". Summary lines are 72 characters or fewer except 18aaee8 (73, U-7, accepted by mj-ceo). Checked out in the detached worktree `.worktrees/qa-T-058`, removed at the end. Built on Node built-ins before the toolchain (F-42): `tsc`, ESLint and Prettier aren't criteria.
- Read: handbook, my role file; DECISIONS C-39, C-40, C-46 to C-49, F-38(3), F-42, C-52, F-43, C-53 (`S5A-ceo`); MASTER-PLAN §8.1; API contract v1.2.4 §2.5, §2.7, §2.10, §2.12, §4 P1, P5, P7, P10, P13, P16, §12 (branch); the T-053 brief.
- **Method.** (1) Findings from the code and the contract. (2) My own probes (§1) through `api.handle(new Request(…))`, on a harness of my own (`lib.ts`) over the API under review: the in-memory store wrapped so any call can be held behind a gate, the replay transport with hanging and slow recordings, hand-built transports and model interfaces, manual timers on a manual clock that fire one by one with all pending work run first. I didn't read the authors' T-053 tests before writing them. (3) Planted breaches (§2) on copies under the scratchpad. (4) Only then `ops/reports/T-053.md` (both sections) and `git show T-057:ops/reviews/T-057-cross-review.md` (§6). (5) The authors' gate and tests last (§7). No port, no network, no package, no model or API call; synthetic data only.
- **CI for 622eb67: pending, relayed by mj-ceo.** Locally: `sh app/scripts/check.sh` exit 0 three times in a row (10/10 steps); unit tests **1,995 pass, 0 fail**; evals unchanged.

Scripts and outputs: `/private/tmp/claude-501/s/959422295605/scratchpad/T-058/` (§8).

## 0. Verdicts

| Area | Verdict | Open |
|---|---|---|
| **(a) Run budget and abort gate (T-053 at 622eb67)** | **PASS WITH MINORS** | V-1, V-2, V-3 (Minor); V-4 to V-7 (Nit). None blocks the merge or the first live model call; routing in §4 |
| (b) Database runtime and migrations | **Not run (F-42)** | T-052 waits for the founder's setup |
| (c) Postgres `PlanStore` | **Not run (F-42)** | T-052 waits |
| **(d) T-057 Part A fixes** | **PASS WITH MINORS** | U-1 (1)(2)(3)(5), U-2, U-3, U-4, U-6, U-8, U-9 closed; U-1 (4) on T-052's list as routed; U-7 accepted; **U-5 partly open** (its residual is V-1) |

- **The gate's subject holds.** On every route that calls a model (P1, P5 with a tool round and a chat change, P7, the P10 recompose), a hung call ends at the budget with the route's fallback, a P16 aborts the call itself (the transport sees the signal), and a compose run's slot comes back at once and exactly once, also with 50 hung P1 runs and the 51st request. Nothing that arrives after the deadline is used or stored through `createPlannerLlm`, the only model path in the product. Aborted calls are traced with their reported usage, and P13 erases those traces. The emergency route, X-1, R-1, R-9 and the kill switch hold, and so does the new flag-read bound. The fix pass bounds the run, not only its calls: the watchdog and the cancel grace end runs hung outside a model call on P1, P5, P7 and P10.
- **Counts.** 64 probe tests (286 assertion calls). On 622eb67, 61 pass; the 3 that fail are findings (C6 and T18 are V-1, T13c is V-3). Of 17 planted breaches, my probes catch **17**, the authors' suite **16** (it misses P06, a budget not frozen at start). Every authors' run on a plant finished in 61 s or less and named its failures (U-9 holds).
- **Findings:** 0 Blockers, 0 Majors, **3 Minors** (V-1: a model interface that ignores the signal gets its post-deadline answer used; V-2: a paid call's trace is lost when the server ends a run during its closing write; V-3: the EMERGENCY-before-cancel rule has two gaps, one opened by the fix pass's cancel grace) and **4 Nits** (V-4 to V-7).
- **Known limits (author):** both acceptable for the §8.1 gate (§5): neither involves a model call or a slot. The first one needs V-2's trace fix and the T-052 items listed there.
- **Recommendation:** merge `T-053` once CI is green on 622eb67, and mark MASTER-PLAN §8.1 row 1 done. Put V-1 on T-054's acceptance list (or a two-line guard, §4). Fix V-2 and V-3 before G1, with T-052, when store latency becomes real. V-4 to V-7 go with the next API version or to T-052, as listed.

## 1. My probes (written before reading the authors' tests)

Three files, 64 tests, run with `timeout` and `{ timeout: 10_000 }` each. "Hung" means a recording or a held call that never answers by itself; time moves only on the manual clock.

### 1.1 Compose runs: P1 and the P10 recompose (`a1-compose.test.ts`: 26 tests; 25 pass)

| # | What | Result |
|---|---|---|
| C1 | P1, hung transport, cap 1 | Still in flight at 59,999 ms (a second P1 gets 503); at 60,000 ms `transport.aborted` [0], nothing in flight. `notice` COORDINATOR_FALLBACK → `done` VERSION_CREATED, outcome COORDINATOR_FALLBACK, `model_called` true. Stored v1 is COORDINATOR_FALLBACK. Trace: RUN_BUDGET, attempt 1 `aborted` BUDGET, the reported usage, `cancelled` false. Run DONE, no timer left, the slot back. **Pass** |
| C1b | Recording due at 61 s | Fallback at 60 s; no store call after the end; no v2; the recording's timer cleared. **Pass** |
| C2 | A transport that ignores its signal and answers at 61 s | The client ends the call at 60 s; the late answer changes nothing; trace BUDGET with the usage reported before the abort, output null. **Pass** |
| C7 | Retrieval takes 61 s (decision (b)) | COORDINATOR_FALLBACK, `model_called` false, RUN_BUDGET, 0 attempts, no call. **Pass** |
| C10 | Attempt 1 invalid at 59.5 s; the retry's flag read held across 60 s | No retry sent; trace RUN_BUDGET, 1 attempt with its failures, not marked aborted. **Pass** |
| C3 | P16 during a hung call | Transport aborted; `done` CANCELLED (`model_called` true); no version; trace `cancelled`, `aborted` CANCEL, usage; run CANCELLED; no timer left; the slot back at once. **Pass** |
| C3b | P16 while hung in retrieval (U-1 (2)) | The slot is back at once while the pipeline is still hung; when retrieval answers, the cancelled pipeline never calls the model. **Pass** |
| C4 | Hung retrieval, no cancel (U-1 (3)) | RUNNING at 61,999 ms; at 62,000 ms `error` INTERNAL_ERROR retryable, RUN_STALLED, run FAILED. When retrieval answers: no model call, no version, no timer. The daily plan (limit 1) and the slot came back. **Pass** |
| C5 | A model interface that ignores the signal and hangs | The watchdog ends it (`error`); when it answers, no version; one trace, `fault` RunStalled, output null. **Pass** |
| **C6** | The same interface answers at 61 s, after the budget, within the grace | **Fail (V-1):** outcome PLAN. The post-deadline answer is validated, costed and stored as AI_DRAFT version 1 |
| C8 | Kill switch on and the budget spent before the first call | KILL_SWITCH version, trace `kill_switch` true, no call. **Pass** |
| C9 | Flag read never answers (U-1 (1)) | No call at 1,999 ms; at 2,000 ms KILL_SWITCH version, FLAG_STORE_ERROR `FlagReadTimeout`. A later rejection of the read: no unhandled rejection; no timer left. **Pass** |
| C9b | Flag read answers at 1.9 s | false: the call goes ahead (PLAN); true: KILL_SWITCH. **Pass** |
| C9c | Retrieval 59 s, then a flag read that hangs across the budget | KILL_SWITCH wins, no call. **Pass** |
| C11 | **50 hung P1 runs, then the 51st** | 50 × 200, all in flight; the 51st gets 503 with `Retry-After`. One P16 frees one slot at once (the 51st gets 200); a second P16 on the ended run frees nothing (503). At 60 s every call is aborted and every run ends in a fallback version; then **exactly 50** of 51 new requests get a slot (a double release would let 51 in). **Pass** |
| C11b | 50 runs hung in retrieval | 50 RUN_STALLED at 62 s; then exactly 50 of 51. **Pass** |
| C12 | P10 recompose (new languages), hung call, cap 1 | At 60 s COORDINATOR_FALLBACK v2 holding the new answers; trace RUN_BUDGET, BUDGET; nothing in flight, no timer; the slot back. **Pass** |
| C13 | P10 recompose, P16 | `done` CANCELLED, no v2, trace CANCEL, slot back at once, plan unlocked. **Pass** |
| C14 | P10 recompose, a model interface that ignores the signal | Watchdog `error`, plan unlocked, run FAILED; the late answer stores no v2; the daily plan given back. **Pass** |
| C14b, C14c | P10 recompose, `commitCompose` hung; ended by the watchdog / by P16 + grace | Terminal event (`error` / `done` CANCELLED), plan unlocked, slot back. When the write resumes, the memory store refuses it ("a run ends once"): no v2, and **no trace of the paid call** (V-2). **Pass** (behaviour recorded) |
| C15 | The caller's config object changed after start (budget 600, grace 60), with and without an injected registry | The budget stays 60 s (K-7, U-3). **Pass** |
| C16, C16b | Ranges (U-4) | 0, 601, 1.5, −1, NaN, "60", missing: refused at start; 1/600, 1/60, 1/30 start. With budget 1 s and grace 1 s: fallback at 1 s, watchdog at 2 s. **Pass** |
| C17 | P1 `commitCompose` hung past the grace | Stream `error`; the resumed commit is refused: no version, **the paid call's trace lost** (V-2). Recorded |
| C18 | P10 recompute (no model), store hung past 62 s | `error`, plan unlocked; the write already under way then **lands (v2 stored after the error)**: the author's known limit. Recorded |

### 1.2 Turns: P5 (tool round, chat change) and P7 (`a2-turns.test.ts`: 26 tests; 24 pass)

| # | What | Result |
|---|---|---|
| T1 | P5: `get_stays` at once, then a hung call 2 | Still running at 59,999 ms; at 60 s transport `aborted` [2]. `message` → `get_stays` STARTED/FINISHED → `notice` COORDINATOR_FALLBACK (TURN, `ntc_coordinator_fallback_turn.v1`) → `done` FALLBACK, `model_called` true. Rows USER (false), NOTICE (true). CHAT trace: 2 attempts, `aborted` [{call 2, attempt 1, BUDGET}], RUN_BUDGET, tokens 4,900 + reported. Plan unlocked, no timer. Stream valid (schema, §2.8). **Pass** |
| T1b | 30 s in the store before the first call | Still running at 89,999 ms, fallback at 90 s: the turn's budget starts at its first call. **Pass** |
| T10 | Chat change, its regenerate call hangs | `request_plan_change` STARTED → `regenerate_item` STARTED → COORDINATOR_FALLBACK → `regenerate_item` FAILED → `request_plan_change` FAILED → `done` FALLBACK; REGENERATE trace `aborted` BUDGET; no v2. **Pass** |
| T11 | Change stored, the next chat call hangs | `done` VERSION_CREATED v2, no fallback notice; CHAT trace `aborted` {call 2}. **Pass** |
| T12 | X-1: change stored, `show_notice` EMERGENCY, its NOTICE row write held past 60 s | ALERT shown after the change block, row stored, `done` VERSION_CREATED. **Pass** |
| **T18** | A model interface that ignores the signal answers at 61 s | **Fail (V-1):** the late reply is sent as `message`(ASSISTANT) and stored |
| T2 | P16 during the hung call 2 | Transport aborted; `done` CANCELLED; USER row only; trace `aborted` [{call 2, CANCEL}], `cancelled`, tokens summed; run CANCELLED; no timer. **Pass** |
| T3 | R-9: P16 while the flag read is held | No chat call sent; `done` CANCELLED, `model_called` false. **Pass** |
| T13 | U-6: P16 during the closing rows' write | Too late for any outcome: EMERGENCY and CLINICAL_QUESTION are both shown and stored, `done` NOTICE_SHOWN. **Pass** |
| **T13c** | EMERGENCY answer in hand, the cancel processed before the turn reads it | **Fail (V-3a):** `done` CANCELLED, no notice (CLINICAL_QUESTION in the same place: CANCELLED, as it should be). A variant with the cancel queued one microtask after the answer: same; queued a macrotask later: shown (too late) |
| T13b | EMERGENCY in hand, P16, the NOTICE row write held past the 2 s grace | **The server ends the turn `done` CANCELLED; the EMERGENCY row lands later but the ALERT is never shown** (V-3b). Recorded |
| T4 | Hung before the first call (`listMessages`) | RUNNING at 61,999 ms; at 62 s `error` INTERNAL_ERROR retryable, RUN_STALLED, run FAILED, plan unlocked, no call later, no timer. **But the USER row is stored when the read resumes** (V-4), and the stream is `error` alone (V-5). **Pass** (behaviour recorded) |
| T5 | Hung after a call (the regenerate rate read) | `message` → `request_plan_change` STARTED → FAILED → `error`; no regenerate call later; no v2; CHAT trace `fault` RunStalled, INTERNAL_ERROR, 1 attempt. **Pass** |
| T6 | P16 while hung in the store | RUNNING at 1,999 ms; at 2 s `done` CANCELLED (`model_called` false) by the server, run CANCELLED, plan unlocked. The stream is `done` alone (V-5). **Pass** |
| T19 | The ASSISTANT row's write hung past 62 s | `error`. When the write resumes, USER and ASSISTANT rows land (known limit), the run stays FAILED, and **the CHAT trace is lost**: `end()` then calls `finishRunWithTrace`, which the store refuses (V-2). Recorded |
| T7 | P7, hung call | At 60 s: STARTED → COORDINATOR_FALLBACK (TURN, BANNER) → FAILED → `done` FALLBACK; trace `aborted` [{call 1, attempt 1, BUDGET}], usage, output null; no v2; no timer. **Pass** |
| T7b | P7: attempt 1 invalid at 59.5 s, the retry hangs | Retry aborted at 60 s; calls [1, 2], no third; trace `aborted` [{call 2, attempt 2, BUDGET}]. **Pass** |
| T8 | P7, P16 | STARTED → FAILED → `done` CANCELLED; transport aborted; trace CANCEL; no v2. **Pass** |
| T9, T9b | P7 hung in the store after the model answered; watchdog / P16 + grace | STARTED → FAILED → `error` at first call + 62 s / `done` CANCELLED at 2 s; no v2 later; trace `fault` RunStalled / `cancelled`; plan unlocked. **Pass** |
| T14 | EMERGENCY while another turn hangs in its call | Answered at once (not 409): `message` → `notice` EMERGENCY (ALERT) → `done` SCREENED, `model_called` false. No flag read, no model call, no timer left by its run. **Pass** |
| T15 | Flag read never answers, P5 and P7 | At 2 s: P5 `notice` KILL_SWITCH → `done` KILL_SWITCH; P7 KILL_SWITCH with no `tool_status`; no call; 2 × `FlagReadTimeout`. **Pass** |
| T15b | Budget spent and the switch on at a chat change's regenerate | KILL_SWITCH, no COORDINATOR_FALLBACK, no regenerate call. **Pass** |
| T16 | P13 during a hung P5 call | 204; `error` PLAN_NOT_FOUND; transport aborted. The CHAT trace is stored erased (session, output and `inputs_hash` null, `erased_at` set), keeping `aborted` [{call 2, CANCEL}] and the tokens. **Pass** |
| T16b | P13 during a hung P1; P13 after a budget-stopped P7 | Slot back; COMPOSE trace erased with attempt CANCEL and usage; REGENERATE trace erased keeping `aborted` BUDGET. **Pass** |
| T20 | Watchdog-ended turn, then P13, then the hung step resumes | The late CHAT trace is stored erased. **Pass** |

### 1.3 Client, transport, registry (`a3-llm-runs.test.ts`: 12 tests; 12 pass)

L1 signal fired before the call: nothing sent, the recording not used up. L2 abort in flight: rejects at once with the reported usage, the transport lists it, no listener left. L3 a transport that ignores its signal: the call ends at the abort; its later answer and usage are dropped; no unhandled rejection. L4 (U-2) partial reports merge count by count, a lower later value never lowers a count. L5 a synchronous throw, or a rejection after the abort: no hang, no unhandled rejection. L6 five answered calls on one run signal leave no abort listener; an aborted slow recording clears its timer. L7 without a signal the call is unbounded (by design: every API call site passes one, checked in `pipeline.ts:394–397`, `chat.ts:345`, `regenerate.ts:260`). R1 to R5: the budget is armed once; the watchdog runs from the start and moves to budget + grace when the budget is armed; a cancel after the budget still gets the grace; `close` drops late events, aborts the signal and is once only; a cancel is never a spent budget.

## 2. Planted breaches (area (a) only)

17 plants, each on its own copy of the 622eb67 tree (`app`, `Sprint-1`, `Sprint-2`) under the scratchpad, never on a branch. Each copy differs from the tree in exactly one file. For each: the authors' whole `src` suite, then my three probe files (`APP=<copy>`). "QA catches" lists my probes that fail on the plant and pass on 622eb67.

| Plant | What it breaks | Authors' suite | QA catches |
|---|---|---|---|
| P01 | Transport not told of the abort (the client still ends the call) | **Caught:** 17 fail (`abort`, `pipeline`, `run-budget-compose`, `run-budget-turns`) | C1 C3 C11 C12 C13 L2 L6 T1 T2 T8 T16 |
| P02 | Slot released twice (no once-only guard) | **Caught:** 1 (`run-budget-compose`) | C11 C11b |
| P03 | The client trusts the transport to honour the abort: a deaf provider's post-deadline answer is used and stored | **Caught:** 1 fail + 2 timed out (`abort`) | C2 L3 L4 L5 |
| P04 | An aborted compose call leaves no trace | **Caught:** 7 (`pipeline`, `run-budget-compose`) | C1 C2 C3 C12 C13 T16b |
| P05 | Cancel and budget don't reach the transport on `untilCancelled` (P5, P7) | **Caught:** 2 fail + 6 timed out (`cancel`, `run-budget-turns`) | T1 T1b T2 T7 T7b T8 T10 T11 T14 T16 T16b |
| P06 | Budget read live from the caller's config (not frozen at start) | **Missed** (0 fail) | C15 |
| P07 | The emergency route calls the model | **Caught:** 4 (`p5-chat`, `run-budget-turns`) | T14 |
| P08 | Kill switch loses to the budget (budget checked first) | **Caught:** 1 (`pipeline`) | C8 |
| P09 | Flag read unbounded (U-1 (1) reverted) | **Caught:** 2 timed out (`run-bounds`) | C9 C9c T15 |
| P10 | No watchdog before the budget starts | **Caught:** 2 fail + 1 timed out (`run-bounds`, `runs`) | C18 R1 T4 |
| P11 | P16 doesn't free a compose slot at once (U-1 (2) reverted) | **Caught:** 2 (`run-bounds`) | C3b |
| P12 | Compose budget starts at the first call (decision (b) reverted) | **Caught:** 1 (`run-bounds`) | C7 |
| P13 | Usage reports replace instead of merging (U-2 reverted) | **Caught:** 1 (`abort`) | L4 |
| P14 | Watchdog leaves the run row RUNNING (plan locked) | **Caught:** 4 (`run-bounds`) | C4 C14 C14b C18 T4 T9 |
| P15 | Budget timer doesn't abort the signal | **Caught:** 2 fail + 7 timed out | C1 C1b C2 C11 C12 C15 C16b R1 T1 T1b T7 T7b T10 T11 T14 T16b |
| P16 | P13 doesn't abort the model call | **Caught:** 1 fail + 2 timed out | T16 T16b |
| P17 | CHAT `aborted[].call` is the attempt (U-8 reverted) | **Caught:** 1 (`run-budget-turns`) | T1 T2 T11 T16 |

**Result:** QA 17/17; authors **16/17** (P06 missed: no authors' test changes a mutable config after start and waits for the budget; their K-7 test uses a frozen object, which this plant can't be told apart from). Every authors' run on a plant finished in 2–61 s and named each failure; tests that hang time out at 10 s by name (U-9 closed).

## 3. Closure of T-057 Part A (verdict (d))

| ID | Sev | Status | Evidence (my probes and plants) |
|---|---|---|---|
| U-1 (1) flag read bounded | Minor | **Closed** | C9, C9b, C9c, T15; plant P09 caught by both |
| U-1 (2) P16/P13 free a compose slot at once | Minor | **Closed** | C3b (hung retrieval), C13, C11, T16b; plant P11 caught by both |
| U-1 (3) run watchdog and cancel grace | Minor | **Closed** | P1 C4, C11b; P10 C14, C14b, C14c; P5 T4, T5, T6; P7 T9, T9b; P10 recompute C18. Error INTERNAL_ERROR retryable, RUN_STALLED, run FAILED or CANCELLED, plan unlocked, slot and daily plan back, no model call afterwards; plants P10 and P14 caught by both. Residuals V-2, V-4, V-5 |
| U-1 (4) store and retrieval bounded | Minor | **Routed to T-052** (not run, F-42), as decided | Known limit KL-1 (§5) |
| U-1 (5) docs | Minor | **Closed** | §2.7 states what is bounded and from when; §2.10 per-route flag reads; P16 grace |
| Decision (b) compose budget from the run's start | — | **Closed** | C7 (`model_called` false fallback, no call), T1b (P5 from the first call); plant P12 caught by both |
| U-2 usage merged count by count | Minor | **Closed** | L4; plant P13 caught by both |
| U-3 limits from the frozen config | Minor | **Closed** | C15 (injected registry and default); R2 (a registry given no limits arms nothing, so the API must keep passing them: a T-052 note for a job-store registry). Plant P06 (live config) caught by QA only |
| U-4 ranges | Nit | **Closed** | C16, C16b |
| U-5 a `PlannerLlm` that drops the signal | Nit | **Partly closed** | Watchdog ends it (C5, C14), P16 frees the slot (C3b). **Open:** its answer that arrives within the grace is used and stored (C6, T18): V-1 |
| U-6 docs (P16 "too late", transport vs interface) | Nit | **Closed** | P16 text read; T13 matches it. V-3b shows the new grace can still cut the "too late" case short |
| U-7 18aaee8 summary 73 characters | Nit | **Accepted** (mj-ceo) | The fix-pass commits are 49–69 characters |
| U-8 `call` in CHAT `aborted` entries | Nit | **Closed** | T1, T2, T11, T16 show `call` 2; plant P17 caught by both |
| U-9 10 s timeouts | Nit | **Closed** | §2: no authors' run hangs; timed-out tests fail by name |

## 4. New findings

| ID | Severity | Where | Finding and evidence | Fix (owner, when) |
|---|---|---|---|---|
| **V-1** | **Minor** | `pipeline.ts:397` (the compose call; after it only the cancel `checkpoint()` at `:417`); `cancel.ts:93–107` (`untilCancelled` returns a value that arrived after the budget fired: only `run.cancelled` is raced, and a budget abort resolves nothing there); API v1.2.4 §2.7 ("an answer that arrives after the abort is never used or stored"), P16 ("a model interface that bypasses the client is ended with its run") | **The "never used or stored" rule holds only inside `createPlannerLlm`.** Neither the pipeline nor `untilCancelled` checks the budget after a call returns. A `PlannerLlm` that drops the signal (U-5's case: an eval wrapper, a direct adapter) and answers after the deadline but within `run_grace_s` gets its answer used: C6 stores an AI_DRAFT version 1 (outcome PLAN) at 61 s on a 60 s budget; T18 sends and stores the late chat reply. The watchdog only helps when such a call hangs past the grace. No exposure today: the product's only model path is the client, and T-054's adapter is a transport under it | After each call returns: if `signal.aborted` (or `budgetSpent()`), treat it as an aborted call. Keep its usage in the trace, don't use the answer, then `checkpoint()` and `fallback('RUN_BUDGET')` (pipeline) or `RunBudgetSpent` (`untilCancelled`). That is about 6 lines, tested by C6 and T18. Or U-5's `untilAborted(signal, p)` race. **T-054 acceptance** (before the first live call), or the next API commit |
| **V-2** | **Minor** | `chat.ts:258–281` (`end()` checks `closedBy()` only before `appendMessages`; afterwards it calls `finishRunWithTrace` on a run the server has closed); `api.ts:558–569` (a refused `commitCompose` after the watchdog goes to `failRun`, which returns at once: no trace) | **A paid call's trace is lost when the server ends a run during its closing write.** P5 (T19): ASSISTANT write hung past 62 s → `error`; when it resumes, the rows land (the known limit) and `finishRunWithTrace(DONE, trace)` is refused ("a run ends once"), so the CHAT trace is lost (two STORE_ERROR alerts). With a store that doesn't refuse, the run row would flip from FAILED to DONE with a `done` terminal, so a replay would contradict the live `error`. P1 and P10 (C17, C14b, C14c): the version and the trace are one transaction; the memory store refuses it, and the paid compose call has no trace. That breaks P1's rule ("a paid call is always on record") | `end()`: check `run.closedBy() === 'SERVER'` again after `appendMessages` and then write only the trace (with `stopFlags`), as its first branch does. `composeRun`: on a commit failure with `closedBy() === 'SERVER'`, insert the trace alone (`fault` RunStalled), like `writeFaultTrace`. **T-052 acceptance:** a write for a run that is no longer RUNNING is refused in the same transaction (the memory store does this for `commitCompose`/`finishRunWithTrace`, but not for `appendMessages`/`appendRunVersion`: C18's v2 landed after `error`). mj-tech-lead, with T-052, before G1 |
| **V-3** | **Minor** (safety-adjacent; mj-ceo may rate it as X-1's Major) | (a) `cancel.ts:99–106`: an answer that resolved with or just before the cancel is discarded, whatever it is; (b) `supervise.ts:51–55` (the cancel grace closes the turn `done` CANCELLED) with `chat.ts:264–273` (store, then emit) | **The EMERGENCY-before-cancel rule (v1.2.4 P5 build rules, C-54) has two gaps.** (a) `cancelOutranked` only sees an EMERGENCY that `untilCancelled` already returned. If the cancel is processed after the answer resolved but before the turn's continuation runs, the EMERGENCY `show_notice` is dropped: T13c, and its one-microtask variant. T-057 noted that this window is microtask-wide with today's code. A streaming adapter that resolves after one more I/O step would widen it. (b) **Opened by the fix pass:** if the EMERGENCY NOTICE row's write takes longer than `run_grace_s` (2 s) after a P16, the server ends the turn `done` CANCELLED; the row lands later, but **the ALERT is never shown** (T13b). Before the grace existed, the turn waited for the store and showed it, as the "too late" rule says. No exposure today (the memory store can't be slow) | (a) In `untilCancelled`, hand a value that resolved with the cancel back to the caller (e.g. on `RunCancelled`), so `chat.ts` can apply `cancelOutranked`. (b) For an EMERGENCY outcome, send the notice before the closing store and alert on a failed write, as the screened emergency route does ("the emergency text must reach the person"). Or let `closeStuckRun`'s CANCEL path send a pending EMERGENCY notice before `done`. Tests: T13b, T13c. mj-tech-lead, **before G1** (real users) |
| V-4 | Nit | `chat.ts:252–256` | A P5 turn hung in `listMessages` and ended by the watchdog (or by P16 + grace) still writes its USER row when the read resumes (T4). That is a new write after the end, not one already in flight, so it contradicts `supervise.ts:13–14` ("its late paths store nothing but a paid call's trace"). P6 then shows the message with no reply, and the user's retry adds a second one | Check `run.cancelRequested()` between `listMessages` and `appendMessages([user])` (one line; T4 shows no rows). With V-2's pass |
| V-5 | Nit (docs) | API §2.8 CHAT order; `supervise.ts:51–57` | A turn stopped before its USER row sends only its terminal event: `error` (watchdog, T4) or **`done` CANCELLED (P16 + grace, T6)**. §2.8 says `message`(USER) first; "any run may end with `error`" covers the first case but not the second. The stream checker (`chatOrderProblems`) refuses both. The author's report names the `error` case only | Add the case to §2.8 ("a turn stopped before its USER row is stored sends only `error` or `done` CANCELLED") and to `chatOrderProblems`. Next API version; WP-17 must accept it |
| V-6 | Nit (process) | API v1.2.4 line 4 and P16 (line 641) | The contract cites **C-54** (decision 1 confirmed, the fix-pass routing), but no `C-54` row exists in `ops/DECISIONS.md` on `main`, `S5A-ceo`, `T-053` or `T-057` | mj-ceo records C-54 with the merge |
| V-7 | Nit (pre-existing since ee5e969, `api.ts:169` there) | `api.ts:195` (`return first === true`) | A flag store that answers anything but a boolean (`"true"`, `1`, `null`) counts as **off**, not as unreadable. K-8's fail-safe spirit, and the fix pass's own "no answer counts as on", point the other way. Harmless with the in-memory flag store | Treat a non-boolean answer as unreadable: on, with a FLAG_STORE_ERROR alert. T-052 or the real flag-store adapter |

**Checked and fine (no finding):** one budget timer per run, armed once, cleared at the terminal event, on P16 and on P13 (R1, R5, C1, T2); no timer leaks after any run in §1; the boundary is exact (59,999 ms running, 60,000 ms aborted); no retry or later call after the budget on any route (C10, T7b, T5); an abort is never classed TRANSPORT_ERROR; CANCEL and BUDGET are attributed correctly on every route; only one budget per P5 turn, covering its regenerate calls (T10, T11); the emergency run starts and clears its watchdog in the same step (T14); `done.model_called` is true after an aborted call and false for a pre-call budget fallback (C1, C7); every stream my probes read is valid against PlanEvent.v1 and §2.8, except the V-5 cases; erased traces keep `validation.aborted` (T16, T16b, T20), as §2.12 now says.

## 5. The author's known limits, for the §8.1 gate

| Limit (T-053 report, fix-pass section) | Seen | Acceptable for the §8.1 gate? |
|---|---|---|
| **KL-1:** a store write already in flight when the server ends a run can still land | Yes. C18: the P10 recompute's v2 is stored after the stream said `error`. T19: USER and ASSISTANT rows land after `error`. With the memory store, the P1/P10 commit is refused instead (C17, C14b, C14c) | **Yes.** The gate is about model calls and slots: the late write calls no model, holds no slot and leaves the plan unlocked, and it needs a hung store, which today's store can't be. But fix **V-2** with it (a paid call's trace must not be lost), and add V-2's T-052 item (refuse writes for a run no longer RUNNING) to U-1 (4) |
| **KL-2:** a stalled P5 or P7 turn ends with `error`, not its TURN fallback | Yes (T4, T5, T9) | **Yes.** `error` is retryable, promises nothing and stores nothing new (besides V-4's USER row). The TURN fallback still comes whenever the model call itself is slow (T1, T7, T10), which is the gate's case. A turn reaches `error` only after a hang outside the model of budget + grace |
| A stalled compose run whose pipeline never settles writes no late trace | Only with a model interface that ignores the signal (with the client, the abort settles the pipeline: C4, C5 write their trace) | Yes: the same exposure as V-1 |

## 6. The author's report and the cross-review, read last

`ops/reports/T-053.md` (both sections) matches the code and my probes, with these differences:
- **"Its late paths write only a paid call's trace"** (U-1 (3) row; also `supervise.ts:13–14`): not quite. A late P5 path writes the USER row (V-4), and the paid call's trace can be lost rather than written (V-2).
- **U-5 "made the guarantee hold for any `PlannerLlm` at the run level":** that holds for a call that hangs, not for one that answers within the grace (V-1).
- **Decision 1 (EMERGENCY wins over a late cancel):** the rule is implemented after `untilCancelled` only (V-3a), and the fix pass's cancel grace can drop it when the store is slow (V-3b). The report lists neither. T-057 had flagged the microtask width of (a).
- **"Couldn't fix" list:** it names the `error`-only P5 stream, not the `done` CANCELLED-only one (V-5).
- **Plants:** the author reports 17/17 of their own and 8/8 of the reviewer's. On my 17, their suite catches 16 (P06 missed).
- Counts confirmed: 1,995 tests in 310 suites, 0 fail; `check.sh` 10/10; evals unchanged; `RunRecord` and run states unchanged. For T-052, add to the report's list: `flags.fault` RunStalled and `error_code` INTERNAL_ERROR on stalled runs' late traces; V-2's run-state check; V-7.

The T-057 cross-review's findings are closed as in §3. Its plants QP1 to QP8 overlap mine only in part (QP1 and QP8 with P03; QP6 is the compose twin of P05); I didn't re-run them. Its PH1 (U-2) is my L4.

## 7. Authors' gate and tests (run last, on `.worktrees/qa-T-058` at 622eb67)

| Run | Result |
|---|---|
| `sh app/scripts/check.sh`, three runs in a row | **exit 0 ×3**, 10/10 steps each (14 s, 13 s, 12 s) |
| `node app/scripts/run-tests.ts` | **1,995 tests in 310 suites: 1,995 pass, 0 fail**, 0 cancelled, 0 skipped (9.5 s) |
| Evals (in `check.sh`) | 208 runs: **50 PASS, 158 SKIP, 0 FAIL, 0 ERROR**; hard gates 0; parity 16/16 (unchanged) |
| API contract manifest | `contracts/api-v1.2.4` matches `Sprint-2/api` (gate step ok); `MJ-Contract` `api-v1.2.4; contracts-v1.5.4` |
| Worktree | Clean before and after (`git status` empty) |
| **CI (GitHub Actions) for 622eb67** | **Pending, relayed by mj-ceo** |

## 8. Scripts and outputs

All under `/private/tmp/claude-501/s/959422295605/scratchpad/T-058/`:

| Path | What |
|---|---|
| `probes/lib.ts` | My harness: loads the API from `$APP` (default the review worktree); store and rate counter with per-method gates, flag store and model wrappers, a manual clock whose timers fire one by one with pending work run first, stream reading with a real-time cap, schema and §2.8 checks, every trace read back by ID |
| `probes/a1-compose.test.ts`, `a2-turns.test.ts`, `a3-llm-runs.test.ts` | The 64 probes of §1 |
| `out/baseline-qa.txt` | The probes on 622eb67: 64 tests, 61 pass, 3 fail (C6, T18, T13c) with the RESULT lines quoted in §1 |
| `plants/make_plants.py`, `plants/run_plants.sh`, `plants/PLANTS.txt`, `plants/P01-…` to `P17-…` | The 17 planted copies and their runner |
| `out/plants/*.authors.txt`, `*.qa.txt`, `summary.tsv`, `qa-summary.tsv` | Per-plant results |
| `out/check1.txt`–`check3.txt`, `out/authors-tests.txt`, `out/baseline-src-tests.txt` | The authors' gate and suite |

## 9. Process

- Worktrees: `.worktrees/qa-T-058` (detached at 622eb67), removed at the end; `.worktrees/T-058` (branch `T-058` from `main` ee5e969) kept for mj-ceo to push. The main clone stayed on `main` at ee5e969 with a clean tree; no other worktree touched.
- One commit on `T-058`: this file only, through `app/scripts/hooks`, with the trailer. Nothing pushed, fetched or merged; no `gh`; no package or `node_modules`; no port; no model or API call; synthetic data only; nothing read outside the clone and the scratchpad except what commands need to run.
- Every probe and plant ran under `timeout` with 10 s per-test limits; nothing was left running (every authors' plant run finished, at most 61 s).
- **Refused commands: none.** I didn't use process substitution, `rm -rf` or `ps`. My own scratch debug scripts in the scratchpad were removed with plain `rm`.
