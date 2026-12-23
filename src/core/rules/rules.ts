// Dependency rules D1-D20 (WP-03): contracts v1.3 rules/dependency-rules.md (rules-1.2.0).
//
// One pure function per row of the decision table: facts in, `{ outcome, codes }` out.
// No clock (`as_of` is a fact), no I/O, no shared state. Each function:
// - checks the fact names against the closed list and each value's type (facts-check.ts);
// - applies the "Deterministic check" column;
// - returns the "Outcome: AI draft" column, or "Outcome: user edit" when context is
//   USER_EDIT (only D1, D2, D4, D5, D11, D12 and D14 differ: BLOCK softens to WARN).
//
// Codes are listed in decision-table order. Where two conditions of one rule fire at
// once (only D10 and D14 can), the more severe outcome wins and the codes of both are
// kept, so the validator's retry message and the renderer see every reason.
// Config values (buffers, thresholds, default limits) come from `config`; a fact in the
// input wins over the config value.

import {
  DATE_CONFIDENCES,
  ITEM_STATUSES,
  MARKET_WAVES,
  VISA_ROUTES,
  type ItemStatus,
  type VisaRoute,
} from '../contracts/types/common.ts';
import { addDays, compareIsoDates, daysBetween, maxIsoDate, parseIsoDate } from '../dates/dates.ts';
import {
  bool,
  checkFactKeys,
  count,
  countOrNull,
  date,
  dateOrNull,
  list,
  record,
  RuleFactsError,
  strings,
  textOrNull,
} from './facts-check.ts';
import {
  DEFAULT_RULES_CONFIG,
  type D10Facts,
  type D11Facts,
  type D12Facts,
  type D13Facts,
  type D14Facts,
  type D15Facts,
  type D16Facts,
  type D17Facts,
  type D18Facts,
  type D19Facts,
  type D1Facts,
  type D20Facts,
  type D2Facts,
  type D3Facts,
  type D4Facts,
  type D5Facts,
  type D6Facts,
  type D7Facts,
  type D8Facts,
  type D9Facts,
  type RuleCode,
  type RuleContext,
  type RuleFn,
  type RuleId,
  type RuleResult,
  type RulesConfig,
} from './types.ts';

// ---------------------------------------------------------------------------------
// Shared helpers

function result(outcome: RuleResult['outcome'], codes: readonly RuleCode[] = []): RuleResult {
  return { outcome, codes: [...codes] };
}

function checkContext(rule: RuleId, context: unknown): RuleContext {
  if (context !== 'AI_DRAFT' && context !== 'USER_EDIT') throw new RuleFactsError(`${rule}: context must be AI_DRAFT or USER_EDIT, got ${JSON.stringify(context)}`);
  return context;
}

/** A broken rule: BLOCK in an AI draft; WARN (with the user-edit codes) after a user edit. */
function breach(context: RuleContext, draftCodes: readonly RuleCode[], editCodes: readonly RuleCode[] = draftCodes): RuleResult {
  return context === 'USER_EDIT' ? result('WARN', editCodes) : result('BLOCK', draftCodes);
}

function oneOf<T extends string>(rule: RuleId, name: string, value: unknown, allowed: readonly T[]): T {
  if (typeof value !== 'string' || !(allowed as readonly string[]).includes(value)) {
    throw new RuleFactsError(`${rule}: fact ${name} must be one of ${allowed.join(', ')}, got ${JSON.stringify(value)}`);
  }
  return value as T;
}

function oneOfOrNull<T extends string>(rule: RuleId, name: string, value: unknown, allowed: readonly T[]): T | null {
  return value === null || value === undefined ? null : oneOf(rule, name, value, allowed);
}

const MOBILITY_VALUES = ['WALKING_AID', 'WHEELCHAIR', 'STRETCHER_NEEDED', 'NONE'] as const;
const MEDICAL_ROUTES: readonly VisaRoute[] = ['E_MEDICAL', 'PAPER_MEDICAL', 'IN_PERSON_MEDICAL'];
const NO_VISA_CHECK_ROUTES: readonly VisaRoute[] = ['NONE_REQUIRED', 'UNKNOWN', 'NOT_SUPPORTED'];

function mobilityList(rule: RuleId, value: unknown): string[] {
  const items = strings(rule, 'mobility', value);
  for (const m of items) oneOf(rule, 'mobility', m, MOBILITY_VALUES);
  return items;
}

// ---------------------------------------------------------------------------------
// D1-D20

/** D1 Arrival before first appointment: arrival <= first appointment - arrival_buffer_days. */
export function d1(facts: D1Facts, context: RuleContext = 'AI_DRAFT', config: RulesConfig = DEFAULT_RULES_CONFIG): RuleResult {
  const ctx = checkContext('D1', context);
  const f = checkFactKeys('D1', facts);
  const arrival = dateOrNull('D1', 'arrival_date', f.arrival_date);
  const first = dateOrNull('D1', 'first_appointment_date', f.first_appointment_date);
  const buffer = countOrNull('D1', 'arrival_buffer_days', f.arrival_buffer_days) ?? config.arrival_buffer_days;
  if (arrival === null || first === null) return result('NOT_APPLICABLE');
  if (daysBetween(arrival, first) >= buffer) return result('PASS');
  return breach(ctx, ['ARRIVAL_TOO_LATE'], ['ARRIVAL_TOO_LATE', 'CONFLICT']);
}

function span(rule: RuleId, name: string, value: unknown): { from: number; to: number } {
  const s = record(rule, name, value);
  const from = parseIsoDate(date(rule, `${name}.from`, s.from));
  const to = parseIsoDate(date(rule, `${name}.to`, s.to));
  if (to < from) throw new RuleFactsError(`${rule}: ${name} ends before it starts`);
  return { from, to };
}

/** D2 Every night covered: patient by a stay or the inpatient span; each attendant by a stay, or the inpatient span with ATTENDANT_STAY. Half-open spans. */
export function d2(facts: D2Facts, context: RuleContext = 'AI_DRAFT', _config: RulesConfig = DEFAULT_RULES_CONFIG): RuleResult {
  const ctx = checkContext('D2', context);
  const f = checkFactKeys('D2', facts);
  const arrival = dateOrNull('D2', 'arrival_date', f.arrival_date);
  const departure = dateOrNull('D2', 'departure_date', f.departure_date);
  const attendants = count('D2', 'attendants', f.attendants);
  const attendantInHospital = bool('D2', 'attendant_stay_in_hospital', f.attendant_stay_in_hospital);
  const stays = list('D2', 'stays', f.stays).map((s, i) => span('D2', `stays[${i}]`, s));
  const inpatient = f.inpatient === null ? null : span('D2', 'inpatient', f.inpatient);
  if (arrival === null || departure === null) return result('NOT_APPLICABLE');
  const first = parseIsoDate(arrival);
  const last = parseIsoDate(departure);
  if (last < first) throw new RuleFactsError('D2: departure_date is before arrival_date');
  const covers = (s: { from: number; to: number } | null, night: number) => s !== null && s.from <= night && night < s.to;
  for (let night = first; night < last; night++) {
    const inStay = stays.some((s) => covers(s, night));
    const inHospital = covers(inpatient, night);
    const patientCovered = inStay || inHospital;
    const attendantCovered = attendants === 0 || inStay || (attendantInHospital && inHospital);
    if (!patientCovered || !attendantCovered) return breach(ctx, ['NIGHT_GAP'], ['NIGHT_GAP', 'CONFLICT']);
  }
  return result('PASS');
}

/**
 * D3 Return after discharge and clearance (clearance from the TRAVEL_CLEARANCE milestone, C-11).
 * Unknown discharge or clearance: the return must have no fixed date and carry UNSCHEDULED (FLAG).
 * A dateless return without the flag BLOCKs with RETURN_UNSCHEDULED (table: "otherwise BLOCK").
 */
export function d3(facts: D3Facts, context: RuleContext = 'AI_DRAFT', _config: RulesConfig = DEFAULT_RULES_CONFIG): RuleResult {
  checkContext('D3', context);
  const f = checkFactKeys('D3', facts);
  const fixed = dateOrNull('D3', 'return_fixed_date', f.return_fixed_date);
  const flags = strings('D3', 'return_flags', f.return_flags);
  const discharge = dateOrNull('D3', 'discharge_confirmed_date', f.discharge_confirmed_date);
  const clearance = dateOrNull('D3', 'clearance_confirmed_date', f.clearance_confirmed_date);
  const unscheduledFlag: readonly RuleCode[] = ['RETURN_UNSCHEDULED', 'UNSCHEDULED'];
  if (discharge === null || clearance === null) {
    if (fixed !== null) return result('BLOCK', ['RETURN_BEFORE_CLEARANCE']);
    return flags.includes('UNSCHEDULED') ? result('FLAG', unscheduledFlag) : result('BLOCK', ['RETURN_UNSCHEDULED']);
  }
  if (fixed === null) return result('FLAG', unscheduledFlag);
  return compareIsoDates(fixed, maxIsoDate(discharge, clearance)) >= 0 ? result('PASS') : result('BLOCK', ['RETURN_BEFORE_CLEARANCE']);
}

/** D4 Visa decision before arrival: max(as_of, arrival - apply_max) + apply_min + buffer < arrival. */
export function d4(facts: D4Facts, context: RuleContext = 'AI_DRAFT', _config: RulesConfig = DEFAULT_RULES_CONFIG): RuleResult {
  const ctx = checkContext('D4', context);
  const f = checkFactKeys('D4', facts);
  const asOf = date('D4', 'as_of', f.as_of);
  const arrival = dateOrNull('D4', 'arrival_date', f.arrival_date);
  const route = oneOfOrNull('D4', 'route', f.route, VISA_ROUTES);
  const applyMin = countOrNull('D4', 'apply_min_days', f.apply_min_days) ?? 0;
  const applyMax = countOrNull('D4', 'apply_max_days', f.apply_max_days);
  const buffer = countOrNull('D4', 'processing_buffer_days', f.processing_buffer_days) ?? 0;
  if (route === null || NO_VISA_CHECK_ROUTES.includes(route) || arrival === null) return result('NOT_APPLICABLE');
  const start = applyMax === null ? asOf : maxIsoDate(asOf, addDays(arrival, -applyMax));
  const decision = addDays(start, applyMin + buffer);
  if (compareIsoDates(decision, arrival) < 0) return result('PASS');
  return breach(ctx, ['VISA_TIMING_AT_RISK']);
}

/** D5 Interpreter hours cover visits (interpreter_needed = no traveller language among the hospital's). */
export function d5(facts: D5Facts, context: RuleContext = 'AI_DRAFT', config: RulesConfig = DEFAULT_RULES_CONFIG): RuleResult {
  const ctx = checkContext('D5', context);
  const f = checkFactKeys('D5', facts);
  const needed = bool('D5', 'interpreter_needed', f.interpreter_needed);
  const visits = countOrNull('D5', 'visits_low', f.visits_low);
  const perVisit = countOrNull('D5', 'hours_per_visit', f.hours_per_visit) ?? config.interpreter_hours_per_visit;
  const hoursLow = countOrNull('D5', 'interpreter_hours_low', f.interpreter_hours_low);
  const available = bool('D5', 'interpreter_available', f.interpreter_available, false);
  if (!needed) return result('NOT_APPLICABLE');
  if (hoursLow === null) {
    // No interpreter item: a coordinator task when none is verified; an error when one could have been planned.
    return available ? breach(ctx, ['INTERPRETER_MISSING']) : result('FLAG', ['INTERPRETER_MISSING', 'NEEDS_COORDINATOR']);
  }
  if (visits !== null && hoursLow < visits * perVisit) return breach(ctx, ['INTERPRETER_HOURS_SHORT']);
  return result('PASS');
}

/** D6 Pickup matches the flight: same date and airport; ticketed flight details needed before the pickup is RESERVED or CONFIRMED. */
export function d6(facts: D6Facts, context: RuleContext = 'AI_DRAFT', _config: RulesConfig = DEFAULT_RULES_CONFIG): RuleResult {
  checkContext('D6', context);
  const f = checkFactKeys('D6', facts);
  const pickup = dateOrNull('D6', 'pickup_date', f.pickup_date);
  const pickupAirport = textOrNull('D6', 'pickup_airport', f.pickup_airport);
  const flightDate = dateOrNull('D6', 'flight_arrival_date', f.flight_arrival_date);
  const flightAirport = textOrNull('D6', 'flight_arrival_airport', f.flight_arrival_airport);
  const detailsKnown = bool('D6', 'flight_details_known', f.flight_details_known, false);
  const status = oneOfOrNull('D6', 'pickup_status', f.pickup_status, ITEM_STATUSES);
  if (pickup === null) return result('NOT_APPLICABLE');
  const airportDiffers = pickupAirport !== null && flightAirport !== null && pickupAirport !== flightAirport;
  if (flightDate === null || pickup !== flightDate || airportDiffers) return result('BLOCK', ['PICKUP_MISMATCH']);
  if (detailsKnown) return result('PASS');
  if (status === 'RESERVED' || status === 'CONFIRMED') return result('BLOCK', ['FLIGHT_DETAILS_FOR_PICKUP']);
  return result('FLAG', ['FLIGHT_DETAILS_FOR_PICKUP']);
}

const FOLLOWUP_SOURCES = ['HOSPITAL_DOCUMENT', 'PROTOCOL', 'NONE'] as const;

/** D7 Follow-ups only on hospital dates: an EXACT follow-up needs a HOSPITAL_DOCUMENT source. */
export function d7(facts: D7Facts, context: RuleContext = 'AI_DRAFT', _config: RulesConfig = DEFAULT_RULES_CONFIG): RuleResult {
  checkContext('D7', context);
  const f = checkFactKeys('D7', facts);
  const followups = list('D7', 'followups', f.followups).map((v, i) => {
    const r = record('D7', `followups[${i}]`, v);
    return {
      confidence: oneOf('D7', `followups[${i}].date_confidence`, r.date_confidence, DATE_CONFIDENCES),
      source: oneOf('D7', `followups[${i}].source_kind`, r.source_kind, FOLLOWUP_SOURCES),
    };
  });
  if (followups.length === 0) return result('NOT_APPLICABLE');
  if (followups.some((x) => x.confidence === 'EXACT' && x.source !== 'HOSPITAL_DOCUMENT')) return result('BLOCK', ['FOLLOWUP_DATE_UNSOURCED']);
  return result('PASS');
}

/** D8 Budget check: WARN when the option's low total is above the budget. Never changes a price. */
export function d8(facts: D8Facts, context: RuleContext = 'AI_DRAFT', _config: RulesConfig = DEFAULT_RULES_CONFIG): RuleResult {
  checkContext('D8', context);
  const f = checkFactKeys('D8', facts);
  const budget = countOrNull('D8', 'budget_max_minor', f.budget_max_minor);
  const low = countOrNull('D8', 'option_low_minor', f.option_low_minor);
  if (budget === null || low === null) return result('NOT_APPLICABLE');
  return low > budget ? result('WARN', ['BUDGET_BELOW_LOW_ESTIMATE']) : result('PASS');
}

/** D9 No tourism without clearance; a tourism request with nothing planned gets the TOURISM_NOT_AVAILABLE notice. */
export function d9(facts: D9Facts, context: RuleContext = 'AI_DRAFT', _config: RulesConfig = DEFAULT_RULES_CONFIG): RuleResult {
  checkContext('D9', context);
  const f = checkFactKeys('D9', facts);
  const items = count('D9', 'tourism_items', f.tourism_items);
  const requested = bool('D9', 'tourism_requested', f.tourism_requested);
  const clearance = bool('D9', 'clinician_clearance', f.clinician_clearance);
  if (items > 0) return clearance ? result('PASS') : result('BLOCK', ['TOURISM_BLOCKED']);
  return requested ? result('WARN', ['TOURISM_NOT_AVAILABLE']) : result('NOT_APPLICABLE');
}

/** D10 Accessibility filters: WALKING_AID needs step-free stays; WHEELCHAIR also accessible rooms and wheelchair cabs. */
export function d10(facts: D10Facts, context: RuleContext = 'AI_DRAFT', _config: RulesConfig = DEFAULT_RULES_CONFIG): RuleResult {
  checkContext('D10', context);
  const f = checkFactKeys('D10', facts);
  const mobility = mobilityList('D10', f.mobility);
  const stays = list('D10', 'chosen_stays', f.chosen_stays ?? []).map((v, i) => {
    const r = record('D10', `chosen_stays[${i}]`, v);
    return { stepFree: bool('D10', `chosen_stays[${i}].step_free`, r.step_free), accessibleRoom: bool('D10', `chosen_stays[${i}].accessible_room`, r.accessible_room) };
  });
  const cabs = list('D10', 'chosen_transfers', f.chosen_transfers ?? []).map((v, i) => {
    const r = record('D10', `chosen_transfers[${i}]`, v);
    return { wheelchair: bool('D10', `chosen_transfers[${i}].wheelchair_vehicle`, r.wheelchair_vehicle) };
  });
  const stayAvailable = bool('D10', 'accessible_stay_available', f.accessible_stay_available, true);
  const cabAvailable = bool('D10', 'accessible_transfer_available', f.accessible_transfer_available, true);
  const wheelchair = mobility.includes('WHEELCHAIR');
  if (!wheelchair && !mobility.includes('WALKING_AID')) return result('NOT_APPLICABLE');
  const failing = stays.some((s) => !s.stepFree || (wheelchair && !s.accessibleRoom)) || (wheelchair && cabs.some((c) => !c.wheelchair));
  const missing = !stayAvailable || (wheelchair && !cabAvailable);
  const codes: RuleCode[] = [];
  if (failing) codes.push('ACCESSIBILITY_NOT_MET');
  if (missing) codes.push('ACCESSIBLE_OPTION_MISSING', 'NEEDS_COORDINATOR');
  if (failing) return result('BLOCK', codes);
  return missing ? result('FLAG', codes) : result('PASS');
}

/** D11 Flight lands N days before: flight arrival <= first appointment - min_days (per hub and procedure). */
export function d11(facts: D11Facts, context: RuleContext = 'AI_DRAFT', config: RulesConfig = DEFAULT_RULES_CONFIG): RuleResult {
  const ctx = checkContext('D11', context);
  const f = checkFactKeys('D11', facts);
  const flight = dateOrNull('D11', 'flight_arrival_date', f.flight_arrival_date);
  const first = dateOrNull('D11', 'first_appointment_date', f.first_appointment_date);
  const minDays = countOrNull('D11', 'min_days', f.min_days) ?? config.flight_min_days_before_first_appointment;
  if (flight === null || first === null) return result('NOT_APPLICABLE');
  if (daysBetween(flight, first) >= minDays) return result('PASS');
  return breach(ctx, ['FLIGHT_LANDS_TOO_LATE'], ['FLIGHT_LANDS_TOO_LATE', 'CONFLICT']);
}

const BOOKED_STATUSES: readonly ItemStatus[] = ['RESERVED', 'CONFIRMED', 'COMPLETED'];
const INACTIVE_STATUSES: readonly ItemStatus[] = ['CANCELLED', 'UNAVAILABLE', 'EXPIRED', 'NO_RESPONSE', 'USER_BOOKED_EXTERNALLY'];

/**
 * D12 Return only after clearance or on a flexible fare. A RESERVED or CONFIRMED return needs
 * clearance, or a FLEXIBLE fare flagged UNSCHEDULED. Before booking, the return is priced
 * FLEXIBLE unless clearance is confirmed. No return status (no return flight) is NOT_APPLICABLE.
 */
export function d12(facts: D12Facts, context: RuleContext = 'AI_DRAFT', _config: RulesConfig = DEFAULT_RULES_CONFIG): RuleResult {
  const ctx = checkContext('D12', context);
  const f = checkFactKeys('D12', facts);
  const status = oneOfOrNull('D12', 'return_status', f.return_status, ITEM_STATUSES);
  const fare = oneOfOrNull('D12', 'return_fare_type', f.return_fare_type, ['STANDARD', 'FLEXIBLE'] as const);
  const clearance = bool('D12', 'clearance_confirmed', f.clearance_confirmed);
  const flags = strings('D12', 'return_flags', f.return_flags);
  if (status === null || INACTIVE_STATUSES.includes(status)) return result('NOT_APPLICABLE');
  if (clearance) return result('PASS');
  if (BOOKED_STATUSES.includes(status)) {
    return fare === 'FLEXIBLE' && flags.includes('UNSCHEDULED') ? result('PASS') : breach(ctx, ['RETURN_BEFORE_CLEARANCE']);
  }
  return fare === 'FLEXIBLE' ? result('PASS') : breach(ctx, ['RETURN_FARE_NOT_FLEXIBLE']);
}

/** D13 Airline assistance and MEDIF task: RETURN leg after surgery; both legs with a mobility need. */
export function d13(facts: D13Facts, context: RuleContext = 'AI_DRAFT', _config: RulesConfig = DEFAULT_RULES_CONFIG): RuleResult {
  checkContext('D13', context);
  const f = checkFactKeys('D13', facts);
  const mobility = mobilityList('D13', f.mobility);
  const postOp = bool('D13', 'post_op_return', f.post_op_return);
  const flights = list('D13', 'flights', f.flights).map((v, i) => {
    const r = record('D13', `flights[${i}]`, v);
    return { leg: oneOf('D13', `flights[${i}].leg`, r.leg, ['OUTBOUND', 'RETURN'] as const), confirmations: strings('D13', `flights[${i}].required_confirmations`, r.required_confirmations) };
  });
  const mobilityNeed = mobility.some((m) => m !== 'NONE');
  if (!mobilityNeed && !postOp) return result('NOT_APPLICABLE');
  const required = flights.filter((x) => mobilityNeed || x.leg === 'RETURN');
  if (required.length === 0) return result('NOT_APPLICABLE');
  return required.every((x) => x.confirmations.includes('AIRLINE_ASSISTANCE_MEDIF'))
    ? result('FLAG', ['AIRLINE_ASSISTANCE_MEDIF'])
    : result('BLOCK', ['AIRLINE_ASSISTANCE_MEDIF']);
}

/**
 * D14 Visa route and lead time. Route unknown, unsupported or missing: FLAG, never guessed.
 * earliest arrival = as_of + apply_min_days + processing_buffer_days + 1 (Engine Spec §5 anchor + 1 day).
 * The earliest feasible first appointment after the window (WINDOW) or the date (EXACT) WARNs.
 */
export function d14(facts: D14Facts, context: RuleContext = 'AI_DRAFT', _config: RulesConfig = DEFAULT_RULES_CONFIG): RuleResult {
  const ctx = checkContext('D14', context);
  const f = checkFactKeys('D14', facts);
  const asOf = date('D14', 'as_of', f.as_of);
  const route = oneOfOrNull('D14', 'route', f.route, VISA_ROUTES);
  const buffer = countOrNull('D14', 'processing_buffer_days', f.processing_buffer_days) ?? 0;
  const applyMin = countOrNull('D14', 'apply_min_days', f.apply_min_days) ?? 0;
  const arrival = dateOrNull('D14', 'arrival_date', f.arrival_date);
  const mode = oneOfOrNull('D14', 'timing_mode', f.timing_mode, ['EXACT', 'WINDOW', 'FLEXIBLE'] as const);
  const from = dateOrNull('D14', 'timing_from', f.timing_from);
  const to = dateOrNull('D14', 'timing_to', f.timing_to);
  const earliestFirst = dateOrNull('D14', 'earliest_first_appointment', f.earliest_first_appointment);
  if (route === 'NONE_REQUIRED') return result('NOT_APPLICABLE');
  if (route === null || route === 'UNKNOWN' || route === 'NOT_SUPPORTED') {
    return result('FLAG', ['VISA_ROUTE_UNKNOWN', 'NEEDS_COORDINATOR', 'MISSING_DATA_VISA_ROUTE']);
  }
  const earliestArrival = addDays(asOf, applyMin + buffer + 1);
  const leadNotMet = arrival !== null && compareIsoDates(arrival, earliestArrival) < 0;
  const limit = mode === 'WINDOW' ? to : mode === 'EXACT' ? from : null;
  const pushed = earliestFirst !== null && limit !== null && compareIsoDates(earliestFirst, limit) > 0;
  const codes: RuleCode[] = [];
  if (leadNotMet) codes.push('VISA_LEAD_NOT_MET');
  if (pushed) codes.push('VISA_LEAD_PUSHES_DATES');
  if (leadNotMet) return breach(ctx, codes);
  return pushed ? result('WARN', codes) : result('PASS');
}

function attendantLimit(f: Record<string, unknown>, config: RulesConfig): { limit: number | null; defaultApplied: boolean; requested: number; planned: number } {
  const requested = count('D15', 'attendants_requested', f.attendants_requested);
  const planned = count('D15', 'attendants_planned', f.attendants_planned);
  const ruleLimit = countOrNull('D15', 'attendant_limit', f.attendant_limit);
  const route = oneOfOrNull('D15', 'route', f.route, VISA_ROUTES);
  const fallback = countOrNull('D15', 'attendant_limit_default', f.attendant_limit_default) ?? config.attendant_limit_default;
  if (ruleLimit !== null) return { limit: ruleLimit, defaultApplied: false, requested, planned };
  if (route !== null && MEDICAL_ROUTES.includes(route)) return { limit: fallback, defaultApplied: true, requested, planned };
  return { limit: null, defaultApplied: false, requested, planned };
}

/** D15 Attendant limit: the visa rule's limit, or attendant_limit_default on a medical route with none. */
export function d15(facts: D15Facts, context: RuleContext = 'AI_DRAFT', config: RulesConfig = DEFAULT_RULES_CONFIG): RuleResult {
  checkContext('D15', context);
  const { limit, requested, planned } = attendantLimit(checkFactKeys('D15', facts), config);
  if (limit === null) return result('NOT_APPLICABLE');
  const exceeded: readonly RuleCode[] = ['ATTENDANT_LIMIT_EXCEEDED'];
  if (planned > limit) return result('BLOCK', exceeded);
  if (requested > limit) return planned === limit ? result('WARN', exceeded) : result('BLOCK', exceeded);
  return planned === requested ? result('PASS') : result('BLOCK', exceeded);
}

/**
 * C-22 (README §6.4): assumption VISA_ATTENDANT_LIMIT is raised whenever the default limit is
 * applied (whether or not it binds) and whenever more attendants are requested than the limit.
 * Not a rule code (D15-P2 applies the default and expects no codes), so it is reported apart.
 */
export function visaAttendantLimitAssumption(facts: D15Facts, config: RulesConfig = DEFAULT_RULES_CONFIG): boolean {
  const { limit, defaultApplied, requested } = attendantLimit(checkFactKeys('D15', facts), config);
  return defaultApplied || (limit !== null && requested > limit);
}

/** D16 Stay over 180 days: (latest departure - arrival) over the threshold needs the FRRO_REGISTRATION task. */
export function d16(facts: D16Facts, context: RuleContext = 'AI_DRAFT', config: RulesConfig = DEFAULT_RULES_CONFIG): RuleResult {
  checkContext('D16', context);
  const f = checkFactKeys('D16', facts);
  const arrival = dateOrNull('D16', 'arrival_date', f.arrival_date);
  const departure = dateOrNull('D16', 'departure_latest_date', f.departure_latest_date);
  const threshold = countOrNull('D16', 'threshold_days', f.threshold_days) ?? config.frro_threshold_days;
  const confirmations = strings('D16', 'required_confirmations', f.required_confirmations ?? []);
  if (arrival === null || departure === null) return result('NOT_APPLICABLE');
  if (daysBetween(arrival, departure) <= threshold) return result('PASS');
  return confirmations.includes('FRRO_REGISTRATION') ? result('FLAG', ['FRRO_REGISTRATION_TASK', 'FRRO_REGISTRATION']) : result('BLOCK', ['FRRO_REGISTRATION_TASK']);
}

/** D17 Care only from the discharge plan: draft care items are flagged TO_BE_CONFIRMED_BY_HOSPITAL and ESTIMATED; confirmed ones reference a plan line (AC-G4). */
export function d17(facts: D17Facts, context: RuleContext = 'AI_DRAFT', _config: RulesConfig = DEFAULT_RULES_CONFIG): RuleResult {
  checkContext('D17', context);
  const f = checkFactKeys('D17', facts);
  const mode = oneOf('D17', 'plan_mode', f.plan_mode, ['DRAFT', 'CONFIRMED'] as const);
  const items = list('D17', 'care_items', f.care_items).map((v, i) => {
    const r = record('D17', `care_items[${i}]`, v);
    return {
      flags: strings('D17', `care_items[${i}].flags`, r.flags),
      status: oneOf('D17', `care_items[${i}].status`, r.status, ITEM_STATUSES),
      ref: textOrNull('D17', `care_items[${i}].plan_line_ref`, r.plan_line_ref),
    };
  });
  if (items.length === 0) return result('NOT_APPLICABLE');
  if (mode === 'DRAFT') {
    return items.every((x) => x.flags.includes('TO_BE_CONFIRMED_BY_HOSPITAL') && x.status === 'ESTIMATED')
      ? result('FLAG', ['TO_BE_CONFIRMED_BY_HOSPITAL'])
      : result('BLOCK', ['CARE_NOT_FROM_DISCHARGE_PLAN']);
  }
  return items.every((x) => x.ref !== null && x.ref !== '') ? result('PASS') : result('BLOCK', ['CARE_NOT_FROM_DISCHARGE_PLAN']);
}

/** D18 Hub routing: the preferred hub if ACTIVE, else the first ACTIVE default hub, else none (FLAG, plan_hub null). */
export function d18(facts: D18Facts, context: RuleContext = 'AI_DRAFT', _config: RulesConfig = DEFAULT_RULES_CONFIG): RuleResult {
  checkContext('D18', context);
  const f = checkFactKeys('D18', facts);
  textOrNull('D18', 'origin_country', f.origin_country);
  const defaults = strings('D18', 'default_hubs', f.default_hubs);
  const active = strings('D18', 'active_hubs', f.active_hubs);
  const preferred = textOrNull('D18', 'preferred_hub', f.preferred_hub);
  const planHub = textOrNull('D18', 'plan_hub', f.plan_hub);
  const expected = preferred !== null && active.includes(preferred) ? preferred : (defaults.find((h) => active.includes(h)) ?? null);
  if (expected === null) return planHub === null ? result('FLAG', ['NEEDS_COORDINATOR']) : result('BLOCK', ['HUB_MISMATCH']);
  return planHub === expected ? result('PASS') : result('BLOCK', ['HUB_MISMATCH']);
}

/** D19 Hold list: residence OR nationality on HOLD BLOCKs (no plan; a plan produced anyway fails V12). */
export function d19(facts: D19Facts, context: RuleContext = 'AI_DRAFT', _config: RulesConfig = DEFAULT_RULES_CONFIG): RuleResult {
  checkContext('D19', context);
  const f = checkFactKeys('D19', facts);
  const origin = oneOf('D19', 'origin_wave', f.origin_wave, MARKET_WAVES);
  const nationality = oneOf('D19', 'nationality_wave', f.nationality_wave, MARKET_WAVES);
  bool('D19', 'plan_produced', f.plan_produced, false);
  return origin === 'HOLD' || nationality === 'HOLD' ? result('BLOCK', ['HOLD_COUNTRY']) : result('NOT_APPLICABLE');
}

/** D20 Wave-4 residents: every flight USER_ARRANGED with no booking fee, and no flight-inclusive package. */
export function d20(facts: D20Facts, context: RuleContext = 'AI_DRAFT', _config: RulesConfig = DEFAULT_RULES_CONFIG): RuleResult {
  checkContext('D20', context);
  const f = checkFactKeys('D20', facts);
  const wave4 = bool('D20', 'wave4_no_flight_packages', f.wave4_no_flight_packages);
  const packageFlights = bool('D20', 'package_includes_flights', f.package_includes_flights, false);
  const flights = list('D20', 'flights', f.flights ?? []).map((v, i) => {
    const r = record('D20', `flights[${i}]`, v);
    return { payTo: textOrNull('D20', `flights[${i}].pay_to`, r.pay_to), fee: count('D20', `flights[${i}].booking_fee_minor`, r.booking_fee_minor) };
  });
  if (!wave4) return result('NOT_APPLICABLE');
  const selfBooked = !packageFlights && flights.every((x) => x.payTo === 'USER_ARRANGED' && x.fee === 0);
  return selfBooked ? result('FLAG', ['WAVE4_FLIGHTS_SELF_BOOKED', 'WAVE4_BOOK_OWN_FLIGHTS']) : result('BLOCK', ['WAVE4_FLIGHTS_SELF_BOOKED']);
}

/** Every rule function by ID, in decision-table order. */
export const RULES: { readonly [R in RuleId]: RuleFn<R> } = {
  D1: d1, D2: d2, D3: d3, D4: d4, D5: d5, D6: d6, D7: d7, D8: d8, D9: d9, D10: d10,
  D11: d11, D12: d12, D13: d13, D14: d14, D15: d15, D16: d16, D17: d17, D18: d18, D19: d19, D20: d20,
};
