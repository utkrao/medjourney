// Run-time checks on rule facts (WP-03).
//
// - FACT_KEYS repeats the schema's closed fact lists (RuleTestVectors.v1 allOf; T02-m8),
//   so a misspelt or missing fact throws instead of silently giving NOT_APPLICABLE.
//   facts-check.test.ts compares FACT_KEYS with the schema copy, key for key.
// - The value readers throw RuleFactsError on a wrong type, so a bad fact can never
//   turn into a PASS.

import { parseIsoDate } from '../dates/dates.ts';
import type { RuleId } from './types.ts';

export class RuleFactsError extends Error {
  override name = 'RuleFactsError';
}

/** Required and optional fact names per rule: the schema's closed lists. */
export const FACT_KEYS: Readonly<Record<RuleId, { required: readonly string[]; optional: readonly string[] }>> = {
  D1: { required: ['arrival_date', 'first_appointment_date'], optional: ['arrival_buffer_days'] },
  D2: { required: ['arrival_date', 'departure_date', 'attendants', 'attendant_stay_in_hospital', 'stays', 'inpatient'], optional: [] },
  D3: { required: ['return_fixed_date', 'return_flags', 'discharge_confirmed_date', 'clearance_confirmed_date'], optional: [] },
  D4: { required: ['as_of', 'arrival_date', 'route', 'apply_min_days', 'apply_max_days', 'processing_buffer_days'], optional: [] },
  D5: { required: ['interpreter_needed'], optional: ['visits_low', 'hours_per_visit', 'interpreter_hours_low', 'interpreter_available'] },
  D6: { required: ['pickup_date'], optional: ['pickup_airport', 'flight_arrival_date', 'flight_arrival_airport', 'flight_details_known', 'pickup_status'] },
  D7: { required: ['followups'], optional: [] },
  D8: { required: ['budget_max_minor', 'option_low_minor'], optional: [] },
  D9: { required: ['tourism_items', 'tourism_requested', 'clinician_clearance'], optional: [] },
  D10: { required: ['mobility'], optional: ['chosen_stays', 'chosen_transfers', 'accessible_stay_available', 'accessible_transfer_available'] },
  D11: { required: ['flight_arrival_date', 'first_appointment_date'], optional: ['min_days'] },
  D12: { required: ['return_status', 'return_fare_type', 'clearance_confirmed', 'return_flags'], optional: [] },
  D13: { required: ['mobility', 'post_op_return', 'flights'], optional: [] },
  D14: { required: ['as_of', 'route', 'processing_buffer_days'], optional: ['apply_min_days', 'arrival_date', 'timing_mode', 'timing_from', 'timing_to', 'earliest_first_appointment'] },
  D15: { required: ['attendants_requested', 'attendant_limit', 'attendants_planned'], optional: ['route', 'attendant_limit_default'] },
  D16: { required: ['arrival_date', 'departure_latest_date'], optional: ['threshold_days', 'required_confirmations'] },
  D17: { required: ['plan_mode', 'care_items'], optional: [] },
  D18: { required: ['origin_country', 'default_hubs', 'active_hubs', 'preferred_hub', 'plan_hub'], optional: [] },
  D19: { required: ['origin_wave', 'nationality_wave'], optional: ['plan_produced'] },
  D20: { required: ['wave4_no_flight_packages'], optional: ['package_includes_flights', 'flights'] },
};

/** Throws unless `facts` is an object holding every required fact of `rule` and no other names. */
export function checkFactKeys(rule: RuleId, facts: unknown): Record<string, unknown> {
  if (facts === null || typeof facts !== 'object' || Array.isArray(facts)) {
    throw new RuleFactsError(`${rule}: facts must be an object`);
  }
  const record = facts as Record<string, unknown>;
  const { required, optional } = FACT_KEYS[rule];
  const missing = required.filter((k) => !Object.hasOwn(record, k));
  const unknown = Object.keys(record).filter((k) => !required.includes(k) && !optional.includes(k));
  if (missing.length > 0) throw new RuleFactsError(`${rule}: missing fact(s) ${missing.join(', ')}`);
  if (unknown.length > 0) throw new RuleFactsError(`${rule}: unknown fact(s) ${unknown.join(', ')} (closed list, T02-m8)`);
  return record;
}

function fail(rule: RuleId, name: string, want: string, value: unknown): never {
  throw new RuleFactsError(`${rule}: fact ${name} must be ${want}, got ${JSON.stringify(value)}`);
}

/** An ISO date or null. A malformed date throws (never read as "no date"). */
export function dateOrNull(rule: RuleId, name: string, value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') fail(rule, name, 'an ISO date or null', value);
  try {
    parseIsoDate(value);
  } catch {
    fail(rule, name, 'an ISO date (YYYY-MM-DD)', value);
  }
  return value;
}

/** A required ISO date. */
export function date(rule: RuleId, name: string, value: unknown): string {
  const d = dateOrNull(rule, name, value);
  if (d === null) fail(rule, name, 'an ISO date', value);
  return d;
}

/** A non-negative safe integer, or null/undefined (returned as null). */
export function countOrNull(rule: RuleId, name: string, value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) fail(rule, name, 'a non-negative integer', value);
  return value;
}

/** A required non-negative safe integer. */
export function count(rule: RuleId, name: string, value: unknown): number {
  const n = countOrNull(rule, name, value);
  if (n === null) fail(rule, name, 'a non-negative integer', value);
  return n;
}

/** A boolean; undefined gives `fallback` when one is supplied. */
export function bool(rule: RuleId, name: string, value: unknown, fallback?: boolean): boolean {
  if (value === undefined && fallback !== undefined) return fallback;
  if (typeof value !== 'boolean') fail(rule, name, 'true or false', value);
  return value;
}

/** A string, or null/undefined (returned as null). */
export function textOrNull(rule: RuleId, name: string, value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') fail(rule, name, 'a string or null', value);
  return value;
}

/** An array (each element checked by the caller). */
export function list(rule: RuleId, name: string, value: unknown): unknown[] {
  if (!Array.isArray(value)) fail(rule, name, 'an array', value);
  return value;
}

/** An array of strings. */
export function strings(rule: RuleId, name: string, value: unknown): string[] {
  const items = list(rule, name, value);
  for (const s of items) if (typeof s !== 'string') fail(rule, name, 'an array of strings', value);
  return items as string[];
}

/** An object (a record of named values). */
export function record(rule: RuleId, name: string, value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) fail(rule, name, 'an object', value);
  return value as Record<string, unknown>;
}
