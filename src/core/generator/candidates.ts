// Slot candidates and eligible reason codes (WP-05): contracts README (frozen copy: CONTRACTS_DIR) §6.1.
//
// - D10 filters before ranking: WALKING_AID needs step-free stays; WHEELCHAIR also an
//   accessible room and a wheelchair cab. No candidate left -> slot NONE_AVAILABLE.
// - Top 3 per slot. Stays: distance to the option's hospital, then rate midpoint (the
//   LOWEST_COST option: rate midpoint first, then distance). Cabs: cost midpoint on the
//   option's quantities. Interpreters and care: rate midpoint. Ties: record ID.
// - Reason codes are computed from records only (the model may cite only these, V13).
//   LOWEST_RANGE needs a candidate that is strictly cheaper than another one in the top 3:
//   a single candidate, or a full tie, gets no superlative (the C-19 reading, applied to
//   reason codes; T-025 report).
// Midpoints are compared as low + high (integers), never divided, in the plan currency:
// a rate card in another currency is converted with the candidate set's FX rate (low
// down, high up, as the cost engine does); a card with no rate to convert is skipped.

import type {
  CandidateSet,
  CandidateSetCareProvider,
  CandidateSetHospital,
  CandidateSetInterpreter,
  CandidateSetRateCard,
  CandidateSetStay,
  CandidateSetTransferOperator,
} from '../contracts/types/candidate-set.ts';
import type { IsoDate, ReasonCode } from '../contracts/types/common.ts';
import type { PlanRequest } from '../contracts/types/plan-request.ts';
import { findFxRate } from '../cost/cost.ts';
import { compareIsoDates } from '../dates/dates.ts';
import { convertMinor } from '../money/money.ts';

export type Mobility = 'WALKING_AID' | 'WHEELCHAIR' | 'STRETCHER_NEEDED' | 'NONE';
export type StayPreference = NonNullable<NonNullable<PlanRequest['preferences']>['stay']>[number];

/** Rate-card services a stay is priced from, in the cost engine's order. */
const STAY_SERVICES: readonly CandidateSetRateCard['service'][] = ['ROOM_DOUBLE_NIGHT', 'ROOM_ACCESSIBLE_NIGHT', 'ROOM_SINGLE_NIGHT'];

function card(cs: CandidateSet, ids: readonly string[], services: readonly CandidateSetRateCard['service'][]): CandidateSetRateCard | undefined {
  for (const service of services) {
    const found = cs.rate_cards.find((r) => ids.includes(r.id) && r.service === service);
    if (found !== undefined) return found;
  }
  return undefined;
}

/** low + high of a rate card in the plan currency, or null when it cannot be converted. */
export function midInPlanCurrency(cs: CandidateSet, rate: Pick<CandidateSetRateCard, 'low_minor' | 'high_minor' | 'currency'>, planCurrency: string, qLow = 1, qHigh = 1): number | null {
  if (rate.currency === planCurrency) return qLow * rate.low_minor + qHigh * rate.high_minor;
  const fx = findFxRate(cs.fx_rates, rate.currency, planCurrency);
  if (fx === undefined) return null;
  return convertMinor(qLow * rate.low_minor, rate.currency, planCurrency, fx, 'floor') + convertMinor(qHigh * rate.high_minor, rate.currency, planCurrency, fx, 'ceil');
}

const byId = <T extends { id: string }>(a: T, b: T): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export type Ranked<T> = { record: T; mid2: number; reasons: ReasonCode[] };

/** LOWEST_RANGE to the strictly cheapest of the top 3 (none on a single candidate or a full tie). */
function lowestRange<T>(top: Ranked<T>[]): Set<Ranked<T>> {
  if (top.length < 2) return new Set();
  const min = Math.min(...top.map((t) => t.mid2));
  const max = Math.max(...top.map((t) => t.mid2));
  return min === max ? new Set() : new Set(top.filter((t) => t.mid2 === min));
}

function withOnlyOption<T>(top: Ranked<T>[]): Ranked<T>[] {
  if (top.length === 1) top[0]?.reasons.push('ONLY_VERIFIED_OPTION');
  return top;
}

// ---------------------------------------------------------------------------------
// Stays

export type StayCandidate = { stay: CandidateSetStay; rate: CandidateSetRateCard; mid2: number };

/** Stays in the hub that pass the D10 filter and have a room rate card. */
export function eligibleStays(cs: CandidateSet, hub: string, mobility: readonly Mobility[], planCurrency: string): StayCandidate[] {
  const wheelchair = mobility.includes('WHEELCHAIR');
  const walkingAid = mobility.includes('WALKING_AID');
  const out: StayCandidate[] = [];
  for (const stay of cs.stays) {
    if (stay.hub_code !== hub) continue;
    if ((wheelchair || walkingAid) && !stay.accessibility.step_free) continue;
    if (wheelchair && !stay.accessibility.accessible_room) continue;
    const rate = card(cs, stay.rate_card_ids, STAY_SERVICES);
    const mid2 = rate === undefined ? null : midInPlanCurrency(cs, rate, planCurrency);
    if (rate === undefined || mid2 === null) continue;
    out.push({ stay, rate, mid2 });
  }
  return out;
}

/** km from a stay to a hospital, or null when the stay lists no distance to it. */
export function stayKm(stay: CandidateSetStay, hospitalId: string | null): number | null {
  if (hospitalId === null) return null;
  return stay.distances.find((d) => d.hospital_id === hospitalId)?.km ?? null;
}

/** The top 3 stays for an option, with their reason codes. */
export function rankStays(input: {
  stays: readonly StayCandidate[];
  hospitalId: string | null;
  byPrice: boolean;
  travellerLanguages: readonly string[];
  stayPreferences: readonly StayPreference[];
  nearKm: number;
}): Ranked<CandidateSetStay>[] {
  const { hospitalId, byPrice, travellerLanguages, stayPreferences, nearKm } = input;
  const km = (s: StayCandidate) => stayKm(s.stay, hospitalId) ?? Number.POSITIVE_INFINITY;
  const sorted = [...input.stays].sort((a, b) => {
    const distance = km(a) - km(b);
    const price = a.mid2 - b.mid2;
    const first = byPrice ? price : distance;
    const second = byPrice ? distance : price;
    return first !== 0 ? first : second !== 0 ? second : byId(a.stay, b.stay);
  });
  const top: Ranked<CandidateSetStay>[] = sorted.slice(0, 3).map((s) => ({ record: s.stay, mid2: s.mid2, reasons: [] }));
  const cheapest = lowestRange(top);
  for (const t of top) {
    const s = t.record;
    const d = stayKm(s, hospitalId);
    const near = d !== null && d <= nearKm;
    const accessible = s.accessibility.step_free && s.accessibility.accessible_room;
    if (near) t.reasons.push('NEAR_HOSPITAL');
    if (accessible) t.reasons.push('ACCESSIBLE');
    if (s.features.kitchen) t.reasons.push('KITCHEN');
    if (s.languages.some((l) => travellerLanguages.includes(l))) t.reasons.push('LANGUAGE_MATCH');
    if (cheapest.has(t)) t.reasons.push('LOWEST_RANGE');
    const matches: Record<StayPreference, boolean> = {
      NEAR_HOSPITAL: near,
      KITCHEN: s.features.kitchen,
      ACCESSIBLE: accessible,
      VEGETARIAN_FRIENDLY: s.features.vegetarian_friendly,
      HALAL_FRIENDLY: s.features.halal_friendly,
    };
    if (stayPreferences.some((p) => matches[p])) t.reasons.push('PATIENT_PREFERENCE');
  }
  return withOnlyOption(top);
}

// ---------------------------------------------------------------------------------
// Cabs, interpreters, care

/** The top 3 cabs, ranked by cost midpoint on the option's quantities (2 airport trips + cab days). */
export function rankCabs(input: {
  cs: CandidateSet;
  hub: string;
  mobility: readonly Mobility[];
  airportTrips: number;
  days: { low: number; high: number };
  planCurrency: string;
}): Ranked<CandidateSetTransferOperator>[] {
  const { cs, hub, mobility, airportTrips, days, planCurrency } = input;
  const ranked: Ranked<CandidateSetTransferOperator>[] = [];
  for (const cab of cs.transfer_operators) {
    if (cab.hub_code !== hub) continue;
    if (mobility.includes('WHEELCHAIR') && !cab.wheelchair_vehicle) continue;
    const airport = card(cs, cab.rate_card_ids, ['AIRPORT_TRANSFER']);
    const daily = card(cs, cab.rate_card_ids, ['DAILY_CAB']);
    if (airport === undefined || daily === undefined) continue;
    const a = midInPlanCurrency(cs, airport, planCurrency, airportTrips, airportTrips);
    const d = midInPlanCurrency(cs, daily, planCurrency, days.low, days.high);
    if (a !== null && d !== null) ranked.push({ record: cab, mid2: a + d, reasons: [] });
  }
  const top = ranked.sort((a, b) => a.mid2 - b.mid2 || byId(a.record, b.record)).slice(0, 3);
  const cheapest = lowestRange(top);
  for (const t of top) {
    if (t.record.wheelchair_vehicle) t.reasons.push('ACCESSIBLE');
    if (cheapest.has(t)) t.reasons.push('LOWEST_RANGE');
  }
  return withOnlyOption(top);
}

/** The top 3 interpreters who speak a traveller language, by hourly rate midpoint. */
export function rankInterpreters(cs: CandidateSet, hub: string, travellerLanguages: readonly string[], planCurrency: string): Ranked<CandidateSetInterpreter>[] {
  const ranked: Ranked<CandidateSetInterpreter>[] = [];
  for (const p of cs.interpreters) {
    if (p.hub_code !== hub || !p.languages.some((l) => travellerLanguages.includes(l))) continue;
    const rate = card(cs, p.rate_card_ids, ['INTERPRETER_HOUR']);
    const mid2 = rate === undefined ? null : midInPlanCurrency(cs, rate, planCurrency);
    if (mid2 !== null) ranked.push({ record: p, mid2, reasons: [] });
  }
  const top = ranked.sort((a, b) => a.mid2 - b.mid2 || byId(a.record, b.record)).slice(0, 3);
  const cheapest = lowestRange(top);
  for (const t of top) {
    t.reasons.push('LANGUAGE_MATCH');
    if (cheapest.has(t)) t.reasons.push('LOWEST_RANGE');
  }
  return withOnlyOption(top);
}

/** The top 3 home-physio providers (Complete), by session rate midpoint. */
export function rankPhysio(cs: CandidateSet, hub: string, planCurrency: string): Ranked<CandidateSetCareProvider>[] {
  const ranked: Ranked<CandidateSetCareProvider>[] = [];
  for (const p of cs.care_providers) {
    if (p.hub_code !== hub || !p.services.includes('PHYSIO_HOME_SESSION')) continue;
    const rate = card(cs, p.rate_card_ids, ['PHYSIO_HOME_SESSION']);
    const mid2 = rate === undefined ? null : midInPlanCurrency(cs, rate, planCurrency);
    if (mid2 !== null) ranked.push({ record: p, mid2, reasons: [] });
  }
  const top = ranked.sort((a, b) => a.mid2 - b.mid2 || byId(a.record, b.record)).slice(0, 3);
  const cheapest = lowestRange(top);
  for (const t of top) if (cheapest.has(t)) t.reasons.push('LOWEST_RANGE');
  return withOnlyOption(top);
}

// ---------------------------------------------------------------------------------
// Hospitals

/** The date 12 calendar months before `asOf` (29 Feb falls back to 28 Feb). */
export function twelveMonthsBefore(asOf: IsoDate): IsoDate {
  const [y, m, d] = asOf.split('-').map(Number) as [number, number, number];
  const leap = (y - 1) % 4 === 0 && ((y - 1) % 100 !== 0 || (y - 1) % 400 === 0);
  const day = m === 2 && d === 29 && !leap ? 28 : d;
  return `${String(y - 1).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Verified accreditations: ACCREDITED records checked within 12 months of as_of (ACCREDITED_VERIFIED). */
export function verifiedAccreditations(hospital: CandidateSetHospital, asOf: IsoDate): number {
  const since = twelveMonthsBefore(asOf);
  return hospital.accreditations.filter((a) => a.status === 'ACCREDITED' && compareIsoDates(a.checked_at, since) >= 0 && compareIsoDates(a.checked_at, asOf) <= 0).length;
}
