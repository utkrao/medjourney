# Cross-review of WP-05 (T-025): skeleton builder and option generator

**Reviewer:** mj-tech-lead (T-026; consumer of WP-05 in WP-08) · **For:** mj-ceo, QA · **Date:** 24 Dec 2026
**Under review:** `src/core/generator/` at `main` 310e9da (T-025 head 1d8ba34), read in `app/.worktrees/T-026`. My Part 0 commits change only `rules/facts.ts`, `cost/cost.ts`, `money/money.ts`, `ids/ids.ts` and tests; no generator file. Read-only: I changed no WP-05 file. Baseline: `sh scripts/check.sh` green, 1047/1047 at 310e9da.

## Verdict: ACCEPT WITH FIXES

The generator does what README §6 and the T-025 report say. `OptionSets.E01` is reproduced with no field ignored. All 194 in-scope scenario assertions pass, and so does every `rule_outcome` assertion of the offline PLAN scenarios once my X-6 fix is in (112 checked; `src/core/rules/scenarios.test.ts`). T-025's decisions 1–7 are sound, and I agree with each (table below). I ran 9 probes of my own. Two Minor findings need a generator fix (G-1, G-2). One more is a contract ambiguity for v1.4 (G-3). **Nothing blocks WP-08:** WP-08 calls `generateOptionSets` unchanged.

| # | Severity | Where | Finding | Owner |
|---|---|---|---|---|
| G-1 | Minor | `generate.ts:153`, `:309` | An ACTIVE package whose `valid_until` is before `as_of` is still chosen as the hospital's package. After the A-2 fix (C-28) the cost engine prices it UNKNOWN, but the generator still cites it as a source, flags it STALE_DATA ("we'll check again") and raises no MISSING_DATA_HOSPITAL_PRICE notice | mj-ai-engineer (WP-05), next fix pass |
| G-2 | Minor | `generate.ts:302`, `:343-346` | STALE_DATA misses stale rate cards on slot items (stays, cabs, interpreters, care). Their price records come from the slot pick, not `source_record_ids`, so the check never sees them. "Older than 6 months" (catalogue `ntc_stale_data.v1`) isn't checked at all | mj-ai-engineer (WP-05) + mj-tech-lead (WP-08 final picks) |
| G-3 | Minor (contract) | `labels.ts:131`; README §6.1 vs C-21 | A preferred hospital with no label replaces "the last option whose hospital is not preferred". When that option is the one carrying the user's priority label, the priority label is lost. C-21 says the rule "keeps the user's own priority label" | CEO / mj-ai-engineer (contracts v1.4) |
| G-4 | Nit | `generate.ts:292-299` | The X-6 workaround's warning push is redundant now that `facts.ts` returns D5 FLAG (my commit 307552d). The notice part (MISSING_DATA_NO_INTERPRETER) is still needed: no rule emits it | mj-ai-engineer |

## T-025's decisions 1–7

| # | Decision | My reading | Evidence |
|---|---|---|---|
| 1 | Notices go in `screen.notices`; `screen.result` stays OK | **Agree.** It is OptionSets.v1's only notice field. WP-08 maps them to `RenderedPlan.notices` with catalogue template IDs | Schema; E01 (none); P2 below |
| 2 | `stay_attendant_inpatient` (slot STAY_PRE, rooms = ceil(attendants / 2), inpatient nights) when the hospital has no ATTENDANT_STAY | **Agree.** Without it D2 BLOCKs every such plan. The catalogue already has `ttl_stay_attendant_inpatient.v1`, so the contract expects the item. Side effect: STAY_PRE now has two items; see the T-023 review's N-4 (V15 lookup) | P9: 2 attendants, no ATTENDANT_STAY → stay_pre 2 rooms 2–3 nights; attendant stay 1 room 4–5 nights; ATTENDANT_STAYS_WITH_PATIENT not allowed |
| 3 | Care sessions 4–8 [E], with TO_BE_CONFIRMED_BY_HOSPITAL and CARE_TO_BE_CONFIRMED | **Agree** as an ops placeholder. T-025 open question 3 (WP-04 caps care at PLATFORM_ESTIMATE only through `duration_source`) should be decided with the count in v1.4 | Read |
| 4 | Allowed assumption codes = the codes whose fact holds; PACKAGE_TIER mandatory when no package was chosen | **Agree.** It reproduces E01's allowed list exactly and E42 | E01 deep-equal; scenario tests |
| 5 | The UNKNOWN-route visa buffer (45 days) is not a stay time: no PLANNING_BUFFER_NOT_MEDICAL_ADVICE on its own | **Agree.** The catalogue sentence talks about stay times. The buffer is disclosed through VISA_ROUTE_UNKNOWN, MISSING_DATA_VISA_ROUTE and NEEDS_COORDINATOR | E64 |
| 6 | No superlative reason code (EARLIEST_AVAILABLE, LOWEST_RANGE) on a single candidate or a full tie | **Agree.** It is C-19's reasoning applied to the "Why this?" lines, whose text ("the lowest rate of the verified choices") would otherwise be empty praise. ONLY_VERIFIED_OPTION covers the single case | Read `candidates.ts:58-68` |
| 7 | Hospital metrics use the standard-ranked provisional cost; the LOWEST_COST option is then re-ranked by price | **Agree.** Re-ranking can only lower that option's total, so the label stays true against the reference picks. A cheaper model pick in another option is V16's job, as README §6.1 says | E01 option C 4,530–6,410 equals the contract |

I also checked decisions 8–10. Decision 8 (the X-6 workaround) is G-4 now. Decisions 9 and 10 are sound. One note on 10: stale means `valid_until` < as_of only; see G-2.

## Findings

### G-1 (Minor) An expired package is still the hospital's package
- **Where:** `generate.ts:153` filters packages by `status === 'ACTIVE'` only; `generate.ts:309` raises MISSING_DATA_HOSPITAL_PRICE only when no package was found.
- **Evidence (probe P2b, E01 with T01's package `valid_until` 2027-06-30):** T01's option keeps `pkg_hosp_ccu_T01_tkr_2027q3` in `source_record_ids`, with flag STALE_DATA. The cost line is `HOSPITAL_PRICE_UNKNOWN` (after A-2), incl is null, and the mandatory codes gain HOSPITAL_PRICE_UNKNOWN. The notices are `[STALE_DATA]`, **not** MISSING_DATA_HOSPITAL_PRICE. So the user would read "we'll check it again" next to "Awaiting quote", for a package nobody may use. (When it is T03's package, P2, T03 simply loses LOWEST_COST and drops out, which is correct.)
- **Why Minor:** C-28 gives the filter to retrieval, no fixture holds such a package (checked by script), and the cost engine now never prices it.
- **Fix:** in `planFor`, also require `valid_until === null || valid_until >= as_of`, so an expired package counts as no package (the same rule as `cost.ts`).

### G-2 (Minor) Stale rate cards on slot items are never flagged
- **Where:** `generate.ts:302` tests `item.source_record_ids`, but stay, cab, interpreter and care items have empty `source_record_ids` (their price records come from the pick). `staleRecords` (`:343-346`) checks `valid_until` only.
- **Evidence (probe P5, E01 with `rc_stay_ccu_T01_dbl.valid_until` = 2027-06-30):** option A's stays show no STALE_DATA flag, the notices stay empty, and STALE_DATA_PRESENT is not mandatory. The catalogue (`ntc_stale_data.v1`) says "a protocol, package **or rate card** past `valid_until` or older than 6 months".
- **Fix:** (a) generator: also test the rank-1 candidate's rate cards for slot items, and add the 6-month `verified_at` test; (b) WP-08: the model can pick rank 2 or 3, so the final flag must come from the final price records. WP-08 does not add this yet; it is listed in T-026's open questions so the fix is one pass across both packages.

### G-3 (Minor, contract) PATIENT_CHOICE can replace the priority label
- **Where:** `labels.ts:131` (the last non-preferred option), as README §6.1 words it.
- **Evidence (probe P3, `cs_ccu_tkr_bd_pref4`, priority BALANCED, preferred T02, T03, T06):** BALANCED → T01 (not preferred), EARLIEST → T02, LOWEST_COST → T03 (both preferred). T06 then replaces index 0, giving `PATIENT_CHOICE:T06, EARLIEST:T02, LOWEST_COST:T03`. The user's own priority label is gone, against C-21's "this keeps the user's own priority label". The code follows the README's words, and E176/E177 don't reach this case.
- **Fix (v1.4):** state the rule for this edge. Recommendation: never replace the option carrying the priority label; replace the last non-preferred option *after* it, else leave the preferred hospital unplaced (and say so). Add a scenario.

### G-4 (Nit) Redundant X-6 warning
With D5 now FLAG through the fact builder, the rule loop already adds INTERPRETER_MISSING. The workaround's dedupe check keeps the output identical, so only the comment is stale. Keep the notice line.

## Probe cases (mine, on the T-026 worktree; generator code as at 310e9da)

| # | Input | Result | Expected |
|---|---|---|---|
| P1 | E01 twice; inputs compared after | Identical output; request and candidate set unchanged | Pure function |
| P2 | E01, T03 package `valid_until` 2027-06-30 | `BALANCED:T01, EARLIEST:T02` only (LOWEST_COST skipped: T02 is cheapest of the known, already taken) | §6.1: LOWEST_COST never to UNKNOWN |
| P2b | E01, T01 package `valid_until` 2027-06-30 | T01 kept, hospital line UNKNOWN, notices `[STALE_DATA]` only | G-1 |
| P3 | pref4, priority BALANCED, preferred T02/T03/T06 | `PATIENT_CHOICE:T06, EARLIEST:T02, LOWEST_COST:T03` | G-3 |
| P4 | E01, T01 also speaks `sw`, traveller `sw` | opt_A INTERPRETER NOT_NEEDED; opt_B, opt_C NONE_AVAILABLE with INTERPRETER_MISSING; plan flag true; NO_INTERPRETER_NEEDED not allowed | Per-option slots (feeds X-1) |
| P5 | E01, stay rate card `valid_until` 2027-06-30 | No STALE_DATA anywhere | G-2 |
| P6 | E01, EXACT 5 Jul | First appointments unchanged (16, 14, 21 Jul); warning VISA_LEAD_PUSHES_DATES (WARN) | D14 visa-only reading (X-2, C-28) |
| P7 | E01, wheelchair, no wheelchair cab | TRANSFER NONE_AVAILABLE, item NEEDS_COORDINATOR, warning ACCESSIBLE_OPTION_MISSING, schema-valid | D10 FLAG; the catalogue has no cab notice |
| P8 | E01 placeholders | 103, kinds: visa_lead, count, hospital, accreditation, provider, distance, date (items and milestones), cost, nights, flight_route, total | WP-08 resolves every kind |
| P9 | E01, 2 attendants, no ATTENDANT_STAY | rooms 2; attendant inpatient stay 1 room 4–5 nights | Decision 2 |

Also run: the whole generator suite (177 tests), plus every `rule_outcome` assertion through generator → facts → rules (112/112 after X-6; E46, E47 and E64 failed before).

Probe scripts (throwaway, outside `app/`): `/private/tmp/claude-501/s/959422295605/scratchpad/T-026/probe-wp05.ts`, `probe-wp05b.ts`, `rule-outcomes.ts`.
