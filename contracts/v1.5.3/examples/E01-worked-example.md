# Worked example: scenario E01 end to end

Contracts v1.5.1 (T-047; totals unchanged from v1.1) · 24 Dec 2026 · **SYNTHETIC.** Hospitals, stays, cabs, prices, fares and the FX rate are invented. Visa and country rows copy the Sprint-0 templates and keep their VERIFY status. All money is in US$ unless marked. Files: `PlanRequest.E01.json` → `CandidateSet.E01.json` → `OptionSets.E01.json` → `PlanComposition.E01.json` → `RenderedPlan.E01.json`.

E01 (eval set v0): *Bangladesh knee, standard. BD→CCU, TKR one knee, 1 attendant, window next 2 months, Essential. Expect 3 options; hub CCU; visa route E_MEDICAL; outbound before first appointment (D11); return UNSCHEDULED.*

## 1. Request

Patient from Dhaka (DAC), Bangladeshi, knee replacement (one knee, `ORTHO_TKR_UNI`), 1 attendant, age band 60–74, no mobility need, speaks Bengali, plan in English, window 1 Jul – 31 Aug 2027, Essential package, no budget given. `as_of` (today) = **Thu 1 Jul 2027**.

## 2. Screen and routing

| Check | Data | Result |
|---|---|---|
| Hold list (D19) | BD wave W1 | Not on hold → continue |
| Wave-4 (D20) | `wave4_no_flight_packages` false | Flights can be in the package |
| Procedure | `ORTHO_TKR_UNI` planner_supported, is_surgical | Supported; return flight is post-operative (D13) |
| Travellers | 1 patient + 1 attendant = 2 ≤ 5 | OK |
| Hub (D18) | BD `default_hubs` = [CCU], CCU ACTIVE, no preference | **CCU** |
| Visa (D14) | `visa_bd_v1`: E_MEDICAL, apply 4–120 days, buffer 7, attendant limit 2 (VERIFY) | Route E_MEDICAL |
| Attendants (D15) | 1 requested ≤ limit 2 | 1 planned |
| Rooms | ceil(2 / 2) | **1 double room** |
| Interpreter (D5) | Travellers speak `bn`; all three hospitals list `bn` | Not needed |
| Care (D17) | Essential package | No care items |

## 3. Candidate set (what retrieval returned)

| Hospital | Accreditation (verified) | Lead days | Pre-op days | Inpatient nights | Stay before travel | Package range (hospital-supplied) |
|---|---|---|---|---|---|---|
| `hosp_ccu_T01` | JCI, NABH | 15 | 1–2 | 4–5 | 10–14 | 3,800–5,200 `PROVIDER_INDICATIVE` |
| `hosp_ccu_T02` | NABH | 7 | 1–2 | 3–5 | 10–12 | 3,500–4,900 `PROVIDER_INDICATIVE` |
| `hosp_ccu_T03` | NABH | 20 | 2–3 | 4–6 | 12–14 | 3,000–4,200 `PROVIDER_INDICATIVE` |

All three offer `ATTENDANT_STAY` (the attendant sleeps in the patient's room while admitted).

| Stay | Double room / night | km to T01 / T02 / T03 | Step-free + accessible room | Kitchen |
|---|---|---|---|---|
| `stay_ccu_T01` | 45–60 | 0.5 / 2.8 / 6.0 | yes | no |
| `stay_ccu_T02` | 40–55 | 3.0 / 1.0 / 4.5 | yes | no |
| `stay_ccu_T03` | 30–42 | 6.5 / 3.5 / 2.0 | no | yes |
| `stay_ccu_T04` | 50–70 | 0.8 / 3.2 / 6.2 | no | yes |

Other prices: `cab_ccu_T01` airport trip 15–25, daily cab 12–18; `cab_ccu_T02` (wheelchair vehicle) 25–35, 20–28. Fares per traveller per leg: DAC→CCU 90–140 (standard, nonstop, live search); CCU→DAC 110–170 (flexible). Booking fee 15 per ticket (IATA agent rate card). Visa fees 0 per traveller (gratis e-Medical air scheme, template source, VERIFY). Journey Essential fee, variant A: 400 (fixed). FX: 1 USD = 120 BDT (synthetic).

## 4. Skeleton: anchors and offsets (Engine Spec §5)

**Visa anchor:** `as_of + apply_min_days + processing_buffer_days` = 1 Jul + 4 + 7 = **12 Jul** (expected decision). **Earliest arrival (D14, v1.2)** = anchor + 1 day = **13 Jul**.
**First appointment:** max(window start 1 Jul, visa anchor + 2 days = 14 Jul, `as_of` + hospital lead days).
Then: arrival = first appointment − 1 day (D1, D11); admission = first appointment + pre-op days; discharge = admission + inpatient nights; clearance = discharge + stay-before-travel days; earliest return = clearance + 1 day.

| Anchor | T01 (lead 15 → 16 Jul) | T02 (lead 7 → 8 Jul) | T03 (lead 20 → 21 Jul) |
|---|---|---|---|
| First appointment | max(1, 14, 16) = **16 Jul** | max(1, 14, 8) = **14 Jul** | max(1, 14, 21) = **21 Jul** |
| Arrival (flight out) | 15 Jul | 13 Jul | 20 Jul |
| Admission | 16+1 = 17 Jul … 16+2 = 18 Jul | 15 … 16 Jul | 21+2 = 23 … 21+3 = 24 Jul |
| Discharge | 17+4 = 21 Jul … 18+5 = 23 Jul | 15+3 = 18 … 16+5 = 21 Jul | 23+4 = 27 … 24+6 = 30 Jul |
| Clearance (milestone, hospital decides; C-11) | 21+10 = 31 Jul … 23+14 = 6 Aug | 18+10 = 28 Jul … 21+12 = 2 Aug | 27+12 = 8 Aug … 30+14 = 13 Aug |
| Earliest return (UNSCHEDULED) | 1 Aug … 7 Aug | 29 Jul … 3 Aug | 9 Aug … 14 Aug |

**Quantities** (low uses every low duration, high every high one):

| Quantity | Formula | T01 | T02 | T03 |
|---|---|---|---|---|
| Pre-op stay nights | admission − arrival = pre-op days + 1 | 2–3 | 2–3 | 3–4 |
| Recovery stay nights | earliest return − discharge = stay-before-travel + 1 | 11–15 | 11–13 | 13–15 |
| Daily cab days | pre-op days + 3 (admission, discharge, clearance review) | 4–5 | 4–5 | 5–6 |
| Airport trips | pickup + drop | 2 | 2 | 2 |
| Tickets | travellers × 1 per leg | 2 + 2 | 2 + 2 | 2 + 2 |

Date checks by hand: 1 Aug − 21 Jul = 10 + 1 = 11 nights; 7 Aug − 23 Jul = 8 + 7 = 15; 3 Aug − 21 Jul = 10 + 3 = 13; 9 Aug − 27 Jul = 4 + 9 = 13; 14 Aug − 30 Jul = 1 + 14 = 15. Every arrival (13, 15, 20 Jul) is on or after the earliest arrival (13 Jul) and the day before its first appointment.

The clearance row is a **milestone** (`ms_A_clearance`, TRAVEL_CLEARANCE): no price, no status, tagged "Hospital decides" (C-11). The return flight is anchored to discharge + stay-before-travel low + 1 day.

## 5. Option generator (Engine Spec §6)

Provisional costs use each hospital's rank-1 stay and the cheapest cab, which are also the model's final picks here, so they equal §7.

| Hospital | Incl. total (§7) | Midpoint | Verified accreditations | Rank-1 stay km | First appointment |
|---|---|---|---|---|---|
| T01 | 5,420–7,690 | 6,555 | 2 | 0.5 | 16 Jul |
| T02 | 5,050–7,190 | 6,120 | 1 | 1.0 | 14 Jul |
| T03 | 4,530–6,410 | 5,470 | 1 | 2.0 | 21 Jul |

**BALANCED score** = sum of four min-max normalised criteria (1 = best), equal weights:

| Hospital | Accreditation (x−1)/(2−1) | Proximity (2.0−km)/1.5 | Cost (6,555−mid)/1,085 | Date (21−day)/7 | **Score** |
|---|---|---|---|---|---|
| T01 | 1 | 1.000 | 0.000 | 0.714 | **2.714** |
| T02 | 0 | 0.667 | 0.401 | 1.000 | 2.068 |
| T03 | 0 | 0.000 | 1.000 | 0.000 | 1.000 |

Labels in order (default priority BALANCED). BALANCED takes the best score; EARLIEST and LOWEST_COST go only to a hospital that holds the best value outright or tied, and are **skipped** otherwise (v1.2, C-06): **BALANCED → T01** (opt_A); **EARLIEST → T02** (14 Jul is the minimum; opt_B); **LOWEST_COST → T03** (midpoint 5,470 is the minimum; no UNKNOWN prices; opt_C). No preferred hospital was given (v1.2 would add a PATIENT_CHOICE option for one). **Tie rule (v1.3, C-19):** the three hospitals differ on first appointment (14, 16 and 21 Jul), on incl. midpoint and on accreditations, so no superlative label is skipped and the labels are unchanged.

**Top 3 per slot and eligible reason codes** (from `OptionSets.E01.json`; stays ranked by distance, then price; near = ≤ 1.5 km):

| Option | HOSPITAL | STAY_PRE / STAY_RECOVERY (rank order) | TRANSFER |
|---|---|---|---|
| opt_A | T01: ACCREDITED_VERIFIED, LANGUAGE_MATCH, NONSTOP_FLIGHTS | stay T01: NEAR_HOSPITAL, ACCESSIBLE, LANGUAGE_MATCH · stay T04: NEAR_HOSPITAL, KITCHEN, LANGUAGE_MATCH · stay T02: ACCESSIBLE, LANGUAGE_MATCH, LOWEST_RANGE | cab T01: LOWEST_RANGE · cab T02: ACCESSIBLE |
| opt_B | T02: … + EARLIEST_AVAILABLE | stay T02: NEAR_HOSPITAL, ACCESSIBLE, LANGUAGE_MATCH, LOWEST_RANGE · stay T01 · stay T04 | same |
| opt_C | T03: … + LOWEST_RANGE | stay T03: KITCHEN, LANGUAGE_MATCH, LOWEST_RANGE · stay T02 · stay T01 | same |

INTERPRETER and CARE_PHYSIO are `NOT_NEEDED` (language match; Essential package). Mandatory assumption codes: PROTOCOL_DURATIONS, WINDOW_DATES_TBD, RETURN_UNSCHEDULED, FARES_NOT_HELD, HOSPITAL_PRICE_INDICATIVE, VISA_ROUTE.

## 6. Composition (model output) and validator

`PlanComposition.E01.json` picks the rank-1 stay for both stay slots and cab T01 in every option, with reason codes taken only from the eligible lists. **v1.3 (C-18):** the model writes no headline, no assumption sentence and no missing-information reason. It returns 8 assumption codes (the 6 mandatory ones plus FLEXIBLE_RETURN_FARE and ATTENDANT_STAYS_WITH_PATIENT), the missing field `budget`, one clarifying question ("Do you have a budget in mind for the part you pay to MedJourney?") and, per option, one hidden sentence with placeholders only, e.g. option A: `This option pairs {{hospital:hosp_ccu_T01}} with a step-free stay close to the hospital.`

Validator result (v1.3 reference script, precedence per README §5.2): V0 nothing to normalise · V1 API schema pass · V2 3 known option IDs with matching labels · V3 every OPEN slot filled once from its top 3, HOSPITAL copied · V4 every placeholder on the allow-list, none crossing options · V6 no forbidden claims · V7 no digits, number words, durations or relative dates · V8 no clinical, risk or suitability claims · V9 English · V10 lengths, counts and no repeated codes OK · V11 no personal data · V13 every reason code eligible · V14 all 6 mandatory assumption codes present, 2 more from the allowed list (text checks V4 and V6–V11 run on the 3 explanations and the question) · after costing, V16 LOWEST_COST still the lowest (4,530–6,410). **PASS on the first attempt.**

## 7. Cost engine (Engine Spec §7)

Rules applied: low pairs with low, high with high. Each item rounds **outward to the nearest US$10** (low down, high up). Contingency = 10% of the sum of the **rounded** included items except the hospital and the package fee (visa fees included, as in PRD-2 §11.8). It is rounded outward too. Totals are sums of rounded items.

### Option A: BALANCED, `hosp_ccu_T01`, `stay_ccu_T01`, `cab_ccu_T01`

| Item | Low: formula = raw | High: formula = raw | Rounded |
|---|---|---|---|
| Flight out | 2 × 90 + 2 × 15 = 210 | 2 × 140 + 2 × 15 = 310 | 210–310 |
| Flight return (flexible) | 2 × 110 + 2 × 15 = 250 | 2 × 170 + 2 × 15 = 370 | 250–370 |
| Stay before admission | 2 nights × 1 room × 45 = 90 | 3 × 1 × 60 = 180 | 90–180 |
| Stay after discharge | 11 × 1 × 45 = 495 | 15 × 1 × 60 = 900 | **490**–900 |
| Transfers | 2 × 15 + 4 × 12 = 78 | 2 × 25 + 5 × 18 = 140 | **70**–140 |
| Visa fees | 1 × 0 + 1 × 0 = 0 | 0 | 0–0 |
| *Contingency base* | 210+250+90+490+70+0 = **1,110** | 310+370+180+900+140+0 = **1,900** | |
| Contingency 10% | 111 | 190 | **110**–190 |
| Journey Essential fee | 400 | 400 | 400–400 |
| **Total excl. hospital** (`excl_hospital`) | 1,110 + 400 + 110 = **1,620** | 1,900 + 400 + 190 = **2,490** | **1,620–2,490** |
| Hospital, paid direct (`pay_to_hospital_direct`) | 3,800 | 5,200 | **3,800–5,200** |
| **Total incl. indicative hospital** | 1,620 + 3,800 = **5,420** | 2,490 + 5,200 = **7,690** | **5,420–7,690** |

### Option B: EARLIEST, `hosp_ccu_T02`, `stay_ccu_T02`, `cab_ccu_T01`

| Item | Low | High | Rounded |
|---|---|---|---|
| Flights out + return | 210 + 250 | 310 + 370 | 210–310, 250–370 |
| Stay before admission | 2 × 40 = 80 | 3 × 55 = 165 | 80–**170** |
| Stay after discharge | 11 × 40 = 440 | 13 × 55 = 715 | 440–**720** |
| Transfers | 2 × 15 + 4 × 12 = 78 | 2 × 25 + 5 × 18 = 140 | **70**–140 |
| Visa fees | 0 | 0 | 0–0 |
| *Contingency base* | 210+250+80+440+70 = **1,050** | 310+370+170+720+140 = **1,710** | |
| Contingency 10% | 105 | 171 | **100**–**180** |
| Fee | 400 | 400 | 400 |
| **Excl. hospital** | 1,050 + 400 + 100 = **1,550** | 1,710 + 400 + 180 = **2,290** | 1,550–2,290 |
| Hospital, direct | 3,500 | 4,900 | 3,500–4,900 |
| **Incl. hospital** | **5,050** | **7,190** | 5,050–7,190 |

### Option C: LOWEST_COST, `hosp_ccu_T03`, `stay_ccu_T03`, `cab_ccu_T01`

| Item | Low | High | Rounded |
|---|---|---|---|
| Flights out + return | 210 + 250 | 310 + 370 | 210–310, 250–370 |
| Stay before admission | 3 × 30 = 90 | 4 × 42 = 168 | 90–**170** |
| Stay after discharge | 13 × 30 = 390 | 15 × 42 = 630 | 390–630 |
| Transfers | 2 × 15 + 5 × 12 = 90 | 2 × 25 + 6 × 18 = 158 | 90–**160** |
| Visa fees | 0 | 0 | 0–0 |
| *Contingency base* | 210+250+90+390+90 = **1,030** | 310+370+170+630+160 = **1,640** | |
| Contingency 10% | 103 | 164 | **100**–**170** |
| Fee | 400 | 400 | 400 |
| **Excl. hospital** | 1,030 + 400 + 100 = **1,530** | 1,640 + 400 + 170 = **2,210** | 1,530–2,210 |
| Hospital, direct | 3,000 | 4,200 | 3,000–4,200 |
| **Incl. hospital** | **4,530** | **6,410** | 4,530–6,410 |

**Confidence roll-up** (weakest non-excluded item, contingency left out because it is a labelled planning buffer): PROVIDER_QUOTED (fee) > PROVIDER_INDICATIVE (flights, visa, hospital) > **PARTNER_RATE_CARD** (stays, cabs) → every option shows `PARTNER_RATE_CARD`. No item is excluded (`excluded_item_ids` = []).

**Local display** (BDT at the synthetic 120.00, rounded outward to BDT 100, written in DS §7 style): A excl. 1,620 × 120 = 194,400 … 2,490 × 120 = 298,800 → `৳1,94,400–2,98,800`; incl. 650,400 … 922,800; hospital 456,000 … 624,000. All are already multiples of 100.

**G-6 fields (v1.2):** each item cost now carries `valid_until` (package 30 Sep 2027, rate cards 31 Dec 2027, live fares 1 Jul 2027, fixed fee none) and the hospital's own `inclusions`/`exclusions`, shown verbatim. `margin_minor` stays null (C-12). `user_arranged` is null (not Wave-4).

## 8. Hand re-check (a second way)

1. **Group sums for option A.** Flights (210+250) + stays (90+490) + cabs 70 + visa 0 + fee 400 + contingency 110 = 460 + 580 + 70 + 400 + 110 = **1,620** ✓. High: (310+370) + (180+900) + 140 + 0 + 400 + 190 = 680 + 1,080 + 140 + 400 + 190 = **2,490** ✓.
2. **Outward rounding.** Every rounded low ≤ its raw low (495→490, 78→70, 111→110, 105→100, 103→100) and every rounded high ≥ its raw high (165→170, 715→720, 171→180, 168→170, 158→160, 164→170) ✓.
3. **Contingency rule matches PRD-2 §11.8.** There, 10% × (900+1,050+250+140+100) = 10% × 2,440 = 244 and 10% × 4,270 = 427: the same base definition (everything except hospital and fee, visa included) ✓.
4. **Ordering.** Incl. midpoints 6,555 > 6,120 > 5,470, so LOWEST_COST = T03 ✓. Excl. totals also fall A > B > C, consistent with cheaper stays and the same flights ✓.
5. **Independent recomputation.** The throwaway reference script (scratchpad) rebuilt `OptionSets.E01.json` and `RenderedPlan.E01.json` from the fixtures and asserted every total equal to the tables above. It passed (output pasted in the T-002 report).

## 9. Rules on option A (validator V5)

| Rule | Result | Why |
|---|---|---|
| D1, D11 | PASS | Arrive 15 Jul ≤ 16 Jul − 1 |
| D2 | PASS (low and high) | Stays 15→17 Jul and 21 Jul→1 Aug, inpatient 17→21 Jul with attendant bed; high case 15→18, 18→23, 23 Jul→7 Aug |
| D3 | FLAG `RETURN_UNSCHEDULED` | Clearance unknown; return has no date and carries `UNSCHEDULED` |
| D4 | PASS | Decision expected 1 + 4 + 7 = 12 Jul < arrival 15 Jul |
| D5, D7, D8, D9, D10, D17, D19, D20 | NOT_APPLICABLE | No interpreter need, no follow-ups (Essential), no budget, no tourism, no mobility need, no care, not hold, not Wave-4 |
| D6 | FLAG `FLIGHT_DETAILS_FOR_PICKUP` | Pickup matches the planned arrival; ticket details come later |
| D12 | PASS | Return priced on a flexible fare |
| D13 | FLAG `AIRLINE_ASSISTANCE_MEDIF` | Post-operative return carries the task |
| D14 | PASS | Arrival 15 Jul ≥ earliest arrival 13 Jul; earliest first appointment (14 Jul) is inside the window |
| D15 | PASS | 1 attendant planned, limit 2 |
| D16 | PASS | 15 Jul → 7 Aug = 23 days ≤ 180 |
| D18 | PASS | Hub CCU from country config |

Options B and C give the same outcomes. No rule BLOCKs.

## 10. What the user sees (option A, English)

v1.3: the headline is the BALANCED label's catalogue template (`hdl_balanced.v1`); the "Why this?" lines are built by code from the selected reason codes and the catalogue templates (README §5.4). The model's one-sentence explanation is stored for audit but not shown while `show_model_explanation` is off. Assumptions show a badge and a catalogue sentence; the missing budget shows "With a budget, we can show which options fit it."; the visa block shows "Apply online. The patient needs an e-Medical visa. Each companion needs an e-Medical Attendant visa." and "Apply 4–120 days before you travel." The only model text on screen is the clarifying question.

**v1.4 (T-032a), regenerated deliberately; every number unchanged.** Options B and C now use `hdl_earliest.v2` and `hdl_lowest_cost.v2`: "Test Hospital T02 (synthetic): the earliest planned dates of the options we suggested" and "Test Hospital T03 (synthetic): the lowest estimated total of the options we suggested" (PC-6). `rendered.warnings` stores the three RETURN_UNSCHEDULED chips as shown, "Return flight: date not set until your hospital says you can travel", one per option, `item_id` null (PC-2). `generated_by.generator_version` is `optgen-1.4.0` (G-1, G-2, G-3 change nothing in E01: no expired package, no stale record, no preferred hospital).

**v1.5 (T-041), regenerated deliberately; every number unchanged (18 totals and 27 item costs compared by script).** Option C's headline is `hdl_lowest_cost.v3`: "Test Hospital T03 (synthetic): the lowest cost estimate of the options we suggested" (T33-m5). The superlative "Why this?" lines read "It has the earliest planned first appointment of the options we suggested: 14 Jul 2027." (option B) and "It has the lowest cost estimate of the options we suggested: US$4,530–6,410." (option C) (Y-3). The PROTOCOL_DURATIONS sentence is `asm_protocol_durations.v3` (design note §6.4 proposal 4). `OptionSets.E01.missing_info_fields.allowed` = hospital_choice, budget, stay_preferences (no hospital chosen, no budget, no stay preferences; Q13); the composition's `budget` is on it, and `ModelView.E01` P2 shows the same list. `generator_version` is `optgen-1.5.0` (Q17 changes nothing in E01: no preferred hospital).

> **Test Hospital T01 (synthetic): a balance of cost, dates and distance**
> Why this?
> - Test Hospital T01 (synthetic) is JCI and NABH-accredited (checked 10 May 2027).
> - Staff at Test Hospital T01 (synthetic) speak your language.
> - Test Stay T01 (synthetic) is 0.5 km from the hospital.
> - Test Stay T01 (synthetic) has step-free access and an accessible room.
> - Test Cabs T01 (synthetic) has the lowest rate of the verified choices.
>
> Clearance to fly home · Hospital decides · Set by your hospital. Planning range: 31 Jul – 6 Aug 2027

Totals panel: Estimated total without hospital US$1,620–2,490 (৳1,94,400–2,98,800) · Hospital's own range, paid directly US$3,800–5,200 · Estimated total with hospital US$5,420–7,690. Every number above came from the cost engine or a provider record; every sentence above came from the catalogue. The model chose the codes and wrote only the hidden explanation and the question.

**v1.5.1 (T-047), regenerated deliberately; every number unchanged.** `generator_version` is `optgen-1.5.1` (L-5 changes nothing in E01: no hospital was chosen). `RegenerateItem.E29` keeps `stay_ccu_T02` but cites only ACCESSIBLE: under the re-rank of README §7.5, CHEAPER from `stay_ccu_T01` lists `stay_ccu_T03` (US$30–42 a night) before `stay_ccu_T02` (US$40–55), so LOWEST_RANGE belongs to T03.
