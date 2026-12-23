// Rule facts for one OptionSets option (WP-03): the bridge from the generator's output
// (and the model's slot picks) to runRules, for the validator (V5), the generator and
// the offline pipeline (WP-08).
//
// Facts come only from the inputs: OptionSets (items, dates, quantities, slots), the
// candidate set (records), the request, planner config and, for D8, the cost engine's
// low total. Two fact sets are built: `low` reads every item's earliest dates (start,
// end) and `high` its latest (start_latest, end_latest). Draft facts: no item is booked
// (status ESTIMATED), no ticket details, no confirmed discharge or clearance date.
//
// Readings this module makes (listed in the T-022 report):
// - arrival = flight_out (else ground_travel_out) end date; departure = flight_return
//   (else ground_travel_return) start date; first appointment = hospital_consult start
//   (else the first_appointment anchor).
// - D5 interpreter_needed is per option: no language of request.travellers.languages (default
//   [request.language]) is among the option hospital's languages, or the hub's when the option
//   has no hospital (review X-1; evals README §8). The plan-level OptionSets flag is not read.
// - D5 visits = pre-op days + 3 (README deviation 13; evals README §9.2 C3).
// - D5 interpreter_hours_low = the interpreter item's hours_low only when an interpreter fills
//   it (its INTERPRETER slot is OPEN and it is not flagged NEEDS_COORDINATOR); an item kept as a
//   coordinator task has no interpreter, so the fact is null ("no item"; review X-6).
// - D6 pickup airport = the hub's first airport; flight airport = the outbound fare's
//   destination. Without an outbound flight there is no airport pickup to match (N/A).
// - D7 source_kind = PROTOCOL when the item is computed from a protocol record, else
//   NONE (HOSPITAL_DOCUMENT only arrives with a confirmed journey).
// - D9 tourism_items = 0: no item type for tourism exists (MVP); the request flag comes
//   from the chat screen.
// - D14 earliest feasible first appointment = earliest arrival + 1 day (visa anchor + 2).
// - D16 uses the earliest arrival and the latest departure in both scenarios.
// - D17 care items = CARE_SERVICE items.
// - D20 booking_fee_minor = the per-ticket FLIGHT_BOOKING_FEE rate the item uses (0 if none).

import type { CandidateSet, CandidateSetCountry } from '../contracts/types/candidate-set.ts';
import type { HubCode, IsoDate, RecordId, RequiredConfirmation, Slot } from '../contracts/types/common.ts';
import type { OptionSets, OptionSetsItem, OptionSetsOptionSet } from '../contracts/types/option-sets.ts';
import type { PlanRequest } from '../contracts/types/plan-request.ts';
import { addDays, daysBetween } from '../dates/dates.ts';
import { majorToMinor } from '../money/money.ts';
import { RuleFactsError } from './facts-check.ts';
import type { OptionRuleFacts, RuleFactSet } from './run.ts';
import { DEFAULT_RULES_CONFIG, type RulesConfig, type Span } from './types.ts';

export type OptionFactsInput = {
  optionSets: OptionSets;
  option: OptionSetsOptionSet;
  candidateSet: CandidateSet;
  request: PlanRequest;
  /** The composition's pick per slot (PlanComposition selections). A slot left out uses its rank-1 candidate. */
  selections?: Partial<Record<Slot, RecordId>>;
  /** Hubs whose status is ACTIVE (planner config; the candidate set holds only the plan's hub). */
  activeHubs: readonly HubCode[];
  /** D8: the option's low total in the budget currency (cost engine). Required when the request has a budget; null when there is no total. */
  optionLowMinor?: number | null;
  /** D9: the chat screen saw a tourism request. Default false. */
  tourismRequested?: boolean;
  config?: RulesConfig;
};

type Scenario = 'low' | 'high';

function startOf(item: OptionSetsItem | undefined, s: Scenario): IsoDate | null {
  if (item === undefined) return null;
  return s === 'low' ? item.dates.start : (item.dates.start_latest ?? item.dates.start);
}

function endOf(item: OptionSetsItem | undefined, s: Scenario): IsoDate | null {
  if (item === undefined) return null;
  return s === 'low' ? (item.dates.end ?? item.dates.start) : (item.dates.end_latest ?? item.dates.end ?? startOf(item, s));
}

function spanOf(item: OptionSetsItem, s: Scenario): Span | null {
  const from = startOf(item, s);
  const to = endOf(item, s);
  return from === null || to === null ? null : { from, to };
}

function country(candidateSet: CandidateSet, iso2: string, role: string): CandidateSetCountry {
  const found = candidateSet.countries.find((c) => c.iso2 === iso2);
  if (found === undefined) throw new RuleFactsError(`rule facts: the candidate set has no country record for the ${role} ${iso2}`);
  return found;
}

/** Builds the low and high fact sets of one option for runRules. Pure; throws RuleFactsError on missing records. */
export function buildOptionRuleFacts(input: OptionFactsInput): OptionRuleFacts {
  const { optionSets, option, candidateSet, request } = input;
  const config = input.config ?? DEFAULT_RULES_CONFIG;
  const item = (key: string) => option.items.find((i) => i.item_key === key);
  const ofType = (type: string) => option.items.filter((i) => i.type === type);
  const slot = (name: Slot) => option.slots.find((s) => s.slot === name);
  const selected = (name: Slot): RecordId | null => {
    const s = slot(name);
    if (s === undefined || s.state !== 'OPEN') return null;
    return input.selections?.[name] ?? s.candidates.find((c) => c.rank === 1)?.candidate_id ?? null;
  };
  const records = (ids: readonly RecordId[]) => new Set(ids);

  const residence = country(candidateSet, request.origin.country, 'residence');
  const nationality = country(candidateSet, request.nationality, 'nationality');
  const hospital = option.hospital_id === null ? undefined : candidateSet.hospitals.find((h) => h.id === option.hospital_id);
  const consult = item('hospital_consult');
  const treatment = item('hospital_treatment');
  const flightOut = item('flight_out');
  const flightReturn = item('flight_return');
  const arrivalItem = flightOut ?? item('ground_travel_out');
  const departureItem = flightReturn ?? item('ground_travel_return');
  const transfer = item('transfer');
  const fareFor = (it: OptionSetsItem | undefined) => {
    if (it === undefined) return undefined;
    const ids = records(it.source_record_ids);
    return candidateSet.flight_estimates.find((f) => ids.has(f.id));
  };
  const outboundFare = fareFor(flightOut);
  const returnFare = fareFor(flightReturn);
  const flights = [flightOut, flightReturn].filter((f): f is OptionSetsItem => f !== undefined);
  const bookingFee = (it: OptionSetsItem) => {
    const ids = records(it.source_record_ids);
    return candidateSet.rate_cards.find((r) => ids.has(r.id) && r.service === 'FLIGHT_BOOKING_FEE')?.low_minor ?? 0;
  };
  const protocolIds = new Set(candidateSet.procedure_protocols.map((p) => p.id));

  // Accessibility (D10): the chosen stays and cab, and whether any accessible one existed.
  const staySlots: Slot[] = ['STAY_PRE', 'STAY_RECOVERY'];
  const chosenStays = staySlots.flatMap((name) => {
    const id = selected(name);
    if (id === null) return [];
    const stay = candidateSet.stays.find((x) => x.id === id);
    if (stay === undefined) throw new RuleFactsError(`rule facts: ${name} pick ${id} is not in the candidate set`);
    return [{ id, step_free: stay.accessibility.step_free, accessible_room: stay.accessibility.accessible_room }];
  });
  const cabId = selected('TRANSFER');
  const cab = cabId === null ? undefined : candidateSet.transfer_operators.find((x) => x.id === cabId);
  if (cabId !== null && cab === undefined) throw new RuleFactsError(`rule facts: TRANSFER pick ${cabId} is not in the candidate set`);
  const interpreterSlot = slot('INTERPRETER');
  // D5 interpreter_needed is this option's (review X-1): no traveller language among the option
  // hospital's languages (evals README §8), or the hub's for a logistics-only option (as the
  // generator reads it). Read from the records, not from the plan-level OptionSets flag, so V5
  // also catches a generator that planned no interpreter for a hospital that needs one.
  const travellerLanguages = request.travellers.languages ?? [request.language];
  const placeLanguages = hospital?.languages ?? candidateSet.hub?.languages ?? [];
  const interpreterNeeded = !travellerLanguages.some((l) => placeLanguages.includes(l));
  // D5 "no item" (review X-6): an interpreter item counts only when an interpreter fills it. An item
  // whose slot has no candidate (NONE_AVAILABLE, flagged NEEDS_COORDINATOR) is a coordinator task,
  // not an interpreter, so its hours are not interpreter hours.
  const interpreterItem = item('interpreter');
  const interpreterPlanned =
    interpreterItem !== undefined &&
    !interpreterItem.flags.includes('NEEDS_COORDINATOR') &&
    (interpreterSlot === undefined ? interpreterItem.provider_ref !== null : interpreterSlot.state === 'OPEN');

  // D5: pre-op days from the anchors, + admission, discharge and clearance review.
  const anchors = option.anchors;
  const preopLow = daysBetween(anchors.first_appointment.earliest, anchors.admission.earliest);

  // D8
  let budgetMax: number | null = null;
  if (request.budget !== undefined) {
    budgetMax = majorToMinor(request.budget.max, request.budget.currency);
    if (input.optionLowMinor === undefined) throw new RuleFactsError('rule facts: the request has a budget, so D8 needs optionLowMinor from the cost engine');
  }

  const confirmations: RequiredConfirmation[] = [];
  for (const c of [...option.items.flatMap((i) => i.required_confirmations), ...option.milestones.flatMap((m) => m.required_confirmations)]) {
    if (!confirmations.includes(c)) confirmations.push(c);
  }
  const visa = optionSets.visa;
  const travellers = optionSets.travellers;
  const firstAppointment = (s: Scenario): IsoDate | null =>
    startOf(consult, s) ?? (s === 'low' ? anchors.first_appointment.earliest : anchors.first_appointment.latest);

  const build = (s: Scenario): RuleFactSet => ({
    D1: { arrival_date: endOf(arrivalItem, s), first_appointment_date: firstAppointment(s), arrival_buffer_days: config.arrival_buffer_days },
    D2: {
      arrival_date: endOf(arrivalItem, s),
      departure_date: startOf(departureItem, s),
      attendants: travellers.attendants_planned,
      attendant_stay_in_hospital: hospital?.services.includes('ATTENDANT_STAY') ?? false,
      stays: ofType('ACCOMMODATION').map((i) => spanOf(i, s)).filter((x): x is Span => x !== null),
      inpatient: treatment === undefined ? null : spanOf(treatment, s),
    },
    D3: {
      return_fixed_date: departureItem !== undefined && departureItem.dates.date_confidence === 'EXACT' ? departureItem.dates.start : null,
      return_flags: departureItem?.flags ?? [],
      discharge_confirmed_date: null,
      clearance_confirmed_date: null,
    },
    D4: {
      as_of: optionSets.as_of,
      arrival_date: endOf(arrivalItem, s),
      route: visa.route,
      apply_min_days: visa.apply_min_days,
      apply_max_days: visa.apply_max_days,
      processing_buffer_days: visa.processing_buffer_days,
    },
    D5: {
      interpreter_needed: interpreterNeeded,
      visits_low: preopLow + 3,
      hours_per_visit: config.interpreter_hours_per_visit,
      interpreter_hours_low: interpreterPlanned ? (interpreterItem?.quantities.hours_low ?? null) : null,
      interpreter_available: interpreterSlot !== undefined && interpreterSlot.state === 'OPEN' && interpreterSlot.candidates.length > 0,
    },
    D6:
      flightOut === undefined || transfer === undefined
        ? { pickup_date: null }
        : {
            pickup_date: startOf(transfer, s),
            pickup_airport: candidateSet.hub?.airports[0] ?? null,
            flight_arrival_date: endOf(flightOut, s),
            flight_arrival_airport: outboundFare?.dest_iata ?? null,
            flight_details_known: false,
            pickup_status: 'ESTIMATED',
          },
    D7: {
      followups: option.items
        .filter((i) => i.type === 'FOLLOWUP_VISIT' || i.type === 'TELECONSULT')
        .map((i) => ({ date_confidence: i.dates.date_confidence, source_kind: i.source_record_ids.some((id) => protocolIds.has(id)) ? 'PROTOCOL' : 'NONE' })),
    },
    D8: { budget_max_minor: budgetMax, option_low_minor: input.optionLowMinor ?? null },
    D9: { tourism_items: 0, tourism_requested: input.tourismRequested ?? false, clinician_clearance: false },
    D10: {
      mobility: travellers.mobility,
      chosen_stays: chosenStays,
      chosen_transfers: cab === undefined ? [] : [{ id: cab.id, wheelchair_vehicle: cab.wheelchair_vehicle }],
      accessible_stay_available: !option.slots.some((x) => staySlots.includes(x.slot) && x.state === 'NONE_AVAILABLE'),
      accessible_transfer_available: slot('TRANSFER')?.state !== 'NONE_AVAILABLE',
    },
    D11: { flight_arrival_date: endOf(flightOut, s), first_appointment_date: firstAppointment(s), min_days: config.flight_min_days_before_first_appointment },
    D12: {
      return_status: flightReturn === undefined ? null : 'ESTIMATED',
      return_fare_type: returnFare?.fare_type ?? null,
      clearance_confirmed: false,
      return_flags: flightReturn?.flags ?? [],
    },
    D13: {
      mobility: travellers.mobility,
      post_op_return: candidateSet.treatment?.is_surgical ?? false,
      flights: flights.map((f) => ({ leg: f.item_key === 'flight_out' ? 'OUTBOUND' : 'RETURN', required_confirmations: f.required_confirmations })),
    },
    D14: {
      as_of: optionSets.as_of,
      route: visa.route,
      processing_buffer_days: visa.processing_buffer_days,
      apply_min_days: visa.apply_min_days,
      arrival_date: endOf(arrivalItem, s),
      timing_mode: request.timing.mode,
      timing_from: request.timing.from ?? null,
      timing_to: request.timing.to ?? null,
      earliest_first_appointment: addDays(visa.earliest_arrival, 1),
    },
    D15: {
      attendants_requested: travellers.attendants_requested,
      attendant_limit: candidateSet.visa_rule?.attendant_limit ?? null,
      attendants_planned: travellers.attendants_planned,
      route: visa.route,
      attendant_limit_default: config.attendant_limit_default,
    },
    D16: {
      arrival_date: endOf(arrivalItem, 'low'),
      departure_latest_date: startOf(departureItem, 'high'),
      threshold_days: config.frro_threshold_days,
      required_confirmations: confirmations,
    },
    D17: {
      plan_mode: 'DRAFT',
      care_items: ofType('CARE_SERVICE').map((i) => ({ flags: i.flags, status: 'ESTIMATED', plan_line_ref: null })),
    },
    D18: {
      origin_country: request.origin.country,
      default_hubs: residence.default_hubs,
      active_hubs: [...input.activeHubs],
      preferred_hub: request.preferences?.hub ?? null,
      plan_hub: optionSets.hub,
    },
    D19: { origin_wave: residence.wave, nationality_wave: nationality.wave, plan_produced: true },
    D20: {
      wave4_no_flight_packages: residence.wave4_no_flight_packages,
      package_includes_flights: flights.some((f) => f.pay_to === 'MEDJOURNEY'),
      flights: flights.map((f) => ({ pay_to: f.pay_to, booking_fee_minor: bookingFee(f) })),
    },
  });

  return { low: build('low'), high: build('high') };
}
