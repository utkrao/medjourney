// The user-edit engine (WP-16 part 2, T-042b), shared by the API's P9 and the eval harness (evals/lib/edit.ts re-exports
// it, so the two can't drift: contracts v1.5.1 §7.1, §7.2, §7.4; API v1.2 §4 P9). Moved here unchanged from the harness
// (mj-ai-engineer's WP-09 editor, T-041, T-047), with two additive hooks for the API: a step may name its item by
// `item_id` (the harness names it by option and item_key), and the result carries the option costs the new version was
// rendered from (the API stores them in the version's working set). The harness's own error class became UserEditError.
//
// User edits for the eval harness (WP-09; contracts README §7.1, §7.2 since v1.4, §7.4 since v1.5; evals README §3,
// §8; EvalScenario v1.2, G-19). The plan editor does not exist yet (T-005 endpoint, WP-16),
// so the harness applies the edit itself, exactly as §7.1 states, on the step-0 reference
// plan (evals README §2.1: dates and rule outcomes do not depend on the model's picks):
//
// - `new_date` sets the field's earliest and latest date; `offset_days` adds to both. An
//   item whose start and end are the same date (a flight) moves both ends.
// - Items whose rendered `dates.anchor` points at the moved item and field move their
//   anchored date (their start) by the same days, one level only.
// - Stay nights follow the stay's dates (nights = end − start, low and high); the cost
//   engine recomputes every option on the same picks.
// - Rules D1–D20 run with context USER_EDIT on every option of the new version.
// - The new version: version + 1, parent = the old version, created_by USER, edited_by USER
//   on every item whose dates moved, no AI trace (no model call).
// - G-21 (contracts v1.4 §7.1): when D1, D2 or D11 return the item flag CONFLICT after the
//   edit, it is set on the moved item only (the item the user changed), never on an item
//   that followed by anchor and never on a hospital item.
// - PC-6 (contracts v1.4 §7.2): the moved option becomes CUSTOM if its label is BALANCED,
//   EARLIEST or LOWEST_COST, and its HOSPITAL slot loses the superlative reason codes
//   EARLIEST_AVAILABLE and LOWEST_RANGE. Then V16 re-checks the remaining EARLIEST and
//   LOWEST_COST options against the other non-CUSTOM options; if a changed option that kept
//   its label (PATIENT_CHOICE, ACCREDITATION) now beats one, it becomes CUSTOM too.
// The renderer (WP-08) renders the new version from the edited option sets, so its warnings
// and texts come from the same code as any plan.
//
// REMOVE_ITEM and ADD_ITEM (contracts v1.5 README §7.4, PC-10; EvalScenario v1.3) are at the end.

import { isDeepStrictEqual } from 'node:util';
import type { CandidateSet } from '../../core/contracts/types/candidate-set.ts';
import type { IsoDate, LabelCode } from '../../core/contracts/types/common.ts';
import type { EvalScenarioActionStep } from '../../core/contracts/types/eval-scenario.ts';
import type { OptionSets, OptionSetsItem } from '../../core/contracts/types/option-sets.ts';
import type { PlanComposition } from '../../core/contracts/types/plan-composition.ts';
import type { PlanRequest } from '../../core/contracts/types/plan-request.ts';
import type { RenderedPlan } from '../../core/contracts/types/rendered-plan.ts';
import { costOption, optionLowForBudget, type OptionCost } from '../../core/cost/cost.ts';
import { addDays, daysBetween } from '../../core/dates/dates.ts';
import { REMOVABLE_ITEM_KEYS as CORE_REMOVABLE_ITEM_KEYS } from '../../core/generator/removed.ts';
import { itemAnchor, renderPlan } from '../../core/render/render.ts';
import { buildOptionRuleFacts } from '../../core/rules/facts.ts';
import { runRules, type RuleRun } from '../../core/rules/run.ts';
import type { RuleContext } from '../../core/rules/types.ts';
import type { PipelineConfig } from './pipeline.ts';

/** A malformed edit step (the scenario schema or the API's body checks stop it first). Never a user-facing refusal. */
export class UserEditError extends Error {
  override name = 'UserEditError';
}

export type Change = { option_id: string; item_id: string; field: 'cost' | 'dates' | 'provider_ref'; before: unknown; after: unknown };

export type EditResult = { plan: RenderedPlan; optionSets: OptionSets; composition: PlanComposition; changes: Change[]; moved_item_ids: string[]; /** The option costs the new version was rendered from (API working set); absent on a refusal. */ costs?: OptionCost[] };

type Picks = Record<string, string>[];

/** The composition's pick per slot, per option set (as the pipeline reads them). */
export function picksOf(os: OptionSets, comp: PlanComposition): Picks {
  return os.option_sets.map((o) => Object.fromEntries((comp.options.find((c) => c.option_set_id === o.option_set_id)?.selections ?? []).map((s) => [s.slot, s.candidate_id])));
}

/** Costs, rule runs (in `context`) for every option, as the pipeline computes them. */
export function costAndRules(p: { os: OptionSets; cs: CandidateSet; request: PlanRequest; picks: Picks; config: PipelineConfig; computedAt: string; context: RuleContext }): { costs: OptionCost[]; runs: RuleRun[] } {
  const planner = p.config.planner;
  const displayCurrency = p.cs.countries.find((c) => c.iso2 === p.request.origin.country)?.currency ?? null;
  const costs = p.os.option_sets.map((option, i) => costOption({ option, selections: p.picks[i], candidateSet: p.cs, planCurrency: planner.plan_currency, displayCurrency, computedAt: p.computedAt, config: planner.cost }));
  const runs = p.os.option_sets.map((option, i) => {
    const totals = (costs[i] as OptionCost).totals;
    const optionLowMinor = p.request.budget === undefined ? undefined : optionLowForBudget(totals, p.request.budget.currency, p.cs.fx_rates);
    return runRules(buildOptionRuleFacts({ optionSets: p.os, option, candidateSet: p.cs, request: p.request, selections: p.picks[i], activeHubs: planner.active_hubs, optionLowMinor, config: planner.rules }), p.context, planner.rules);
  });
  return { costs, runs };
}

/** Index of the option an action names: `opt_X` or a label code (evals README §3 option selector). */
export function optionIndex(os: OptionSets, selector: string | undefined): number {
  if (selector === undefined || selector === '*' || selector === 'any') throw new UserEditError(`an edit step needs one option, got ${String(selector)}`);
  const i = os.option_sets.findIndex((o) => o.option_set_id === selector || o.label_code === (selector as LabelCode));
  if (i < 0) throw new UserEditError(`edit step: no option ${selector}`);
  return i;
}

const shift = (d: IsoDate | null, days: number): IsoDate | null => (d === null ? null : addDays(d, days));

/** Nights of a stay from its dates: low = end − start, high = end_latest − start_latest. */
export function stayNights(item: OptionSetsItem): { nights_low: number; nights_high: number } {
  const d = item.dates;
  if (d.start === null || d.end === null) throw new UserEditError(`${item.item_id}: a stay without dates`);
  return { nights_low: daysBetween(d.start, d.end), nights_high: daysBetween(d.start_latest ?? d.start, d.end_latest ?? d.end) };
}

const COMPARATIVE: ReadonlySet<LabelCode> = new Set(['BALANCED', 'EARLIEST', 'LOWEST_COST']);
const SUPERLATIVE_REASONS: ReadonlySet<string> = new Set(['EARLIEST_AVAILABLE', 'LOWEST_RANGE']);

/** Makes option `i` CUSTOM (in place on `os`) and drops its HOSPITAL superlative reason codes from `comp` (a copy is returned). */
function toCustom(os: OptionSets, comp: PlanComposition, i: number): PlanComposition {
  const option = os.option_sets[i] as OptionSets['option_sets'][number];
  option.label_code = 'CUSTOM';
  const out = structuredClone(comp);
  const c = out.options.find((x) => x.option_set_id === option.option_set_id);
  for (const s of c?.selections ?? []) if (s.slot === 'HOSPITAL') s.reason_codes = s.reason_codes.filter((r) => !SUPERLATIVE_REASONS.has(r));
  return out;
}

/** Contracts v1.4 §7.2 (PC-6): relabel the changed option `i`, then V16 on the remaining superlatives. Returns the composition to render. */
export function relabelAfterUserChange(os: OptionSets, comp: PlanComposition, i: number, costs: readonly OptionCost[]): PlanComposition {
  const changed = os.option_sets[i] as OptionSets['option_sets'][number];
  let out = COMPARATIVE.has(changed.label_code) ? toCustom(os, comp, i) : comp;
  const first = (k: number) => os.option_sets[k]?.items.find((it) => it.item_key === 'hospital_consult')?.dates.start ?? null;
  const mid = (k: number) => {
    const t = costs[k]?.totals.incl_indicative_hospital;
    return t === null || t === undefined ? null : (t.low_minor + t.high_minor) / 2;
  };
  // Only option i changed, so a remaining superlative can fail only against it.
  const beats = (k: number): boolean => {
    const label = os.option_sets[k]?.label_code;
    if (k === i) return false;
    if (label === 'EARLIEST') return first(i) !== null && first(k) !== null && (first(i) as string) < (first(k) as string);
    if (label === 'LOWEST_COST') return mid(i) !== null && mid(k) !== null && (mid(i) as number) < (mid(k) as number);
    return false;
  };
  if (changed.label_code !== 'CUSTOM' && os.option_sets.some((_, k) => beats(k))) out = toCustom(os, out, i);
  return out;
}

/** Applies one MOVE_ITEM_DATE step to the plan version `plan` (built from `os` and `comp`). Pure apart from the clock value passed in. */
export function moveItemDate(p: {
  /** API hook: `item_id` names the item exactly (the harness names it by option and item_key). */
  step: EvalScenarioActionStep & { item_id?: string };
  plan: RenderedPlan;
  os: OptionSets;
  comp: PlanComposition;
  cs: CandidateSet;
  request: PlanRequest;
  config: PipelineConfig;
  clock: string;
}): ItemEditResult {
  const { step } = p;
  if (step.action !== 'MOVE_ITEM_DATE') throw new UserEditError(`not a MOVE_ITEM_DATE step: ${step.action}`);
  const field = step.date_field;
  if (field !== 'start' && field !== 'end') throw new UserEditError('MOVE_ITEM_DATE needs date_field start or end');
  if ((step.new_date === undefined) === (step.offset_days === undefined)) throw new UserEditError('MOVE_ITEM_DATE needs exactly one of new_date or offset_days');

  const os = structuredClone(p.os);
  const i = optionIndex(os, step.option);
  const option = os.option_sets[i] as OptionSets['option_sets'][number];
  const target = step.item_id !== undefined ? option.items.find((it) => it.item_id === step.item_id) : option.items.filter((it) => it.item_key === step.item_key).sort((a, b) => (a.item_id < b.item_id ? -1 : 1))[0];
  // v1.5.1 (L-2): an item the version doesn't hold is a refusal, as for REMOVE_ITEM (API P9 404 ITEM_NOT_FOUND).
  if (target === undefined) return { plan: p.plan, optionSets: p.os, composition: p.comp, changes: [], moved_item_ids: [], refusal: 'ITEM_NOT_IN_VERSION' };

  // Reading check: the nights formula must reproduce the generator's quantities before anything moves.
  for (const it of option.items.filter((x) => x.type === 'ACCOMMODATION')) {
    const n = stayNights(it);
    if (n.nights_low !== it.quantities.nights_low || n.nights_high !== it.quantities.nights_high) {
      throw new UserEditError(`${it.item_id}: nights from dates (${n.nights_low}-${n.nights_high}) differ from the generator's quantities`);
    }
  }

  // 1. The moved field (earliest and latest).
  const d = target.dates;
  const earliest = field === 'start' ? d.start : d.end;
  const latest = field === 'start' ? (d.start_latest ?? d.start) : (d.end_latest ?? d.end);
  if (earliest === null || latest === null) throw new UserEditError(`MOVE_ITEM_DATE: ${target.item_id} has no ${field} date`);
  const dE = step.new_date !== undefined ? daysBetween(earliest, step.new_date) : (step.offset_days as number);
  const dL = step.new_date !== undefined ? daysBetween(latest, step.new_date) : (step.offset_days as number);
  const singleDate = d.start !== null && d.start === d.end && (d.start_latest ?? d.start) === (d.end_latest ?? d.end);
  const moved = new Set<string>([target.item_id]);
  if (field === 'start' || singleDate) {
    d.start = shift(d.start, dE);
    d.start_latest = shift(d.start_latest, dL);
  }
  if (field === 'end' || singleDate) {
    d.end = shift(d.end, dE);
    d.end_latest = shift(d.end_latest, dL);
  }

  // 2. Anchored items, one level: their start follows (anchor from the rendered plan).
  const renderedItems = p.plan.options.find((o) => o.option_id === option.option_set_id)?.items ?? [];
  for (const ri of renderedItems) {
    const a = ri.dates.anchor;
    if (a === null || a.item_id !== target.item_id || a.field !== field || ri.item_id === target.item_id) continue;
    const it = option.items.find((x) => x.item_id === ri.item_id);
    if (it === undefined) continue;
    it.dates.start = shift(it.dates.start, dE);
    it.dates.start_latest = shift(it.dates.start_latest, dL);
    moved.add(it.item_id);
  }

  // v1.5.1 (L-2, X-5; API P9 422 INVALID_RANGE): an edit that leaves a moved item ending before it starts (negative
  // nights on a stay) is refused, never a harness error; nothing changes.
  const backwards = (a: IsoDate | null | undefined, b: IsoDate | null | undefined) => a !== null && a !== undefined && b !== null && b !== undefined && a > b;
  if (option.items.some((it) => moved.has(it.item_id) && (backwards(it.dates.start, it.dates.end) || backwards(it.dates.start_latest, it.dates.end_latest)))) {
    return { plan: p.plan, optionSets: p.os, composition: p.comp, changes: [], moved_item_ids: [], refusal: 'INVALID_RANGE' };
  }

  // 3. Stay nights follow the dates.
  for (const it of option.items) {
    if (it.type !== 'ACCOMMODATION' || !moved.has(it.item_id)) continue;
    const n = stayNights(it);
    if (n.nights_low < 0 || n.nights_high < 0) return { plan: p.plan, optionSets: p.os, composition: p.comp, changes: [], moved_item_ids: [], refusal: 'INVALID_RANGE' };
    it.quantities.nights_low = n.nights_low;
    it.quantities.nights_high = n.nights_high;
  }

  // 4. Cost and USER_EDIT rules; CONFLICT goes on the moved item (G-21 reading).
  const picks = picksOf(os, p.comp);
  let { costs, runs } = costAndRules({ os, cs: p.cs, request: p.request, picks, config: p.config, computedAt: p.clock, context: 'USER_EDIT' });
  const run = runs[i] as RuleRun;
  if (run.results.some((r) => (r.outcome === 'WARN' || r.outcome === 'FLAG') && r.codes.includes('CONFLICT')) && !target.flags.includes('CONFLICT')) {
    target.flags.push('CONFLICT');
    ({ costs, runs } = costAndRules({ os, cs: p.cs, request: p.request, picks, config: p.config, computedAt: p.clock, context: 'USER_EDIT' }));
  }

  // 5. Labels after a user change (contracts v1.4 §7.2, PC-6).
  const comp = relabelAfterUserChange(os, p.comp, i, costs);

  // 6. Render the new version; 7. the change list.
  const { plan, changes } = renderUserVersion({ ...p, os, comp, costs, runs, editedItemIds: moved });
  return { plan, optionSets: os, composition: comp, changes, moved_item_ids: [...moved], refusal: null, costs };
}

/**
 * Renders a user version from edited option sets (WP-08 renderer, so warnings and texts come from
 * the same code as any plan): version + 1, created_by USER, edited_by USER on `editedItemIds`, no
 * AI trace. Returns it with the change list (evals README §4 `changes`, = PlanDiff.v1 changes); an
 * item that was removed or added shows as provider_ref and cost changes to or from null (PC-10).
 */
export function renderUserVersion(p: {
  plan: RenderedPlan;
  os: OptionSets;
  comp: PlanComposition;
  cs: CandidateSet;
  request: PlanRequest;
  config: PipelineConfig;
  clock: string;
  costs: OptionCost[];
  runs: RuleRun[];
  editedItemIds: ReadonlySet<string>;
}): { plan: RenderedPlan; changes: Change[] } {
  const rendered = renderPlan({
    ids: { plan_id: p.plan.plan_id, itinerary_id: p.plan.itinerary_id, ai_trace_id: null },
    created_at: p.clock,
    review_state: p.plan.review_state,
    request: structuredClone(p.request),
    candidateSet: p.cs,
    optionSets: p.os,
    composition: p.comp,
    costs: p.costs,
    runs: p.runs,
    generated_by: p.plan.generated_by,
    validation: p.plan.validation,
    config: p.config.render,
  });
  rendered.version = p.plan.version + 1;
  rendered.parent_version = p.plan.version;
  rendered.created_by = 'USER';
  for (const o of rendered.options) for (const it of o.items) if (p.editedItemIds.has(it.item_id)) it.edited_by = 'USER';

  const changes: Change[] = [];
  for (const o of rendered.options) {
    const before = p.plan.options.find((x) => x.option_id === o.option_id);
    for (const it of o.items) {
      const b = before?.items.find((x) => x.item_id === it.item_id);
      if (b === undefined) {
        changes.push({ option_id: o.option_id, item_id: it.item_id, field: 'provider_ref', before: null, after: it.provider_ref });
        changes.push({ option_id: o.option_id, item_id: it.item_id, field: 'cost', before: null, after: it.cost });
        continue;
      }
      if (!isDeepStrictEqual(b.dates, it.dates)) changes.push({ option_id: o.option_id, item_id: it.item_id, field: 'dates', before: b.dates, after: it.dates });
      if (!isDeepStrictEqual(b.cost, it.cost)) changes.push({ option_id: o.option_id, item_id: it.item_id, field: 'cost', before: b.cost, after: it.cost });
      if (b.provider_ref !== it.provider_ref) changes.push({ option_id: o.option_id, item_id: it.item_id, field: 'provider_ref', before: b.provider_ref, after: it.provider_ref });
    }
    for (const b of before?.items ?? []) {
      if (o.items.some((it) => it.item_id === b.item_id)) continue;
      changes.push({ option_id: o.option_id, item_id: b.item_id, field: 'provider_ref', before: b.provider_ref, after: null });
      changes.push({ option_id: o.option_id, item_id: b.item_id, field: 'cost', before: b.cost, after: null });
    }
  }
  return { plan: rendered, changes };
}

// ---------------------------------------------------------------------------------
// PC-10 (contracts v1.5 README §7.4): REMOVE_ITEM and ADD_ITEM, with their limits.

/** Why an item edit is refused (contracts v1.5 §7.4; API: 422 with this reason, or 409 for ITEM_LOCKED and EDIT_BLOCKED). */
export type EditRefusal =
  | 'HOSPITAL_DECIDES'
  | 'REQUIRED_BY_RULES'
  | 'NEEDED_FOR_DATES'
  | 'SET_BY_CODE'
  | 'ITEM_LOCKED'
  | 'NOT_IN_OPTION'
  | 'ALREADY_PRESENT'
  | 'CANDIDATE_NOT_LISTED'
  | 'EDIT_BLOCKED'
  // v1.5.1 (L-2): REMOVE_ITEM of an item the version doesn't hold (API 404 ITEM_NOT_FOUND).
  | 'ITEM_NOT_IN_VERSION'
  // v1.5.1 (L-2, X-5): a MOVE_ITEM_DATE that leaves an item ending before it starts, e.g. negative nights (API 422 INVALID_RANGE).
  | 'INVALID_RANGE';

/** Item keys a user may remove (contracts v1.5 §7.4): services the traveller may arrange or decline (one list, in core: R-7). */
export const REMOVABLE_ITEM_KEYS: readonly string[] = CORE_REMOVABLE_ITEM_KEYS;

/** Every other item key, and why it is not removable (contracts v1.5 §7.4 table). */
export const NOT_REMOVABLE: Readonly<Record<string, EditRefusal>> = Object.freeze({
  hospital_consult: 'HOSPITAL_DECIDES',
  hospital_treatment: 'HOSPITAL_DECIDES',
  followup: 'HOSPITAL_DECIDES',
  visa: 'REQUIRED_BY_RULES',
  interpreter: 'REQUIRED_BY_RULES',
  flight_out: 'NEEDED_FOR_DATES',
  flight_return: 'NEEDED_FOR_DATES',
  ground_travel_out: 'NEEDED_FOR_DATES',
  ground_travel_return: 'NEEDED_FOR_DATES',
  stay_pre: 'NEEDED_FOR_DATES',
  stay_recovery: 'NEEDED_FOR_DATES',
  stay_attendant_inpatient: 'NEEDED_FOR_DATES',
  package_fee: 'SET_BY_CODE',
  contingency: 'SET_BY_CODE',
});

/** A REMOVE_ITEM or ADD_ITEM step (EvalScenario v1.3: option, item_key; ADD_ITEM may name candidate_id). */
export type ItemEditStep = { kind: 'action'; action: 'REMOVE_ITEM' | 'ADD_ITEM'; option?: string; item_key?: string; candidate_id?: string; /** API hook: the item by ID. */ item_id?: string };

export type ItemEditResult = EditResult & { refusal: EditRefusal | null };

type ItemEditInput = {
  step: ItemEditStep;
  plan: RenderedPlan;
  os: OptionSets;
  comp: PlanComposition;
  cs: CandidateSet;
  request: PlanRequest;
  config: PipelineConfig;
  clock: string;
  /** ADD_ITEM: the generator's option sets and the plan of the compose run (step 0), which define what can come back. */
  origin?: { os: OptionSets; plan: RenderedPlan };
};

function refused(p: ItemEditInput, refusal: EditRefusal): ItemEditResult {
  return { plan: p.plan, optionSets: p.os, composition: p.comp, changes: [], moved_item_ids: [], refusal };
}

/** Cost, USER_EDIT rules, labels and render after an item edit on option i; a rule BLOCK on any option refuses it (EDIT_BLOCKED). */
function finishItemEdit(p: ItemEditInput, os: OptionSets, comp: PlanComposition, i: number, edited: ReadonlySet<string>): ItemEditResult {
  const { costs, runs } = costAndRules({ os, cs: p.cs, request: p.request, picks: picksOf(os, comp), config: p.config, computedAt: p.clock, context: 'USER_EDIT' });
  if (runs.some((r) => r.blocked.length > 0)) return refused(p, 'EDIT_BLOCKED');
  const relabelled = relabelAfterUserChange(os, comp, i, costs);
  const { plan, changes } = renderUserVersion({ ...p, os, comp: relabelled, costs, runs, editedItemIds: edited });
  return { plan, optionSets: os, composition: relabelled, changes, moved_item_ids: [...edited], refusal: null, costs };
}

/**
 * REMOVE_ITEM (contracts v1.5 §7.4). Only REMOVABLE_ITEM_KEYS, unlocked. The item, its slot and
 * the slot's selection leave the option (so no rule reads the slot's rank-1 candidate and no
 * "Why this?" line names it); an item anchored to it keeps its dates. Cost recomputes, rules run
 * in USER_EDIT, the option relabels (§7.2).
 */
export function removeItem(p: ItemEditInput): ItemEditResult {
  if (p.step.action !== 'REMOVE_ITEM') throw new UserEditError(`not a REMOVE_ITEM step: ${p.step.action}`);
  const os = structuredClone(p.os);
  const i = optionIndex(os, p.step.option);
  const option = os.option_sets[i] as OptionSets['option_sets'][number];
  const key = String(p.step.item_key);
  const target = p.step.item_id !== undefined ? option.items.find((it) => it.item_id === p.step.item_id) : option.items.filter((it) => it.item_key === key).sort((a, b) => (a.item_id < b.item_id ? -1 : 1))[0];
  // v1.5.1 (L-2): an item the version doesn't hold (already removed, never planned, or equipment, which the generator never
  // emits) is a refusal, checked before the removable-key table, never a harness error.
  if (target === undefined) return refused(p, 'ITEM_NOT_IN_VERSION');
  if (!REMOVABLE_ITEM_KEYS.includes(key)) return refused(p, NOT_REMOVABLE[key] ?? 'SET_BY_CODE');
  const rendered = p.plan.options.find((o) => o.option_id === option.option_set_id)?.items.find((it) => it.item_id === target.item_id);
  if (rendered?.locked === true) return refused(p, 'ITEM_LOCKED');
  option.items = option.items.filter((it) => it.item_id !== target.item_id);
  const slot = option.slots.find((s) => s.item_id === target.item_id);
  option.slots = option.slots.filter((s) => s.item_id !== target.item_id);
  const comp = structuredClone(p.comp);
  const entry = comp.options.find((c) => c.option_set_id === option.option_set_id);
  if (entry !== undefined && slot !== undefined) entry.selections = entry.selections.filter((s) => s.slot !== slot.slot);
  return finishItemEdit(p, os, comp, i, new Set());
}

/**
 * ADD_ITEM (contracts v1.5 §7.4). Puts back an item the generator planned for this option (its
 * compose run's OptionSets) that the version lacks, with `candidate_id` from that slot's top 3
 * (default rank 1). Dates are the generator's, and an anchored start follows its anchor item's
 * current date (one level, as §7.1). No reason code is added without the model, so no "Why
 * this?" line. Cost recomputes, rules run in USER_EDIT, the option relabels (§7.2).
 */
export function addItem(p: ItemEditInput): ItemEditResult {
  if (p.step.action !== 'ADD_ITEM') throw new UserEditError(`not an ADD_ITEM step: ${p.step.action}`);
  if (p.origin === undefined) throw new UserEditError('ADD_ITEM needs the compose run\'s option sets and plan');
  const os = structuredClone(p.os);
  const i = optionIndex(os, p.step.option);
  const option = os.option_sets[i] as OptionSets['option_sets'][number];
  const key = String(p.step.item_key);
  const originOption = p.origin.os.option_sets.find((o) => o.option_set_id === option.option_set_id);
  const planned = p.step.item_id !== undefined ? originOption?.items.find((it) => it.item_id === p.step.item_id) : originOption?.items.filter((it) => it.item_key === key).sort((a, b) => (a.item_id < b.item_id ? -1 : 1))[0];
  if (planned === undefined || originOption === undefined) return refused(p, 'NOT_IN_OPTION');
  if (option.items.some((it) => it.item_id === planned.item_id)) return refused(p, 'ALREADY_PRESENT');
  const slot = originOption.slots.find((s) => s.item_id === planned.item_id);
  const candidate = slot === undefined ? undefined : p.step.candidate_id === undefined ? [...slot.candidates].sort((a, b) => a.rank - b.rank)[0] : slot.candidates.find((c) => c.candidate_id === p.step.candidate_id);
  if (slot !== undefined && candidate === undefined) return refused(p, 'CANDIDATE_NOT_LISTED');

  const item = structuredClone(planned);
  // An anchored start follows its anchor item's current date (one level), as a MOVE_ITEM_DATE follower would. A service
  // a P10 recompose left out (R-7) is not in that version's plan: its anchor is the one the renderer gives it in the
  // generator's option.
  const shown = p.origin.plan.options.find((o) => o.option_id === option.option_set_id)?.items.find((it) => it.item_id === item.item_id);
  const anchor = shown === undefined ? itemAnchor(originOption, item) : shown.dates.anchor;
  if (anchor !== null) {
    const was = originOption.items.find((it) => it.item_id === anchor.item_id)?.dates;
    const now = option.items.find((it) => it.item_id === anchor.item_id)?.dates;
    const field = anchor.field === 'end' ? 'end' : 'start';
    const latest = anchor.field === 'end' ? 'end_latest' : 'start_latest';
    if (was !== undefined && now !== undefined && was[field] !== null && now[field] !== null) {
      item.dates.start = shift(item.dates.start, daysBetween(was[field] as IsoDate, now[field] as IsoDate));
      const wl = was[latest] ?? was[field];
      const nl = now[latest] ?? now[field];
      if (wl !== null && nl !== null) item.dates.start_latest = shift(item.dates.start_latest, daysBetween(wl, nl));
    }
  }
  const order = (id: string) => originOption.items.findIndex((it) => it.item_id === id);
  option.items = [...option.items, item].sort((a, b) => order(a.item_id) - order(b.item_id));
  const comp = structuredClone(p.comp);
  if (slot !== undefined && candidate !== undefined) {
    const slotOrder = (s: string) => originOption.slots.findIndex((x) => x.slot === s);
    option.slots = [...option.slots, structuredClone(slot)].sort((a, b) => slotOrder(a.slot) - slotOrder(b.slot));
    const entry = comp.options.find((c) => c.option_set_id === option.option_set_id);
    if (entry !== undefined) {
      entry.selections = [...entry.selections, { slot: slot.slot, candidate_id: candidate.candidate_id, reason_codes: [] }].sort((a, b) => slotOrder(a.slot) - slotOrder(b.slot));
    }
  }
  return finishItemEdit(p, os, comp, i, new Set([item.item_id]));
}
