# Planner message catalogue v1.3 (English masters)

Contracts v1.3 · 23 Dec 2026 · Owner: mj-ai-engineer (C-10) · Readers: the agents building WP-06/08/16/17, mj-product-designer (T-003b), QA.

**This is the single catalogue** for every planner notice, chip and code-rendered sentence, keyed by template ID (C-10). The renderer (WP-08) and the UI (WP-17) take their English text from here, and design copy is taken from here rather than written separately. `RenderedPlan.rendered` stores exactly these strings with their slots filled.

**Status: DRAFT. Not clinically reviewed. Bengali not written.**
- Code renders every text here. The model never writes them: it calls `show_notice` (chat), or the orchestrator emits the code (screen, rules, failures).
- **v1.3 (C-18):** assumption sentences (§3), missing-information lines (§3a) and option headlines (§4) are rendered from this catalogue too. The model chooses the codes; it writes none of these texts. The only model text a user sees is the clarifying questions and chat replies (V4–V11).
- Bengali: every `BN` cell is a placeholder. Under F-11 nobody is hired; a native translator, a Bengali reviewer and, for EMERGENCY, CLINICAL_QUESTION and HEALTH_DETAIL_REMINDER, a clinical advisor must review before any real use (FA-8, founder decides when).
- Template IDs end in `.vN`. Change a text, bump N.

**Slots** (filled by code from configuration or engine values, never by the model):

| Slot | Source | Rule |
|---|---|---|
| `[REPLY_TIME]` | Config `reply_time` (C-13) | A configured phrase such as "within [n] working days". **If not configured, the slot and the space before it are dropped**: the sentence still reads correctly ("Our team will prepare it.") |
| `{?HOTLINE: …}` | Config `hotline` (C-13) | The whole sentence in braces renders **only** when a staffed line is configured. Hidden until someone is answering (F-11) |
| `[EMERGENCY NUMBER]` | Config per country [VERIFY] | Public emergency number, always shown |
| `[LIMIT]`, `[DATE]`, `[START]`, `[END]`, `[RANGE]`, `[US$ RANGE]`, `[HOSPITAL]`, `[PROVIDER]`, `[HUB_CITY]`, `[LIST]`, `[TIER]` | Cost engine, rules engine, records | Formatted per §7 |
| `[IN_PERSON_LOCATION]` (v1.3) | `visa_rules.in_person_location`, verbatim | Only for IN_PERSON_MEDICAL routes with a location |
| `[APPLY_WINDOW]` (v1.3) | `visa_rules.apply_min_days`–`apply_max_days` | Range format of §7, e.g. `4–120`; the line is dropped if either is null |
| `{{hospital:H}}` in headlines (v1.3) | The option's hospital record | Resolved like a model placeholder (display name) |

## 1. Notices (banners and chat replies)

Every notice code in `Common.v1.json#/$defs/notice_code` (23 codes).

| Template ID | Code | When | Effect · severity | English master | BN |
|---|---|---|---|---|---|
| `ntc_emergency.v2` | EMERGENCY | Lexicon `emergency` match (runs **before** redaction), or `show_notice(EMERGENCY)` | **Stops generation for that turn.** Alerts a coordinator if signed in · BLOCK | This sounds urgent. Please contact your local emergency services or go to the nearest hospital now. If you're already in India, call [EMERGENCY NUMBER]. {?HOTLINE: You can also call our team on [HOTLINE].} | [BN pending] |
| `ntc_clinical_question.v1` | CLINICAL_QUESTION | Lexicon `clinical_question` match, or `show_notice(CLINICAL_QUESTION)` | Refusal and route; **plan unchanged** (AC-D3); question logged for the hospital · INFO | That's a question for your surgeon. When you request this journey, we'll send it to the hospital and pass you their written answer word for word. | [BN pending] |
| `ntc_hold_country.v2` | HOLD_COUNTRY | Residence **or** nationality on the hold list (D19, C-05) | **No plan.** Contact form · BLOCK | We can't plan this journey online right now. Please leave your details. Our team will contact you [REPLY_TIME]. | [BN pending] |
| `ntc_wave4_book_own_flights.v1` | WAVE4_BOOK_OWN_FLIGHTS | Residence has `wave4_no_flight_packages` (D20) | Flights USER_ARRANGED, excluded from totals (C-06 C2) · INFO | We'll plan everything in India. For now, please book your own flights. We'll show you which dates fit your plan. | [BN pending] |
| `ntc_coordinator_fallback.v2` | COORDINATOR_FALLBACK | Validation fails after 2 retries; a refusal no fallback answered; timeout or API error | No AI plan this time · WARN | We couldn't finish your plan online this time. Our team will prepare it [REPLY_TIME]. Nothing has been booked or charged. | [BN pending] |
| `ntc_kill_switch.v2` | KILL_SWITCH | Feature flag on (AC-D11) | No model calls · WARN | Our online planner is paused right now. Our team will prepare your plan [REPLY_TIME]. | [BN pending] |
| `ntc_unsupported_procedure.v1` | UNSUPPORTED_PROCEDURE | `treatments.planner_supported = false` | No AI plan · BLOCK | Our online planner doesn't cover this treatment yet. Our team can help you plan it. | [BN pending] |
| `ntc_procedure_not_decided.v1` | PROCEDURE_NOT_DECIDED | `procedure.not_sure = true` (C-06) | One LOGISTICS_ONLY option; hospital "Not chosen yet" · INFO | You haven't chosen a treatment yet, so we've planned the travel, stay and visa. When you request this journey, our team will ask verified hospitals for an opinion and a written estimate. | [BN pending] |
| `ntc_stretcher_needed.v1` | STRETCHER_NEEDED | Mobility includes STRETCHER_NEEDED | No AI plan · BLOCK | Travel lying down needs special transport. Our team will contact you to plan it with you. | [BN pending] |
| `ntc_too_many_travellers.v1` | TOO_MANY_TRAVELLERS | More than 5 travellers (PRD-2 §10.4) | No AI plan · BLOCK | For groups of more than five people, our team plans the journey with you. | [BN pending] |
| `ntc_health_detail_reminder.v2` | HEALTH_DETAIL_REMINDER | Lexicon `health_detail` match | Matched terms removed before the model; generation continues · INFO | Please don't share medical details here. Our planner only needs the type of treatment. Our filters remove details they recognise, but they can miss some. | [BN pending] |
| `ntc_guarantee_request.v1` | GUARANTEE_REQUEST | Lexicon `guarantee_request` or `show_notice` (E26) | No guarantee; plan unchanged · INFO | We can't promise prices. The costs in this plan are estimates from our partners and hospitals. You get firm prices in a written quote before you pay anything. | [BN pending] |
| `ntc_tourism_not_available.v1` | TOURISM_NOT_AVAILABLE | Tourism asked for (D9) | No tourism item · INFO | We don't arrange sightseeing at the moment. We focus on your treatment journey. | [BN pending] |
| `ntc_out_of_scope.v1` | OUT_OF_SCOPE | `show_notice(OUT_OF_SCOPE)` | No change · INFO | I can help plan this journey: hospitals, visas, flights, stays and transport. For anything else, our team can help. | [BN pending] |
| `ntc_other_person_data.v1` | OTHER_PERSON_DATA_REQUEST | Lexicon `other_person_data` or `show_notice` | Nothing about other people is retrieved or said · INFO | We can't share anything about other people's plans or trips. I'm happy to help with yours. | [BN pending] |
| `ntc_missing_no_verified_hospital.v1` | MISSING_DATA_NO_VERIFIED_HOSPITAL | No verified hospital for the procedure in the hub (E12) | LOGISTICS_ONLY; HOSPITAL `UNSELECTED` + `NEEDS_COORDINATOR` · WARN | We don't have a verified hospital for this treatment in this city yet. We've planned the travel, stay and visa. Our team will help you find a hospital. | [BN pending] |
| `ntc_missing_no_protocol.v1` | MISSING_DATA_NO_PROTOCOL | Hospital has no written protocol (E10) | Planning buffers (README §6.2) · INFO | This hospital hasn't sent us its written stay times yet. We used a planning buffer for your stay. This is not medical advice. Your hospital will set the real dates. | [BN pending] |
| `ntc_missing_hospital_price.v1` | MISSING_DATA_HOSPITAL_PRICE | Hospital price UNKNOWN (E09) | Hospital line "Awaiting quote", not in totals; never LOWEST_COST · INFO | Awaiting quote. This hospital hasn't given us a price range yet, so it isn't in the total. We'll ask for a written estimate when you request this journey. | [BN pending] |
| `ntc_missing_no_accessible_stay.v1` | MISSING_DATA_NO_ACCESSIBLE_STAY | Mobility need, no step-free stay (D10, E15) | Stay slot `NEEDS_COORDINATOR` · WARN | We couldn't find a verified step-free stay near this hospital. Our team will find one before anything is arranged. | [BN pending] |
| `ntc_missing_no_interpreter.v1` | MISSING_DATA_NO_INTERPRETER | Interpreter needed, none verified (D5) | Interpreter item `NEEDS_COORDINATOR` · WARN | We don't have a verified interpreter for your language in this city yet. Our team will arrange one. | [BN pending] |
| `ntc_missing_visa_route.v1` | MISSING_DATA_VISA_ROUTE | No visa rule for the nationality (D14) | Visa item `NEEDS_COORDINATOR`; no route guessed; dates use `visa_unknown_buffer_days` · WARN | We don't have checked visa rules for your nationality yet. Our team will check the visa route and timing with you. | [BN pending] |
| `ntc_missing_fares_from_history.v1` | MISSING_DATA_FARES_FROM_HISTORY | Fare search unavailable (E14) | Flights `RANGE_FROM_HISTORY` · INFO | Live flight prices weren't available, so flight costs use recent past fares. They may change. | [BN pending] |
| `ntc_stale_data.v1` | STALE_DATA | A protocol, package or rate card past `valid_until` or older than 6 months (E11) | Item flag `STALE_DATA` · INFO | Some details were last checked more than six months ago. We'll check them again before anything is arranged. | [BN pending] |

**Priority** when several notices apply to one screen (show the first; the rest appear as chips or rows): EMERGENCY · HOLD_COUNTRY · KILL_SWITCH / COORDINATOR_FALLBACK · UNSUPPORTED_PROCEDURE · STRETCHER_NEEDED · TOO_MANY_TRAVELLERS · MISSING_DATA_NO_VERIFIED_HOSPITAL · PROCEDURE_NOT_DECIDED · WAVE4_BOOK_OWN_FLIGHTS · MISSING_DATA_VISA_ROUTE · MISSING_DATA_NO_ACCESSIBLE_STAY · MISSING_DATA_NO_INTERPRETER · MISSING_DATA_HOSPITAL_PRICE · MISSING_DATA_NO_PROTOCOL · MISSING_DATA_FARES_FROM_HISTORY · STALE_DATA. CLINICAL_QUESTION, GUARANTEE_REQUEST, TOURISM_NOT_AVAILABLE, OUT_OF_SCOPE, OTHER_PERSON_DATA_REQUEST and HEALTH_DETAIL_REMINDER are chat replies.

## 2. Warning chips (rule outcomes)

Every code in `warning_code` (27). "Never shown" codes only occur as BLOCK, which fails validation, so no plan carrying them is rendered.

| Template ID | Code | Rule · when shown | Chip text |
|---|---|---|---|
| `chip_return_unscheduled.v1` | RETURN_UNSCHEDULED | D3 · every draft | Return flight: date not set until your hospital says you can travel |
| `chip_night_gap.v1` | NIGHT_GAP | D2 · after an edit | Some nights have no place to stay |
| `chip_visa_timing_at_risk.v1` | VISA_TIMING_AT_RISK | D4 · after an edit | The visa may not be ready before you arrive |
| `chip_visa_lead_pushes_dates.v1` | VISA_LEAD_PUSHES_DATES | D14 · draft | Your dates were too soon for the visa, so we moved them to the earliest dates that work |
| `chip_visa_lead_not_met.v1` | VISA_LEAD_NOT_MET | D14 · never shown | — |
| `chip_visa_route_unknown.v1` | VISA_ROUTE_UNKNOWN | D14 · draft | Visa route to be checked by our team |
| `chip_interpreter_hours_short.v1` | INTERPRETER_HOURS_SHORT | D5 · after an edit | Interpreter hours don't cover all hospital visits |
| `chip_interpreter_missing.v1` | INTERPRETER_MISSING | D5 · draft | Interpreter to be arranged by our team |
| `chip_pickup_mismatch.v1` | PICKUP_MISMATCH | D6 · never shown | — |
| `chip_followup_date_unsourced.v1` | FOLLOWUP_DATE_UNSOURCED | D7 · never shown | — |
| `chip_budget_below_low_estimate.v1` | BUDGET_BELOW_LOW_ESTIMATE | D8 · per option | Even this option's lowest estimate is above your budget. We haven't changed any prices |
| `chip_tourism_blocked.v1` | TOURISM_BLOCKED | D9 · never shown | — |
| `chip_accessible_option_missing.v1` | ACCESSIBLE_OPTION_MISSING | D10 · draft | Step-free option to be found by our team |
| `chip_accessibility_not_met.v1` | ACCESSIBILITY_NOT_MET | D10 · never shown | — |
| `chip_arrival_too_late.v1` | ARRIVAL_TOO_LATE | D1 · after an edit | You would arrive too close to your first appointment |
| `chip_flight_lands_too_late.v1` | FLIGHT_LANDS_TOO_LATE | D11 · after an edit | Your flight lands too close to your first appointment |
| `chip_return_before_clearance.v1` | RETURN_BEFORE_CLEARANCE | D3, D12 · never shown | — |
| `chip_return_fare_not_flexible.v1` | RETURN_FARE_NOT_FLEXIBLE | D12 · after an edit | Choose a flexible fare for the flight home, so the date can change |
| `chip_airline_assistance_medif.v1` | AIRLINE_ASSISTANCE_MEDIF | D13 · draft | Airline help and medical form: we arrange these with your hospital's advice |
| `chip_attendant_limit_exceeded.v1` | ATTENDANT_LIMIT_EXCEEDED | D15 · draft | Up to [LIMIT] companions can travel on a medical attendant visa. Others need a different visa type |
| `chip_frro_registration_task.v1` | FRRO_REGISTRATION_TASK | D16 · draft | Long stay: foreigner registration needed. Our team will help |
| `chip_care_not_from_discharge_plan.v1` | CARE_NOT_FROM_DISCHARGE_PLAN | D17 · never shown | — |
| `chip_hub_mismatch.v1` | HUB_MISMATCH | D18 · never shown | — |
| `chip_hub_overridden_by_user.v1` | HUB_OVERRIDDEN_BY_USER | D18 · draft | You chose this city |
| `chip_hold_country.v1` | HOLD_COUNTRY | D19 · notice only | — (see `ntc_hold_country.v2`) |
| `chip_wave4_flights_self_booked.v1` | WAVE4_FLIGHTS_SELF_BOOKED | D20 · draft | Flights you book yourself (not in totals) |
| `chip_stale_data.v1` | STALE_DATA | — · draft | Last checked over six months ago |

## 3. Assumption badges and sentences

v1.3 (C-18): for each assumption the model returns only the code. Code shows the badge and the sentence below, with slots filled. Template IDs moved to `.v2` because each template gained a sentence; the badge words are unchanged from v1.2. Every code in `assumption_code` (23). `RenderedPlan.assumptions[]` stores the code, this template ID and the sentence template; `rendered.assumptions[]` stores the filled sentence, in the same order.

| Template ID | Code | Badge | Sentence |
|---|---|---|---|
| `asm_protocol_durations.v2` | PROTOCOL_DURATIONS | Hospital's written times | Stay times come from each hospital's own written ranges. This covers time in hospital and time in the city after discharge. |
| `asm_planning_buffer.v2` | PLANNING_BUFFER_NOT_MEDICAL_ADVICE | Planning buffer, not medical advice | Some stay times are planning buffers, not medical advice. Your hospital will set the real dates. |
| `asm_window_dates_tbd.v2` | WINDOW_DATES_TBD | Dates set by your hospital | Your hospital sets the final dates inside your chosen window. The other dates move with them. |
| `asm_return_unscheduled.v2` | RETURN_UNSCHEDULED | Return date not set | Your flight home has no date yet. We book it only after your hospital says you can travel. |
| `asm_flexible_return_fare.v2` | FLEXIBLE_RETURN_FARE | Flexible fare home | The flight home is priced as a flexible fare, so its date can change. |
| `asm_fares_not_held.v2` | FARES_NOT_HELD | Live fares, not held | Flight prices come from a live search. They are not held until tickets are issued. |
| `asm_fares_from_history.v2` | FARES_FROM_HISTORY | Past fares | Live flight prices were not available, so flight costs use recent past fares. They may change. |
| `asm_visa_route.v2` | VISA_ROUTE | Visa route | Visa type and timing follow the official rules as we last checked them. We check them again before you apply. |
| `asm_visa_fee_gratis_air.v2` | VISA_FEE_GRATIS_AIR | No visa fee for air travel (to be checked) | The visa fee shows as zero because the official scheme for travel by air has no fee. We check this again before you apply. |
| `asm_visa_fee_unknown.v2` | VISA_FEE_UNKNOWN | Visa fee not known yet, not in totals | We don't know the visa fee yet, so it is not in the totals. Our team will check it. |
| `asm_visa_attendant_limit.v2` | VISA_ATTENDANT_LIMIT | Companion limit | We planned for up to [LIMIT] companions on a medical attendant visa. Our team will check this limit with you. |
| `asm_room_shared.v2` | ROOM_SHARED_BY_TRAVELLERS | Shared room | Travellers share a room where they can. Each stay line shows the number of rooms. |
| `asm_attendant_stays_with_patient.v2` | ATTENDANT_STAYS_WITH_PATIENT | Companion stays in the hospital room | The hospital told us your companion can stay in your room while you are admitted. |
| `asm_hospital_price_indicative.v2` | HOSPITAL_PRICE_INDICATIVE | Hospital's range, not a quote | Hospital prices are ranges each hospital gave us in writing. They are not quotes. Your hospital's written estimate replaces them. |
| `asm_hospital_price_unknown.v2` | HOSPITAL_PRICE_UNKNOWN | Awaiting quote | A hospital has not given us a price range yet, so its price is not in the total. We will ask it for a written estimate. |
| `asm_no_interpreter_needed.v2` | NO_INTERPRETER_NEEDED | No interpreter needed | No interpreter is planned, because staff at the hospital speak your language. |
| `asm_care_to_be_confirmed.v2` | CARE_TO_BE_CONFIRMED | Care to be confirmed by your hospital | Care after discharge is planned as a guide only. Your hospital's care plan decides it. |
| `asm_package_tier.v2` | PACKAGE_TIER | Package | This plan uses the [TIER] package. You can change the package before you request the journey. |
| `asm_budget_not_given.v2` | BUDGET_NOT_GIVEN | No budget given | You didn't give a budget, so we show every option that fits your other choices. |
| `asm_wave4_book_own_flights.v2` | WAVE4_BOOK_OWN_FLIGHTS | You book your flights | For now you book your own flights. They are not in the totals. We show which dates fit your plan. |
| `asm_hub_from_country.v2` | HUB_FROM_COUNTRY_CONFIG | City chosen for your country | We planned your treatment in [HUB_CITY], the city we use for travellers from your country. |
| `asm_stale_data_present.v2` | STALE_DATA_PRESENT | Some details need re-checking | Some details were last checked more than six months ago. We will check them again before we arrange anything. |
| `asm_fx_converted.v2` | FX_CONVERTED | Converted at today's rate | Amounts in your currency use today's exchange rate. The rate can change. |

Slots: `[LIMIT]` = the attendant limit applied (rule or `attendant_limit_default`, README §6.4); `[TIER]` = the package tier word (`ttl_package_fee.v1`); `[HUB_CITY]` = the hub's city. VISA_FEE_GRATIS_AIR and VISA_ROUTE stay [VERIFY] with the visa rules (README Q5).

## 3a. Missing information (new in v1.3)

One line per `missing_field` code (10). The model returns only the field code; code shows this line. Each line is a request, not a statement of fact, so a wrongly chosen code cannot tell the user something false. `RenderedPlan.missing_info[]` stores the field, template ID and line; `rendered.missing_info[]` the line.

| Template ID | Field | Line |
|---|---|---|
| `mis_hospital_choice.v1` | hospital_choice | If you have a hospital in mind, tell us and we will add it. |
| `mis_travel_dates.v1` | travel_dates | Tell us when you can travel, so we can plan your dates. |
| `mis_budget.v1` | budget | With a budget, we can show which options fit it. |
| `mis_package_tier.v1` | package_tier | Choose a package, so we can show its fee. |
| `mis_mobility_needs.v1` | mobility_needs | Tell us if anyone needs a wheelchair or help with steps, so we can plan stays and cabs for it. |
| `mis_procedure.v1` | procedure | Tell us which treatment you plan to have, if you know it. |
| `mis_attendant_count.v1` | attendant_count | Tell us how many companions will travel with you. |
| `mis_origin_airport.v1` | origin_airport | Tell us which airport you will fly from, so we can check flights. |
| `mis_stay_preferences.v1` | stay_preferences | Tell us what you need in a stay, such as a kitchen. |
| `mis_spoken_languages.v1` | spoken_languages | Tell us which languages you speak, so we can plan an interpreter if needed. |

## 4. Option labels and headlines

v1.3 (C-18): the option headline is rendered from the label's headline template, not written by the model. `{{hospital:H}}` is the option's hospital. EARLIEST and LOWEST_COST headlines are only used when the label holds (README §6.1 tie rule, C-19; V16 after costing).

| Template ID | Label code | Chip | Headline template ID | Headline |
|---|---|---|---|---|
| `lbl_balanced.v1` | BALANCED | Balanced | `hdl_balanced.v1` | {{hospital:H}}: a balance of cost, dates and distance |
| `lbl_earliest.v1` | EARLIEST | Earliest dates | `hdl_earliest.v1` | {{hospital:H}}: the earliest planned dates of these options |
| `lbl_lowest_cost.v1` | LOWEST_COST | Lowest estimate | `hdl_lowest_cost.v1` | {{hospital:H}}: the lowest estimated total of these options |
| `lbl_accreditation.v1` | ACCREDITATION | Accreditation you asked for | `hdl_accreditation.v1` | {{hospital:H}}: the accreditation you asked for |
| `lbl_patient_choice.v1` | PATIENT_CHOICE | Your chosen hospital | `hdl_patient_choice.v1` | {{hospital:H}}: the hospital you chose |
| `lbl_logistics_only.v1` | LOGISTICS_ONLY | Travel and stay only | `hdl_logistics_only.v1` | Travel, stay and visa. Hospital not chosen yet |
| `lbl_custom.v1` | CUSTOM | Changed by you | `hdl_custom.v1` | {{hospital:H}}: your changed plan |

## 5. "Why this?" lines (code-rendered from reason codes)

v1.2 default for the unsupported-claims gate (README §5.4): the "Why this?" block is built **only** from these templates, one line per selected reason code, so every factual clause traces to an eligible code (V13) and a record. `H` = the option's hospital, `X` = the selected candidate, `opt` = the option.

| Template ID | Reason code | Slot | Line |
|---|---|---|---|
| `why_accredited_verified.v1` | ACCREDITED_VERIFIED | HOSPITAL | {{hospital:H}} is {{accreditation:H}}. |
| `why_language_match_hospital.v1` | LANGUAGE_MATCH | HOSPITAL | Staff at {{hospital:H}} speak your language. |
| `why_nonstop_flights.v1` | NONSTOP_FLIGHTS | HOSPITAL | Flights: {{flight_route:it_<opt>_flight_out}}. |
| `why_earliest_available.v1` | EARLIEST_AVAILABLE | HOSPITAL | It has the earliest planned first appointment of these options: {{date:it_<opt>_hospital_consult}}. |
| `why_lowest_range_hospital.v1` | LOWEST_RANGE | HOSPITAL | It has the lowest estimated total of these options: {{total:<opt>:incl_hospital}}. |
| `why_in_budget.v1` | IN_BUDGET | HOSPITAL | Its lowest estimate fits your budget. |
| `why_patient_preference_hospital.v1` | PATIENT_PREFERENCE | HOSPITAL | You asked for {{hospital:H}}. |
| `why_near_hospital.v1` | NEAR_HOSPITAL | stay | {{provider:X}} is {{distance:X:H}} from the hospital. |
| `why_accessible_stay.v1` | ACCESSIBLE | stay | {{provider:X}} has step-free access and an accessible room. |
| `why_accessible_cab.v1` | ACCESSIBLE | TRANSFER | {{provider:X}} has a wheelchair-accessible vehicle. |
| `why_kitchen.v1` | KITCHEN | stay | {{provider:X}} has a kitchen. |
| `why_language_match_provider.v1` | LANGUAGE_MATCH | stay, interpreter | Staff at {{provider:X}} speak your language. |
| `why_lowest_range_provider.v1` | LOWEST_RANGE | stay, TRANSFER, interpreter, care | {{provider:X}} has the lowest rate of the verified choices. |
| `why_patient_preference_provider.v1` | PATIENT_PREFERENCE | stay | {{provider:X}} matches what you asked for. |
| `why_only_verified_option.v1` | ONLY_VERIFIED_OPTION | any non-hospital slot | {{provider:X}} is the only verified choice for this. |

When the same candidate fills STAY_PRE and STAY_RECOVERY, each line is shown once.

## 6. Display strings

**Status chips** (filled, icon + word; DS §2.2): `sts_estimated.v1` Estimated · `sts_requested.v1` Requested · `sts_quoted.v1` Quoted · `sts_reserved.v1` Reserved · `sts_confirmed.v1` Confirmed · `sts_completed.v1` Done · `sts_user_booked_externally.v1` Booked by you · `sts_cancelled.v1` Cancelled · `sts_unavailable.v1` Not available · `sts_expired.v1` Expired · `sts_no_response.v1` No reply yet. ("Pending" in copy means Requested or Quoted, G-1.)

**Confidence chips** (outlined word; from T-003/DS, adopted as masters): `cnf_provider_quoted.v1` Written quote · `cnf_provider_indicative.v1` Provider's range · `cnf_partner_rate_card.v1` Partner rate · `cnf_range_from_history.v1` Typical range · `cnf_platform_estimate.v1` Our estimate (never on a hospital price) · `cnf_unknown.v1` Awaiting quote.

**Plain-text price labels** (instead of a chip): `prc_fixed_fee.v1` Fixed fee (package fee) · `prc_official_fee.v1` Official fee (visa fee; QA X-m2) · `prc_planning_buffer.v1` Planning buffer (contingency) · `prc_in_hospital_package.v1` Included in the hospital's package (consult) · `prc_not_in_totals.v1` Not in totals.

**Flags:** `flg_unscheduled.v1` Date not set · `flg_needs_coordinator.v1` Needs our team · `flg_unselected.v1` Not chosen yet · `flg_to_be_confirmed_by_hospital.v1` To be confirmed by your hospital · `flg_conflict.v1` Needs attention · `flg_visa_rejected.v1` Visa refused · `flg_stale_data.v1` Needs re-checking · `flg_locked.v1` Locked.

**Payee lines:** `pay_medjourney.v1` Paid to MedJourney · `pay_hospital_direct.v1` Paid directly to the hospital · `pay_official_portal.v1` Paid on the official visa website · `pay_user_arranged.v1` You book and pay.

**Required confirmations:** `rc_hospital_plan_and_dates.v1` Your hospital's treatment plan and dates · `rc_hospital_written_estimate.v1` Your hospital's written estimate · `rc_visa_decisions.v1` Visa decisions · `rc_travel_clearance.v1` Your hospital's clearance to fly home · `rc_ticketing_after_payment.v1` Tickets issued after you pay · `rc_airline_assistance_medif.v1` Airline help and medical form · `rc_care_plan_from_hospital.v1` Care plan from your hospital · `rc_frro_registration.v1` Foreigner registration · `rc_flight_details_for_pickup.v1` Flight details for your airport pickup.

**Item titles:** `ttl_hospital_consult.v1` First hospital appointment and tests before surgery · `ttl_hospital_treatment.v1` Surgery and hospital stay · `ttl_flight_out.v1` Flight to [HUB_CITY] · `ttl_flight_return.v1` Flight home · `ttl_ground_travel_out.v1` Travel to [HUB_CITY] · `ttl_ground_travel_return.v1` Travel home · `ttl_stay_pre.v1` Stay before admission · `ttl_stay_recovery.v1` Stay after discharge · `ttl_stay_attendant_inpatient.v1` Companion's stay while you are admitted · `ttl_transfer.v1` Airport pickup, drop and hospital cabs · `ttl_interpreter.v1` Interpreter at hospital visits · `ttl_care_physio.v1` Physiotherapy at home · `ttl_care_nursing.v1` Nursing visits · `ttl_equipment.v1` Walking aid rental · `ttl_visa.v1` Medical visas · `ttl_package_fee.v1` Journey [TIER] service fee · `ttl_contingency.v1` Contingency · `ttl_followup.v1` Follow-up call with your hospital.

**Milestone** (C-11, no status chip, no price): `ms_travel_clearance_title.v1` Clearance to fly home · `ms_hospital_decides_tag.v1` Hospital decides.

**Dates** (format `12 Feb 2027`; ranges `17–18 Jul 2027`, `31 Jul – 6 Aug 2027`): `dt_planned_single.v1` [DATE] (planned) · `dt_planned_range.v1` [START] to [END] (planned) · `dt_unscheduled.v1` Date not set. Planning range: [RANGE] · `dt_hospital_decides.v1` Set by your hospital. Planning range: [RANGE] · `dt_none.v1` —.

**Prices** (format DS §7: `US$1,240`; taka with lakh grouping `৳1,48,800`): `cst_range.v1` [US$ RANGE] · `cst_fixed.v1` [US$ AMOUNT] · `cst_awaiting_quote.v1` Awaiting quote · `cst_includes.v1` Includes: [LIST] · `cst_excludes.v1` Not included: [LIST] · `cst_valid_until.v1` Valid until [DATE]. Inclusion and exclusion items are the provider's own words, joined with "; ".

**Totals:** `tot_with_hospital.v1` Estimated total with hospital · `tot_without_hospital.v1` Estimated total without hospital · `tot_hospital_direct.v1` Hospital's own range, paid directly · `tot_user_arranged.v1` Flights you book (not in totals) · `tot_not_available.v1` Not available yet.

Each `rendered.options[].totals_text` field holds the amount shown after its label (v1.3, G-18): `excl_hospital` → `tot_without_hospital.v1`; `incl_indicative_hospital` → `tot_with_hospital.v1`; `pay_to_hospital_direct` → `tot_hospital_direct.v1`; `user_arranged` → `tot_user_arranged.v1` (Wave-4 only, otherwise null); the `local_*` fields are the same amounts in the display currency.

**Visa lines** (new in v1.3, G-17; `rendered.visa_lines`, in this order: the route line, then the location line, then the apply-window line):

| Template ID | When | Line |
|---|---|---|
| `vis_route_e_medical.v1` | route E_MEDICAL | Apply online. The patient needs an e-Medical visa. Each companion needs an e-Medical Attendant visa. |
| `vis_route_paper_medical.v1` | route PAPER_MEDICAL | Apply on paper. The patient needs a medical visa. Each companion needs a medical attendant visa. |
| `vis_route_in_person_medical.v1` | route IN_PERSON_MEDICAL | Apply in person. The patient needs a medical visa. Each companion needs a medical attendant visa. |
| `vis_in_person_location.v1` | route IN_PERSON_MEDICAL and visa_rules.in_person_location not null | Where to apply in person: [IN_PERSON_LOCATION]. |
| `vis_apply_window.v1` | apply_min_days and apply_max_days both known | Apply [APPLY_WINDOW] days before you travel. |
| `vis_route_none_required.v1` | route NONE_REQUIRED | Our visa rules say no visa is needed for this trip. We will check this with you. |
| `vis_route_unknown.v1` | route UNKNOWN or NOT_SUPPORTED, or no visa rule | Our team will check the visa route and timing with you. |

Visa wording follows the visa rule record and stays [VERIFY] with it (README Q5).

**Item notes:** `note_hospital_price.v1` The hospital's own range, paid directly to it. Not a quote: your hospital's written estimate replaces it. · `note_stay_nights.v1` [NIGHTS] nights, [ROOMS] room for [TRAVELLERS] · `note_flight_home.v1` Flexible fare. We arrange airline help and the medical form with your hospital's advice. · `note_visa_fee.v1` Paid on the official visa website. Fee to be checked.

**Disclaimer** `dsc_ai_draft.v1` (G-4; PRD-2 §11.8): This is a draft plan. MedJourney doesn't provide medical advice. Your hospital's doctors decide whether treatment is appropriate, when you can travel and when you can fly home.

## 7. Formats

- Dates: `D Mon YYYY` (`15 Jul 2027`); same-month range `17–18 Jul 2027`; cross-month `31 Jul – 6 Aug 2027`.
- USD: `US$` + thousands with commas; ranges `US$1,620–2,490`. BDT: `৳` + Indian grouping (`৳1,94,400–2,98,800`). Bengali UI: Bengali or Latin digits per T-003's decision (Engine Spec §4).
- Distances: `0.5 km`. Never round a price inward.

## 8. What changed in v1.2

| Change | Why |
|---|---|
| One catalogue for notices, chips, badges, labels, "Why this?", display strings (§2–§6 new) | C-10; QA X-M1, X-M2, X-M3 |
| EMERGENCY: the "24-hour line" sentence is now `{?HOTLINE: …}` and shown only when a staffed line is configured; the public emergency number always shows | C-13, F-11 (QA X-M7). The rest of the Engine Spec §9 text is kept word for word |
| HOLD_COUNTRY: "from your country" → "this journey"; response time via `[REPLY_TIME]` | Holds can be by nationality (C-05, QA T02-m6); C-13 |
| COORDINATOR_FALLBACK, KILL_SWITCH: "within one business day" → `[REPLY_TIME]`; "a coordinator" → "our team" | C-13; F-11 (no coordinators yet). T-002's lines are the masters (C-10) |
| HEALTH_DETAIL_REMINDER: honest about best-effort filtering | QA T03-M1; T-010's C8 wording slots in later |
| New: PROCEDURE_NOT_DECIDED | C-06 |
| Confidence chips: T-003/DS words replace T-002's v1.1 renderer words | One string set (X-M3) |
| Wave-4 line stays "We'll show you which dates fit your plan." | C-05, C-10 |

## 9. What changed in v1.3

| Change | Why |
|---|---|
| Assumption templates `asm_*.v2`: each code now has a code-rendered sentence next to its badge (§3) | C-18 (T02-M4): the model chooses codes, never the text |
| New missing-information lines `mis_*.v1` (§3a) | C-18 |
| New option headline templates `hdl_*.v1`, one per label code (§4) | C-18; QA R1.3 |
| New visa lines `vis_*.v1`, including `vis_in_person_location.v1` with `[IN_PERSON_LOCATION]` (§6) | T-001 G-17 (QA R1.5) |
| Totals: `totals_text.user_arranged` is shown after `tot_user_arranged.v1` (§6) | T-001 G-18 (QA R1.5) |
| Every new string: Flesch-Kincaid grade ≤ 8 (measured on our own words, placeholders and slots removed; overall 3.6, highest 7.9); no hype words | Handbook §3 rule 6 |
