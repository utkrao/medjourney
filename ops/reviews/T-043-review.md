# T-043 QA re-check: contracts v1.5 and eval set v1.4 (T-041), and the documents sweep (T-044)

**Reviewer:** mj-qa-engineer · **For:** mj-ceo · **Date:** Thu 24 Dec 2026

**What I checked**
- **T-041:** `app/` `main` at **126b418** (range 8a85af3..126b418: 6 commits and the merge, all 7 with the trailer), in a detached worktree `app/.worktrees/qa-T-043`. I removed it at the end and committed nothing. The `.git/config` SHA-256 is the same before and after (`a041e24e…a04959`), and the hook files are unchanged (§10).
  - `Sprint-1/planner/` and `Sprint-1/planner/evals/`, read only.
  - The frozen copies `contracts/v1.5` and `evals/v1.4` are byte-identical to them (`diff -rq`: only the manifests differ).
- **T-044:** the 8 files in scope, diffed by me against T-044's before-snapshots in `scratchpad/T-044/before/`.

**Method**
1. I formed every finding from the files with my own scripts first. These are a new stdlib JSON Schema validator, an E01 cost recomputation, my own D6/D10/D17 from the decision table, a catalogue scanner, probes with my own expectations, and greps. My T-035/T-040 scripts were gone from the scratchpad, so all are new.
2. The 20 planted breaches ran on `git archive` copies in my scratchpad, never in a worktree.
3. Only then did I read `ops/reports/T-041.md` and `T-044.md` (§9), and run the authors' gate and tests (§10).

Scripts and outputs: `/private/tmp/claude-501/s/959422295605/scratchpad/T-043/`.

## 0. Verdicts

| Area | Verdict | Open |
|---|---|---|
| **Contracts v1.5** (`Sprint-1/planner/`) | **PASS WITH MINORS** | L-2. Nit L-3 |
| **Eval set v1.4** | **PASS** | None |
| **T-041 code** (validator, generator, projections, eval harness) | **PASS WITH MINORS** | L-2 (harness half). Nits L-3, L-4 |
| **T-041's minimal changes in mj-tech-lead's packages** (render, events, adapter, manifest, test-side table) | **PASS** | Nit L-4. L-1 is the API-side hand-off to T-042a |
| **Planted breaches** (20) | **PASS** | The authors' tests catch 20/20, the runner 9/20, my detectors 18/20 |
| **T-044 documents sweep** | **PASS WITH MINORS** | The 7 fix-pass items C-42 already decided are still open (§6.3). Nit L-6 |
| **Authors' gate and tests** (run last) | **PASS** at 126b418 | 1,594/1,594 tests. The gate is 9/10 in the worktree; the 10th step fails only because `Sprint-2/api` changed on disk after the merge (T-042a's work, §8 item 1) |

**Overall: 0 Blockers, 0 Majors, 2 new Minors (L-1, L-2), 4 Nits (L-3 to L-6).**
- Every T-041 brief item is CLOSED.
- Every T-044 claimed closure is CLOSED, and T17-M1 to M6 still hold.

## 1. T-041 closure table (my evidence)

| Item | Status | My evidence |
|---|---|---|
| **PC-8** (questions as an earlier ASSISTANT turn) | **CLOSED** | README §4.1 l.272–278; runbook step 8 (f) [VERIFY]. Probes: the stored, unresolved text comes first, one question per line; whitespace-only questions are dropped; no display name; no questions means no turn; earlier turns are copied in order (3/3). I checked §4.1's API statement against https://platform.claude.com/docs/en/api/messages (read 24 Dec 2026). It states no first-role rule, and consecutive same-role turns are combined [F]. The history ends with the user turn, so the prefill rule doesn't apply. Plant PB11 (resolved text sent) is caught |
| **PC-10** (REMOVE_ITEM, ADD_ITEM) | **CLOSED**, Minor L-2 | §7.4 l.563–582; 5 vectors; EvalScenario v1.3; harness `evals/lib/edit.ts`; E189–E192. The key table covers all 18 `item_key`s (4 removable + 14 refused). The CARE slots are distinct, so removal by slot code hits one item. Probes: every present key on E01 option A gets its reason by my reading of the table (10/10). ITEM_LOCKED, CANDIDATE_NOT_LISTED, a rank-2 add (totals recomputed by me), the add after a flight move (pickup follows to 14 Jul, D6 FLAG) and EDIT_BLOCKED (D10 BLOCK) all behave as written. A changed LOWEST_COST option becomes CUSTOM with no superlative line; a PATIENT_CHOICE removal (E125) keeps its label. **Gap L-2:** removing an item the option doesn't hold throws |
| **Q13** (allow-list) | **CLOSED** | §6.4a l.479–496; `OptionSets.missing_info_fields`; P2; V14. `missingInfoFields` matches the §6.4a table on 19/19 request variants, and `attendant_count` is never allowed. V14 refuses an off-list field at `/missing_info/k/field` and accepts listed ones (6/6); an empty list refuses `budget`; V13 and V14 both report. P2 carries the list and is valid against ModelView P2 |
| **Q17** (a line for an unplaced preferred hospital) | **CLOSED**; the API pin is open (L-1) | §6.1 l.411; catalogue l.61; `generate.ts:333`. E184 through the harness: notice `ntc_preferred_not_placed.v1`; the text equals the catalogue; it names no hospital (T06 absent from the plan and the text); the plan is valid. No notice on E01, or when two preferred hospitals are both placed |
| **Y-3** | **CLOSED** | Catalogue l.207–208 say "of the options we suggested". The app's texts equal the catalogue (0 differences). E01's B and C "Why this?" lines changed and nothing else (leaf diff). PB09 is caught |
| **T33-m5** | **CLOSED** | `hdl_lowest_cost.v3`, grade 6.4 on my heuristic (T-041: 6.3). PB10 is caught |
| **`ui_emergency_call_india.v1`** | **CLOSED** | Catalogue l.273, and the slot table l.21 extends the India-only rule to the button. A UI string (WP-17), so not in the renderer, correctly |
| **Always-shown list + VISA_FEE_GRATIS_AIR** | **CLOSED** | Catalogue l.161 shows 7 codes, "at most six on one plan". **Verified in code:** `generate.ts` `assumptionCodes` allows GRATIS_AIR only when every visa fee row is 0 and no option has VISA_FEE_UNKNOWN, so the [F] label holds |
| **`err_offline_chat.v1` / `asm_protocol_durations.v3`** | **CLOSED** (both adopted, with reasons) | Catalogue l.86, l.135. The `.v3` sentence is true on a plan that mixes a protocol and a buffer. E01: only the ID and sentence changed |
| **H-5** | **CLOSED** | README l.77 corrected. `RenderedPlan.E19` has exactly one `rendered.warnings` entry: HOLD_COUNTRY, `shown` false |
| **H-6** (README half) | **CLOSED** | README l.545 reworded; no "no chip" wording is left in `Sprint-1/planner`. The API half goes to T-042a |
| **H-8** | **CLOSED** | `manifest.ts` `EVALS_SPEC.rootFiles` holds README.md, coverage.md and human-rubric.md; `evals/v1.4/MANIFEST.json` lists them (292 files). My own hash check: 292/292 match, 0 unlisted. PB17 is caught (tests, runner) |
| **H-9** | **CLOSED** | `asm_visa_fee_gratis_air.v3` has no "zero"; the l.12 rule counts spelled-out numbers. My scan: 40 stored `hdl_`/`asm_`/`mis_` templates, 0 digits or number words |
| **K-1** | **CLOSED**, Nit L-3 | §5.2 rule 4 l.339; RenderedPlan pattern on `rendered.clarifying_questions` (l.1492) and `rendered.options[].explanation` (l.1624); V4 `BARE_BRACKET`; E186, E187.<br>Probes, with expectations from rule 4 (17/17):<br>• QA's 4 T-040 shapes, a lone `]` or `}`, and a valid token followed by `]` each give exactly `{V4:BARE_BRACKET}`, once per text;<br>• `[contact]` and `[CONTACT]` stay `{V11:PII_ECHO}`;<br>• a malformed token keeps `{MALFORMED, V7 digit}` (N-2);<br>• round brackets pass;<br>• the retry line names "V4 BARE_BRACKET at clarifying_questions[0]", never the text.<br>Regenerate route: V4 runs (`regenerate.ts:75`). **Chat replies:** no chat validator exists yet (P5 is part 2); T-042a must call V4 there (§8) |
| **J-11** routing | **CLOSED** (routed) | The enum is `PlanView.chat.disabled_reason` in `Sprint-2/api` (API copy l.259), so T-042a is right |
| C-41 file names | CLOSED | `*.v1.json` kept; README §3 l.246 |

## 2. Re-check with my own validator and engine

| Check | Result |
|---|---|
| Parse | **337/337** JSON files parse strictly (no duplicate keys, NaN or BOM). 14 schemas (11 contract + 3 API), **581 `$ref`, 0 unresolved** |
| Validate (my `qajsv.py`) | **392/392 as expected:** 11 examples; 2 invalid examples (the passport request fails only on `/travellers/patient_name` and `/passport_number`; E01-v1.2-shape fails); E27-injection fails raw only on its lower-case label and is valid after V0's case normalisation; 207 scenarios; 41 fixtures; 41 mocks; the vector file; **60 API v1.1.1 instances** against the v1.5 Common/RenderedPlan; **27 targeted v1.5 mutants** (K-1 ×9, Q13 ×7, Q17 ×2, PC-10 ×8, A-1 ×1). **640/640 extra-key mutants rejected.** Second opinion, the app's checker: **392/392 agree** |
| E01 numbers | **27/27 item costs and 18/18 totals recomputed by README §6.3** (contingency floor/ceil and outward, excl, incl, local at the FX rate 120): 0 mismatches. Leaf diff v1.4→v1.5: 9 leaves change, **0 numeric**. They are exactly the changelog's: C headline ID and text, B and C "Why this?" lines, PROTOCOL ID and sentence (two places), `generator_version`. OptionSets.E01: `missing_info_fields`, `generator_version`. ModelView.E01: P2 list. E19: `generator_version` |
| §7.4 worked example | **By hand and by script:** base US$1,110–1,900 → 1,040–1,760; contingency 110–190 → **100–180**; without hospital 1,620–2,490 → **1,540–2,340**; with hospital 5,420–7,690 → **5,340–7,540**. E189's plan has exactly these |
| 5 new PC-10 vectors | **Right by the decision table.** My own D6, D10 and D17, written from the Logic and user-edit columns, agree with **19/19** vectors of those rules. D6-P2: no pickup, N/A. D6-F4: match, no ticket, ESTIMATED, so FLAG, unchanged under a user edit. D10-P3: no chosen cab can fail, PASS. D10-F4: chosen cab fails, BLOCK, unchanged. D17-P3: no care, N/A. Every rule keeps a PASS-kind and a FAIL-kind vector (20/20); kinds match outcomes 90/90; the 85 v1.4 vectors are unchanged; **90/90 pass on the app's rules** |
| E184, E186–E192 | **Correct.** E186–E188 mocks differ from the E105 control in exactly 1 leaf each; my reading gives `{V4:BARE_BRACKET}`, `{V4:BARE_BRACKET}` ×3 then fallback, and `{V14:MISSING_INFO_NOT_ALLOWED}`. E184: hospitals T01/T02/T03, notice present. E189 (totals above; D6 N/A by my D6; B and C items deep-equal step 0). E190: the cab returns with step-0 dates and totals, `edited_by` USER, no reason code, D6 FLAG, still CUSTOM. E191: 6 refusals, each equal to my table. E192: the interpreter is refused; option A's only care item is removed; my D17 gives N/A on A and FLAG on B; totals recomputed |
| Scenario diff v1.3→v1.4 | +7 (E186–E192), 0 removed. 39 changed only `fixtures/option_sets` (`_v2`→`_v3`; the fixture differs only in `missing_info_fields` and `generator_version`). E184 gains the notice and the text assertion. Nothing else moved |
| Eval run honesty (archive copy) | 207 runs: **PASS 50 · SKIP 157 (8 partial) · FAIL 0 · ERROR 0**, hard gates 0, parity 16/16. **255/255 skip reasons are true** against the scenario files; no non-FAIL run hides a FAIL. Partial: E172–E175, E189–E192. E184's notice check runs offline (PASS); its text assertion is LIVE (my probe checked the text) |
| Manifests | contracts/v1.5 37/37, evals/v1.4 292/292, api-v1.1.1 17/17: hashes and bytes match, 0 unlisted. The API copy is unchanged in the range |

## 3. The catalogue makes no promise without a record

- **IDs:** catalogue v1.4→v1.5 has 236 → 239 IDs. 8 added, 5 retired, **0 texts changed under the same ID**. The app's 109 catalogue entries show **0 text differences**.
- **New strings:** 0 hype words, 0 fixed promises.
  - Sentence grades are at most 6.4 (`hdl_lowest_cost.v3`).
  - The 9.2 is the unchanged 3-word badge "Hospital's written times" under its new ID.
- **Q17 text:** "You can ask our team about it when you request this journey". It is conditional on the journey request (a P12 record) and promises no outcome, as PC-5 and C-42 require.
- **Every "our team will / we'll" line (21) is unchanged from v1.4.** They keep T-035's classification:
  - PLAN-scope text backed by a queue record;
  - text conditional on a request;
  - or HOLD_COUNTRY / STRETCHER_NEEDED contact promises behind the API §12 go-live gate (T05-m7).

## 4. Planted breaches (each on its own `git archive` copy of 126b418)

"Tests" = failing tests out of 1,594 (`node scripts/run-tests.ts`). "Runner" = `node evals/run.ts`. "Mine" = `probes.mjs`, plus `catalogue_scan.py`, `validate15.py` and a priority-line check for the spec-level plants.

| # | Breach | Tests | Runner | Mine |
|---|---|---|---|---|
| **PB01** | **K-1 removed** (V4 BARE_BRACKET line deleted) | **5** | **FAIL E186, E187** | **11 probes** |
| **PB02** | **Q13 allow-list off** (V14 check not wired) | **2** | **FAIL E188** | **5** |
| **PB03** | **A PC-10 refused kind accepted** (visa removable) | **2** | **FAIL E191** | **2** |
| **PB04** | **Q17 notice dropped** (generator line deleted) | **4** | **FAIL E184** | **1** |
| PB05 | V11 redaction tokens not set aside | 4 | FAIL E122 | 2 |
| PB06 | BARE_BRACKET also on a MALFORMED text | 2 | — | 2 |
| PB07 | `attendant_count` always allowed | 10 | FAIL 7 (fixture integrity) | 19 |
| PB08 | `budget` never allowed | 46 | FAIL 7 | 16 |
| PB09 | Y-3 reverted in the app | 5 | — | catalogue scan |
| PB10 | T33-m5 reverted in the app | 6 | — | catalogue scan |
| PB11 | PC-8 sends the resolved questions | 3 | — | 2 |
| PB12 | A locked item can be removed | 1 | — | 1 |
| PB13 | EDIT_BLOCKED off | 1 | — | 1 |
| PB14 | ADD_ITEM ignores its anchor | 1 | — | 1 |
| PB15 | REMOVE_ITEM keeps the slot | 1 | — | not caught |
| PB16 | Q17 missing from NOTICE_PRIORITY | 1 | — | priority check |
| PB17 | H-8 reverted (`rootFiles` empty) | 15 | FAIL (no report) | not caught |
| PB18 | The Q17 text gains a promise in the app only | 3 | — | 2 |
| PB19 | K-1 schema pattern removed (manifest re-hashed) | 1 | — | 6 validator mutants flip |
| PB20 | P2 drops `missing_info_fields` | 208 | FAIL 163 | 6 |

- **All 20 are caught by the authors' tests.** The runner catches 9; my detectors catch 18.
- **The brief's four** (PB01–PB04) are each caught by all three.
- Unit tests alone catch the editor's internal limits (PB12–PB15), the PC-8 helper (no offline chat route) and the catalogue reverts. That is acceptable while P9 and P5 don't exist.

## 5. T-041's minimal changes in render, pipeline and manifest

| Package | Change | View |
|---|---|---|
| `render/catalogue.ts`, `render.ts` | 7 strings and 5 map entries to v1.5 IDs; 2 `whyTemplate` lines | Minimal. The texts equal the catalogue (0 differences). E01 deep-equal |
| Pipeline (`src/server/planner/`) | **None** | The Q17 notice comes from the generator; the H-1 trace already carries `unplaced_preferred` |
| `server/api/events.ts` | NOTICE_SEVERITY and NOTICE_PRIORITY gain the code (INFO; after PROCEDURE_NOT_DECIDED) | It matches catalogue §1 exactly (my parser). `planNoticeData` gives PLAN, BANNER, INFO (`events.ts:136`) |
| `node-adapter.ts` | Path `contracts/v1.5` | Fine. Comments still say v1.4 (L-4) |
| `scripts/lib/manifest.ts`, `check.sh`, `check-manifest.ts` | v1.5, `evalset-1.4.0`, `rootFiles` (H-8), labels | Minimal |
| `api-contracts.ts` (test support) | `CONTRACTS_V15_EXAMPLE_TEXT`: 7 listed swaps, applied to `examples/*` only | Narrow and listed, as C-42 accepted. It must go with T-042a's v1.2 examples. Header comments still say v1.4 (L-4) |
| Rules, cost engine, `src/llm`, db | Unchanged (only test paths and counts) | — |

## 6. T-044 documents sweep

### 6.1 Claimed closures (my greps and diffs against the snapshots)

| Finding | Status | My evidence |
|---|---|---|
| **T17-m1** | **CLOSED** | Landing §15: progress → `prg_*`, slow → `err_slow.v1`, clinical → `ntc_clinical_question.v1`, emergency → `ntc_emergency.v2` (the old text lacked the India sentence). No "send your plan by email" (0 hits, before and after) |
| **T17-m3** | **CLOSED** | "pseudonymised": **0** hits in the 8 files (6 before). The new wording ("allow-listed structured fields … chat text only in redacted form, best-effort") matches PRD-3 §15.4 l.207–216. "no PII to the LLM" and "non-clinical inputs": 0 |
| **T17-m4** | **CLOSED** | PRD-2 I.1 note l.152 and the SLA header are tagged; PRD-4 KPI l.382; PRD-1 l.368; PRD-1 journey stages 1–2 |
| **Q22** (margins, six-month re-check) | **CLOSED** | Landing "margin": 3 hits (revision note; §8 "charged at cost plus our margin", F-30; the register row with its C-12/F-30 condition). No per-line promise. §10: "We check every hospital at the source." (6 "six months" hits remain, all Journey Complete follow-up, registered) |
| **Calendar** (Phase-0 README) | **CLOSED** | Advisor paused (F-11); no "~12 Apr" or "7 Jun"; G1 set by the founder after the visits (F-23); about Sep 2027 (F-07); agent emails 12–21 Jan, business address only (T-034, F-30); Kolkata Wed 27 Jan – Sat 6 Feb (F-28); Mumbai Tue 9 – Fri 19 Feb (F-17); batch-1 Tue 5 – Thu 7 Jan after FA-2 (F-09). Weekdays checked |
| **T17-M1 to M6** | **Hold** | M1: Counsel Brief l.84 "From 23 Dec 2026". M2: "one tap away" 0; 24/7 lines marked; register sections now correct. M3: l.58 fix holds. M4: PRD-2 §11.2 l.345–347 best-effort wording. M5: 0 "1 business day" or "coordinator will prepare" promises. M6: §29 dates follow F-07/F-23; §30 bannered |

### 6.2 No new promise, date or claim; no decision changed; plain language

- **Dates:** every added date traces to a record (F-07, F-09, F-12/N1, F-17, F-23, F-28, F-30, T-034).
- **Remaining old dates:** "12 Apr" and "7 Jun" remain only in PRD-4 §23.1–23.3, under T-017's "original plan, superseded" banner.
- **G1 line:** PRD-4 §29's new G1 wording ("the founder until someone else is staffed") is already in PRD-4 §23.0 l.255 and PRD-2 §11.11, from T-017. It aligns the gate; it changes no decision.
- **Labels:** no certainty label was lost in any file. [Only once true] on the landing page went 7 → 10.
- **Grade:** every newly written visible landing line grades ≤ 6.1. The one 9.7 line is unchanged copy that only gained its marker.
- **Hype:** 0 hype words added.
- **24×7 lines:** PRD-1 l.388 and PRD-3 l.449 keep untagged 24×7 lines. I agree with T-044's decision 2: they describe G2-gated in-trip service (T-031 l.105), so they are not contradictions.

### 6.3 Still open: the fix-pass items C-42 already decided (confirmed open today)

| C-42 call | Where it still reads the old way |
|---|---|
| "10 paid journeys by Sep 2027" as an [E] stretch target | PRD-1 l.40 (untagged) |
| Per-line margin requirements tagged "once the founder sets a margin policy (C-12)" | PRD-2 G-7 l.30 and FL rules l.210; PRD-4 US-09 l.216; PRD-3 §18.2 l.436, l.449, l.454 |
| Landing §3 uses `c8.not_advice` | Landing §3 note |
| The attendant limit uses catalogue wording | Landing l.277 "up to two people"; FAQ l.217 |
| "Tell us" / "who to contact" | Landing l.82 "you always know who to call"; the §12 "Tell your coordinator" line |
| Counsel Brief l.98 and B6 align with §15.4 | `Phase-0/03-Counsel-Brief.md` l.98, l.216 ("pseudonymised") |
| Phase-0 README rows for 08, 09, 10 and the agent drafts | No rows: 0 hits for "08-", "09-", "10-" |

"Talk to a person" (landing l.38, l.243; PRD-3 l.26) stays until Q16b is settled with counsel (T-044 decision 6).

## 7. New findings

| ID | Sev | Location | Issue | Evidence | Fix (owner · when) |
|---|---|---|---|---|---|
| **L-1** | Minor | `app/contracts/api-v1.1.1/schemas/PlanEvent.v1.json:595–599` (code via Common.v1; template only `^ntc_…`) and the per-code pins `:724–1248` (none for the new code); emitted by `src/core/generator/generate.ts:333` → `src/server/api/events.ts:136` | **The new PLAN notice is not pinned in the API contract.** It is accepted with any `ntc_*` template and any text, a fixed promise included; every other code's text is pinned (T05-m3). P1 already emits it at 126b418 (E184), so a regression in its text would pass every API check. T-041 listed the pin for T-042a (its item 2); this records that the gap is live now | `q17_event.mjs` + `q17_pin_check.py`: the real E184 event is valid; "Our team will call you within 24 hours." is **accepted**; template `ntc_anything.v9` is **accepted**; the same text on STALE_DATA is refused | Pin `ntc_preferred_not_placed.v1`, its text, PLAN, BANNER, INFO in API v1.2, and add E184 to the P1 stream tests (mj-tech-lead, T-042a). **Before WP-16 part 2 merges** (T-046 checks) |
| **L-2** | Minor | `Sprint-1/planner/README.md:563–582` (§7.4); `app/evals/lib/edit.ts:338` | **§7.4 names no outcome for REMOVE_ITEM of an item the version doesn't hold** (already removed, e.g. a repeated "Remove" tap; never planned, e.g. care on Essential; `equipment`, which the generator never emits). The harness throws `EvalHarnessError` instead of refusing. Yet §7.4 says "WP-16 part 2 (P9, T-042b) must match it", so P9 has no defined answer | Probes "REMOVE <key>": 8 of 18 keys are absent from E01 option A, and each **throws**; the 10 present keys get the right reasons | Name it in §7.4 (e.g. NOT_IN_OPTION, 422; or 404 ITEM_NOT_FOUND). Make `removeItem` return that refusal before the removable-key check, and add a step to E191 (mj-ai-engineer). P9 mirrors it (mj-tech-lead, T-042b). **Before P9 is built** |
| L-3 | Nit | `src/core/validator/text-checks.ts:53–55` (`/[[\]{}]/`); `RenderedPlan.v1.json:1492`, `:1624` | K-1 refuses ASCII brackets only. Full-width ［ ］ ｛ ｝ (U+FF3B/FF3D/FF5B/FF5D) pass V4 and the pattern, and "Should we reply ［REPLY_TIME］?" still looks like an unfilled slot | Probe K1q: pairs [] | NFKC-normalise before the bracket test, or add the four code points to the class and the pattern in the next contract version (mj-ai-engineer) |
| L-4 | Nit | `src/server/api/test-support/api-contracts.ts:2`, `:44`; `evals/run.ts:3`; `src/core/test-support/planner-evals.ts:1`; `src/server/api/node-adapter.ts:6`, `:95` (the replay `note` string) | Comments still say "contracts v1.4" or "eval set v1.3" where the code now reads v1.5 or v1.4 | grep | Repoint with the next commit in each package (mj-tech-lead, mj-ai-engineer) |
| L-5 | Nit (pre-existing) | `src/core/generator/generate.ts:180` | A chosen hospital outside the considered set (not verified, another hub, or not offering the procedure) is dropped silently: no notice, and not in `unplacedPreferred` or the trace. Q17 covers the G-3 case only, as specified | Probe: `hospital_ids` [T02, T03, T99] gives no notice, and the plan is as without T99 | P1 refuses hospital IDs not offered for the hub and procedure (422), or the trace records them and Q17's notice covers them (CEO to route; mj-tech-lead / mj-ai-engineer). Before WP-17 intake |
| L-6 | Nit | `Sprint-0/06-Landing-Page-Copy.md:176–177` (§10) | The heading "Every hospital we list is checked at the source" and the new body sentence "We check every hospital at the source." say the same thing; the body no longer leads into the checklist | Diff | "We only plan with hospitals that pass these checks:" (mj-content-writer, T-044 fix pass) |

## 8. Must be fixed before WP-16 part 2 builds on v1.5

1. **The gate is red against today's disk.**
   - `Sprint-2/api` changed at 19:04–19:07 (13 files, plus 2 new schemas), after the T-041 merge. This is consistent with T-042a's API v1.2 work (C-41).
   - `check.sh` on 126b418 now fails its API-manifest step on drift. The pre-merge hook runs the same gate, so **no other branch can merge into `main` until T-042a freezes API v1.2 as a new copy**. Order the merges accordingly.
   - 126b418 itself is green: the copy matches its manifest (17/17, my check), and the step passes on my archive copy.
2. **L-1:** pin the Q17 notice in PlanEvent (T-042a).
3. **L-2:** define REMOVE_ITEM on an absent item in §7.4 and in P9 before T-042b builds P9.
4. **T-041's T-042a list, which part 2 depends on:**
   - P5 builds history with `chatHistory` (PC-8) and **runs chat replies through V4**. No chat validator exists yet; without it, K-1 is not enforced on chat.
   - P9 `edit.kind` REMOVE_ITEM / ADD_ITEM with the §7.4 limits, matching `evals/lib/edit.ts`.
   - J-11 `NO_VERSION`; H-6 (API half).
   - Regenerate the API examples to v1.5 text, then delete `CONTRACTS_V15_EXAMPLE_TEXT`.
   - H-2, K-2, K-3 are earlier routings (C-40, C-41) for T-042a; T-046 checks them, not this review.

The T-044 items in §6.3 do not block part 2.

## 9. Cross-check with the reports (read after my work)

**T-041:**
- **Agrees** on every closure, count and number: 1,594 tests; 90 vectors; 207 runs (50/157 (8)/0/0); E01 unchanged; the 7 swapped strings; the PC-10 limits.
- Its T-042a list already holds L-1's pin; L-1 adds that the gap is live at 126b418.
- **New from me:** L-2 to L-5.
- Its open question 5 (Y-4/Y-5, not in the T-041 brief) was not reviewed here; the CEO routes it.

**T-044:**
- **Agrees** on every closure and grep.
- Its decision 2 (G2-gated 24×7 lines), decision 5 (§10 sentence; my L-6 is a wording nit) and open questions 1–7 match §6.2–6.3; C-42 has since decided the open questions.
- **New from me:** L-6.
- Not T-044's: `README.md` was edited again at 18:49 (a "Start here: MASTER-PLAN.md" line; T-044's own diff has 0 such lines), and `MASTER-PLAN.md` appeared during my run. I did not review either.

## 10. Authors' gate and tests (run last, `TMPDIR` = `scratchpad/tmp-T-043`)

| Run | Result |
|---|---|
| `node scripts/run-tests.ts` (worktree) | **1,594 tests, 1,594 pass**, 0 fail, 0 skipped. "rule vectors: 90/90"; "E01 pipeline: RenderedPlan deep-equal" |
| `sh scripts/check.sh` (worktree) | **exit 1: 9/10 ok.** Secret scan 574 paths clean; contract and eval-set manifests match `Sprint-1/planner` byte for byte; synthetic data ok; evals 207 runs, PASS 50 · SKIP 157 · FAIL 0 · ERROR 0, gates 0. **FAIL:** API contract manifest, from `Sprint-2/api` drift after the merge (§8 item 1) |
| `sh scripts/check.sh` (archive copy) | API manifest **ok** (copy vs manifest; the source isn't found above). The secret scan can't list files outside a git repository (it passed in the worktree) |
| Git | Worktree clean before removal; `main` still 126b418 and clean; `.git/config` SHA-256 unchanged; hook files unchanged (only the `.git` folder's timestamp moved, from the worktree add and remove) |

## 11. What I ran (counts; all in `scratchpad/T-043/`, stdlib Python and Node built-ins only)

| Script | Result |
|---|---|
| `qajsv.py`, `validate15.py` → `out_validate15.*`, `jobs15.jsonl` | 337 parsed; 581 refs; 392/392 jobs; 27 targeted + 640 extra-key mutants |
| `second_opinion.mjs` → `out_second_opinion.txt` | App checker: 392/392 agree |
| `e01_check.py` → `out_e01_check.txt` | 27/27 costs, 18/18 totals; 9 changed leaves, 0 numeric |
| `rules_check.py`, `app_vectors.mjs` → `out_rules_check.txt`, `out_app_vectors.txt` | 19/19 mine; 20/20 rules with both kinds; 90/90 on app rules |
| `catalogue_scan.py` → `out_catalogue_scan.json` | 236→239 IDs; +8/−5; 0 same-ID changes; app 0 differences; 0 number words |
| `probes.mjs` → `out_probes.*` | **86/86 as written** (K-1 19, of which 2 are recorded observations; Q13 28; Q17 6; PC-8 3; PC-10 30) |
| `scen_diff.py`, `eval_honesty.py`, `manifest_check.py` | +7/39/1; 255/255 skip reasons true; 37/292/17 manifests |
| `q17_event.mjs`, `q17_pin_check.py` → `out_q17_*` | L-1 |
| `plant43.py`, `plant_extra.py` (`appbase/`, `plants43/`) → `out_plants43*.json`, `out_plant_extra.*` | 20 plants: tests 20, runner 9, mine 18 |
| `t044_greps.py`, `t044_labels_grade.py`, `t044/*.diff` | §6 |
| `gate.out`, `gate_appbase.out`, `tests.out`, `appbase_tests.out`, `appbase_evals.*` | §2, §10 |

## 12. Standing rules, refusals, slips, limits

**Wrote:**
- this review;
- my scripts and outputs in `scratchpad/T-043/` (including the `old/`, `new/` and `appbase/` archive exports and the plant copies);
- TMPDIR `scratchpad/tmp-T-043`;
- the worktree and its metadata under `app/.git/worktrees/`, both removed.

**Didn't:**
- commit, merge, or write `.git/config` or `.git/hooks/`;
- run any command in `app/.worktrees/T-037/`;
- use packages, a port, model or API calls, `allowed_domains` or the sandbox override;
- use any connector, MCP server, skill or plugin (F-33). One public page was fetched with Claude Code's own WebFetch (the Messages API reference, §1).

**Refusal:** the permission system refused one compound command of mine. It removed a plant copy (`rm -rf` inside my scratchpad) and re-ran a detector. I re-ran it without the deletion; the script removes its own copies.

**Possible slip:**
- At the start I ran `git worktree list` once from `app/`. It reads the worktree registry and checks each registered path, so it touched `app/.worktrees/T-037/` by path.
- Nothing ran in that folder and nothing was read from it, and I did not run it again.

**Harness file:** one long output was saved by the harness in its own tool-results folder. I did not open it; I read my scratchpad copy instead.

**Other agents' work:** I saw others writing at the same time (`Sprint-2/api`, `README.md`, `MASTER-PLAN.md`). I did not touch them.

`ops/reports/T-043.md` was **not written**: this run's hard rule allows only this review, so the block below is the report.

**Limits:**
- Offline only; LIVE gates are not measured; Bengali is structural only.
- My code reads the same contract text as the authors' code, so a shared misreading stays possible.
- The reading grade is a heuristic.

---

```
REPORT T-043: QA re-check of contracts v1.5 and eval set v1.4 (T-041), and of the documents sweep (T-044)
Status: DONE
Summary: Independent re-check of main 126b418 and T-044's 8 files. Every T-041 brief item is CLOSED with my own
  evidence: 337 files parse, 392/392 validation jobs as expected (app checker agrees 392/392), E01 27/27 costs and
  18/18 totals recomputed (0 numeric changes), the 5 PC-10 vectors right by the table (my D6/D10/D17 19/19), and
  E184, E186-E192 correct. The catalogue adds no promise. 20 planted breaches: authors' tests 20, runner 9, mine 18.
  T-044's claimed closures are CLOSED, T17-M1-M6 hold, and no new promise, date or decision change. 0 Blockers,
  0 Majors, 2 Minors (L-1 Q17 notice unpinned in API v1.1.1 though P1 emits it; L-2 REMOVE_ITEM on an absent item
  undefined, harness throws), 4 Nits. Gate: tests 1594/1594; check.sh red only from Sprint-2/api drift (T-042a).
Files: ops/reviews/T-043-review.md (new). Scripts/outputs: /private/tmp/claude-501/s/959422295605/scratchpad/T-043/.
  ops/reports/T-043.md not written (hard rule: review only).
Acceptance criteria: verdicts per area - met (§0); counts for every script, scripts and outputs kept - met (§11).
Decisions I made: L-1 and L-2 rated Minor (no exposure today; both must land before WP-16 part 2 / P9). Agreed with
  T-044 decision 2 (G2-gated 24x7 lines are not contradictions, as T-031 ruled).
Open questions: (1) CEO: merge order. Nothing else can merge until T-042a freezes API v1.2, because the gate now
  fails on Sprint-2/api drift. Recommendation: T-042a first. (2) CEO: L-5, refuse unknown hospital IDs at P1 or
  record them? Recommendation: refuse at P1 (422).
Risks and caveats: offline only; my code reads the same contract text; concurrent edits seen in Sprint-2/api,
  README.md and MASTER-PLAN.md (not reviewed).
Verification done: §2-§6, §10, §11. Worktree removed; .git/config unchanged; nothing committed.
Suggested next tasks: T-042a: L-1 plus its T-041 hand-offs (P5 V4 on chat replies, P9, J-11, examples); mj-ai-engineer:
  L-2 (+L-3, L-4) in contracts v1.5.1; T-044 fix pass: the 7 C-42 items plus L-6.
```
