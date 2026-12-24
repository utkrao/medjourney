// Option generator (WP-05): Engine Spec v1 §6 as refined by contracts README (frozen copy: CONTRACTS_DIR) §6.
//
// generateOptionSets(request, candidate set) -> OptionSets.v1. Pure: no clock (as_of is
// the candidate set's), no I/O, no model. Steps:
// 1. Guards: the screen and retrieval must already have stopped hold-list countries,
//    unsupported procedures, stretcher cases and more than 5 travellers; D18 hub check.
// 2. Visa anchor and attendants (D14, D15); hospitals considered (VERIFIED, publishable,
//    in the hub, offering the procedure). None, or a "not sure" procedure -> one
//    LOGISTICS_ONLY option.
// 3. Per hospital: skeleton, standard-ranked option, provisional cost (WP-04 costOption,
//    rank-1 picks) -> metrics -> BALANCED scores -> labels (labels.ts).
// 4. Final options: rebuilt in label order (LOWEST_COST ranks slots by price), costed,
//    HOSPITAL reason codes, selection basis.
// 5. Rules D1-D20 on every option (WP-03 buildOptionRuleFacts + runRules, AI_DRAFT): any
//    BLOCK is a generator failure (it guarantees feasibility). FLAG and WARN codes not
//    already carried by an item flag or required confirmation become warnings (a warning
//    code) or notices (a notice code).
// 6. Mandatory and allowed assumption codes (README §6.4), the missing-information allow-list
//    (v1.5 §6.4a, Q13), placeholders, notices (v1.5: PREFERRED_HOSPITAL_NOT_PLACED, Q17).
// PC-7 (README §7.3; T-042c, C-45): with `locked` (API P10 recompose), locked items are pinned (pins.ts): a locked
// hospital keeps an option, each new option keeps its hospital's locked items with fixed_by LOCKED_BY_USER, and step 5
// runs the rules with the §7.3 exception (runRulesWithPins). A BLOCK resting on a lock throws LockedItemBlockError.
// Without `locked` (every P1), nothing changes.
// API P10 recompute (T-042c): with `layout`, the options are the parent version's (same hospitals, labels and order), so
// a new window or new travellers rebuild every option's skeleton, items and costs while labels are not re-assigned
// (the caller re-checks them with V16, contracts §7.2); a layout hospital no longer considered throws (P10 recomposes).
// R-7 (contracts v1.5.4 §7.3, §7.4; C-48): with `removed` (API P10 recompose), the services the patient removed are left
// out of the option that holds their hospital, as locks follow it, from the first build on: labels, costs, rules,
// notices and assumptions read the option as the patient will see it. `restorable` keeps their generator form (ADD_ITEM).

import type { CandidateSet, CandidateSetCountry, CandidateSetFlightEstimate } from '../contracts/types/candidate-set.ts';
import {
  ASSUMPTION_CODES,
  ITEM_FLAGS,
  NOTICE_CODES,
  REASON_CODES,
  REQUIRED_CONFIRMATIONS,
  WARNING_CODES,
  type AssumptionCode,
  type HubCode,
  type ItemFlag,
  type LabelCode,
  type NoticeCode,
  type ReasonCode,
  type WarningCode,
} from '../contracts/types/common.ts';
import type { OptionSets, OptionSetsOptionSet, OptionSetsWarning } from '../contracts/types/option-sets.ts';
import type { PlanRequest } from '../contracts/types/plan-request.ts';
import { costOption, optionLowForBudget, type OptionCost } from '../cost/cost.ts';
import { money } from '../cost/format.ts';
import { parseIsoDate } from '../dates/dates.ts';
import { optionId } from '../ids/ids.ts';
import { majorToMinor } from '../money/money.ts';
import { buildOptionRuleFacts } from '../rules/facts.ts';
import { runRules, type RuleRun } from '../rules/run.ts';
import { eligibleStays, verifiedAccreditations, type Mobility } from './candidates.ts';
import { DEFAULT_PLANNER_CONFIG, GENERATOR_VERSION, GeneratorInputError, type PlannerConfig } from './config.ts';
import { assignLabels, balancedScores, isFullTie, type HospitalMetrics, type LabelResult } from './labels.ts';
import { buildOption, rankOneStayKm, type BuiltOption, type Flights, type HospitalPlan, type PlanContext } from './options.ts';
import { applyPins, LockedItemBlockError, lockedHospitals, runRulesWithPins, type LockedOption, type PinAudit, type PinnedOption } from './pins.ts';
import { leaveOut, removedKeys, withLeftOut, type LeftOut, type RemovedServices } from './removed.ts';
import { buildSchedule, planVisa } from './skeleton.ts';
import { missingInfoFields } from './missing-info.ts';
import { staleRecordIds } from './stale.ts';

export type GenerateInput = {
  request: PlanRequest;
  candidateSet: CandidateSet;
  /** The run's OptionSets ID (minted by the caller, e.g. the pipeline's ID generator). */
  optionSetsId: string;
  /** The session's price-test variant (evals fixtures.price_variant). Default "A". */
  priceVariant?: string;
  config?: PlannerConfig;
  /** PC-7 (README §7.3): the parent version's locked items, per parent option (API P10 recompose). Absent or empty: none. */
  locked?: readonly LockedOption[];
  /** API P10 recompute: the parent's options, in order (label and hospital); labels are kept, not assigned. */
  layout?: readonly { label: LabelCode; hospital_id: string | null }[];
  /** Step 5's rule context: AI_DRAFT (compose, the default) or USER_EDIT (API P10 recompute, a user version, §2.11). */
  rule_context?: 'AI_DRAFT' | 'USER_EDIT';
  /** R-7 (§7.3, §7.4): the services the patient removed, per parent option's hospital (API P10 recompose). Absent or empty: none. */
  removed?: readonly RemovedServices[];
};

export type GenerateResult = {
  optionSets: OptionSets;
  /** Per option, the WP-04 cost of the reference picks (rank 1 of every slot). */
  costs: OptionCost[];
  /** Per option, the WP-03 rule run the warnings came from. */
  rules: RuleRun[];
  /** Superlative labels skipped and preferred hospitals not placed (audit; README §6.1). */
  labels: Pick<LabelResult, 'skipped' | 'unplacedPreferred'>;
  /** PC-7: the locks kept per option and the ones dropped, with why (empty without `locked`). */
  pins: PinAudit;
  /** R-7: the option sets with the left-out services put back in their generator form, for ADD_ITEM; null when none was left out. */
  restorable: OptionSets | null;
};

const MAX_TRAVELLERS = 5;

function country(cs: CandidateSet, iso2: string, role: string): CandidateSetCountry {
  const found = cs.countries.find((c) => c.iso2 === iso2);
  if (found === undefined) throw new GeneratorInputError(`the candidate set has no country record for the ${role} ${iso2}`);
  return found;
}

function inOrder<T extends string>(order: readonly T[], codes: Iterable<T>): T[] {
  const set = new Set(codes);
  return order.filter((c) => set.has(c));
}

function pickFare(cs: CandidateSet, leg: 'OUTBOUND' | 'RETURN', hubAirports: readonly string[], prefer: 'STANDARD' | 'FLEXIBLE'): CandidateSetFlightEstimate {
  const fares = cs.flight_estimates.filter((f) => f.leg === leg && (leg === 'OUTBOUND' ? hubAirports.includes(f.dest_iata) : hubAirports.includes(f.origin_iata)));
  const fare = fares.find((f) => f.fare_type === prefer) ?? fares[0];
  // Land travel (GROUND_TRAVEL) has no pricing rule yet (C-27), so a plan needs both fares.
  if (fare === undefined) throw new GeneratorInputError(`no ${leg} fare estimate to or from the hub airports ${hubAirports.join(', ')} (ground travel is not planned yet, C-27)`);
  return fare;
}

/**
 * D18: the plan's hub. The user's preferred hub when it is active, else the residence country's first active default
 * hub; null when there is none (a coordinator plans it). Exported so the planner API can name the hub in its first
 * progress event, before retrieval (API §5.1 [HUB_CITY]; WP-16).
 */
export function planHub(request: PlanRequest, residence: Pick<CandidateSetCountry, 'default_hubs'>, activeHubs: readonly HubCode[]): HubCode | null {
  const preferredHub = request.preferences?.hub ?? null;
  return preferredHub !== null && activeHubs.includes(preferredHub) ? preferredHub : (residence.default_hubs.find((h) => activeHubs.includes(h)) ?? null);
}

/** Builds OptionSets.v1 from a request and its candidate set. Throws GeneratorInputError when the generator must not plan. */
export function generateOptionSets(input: GenerateInput): GenerateResult {
  const { request, candidateSet: cs } = input;
  const config = input.config ?? DEFAULT_PLANNER_CONFIG;
  const variant = input.priceVariant ?? 'A';
  const asOf = cs.as_of;

  // 1. Guards (the screen runs first; reaching the generator with these is an error).
  const hubRecord = cs.hub;
  const treatment = cs.treatment;
  if (hubRecord === null || treatment === null) throw new GeneratorInputError('a country_config candidate set (no hub or treatment) never reaches the generator (evals README §2.2 step 3)');
  const residence = country(cs, request.origin.country, 'residence');
  const nationality = country(cs, request.nationality, 'nationality');
  if (residence.wave === 'HOLD' || nationality.wave === 'HOLD') throw new GeneratorInputError('hold-list country (D19): the screen returns the HOLD_COUNTRY notice, no plan');
  if (!treatment.planner_supported || treatment.code !== request.procedure.code) throw new GeneratorInputError(`procedure ${request.procedure.code} is not a planner-supported treatment of this candidate set (UNSUPPORTED_PROCEDURE)`);
  const mobility: Mobility[] = request.travellers.mobility ?? ['NONE'];
  if (mobility.includes('STRETCHER_NEEDED')) throw new GeneratorInputError('STRETCHER_NEEDED goes to a coordinator (screen)');
  if (1 + request.travellers.attendants > MAX_TRAVELLERS) throw new GeneratorInputError(`more than ${MAX_TRAVELLERS} travellers go to a coordinator (TOO_MANY_TRAVELLERS)`);
  const preferredHub = request.preferences?.hub ?? null;
  const expectedHub = planHub(request, residence, config.active_hubs);
  if (expectedHub === null || expectedHub !== hubRecord.code) throw new GeneratorInputError(`D18: the plan hub must be ${expectedHub ?? 'none (coordinator)'}, but the candidate set is for ${hubRecord.code}`);
  const hub = hubRecord.code;

  // 2. Plan-wide facts.
  const visa = planVisa(request, cs, config);
  const tier = request.preferences?.package ?? 'ESSENTIAL';
  const packagePrice = cs.package_prices.find((p) => p.tier === tier && p.variant === variant && p.active);
  if (packagePrice === undefined) throw new GeneratorInputError(`no active ${tier} package price for variant ${variant}`);
  const wave4 = residence.wave4_no_flight_packages;
  const outbound = pickFare(cs, 'OUTBOUND', hubRecord.airports, 'STANDARD');
  const inbound = pickFare(cs, 'RETURN', hubRecord.airports, 'FLEXIBLE');
  let agent: Flights['agent'] = null;
  if (!wave4) {
    for (const a of cs.travel_agents) {
      const fee = a.iata_accredited ? cs.rate_cards.find((r) => a.rate_card_ids.includes(r.id) && r.service === 'FLIGHT_BOOKING_FEE') : undefined;
      if (fee !== undefined) {
        agent = { agent: a, bookingFee: fee };
        break;
      }
    }
    if (agent === null) throw new GeneratorInputError('flights go through an IATA-accredited agent with a booking-fee rate card (D4), and the candidate set has none');
  }
  const travellerLanguages = request.travellers.languages ?? [request.language];
  const ctx: PlanContext = {
    cs, config, hub, visa,
    travellers: 1 + visa.attendantsPlanned,
    rooms: Math.ceil((1 + visa.attendantsPlanned) / 2),
    travellerLanguages,
    mobility,
    stayPreferences: request.preferences?.stay ?? [],
    tier,
    packagePrice,
    flights: { outbound, inbound, agent, payTo: wave4 ? 'USER_ARRANGED' : 'MEDJOURNEY' },
    postOpReturn: treatment.is_surgical,
    stays: eligibleStays(cs, hub, mobility, config.plan_currency),
  };
  const notSure = request.procedure.not_sure === true;
  const hospitals = notSure
    ? []
    : cs.hospitals.filter((h) => h.verification_status === 'VERIFIED' && h.publishable && h.hub_code === hub && h.procedure_codes.includes(request.procedure.code));
  const planFor = (h: (typeof hospitals)[number] | null): HospitalPlan => {
    const protocol = h === null ? null : (cs.procedure_protocols.find((p) => p.hospital_id === h.id && p.procedure_code === request.procedure.code) ?? null);
    // C-28 (A-2) and review G-1: an expired or non-ACTIVE package is never the hospital's
    // package, so it is not cited and the hospital price is UNKNOWN (the same rule as cost.ts).
    const usable = (p: CandidateSet['hospital_packages'][number]) => p.status === 'ACTIVE' && (p.valid_until === null || p.valid_until >= asOf);
    const pkg = h === null ? null : (cs.hospital_packages.find((p) => p.hospital_id === h.id && p.procedure_code === request.procedure.code && usable(p)) ?? null);
    return { hospital: h, package: pkg, schedule: buildSchedule({ request, asOf, visa, protocol, config }), languages: h?.languages ?? hubRecord.languages };
  };
  const cost = (option: OptionSetsOptionSet): OptionCost =>
    costOption({ option, candidateSet: cs, planCurrency: config.plan_currency, displayCurrency: null, computedAt: `${asOf}T00:00:00Z`, config: config.cost });

  // 3-4. Labels and final options.
  type Final = { built: BuiltOption; cost: OptionCost; plan: HospitalPlan };
  const finals: Final[] = [];
  let labels: GenerateResult['labels'] = { skipped: [], unplacedPreferred: [] };
  const preferred = (request.preferences?.hospital_ids ?? []).filter((id) => hospitals.some((h) => h.id === id));
  // PC-7 reading 1: a locked hospital that is still considered is placed as a chosen hospital (after the request's own).
  const locked = input.locked ?? [];
  const keptHospitals = lockedHospitals(locked);
  const placed = [...preferred, ...keptHospitals.filter((id) => !preferred.includes(id) && hospitals.some((h) => h.id === id))];
  const budgetMinor = request.budget === undefined ? null : majorToMinor(request.budget.max, request.budget.currency);
  const optionLow = (c: OptionCost) => (request.budget === undefined ? null : optionLowForBudget(c.totals, request.budget.currency, cs.fx_rates));
  // R-7: the services the patient removed leave each build of their hospital's option, the label metrics' included.
  const removed = input.removed ?? [];
  const leftOut: LeftOut[] = [];

  const layout = input.layout;
  if (layout !== undefined && (layout.length === 0 || layout.some((l) => (l.hospital_id === null) !== (hospitals.length === 0) || (l.hospital_id !== null && !hospitals.some((h) => h.id === l.hospital_id))))) {
    throw new GeneratorInputError('the recompute layout names a hospital that is no longer considered (P10 recomposes)');
  }
  if (hospitals.length === 0) {
    const plan = planFor(null);
    const built = buildOption({ ctx, plan, optionId: optionId(0), label: 'LOGISTICS_ONLY', rank: 1, hospitalReasons: [] });
    leftOut.push(leaveOut(built.option, removedKeys(removed, null)));
    built.option.selection_basis = { metric: 'LOGISTICS_ONLY', value: notSure ? 'PROCEDURE_NOT_DECIDED' : 'NO_VERIFIED_HOSPITAL', balanced_score_milli: null };
    finals.push({ built, cost: cost(built.option), plan });
  } else {
    const plans = new Map(hospitals.map((h) => [h.id, planFor(h)]));
    const metrics: HospitalMetrics[] = hospitals.map((h) => {
      const plan = plans.get(h.id) as HospitalPlan;
      const built = buildOption({ ctx, plan, optionId: optionId(0), label: 'BALANCED', rank: 1, hospitalReasons: [] });
      leaveOut(built.option, removedKeys(removed, h.id));
      return {
        id: h.id,
        accreditations: verifiedAccreditations(h, asOf),
        stayKm: rankOneStayKm(built, cs),
        inclMidpoint: cost(built.option).provisional_totals.incl_midpoint_minor,
        firstAppointmentDay: parseIsoDate(plan.schedule.firstAppointment),
      };
    });
    const scores = balancedScores(metrics);
    const priority: LabelCode = request.preferences?.priority ?? 'BALANCED';
    const assigned = layout === undefined ? assignLabels({ metrics, scores, priority, preferred: placed }) : { options: layout.map((l) => ({ label: l.label, hospitalId: l.hospital_id as string })), skipped: [], unplacedPreferred: [] };
    labels = { skipped: assigned.skipped, unplacedPreferred: assigned.unplacedPreferred };
    const datesTie = isFullTie(metrics, (m) => m.firstAppointmentDay);
    const costTie = isFullTie(metrics, (m) => m.inclMidpoint);
    const minDay = Math.min(...metrics.map((m) => m.firstAppointmentDay));
    const knownMids = metrics.map((m) => m.inclMidpoint).filter((v): v is number => v !== null);
    const minMid = knownMids.length === 0 ? null : Math.min(...knownMids);

    assigned.options.forEach(({ label, hospitalId }, i) => {
      const plan = plans.get(hospitalId) as HospitalPlan;
      const h = plan.hospital as NonNullable<HospitalPlan['hospital']>;
      const m = metrics.find((x) => x.id === hospitalId) as HospitalMetrics;
      const built = buildOption({ ctx, plan, optionId: optionId(i), label, rank: i + 1, hospitalReasons: [] });
      leftOut.push(leaveOut(built.option, removedKeys(removed, hospitalId)));
      const c = cost(built.option);
      const low = optionLow(c);
      const reasons = new Set<ReasonCode>();
      if (m.accreditations > 0) reasons.add('ACCREDITED_VERIFIED');
      if (budgetMinor !== null && low !== null && low <= budgetMinor) reasons.add('IN_BUDGET');
      if (h.languages.some((l) => travellerLanguages.includes(l))) reasons.add('LANGUAGE_MATCH');
      if (outbound.nonstop) reasons.add('NONSTOP_FLIGHTS');
      if (!datesTie && m.firstAppointmentDay === minDay) reasons.add('EARLIEST_AVAILABLE');
      if (!costTie && m.inclMidpoint !== null && m.inclMidpoint === minMid) reasons.add('LOWEST_RANGE');
      if (preferred.includes(hospitalId)) reasons.add('PATIENT_PREFERENCE');
      const candidate = built.option.slots[0]?.candidates[0];
      if (candidate !== undefined) candidate.eligible_reason_codes = inOrder(REASON_CODES, reasons);
      built.option.selection_basis = selectionBasis(label, plan, c, m, scores.get(hospitalId) ?? null);
      finals.push({ built, cost: c, plan });
    });
  }

  // C-43 (review L-5; contracts v1.5.1 §6.1): a chosen hospital outside the considered set (not verified, not
  // publishable, in another hub, not offering the procedure, or unknown) is unplaced too, so the Q17 notice tells the
  // user and the trace names it (H-1); before, it was dropped silently. Request order, each ID once.
  {
    const considered = new Set(hospitals.map((h) => h.id));
    const requested = [...new Set(request.preferences?.hospital_ids ?? [])];
    const unplaced = new Set([...labels.unplacedPreferred, ...requested.filter((id) => !considered.has(id))]);
    // PC-7 reading 1: a locked hospital no longer considered, or not placed, is unplaced too (after the request's own).
    const lockedUnplaced = keptHospitals.filter((id) => !requested.includes(id) && (!considered.has(id) || unplaced.has(id)));
    labels = { ...labels, unplacedPreferred: [...requested.filter((id) => unplaced.has(id)), ...lockedUnplaced] };
  }

  // PC-7: pin each new option's locked items (the parent option with the same hospital); report the locks dropped.
  const pins: PinAudit = { options: [], unpinned: [] };
  const pinsOf = new Map<string, PinnedOption>();
  for (const l of locked) {
    const f = finals.find((x) => x.built.option.hospital_id === l.hospital_id);
    if (f === undefined) {
      const reason = l.hospital_id !== null && keptHospitals.includes(l.hospital_id) ? (hospitals.some((h) => h.id === l.hospital_id) ? 'NOT_PLACED' : 'NOT_RETRIEVABLE') : 'HOSPITAL_NOT_IN_PLAN';
      for (const it of l.items) pins.unpinned.push({ hospital_id: l.hospital_id, item_key: it.item_key, reason });
      continue;
    }
    const applied = applyPins({ built: f.built, locked: l, ctx, flagOrder: ITEM_FLAGS });
    pins.unpinned.push(...applied.unpinned);
    if (applied.pinned.item_ids.length > 0) {
      pins.options.push(applied.pinned);
      pinsOf.set(f.built.option.option_set_id, applied.pinned);
      f.cost = cost(f.built.option); // pinned providers and dates change the option's cost
    }
  }

  // Provisional totals.
  for (const f of finals) f.built.option.provisional_totals = f.cost.provisional_totals;

  const travellers: OptionSets['travellers'] = {
    patients: 1,
    attendants_requested: visa.attendantsRequested,
    attendants_planned: visa.attendantsPlanned,
    rooms: ctx.rooms,
    languages: travellerLanguages,
    interpreter_needed: finals.some((f) => f.built.interpreterNeeded),
    mobility,
  };
  const optionSets: OptionSets = {
    schema_version: 'OptionSets.v1',
    option_sets_id: input.optionSetsId,
    candidate_set_id: cs.candidate_set_id,
    request_hash: cs.request_hash,
    generator_version: GENERATOR_VERSION,
    as_of: asOf,
    hub,
    language: request.language,
    package_tier: tier,
    price_variant: variant,
    travellers,
    visa: {
      visa_rule_id: visa.rule?.id ?? null,
      route: visa.route,
      apply_min_days: visa.applyMin,
      apply_max_days: visa.applyMax,
      processing_buffer_days: visa.buffer,
      earliest_arrival: visa.earliestArrival,
    },
    screen: { result: 'OK', notices: [] },
    assumption_codes: { mandatory: [], allowed: [] },
    missing_info_fields: { allowed: missingInfoFields(request) },
    warnings: [],
    option_sets: finals.map((f) => f.built.option),
    placeholders: [],
  };

  // 5. Rules on every option: no BLOCK; FLAG/WARN codes become warnings or notices.
  const notices = new Set<NoticeCode>();
  const warnings: OptionSetsWarning[] = [];
  const runs: RuleRun[] = [];
  const stale = staleRecordIds(cs, config.stale_after_months);
  const lockBlocks: LockedItemBlockError['blocked'] = [];
  for (const f of finals) {
    const option = f.built.option;
    const facts = buildOptionRuleFacts({ optionSets, option, candidateSet: cs, request, activeHubs: config.active_hubs, optionLowMinor: optionLow(f.cost), config: config.rules });
    const pinned = pinsOf.get(option.option_set_id);
    const context = input.rule_context ?? 'AI_DRAFT';
    const run = pinned !== undefined && context === 'AI_DRAFT' ? runRulesWithPins(facts, config.rules, pinned) : runRules(facts, context, config.rules);
    if (run.blocked.length > 0 && pinned !== undefined) {
      // PC-7: a BLOCK on an option holding locks is the lock's (the generator alone never emits one): the caller refuses.
      for (const r of run.results) if (r.outcome === 'BLOCK') lockBlocks.push({ option_id: option.option_set_id, rule: r.rule, codes: [...r.codes] });
      continue;
    }
    if (run.blocked.length > 0) {
      const detail = run.results.filter((r) => r.outcome === 'BLOCK').map((r) => `${r.rule} ${r.codes.join('+')}`).join('; ');
      throw new GeneratorInputError(`${option.option_set_id} (${option.hospital_id ?? 'no hospital'}) breaks ${detail}: the generator does not emit infeasible options`);
    }
    // PC-7 (§7.3, G-21): a kept USER_EDIT WARN that flags CONFLICT puts it on the locked item it rests on, as the parent showed.
    if (pinned !== undefined) {
      for (const r of run.results) {
        if (r.outcome !== 'WARN' || !r.codes.includes('CONFLICT')) continue;
        for (const it of option.items) if (it.fixed_by === 'LOCKED_BY_USER' && it.slot !== 'HOSPITAL' && it.type !== 'HOSPITAL_CONSULT' && it.rule_refs.includes(r.rule) && !it.flags.includes('CONFLICT')) it.flags = inOrder(ITEM_FLAGS, [...it.flags, 'CONFLICT'] as ItemFlag[]);
      }
    }
    runs.push(run);
    const carried = new Set<string>([
      ...option.items.flatMap((i) => [...i.flags, ...i.required_confirmations]),
      ...option.milestones.flatMap((m) => m.required_confirmations),
    ]);
    for (const r of run.results) {
      if (r.outcome !== 'FLAG' && r.outcome !== 'WARN') continue;
      for (const code of r.codes) {
        if (carried.has(code)) continue;
        if ((WARNING_CODES as readonly string[]).includes(code)) {
          if (!warnings.some((w) => w.code === code && w.option_id === option.option_set_id && w.rule_ref === r.rule)) {
            warnings.push({ code: code as WarningCode, severity: r.outcome === 'WARN' ? 'WARN' : 'INFO', rule_ref: r.rule, option_id: option.option_set_id });
          }
        } else if ((NOTICE_CODES as readonly string[]).includes(code)) {
          notices.add(code as NoticeCode);
        } else if (!(ITEM_FLAGS as readonly string[]).includes(code) && !(REQUIRED_CONFIRMATIONS as readonly string[]).includes(code)) {
          throw new GeneratorInputError(`${r.rule} returned an unknown code ${code}`);
        }
      }
    }
    // An interpreter slot with no candidate is D5's FLAG even when the fact builder misses it (review X-6).
    const interpreter = option.slots.find((s) => s.slot === 'INTERPRETER');
    if (interpreter?.state === 'NONE_AVAILABLE') {
      if (!warnings.some((w) => w.code === 'INTERPRETER_MISSING' && w.option_id === option.option_set_id)) {
        warnings.push({ code: 'INTERPRETER_MISSING', severity: 'INFO', rule_ref: 'D5', option_id: option.option_set_id });
      }
      notices.add('MISSING_DATA_NO_INTERPRETER');
    }
    // Stale records are still used, flagged STALE_DATA (E11). A slot item's price records come
    // from its rank-1 pick (the cost engine's price_record_ids), not source_record_ids (review G-2).
    for (const [j, item] of option.items.entries()) {
      if (!recordsOf(item, f.cost, j).some((id) => stale.has(id))) continue;
      item.flags = inOrder(ITEM_FLAGS, [...item.flags, 'STALE_DATA'] as ItemFlag[]);
      warnings.push({ code: 'STALE_DATA', severity: 'WARN', rule_ref: null, option_id: option.option_set_id, item_id: item.item_id });
      notices.add('STALE_DATA');
    }
    if (option.slots.some((s) => (s.slot === 'STAY_PRE' || s.slot === 'STAY_RECOVERY') && s.state === 'NONE_AVAILABLE')) notices.add('MISSING_DATA_NO_ACCESSIBLE_STAY');
    if (f.plan.hospital !== null && f.plan.schedule.protocol === null) notices.add('MISSING_DATA_NO_PROTOCOL');
    if (f.plan.hospital !== null && f.plan.package === null) notices.add('MISSING_DATA_HOSPITAL_PRICE');
  }
  if (lockBlocks.length > 0) throw new LockedItemBlockError(lockBlocks);
  if (hospitals.length === 0) notices.add(notSure ? 'PROCEDURE_NOT_DECIDED' : 'MISSING_DATA_NO_VERIFIED_HOSPITAL');
  if (outbound.source === 'HISTORY' || inbound.source === 'HISTORY') notices.add('MISSING_DATA_FARES_FROM_HISTORY');
  // Q17 (contracts v1.5 §6.1): a chosen hospital that could not be placed (G-3) is told to the user; the trace names it (H-1).
  if (labels.unplacedPreferred.length > 0) notices.add('PREFERRED_HOSPITAL_NOT_PLACED');
  optionSets.warnings = warnings;
  optionSets.screen.notices = inOrder(NOTICE_CODES, notices);

  // 6. Assumptions and placeholders.
  optionSets.assumption_codes = assumptionCodes({ request, cs, ctx, finals: finals.map((f) => ({ ...f, run: runs[finals.indexOf(f)] as RuleRun })), expectedHub, preferredHub, stale });
  optionSets.placeholders = placeholders(optionSets, finals.map((f) => f.built), cs);

  const restorable = leftOut.some((l) => l.items.length > 0) ? withLeftOut(optionSets, leftOut) : null;
  return { optionSets, costs: finals.map((f) => f.cost), rules: runs, labels, pins, restorable };
}

function selectionBasis(label: LabelCode, plan: HospitalPlan, c: OptionCost, m: HospitalMetrics, score: number | null): OptionSetsOptionSet['selection_basis'] {
  const milli = score;
  const scoreText = milli === null ? '' : `${Math.floor(milli / 1000)}.${String(milli % 1000).padStart(3, '0')}`;
  switch (label) {
    case 'EARLIEST':
      return { metric: 'EARLIEST_FIRST_APPOINTMENT', value: plan.schedule.firstAppointment, balanced_score_milli: milli };
    case 'LOWEST_COST': {
      const mid = c.provisional_totals.incl_midpoint_minor;
      return { metric: 'LOWEST_INCL_MIDPOINT', value: mid === null ? '' : money(mid, c.provisional_totals.currency), balanced_score_milli: milli };
    }
    case 'ACCREDITATION':
      return { metric: 'ACCREDITATION', value: String(m.accreditations), balanced_score_milli: milli };
    case 'PATIENT_CHOICE':
      return { metric: 'PATIENT_CHOICE', value: m.id, balanced_score_milli: milli };
    default:
      return { metric: 'BALANCED_SCORE', value: scoreText, balanced_score_milli: milli };
  }
}

/** The records an item rests on: its own sources plus the price records of its (rank-1) pick. */
function recordsOf(item: OptionSetsOptionSet['items'][number], cost: OptionCost, index: number): string[] {
  const costed = cost.items[index];
  return [...item.source_record_ids, ...(costed !== undefined && costed.item_id === item.item_id ? costed.price_record_ids : [])];
}

/** README §6.4 order for mandatory codes; the rest in Common.v1 order. */
const MANDATORY_ORDER: readonly AssumptionCode[] = [
  'PROTOCOL_DURATIONS', 'PLANNING_BUFFER_NOT_MEDICAL_ADVICE', 'WINDOW_DATES_TBD', 'RETURN_UNSCHEDULED', 'FARES_NOT_HELD', 'FARES_FROM_HISTORY',
  'HOSPITAL_PRICE_INDICATIVE', 'HOSPITAL_PRICE_UNKNOWN', 'VISA_ROUTE', 'VISA_FEE_UNKNOWN', 'VISA_ATTENDANT_LIMIT', 'WAVE4_BOOK_OWN_FLIGHTS',
  'CARE_TO_BE_CONFIRMED', 'STALE_DATA_PRESENT', 'PACKAGE_TIER',
];

function assumptionCodes(p: {
  request: PlanRequest;
  cs: CandidateSet;
  ctx: PlanContext;
  finals: { built: BuiltOption; cost: OptionCost; plan: HospitalPlan; run: RuleRun }[];
  expectedHub: string;
  preferredHub: string | null;
  stale: Set<string>;
}): OptionSets['assumption_codes'] {
  const { request, ctx, finals } = p;
  const mandatory = new Set<AssumptionCode>();
  const options = finals.map((f) => f.built.option);
  const items = options.flatMap((o) => o.items);
  const fares = [ctx.flights.outbound, ctx.flights.inbound];
  if (options.some((o) => o.duration_source === 'PROTOCOL')) mandatory.add('PROTOCOL_DURATIONS');
  if (options.some((o) => o.duration_source === 'PLANNING_BUFFER')) mandatory.add('PLANNING_BUFFER_NOT_MEDICAL_ADVICE');
  if (request.timing.mode === 'WINDOW') mandatory.add('WINDOW_DATES_TBD');
  mandatory.add('RETURN_UNSCHEDULED');
  if (fares.some((f) => f.source === 'FARE_API')) mandatory.add('FARES_NOT_HELD');
  if (fares.some((f) => f.source === 'HISTORY')) mandatory.add('FARES_FROM_HISTORY');
  for (const f of finals) for (const code of f.cost.cost_assumptions) if (code !== 'FX_CONVERTED') mandatory.add(code);
  if (ctx.visa.rule !== null) mandatory.add('VISA_ROUTE');
  if (finals.some((f) => f.run.assumptions.includes('VISA_ATTENDANT_LIMIT'))) mandatory.add('VISA_ATTENDANT_LIMIT');
  if (ctx.flights.payTo === 'USER_ARRANGED') mandatory.add('WAVE4_BOOK_OWN_FLIGHTS');
  if (items.some((i) => i.type === 'CARE_SERVICE')) mandatory.add('CARE_TO_BE_CONFIRMED');
  if (finals.some((f) => f.built.option.items.some((i, j) => recordsOf(i, f.cost, j).some((id) => p.stale.has(id))))) mandatory.add('STALE_DATA_PRESENT');
  // PACKAGE_TIER is mandatory when no package was chosen (C-05, provisional; evals E42 reading of Q4).
  if (request.preferences?.package === undefined) mandatory.add('PACKAGE_TIER');

  const allowed = new Set<AssumptionCode>(mandatory);
  const visaFees = items.filter((i) => i.type === 'VISA').flatMap((i) => i.source_record_ids).map((id) => p.cs.visa_fees.find((f) => f.id === id)).filter((f) => f !== undefined);
  if (ctx.flights.inbound.fare_type === 'FLEXIBLE') allowed.add('FLEXIBLE_RETURN_FARE');
  if (visaFees.length > 0 && visaFees.every((f) => f.fee_minor === 0) && !finals.some((f) => f.cost.cost_assumptions.includes('VISA_FEE_UNKNOWN'))) allowed.add('VISA_FEE_GRATIS_AIR');
  if (ctx.travellers > 1) allowed.add('ROOM_SHARED_BY_TRAVELLERS');
  if (ctx.visa.attendantsPlanned > 0 && finals.some((f) => f.plan.hospital?.services.includes('ATTENDANT_STAY'))) allowed.add('ATTENDANT_STAYS_WITH_PATIENT');
  if (!finals.some((f) => f.built.interpreterNeeded)) allowed.add('NO_INTERPRETER_NEEDED');
  allowed.add('PACKAGE_TIER');
  if (request.budget === undefined) allowed.add('BUDGET_NOT_GIVEN');
  if (p.preferredHub !== null && p.preferredHub !== p.expectedHub) allowed.add('HUB_FROM_COUNTRY_CONFIG');
  if (finals.some((f) => f.cost.cost_assumptions.includes('FX_CONVERTED'))) allowed.add('FX_CONVERTED');
  const mandatoryList = inOrder(MANDATORY_ORDER, mandatory);
  return { mandatory: mandatoryList, allowed: [...mandatoryList, ...inOrder(ASSUMPTION_CODES, [...allowed].filter((c) => !mandatory.has(c)))] };
}

/** Every placeholder the model may use (validator V4), in the order of OptionSets.E01. */
function placeholders(os: OptionSets, built: readonly BuiltOption[], cs: CandidateSet): string[] {
  const out = new Set<string>();
  if (os.visa.visa_rule_id !== null && os.visa.route !== 'NONE_REQUIRED') out.add('{{visa_lead}}');
  for (const c of ['travellers', 'attendants', 'rooms']) out.add(`{{count:${c}}}`);
  for (const b of built) {
    const o = b.option;
    const hospital = o.hospital_id === null ? undefined : cs.hospitals.find((h) => h.id === o.hospital_id);
    if (hospital !== undefined) {
      out.add(`{{hospital:${hospital.id}}}`);
      if (verifiedAccreditations(hospital, os.as_of) > 0) out.add(`{{accreditation:${hospital.id}}}`);
    }
    for (const s of o.slots) {
      if (s.slot === 'HOSPITAL') continue;
      for (const id of b.slotCandidates[s.slot] ?? []) {
        out.add(`{{provider:${id}}}`);
        const stay = s.slot === 'STAY_PRE' || s.slot === 'STAY_RECOVERY' ? cs.stays.find((x) => x.id === id) : undefined;
        if (stay !== undefined && hospital !== undefined && stay.distances.some((d) => d.hospital_id === hospital.id)) out.add(`{{distance:${id}:${hospital.id}}}`);
      }
    }
    for (const i of o.items) {
      if (i.type !== 'HOSPITAL_CONSULT' && i.type !== 'FOLLOWUP_VISIT' && i.type !== 'TELECONSULT') out.add(`{{cost:${i.item_id}}}`);
      if (i.dates.start !== null) out.add(`{{date:${i.item_id}}}`);
      if (i.quantities.nights_low !== undefined) out.add(`{{nights:${i.item_id}}}`);
      if (i.type === 'FLIGHT') out.add(`{{flight_route:${i.item_id}}}`);
    }
    for (const m of o.milestones) out.add(`{{date:${m.milestone_id}}}`);
    for (const t of ['excl_hospital', 'incl_hospital', 'hospital_direct']) out.add(`{{total:${o.option_set_id}:${t}}}`);
  }
  return [...out];
}

