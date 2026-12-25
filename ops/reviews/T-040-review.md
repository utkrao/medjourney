# T-040 QA gate: WP-16 part 1 (T-038 after its fix pass)

**Reviewer:** mj-qa-engineer · **For:** mj-ceo · **Date:** Thu 24 Dec 2026

**What I checked**
- Branch `T-038` at **cd67676** (range c98f302..cd67676, 21 commits), in a detached worktree `app/.worktrees/qa-T-040`. I removed it at the end and committed nothing. `.git/config` has the same SHA-256 before and after, and `.git/hooks/` is unchanged (§9).
- `Sprint-2/api/` v1.1.1 and `Sprint-1/planner/` v1.4, read only. The frozen copies `contracts/api-v1.1.1` and `contracts/v1.4` are byte-identical to them (`diff -rq`: only the manifests differ). Between a50525a and cd67676 the contract text gained exactly the 14 v1.1.1 lines the fix-pass report lists. The schemas are unchanged.

**Method**
1. I formed every finding from the code and the contracts first.
2. My probes were written and run before I opened T-038's tests, `ops/reports/T-038.md` or `ops/reviews/T-038-cross-review.md`. They build all their own dependencies, and every check is mine: a stdlib JSON Schema validator (T-031/T-035), an SSE frame parser, a §2.8 order checker, and canary and remnant scans.
3. The 19 planted breaches ran on `git archive` copies in my scratchpad, never in a worktree.
4. Only then did I read the report and the cross-review, and run the authors' gate and tests (§7).

Scripts and outputs: `/private/tmp/claude-501/s/959422295605/scratchpad/T-040/`.

## 0. Verdicts

| Area | Verdict | Open findings |
|---|---|---|
| **Endpoints** P1–P4, P15, P16 (§2.1–§2.6, §3, §4) | **PASS WITH MINORS** | K-1. Nits K-4, K-6, K-9 |
| **Streaming** (§2.8 order, SSE framing, one terminal event, resume buffer, heartbeat, cancel) | **PASS** | None |
| **Storage** (PlanStore, in-memory store, idempotency keys, runs, traces, C-12) | **PASS WITH MINORS** | K-3 (key-scope test). Nit K-10 |
| **Safety** (kill switch, H-3, hold list, fallbacks, ProjectionError, hidden text, margin, promises, traces) | **PASS WITH MINORS** | K-1, K-2. Nits K-7, K-8 |
| **Fixes** (H-1, H-3, H-4, H-6 API half, H-7, D-3, J-1 to J-3, J-5 to J-9) | **PASS** | All CLOSED. J-1(b) is gated as C-39 decided. K-3 notes that J-5(a) has no test that fails without it |
| **Tests** (19 planted breaches) | **PASS WITH MINORS** | 16 of 19 are caught by the authors' tests. The 3 that are not: K-3 |

**Overall: PASS WITH MINORS. 0 Blockers, 0 Majors, 3 new Minors (K-1 to K-3), 7 Nits (K-4 to K-10).**
- **Mergeable.** No Minor affects part 1 as it runs today, which is replay only, with no emergency path and no real users.
- **K-1 and K-2** must land before WP-16 part 2 or WP-13's first live call, whichever comes first.
- **K-3** goes with the next API commit.

## 1. My probes: what the brief asked, with evidence

| Brief item | Result | Evidence (script → output) |
|---|---|---|
| Every event and view against `PlanEvent.v1` / `PlanView.v1`, across all 200 eval scenarios through P1 | **PASS** | 200 scenarios gave 200 runs: 182 streams and 18 `bn` runs. The `bn` runs got 422 LANGUAGE_NOT_AVAILABLE with 0 retrievals and 0 calls. **1,799 events valid against PlanEvent.v1, 364 views valid against PlanView.v1** (P2 and P3), 0 errors. 182 P4 lists have §3's exact shape, and 18 error bodies are well formed. Every outcome equals the scenario's expectation: PLAN 138, COORDINATOR_FALLBACK 34 (33 VALIDATOR_REJECTS plus E124), NOTICE_ONLY 8, LOGISTICS_ONLY 2. In all 182 runs the stored version deep-equals a direct pipeline run with the same inputs and IDs. Every `option`, `notice`, `warning` and `done` event equals the stored version in the client projection (`p1_all.mjs`, `validate_all.py`) |
| §2.8 stream order | **PASS** | 182 of 182 streams pass my order checker: `progress* → notice* → (option+ → warning*)? → done`, one terminal event, seq 1…n, envelope IDs equal to the MJ-Plan-Id and MJ-Run-Id headers. Progress labels appear at most once each, in order. 5 multi-notice streams follow catalogue §1 priority; one of them has a different stored order (Y-5). E01 equals `PlanEvent.E01-create-stream.json` apart from 3 `computed_at` values from my clock. P2 on E124 equals `PlanView.E124` apart from the fixture's `candidate_set_id` and session times (`examples_eq.mjs`) |
| Kill switch | **PASS** | KS1: COORDINATOR_FALLBACK, options [], PLAN notice `ntc_kill_switch.v2` with "within 2 business days" and `config_slots` [REPLY_TIME], PENDING_COORDINATOR, 0 calls, `model_called` false, trace with 0 attempts and `kill_switch` true. KS3: switched on after attempt 1 failed validation, so the retry is not made (1 call, 2 reads). KS4/KS5: a hold or a `bn` request wins, and the flag is never read. KS6: 3 calls give 3 reads. KS2: P2 and P4 are unaffected. KS7: a flag-store failure ends in stream `error` (Nit K-8) (`probes_a.mjs`) |
| H-3, including placeholder values | **PASS**, residual K-2 | H3a: 23 values refuse to start with ApiStartupError, and no message repeats the value. They include null, "", spaces, "112 [VERIFY]", "[EMERGENCY NUMBER]", "TBD", "000-TEST", U+200B, NBSP, leading or trailing space, a trailing newline, full-width and Arabic-Indic digits, "+", "1", "1--12", "(0)112", "tel:112" and 16 digits. H3c: the local adapter refuses before any server object exists. H3d: the shipped defaults refuse. **H3b: "0000-0000" (the documented synthetic test value) and "00" start → K-2.** H3e: the config can be mutated after start → K-7 |
| Hold-list countries, by residence and by nationality | **PASS** | E19 AF/AF, E60 YE/YE, E62 RU/BD (residence), E59 KE/SD and E61 AE/IR (nationality), plus two of my own (BD/AF and AF/BD, with the kill switch on and a valid answer queued). All 7 give NOTICE_ONLY and a PLAN HOLD_COUNTRY notice. None sends progress (J-7), retrieves candidates, makes a model call or reads the flag. Each is NOT_REQUIRED, with 1 trace of 0 attempts |
| Validator failure ×3 | **PASS** | VF3 (E106 ×3): 3 calls, of which attempts 2 and 3 carry block R; PLAN `ntc_coordinator_fallback.v2`; `validation` {passed false, attempts 3}; trace with 3 attempts and failure codes only, `output` null; `model_called` true. VF2+1: two failures then a valid answer give PLAN with attempts 3. REF: a refusal stops after 1 call, the trace keeps `{attempt, category}`, and the refusal-explanation canary appears nowhere. TRX/MAL: `transport_error` holds NO_RECORDING or MALFORMED_RESPONSE, and the message canary appears nowhere (J-9). FBM: FALLBACK_MODEL_NOT_CLEARED |
| ProjectionError | **PASS** | PROJ: a digit in `treatment.name_en` gives the coordinator hand-off (COORDINATOR_FALLBACK with the PLAN notice) and 0 calls. One alert carries exactly `{code, error: "ProjectionError", request_id, plan_id, run_id}`, with no value. The trace says PROJECTION_ERROR |
| Hidden explanation, unresolved questions and slot remnants never reach a view | **PASS** on hidden text; **K-1** on remnants | Every composition in the sweep carried a "marigold" canary explanation: **121,010 shown strings scanned, 0 canary, 0 slot remnants, 0 margin figures**. HID1: questions with a placeholder are stored unresolved, and views send `clarifying_questions` [] and the resolved text. **HID2 and `hid2_variants.mjs`: a model question holding `[REPLY_TIME]`, `[EMERGENCY NUMBER]`, `[a frame or a stick]` or `{a}` passes the validator and is served by P2, in a view that fails PlanView.v1 → K-1** |
| Idempotency, including simultaneous duplicates | **PASS** | ID1: the same key and body re-attach (same run, identical events, 1 call, 1 daily plan). ID2: another body gives 422, and reordered members re-attach. ID3: after the buffer TTL, the rebuilt `done` equals the original, seq included. ID4: a failed run replays `error` and refunds its plan, and a new key plans (J-5, J-6). ID5: a replay re-attaches even at the daily limit, and another device's key is a separate run. ID6: after 24 h it is a new run. **ID7: 6 simultaneous duplicates while the call is held give one run, one call, one daily plan and identical streams.** ID8: 6 simultaneous requests with 2 bodies give 3 that attach and 3 × 422. ID9: cookieless duplicates are separate devices, by design (`probes_b.mjs`) |
| Concurrency cap under simultaneous requests | **PASS** | CAP1: cap 2 with 5 simultaneous requests gives 2 × 200 and 3 × 503 (retryable, `retry_after_s` 30, Retry-After 30). The 503s use no daily plan, and the slots come back after the calls. CAP2: cap 1 with 10 simultaneous requests gives exactly 1 accepted. CAP3: the slot comes back after a hold-list stop, the kill switch, a retrieval fault, a store error before the stream (500), a store error at commit (nothing of the version shown), a 429 and a replay. CAN2: a cancelled run whose call is still in flight keeps its slot until the call returns. That is the documented WP-13 gate (API §12 v1.1.1) |
| P15 resume and P16 cancel | **PASS** | RES1: Last-Event-ID 2 gives seq 3… and then live events up to `done`. A dropped first client doesn't cancel the run. `: ping` arrives after 1 s on an open stream. After the end, no header gives all events and the last seq gives an empty stream. RES2: after the TTL, 404 RUN_NOT_FOUND; another plan's run gives RUN_NOT_FOUND, another device PLAN_NOT_FOUND, and "abc" gives 400. CAN1: 202 `{run_id}`, and `done` CANCELLED at once with `model_called` true. The run ends CANCELLED with no version (P2 plan null). One trace is written when the call returns (`cancelled`, attempts 1, `output` null), and the plan still counts against the daily limit. CAN3: a replayed key gives 202 again; no Origin 403, no content type 415 (K-9), no key 400, another device 404, an unknown run 404. CAN4: a cancel after the end is a no-op 202. CAN5: a cancel before any call gives `model_called` false and no trace. CAN6: the rebuilt `done` is CANCELLED |
| AI trace contents | **PASS** | In all 182 runs there is exactly one COMPOSE row per run, IDs match the version and run, `inputs_hash` = sha256 of the canonical request, and attempts = transport calls. No request value appears (date and airport scan), nor the refusal or transport canaries. **H-1: E184 has `flags.unplaced_preferred` = ["hosp_ccu_T06"].** J-2 probe: a code fault after one call gives 1 row with `fault` PipelineSchemaError, `error_code` INTERNAL_ERROR, `output` null and tokens counted; the alert carries the name only; the run is FAILED and its plan refunded. `output` holds the accepted composition, which includes the hidden explanation, as §2.12 and Data Model §5 specify; erasure is P13 / DM-17 |
| No margin figure (C-12) | **PASS** | Every `margin_minor` is null in every event, view and stored version. The store refuses a version with 5000 (`itinerary_items_margin_null_c12`) |
| No reply promise without a record (C-13, F-15) | **PASS** within the known §12 gate | `promises.py`: "[REPLY_TIME]" promises go out only on a stored PENDING_COORDINATOR version (34 fallback runs, plus the kill-switch runs). Error events and bodies carry no text. HOLD_COUNTRY ("Our team will contact you within 2 business days", 5 runs) and STRETCHER_NEEDED (1 run) still promise contact on a NOT_REQUIRED version with no enquiry route. This is the known API §12 go-live condition (T05-m7, C-33), unchanged and still a gate |
| Also checked | **PASS**, Nit K-4 | CHK: 17 P1 refusals give the §2.6 code with no stream and no call (origin, 415, key, 413 declared and streamed, bad JSON, bad UTF-8, array body, `to` < `from`, `consent_c8` false, `bn`, C8 MISSING/OUTDATED, bot check). DAILY: the 4th plan gives 429 with `limit_value` 3 and Retry-After, and the next day gives 200. DAY5: 5 simultaneous requests from one device give 3 plans and 2 × 429. ACCESS: 14 route and access cases, and 410 at 30 days. X-Request-Id is echoed only for a ULID. COOKIE: `mj_device` attributes are right, and a known device gets no Set-Cookie. NODE: the adapter, driven with doubles, streams and gives 404 JSON. A dropped client leaves the run going. ERR1: no value is echoed. ERR2: member *names* are echoed → K-4. Grep: the only `listen` and the only environment read (PLANNER_KILL_SWITCH) are in the adapter's `import.meta.main` block |

## 2. Planted breaches (each on its own `git archive` copy of cd67676)

"Tests" means the authors' `node scripts/run-tests.ts`: failing tests out of 1,563. "Mine" means my probe pointed at the copy.

| # | Breach | Tests | Mine |
|---|---|---|---|
| PB01 | Hidden explanation leaked into views and option events (`clientOption` keeps `text_template`) | **Caught** (23) | **Caught**: 1,140 canary hits, 675 schema problems |
| PB02 | Kill switch ignored (read, but the run calls the model) | **Caught** (5) | **Caught** (KS1) |
| PB03 | Stream order swapped: options before the version's notices | **Not caught** (0) | **Caught**: 20 order problems → K-3 |
| PB04 | H-3's empty check alone removed | Caught (2) | Not a breach in behaviour: J-3's dialable check still refuses null and "" |
| PB04b | H-3 and J-3 both removed | **Caught** (3) | **Caught** (H3a, H3d) |
| PB05 | Trace written with the transport's raw error text (J-9 reverted) | **Caught** (3) | **Caught** (TRX) |
| PB06 | Generation slot reserved after an await (J-1 reverted) | **Caught** (1) | **Caught** (CAP2) |
| PB07 | Stored, unresolved questions sent in views | **Caught** (4) | **Caught** (HID1) |
| PB08 | `checking_hospitals` claimed before the screen (J-7 reverted) | **Caught** (4) | **Caught**: 4 screened streams with progress |
| PB09 | Simultaneous duplicates don't wait for the request in flight (J-5(a) reverted) | **Not caught** (0) | **Caught** (ID7: duplicates 4–6 get 429 instead of re-attaching) → K-3 |
| PB10 | H-1 dropped from `ai_traces` | **Caught** (1) | **Caught** (E184) |
| PB11 | Version events sent before the version is stored | **Caught** (1) | **Caught** (CAP3) |
| PB12 | J-3 reverted (any non-empty number starts) | **Caught** (1) | **Caught** (H3a) |
| PB13 | Option events carry the stored option (explanation not blanked) | **Caught** (20) | **Caught**: 775 hits |
| PB14 | A failed run keeps its daily plan (J-5(b) refund removed) | **Caught** (2) | **Caught** (ID4) |
| PB15 | No trace for a code fault after a model call (J-2 reverted) | **Caught** (1) | **Caught** (J2) |
| PB16 | Idempotency keys not scoped to the caller: another device re-attaches to someone else's run | **Not caught** (0) | **Caught** (ID5) → K-3 |
| PB17 | Plan access ignores the device | **Caught** (3) | **Caught** (ACCESS) |
| PB19 | Notices in stored order, not catalogue priority (Y-5 reverted) | **Caught** (1, unit test) | **Caught** (priority check) |

- **The authors' tests catch 16 of 19.** PB04 alone is covered in behaviour by J-3.
- **My probes catch 18 of 19.** The 19th, PB04, is not a breach in behaviour.
- **The three misses are an order rule, J-5(a) and a privacy rule** (K-3).

## 3. Closure

| ID | Status | My evidence |
|---|---|---|
| **H-1** (unplaced preferred hospital recorded nowhere) | **CLOSED** | `pipeline.ts:141` (`labels`), `traces.ts:67–68`. E184 through P1 gives `flags.unplaced_preferred` = ["hosp_ccu_T06"] (sweep and PB10). Q17's user line stays on the v1.5 list, before WP-17 |
| **H-3** (emergency turn ends in an error while the number is empty) | **CLOSED**, residual K-2 | `config.ts:77–81`: refused at start-up (H3a–H3d, PB04b). EMERGENCY is not reachable in part 1 (P1 takes no free text), so the remaining risk is the zero-filled test value (K-2) |
| **H-4** (misc-events example: one run, two plans) | **CLOSED** | `Sprint-2/api/examples/PlanEvent.misc-events.json`: 6 runs, each with one `plan_id` |
| **H-6, API half** | **CLOSED** | `api-contract-v1.md:420` now reads "its chip `chip_visa_lead_not_met.v2` is hidden where VISA_TIMING_AT_RISK shows". No "no chip" or Q16 wording is left in the API contract. The README half (`Sprint-1/planner/README.md:474`) stays on the v1.5 list |
| **H-7** (the seed's own sources fail the D-2 rule) | **CLOSED** | `closure_seed.mjs`: 9 of 9 active or verified source cells pass `isSourceReference`, including `ops/DECISIONS.md#D2` and `#P-01`. The 13 that fail are VERIFY reference rows, which the rule doesn't cover |
| **D-3** (seed placeholder IDs collide with the fixtures) | **CLOSED**, Nit K-10 | 23 seed placeholders are now `…_S01`…, with 0 collisions among 595 contract, eval and API fixture IDs |
| **J-1** (generation-slot accounting) | **(a) CLOSED · (b) GATED** (C-39) | (a) `api.ts:262–267, 311, 316–335`: CAP1, CAP2, CAP3 and PB06. (b) The run budget and abort are an API §12 v1.1.1 hard gate before WP-13. CAN2 shows the slot is held until an in-flight call returns |
| **J-2** (no trace for a paid call that ends in a code fault) | **CLOSED** | `pipeline.ts:386–388`, `api.ts:428–436`. J2 probe and PB15 |
| **J-3** (H-3 accepts a placeholder) | **CLOSED**, residual K-2 | `config.ts:63–74`. H3a (23 refused) and PB12. "0000-0000" and "00" still start (K-2) |
| **J-5** (daily-plan accounting) | **CLOSED** (test gap K-3) | (a) single-flight `api.ts:227–242`: ID7, ID8; (b) refunds `api.ts:268–310, 439–446`: ID4, J5a, PB14. PB09 shows the authors' same-key-pair test passes without (a), because the store claim and its refund already handle a pair |
| **J-6** (retry after a failure) | **CLOSED** | API §2.5 v1.1.1 line, `docs/planner-api.md`. ID4: the key replays `error` (live and rebuilt), and a new key plans. Wording Nit K-6 |
| **J-7** (`checking_hospitals` before a screen stop) | **CLOSED** | `events.ts:39–58`. 0 progress on all 9 runs stopped by `screenRequest` in the sweep and on my 2 extra holds; PB08 is caught |
| **J-8** (kill-switch read wording) | **CLOSED** (docs), Nit K-5 | `configuration.md:24`, `limits.ts:44–49`, `planner-api.md` match the code (KS6: reads = calls). API §2.10 still says "at the start of every run" (K-5) |
| **J-9** (raw transport text in traces) | **CLOSED** | `types.ts` `TransportErrorCode`, `pipeline.ts:328`. TRX, MAL and PB05 |
| J-4, J-10, J-11 | Routed (C-39); not re-reviewed | J-4 is the §12 go-live line (present). J-10 goes to part 2 and counsel. J-11 goes to v1.5 (P2 on a cancelled plan shows READ_ONLY, CAN1) |

## 4. New findings

| ID | Sev | Location | Issue | Evidence | Fix (owner · when) |
|---|---|---|---|---|---|
| **K-1** | Minor | `src/core/validator/text-checks.ts:46` (V4 checks only `{{`/`}}`); `Sprint-1/planner/schemas/RenderedPlan.v1.json:1487–1493` (`rendered.clarifying_questions` has no bracket pattern, unlike `rendered.missing_info` at :1483); `Sprint-2/api/schemas/PlanView.v1.json:82` (refuses `[ ] { }`); `src/server/api/views.ts:26–33`, `api.ts:458–471` (no runtime check) | **Model text with single brackets or braces passes every check and is served in a PlanView that breaks PlanView.v1.** API §2.9's table says "PlanView refuses an unresolved {{…}} or […]", but PlanView is enforced only in tests. A question such as "Should we reply [REPLY_TIME]?" or "Is [EMERGENCY NUMBER] right?" looks to the patient like an unfilled slot, and to WP-17 like a contract breach. PlanEvent.v1 applies the same rule to ASSISTANT replies, so P5 (part 2) would emit invalid `message` events the same way. No exposure today: replay only | `hid2_variants.mjs`: 4 of 7 shapes (`[a frame or a stick]`, `[REPLY_TIME]`, `[EMERGENCY NUMBER]`, `{a}`) give PLAN with 0 validator failures. My validator then rejects each P2 at `rendered.clarifying_questions[0]` (pattern). The `{{…}`, `}}` and valid placeholder shapes behave correctly | V4 (or V7): refuse `[`, `]`, `{`, `}` outside well-formed placeholder tokens in every model text (questions, replies), so the model gets a retry. Add the same pattern to `rendered.clarifying_questions` in contracts v1.5. Optionally, the API checks its view against PlanView.v1 before sending (mj-ai-engineer, validator and v1.5; mj-tech-lead, API). **Before WP-13's first live call or WP-16 part 2, whichever is first** |
| **K-2** | Minor | `src/server/api/config.ts:63–74` (`isDialable`); `app/README.md` local-run line and `docs/configuration.md` (documented test value `0000-0000`) | **The start-up check accepts the zero-filled synthetic test value.** "0000-0000", which the README tells people to use for local runs, and "00" both start the server. A local-run command or test config copied into a real environment would start a server whose emergency sentence reads "If you're already in India, call 0000-0000." The contract's synthetic-data rule makes every test number zero-filled, so the shape check can't tell a test value from a real one. Same class as J-3 | H3b: "0000-0000", "00" and 15 × "1" start | Refuse numbers whose digits are all zeros unless an explicit test-only setting allows synthetic values (tests and the local demo set it). Better still, keep an allow-list that FA-13 fills (e.g. 112), with a test (mj-tech-lead). **Before WP-16 part 2 (P5 renders EMERGENCY)** |
| **K-3** | Minor | `src/server/api/p1-create.test.ts:199–206` (the Y-5 test has one notice; no test stream has notices **and** options), `:412` (J-5 test uses a pair); `memory-store.ts:88` (key scope, untested at API level) | **Three regressions pass the authors' 1,563 tests:** (1) options sent before the version's notices; (2) J-5(a)'s single-flight wait removed, after which duplicates past the daily limit get 429 instead of re-attaching; (3) idempotency keys not scoped to the caller, after which another device that reuses a key re-attaches to someone else's plan stream. The third is a privacy rule that WP-14's Postgres store must keep, and "WP-14 must pass the same tests" relies on a test existing | PB03, PB09 and PB16 each give 0 failing tests. My `validate_all.py`, ID7 and ID5 catch them | Add three tests: a P1 stream with notices and options (e.g. a MISSING_DATA or Wave-4 fixture) through the stream checker; limit + 1 simultaneous same-key duplicates, all re-attached with 1 plan; the same key from two devices giving two runs, with neither seeing the other's events (mj-tech-lead). **With the next API commit** |
| K-4 | Nit | `src/server/api/http.ts:193–197` (`unknownFields`) and `fieldsOf` (checker `additionalProperties` paths) | Unknown member **names** are echoed in `fields[].path` (e.g. `/call me on +8801700000000`). Values are never echoed (ERR1), but a name is submitted content too | ERR2 | Report the parent path with UNKNOWN_FIELD, or cap the name to a safe pattern (mj-tech-lead, part 2) |
| K-5 | Nit | `Sprint-2/api/api-contract-v1.md:241` (§2.10) | §2.10 still says the flag is read "at the start of every run and again before every model call". The code and the docs (J-8, T-038 decision 3) read it only before each call, which T-039 and I accept for P1 | KS4, KS6 | Align §2.10 in API v1.2 (mj-tech-lead) |
| K-6 | Nit | `api-contract-v1.md:125` (§2.5 v1.1.1) vs `api.ts:281–293` | §2.5 says "(or a request answered 5xx) replays that answer". A 503, or a 500 before the stream, stores no key, so the same key retried later starts a new run. That is the friendlier behaviour | K503 (`probes_c.mjs`) | Reword §2.5: only a run that started keeps its answer (API v1.2) |
| K-7 | Nit | `src/server/api/api.ts:97–101` | `createPlannerApi` checks the config (H-3, J-3, C-20) and then keeps a live reference to it. A later mutation of `emergency_number` or `explanation_shown` is accepted. Views and events still blank the explanation, but the stored version would hold it shown. W-3 froze the default pipeline config for this reason | H3e | Deep-freeze a copy of the config at start (mj-tech-lead, part 2) |
| K-8 | Nit | `limits.ts:49`, `pipeline.ts:319` | If the flag store can't be read, P1 ends in stream `error` INTERNAL_ERROR (refunded, retryable). No fail-safe is decided for a production flag store (WP-14) | KS7 | CEO/API owner: decide whether a failed flag read counts as "on" (the coordinator hand-off keeps the answers) or as an error; record it in §2.10 |
| K-9 | Nit | `api.ts:138–145` (`writeChecks` on P16) | P16 has no body in the contract, but a bodiless POST without `Content-Type: application/json` gets 415 | CAN3 | Accept an empty P16 body without the header, or tell WP-17 to send `{}` with the header (API v1.2) |
| K-10 | Nit | `fixtures/seed/visa_rules.json`, `package_prices.json` | D-3 residual: 11 reference IDs (`visa_*_v1`, `pkgfee_*`) are shared by the seed and the fixtures on purpose. Two of them, `visa_ke_v1` and `visa_lk_v1`, differ in `validity_note` and `extension_note` | `closure_seed.mjs` | WP-14 loader: load one set per database, or bring the notes into line (mj-tech-lead, WP-14) |

## 5. What is right (briefly)
- Every safety rule in scope holds end to end, across the whole eval set, not just E01:
  - no model call on a screen, the kill switch or a ProjectionError;
  - no hidden text in any event or view;
  - no margin figure;
  - promises only behind a stored, queued version.
- `commitCompose` builds every event before the single store write. That is a clean reading of "nothing shown is ever taken back" (PB11 is caught).
- J-1 and J-5 are solid under real concurrency: 10 simultaneous requests at cap 1, 6 simultaneous duplicates, and mixed bodies.
- Traces are disciplined: codes, hashes, IDs and the accepted composition, and no provider text.

## 6. Cross-check with T-038's report and T-039 (read after my work)
- **They agree with mine** on every closure and on the counts: 1,563 tests, check.sh 10/10, E01 and E124 equal to their examples.
- **T-039 P15** had 1 stream error (E43): its harness planned a variant-B fixture as variant A. With the fixture's price variant passed through, E43 plans normally (PLAN 138 in my sweep), so there is no defect.
- **The report's J-5 line** "simultaneous same-key pair → one run, one plan (fails on old)" is true at a50525a, which lacked the refund too. But the pair test doesn't depend on (a): PB09 passes it (K-3).
- **The Y-5 P1 test is named "notices are sent in catalogue priority order",** but its stream has one notice. The unit test in `events.test.ts` covers the order (PB19 is caught), so only K-3(1) remains.
- **T-038 open question 3** (screen notices that promise contact) and **T-039 J-8** agree with my §1 and with K-5.
- **New from me:** K-1 to K-10. T-039 did not probe bracketed model text, the zero-filled number, or regressions against the tests.

## 7. Authors' gate and tests (cross-check, run last, in the worktree, `TMPDIR` = my scratchpad folder)

| Run | Result |
|---|---|
| `sh scripts/check.sh` | **exit 0, 10/10 steps ok.** API contract manifest: 17 files match MANIFEST.json and `Sprint-2/api`. Synthetic data: 0 violations. Evals: 200 runs, **PASS 47 · SKIP 153 (4 partial) · FAIL 0 · ERROR 0**, hard gates 0 |
| `node scripts/run-tests.ts` | **1,563 tests, 1,563 pass**, 0 fail, 0 skipped, 195 suites. On my `git archive` copy, 3 tests skip because `Sprint-1/planner` is not above the copy, as designed |

The authors' claims reproduce.

## 8. What I ran (all in `/private/tmp/claude-501/s/959422295605/scratchpad/T-040/`; Node built-ins and stdlib Python only)

| Script | Result |
|---|---|
| `lib.mjs` | My harness: deps, a controllable transport, SSE parser, my composition builder |
| `p1_all.mjs` → `out/p1_all.json`, `out_p1_all.txt` | 200 scenarios, 200 runs (182 streams, 18 × 422); 1,799 events; 364 views; 121,010 shown strings; **0 issues** |
| `validate_all.py` (+ `qa_validator.py`, `stream_order.py` from T-035) → `out_validate_all.txt` | 1,799 events, 364 views, 182 orders, 182 P4 lists, 18 error bodies, 5 multi-notice streams; **0 problems** |
| `probes_a.mjs` → `out_probes_a.txt` | 34 checks: **32 OK, 2 XX** (HID2 → K-1, ERR2 → K-4, both expected) |
| `probes_b.mjs` → `out_probes_b.txt` | **23/23 OK** |
| `probes_c.mjs` → `out_probes_c.txt` | **4/4 OK** (K503 recorded → K-6) |
| `hid2_variants.mjs` → `out_hid2.txt` | 7 shapes: 4 pass the validator and break PlanView.v1 |
| `examples_eq.mjs` → `out_examples_eq.txt` | E01: 3 clock differences; E124: fixture ID and 2 times |
| `promises.py` → `out_promises.txt` | 15 notice codes tabulated by outcome and review state |
| `closure_seed.mjs` → `out_closure_seed.txt` | H-7: 9/9; D-3: 0/23 clashes; 11 shared reference IDs |
| `plant40.py` (`appbase/`, `plants40/`) → `out/plants40.json`, `out/plants40_partial.json` | 19 plants: authors' tests 16, mine 18 (the 19th is not a breach) |
| `gate.out`, `tests.out`, `appbase_tests.out` | §7 |

## 9. Standing rule, git and limits
- **Wrote:**
  - this review;
  - my scripts and outputs in the scratchpad folder above, including the `appbase/` and `plants40/` archive copies and a Python `__pycache__`;
  - TMPDIR `scratchpad/tmp-T-040`;
  - the detached worktree `app/.worktrees/qa-T-040` and its metadata under `app/.git/worktrees/`, which I removed.
- **Didn't:**
  - commit, merge, or write `.git/config` or `.git/hooks/` (SHA-256 `a041e24e…a04959` before and after; hooks listing unchanged);
  - touch `app/.worktrees/T-037/` or `T-038/`;
  - use packages, the network, a port, model calls, `allowed_domains` or the sandbox bypass.
- **Read outside MedJourney:**
  - the scratchpad, including T-035's folder for the reused validator and order checker.
  - **Slip:** I also read two status files that the harness wrote for my own background commands (under `/private/tmp/claude-501/-Users-raoutkarsh-…/tasks/`) to see whether they had finished. They are outside MedJourney and the scratchpad. Nothing was listed or written there.
- **Refusals:**
  - The harness refused one `sleep 60` (its rule against foreground sleeps). I used a background wait instead.
  - No sandbox denials.
- `ops/reports/T-040.md` was not written: the hard rule allows only this review, so the block below is the report.
- **Limits:**
  - Replay only, with no live timing or provider errors.
  - No type-checker and no Postgres, so the store's CHECKs are mirrored by hand.
  - EMERGENCY and P5 are part 2.
  - My harness reads the same contract text as the authors' code, so a shared misreading stays possible.

---

```
REPORT T-040: QA gate for WP-16 part 1 (T-038 after its fix pass)
Status: DONE
Summary: Independent gate on T-038 at cd67676. All 200 eval scenarios through P1 (1,799 events, 364 views) are valid
  against PlanEvent.v1/PlanView.v1 with my own validator, in §2.8 order, equal to the stored versions, with no hidden
  text, remnant or margin. Kill switch, H-3, holds (residence and nationality), validator x3, ProjectionError,
  idempotency (incl. simultaneous duplicates), the cap, P15 and P16 and traces all hold. H-1, H-3, H-4, H-6 (API),
  H-7, D-3, J-1 to J-3 and J-5 to J-9 are CLOSED (J-1(b) gated per C-39). Verdict PASS WITH MINORS: 0 Blockers,
  0 Majors, 3 Minors (K-1 bracketed model text reaches PlanView; K-2 zero-filled test emergency number starts the
  server; K-3 three regressions pass the tests), 7 Nits. Planted breaches: 19; authors' tests catch 16, mine 18.
Files: ops/reviews/T-040-review.md (new). Scripts and outputs: scratchpad/T-040/. ops/reports/T-040.md not written
  (hard rule: review only).
Acceptance criteria: every brief item has evidence (§1–§3) — met; counts for every script, scripts and outputs kept
  (§8) — met.
Decisions I made: K-1 and K-2 rated Minor (no live model and no emergency path in part 1; fix before WP-13 or part 2);
  K-3 Minor (test coverage on an order rule, J-5(a) and a privacy rule).
Open questions: (1) CEO: K-8, does a failed flag read count as "on"? Recommend yes (coordinator hand-off).
  (2) CEO: K-1, where to enforce? Recommend the validator (retry) plus the v1.5 pattern.
Risks and caveats: replay only; no type-checker or Postgres; my harness reads the same contract text.
Verification done: §1–§3, §7, §8; worktree removed; .git/config unchanged; nothing committed.
Suggested next tasks: K-3 tests with the next API commit; K-1 (mj-ai-engineer) and K-2 before WP-13 / part 2;
  K-4 to K-10 into API v1.2, v1.5 and WP-14.
```
