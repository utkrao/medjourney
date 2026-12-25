# Cross-review of WP-03 (rules D1–D20) and WP-04 (cost engine)

**Reviewer:** mj-ai-engineer (T-025; consumer of both packages in WP-05) · **For:** mj-ceo, QA (T-029) · **Date:** 24 Dec 2026
**Under review:** `main` at `ab20633` (T-022 merged as `fd65764`; T-022 head `0137012`), read in `app/.worktrees/T-025` before any T-025 change. Read-only: I changed no WP-03 or WP-04 file. Baseline: `sh scripts/check.sh` green in the worktree.

## Verdict: ACCEPT WITH FIXES

Every one of the 20 rule functions does what its decision-table row says, including the rows no vector reaches, and the cost engine follows README §6.3 and deviations 10–13 exactly. I ran 31 probe cases of my own (table below). The rule and cost probes all behave as the table and §6.3 say. The three that misbehave are fact-builder cases (P14–P16: X-1, X-2, X-6). The E20 and E125 inputs are correct copies of the eval fixtures. **No defect changes an E01 number.** X-6 changes the D5 outcome expected by E46, E47 and E64 (not yet run end to end; that is WP-08/09).

Two fixes are needed in the fact builder before WP-08 wires V5. Both concern D5:
- **X-1** (latent): D5 reads a plan-level flag where the rule needs a per-option one.
- **X-6**: an interpreter item in a slot with no candidate counts as an interpreter, so E46, E47 and E64 get D5 PASS where they expect FLAG.

Two more items need a decision in contracts v1.4 (X-2, X-3). The rest are nits.

| # | Severity | Where | Finding | Owner |
|---|---|---|---|---|
| X-1 | **Major (latent)** | `src/core/rules/facts.ts:174` | D5 `interpreter_needed` comes from the plan-level `travellers.interpreter_needed`. The table and evals §8 define it per option (that option's hospital's languages) | mj-tech-lead (WP-03 owner), before WP-08 |
| X-2 | Minor (spec) | `src/core/rules/facts.ts:226` | D14 `earliest_first_appointment` = visa earliest arrival + 1. Evals README §8 says "the minimum hospital_consult start over options". The two differ when hospital lead days push every option past the user's date | CEO / mj-ai-engineer (contracts v1.4) |
| X-3 | Minor (spec) | `src/core/rules/rules.ts:204`, `:289-290`, `:365-367` | Under USER_EDIT, the FLAG outcomes of D5 and D10 (and D14 for route UNKNOWN) stay FLAG. The table's user-edit column reads WARN (D5) and BLOCK (D10). Same open point as eval gap G-22; no vector | QA T-029 to confirm; vectors in v1.4 |
| X-4 | Nit | `src/core/rules/facts.ts:109-112`, `:256` | D20 `booking_fee_minor` is the per-ticket rate; evals §8 says rate × tickets. Zero or non-zero is all D20 reads, so the outcome is the same | mj-tech-lead |
| X-6 | **Major** | `src/core/rules/facts.ts:177-178` | D5 `interpreter_hours_low` is read from the interpreter item even when its slot is NONE_AVAILABLE (no interpreter exists; item flagged NEEDS_COORDINATOR). The schema requires `hours_low`/`hours_high` on every interpreter item, so D5 PASSes. E46, E47 and E64 expect FLAG + INTERPRETER_MISSING | mj-tech-lead, before WP-08 |
| X-5 | Nit | `src/core/cost/test-support/eval-fixtures.ts:106-109` | The comment says pref4's fares differ from E01's only in `source_ref` and `window_end`. `fetched_at` (outbound, 04:29:11 vs :10) and `offer_ref` differ too. No amount or `valid_until` changes | mj-tech-lead |

## Checks done

### Rules: each row against the decision table (not only the vectors)
I read `rules.ts` against every column of `rules/dependency-rules.md`. All 20 functions match, and so do `runRules` (low and high scenarios; outcome = the more severe; codes = union) and `visaAttendantLimitAssumption`. Here are T-022's calls where the table is silent, with my reading of each:

| T-022 call | My reading | Evidence |
|---|---|---|
| **D3:** a dateless return without UNSCHEDULED BLOCKs with RETURN_UNSCHEDULED; a fixed date with an unknown clearance BLOCKs with RETURN_BEFORE_CLEARANCE; both dates known and no fixed date → FLAG | **Agree.** The table says "otherwise BLOCK", and these are the only two codes it offers | P1a–P1d |
| **D5:** no item while an interpreter is available → BLOCK with INTERPRETER_MISSING, without NEEDS_COORDINATOR | **Agree.** The NEEDS_COORDINATOR flag belongs to the FLAG case (no verified interpreter). In the BLOCK case the generator must add the item. USER_EDIT keeping FLAG is X-3 | P9a, P9b |
| **D6:** airports compared only when both are known; a pickup with no flight date → PICKUP_MISMATCH; no outbound flight → N/A | **Agree** | Read; the E01 FLAG is reproduced by T-022's tests |
| **D10/D14 severity:** two conditions at once → the more severe outcome, with both codes | **Agree.** The retry message and the renderer see every reason | P3a, P3b, P4a |
| **D12:** REQUESTED and QUOTED follow the draft rule; COMPLETED follows booked; inactive statuses → N/A | **Agree** | P6a–P6c |
| **D13:** no leg of a required kind (land travel) → N/A | **Agree.** There is nothing to carry the task | P8 shows the both-legs rule |
| **D18, D19 under USER_EDIT** ("—" in the table) behave as in a draft | **Agree.** The editor cannot change the hub or the countries | Read |
| **VISA_ATTENDANT_LIMIT kept apart from D15's codes** | **Agree.** D15-P2 applies the default and expects no codes. C-22's two triggers (default applied; requested > limit) are both implemented | P5a–P5d |

### Cost engine against README §6.3 and deviations 10–13
- Low pairs with low. Items round outward to US$10. Contingency = 10% of the rounded included lines except the hospital and the package fee (visa and booking fees in), floor/ceil, then outward (deviation 11). Then excl = MEDJOURNEY + OFFICIAL_PORTAL lines + contingency, and incl = excl + hospital. **Correct.**
- Per-leg fares, with travellers × fare + tickets × booking fee from the agent's rate card (deviation 10). **Correct.** The roll-up is the weakest included item, contingency left out (deviation 12): **correct.** Cab days are a generator quantity (deviation 13); the engine only reads them.
- Exclusions: an UNKNOWN hospital price (P12), a missing visa fee with VISA_FEE_UNKNOWN (P13) and user-arranged flights (T-022's E20 test). **NO_CANDIDATE (C-27)** is listed in `excluded_item_ids`, left out of the contingency base and the roll-up, and has cost null (P10, arithmetic below). A planning-buffer option caps stays, cabs, interpreter and care at PLATFORM_ESTIMATE, and only those (P11).
- `margin_minor` is null everywhere. `valid_until`, inclusions and exclusions travel with each cost (G-6).

### NO_CANDIDATE (C-27)
P10: E01 option A with STAY_PRE set to NONE_AVAILABLE. Base 1,110 − 90 = 1,020 … 1,900 − 180 = 1,720. Contingency 102 → 100 … 172 → 180. excl 1,020 + 400 + 100 = **1,520** … 1,720 + 400 + 180 = **2,300**; incl **5,320 … 7,500**. The engine returns exactly `{152000, 230000}` and `{532000, 750000}`, `excluded_item_ids = [it_A_stay_pre]`, confidence PARTNER_RATE_CARD.

### E20 and E125 inputs copied by hand: correct
A script compared every transcribed record in `test-support/eval-fixtures.ts` with `cs_bom_tkr_gb_w4.json` and `cs_ccu_tkr_bd_pref4.json`, field by field.
- **E20:** all 9 records are identical (a subset of the fixture). The option shape is right too:
  - rank-1 stay `stay_bom_T01` (0.6 km, nearest);
  - `cab_bom_T01` is the cheaper cab;
  - quantities from T01's protocol (pre-op 1–2, stay-before-travel 12–14);
  - flights are USER_ARRANGED with no booking fee.
- **E125:** the T06 hospital, protocol and package are identical. Differences:
  - the stays lack their T06 distances (the cost engine never reads distances; T06's nearest stay in the fixture is `stay_ccu_T03` at 3.6 km, as used);
  - the two fares differ in `source_ref`, `window_end`, `offer_ref` and the outbound `fetched_at` (X-5).

  No amount the engine reads differs.

## Findings

### X-1 (Major, latent) D5 needs a per-option `interpreter_needed`
- **Where:** `src/core/rules/facts.ts:174` (`interpreter_needed: travellers.interpreter_needed`).
- **Evidence:** the decision table says "`interpreter_needed` = no traveller language in **the hospital's** languages". Evals README §8 says "…in **the option hospital's** `languages`". OptionSets has one plan-level flag but a per-option INTERPRETER slot. Probe P15 sets the plan flag to true on E01 option A, whose INTERPRETER slot is NOT_NEEDED / LANGUAGE_MATCH: D5 returns FLAG `INTERPRETER_MISSING, NEEDS_COORDINATOR` for a hospital that speaks the patient's language. The reverse case is worse. With the plan flag false, an option whose hospital lacks the language gets D5 N/A, so V5 would miss a missing interpreter.
- **Why latent:** in every eval fixture, all hospitals of a hub agree on the language match (checked by script over all 35 CandidateSets), so no scenario changes today.
- **Fix:** derive it per option. Either (a) the option's INTERPRETER slot is not `NOT_NEEDED` with reason `LANGUAGE_MATCH`, or (b) none of `request.travellers.languages` (default `[request.language]`) is in the option hospital's `languages`. WP-05 sets the slot per option and the plan flag to "any option needs one" (T-025 report).

### X-6 (Major) D5 counts an interpreter item that has no interpreter
- **Where:** `src/core/rules/facts.ts:177` (`interpreter_hours_low: item('interpreter')?.quantities.hours_low ?? null`) with `rules.ts:202` ("no item" = `hours_low` null).
- **Evidence:**
  - Schema side: the OptionSets slot description says "NONE_AVAILABLE ⇒ item flagged NEEDS_COORDINATOR", and the item's `allOf` requires `hours_low` and `hours_high` on every `interpreter` item. E46 asserts that this item exists with NEEDS_COORDINATOR.
  - Probe 3: E01 option A with an INTERPRETER slot NONE_AVAILABLE and a schema-valid interpreter item (12–15 hours, NEEDS_COORDINATOR). D5 facts `{interpreter_needed: true, interpreter_hours_low: 12, interpreter_available: false}` give **PASS**.
  - E46, E47 and E64 assert D5 **FLAG**, and E46 asserts warning INTERPRETER_MISSING. So a schema-valid generator output cannot reach the expected D5 outcome through this fact builder.
- **Fix:** treat an interpreter item as missing (`interpreter_hours_low: null`) when its slot is not OPEN or the item carries NEEDS_COORDINATOR. Evals §8 "null if no item" then holds in substance: there is no interpreter. WP-05 emits the INTERPRETER_MISSING warning from the slot state, so the plan carries the code either way (T-025 report).

### X-2 (Minor, spec) What "earliest feasible first appointment" means in D14
- **Where:** `src/core/rules/facts.ts:226` (`earliest_first_appointment: addDays(visa.earliest_arrival, 1)`).
- **Evidence:** probe 2: EXACT timing `from` 15 Jul, E01 options A (first appointment 16 Jul) and C (21 Jul), without B. The fact is 14 Jul for both, so D14 PASSes, although no option meets the requested date. Evals §8's reading (minimum consult start over the options = 16 Jul) gives WARN `VISA_LEAD_PUSHES_DATES`. No eval scenario discriminates: every scenario that asserts D14 agrees under both readings (checked by script).
- **Fix:** decide in contracts v1.4. **Recommendation:** keep T-022's reading (visa-only), because the code and its chip name the visa. Correct evals §8, and add a hospital-lead-time code if the product wants that warning. WP-05 uses the fact builder as is.

### X-3 (Minor, spec) USER_EDIT and FLAG outcomes
- **Where:** `rules.ts:204` (D5 FLAG), `:289-290` (D10 FLAG), `:365-367` (D14 FLAG for route UNKNOWN).
- **Evidence:** P9b, P4d and P3c: FLAG under USER_EDIT. The table's user-edit column says WARN (D5), BLOCK (D10) and WARN (D14). T-022 reads that column as applying to the BLOCK branch only. That matches the recommendation in eval gap G-22 (a user edit cannot create an interpreter, an accessible stay or a visa route).
- **Fix:** add USER_EDIT vectors for the three FLAG branches in v1.4. QA T-029 confirms.

### X-4, X-5 (Nits)
See the table. X-4: multiply by tickets, or note the reading in `facts.ts`'s header. X-5: correct the comment.

## Probe cases (mine, run against `main` at ab20633)

| # | Input | Result | Expected by |
|---|---|---|---|
| P1a | D3: discharge 21 Jul, clearance 6 Aug, return fixed 6 Aug | PASS | table "fixed ≥ max → PASS" |
| P1b | D3: same, return 5 Aug | BLOCK RETURN_BEFORE_CLEARANCE | table |
| P1c | D3: both unknown, dateless, no flag | BLOCK RETURN_UNSCHEDULED | table "otherwise BLOCK" |
| P1d | D3: both unknown, fixed date + UNSCHEDULED | BLOCK RETURN_BEFORE_CLEARANCE | table (needs no fixed date) |
| P2a | D4: arrival 1 Dec 2027 (153 days; the apply_max bound applies) | PASS | decision = 3 Aug + 11 < 1 Dec |
| P2b/c | D4: arrival 12 Jul / 13 Jul (decision 12 Jul) | BLOCK / PASS | "arrival on the decision day BLOCKs" |
| P3a/b | D14: arrival 12 Jul and window 3–10 Jul, draft / user edit | BLOCK / WARN, both codes | table + T-022 severity call |
| P3c | D14: route UNKNOWN, USER_EDIT | FLAG + VISA_ROUTE_UNKNOWN, NEEDS_COORDINATOR, MISSING_DATA_VISA_ROUTE | G-22 reading (X-3) |
| P3d | D14: EXACT 20 Jul, earliest first appointment 25 Jul | WARN VISA_LEAD_PUSHES_DATES | table |
| P4a | D10: wheelchair, failing cab picked, none exists | BLOCK + ACCESSIBILITY_NOT_MET + ACCESSIBLE_OPTION_MISSING + NEEDS_COORDINATOR | table (the generator must leave the slot empty instead) |
| P4b | D10: wheelchair, cab slot empty, none exists | FLAG ACCESSIBLE_OPTION_MISSING, NEEDS_COORDINATOR | table |
| P4c | D10: walking aid, step-free stay, non-wheelchair cab | PASS | table (cabs only for wheelchair) |
| P5a | D15: 3 requested, no limit, PAPER_MEDICAL, 2 planned | WARN + assumption | table + C-22 |
| P5b | D15: route UNKNOWN, no limit | N/A, no assumption | table |
| P5c | D15: 3 requested, limit 2, 1 planned | BLOCK + assumption | table silent; planned must be min(req, limit) |
| P5d | D15: 2 requested = rule limit 2 | PASS, no assumption | C-22 |
| P6a/b | D12: REQUESTED + STANDARD, draft / user edit | BLOCK / WARN RETURN_FARE_NOT_FLEXIBLE | T-022 call |
| P6c | D12: CONFIRMED FLEXIBLE without UNSCHEDULED | BLOCK RETURN_BEFORE_CLEARANCE | table |
| P7a/b | D16: exactly 180 days / 181 days, no task | PASS / BLOCK FRRO_REGISTRATION_TASK | table (≤ threshold) |
| P8 | D13: wheelchair, outbound without MEDIF | BLOCK | table (both legs with mobility) |
| P10 | Cost: STAY_PRE NONE_AVAILABLE on E01 A | excl 1,520–2,300; incl 5,320–7,500; excluded `[it_A_stay_pre]` | hand arithmetic above |
| P11 | Cost: E01 A with `duration_source` PLANNING_BUFFER | stays and transfer PLATFORM_ESTIMATE; flights, visa, hospital and fee unchanged; total PLATFORM_ESTIMATE | §6.2 |
| P12 | Cost: no package for T01 | hospital excluded; incl and midpoint null; excl 1,620–2,490; HOSPITAL_PRICE_UNKNOWN | G-6, §6.3 |
| P13 | Cost: no visa fee rows | visa excluded, UNKNOWN; excl unchanged (fees were 0); VISA_FEE_UNKNOWN | C1 |
| P14/2 | Facts: EXACT 15 Jul, options A and C | D14 PASS (fact 14 Jul) | X-2 |
| P15 | Facts: plan `interpreter_needed` true, slot NOT_NEEDED | D5 FLAG | X-1 |
| P16 | Facts: interpreter slot NONE_AVAILABLE, item with hours and NEEDS_COORDINATOR | D5 PASS (E46 expects FLAG) | X-6 |

Probe scripts: `/private/tmp/claude-501/s/959422295605/scratchpad/probes.ts`, `probe2.ts`, `probe3.ts`, `cmp-fixtures.ts` (throwaway; output pasted above).
