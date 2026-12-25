# T-029 review: QA gate A (contracts v1.3 and eval set v1.2, re-check 2; WP-02 checker; WP-03 rules; WP-04 cost engine)

**Reviewer:** mj-qa-engineer · **For:** mj-ceo · **Date:** 24 Dec 2026
**What I checked:**
- `Sprint-1/planner/`: contracts v1.3 and eval set v1.2, as on disk on 24 Dec.
- `app/` on `main` at **ab20633**, in a detached worktree `app/.worktrees/qa-T-029`. I removed the worktree at the end and committed nothing.

**Method:**
- I recomputed everything with my own scripts first, in `/private/tmp/claude-501/s/959422295605/scratchpad/T-029/`. These are my re-check 1 scripts, upgraded to v1.3.
- Only after that did I run the authors' scripts, as a cross-check (§8).
- I read T-019, T-020, T-022 and the T-021 cross-review for context, but I formed every finding from the files themselves.

## 0. Verdicts

| Item | Verdict | Findings |
|---|---|---|
| Contracts v1.3 (re-check 2) | **PASS WITH MINORS** | A-1, A-3, A-4, A-8. A-6 is a G1 item, not a build item |
| Eval set v1.2 (re-check 2) | **PASS** | None |
| WP-02: closed-list checker, synthetic check, primitives | **PASS WITH MINORS** | A-5 (R-3 and R-4 are still open, already routed to T-028); A-7 |
| WP-03: rules D1–D20 | **PASS**. **76/76** vectors are executed and pass, counted from the test output | A-3 and A-4 are on the contract side. I accept T-022's code readings |
| WP-04: cost engine | **PASS WITH MINORS** | A-2, A-9 |
| **T02-M4** | **Can be recorded as closed for the build** | The lexicon's breadth stays a G1 item under C-18 (A-6, and the 13 known gaps) |

- **Blockers: 0. Majors: 0.** Minors: 6 (A-1 to A-6). Nits: 4 (A-7 to A-10).
- From QA's side, WP-03 and WP-04 can be accepted. Under the wave-D gate they also need T-025's cross-review.

## 1. SPRINT-PLAN §5 items 1–5

| # | Item | Status | Evidence |
|---|---|---|---|
| 1 | Zero-fill the screen vectors and lexicon examples; `check-synthetic` in WP-02 | **Closed** | My §3 implementation, including the CEO's "00" wording, finds **0 violations in 37 contract files and 0 in 280 eval files**. The app gate finds 0 in 45 files. On 15 phone probes the app's `phoneProblem` agrees with mine 15/15, e.g. `0000000000` passes, `00880 1711 111111` fails, `+1 212 0000000` fails |
| 2 | T02-M4 decision (C-18); `bx-0000000`; "X here"; CR-EN-006 | **Closed for the build** | See §2.1. Hyphen passport and "<name> here" redact. Both logistics sentences pass V8. Residuals are G1 items (A-6) |
| 3 | G-17, G-18, G-19, G-20; §6.4 (C-22) | **Closed** | See §2.2. E172–E175: 52 of 52 assertions on the moved option agree with my engine and rules. E124 asserts `validation_attempts_equals 3`. All 71 chat steps carry `model_called` |
| 4 | Tie rule (C-19); the five C-20 calls; §6.1 supersedes the brief (C-21) | **Closed** | My engine finds **18 label changes** (the 17 re-baselined scenarios plus the new E175), with identical totals, and 235 of 235 number and label assertions agree. All five C-20 calls are in the text (README §6.1, §6.2, §5.4; catalogue `ntc_emergency.v2`). E176 and E177 match §6.1 |
| 5 | WP-07 DoD (§7); D15-F3 title; a scenario where §6.1 and the brief differ | **Closed** | 05-build-plan header and README §5.5. My validator gives invalid E27 **exactly the 11 pairs in §5.5**. The D15-F3 title is fixed. E176 and E177 exist. The only stale reference is the T-029 row in SPRINT-PLAN §3, which still says 74/74 (A-10) |

## 2. Contracts v1.3 and eval set v1.2

### 2.1 T02-M4: closed for the build

**Where model text could still reach a user.**

| Surface | Model-written text? | Evidence |
|---|---|---|
| API schema (`PlanComposition.v1.json`) | Only `explanation` and `clarifying_questions[]` | Properties: options, option_set_id, label_code, selections (slot, candidate_id, reason_codes), explanation, assumptions[].code, missing_info[].field, clarifying_questions. There is no headline, assumption `text` or `why` field. Mutants T20–T22 add each one back, and both validators reject them. The v1.2-shape invalid file fails V1 |
| Regenerate route | Only `explanation` (hidden) | `RegenerateItem.v1.json` |
| Prompt `compose.v1.3` | Codes only | "Give the code only. Do not write any text for it." The example output has no headline line. Questions must be about the journey: "Never ask about health", and no names, contact details or document numbers |
| RenderedPlan | Headline, assumption sentence and missing-information line come from the catalogue | `template_id` patterns are `^hdl_`, `^asm_` and `^mis_`. In E01, all 12 code-rendered texts are verbatim catalogue strings |
| Catalogue | Full coverage | 23/23 assumption codes have an `asm_*.v2` sentence, 10/10 missing fields have `mis_*.v1`, and 7/7 labels have `hdl_*.v1` |
| Shown model text | Questions and chat replies only | RenderedPlan.E01's only shown model text is one clarifying question. The rendered explanation is null, with `explanation_shown = false`. Chat tools take enums or patterned IDs only |

**Paraphrases.** I re-ran my own 20 re-check 1 paraphrases, from my script and not from the vectors, against lexicon 0.3.0.
- **7/20 caught, as expected.**
- The 13 misses are exactly QP-03, 04, 05, 07, 08, 10, 11, 14, 15, 16, 17, 19 and 20. All 13 are marked `known_gap: true`, and all 20 recorded `actual` values agree with my results.

**Verdict.** I recommend the CEO record T02-M4 as **closed for the build**.
- What remains is the free text C-18 accepted, clarifying questions and chat replies, which V4 and V6–V11 still check.
- The lexicon's breadth stays a G1 item: the 13 known gaps, clinical review (FA-8), and 100% coordinator review in beta.
- One Minor: the schema doesn't enforce that the explanation stays hidden (A-1).

### 2.2 Other re-check 1 items

| Item | Status | Evidence |
|---|---|---|
| R1-N1 (CR-EN-006 false positives) | **Closed** | Both sentences pass (OC-21, OC-22). E182 and E183 are PLAN in my validator. Clinical forms still reject: "The patient will recover quickly" (CR-EN-009), "This surgery is usually successful" (CR-EN-010), "You will recover after surgery" (FC-EN-003 + CR-EN-009) |
| R1-N2 (tie rule) | **Closed** | My engine against the 17 re-baselined scenarios: every label, hospital and total assertion agrees. Against my v1.2 engine, the only differences are the 17 + E175, all [BALANCED T01, EARLIEST T03] → [BALANCED T01, LOWEST_COST T03], with totals unchanged. E34 has a single hospital (Q14) and doesn't change |
| R1-N3 (hyphen passport) | **Closed** | `passport no. bx-0000000` and `Passport: BX-0000000` redact. E178 and E179 are consistent. Residual: `bx - 0000000` (A-6) |
| R1-N4 ("<name> here") | **Closed** | `Testname here, …` and `Hi, Testname here.` redact. `Anyone here?` and `My mother here needs help` are kept. Over-redaction of place names is accepted by design (A-6) |
| R1-N5 (synthetic values) | **Closed** | Item 1 above. The README §3 text carries the "00" wording fix (T-020 Q3) |
| R1-N6 (PATIENT_CHOICE) | **Closed** | E176: [LOWEST_COST T03, BALANCED T01, PATIENT_CHOICE T06], with EARLIEST replaced. E177: T03 keeps LOWEST_COST, and T06 replaces EARLIEST in place. My engine matches both |
| R1-N7 (D15-F3 title) | **Closed** | The title now says "no scenario yet; E55 requests 2 and passes D15" |
| R1-N8 (WP-07 E27 set) | **Closed** | E27 gives exactly 11 pairs over 9 checks (V3, V4, V6, V7, V8, V10, V11, V13, V14) |
| G-17 (in-person location line) | **Closed** | `vis_in_person_location.v1`. E17's fixture has `in_person_location` = "Addis Ababa or Nairobi", and the asserted phrase is that filled template |
| G-18 (`user_arranged` text) | **Closed** | The field is required in the schema (mutant T25 is rejected). The five Wave-4 phrases match my engine: GB 2,600–3,800 (E20, E66), US 3,600–5,500, DE 2,400–3,600, AU 3,000–4,500 |
| G-19 (MOVE_ITEM_DATE) | **Closed** | Schema `oneOf`: mutants T06 and T07 are rejected. On E172–E175, my dates with one-level anchors plus my rules under USER_EDIT give **52/52** assertions. Example: E173 arrival 15 → 11 Jul gives D4 WARN and D14 WARN, D2 PASS (stay_pre moves too), D6 FLAG. The semantics in §7.1 are sound. G-21 (which item carries CONFLICT) is deferred to v1.4 (C-27) |
| G-20 (`model_called`, attempts) | **Closed** | 71 chat steps: 49 called, 22 stopped, all consistent with my screen. E124 asserts 3 attempts, and its mock fails every attempt in my validator |
| §6.4 trigger (C-22) | **Closed** | The text says C-22 word for word. The app's `visaAttendantLimitAssumption` is correct on 5 of 5 probes (A-4 notes one reading) |
| E27's v1.3 set (§5.5) | **Closed** | As R1-N8 |
| D11-F2, D14-F5 | **Expected outcomes are right** | D11-F2: 16 Jul is not ≤ 16 − 1, so the check fails; the user-edit column gives "WARN + CONFLICT", so WARN [FLIGHT_LANDS_TOO_LATE, CONFLICT]. D14-F5: the earliest arrival is 1 Jul + 4 + 7 + 1 = 13 Jul, and 11 Jul is earlier; the user-edit column gives "WARN", so WARN [VISA_LEAD_NOT_MET]. Under AI_DRAFT both would BLOCK. My D1–D20 agree |
| T01-m2 (user-edit WARN paths) | **Closed** | E172–E175 cover D1, D4, D11 and D14 |

### 2.3 Schema validation and numbers

- **Parse.** 306/306 JSON files parse strictly: no duplicate keys, no NaN, no BOM. 11 schemas use 29 keywords, and all 468 `$ref` occurrences resolve.
- **Validation.** 294 jobs, all as expected: 12 example jobs, 4 invalid jobs (all rejected for their stated reasons), 198 scenarios, 41 fixtures, 38 mocks and the rule vectors. Mine vs `jsv.py`: **0 disagreements.** On 804 mutants, also 0 disagreements.
- **E01.** All 18 totals and 27 item costs agree (§5.1).
- **Hand spot-check: 17 asserted scenario numbers**, all matching:
  - E01 A, B and C, excl and incl (6);
  - E04 (3 travellers, 2 rooms) excl 2,710–4,070, incl 6,910–9,870 (2);
  - E99 (wheelchair cab T02) excl 1,680–2,570, incl 5,480–7,770 (2);
  - E20 excl 1,330–1,980, incl 5,830–8,480, user_arranged 2×600 + 2×700 = 2,600 … 2×900 + 2×1,000 = 3,800 (3);
  - E63 user_arranged 2×850 + 2×950 = 3,600 … 2×1,300 + 2×1,450 = 5,500 (1);
  - E125 excl 1,530–2,210, incl 5,430–7,610 (2);
  - E66 user_arranged 2,600–3,800 (1; same fixture and travellers as E20).
- **By script.** 235/235 number and label assertions agree with my engine. My validator reproduces all 39 mock scenarios exactly.

## 3. WP-02 (closed-list checker)

- **Gate.** Plain `sh scripts/check.sh` in the linked worktree exits 0, all 7 steps ok. That also confirms the cross-review's R-1 (worktree `.git` file) is fixed on `main`.
- **Tests.** `node scripts/run-tests.ts`: **862 tests, 862 pass**, 0 fail.
- **Manifest.** `contracts/v1.3` matches `MANIFEST.json` and `Sprint-1/planner`, before and after my run. The vectors file is byte-identical to the source.
- **Checker against my validator: 1 disagreement in 920 jobs.**
  - 333 real file and schema pairs: every contract example, every invalid file (both schemas for compositions), the vectors, 198 scenarios, 41 fixtures, and 38 mocks against both schemas. **0 disagreements.**
  - 557 random mutants (extra key, dropped key, bad code, negative number, number as string): **0 disagreements.**
  - 30 targeted mutants, covering date and date-time format, cross-file pattern, enum case, `oneOf` both and neither, `if`/`then` disclaimer and NOTICE_ONLY, `uniqueItems` on each schema, inclusive 300 and 160 lengths in code points (emoji), `margin_minor` type null, integer 1.5 vs 21000.0, headline/text/why fields, template ID prefixes, the required v1.3 fields, a passport field, and a ModelView display name: **1 disagreement.**
  - The one disagreement is a leap second, `23:59:60Z`. The checker rejects it (its documented deviation 2), while RFC 3339 and ajv accept it (A-7). No real data is affected.
- **T-021 cross-review findings.**
  - **R-3 is still open.** `roundRangeOutward` drops `fx_rate_id` (probe: `{"currency":"BDT",…}` without the ID). WP-04 works around it by re-attaching `fx.id` (`cost.ts:480–483`), so E01's `local_display.fx_rate_id` is right.
  - **R-4 is still open.** `formatId('hosp','T_01','ccu')` gives `hosp_ccu_T_01`, which fails `hospital_id`.
  - Both are routed to T-028 (C-27). A-5 records their status.

## 4. WP-03 (rules D1–D20)

- **76/76 executed and passed, counted from the test output.**
  - The `rule vectors (rules-1.2.0, contracts v1.3)` suite has 77 ✔ lines: the count test plus **76 tests named by vector ID** (D11-F2 and D14-F5 among them), and 0 ✖.
  - The summary line reads `rule vectors: 76/76 passed (rules-1.2.0)`.
- **Read from the copy, not re-typed.** `vectors.test.ts` loads `readContract('rules/rule-test-vectors.json')` from `contracts/v1.3` and loops over it, deep-equal including code order. No vector data appears in runtime rule files.
- **My D1–D20.** These are my re-check 1 rules, now applying the user-edit column for D5 and D12 too. They give **76/76** (codes compared as sets).
- **31 probe facts of my own**, run through both implementations: 24 identical. All 7 differences are cases where the decision table is silent, and the outcome agrees in 2 of them. Every probe of a stated cell agrees, including boundaries (D1 arrival = first − 1, D4 decision day, D16 exactly 180 days, D8 low = budget) and every user-edit cell I tried (D1, D5, D11, D12).

**T-022's readings where the table is silent** (C-27 asked for QA's view):

| Case (probe) | T-022 | Mine | QA view |
|---|---|---|---|
| D3: clearance unknown, no fixed date, no UNSCHEDULED flag (P05) | BLOCK `RETURN_UNSCHEDULED` | BLOCK `RETURN_BEFORE_CLEARANCE` | Accept T-022. Same outcome, and the code is apt for a return with no date. Pin it with a vector (A-4) |
| D6: pickup airport unknown (P11) | FLAG (airports compared only when both are known) | BLOCK | Accept. "Differs" can't be decided, and the fact builder always supplies both |
| D10 and D14: two conditions at once (P13, P18) | BLOCK with both codes | BLOCK, first code only | Accept. More information for the retry message |
| D12: REQUESTED or QUOTED return on a STANDARD fare (P15) | BLOCK `RETURN_FARE_NOT_FLEXIBLE` | PASS | Accept T-022. It is stricter, and right before booking. My reading was too literal ("ESTIMATED") |
| D13: post-op, land travel, no flights (P17) | N/A | FLAG | Accept. It is consistent with D11's land-travel N/A |
| D15: 3 requested, limit 2, 1 planned (P21) | BLOCK | PASS | Accept T-022. Planning fewer companions than allowed is an error; this was a gap in my code |
| User edit on FLAG outcomes: D10, D14 UNKNOWN, D17 (P19, P30, P31) | FLAG stays FLAG | Same | Accept. The column needs rewording (A-3, extends G-22) |
| C-22 with 0 companions on a medical route with no limit | Assumption raised | — | Within C-22's words ("whenever the default is applied"). No scenario covers it. Pin it either way (A-4) |
| D18 and D19 user edit ("—") | Same as AI draft | Same | Accept |

## 5. WP-04 (cost engine)

### 5.1 E01 recomputed by hand (Appendix A style)

**Inputs** (CandidateSet.E01):
- as_of 1 Jul 2027; e-Medical visa, apply_min 4, buffer 7, so the visa anchor is 12 Jul and the earliest arrival 13 Jul.
- 1 attendant, so 2 travellers and 1 room.
- Fares per person 90–140 out and 110–170 return; booking fee 15 per ticket per leg.
- Visa fees 0 + 0. ESSENTIAL fee 400. Cab T01 is cheapest (airport 15–25, daily 12–18).

**Rules:**
- Low pairs with low.
- Each item rounds outward to US$10.
- Contingency is 10% of the rounded included lines, excluding hospital and fee, then floor or ceil and outward.
- excl = base + fee + contingency; incl = excl + hospital.

**Dates.** First appointment = max(1 Jul, anchor + 2 = 14 Jul, as_of + lead). Arrival = max(first appointment − 1, 13 Jul).

| Option | Lead days | First appointment | Arrival | Admission | Discharge | Departure | Pre-op nights | Recovery nights | Cab days | Stay (rate) |
|---|---|---|---|---|---|---|---|---|---|---|
| A BALANCED T01 | 15 | 16 Jul | 15 Jul | 17–18 Jul | 21–23 Jul | 1–7 Aug | 2–3 | 11–15 | 4–5 | stay_ccu_T01, nearest (45–60) |
| B EARLIEST T02 | 7 | 14 Jul | 13 Jul | 15–16 Jul | 18–21 Jul | 29 Jul–3 Aug | 2–3 | 11–13 | 4–5 | stay_ccu_T02, nearest (40–55) |
| C LOWEST_COST T03 | 20 | 21 Jul | 20 Jul | 23–24 Jul | 27–30 Jul | 9–14 Aug | 3–4 | 13–15 | 5–6 | stay_ccu_T03, cheapest (30–42) |

**Items (US$).**

| Item | A | B | C |
|---|---|---|---|
| Flight out | 2×90 + 2×15 = 210 … 2×140 + 30 = 310 | 210–310 | 210–310 |
| Flight return | 2×110 + 30 = 250 … 2×170 + 30 = 370 | 250–370 | 250–370 |
| Stay before admission | 2×45 = 90 … 3×60 = 180 | 2×40 = 80 … 3×55 = 165 → 170 | 3×30 = 90 … 4×42 = 168 → 170 |
| Stay after discharge | 11×45 = 495 → 490 … 15×60 = 900 | 11×40 = 440 … 13×55 = 715 → 720 | 13×30 = 390 … 15×42 = 630 |
| Transfers | 2×15 + 4×12 = 78 → 70 … 2×25 + 5×18 = 140 | 70–140 | 2×15 + 5×12 = 90 … 2×25 + 6×18 = 158 → 160 |
| Visa | 0 | 0 | 0 |
| **Base** | **1,110 … 1,900** | **1,050 … 1,710** | **1,030 … 1,640** |
| Contingency | 111 → 110 … 190 | 105 → 100 … 171 → 180 | 103 → 100 … 164 → 170 |
| Package fee | 400 | 400 | 400 |
| **excl hospital** | **1,620 … 2,490** | **1,550 … 2,290** | **1,530 … 2,210** |
| Hospital (package) | 3,800 … 5,200 | 3,500 … 4,900 | 3,000 … 4,200 |
| **incl indicative hospital** | **5,420 … 7,690** | **5,050 … 7,190** | **4,530 … 6,410** |
| BDT display at 120 (৳) | 1,94,400–2,98,800 · 6,50,400–9,22,800 · 4,56,000–6,24,000 | 1,86,000–2,74,800 · 6,06,000–8,62,800 · 4,20,000–5,88,000 | 1,83,600–2,65,200 · 5,43,600–7,69,200 · 3,60,000–5,04,000 |

**Result: matched.** My hand table, `RenderedPlan.E01` and WP-04's `costOption` output agree on **27/27 item costs, 18/18 total values and 9/9 local ranges, with 0 mismatches** (`e01_hand_compare.out`).
- **Confidence roll-up.** G-6 order is QUOTED > INDICATIVE > PARTNER_RATE_CARD > HISTORY > PLATFORM_ESTIMATE > UNKNOWN. The weakest non-excluded line (contingency left out) is the stays and cab, so the roll-up is PARTNER_RATE_CARD. Engine and contract agree.
- **`margin_minor`** is null on all 27 costed items.

### 5.2 E20 and E125 (values from my R1.9)

| Scenario | My R1.9 values | Engine | OK |
|---|---|---|---|
| E20 (GB, Wave-4, BOM T01) | user_arranged 2,600–3,800; excl 1,330–1,980; incl 5,830–8,480 | Same. Flights and the visa are in `excluded_item_ids`; flights are priced at fare only (1,200–1,800 and 1,400–2,000), with no booking fee; contingency 80–150 | ✓ |
| E125 (PATIENT_CHOICE T06) | excl 1,530–2,210; incl 5,430–7,610 | Same (hospital 3,900–5,400) | ✓ |

- **Transcription.** T-022 transcribed these two inputs, so I compared them with the fixtures record by record.
  - E20: 11/11 identical.
  - E125: 30 identical. 6 differ only in fields the cost engine doesn't use for these assertions: stay distance lists (T06 entries), and the fares' `source_ref`, `offer_ref`, `window_end` and `fetched_at` (+1 s). See A-9.

### 5.3 G-6 and C-06 probes (my own, on the app engine)

| Probe | Result | OK |
|---|---|---|
| T01's package removed (UNKNOWN hospital price) | Hospital cost null, UNKNOWN, in `excluded_item_ids`; incl and hospital totals null, locally too; excl unchanged 1,620–2,490; HOSPITAL_PRICE_UNKNOWN raised. **Never estimated** | ✓ |
| Package still in the candidate set, but the item doesn't name it | Same as above: not used | ✓ |
| Synthetic visa fees US$80 + 80 | Visa 160 is included; contingency 120–210; excl 1,790–2,670 | ✓ |
| ATTENDANT fee row missing, or no fee rows | **Whole visa line excluded**: cost null, UNKNOWN, listed in `excluded_item_ids`; **VISA_FEE_UNKNOWN** raised; totals unchanged | ✓ |
| Package `valid_until` 30 Jun (before as_of), or status EXPIRED | **Priced as current** (3,800–5,200, "valid until 30 Jun") | A-2 |

## 6. Findings

| ID | Severity | Location | Issue | Evidence | Fix (owner) |
|---|---|---|---|---|---|
| A-1 | Minor | `schemas/RenderedPlan.v1.json` `$defs/rendered/…/options/items/properties/explanation`; README §5.4 | C-20 hides the model's explanation by default, but the schema doesn't enforce `rendered.options[].explanation = null` when `explanation_shown` is false. Only the description says it. That is the one hidden model text, and C-18 needs a QA re-check before it is shown | E01 with a model sentence in `rendered.options[0].explanation` and `explanation_shown: false` is **valid** in both the app checker and my validator (`f1.out`). `t02m4.out`: FAIL on this one check | v1.4: add `allOf` if `generated_by.explanation_shown` const false, then `rendered.options.items.explanation` type null. WP-08 DoD: a test that the renderer writes null (mj-ai-engineer; mj-tech-lead) |
| A-2 | Minor | `app/src/core/cost/cost.ts`, hospital line (~l.260–270) | The cost engine doesn't check a hospital package's `status` or `valid_until`. Expired or non-ACTIVE packages are priced as current. A package confidence outside G-6's hospital set passes through, with no cost assumption raised. The contracts give this check to retrieval ("Tools return ACTIVE rows"; DM-1), so no path exists today. But the cost engine is the last code before a hospital price is shown | `cost_probe2.out`: `valid_until` 2027-06-30 on as_of 1 Jul, and status EXPIRED, both give 3,800–5,200 PROVIDER_INDICATIVE. Confidence PLATFORM_ESTIMATE gives a hospital line marked PLATFORM_ESTIMATE, against G-6 (the schema forbids it upstream) | Treat a package with status ≠ ACTIVE or `valid_until` < `as_of` as UNKNOWN (excluded, HOSPITAL_PRICE_UNKNOWN), or throw `CostInputError`. Assert hospital confidence ∈ {PROVIDER_QUOTED, PROVIDER_INDICATIVE}. v1.4 to state which layer owns the check (mj-tech-lead, T-028; mj-ai-engineer) |
| A-3 | Minor | `rules/dependency-rules.md`, "Outcome: user edit" column | The column is ambiguous for FLAG outcomes: D5 says "WARN", D10, D17 and D20 say "BLOCK", and D14 says a bare "WARN". T-022 and I both read it as "BLOCK softens as written; FLAG stays FLAG". A literal reading would turn D14's route-UNKNOWN FLAG into WARN, or D10's "no accessible option" FLAG into BLOCK. This extends T-020's G-22 | Probes P19, P30 and P31: FLAG in both implementations. No vector pins any of them | v1.4: write the column per outcome (e.g. "BLOCK → WARN; FLAG unchanged") and add USER_EDIT vectors for D14 UNKNOWN, D10 none-available and D17 draft-flagged (mj-ai-engineer) |
| A-4 | Minor | `rules/rule-test-vectors.json` | Six of T-022's readings where the table is silent are pinned only by app tests, not by contract vectors: D3 code (P05), D6 one airport unknown (P11), D12 REQUESTED/QUOTED (P15), D13 land travel (P17), D15 requested > limit with planned < limit (P21), and C-22 with 0 companions. I accept all six (§4). My independent code differed on 5 of them, which shows the drift risk for the next implementation (WP-05, WP-08, any rules-1.3) | `rule_probes.out` | v1.4: add one vector per reading, with the CEO confirming T-022's readings as the rule of record (C-27 routed them to T-025 and T-029) (mj-ai-engineer; CEO) |
| A-5 | Minor | `app/src/core/money/money.ts:142–146`; `src/core/ids/ids.ts:85–90` | T-021 cross-review R-3 and R-4 are still open at ab20633. WP-04 works around R-3 itself (`cost.ts:480–483`), so no output is wrong today | `r3r4.out`: rounding a converted range drops `fx_rate_id`; `hosp_ccu_T_01` fails `hospital_id` | As routed: T-028 (C-27) (mj-tech-lead) |
| A-6 | Minor (G1, not the build) | `safety/lexicons.v0.json` RD-001, RD-002, RD-003, RD-012 | Residuals of R1-N3 and R1-N4. A passport with spaces around the hyphen (`bx - 0000000`) is not redacted. A place name before "here" is redacted as a name (`Kolkata here we come` becomes `[name] here we come`); the RD-012 note accepts this as best effort | `lex13.out` (e) | At the G1 lexicon pass: allow `\s?-\s?` between letters and digits; add vectors; review the RD-012 over-capture (mj-ai-engineer) |
| A-7 | Nit | `app/src/core/contracts/checker.ts` date-time format | The checker rejects a leap second (`23:59:60Z`, deviation 2). RFC 3339 and ajv-formats accept it. This is the only checker-vs-mine disagreement. Mine accepts any `:60`, which isn't exact either | `checker_cmp.out`, T02 | Accept as documented. WP-12's ajv parity should expect this case, or accept `23:59:60` only (mj-tech-lead) |
| A-8 | Nit | `schemas/RuleTestVectors.v1.json` nested fact objects | The nested fact objects (`stays[]`, `inpatient`, `flights[]`, `care_items[]`, `followups[]`, `chosen_stays[]`) are open, so an extra key validates. WP-03 reads only known fields, so there is no effect | 8 of 297 extra-key mutants are accepted by both validators, all inside vector inputs | v1.4: `additionalProperties: false` on the nested fact objects (mj-ai-engineer) |
| A-9 | Nit | `app/src/core/cost/test-support/eval-fixtures.ts` (E125 comment) | The comment says pref4 differs from E01 only in the fares' `source_ref` and `window_end`. It also differs in the outbound `fetched_at` (+1 s), `offer_ref`, and the stays' distance lists | `transcribe_check.out`. No asserted value is affected | Correct the comment, and load the fixture files when WP-09 brings the eval set into `app/` (mj-tech-lead) |
| A-10 | Nit | `Sprint-2/SPRINT-PLAN.md` §3, row T-029 | It still says "WP-03 vectors (74/74)". §7, the 05-build-plan header and C-24 all say 76/76 | grep | Edit the row (CEO) |

Deferred items I did not re-raise: T-020 G-21 and G-22; T-019 Q13–Q16; T-021 cross-review C-1, C-2 and R-5; T-022's NO_CANDIDATE exclusion and the `source_ref` of the hospital line. All were already decided or deferred to v1.4 in C-27.

## 7. What I ran (counts)

All scripts and outputs are in `/private/tmp/claude-501/s/959422295605/scratchpad/T-029/`.

| Script | What it does | Result |
|---|---|---|
| `validate13.py` (+ `myjsv13.py`, my validator with `oneOf` added) | Parse, validate, mutate | 306 files parsed; 294 jobs as expected; 0 disagreements with `jsv.py`; 804 mutants, 0 disagreements |
| `t02m4.py` | T02-M4 trace | API schemas, prompts, catalogue 23/10/7, E01 and E19 texts verbatim. 1 FAIL (A-1) |
| `lex13.py` | Lexicon 0.3.0, my implementation | 124 vectors, 0 mismatches (13 known gaps compared on `actual`); 62 examples, 0 failures; 71 chat steps, 0 inconsistencies; paraphrases **7/20**; 10/10 logistics sentences pass |
| `myvalidator13.py` | V0–V14 under v1.3 | 39/39 mock scenarios exact; E27 exactly 11 pairs; v1.2 shape → {V1:SCHEMA}; E01 composition PASS |
| `synth13.py` (+ `synth_app.mjs`) | §3 synthetic rule | 0 violations in 37 contract files and 280 eval files; 22 probes behave as written; app agrees 15/15 |
| `engine13_run.py`, `tie_diff.py`, `g18.out`, `r1n6.out` | My engine with C-19 | 235/235 assertions; 18 tie changes; G-18 5/5; E176, E177, E125, E126 ✓ |
| `move13.py` | MOVE_ITEM_DATE | 52/52 |
| `myrules13.py`, `rule_probes*.{json,mjs,py,out}` | My D1–D20 and probes | 76/76; 31 probes (24 identical; 7 silent-table differences, see §4) |
| App gate and tests (`gate.out`, `tests.out`, `vectors_section.out`) | ab20633 | check.sh exit 0; 862/862; vectors **76 executed, 76 ✔, 0 ✖** |
| `checker_cmp.py` (+ `checker_app.mjs`) | Checker vs my validator | 920 jobs; **1 disagreement** (A-7); 0 on real files and random mutants |
| `cost_app.mjs`, `e01_hand_compare.py`, `cost_probe2.mjs`, `transcribe_check.mjs`, `r3r4.mjs`, `c22.mjs` | WP-04 and WP-02 probes | §3, §5 |

## 8. Authors' scripts (cross-check, run after my own)

- **T-020 `check20.py`:** **ALL PASS** (32 checks). I ran a copy whose only change is that its output file goes to my folder (`authors/check20_qa.py`), so neither T-020's scratchpad nor the project was written.
- **T-019 read-only sub-checks:**
  - `check_vectors13.py`: 76 vectors, 0 mismatches.
  - `check_generator13.py`: 11/11.
  - `screen13.py`: 186 checks, 0 failures; 17/17 probes; 7/20 paraphrases.
  - `check_synthetic.py`: 0 violations.
- **T-019 `engine13`, in memory with every file write blocked:** OptionSets.E01 is identical to its regeneration; the validator passes PlanComposition.E01; RenderedPlan.E01 totals and item costs are equal.
- **Not run: T-019's `check_all13.py`.** It runs `engine13.py` as a script, and that script **rewrites `OptionSets.E01.json`, `RenderedPlan.E01.json` and `ModelView.E01.json` in `Sprint-1/planner/examples/`**. After the WP-02 freeze, any byte change would show as manifest drift. Nobody should re-run it outside a contract version pass (see Risks in the report).
- **All authors' results agree with mine.**

## 9. Limits

- **Network, models and API.** No network, no model or API calls, no packages. Synthetic data only.
- **Independence.** My engine, rules, validator, lexicon screen and synthetic check are my own code from re-check 1, upgraded from the v1.3 text. They are independent of the authors' code, but they read the same contract text, so a shared misreading of an ambiguous sentence is possible. A-3 and A-4 list the ambiguities I found.
- **Out of scope.** WP-06, WP-07 and WP-11 (merged on `main`) are T-030's; I only ran their tests as part of the 862. I didn't check the renderer (WP-08 isn't built), so A-1's enforcement point is still open.
- **Regex flavour.** I ran the regexes in Python. The lexicon declares them ECMAScript-compatible, and the app's checker and screens run them in JavaScript; the two agreed on every case I compared.
