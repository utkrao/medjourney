# Cross-review of T-038 (WP-16 part 1: planner API P1–P4, P15, P16 on Node built-ins)

**Reviewer:** mj-ai-engineer (T-039; I own the planner contracts and build on this API next) · **For:** mj-ceo, then mj-tech-lead for fixes · **Date:** Thu 24 Dec 2026
**Under review:** branch `T-038` at **a50525a** (from `main` c98f302), read in a detached worktree `app/.worktrees/review-T-038`, which I removed at the end. I committed nothing and edited no T-038 file.
**Baseline, re-run by me in the worktree:** `sh scripts/check.sh` **10/10** green. `node scripts/run-tests.ts`: **1,547 tests, 1,547 pass**, 193 suites. Planner evals 47 PASS, 153 SKIP, 0 FAIL, 0 ERROR. The frozen `contracts/api-v1.1` copy is identical to `Sprint-2/api` (`diff -rq`: only `MANIFEST.json` differs, as expected).
**Method:** I formed findings from the code and the contracts first: API v1.1 §2–§5, §9, §12, `PlanEvent.v1`/`PlanView.v1`; contracts v1.4 README §2, §4–§7; T-035 H-1/H-3. I read `ops/reports/T-038.md` only after my probes had run.

## Verdict: ACCEPT WITH FIXES

**0 Blockers, 0 Majors, 4 Minors (J-1 to J-4), 7 Nits (J-5 to J-11).**

Every safety rule I own holds through the handlers:
- **Kill switch, screens and ProjectionError:** none of them makes a model call.
- **Hidden text:** neither the explanation nor an unresolved question reaches any event or view.
- **Margin (C-12):** no margin figure anywhere, and the store refuses one.
- **Promises:**
  - The kill-switch and fallback texts that promise "Our team will prepare your plan" go out only once a version is stored and queued (PENDING_COORDINATOR).
  - TURN-scope promises can't be sent: the schema refuses them, and the app maps TURN scope to the `_turn` templates.
- **AI traces:** they hold hashes, IDs, codes and the validated composition. They hold no request values and no refusal text. H-1 is recorded.
- **Emergency path:** it is protected at start-up (H-3), but only against an empty value (J-3).

The Minors are mostly about the run controls under live conditions:
- J-1: the generation cap can be exceeded by simultaneous requests and leaks a slot when a cancelled run's model call hangs.
- J-2: a paid model call that ends in a code fault leaves no trace.
- J-3: the start-up emergency check accepts a placeholder value.
- J-4: the anonymous daily limit can be bypassed by dropping the cookie. This is a contract gap that T-038 declared.

**What I ask before the merge:**
- **Small fixes, in T-038's fix pass:**
  - J-3;
  - J-2;
  - J-1's synchronous slot reservation.
- **Hard gates:**
  - J-1's run budget and abort signal, before the first live model call (WP-13).
  - J-4, a contract decision for the CEO, before the planner is publicly reachable.
- **The Nits:** can go with the fix pass or part 2.

| ID | Sev | Where (a50525a) | Finding | Probe | Owner · when |
|---|---|---|---|---|---|
| J-1 | Minor | `src/server/api/api.ts:243` (cap checked), `:245`, `:250` (awaits), `:297`/`:301` (counted / released); `pipeline.ts:303–312`; API §2.7 `planner.max_concurrent_generations`, `planner.run.budget_s`; P16 | **Generation-slot accounting.** (a) The cap is checked, then two awaits run (`rates.take`, `beginCompose`), and only then is the run counted. With a cap of 1, three simultaneous P1s all get a stream. (b) There is no run budget and no abort. If a model call hangs, P16 still ends the stream with `done` CANCELLED, but the slot is released only when the pipeline settles, which never happens. At the cap, every later P1 from any device is a 503. T-038 lists the budget and abort as not built (open questions 4 and 5) but not this consequence | P18: `200,200,200` with cap 1 · P09d: cancel a hung call, then another device an hour later gets **503** | mj-tech-lead. (a) now: reserve the slot where it is checked, and release it in a `finally` on every exit. (b) before WP-13: `planner.run.budget_s` as a pipeline deadline (→ COORDINATOR_FALLBACK) plus an AbortSignal in `TransportRequest`; test that cancel and budget free the slot |
| J-2 | Minor | `pipeline.ts:224–225` (`finish` throws `PipelineSchemaError`), `:312`; `api.ts:317–323`; API §2.12 ("one COMPOSE row per run"), contracts README §5 ("every attempt goes to `ai_traces.validation`") | **A paid model call that ends in a code fault leaves no `ai_traces` row.** After the call, a RenderError or PipelineSchemaError reaches the API with no trace attached. Unlike `PipelineCancelledError`, these errors carry no trace. The API stores nothing, so tokens and latency drop out of the cost reports, and the one record that would explain the fault is lost. §2.6's "nothing stored" is about the version and notices; §2.12 still asks for the trace | P12: one model call, stream `error` INTERNAL_ERROR, alert PipelineSchemaError, **0 traces** | mj-tech-lead (pipeline half: mj-ai-engineer can do it). The pipeline attaches `sofar()` to any error thrown after the generator ran. The API then writes a trace with no version: `flags.fault` = the error name, `output` null. Test it. Now |
| J-3 | Minor | `src/server/api/config.ts:63–64`; `render.ts:101` | **H-3 checks only that `emergency_number` is not empty.** `"112 [VERIFY]"` (a literal paste of API §2.7's own wording), `"TBD"` and a zero-width space all start the server. EMERGENCY would then read "…If you're already in India, call 112 [VERIFY]." PlanEvent.v1's no-bracket pattern refuses that text, but nothing checks events at run time, so the patient would see it. "TBD" and the invisible character pass both checks. This is the single most safety-critical sentence | P03: those three values are accepted (null, empty, spaces, tab and NBSP are refused) · P03b: PlanEvent.v1 refuses `[VERIFY]` but accepts "TBD" and U+200B | mj-tech-lead. Require a dialable shape at start-up (e.g. `^[0-9][0-9 -]{1,14}[0-9]$`, plus the synthetic `000-TEST`), with no brackets and no invisible characters, and test it. Now (it is T-038's H-3 deliverable) |
| J-4 | Minor (contract) | `api.ts:220–246` (daily key = hash of the client's cookie, or of a fresh token); API §2.4, §2.7 | **The anonymous daily limit ("3 per device per day", PRD-2 §11.2) doesn't bind a client that drops the cookie.** Each cookieless P1 gets a new device and a new counter. The code follows the contract as written, and T-038 declared this under "Risks". The bot-check provider isn't chosen, so today the only backstop is the cap, which J-1 shows is soft | P13: five cookieless P1s → `200×5`; with the cookie the 4th is 429 | CEO, then the API owner (v1.2): add a server-side key for anonymous limits (e.g. a keyed hash of the client network, or the "salted device hash" §2.4 already mentions). Before the planner is publicly reachable (G1) |
| J-5 | Nit | `api.ts:241–246` vs `:257–260`; `:360–366` | **Daily-plan accounting.** (a) Two simultaneous requests with the same key, body and cookie re-attach to one run, but both have already used up a daily plan. (b) A run that fails on our side (stream `error`, `retryable: true`) uses up a plan, so the 4th "Try again" of the day gets a 429. T-038 already made a 503 not count (`api.ts:244`), and the same reasoning applies here | P08g: base plan + duplicate pair = 2 plans, the 3rd is 429 · P17: `INTERNAL_ERROR×3`, then 429 | mj-tech-lead: look up the key before `take()`, inside the claim, and refund on `created:false` and on `failRun` |
| J-6 | Nit | `api.ts:167–182` (`reattach`, `:180`); API §2.5, §5 | A FAILED run's key keeps answering `error` INTERNAL_ERROR `retryable:true` for 24 h, from the buffer and rebuilt. "Try again" only works with a new Idempotency-Key, and neither the contract nor WP-17's list says so | P08f | API owner: one line in §2.5 / §5 ("a retry after `error` uses a new key"), or release the key when a run fails |
| J-7 | Nit | `src/server/api/events.ts:31–34`; T-038 decision 4; `pipeline.ts:243–244` | The claim "a hold-list country has none [no hub]: its run shows the notice without a progress label" is true for E19 (AF/AF) but not for holds by nationality. E59 (residence KE, nationality SD) and E61 (AE/IR) get a hub from their residence, so the run sends `checking_hospitals` with done text **"Checked verified hospitals in Mumbai"**, then HOLD_COUNTRY, though no hospital was checked. A UI that marks shown steps done at the end would display a false claim | P04 notes (E59, E61); every event is still valid and in order | mj-tech-lead: send `checking_hospitals` at `retrieving`, or correct the comment and the report and tell WP-17 never to show a done text after a notice |
| J-8 | Nit | `app/docs/configuration.md:24`; `limits.ts:37` | Both say the flag store is read "at the start of every run and before every model call". The code reads it only before each model call (decision 3, which I accept for P1) | P14: reads = calls (+1 when on) | mj-tech-lead: align the wording |
| J-9 | Nit | `pipeline.ts:315`; `traces.ts:73` | `ai_traces.validation.attempts[].transport_error` stores the transport's message verbatim. Today that is "replay: no recorded compose response left for attempt 1"; with WP-13 it becomes provider error text | P10 note | mj-tech-lead with WP-13: store a code (TIMEOUT, PROVIDER_ERROR, MALFORMED) plus a bounded message with no payload |
| J-10 | Nit (part 2, counsel) | `traces.ts:66`; `memory-store.ts:64`; API P13 | `retrieved_ids` names the procedure through record IDs (`trt_ORTHO_TKR_UNI`, `prot_hosp_ccu_T01_ORTHO_TKR_UNI`, …). P13's "metrics only" erasure (DM-17, already a counsel question) doesn't say whether `retrieved_ids` go, and the store's erased-row rule doesn't cover them | P10 note | WP-16 part 2 (P13) and the DM-17 counsel question: list `retrieved_ids` as dropped on erasure |
| J-11 | Nit (v1.5) | `views.ts:49`; decision 8 | A session with no version (a P1 cancelled before version 1) shows `chat.disabled_reason` READ_ONLY with `read_only` false | P09b note | API v1.5: add a `NO_VERSION` reason (the enum is closed today, so READ_ONLY is a fair stopgap) |

## Probes (18, my own; scripts and outputs in `/private/tmp/claude-501/s/959422295605/scratchpad/T-039/`)

- **Setup:**
  - All probes call `api.handle(new Request(…))` directly against a50525a. No port is bound, no network is used, and the data is synthetic.
  - The worktree's harness builds the API: in-memory store, WP-10 replay transport, fixture retrieval.
  - **Every check is mine:** a strict SSE frame parser; my own §2.8 COMPOSE order rules; catalogue texts parsed from the frozen `notice-templates.md`; each event compared with the stored version's client projection.
- **Two schema oracles:**
  - The WP-02 checker, over the frozen copies.
  - T-035's independent stdlib validator (`qa_validator_t035.py`, copied unchanged), which re-checked everything I captured: **1,902 events against PlanEvent.v1, 374 views against PlanView.v1 and 182 P4 bodies against §3's shape, 0 failures** (`check_py.py`, `out/check_py.out`).
- **Results:** **215 checks, 209 pass, 6 fail.** All 6 failures are findings: P08g (J-5), P09d (J-1), P12 (J-2), P13 (J-4), P17 (J-5) and P18 (J-1).

| # | What (brief item) | Result |
|---|---|---|
| P01 | Stream order §2.8, every event and view vs the schemas: E01 through P1, then P2, P3, P4 | PASS 16/16. Headers (§2.1, §2.8, §2.4 cookie attributes); exact framing; 4 progress → 3 option → 3 warning → done; equals `PlanEvent.E01-create-stream.json` after timestamps (my own comparison); `option` events = the P2 projection of the same options; P2 = P3; P4 shape |
| P02 | Kill switch: no model call; no promise in TURN scope | PASS 21/21. (a) Switch on: 0 calls; `ntc_kill_switch.v2` PLAN scope, text = my catalogue render; version COORDINATOR_FALLBACK / PENDING_COORDINATOR (a queue record backs the promise); trace kill_switch, 0 attempts. (b) Switched on after attempt 1 failed validation: the flag is re-read, no 2nd call, trace has 1 attempt and KILL_SWITCH. (c) Switch on + hold country: HOLD_COUNTRY only (screens first). (d) Both `_turn` texts carry no promise or slot; the app maps TURN to them; PlanEvent.v1 refuses a TURN KILL_SWITCH carrying the PLAN promise. P1 never emits TURN |
| P03 | Emergency screen (no model call, the notice, never an error) and H-3 | PASS 11/11 + 3 notes (J-3). H-3 refuses null, empty, spaces, tab/newline and NBSP with an `ApiStartupError` that names the setting, not the value; the local adapter fails closed before any listener exists. **P1 has no free text:** a walk of PlanRequest.v1 finds no unconstrained string. An emergency phrase in an unknown field gets a 400 with the path only, nothing echoed, no retrieval, no session. EMERGENCY renders the catalogue text with 000-TEST and no hotline. The emergency *screen* itself is P5 (part 2), so it can't be probed through part 1. P03b: PlanEvent.v1 refuses `112 [VERIFY]`, accepts `TBD` and U+200B |
| P04 | Hold-list country (D19, residence or nationality) | PASS 40/40 over E19, E59, E60, E61, E62: HOLD_COUNTRY, NOTICE_ONLY, NOT_REQUIRED, `model_called` false; country config only (no candidate retrieval), 0 calls; one trace with 0 attempts; P2 valid, read-only, chat off. Notes on E59 and E61 → J-7 |
| P05 | Validator failure ×3 → COORDINATOR_FALLBACK | PASS 13/13. E27 injection ×3: 3 calls (attempts 2 and 3 carry block R); PLAN `ntc_coordinator_fallback.v2` with [REPLY_TIME]; never an error; trace has 3 attempts, VALIDATION_FAILED, `output` null, failures `{attempt, check, code, path}` only; **none of the injected text** (phone, "$2000", canary, claims) in the trace or any event; P2 read-only NOT_EDITABLE_OUTCOME |
| P06 | ProjectionError | PASS 10/10. COORDINATOR_FALLBACK hand-off, 0 calls, `model_called` false; one alert of codes and IDs only; trace PROJECTION_ERROR with 0 attempts; version PENDING_COORDINATOR, mode COORDINATOR; the offending record value is echoed nowhere. Note: with the switch also on, the notice is COORDINATOR_FALLBACK, because the projection is built before the flag read. Both texts are backed by a stored, queued version |
| P07 | Hidden explanation and unresolved questions never reach a view (C-18, C-20) | PASS 18/18. A composition with canary explanations and a canary question carrying a placeholder is accepted. Across events, P2, P3 and P4: no explanation text, no unresolved question. `{{…}}` appears only in `options[].explain.headline_template`, which is the catalogue's `hdl_*` template with the option's hospital ID (code text, RenderedPlan by design). P2's stored list is [] and it has the resolved question only. The explanation is kept, for audit only, in the stored version and `ai_traces.output` |
| P08 | Idempotency replay | 11/12. Mid-run replay re-attaches from seq 1 and goes live to the end (1 call); full replay after the run; after the buffer TTL, one rebuilt `done` with the same seq; another body → 422 even before the bot check; sequential replays don't count against the daily limit. Notes: a cookieless retry is a new plan (keys are scoped to the device); FAILED keys → J-6. **FAIL g** → J-5 |
| P09 | Resume after a dropped stream (P15) and cancel (P16) | 14/15. A dropped connection doesn't cancel; Last-Event-ID 3 → seq 4…done; seen + resumed = the whole run; TTL → 404 RUN_NOT_FOUND; no cookie → 404. Cancel mid-call: 202 `{run_id}`, `done` CANCELLED at once with `model_called` true; no version; the trace is written (cancelled, no output). The in-flight call is not aborted (it completes and is counted). Cancel during the commit: 202, then VERSION_CREATED (see decision 6). Cancel of an ended run: 202 no-op; same key replays. **FAIL d** → J-1 |
| P10 | AI trace contents; H-1 on E184 | PASS 14/14. Columns = `ai_traces` (0008) incl. DM-12/DM-17; no request value outside record IDs; `inputs_hash` = sha256 of the canonical request; `output` = the accepted composition; flags = kill switch, explanation shown, cancelled, outcome, fallback reason, `unplaced_preferred`, `labels_skipped`. Refusal: `{attempt, category}` only, and the explanation is in no trace, version or event. **H-1: `unplaced_preferred = [hosp_ccu_T06]` on E184**, also with the switch on and on a cancelled E184 run; T06 appears in no event (Q17 is v1.5). Notes → J-9, J-10 |
| P11 | No margin figure (C-12) | PASS 3/3. Every `margin_minor` is null across events, version, P2 and trace; no "margin" word in shown text; the store refuses a version with `margin_minor` 5000 (`itinerary_items_margin_null_c12`) |
| P12 | Code fault after a model call | 3/4. Stream `error` INTERNAL_ERROR with no notice and no promise; one alert of codes only. **FAIL: 0 traces** → J-2 |
| P13 | Daily limit with the cookie dropped | 1/2. With the cookie, the 4th plan is 429. **FAIL: cookieless 200×5** → J-4 |
| P14 | Pipeline run controls vs contracts v1.4 | PASS 23/23. Plan and option sets identical with and without `control` on E01, E124 (×3 invalid), E184, E19, E59 and E20 (Wave-4); the kill switch gives COORDINATOR_FALLBACK + KILL_SWITCH + mode COORDINATOR, 0 calls; FLAG-1 is read once before each model call; the trace's label audit = the generator's (null when the generator never ran); E01 stage order = Engine Spec §1 steps 3–10. A cancel during a call → PipelineCancelledError whose trace keeps the call and its tokens, and the late answer is discarded |
| P15 | Every event and view vs the schemas, over the whole eval set | PASS (one aggregate check). All 200 scenarios through P1 (recorded mocks, or reference compositions from the generator's top-ranked picks): **182 runs, 1,795 events, 362 views**, all schema-valid, in §2.8 order, with catalogue texts, equal to the stored versions; 18 `bn` → 422 LANGUAGE_NOT_AVAILABLE. Outcomes: PLAN 137, COORDINATOR_FALLBACK 34, NOTICE_ONLY 8, LOGISTICS_ONLY 2, and 1 stream error. That error is E43, a variant-B fixture planned as variant A, so the data fault maps to INTERNAL_ERROR as §2.6 says |
| P16 | Reads and access (§2.4) | PASS 10/10. Another device, no cookie, unknown or malformed ID → the same 404 body; a tampered cookie opens nothing; P3 `0, 2, 01, abc, 1.0, 9999999999` → 404; P4 `?before` invalid → 400, `?before=2` pages back; part-2 routes → 404; 410 after 30 days |
| P17 | Server-fault runs and the daily limit | **FAIL** → J-5 |
| P18 | The cap under simultaneous P1s | **FAIL** → J-1 |

## Pipeline changes in my area, checked against contracts v1.4

| Change (`pipeline.ts`, 8ffb528) | Contract v1.4 | My check | Status |
|---|---|---|---|
| Optional run controls `onStage`, `killSwitch`, `cancelled` | README §2 flow is unchanged; controls must not alter content | P14: identical plans and option sets on 6 scenarios; WP-08 callers pass no `control` (the existing E01 deep-equal and the 123-scenario sweep still pass in the gate) | **OK** |
| Kill switch read before every compose call → COORDINATOR_FALLBACK with `KILL_SWITCH` (`ntc_kill_switch.v2`, PLAN), mode COORDINATOR | Catalogue v1.4 §1 PLAN template, `[REPLY_TIME]` only where a COORDINATOR_FALLBACK version is stored (PC-5); API §2.10 | P02a, P02b, P14 | **OK** (docs wording J-8) |
| ProjectionError → COORDINATOR_FALLBACK, `fallback_reason` PROJECTION_ERROR, before any call | README §4 (projections validated before every call); API §2.6 | P06 | **OK**. The stored version's `validation` names no failure; the reason is in the trace only (fine while the console reads traces) |
| Label audit (`labels.skipped`, `labels.unplacedPreferred`) in `PipelineTrace` → `ai_traces.flags` | README §6.1 "records the hospital as unplaced (audit `unplacedPreferred`, the run's trace)": **true now** (H-1 closed) | P10, P14 | **OK**. Q17's user line stays a gate before WP-17 (v1.5) |
| `retrieved_ids`, `composition` in the trace | README §2 "→ persist + ai_traces"; §5 "every attempt goes to `ai_traces.validation`" | P10, P05 | **OK**, except a code fault after a call (J-2) |
| `PipelineCancelledError` with the trace so far; checkpoints at each stage and around each call | API P16 | P09b, P14 | **OK** (no abort of the in-flight call: J-1, T-038 open question 4) |
| `planHub()` extracted from the generator | README §6.1 / D18 unchanged | P14 equality; generator tests | **OK** (J-7 is about where it is used) |

## T-038's decisions 1–8 (with 9–10 in brief)

| # | Decision | My view |
|---|---|---|
| 1 | Freeze the API schemas into `app/contracts/api-v1.1` with a manifest and a 10th gate step | **Agree.** Same pattern as `contracts/v1.4` and `evals/v1.3`. I confirmed the copy equals `Sprint-2/api`, and drift now fails the gate. Tests never read outside `app/` |
| 2 | The pipeline handles a ProjectionError as COORDINATOR_FALLBACK (PROJECTION_ERROR); the API raises the alert | **Agree.** This is the §2.6 row. P06 shows 0 calls, a queued version that keeps the visa block, an alert of codes only and no value echoed. Better than a 500: the patient's answers reach a coordinator |
| 3 | Kill switch checked before every compose call (after screens, retrieval, generator); no separate start-of-run read on P1 | **Agree for P1.** A start-of-run read would give the same outcome (no call either way), and the later read lets the fallback version keep the visa block. P02b proves the re-read before attempt 2. Fix the docs wording (J-8). For P5/P7 (part 2), keep the order explicit: screens, then the flag, then the tool loop |
| 4 | Hub known at screening; `checking_hospitals` only when `[HUB_CITY]` can be filled, "so a hold-list run shows only its notice" | **Partly disagree.** The mechanism is fine and matches §5.1 (screening → `checking_hospitals`). But the claim is wrong for holds by nationality: E59 and E61 send "Checked verified hospitals in Mumbai" before HOLD_COUNTRY, with no hospital checked (J-7) |
| 5 | Version 1, its trace and the run's end in one `commitCompose`; every event built before it | **Agree.** This is the right reading of §2.8 "nothing shown is ever taken back". Across P05, P09 and P15, every `option` and `warning` matches a stored version, and T-038's store-failure test shows no promise when the commit fails |
| 6 | Cancel: `done` CANCELLED at once; the pipeline stops at its next checkpoint; trace when the held call returns; a cancel after the commit is too late (VERSION_CREATED); P16 body `{run_id}` | **Agree, with two additions.** (a) The "too late" window also covers a cancel that arrives *during* the commit (P09c: 202, then VERSION_CREATED). The contract and WP-17 should say that a 202 doesn't guarantee CANCELLED and that the UI must accept `done` VERSION_CREATED after "Stop". (b) "The next checkpoint" never comes if the call hangs, and the generation slot is never released (J-1) |
| 7 | Origin check on every write, including a cookieless P1 | **Agree.** Stricter than §2.4, harmless for a browser-only planner, and it also closes cross-site cookieless P1s |
| 8 | Malformed key → 400 IDEMPOTENCY_KEY_REQUIRED; unknown or part-2 routes → 404 PLAN_NOT_FOUND; a session with no version shows chat disabled READ_ONLY; the C8 `text_version_hash` hashes the version ID | **Agree** with all four as interim calls. The 404 keeps §2.4's "never reveal" (P16: identical bodies). READ_ONLY with `read_only` false is odd, so add `NO_VERSION` in v1.5 (J-11). The C8 hash must become a hash of the *text* when WP-20 brings the C8 text registry, because that hash is the consent proof |
| 9 | Trace flags; `cost_minor` null offline; a cancelled trace has no effort or prompt version | **Agree**, plus J-2, J-9 and J-10 |
| 10 | D-3 (seed IDs in an S01 scope), H-7 (D-2 rule accepts `ops/DECISIONS.md#<ID>`) | Outside my area. I didn't probe these beyond the gate (synthetic-data step: 0 violations) |

**T-038's open questions:**
- **Q1** (H-6 README half → v1.5): agree, it's on my v1.5 list.
- **Q2** (`PlanVersionList.v1`): agree. It's an API schema, so the API owner adds it with H-2.
- **Q3** (screen notices that promise contact, backed only by a NOT_REQUIRED version): agree. This stays the §12 go-live gate: those plans remain internal until the enquiry route exists.
- **Q4** (no abort) and **Q5** (no `planner.run.budget_s`): agree they belong with WP-13. With J-1 they become a **hard gate before the first live call**, not a nice-to-have.

## What I checked and found right
- **G-11 and C-18 on every path.**
  - Notice, progress and chip texts equal my own catalogue render, including `[STALE_PERIOD]` and `[REPLY_TIME]`.
  - Options are the stored client projection, and no model text is shown except resolved questions in P2/P3.
- **The §2.6 exception map:**
  - LanguageNotAvailableError → 422, before any retrieval or call;
  - schema faults → 400 with paths only;
  - ProjectionError → hand-off;
  - RenderError, RequestScreenError and GeneratorInputError → stream `error` INTERNAL_ERROR with an alert of codes only.
  - No stack trace reaches a client.
- **Errors never echo a submitted value.** I checked this with a passport-number field and with emergency text.
- **Access, expiry and P15 buffers:**
  - access is bound to the device by HMAC, and a tampered cookie opens nothing;
  - 410 at 30 days;
  - P15's buffer TTL is 600 s.
- **Store, freeze and seq:**
  - the store enforces the WP-11 CHECKs, including C-12;
  - records are deep-copied in and out;
  - runs end once, and nothing is emitted after the terminal event.

## Limits
- **Replay only.** Live-transport timing, provider errors and SSE behind a hosting proxy are not testable here (WP-13, WP-27).
- **No type-checker and no Postgres** (C-36, C-37). The in-memory store mirrors the CHECKs by hand.
- **Emergency screen.** P1 can't reach EMERGENCY, so the emergency *screen* (P5, H-2) waits for part 2.
- **J-1(b) on the live path** is shown with a never-resolving fake call. Whether WP-13's transport times out on its own is unknown until then.

## Standing rule and git
- **What I wrote:**
  - this review file;
  - my scripts and outputs in `/private/tmp/claude-501/s/959422295605/scratchpad/T-039/` (including a `__pycache__` from Python);
  - TMPDIR `scratchpad/tmp-T-039` (the gate's eval report);
  - the detached worktree and its git metadata under `app/.git/worktrees/`. I removed it at the end.
- **What I didn't do:**
  - commit or merge;
  - write `.git/config` or `.git/hooks/`;
  - touch `app/.worktrees/T-037/` or `T-038/`;
  - use any package, the network, a port, `allowed_domains` or the sandbox bypass.
- **What I read outside MedJourney:** only the session scratchpad. That includes T-035's folder, whose validator I copied.
- **One refusal:** a `diff <(…)` with process substitution was refused (`/dev/fd/11: Operation not permitted`). I didn't retry it another way, and I checked the H-6 line by reading the file instead.

---

```
REPORT T-039: Cross-review of WP-16 part 1 (T-038)
Status: DONE
Summary: Reviewed T-038 at a50525a in a detached worktree (check.sh 10/10, 1,547/1,547 tests re-run). 18 probes of
  my own through the handlers (215 checks: 209 pass, 6 fail = findings), plus an independent re-validation of
  1,902 events, 374 views and 182 P4 bodies (0 failures). Verdict ACCEPT WITH FIXES: 0 Blockers, 0 Majors,
  4 Minors (J-1 generation-slot accounting; J-2 no trace for a paid call that ends in a code fault; J-3 H-3 accepts
  a non-number; J-4 the anonymous daily limit is unenforceable without the cookie, a contract gap), 7 Nits.
  Every safety rule I own holds through the handlers.
Files: ops/reviews/T-038-cross-review.md (new). Probe scripts and outputs: scratchpad/T-039/.
  ops/reports/T-039.md was not written: this run's hard rule allows writing the review only; this block is the report.
Acceptance criteria: review written with verdict, probes, results and findings — met. Probe scripts and outputs kept
  in scratchpad/T-039/ — met (lib.mjs, probes_a.mjs, probes_b.mjs, probe_17.mjs, probe_18.mjs,
  p03b_emergency_shape.mjs, check_py.py; out/*.out, out/*.json, out/captured.jsonl).
Decisions I made: J-4 rated Minor (contract, routed to the CEO) though T-038 declared it; J-1(b) and J-9 gated on
  WP-13 rather than this merge; J-10 routed to part 2 P13 and the DM-17 counsel question.
Open questions: (1) CEO: J-4, which server-side key for anonymous daily limits (recommend a keyed hash of the client
  network plus the cookie, in API v1.2). (2) CEO: should J-1's run budget and abort be a named gate on WP-13's
  first live call? (recommend yes).
Risks and caveats: replay transport only; no type-checker or Postgres; the emergency screen (P5) is part 2.
Verification done: gate and tests re-run; frozen copy diffed against Sprint-2/api; two schema oracles; my own SSE,
  order and catalogue checks; every finding reproduced by a probe (out/probes_b.out, probe_17.out, probe_18.out).
Suggested next tasks: T-038 fix pass (J-1a, J-2, J-3; Nits J-5 to J-8); T-040 QA gate; my contracts v1.5 list
  gains J-11's NO_VERSION reason (API-side) and keeps Q17 as the gate before WP-17.
```
