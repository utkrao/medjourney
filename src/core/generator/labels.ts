// Option labels (WP-05): contracts README (frozen copy: CONTRACTS_DIR) §6.1, C-06, C-19, C-21, C-24.
//
// - Order: the user's priority label first, then BALANCED, EARLIEST, LOWEST_COST.
//   ACCREDITATION only when it is the priority. At most 3 options, one hospital each.
// - BALANCED: the free hospital with the highest score (ties: candidate-set order).
// - EARLIEST, LOWEST_COST, ACCREDITATION (superlatives): only to a free hospital that
//   holds the best value among ALL candidate hospitals (ties allowed; among several, the
//   highest score); otherwise skipped (C-06, C-20). Skipped on a full tie: every candidate
//   hospital has a known value and all are equal, which includes a single hospital (C-19,
//   C-24). LOWEST_COST never goes to an UNKNOWN price.
// - PATIENT_CHOICE (C-21): each verified preferred hospital that won no label is appended
//   while there are fewer than 3 options, else replaces the last option whose hospital is
//   not preferred, in place. With no such option, it cannot be placed (reported).
// - BALANCED score: four min-max criteria, 1 = best (accreditations, rank-1 stay distance,
//   incl. midpoint, first appointment). UNKNOWN scores 0; a criterion where every known
//   value ties scores 1 for those (T02-m2). Score x 1000, rounded.

import type { HospitalId, LabelCode } from '../contracts/types/common.ts';

export type HospitalMetrics = {
  id: HospitalId;
  /** Verified accreditations (ACCREDITED, checked within 12 months). */
  accreditations: number;
  /** km to the hospital's rank-1 stay, or null (no stay, or no distance). */
  stayKm: number | null;
  /** Provisional incl. total midpoint (minor units), or null when the hospital price is UNKNOWN. */
  inclMidpoint: number | null;
  /** First appointment as a day number. */
  firstAppointmentDay: number;
};

type Criterion = { value: (m: HospitalMetrics) => number | null; higherIsBetter: boolean };

const CRITERIA: readonly Criterion[] = [
  { value: (m) => m.accreditations, higherIsBetter: true },
  { value: (m) => m.stayKm, higherIsBetter: false },
  { value: (m) => m.inclMidpoint, higherIsBetter: false },
  { value: (m) => m.firstAppointmentDay, higherIsBetter: false },
];

/** BALANCED score x 1000 per hospital (README §6.1; E01 worked example §5). */
export function balancedScores(metrics: readonly HospitalMetrics[]): Map<HospitalId, number> {
  const sums = new Map<HospitalId, number>(metrics.map((m) => [m.id, 0]));
  for (const c of CRITERIA) {
    const known = metrics.map(c.value).filter((v): v is number => v !== null);
    if (known.length === 0) continue;
    const min = Math.min(...known);
    const max = Math.max(...known);
    for (const m of metrics) {
      const v = c.value(m);
      if (v === null) continue;
      const score = max === min ? 1 : c.higherIsBetter ? (v - min) / (max - min) : (max - v) / (max - min);
      sums.set(m.id, (sums.get(m.id) ?? 0) + score);
    }
  }
  return new Map([...sums].map(([id, s]) => [id, Math.round(s * 1000)]));
}

export type LabelledHospital = { label: LabelCode; hospitalId: HospitalId };

export type LabelResult = {
  options: LabelledHospital[];
  /** Superlative labels skipped, with the reason (C-06, C-19). */
  skipped: { label: LabelCode; reason: 'FULL_TIE' | 'BEST_TAKEN' | 'NO_KNOWN_VALUE' }[];
  /** Preferred hospitals that could not be placed: every option other than the priority option already holds a preferred hospital (contracts v1.4 §6.1, G-3). */
  unplacedPreferred: HospitalId[];
};

const SUPERLATIVE_VALUE: Partial<Record<LabelCode, { value: (m: HospitalMetrics) => number | null; higherIsBetter: boolean }>> = {
  EARLIEST: { value: (m) => m.firstAppointmentDay, higherIsBetter: false },
  LOWEST_COST: { value: (m) => m.inclMidpoint, higherIsBetter: false },
  ACCREDITATION: { value: (m) => m.accreditations, higherIsBetter: true },
};

/** True when every candidate hospital has a known value and all are equal (C-19; includes one hospital). */
export function isFullTie(metrics: readonly HospitalMetrics[], value: (m: HospitalMetrics) => number | null): boolean {
  const values = metrics.map(value);
  return values.length > 0 && values.every((v) => v !== null && v === values[0]);
}

/** Assigns labels and hospitals. `metrics` is in candidate-set order. */
export function assignLabels(input: {
  metrics: readonly HospitalMetrics[];
  scores: ReadonlyMap<HospitalId, number>;
  priority: LabelCode;
  preferred: readonly HospitalId[];
  maxOptions?: number;
}): LabelResult {
  const { metrics, scores, priority, preferred } = input;
  const maxOptions = input.maxOptions ?? 3;
  const order: LabelCode[] = [priority, ...(['BALANCED', 'EARLIEST', 'LOWEST_COST'] as const).filter((l) => l !== priority)];
  const used = new Set<HospitalId>();
  const options: LabelledHospital[] = [];
  const skipped: LabelResult['skipped'] = [];
  const score = (id: HospitalId) => scores.get(id) ?? 0;
  const bestByScore = (list: readonly HospitalMetrics[]) =>
    list.reduce<HospitalMetrics | undefined>((best, m) => (best === undefined || score(m.id) > score(best.id) ? m : best), undefined);

  for (const label of order) {
    if (options.length >= maxOptions) break;
    const free = metrics.filter((m) => !used.has(m.id));
    let winner: HospitalMetrics | undefined;
    const superlative = SUPERLATIVE_VALUE[label];
    if (superlative === undefined) {
      winner = bestByScore(free);
    } else if (isFullTie(metrics, superlative.value)) {
      skipped.push({ label, reason: 'FULL_TIE' });
    } else {
      const known = metrics.map(superlative.value).filter((v): v is number => v !== null);
      if (known.length === 0) {
        skipped.push({ label, reason: 'NO_KNOWN_VALUE' });
      } else {
        const best = superlative.higherIsBetter ? Math.max(...known) : Math.min(...known);
        winner = bestByScore(free.filter((m) => superlative.value(m) === best));
        if (winner === undefined) skipped.push({ label, reason: 'BEST_TAKEN' });
      }
    }
    if (winner !== undefined) {
      options.push({ label, hospitalId: winner.id });
      used.add(winner.id);
    }
  }

  const unplacedPreferred: HospitalId[] = [];
  const isPreferred = (id: HospitalId) => preferred.includes(id);
  for (const id of preferred) {
    if (used.has(id) || !metrics.some((m) => m.id === id)) continue;
    if (options.length < maxOptions) {
      options.push({ label: 'PATIENT_CHOICE', hospitalId: id });
    } else {
      // Contracts v1.4 §6.1 (review G-3; C-21's intent): never replace the option carrying the
      // user's priority label; replace the last non-preferred option after it, else leave the
      // preferred hospital unplaced.
      const at = options.map((o) => !isPreferred(o.hospitalId) && o.label !== priority).lastIndexOf(true);
      if (at < 0) {
        unplacedPreferred.push(id);
        continue;
      }
      options[at] = { label: 'PATIENT_CHOICE', hospitalId: id };
    }
    used.add(id);
  }
  return { options, skipped, unplacedPreferred };
}
