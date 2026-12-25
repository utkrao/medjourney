// Regenerate one slot: the re-rank (contracts v1.5.1 README §7.5; API P7; T-047). Pure: no clock, no I/O, no model.
//
// rerankSlot works on the slot's whole eligible pool for the option (the generator's own pool and filters: the hub,
// D10 for the travellers' mobility, a rate card; interpreters speak a traveller language), never only on the slot's
// old top 3:
// 1. Refusals first: HOSPITAL is never regenerated (NOT_REGENERABLE); a slot the option doesn't plan (NOT_IN_OPTION);
//    a locked item in the slot (SLOT_LOCKED); a constraint that doesn't apply to the slot (CONSTRAINT_NOT_APPLICABLE).
// 2. Effective constraints = the request's plus what the change type implies: CHEAPER adds LOWER_COST, ACCESSIBILITY
//    adds ACCESSIBLE (stays, cabs). DIFFERENT_PROVIDER adds none.
// 3. The current pick is always left out (a regenerate changes the item). LOWER_COST keeps only candidates strictly
//    cheaper than the current pick (rate midpoint; for cabs on the option's own quantities); with no current pick, or
//    one outside the pool, it only orders. The other constraints filter (table in README §7.5).
// 4. Order: the generator's rankers on the filtered pool. Stays: distance to the option's hospital, then price; price
//    first for the LOWEST_COST option and whenever LOWER_COST applies. Cabs, interpreters, care: price. Ties: record ID.
//    Top 3.
// 5. Reason codes are recomputed for the new top 3 from the records, as the generator computes them (LOWEST_RANGE =
//    strictly cheapest of the new top 3). PATIENT_PREFERENCE also counts a stay constraint of this change the stay
//    meets. ONLY_VERIFIED_OPTION is never given: the current pick is verified and left out, so a single remaining
//    candidate is not "the only verified choice".
// 6. Nothing fits: a need (ACCESSIBLE, WHEELCHAIR_VEHICLE) that no candidate of the pool meets, the current pick
//    included, is NEED_UNMET: the item keeps its pick and is flagged NEEDS_COORDINATOR (stays: notice
//    MISSING_DATA_NO_ACCESSIBLE_STAY). Otherwise NO_ALTERNATIVE: nothing changes.

import type { CandidateSet, CandidateSetStay } from '../contracts/types/candidate-set.ts';
import type { ItemFlag, NoticeCode, OptionId, ReasonCode, RecordId, Slot } from '../contracts/types/common.ts';
import type { OptionSets, OptionSetsOptionSet } from '../contracts/types/option-sets.ts';
import { eligibleStays, rankCabs, rankInterpreters, rankPhysio, rankStays, stayKm, type Mobility, type Ranked, type StayCandidate, type StayPreference } from './candidates.ts';
import { DEFAULT_PLANNER_CONFIG, type PlannerConfig } from './config.ts';

/** The regenerate constraints (API P7 `constraints`; chat-tools `request_plan_change`; EvalScenario `constraints`), in enum order. */
export const REGENERATE_CONSTRAINTS = ['LOWER_COST', 'KITCHEN', 'ACCESSIBLE', 'NEAR_HOSPITAL', 'VEGETARIAN_FRIENDLY', 'HALAL_FRIENDLY', 'WHEELCHAIR_VEHICLE'] as const;
export type RegenerateConstraint = (typeof REGENERATE_CONSTRAINTS)[number];
/** The change types P7 takes (CHEAPER, DIFFERENT_PROVIDER, ACCESSIBILITY); the others open a form (P5) or change nothing. */
export type RegenerateChangeType = 'CHEAPER' | 'DIFFERENT_PROVIDER' | 'ACCESSIBILITY';
/** Slots with a re-rank pool. CARE_NURSING and EQUIPMENT have none: the generator plans no such item. */
export const RERANKABLE_SLOTS: readonly Slot[] = Object.freeze(['STAY_PRE', 'STAY_RECOVERY', 'TRANSFER', 'INTERPRETER', 'CARE_PHYSIO']);
/** Constraints that are needs, not preferences: when nothing meets one, a person must (NEEDS_COORDINATOR). */
export const NEED_CONSTRAINTS: ReadonlySet<RegenerateConstraint> = new Set(['ACCESSIBLE', 'WHEELCHAIR_VEHICLE']);

type SlotKind = 'STAY' | 'CAB' | 'INTERPRETER' | 'PHYSIO';
const KIND: Partial<Record<Slot, SlotKind>> = { STAY_PRE: 'STAY', STAY_RECOVERY: 'STAY', TRANSFER: 'CAB', INTERPRETER: 'INTERPRETER', CARE_PHYSIO: 'PHYSIO' };

/** Which constraints apply to which kind of slot (README §7.5 table). */
export const APPLICABLE: Readonly<Record<SlotKind, ReadonlySet<RegenerateConstraint>>> = Object.freeze({
  STAY: new Set<RegenerateConstraint>(['LOWER_COST', 'KITCHEN', 'ACCESSIBLE', 'NEAR_HOSPITAL', 'VEGETARIAN_FRIENDLY', 'HALAL_FRIENDLY']),
  CAB: new Set<RegenerateConstraint>(['LOWER_COST', 'ACCESSIBLE', 'WHEELCHAIR_VEHICLE']),
  INTERPRETER: new Set<RegenerateConstraint>(['LOWER_COST']),
  PHYSIO: new Set<RegenerateConstraint>(['LOWER_COST']),
});

export type RerankInput = {
  candidateSet: CandidateSet;
  /** The base version's option sets (hub, travellers' mobility and languages, the option's hospital, label, slots, items). */
  optionSets: OptionSets;
  optionSetId: OptionId;
  slot: Slot;
  changeType: RegenerateChangeType;
  constraints: readonly RegenerateConstraint[];
  /** The slot item's provider in the base version (null when the slot had no candidate). */
  currentPick: RecordId | null;
  /** Any item of the slot locked in the base version. */
  locked: boolean;
  /** The request's stay preferences (`preferences.stay`). */
  stayPreferences?: readonly StayPreference[];
  config?: PlannerConfig;
};

export type RerankCandidate = { candidate_id: RecordId; rank: number; eligible_reason_codes: ReasonCode[] };

export type RerankResult =
  | { outcome: 'RANKED'; slot: Slot; constraints: RegenerateConstraint[]; candidates: RerankCandidate[] }
  | { outcome: 'NO_ALTERNATIVE'; slot: Slot; constraints: RegenerateConstraint[] }
  | { outcome: 'NEED_UNMET'; slot: Slot; constraints: RegenerateConstraint[]; item_flag: Extract<ItemFlag, 'NEEDS_COORDINATOR'>; notice: Extract<NoticeCode, 'MISSING_DATA_NO_ACCESSIBLE_STAY'> | null }
  | { outcome: 'REFUSED'; slot: Slot; constraints: RegenerateConstraint[]; reason: 'NOT_REGENERABLE' | 'NOT_IN_OPTION' | 'SLOT_LOCKED' | 'CONSTRAINT_NOT_APPLICABLE' };

/** Effective constraints: the request's plus the change type's (README §7.5), unique, in enum order. */
export function effectiveConstraints(changeType: RegenerateChangeType, constraints: readonly RegenerateConstraint[]): RegenerateConstraint[] {
  const set = new Set(constraints);
  if (changeType === 'CHEAPER') set.add('LOWER_COST');
  if (changeType === 'ACCESSIBILITY') set.add('ACCESSIBLE');
  return REGENERATE_CONSTRAINTS.filter((c) => set.has(c));
}

type Entry = { id: RecordId; mid2: number; stay?: StayCandidate; wheelchair?: boolean };

/** Does a pool entry meet one constraint? (LOWER_COST is applied separately, against the current pick.) */
function meets(e: Entry, c: RegenerateConstraint, hospitalId: string | null, nearKm: number): boolean {
  const s: CandidateSetStay | undefined = e.stay?.stay;
  switch (c) {
    case 'LOWER_COST':
      return true;
    case 'KITCHEN':
      return s?.features.kitchen === true;
    case 'ACCESSIBLE':
      return s !== undefined ? s.accessibility.step_free && s.accessibility.accessible_room : e.wheelchair === true;
    case 'NEAR_HOSPITAL': {
      const km = s === undefined ? null : stayKm(s, hospitalId);
      return km !== null && km <= nearKm;
    }
    case 'VEGETARIAN_FRIENDLY':
      return s?.features.vegetarian_friendly === true;
    case 'HALAL_FRIENDLY':
      return s?.features.halal_friendly === true;
    case 'WHEELCHAIR_VEHICLE':
      return e.wheelchair === true;
  }
}

/** The slot's re-ranked top 3 under a regenerate request, or why there is none (contracts v1.5.1 §7.5). */
export function rerankSlot(input: RerankInput): RerankResult {
  const { candidateSet: cs, optionSets: os, slot } = input;
  const config = input.config ?? DEFAULT_PLANNER_CONFIG;
  const constraints = effectiveConstraints(input.changeType, input.constraints);
  const refuse = (reason: Extract<RerankResult, { outcome: 'REFUSED' }>['reason']): RerankResult => ({ outcome: 'REFUSED', slot, constraints, reason });

  if (slot === 'HOSPITAL') return refuse('NOT_REGENERABLE');
  const option = os.option_sets.find((o) => o.option_set_id === input.optionSetId) as OptionSetsOptionSet | undefined;
  const slotRecord = option?.slots.find((s) => s.slot === slot);
  const kind = KIND[slot];
  if (option === undefined || slotRecord === undefined || slotRecord.state === 'NOT_NEEDED' || kind === undefined) return refuse('NOT_IN_OPTION');
  if (input.locked) return refuse('SLOT_LOCKED');
  if (constraints.some((c) => !APPLICABLE[kind].has(c))) return refuse('CONSTRAINT_NOT_APPLICABLE');

  const hub = os.hub;
  if (hub === null) return refuse('NOT_IN_OPTION');
  const mobility = os.travellers.mobility as readonly Mobility[];
  const languages = os.travellers.languages;
  const currency = config.plan_currency;
  const hospitalId = option.hospital_id;
  const nearKm = config.near_hospital_km;
  const lowerCost = constraints.includes('LOWER_COST');

  // The pool, priced as the generator prices it (cabs on the option's own quantities).
  const pool: Entry[] = [];
  if (kind === 'STAY') {
    for (const s of eligibleStays(cs, hub, mobility, currency)) pool.push({ id: s.stay.id, mid2: s.mid2, stay: s });
  } else if (kind === 'CAB') {
    const q = option.items.find((i) => i.slot === 'TRANSFER')?.quantities ?? {};
    const airportTrips = q.airport_trips ?? 2;
    const days = { low: q.daily_days_low ?? 0, high: q.daily_days_high ?? 0 };
    for (const cab of cs.transfer_operators) {
      const [r] = rankCabs({ cs: { ...cs, transfer_operators: [cab] }, hub, mobility, airportTrips, days, planCurrency: currency });
      if (r !== undefined) pool.push({ id: cab.id, mid2: r.mid2, wheelchair: cab.wheelchair_vehicle });
    }
  } else if (kind === 'INTERPRETER') {
    for (const p of cs.interpreters) {
      const [r] = rankInterpreters({ ...cs, interpreters: [p] }, hub, languages, currency);
      if (r !== undefined) pool.push({ id: p.id, mid2: r.mid2 });
    }
  } else {
    for (const p of cs.care_providers) {
      const [r] = rankPhysio({ ...cs, care_providers: [p] }, hub, currency);
      if (r !== undefined) pool.push({ id: p.id, mid2: r.mid2 });
    }
  }

  const current = input.currentPick === null ? undefined : pool.find((e) => e.id === input.currentPick);
  const filtered = pool.filter(
    (e) =>
      e.id !== input.currentPick &&
      (!lowerCost || current === undefined || e.mid2 < current.mid2) &&
      constraints.every((c) => meets(e, c, hospitalId, nearKm)),
  );

  if (filtered.length === 0) {
    const needs = constraints.filter((c) => NEED_CONSTRAINTS.has(c));
    const needMet = needs.length === 0 || pool.some((e) => needs.every((c) => meets(e, c, hospitalId, nearKm)));
    if (!needMet) return { outcome: 'NEED_UNMET', slot, constraints, item_flag: 'NEEDS_COORDINATOR', notice: kind === 'STAY' ? 'MISSING_DATA_NO_ACCESSIBLE_STAY' : null };
    return { outcome: 'NO_ALTERNATIVE', slot, constraints };
  }

  // The generator's rankers on the filtered pool: same order, same reason codes.
  const ids = new Set(filtered.map((e) => e.id));
  let ranked: Ranked<{ id: string }>[];
  if (kind === 'STAY') {
    const stayConstraints = constraints.filter((c): c is StayPreference & RegenerateConstraint => c !== 'LOWER_COST' && c !== 'WHEELCHAIR_VEHICLE');
    const prefs = [...new Set<StayPreference>([...(input.stayPreferences ?? []), ...stayConstraints])];
    ranked = rankStays({
      stays: filtered.map((e) => e.stay as StayCandidate),
      hospitalId,
      byPrice: lowerCost || option.label_code === 'LOWEST_COST',
      travellerLanguages: languages,
      stayPreferences: prefs,
      nearKm,
    });
  } else if (kind === 'CAB') {
    const q = option.items.find((i) => i.slot === 'TRANSFER')?.quantities ?? {};
    ranked = rankCabs({ cs: { ...cs, transfer_operators: cs.transfer_operators.filter((c) => ids.has(c.id)) }, hub, mobility, airportTrips: q.airport_trips ?? 2, days: { low: q.daily_days_low ?? 0, high: q.daily_days_high ?? 0 }, planCurrency: currency });
  } else if (kind === 'INTERPRETER') {
    ranked = rankInterpreters({ ...cs, interpreters: cs.interpreters.filter((p) => ids.has(p.id)) }, hub, languages, currency);
  } else {
    ranked = rankPhysio({ ...cs, care_providers: cs.care_providers.filter((p) => ids.has(p.id)) }, hub, currency);
  }
  const candidates = ranked.map((r, i) => ({ candidate_id: r.record.id, rank: i + 1, eligible_reason_codes: r.reasons.filter((c) => c !== 'ONLY_VERIFIED_OPTION') }));
  return { outcome: 'RANKED', slot, constraints, candidates };
}
