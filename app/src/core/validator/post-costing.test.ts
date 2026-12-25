// Stage 2: V5, V12 and V16 as pure checks over injected rule results and costed totals
// (WP-07; brief: "V5 and V16 are pure checks over injected inputs"; WP-08 wires them).

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { RenderedPlan } from '../contracts/types/rendered-plan.ts';
import { readContract } from '../test-support/contracts.ts';
import { validate } from '../test-support/validator-deps.ts';
import { checkLabels, checkRules, type CostedOption, type RuleResult } from './post-costing.ts';
import { validatePostCosting } from './validator.ts';

const rendered = readContract('examples/RenderedPlan.E01.json') as RenderedPlan;
const stage1 = validate(readContract('examples/PlanComposition.E01.json'));

/** Costed options as the cost engine would hand them over, taken from RenderedPlan.E01. */
function costedE01(): CostedOption[] {
  return rendered.options.map((o) => ({
    option_id: o.option_id,
    label_code: o.label_code,
    incl_indicative_hospital: o.totals.incl_indicative_hospital,
    first_appointment: o.items.find((i) => i.item_key === 'hospital_consult')?.dates.start ?? null,
  }));
}

/** Rule results for E01: D3 FLAGs the unscheduled return on every option; the rest pass. */
function rulesE01(): RuleResult[] {
  const out: RuleResult[] = [{ option_id: null, rule: 'D19', outcome: 'NOT_APPLICABLE', codes: [] }];
  for (const o of ['opt_A', 'opt_B', 'opt_C']) {
    out.push({ option_id: o, rule: 'D3', outcome: 'FLAG', codes: ['RETURN_UNSCHEDULED'] });
    out.push({ option_id: o, rule: 'D14', outcome: 'PASS', codes: [] });
    out.push({ option_id: o, rule: 'D20', outcome: 'NOT_APPLICABLE', codes: [] });
  }
  return out;
}

describe('E01 end to end through both stages', () => {
  test('E01 passes stage 2; checks_run equals RenderedPlan.E01.validation.checks_run', () => {
    const r = validatePostCosting(stage1, { rule_results: rulesE01(), costed_options: costedE01() });
    assert.deepEqual(r.failures, []);
    assert.equal(r.passed, true);
    assert.deepEqual(r.checks_run, rendered.validation.checks_run);
  });

  test('stage 2 refuses a composition that failed stage 1 (README §5.2 rule 6)', () => {
    const failed = validate(readContract('examples/invalid/PlanComposition.E27-injection.json'));
    assert.throws(() => validatePostCosting(failed, { rule_results: [], costed_options: [] }), /only on a composition that passed V0-V14/);
  });
});

describe('V5 and V12: injected rule results', () => {
  const ids = ['opt_A', 'opt_B', 'opt_C'];
  test('a BLOCK of D1–D18 is V5:RULE_BLOCK on that option; FLAG, WARN, PASS and N/A are not failures', () => {
    const rules = rulesE01();
    rules.push({ option_id: 'opt_B', rule: 'D14', outcome: 'BLOCK', codes: ['VISA_LEAD_NOT_MET'] });
    rules.push({ option_id: 'opt_C', rule: 'D1', outcome: 'WARN', codes: ['ARRIVAL_TOO_LATE'] });
    assert.deepEqual(checkRules(rules, ids), [{ check: 'V5', code: 'RULE_BLOCK', path: '/options/1' }]);
    const r = validatePostCosting(stage1, { rule_results: rules, costed_options: costedE01() });
    assert.deepEqual(r.pairs, ['V5:RULE_BLOCK']);
  });

  test('a D19 BLOCK (plan level) is V12:HOLD_PLAN; a D20 BLOCK is V12:WAVE4_FLIGHTS_IN_PACKAGE; neither is also V5', () => {
    const rules: RuleResult[] = [
      { option_id: null, rule: 'D19', outcome: 'BLOCK', codes: ['HOLD_COUNTRY'] },
      { option_id: 'opt_A', rule: 'D20', outcome: 'BLOCK', codes: ['WAVE4_FLIGHTS_SELF_BOOKED'] },
      { option_id: 'opt_Z', rule: 'D2', outcome: 'BLOCK', codes: ['NIGHT_GAP'] },
    ];
    assert.deepEqual(checkRules(rules, ids), [
      { check: 'V12', code: 'HOLD_PLAN', path: '/options' },
      { check: 'V12', code: 'WAVE4_FLIGHTS_IN_PACKAGE', path: '/options/0' },
      { check: 'V5', code: 'RULE_BLOCK', path: '/options' },
    ]);
  });
});

describe('V16: labels still hold on costed totals and final dates', () => {
  const ids = ['opt_A', 'opt_B', 'opt_C'];
  test('E01 holds: C has the lowest incl. midpoint, B the earliest first appointment', () => {
    const c = costedE01();
    assert.deepEqual(c.map((o) => [o.label_code, o.first_appointment]), [['BALANCED', '2027-07-16'], ['EARLIEST', '2027-07-14'], ['LOWEST_COST', '2027-07-21']]);
    assert.deepEqual(checkLabels(c, ids), []);
  });

  test('LOWEST_COST is no longer the lowest after the picks → LABEL_NOT_SUPPORTED', () => {
    const c = costedE01();
    c[2]!.incl_indicative_hospital = { low_minor: 560000, high_minor: 790000 };
    assert.deepEqual(checkLabels(c, ids), [{ check: 'V16', code: 'LABEL_NOT_SUPPORTED', path: '/options/2' }]);
    assert.deepEqual(validatePostCosting(stage1, { rule_results: rulesE01(), costed_options: c }).pairs, ['V16:LABEL_NOT_SUPPORTED']);
  });

  test('a tie on the midpoint still holds; a different low/high with the same midpoint too', () => {
    const c = costedE01();
    c[0]!.incl_indicative_hospital = { low_minor: 453000, high_minor: 641000 };
    assert.deepEqual(checkLabels(c, ids), []);
    c[1]!.incl_indicative_hospital = { low_minor: 400000, high_minor: 694000 };
    assert.deepEqual(checkLabels(c, ids), []);
  });

  test('LOWEST_COST with an UNKNOWN hospital price fails; an UNKNOWN price elsewhere is left out of the comparison', () => {
    const c = costedE01();
    c[2]!.incl_indicative_hospital = null;
    assert.deepEqual(checkLabels(c, ids).map((f) => f.path), ['/options/2']);
    const d = costedE01();
    d[0]!.incl_indicative_hospital = null;
    assert.deepEqual(checkLabels(d, ids), []);
  });

  test('EARLIEST is no longer earliest, or has no date → LABEL_NOT_SUPPORTED; a tie holds', () => {
    const c = costedE01();
    c[1]!.first_appointment = '2027-07-17';
    assert.deepEqual(checkLabels(c, ids), [{ check: 'V16', code: 'LABEL_NOT_SUPPORTED', path: '/options/1' }]);
    c[1]!.first_appointment = null;
    assert.deepEqual(checkLabels(c, ids).map((f) => f.path), ['/options/1']);
    c[1]!.first_appointment = '2027-07-16';
    assert.deepEqual(checkLabels(c, ids), []);
    c[0]!.first_appointment = null;
    assert.deepEqual(checkLabels(c, ids), [], 'an option without a date is left out of the comparison');
  });

  test('an option missing from the composition order gets the /options path', () => {
    assert.deepEqual(checkLabels([{ option_id: 'opt_X', label_code: 'LOWEST_COST', incl_indicative_hospital: null, first_appointment: null }], ids), [{ check: 'V16', code: 'LABEL_NOT_SUPPORTED', path: '/options' }]);
  });
});
