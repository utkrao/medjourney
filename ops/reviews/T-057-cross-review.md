# T-057 cross-review, Part A: T-053 run budget and abort signal (the first §8.1 hard gate)

**Reviewer:** mj-ai-engineer (next builder on this path: T-054, the Anthropic adapter) · **For:** mj-ceo, then mj-tech-lead for the fix pass · **Date:** Tue 29 Dec 2026 · **Brief of record:** the F-42-adjusted `T-057.md` (scratchpad copy; same text as `ops/briefs/T-057.md` on `S5A-ceo`). It ran in the current environment (F-42, C-52).

**Part B: not run (F-42; T-052 waits).**

**What I reviewed**
- Branch `T-053` at **aaa5e297e75c97d766141cac23188ee9a916545a**: 7 commits on `main` ee5e969, every one with the trailer. Checked out in the detached worktree `.worktrees/xr-T-053`, removed at the end. Built on Node built-ins before the toolchain (F-42): no `tsc`, ESLint or Prettier criteria.
- Read for Part A: handbook, my role file; DECISIONS C-39, C-40, C-46 to C-49, F-42, C-52, F-43; API contract §2.5, §2.7, §2.10, §2.12, §4 (P1, P5, P7, P10, P13, P16), §12 on `main` (v1.2.3) and on the branch (v1.2.4); `app/docs/planner-api.md`; reviews J-1 (T-039), R-1 and R-9 (T-046); the T-053 brief; `Sprint-1/planner/spike-runbook.md` §1 and `safety/notice-templates.md` for the spec gaps.
- **Method.** Findings from the code and my own probes first; the author's tests read only to learn the harness; **`ops/reports/T-053.md` read last** (§6). Probes go through `api.handle(new Request(…))` on the author's harness (in-memory store, replay transport, manual timers on the harness clock), with slow (`delay_ms`) and hanging (`hang`) recordings and a few hand-built transports. No port, no network, no model or API call, no package.
- **CI for aaa5e29: pending, relayed by mj-ceo.** Locally, `sh app/scripts/check.sh` on the review worktree: **exit 0 three times in a row** (10/10 steps each, about 13 s); unit tests **1,976 pass, 0 fail**; evals unchanged (208 runs: 50 PASS, 158 SKIP, 0 FAIL; hard gates 0). The worktree stayed clean.

Scripts and outputs (summary in §7): `/private/tmp/claude-501/s/959422295605/scratchpad/T-057/`.

## 0. Verdict

**ACCEPT WITH FIXES. 0 Blockers, 0 Majors, 3 Minors (U-1 to U-3), 6 Nits (U-4 to U-9).**

- **The gate's subject holds.** From the first model call on, no model call outlives the run budget or a cancel, on every route: P1, the P10 recompose, P5 (tool rounds, reply retry, a change's regenerate calls) and P7. The transport sees the abort; nothing that arrives after it is used or stored; the generation slot comes back exactly once, also with 60 concurrent hung P1 runs; aborted calls are traced and erased by P13; the emergency route, the kill switch, X-1 and R-1/R-9 hold. **27 probes, 147 checks**: every check of these behaviours passes (§1).
- **U-1 (Minor) is the one that matters before WP-14:** the budget and the abort reach the model call only. A hang in any other await of a run (retrieval, the flag-store read, a store call) is not ended by the budget, before *or after* the first call; for P1 and the P10 recompose, P16 ends the stream but the slot stays held, which is J-1(b)'s exact symptom; a P5 or P7 turn waiting on such a read can't even be cancelled. No exposure today (the in-memory store, flags and retrieval can't hang), but v1.2.4 says "the run ends" and "P16 … the run ends at once", which is not true for those hangs.
- **U-2 (Minor)** is an adapter trap for T-054 (usage reported in parts loses counts); **U-3 (Minor)** lets a run registry passed through `deps.runs` silently drop the budget.
- **Recommended for the one fix pass (C-52):** U-1 parts (1), (2), (3) and (5), U-2, U-3, U-4, U-9 and the docs Nit U-6. U-1 part (4) becomes a T-052 acceptance criterion. U-5, U-7 and U-8 can wait for T-054 or the next API version.

| Area (brief Part A bullet) | Verdict | Probes | Open |
|---|---|---|---|
| Budget ends P1 and the P10 recompose (stored COORDINATOR_FALLBACK version), P5 with a tool round, P7 with the TURN notice; nothing after the deadline used or stored | **PASS** | PA1–PA4, PB1–PB3 | U-1 (hangs outside the call) |
| A cancel aborts the call itself, on `untilCancelled` (P5, P7) and the pipeline (P1, P10) | **PASS** | PC1–PC4, PF4 | U-5 (a `PlannerLlm` that drops the signal) |
| The slot (compose runs only) is freed exactly once, incl. 50+ concurrent hung P1 runs | **PASS for model-call hangs** | PD1, PD2, PA1, PA4, PC3, PC4 | **U-1** (slot held after P16 on a retrieval or flag-read hang) |
| Aborted calls traced, erased by P13 | **PASS** | PE1, PE2, PA1, PA3, PB1, PC1 | U-2 (split usage), U-8 (stopped-call numbering) |
| Emergency never calls the model or errors; kill switch wins; X-1 under the budget; R-1 after the cancel point, as v1.2.4 states | **PASS** | PF1–PF5 | U-6 (P16 text: the EMERGENCY case is not the only "too late") |
| The T-054 adapter can pass the signal through without an interface change | **PASS, with U-2** | PC4, PH1 | §4 |

## 1. My probes

27 probes, 147 checks: **146 ok, 1 XX** (PH1, which is U-2). Checks labelled "CONFIRMS U-n" or "U-n:" pass when the code shows the finding (11 checks: U-1, U-3, U-4, U-5); every other check states the contract's behaviour.

### 1.1 The budget on every route (`probes_a.mjs`: 7 probes, 39/39)

| # | What | Result |
|---|---|---|
| PA1 | P1, a valid compose answer due at 60,001 ms | At 60,000 ms: `notice` COORDINATOR_FALLBACK (PLAN, `ntc_coordinator_fallback.v2`) → `done` VERSION_CREATED v1, outcome COORDINATOR_FALLBACK; `transport.aborted` [0]; the recording's own timer cleared; after its due time no v2, one COMPOSE trace (RUN_BUDGET, attempt 1 `aborted` BUDGET, reported usage 777/333, output null). Slot back; a second hung run then holds it again (503): released once |
| PA2 | P1, answer due at 59,999 ms | Used: outcome PLAN, 3 options; budget timer cleared at `done`; trace has no fallback reason |
| PA3 | P1, attempt 1 invalid at 40 s, attempt 2 due at 70 s | One deadline over the retries: fallback at 60 s; attempt 2 aborted, no attempt 3; trace attempts 2 (attempt 1 with 13 failures, attempt 2 `aborted` BUDGET); tokens = 4,900 + 777 |
| PA4 | P10 recompose due at 70 s | COMPOSE run ends at 60 s with COORDINATOR_FALLBACK v2 holding the new answers (cause RECOMPOSE); no v3 later; RUN_BUDGET trace with the reported usage; slot back |
| PB1 | P5: `get_stays` answers at 40 s, the next chat call due at 70 s | Aborted at 60 s: `message`(USER) → `get_stays` STARTED/FINISHED → `notice` COORDINATOR_FALLBACK (TURN, CHAT_REPLY) → `done` FALLBACK; rows USER + NOTICE only; CHAT trace attempts 2, `aborted` [{attempt 1, BUDGET}], RUN_BUDGET (U-8: the second call is labelled attempt 1) |
| PB2 | P7 due at 61 s | STARTED → `notice` COORDINATOR_FALLBACK (TURN, BANNER, `ntc_coordinator_fallback_turn.v1`) → FAILED → `done` FALLBACK; no v2 after 61 s; REGENERATE trace FALLBACK, `aborted` BUDGET |
| PB3 | P5 chat change, its regenerate call hangs | `request_plan_change` STARTED → `regenerate_item` STARTED → `notice` COORDINATOR_FALLBACK → `regenerate_item` FAILED → `request_plan_change` FAILED → `done` FALLBACK (stream valid); no version; REGENERATE trace `aborted` BUDGET |

### 1.2 Cancel, slots, traces (`probes_b.mjs`: 8 probes, 48/48)

| # | What | Result |
|---|---|---|
| PC1 | P5, P16 during a hung chat call | Transport `aborted` [1]; `done` CANCELLED (`model_called` true); budget timer cleared; no second call even 120 s later; USER row only; trace cancelled, `aborted` CANCEL, usage 777; run CANCELLED |
| PC2 | P7, P16 during a call due at 30 s | Aborted; STARTED → FAILED → `done` CANCELLED; no v2 after 30 s; trace cancelled, `aborted` CANCEL |
| PC3 | P1, then the P10 recompose, P16 during the hung compose call | Both aborted (`aborted` [0, 2]); the slot back at once each time (cap 1); recompose trace cancelled with the aborted attempt; no v2 |
| PC4 | A hand-built transport that ignores its signal | P16 still ends the call and frees the slot; the transport's late answer is never stored; trace keeps the usage reported before the abort. A transport that never answers is still ended by the budget (fallback version) |
| PC5 | A `PlannerLlm` (not a transport) that drops the signal and hangs | The budget can't end the run; P16 ends the stream but the slot stays held (CONFIRMS U-5) |
| PD1 | **60 concurrent** hung P1 (cap 50) | Exactly 50 × 200 and 10 × 503; then 10 P16 + 10 P13 → exactly 20 new runs fit (20 × 200, 1 × 503); the budget ends the other 50 with fallback versions; repeat P16 on ended runs and P13 on cancelled ones change nothing; at the end exactly 50 × 200 then 503, nothing in flight, no timer left |
| PE1 | P5 cancel and P7 budget, then P13 | Before: CHAT `aborted` CANCEL, REGENERATE `aborted` BUDGET. After P13: both rows erased (session, run, output, `inputs_hash` null; `erased_at` set), tokens and `validation.aborted` kept |
| PE2 | P13 during a hung P7 call | Aborted; `error` PLAN_NOT_FOUND; one trace stored erased with usage and `aborted` CANCEL; no alert; budget cleared |

### 1.3 Safety, hangs outside the call, interface (`probes_c.mjs`: 11 probes, 48/49; `probes_d.mjs`: 1 probe, 11/11)

| # | What | Result |
|---|---|---|
| PF1 | EMERGENCY turn while another turn of the plan is hung in its call | 200 (not 409); `message`(USER) → `notice` EMERGENCY (ALERT) → `done` SCREENED, `model_called` false; no call, no new budget timer; the hung turn still ends at its own 60 s; no alert |
| PF2 | Kill switch vs budget | Budget spent and the switch on before a chat change's regenerate call: the change ends with KILL_SWITCH, no regenerate call. P1 and the P10 recompose with the switch on: KILL_SWITCH versions, no call, no budget timer |
| PF3 | X-1 with the budget firing **during the closing store** | EMERGENCY `show_notice` arrived at 59 s after a stored change; the NOTICE row's write is held while the budget fires; then: ALERT after the change block, NOTICE row stored, `done` VERSION_CREATED v2 |
| PF4 | R-1/R-9 cancel points | (i) P16 while the flag read is held: no chat call sent, no trace, no budget, `done` CANCELLED `model_called` false. (ii) P16 while the ASSISTANT row is being stored: too late, the reply is sent and stored, `done` ANSWERED (U-6). (iii) The model would say EMERGENCY at 10 s, P16 at 5 s: aborted, no notice, USER row only |
| PF5 | Decision (a), the cancel landing between the arrived answer and the closing check | EMERGENCY after a stored change: shown (ALERT), NOTICE row, `done` VERSION_CREATED v2, run DONE, normal CHAT trace. GUARANTEE_REQUEST in the same spot: dropped, `done` CANCELLED, the stored v2 stands; stream valid |
| PG1 | P1 hung in retrieval (before any call) | No budget timer; 10 min later no `done`; P16 ends the stream; **the slot stays held (503) an hour later** until retrieval returns (CONFIRMS U-1) |
| PG2 | P1 hung in the flag read before attempt 2 (budget armed) | **The budget fires but the run does not end**; P16 ends the stream; **the slot stays held** (CONFIRMS U-1) |
| PG3 | P5 hung in the flag read | P16 answers 202 but **no `done`**; 10 min later the next turn is 409 RUN_IN_PROGRESS; run row RUNNING (CONFIRMS U-1) |
| PH1 | Usage reported in two parts (`message_start` counts, then `message_delta` output only), then the abort | **XX:** the trace keeps input 0, cache 0, output 300 instead of 4,900/1,600/300 (U-2). A plain `Error` rejection on abort is still classed BUDGET (good) |
| PH2 | API built with `deps.runs` = a registry without `budgetS` | Starts with `run_budget_s` 60, arms no budget; a hung call runs on 10 min later (U-3) |
| PH3 | `run_budget_s` = 3,000,000 | Passes start-up; with Node's timers the budget fires within 30 ms (TimeoutOverflowWarning) and aborts the run (U-4) |
| PD2 | Cap 1: only compose runs hold a slot | A hung P5 on plan A holds no slot (P1 on plan B: 200, then a third P1: 503); both end at their budgets; a hung P7 holds no slot either, and its P16 gives nothing back (P1 still 503); when plan C's P1 ends at its budget exactly one slot comes back |

## 2. Findings

| ID | Severity | Where | Finding and evidence | Fix (owner) |
|---|---|---|---|---|
| **U-1** | **Minor** | `api.ts:452–456` (slot freed only when the pipeline settles; the race is with `run.cancelled` only), `api.ts:174–181` (`killSwitchOn` awaits the flag store unbounded), `pipeline.ts:310`, `:320`, `:387` (retrieval and the flag read, not raced with the signal), `cancel.ts:66–71` (P5/P7 see a cancel only at a call), `chat.ts:248–249`, `:285`, `regenerate.ts:134` (pre-call awaits), `runs.ts:166–175` (the budget only aborts the signal); API v1.2.4 §2.7 row `planner.run.budget_s` (line 275), P16 (line 636) | **The budget and the abort bound the model call, not the run.** A hang in any other await is not ended: before the first call no budget runs (decision (b)); after it, the budget fires and aborts a signal nobody is listening to. For P1 and the P10 recompose, P16 still ends the stream, but the slot is freed only when the pipeline settles, so a hung retrieval or flag read keeps it: J-1(b)'s P09d symptom, from a non-model hang. A P5 or P7 turn waiting on such a read can't be cancelled at all, and the plan stays locked (P5 probed; P7's flag read at `regenerate.ts:134` has the same shape). Evidence: PG1 (503 an hour after P16), PG2 (budget fired, no `done`, slot held after P16), PG3 (202, no `done`, next turn 409). No exposure now: the in-memory store, flags and retrieval can't hang, and the live model call, the gate's subject, is covered. But v1.2.4 states "the run ends with its route's fallback" and "the run ends at once", and the first networked store (T-052) or flag store makes these hangs real | **Bound every await of a run, not only the call (mj-tech-lead · this pass for 1–3 and 5; T-052 for 4).** (1) `killSwitchOn` races the flag read with the run's signal and a short read timeout (e.g. 2 s, a setting); no answer counts as unreadable, so **on** (K-8, FLAG_STORE_ERROR alert); tests: a hung flag read ends in the kill-switch path. (2) `composeRun` releases the slot when the run ends by P16 or P13 too (the release is idempotent; the signal is already aborted, so a pipeline that resumes later can't send a call). (3) A run watchdog: when the budget fires and the run hasn't ended within a short grace (e.g. 2 s), end it: P1/P10 `error` INTERNAL_ERROR (retryable, refund, alert) and free the slot; P5/P7 the TURN fallback if the turn can still end, else `error`; P16 on a P5/P7 turn waiting on a read ends it CANCELLED (race those awaits with `run.cancelled`, as `composeRun` does). (4) **T-052 acceptance:** every `PlanStore` and `Retrieval` call takes the run's signal or runs under a statement timeout shorter than the budget, so a hung query rejects into the existing error paths. (5) v1.2.4 §2.7 and P16: say what is bounded and from when (see decision (b), §3) |
| **U-2** | **Minor** | `client.ts:86–88` (`reported = usageFrom(u)` replaces the snapshot); `types.ts:105–110` ("Each report is cumulative and replaces the last"); `docs/planner-api.md` "For WP-13's adapter" ("report usage … as the stream reports it (`message_start`, then `message_delta`, cumulative)") | **Usage reported in parts loses counts.** If the adapter forwards each stream event's `usage` as it comes, and a `message_delta` carries only `output_tokens` (as in the Messages API stream format I know of; [VERIFY] at T-054 whether current `message_delta` events repeat the input and cache counts), the snapshot replaces the input and cache counts with 0. An aborted call's trace then shows input 0, cache 0, output 300 instead of 4,900/1,600/300 (PH1). The cost reports and the spike's ≤ ₹25 per plan measurement undercount exactly the calls that ran longest | In `sendUntilAborted`, merge reports field by field (keep the larger of each count; the counts only grow), and test a split report. Then the adapter can forward events as they come. Also state in `TransportOptions.onUsage`'s comment that a report may hold some counts only (mj-tech-lead · this pass) |
| **U-3** | **Minor** | `api.ts:153` (`deps.runs ?? createRunRegistry({… budgetS: config.run_budget_s})`); `runs.ts:105`, `:167` (`budgetS` optional; `armBudget` is a no-op without it) | **The new `deps.runs` seam can silently drop the budget.** The API's frozen `run_budget_s` (K-7) is used only when the API builds its own registry. A registry passed in (the comment names WP-14's job-store registry, DM-20) without `budgetS` turns the §8.1 gate off with no error, while start-up still checks `run_budget_s` (PH2: a hung call runs on 10 min later) | Pass the budget from the API's frozen config to each run (`runs.start({…, budgetS})` or `armBudget(seconds)`), so the registry can't hold a second copy; or refuse at start a registry whose budget differs from `config.run_budget_s`. A test for each (mj-tech-lead · this pass) |
| U-4 | Nit | `config.ts:138` (`positiveInt` only); `runs.ts:169` | `run_budget_s` has no upper bound. Above 2,147,483 s, Node's `setTimeout` overflows and fires after 1 ms, so every run falls back at once (PH3). Only a typo away in a deployed setting | Bound it at start-up (e.g. 1–600 s, or ≤ `run_buffer_ttl_s`), with a test (mj-tech-lead · this pass) |
| U-5 | Nit | `cancel.ts:71` (the race is with `run.cancelled` only); `pipeline.ts:397` (the compose call awaited bare) | The "no call can hold a run" guarantee lives in `createPlannerLlm` (`sendUntilAborted`). A `PlannerLlm` that doesn't go through it and drops the signal (an eval-harness wrapper, a future direct adapter) can run past the budget and keeps the slot after P16 (PC5). Fine for T-054 (its adapter is a transport), but nothing enforces it | Race each call with the run's signal in `untilCancelled` and around `deps.llm.compose` (a 5-line `untilAborted(signal, p)`), or check at start that `deps.pipeline.llm` came from `createPlannerLlm` (T-054 or later) |
| U-6 | Nit (docs) | API v1.2.4 P16 (line 636), P5 build rules (line 478) | Two sentences over-state. (a) "One exception to 'nothing sent': an EMERGENCY notice …": a P16 that lands while the closing rows are stored is too late for **every** outcome; the reply is sent and stored, `done` ANSWERED (PF4 (ii)), as a P1 cancel during the commit. WP-17 must accept any `done` after "Stop", not just the two named. (b) "A model or transport that ignores the signal is discarded when it returns and traced then": for a transport, the client ends the call at the abort, and the call is traced once the run has ended, with the usage reported up to the abort (PC4); "traced when it returns" holds only for a `PlannerLlm` that bypasses the client | Reword both in v1.2.4 (or v1.2.5) and in `docs/planner-api.md`; no code change (mj-tech-lead · this pass) |
| U-7 | Nit (process) | commit 18aaee8 | Summary line 73 characters, one over the 72 limit; the author flagged it | Accept as is; rebuilding the branch costs more than it buys (mj-ceo) |
| U-8 | Nit | `chat.ts:330`, `:634`; `cancel.ts:42–44` | In a CHAT trace, `validation.aborted[].attempt` is the reply attempt, so a stopped tool-round call is "attempt 1" like the first call (PB1). Two stopped calls in one turn can't be told apart | Add the call's place in the turn (`call`: 1–3) to each `aborted` entry (T-054, when the spike reads these traces) |
| U-9 | Nit (tests) | `run-budget-compose.test.ts`, `run-budget-turns.test.ts`, `abort.test.ts`, `cancel.test.ts` (no per-test `timeout`); `scripts/run-tests.ts` (no `--test-timeout`) | **A regression in the abort makes the author's tests hang instead of fail.** With 5 of my 8 plants (QP1, QP2, QP4, QP6, QP8, §8) the suite doesn't finish in 240 s, and 4 of them name no failing test: the pre-commit `check.sh` would wait for ever, and CI fails only at the workflow's 20-minute job timeout. C-49 asked for a timeout on the P13-during-a-run test for this reason, and `p13-delete.test.ts` and `p16-cancel-part2.test.ts` carry `{ timeout: 10_000 }`; the new T-053 tests that wait on a hung call carry none | Give each T-053 test that waits on a hung call `{ timeout: 10_000 }` (the precedent), or pass `--test-timeout` in `run-tests.ts`, so a regression fails fast with its name (mj-tech-lead · this pass) |

**Checked and fine (no finding):** the budget is copied and frozen at start (K-7); one timer per run, armed once, cleared at the terminal event, on P16 and on P13; the boundary is exact (59,999 ms used, 60,000 ms aborted); no retry after the budget on any route; the abort is never classed TRANSPORT_ERROR, even when a transport rejects with a plain `Error` (PH1); the CANCEL/BUDGET cause is right on all routes; aborted calls count as attempts and add their reported usage; `RunRecord` and the run states are unchanged (nothing for T-052 beyond `ai_traces` JSON content); J-1(a) still holds under concurrent arrival (PD1); every stream my probes check against PlanEvent.v1 and §2.8 is valid; the import boundary and erasable-syntax steps pass; §12 shows J-1 closed and J-4 open; `MJ-Contract` is `api-v1.2.4; contracts-v1.5.4`.

## 3. The author's decisions

| # | Decision | My view |
|---|---|---|
| **(a)** | An EMERGENCY `show_notice` that arrived just before a P16 cancel is still shown (ALERT) and stored; every other reply or notice after the cancel point is dropped (R-1) | **Agree; keep it.** Emergency always wins (P5 build rules); X-1 already rated a dropped EMERGENCY a Major; the text is the catalogue's, not the model's; nothing is sent to the model after the cancel either way (R-9), and P13 is excluded (`!run.ended()`). PF5 confirms it also after a stored change (`done` VERSION_CREATED) and that a GUARANTEE_REQUEST in the same spot is dropped while the stored change stands. Two notes. First, in production the window is only a few microtasks wide: there is no I/O between the moment the answer reaches the turn and the closing check, so a cancel processed after the answer arrives almost always lands later, in the closing store, where every outcome is already "too late" (PF4 (ii)). The rule mostly documents intent and protects the case if an await is ever added there; it costs nothing. Second, WP-17 needs the general statement of U-6 (a): after "Stop", accept whatever `done` comes |
| **(b)** | The budget starts at the run's first model call, so a hang before it (retrieval, store, kill-switch read) isn't capped, and for a compose run it holds the slot | **Acceptable for the §8.1 gate, not as the end state: a finding, folded into U-1 (Minor).** For the gate's subject, a live model call, the start point is right: every call and retry is bounded, the slot is freed, and nothing is paid before the first call. The author's schema point is also right for P5/P7: PlanEvent requires `model_called` true for a FALLBACK `done`, so a turn's budget can't fire validly before its first call. But two things are wrong with leaving it there. (1) Moving the start alone would fix nothing: even after it is armed, the budget only aborts the signal (PG2), so the real fix is U-1's run-level bound. (2) For **compose runs** the slot is held from the request, and §2.7's row was a "compose run cap" that the ≤ 40 s P95 and the 60 s cap describe in wall-clock terms for the user. **Fix:** arm the budget at the start of a COMPOSE run (P1, P10 recompose). A budget spent before the first call then ends in the stored COORDINATOR_FALLBACK version with `model_called` false, as the kill switch's hand-off does, and it is checked where the kill switch is. Keep "from the first call" for P5/P7 (the schema), with U-1 (1)–(3) making P16 and a hung read end those turns. Say both start points in §2.7. Severity: Minor, no exposure until a networked store or flag store serves a run; this fix pass, with U-1 (4) on T-052's list |
| 3 | "Arrived" means the client returned the answer before the abort; it is used even if the budget fires a moment later (X-1) | Agree. It is what makes X-1 hold (PF3), and the client guarantees no transport answer gets through after the abort (PC4) |
| 4 | The client ends a call on the abort even if the transport ignores its signal | Agree; it is the property T-054 relies on (PC4). Its limit is U-5 (a `PlannerLlm` that bypasses the client) and the provider-side cost of an adapter whose abort doesn't stop the request (T-054 must prove it does, §4) |
| 5 | Optional `PlannerApiDeps.runs`; `api-v1.2.3` removed | Agree with removing the old copy (the precedent). The seam is useful but needs U-3 |
| — | No change to `RunRecord` or run states for T-052 | Confirmed: a budget-ended run is DONE, a cancelled one CANCELLED; only `ai_traces` JSON content changes (`validation.attempts[].aborted`, `validation.aborted`, fallback reason RUN_BUDGET) |

## 4. What the T-054 adapter needs from the interface

**No interface change is needed to pass the signal through.** `LlmTransport.send(request, { signal, onUsage })` carries what the adapter needs, and `sendUntilAborted` already makes any abort an `LlmAbortedError` that ends the call at once (PC4, PH1). What the adapter must do, and one thing the interface should change (U-2):

1. **Signal to the request.** Pass `options.signal` to the SDK call's per-request options, for the streaming call the spike uses (runbook step 4: streaming). [VERIFY] the option name and that aborting it closes the HTTP stream in the SDK version T-054 pins. The client ends the call anyway; the adapter's job is that the provider stops generating, because the run doesn't pay for what it never reads.
2. **No SDK-side retries.** Set the SDK's own automatic retries to 0 [VERIFY the default], so one planner attempt is one HTTP request, counted, traced and covered by block R's retry rule. Retries hidden inside the SDK would spend budget and money with no trace.
3. **Usage as it streams.** Call `onUsage` from `message_start` and from each `message_delta`. Until U-2's merge lands, each report must carry all four counts (merge `message_start`'s input and cache counts with the latest output count). [VERIFY] which counts `message_delta` carries.
4. **Classify aborts as aborts.** On the abort, reject with `LlmAbortedError` (the client's own listener already wins the race, so a misclassified SDK error can't become TRANSPORT_ERROR, PH1); never retry after it. Map provider timeouts to `LlmTransportError('TIMEOUT')`; set any SDK timeout no shorter than `planner.run.budget_s`.
5. **Prove it offline first.** With a mocked `fetch` (no network): the request's signal is aborted on P16 and on the budget; usage in parts lands complete in the trace; a 529 or timeout ends in TRANSPORT_ERROR with no hidden retry.
6. **Spike logging.** `createRecordingTransport` records no pair for an aborted call, so the spike's call log (runbook §0: "every call is logged") must log aborted calls separately, with their reported usage.
7. **Tune the budget from the spike.** With a 40 s P95 target for a whole plan, 60 s [E] leaves room for one retry and rarely for a third attempt. Step 11's latency run should set `planner.run.budget_s` and say how often a retry is cut off.

## 5. Spec gaps (`Sprint-1/planner/` and the API contract)

The author found none in `Sprint-1/planner/`. I list four there, and three in the API contract. None needs a code change beyond the fixes above.

| # | Where | Gap | Proposed fix |
|---|---|---|---|
| SG-1 | `Sprint-1/planner/safety/notice-templates.md`, row `ntc_coordinator_fallback.v2` (and the TURN text's row) | The trigger list reads "validation fails after 2 retries; a refusal no fallback answered; timeout or API error". The run budget is a new trigger, and a P16 abort is not one | Add "the run budget `planner.run.budget_s` (API v1.2.4 §2.7)" to the PLAN and TURN rows. Contracts v1.5.5 (mj-ai-engineer) |
| SG-2 | `Sprint-1/planner/spike-runbook.md` §2 steps 4, 11, 12; §4 M9–M11 | The runbook doesn't test the abort or say how aborted calls are logged and costed; M9–M11 still lists "request timeouts" as open | Add to step 11: abort 3 streamed compose calls mid-stream and record the usage reported and the usage billed [VERIFY]; set `planner.run.budget_s` from the P95 × attempts measured; log aborted calls apart (§4 item 6). Point M9–M11's timeouts at `planner.run.budget_s` (mj-ai-engineer, with T-054) |
| SG-3 | `Sprint-1/planner/README.md` §2 (fallback reasons), Engine Spec §11; `Sprint-0/03-Data-Model-v1.md` §5 `ai_traces` (DM-12, DM-17) | RUN_BUDGET is a new fallback reason; `validation.attempts[].aborted` and `validation.aborted` are new trace content; an aborted call with no usage report is stored as 0 tokens, which reads as free | List RUN_BUDGET and the two `aborted` members; add a `usage_reported` flag per stopped call (false when the transport reported nothing), so cost reports can count unknown cost instead of zero (mj-ai-engineer for the planner spec, mj-tech-lead for DM) |
| SG-4 | API v1.2.4 §2.10 (line 328, 330) vs §4 P5 build rules ("Kill switch … read once, before the first model call") | §2.10 says the flag is read before every model call, "each chat or regenerate call"; the P5 build rule and the code read it once per turn (plus before each regenerate call). v1.2.4 adds "the run budget is read after the kill switch, before every model call", which reads as if both happen before every chat call | State the P5 exception in §2.10: kill switch once per turn and before each regenerate call; budget before every call (mj-tech-lead, docs) |
| SG-5 | API v1.2.4 P16 and P5 build rules | U-6's two sentences | As U-6 |
| SG-6 | API v1.2.4 §2.7 row `planner.run.budget_s` | The row says no budget runs before the first model call, but not that a run hung outside a call (before or after the first one) isn't ended by the budget, nor that a compose run keeps its slot meanwhile; "When it fires … the run ends" reads as a run deadline | As U-1 (5) and decision (b): compose runs from the run's start, P5/P7 from the first call, and every other await bounded by its own timeout |
| SG-7 | API §2.12 and P13 | An erased trace keeps `validation.aborted` (codes and counts only); fine, but P13's "metric flags only" list doesn't name it | Add `validation.aborted` (attempt, cause) to the metrics P13 keeps (docs) |

## 6. The author's report, read last

`ops/reports/T-053.md` matches the code and my probes, with these differences:

- **Decision 2's residual is larger than stated.** The report says a hang *before the first model call* isn't capped and "WP-14's statement timeouts should cover it". A hang *after* it (the flag read before a retry, a store call in a P5 turn) isn't ended by the budget either (PG2), and the slot is held after P16 (PG1, PG2). P5/P7 turns waiting on a read can't be cancelled (PG3). Hence U-1, and the statement-timeout point becomes a T-052 acceptance criterion.
- **"No gap found in `Sprint-1/planner/`":** SG-1 to SG-3.
- **Adapter notes item 3** ("as the stream reports it") leads into U-2.
- **The `deps.runs` seam** is listed as a small addition; U-3.
- Plants: the author planted 17 breaches and caught 17. My 8 plants are in §8: the author's suite keeps all 8 from passing, but 5 of them only by hanging (U-9). The report doesn't say whether any of its 17 were caught by a hang.
- Counts check: 1,976 tests, check.sh three times exit 0, evals unchanged, commit 18aaee8 at 73 characters (U-7): all confirmed.

## 7. Scripts and outputs

All under `/private/tmp/claude-501/s/959422295605/scratchpad/T-057/`:

| File | What |
|---|---|
| `lib.mjs` | Imports the author's harness from the review worktree (or a plant copy, `MJ_APP`); `planned()` (E01 version 1, then recordings), a store that records traces and can hold calls behind gates, stream checks against PlanEvent.v1 and §2.8, `pendingRead` for streams that never end |
| `probes_a.mjs` → `out_probes_a.txt` | PA1–PA4, PB1–PB3: 7 probes, 39/39 |
| `probes_b.mjs` → `out_probes_b.txt` | PC1–PC5, PD1, PE1, PE2: 8 probes, 48/48 |
| `probes_c.mjs` → `out_probes_c.txt` | PF1–PF5, PG1–PG3, PH1–PH3: 11 probes, 48/49 (XX = PH1, U-2) |
| `probes_d.mjs` → `out_probes_d.txt` | PD2 (only compose runs hold a slot): 1 probe, 11/11 |
| `plants.mjs` → `out_plants.txt`; `plants/` | 8 planted variants on copies of the tree (`plants/base` plus one folder per plant); the author's whole suite and my probe files run against each |
| `plant_suite.mjs`, `plant_suite_all.mjs` | A re-run of the author's suite on the hung plants, to record how each run ends. It did not report: killing the runner doesn't end its `node --test` child, so the wait for its output never ended (§9) |
| `check1.txt`–`check3.txt` | `check.sh` on the review worktree, three runs, exit 0 |

Probes use only Node built-ins, the replay transport and hand-built transports; time moves on the harness clock (manual timers), apart from a few 200–500 ms real waits that show a stream does **not** end.

## 8. Planted variants

Eight plants, each on its own copy of the tree under `plants/` (never on a branch). For each: the author's **whole** unit suite (`node scripts/run-tests.ts`, killed after 240 s), then my four probe files against the copy. PH1 fails on the unplanted tree too (U-2), so it is left out below.

| Plant | What it breaks | Author's suite | My probes |
|---|---|---|---|
| QP1 | Client without `sendUntilAborted` (trusts the transport to honour the signal) | **Hung:** no result in 240 s, no failing test named | PC4 |
| QP2 | P16 no longer aborts the run's signal | **Hung**, nothing named | PC1, PF4 |
| QP3 | The budget timer not cleared at the run's end | 4 failing tests named | PA2, PB1, PC1, PC2, PE2, PF1, PF4 |
| QP4 | P5/P7 calls never start the budget | 1 failing test named (`untilCancelled`), then **hung** | PB1, PC1, PF1 |
| QP5 | The EMERGENCY exception removed | 1 failing test named | PF5 |
| QP6 | Compose calls get a fresh signal nobody aborts | **Hung**, nothing named | PC3; files A and C hang (a run never ends) |
| QP7 | An aborted compose call goes on to the next attempt | 1 failing test named (pipeline unit test) | none: at the API level the next attempt reads the spent budget or the cancel and ends the same way (an equivalent plant there) |
| QP8 | Client: the abort no longer ends the call (a transport's answer can win after it) | **Hung**, nothing named | PC4 |

**Result:** the author's suite stops all 8 from passing the gate, but names a failing test for only 4 (QP3, QP4, QP5, QP7); for 5 it hangs (QP1, QP2, QP4, QP6, QP8), which is U-9. My probes catch 7 of 8 (QP7 is equivalent at the API level and caught by the author's unit test). Each hung plant likely left its test process running after the runner was killed (see §9).

## 9. Process

- Worktrees: `.worktrees/xr-T-053` (detached at aaa5e29), removed at the end; `.worktrees/T-057` (branch `T-057` from ee5e969) kept for mj-ceo to push. The main clone stayed on `main` at ee5e969; no other worktree touched.
- One commit on `T-057`: this file only, through `app/scripts/hooks` with the trailer. Nothing pushed, fetched or merged; no `gh`; no package; no port; no model or API call; synthetic data only.
- **Refused command: `ps`** ("operation not permitted"), used to look for leftover test processes. My first call filtered its error out through `grep`; the second showed it, and I stopped there. Not retried in another form (no `pgrep`, `pkill` or sandbox override).
- **Leftover processes, please check (main session):** on the 5 hung plants (§8) the runner was killed at 240 s, but its `node --test` child, started by `scripts/run-tests.ts`, likely kept running (orphaned, idle); the confirmation re-run (`plant_suite_all.mjs`, 4 plants) left the same. They only touch `/private/tmp/claude-501/s/959422295605/scratchpad/T-057/plants/` and the scratchpad `tmp`. To find and stop them: `pgrep -fl 'scratchpad/T-057/plants'`, then `pkill -f 'scratchpad/T-057/plants'`. The sandbox wouldn't let me look (above).
- Tool note: two long commands (the plant run and the re-run) outlived the tool's foreground limit and were moved to the background by the tool. I read only my own output files in the scratchpad, never the harness's task files.
