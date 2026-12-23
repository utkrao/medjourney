// The request screen (WP-08; contracts README §2 "form → PlanRequest.v1 → screen (D19, D20,
// procedure, not-sure, stretcher, >5 travellers) → notice, or retrieve"; catalogue §1).
//
// Pure. It decides whether a request stops with a notice before any plan is built:
// - before retrieval, from the request and the country configuration (`countries[]`):
//   hold list (D19, residence or nationality; C-05), STRETCHER_NEEDED, more than 5
//   travellers (PRD-2 §10.4);
// - after retrieval, from the treatment record: UNSUPPORTED_PROCEDURE
//   (`treatments.planner_supported = false`, or no treatment record).
// D20 (Wave-4) and a "not sure" procedure don't stop the plan: the generator plans them
// (user-arranged flights; one LOGISTICS_ONLY option) and raises their notices.
// Stopping notices come back in the catalogue's priority order (§1): HOLD_COUNTRY ·
// UNSUPPORTED_PROCEDURE · STRETCHER_NEEDED · TOO_MANY_TRAVELLERS. Every one that applies is
// listed; the first is the banner, the rest are rows (catalogue §1 "Priority").

import type { CandidateSetCountry, CandidateSetTreatment } from '../contracts/types/candidate-set.ts';
import type { NoticeCode } from '../contracts/types/common.ts';
import type { OptionSetsWarning } from '../contracts/types/option-sets.ts';
import type { PlanRequest } from '../contracts/types/plan-request.ts';
import { d19 } from '../rules/rules.ts';

/** More than this many travellers (patient + companions) go to a coordinator (PRD-2 §10.4). */
export const MAX_TRAVELLERS = 5;

export type ScreenStop = { notices: NoticeCode[]; warnings: OptionSetsWarning[] };

/** A request or country configuration the screen cannot read (the retrieval layer must supply the rows). */
export class RequestScreenError extends Error {
  override name = 'RequestScreenError';
}

function countryRow(countries: readonly CandidateSetCountry[], iso2: string, role: string): CandidateSetCountry {
  const found = countries.find((c) => c.iso2 === iso2);
  if (found === undefined) throw new RequestScreenError(`request screen: no country configuration for the ${role} ${iso2}`);
  return found;
}

/** The pre-retrieval screen. null = continue to retrieval. */
export function screenRequest(request: PlanRequest, countries: readonly CandidateSetCountry[]): ScreenStop | null {
  const residence = countryRow(countries, request.origin.country, 'residence');
  const nationality = countryRow(countries, request.nationality, 'nationality');
  const notices: NoticeCode[] = [];
  const warnings: OptionSetsWarning[] = [];
  const hold = d19({ origin_wave: residence.wave, nationality_wave: nationality.wave, plan_produced: false });
  if (hold.outcome === 'BLOCK') {
    notices.push('HOLD_COUNTRY');
    warnings.push({ code: 'HOLD_COUNTRY', severity: 'BLOCK', rule_ref: 'D19' });
  }
  if ((request.travellers.mobility ?? []).includes('STRETCHER_NEEDED')) notices.push('STRETCHER_NEEDED');
  if (1 + request.travellers.attendants > MAX_TRAVELLERS) notices.push('TOO_MANY_TRAVELLERS');
  return notices.length === 0 ? null : { notices, warnings };
}

/** The post-retrieval screen: the treatment must be one the planner supports. null = continue. */
export function screenTreatment(request: PlanRequest, treatment: CandidateSetTreatment | null): ScreenStop | null {
  if (treatment === null || !treatment.planner_supported || treatment.code !== request.procedure.code) return { notices: ['UNSUPPORTED_PROCEDURE'], warnings: [] };
  return null;
}
