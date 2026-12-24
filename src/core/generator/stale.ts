// Stale records (catalogue ntc_stale_data.v1, contracts README §6.4; review G-2).
//
// A protocol, hospital package or rate card is stale when its valid_until is before as_of,
// or when it was last verified more than 6 months before as_of. Stale records are still
// used, and the items that rest on them are flagged STALE_DATA ("we'll check again").
// An expired or non-ACTIVE package is never the hospital's package at all (C-28, G-1), so
// in practice a package is stale only by its verification date.
//
// The generator applies this to the reference picks (rank 1 of every slot); the renderer
// applies it again to the model's final picks (WP-08), because the model may pick rank 2
// or 3 and their rate cards differ.

import type { CandidateSet } from '../contracts/types/candidate-set.ts';
import type { IsoDate } from '../contracts/types/common.ts';
import { daysInMonth } from '../dates/dates.ts';

/** Months after which a record counts as stale (catalogue: "older than 6 months"). */
export const STALE_AFTER_MONTHS = 6;

/** The same day `months` calendar months earlier, clamped to the month's length (31 Aug − 6 = 28/29 Feb). */
export function monthsBefore(asOf: IsoDate, months: number): IsoDate {
  const [y, m, d] = asOf.split('-').map(Number) as [number, number, number];
  const total = y * 12 + (m - 1) - months;
  const year = Math.floor(total / 12);
  const month = (total % 12) + 1;
  const day = Math.min(d, daysInMonth(year, month));
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** IDs of the stale protocols, packages and rate cards of a candidate set (`months`: planner_config stale_after_months). */
export function staleRecordIds(cs: CandidateSet, months: number = STALE_AFTER_MONTHS): Set<string> {
  const since = monthsBefore(cs.as_of, months);
  const out = new Set<string>();
  const lists: readonly (readonly { id: string; valid_until?: string | null; verified_at: string }[])[] = [cs.procedure_protocols, cs.hospital_packages, cs.rate_cards];
  for (const list of lists) {
    for (const r of list) {
      const expired = typeof r.valid_until === 'string' && r.valid_until < cs.as_of;
      const old = r.verified_at < since;
      if (expired || old) out.add(r.id);
    }
  }
  return out;
}
