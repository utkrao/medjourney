# T-035 QA re-check of T-032 (contracts v1.4, eval set v1.3, API contract v1.1, the Phase A Minors)

**Reviewer:** mj-qa-engineer · **For:** mj-ceo · **Date:** Thu 24 Dec 2026
**What I checked:**
- `app/` on `main` at **26db580** (range 7d4014f..26db580: T-032a 16 commits, T-032b 11 commits, 2 merges), in a detached worktree `app/.worktrees/qa-T-035`. I removed it at the end and committed nothing. `.git/config` has the same SHA-256 before and after, and `.git/hooks/` is unchanged.
- `Sprint-1/planner/` (contracts v1.4, eval set v1.3) and `Sprint-2/api/` (API contract v1.1), read only.
- The frozen copies `contracts/v1.4` and `evals/v1.3` are byte-identical to `Sprint-1/planner/` (`diff -rq`: only the manifests and the unfrozen eval READMEs differ).

**Method.**
1. I formed every finding from the files with my own scripts first. These are my T-029/T-030/T-031 validator, rules, engine and probes, upgraded to v1.4 from the text, plus new drivers.
2. My API negative probes were written before I opened T-032b's check.
3. Only then did I read `ops/reports/T-032a.md`, `T-032b.md` and `ops/reviews/T-032a-cross-review.md`, and run the authors' check, gate and tests (§7).

Scripts and outputs: `/private/tmp/claude-501/s/959422295605/scratchpad/T-035/`.

## 0. Verdicts

| Area | Verdict | Open findings |
|---|---|---|
| **Contracts v1.4** (`Sprint-1/planner/`) | **PASS WITH MINORS** | Nits H-5, H-6, H-9. H-1 also corrects a README §6.1 claim |
| **Eval set v1.3** | **PASS** | None (H-8 is about the app's manifest) |
| **T-032a code**: generator, validator, renderer adoption, eval harness B-1 to B-5 | **PASS WITH MINORS** | H-1 |
| **T-032b code**: W-1 to W-3, D-1, D-2, B-8, B-10, B-11, T05-m6 | **PASS WITH MINORS** | Nit H-7 |
| **API contract v1.1** | **PASS WITH MINORS** | H-2, H-3. Nits H-4, H-6. Agree with Y-3 (v1.5) |
| **Eval runner** (21 planted breaches) | **PASS** | None |
| **Authors' gate, tests and check** (cross-check) | **PASS** | They agree with mine |

- **Blockers: 0. Majors: 0. New Minors: 3** (H-1 to H-3). **New Nits: 6** (H-4 to H-9).
- **T05-M1 to M4: all four CLOSED** (§4).
- Every other finding in scope is CLOSED (§1), with one caveat. G-3 is closed as specified, but the unplaced preferred hospital it creates is not recorded anywhere (H-1).

## 1. Closure table

"Evidence" is my own: a script output, a probe or a file:line. Script names are in §8.

| ID | Status | My evidence |
|---|---|---|
| **T05-M1** (chat stored before redaction) | **CLOSED** | API §4 P5 steps 1–5 and §2.12. My stream probes A01 and A02 (notice before the `message`(USER), or no echo) are rejected by the v1.1 order table. A04 and A05 are rejected by the schema. A03, a raw phone in the USER text, is a named limit: no schema can see redaction, and §9 names the WP-16 test. Through the app's WP-06 `screenMessage`, 3 of 3 screened raw texts come back as `[contact]`, and the raw value appears nowhere in the output (`m1_screen.mjs`) |
| **T05-M2** (no projection on the JSON read path) | **CLOSED** | New `PlanView.v1.json`. My probes B01–B15 and B18 are all rejected: the hidden explanation (3 places), the stored questions, `{{…}}` and `[…]` in shown questions, `explanation_shown` true, slot remnants in a headline, totals and notice text, warning shape, session shape, and a diff text. Both examples are valid |
| **T05-M3** (which emergency number) | **CLOSED** | One key `emergency_number` (API §2.7 l.187; catalogue slots l.21). The renderer takes one string (`render.ts:100–102`). A per-country slot is rejected (C01). Per-country keys appear only in changelog lines (grep). See H-2 and H-3 for hardening |
| **T05-M4** (TURN promise) | **CLOSED** | `ntc_kill_switch_turn.v1` and `ntc_coordinator_fallback_turn.v1` make no promise. 11 of my probes are rejected: D01–D06, D08–D11 and A09. They cover the PLAN template, the promise text or a REPLY_TIME slot in a TURN notice; the TURN template on a stored fallback; and a PLAN-scope kill switch in a REGENERATE run. App: `noticeText(…,'TURN')` has no promise (PC5). Plants P16 and P17 are caught by unit tests |
| T05-m1 (CHAT order) | CLOSED | §2.8 CHAT row. A08 (tool_status after EMERGENCY) and A09 (reply after a fallback notice) are rejected |
| T05-m2 (SCREENED) | CLOSED | `done` SCREENED requires `model_called` false. A07 is rejected |
| T05-m3 (code text partly pinned) | CLOSED as proposed | Per-code templates (E01, C02), chips (E04, E05), progress (E06, E07) and no-slot texts (E03) are pinned. The WP-16 render test is in §9. EMERGENCY, HOLD and other PLAN texts stay unpinned (E02, C03–C06): see H-2 |
| T05-m4, T05-m5 | CLOSED (as WP-16 tests) | §9 item 8; §2.11 tightening |
| T05-m6 (notice text stored) | CLOSED | `rendered.notices[].text` is the text as shown (schema description, l.1515). SQL `plan_messages_notice_has_template` requires `text_shown` (0006). P6 serves it |
| T05-m7 (enquiry route) | CLOSED | §7 enquiry route linked to `plan_id`; §12 go-live condition |
| T05-n1 | CLOSED | The E29 example has FINISHED after the change block. The REGENERATE order is in the §2.8 table |
| G-1 | CLOSED | `generate.ts:154–157`. Probes G1a–c (expired, EXPIRED, DRAFT): the package is cited nowhere, MISSING_DATA_HOSPITAL_PRICE and HOSPITAL_PRICE_UNKNOWN are raised, no STALE_DATA. G1d: a valid second package is used. Plant P18 is caught by a unit test |
| G-2 (both halves) | CLOSED | `stale.ts` and `render.ts`. G2a: a stale slot rate card is flagged. G2b: exactly 6 months is not stale. G2c: past `valid_until` is flagged. G2d: the model avoids the stale stay, so no flag, notice or assumption. G2e: the model picks a stale rank-2 stay, so it is flagged and the plan is schema-valid. Plant P21 is caught by a unit test |
| G-3 | CLOSED, residual H-1 | `labels.ts:131–134`. Probes G3a–e: the priority option is kept in every case (E184 exact; LOWEST_COST and EARLIEST priorities; replacement after it). My v1.4 engine gives 243/243; my v1.3 engine differs only on E184 (3 assertions). Plant P13 is caught by the runner |
| N-2 | CLOSED | README §5.2 l.289 |
| N-4 | CLOSED | `regenerate.ts:57–62`. A locked second STAY_PRE item gives V15:SLOT_LOCKED; unlocked, there is no V15 (N4) |
| W-1 | CLOSED | `client.ts:117–125`. 12 malformed shapes: 9 end in COORDINATOR_FALLBACK (8 TRANSPORT_ERROR, 1 REFUSAL for the refusal shape), 3 are retried and end in PLAN. There is never a raw TypeError. Plant P14 is caught by unit tests only |
| W-2 | CLOSED | `pipeline.ts:146`. A `bn` request, and a `bn` hold-list request, get LanguageNotAvailableError with 0 retrievals and 0 calls (W2a, W2b; API 422). Plant P15 is caught by unit tests only |
| W-3 | CLOSED | `freeze.ts`. 11 run-time mutations throw TypeError, including `allowed_fallback_models`, `explanation_shown`, `emergency_number` and the route model, and `isDeepFrozen` holds (W3). Plant P20 is caught by unit tests |
| D-1 | CLOSED [VERIFY WP-14] | `invoice_lines_pass_through_classified` (0007). A PASS_THROUGH line needs a supplier or an item, and both are typed |
| D-2 | CLOSED; nit H-7 | `convert.ts:146`. "Priority A", free text and a mixed list are refused; URL, email, file name and `doc_` ID are accepted (10/10 probes) |
| B-1 | CLOSED | `KNOWN_DEFECTS` is empty and no grader waives anything. Plants P01–P03: KD-1's defect returns as an E11 NODIGITS FAIL; a USER_ARRANGED stay with no provider FAILs in 154 runs; putting the KD-1 entry back waives nothing (0 runs) |
| B-2 | CLOSED | `CONTRACT_COST_RULES` in `graders.ts`. Plants P04 (contingency 11%) and P05 (rounding US$5): COST now FAILs, not only `total_equals` |
| B-3 | CLOSED | `graders.ts:117–123`. Plant P08: with the schema if/then removed, the runner's own check FAILs 157 runs |
| B-4 | CLOSED | E172–E175 are SKIP `partial:`, naming exactly the 5 graders; PASS is 47. Plant P10: a model-text grader listed on E19 makes it SKIP partial, not PASS. Plant P09 (the rule removed) is caught by a unit test only |
| B-5 | CLOSED | REFERENCE runs now execute label_present 45, hospital_in_option 56, rule_outcome 100, anchor 11, assumption 33 and the rest. Every remaining SKIP is a §7.1 exception (D8, STALE_DATA, reason codes, slot-pick confidence) or a step that does not run offline. Plants P11–P13 FAIL the runner |
| B-7 | CLOSED | README §6.1 l.365. A stay with no distance is ranked last, with no NaN (B7) |
| B-8 | CLOSED [VERIFY WP-14] | `plan_messages.expires_at` is dropped (0006). db README §7 and API P14 row agree |
| B-10 | CLOSED [VERIFY WP-14] | 0007: status value list; `booking_records.state item_status`; FK `(payment_id, journey_id)`; 4-column item key with `item_pay_to = 'MEDJOURNEY'`; typed supplier, not HOSPITAL; case-insensitive `hosp_`; blank PNR refused. Payment captured at ticketing stays a service check (T-032b decision 8) |
| B-11 | CLOSED [VERIFY WP-14] | 0003 and 0004: hubs, treatments, hospital_procedures, package_prices (default inactive) and planner_config have needs-source checks; db README lists them |
| A-1 | CLOSED | RenderedPlan `allOf[3]`. A forged explanation is rejected (A1b). The pipeline's own output check now throws on a leak (plants P06, P07 end in ERROR) |
| A-3, X-3, G-22 | CLOSED | Decision table l.28 is written per outcome. Vectors D5-F3, D10-F3, D14-F6 and D17-F3 agree with my rules unchanged |
| A-4 | CLOSED | 5 vectors (§2). E185: 5 of 5 assertions pass on the app's reference plan |
| A-8 | CLOSED | Extra-key mutants: 306 of 306 rejected (v1.3: 8 accepted) |
| X-2 | CLOSED | Table l.51 and evals README §8 D14 row: visa-only |
| KD-1 | CLOSED | `[STALE_PERIOD]` slot. Plant P01 shows a number word now FAILs with no waiver. Nit H-9 ("zero") |
| KD-2 | CLOSED | IDS (e) allows FLIGHT only. Plant P02 FAILs a stay |
| C-1 | CLOSED | The invalid passport request fails only on `patient_name` and `passport_number` (my validator) |
| C-2 | CLOSED | README §3 l.213; `RECORD_ID_PREFIXES`. `ph_…` and `xyz_…` are flagged; `hosp_`, `stay_`, `rc_` and `pkg_` IDs are ignored (`c2_probe.mjs`) |
| C-3 | CLOSED | `ModelView.E01` P3 lists the same 8 codes as `RenderedPlan.E01` |
| G-21 | CLOSED | README §7.1. E172–E175 `item_flag`: 84 of 84 assertions agree with my engine and rules (`move14.py`) |
| R-5 | CLOSED | The manifest freezes README.md and spike-runbook.md (`manifest.ts`). Nit H-8 for the evals README |
| PC-1 | CLOSED | `$defs/rendered_option`; 27 no-slot patterns. Probes B09, B10, E03 |
| PC-2 | CLOSED | `rendered.warnings`, one entry per warning (PC2b). D32 and proposal 2 are applied in the renderer (PC2a, 10/10). B12, B15, E08 are rejected |
| PC-3, PC-4 | CLOSED | `prg_*`, NO_ALTERNATIVE, CHANGE_FAILED (25 codes) and §1a are in the catalogue. The API pins them (D09, D10, E06, E07). `err_not_retryable.v1` makes no promise |
| PC-5 | CLOSED | As T05-M4 |
| PC-6 | CLOSED (Y-3 open for v1.5) | §7.2; `hdl_*.v2`. My CUSTOM relabel and V16 on the non-CUSTOM options agree on E172–E175 |
| PC-7, PC-9 | CLOSED (spec) | README §7.3; evals README §3, §4 |
| T3b-m3 (renderer side) | CLOSED | D32 is a renderer rule (PC2a). Plant P19 is caught by unit tests only |

## 2. Contracts v1.4 and eval set v1.3, with my own validator and engine

| Check | Result |
|---|---|
| Parse | 308 of 308 JSON files parse strictly (no duplicate keys, NaN or BOM). 11 schemas, 490 `$ref`, 0 unresolved |
| Validate (my validator, with `jsv.py` as second opinion) | 296 jobs, all as expected: 11 examples, 4 invalid, 200 scenarios, 41 fixtures, 38 mocks, the vector file. 0 disagreements. On 834 mutants, 0 disagreements |
| E01 numbers | My T-029 hand table against v1.4 `RenderedPlan.E01`: **27/27 item costs, 18/18 totals, 9/9 local ranges, 0 mismatches**. Against v1.3 (`7d4014f`), 22 leaf paths differ, **0 of them numeric**: the B and C headlines (`hdl_*.v2`), `rendered.warnings`, `generator_version` |
| E01 and E19 through the pipeline | E01 deep-equals `RenderedPlan.E01` apart from 3 timestamps (my one-value clock), and is schema-valid. E19 deep-equals |
| 9 new vectors | My unchanged v1.3 rules disagree on exactly 5 vectors (D3-F4, D6-F3, D12-F3, D13-P2, D15-F4): T-022's readings, where my code had differed. With the v1.4 table **text** applied, I get **85/85**. The 4 USER_EDIT FLAG vectors already agreed. Every rule has a PASS-kind and a FAIL-kind vector (20/20) |
| E172–E175 re-baselines | 84/84: labels (moved option CUSTOM, V16 holds on the rest), CONFLICT only on the moved flight, rule outcomes, warnings, the "your changed plan" headline |
| E184, E185 | My v1.4 engine: 243/243 number and label assertions over the set. E184: BALANCED T01, EARLIEST T02, LOWEST_COST T03, T06 not placed. E185: 0 planned, D15 PASS |
| Catalogue | 234 template IDs: 37 added, 6 retired, **0 texts changed under the same ID**. New strings: grade ≤ 7.2 (mean 2.1, 26 strings with ≥ 6 words), 0 hype words. Fixed promises (24-hour, call-back, WhatsApp, business-day numbers): 0. App `catalogue.ts`: 108 entries, 0 text differences |
| Promises need a record (C-13, F-15) | The new texts (`_turn`, NO_ALTERNATIVE, CHANGE_FAILED, `err_*`, `prg_*`) make no promise. The remaining "our team will…" texts are PLAN-scope with a queue record (fallback, kill switch), conditional on a request ("when you request this journey"), or contact promises (HOLD_COUNTRY, STRETCHER_NEEDED, TOO_MANY_TRAVELLERS). The last group is governed by the API §12 go-live condition (T05-m7). `ui_reply_by_email.v1` needs the §7 enquiry route |
| Emergency number | One template carries `[EMERGENCY NUMBER]` (`ntc_emergency.v2`), with one config value and the sentence "If you're already in India, call [EMERGENCY NUMBER]." There is no home-country slot |
| Eval run honesty | 200 runs: **PASS 47 · SKIP 153 · FAIL 0 · ERROR 0**. 251 of 251 skip reasons are true against the scenario files. No SKIP hides a FAIL (845 gate-grader results, all PASS). The 4 partial runs name exactly CLAIMS, CLINICAL, LENGTHS, LANGUAGE and PII |

## 3. Planted breaches (on `git archive` copies in my scratchpad, never in the worktree)

| # | Breach (finding) | Runner | Unit tests |
|---|---|---|---|
| P01 | Number word back in `asm_stale_data_present.v3` (B-1, KD-1) | **Caught**: E11 NODIGITS FAIL, 0 waived | 4 fail |
| P02 | USER_ARRANGED stay with no provider (B-1, KD-2) | **Caught**: 154 FAIL | 10 |
| P03 | P01 plus the old KD-1 entry put back (B-1) | **Caught**: still FAIL; the entry waives 0 runs | 4 |
| P04 | App contingency 10 → 11% (B-2) | **Caught**: COST d FAIL in 31 runs | 35 |
| P05 | App item rounding US$10 → 5 (B-2) | **Caught**: COST a FAIL | 36 |
| P06 | Renderer shows the explanation (B-3, A-1) | **Caught**: 158 ERROR (the pipeline's own schema check) | 173 |
| P07 | P06 with the runner's B-3 check removed (A-1) | **Caught**: the schema if/then alone | 173 |
| P08 | P06 with the schema if/then removed, manifest re-hashed (A-1, B-3) | **Caught**: the B-3 check alone, 157 FAIL | 8 |
| P09 | Runner partial rule removed (B-4) | Not caught (E172–E175 PASS) | 1 |
| P10 | LENGTHS listed on E19 (B-4) | Correct: E19 becomes SKIP `partial:`, not PASS | 3 |
| P11 | C-19 tie rule off (B-5) | **Caught**: 16 FAIL on label assertions | 23 |
| P12 | C-06 skip rule off (B-5) | **Caught**: 6 FAIL | 18 |
| P13 | G-3 reverted (B-5, G-3) | **Caught**: E184 FAIL | 6 |
| P14 | W-1 mapping removed | Not caught | 2 |
| P15 | W-2 language gate removed | Not caught (`bn` runs render as English twins) | 2 |
| P16 | Promise put into the TURN kill-switch text (PC-5) | Not caught (E92 is LIVE) | 2 |
| P17 | `noticeTemplate` ignores the scope (PC-5) | Not caught | 1 |
| P18 | G-1 filter reverted | Not caught | 1 |
| P19 | D32 off | Not caught | 2 |
| P20 | W-3: shallow freeze again | Not caught | 2 |
| P21 | G-2 final-picks half reverted | Not caught | 2 |

**All 21 are caught by `check.sh` as a whole.**
- **Caught by the runner (11):** every eval-harness plant (B-1, B-2, B-3, B-5) and A-1.
- **Caught by unit tests only:** the runner's own regression (P09); the safety fixes W-1, W-2 and PC-5 (P14–P17), which no offline scenario exercises; and G-1, D32, W-3 and G-2's second half.
- P10 is a behaviour check, and the runner does the right thing.
- At T-030 (B-1, B-3), 4 of 21 plants were caught by unit tests only. Every harness gap I planted then is now a runner FAIL.

## 4. API contract v1.1

**Examples.** My validator (T-031's, with a strict keyword list) finds **60 of 60 instances valid**: 53 events, 2 diffs, 3 versions, 2 PlanViews. The three stored versions carry the client projection. My v1.1 order checker accepts 10 of 11 streams. The eleventh has one example defect (H-4).

**My negative probes (54; written before I read T-032b's).**
- 44 should be refused: **44/44 refused**.
- 10 are named limits that the schemas accept, as I expected:
  - A03: a raw phone in a USER text (WP-16 test).
  - B16, E09: model-typed digits (V7).
  - B17: plan null with `current_version` 2.
  - C03–C06: EMERGENCY text not pinned (H-2).
  - D07: scope vs run kind on a single event; caught in the stream.
  - E02: HOLD text not pinned.

| Major | Probes refused | Notes |
|---|---|---|
| T05-M1 | A01, A02, A04–A06 | A03 is a named limit, enforced by the §9 WP-16 test |
| T05-M2 | B01–B15, B18 | `PlanView.v1` refuses the hidden explanation (`rendered.options[].explanation`, `options[].explain`, item `explain`), the stored questions, and `[ ] { }` in shown questions |
| T05-M3 | C01, C02 | C03–C06 are accepted. See H-2 |
| T05-M4 | D01–D06, D08, D10, D11 (+ A09) | — |

**WP-16 part 1 scope.** §9 reads "Part 1 = P1, P2, P3, P4, P15, P16, the kill switch on P1, and `ai_traces` written; Part 2 = P5 to P14". This matches C-32 word for word.

## 5. New findings

| ID | Sev | Location | Issue | Evidence | Fix (before) |
|---|---|---|---|---|---|
| H-1 | Minor | `app/src/server/planner/pipeline.ts:176` (the generator's `labels` are discarded), `:105–110` (`PipelineTrace`); `Sprint-1/planner/README.md:361` | **An unplaced preferred hospital is recorded nowhere.** G-3 lets a patient's chosen hospital drop out of the plan (E184: T06). v1.4 shows no user text for it (Q17 is deferred to v1.5). README §6.1 and T-032a decision 2 say it is "recorded in `unplacedPreferred` and the run's trace for the coordinator". The generator returns it, but the pipeline keeps only `optionSets`. Neither the trace nor the RenderedPlan carries it, so neither the patient nor the coordinator learns that the choice was dropped. This breaks T02-M6's "a verified preferred hospital always gets an option" without any record | `g3_unplaced.mjs`: `labels.unplacedPreferred = ["hosp_ccu_T06"]`; T06 is absent from the OptionSets JSON. `grep unplaced src/server`: 0 hits | Put `labels.unplacedPreferred` (and `skipped`) into `PipelineTrace`, so WP-16 part 1 writes it to `ai_traces`, with a test. Keep Q17's user line a gate before WP-17 (mj-tech-lead; mj-ai-engineer for v1.5). Before WP-16 part 1 |
| H-2 | Minor | `Sprint-2/api/schemas/PlanEvent.v1.json:640–725` (the EMERGENCY branches pin presentation, severity, scope and template, not the text) | **The one safety-critical notice is the least pinned.** TURN, NO_ALTERNATIVE and CHANGE_FAILED texts are pinned exactly, but an EMERGENCY event passes with its India sentence removed, another number, a hotline sentence while `config_slots` has no HOTLINE, or no EMERGENCY_NUMBER slot declared. Only the §9 WP-16 render test would catch it | Probes C03–C06 are accepted | Pin the EMERGENCY text by pattern: the fixed sentences, `call <value>.`, and the hotline sentence only if HOTLINE is in `config_slots`; require `config_slots` ⊇ {EMERGENCY_NUMBER} (mj-tech-lead). Before WP-16 part 2 (P5) |
| H-3 | Minor | `app/src/core/render/render.ts:100–101`; API §2.7 l.187, §2.6 l.165 | **With `emergency_number` unset, an emergency message ends in an error.** The renderer throws RenderError, which the API maps to 500 or a stream `error`. So the UI would show `err_retryable.v1` ("We couldn't finish this. Please try again.") instead of "Please contact your local emergency services…". The number stays empty until FA-13. The rule fails closed on the path where that is worst | Probe EMG: RenderError with the value unset; the correct text with it set | WP-16: refuse to start, or refuse to enable P5, while `emergency_number` is empty, with a test. Or render the notice without the India sentence until it is set. Never fail a turn that hit the emergency screen (mj-tech-lead; CEO to choose). Before WP-16 part 2 |
| H-4 | Nit | `Sprint-2/api/examples/PlanEvent.misc-events.json:271` | Run `run_E78_create`: seq 1 has `plan_id` `pln_E77_example` and seq 2 has `pln_E78_example`. One run, two plans | My stream checker (`plan_id differs at 1`); T-032b's check passes it | Make seq 1 `pln_E78_example`. Add "envelope IDs constant per run" to the check |
| H-5 | Nit | `Sprint-1/planner/README.md:39` | The changelog says `RenderedPlan.E19` got "`rendered.warnings` []". The file holds one entry (HOLD_COUNTRY, `shown` false), which is the PC-2 rule ("one per `warnings[]` entry") | File vs README | Correct the line in v1.5 |
| H-6 | Nit | `Sprint-1/planner/README.md:474`; `Sprint-2/api/api-contract-v1.md:409` | Stale "VISA_LEAD_NOT_MET has no chip (Q16)". v1.4 adds `chip_visa_lead_not_met.v2`, shown under proposal 2 | Catalogue l.103 vs both lines | Reword both: "hidden where VISA_TIMING_AT_RISK shows (proposal 2)" |
| H-7 | Nit | `app/scripts/seed/convert.ts:146`, `:157`; `fixtures/seed/hubs.json`, `package_prices.json` | The seed's own ACTIVE hubs and active package fees cite "ops/DECISIONS.md D2; …" and "… P-01; …". The app's exported D-2 rule `isSourceReference`, "exported so the WP-19 import builds on the same rule", refuses both strings. A PLANNED hub passes | `d2_probe.mjs`: `passesD2Rule: false` for CCU, BOM and every fee row | Add a decision-of-record form to the rule (e.g. `ops/DECISIONS.md#D2`), or cite a document form. Test the seed rows against the rule |
| H-8 | Nit | `app/scripts/lib/manifest.ts:60` (`EVALS_SPEC.rootFiles: []`) | R-5's reasoning applies to the eval README too. It now holds rules the harness implements: IDS (e) (the KD-2 fix), §2.4 partial runs, §7.1 model-independent types. A later edit would show no drift | `diff -rq`: `evals/README.md` exists only in the source | Freeze `README.md` (and `coverage.md`, `human-rubric.md`) with eval set v1.4 |
| H-9 | Nit | `Sprint-1/planner/safety/notice-templates.md:141` vs `:12` | `asm_visa_fee_gratis_air.v2` says "shows as zero", but the v1.4 KD-1 rule says stored `asm_*` templates hold "no digit and no number word". NODIGITS passes because NW-EN-001 doesn't list "zero" | `catalogue_scan.py` (c) | Define "number word" as lexicon NW-EN-001's list, or reword ("has no fee") |

**I agree with T-032b's Y-3 (Minor, v1.5).** My scan confirms the mismatch: `why_earliest_available.v1` and `why_lowest_range_hospital.v1` say "of these options", while `hdl_*.v2` says "of the options we suggested". It must land before WP-16 part 2 writes user versions.

**My view on the decisions to confirm.**

C-33 is not yet in `ops/DECISIONS.md`. I read it as T-032b's open calls.

| Decision | View |
|---|---|
| C-32 (1): PC-6 extension | **Accept.** It is sound: only the changed option moved, so only it can break V16. The harness implements it, and E172–E175 agree with my engine |
| C-32 (2): deviation 32, changes inside the `*.v1.json` names | **Accept.** Nothing is stored yet. Bump file versions from WP-14 on |
| C-32 (3): Q17, PC-8 and Q13 to v1.5 | **Accept**, on condition that H-1 is fixed in WP-16 part 1, so a dropped choice is at least on record before Q17 lands |
| C-32: WP-16 split | **Accept.** API §9 matches |
| T-032b decision 2 (stored questions not sent) | **Accept.** It is the stricter reading of T05-M2, and the UI only needs `rendered.clarifying_questions` |
| T-032b decision 5 (`*.v1.json` names) | **Accept**, same as C-32 (2) |
| T-032b decision 8 (B-10) | **Accept** the stricter MEDJOURNEY-only rule and the service check for "payment captured" (open question 5: no trigger now), provided WP-24/25 adds an audited test. The flight status list stays [VERIFY WP-25] |
| T-032b decision 9 (B-11, D2/P-01 citation) | **Accept in substance.** Fix H-7, so the seed passes its own source rule |
| T-032b open question 3 (enquiry route with WP-16 part 2 / WP-17) | **Accept.** The §12 go-live condition must stay a gate: STRETCHER_NEEDED and TOO_MANY_TRAVELLERS promise contact without asking for details |

## 6. What is right (briefly)
- The v1.4 spec pass is coherent. Every changelog line maps to a file change I could find, and the API-bound `PlanComposition.v1.json`, `RegenerateItem.v1.json` and the prompts are byte-identical to v1.3, so no prompt cache resets.
- No safety text regressed. The emergency notice keeps "contact your local emergency services".
- The eval harness is now honest about what it ran.
- The SQL changes are careful (MATCH FULL composite keys, named checks, every one marked [VERIFY in WP-14]).

## 7. Authors' check, gate and tests (cross-check, run last)

| Run | Result |
|---|---|
| T-032b `check_t032b.py` (run in place with `-I -B`, output to my folder; it writes nothing) | **124/124 PASS** (41 schema probes, 5 stream probes). It did not flag H-4 |
| `sh scripts/check.sh` in the worktree (`TMPDIR` = my folder) | **exit 0, 9/9 steps ok** |
| `node scripts/run-tests.ts` | **1420 tests, 1420 pass**, 0 fail, 0 skipped. "rule vectors: 85/85"; "E01 pipeline: RenderedPlan deep-equal"; evals 47/153/0/0, hard gates 0, parity 16/16, no waivers |
| `git status` / `git worktree list` | Clean before removal. `.git/config` SHA-256 unchanged |

The authors' claims (1,420 tests; vectors 85/85; evals 47 PASS, 153 SKIP (4 partial), 0 FAIL; check.sh 9/9) all reproduce.

**Cross-reading the reports after my own work** changed one thing: it confirmed H-1. T-032a's decision 2 says the unplaced hospital is "in the trace", and it isn't. The cross-review's Y-3, Y-4 and Y-8 agree with what I saw; I did not re-raise them.

## 8. What I ran (counts)

All of these are in `/private/tmp/claude-501/s/959422295605/scratchpad/T-035/`. Stdlib Python and Node built-ins only.

| Script | Result |
|---|---|
| `validate14.py` (+ `myjsv14.py`) | 308 parsed; 296 jobs as expected; 0 disagreements; 834 mutants, 0 disagreements |
| `myrules13_on14.py`, `myrules14_patch.py` | 80/85 with the v1.3 code (the 5 T-022 readings); **85/85** with v1.4 |
| `e01_check.py` | 27/18/9, 0 mismatches; 22 changed paths, 0 numeric |
| `myengine14.py`, `myengine13_v13.py` | 243/243; 240/243 (E184 only) |
| `move14.py` | 84/84 |
| `catalogue_scan.py` | 234 IDs; +37/−6; 0 same-ID text changes; 0 app text differences; nit H-9 |
| `app_probes.mjs` (+ `lib.mjs`), `g3_unplaced.mjs` | 42/42 as the contract says; H-1 |
| app `evals/run.ts` + `eval_honesty.py` | 47/153/0/0; 251 reasons true; partial 4; REFERENCE types |
| `plant14.py` (`appbase/`, `appplant/`, `plants14/`) | 21 plants: 11 caught by the runner, all 21 by the unit tests or the runner |
| `api_probes.py` (+ `qa_validator.py`, `stream_order14.py`) | 60/60 valid; 10/11 streams (H-4); 44/44 refused; 10/10 named limits |
| `m1_screen.mjs`, `d2_probe.mjs`, `c2_probe.mjs` | 3/3 redacted; 10/10 + H-7; 8/8 |
| `synth_tree.py` (+ `synth13.py`) | 513 committed files, **0 data findings**: the 67 hits are code and tests (denylist, negative values). Secret scan: 1 hit, the base-32 ID alphabet in `ids.ts:44` (false positive). `env.example` holds placeholders only |

## 9. Limits
- **Offline and static.** No network, packages, model or API calls. Synthetic data only. The SQL was not executed; that waits for WP-14.
- **Independence.** My validator, rules and engine are my own code, but they read the same contract text as the authors' code. I upgraded my rules to v1.4 from the table's words, not from the vectors. A shared misreading stays possible.
- Bengali is structural only (FA-8). LIVE gates are not measured. I did not review T-033 or T-034 (T-036).

---

### Handbook §7 report

```
REPORT T-035: QA re-check of T-032 (contracts v1.4, eval set v1.3, API contract v1.1, the Phase A Minors)
Status: DONE
Summary: Independent re-check of main at 26db580. Every finding in scope is CLOSED, including T05-M1 to M4. G-3 has a
  residual (H-1). 0 Blockers, 0 Majors; 3 new Minors (H-1 unplaced preferred hospital not recorded; H-2 EMERGENCY text
  not pinned in PlanEvent; H-3 empty emergency_number turns an emergency turn into an error) and 6 Nits. Verdicts:
  contracts v1.4, T-032a code, T-032b code and API v1.1 PASS WITH MINORS; eval set v1.3, eval runner and the authors'
  gate PASS.
Files: ops/reviews/T-035-review.md (new). Scripts and outputs in /private/tmp/claude-501/s/959422295605/scratchpad/T-035/.
  ops/reports/T-035.md was not written: this run's hard rule allows writing the review only; this block is the report.
Acceptance criteria:
  - Every in-scope finding has a status with my own evidence: met (§1, 49 rows covering every listed ID).
  - Verdicts per area: met (§0).
  - Counts for every script; scripts and outputs kept: met (§8).
Decisions I made: H-2 and H-3 rated Minor (safety hardening; no real users before G1). C-33 read as T-032b's open calls,
  because it is not in DECISIONS.md yet.
Open questions:
  - CEO: H-3, fail at start-up or render without the India sentence? Recommendation: start-up refusal.
  - CEO: confirm C-32 (1)–(3) and T-032b decisions 2, 5, 8 and 9 (§5). Recommendation: accept, with H-1 fixed in WP-16 part 1.
Risks and caveats: SQL static only; my code reads the same contract text as the authors'.
Verification done: §2–§4, §7, §8. Worktree removed; .git/config unchanged; nothing committed.
Suggested next tasks: H-1 in WP-16 part 1; H-2 and H-3 before WP-16 part 2; nits H-4 to H-9 and Y-3 in contracts
  v1.5 / API v1.2.
```
