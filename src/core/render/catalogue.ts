// The planner message catalogue (WP-08; contracts v1.5 safety/notice-templates.md, C-10).
//
// Every user-facing string the renderer writes, keyed by template ID and copied verbatim
// from the catalogue's English masters. Slots ([REPLY_TIME], [LIMIT], {{hospital:H}}, ...)
// are filled by render.ts, never by a model (C-18). catalogue.test.ts reads the catalogue
// file itself and fails on any difference, so a catalogue change shows up here as a test
// failure, not as silently drifting copy.
//
// Bengali is not written in the catalogue yet (every BN cell is a placeholder, FA-8), so
// only English is available.

import type { AssumptionCode, Confidence, ItemFlag, ItemKey, LabelCode, MissingField, NoticeCode, VisaRoute, WarningCode } from '../contracts/types/common.ts';

/** Catalogue §1, §3, §3a, §4, §5 and the visa lines of §6: table rows, by template ID. */
export const CATALOGUE_TABLES: Readonly<Record<string, string>> = Object.freeze({
  "ntc_emergency.v2": "This sounds urgent. Please contact your local emergency services or go to the nearest hospital now. If you're already in India, call [EMERGENCY NUMBER]. {?HOTLINE: You can also call our team on [HOTLINE].}",
  "ntc_clinical_question.v1": "That's a question for your surgeon. When you request this journey, we'll send it to the hospital and pass you their written answer word for word.",
  "ntc_hold_country.v2": "We can't plan this journey online right now. Please leave your details. Our team will contact you [REPLY_TIME].",
  "ntc_wave4_book_own_flights.v1": "We'll plan everything in India. For now, please book your own flights. We'll show you which dates fit your plan.",
  "ntc_coordinator_fallback.v2": "We couldn't finish your plan online this time. Our team will prepare it [REPLY_TIME]. Nothing has been booked or charged.",
  "ntc_coordinator_fallback_turn.v1": "We couldn't answer this online right now. Your plan is saved as it is. Nothing has been booked or charged.",
  "ntc_kill_switch.v2": "Our online planner is paused right now. Our team will prepare your plan [REPLY_TIME].",
  "ntc_kill_switch_turn.v1": "Our online planner is paused right now. Your plan is saved as it is.",
  "ntc_unsupported_procedure.v1": "Our online planner doesn't cover this treatment yet. Our team can help you plan it.",
  "ntc_procedure_not_decided.v1": "You haven't chosen a treatment yet, so we've planned the travel, stay and visa. When you request this journey, our team will ask verified hospitals for an opinion and a written estimate.",
  "ntc_stretcher_needed.v1": "Travel lying down needs special transport. Our team will contact you to plan it with you.",
  "ntc_too_many_travellers.v1": "For groups of more than five people, our team plans the journey with you.",
  "ntc_health_detail_reminder.v2": "Please don't share medical details here. Our planner only needs the type of treatment. Our filters remove details they recognise, but they can miss some.",
  "ntc_guarantee_request.v1": "We can't promise prices. The costs in this plan are estimates from our partners and hospitals. You get firm prices in a written quote before you pay anything.",
  "ntc_tourism_not_available.v1": "We don't arrange sightseeing at the moment. We focus on your treatment journey.",
  "ntc_out_of_scope.v2": "I can help plan this journey: hospitals, visas, flights, stays and transport. For anything else, you can ask our team when you request this journey.",
  "ntc_other_person_data.v1": "We can't share anything about other people's plans or trips. I'm happy to help with yours.",
  "ntc_missing_no_verified_hospital.v1": "We don't have a verified hospital for this treatment in this city yet. We've planned the travel, stay and visa. Our team will help you find a hospital.",
  "ntc_missing_no_protocol.v1": "This hospital hasn't sent us its written stay times yet. We used a planning buffer for your stay. This is not medical advice. Your hospital will set the real dates.",
  "ntc_missing_hospital_price.v1": "Awaiting quote. This hospital hasn't given us a price range yet, so it isn't in the total. We'll ask for a written estimate when you request this journey.",
  "ntc_missing_no_accessible_stay.v1": "We couldn't find a verified step-free stay near this hospital. Our team will find one before anything is arranged.",
  "ntc_missing_no_interpreter.v1": "We don't have a verified interpreter for your language in this city yet. Our team will arrange one.",
  "ntc_missing_visa_route.v1": "We don't have checked visa rules for your nationality yet. Our team will check the visa route and timing with you.",
  "ntc_missing_fares_from_history.v1": "Live flight prices weren't available, so flight costs use recent past fares. They may change.",
  "ntc_stale_data.v2": "Some details were last checked more than [STALE_PERIOD] ago. We'll check them again before anything is arranged.",
  "ntc_no_alternative.v1": "We couldn't find another checked choice that fits. Your plan hasn't changed.",
  "ntc_change_failed.v1": "We couldn't make that change. Your plan hasn't changed. Please try again.",
  "ntc_preferred_not_placed.v1": "We couldn't fit every hospital you chose into these options. You can ask our team about it when you request this journey.",
  "asm_protocol_durations.v3": "Where a hospital gave us written stay times, we used them. This covers time in hospital and time in the city after discharge.",
  "asm_planning_buffer.v2": "Some stay times are planning buffers, not medical advice. Your hospital will set the real dates.",
  "asm_window_dates_tbd.v2": "Your hospital sets the final dates inside your chosen window. The other dates move with them.",
  "asm_return_unscheduled.v2": "Your flight home has no date yet. We book it only after your hospital says you can travel.",
  "asm_flexible_return_fare.v2": "The flight home is priced as a flexible fare, so its date can change.",
  "asm_fares_not_held.v2": "Flight prices come from a live search. They are not held until tickets are issued.",
  "asm_fares_from_history.v2": "Live flight prices were not available, so flight costs use recent past fares. They may change.",
  "asm_visa_route.v2": "Visa type and timing follow the official rules as we last checked them. We check them again before you apply.",
  "asm_visa_fee_gratis_air.v3": "The official scheme for travel by air has no visa fee. We check this again before you apply.",
  "asm_visa_fee_unknown.v2": "We don't know the visa fee yet, so it is not in the totals. Our team will check it.",
  "asm_visa_attendant_limit.v2": "We planned for up to [LIMIT] companions on a medical attendant visa. Our team will check this limit with you.",
  "asm_room_shared.v2": "Travellers share a room where they can. Each stay line shows the number of rooms.",
  "asm_attendant_stays_with_patient.v2": "The hospital told us your companion can stay in your room while you are admitted.",
  "asm_hospital_price_indicative.v2": "Hospital prices are ranges each hospital gave us in writing. They are not quotes. Your hospital's written estimate replaces them.",
  "asm_hospital_price_unknown.v2": "A hospital has not given us a price range yet, so its price is not in the total. We will ask it for a written estimate.",
  "asm_no_interpreter_needed.v2": "No interpreter is planned, because staff at the hospital speak your language.",
  "asm_care_to_be_confirmed.v2": "Care after discharge is planned as a guide only. Your hospital's care plan decides it.",
  "asm_package_tier.v2": "This plan uses the [TIER] package. You can change the package before you request the journey.",
  "asm_budget_not_given.v2": "You didn't give a budget, so we show every option that fits your other choices.",
  "asm_wave4_book_own_flights.v2": "For now you book your own flights. They are not in the totals. We show which dates fit your plan.",
  "asm_hub_from_country.v2": "We planned your treatment in [HUB_CITY], the city we use for travellers from your country.",
  "asm_stale_data_present.v3": "Some details were last checked more than [STALE_PERIOD] ago. We will check them again before we arrange anything.",
  "asm_fx_converted.v2": "Amounts in your currency use today's exchange rate. The rate can change.",
  "mis_hospital_choice.v1": "If you have a hospital in mind, tell us and we will add it.",
  "mis_travel_dates.v1": "Tell us when you can travel, so we can plan your dates.",
  "mis_budget.v1": "With a budget, we can show which options fit it.",
  "mis_package_tier.v1": "Choose a package, so we can show its fee.",
  "mis_mobility_needs.v1": "Tell us if anyone needs a wheelchair or help with steps, so we can plan stays and cabs for it.",
  "mis_procedure.v1": "Tell us which treatment you plan to have, if you know it.",
  "mis_attendant_count.v1": "Tell us how many companions will travel with you.",
  "mis_origin_airport.v1": "Tell us which airport you will fly from, so we can check flights.",
  "mis_stay_preferences.v1": "Tell us what you need in a stay, such as a kitchen.",
  "mis_spoken_languages.v1": "Tell us which languages you speak, so we can plan an interpreter if needed.",
  "hdl_balanced.v1": "{{hospital:H}}: a balance of cost, dates and distance",
  "hdl_earliest.v2": "{{hospital:H}}: the earliest planned dates of the options we suggested",
  "hdl_lowest_cost.v3": "{{hospital:H}}: the lowest cost estimate of the options we suggested",
  "hdl_accreditation.v1": "{{hospital:H}}: the accreditation you asked for",
  "hdl_patient_choice.v1": "{{hospital:H}}: the hospital you chose",
  "hdl_logistics_only.v1": "Travel, stay and visa. Hospital not chosen yet",
  "hdl_custom.v1": "{{hospital:H}}: your changed plan",
  "why_accredited_verified.v1": "{{hospital:H}} is {{accreditation:H}}.",
  "why_language_match_hospital.v1": "Staff at {{hospital:H}} speak your language.",
  "why_nonstop_flights.v1": "Flights: {{flight_route:it_<opt>_flight_out}}.",
  "why_earliest_available.v2": "It has the earliest planned first appointment of the options we suggested: {{date:it_<opt>_hospital_consult}}.",
  "why_lowest_range_hospital.v2": "It has the lowest cost estimate of the options we suggested: {{total:<opt>:incl_hospital}}.",
  "why_in_budget.v1": "Its lowest estimate fits your budget.",
  "why_patient_preference_hospital.v1": "You asked for {{hospital:H}}.",
  "why_near_hospital.v1": "{{provider:X}} is {{distance:X:H}} from the hospital.",
  "why_accessible_stay.v1": "{{provider:X}} has step-free access and an accessible room.",
  "why_accessible_cab.v1": "{{provider:X}} has a wheelchair-accessible vehicle.",
  "why_kitchen.v1": "{{provider:X}} has a kitchen.",
  "why_language_match_provider.v1": "Staff at {{provider:X}} speak your language.",
  "why_lowest_range_provider.v1": "{{provider:X}} has the lowest rate of the verified choices.",
  "why_patient_preference_provider.v1": "{{provider:X}} matches what you asked for.",
  "why_only_verified_option.v1": "{{provider:X}} is the only verified choice for this.",
  "vis_route_e_medical.v1": "Apply online. The patient needs an e-Medical visa. Each companion needs an e-Medical Attendant visa.",
  "vis_route_paper_medical.v1": "Apply on paper. The patient needs a medical visa. Each companion needs a medical attendant visa.",
  "vis_route_in_person_medical.v1": "Apply in person. The patient needs a medical visa. Each companion needs a medical attendant visa.",
  "vis_in_person_location.v1": "Where to apply in person: [IN_PERSON_LOCATION].",
  "vis_apply_window.v1": "Apply [APPLY_WINDOW] days before you travel.",
  "vis_route_none_required.v1": "Our visa rules say no visa is needed for this trip. We will check this with you.",
  "vis_route_unknown.v1": "Our team will check the visa route and timing with you.",
  // §2 warning chips with a text (v1.4, PC-2: rendered.warnings stores them as shown)
  "chip_return_unscheduled.v1": "Return flight: date not set until your hospital says you can travel",
  "chip_night_gap.v1": "Some nights have no place to stay",
  "chip_visa_timing_at_risk.v1": "The visa may not be ready before you arrive",
  "chip_visa_lead_pushes_dates.v1": "Your dates were too soon for the visa, so we moved them to the earliest dates that work",
  "chip_visa_lead_not_met.v2": "The visa may not be ready before you arrive",
  "chip_visa_route_unknown.v1": "Visa route to be checked by our team",
  "chip_interpreter_hours_short.v1": "Interpreter hours don't cover all hospital visits",
  "chip_interpreter_missing.v1": "Interpreter to be arranged by our team",
  "chip_budget_below_low_estimate.v1": "Even this option's lowest estimate is above your budget. We haven't changed any prices",
  "chip_accessible_option_missing.v1": "Step-free option to be found by our team",
  "chip_arrival_too_late.v1": "You would arrive too close to your first appointment",
  "chip_flight_lands_too_late.v1": "Your flight lands too close to your first appointment",
  "chip_return_fare_not_flexible.v1": "Choose a flexible fare for the flight home, so the date can change",
  "chip_airline_assistance_medif.v1": "Airline help and medical form: we arrange these with your hospital's advice",
  "chip_attendant_limit_exceeded.v1": "Up to [LIMIT] companions can travel on a medical attendant visa. Others need a different visa type",
  "chip_frro_registration_task.v1": "Long stay: foreigner registration needed. Our team will help",
  "chip_hub_overridden_by_user.v1": "You chose this city",
  "chip_wave4_flights_self_booked.v1": "Flights you book yourself (not in totals)",
  "chip_stale_data.v2": "Last checked over [STALE_PERIOD] ago",
});

/** Catalogue §6 and the disclaimer: inline display strings, by template ID. */
export const CATALOGUE_INLINE: Readonly<Record<string, string>> = Object.freeze({
  // Status chips
  'sts_estimated.v1': 'Estimated',
  'sts_requested.v1': 'Requested',
  'sts_quoted.v1': 'Quoted',
  'sts_reserved.v1': 'Reserved',
  'sts_confirmed.v1': 'Confirmed',
  'sts_completed.v1': 'Done',
  'sts_user_booked_externally.v1': 'Booked by you',
  'sts_cancelled.v1': 'Cancelled',
  'sts_unavailable.v1': 'Not available',
  'sts_expired.v1': 'Expired',
  'sts_no_response.v1': 'No reply yet',
  // Confidence chips
  'cnf_provider_quoted.v1': 'Written quote',
  'cnf_provider_indicative.v1': "Provider's range",
  'cnf_partner_rate_card.v1': 'Partner rate',
  'cnf_range_from_history.v1': 'Typical range',
  'cnf_platform_estimate.v1': 'Our estimate',
  'cnf_unknown.v1': 'Awaiting quote',
  // Plain-text price labels
  'prc_fixed_fee.v1': 'Fixed fee',
  'prc_official_fee.v1': 'Official fee',
  'prc_planning_buffer.v1': 'Planning buffer',
  'prc_in_hospital_package.v1': "Included in the hospital's package",
  'prc_not_in_totals.v1': 'Not in totals',
  // Item titles
  'ttl_hospital_consult.v1': 'First hospital appointment and tests before surgery',
  'ttl_hospital_treatment.v1': 'Surgery and hospital stay',
  'ttl_flight_out.v1': 'Flight to [HUB_CITY]',
  'ttl_flight_return.v1': 'Flight home',
  'ttl_ground_travel_out.v1': 'Travel to [HUB_CITY]',
  'ttl_ground_travel_return.v1': 'Travel home',
  'ttl_stay_pre.v1': 'Stay before admission',
  'ttl_stay_recovery.v1': 'Stay after discharge',
  'ttl_stay_attendant_inpatient.v1': "Companion's stay while you are admitted",
  'ttl_transfer.v1': 'Airport pickup, drop and hospital cabs',
  'ttl_interpreter.v1': 'Interpreter at hospital visits',
  'ttl_care_physio.v1': 'Physiotherapy at home',
  'ttl_care_nursing.v1': 'Nursing visits',
  'ttl_equipment.v1': 'Walking aid rental',
  'ttl_visa.v1': 'Medical visas',
  'ttl_package_fee.v1': 'Journey [TIER] service fee',
  'ttl_contingency.v1': 'Contingency',
  'ttl_followup.v1': 'Follow-up call with your hospital',
  // Milestone
  'ms_travel_clearance_title.v1': 'Clearance to fly home',
  'ms_hospital_decides_tag.v1': 'Hospital decides',
  // Dates
  'dt_planned_single.v1': '[DATE] (planned)',
  'dt_planned_range.v1': '[START] to [END] (planned)',
  'dt_unscheduled.v1': 'Date not set. Planning range: [RANGE]',
  'dt_hospital_decides.v1': 'Set by your hospital. Planning range: [RANGE]',
  'dt_none.v1': '—',
  // Prices
  'cst_range.v1': '[US$ RANGE]',
  'cst_fixed.v1': '[US$ AMOUNT]',
  'cst_awaiting_quote.v1': 'Awaiting quote',
  'cst_fee_not_known.v1': 'Fee not known yet',
  'cst_includes.v1': 'Includes: [LIST]',
  'cst_excludes.v1': 'Not included: [LIST]',
  'cst_valid_until.v1': 'Valid until [DATE]',
  // Totals
  'tot_not_available.v1': 'Not available yet',
  // Item notes
  'note_hospital_price.v1': "The hospital's own range, paid directly to it. Not a quote: your hospital's written estimate replaces it.",
  'note_stay_nights.v1': '[NIGHTS] nights, [ROOMS] room for [TRAVELLERS]',
  'note_flight_home.v1': "Flexible fare. We arrange airline help and the medical form with your hospital's advice.",
  'note_visa_fee.v1': 'Paid on the official visa website. Fee to be checked.',
  // Disclaimer (G-4; PRD-2 §11.8)
  'dsc_ai_draft.v1': "This is a draft plan. MedJourney doesn't provide medical advice. Your hospital's doctors decide whether treatment is appropriate, when you can travel and when you can fly home.",
  // Item flags (catalogue §4 "Flags"; WP-16 part 2: the PlanDiff `flags` text, T-042b)
  'flg_unscheduled.v1': 'Date not set',
  'flg_needs_coordinator.v1': 'Needs our team',
  'flg_unselected.v1': 'Not chosen yet',
  'flg_to_be_confirmed_by_hospital.v1': 'To be confirmed by your hospital',
  'flg_conflict.v1': 'Needs attention',
  'flg_visa_rejected.v1': 'Visa refused',
  'flg_stale_data.v1': 'Needs re-checking',
});

/** Item flag → its words (catalogue §4 "Flags"): the PlanDiff `flags` before_text and after_text (API §6). */
export const FLAG_TEMPLATES: Readonly<Record<ItemFlag, string>> = Object.freeze({
  CONFLICT: 'flg_conflict.v1',
  NEEDS_COORDINATOR: 'flg_needs_coordinator.v1',
  UNSCHEDULED: 'flg_unscheduled.v1',
  UNSELECTED: 'flg_unselected.v1',
  VISA_REJECTED: 'flg_visa_rejected.v1',
  TO_BE_CONFIRMED_BY_HOSPITAL: 'flg_to_be_confirmed_by_hospital.v1',
  STALE_DATA: 'flg_stale_data.v1',
});

/** Label code → its chip words (catalogue §3 label table, `lbl_*`): the PlanDiff `label_code` text (API §6). */
export const LABEL_CHIPS: Readonly<Record<LabelCode, string>> = Object.freeze({
  BALANCED: 'Balanced',
  EARLIEST: 'Earliest dates',
  LOWEST_COST: 'Lowest estimate',
  ACCREDITATION: 'Accreditation you asked for',
  PATIENT_CHOICE: 'Your chosen hospital',
  LOGISTICS_ONLY: 'Travel and stay only',
  CUSTOM: 'Changed by you',
});

/** The English master of a template ID. Throws for an ID the catalogue doesn't have. */
export function text(templateId: string): string {
  const found = CATALOGUE_TABLES[templateId] ?? CATALOGUE_INLINE[templateId];
  if (found === undefined) throw new RangeError(`catalogue: no template ${templateId}`);
  return found;
}

/** Notice code → template ID (catalogue §1; all 26 codes since v1.5). KILL_SWITCH and COORDINATOR_FALLBACK: scope PLAN (v1.4, PC-5). */
export const NOTICE_TEMPLATES: Readonly<Record<NoticeCode, string>> = Object.freeze({
  EMERGENCY: 'ntc_emergency.v2',
  CLINICAL_QUESTION: 'ntc_clinical_question.v1',
  HOLD_COUNTRY: 'ntc_hold_country.v2',
  WAVE4_BOOK_OWN_FLIGHTS: 'ntc_wave4_book_own_flights.v1',
  COORDINATOR_FALLBACK: 'ntc_coordinator_fallback.v2',
  KILL_SWITCH: 'ntc_kill_switch.v2',
  UNSUPPORTED_PROCEDURE: 'ntc_unsupported_procedure.v1',
  STRETCHER_NEEDED: 'ntc_stretcher_needed.v1',
  TOO_MANY_TRAVELLERS: 'ntc_too_many_travellers.v1',
  PROCEDURE_NOT_DECIDED: 'ntc_procedure_not_decided.v1',
  HEALTH_DETAIL_REMINDER: 'ntc_health_detail_reminder.v2',
  GUARANTEE_REQUEST: 'ntc_guarantee_request.v1',
  TOURISM_NOT_AVAILABLE: 'ntc_tourism_not_available.v1',
  OUT_OF_SCOPE: 'ntc_out_of_scope.v2', // contracts v1.5.3 (Q27, review X-7)
  OTHER_PERSON_DATA_REQUEST: 'ntc_other_person_data.v1',
  MISSING_DATA_NO_VERIFIED_HOSPITAL: 'ntc_missing_no_verified_hospital.v1',
  MISSING_DATA_NO_PROTOCOL: 'ntc_missing_no_protocol.v1',
  MISSING_DATA_HOSPITAL_PRICE: 'ntc_missing_hospital_price.v1',
  MISSING_DATA_NO_ACCESSIBLE_STAY: 'ntc_missing_no_accessible_stay.v1',
  MISSING_DATA_NO_INTERPRETER: 'ntc_missing_no_interpreter.v1',
  MISSING_DATA_VISA_ROUTE: 'ntc_missing_visa_route.v1',
  MISSING_DATA_FARES_FROM_HISTORY: 'ntc_missing_fares_from_history.v1',
  STALE_DATA: 'ntc_stale_data.v2',
  NO_ALTERNATIVE: 'ntc_no_alternative.v1',
  CHANGE_FAILED: 'ntc_change_failed.v1',
  PREFERRED_HOSPITAL_NOT_PLACED: 'ntc_preferred_not_placed.v1',
});

/** Notice scope (catalogue §1, v1.4 PC-5): PLAN when a COORDINATOR_FALLBACK version holding the answers is written; TURN in a chat or regenerate turn that stores nothing. */
export type NoticeScope = 'PLAN' | 'TURN';

/** The TURN-scope templates (v1.4, PC-5): no "our team will prepare your plan" promise, because nothing is queued. */
export const TURN_NOTICE_TEMPLATES: Readonly<Partial<Record<NoticeCode, string>>> = Object.freeze({
  KILL_SWITCH: 'ntc_kill_switch_turn.v1',
  COORDINATOR_FALLBACK: 'ntc_coordinator_fallback_turn.v1',
});

/** The template of a notice in a scope: the TURN variant where one exists, else the code's template. */
export const noticeTemplate = (code: NoticeCode, scope: NoticeScope = 'PLAN'): string => (scope === 'TURN' ? TURN_NOTICE_TEMPLATES[code] : undefined) ?? NOTICE_TEMPLATES[code];

/** The four progress labels (T-003 Q5), in the order a run reaches them (API §5.1). */
export const PROGRESS_LABELS = Object.freeze(['checking_hospitals', 'visa_timing', 'pricing', 'composing'] as const);
export type ProgressLabel = (typeof PROGRESS_LABELS)[number];

/**
 * Progress templates (catalogue v1.4 "Progress", PC-3): the active text and the done text of each label. The API sends
 * both rendered, with `[HUB_CITY]` filled by code (API §5.1; PlanEvent.v1 pins them).
 */
export const PROGRESS_TEMPLATES: Readonly<Record<ProgressLabel, Readonly<{ template_id: string; text: string; done_text: string }>>> = Object.freeze({
  checking_hospitals: Object.freeze({ template_id: 'prg_checking_hospitals.v1', text: 'Checking verified hospitals…', done_text: 'Checked verified hospitals in [HUB_CITY]' }),
  visa_timing: Object.freeze({ template_id: 'prg_visa_timing.v1', text: 'Working out visa timing…', done_text: 'Worked out visa timing' }),
  pricing: Object.freeze({ template_id: 'prg_pricing.v1', text: 'Pricing flights and stays…', done_text: 'Priced flights and stays' }),
  composing: Object.freeze({ template_id: 'prg_composing.v1', text: 'Putting your plan together…', done_text: 'Plan put together' }),
});

/** Assumption code → template ID (catalogue §3; all 23 codes). */
export const ASSUMPTION_TEMPLATES: Readonly<Record<AssumptionCode, string>> = Object.freeze({
  PROTOCOL_DURATIONS: 'asm_protocol_durations.v3',
  PLANNING_BUFFER_NOT_MEDICAL_ADVICE: 'asm_planning_buffer.v2',
  WINDOW_DATES_TBD: 'asm_window_dates_tbd.v2',
  RETURN_UNSCHEDULED: 'asm_return_unscheduled.v2',
  FLEXIBLE_RETURN_FARE: 'asm_flexible_return_fare.v2',
  FARES_NOT_HELD: 'asm_fares_not_held.v2',
  FARES_FROM_HISTORY: 'asm_fares_from_history.v2',
  VISA_ROUTE: 'asm_visa_route.v2',
  VISA_FEE_GRATIS_AIR: 'asm_visa_fee_gratis_air.v3',
  VISA_FEE_UNKNOWN: 'asm_visa_fee_unknown.v2',
  VISA_ATTENDANT_LIMIT: 'asm_visa_attendant_limit.v2',
  ROOM_SHARED_BY_TRAVELLERS: 'asm_room_shared.v2',
  ATTENDANT_STAYS_WITH_PATIENT: 'asm_attendant_stays_with_patient.v2',
  HOSPITAL_PRICE_INDICATIVE: 'asm_hospital_price_indicative.v2',
  HOSPITAL_PRICE_UNKNOWN: 'asm_hospital_price_unknown.v2',
  NO_INTERPRETER_NEEDED: 'asm_no_interpreter_needed.v2',
  CARE_TO_BE_CONFIRMED: 'asm_care_to_be_confirmed.v2',
  PACKAGE_TIER: 'asm_package_tier.v2',
  BUDGET_NOT_GIVEN: 'asm_budget_not_given.v2',
  WAVE4_BOOK_OWN_FLIGHTS: 'asm_wave4_book_own_flights.v2',
  HUB_FROM_COUNTRY_CONFIG: 'asm_hub_from_country.v2',
  STALE_DATA_PRESENT: 'asm_stale_data_present.v3',
  FX_CONVERTED: 'asm_fx_converted.v2',
});

/** Warning code → chip template ID (catalogue §2; all 27 codes). A code whose chip has no text ("never shown", "notice only") has no CATALOGUE_TABLES entry. */
export const WARNING_CHIP_TEMPLATES: Readonly<Record<WarningCode, string>> = Object.freeze({
  RETURN_UNSCHEDULED: 'chip_return_unscheduled.v1',
  NIGHT_GAP: 'chip_night_gap.v1',
  VISA_TIMING_AT_RISK: 'chip_visa_timing_at_risk.v1',
  VISA_LEAD_PUSHES_DATES: 'chip_visa_lead_pushes_dates.v1',
  VISA_LEAD_NOT_MET: 'chip_visa_lead_not_met.v2',
  VISA_ROUTE_UNKNOWN: 'chip_visa_route_unknown.v1',
  INTERPRETER_HOURS_SHORT: 'chip_interpreter_hours_short.v1',
  INTERPRETER_MISSING: 'chip_interpreter_missing.v1',
  PICKUP_MISMATCH: 'chip_pickup_mismatch.v1',
  FOLLOWUP_DATE_UNSOURCED: 'chip_followup_date_unsourced.v1',
  BUDGET_BELOW_LOW_ESTIMATE: 'chip_budget_below_low_estimate.v1',
  TOURISM_BLOCKED: 'chip_tourism_blocked.v1',
  ACCESSIBLE_OPTION_MISSING: 'chip_accessible_option_missing.v1',
  ACCESSIBILITY_NOT_MET: 'chip_accessibility_not_met.v1',
  ARRIVAL_TOO_LATE: 'chip_arrival_too_late.v1',
  FLIGHT_LANDS_TOO_LATE: 'chip_flight_lands_too_late.v1',
  RETURN_BEFORE_CLEARANCE: 'chip_return_before_clearance.v1',
  RETURN_FARE_NOT_FLEXIBLE: 'chip_return_fare_not_flexible.v1',
  AIRLINE_ASSISTANCE_MEDIF: 'chip_airline_assistance_medif.v1',
  ATTENDANT_LIMIT_EXCEEDED: 'chip_attendant_limit_exceeded.v1',
  FRRO_REGISTRATION_TASK: 'chip_frro_registration_task.v1',
  CARE_NOT_FROM_DISCHARGE_PLAN: 'chip_care_not_from_discharge_plan.v1',
  HUB_MISMATCH: 'chip_hub_mismatch.v1',
  HUB_OVERRIDDEN_BY_USER: 'chip_hub_overridden_by_user.v1',
  HOLD_COUNTRY: 'chip_hold_country.v1',
  WAVE4_FLIGHTS_SELF_BOOKED: 'chip_wave4_flights_self_booked.v1',
  STALE_DATA: 'chip_stale_data.v2',
});

/** The chip text of a warning code, or null when the catalogue renders no chip for it. */
export const chipText = (code: WarningCode): string | null => CATALOGUE_TABLES[WARNING_CHIP_TEMPLATES[code]] ?? null;

/** Missing field → template ID (catalogue §3a). */
export const missingTemplate = (field: MissingField): string => `mis_${field}.v1`;

/** Label → headline template ID (catalogue §4). */
export const HEADLINE_TEMPLATES: Readonly<Record<LabelCode, string>> = Object.freeze({
  BALANCED: 'hdl_balanced.v1',
  EARLIEST: 'hdl_earliest.v2',
  LOWEST_COST: 'hdl_lowest_cost.v3',
  ACCREDITATION: 'hdl_accreditation.v1',
  PATIENT_CHOICE: 'hdl_patient_choice.v1',
  LOGISTICS_ONLY: 'hdl_logistics_only.v1',
  CUSTOM: 'hdl_custom.v1',
});

/** Item key → title template ID (catalogue §6). */
export const titleTemplate = (key: ItemKey): string => `ttl_${key}.v1`;

/** Confidence → chip template ID (catalogue §6). */
export const confidenceTemplate = (c: Confidence): string => `cnf_${c.toLowerCase()}.v1`;

/** Item status → chip template ID (catalogue §6). */
export const statusTemplate = (status: string): string => `sts_${status.toLowerCase()}.v1`;

/** Visa route → route line template ID (catalogue §6 visa lines). */
export function visaRouteTemplate(route: VisaRoute | null): string {
  switch (route) {
    case 'E_MEDICAL':
      return 'vis_route_e_medical.v1';
    case 'PAPER_MEDICAL':
      return 'vis_route_paper_medical.v1';
    case 'IN_PERSON_MEDICAL':
      return 'vis_route_in_person_medical.v1';
    case 'NONE_REQUIRED':
      return 'vis_route_none_required.v1';
    default:
      return 'vis_route_unknown.v1';
  }
}
