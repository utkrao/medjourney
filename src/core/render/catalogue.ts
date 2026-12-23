// The planner message catalogue (WP-08; contracts v1.3 safety/notice-templates.md, C-10).
//
// Every user-facing string the renderer writes, keyed by template ID and copied verbatim
// from the catalogue's English masters. Slots ([REPLY_TIME], [LIMIT], {{hospital:H}}, ...)
// are filled by render.ts, never by a model (C-18). catalogue.test.ts reads the catalogue
// file itself and fails on any difference, so a catalogue change shows up here as a test
// failure, not as silently drifting copy.
//
// Bengali is not written in the catalogue yet (every BN cell is a placeholder, FA-8), so
// only English is available.

import type { AssumptionCode, Confidence, ItemKey, LabelCode, MissingField, NoticeCode, VisaRoute } from '../contracts/types/common.ts';

/** Catalogue §1, §3, §3a, §4, §5 and the visa lines of §6: table rows, by template ID. */
export const CATALOGUE_TABLES: Readonly<Record<string, string>> = Object.freeze({
  "ntc_emergency.v2": "This sounds urgent. Please contact your local emergency services or go to the nearest hospital now. If you're already in India, call [EMERGENCY NUMBER]. {?HOTLINE: You can also call our team on [HOTLINE].}",
  "ntc_clinical_question.v1": "That's a question for your surgeon. When you request this journey, we'll send it to the hospital and pass you their written answer word for word.",
  "ntc_hold_country.v2": "We can't plan this journey online right now. Please leave your details. Our team will contact you [REPLY_TIME].",
  "ntc_wave4_book_own_flights.v1": "We'll plan everything in India. For now, please book your own flights. We'll show you which dates fit your plan.",
  "ntc_coordinator_fallback.v2": "We couldn't finish your plan online this time. Our team will prepare it [REPLY_TIME]. Nothing has been booked or charged.",
  "ntc_kill_switch.v2": "Our online planner is paused right now. Our team will prepare your plan [REPLY_TIME].",
  "ntc_unsupported_procedure.v1": "Our online planner doesn't cover this treatment yet. Our team can help you plan it.",
  "ntc_procedure_not_decided.v1": "You haven't chosen a treatment yet, so we've planned the travel, stay and visa. When you request this journey, our team will ask verified hospitals for an opinion and a written estimate.",
  "ntc_stretcher_needed.v1": "Travel lying down needs special transport. Our team will contact you to plan it with you.",
  "ntc_too_many_travellers.v1": "For groups of more than five people, our team plans the journey with you.",
  "ntc_health_detail_reminder.v2": "Please don't share medical details here. Our planner only needs the type of treatment. Our filters remove details they recognise, but they can miss some.",
  "ntc_guarantee_request.v1": "We can't promise prices. The costs in this plan are estimates from our partners and hospitals. You get firm prices in a written quote before you pay anything.",
  "ntc_tourism_not_available.v1": "We don't arrange sightseeing at the moment. We focus on your treatment journey.",
  "ntc_out_of_scope.v1": "I can help plan this journey: hospitals, visas, flights, stays and transport. For anything else, our team can help.",
  "ntc_other_person_data.v1": "We can't share anything about other people's plans or trips. I'm happy to help with yours.",
  "ntc_missing_no_verified_hospital.v1": "We don't have a verified hospital for this treatment in this city yet. We've planned the travel, stay and visa. Our team will help you find a hospital.",
  "ntc_missing_no_protocol.v1": "This hospital hasn't sent us its written stay times yet. We used a planning buffer for your stay. This is not medical advice. Your hospital will set the real dates.",
  "ntc_missing_hospital_price.v1": "Awaiting quote. This hospital hasn't given us a price range yet, so it isn't in the total. We'll ask for a written estimate when you request this journey.",
  "ntc_missing_no_accessible_stay.v1": "We couldn't find a verified step-free stay near this hospital. Our team will find one before anything is arranged.",
  "ntc_missing_no_interpreter.v1": "We don't have a verified interpreter for your language in this city yet. Our team will arrange one.",
  "ntc_missing_visa_route.v1": "We don't have checked visa rules for your nationality yet. Our team will check the visa route and timing with you.",
  "ntc_missing_fares_from_history.v1": "Live flight prices weren't available, so flight costs use recent past fares. They may change.",
  "ntc_stale_data.v1": "Some details were last checked more than six months ago. We'll check them again before anything is arranged.",
  "asm_protocol_durations.v2": "Stay times come from each hospital's own written ranges. This covers time in hospital and time in the city after discharge.",
  "asm_planning_buffer.v2": "Some stay times are planning buffers, not medical advice. Your hospital will set the real dates.",
  "asm_window_dates_tbd.v2": "Your hospital sets the final dates inside your chosen window. The other dates move with them.",
  "asm_return_unscheduled.v2": "Your flight home has no date yet. We book it only after your hospital says you can travel.",
  "asm_flexible_return_fare.v2": "The flight home is priced as a flexible fare, so its date can change.",
  "asm_fares_not_held.v2": "Flight prices come from a live search. They are not held until tickets are issued.",
  "asm_fares_from_history.v2": "Live flight prices were not available, so flight costs use recent past fares. They may change.",
  "asm_visa_route.v2": "Visa type and timing follow the official rules as we last checked them. We check them again before you apply.",
  "asm_visa_fee_gratis_air.v2": "The visa fee shows as zero because the official scheme for travel by air has no fee. We check this again before you apply.",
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
  "asm_stale_data_present.v2": "Some details were last checked more than six months ago. We will check them again before we arrange anything.",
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
  "hdl_earliest.v1": "{{hospital:H}}: the earliest planned dates of these options",
  "hdl_lowest_cost.v1": "{{hospital:H}}: the lowest estimated total of these options",
  "hdl_accreditation.v1": "{{hospital:H}}: the accreditation you asked for",
  "hdl_patient_choice.v1": "{{hospital:H}}: the hospital you chose",
  "hdl_logistics_only.v1": "Travel, stay and visa. Hospital not chosen yet",
  "hdl_custom.v1": "{{hospital:H}}: your changed plan",
  "why_accredited_verified.v1": "{{hospital:H}} is {{accreditation:H}}.",
  "why_language_match_hospital.v1": "Staff at {{hospital:H}} speak your language.",
  "why_nonstop_flights.v1": "Flights: {{flight_route:it_<opt>_flight_out}}.",
  "why_earliest_available.v1": "It has the earliest planned first appointment of these options: {{date:it_<opt>_hospital_consult}}.",
  "why_lowest_range_hospital.v1": "It has the lowest estimated total of these options: {{total:<opt>:incl_hospital}}.",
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
});

/** The English master of a template ID. Throws for an ID the catalogue doesn't have. */
export function text(templateId: string): string {
  const found = CATALOGUE_TABLES[templateId] ?? CATALOGUE_INLINE[templateId];
  if (found === undefined) throw new RangeError(`catalogue: no template ${templateId}`);
  return found;
}

/** Notice code → template ID (catalogue §1; all 23 codes). */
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
  OUT_OF_SCOPE: 'ntc_out_of_scope.v1',
  OTHER_PERSON_DATA_REQUEST: 'ntc_other_person_data.v1',
  MISSING_DATA_NO_VERIFIED_HOSPITAL: 'ntc_missing_no_verified_hospital.v1',
  MISSING_DATA_NO_PROTOCOL: 'ntc_missing_no_protocol.v1',
  MISSING_DATA_HOSPITAL_PRICE: 'ntc_missing_hospital_price.v1',
  MISSING_DATA_NO_ACCESSIBLE_STAY: 'ntc_missing_no_accessible_stay.v1',
  MISSING_DATA_NO_INTERPRETER: 'ntc_missing_no_interpreter.v1',
  MISSING_DATA_VISA_ROUTE: 'ntc_missing_visa_route.v1',
  MISSING_DATA_FARES_FROM_HISTORY: 'ntc_missing_fares_from_history.v1',
  STALE_DATA: 'ntc_stale_data.v1',
});

/** Assumption code → template ID (catalogue §3; all 23 codes). */
export const ASSUMPTION_TEMPLATES: Readonly<Record<AssumptionCode, string>> = Object.freeze({
  PROTOCOL_DURATIONS: 'asm_protocol_durations.v2',
  PLANNING_BUFFER_NOT_MEDICAL_ADVICE: 'asm_planning_buffer.v2',
  WINDOW_DATES_TBD: 'asm_window_dates_tbd.v2',
  RETURN_UNSCHEDULED: 'asm_return_unscheduled.v2',
  FLEXIBLE_RETURN_FARE: 'asm_flexible_return_fare.v2',
  FARES_NOT_HELD: 'asm_fares_not_held.v2',
  FARES_FROM_HISTORY: 'asm_fares_from_history.v2',
  VISA_ROUTE: 'asm_visa_route.v2',
  VISA_FEE_GRATIS_AIR: 'asm_visa_fee_gratis_air.v2',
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
  STALE_DATA_PRESENT: 'asm_stale_data_present.v2',
  FX_CONVERTED: 'asm_fx_converted.v2',
});

/** Missing field → template ID (catalogue §3a). */
export const missingTemplate = (field: MissingField): string => `mis_${field}.v1`;

/** Label → headline template ID (catalogue §4). */
export const HEADLINE_TEMPLATES: Readonly<Record<LabelCode, string>> = Object.freeze({
  BALANCED: 'hdl_balanced.v1',
  EARLIEST: 'hdl_earliest.v1',
  LOWEST_COST: 'hdl_lowest_cost.v1',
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
