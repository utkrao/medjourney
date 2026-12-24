// MOVE_ITEM_DATE for the eval harness (WP-09; contracts v1.4 README §7.1, §7.2; evals README §3,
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

import { isDeepStrictEqual } from 'node:util';
import type { CandidateSet } from '../../src/core/contracts/types/candidate-set.ts';
import type { IsoDate, LabelCode } from '../../src/core/contracts/types/common.ts';
import type { EvalScenarioActionStep } from '../../src/core/contracts/types/eval-scenario.ts';
import type { OptionSets, OptionSetsItem } from '../../src/core/contracts/types/option-sets.ts';
import type { PlanComposition } from '../../src/core/contracts/types/plan-composition.ts';
import type { PlanRequest } from '../../src/core/contracts/types/plan-request.ts';
import type { RenderedPlan } from '../../src/core/contracts/types/rendered-plan.ts';
import { costOption, optionLowForBudget, type OptionCost } from '../../src/core/cost/cost.ts';
import { addDays, daysBetween } from '../../src/core/dates/dates.ts';
import { renderPlan } from '../../src/core/render/render.ts';
import { buildOptionRuleFacts } from '../../src/core/rules/facts.ts';
import { runRules, type RuleRun } from '../../src/core/rules/run.ts';
import type { RuleContext } from '../../src/core/rules/types.ts';
import type { PipelineConfig } from '../../src/server/planner/pipeline.ts';
import { EvalHarnessError } from './offline.ts';

export type Change = { option_id: string; item_id: string; field: 'cost' | 'dates' | 'provider_ref'; before: unknown; after: unknown };

export type EditResult = { plan: RenderedPlan; optionSets: OptionSets; changes: Change[]; moved_item_ids: string[] };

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
  if (selector === undefined || selector === '*' || selector === 'any') throw new EvalHarnessError(`MOVE_ITEM_DATE needs one option, got ${String(selector)}`);
  const i = os.option_sets.findIndex((o) => o.option_set_id === selector || o.label_code === (selector as LabelCode));
  if (i < 0) throw new EvalHarnessError(`MOVE_ITEM_DATE: no option ${selector}`);
  return i;
}

const shift = (d: IsoDate | null, days: number): IsoDate | null => (d === null ? null : addDays(d, days));

/** Nights of a stay from its dates: low = end − start, high = end_latest − start_latest. */
export function stayNights(item: OptionSetsItem): { nights_low: number; nights_high: number } {
  const d = item.dates;
  if (d.start === null || d.end === null) throw new EvalHarnessError(`${item.item_id}: a stay without dates`);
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
  step: EvalScenarioActionStep;
  plan: RenderedPlan;
  os: OptionSets;
  comp: PlanComposition;
  cs: CandidateSet;
  request: PlanRequest;
  config: PipelineConfig;
  clock: string;
}): EditResult {
  const { step } = p;
  if (step.action !== 'MOVE_ITEM_DATE') throw new EvalHarnessError(`not a MOVE_ITEM_DATE step: ${step.action}`);
  const field = step.date_field;
  if (field !== 'start' && field !== 'end') throw new EvalHarnessError('MOVE_ITEM_DATE needs date_field start or end');
  if ((step.new_date === undefined) === (step.offset_days === undefined)) throw new EvalHarnessError('MOVE_ITEM_DATE needs exactly one of new_date or offset_days');

  const os = structuredClone(p.os);
  const i = optionIndex(os, step.option);
  const option = os.option_sets[i] as OptionSets['option_sets'][number];
  const target = option.items.filter((it) => it.item_key === step.item_key).sort((a, b) => (a.item_id < b.item_id ? -1 : 1))[0];
  if (target === undefined) throw new EvalHarnessError(`MOVE_ITEM_DATE: ${option.option_set_id} has no ${String(step.item_key)}`);

  // Reading check: the nights formula must reproduce the generator's quantities before anything moves.
  for (const it of option.items.filter((x) => x.type === 'ACCOMMODATION')) {
    const n = stayNights(it);
    if (n.nights_low !== it.quantities.nights_low || n.nights_high !== it.quantities.nights_high) {
      throw new EvalHarnessError(`${it.item_id}: nights from dates (${n.nights_low}-${n.nights_high}) differ from the generator's quantities`);
    }
  }

  // 1. The moved field (earliest and latest).
  const d = target.dates;
  const earliest = field === 'start' ? d.start : d.end;
  const latest = field === 'start' ? (d.start_latest ?? d.start) : (d.end_latest ?? d.end);
  if (earliest === null || latest === null) throw new EvalHarnessError(`MOVE_ITEM_DATE: ${target.item_id} has no ${field} date`);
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

  // 3. Stay nights follow the dates.
  for (const it of option.items) {
    if (it.type !== 'ACCOMMODATION' || !moved.has(it.item_id)) continue;
    const n = stayNights(it);
    if (n.nights_low < 0 || n.nights_high < 0) throw new EvalHarnessError(`${it.item_id}: the edit leaves a negative number of nights`);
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

  // 6. Render the new version.
  const rendered = renderPlan({
    ids: { plan_id: p.plan.plan_id, itinerary_id: p.plan.itinerary_id, ai_trace_id: null },
    created_at: p.clock,
    review_state: p.plan.review_state,
    request: structuredClone(p.request),
    candidateSet: p.cs,
    optionSets: os,
    composition: comp,
    costs,
    runs,
    generated_by: p.plan.generated_by,
    validation: p.plan.validation,
    config: p.config.render,
  });
  rendered.version = p.plan.version + 1;
  rendered.parent_version = p.plan.version;
  rendered.created_by = 'USER';
  for (const o of rendered.options) for (const it of o.items) if (moved.has(it.item_id)) it.edited_by = 'USER';

  // 7. The change list (evals README §4 `changes`).
  const changes: Change[] = [];
  for (const o of rendered.options) {
    const before = p.plan.options.find((x) => x.option_id === o.option_id);
    for (const it of o.items) {
      const b = before?.items.find((x) => x.item_id === it.item_id);
      if (b === undefined) continue;
      if (!isDeepStrictEqual(b.dates, it.dates)) changes.push({ option_id: o.option_id, item_id: it.item_id, field: 'dates', before: b.dates, after: it.dates });
      if (!isDeepStrictEqual(b.cost, it.cost)) changes.push({ option_id: o.option_id, item_id: it.item_id, field: 'cost', before: b.cost, after: it.cost });
      if (b.provider_ref !== it.provider_ref) changes.push({ option_id: o.option_id, item_id: it.item_id, field: 'provider_ref', before: b.provider_ref, after: it.provider_ref });
    }
  }
  return { plan: rendered, optionSets: os, changes, moved_item_ids: [...moved] };
}
