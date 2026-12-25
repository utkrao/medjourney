# Cross-review of WP-08 (renderer + offline pipeline) and WP-10 (LLM interface + record/replay transport)

**Reviewer:** mj-ai-engineer (T-027; consumer of both packages in WP-09) · **For:** mj-ceo, QA · **Date:** 24 Dec 2026
**Under review:** `src/core/render/`, `src/server/planner/`, `src/llm/` at `main` a12c817 (T-026 head 420f1a8, merged), read in `app/.worktrees/T-027` before any WP-09 file existed. Read-only: I changed no WP-08 or WP-10 file. Baseline: `sh scripts/check.sh` green at a12c817 (1285/1285 tests).

## Verdict: ACCEPT WITH FIXES

The pipeline follows contracts README §2: request schema check, then the screen before retrieval, then the generator, projections checked against ModelView, compose, V0–V14, cost, rules, V5/V12/V16, render, and a RenderedPlan.v1 check on every plan. Retries carry block R built by code. Every failure path I found ends in COORDINATOR_FALLBACK, with one exception (W-1). The renderer writes only catalogue text: across 133 offline plans, no slot is left unfilled. The replay transport covers runbook steps 9b and 9c.

- **Three Minor findings** (W-1 to W-3). None blocks WP-09: the harness drives `runPlanPipeline` unchanged.
- **Two Info items**, both already on T-026's own list.

I ran 24 probes of my own: 15 on WP-08, 9 on WP-10. All but the three findings behave as the contracts say.

| # | Severity | Where | Finding | Owner |
|---|---|---|---|---|
| W-1 | Minor | `src/llm/client.ts:71` with `src/server/planner/pipeline.ts:196` | A malformed provider response throws `TypeError` out of the pipeline. It never reaches COORDINATOR_FALLBACK, though T-026 decision 5 says a provider error does | mj-tech-lead (WP-10/08) |
| W-2 | Minor | `pipeline.ts:126–160`; `render/render.ts:661, 817` | A `bn` request goes through retrieval and the model call (2 calls in the probe), *then* throws `RenderError`. A `bn` hold-list request throws instead of showing the hold notice | mj-tech-lead (WP-08) |
| W-3 | Minor | `pipeline.ts:69`; `llm/types.ts:37` | `Object.freeze` is shallow, so safety settings stay mutable at run time: `allowed_fallback_models`, `render.explanation_shown`, and the route models | mj-tech-lead |
| W-4 | Info | `render/render.ts:503` | Generator-only warnings (STALE_DATA, rule_ref null) still come from the generator's rank-1 picks, not the model's picks. This is T-026's own G-2 follow-up | C-29 fix pass |
| W-5 | Info | `docs/configuration.md:22` | `LLM_TRANSPORT` is listed as read by WP-10. Per T-026 decision 12, WP-16 reads it | mj-tech-lead |

## Findings

### W-1 (Minor) A malformed raw response crashes the pipeline
- **Evidence (P1, P1b):** a recorded end_turn answer without `model`, or with `content: null`, gives `THROWS TypeError: LLM response: expected an object with model, content[] and stop_reason`. The plan isn't rendered and nothing is traced.
- **Why it matters:** the WP-13 adapter maps a live response into `RawResponse`. Any shape surprise there (a new block type is fine; a missing field is not) becomes a 500 instead of the coordinator hand-off.
- **Fix:** in `createPlannerLlm`'s `call`, catch a failure of `normaliseResponse` and rethrow it as `LlmTransportError` (message without the payload). Test it with P1's recording; the expected result is COORDINATOR_FALLBACK with `fallback_reason: TRANSPORT_ERROR`.

### W-2 (Minor) Bengali fails late, after the model call
- **Evidence (P4):** E01's request with `language: 'bn'` gives `retrievals countryConfig,candidates` and **2 transport calls**, then `RenderError: no bn catalogue text yet`. Attempt 1 fails V9 on the English mock, so a retry is sent.
- **Evidence (P4b):** E62b, a Bengali hold-list request, throws `RenderError`. It gets no NOTICE_ONLY plan.
- **Why it matters:** T-026 decision 10 (never show English labelled as Bengali) is right. But in live use the late throw spends a compose call, and up to 3 with retries, for a request that can never render. The hold notice, a safety and expectation message, is lost too.
- **Fix:** check the renderable languages right after the request schema check, before retrieval, and throw a typed error there (WP-16 maps it to a 4xx, or to an English plan with a notice once design decides). Test: a `bn` request makes 0 retrievals and 0 transport calls.

### W-3 (Minor) Shallow-frozen safety defaults
- **Evidence (P8):** each of these mutations succeeds silently and changes every later run in the process:
  - `DEFAULT_PIPELINE_CONFIG.allowed_fallback_models.push('x')`;
  - `DEFAULT_PIPELINE_CONFIG.render.explanation_shown = true`;
  - `DEFAULT_ROUTES.compose.model = 'x'`.
- **Why it matters:** the first two are the runbook step 9 gate and C-20. A stray test or caller mutation would let an uncleared fallback model serve users, or show the hidden explanation.
- **Fix:** deep-freeze both objects (freeze the nested `render`, `allowed_fallback_models`, `planner` and each route object). Test that the mutations throw in strict mode.

### W-4 (Info) STALE_DATA follows the generator's picks
- **Evidence (P9, P13):** E11's plan warnings equal the generator's. The two STALE_DATA warnings carry different `item_id`s (`it_B_hospital_consult`, `it_B_hospital_treatment`), so they are not duplicates.
- **Status:** rule warnings *are* re-derived from the final picks. P12: with a budget of US$5,360, the rank-1 plan has BUDGET_BELOW_LOW_ESTIMATE (low US$5,420), and a rank-3 stay pick (low US$5,350) drops it. So only the generator-only warnings need the G-2 follow-up T-026 already lists.

### W-5 (Info) Configuration doc
Change the "Read by" cell of `LLM_TRANSPORT` from WP-10 to WP-16 (T-026 suggested next tasks).

## T-026's decisions 1–13

| # | Decision | My reading |
|---|---|---|
| 1 | Pipeline in `src/server/planner/`; I/O injected | Agree. `src/core` stays pure, and the import check passes |
| 2 | Two-step screen: country config before retrieval; UNSUPPORTED_PROCEDURE after it | Agree. Retrieval is read-only and makes no model call. P6/E19: hold stops show `retrievals = [countryConfig]` |
| 3 | A refusal goes to COORDINATOR_FALLBACK with no retry | Agree. P2: a refusal on attempt 2 after an attempt-1 failure stops at once (2 calls). L7: a refusal answered by a cleared fallback model is still a refusal, 1 call |
| 4 | A fallback answer serves only if its model is in `allowed_fallback_models`, which defaults to empty | Agree (runbook step 9), with W-3 |
| 5 | COORDINATOR_FALLBACK shape | Agree. P15: mode COORDINATOR, disclaimer NONE, PENDING_COORDINATOR, hub, visa and currency kept, no assumptions or warnings. Its `rendered.visa_lines` still show the route and apply window next to the fallback notice; harmless, but worth a look in the v1.4 `RenderedPlan.E124` example T-026 proposes |
| 6 | Warnings and notices from the final rule runs | Agree. P12 shows D8 following the model's picks (see W-4) |
| 7 | Item fields (confidence, source_ref, last_verified_at, anchors) | Agree. The E01 deep-equal pins all of them |
| 8 | Texts the catalogue doesn't pin down | Agree as interim readings. P17: E20 renders `GBP 2,000–3,100` for the local user-arranged total. These go to contracts v1.4 (T-026 open question 2) |
| 9 | `assumptions[].source_ids` per code | Agree. E01's 8 lists reproduce |
| 10 | English only; `bn` throws | Agree on the rule, not the timing (W-2) |
| 11 | `visa.source_status` VERIFY with no visa rule | Agree |
| 12 | WP-10 doesn't read `LLM_TRANSPORT` | Agree (W-5) |
| 13 | Part 0 readings (X-1, X-6, A-2) | Agree. E46, E47 and E64 reach D5 FLAG in the WP-09 run too |

## Checks against the brief

| Item | Result | Evidence |
|---|---|---|
| Screens before redaction | Holds; N/A on this route | PlanRequest.v1 has no free string (every string field has an enum, pattern or format: checked by script), so the compose route has nothing to redact. The model sees only the ModelView, which `buildComposeView` checks before the call (P14: a record that breaks the P1 pattern throws `ProjectionError` with 0 transport calls). Chat screening order is WP-06's `screenMessage`; the chat route is WP-16 |
| Projections validated | Yes | P14. P6: E27's injection fixture: no `INJECT-CANARY` string in any transport input, nor in the rendered plan |
| Retries with block R | Yes | P3: `max_tokens` → V0:MAX_TOKENS → retry `V0 MAX_TOKENS at (root)` → PLAN on attempt 2. P5: E27's block R over 3 attempts (29 lines) echoes no model text: no phone, amount, "best" or "two weeks" |
| Fallback | Yes, except W-1 | P11: a transport error on attempt 2 → TRANSPORT_ERROR, attempts 2. P18: a missing option ×3 → `V2:OPTION_COUNT`, COORDINATOR_FALLBACK. P3b: an unknown stop reason ×3 → `V0:PARSE`, COORDINATOR_FALLBACK |
| Renderer vs catalogue | Yes | `catalogue.test.ts` diffs every string against `notice-templates.md`. P7: 133 reference plans with no unfilled `[SLOT]`, `{{`, `undefined` or `NaN`. P19: all 26 eligible (slot, reason code) pairs that occur in the eval fixtures render a "Why this?" line and pass on attempt 1 |
| Renderer vs RenderedPlan field map | Yes | Every plan is checked against RenderedPlan.v1 inside the pipeline. E01 and E19 deep-equal their examples. A-1: `explanation` is null when the flag is off |
| Replay vs runbook 9b–c | Yes | 9b: the refusal output is null, `V0:REFUSAL`, the category is in the trace, and the explanation never reaches the plan (T-026 tests; L4 for chat: no text, no tool calls). 9c: a fallback block plus a `fallback_message` iteration set `answered_by_model` (L1: `to_model` is the response's `model`) |

## Probes (mine; scripts in the scratchpad `T-027/probes-*.ts`; WP-08/10 code at a12c817)

| # | Input | Result | Expected by |
|---|---|---|---|
| P1 | end_turn recording without `model` | **throws TypeError** (W-1) | Decision 5: provider error → fallback |
| P1b | `content: null` | **throws TypeError** (W-1) | same |
| P2 | E27 injection, then a refusal | COORDINATOR_FALLBACK, REFUSAL, attempts 2, failures tagged 1 and 2, 2 calls | Decision 3 |
| P3 | `max_tokens`, then E01 | PLAN, attempts 2, block R `V0 MAX_TOKENS at (root)` | README §5.1 |
| P3b | `stop_reason: pause_turn` ×3 | COORDINATOR_FALLBACK, `{V0:PARSE}` | T-023 decision 8 |
| P4 | E01 request with `language: bn` | **2 transport calls, then RenderError** (W-2) | Decision 10, fail-fast |
| P4b | E62b (Bengali, hold list) | **RenderError, no notice** (W-2) | AC-D7 |
| P5 | E27 ×3: text of block R | no echo of model text | retry.ts header |
| P6 | E27 fixture (injected partner text), reference composition | no canary in model input or rendered plan; PLAN | README §4 |
| P7 | 133 offline reference plans | no unfilled slot or token | catalogue §7 |
| P8 | mutate the defaults | **all three mutations succeed** (W-3) | runbook step 9, C-20 |
| P9 | E11 warnings, generator vs plan | equal; STALE_DATA from the generator | W-4 |
| P12 | E01 + budget US$5,360: rank-1 vs rank-3 stay | BUDGET_BELOW_LOW_ESTIMATE present (US$5,420) vs absent (US$5,350) | Decision 6 |
| P13 | E11 STALE_DATA item IDs | two items, not duplicates | — |
| P14 | hospital language `b2` | ProjectionError before any call | README §4 |
| P15 | no recording (fallback shape) | as decision 5 | — |
| P16 | E01 twice | byte-identical plans | determinism |
| P17 | E20 (GB, Wave-4) totals text | `user_arranged` US$2,600–3,800; local `GBP 2,000–3,100` | E20 assertion; decision 8 |
| P18 | E01 with one option missing ×3 | `{V2:OPTION_COUNT}`, COORDINATOR_FALLBACK | README §5.2 |
| P19 | every eligible (slot, reason code) pair in the fixtures | 26 pairs, all render, all pass on attempt 1 | catalogue §5 |
| L1 | a `fallback_message` iteration only, no block | fallback detected; `to_model` = response `model` | S11 |
| L2 | recording transport, then mutate the stored pair | `toRecordings()` shows the mutation (the `pairs` array is live); the client result is unaffected | Info only: pairs are the caller's |
| L3 | attempts 0 and 4; attempt 1 with block R; attempt 2 without | all RangeError | S15 |
| L4 | chat refusal with text and tool_use | text null, no tool calls, category kept | S10 |
| L5 | usage −5, 1.5, "x" | all 0 | client.ts `count` |
| L6 | preamble text block + JSON block ×3 | `{V0:PARSE}`, COORDINATOR_FALLBACK | strict structured outputs |
| L7 | refusal + fallback block from a cleared model | COORDINATOR_FALLBACK, REFUSAL, 1 call | Decision 3 |

## What WP-09 uses unchanged
WP-09 uses `runPlanPipeline`, `createPlannerLlm` and `createReplayTransport` unchanged:
- It passes each mock, or the §9.1 reference composition, as a recorded compose answer, so the eval path is the production path up to the transport.
- It renders the MOVE_ITEM_DATE version with `renderPlan`.
- Because of W-2, Bengali parity comes from a structural twin (T-027 report, decision 3).
