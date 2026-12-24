// Skeleton builder (WP-05): Engine Spec v1 §5 as refined by contracts README (frozen copy: CONTRACTS_DIR) §6.1–6.2.
//
// Visa anchor (D14): as_of + apply_min_days + processing_buffer_days; with no visa rule
// (route UNKNOWN) the processing time is visa_unknown_buffer_days. Earliest arrival =
// anchor + 1 day (OptionSets.visa.earliest_arrival, T02-m1).
// Per hospital and procedure:
//   first appointment = max(window start, visa anchor + 2, as_of + hospital lead days)
//   arrival           = first appointment - max(arrival_buffer_days, flight_min_days) (D1, D11)
//   admission         = first appointment + pre-op days (low with low, high with high)
//   discharge         = admission + inpatient nights
//   clearance         = discharge + stay-before-travel days (a hospital decision, C-11)
//   departure         = clearance + 1 day (UNSCHEDULED, D3/D12)
// Missing durations use the README §6.2 planning buffers (duration_source PLANNING_BUFFER).
// Pure: as_of comes from the candidate set; no clock.

import type { CandidateSet, CandidateSetProcedureProtocol, CandidateSetVisaRule } from '../contracts/types/candidate-set.ts';
import type { DateRange, DurationSource, IsoDate, VisaRoute } from '../contracts/types/common.ts';
import type { OptionSetsAnchors } from '../contracts/types/option-sets.ts';
import type { PlanRequest } from '../contracts/types/plan-request.ts';
import { addDays, maxIsoDate } from '../dates/dates.ts';
import { GeneratorInputError, type LowHigh, type PlannerConfig } from './config.ts';

const MEDICAL_ROUTES: readonly VisaRoute[] = ['E_MEDICAL', 'PAPER_MEDICAL', 'IN_PERSON_MEDICAL'];

export type VisaPlan = {
  rule: CandidateSetVisaRule | null;
  route: VisaRoute;
  applyMin: number | null;
  applyMax: number | null;
  /** The rule's processing buffer, or visa_unknown_buffer_days when there is no rule. */
  buffer: number;
  /** Expected visa decision (Engine Spec §5 A_visa_decision). */
  anchor: IsoDate;
  earliestArrival: IsoDate;
  attendantsRequested: number;
  /** min(requested, limit) (D15); requested when no limit applies. */
  attendantsPlanned: number;
  /** The rule's limit, attendant_limit_default on a medical route without one (C-22), else null. */
  attendantLimit: number | null;
};

/** The visa route, anchor and attendant plan (D14, D15). */
export function planVisa(request: PlanRequest, cs: CandidateSet, config: PlannerConfig): VisaPlan {
  const rule = cs.visa_rule;
  if (rule !== null && rule.nationality_iso2 !== request.nationality) {
    throw new GeneratorInputError(`visa rule ${rule.id} is for ${rule.nationality_iso2}, but the request's nationality is ${request.nationality}`);
  }
  const route: VisaRoute = rule?.route ?? 'UNKNOWN';
  const applyMin = rule?.apply_min_days ?? null;
  const applyMax = rule?.apply_max_days ?? null;
  const buffer = rule === null ? config.visa_unknown_buffer_days : rule.processing_buffer_days;
  const anchor = addDays(cs.as_of, (applyMin ?? 0) + buffer);
  const requested = request.travellers.attendants;
  const limit = rule === null ? null : (rule.attendant_limit ?? (MEDICAL_ROUTES.includes(route) ? config.rules.attendant_limit_default : null));
  return {
    rule,
    route,
    applyMin,
    applyMax,
    buffer,
    anchor,
    earliestArrival: addDays(anchor, 1),
    attendantsRequested: requested,
    attendantsPlanned: limit === null ? requested : Math.min(requested, limit),
    attendantLimit: limit,
  };
}

export type DayRange = { low: IsoDate; high: IsoDate };

export type Schedule = {
  durationSource: DurationSource;
  protocol: CandidateSetProcedureProtocol | null;
  preop: LowHigh;
  inpatient: LowHigh;
  stayBeforeTravel: LowHigh;
  firstAppointment: IsoDate;
  arrival: IsoDate;
  admission: DayRange;
  discharge: DayRange;
  clearance: DayRange;
  departure: DayRange;
  anchors: OptionSetsAnchors;
};

function range(earliest: IsoDate, latest: IsoDate, confidence: DateRange['date_confidence'], basis: string): DateRange {
  return { earliest, latest, date_confidence: confidence, basis };
}

function visaBasis(visa: VisaPlan): string {
  if (visa.rule === null) return 'as_of + visa_unknown_buffer_days (no visa rule; planning buffer)';
  return 'as_of + apply_min_days + processing_buffer_days';
}

/** The dated skeleton of one hospital (or of a logistics-only plan, protocol null and no hospital). */
export function buildSchedule(input: {
  request: PlanRequest;
  asOf: IsoDate;
  visa: VisaPlan;
  protocol: CandidateSetProcedureProtocol | null;
  config: PlannerConfig;
}): Schedule {
  const { request, asOf, visa, protocol, config } = input;
  const fromProtocol = protocol !== null;
  const preop = fromProtocol ? { low: protocol.preop_days_low, high: protocol.preop_days_high } : config.preop_days_buffer;
  const inpatient = fromProtocol ? { low: protocol.inpatient_nights_low, high: protocol.inpatient_nights_high } : config.inpatient_nights_buffer;
  const stayBeforeTravel = fromProtocol ? { low: protocol.stay_before_travel_days_low, high: protocol.stay_before_travel_days_high } : config.stay_before_travel_days_buffer;
  for (const [name, v] of [['pre-op days', preop], ['inpatient nights', inpatient], ['stay-before-travel days', stayBeforeTravel]] as const) {
    if (!Number.isSafeInteger(v.low) || !Number.isSafeInteger(v.high) || v.low < 0 || v.high < v.low) {
      throw new GeneratorInputError(`${protocol?.id ?? 'planning buffer'}: ${name} must be whole days with low <= high, got ${v.low}-${v.high}`);
    }
  }
  const lead = protocol?.first_appointment_lead_days ?? config.first_appointment_lead_days_default;
  const windowStart = request.timing.mode === 'FLEXIBLE' ? null : (request.timing.from ?? null);
  const arrivalOffset = Math.max(config.rules.arrival_buffer_days, config.rules.flight_min_days_before_first_appointment);
  // Arrival = first appointment - offset must be on or after the earliest arrival (anchor + 1), so
  // the visa term is anchor + 1 + offset (= anchor + 2 with the defaults).
  const candidates: IsoDate[] = [addDays(visa.anchor, 1 + arrivalOffset)];
  if (windowStart !== null) candidates.push(windowStart);
  if (lead !== null) candidates.push(addDays(asOf, lead));
  const firstAppointment = maxIsoDate(candidates[0] as IsoDate, ...candidates.slice(1));
  const arrival = addDays(firstAppointment, -arrivalOffset);
  const admission = { low: addDays(firstAppointment, preop.low), high: addDays(firstAppointment, preop.high) };
  const discharge = { low: addDays(admission.low, inpatient.low), high: addDays(admission.high, inpatient.high) };
  const clearance = { low: addDays(discharge.low, stayBeforeTravel.low), high: addDays(discharge.high, stayBeforeTravel.high) };
  const departure = { low: addDays(clearance.low, 1), high: addDays(clearance.high, 1) };

  const source = fromProtocol ? 'protocol' : 'planning buffer';
  const start = request.timing.mode === 'FLEXIBLE' ? '' : request.timing.mode === 'EXACT' ? 'preferred date, ' : 'window start, ';
  const firstBasis = `max(${start}visa decision + 2${lead === null ? '' : ', as_of + hospital lead days'})`;
  const anchors: OptionSetsAnchors = {
    visa_decision: range(visa.anchor, visa.anchor, 'WINDOW', visaBasis(visa)),
    first_appointment: range(firstAppointment, firstAppointment, 'WINDOW', firstBasis),
    admission: range(admission.low, admission.high, 'WINDOW', `first appointment + preop days (${source})`),
    discharge: range(discharge.low, discharge.high, 'WINDOW', `admission + inpatient nights (${source})`),
    clearance: range(clearance.low, clearance.high, 'TBD', `discharge + stay-before-travel days (${source}); the hospital decides`),
    arrival: range(arrival, arrival, 'WINDOW', `first appointment - ${arrivalOffset} day${arrivalOffset === 1 ? '' : 's'} (D1, D11); on or after the earliest arrival (D14)`),
    departure: range(departure.low, departure.high, 'TBD', 'clearance + 1 day; UNSCHEDULED (D3, D12)'),
  };
  return {
    durationSource: fromProtocol ? 'PROTOCOL' : 'PLANNING_BUFFER',
    protocol,
    preop,
    inpatient,
    stayBeforeTravel,
    firstAppointment,
    arrival,
    admission,
    discharge,
    clearance,
    departure,
    anchors,
  };
}
