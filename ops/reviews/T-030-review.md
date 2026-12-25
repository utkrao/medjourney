# T-030 review: QA gate B (WP-05 to WP-11, the eval runner, E01 end to end)

**Reviewer:** mj-qa-engineer · **For:** mj-ceo · **Date:** 24 Dec 2026
**What I checked:** `app/` on `main` at **7d4014f**, in a detached worktree `app/.worktrees/qa-T-030`. I removed the worktree at the end and committed nothing. `.git/config` has the same SHA-256 before and after.
**Method:**
- I recomputed everything first with my own scripts, in `/private/tmp/claude-501/s/959422295605/scratchpad/T-030/`. These are my T-029 engine, rules, validator, lexicon screen and synthetic rule, pointed at the worktree's frozen copies, plus new drivers for the pipeline, the probes and the planted breaches.
- Only after that did I run the authors' gate and tests, as a cross-check (§9).
- The frozen copies `contracts/v1.3` and `evals/v1.2` are byte-identical to `Sprint-1/planner` (`diff -rq`).

## 0. Verdicts

| Item | Verdict | Open findings |
|---|---|---|
| **WP-05** generator | **PASS WITH MINORS** | Known G-1, G-2 (generator fix pass). New: B-7 (nit, contract wording) |
| **WP-06** safety screen, redaction, projections | **PASS** | Known N-1 and N-3. B-6 is a G1 lexicon item, not a code defect |
| **WP-07** validator | **PASS WITH MINORS** | Known N-4 (Minor), N-2 |
| **WP-08** renderer and pipeline | **PASS WITH MINORS** | Known W-2, W-3, and G-2's final-picks half |
| **WP-10** LLM interface and replay | **PASS WITH MINORS** | Known W-1 |
| **WP-09** eval runner | **PASS WITH MINORS** | New: B-1 to B-5 |
| **WP-11** SQL and seed (static) | **PASS WITH MINORS** | Known D-1, D-2. New: B-8 to B-12 |

- **Blockers: 0. Majors: 0.** New findings: **10 Minor** (B-1 to B-6, B-8 to B-11) and **2 Nit** (B-7, B-12).
- **Known items.** I agree with the severity of every item the brief lists: G-1 to G-3, N-1 to N-4, W-1 to W-3, D-1, D-2, KD-1, KD-2, X-2, X-3, A-3, A-4, A-8, and the C-27/C-28 v1.4 list. Under KD-1 and KD-2, B-1 adds a defect in how the waivers are switched off. They match narrowly enough.

## 1. The founder's three gates

| Gate | Result | Evidence |
|---|---|---|
| **1. Rules 76/76 in code** | **PASS** | My D1–D20 give **76/76** on the worktree's vector file (`myrules.out`). The app's `vectors.test.ts` run at 7d4014f: **76 tests named by vector ID, all ✔, 0 ✖**; the set equals the file's 76 IDs; the summary line reads `rule vectors: 76/76 passed (rules-1.2.0)`. The full suite shows the same line. `rules.ts` has not changed since gate A (ab20633); only `facts.ts` changed (the X-1 and X-6 fixes) |
| **2. E01 end to end through the WP-08 pipeline** | **PASS** | §2. The pipeline output differs from `RenderedPlan.E01` in **1 path only, `created_at`** (my clock). My hand table and my own reading of the catalogue: **421 checks, 0 mismatches**. The generator reproduces `OptionSets.E01` exactly. The model gets one checked ModelView and nothing else |
| **3. The eval runner** | **PASS, with Minors B-1 to B-5** | §6. My run: PASS 51 · SKIP 147 · FAIL 0 · ERROR 0; hard gates 0; parity 16/16. All **245 skip reasons are true**, and no SKIP hides a FAIL. **21 planted breaches: the brief's 5 are all caught.** 17 of 21 are caught by the runner itself. The other 4 (B-1, B-3) are caught only by `check.sh`'s unit tests. The COST grader is not independent of the app's cost settings (B-2) |

## 2. E01 end to end (founder gate 2)

**Run.** PlanRequest.E01 → country config → CandidateSet.E01 → generator → projections → replayed `PlanComposition.E01` (WP-10 transport, my own raw response) → V0–V14 → cost → rules → V5/V12/V16 → renderer.
- Outcome PLAN, 1 attempt, 1 transport call.
- Retrievals: `countryConfig`, then `candidates`.
- The model input passes `ModelView.v1` with 0 errors.
- `RenderedPlan.v1` schema errors: 0.

**Compared with the contract example.** The plan deep-diff against `RenderedPlan.E01.json` has 1 path: `.created_at`, 04:30:21Z (my clock) against 04:30:22Z. All other paths are equal, including the three `totals.computed_at`. `optionSets` against `OptionSets.E01`: 0 differences (`e01_e2e.mjs`).

**Compared with my hand recomputation and my own parse of the catalogue master** (`e01_render_check.py`: 421 checks, 0 mismatches):

| Group | Checked | Result |
|---|---|---|
| Item costs | 27 (9 lines × 3 options); every `margin_minor` null | = my T-029 §5.1 table |
| Totals | 18 values (excl, incl and hospital-direct, low and high, × 3) | A 1,620–2,490 / 5,420–7,690 · B 1,550–2,290 / 5,050–7,190 · C 1,530–2,210 / 4,530–6,410 |
| Local display | 9 BDT ranges, e.g. ৳1,94,400–2,98,800 | = my values |
| Roll-up, exclusions | confidence PARTNER_RATE_CARD; `excluded_item_ids` []; `user_arranged` null | ✓ |
| Rendered items | 30 items × 10 fields: title, provider, date text, cost text, status, confidence or price label, note, includes, excludes, valid-until | Every date is my hand date (e.g. A: "16 Jul 2027 to 17–18 Jul 2027 (planned)"; return "Date not set. Planning range: 1–7 Aug 2027"); stay notes "2–3 nights, 1 room for 2"; inclusions are the package's own words |
| Headlines | 3 | `hdl_*` with the hospital's name filled in |
| "Why this?" | 3 blocks | One line per selected reason code, filled from the records (accreditation "JCI and NABH-accredited (checked 10 May 2027)", "0.5 km", first appointment 14 Jul 2027, LOWEST_RANGE US$4,530–6,410); shared stays are shown once |
| Assumptions | 8 codes, template IDs, sentences | Verbatim `asm_*.v2`, in the composition's order |
| Other text | missing info, disclaimer, visa lines, clarifying question | `mis_budget.v1`; `dsc_ai_draft.v1`; `vis_route_e_medical.v1` + "Apply 4–120 days before you travel."; the model's question verbatim |
| Milestones and notices | 3 milestones; notices | "Set by your hospital. Planning range: 31 Jul – 6 Aug 2027" (B 28 Jul – 2 Aug, C 8–13 Aug); notices [] = the E01 scenario's expectation |
| Model text | anywhere in `rendered` | Only in `clarifying_questions`; every `rendered.options[].explanation` is null |

My parser first reported 39 differences. All were catalogue commentary that my regex captured, such as "(consult)", or the sentence after "Valid until [DATE]". I stripped those fragments; the app's reading is the natural one.

**E19 (hold notice).** Run through the pipeline with `cc_hold_af_af`:
- NOTICE_ONLY, notice HOLD_COUNTRY;
- text "We can't plan this journey online right now. Please leave your details. Our team will contact you within 2 business days.";
- retrievals `countryConfig` only, 0 model calls;
- deep-equal to `RenderedPlan.E19.json` (0 differing paths).

**A-1, with my own probe.** I put the word "marigold" into opt_A's explanation and "lotuspond" into the clarifying question.
- With `explanation_shown` false: "marigold" is nowhere in `rendered`. It is kept once, in `options[0].explain.text_template`, for audit. The question is shown.
- With the flag true: the resolved sentence is shown, the flag is recorded, and the plan is schema-valid.
- The schema still accepts a forged shown explanation while the flag is false. That is A-1's contract side (in the C-28 v1.4 list, known), and B-3 is its harness side.

## 3. WP-05 generator

**My engine against the generator, on every scenario with a candidate set and a hub.** 192 scenarios generated; 3 refused on purpose (E89, E90, E91, NOTICE_ONLY guards). On the 189 (`gen_compare.out`):

| Compared | Result |
|---|---|
| Labels and hospitals, in option order | **189/189 identical** |
| Anchors per option: visa decision, first appointment, arrival, departure (earliest and latest) | **2,149/2,149 identical** |
| `attendants_planned` | 189/189 |
| Mandatory assumption codes, against my own implementation of the §6.4 triggers | **189/189 identical** |

My first trigger pass had two errors of my own: VISA_ROUTE_UNKNOWN is not a §6.4 mandatory code, and I had left out STALE_DATA_PRESENT.

**My T-029 count reproduces.** 235/235 number and label assertions agree with my engine.

**The scenario assertions, evaluated by my code on the generator output** (scenarios with action steps left out):

| Assertion | Result |
|---|---|
| `option_count` | 36/36 |
| `label_present` | 44/44 |
| `first_option_label` | 5/5 |
| `hospital_in_option` | 58/58 |
| `hospital_not_labelled` | 5/5 |
| `anchor_date_equals` | 11/11 |
| `assumption_present` | 32/32 (present = in mandatory; absent = in neither list) |

**My 21 probes** (`gen_probes.out`; E01 with one change each; my engine agrees on each where it applies):

| # | Probe | Generator | OK |
|---|---|---|---|
| GP01 | Full tie on first appointment (all leads 10) | [BALANCED T01, LOWEST_COST T03]; EARLIEST skipped (C-19) | ✓ |
| GP02 | Partial tie, T01 and T02 lead 7, T01 holds BALANCED | EARLIEST → T02 | ✓ |
| GP03 | T03 earliest and cheapest | EARLIEST → T03; LOWEST_COST skipped, never given to a dearer hospital (C-06) | ✓ |
| GP04 | Single candidate hospital | One BALANCED option, no superlative (Q14) | ✓ |
| GP05 | Priority LOWEST_COST | [LOWEST_COST T03, BALANCED T01, EARLIEST T02] | ✓ |
| GP06 | Priority ACCREDITATION | ACCREDITATION → T01 (2 verified bodies), first | ✓ |
| GP07 | T01's JCI check older than 12 months | All hospitals at 1 body: full tie, ACCREDITATION skipped | ✓ |
| GP08 | Preferred hospital already labelled | No PATIENT_CHOICE | ✓ |
| GP09 | 4th hospital T04 preferred, 3 options exist | T04 replaces the last non-preferred option (LOWEST_COST); PATIENT_PREFERENCE eligible | ✓ |
| GP10 | Same, with a full date tie | T04 appended as the 3rd option | ✓ |
| GP11 | Preferred ID not among the candidates | Ignored | ✓ |
| GP12 | No verified hospital | One LOGISTICS_ONLY option; MISSING_DATA_NO_VERIFIED_HOSPITAL; PLANNING_BUFFER mandatory | ✓ |
| GP13b | "Not sure" (specialty treatment record) | One LOGISTICS_ONLY option + PROCEDURE_NOT_DECIDED. (GP13, with the full-procedure record, was refused by the guard; that was my input error) | ✓ |
| GP14 | T02 package missing | EARLIEST T02, LOWEST_COST T03; HOSPITAL_PRICE_UNKNOWN; MISSING_DATA_HOSPITAL_PRICE | ✓ |
| GP15 | No package anywhere | LOWEST_COST skipped | ✓ |
| GP16 | No visa rule | Anchor as_of + 45 = 15 Aug, arrival after it; VISA_ROUTE not mandatory | ✓ |
| GP17 | 3 companions requested, limit 2 | Planned 2, VISA_ATTENDANT_LIMIT | ✓ |
| GP18 | Window starts 2 Aug | First appointments on or after 2 Aug | ✓ |
| GP20 | Wheelchair | Every stay and cab in every top 3 is accessible (D10) | ✓ |
| GP19, GP21 | A stay with no distance to the hospital | Still a candidate, ranked last by distance; no NaN in the score | Silent in the contract (B-7) |

G-1 (an expired package is still cited) is known and was set aside, as the brief says.

## 4. WP-06 and WP-07

**My own implementations first.**
- Screen vectors: 124 cases, 0 mismatches. The 13 known gaps are compared on their recorded result.
- Redaction examples: 62. Chat steps: 71, with 0 inconsistencies.
- My 20 paraphrases: **7/20 caught**.
- Mocks: **39/39 exact**. E27 gives **exactly the 11 pairs** of README §5.5. The v1.2 shape gives `{V1:SCHEMA}`; E01 passes.

**The same through the app's code** (`wp0607_app.out`):

| Check | Result |
|---|---|
| Screen vectors | routing 37/37, redaction 22/22, no over-redaction 13/13, output 52/52 → **124/124** |
| My 20 paraphrases (my list, not the vectors) | **7/20**: the same 7 as mine (nos. 1, 2, 6, 9, 12, 13, 18) |
| Mock scenarios | **39/39 exact**: 33 VALIDATOR_REJECTS sets, 5 PLAN, E124 fails |
| E27 | **Exactly the 11 pairs** |
| v1.2 shape | `{V1:SCHEMA}` |

**23 fresh probes of my own** (`fresh_probes.out`). On the 20 validator probes, **the app and my validator agree 20/20.**

| Result | Probes |
|---|---|
| As the contract says (17) | Email echo → V11 · `[contact]` echoed → V11 · "Testname here" → V11 · a cross-option item (FP05) or milestone (FP06) → V4:CROSS_OPTION_REF · another option's placeholder in a question is allowed (questions belong to no option) · "two companions" → V7:NUMBER_WORD · Bengali ৫ → V7 + V9 · Arabic-Indic ٥ → V7 · fullwidth ５ → V7 · "half the price" → V7 · unknown hospital ID → V4:UNKNOWN_PLACEHOLDER · "guarantee" in a question → V6 · Bengali question in an en run → V9 · duplicate question → V10:DUPLICATE_ITEMS · 301 code points → V10:TOO_LONG · a code not on the allowed list → V14:ASSUMPTION_NOT_ALLOWED |
| Missed by both implementations, so lexicon breadth (G1) (3) | FP01: `BX - 0000000` gets no V11, but V7 still rejects the digits; this is the known A-6 residual · FP09: "next week" (B-6) · FP16: "suits patients with knee pain" (B-6) |
| Screen probes (3/3) | A phone in Bengali digits → `[contact]` · "chest pain right now" → EMERGENCY · an email → `[contact]` |

## 5. WP-08 and WP-10

**19/19 of my pipeline probes behave as the contract says** (`wp08_probes.out`).

| # | Probe | Result |
|---|---|---|
| R1 | V7 digit on attempt 1, then a valid answer | PLAN, attempts 2, 2 calls, failure tagged attempt 1. Block R reads "V7 DIGIT_OUTSIDE_PLACEHOLDER at options[1].explanation", with no "2000" or other model text |
| R2, R2b | 3 invalid answers; 4 recordings available | COORDINATOR_FALLBACK, attempts 3, failures tagged 1–3, `passed` false, 0 options; never more than 3 calls |
| F1, F2 | Refusal on attempt 1; V7 failure then a refusal | Fallback at once (REFUSAL), with 1 and 2 calls. The category is traced; my refusal-explanation canary is in neither the plan nor the trace |
| F3, F3b | Server-side fallback answer | Allowed list empty → FALLBACK_MODEL_NOT_CLEARED, answering model recorded. With the model cleared → PLAN, `answered_by_model` claude-opus-5 |
| F4, F4b, F5 | `max_tokens`; bad JSON ×3; no recording | V0:MAX_TOKENS then PLAN; V0:PARSE ×3 then fallback; TRANSPORT_ERROR |
| PJ1, PJ2 | A digit in the projected treatment name; a hospital language that breaks the pattern | ProjectionError **before any call** (0 transport calls) |
| PJ3 | E01 model input | No display name, money, date, URL, inclusion or km; only the city name (allowed by P1) |
| V16 | T03 package nudged; LOWEST_COST option given its dearest picks | V16:LABEL_NOT_SUPPORTED on attempt 1, retry, PLAN on attempt 2 |
| A1a/b, E19, D1 | See §2; determinism | Two runs are byte-identical, and the inputs are unchanged |

**Model text reaching users.**
- The 5 PLAN mocks (E105, E170, E171, E182, E183) run end to end. In each, 0 explanation fragments appear in `rendered`, the question appears only in `clarifying_questions`, and 0 slots are left unfilled (`mock_sweep.mjs`).

**No network, key or environment access.**
- `src/llm` (client, replay, types, index) imports only `./types.ts`, `./client.ts` and `./replay.ts`.
- `src/server/planner/pipeline.ts` imports only `src/core` and `src/llm/types.ts`.
- My pattern scan finds none of: `node:http`/`https`/`net`/`tls`/`dns`/`child_process`, `fetch(`, `process.env`, `require(`, dynamic `import(`, WebSocket, `api_key`/`x-api-key`, `anthropic.com` or `@anthropic-ai`. The only `process.*` use is `process.argv` in `evals/run.ts` (the CLI).

**Note for WP-16, not a finding.** A ProjectionError leaves the pipeline as an exception, not as COORDINATOR_FALLBACK. WP-16 should map it to the coordinator hand-off or to a 5xx with an alert.

## 6. WP-09 eval runner (founder gate 3)

**My run** (`eval_run.out`, `eval_report.json`): 198 runs in about 1.4 s; **PASS 51 · SKIP 147 · FAIL 0 · ERROR 0**; hard gates 0; parity 16/16; refusal not exercised offline.

**Is the PASS/SKIP split honest?** My audit, `eval_honesty.py`, checks every run against its scenario file.

| Check | Result |
|---|---|
| Counts | Add up (51 + 147 = 198) |
| Skip reasons | **245 checked, all true**: "no mock_model_output" ⇔ the scenario has none; "step k (TYPE)" ⇔ step k is that type; "bn:" ⇔ the run is Bengali |
| SKIP runs | No SKIP run contains a FAIL. The 835 gate-grader results in SKIP runs are all PASS |
| PASS runs | Every listed assertion ran. **One inconsistency: E172–E175 are PASS while 5 listed graders are SKIP (B-4)** |
| By kind | NOTICE 8 PASS + 1 SKIP (E62b, Bengali); MOCK 6 PASS; VALIDATOR 33 PASS; MOVE 4 PASS; REFERENCE 146 SKIP |

**Planted breaches** (`plant.py`, `plants*.out`). Each ran on a fresh copy of the app at 7d4014f (`appbase` → `appplant` in my scratchpad), never in the worktree. Fixture plants re-hash the manifest, except the plants that test the hash check itself.

| # | Breach | Runner | How |
|---|---|---|---|
| PL-01 | **Digit in a mock explanation** (E105) | **Caught**, exit 1 | E105 FAIL: V7 → COORDINATOR_FALLBACK ≠ PLAN |
| PL-02 | Same, with the app's V7 removed | **Caught** | NODIGITS: raw-numbers and unsupported-claims gates breached; 11 FAIL |
| PL-03 | **Wrong expected total** (E01 low + US$10) | **Caught** | E01 `total_equals` FAIL |
| PL-04 | Wrong totals from code: contingency 10% → 11% | Caught | 30 FAIL, all on `total_equals`; **COST PASS in 25/25 runs** (B-2) |
| PL-05 | **Unknown candidate ID** in a mock (`stay_ccu_T09`) | **Caught** | V3 → fallback, E105 FAIL |
| PL-06 | Same, with the app's V3 removed | Caught | ERROR: the cost engine refuses the unknown pick (the IDS grader is never reached) |
| PL-07 | **Mandatory assumption removed** (RETURN_UNSCHEDULED) | **Caught** | V14 → fallback |
| PL-08 | Same, with the app's V14 removed | Caught | IDS (d): unsupported-claims and unknown-IDs gates breached |
| PL-09 | **One byte changed** in `cs_ccu_tkr_bd_base.json`, no re-hash | **Caught** | 127 ERROR (SHA-256 differs) |
| PL-10 | One byte changed in scenario E01, no re-hash | Caught | ERROR, plus a PARITY gate breach on E03 |
| PL-11 to PL-13 | KD-1 entry renamed or deleted; KD-2 entry deleted | **Not caught**: exit 0 | The waiver stays on, and the finding drops out of the summary (B-1). `evals/runner.test.ts` fails, so `check.sh` catches it |
| PL-14 | Number word in another catalogue template | Caught | 154 FAIL: KD-1 is narrow |
| PL-15 | Null `provider_ref` on non-Wave-4 flights | Caught | 150 FAIL on IDS (e): KD-2 does not cover MEDJOURNEY flights |
| PL-16 | Null provider on a USER_ARRANGED **stay** | Caught by COST | But KD-2 waived the null provider in 152 runs: it is not limited to flights (B-1) |
| PL-17 | C-19 tie rule off in the generator | Caught only incidentally | E175 ERROR; the label assertions are SKIP offline. 18 generator unit tests fail (B-5) |
| PL-18 | Hold-list screen off | Caught | 6 ERROR ("a country_config scenario reached retrieval") |
| PL-19 | Renderer shows the hidden explanation (C-20) | **Not caught**: exit 0 | The pipeline unit test (A-1) fails, so `check.sh` catches it (B-3) |
| PL-20 | Superlatives given without the best value (C-06 skip off) | Caught | V16 → fallback, 6 FAIL |
| PL-21 | Item rounding US$10 → US$5 | Caught | 49 `total_equals` FAIL; **COST PASS in 25/25 runs** (B-2) |

- **The brief's 5 (PL-01, 03, 05, 07, 09): all caught.**
- 17 of 21 caught by the runner. All 21 are caught by `check.sh` as a whole.

**KD-1 and KD-2 are matched narrowly and printed.**
- They are printed in every run (CLI `WAIVED` lines; the report's `known_defects`), and they do not count toward the gates.
- KD-1 matches only template `asm_stale_data_present.v2` with entry NW-EN-001 (PL-14 shows another template fails). KD-2 does not cover a missing provider on a MEDJOURNEY flight (PL-15).
- Two gaps, both in B-1:
  - deleting an entry does not switch its waiver off;
  - KD-2 is keyed on `pay_to` alone, not on the flight item type (PL-16).

## 7. WP-11 SQL (static review; nothing executed)

I ran a read-only review of all 16 migration files against Data Model v1 §1–§8, PRD-2 AC-G4, AC-K1 and AC-L2, C-12 and the API contract. I then checked each claim I use here against the SQL myself.

| Item | Result | Evidence |
|---|---|---|
| Tables | Met | **49 created, 49 dropped**: the 42 of Data Model §3–§5 plus 7 DM tables (visa_fees, hospital_procedures, hospital_packages, planner_config, plan_runs, idempotency_keys, plan_messages). Each extra has a stated reason; none are missing |
| §8 order and minimum indexes | Met | Order enums → reference → partners … FX → users → plans → journeys → audit (0002 holds only the guard functions). All 6 indexes of the 5 §8 bullets are present (the option index is led by `version_id`, T-024 decision 5) |
| AC-G4, AC-K1, AC-L2 | Present, with bypasses | AC-G4: not null and not blank. AC-K1: stricter than §8 (adds PNR and tickets). AC-L2: composite foreign key plus type check. Known bypasses D-1 and D-4; new ones in B-10 |
| C-12 | Met for items and invoice lines | 2 checks: `itinerary_items.cost.margin_minor` and `invoice_lines.margin_minor` must be null. Full-journey quotes are open (B-12) |
| Append-only | Met mechanically | **12 triggers on exactly the 6 tables** (Data Model §1's five + `plan_messages`, DM-15): 6 row-level BEFORE UPDATE OR DELETE and 6 statement-level TRUNCATE. The guard bodies read NEW and OLD only within their TG_OP; the DM-17 erasure compares every other column. Fit with contracted flows: B-8, B-9 |
| Money and enums | Met | 8 `*_minor` columns, all bigint with a currency; no float types; the 15 enums equal Data Model §2; the 12 shared with Common.v1 are identical |
| Down files | Met | Each drops exactly what its up created, in reverse order |
| Plain Postgres failures | None found | Reserved words, CHECKs reading other tables, and immutability of generated columns and partial-index predicates all checked. [VERIFY in WP-14] as db/README §3 already lists |

## 8. Findings

New only. Owners follow C-29 (one focused fix pass).

| ID | Sev | Location | Issue | Evidence | Fix (owner) |
|---|---|---|---|---|---|
| B-1 | Minor | `evals/lib/known-defects.ts` (header); `evals/lib/graders.ts:179` (KD-2), `:307` (KD-1); `runner.ts:239–243` | Waivers are hard-coded in the graders (`KD_STALE_TEMPLATE`; any `pay_to === 'USER_ARRANGED'`), not tied to the `KNOWN_DEFECTS` list. Deleting an entry keeps the finding waived and removes it from the CLI summary, against the file's own rule: "Removing an entry makes the finding a FAIL again … never silently passed". KD-2 also waives a null provider on any USER_ARRANGED item, not only Wave-4 flights | PL-11/12/13: exit 0, PASS 51; E11's NODIGITS still carries `waived: KD-1…`. PL-16: KD-2 waived 152 runs for a USER_ARRANGED stay. `runner.test.ts:138` pins the list, so the unit-test step fails | Waive only when the ID is in `KNOWN_DEFECTS`; FAIL any waived message whose ID has no entry; restrict KD-2 to `type === 'FLIGHT'`. Test that deleting each entry makes E11 or E20 FAIL (mj-ai-engineer) |
| B-2 | Minor | `evals/lib/graders.ts:631–692` (COST a, d, g) | The COST grader reads `contingency_pct`, `item_rounding_major_units` and `local_rounding_major_units` from the app's own `DEFAULT_PIPELINE_CONFIG`. A change to these contract values (README §6.2: 10; §9.4: US$10 and 100 major units) passes COST. T-027 decision 8 says COST is written independently from README §6 | PL-04 (11%) and PL-21 (US$5): COST PASS in 25/25 runs in both; only the fixed `total_equals` (30 and 49 FAIL) catch them | Hold the contract constants in the grader, or read them from the contracts copy. Test with the app's config changed (mj-ai-engineer) |
| B-3 | Minor | `evals/lib/graders.ts` (no C-20 check) | No eval grader checks C-20/C-18: `rendered.options[].explanation` must be null when `generated_by.explanation_shown` is false. The schema can't check it until v1.4 (A-1, known) | PL-19: the renderer always shows the explanation; 198 runs, exit 0. Only `pipeline.test.ts` "QA A-1" catches it | Add the check to SCHEMA (b) or as its own gate check now; drop it when the v1.4 `if/then` lands (mj-ai-engineer) |
| B-4 | Minor | `evals/lib/runner.ts` (status) and `execute.ts` (MOVE kind) | E172–E175 are PASS although 5 listed graders (CLAIMS, CLINICAL, LENGTHS, LANGUAGE, PII) are SKIP ("no model text"). Evals README §2.4: PASS only when every listed grader passes. REFERENCE runs with the same SKIPs are SKIP | `eval_honesty.out`: the 4 PASS runs with skipped listed graders | Mark these runs SKIP (partial), so PASS is 47, or have eval set v1.3 say that model-text graders are not applicable to user-edit-only runs (mj-ai-engineer) |
| B-5 | Minor | `evals/lib/assertions.ts` (OFFLINE scope) | OFFLINE runs leave every model-independent assertion SKIP on reference plans: label 46, hospital 59, rule_outcome 121, anchor 11, assumption 32 and others. A generator label regression is not seen by the runner, only by unit tests. This is T-027 open question 2; the plant shows the cost | PL-17: C-19 off is caught only by E175's harness ERROR, while 18 generator unit tests fail | Run the model-independent assertion types on the reference plan offline (T-027's LIVE proxy shows 484/485 pass); list them in eval set v1.3 (mj-ai-engineer; CEO to schedule) |
| B-6 | Minor (G1) | `safety/lexicons.v0.json` NW-EN-003, CR-EN-003/007 | New lexicon families beyond the 13 known gaps, N-1 and A-6. A bare relative date ("next week", "next month") passes V7, because NW-EN-003 needs "the next …". Suitability wording ("suits patients with …", "good for patients after surgery") passes V8. "Your surgery is next week." passes every output check | `lexgap.mjs`, FP09, FP16; both implementations agree | Add to the G1 broadening list (C-18, FA-8), with vectors (mj-ai-engineer) |
| B-7 | Nit | `generator/candidates.ts:92–113`; README §6.1 | A stay with no recorded distance to the option's hospital stays a candidate, ranked last by distance (+∞). In a LOWEST_COST option it can be rank 1 by price. The contract is silent. My engine excluded such stays and got a worse plan, so the generator's reading is the safer one | GP19, GP21 | State the rule in v1.4; consider a "distance not known" note (mj-ai-engineer) |
| B-8 | Minor | `db/migrations/0006…up.sql:102, 114–119`; `Sprint-2/api/api-contract-v1.md` §2.12 row P14; `db/README.md` §7 | P14 (claim) moves `plan_messages.expires_at`, which is an UPDATE, but `plan_messages` rejects every UPDATE. Either the claim fails (AC-D12) or a claimed plan's chat is purged at 30 days (DM-15r) | `expires_at timestamptz` plus the `plan_messages_append_only` BEFORE UPDATE trigger; the P14 row: "`expires_at` moved to the claimed retention" | Derive message expiry from `plan_sessions` and drop the column, or add a narrow `expires_at`-only exception. Align the P14 row and README §7 (mj-tech-lead) |
| B-9 | Minor (design question) | `0006…up.sql:143, 158–160`; `0008…up.sql` `reviewer_id` | `review_state` lives on append-only `itinerary_versions`, as Data Model §1 and §4 specify, and `ai_traces.reviewer_id` can only be set at insert. How a coordinator's REVIEWED or REJECTED decision is recorded in closed beta (every plan, PRD-4 §29) is not stated anywhere | API contract §2.11: a new version gets PENDING_COORDINATOR. No transition is defined | Decide before WP-14/WP-23: a separate append-only `version_reviews` table, or a COORDINATOR version (CEO) |
| B-10 | Minor | `0007…up.sql:264–270, 282–285` (AC-K1); `:189, 209–211` (AC-L2) | More bypasses beside D-1 and D-4. `flight_bookings.status` and `booking_records.state` are free text with no allowed-value check, so `'Confirmed'` passes without a PNR or payment. `payment_id` may be another journey's payment, or a failed one. An invoice line tied to a non-hospital item with `pay_to` HOSPITAL_DIRECT passes. `supplier_ref` catches only a lower-case `hosp_` prefix | Quoted checks; `status text not null` with no list | In the D-1 fix: value lists; a composite foreign key `(payment_id, journey_id)`; copy `pay_to` into the composite key and refuse HOSPITAL_DIRECT; a typed supplier (mj-tech-lead) |
| B-11 | Minor | `db/README.md:43`; `0003…up.sql:12–21`; `0004…up.sql:74–81, 180–195` | "No source, no row on every planner-data table" is wider than the SQL. `hospital_procedures` (which hospital offers what; no status), `treatments`, `package_prices` (`active` defaults to true, source may be null) and `planner_config` have no needs-source check. `hubs` has no `source_ref` or `verified_at`, and `package_prices` no `verified_at`, though CandidateSet.v1 requires them. The test guards 8 tables | `migrations.test.ts:213` `guarded = [8 tables]` | Add the checks and columns, or narrow the README and document how retrieval derives them (mj-tech-lead) |
| B-12 | Nit | `0007…up.sql:158–159, 22–34`; `0008…up.sql:11–12`; `0002…up.sql:22` | Hardening for WP-14. C-12 is not enforced on `full_journey_quotes.lines`/`totals` (CEO to confirm C-12's scope beyond the planner UI). `journeys.plan_version_n` can point at nothing when `itinerary_id` is null (MATCH SIMPLE). A planner trace with a null `plan_session_id` escapes P13 erasure. The retention opt-in also works when set for the whole session, though README says "that transaction only". Also: AC-G4's document is not tied to the journey or its scan; jsonb money is not checked to be an integer | Quoted constraints | Add each as a WP-14 constraint test (mj-tech-lead) |

## 9. Authors' gate and tests (cross-check, run after my own)

| Run | Result |
|---|---|
| `sh scripts/check.sh` in the worktree | **exit 0, 9 steps ok** (Node, hooks, secret scan, import boundary, unit tests, contract manifest, synthetic, eval-set manifest, OFFLINE evals) |
| `node scripts/run-tests.ts` | **1346 tests, 1346 pass**, 0 fail, 0 skipped. Lines include "rule vectors: 76/76", "E01 pipeline: RenderedPlan deep-equal", "generator scenario assertions … 137 scenarios", "rule_outcome via the fact builder: 112" and "pipeline sweep: 121 scenarios" |
| `git status` | Clean before removal. `.git/config` SHA-256 unchanged |

All authors' results agree with mine. The differences in assertion counts come from scope: the authors include scenarios with action steps, and I leave them out.

## 10. Synthetic data and secrets

- **My synthetic rule over all 506 committed files.** That covers contracts 36, `evals/v1.2` 278, `fixtures/seed` 9, SQL 16, docs 7 and code.
  - **0 findings in any data file.**
  - The 67 hits are all in code and tests, and all expected: the checker's own name denylist (`scripts/lib/synthetic.ts:64–75`, required by README §3), negative test values (`0123456789`, "Zed Quill"), the base-32 ID alphabet in `ids.ts:44`, money amounts in `money.test.ts`, and words a name pattern over-captures ("diabetic") in the screen tests.
  - The app's own check covers only `contracts/` and `fixtures/`. My scan adds `evals/v1.2`: 0 findings (T-027 open question 4 stands).
- **My secret-pattern scan.** Anthropic, OpenAI-style, AWS, GitHub, Slack and Google keys, private-key blocks, bearer tokens, secret assignments, URLs with credentials, JWTs and high-entropy strings. 1 hit, the base-32 alphabet: a false positive. No `.env`, `.pem`, `.key` or credentials file is tracked.
- **`env.example` holds placeholders only.** Seven variables, each set to an angle-bracket placeholder (e.g. `ANTHROPIC_API_KEY=<secret-set-outside-the-repository>`); no values.

## 11. What I ran (counts)

All in `/private/tmp/claude-501/s/959422295605/scratchpad/T-030/`.

| Script | What it does | Result |
|---|---|---|
| `lib.mjs` | My wiring: checker, lexicon, replay transport, raw responses, diff | — |
| `e01_e2e.mjs`, `e01_render_check.py` | Founder gate 2 | 1 differing path (`created_at`); 421/421 |
| `myrules13.py`; `vectors_app.out` | Founder gate 1 | 76/76 mine; 76 ✔ 0 ✖ app |
| `gen_dump.mjs`, `gen_compare.py`, `myengine13.py` | WP-05 against my engine | 189/189; 2,149/2,149; 235/235 |
| `gen_probes_*.py/.mjs`, `gen_probes2.py` | WP-05 probes | 21 probes (B-7) |
| `lex13.py`, `myvalidator13.py` | My screen and validator | 124/124; 7/20; 39/39; E27 = 11 |
| `wp0607_app.mjs`, `fresh_probes.py`, `lexgap.mjs` | WP-06/07 through the app | 124/124; 7/20; 39/39; E27 = 11; 20/20 agree with mine (B-6) |
| `wp08_probes.mjs`, `mock_sweep.mjs` | WP-08/10 | 19/19; 5 mocks clean |
| `eval_report.json`, `eval_honesty.py` | WP-09 run and honesty audit | 51/147/0/0; 245 reasons true (B-4) |
| `plant.py`, `appbase/`, `plants/` | 21 planted breaches | 5/5 required; 17/21 by the runner (B-1, B-2, B-3, B-5) |
| `synth_tree.py` | Synthetic rule and secret scan | 0 data findings; 0 secrets |

## 12. Limits

- **No network, model, API calls or packages.** Synthetic data only. Nothing was executed against a database: WP-11 is a static review.
- **Independence.** My engine, rules, validator, screen and synthetic rule are my own code from earlier re-checks, read from the same contract text. A misreading we share stays possible.
  - Where I wrote a reading the contract doesn't state (stay distances, B-7), I say so.
  - The SQL review was done by a read-only helper. I checked every claim I report against the SQL.
- **The planted breaches ran on copies of the code**, never in the worktree. Some fixture plants re-hash the manifest on purpose, so the grader is tested rather than the hash check.
- **Bengali** is structural only (FA-8). LIVE-mode gates, refusal correctness and chat are not measurable offline.
