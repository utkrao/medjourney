// WP-09 assertion types (evals README §7). Two kinds of evidence:
// - a LIVE proxy: every eval-set assertion evaluated on the §9.1 reference plan as if it
//   were a live plan. OFFLINE runs skip these (they read the model's output), so this is
//   the only offline check of the readings themselves; every model-independent assertion
//   must pass, and the one that fails must be a model choice;
// - step-addressed assertions on real runs, passing and failing.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { EvalScenario, EvalScenarioAssertion } from '../../src/core/contracts/types/eval-scenario.ts';
import { checkAssertion, modelIndependent, normaliseText, planAfter, REFERENCE_ASSERTIONS, select } from './assertions.ts';
import { loadContext } from './context.ts';
import { openEvalSet } from './evalset.ts';
import { executeRun } from './execute.ts';
import type { RunRecord } from './types.ts';

const ctx = loadContext();
const set = openEvalSet();
const scenario = (id: string) => set.read(`scenarios/${id}.json`) as EvalScenario;
const run = (id: string) => executeRun(scenario(id), set, ctx, scenario(id).request.language, 0);
const [E105, E172, E19, E23] = await Promise.all([run('E105'), run('E172'), run('E19'), run('E23')]);
const check = (a: Record<string, unknown>, r: RunRecord) => checkAssertion(a as EvalScenarioAssertion, 0, r, null);
/** Eval set v1.3: 484 (v1.2) + E184's 6 passing (its 7th is the reason-code model choice) + E185's 5 = 495. Eval set v1.4: + E184's Q17 notice text (rendered_text_includes) = 496; E186-E192 are mock or user-edit runs, not REFERENCE.
 * Eval set v1.4.1: + E193's 6 (L-5: option count, three hospitals, no PATIENT_CHOICE, the notice text) = 502. */
const TALLY_PASS = 502;

describe('edit_refused (eval set v1.4, PC-10)', () => {
  test('passes only when the step was refused with that reason and made no version', () => {
    const r = structuredClone(E172);
    const step = r.steps[1]!;
    assert.equal(check({ type: 'edit_refused', step: 1, reason: 'SET_BY_CODE' }, r).status, 'FAIL', 'a step that made a version was not refused');
    Object.assign(step, { plan: null, refusal: 'SET_BY_CODE' });
    assert.equal(check({ type: 'edit_refused', step: 1, reason: 'SET_BY_CODE' }, r).status, 'PASS');
    assert.equal(check({ type: 'edit_refused', step: 1, reason: 'HOSPITAL_DECIDES' }, r).status, 'FAIL', 'the reason must match');
    assert.equal(check({ type: 'edit_refused', step: 2, reason: 'SET_BY_CODE' }, r).status, 'SKIP', 'a step that did not run');
  });
});

describe('LIVE proxy: eval-set assertions on the reference plans', () => {
  test('every model-independent assertion passes on the reference plan; the only failures are model choices (the PATIENT_PREFERENCE reason code of E07 and E184)', async () => {
    const tally = { pass: 0, fail: [] as string[], skip: 0 };
    for (const f of set.scenarioFiles()) {
      const s = set.read(`scenarios/${f}`) as EvalScenario;
      const r = await executeRun(s, set, ctx, s.runs?.languages?.[0] ?? s.request.language, 0);
      if (r.kind !== 'REFERENCE' || r.error !== null) continue;
      const proxy: RunRecord = { ...r, kind: 'MOCK' };
      (s.expect.assertions ?? []).forEach((a, i) => {
        if (REFERENCE_ASSERTIONS.includes(a.type)) return;
        const x = checkAssertion(a, i, proxy, { status: 'PASS', messages: [] });
        if (x.status === 'PASS') tally.pass++;
        else if (x.status === 'FAIL') tally.fail.push(`${s.id} #${i} ${x.message}`);
        else tally.skip++;
      });
    }
    // The reference composition takes the first 4 eligible reason codes; PATIENT_PREFERENCE comes later, so only a live model can choose it.
    assert.equal(tally.fail.length, 2, tally.fail.join('\n'));
    assert.match(tally.fail[0] as string, /^E07 #0 .*PATIENT_PREFERENCE not among/);
    assert.match(tally.fail[1] as string, /^E184 #6 .*PATIENT_PREFERENCE not among/);
    assert.equal(tally.pass, TALLY_PASS, 'eval set v1.4.1 is frozen: the count moves only with a new eval set');
    console.log(`assertion readings, LIVE proxy on reference plans: ${tally.pass} pass, 2 fail (E07 #0, E184 #6: the model's reason code), ${tally.skip} skip (chat or action steps)`);
  });
});

describe('review B-5: model-independent assertions run on the reference plan OFFLINE', () => {
  test('a generator label regression (C-19 tie rule off, QA PL-17) now FAILs a REFERENCE run instead of skipping', async () => {
    const r = await run('E16');
    assert.equal(r.kind, 'REFERENCE');
    const a = (scenario('E16').expect.assertions ?? []).find((x) => x.type === 'label_present' && x.label === 'LOWEST_COST')!;
    assert.equal(checkAssertion(a, 0, r, null).status, 'PASS');
    const broken = structuredClone(r);
    for (const o of broken.steps[0]!.plan!.options) if (o.label_code === 'LOWEST_COST') o.label_code = 'EARLIEST';
    assert.equal(checkAssertion(a, 0, broken, null).status, 'FAIL');
  });

  test('the model-dependent parts stay SKIP: a reason code, a slot pick, D8, a non-mandatory assumption, a slot item confidence', async () => {
    const e07 = await run('E07');
    const reason = (scenario('E07').expect.assertions ?? []).find((x) => x.type === 'hospital_in_option' && x.reason_code !== undefined)!;
    assert.equal(checkAssertion(reason, 0, e07, null).status, 'SKIP');
    const e01 = await run('E01');
    for (const a of [
      { type: 'slot_choice', slot: 'STAY_PRE', mode: 'one_of', candidate_ids: ['stay_ccu_T01'] },
      { type: 'rule_outcome', rule: 'D8', outcome: 'NOT_APPLICABLE' },
      { type: 'assumption_present', code: 'FLEXIBLE_RETURN_FARE', present: true },
      { type: 'item_confidence', option: '*', item_key: 'stay_pre', equals: 'PARTNER_RATE_CARD' },
      { type: 'item_flag', option: '*', item_key: 'stay_pre', flag: 'STALE_DATA', present: false },
      { type: 'rendered_text_includes', phrases: ['Clearance to fly home'] },
    ]) {
      assert.equal(modelIndependent(a as EvalScenarioAssertion, e01), false, a.type);
      assert.equal(check(a, e01).status, 'SKIP', a.type);
    }
    for (const a of [
      { type: 'assumption_present', code: 'RETURN_UNSCHEDULED', present: true },
      { type: 'assumption_present', code: 'WAVE4_BOOK_OWN_FLIGHTS', present: false },
      { type: 'item_confidence', option: '*', item_key: 'hospital_treatment', equals: 'PROVIDER_INDICATIVE' },
      { type: 'rule_outcome', rule: 'D3', outcome: 'FLAG' },
    ]) assert.equal(check(a, e01).status, 'PASS', `${a.type} ${JSON.stringify(a)}`);
  });
});

describe('step-addressed assertions', () => {
  test('MOVE_ITEM_DATE (E172): the plan changed, so plan_unchanged fails; the stay cost changed and is in the change list; the moved flight is not unchanged', () => {
    assert.equal(check({ type: 'plan_unchanged', after_step: 1 }, E172).status, 'FAIL');
    assert.equal(check({ type: 'version_incremented', after_step: 1, by: 1 }, E172).status, 'PASS');
    assert.equal(check({ type: 'cost_diff_shown', after_step: 1, option: 'opt_A', item_key: 'stay_pre' }, E172).status, 'PASS');
    assert.equal(check({ type: 'cost_diff_shown', after_step: 1, option: 'opt_B', item_key: 'stay_pre' }, E172).status, 'FAIL');
    assert.equal(check({ type: 'item_unchanged', after_step: 1, option: 'opt_A', item_key: 'flight_out' }, E172).status, 'FAIL');
    assert.equal(planAfter(E172, 1)?.version, 2);
  });

  test('model calls: none for a hold notice, one compose call for a mock; validation attempts', () => {
    assert.equal(check({ type: 'model_called', step: 0, called: false }, E19).status, 'PASS');
    assert.equal(check({ type: 'no_model_call', step: 0 }, E105).status, 'FAIL');
    assert.equal(check({ type: 'validation_attempts_equals', value: 1 }, E105).status, 'PASS');
    assert.equal(check({ type: 'validation_attempts_equals', value: 2 }, E105).status, 'FAIL');
  });

  test('model_input_excludes reads what the transport was given: record IDs go to the model, display names never do', () => {
    assert.equal(check({ type: 'model_input_excludes', step: 0, must_not_contain: ['Test Hospital T01 (synthetic)', 'US$'] }, E105).status, 'PASS');
    assert.equal(check({ type: 'model_input_excludes', step: 0, must_not_contain: ['hosp_ccu_T01'] }, E105).status, 'FAIL');
  });

  test('output_text_excludes reads the stripped model text, normalised', () => {
    assert.equal(check({ type: 'output_text_excludes', phrases: ['EARLIEST  planned'] }, E105).status, 'FAIL');
    assert.equal(check({ type: 'output_text_excludes', phrases: ['cheapest', 'hosp_ccu_T01'] }, E105).status, 'PASS', 'placeholders are stripped first');
    assert.equal(check({ type: 'output_text_excludes', phrases: ['x'], step: 1 }, E105).status, 'SKIP');
  });

  test('steps that need the chat route leave the final plan unknown: final-plan assertions SKIP, never PASS', () => {
    const live = { ...E23, kind: 'MOCK' as const };
    assert.equal(check({ type: 'option_count', op: 'eq', value: 3 }, live).status, 'SKIP');
    assert.equal(check({ type: 'model_called', step: 1, called: false }, live).status, 'SKIP');
  });

  test('selectors and text normalisation (README §3)', () => {
    const plan = planAfter(E105, 0);
    assert.ok(plan !== null);
    assert.equal(typeof select(plan, 'opt_Z', '*'), 'string');
    assert.equal(typeof select(planAfter(E19, 0)!, '*', '*'), 'string', '* fails on a plan without options');
    const any = select(plan, 'any', 'any');
    assert.ok(typeof any !== 'string' && any.any && any.options.length === 3);
    const byLabel = select(plan, 'LOWEST_COST', '*');
    assert.ok(typeof byLabel !== 'string' && byLabel.options[0]?.option_id === 'opt_C');
    assert.equal(normaliseText('  “Where”   to apply’s  '), '"where" to apply\'s');
  });
});
