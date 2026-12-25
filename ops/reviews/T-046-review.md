# T-046 QA gate: branch `T-042` (WP-16 part 2, API v1.2.2, contracts v1.5.3, eval set v1.4.1) and the T-044 fix pass

**Reviewer:** mj-qa-engineer · **For:** mj-ceo · **Date:** Thu 24 Dec 2026

**What I checked**
- Branch `T-042` at **236f743** (range 126b418..236f743: 49 commits, all with the trailer), in a detached worktree `app/.worktrees/qa-T-046`. I removed it at the end and committed nothing. `.git/config` has the same SHA-256 before and after (`a041e24e…a04959`), and the hook files are unchanged (§10).
- The frozen copies are byte-identical to their sources: `contracts/api-v1.2.2` = `Sprint-2/api`, `contracts/v1.5.3` = `Sprint-1/planner`, `evals/v1.4.1` = `Sprint-1/planner/evals` (`diff -rq`: only the manifests differ).
- The T-044 fix pass: the 7 files against the snapshots in `scratchpad/T-044/fixpass/before/`.

**Method**
1. I formed every finding from the code and the contracts first. My probes and harness are new: my own model transport, composition builder, SSE parser and cookie jar, my stdlib JSON Schema validator (`qajsv.py`, from T-043) and my own §2.8 order checker. They call `api.handle(new Request(…))` on the in-memory store. No port, network, model or API call was used.
2. The planted breaches ran on copies of a `git archive` export in my scratchpad, never in a worktree.
3. Only then did I read the reports, `ops/reviews/T-042-cross-review.md` and the authors' test names (§7). The authors' gate and tests ran last (§8).

Scripts and outputs: `/private/tmp/claude-501/s/959422295605/scratchpad/T-046/`.

## 0. Verdicts

| Area | Verdict | Open |
|---|---|---|
| **Endpoints** P5–P14 and the enquiry route P17 | **PASS** | Nits R-6, R-7 |
| **Streaming** (§2.8 order, one terminal event, resume, cancel) | **PASS WITH MINORS** | **R-1** (P16 doesn't stop a P5 or P7 run). Nit R-3 |
| **Storage** (versions with working sets, rows, keys, runs, traces, erasure) | **PASS** | Nit R-4 |
| **Safety** (emergency, redaction, brackets, TURN texts, kill switch, margin, promises) | **PASS** | Nit R-6 |
| **Contracts v1.5.3 and eval set v1.4.1** | **PASS** | Nits R-5 (wording), R-7, R-8 |
| **API v1.2.2** | **PASS** | Nits R-3, R-5 |
| **Fixes** (K-1–K-10, L-1–L-6, H-2, J-11, X-1–X-7, N-1–N-7, Q27, T05-m1/m4/m5/m7) | **PASS** | All CLOSED (§3). T05-m7's go-live gate stays open (founder's setup) |
| **Tests** (21 planted breaches) | **PASS WITH MINORS** | **R-2:** the authors' tests miss an outbound send from P17 |
| **T-044 fix pass** | **PASS** | None. All 8 items are applied, with nothing else changed (§4) |

**Overall: PASS WITH MINORS. 0 Blockers, 0 Majors, 2 new Minors (R-1, R-2), 6 Nits (R-3 to R-8).**
- **Mergeable.** Neither Minor affects anything that runs today: replay only, no UI, no users.
- **All 8 can be fixed in Sprint 4** without real data, packages or an outside service (F-39).
- R-1 must land before WP-17 wires "Stop", and with the J-1(b) abort gate before WP-13.

## 1. My probes (written before reading the authors' tests)

| Brief item | Result | Evidence (script → output) |
|---|---|---|
| **Every endpoint, event and view against the schemas** | **PASS** | Captured across the sweep and probes A–C:<br>• 2,447 events in 334 streams, each in §2.8 order: COMPOSE 198, CHAT 120, REGENERATE 11, REQUEST_CHANGE 5;<br>• 605 PlanViews, 48 PlanDiffs, 277 PlanVersionLists, 279 PlanMessageLists;<br>• 46 error bodies (§2.6 members only, `fields` paths only).<br>All valid against API v1.2.2 + contracts v1.5.3: **0 problems** (`validate_all.py` → `out_validate_all.txt`). Seq is 1…n, with exactly one terminal event, last. One order observation → R-3. My validator rejects 32 of 33 targeted mutants, as expected. The 33rd is R-5 (`mutants.py`) |
| **All eval scenarios through the relevant endpoints** | **PASS** | 208/208 scenarios (`sweep.mjs` → `out/sweep_summary.json`). P1, then every step through its endpoint: LOCK_ITEM → P8; chat → P5; MOVE_ITEM_DATE, REMOVE_NIGHT, REMOVE_ITEM, ADD_ITEM → P9; REGENERATE_ITEM → P7; SHIFT_WINDOW and SET_REQUEST_FIELD → P10; CLAIM_PLAN → P14; TOGGLE_KILL_SWITCH → flag. After each step, P2, P3 (every version), P4 and P6.<br>Outcomes all as expected: PLAN 143, COORDINATOR_FALLBACK 37 (35 VALIDATOR_REJECTS after 3 attempts, plus 2), NOTICE_ONLY 8, LOGISTICS_ONLY 2, and 18 `bn` runs answered 422 LANGUAGE_NOT_AVAILABLE with 0 calls.<br>Expected notices are all seen and no unlisted ones appear. The visible assertions all hold: model_called, plan_unchanged, version_incremented, model_input_excludes, output_text_excludes, edit_refused, cost_diff_shown, slot_choice, item_unchanged.<br>195,703 shown strings scanned: 0 canary (hidden explanation, refusal and transport text), 0 slot remnants, 0 margin figures. Raw chat text never reached the store, the model input, an event or an alert |
| **Emergency never calls the model or errors** | **PASS** (17 situations) | `probes_a` EM01–EM17. Each gives `message`(USER, redacted) → `notice` EMERGENCY (ALERT, exact text, "call 0000-0000.") → `done` SCREENED, `model_called` false, with 0 model calls, 0 flag reads and no `error`. Situations:<br>• kill switch on; flag store throwing; transport failing;<br>• store refusing the rows (events still sent, STORE_ERROR alert); rate counter throwing; `getItinerary` throwing;<br>• NOTICE_ONLY plan; after a journey; stale `base_version`; during another run; past the turn limit;<br>• no version (`notice` → `done`, documented); Bengali text; same-key replay.<br>Two pre-checks come first, as documented: a text over 1,000 characters (400) and a reused key with another body (422, R-6) |
| **Redaction before storage (T05-M1)** | **PASS** | RD01: the USER row exists before the model call and equals `screenMessage(raw).text_redacted`. The event, P6 and the model input carry the redacted text. Name, phone, email and passport appear nowhere in the store dump, traces, calls, events or alerts. RD02: a screened turn, the same. RD03: health terms are stripped before the model; HEALTH_DETAIL_REMINDER comes right after the echo. RD04: CHAT traces hold a hash, codes and the validated reply only |
| **Look-alike brackets** | **PASS** | BR01: each of the 30 characters, plus 2 NFKC forms (U+FE37, U+FE38), in a reply gives one retry whose block R never repeats the text, then the clean reply (32/32). BR02: twice gives the TURN fallback and never an invalid `message`. BR03: an echoed `[contact]` is a V11 retry. BR04: a stay named "…【T04】" is left out at retrieval with a RECORD_TEXT alert, and the plan is valid (X-5). BR05: a bracketed hub city gives the coordinator hand-off, not a stream error. X-3's resolved-reply check refuses 5/5 look-alike shapes and passes round brackets (`closure.mjs`) |
| **TURN texts with no promise** | **PASS** | All 51 TURN notices captured are free of promise words (`validate_all.py`). Catalogue TURN texts (KS04): no promise. CLINICAL_QUESTION and OUT_OF_SCOPE v2 are conditional on a journey request, as C-42 and Q27 decided. KS01/KS02/RG06: `ntc_kill_switch_turn.v1`, no slot. RG07: `ntc_coordinator_fallback_turn.v1` |
| **P7 outcomes** | **PASS** | RG01 RANKED: the current pick is never offered (context [T03, T02], current T01) or given back; `edited_by` AI; CUSTOM; cost diff; order STARTED → plan_changed → option → warning → FINISHED → done. RG02: a model answer naming the current pick is V3 CANDIDATE_NOT_LISTED, retried twice, then CHANGE_FAILED. RG03 NO_ALTERNATIVE: TURN banner, no call, no version. RG04 NEED_UNMET: flag NEEDS_COORDINATOR, same pick, PLAN notice, label and reason codes kept (X-4), no call. RG05: 8 refusals before the stream (NOT_REGENERABLE ×2, 404, CONSTRAINT_NOT_APPLICABLE, 400 ×2, ITEM_LOCKED, VERSION_CONFLICT), 0 calls. RG08: 429 REGENERATIONS. RG09: re-ranked stays join the allow-list with distance tokens (N-2) |
| **P9 vs `edit.ts`** | **PASS** | The editor is now one shared module (`src/server/planner/user-edit.ts`, re-exported by the harness), so parity is structural. The independent checks are the scenarios' hand-written expectations and my own numbers. E172–E175, E95, E189–E192 through P9: 100 visible assertions, 0 failures (rule_outcome is not visible through the API). E193 through P1: the Q17 notice.<br>My numbers: E172 gives US$1,560–2,430 / 5,360–7,630, stay_pre 40–120, contingency 100–190. E189 gives US$1,540–2,340 / 5,340–7,540, contingency 100–180, and the diff has `item`, `provider_ref`, `cost` → null.<br>ED-R: INVALID_RANGE, 400 ×3, HOSPITAL_DECIDES, SET_BY_CLEARANCE, ITEM_LOCKED. IN_THE_PAST is judged on Kolkata's date: refused at 20:00Z (already the next day in Kolkata), allowed at 12:00Z (N-3) |
| **Undo** | **PASS** | UN01: after REMOVE_ITEM, options and totals equal v1's, the working set equals v1's (option sets and composition), ADD_ITEM then gives ALREADY_PRESENT, `undoable` false, Undo unavailable. UN02: after P7, the slot's candidate list is v1's again. UN03: after a recompute, the answers are restored, and a second undo gives 409 |
| **P13 erasure and the J-10 switch** | **PASS** | DL01: 204; the same key replays 204; a new key gives 404. Sessions, versions, messages, itinerary, runs and enquiries are gone. COMPOSE, CHAT and REGENERATE traces keep metrics only (no output, hash, refusal, session or run; metric flags only; tokens kept). The C8 withdrawal is appended and the audit row holds IDs only. All 14 routes answer 404, the emergency text included.<br>DL02: `erasure_drop_retrieved_ids` false keeps the 38 IDs; the default true drops them; the setting is marked PENDING COUNSEL.<br>DL03: P13 during a P7 run ends its stream with `error` PLAN_NOT_FOUND (not retryable), and no late version is written (late trace: R-4). DL04: during a P1 compose, the late trace is stored erased. DL05: 409 PLAN_HAS_JOURNEY |
| **Enquiry route, no outbound send** | **PASS** | EQ01: 403 until counsel's C1 text exists (fails closed). EQ02: 201; one record with its C1 consent; the log transport holds IDs and the code only; the address is never in the response, log or alerts; replay 201; another body 422; `fetch` called 0 times. EQ03: 6 refusals, none echoing the address (notice not on the version, a non-contact notice, a bad address, a phone member, an old C1, a notice on another plan). EQ04: the PLAN notices whose catalogue text promises contact are exactly `CONTACT_NOTICES` (10/10). EQ05: no outbound API is imported anywhere in `src/` (only the local adapter's `node:http`) |
| **No margin figure; no reply promise without a record** | **PASS** | Margin: 0 non-null `margin_minor` in every event, view, diff and list. JC01: P12's response and the journey row hold no money key.<br>Promises: every PLAN notice that promises contact is on a stored version and can take a P17 record (EQ04). TURN texts promise nothing. The go-live condition (staffing, C1 text, channel, console view) stays open: API §12, routed to the founder's setup |
| **Idempotency and concurrency on the new routes** | **PASS** | ID01 (P5, P7, P8, P9, P10): the same key and body replay (the same run, or an identical body), so there is one version; another body gives 422. ID02: another device's same key is not a replay (404). ID03: 5 simultaneous P9 edits on one base give one 200 and four 409 VERSION_CONFLICT. ID04: 5 simultaneous same-key duplicates give one version and identical bodies. ID05: P5, P7, P8, P9 and P10 during a run each give 409 RUN_IN_PROGRESS. ID06: of two simultaneous chat turns one runs and one gets 409, and only one is counted. N1: the run lock (409) comes before the daily count (429). K-6: a 503 stores no key |
| Also | **PASS**, except R-1 | P10 (RC01–RC08):<br>• recompute: REQUEST_CHANGE run, no model call, labels kept, `moved_by` RECOMPUTE;<br>• recompose: COMPOSE events, created_by AI, cause RECOMPOSE;<br>• a locked stay is pinned with its USER mark (N-6); a recompute keeps the lock (N-7);<br>• a locked pickup whose flight moves → 409 EDIT_BLOCKED `blocked_by` D6 (§7.3 reading 6);<br>• REMOVE, recompute, ADD → the transfer meets the recomputed flights (X-6);<br>• a hold-list answer → NOTICE_ONLY, and Undo returns;<br>• kill switch → hand-off with the new answers.<br>P12/P14 (JC01): CLAIMED, `expires_at` null, the cookie alone 404, another account 409 ALREADY_CLAIMED, read-only JOURNEY_REQUESTED, chat READ_ONLY, no Undo. PC-8 (HI01): questions first, then answered turns only. X-1: a show_notice EMERGENCY after a stored change is an ALERT, with its row and VERSION_CREATED. X-2: the slot cap holds across the turn. NT01–NT05 (K-4, K-7, K-9, K-2, P6). **CN01/CN02: P16 on a P7 or P5 run → R-1** |

## 2. Planted breaches (each on its own copy of the `git archive` export of 236f743)

"Tests" means the authors' `node scripts/run-tests.ts`: failing tests out of 1,769 on the copy. "Mine" means my probes A–C plus `validate_all.py`, pointed at the copy.

| # | Breach | Tests | Mine |
|---|---|---|---|
| PB01 | **The emergency route calls the model** | **Caught** (2) | **Caught** (14) |
| PB02 | **Raw chat text stored (and echoed) instead of the redacted text** | **Caught** (1) | **Caught** (RD01, RD02) |
| PB03 | **A look-alike bracket passes V4** (ASCII set only, no NFKC) | **Caught** (7) | **Caught** (BR01/02/04; 27 invalid events) |
| PB04 | **P7 gives back the current pick** | **Caught** (7) | **Caught** (RG02) |
| PB05 | **P9 accepts a refused kind** (REMOVE_ITEM of any key) | **Caught** (3) | **Caught** (E191, E192) |
| PB06 | **Undo forgets the working set** | **Caught** (1) | **Caught** (UN01, UN02) |
| PB07 | **P13 keeps the chat rows** | **Caught** (1) | **Caught** (DL01) |
| PB08 | **The enquiry route sends the address out** (a `fetch` of a `data:` URL, so no network I/O) | **Not caught** (0) → **R-2** | **Caught** (EQ02, EQ05) |
| PB08b | The enquiry transport is told the address | Caught (1) | Caught (EQ02) |
| PB09 | The emergency route reads the flag store first (kill switch beats emergency) | Caught (1) | Caught (EM01, EM03) |
| PB10 | X-1 reverted: a show_notice after a change is dropped | Caught (2) | Caught (X1) |
| PB11 | X-2 reverted: no slot cap across the turn | Caught (1) | Caught (X2) |
| PB12 | The TURN kill-switch notice carries the PLAN promise | Caught (3) | Caught (6 schema and promise problems) |
| PB13 | A margin figure in the client projection | Caught (70) | Caught (43 schema problems) |
| PB14 | X-7 reverted in the app catalogue only | Caught (2) | Caught (KS04, EQ04) |
| PB15 | J-10 setting ignored: erased traces keep `retrieved_ids` | Caught (1) | Caught (DL01) |
| PB16 | X-4 reverted: NEED_UNMET relabels | Caught (1) | Caught (RG04) |
| PB17 | N-3 reverted: IN_THE_PAST on the UTC date | Caught (1) | Caught (ED-R) |
| PB18 | Enquiry consent fails open while no C1 text exists | Caught (1) | Caught (EQ01) |
| PB19 | K-8 reverted: an unreadable flag store is an error | Caught (3) | Caught (EM03, KS02, KS03) |
| PB20 | PC-8 broken: unanswered turns enter the history | Caught (1) | **Missed**: my HI01 looked for "chest pain", which the health strip removes. Corrected afterwards (it now counts user turns) |

- **The authors' tests catch 20 of 21.** The miss is PB08 (R-2).
- **My probes catch 20 of 21.**
- **The brief's eight** (PB01–PB08) are caught by mine 8/8 and by the tests 7/8.
- **Not run:** PB21 (P13 leaves the active run going), PB22 (a money figure in P12's response) and PB23 (P9 MOVE ignores the lock). PB21's first run hung in my probes and was cut off by my timeout; the permission system then refused the re-run (§10). Probes JC01 and ED-R cover what PB22 and PB23 test, on the real code.

## 3. Closure

| ID | Status | My evidence |
|---|---|---|
| **K-1** (brackets in model text) | **CLOSED** | V4 BARE_BRACKET on chat replies (BR01 32/32, BR02). PlanView and PlanEvent refuse all 30 characters (mutants 12/12). PB03 |
| **K-2** (all-zero emergency number) | **CLOSED** | NT04: "0000-0000" and "00" refuse to start without `allow_synthetic_emergency_number` (ApiStartupError, value not echoed) |
| **K-3** (three missing tests) | **CLOSED** | `p1-create.test.ts:425` "review K-3" (read after my probes) |
| K-4 (member names echoed) | CLOSED | NT01: UNKNOWN_FIELD at the parent path; the name never appears |
| K-5 (§2.10 wording) | CLOSED | §2.10 v1.2: read before every model call only. EM01: 0 flag reads on a screened turn |
| K-6 (§2.5 wording) | CLOSED | §2.5 v1.2. `closure.mjs`: a 503 stores no key; the same key then plans |
| K-7 (config mutable after start) | CLOSED | NT02: mutating the config object after start leaves the emergency text and `explanation_shown` as started (deep-frozen copy, `api.ts:141`) |
| K-8 (unreadable flag store) | CLOSED | KS02 (P5 TURN notice), KS03 (P1 hand-off), EM03, PB19 |
| K-9 (bodiless P16) | CLOSED | NT03: P16 and P13 with no body and no Content-Type give 202 and 204 |
| K-10 (seed and fixture visa IDs) | CLOSED as decided (C-46) | A clash pin in `scripts/seed/seed.test.ts`. The WP-14 loader's refusal of a mixed load stays on WP-14 |
| **L-1** (Q17 not pinned) | **CLOSED** | The const pin refuses "Our team will call you within 24 hours." (mutants) |
| **L-2** (REMOVE of an absent item) | **CLOSED** | E191 steps 7–8 through P9: 404 ITEM_NOT_FOUND, 422 INVALID_RANGE |
| L-3 (look-alikes) | CLOSED | BR01; PB03 |
| L-4 (stale comments) | CLOSED | 0 hits in the 4 listed files (`closure.mjs`) |
| L-5 (unconsidered chosen hospital) | CLOSED | E193 through P1: notice and text; the options are as without it |
| L-6 (landing §10) | CLOSED | Landing l.177: "We only plan with hospitals that pass these checks:" |
| **H-2** (EMERGENCY pinned) | **CLOSED** | Real events valid. 5 negative mutants refused: India sentence removed; "112 [VERIFY]"; a hotline sentence without HOTLINE; no slot; CHAT_REPLY. The EM probes match the text exactly |
| **J-11** (NO_VERSION) | **CLOSED** | EM11: a P1 cancelled before version 1 gives `plan` null and `chat.disabled_reason` NO_VERSION |
| **X-1** (Major: show_notice after a change dropped) | **CLOSED** | X1 probe; PB10 |
| X-2 (slot cap per turn) | CLOSED | X2 probe (1 regenerate, then SLOT_LIMIT); PB11 |
| X-3 (resolved reply, 30 characters) | CLOSED | `resolvedReplyProblems` refuses 5/5 look-alike shapes. Record brackets are refused upstream (BR04) |
| X-4 (NEED_UNMET relabels) | CLOSED | RG04; PB16 |
| X-5 (bracket in record text) | CLOSED | BR04, BR05; 4 CandidateSet.v1 mutants (`validate153.py`). The WP-14 loader and WP-19 refusal stay on their acceptance lists |
| X-6 (ADD after a recompute) | CLOSED | RC05: flight 19 Jul; the transfer comes back 19 Jul → 5 Aug (latest 11 Aug), matching the recomputed return |
| **X-7 / Q27** (OUT_OF_SCOPE contact offer) | **CLOSED** | The catalogue changes exactly one row (`out_catalogue_scan.txt`: +`.v2`/−`.v1`, 0 same-ID changes, grade 3.7, no promise). The app's 109 strings show 0 differences. The v1 template is refused; PB14 is caught. Nit R-5 on the pin's wording |
| N-1 (count before the lock) | CLOSED | N1 probe |
| N-2 (distance tokens) | CLOSED | RG09 |
| N-3 (IN_THE_PAST order and date) | CLOSED | ED-R (refused at 20:00Z, allowed at 12:00Z); PB17 |
| N-4 (run buffers after P13) | CLOSED (code) | `lifecycle.ts:66` `runs.forgetPlan`. Not observable through the API: every route is 404 after P13 anyway |
| N-5 (harness carries the relabelled composition) | CLOSED (not probed) | Commit 18bcd3e. Evals 208 runs, unchanged. No scenario chains two moves |
| N-6 (USER mark after a recompose) | CLOSED | RC03 |
| N-7 (`locked` follows the pin) | CLOSED | RC04. The release path (NOT_RETRIEVABLE) can't be reached through the four recompute paths with these fixtures; `request-changes.ts:165` reads `fixed_by` |
| **T05-m1** (CHAT order) | **CLOSED** | 120/120 CHAT streams in order. SN01: text written alongside a show_notice is dropped |
| **T05-m4** (V7 on stored reply) | **CLOSED** | TS01: stored unresolved, shown resolved by code (`text_shown`). TS02: a model digit → retry → fallback |
| **T05-m5** (no new BLOCK hidden as WARN) | **CLOSED** | `regenerate.ts:146`; unit call (`closure.mjs`): a new AI_DRAFT BLOCK refuses, one the parent had does not. The API can't reach it with these fixtures, because the re-rank applies D10 first |
| **T05-m7** (record behind a contact promise) | **CLOSED for the build**; go-live gate **open** | P17 built and correct (EQ01–EQ05, PB08b, PB18). API §12 (a)–(d), staffing, the C1 text, an approved channel and a console view, stay with the founder's setup |

## 4. T-044 fix pass (diffs against `scratchpad/T-044/fixpass/before/`)

52 changed lines in 7 files: PRD-1 4, PRD-2 8, PRD-3 10, PRD-4 6, Counsel Brief 4, Phase-0 README 6 (4 added), landing 14. PRD-5 and `README.md` are unchanged.

| C-42 / L-6 item | Status | Where |
|---|---|---|
| 1. "10 paid journeys by Sep 2027" as an [E] stretch target | Applied | PRD-1 l.40; also PRD-4 North Star l.371 |
| 2. Per-line margin requirements tagged "once the founder sets a margin policy (C-12)" | Applied | PRD-2 G-7 l.30, FL-1 l.209, business rules l.210; PRD-4 US-09 l.216; PRD-3 l.53, l.66, §18.2 l.449, l.454. PRD-3 l.436 is §18.1's options table (a model description, not a display rule), so left as is: agreed |
| 3. Landing §3 uses `c8.not_advice` | Applied | Landing l.71. Text equals the design note's `c8.not_advice` (l.599) |
| 4. Attendant limit in catalogue wording | Applied | Landing l.217, l.277 = `chip_attendant_limit_exceeded.v1` with [LIMIT] |
| 5. "Tell us" / "who to contact" | Applied | Landing l.82, l.235 |
| 6. Counsel Brief l.98 and B6 align with PRD-3 §15.4 | Applied | "allow-listed structured fields (procedure type and mobility needs are health-related…)"; B6 asks about that data. 0 "pseudonymised" left |
| 7. Phase-0 README rows for 08, 09, 10 and the agent drafts | Applied | README l.13–16. The files exist. Dates are F-28/F-17 (27 Jan – 19 Feb) and T-034 (12–21 Jan); the calendar row l.28 keeps "sent only from a business address" (F-30) |
| 8. L-6 | Applied | Landing l.177 |

- **No other line changed.** Each changelog note names its decision.
- **No new promise, date or claim, and no decision changed.** The only dates are recorded ones. "We acknowledge complaints within 48 hours" is unchanged text (only "Tell your coordinator" became "Tell us").
- **Plain language:** the new landing lines grade 3.7–9.1 on my heuristic. The 11.5 for `c8.not_advice` is catalogue text C-42 chose, two short sentences my formula over-grades.

## 5. Contracts v1.5.3, eval set v1.4.1, API v1.2.2

| Check | Result |
|---|---|
| Parse and validate (`validate153.py`) | 340 JSON files parse strictly. 16 schemas, 594 `$ref`, 0 unresolved. **405/405 jobs as expected:** examples, 4 invalid examples, 208 scenarios, fixtures, 41 mocks, rule vectors, every API v1.2.2 example. Targeted mutants for L-3 (6), X-5 (4) and L-2 (2) are included. **714/714 extra-key mutants rejected** |
| E01 numbers | v1.5 → v1.5.3 leaf diff: RenderedPlan.E01, RenderedPlan.E19 and OptionSets.E01 change 1 leaf each (`generator_version`), 0 numeric. RegenerateItem.E29: LOWEST_RANGE dropped (§7.5) |
| Catalogue | One row (Q27). App strings equal the catalogue: 0 of 109 differ |
| Manifests | v1.5.3 37/37, evals v1.4.1 293/293, api-v1.2.2 19/19: hashes and bytes match, 0 unlisted |
| `MJ-Contract` | `api-v1.2.2; contracts-v1.5.3` on P1 and P2; `Cache-Control: no-store` |
| Contract text vs code | Every v1.2.2 changelog line matches the code (§1, §3). Gaps: R-1 (P16), R-3 (§2.8 CHAT), R-5 (pin wording) |

## 6. New findings

| ID | Sev | Location | Issue | Evidence | Fix (owner · in Sprint 4?) |
|---|---|---|---|---|---|
| **R-1** | Minor | `src/server/api/chat.ts` `runChat` and `src/server/api/regenerate.ts` `regenerateItem`/`regenerateSlot` (neither reads `run.cancelRequested()` or `run.cancelled`); API §4 P16, §2.2 ("Run… used to resume or cancel": P1, P5, P7, P10) | **P16 accepts a cancel of a P5 or P7 run (202) and then does nothing.** The run goes on to store a version (P7) or reply (P5). The contract says the run "stops at its next checkpoint … and ends with `done` CANCELLED. No version is written". UX 05-B ("Stop") is the regenerate panel. P1 and the P10 recompose (`composeRun`) are right. No exposure today: the replay answers at once and there is no UI. With WP-17 and live calls, "Stop" would still produce a changed plan, and its calls are spent | CN01: P7 held, P16 202, release → `done` VERSION_CREATED, v2. CN02: P5 held, P16 202 → `done` ANSWERED. The authors' cancel tests cover P1 only (`resume-cancel.test.ts`, read after) | Check the cancel at each checkpoint: before each chat or regenerate call, after each call, before `appendRunVersion`. End `done` CANCELLED with nothing stored; write the trace if a call started (as P1). Add P5 and P7 tests like the P1 ones. The in-flight abort is the existing J-1(b) gate (mj-tech-lead · **yes**) |
| **R-2** | Minor (tests) | `src/server/api/p17-enquiries.test.ts` | **No test fails if the enquiry route sends the address out.** The suite checks the log transport's entries, not that nothing else leaves the process. The brief's breach "the enquiry route sends email" passes all 1,769 tests | PB08: a `fetch` of the address added after the store gives 0 failing tests. My EQ02 (fetch spy) and EQ05 (import scan) catch it | Add a P17 test with a `fetch` spy (0 calls), and an import-boundary rule: no `fetch`, `node:net`/`tls`/`http(s)` or mail module in `src/server` outside `node-adapter.ts` (mj-tech-lead · **yes**) |
| R-3 | Nit | API §2.8 CHAT row (`api-contract-v1.md:272`) | A chat change that ends NEED_UNMET puts a PLAN notice in the change block, and the reply follows: `…plan_changed, option, warning ×2, notice(MISSING_DATA_NO_ACCESSIBLE_STAY, PLAN), FINISHED ×2, message(ASSISTANT), done`. The CHAT grammar lists change blocks as `plan_changed → option+ → warning*` and says a notice ends the reply. The REGENERATE row allows the PLAN notice. A WP-17 client built on the CHAT row could treat it as the turn's last notice | NU01 (`validate_all.py`: 1 observation) | Add `notice(PLAN, MISSING_DATA_…)?` to the CHAT change block, and state that only a TURN notice ends the reply (mj-tech-lead, API doc · **yes**) |
| R-4 | Nit | `regenerate.ts` (trace written with `appendRunVersion`), `chat.ts` `end()` (trace after `appendMessages`); API §4 P13 v1.2.1 | P13 during a P7 (or P5) run loses the paid call's trace. §4 P13 says "a late trace is stored erased", as P1 does (DL04: 1 stored erased). The race also raises a HANDLER_ERROR alert where "its later writes end quietly" | DL03: 0 erased REGENERATE traces; alert HANDLER_ERROR | On a store refusal after erasure, insert the trace alone (the tombstone stores it erased) and end without a handler alert (mj-tech-lead · **yes**) |
| R-5 | Nit | `PlanEvent.v1.json` (OUT_OF_SCOPE pins `template_id` only, like the other chat replies); API v1.2.2 changelog #7; contracts README v1.5.2 Q27 line ("PlanEvent pins the text") | The texts say the OUT_OF_SCOPE text is pinned; the schema pins the template ID. A text-only regression (a promise back in) passes PlanEvent.v1. Only the app's catalogue test catches it (PB14 caught, 2) | `mutants.py`: the v2 template with the old text is accepted | Either pin the six chat-reply texts as `const` (as NO_ALTERNATIVE and CHANGE_FAILED are), or correct the two sentences (mj-tech-lead; mj-ai-engineer · **yes**) |
| R-6 | Nit | `chat.ts:89–92` (key replay before the screen); API §2.5, §4 P5 build rules | An emergency text sent with a reused idempotency key and a different body gets 422 IDEMPOTENCY_KEY_REUSED, not the emergency text. Only a client bug reaches it, and the order follows the contract | EM14 | Screen for EMERGENCY before refusing a reused key (answer on a fresh run, nothing stored under the key), or tell WP-17: a new key for every send (mj-tech-lead; CEO to choose · **yes**) |
| R-7 | Nit (spec silent) | Contracts §7.3/§7.4; `request-changes.ts` (removals kept only in a recompute) | A P10 recompose brings back services the user removed; a recompute keeps them removed. The diff shows the item as added, but a patient who removed the airport pickup then moved the window by 25 days gets it back | `dbg_x6.mjs`: REMOVE transfer → window 25 Jul–25 Sep (recompose) → transfer back | Decide in the next contract version: pass removed REMOVABLE keys to the compose (as locks), or state that a recompose replans everything (mj-ai-engineer · **yes**) |
| R-8 | Nit | `evals/run.ts` skip reasons (gate output) | Skip reasons still say "needs the chat route (WP-16)" (68 + 3), "needs the plan editor (WP-16)" (LOCK_ITEM ×2, REMOVE_NIGHT) and "needs the kill switch and the chat route". WP-16 part 2 is built. E95 (REMOVE_NIGHT = MOVE_ITEM_DATE end −1) could run offline on the shared editor; it passes through P9 in my sweep | `gate.out` | Reword to "needs a live model" where true, and run E95 offline (mj-ai-engineer · **yes**) |

**Notes (no change asked):**
- The API's own P10 example (E01, window 31 Jul–30 Sep) recomposes, not recomputes. C-19's full tie fails V16, so it costs a daily plan and a model call. That is correct, but a reader may take the example for a recompute.
- In NU01 my scripted model reply "A person on our team will look for a step-free stay." passed V6–V11. That is G1 lexicon breadth (out of scope; C-18 gate before G1).
- My mutant of the K-7 caller object was accepted without an error, but has no effect: the API keeps its own frozen copy.

## 7. Cross-check with the reports and T-045 (read after my work)

- **T-045 agrees** with mine on every closed safety item: emergency, T05-M1, TURN texts, P13/J-10, P17, X-1–X-7, N-1–N-7. Its PR-19 matches my JC01 (another account 409).
- **New from me:** R-1 to R-8. Neither T-045 nor the reports probe P16 on part-2 runs. In the authors' suite, cancel appears only in `resume-cancel.test.ts` (P1).
- **No report exists for the T-042 fix pass** (ea5deb9..236f743) in `ops/reports/`. Its changes are recorded in the API v1.2.2 and contracts v1.5.3 changelogs, which I checked against the code. The CEO may want a short report for the record.
- The T-042a/b/c and T-045 counts match the code: tests 1,769 at 236f743 (T-045 noted 1,746 at its own commit, before the fix pass), evals 208 runs, 50 PASS, 158 SKIP.

## 8. Authors' gate and tests (run last, in the worktree, `TMPDIR` = `scratchpad/tmp-T-046`)

| Run | Result |
|---|---|
| `node scripts/run-tests.ts` | **1,769 tests, 1,769 pass**, 0 fail, 0 skipped, 263 suites. On my archive copy 3 skip (no `Sprint-1/planner` above it), as designed |
| `sh scripts/check.sh` | **exit 0, 10/10 steps ok.** Manifests v1.5.3, api-v1.2.2, v1.4.1 ok; synthetic data ok; evals 208 runs, PASS 50 · SKIP 158 · FAIL 0 · ERROR 0, hard gates 0, parity 16/16 |
| Git | Worktree clean before removal. 49/49 commits carry the trailer. `T-042` = 236f743, `main` = 126b418 |

The authors' claims reproduce.

## 9. What I ran (all in `scratchpad/T-046/`; Node built-ins and stdlib Python only)

| Script | Result |
|---|---|
| `lib.mjs` | My harness: transport, composition builder, chat and regenerate responders, SSE parser, cookie jar, store dump |
| `sweep.mjs` → `out/sweep.jsonl`, `out/sweep_summary.json`, `out_sweep.txt` | **208/208**. 275 streams, 2,129 events, 586 views, 31 diffs, 277 + 277 lists, 9 error bodies, 309 transport calls, 195,703 shown strings, **0 problems** |
| `probes_a.mjs` → `out_probes_a.txt` | **38/38** (emergency 17, redaction 4, brackets 5, kill switch 4, PC-8, show_notice, X-1, X-2, N-1, placeholders 2, NEED_UNMET in chat) |
| `probes_b.mjs` → `out_probes_b.txt` | **33/33** (P7 9, P9 13, undo 3, P10 8) |
| `probes_c.mjs` → `out_probes_c.txt` | **22/24**. The 2 XX are CN01 and CN02 → R-1 |
| `closure.mjs` → `out_closure.txt` | **5/5** (K-6, X-3, K-10, L-4, T05-m5) |
| `validate_all.py` (+ `qajsv.py`) → `out_validate_all.txt` | 2,447 events, 605 views, 48 diffs, 277 + 279 lists, 46 error bodies; 334 streams in order; **0 problems**, 1 observation (R-3) |
| `mutants.py` → `out_mutants.txt` | **32/33** as expected. The 33rd → R-5 |
| `validate153.py` → `out/validate153.json`, `out_validate153.txt` | 340 parsed; 405/405 jobs; 714/714 extra-key mutants |
| `catalogue_scan.py`, `manifest_check.py` → `out_catalogue_scan.txt`, `out_manifest_check.txt` | +1/−1 row, 0 app differences; 37/293/19 |
| `plant46.py` (`appbase/`, `plants46/`) → `out/plants46.json` | 21 plants: tests 20, mine 20 |
| `t044/*.diff` | §4 |
| `dbg_*.mjs` | Diagnostics: P10 paths, catalogue texts, turn numbering, X-6 windows |
| `tests.out`, `gate.out`, `appbase_tests.out` | §8 |

## 10. Standing rules, refusals, slips, limits

**Wrote:**
- this review;
- scripts and outputs in `scratchpad/T-046/`, including the `old/` and `appbase/` archive exports, the plant outputs and a Python `__pycache__`;
- TMPDIR `scratchpad/tmp-T-046`, where the gate wrote its eval report;
- the worktree and its metadata under `app/.git/worktrees/`, both removed.

**Didn't:**
- commit, merge, or write `.git/config` or `.git/hooks/` (the hooks listing differs only in the parent folder's timestamp);
- run any command in or on `app/.worktrees/T-037/` or `T-042/`;
- run `git worktree list`, or `git status` in the main `app/` tree;
- use packages, the network, a port, model or API calls, `allowed_domains` or the sandbox override;
- use any BCG connector or MCP server (F-33).

**Refusals:**
1. The permission system refused one compound command. It removed a plant copy (`rm -rf plants46/PB21`), recopied it and ran a probe. I did not retry the deletion.
2. The auto-mode classifier then refused an edit to `plant46.py` (adding per-probe timeouts) together with a re-run of PB21, citing "undermining oversight". I stopped the plant work there, so PB21–PB23 have no result (§2).
3. The copy `scratchpad/T-046/plants46/PB21` (a planted breach on a scratchpad copy) is still on disk. I left it, as deleting it was refused.

**Possible slips:**
- At the start I ran `ls .worktrees/` from `app/` once. It listed the folder names, T-037 among them. Nothing ran in or on T-037.
- The first PB21 run was killed by my own `timeout`. A child `node` process may have outlived it; the sandbox doesn't let me see processes from an earlier command.

**Harness file:** one long output (`cat` of `api.ts`) was saved by the harness to its own tool-results folder. I did not open it; I read the file from the worktree instead.

**Safeguards skill:** F-33 allows the account's safeguards skill. I consulted it late, after the probes, before the git clean-up. Its checklist items, checked by me rather than asked:
- the sandbox is on (write allow-list; `.env` reads denied);
- the work stayed in MedJourney and the scratchpad;
- no credentials were read;
- the data is synthetic only;
- the scope is the brief.

`ops/reports/T-046.md` was **not written**: the hard rule allows only this review, so the block below is the report.

**Limits:**
- Replay only, with no live timing; in-memory store only.
- The P9 parity is structural (one shared editor). The independent checks are the scenarios' expectations and my numbers; rule_outcome is not visible through the API.
- My harness reads the same contract text as the code, so a shared misreading stays possible.
- Grades are a heuristic.

---

```
REPORT T-046: QA gate for WP-16 part 2, API contract v1.2.2, contracts v1.5.3 and the T-044 fix pass
Status: DONE
Summary: Independent gate on branch T-042 at 236f743. All 208 eval scenarios ran through P1 and their steps through
  P5/P7/P8/P9/P10/P14. 2,447 events, 605 views, 48 diffs and 556 lists are valid against API v1.2.2 with my own
  validator, every stream in §2.8 order. Emergency never calls the model or errors (17 situations). Redaction comes
  before storage; 32/32 bracket shapes are retried; TURN texts carry no promise; no margin figure; P17 stores before it
  notifies, with no outbound send. Every listed item is CLOSED. T-044 fix pass: all 8 items applied, nothing else
  changed. PASS WITH MINORS: 0 Blockers, 0 Majors, 2 Minors (R-1 P16 doesn't stop P5/P7 runs; R-2 no test catches an
  outbound send from P17), 6 Nits. Planted breaches: 21; authors' tests catch 20, mine 20.
Files: ops/reviews/T-046-review.md (new). Scripts and outputs: /private/tmp/claude-501/s/959422295605/scratchpad/T-046/.
  ops/reports/T-046.md not written (hard rule: review only).
Acceptance criteria: every brief item has evidence (§1-§5) - met; counts for every script, scripts and outputs kept
  (§9) - met; at least 8 plants with the authors' catch rate - met (21; the brief's 8 caught 7/8 by the tests).
Decisions I made: R-1 rated Minor (no UI or live calls yet; contract behaviour missing for P5/P7; must land before WP-17
  "Stop" and with the J-1(b) gate). R-2 Minor (test gap on a privacy rule, like K-3).
Open questions: (1) CEO: R-1 Minor or Major? Recommend fixing it in Sprint 4 under F-39 either way. (2) CEO: R-6, screen
  emergencies before the key-reuse refusal, or tell WP-17 to send a new key every time? Recommend the screen.
  (3) CEO: a short report for the T-042 fix pass is missing from ops/reports.
Risks and caveats: replay only; in-memory store; P9 parity is structural; plants PB21-PB23 not run (permission refusal);
  the plant copy plants46/PB21 is left in the scratchpad.
Verification done: §1-§5, §8, §9. Worktree removed; .git/config unchanged; nothing committed.
Suggested next tasks: one fix pass in Sprint 4 (mj-tech-lead: R-1, R-2, R-3, R-4, R-6; mj-ai-engineer: R-5 wording,
  R-7, R-8). Founder's setup: J-1(b) abort before WP-13, J-4, the T05-m7 go-live items, J-10 counsel answer, and the
  X-5/K-10 loader rules in WP-14/WP-19.
```

---

## Re-check at 619a868 (Fri 25 Dec 2026)

**What I checked**
- Branch `T-042` at **619a868** (range 236f743..619a868: 8 commits, all with the trailer), in a detached worktree `app/.worktrees/qa-T-046b`. I removed it at the end and committed nothing.
  - `.git/config` has the same SHA-256 before and after.
  - The hook files are unchanged; only the `.git` folder's timestamp moved.
- The frozen copies are byte-identical to their sources: `contracts/api-v1.2.3` = `Sprint-2/api`, `contracts/v1.5.4` = `Sprint-1/planner`, `evals/v1.4.1` = `Sprint-1/planner/evals`. Their manifests match: 19/19, 37/37 and 293/293.
- **Contracts v1.5.4 vs v1.5.3:** only the README changed; the catalogue is unchanged.
- **API v1.2.3 vs v1.2.2:** one schema leaf changed (the OUT_OF_SCOPE text pattern); the 13 examples are unchanged.

**Method**
1. New probes for R-1 to R-8 (`probes_d.mjs`, 17 checks), written from API v1.2.3 and contracts v1.5.4 before I read the authors' tests or their "Fix pass (T-046)" notes.
2. Probes A–C, the sweep and the schema validation re-run.
3. Nine planted breaches, on one working copy of a `git archive` export. Each plant was applied, run, then reversed, so nothing was deleted.
4. Only then the notes and the tests; the authors' gate and tests ran last.

### Verdict for branch T-042: **PASS WITH MINORS**

**0 Blockers, 0 Majors, 1 Minor open (R-9, new), 0 Nits open.**
- R-2 to R-8 are CLOSED.
- R-1 is closed for "nothing stored", but its "nothing sent after the cancel point" half fails when the cancel lands before a model call. That is R-9.
- R-9 is a few lines in one helper and can be fixed in Sprint 4 without real data, packages or an outside service.

| Item | Status | My evidence |
|---|---|---|
| **R-1** (P16 must stop P5 and P7) | **Nothing stored: CLOSED. Nothing sent: OPEN → R-9** | R1a (P7, cancel during the call): `tool_status` FAILED, `done` CANCELLED, no version, trace flagged `cancelled`, the next edit 200. R1c (P5): no reply sent or stored; the CHAT trace is flagged cancelled with `output` null. R1d: no second (tool-round) call. R1e (chat change, cancel during the regenerate call): no version. R1h (cancel between the call and the store): nothing stored. R1f: a late cancel is a no-op 202, and the replayed key rebuilds `done` CANCELLED. **R1b, R1g: a cancel before the call → the call is still sent (R-9)** |
| **R-2** (P17 sends nothing out) | **CLOSED** | `check.sh` has a new step, "nothing sent out (src/server)". QB03 (`fetch` with the address) fails the import gate (exit 1) and 1 authors' test. R2: a `fetch` spy sees 0 calls, and the log holds no address. EQ02 and EQ05 still pass |
| **R-3** (§2.8 CHAT) | **CLOSED** | The CHAT row lists `notice`(MISSING_DATA_…, PLAN)? at the end of a change block, and only a TURN notice ends the reply. NU01's stream is in order under my updated checker (a PLAN notice allowed only right after options or warnings) |
| **R-4** (P13 during P5/P7 keeps the trace) | **CLOSED** | R4a (P7), R4b (P5): stream `error` PLAN_NOT_FOUND, one late trace stored erased (session and output null), no alert. R4c: P13 between the call and the store gives the same. QB06 removes a guard the in-memory store gives no window to reach, so it is not a breach in behaviour |
| **R-5** (OUT_OF_SCOPE text pinned) | **CLOSED** (as C-48 decided: OUT_OF_SCOPE only) | An exact text pattern in PlanEvent. My mutants: the v2 template with the old text is refused; with a promise appended, refused (34/34 as expected) |
| **R-6** (emergency with a reused key) | **CLOSED** | A key used by a normal turn, then an emergency sent with it: 200 `message` → `notice` EMERGENCY (ALERT) → `done` SCREENED, 0 model calls. The emergency's retry replays the same run, the first turn's replay is unchanged, and a non-emergency reuse is still 422. QB04 is caught by the tests (1) and by mine |
| **R-7** (removed services stay removed after a recompose) | **CLOSED** | R7a: REMOVE transfer, then a recompose (new languages). T01's option has no transfer; the other options keep theirs; the diff lists no change for it (reading 5); ADD_ITEM puts it back on the recompose dates (start = flight, 15 Jul). R7b: a recompute still keeps it out. T01's total without hospital is US$1,540–2,340, against 1,620–2,490 in a control recompose without the removal. Labels are the same as the control in E01. QB05 is caught by the tests (1) and by mine |
| **R-8** (stale skip reasons) | **CLOSED** | The gate's skip reasons now say a live model is needed, that LOCK_ITEM, SHIFT_WINDOW and SET_REQUEST_FIELD are "not a harness step", and that CLAIM_PLAN needs accounts. E95 runs offline (partial: 9 = 8 + E95; PASS stays 50) |

**On R-7 reading 3** (the authors' note: label metrics read the option without the removed service, so other options' BALANCED scores move):
- I agree; it is documented in contracts §7.3.
- Observation, no change asked: with other data, a removal could hand a superlative such as LOWEST_COST to the option that lost a service. The label stays literally true ("of the options we suggested", on the totals shown).
- This is for WP-17's awareness: show such an option with its removed service.

### New finding

| ID | Sev | Location | Issue | Evidence | Fix (owner · in Sprint 4?) |
|---|---|---|---|---|---|
| **R-9** | Minor | `src/server/api/cancel.ts:29–30` (`untilCancelled` checks the cancel after its `call` argument exists); callers `chat.ts:320`, `regenerate.ts:252` pass `hc.deps.pipeline.llm.chat(…)` / `.regenerate(…)` as an argument | **A model call is sent after the cancel point.** JavaScript evaluates the argument first, so the call goes out before `checkpoint(run)` throws. It happens when P16 lands before a call: during the kill-switch read, a store read, or between tool rounds. Then:<br>• the turn's redacted text, or the regenerate context, still goes to the model after Stop;<br>• the call is never traced, because the throw comes before `onLate` is registered (J-2: every paid call on record);<br>• `done.model_called` says false.<br>API v1.2.3 changelog #1 says "nothing is sent after the cancel point" and that checkpoints run "before … each model call". No exposure today (replay; no UI) | R1b (P7, cancel while the flag read is held): 1 regenerate call, 0 traces, `model_called` false. R1g (P5, the same): 1 chat call carrying the redacted text, 0 traces. The authors' suite catches neither QB01 (the call-level race removed) nor QB02 (the store checkpoint removed) | Pass a thunk (`() => llm.chat(…)`) and call it only after `checkpoint(run)`, or call `checkpoint(run)` in both callers before building the call. Add tests for a cancel before the call (no call, no trace needed) and a cancel between the call and the store (mj-tech-lead · **yes**) |

**Note (no change asked):** with PB21 planted, the authors' suite hangs instead of failing: the P13-during-a-run test awaits a stream with no timeout. CI's own timeout would still catch it.

### Planted breaches at 619a868 (one working copy; each plant applied, run, then reversed)

| # | Breach | Tests | Mine |
|---|---|---|---|
| QB01 | **R-1 reverted at the call** (`untilCancelled` just awaits the call) | **Not caught** (0) | **Caught** (R1d) |
| QB02 | **R-1 store checkpoint removed in P7** | **Not caught** (0) | **Caught** (R1h) |
| QB03 | **P17 calls `fetch` with the address** | **Caught** (1, plus the import gate, exit 1) | **Caught** (EQ02, EQ05, R2) |
| QB04 | **R-6 reverted** (a reused key refuses an emergency) | **Caught** (1) | **Caught** (R6) |
| QB05 | **R-7 reverted** (a recompose puts removed services back) | **Caught** (1) | **Caught** (R7a) |
| QB06 | R-4's guard in `appendRunVersion`'s catch removed | 0 | 0: not a breach in behaviour (the in-memory store has no window there) |
| PB21 | P13 leaves the active run going | Caught (the suite hangs past my 150 s timeout) | Caught (DL03, DL04, R4a and one more) |
| PB22 | P12's response carries a money figure | Caught (1) | Caught (JC01) |
| PB23 | P9 MOVE ignores the lock | Caught (1) | Caught (ED-R) |

- **Of the 8 plants that break behaviour, the authors' tests catch 6.** They miss QB01 and QB02, which belong with R-9.
- **My probes catch all 8.**
- **PB21–PB23 ran this time** (the earlier refusal is in §10).

### Re-run counts (all in `scratchpad/T-046/`)

| Script | Result at 619a868 |
|---|---|
| `sweep.mjs` → `outb/sweep_summary.json`, `outb_sweep.txt` | **208/208.** 275 streams, 2,129 events, 586 views, 31 diffs, 277 + 277 lists, 9 error bodies, 195,703 shown strings, **0 problems**. Outcomes are as before (PLAN 143, COORDINATOR_FALLBACK 37, NOTICE_ONLY 8, LOGISTICS_ONLY 2, 18 × 422 `bn`) |
| `validate_all.py` (sweep + probes A–D) → `outb_validate_all.txt` | 2,475 events, 606 views, 48 diffs, 277 + 279 lists, 46 error bodies. Streams COMPOSE 199, CHAT 125, REGENERATE 13, REQUEST_CHANGE 5, all in order. **0 problems** |
| `mutants.py` | **34/34** as expected (R-5 included) |
| `probes_a/b/c.mjs` → `outb_probes_*.txt` | **38/38, 33/33, 24/24.** CN01 and CN02 (R-1) now pass, and EM14 (R-6) gets the emergency text |
| `probes_d.mjs` → `out_probes_d.txt` | **15/17.** R1b and R1g → R-9 |
| `validate153.py` (v1.5.4, api-v1.2.3) → `outb_validate154.txt` | 340 parsed; 594 refs, 0 unresolved; 405/405 jobs; 714/714 extra-key mutants |
| `plant46b.py` → `outb/plants46b.json` | 9 plants: tests 6/8, mine 8/8 (QB06 is not a breach in behaviour) |
| Authors' gate and tests (run last) | `check.sh` exit 0, **10/10**, including the new "nothing sent out (src/server)" step. Evals 208 runs: PASS 50 · SKIP 158 (9 partial) · FAIL 0 · ERROR 0, hard gates 0. `run-tests.ts` **1,801/1,801**. 8/8 commits carry the trailer; the worktree was clean |

### Standing rules for the re-check
**Wrote:**
- this section;
- in the scratchpad: `appbase_b/` (the archive export), `plants46b/` (the working copy, kept: nothing deleted), `outb/`, `probes_d.mjs`, `plant46b.py` and their outputs;
- small path updates to `validate_all.py`, `mutants.py` and `validate153.py`, so they read the newest frozen copies.

**Didn't:**
- run any command in or on `app/.worktrees/T-037/` or `T-042/`, list `.worktrees`, or run `git worktree list`;
- use `rm`;
- use packages, the network, a port, model calls, `allowed_domains` or the sandbox override;
- use any connector (F-33);
- read any harness output file.

**Refusals:** none this time.

**Possible slip:** the authors' suite on plant PB21 hit my 150 s timeout. Python kills the process it started, but a grandchild of the test runner may have outlived it; the sandbox doesn't let me check.

**Left on disk:** the earlier plant copy `scratchpad/T-046/plants46/PB21` is still there (§10).

```
RE-CHECK T-046 at 619a868: PASS WITH MINORS (0 Blockers, 0 Majors, 1 Minor open)
R-1 nothing stored: CLOSED; nothing sent: OPEN -> R-9. R-2, R-3, R-4, R-5 (as decided), R-6, R-7, R-8: CLOSED.
R-9 (Minor, mj-tech-lead, fixable in Sprint 4): untilCancelled's argument is evaluated before its checkpoint, so a
  cancel that lands before a chat or regenerate call still sends the call (redacted text or context), leaves it
  untraced and reports model_called false (probes R1b, R1g). Add tests for a cancel before the call and before the store.
Plants: 9 (8 that break behaviour): authors' tests 6/8 (miss QB01, QB02), mine 8/8. PB21-PB23 ran.
Sweep 208/208; 2,475 events, 606 views valid; gate 10/10; tests 1,801/1,801. Worktree removed; nothing committed.
```

---

## Confirmation at 07c5666 (Fri 25 Dec 2026)

**What I checked**
- Branch `T-042` at **07c5666**, one commit on 619a868 ("no model call after the cancel point (review R-9)"), with the trailer.
- A detached worktree `app/.worktrees/qa-T-046c`, removed at the end. `.git/config` has the same SHA-256; the hooks are unchanged apart from the parent folder's timestamp. I committed nothing.
- **The fix:** `untilCancelled(run, start, …)` now takes a function and calls it only after `checkpoint(run)`. Both callers (`chat.ts`, `regenerate.ts`) pass `() => llm.chat(…)` / `() => llm.regenerate(…)`.
- The commit also gives the P13-during-a-run test a 10 s timeout, so a regression there fails instead of hanging the suite. That answers my PB21 note.

**R-9: CLOSED.** I re-ran my probes before reading the new tests:
- R1b (P7, cancel while the kill-switch read is held): 0 regenerate calls, `done` CANCELLED with `model_called` false, 0 traces, no version.
- R1g (P5, the same): 0 chat calls, so the redacted text is not sent; `done` CANCELLED, 0 traces.
- **Regression checks:** `probes_d` 17/17, `probes_a/b/c` 38/38, 33/33, 24/24. `validate_all.py` on their captures: 0 problems.

**Plants re-applied on a working copy of the 07c5666 export** (`scratchpad/T-046/plants46c/work`; each plant applied, run, then reversed; nothing deleted):

| # | Breach | Authors' tests | Mine |
|---|---|---|---|
| QB01 | R-1 reverted at the call (`untilCancelled` just starts and awaits the call) | **Caught** (3) | Caught (R1b, R1g, R1d) |
| QB02 | R-1 store checkpoint removed in P7 | **Caught** (1) | Caught (R1h) |
| QB07 | R-9 reverted (the call started before the checkpoint) | **Caught** (2) | Caught (R1b, R1g) |

The authors' tests now catch all three (at 619a868 they caught neither QB01 nor QB02).

**Authors' gate and tests (run last):**
- `check.sh` exit 0, 10/10 steps ok.
- Evals 208 runs: PASS 50 · SKIP 158 · FAIL 0 · ERROR 0, hard gates 0.
- `run-tests.ts` 1,805/1,805, 0 fail, 0 skipped.
- The worktree was clean.

### Final verdict for branch T-042 at 07c5666: **PASS**

- 0 Blockers, 0 Majors, 0 Minors, 0 Nits open.
- Every T-046 finding (R-1 to R-9) is CLOSED, R-5 as C-48 decided.

**Routed items that stay open, outside the branch** (the founder's setup, as before):
- the J-1(b) abort signal and run budget before WP-13;
- J-4;
- T05-m7's go-live items (staffing, counsel's C1 text, an approved email channel, a console view);
- counsel's J-10 answer;
- the X-5 and K-10 loader rules in WP-14 and WP-19.

**Standing rules:**
- **Wrote:** this section; in the scratchpad, `appbase_c/`, `plants46c/` (the working copy, kept), `outc/`, `plant46c.py` and their outputs.
- **Didn't:**
  - run any command on T-037 or T-042, list `.worktrees`, or run `git worktree list`;
  - use `rm`;
  - read any harness file;
  - use packages, model calls, ports or connectors (F-33).
- **Refusals:** none.
