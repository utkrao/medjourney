// Cost engine and confidence labeller (WP-04): Engine Spec v1 §7 as refined by contracts
// v1.3 README §6.3 and §8 deviations 10-13 and 27 (cost-1.2.0).
//
// costOption prices one option: the generator's items and quantities (OptionSets), the
// model's slot picks, and the candidate set's records. Pure: no clock (computed_at is an
// input), no I/O, integer minor units only (ADR-007).
//
// - Item ranges: low pairs with low, high with high. Each item converts to the plan
//   currency (outward, with its FX rate ID) and rounds outward to 10 units of it.
// - Contingency (deviation 11) = contingency_pct of the rounded included lines except the
//   hospital (paid directly) and the package fee; floor/ceil, then rounded outward.
// - excl_hospital = included MEDJOURNEY and OFFICIAL_PORTAL lines + contingency;
//   pay_to_hospital_direct = the hospital line; incl = excl + hospital. Both null when the
//   hospital price is UNKNOWN.
// - Excluded from every total and from the contingency base, listed in excluded_item_ids:
//   an UNKNOWN hospital price (G-6: never estimated; "Awaiting quote"), which includes a
//   package that is not ACTIVE or whose valid_until is before the candidate set's as_of
//   (C-28, review A-2: never priced, even if retrieval let it through); a missing visa fee
//   (C-06 C1); user-arranged (Wave-4) flights, summed in user_arranged (C-06 C2); and a
//   slot with no candidate (NONE_AVAILABLE, e.g. E15), which has no price to show.
// - Confidence roll-up (deviation 12): the weakest non-excluded item, contingency left out.
//   Items priced from a planning buffer are capped at PLATFORM_ESTIMATE (README §6.2).
// - margin_minor is always null (C-12). valid_until, inclusions and exclusions travel with
//   every cost (G-6). Local display: each total converted with the FX rate and rounded
//   outward to 100 units of the display currency (README Q11).

import type { CandidateSet, CandidateSetFlightEstimate, CandidateSetRateCard, CandidateSetVisaFee } from '../contracts/types/candidate-set.ts';
import {
  CONFIDENCES,
  type AssumptionCode,
  type Confidence,
  type Currency,
  type IsoDate,
  type IsoDateTime,
  type ItemId,
  type ItemKey,
  type ItemType,
  type LowHighMinor,
  type OptionId,
  type PayTo,
  type RecordId,
  type RecordStatus,
  type Slot,
} from '../contracts/types/common.ts';
import type { OptionSetsItem, OptionSetsOptionSet } from '../contracts/types/option-sets.ts';
import type { RenderedPlanCost, RenderedPlanTotals } from '../contracts/types/rendered-plan.ts';
import { addDays, compareIsoDates, isIsoDateTime, minIsoDate } from '../dates/dates.ts';
import {
  convertMinor,
  convertRangeOutward,
  exponentOf,
  percentOfRangeOutward,
  roundRangeOutward,
  sumRanges,
  type FxRate,
  type MoneyRange,
} from '../money/money.ts';
import { countRange, moneyRange, noun, titleCase, visaBasis } from './format.ts';

export const COST_ENGINE_VERSION = 'cost-1.2.0';

export type CostConfig = {
  /** planner_config contingency_pct (README §6.2): 10. */
  contingency_pct: number;
  /** Items round outward to this many whole units of the plan currency (README §6.3): 10. */
  item_rounding_major_units: number;
  /** Local display rounds outward to this many whole units of the display currency (README Q11): 100. */
  local_rounding_major_units: number;
};

export const DEFAULT_COST_CONFIG: Readonly<CostConfig> = Object.freeze({
  contingency_pct: 10,
  item_rounding_major_units: 10,
  local_rounding_major_units: 100,
});

export type CostInput = {
  /** The generator's option: items with quantities, slots with ranked candidates. */
  option: OptionSetsOptionSet;
  /** The model's pick per slot (PlanComposition selections). A slot left out uses its rank-1 candidate (the evals' reference composition). */
  selections?: Partial<Record<Slot, RecordId>>;
  candidateSet: CandidateSet;
  /** "USD" in every fixture. */
  planCurrency: Currency;
  /** The residence country's currency for the local display, or null for none. */
  displayCurrency: Currency | null;
  /** totals.computed_at: the caller's clock, never read here. */
  computedAt: IsoDateTime;
  config?: CostConfig;
};

export type ExclusionReason = 'HOSPITAL_PRICE_UNKNOWN' | 'VISA_FEE_UNKNOWN' | 'USER_ARRANGED' | 'NO_CANDIDATE';

export type CostedItem = {
  item_id: ItemId;
  item_key: ItemKey;
  type: ItemType;
  pay_to: PayTo;
  /** The provider the price comes from: the slot pick for SLOT_SELECTION items. */
  provider_ref: RecordId | null;
  /** The records the price is computed from (rate cards, fare, fee rows, package). */
  price_record_ids: RecordId[];
  /** RenderedPlan.v1 item cost; null when there is no price (UNKNOWN) or the cost sits in another line (consult, follow-ups). */
  cost: RenderedPlanCost | null;
  /** The item's confidence chip: the cost's, UNKNOWN when there is no price, null when the item carries no price line of its own. */
  confidence: Confidence | null;
  excluded: ExclusionReason | null;
};

export type OptionCost = {
  option_id: OptionId;
  items: CostedItem[];
  /** RenderedPlan.v1 option totals. */
  totals: RenderedPlanTotals;
  /** OptionSets.v1 provisional_totals, for the generator's LOWEST_COST and BALANCED choices. */
  provisional_totals: OptionSetsOptionSet['provisional_totals'];
  /** Who is paid what, from the rounded included lines (USER_ARRANGED from the excluded flights). MEDJOURNEY + OFFICIAL_PORTAL = excl_hospital. */
  pay_to_split: { MEDJOURNEY: LowHighMinor; OFFICIAL_PORTAL: LowHighMinor; HOSPITAL_DIRECT: LowHighMinor | null; USER_ARRANGED: LowHighMinor | null };
  /** The contingency base (rounded included lines except hospital and package fee). */
  contingency_base: LowHighMinor;
  /** Assumption codes whose trigger is a cost fact: HOSPITAL_PRICE_INDICATIVE or HOSPITAL_PRICE_UNKNOWN, VISA_FEE_UNKNOWN (C1), FX_CONVERTED. The generator owns the full list (README §6.4). */
  cost_assumptions: AssumptionCode[];
};

export class CostInputError extends Error {
  override name = 'CostInputError';
}

// ---------------------------------------------------------------------------------
// Helpers

/** The weaker of two confidences (CONFIDENCES runs from strongest to weakest). */
export function weakerConfidence(a: Confidence, b: Confidence): Confidence {
  return CONFIDENCES.indexOf(a) >= CONFIDENCES.indexOf(b) ? a : b;
}

/** The weakest of a list; UNKNOWN for an empty list. */
export function weakestConfidence(list: readonly Confidence[]): Confidence {
  return list.length === 0 ? 'UNKNOWN' : list.reduce(weakerConfidence);
}

/** The FX rate between two currencies, in either direction, or undefined. */
export function findFxRate(rates: readonly FxRate[], a: Currency, b: Currency): FxRate | undefined {
  return rates.find((r) => (r.base === a && r.quote === b) || (r.base === b && r.quote === a));
}

/** The UTC date on which a fare expires: fetched_at + ttl_seconds (RenderedPlan cost.valid_until). */
export function fareValidUntil(fetchedAt: IsoDateTime, ttlSeconds: number): IsoDate {
  const m = /^(\d{4}-\d{2}-\d{2})[Tt](\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:[Zz]|([+-])(\d{2}):(\d{2}))$/.exec(fetchedAt);
  if (m === null || !isIsoDateTime(fetchedAt)) throw new CostInputError(`fare fetched_at is not an RFC 3339 date-time: ${JSON.stringify(fetchedAt)}`);
  if (!Number.isSafeInteger(ttlSeconds) || ttlSeconds < 0) throw new CostInputError(`fare ttl_seconds must be a non-negative integer, got ${ttlSeconds}`);
  const offset = m[5] === undefined ? 0 : (m[5] === '-' ? -1 : 1) * (Number(m[6]) * 3600 + Number(m[7]) * 60);
  const seconds = Number(m[2]) * 3600 + Number(m[3]) * 60 + Number(m[4]) - offset + ttlSeconds;
  return addDays(m[1] as string, Math.floor(seconds / 86400));
}

function times(quantity: number, minor: number, what: string): number {
  const product = quantity * minor;
  if (!Number.isSafeInteger(product)) throw new CostInputError(`${what}: ${quantity} x ${minor} is not a safe integer of minor units`);
  return product;
}

function earliest(dates: readonly (IsoDate | null)[]): IsoDate | null {
  const known = dates.filter((d): d is IsoDate => d !== null);
  return known.length === 0 ? null : minIsoDate(known[0] as IsoDate, ...known.slice(1));
}

/** A price component in its source currency. */
type Part = { low: number; high: number; currency: Currency };

/** A priced item before rounding. */
type Priced = {
  raw: { low: number; high: number };
  fxRateId: RecordId | null;
  confidence: Confidence;
  basis: string;
  sourceRef: string;
  validUntil: IsoDate | null;
  inclusions: string[];
  exclusions: string[];
  provider: RecordId | null;
  records: RecordId[];
};

const BUFFER_PRICED_TYPES: readonly ItemType[] = ['ACCOMMODATION', 'TRANSFER', 'INTERPRETER', 'CARE_SERVICE'];
const UNPRICED_TYPES: readonly ItemType[] = ['HOSPITAL_CONSULT', 'FOLLOWUP_VISIT', 'TELECONSULT'];
const CARE_SERVICES: Readonly<Partial<Record<ItemKey, CandidateSetRateCard['service']>>> = {
  care_physio: 'PHYSIO_HOME_SESSION',
  care_nursing: 'NURSING_VISIT',
};
const STAY_SERVICES: readonly CandidateSetRateCard['service'][] = ['ROOM_DOUBLE_NIGHT', 'ROOM_ACCESSIBLE_NIGHT', 'ROOM_SINGLE_NIGHT'];
/** G-6: the only confidences a hospital price may carry. */
const HOSPITAL_PRICE_CONFIDENCES: readonly Confidence[] = ['PROVIDER_QUOTED', 'PROVIDER_INDICATIVE'];

// ---------------------------------------------------------------------------------
// costOption

/** Prices one option. Throws CostInputError when an input the formula needs is missing. */
export function costOption(input: CostInput): OptionCost {
  const config = input.config ?? DEFAULT_COST_CONFIG;
  const { option, candidateSet: cs, planCurrency } = input;
  exponentOf(planCurrency);
  for (const [k, v] of Object.entries(config)) {
    if (!Number.isSafeInteger(v) || v < (k === 'contingency_pct' ? 0 : 1)) throw new CostInputError(`config ${k} must be a ${k === 'contingency_pct' ? 'non-negative' : 'positive'} integer, got ${v}`);
  }
  if (!isIsoDateTime(input.computedAt)) throw new CostInputError(`computedAt must be an RFC 3339 date-time, got ${JSON.stringify(input.computedAt)}`);
  const fxRates: readonly FxRate[] = cs.fx_rates;
  const capped = option.duration_source === 'PLANNING_BUFFER';
  const byAir = option.items.some((i) => i.type === 'FLIGHT');

  const quantity = (item: OptionSetsItem, key: keyof OptionSetsItem['quantities']): number => {
    const q = item.quantities[key];
    if (q === undefined || !Number.isSafeInteger(q) || q < 0) throw new CostInputError(`${item.item_id}: quantity ${key} is missing or not a non-negative integer (T02-m8)`);
    return q;
  };
  /** The first record of `list` among the item's source records (the generator's choice), optionally filtered. */
  const record = <T extends { id: string }>(list: readonly T[], item: OptionSetsItem, pick?: (r: T) => boolean): T | undefined => {
    const ids = new Set(item.source_record_ids);
    return list.find((r) => ids.has(r.id) && (pick === undefined || pick(r)));
  };
  const rateCard = (partnerCards: readonly RecordId[], services: readonly CandidateSetRateCard['service'][], what: string): CandidateSetRateCard => {
    for (const service of services) {
      const found = cs.rate_cards.find((r) => partnerCards.includes(r.id) && r.service === service);
      if (found !== undefined) return found;
    }
    throw new CostInputError(`${what}: no ${services.join(' or ')} rate card in the candidate set`);
  };

  /** Converts components to the plan currency (low floor, high ceil) and adds them. */
  const inPlanCurrency = (itemId: ItemId, parts: readonly Part[]): { low: number; high: number; fxRateId: RecordId | null } => {
    let low = 0;
    let high = 0;
    const used = new Set<RecordId>();
    for (const p of parts) {
      if (p.currency === planCurrency) {
        low += p.low;
        high += p.high;
        continue;
      }
      const fx = findFxRate(fxRates, p.currency, planCurrency);
      if (fx === undefined) throw new CostInputError(`${itemId}: no FX rate between ${p.currency} and ${planCurrency}`);
      used.add(fx.id);
      low += convertMinor(p.low, p.currency, planCurrency, fx, 'floor');
      high += convertMinor(p.high, p.currency, planCurrency, fx, 'ceil');
    }
    if (used.size > 1) throw new CostInputError(`${itemId}: one item cost can carry one FX rate ID, got ${[...used].join(', ')}`);
    return { low, high, fxRateId: used.size === 1 ? ([...used][0] as RecordId) : null };
  };

  /** The provider of a slot item: a fixed provider_ref, else the pick (must be listed), else rank 1. null when the slot has no candidate. */
  const provider = (item: OptionSetsItem): RecordId | null => {
    if (item.provider_ref !== null) return item.provider_ref;
    const slot = option.slots.find((s) => s.slot === item.slot);
    if (slot === undefined) throw new CostInputError(`${item.item_id}: no provider_ref and no slot ${String(item.slot)} in the option`);
    const pick = item.slot === null ? undefined : input.selections?.[item.slot];
    if (pick !== undefined) {
      if (!slot.candidates.some((c) => c.candidate_id === pick)) throw new CostInputError(`${item.item_id}: pick ${pick} is not a listed candidate of ${slot.slot}`);
      return pick;
    }
    if (slot.state !== 'OPEN') return null;
    return slot.candidates.find((c) => c.rank === 1)?.candidate_id ?? null;
  };

  const priceItem = (item: OptionSetsItem): Priced | ExclusionReason => {
    switch (item.type) {
      case 'HOSPITAL_TREATMENT': {
        const pkg = item.provider_ref === null ? undefined : record(cs.hospital_packages, item, (p) => p.hospital_id === item.provider_ref);
        if (pkg === undefined) return 'HOSPITAL_PRICE_UNKNOWN';
        // C-28 (review A-2): an expired or non-ACTIVE package is never priced, even if retrieval let it through.
        if (pkg.status !== 'ACTIVE' || (pkg.valid_until !== null && compareIsoDates(pkg.valid_until, cs.as_of) < 0)) return 'HOSPITAL_PRICE_UNKNOWN';
        // G-6: a hospital price is the hospital's own statement; any other confidence is an estimate (the schema allows PROVIDER_INDICATIVE only).
        if (!HOSPITAL_PRICE_CONFIDENCES.includes(pkg.confidence)) throw new CostInputError(`${item.item_id}: package ${pkg.id} has confidence ${pkg.confidence}; a hospital price is PROVIDER_QUOTED or PROVIDER_INDICATIVE only (G-6)`);
        const sum = inPlanCurrency(item.item_id, [{ low: pkg.low_minor, high: pkg.high_minor, currency: pkg.currency }]);
        return {
          raw: sum, fxRateId: sum.fxRateId, confidence: pkg.confidence,
          basis: `Hospital package ${pkg.option_code}, supplied by the hospital`,
          sourceRef: pkg.id, validUntil: pkg.valid_until, inclusions: [...pkg.inclusions], exclusions: [...pkg.exclusions],
          provider: item.provider_ref, records: [pkg.id],
        };
      }
      case 'FLIGHT': {
        const fare: CandidateSetFlightEstimate | undefined = record(cs.flight_estimates, item);
        if (fare === undefined) throw new CostInputError(`${item.item_id}: no flight estimate among its source records`);
        const booking = record(cs.rate_cards, item, (r) => r.service === 'FLIGHT_BOOKING_FEE');
        const travellers = quantity(item, 'travellers');
        const fareWord = fare.fare_type === 'FLEXIBLE' ? 'flexible fare' : 'fare';
        const farePart = `${travellers} ${noun(travellers, 'traveller')} x ${fareWord} ${moneyRange(fare.low_minor, fare.high_minor, fare.currency)}`;
        const parts: Part[] = [{ low: times(travellers, fare.low_minor, item.item_id), high: times(travellers, fare.high_minor, item.item_id), currency: fare.currency }];
        let basis: string;
        if (item.pay_to === 'USER_ARRANGED') {
          if (booking !== undefined) throw new CostInputError(`${item.item_id}: a user-arranged flight carries no booking fee (C-06 C2)`);
          basis = `${farePart} (you book; not in totals)`;
        } else if (booking !== undefined) {
          const tickets = quantity(item, 'tickets');
          parts.push({ low: times(tickets, booking.low_minor, item.item_id), high: times(tickets, booking.high_minor, item.item_id), currency: booking.currency });
          basis = `${farePart} + ${tickets} ${noun(tickets, 'ticket')} x booking fee ${moneyRange(booking.low_minor, booking.high_minor, booking.currency)}`;
        } else {
          basis = farePart;
        }
        const sum = inPlanCurrency(item.item_id, parts);
        return {
          raw: sum, fxRateId: sum.fxRateId, confidence: fare.confidence, basis, sourceRef: fare.source_ref,
          validUntil: earliest([fareValidUntil(fare.fetched_at, fare.ttl_seconds), booking?.valid_until ?? null]),
          inclusions: [], exclusions: [], provider: item.provider_ref, records: [fare.id, ...(booking === undefined ? [] : [booking.id])],
        };
      }
      case 'ACCOMMODATION': {
        const id = provider(item);
        if (id === null) return 'NO_CANDIDATE';
        const stay = cs.stays.find((s) => s.id === id);
        if (stay === undefined) throw new CostInputError(`${item.item_id}: stay ${id} is not in the candidate set`);
        const rc = rateCard(stay.rate_card_ids, STAY_SERVICES, `${item.item_id} (${id})`);
        const rooms = quantity(item, 'rooms');
        const nl = quantity(item, 'nights_low');
        const nh = quantity(item, 'nights_high');
        const sum = inPlanCurrency(item.item_id, [{ low: times(rooms * nl, rc.low_minor, item.item_id), high: times(rooms * nh, rc.high_minor, item.item_id), currency: rc.currency }]);
        return {
          raw: sum, fxRateId: sum.fxRateId, confidence: rc.confidence,
          basis: `${countRange(nl, nh)} ${noun(nh, 'night')} x ${rooms} ${noun(rooms, 'room')} x ${rc.service} ${moneyRange(rc.low_minor, rc.high_minor, rc.currency)}`,
          sourceRef: rc.source_ref, validUntil: rc.valid_until, inclusions: [], exclusions: [], provider: id, records: [rc.id],
        };
      }
      case 'TRANSFER': {
        const id = provider(item);
        if (id === null) return 'NO_CANDIDATE';
        const cab = cs.transfer_operators.find((c) => c.id === id);
        if (cab === undefined) throw new CostInputError(`${item.item_id}: transfer operator ${id} is not in the candidate set`);
        const airport = rateCard(cab.rate_card_ids, ['AIRPORT_TRANSFER'], `${item.item_id} (${id})`);
        const daily = rateCard(cab.rate_card_ids, ['DAILY_CAB'], `${item.item_id} (${id})`);
        const trips = quantity(item, 'airport_trips');
        const dl = quantity(item, 'daily_days_low');
        const dh = quantity(item, 'daily_days_high');
        const sum = inPlanCurrency(item.item_id, [
          { low: times(trips, airport.low_minor, item.item_id), high: times(trips, airport.high_minor, item.item_id), currency: airport.currency },
          { low: times(dl, daily.low_minor, item.item_id), high: times(dh, daily.high_minor, item.item_id), currency: daily.currency },
        ]);
        return {
          raw: sum, fxRateId: sum.fxRateId, confidence: weakerConfidence(airport.confidence, daily.confidence),
          basis: `${trips} airport ${noun(trips, 'trip')} + ${countRange(dl, dh)} cab ${noun(dh, 'day')} (pre-op days + admission, discharge, clearance review)`,
          sourceRef: `${airport.source_ref};${daily.source_ref}`, validUntil: earliest([airport.valid_until, daily.valid_until]),
          inclusions: [], exclusions: [], provider: id, records: [airport.id, daily.id],
        };
      }
      case 'INTERPRETER':
      case 'CARE_SERVICE': {
        const id = provider(item);
        if (id === null) return 'NO_CANDIDATE';
        const partner = item.type === 'INTERPRETER' ? cs.interpreters.find((x) => x.id === id) : cs.care_providers.find((x) => x.id === id);
        if (partner === undefined) throw new CostInputError(`${item.item_id}: provider ${id} is not in the candidate set`);
        const service = item.type === 'INTERPRETER' ? 'INTERPRETER_HOUR' : CARE_SERVICES[item.item_key];
        if (service === undefined) throw new CostInputError(`${item.item_id}: no rate card service for item key ${item.item_key}`);
        const rc = rateCard(partner.rate_card_ids, [service], `${item.item_id} (${id})`);
        const [lowKey, highKey, unit] = item.type === 'INTERPRETER' ? (['hours_low', 'hours_high', 'hour'] as const) : (['sessions_low', 'sessions_high', 'session'] as const);
        const ql = quantity(item, lowKey);
        const qh = quantity(item, highKey);
        const sum = inPlanCurrency(item.item_id, [{ low: times(ql, rc.low_minor, item.item_id), high: times(qh, rc.high_minor, item.item_id), currency: rc.currency }]);
        return {
          raw: sum, fxRateId: sum.fxRateId, confidence: rc.confidence,
          basis: `${countRange(ql, qh)} ${noun(qh, unit)} x ${rc.service} ${moneyRange(rc.low_minor, rc.high_minor, rc.currency)}`,
          sourceRef: rc.source_ref, validUntil: rc.valid_until, inclusions: [], exclusions: [], provider: id, records: [rc.id],
        };
      }
      case 'VISA': {
        const patients = quantity(item, 'patients');
        const attendants = quantity(item, 'attendants');
        const rule = cs.visa_rule !== null && item.source_record_ids.includes(cs.visa_rule.id) ? cs.visa_rule : null;
        const fee = (role: CandidateSetVisaFee['traveller_role']) => record(cs.visa_fees, item, (f) => f.traveller_role === role);
        const patientFee = fee('PATIENT');
        const attendantFee = attendants > 0 ? fee('ATTENDANT') : undefined;
        if ((patients > 0 && patientFee === undefined) || (attendants > 0 && attendantFee === undefined)) return 'VISA_FEE_UNKNOWN';
        const used = [patientFee, attendantFee].filter((f): f is CandidateSetVisaFee => f !== undefined);
        const currencies = new Set(used.map((f) => f.currency));
        if (currencies.size > 1) throw new CostInputError(`${item.item_id}: visa fee rows in different currencies`);
        const currency = used[0]?.currency ?? planCurrency;
        const total = times(patients, patientFee?.fee_minor ?? 0, item.item_id) + times(attendants, attendantFee?.fee_minor ?? 0, item.item_id);
        const sum = inPlanCurrency(item.item_id, [{ low: total, high: total, currency }]);
        const statuses: RecordStatus[] = [...used.map((f) => f.status), ...(rule === null ? [] : [rule.status])];
        return {
          raw: sum, fxRateId: sum.fxRateId, confidence: weakestConfidence(used.map((f) => f.confidence)),
          basis: visaBasis({ patients, attendants, patientFee: patientFee?.fee_minor ?? 0, attendantFee: attendantFee?.fee_minor ?? 0, currency, route: rule?.route ?? null, byAir, statuses }),
          sourceRef: rule?.source_ref ?? used.map((f) => f.source_ref).join(';'), validUntil: null, inclusions: [], exclusions: [],
          provider: item.provider_ref, records: [...(rule === null ? [] : [rule.id]), ...used.map((f) => f.id)],
        };
      }
      case 'PACKAGE_FEE': {
        const pp = record(cs.package_prices, item);
        if (pp === undefined) throw new CostInputError(`${item.item_id}: no package price among its source records`);
        const sum = inPlanCurrency(item.item_id, [{ low: pp.fee_minor, high: pp.fee_minor, currency: pp.currency }]);
        return {
          raw: sum, fxRateId: sum.fxRateId, confidence: pp.confidence,
          basis: `Journey ${titleCase(pp.tier)} fee, variant ${pp.variant} (fixed)`,
          sourceRef: pp.source_ref, validUntil: pp.effective_to, inclusions: [], exclusions: [], provider: item.provider_ref, records: [pp.id],
        };
      }
      case 'GROUND_TRAVEL':
      case 'EQUIPMENT':
        throw new CostInputError(`${item.item_id}: ${item.type} has no pricing rule in contracts v1.3 (README §6.3; evals README §9.3)`);
      default:
        throw new CostInputError(`${item.item_id}: unknown item type ${JSON.stringify(item.type)}`);
    }
  };

  // Pass 1: every item except the contingency.
  const items: CostedItem[] = [];
  const rounded = new Map<ItemId, MoneyRange>();
  for (const item of option.items) {
    const base = { item_id: item.item_id, item_key: item.item_key, type: item.type, pay_to: item.pay_to };
    if (item.type === 'CONTINGENCY' || UNPRICED_TYPES.includes(item.type)) {
      items.push({ ...base, provider_ref: item.provider_ref, price_record_ids: [], cost: null, confidence: null, excluded: null });
      continue;
    }
    const priced = priceItem(item);
    if (typeof priced === 'string') {
      const providerRef = priced === 'NO_CANDIDATE' ? null : item.provider_ref;
      items.push({ ...base, provider_ref: providerRef, price_record_ids: [], cost: null, confidence: 'UNKNOWN', excluded: priced });
      continue;
    }
    const range = roundRangeOutward({ currency: planCurrency, low_minor: priced.raw.low, high_minor: priced.raw.high }, config.item_rounding_major_units);
    rounded.set(item.item_id, range);
    const confidence = capped && BUFFER_PRICED_TYPES.includes(item.type) ? weakerConfidence(priced.confidence, 'PLATFORM_ESTIMATE') : priced.confidence;
    items.push({
      ...base,
      provider_ref: priced.provider,
      price_record_ids: priced.records,
      cost: {
        currency: planCurrency,
        low_minor: range.low_minor,
        high_minor: range.high_minor,
        raw_low_minor: priced.raw.low,
        raw_high_minor: priced.raw.high,
        confidence,
        basis: priced.basis,
        fx_rate_id: priced.fxRateId,
        margin_minor: null,
        source_ref: priced.sourceRef,
        valid_until: priced.validUntil,
        inclusions: priced.inclusions,
        exclusions: priced.exclusions,
      },
      confidence,
      excluded: item.pay_to === 'USER_ARRANGED' ? 'USER_ARRANGED' : null,
    });
  }

  // Pass 2: contingency on the rounded included lines except the hospital and the fee.
  const included = items.filter((i) => i.cost !== null && i.excluded === null);
  const rangeOf = (i: CostedItem) => rounded.get(i.item_id) as MoneyRange;
  const sum = (list: readonly CostedItem[]) => sumRanges(planCurrency, list.map(rangeOf));
  const contingencyBase = sum(included.filter((i) => i.pay_to !== 'HOSPITAL_DIRECT' && i.type !== 'PACKAGE_FEE'));
  const contingencyItem = items.find((i) => i.type === 'CONTINGENCY');
  if (contingencyItem === undefined) throw new CostInputError(`${option.option_set_id}: no CONTINGENCY item (Engine Spec §7: every option carries one)`);
  const contingencyRaw = percentOfRangeOutward(contingencyBase, config.contingency_pct);
  const contingency = roundRangeOutward(contingencyRaw, config.item_rounding_major_units);
  rounded.set(contingencyItem.item_id, contingency);
  contingencyItem.cost = {
    currency: planCurrency,
    low_minor: contingency.low_minor,
    high_minor: contingency.high_minor,
    raw_low_minor: contingencyRaw.low_minor,
    raw_high_minor: contingencyRaw.high_minor,
    confidence: 'PLATFORM_ESTIMATE',
    basis: `${config.contingency_pct}% x included lines except hospital and package fee (${moneyRange(contingencyBase.low_minor, contingencyBase.high_minor, planCurrency, '-')})`,
    fx_rate_id: null,
    margin_minor: null,
    source_ref: 'config:contingency_pct',
    valid_until: null,
    inclusions: [],
    exclusions: [],
  };
  contingencyItem.confidence = 'PLATFORM_ESTIMATE';
  included.push(contingencyItem);

  // Totals.
  const lowHigh = (r: MoneyRange): LowHighMinor => ({ low_minor: r.low_minor, high_minor: r.high_minor });
  const toMedJourney = sum(included.filter((i) => i.pay_to === 'MEDJOURNEY'));
  const toPortal = sum(included.filter((i) => i.pay_to === 'OFFICIAL_PORTAL'));
  const excl = sumRanges(planCurrency, [toMedJourney, toPortal]);
  const hospitalLine = included.find((i) => i.type === 'HOSPITAL_TREATMENT');
  const hospital = hospitalLine === undefined ? null : sum(included.filter((i) => i.pay_to === 'HOSPITAL_DIRECT'));
  const incl = hospital === null ? null : sumRanges(planCurrency, [excl, hospital]);
  const userArrangedItems = items.filter((i) => i.excluded === 'USER_ARRANGED');
  const userArranged = userArrangedItems.length === 0 ? null : sum(userArrangedItems);

  let localDisplay: RenderedPlanTotals['local_display'] = null;
  const display = input.displayCurrency;
  const fx = display === null || display === planCurrency ? undefined : findFxRate(fxRates, planCurrency, display);
  if (display !== null && fx !== undefined) {
    // The rounded converted range carries its rate ID (review R-3), so the display's ID is the one the amounts used.
    const local = (r: MoneyRange) => roundRangeOutward(convertRangeOutward(r, display, fx), config.local_rounding_major_units);
    const localExcl = local(excl);
    localDisplay = {
      currency: display,
      fx_rate_id: localExcl.fx_rate_id,
      excl_hospital: lowHigh(localExcl),
      incl_indicative_hospital: incl === null ? null : lowHigh(local(incl)),
      pay_to_hospital_direct: hospital === null ? null : lowHigh(local(hospital)),
    };
  }

  const totals: RenderedPlanTotals = {
    currency: planCurrency,
    excl_hospital: lowHigh(excl),
    incl_indicative_hospital: incl === null ? null : lowHigh(incl),
    excluded_item_ids: items.filter((i) => i.excluded !== null).map((i) => i.item_id),
    pay_to_hospital_direct: hospital === null ? null : lowHigh(hospital),
    confidence: weakestConfidence(included.filter((i) => i.type !== 'CONTINGENCY').map((i) => i.confidence as Confidence)),
    local_display: localDisplay,
    user_arranged: userArranged === null ? null : lowHigh(userArranged),
    computed_at: input.computedAt,
    engine_version: COST_ENGINE_VERSION,
  };

  const costAssumptions: AssumptionCode[] = [];
  const hospitalItem = items.find((i) => i.type === 'HOSPITAL_TREATMENT');
  if (hospitalItem?.cost?.confidence === 'PROVIDER_INDICATIVE') costAssumptions.push('HOSPITAL_PRICE_INDICATIVE');
  if (hospitalItem?.excluded === 'HOSPITAL_PRICE_UNKNOWN' && hospitalItem.provider_ref !== null) costAssumptions.push('HOSPITAL_PRICE_UNKNOWN');
  if (items.some((i) => i.excluded === 'VISA_FEE_UNKNOWN')) costAssumptions.push('VISA_FEE_UNKNOWN');
  if (items.some((i) => i.cost !== null && i.cost.fx_rate_id !== null)) costAssumptions.push('FX_CONVERTED');

  return {
    option_id: option.option_set_id,
    items,
    totals,
    provisional_totals: {
      currency: planCurrency,
      excl_hospital: lowHigh(excl),
      incl_indicative_hospital: incl === null ? null : lowHigh(incl),
      pay_to_hospital_direct: hospital === null ? null : lowHigh(hospital),
      incl_midpoint_minor: incl === null ? null : Math.floor((incl.low_minor + incl.high_minor) / 2),
    },
    pay_to_split: { MEDJOURNEY: lowHigh(toMedJourney), OFFICIAL_PORTAL: lowHigh(toPortal), HOSPITAL_DIRECT: hospital === null ? null : lowHigh(hospital), USER_ARRANGED: userArranged === null ? null : lowHigh(userArranged) },
    contingency_base: lowHigh(contingencyBase),
    cost_assumptions: costAssumptions,
  };
}

/**
 * D8's option_low_minor: the low of incl_indicative_hospital (excl_hospital when the hospital
 * price is UNKNOWN), converted to the budget currency, rounded down (dependency-rules.md D8).
 */
export function optionLowForBudget(totals: RenderedPlanTotals, budgetCurrency: Currency, fxRates: readonly FxRate[]): number {
  const low = (totals.incl_indicative_hospital ?? totals.excl_hospital).low_minor;
  if (budgetCurrency === totals.currency) return low;
  const fx = findFxRate(fxRates, totals.currency, budgetCurrency);
  if (fx === undefined) throw new CostInputError(`no FX rate between ${totals.currency} and the budget currency ${budgetCurrency}`);
  return convertMinor(low, totals.currency, budgetCurrency, fx, 'floor');
}
