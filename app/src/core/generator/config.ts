// Planner configuration for the skeleton builder and option generator (WP-05).
//
// Contracts v1.4 README §6.2 `planner_config` defaults, plus the rule and cost settings
// the generator passes on. Every value is per hub and procedure in `planner_config`
// (DM-13): an input, never hard-coded in the logic. [E] values are ops placeholders,
// not clinical statements (F-19).

import type { HubCode } from '../contracts/types/common.ts';
import { DEFAULT_COST_CONFIG, type CostConfig } from '../cost/cost.ts';
import { deepFreeze } from '../freeze.ts';
import { DEFAULT_RULES_CONFIG, type RulesConfig } from '../rules/types.ts';

export const GENERATOR_VERSION = 'optgen-1.5.1'; // contracts v1.5.1: L-5 unplaced choices, the re-rank (v1.5: Q13, Q17; v1.4: G-1, G-2, G-3)

export type LowHigh = { low: number; high: number };

export type PlannerConfig = {
  /** README §6.2: used when a hospital has no protocol (or no hospital is chosen). */
  preop_days_buffer: LowHigh;
  inpatient_nights_buffer: LowHigh;
  stay_before_travel_days_buffer: LowHigh;
  /** README §6.2: null = the visa anchor only. */
  first_appointment_lead_days_default: number | null;
  /** README §6.2: route UNKNOWN (no visa rule) uses this as the processing time. 45 [E]. */
  visa_unknown_buffer_days: number;
  /** README §6.2: 1.5 km [E]; NEAR_HOSPITAL. */
  near_hospital_km: number;
  /**
   * Care sessions for a CARE_PHYSIO item (Complete). No contract fixes the count yet
   * (evals gap G-14; README §9.2 "care items are not asserted"): an ops placeholder [E],
   * shown with CARE_TO_BE_CONFIRMED and flag TO_BE_CONFIRMED_BY_HOSPITAL (D17).
   */
  care_sessions_buffer: LowHigh;
  /** README §6.2 (v1.4): a record verified more than this many months before as_of is stale (G-2). 6. */
  stale_after_months: number;
  /** Hubs whose status is ACTIVE (hubs.csv): CCU, BOM. D18. */
  active_hubs: readonly HubCode[];
  /** Plan currency: USD in every fixture (evals README §9.4). */
  plan_currency: string;
  rules: RulesConfig;
  cost: CostConfig;
};

export const DEFAULT_PLANNER_CONFIG: Readonly<PlannerConfig> = deepFreeze({
  preop_days_buffer: { low: 1, high: 2 },
  inpatient_nights_buffer: { low: 3, high: 5 },
  stay_before_travel_days_buffer: { low: 10, high: 21 },
  first_appointment_lead_days_default: null,
  visa_unknown_buffer_days: 45,
  near_hospital_km: 1.5,
  care_sessions_buffer: { low: 4, high: 8 },
  stale_after_months: 6,
  active_hubs: ['CCU', 'BOM'],
  plan_currency: 'USD',
  rules: DEFAULT_RULES_CONFIG,
  cost: DEFAULT_COST_CONFIG,
});

/** A request or candidate set the generator must not plan from (the screen or retrieval should have stopped it). */
export class GeneratorInputError extends Error {
  override name = 'GeneratorInputError';
}
