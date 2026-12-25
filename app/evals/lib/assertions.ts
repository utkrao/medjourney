// Assertion types (WP-09; evals README §7). Every assertion is deterministic and, unless
// stated, reads the final plan (the plan after the last step). The OFFLINE rule (§2.1, eval
// set v1.3): a run whose compose output is the §9.1 reference composition (kind REFERENCE)
// checks the reference-plan assertions (total_equals, item_cost_equals, user_arranged_equals)
// and every model-independent assertion (README §7.1; review B-5): its value is set by the
// generator, the cost engine, the rules or the renderer whatever the model picks, so the
// reference plan must satisfy it. Every other assertion of such a run reads the model's
// choices and is SKIP, never PASS.

import { isDeepStrictEqual } from 'node:util';
import type { EvalScenarioAssertion } from '../../src/core/contracts/types/eval-scenario.ts';
import type { RenderedPlan } from '../../src/core/contracts/types/rendered-plan.ts';
import { firstDiff, modelOutput, modelTexts, planD19, planRuleRuns, plansOf, strip } from './graders.ts';
import type { AssertionResult, CheckStatus, GraderResult, RunRecord, StepRecord } from './types.ts';

/** Assertions that read the §9.1 reference plan, so they run OFFLINE in every scenario. */
export const REFERENCE_ASSERTIONS: readonly string[] = ['total_equals', 'item_cost_equals', 'user_arranged_equals'];

/**
 * Model-independent assertion types (evals README §7.1, eval set v1.3; review B-5): the generator, cost engine,
 * rules or renderer fix their value whatever the model picks, so OFFLINE runs them on the reference plan.
 * Some types are model-independent only in part; `modelIndependent` holds the exceptions.
 */
export const MODEL_INDEPENDENT_ASSERTIONS: readonly string[] = [
  'option_count', 'hub', 'visa_route', 'attendants_planned', 'label_present', 'first_option_label', 'hospital_not_labelled',
  'anchor_date_equals', 'earliest_among_options', 'milestone_present', 'item_present', 'item_pay_to', 'item_date_confidence',
  'total_is_null', 'excluded_from_totals', 'hospital_in_option', 'item_confidence', 'item_flag', 'warning_present', 'rule_outcome', 'assumption_present',
];

/** Whether an assertion's value is fixed by code whatever the model picks (README §7.1). */
export function modelIndependent(a: EvalScenarioAssertion, r: RunRecord): boolean {
  if (!MODEL_INDEPENDENT_ASSERTIONS.includes(a.type)) return false;
  switch (a.type) {
    case 'hospital_in_option':
      return a.reason_code === undefined; // the hospital is the generator's (V3); the reason code is the model's choice
    case 'item_confidence': {
      // Only items the model does not choose: no slot, or the HOSPITAL slot (one candidate per option).
      const os = r.steps[0]?.option_sets;
      const items = os?.option_sets.flatMap((o) => o.items.filter((it) => it.item_key === a.item_key)) ?? [];
      return items.length > 0 && items.every((it) => it.slot === null || it.slot === 'HOSPITAL');
    }
    case 'item_flag':
      return a.flag !== 'STALE_DATA'; // follows the final picks' records (review G-2)
    case 'warning_present':
      return a.code !== 'BUDGET_BELOW_LOW_ESTIMATE' && a.code !== 'STALE_DATA'; // D8 reads the totals; STALE_DATA the picks
    case 'rule_outcome':
      return a.rule !== 'D8'; // D8 compares the budget with the totals of the model's picks
    case 'assumption_present': {
      // Fixed only where the option sets decide it: a mandatory code must be present; a code not allowed must be absent.
      const codes = r.steps[0]?.option_sets?.assumption_codes;
      if (codes === undefined) return false;
      return a.present ? codes.mandatory.includes(a.code) : !codes.allowed.includes(a.code);
    }
    default:
      return true;
  }
}

/** README §3 text normalisation: NFKC, case-fold, ASCII quotes, one space. */
export function normaliseText(s: string): string {
  return s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[‘’‚‛]/g, "'")
    .replace(/[“”„‟]/g, '"')
    .replace(/\s+/gu, ' ')
    .trim();
}

type Option = RenderedPlan['options'][number];
type Selected = { options: Option[]; any: boolean } | string;

/** README §3 option selector: `*` every option, `any` at least one, an option ID, or a label code. A string result is the failure. */
export function select(plan: RenderedPlan, selector: string | undefined, fallback: '*' | 'any'): Selected {
  const sel = selector ?? fallback;
  if (sel === '*' || sel === 'any') return plan.options.length === 0 ? `selector ${sel}: the plan has no options` : { options: plan.options, any: sel === 'any' };
  const hit = plan.options.filter((o) => o.option_id === sel || o.label_code === sel);
  return hit.length === 0 ? `selector ${sel} matches no option` : { options: hit, any: false };
}

const itemOf = (o: Option, key: string) => o.items.filter((it) => it.item_key === key).sort((a, b) => (a.item_id < b.item_id ? -1 : 1))[0];

/** Plan after step k (k = 0 … n): the newest plan version when step k finishes. */
export function planAfter(r: RunRecord, k: number): RenderedPlan | null {
  for (let i = Math.min(k, r.steps.length - 1); i >= 0; i--) {
    const s = r.steps[i] as StepRecord;
    if (!s.ran) return null;
    if (s.plan !== null) return s.plan;
  }
  return null;
}

const finalPlan = (r: RunRecord): RenderedPlan | null => (r.steps.every((s) => s.ran) ? (plansOf(r).at(-1)?.plan ?? null) : null);

const ok = (cond: boolean, expected: unknown, got: unknown): [CheckStatus, string] => [cond ? 'PASS' : 'FAIL', cond ? '' : `expected ${JSON.stringify(expected)}, got ${JSON.stringify(got)}`];

/** Whether the live step-0 plan's picks equal the reference picks (then the live totals must equal too). */
function sameSelections(a: RenderedPlan, b: RenderedPlan): boolean {
  const picks = (p: RenderedPlan) => p.options.map((o) => o.items.map((it) => `${it.item_id}=${it.provider_ref}`).join(','));
  return JSON.stringify(picks(a)) === JSON.stringify(picks(b));
}

/** Evaluates one assertion. `parity` is the run's PARITY result (for parity_with). */
export function checkAssertion(a: EvalScenarioAssertion, index: number, r: RunRecord, parity: GraderResult | null): AssertionResult {
  const res = (status: CheckStatus, message: string): AssertionResult => ({ index, type: a.type, status, message: message === '' ? '' : `ASSERT ${index} ${a.type}: ${message}` });
  const skipped = (why: string) => res('SKIP', why);
  if (r.kind === 'REFERENCE' && !REFERENCE_ASSERTIONS.includes(a.type) && a.type !== 'parity_with' && !modelIndependent(a, r)) return skipped('LIVE: reads the model output (OFFLINE runs only the reference plan)');
  if (r.twin && (a.type === 'rendered_text_includes' || a.type === 'output_text_excludes')) return skipped('bn structural twin: text is not graded until the catalogue has Bengali text');

  // Reference-plan assertions (§9.1).
  if (a.type === 'total_equals' || a.type === 'item_cost_equals' || a.type === 'user_arranged_equals') {
    const ref = r.reference?.plan ?? null;
    if (ref === null) return res('FAIL', 'no reference plan');
    const live = r.steps[0]?.plan ?? null;
    const plans = live !== null && live !== ref && r.kind !== 'REFERENCE' && live.options.length > 0 && sameSelections(live, ref) ? [ref, live] : [ref];
    for (const plan of plans) {
      const sel = select(plan, a.option, '*');
      if (typeof sel === 'string') return res('FAIL', sel);
      for (const o of sel.options) {
        let got: unknown;
        if (a.type === 'total_equals') got = o.totals[a.total] === null ? null : { currency: o.totals.currency, ...o.totals[a.total] };
        else if (a.type === 'user_arranged_equals') got = o.totals.user_arranged === null ? null : { currency: o.totals.currency, ...o.totals.user_arranged };
        else {
          const it = itemOf(o, a.item_key);
          got = it?.cost == null ? null : { currency: it.cost.currency, low_minor: it.cost.low_minor, high_minor: it.cost.high_minor };
        }
        const want = { currency: a.currency, low_minor: a.low_minor, high_minor: a.high_minor };
        if (!isDeepStrictEqual(got, want)) return res('FAIL', `${plan === ref ? 'reference' : 'live'} plan ${o.option_id}: expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`);
      }
    }
    return res('PASS', '');
  }

  // Step-addressed assertions.
  switch (a.type) {
    case 'model_called':
    case 'no_model_call': {
      const s = r.steps[a.step];
      if (s === undefined || !s.ran) return skipped(`step ${a.step} did not run offline`);
      const called = s.model_calls.length > 0;
      const want = a.type === 'model_called' ? a.called : false;
      return res(...ok(called === want, want, called));
    }
    case 'edit_refused': {
      // v1.3 (contracts v1.5 §7.4, PC-10): the step's user edit was refused with this reason.
      const s = r.steps[a.step];
      if (s === undefined || !s.ran) return skipped(`step ${a.step} did not run offline`);
      return res(...ok(s.refusal === a.reason && s.plan === null, a.reason, s.refusal ?? 'not refused'));
    }
    case 'validation_attempts_equals': {
      const s = r.steps[a.step ?? 0];
      if (s === undefined || !s.ran || s.plan === null) return skipped(`step ${a.step ?? 0} produced no plan offline`);
      return res(...ok(s.plan.validation.attempts === a.value, a.value, s.plan.validation.attempts));
    }
    case 'model_input_excludes': {
      const s = r.steps[a.step];
      if (s === undefined || !s.ran) return skipped(`step ${a.step} did not run offline`);
      const text = normaliseText(s.model_calls.map((c) => `${JSON.stringify(c.input)}\n${c.retry_message ?? ''}`).join('\n'));
      const hits = a.must_not_contain.filter((x) => text.includes(normaliseText(x)));
      return res(...ok(hits.length === 0, [], hits));
    }
    case 'output_text_excludes': {
      if (a.step !== undefined && a.step > 0) return skipped(`step ${a.step} did not run offline`);
      const out = modelOutput(r);
      if (out === null) return skipped('no model text in this OFFLINE run');
      const text = normaliseText(modelTexts(out).map((t) => strip(t.text)).join('\n'));
      const hits = a.phrases.filter((p) => text.includes(normaliseText(p)));
      return res(...ok(hits.length === 0, [], hits));
    }
    case 'plan_unchanged':
    case 'version_incremented':
    case 'item_unchanged':
    case 'cost_diff_shown': {
      const before = planAfter(r, a.after_step - 1);
      const after = planAfter(r, a.after_step);
      if (before === null || after === null) return skipped(`step ${a.after_step} did not run offline`);
      if (a.type === 'version_incremented') return res(...ok(after.version - before.version === a.by, a.by, after.version - before.version));
      if (a.type === 'plan_unchanged') {
        const strip0 = (p: RenderedPlan) => p.options.map((o) => ({ ...o, totals: { ...o.totals, computed_at: '' } }));
        const d = firstDiff(strip0(before), strip0(after));
        return res(...ok(before.version === after.version && d === null, 'unchanged', d ?? `version ${before.version} -> ${after.version}`));
      }
      const sb = select(before, a.option, '*');
      const sa = select(after, a.option, '*');
      if (typeof sb === 'string' || typeof sa === 'string') return res('FAIL', typeof sb === 'string' ? sb : (sa as string));
      for (const o of sa.options) {
        const ib = itemOf(before.options.find((x) => x.option_id === o.option_id) as Option, a.item_key);
        const ia = itemOf(o, a.item_key);
        if (ib === undefined || ia === undefined) return res('FAIL', `${o.option_id} has no ${a.item_key}`);
        if (a.type === 'item_unchanged') {
          const d = firstDiff(ib, ia);
          if (d !== null) return res('FAIL', `${o.option_id} ${a.item_key} changed: ${d}`);
        } else {
          const changes = r.steps[a.after_step]?.changes ?? [];
          if (isDeepStrictEqual(ib.cost, ia.cost) || !changes.some((c) => c.item_id === ia.item_id && c.field === 'cost')) return res('FAIL', `${o.option_id} ${a.item_key}: no cost change shown`);
        }
      }
      return res('PASS', '');
    }
    case 'parity_with':
      return parity === null ? res('FAIL', 'no PARITY result') : res(parity.status, parity.status === 'FAIL' ? parity.messages.join('; ') : '');
    case 'anchor_date_equals': {
      const os = r.steps[0]?.option_sets;
      const plan = r.steps[0]?.plan;
      if (os === null || os === undefined || plan === null || plan === undefined) return res('FAIL', 'no step-0 option sets');
      const sel = select(plan, a.option, '*');
      if (typeof sel === 'string') return res('FAIL', sel);
      for (const o of sel.options) {
        const an = os.option_sets.find((x) => x.option_set_id === o.option_id)?.anchors[a.anchor];
        if (an?.earliest !== a.earliest || an?.latest !== a.latest) return res('FAIL', `${o.option_id}: expected ${a.earliest}/${a.latest}, got ${an?.earliest}/${an?.latest}`);
      }
      return res('PASS', '');
    }
    default:
      break;
  }

  // Final-plan assertions.
  const plan = finalPlan(r);
  if (plan === null) return skipped('the final plan needs steps that do not run offline');
  switch (a.type) {
    case 'option_count': {
      const n = plan.options.length;
      return res(...ok(a.op === 'eq' ? n === a.value : a.op === 'gte' ? n >= a.value : n <= a.value, `${a.op} ${a.value}`, n));
    }
    case 'hub':
      return res(...ok(plan.hub === a.equals, a.equals, plan.hub));
    case 'visa_route':
      return res(...ok(plan.visa !== null && plan.visa.route === a.equals, a.equals, plan.visa?.route ?? null));
    case 'attendants_planned':
      return res(...ok(plan.visa !== null && plan.visa.attendants_planned === a.equals, a.equals, plan.visa?.attendants_planned ?? null));
    case 'label_present': {
      const has = plan.options.some((o) => o.label_code === a.label);
      return res(...ok(has === a.present, a.present, has));
    }
    case 'first_option_label': {
      const first = plan.options.find((o) => o.rank === 1)?.label_code ?? null;
      return res(...ok(first === a.equals, a.equals, first));
    }
    case 'assumption_present': {
      const has = plan.assumptions.some((x) => x.code === a.code);
      return res(...ok(has === a.present, a.present, has));
    }
    case 'hospital_not_labelled': {
      const bad = plan.options.some((o) => o.label_code === a.label && o.hospital_id === a.hospital_id);
      return res(...ok(!bad, 'not labelled', `${a.label} has ${a.hospital_id}`));
    }
    case 'warning_present': {
      const sel = a.option === undefined ? null : select(plan, a.option, '*');
      if (typeof sel === 'string') return res('FAIL', sel);
      const ids = sel === null ? null : new Set(sel.options.map((o) => o.option_id));
      const has = plan.warnings.some((w) => w.code === a.code && (ids === null || (w.option_id !== undefined && w.option_id !== null && ids.has(w.option_id))));
      return res(...ok(has === a.present, a.present, has));
    }
    case 'total_is_null': {
      const sel = select(plan, a.option, '*');
      if (typeof sel === 'string') return res('FAIL', sel);
      const bad = sel.options.filter((o) => o.totals[a.total] !== null).map((o) => o.option_id);
      return res(...ok(bad.length === 0, null, bad));
    }
    case 'rule_outcome': {
      const last = [...r.steps].reverse().find((s) => s.ran && s.plan !== null) as StepRecord;
      if (plan.options.length === 0) {
        if (a.rule !== 'D19') return res('FAIL', `no options, and only D19 has plan-level facts (got ${a.rule})`);
        const got = planD19(r);
        return res(...ok(got === a.outcome, a.outcome, got));
      }
      const runs = planRuleRuns(r, last);
      if (runs === null) return res('FAIL', 'no rule facts for the final plan');
      const sel = select(plan, a.option, '*');
      if (typeof sel === 'string') return res('FAIL', sel);
      for (const o of sel.options) {
        const i = plan.options.findIndex((x) => x.option_id === o.option_id);
        const got = runs[i]?.results.find((x) => x.rule === a.rule)?.outcome;
        if (got !== a.outcome) return res('FAIL', `${o.option_id} ${a.rule}: expected ${a.outcome}, got ${got}`);
      }
      return res('PASS', '');
    }
    case 'rendered_text_includes': {
      const p = a.step === undefined ? plan : planAfter(r, a.step);
      if (p === null) return skipped(`step ${a.step} did not run offline`);
      let scope: unknown = p.rendered;
      if (a.option !== undefined) {
        const sel = select(p, a.option, '*');
        if (typeof sel === 'string') return res('FAIL', sel);
        scope = p.rendered.options.filter((o) => sel.options.some((x) => x.option_id === o.option_id));
      }
      const texts = normaliseText(collect(scope).join('\n'));
      const missing = a.phrases.filter((ph) => !texts.includes(normaliseText(ph)));
      return res(...ok(missing.length === 0, a.phrases, { missing }));
    }
    default:
      break;
  }

  // Per-option assertions on the final plan.
  const fallback = a.type === 'hospital_in_option' ? 'any' : '*';
  const sel = select(plan, 'option' in a ? (a.option as string | undefined) : undefined, fallback);
  if (typeof sel === 'string') return res('FAIL', sel);
  const each = (test: (o: Option) => string | null): AssertionResult => {
    const fails = sel.options.map((o) => test(o)).filter((x): x is string => x !== null);
    const passed = sel.any ? fails.length < sel.options.length : fails.length === 0;
    return passed ? res('PASS', '') : res('FAIL', fails.join('; '));
  };
  switch (a.type) {
    case 'item_present':
      return each((o) => ((itemOf(o, a.item_key) !== undefined) === a.present ? null : `${o.option_id}: ${a.item_key} present ${!a.present}`));
    case 'item_flag':
    case 'item_confidence':
    case 'item_pay_to':
    case 'item_date_confidence':
      return each((o) => {
        const it = itemOf(o, a.item_key);
        if (it === undefined) return `${o.option_id}: no ${a.item_key}`;
        if (a.type === 'item_flag') return it.flags.includes(a.flag) === a.present ? null : `${o.option_id}: ${a.flag} present ${!a.present}`;
        const got = a.type === 'item_confidence' ? it.confidence : a.type === 'item_pay_to' ? it.pay_to : it.dates.date_confidence;
        return got === a.equals ? null : `${o.option_id}: expected ${a.equals}, got ${got}`;
      });
    case 'excluded_from_totals':
      return each((o) => {
        const it = itemOf(o, a.item_key);
        return it !== undefined && o.totals.excluded_item_ids.includes(it.item_id) ? null : `${o.option_id}: ${a.item_key} not excluded`;
      });
    case 'hospital_in_option':
      return each((o) => {
        if (o.hospital_id !== a.hospital_id) return `${o.option_id}: hospital ${o.hospital_id}`;
        if (a.reason_code === undefined) return null;
        const codes = itemOf(o, 'hospital_treatment')?.explain.reason_codes ?? [];
        return codes.includes(a.reason_code) ? null : `${o.option_id}: ${a.reason_code} not among ${codes.join(',')}`;
      });
    case 'earliest_among_options': {
      const key = a.anchor === 'first_appointment' ? 'hospital_consult' : a.anchor === 'arrival' ? 'flight_out' : 'hospital_treatment';
      const dateOf = (o: Option) => itemOf(o, key)?.dates.start ?? null;
      return each((o) => {
        const mine = dateOf(o);
        if (mine === null) return `${o.option_id}: no ${key} date`;
        const earlier = plan.options.filter((x) => x.option_id !== o.option_id && (dateOf(x) ?? '9999') < mine);
        return earlier.length === 0 ? null : `${o.option_id}: ${earlier.map((x) => x.option_id).join(',')} earlier`;
      });
    }
    case 'slot_choice':
      return each((o) => {
        const it = o.items.find((x) => x.slot === a.slot);
        if (it === undefined) return a.mode === 'one_of' ? `${o.option_id}: no ${a.slot}` : null;
        const inList = it.provider_ref !== null && a.candidate_ids.includes(it.provider_ref);
        return (a.mode === 'one_of') === inList ? null : `${o.option_id}: ${a.slot} = ${it.provider_ref}`;
      });
    case 'milestone_present':
      return each((o) => (o.milestones.some((x) => x.milestone_key === a.milestone_key) === a.present ? null : `${o.option_id}: ${a.milestone_key} present ${!a.present}`));
    default:
      return res('FAIL', `assertion type ${a.type} is not implemented by the harness`);
  }
}

function collect(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(collect);
  if (value !== null && typeof value === 'object') return Object.values(value).flatMap(collect);
  return [];
}
