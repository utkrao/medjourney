// One option's items, milestone and slots (WP-05): Engine Spec v1 §5 dependents as refined
// by contracts README §6 (frozen copy: CONTRACTS_DIR) and the OptionSets.v1 schema, in the item order of
// OptionSets.E01.
//
// Applied while building (dependency-rules.md "Runs in: skeleton/generator"):
// - D3/D12: the return is dateless (TBD), flagged UNSCHEDULED, priced on the RETURN fare
//   (FLEXIBLE preferred) and needs TRAVEL_CLEARANCE; clearance is a milestone (C-11).
// - D11/D1, D4/D14: arrival = first appointment - 1, after the visa anchor (skeleton.ts).
// - D10: stays and cabs are filtered before ranking; no candidate -> NONE_AVAILABLE and
//   the item carries NEEDS_COORDINATOR (a non-compliant candidate is never offered).
// - D13: AIRLINE_ASSISTANCE_MEDIF on the return after surgery, on both legs with a
//   mobility need. D15: attendants planned = min(requested, limit). D16: FRRO task.
// - D17: care items carry TO_BE_CONFIRMED_BY_HOSPITAL. D20: Wave-4 flights USER_ARRANGED,
//   no agent, no booking fee.
// - D2: when the hospital does not offer ATTENDANT_STAY (or no hospital is chosen), the
//   attendants get a stay for the inpatient nights (stay_attendant_inpatient), priced on
//   the pre-op stay pick.
// No GROUND_TRAVEL or EQUIPMENT item and no priced follow-up (C-27).

import type {
  CandidateSet,
  CandidateSetFlightEstimate,
  CandidateSetHospital,
  CandidateSetHospitalPackage,
  CandidateSetPackagePrice,
  CandidateSetRateCard,
  CandidateSetTravelAgent,
} from '../contracts/types/candidate-set.ts';
import {
  ITEM_FLAGS,
  type IsoDate,
  type ItemFlag,
  type ItemKey,
  type ItemType,
  type LabelCode,
  type OptionId,
  type PayTo,
  type ReasonCode,
  type RecordId,
  type RequiredConfirmation,
  type RuleId,
  type Slot,
} from '../contracts/types/common.ts';
import type { OptionSetsItem, OptionSetsItemDates, OptionSetsMilestone, OptionSetsOptionSet, OptionSetsQuantities, OptionSetsSlot } from '../contracts/types/option-sets.ts';
import { addDays, daysBetween } from '../dates/dates.ts';
import { itemId, milestoneId } from '../ids/ids.ts';
import { rankCabs, rankInterpreters, rankPhysio, rankStays, stayKm, type Mobility, type Ranked, type StayCandidate, type StayPreference } from './candidates.ts';
import { GeneratorInputError, type PlannerConfig } from './config.ts';
import type { Schedule, VisaPlan } from './skeleton.ts';

export type Flights = {
  outbound: CandidateSetFlightEstimate;
  inbound: CandidateSetFlightEstimate;
  /** The IATA agent and its booking-fee card; null for Wave-4 (user-arranged) flights. */
  agent: { agent: CandidateSetTravelAgent; bookingFee: CandidateSetRateCard } | null;
  payTo: PayTo;
};

/** Plan-wide facts every option shares. */
export type PlanContext = {
  cs: CandidateSet;
  config: PlannerConfig;
  hub: string;
  visa: VisaPlan;
  travellers: number;
  rooms: number;
  travellerLanguages: string[];
  mobility: Mobility[];
  stayPreferences: StayPreference[];
  tier: 'FREE' | 'ESSENTIAL' | 'COMPLETE';
  packagePrice: CandidateSetPackagePrice;
  flights: Flights;
  postOpReturn: boolean;
  stays: StayCandidate[];
};

/** What the option is built around: a hospital (with its records) or none (LOGISTICS_ONLY). */
export type HospitalPlan = {
  hospital: CandidateSetHospital | null;
  package: CandidateSetHospitalPackage | null;
  schedule: Schedule;
  /** The hospital's languages, or the hub's for a logistics-only plan (interpreter need). */
  languages: readonly string[];
};

export type BuiltOption = {
  option: OptionSetsOptionSet;
  interpreterNeeded: boolean;
  /** Candidates of each OPEN slot, for placeholders (record IDs in rank order). */
  slotCandidates: Partial<Record<Slot, RecordId[]>>;
};

const sortFlags = (flags: readonly ItemFlag[]): ItemFlag[] => ITEM_FLAGS.filter((f) => flags.includes(f));

function dates(start: IsoDate | null, startLatest: IsoDate | null, end: IsoDate | null, endLatest: IsoDate | null, confidence: OptionSetsItemDates['date_confidence']): OptionSetsItemDates {
  return { start, start_latest: startLatest, end, end_latest: endLatest, date_confidence: confidence };
}

const NO_DATES = dates(null, null, null, null, 'TBD');

/** "+2w" / "+10d" after discharge, in days (protocol followup_schedule). */
export function followupOffsetDays(at: string): number {
  const m = /^\+(\d+)([dw])$/.exec(at);
  if (m === null) throw new GeneratorInputError(`follow-up offset ${JSON.stringify(at)} is not "+<n>d" or "+<n>w"`);
  return Number(m[1]) * (m[2] === 'w' ? 7 : 1);
}

/** Builds one option set. `hospitalReasons` fills the HOSPITAL candidate (computed across hospitals by the caller). */
export function buildOption(input: {
  ctx: PlanContext;
  plan: HospitalPlan;
  optionId: OptionId;
  label: LabelCode;
  rank: number;
  hospitalReasons: ReasonCode[];
}): BuiltOption {
  const { ctx, plan, optionId, label, rank } = input;
  const { cs, config, visa } = ctx;
  const sc = plan.schedule;
  const hospital = plan.hospital;
  const protocol = sc.protocol;
  const id = (key: ItemKey, n?: number) => itemId(optionId, key, n);
  const items: OptionSetsItem[] = [];
  const slots: OptionSetsSlot[] = [];
  const slotCandidates: BuiltOption['slotCandidates'] = {};
  const mobilityNeed = ctx.mobility.some((m) => m === 'WALKING_AID' || m === 'WHEELCHAIR');

  const item = (p: {
    key: ItemKey;
    n?: number;
    type: ItemType;
    slot?: Slot | null;
    fixedBy?: OptionSetsItem['fixed_by'];
    provider?: RecordId | null;
    sources?: RecordId[];
    dates?: OptionSetsItemDates;
    flags?: ItemFlag[];
    rules?: RuleId[];
    confirmations?: RequiredConfirmation[];
    dependsOn?: ItemKey[];
    quantities?: OptionSetsQuantities;
    payTo: PayTo;
  }): OptionSetsItem => {
    const it: OptionSetsItem = {
      item_id: id(p.key, p.n),
      item_key: p.key,
      type: p.type,
      slot: p.slot ?? null,
      fixed_by: p.fixedBy ?? 'GENERATOR',
      provider_ref: p.provider ?? null,
      source_record_ids: p.sources ?? [],
      dates: p.dates ?? NO_DATES,
      flags: sortFlags(p.flags ?? []),
      rule_refs: p.rules ?? [],
      required_confirmations: p.confirmations ?? [],
      depends_on: (p.dependsOn ?? []).map((k) => id(k)),
      quantities: p.quantities ?? {},
      pay_to: p.payTo,
    };
    items.push(it);
    return it;
  };
  const slot = (name: Slot, key: ItemKey, ranked: readonly Ranked<{ id: string }>[] | null, notNeeded?: OptionSetsSlot['not_needed_reason']): OptionSetsSlot['state'] => {
    const s: OptionSetsSlot =
      notNeeded !== undefined
        ? { slot: name, item_id: id(key), required: false, state: 'NOT_NEEDED', not_needed_reason: notNeeded, candidates: [] }
        : {
            slot: name,
            item_id: id(key),
            required: true,
            state: ranked !== null && ranked.length > 0 ? 'OPEN' : 'NONE_AVAILABLE',
            candidates: (ranked ?? []).map((r, i) => ({ candidate_id: r.record.id, rank: i + 1, eligible_reason_codes: [...r.reasons] })),
          };
    if (s.state === 'OPEN') slotCandidates[name] = s.candidates.map((c) => c.candidate_id);
    slots.push(s);
    return s.state;
  };
  const coordinator = (state: OptionSetsSlot['state']): ItemFlag[] => (state === 'NONE_AVAILABLE' ? ['NEEDS_COORDINATOR'] : []);

  // Hospital consult and treatment.
  const hospitalId = hospital?.id ?? null;
  const unselected: ItemFlag[] = hospital === null ? ['UNSELECTED', 'NEEDS_COORDINATOR'] : [];
  const protocolIds = protocol === null ? [] : [protocol.id];
  item({
    key: 'hospital_consult', type: 'HOSPITAL_CONSULT', provider: hospitalId, sources: protocolIds,
    dates: dates(sc.firstAppointment, sc.firstAppointment, sc.admission.low, sc.admission.high, 'WINDOW'),
    flags: unselected, rules: ['D1'], confirmations: ['HOSPITAL_PLAN_AND_DATES'], payTo: 'HOSPITAL_DIRECT',
  });
  item({
    key: 'hospital_treatment', type: 'HOSPITAL_TREATMENT', slot: 'HOSPITAL', fixedBy: 'SLOT_SELECTION', provider: hospitalId,
    sources: [...protocolIds, ...(plan.package === null ? [] : [plan.package.id])],
    dates: dates(sc.admission.low, sc.admission.high, sc.discharge.low, sc.discharge.high, 'WINDOW'),
    flags: unselected, rules: ['D2'], confirmations: ['HOSPITAL_PLAN_AND_DATES', 'HOSPITAL_WRITTEN_ESTIMATE'], dependsOn: ['hospital_consult'],
    quantities: { nights_low: sc.inpatient.low, nights_high: sc.inpatient.high }, payTo: 'HOSPITAL_DIRECT',
  });
  slots.push({
    slot: 'HOSPITAL',
    item_id: id('hospital_treatment'),
    required: true,
    state: hospital === null ? 'NONE_AVAILABLE' : 'OPEN',
    candidates: hospital === null ? [] : [{ candidate_id: hospital.id, rank: 1, eligible_reason_codes: [...input.hospitalReasons] }],
  });

  // Outbound flight.
  const { flights } = ctx;
  const flightSources = (fare: CandidateSetFlightEstimate) => [fare.id, ...(flights.agent === null ? [] : [flights.agent.bookingFee.id])];
  const ticketing: RequiredConfirmation[] = flights.payTo === 'USER_ARRANGED' ? [] : ['TICKETING_AFTER_PAYMENT'];
  item({
    key: 'flight_out', type: 'FLIGHT', provider: flights.agent?.agent.id ?? null, sources: flightSources(flights.outbound),
    dates: dates(sc.arrival, sc.arrival, sc.arrival, sc.arrival, 'WINDOW'),
    rules: mobilityNeed ? ['D1', 'D4', 'D11', 'D13', 'D14'] : ['D1', 'D4', 'D11', 'D14'],
    confirmations: mobilityNeed ? [...ticketing, 'AIRLINE_ASSISTANCE_MEDIF'] : ticketing, dependsOn: ['hospital_consult'],
    quantities: { travellers: ctx.travellers, tickets: ctx.travellers }, payTo: flights.payTo,
  });

  // Stays (D10-filtered, ranked for this hospital; the LOWEST_COST option by price).
  const stays = rankStays({
    stays: ctx.stays, hospitalId, byPrice: label === 'LOWEST_COST', travellerLanguages: ctx.travellerLanguages,
    stayPreferences: ctx.stayPreferences, nearKm: config.near_hospital_km,
  });
  const stayRules: RuleId[] = mobilityNeed ? ['D2', 'D10'] : ['D2'];
  const stayPreState = slot('STAY_PRE', 'stay_pre', stays);
  const stayRecoveryState = slot('STAY_RECOVERY', 'stay_recovery', stays);
  item({
    key: 'stay_pre', type: 'ACCOMMODATION', slot: 'STAY_PRE', fixedBy: 'SLOT_SELECTION',
    dates: dates(sc.arrival, sc.arrival, sc.admission.low, sc.admission.high, 'WINDOW'), flags: coordinator(stayPreState), rules: stayRules,
    dependsOn: ['flight_out', 'hospital_treatment'],
    quantities: { rooms: ctx.rooms, nights_low: daysBetween(sc.arrival, sc.admission.low), nights_high: daysBetween(sc.arrival, sc.admission.high) },
    payTo: 'MEDJOURNEY',
  });
  if (visa.attendantsPlanned > 0 && !(hospital?.services.includes('ATTENDANT_STAY') ?? false)) {
    item({
      key: 'stay_attendant_inpatient', type: 'ACCOMMODATION', slot: 'STAY_PRE', fixedBy: 'SLOT_SELECTION',
      dates: dates(sc.admission.low, sc.admission.high, sc.discharge.low, sc.discharge.high, 'WINDOW'), flags: coordinator(stayPreState), rules: stayRules,
      dependsOn: ['hospital_treatment'],
      quantities: { rooms: Math.ceil(visa.attendantsPlanned / 2), nights_low: sc.inpatient.low, nights_high: sc.inpatient.high },
      payTo: 'MEDJOURNEY',
    });
  }
  item({
    key: 'stay_recovery', type: 'ACCOMMODATION', slot: 'STAY_RECOVERY', fixedBy: 'SLOT_SELECTION',
    dates: dates(sc.discharge.low, sc.discharge.high, sc.departure.low, sc.departure.high, 'WINDOW'), flags: coordinator(stayRecoveryState), rules: stayRules,
    dependsOn: ['hospital_treatment'],
    quantities: { rooms: ctx.rooms, nights_low: daysBetween(sc.discharge.low, sc.departure.low), nights_high: daysBetween(sc.discharge.high, sc.departure.high) },
    payTo: 'MEDJOURNEY',
  });

  // Transfers: 2 airport trips + cab days = pre-op days + 3 (deviation 13).
  const cabDays = { low: sc.preop.low + 3, high: sc.preop.high + 3 };
  const cabs = rankCabs({ cs, hub: ctx.hub, mobility: ctx.mobility, airportTrips: 2, days: cabDays, planCurrency: config.plan_currency });
  const transferState = slot('TRANSFER', 'transfer', cabs);
  item({
    key: 'transfer', type: 'TRANSFER', slot: 'TRANSFER', fixedBy: 'SLOT_SELECTION',
    dates: dates(sc.arrival, sc.arrival, sc.departure.low, sc.departure.high, 'WINDOW'), flags: coordinator(transferState),
    rules: ['D6', 'D10'], confirmations: ['FLIGHT_DETAILS_FOR_PICKUP'], dependsOn: ['flight_out', 'flight_return'],
    quantities: { airport_trips: 2, daily_days_low: cabDays.low, daily_days_high: cabDays.high }, payTo: 'MEDJOURNEY',
  });

  // Interpreter (D5): needed when no traveller language is among the hospital's.
  const interpreterNeeded = !ctx.travellerLanguages.some((l) => plan.languages.includes(l));
  if (interpreterNeeded) {
    const interpreterState = slot('INTERPRETER', 'interpreter', rankInterpreters(cs, ctx.hub, ctx.travellerLanguages, config.plan_currency));
    const perVisit = config.rules.interpreter_hours_per_visit;
    item({
      key: 'interpreter', type: 'INTERPRETER', slot: 'INTERPRETER', fixedBy: 'SLOT_SELECTION',
      dates: dates(sc.firstAppointment, sc.firstAppointment, sc.clearance.low, sc.clearance.high, 'WINDOW'), flags: coordinator(interpreterState),
      rules: ['D5'], dependsOn: ['hospital_consult'],
      quantities: { hours_low: (sc.preop.low + 3) * perVisit, hours_high: (sc.preop.high + 3) * perVisit }, payTo: 'MEDJOURNEY',
    });
  } else {
    slot('INTERPRETER', 'interpreter', null, 'LANGUAGE_MATCH');
  }

  // Care (Complete only; D17).
  if (ctx.tier === 'COMPLETE') {
    const careState = slot('CARE_PHYSIO', 'care_physio', rankPhysio(cs, ctx.hub, config.plan_currency));
    item({
      key: 'care_physio', type: 'CARE_SERVICE', slot: 'CARE_PHYSIO', fixedBy: 'SLOT_SELECTION',
      dates: dates(sc.discharge.low, sc.discharge.high, sc.departure.low, sc.departure.high, 'WINDOW'),
      flags: ['TO_BE_CONFIRMED_BY_HOSPITAL', ...coordinator(careState)], rules: ['D17'], confirmations: ['CARE_PLAN_FROM_HOSPITAL'],
      dependsOn: ['hospital_treatment'], quantities: { sessions_low: config.care_sessions_buffer.low, sessions_high: config.care_sessions_buffer.high }, payTo: 'MEDJOURNEY',
    });
  } else {
    slot('CARE_PHYSIO', 'care_physio', null, 'PACKAGE_TIER');
  }

  // Visa (no item when no visa is needed).
  if (visa.route !== 'NONE_REQUIRED') {
    const rule = visa.rule;
    const fees = rule === null ? [] : cs.visa_fees.filter((f) => f.visa_rule_id === rule.id && (f.traveller_role === 'PATIENT' || (f.traveller_role === 'ATTENDANT' && visa.attendantsPlanned > 0)));
    item({
      key: 'visa', type: 'VISA', sources: [...(rule === null ? [] : [rule.id]), ...fees.map((f) => f.id)],
      dates: dates(cs.as_of, cs.as_of, visa.anchor, visa.anchor, rule === null ? 'TBD' : 'WINDOW'),
      flags: rule === null || visa.route === 'UNKNOWN' || visa.route === 'NOT_SUPPORTED' ? ['NEEDS_COORDINATOR'] : [],
      rules: ['D4', 'D14', 'D15'], confirmations: ['VISA_DECISIONS'], dependsOn: ['flight_out'],
      quantities: { patients: 1, attendants: visa.attendantsPlanned }, payTo: 'OFFICIAL_PORTAL',
    });
  }

  // Return flight (D3, D12, D13).
  const returnFlight = item({
    key: 'flight_return', type: 'FLIGHT', provider: flights.agent?.agent.id ?? null, sources: flightSources(flights.inbound),
    dates: dates(sc.departure.low, sc.departure.high, sc.departure.low, sc.departure.high, 'TBD'), flags: ['UNSCHEDULED'],
    rules: ['D3', 'D12', 'D13'],
    confirmations: [...ticketing, 'TRAVEL_CLEARANCE', ...(ctx.postOpReturn || mobilityNeed ? (['AIRLINE_ASSISTANCE_MEDIF'] as const) : [])],
    dependsOn: ['hospital_treatment'], quantities: { travellers: ctx.travellers, tickets: ctx.travellers }, payTo: flights.payTo,
  });

  // D16: stays over the FRRO threshold carry the registration task.
  if (daysBetween(sc.arrival, sc.departure.high) > config.rules.frro_threshold_days) {
    const carrier = items.find((i) => i.item_key === 'visa') ?? returnFlight;
    carrier.required_confirmations.push('FRRO_REGISTRATION');
  }

  // Follow-ups after return (Complete; protocol schedule; unpriced, C-27; D7 relative dates).
  if (ctx.tier === 'COMPLETE' && protocol !== null && hospitalId !== null) {
    protocol.followup_schedule.forEach((f, i) => {
      const offset = followupOffsetDays(f.at);
      const start = addDays(sc.discharge.low, offset);
      const latest = addDays(sc.discharge.high, offset);
      item({
        key: 'followup', n: i + 1, type: f.type, provider: hospitalId, sources: [protocol.id],
        dates: dates(start, latest, start, latest, 'TBD'), rules: ['D7'], dependsOn: ['hospital_treatment'], payTo: 'HOSPITAL_DIRECT',
      });
    });
  }

  item({ key: 'package_fee', type: 'PACKAGE_FEE', sources: [ctx.packagePrice.id], payTo: 'MEDJOURNEY' });
  item({ key: 'contingency', type: 'CONTINGENCY', payTo: 'MEDJOURNEY' });

  const milestone: OptionSetsMilestone = {
    milestone_id: milestoneId(optionId, 'clearance'),
    milestone_key: 'TRAVEL_CLEARANCE',
    decided_by: 'HOSPITAL',
    dates: dates(sc.clearance.low, sc.clearance.high, sc.clearance.low, sc.clearance.high, 'TBD'),
    depends_on: [id('hospital_treatment')],
    rule_refs: ['D3'],
    required_confirmations: ['TRAVEL_CLEARANCE'],
  };

  const option: OptionSetsOptionSet = {
    option_set_id: optionId,
    label_code: label,
    rank,
    hospital_id: hospitalId,
    hospital_state: hospital === null ? 'UNSELECTED' : 'SELECTED',
    flags: [],
    duration_source: sc.durationSource,
    selection_basis: { metric: 'BALANCED_SCORE', value: '', balanced_score_milli: null },
    anchors: sc.anchors,
    items,
    slots,
    provisional_totals: { currency: config.plan_currency, excl_hospital: { low_minor: 0, high_minor: 0 }, incl_indicative_hospital: null, pay_to_hospital_direct: null, incl_midpoint_minor: null },
    milestones: [milestone],
  };
  return { option, interpreterNeeded, slotCandidates };
}

/** km from the option's rank-1 stay to its hospital (BALANCED proximity), or null. */
export function rankOneStayKm(built: BuiltOption, cs: CandidateSet): number | null {
  const first = built.slotCandidates.STAY_PRE?.[0];
  const stay = first === undefined ? undefined : cs.stays.find((s) => s.id === first);
  return stay === undefined ? null : stayKm(stay, built.option.hospital_id);
}
