// Q13 (contracts v1.5 README §6.4a): the missing-information allow-list, computed by code from
// the request, as the assumption codes are (OptionSets.missing_info_fields.allowed). The model may
// name a missing field only from this list; validator V14 refuses any other
// (V14:MISSING_INFO_NOT_ALLOWED), so a wrongly chosen code can no longer show a request line the
// user has already answered. A field is allowed when the request leaves it unanswered: absent,
// empty, or in its "not sure" form. Pure.

import { MISSING_FIELDS, type MissingField } from '../contracts/types/common.ts';
import type { PlanRequest } from '../contracts/types/plan-request.ts';

const empty = (list: readonly unknown[] | undefined): boolean => list === undefined || list.length === 0;

/** The missing-information fields the model may name for this request, in Common.v1 `missing_field` order. */
export function missingInfoFields(request: PlanRequest): MissingField[] {
  const prefs = request.preferences;
  const open: Record<MissingField, boolean> = {
    hospital_choice: empty(prefs?.hospital_ids),
    travel_dates: request.timing.mode === 'FLEXIBLE',
    budget: request.budget === undefined,
    package_tier: prefs?.package === undefined,
    mobility_needs: empty(request.travellers.mobility),
    procedure: request.procedure.not_sure === true,
    // PlanRequest.v1 requires travellers.attendants, so the count is never missing.
    attendant_count: false,
    origin_airport: request.origin.airport === undefined,
    stay_preferences: empty(prefs?.stay),
    spoken_languages: empty(request.travellers.languages),
  };
  return MISSING_FIELDS.filter((f) => open[f]);
}
