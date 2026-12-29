// WP-08: the offline pipeline end to end (spike-runbook step 2 with no API spend).
// request → screen → candidate fixture → generator → projections → recorded composition
// (WP-10 replay) → validator (≤ 2 retries, then COORDINATOR_FALLBACK) → cost → V5/V12/V16 →
// renderer → RenderedPlan.v1, schema-checked.
//
// Deep-equal tests ignore only the timestamps the clock writes: `created_at` and
// `options[].totals.computed_at`.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { CandidateSet } from '../../core/contracts/types/candidate-set.ts';
import type { OptionSets } from '../../core/contracts/types/option-sets.ts';
import type { PlanComposition } from '../../core/contracts/types/plan-composition.ts';
import type { PlanRequest } from '../../core/contracts/types/plan-request.ts';
import type { RenderedPlan } from '../../core/contracts/types/rendered-plan.ts';
import { clone, readContract } from '../../core/test-support/contracts.ts';
import { EVALS_SKIP, listEval, readEval } from '../../core/test-support/planner-evals.ts';
import { deps as validatorDeps } from '../../core/test-support/validator-deps.ts';
import { buildRetryMessage, RETRY_HEADER } from '../../core/validator/retry.ts';
import { validateComposition } from '../../core/validator/validator.ts';
import { endTurn, fallbackAnswer, refusal } from '../../llm/test-support/recordings.ts';
import { DEFAULT_PIPELINE_CONFIG, faultTrace, PipelineCancelledError, PipelineSchemaError, runPlanPipeline, type PipelineConfig, type PipelineControl } from './pipeline.ts';
import { harness, referenceComposition } from './test-support/harness.ts';

const requestE01 = readContract('examples/PlanRequest.E01.json') as PlanRequest;
const csE01 = readContract('examples/CandidateSet.E01.json') as CandidateSet;
const osE01 = readContract('examples/OptionSets.E01.json') as OptionSets;
const compE01 = readContract('examples/PlanComposition.E01.json') as PlanComposition;
const renderedE01 = readContract('examples/RenderedPlan.E01.json') as RenderedPlan;
const renderedE19 = readContract('examples/RenderedPlan.E19.json') as RenderedPlan;
const injection = readContract('examples/invalid/PlanComposition.E27-injection.json');
const E01_IDS = { plan: 'pln_E01_example', itinerary: 'iti_E01_example', trace: 'trc_E01_example', option_sets: 'os_E01_ccu_tkr_v1' };

/** The plan with the clock's timestamps blanked: the only fields the deep-equals ignore. */
function withoutTimestamps(plan: RenderedPlan): RenderedPlan {
  const p = clone(plan);
  p.created_at = '<timestamp>';
  for (const o of p.options) o.totals.computed_at = '<timestamp>';
  return p;
}

const config = (over: Partial<PipelineConfig> = {}): PipelineConfig => ({ ...DEFAULT_PIPELINE_CONFIG, ...over, render: { ...DEFAULT_PIPELINE_CONFIG.render, ...over.render } });
const runE01 = (recordings: Parameters<typeof harness>[0]['recordings'], over: Partial<PipelineConfig> = {}) => {
  const h = harness({ recordings, countryConfig: csE01, candidates: csE01, ids: E01_IDS });
  return { h, run: runPlanPipeline(clone(requestE01), h.deps, config(over)) };
};

describe('E01 end to end (spike runbook step 2, no API spend)', () => {
  test('RenderedPlan deep-equals RenderedPlan.E01.json (ignored: created_at, options[].totals.computed_at)', async () => {
    const { h, run } = runE01([{ route: 'compose', response: endTurn(compE01) }]);
    const { plan, trace, optionSets } = await run;
    assert.deepEqual(optionSets, osE01, 'the generator reproduces OptionSets.E01 on the way');
    assert.deepEqual(withoutTimestamps(plan), withoutTimestamps(renderedE01));
    assert.deepEqual(validatorDeps.checker.check('RenderedPlan.v1.json', plan), []);
    assert.deepEqual(h.retrievals, ['countryConfig', 'candidates']);
    assert.equal(h.transport.calls.length, 1);
    assert.deepEqual(validatorDeps.checker.check('ModelView.v1.json', h.transport.calls[0]?.input), [], 'the model sees the checked compose view only');
    assert.deepEqual([trace.outcome, trace.fallback_reason, trace.attempts.length], ['PLAN', null, 1]);
    console.log('E01 pipeline: RenderedPlan deep-equal (fields ignored: created_at, options[].totals.computed_at); option A US$1,620–2,490 excl., US$5,420–7,690 incl.');
  });

  test('QA A-1: rendered explanation is null whenever explanation_shown is false, though the composition carries one', async () => {
    const { plan } = await runE01([{ route: 'compose', response: endTurn(compE01) }]).run;
    assert.equal(plan.generated_by.explanation_shown, false);
    for (const [i, o] of plan.rendered.options.entries()) {
      assert.equal(o.explanation, null);
      assert.equal(plan.options[i]?.explain.text_template, compE01.options[i]?.explanation, 'kept for audit');
      assert.ok((compE01.options[i]?.explanation ?? '').length > 0);
    }
    const shown = await runE01([{ route: 'compose', response: endTurn(compE01) }], { render: { ...DEFAULT_PIPELINE_CONFIG.render, explanation_shown: true } }).run;
    assert.equal(shown.plan.generated_by.explanation_shown, true);
    assert.equal(shown.plan.rendered.options[0]?.explanation, 'This option pairs Test Hospital T01 (synthetic) with a step-free stay close to the hospital.');
    assert.deepEqual(validatorDeps.checker.check('RenderedPlan.v1.json', shown.plan), []);
  });
});

describe('E19: hold-list country (NOTICE_ONLY)', () => {
  test('renders the hold notice "…within 2 business days." and deep-equals RenderedPlan.E19.json (ignored: created_at); no retrieval, no model call', { skip: EVALS_SKIP }, async () => {
    const scenario = readEval('scenarios/E19.json') as { request: PlanRequest };
    const h = harness({ recordings: [], countryConfig: readEval('fixtures/cc_hold_af_af.json') as CandidateSet, ids: { plan: 'pln_E19_example', itinerary: 'iti_E19_example', trace: 'trc_E19_example' } });
    const { plan, trace } = await runPlanPipeline(scenario.request, h.deps, config());
    assert.equal(plan.rendered.notices[0]?.text, "We can't plan this journey online right now. Please leave your details. Our team will contact you within 2 business days.");
    assert.ok(plan.rendered.notices[0]?.text.endsWith('…within 2 business days.'.slice(1)));
    assert.deepEqual(withoutTimestamps(plan), withoutTimestamps(renderedE19));
    assert.deepEqual(h.retrievals, ['countryConfig']);
    assert.equal(h.transport.calls.length, 0);
    assert.equal(trace.outcome, 'NOTICE_ONLY');
  });

  test('the same stop from contract data alone (BD set to HOLD), and [REPLY_TIME] dropped when not configured', async () => {
    const cc = clone(csE01);
    (cc.countries[0] as CandidateSet['countries'][number]).wave = 'HOLD';
    const h = harness({ recordings: [], countryConfig: cc });
    const { plan } = await runPlanPipeline(clone(requestE01), h.deps, config({ render: { ...DEFAULT_PIPELINE_CONFIG.render, reply_time: null } }));
    assert.deepEqual([plan.outcome, plan.notices, plan.warnings], ['NOTICE_ONLY', [{ code: 'HOLD_COUNTRY', template_id: 'ntc_hold_country.v2' }], [{ code: 'HOLD_COUNTRY', severity: 'BLOCK', rule_ref: 'D19' }]]);
    assert.equal(plan.rendered.notices[0]?.text, "We can't plan this journey online right now. Please leave your details. Our team will contact you.");
  });

  test('review W-2 (T-027 P4): a bn request stops before retrieval and any model call, with LanguageNotAvailableError', async () => {
    const bn = { ...clone(requestE01), language: 'bn' as const };
    const h = harness({ recordings: [{ route: 'compose', response: endTurn(compE01), times: 3 }], countryConfig: csE01, candidates: csE01, ids: E01_IDS });
    await assert.rejects(runPlanPipeline(bn, h.deps, config()), (e: unknown) => (e as Error).name === 'LanguageNotAvailableError' && (e as { language?: string }).language === 'bn');
    assert.deepEqual([h.retrievals, h.transport.calls.length], [[], 0], 'no retrieval, no transport call');
  });

  test('review W-2 (T-027 P4b): a bn hold-list request (E62b) gets the same defined error, not a RenderError after the screen', { skip: EVALS_SKIP }, async () => {
    const scenario = readEval('scenarios/E62b.json') as { request: PlanRequest };
    const h = harness({ recordings: [], countryConfig: readEval('fixtures/cc_hold_ru_bd.json') as CandidateSet });
    await assert.rejects(runPlanPipeline(scenario.request, h.deps, config()), (e: unknown) => (e as Error).name === 'LanguageNotAvailableError' && !(e as Error).message.includes('RU'));
    assert.deepEqual([h.retrievals, h.transport.calls.length], [[], 0]);
    // Its English twin (E62) still gets the hold notice.
    const en = { ...clone(scenario.request), language: 'en' as const };
    const h2 = harness({ recordings: [], countryConfig: readEval('fixtures/cc_hold_ru_bd.json') as CandidateSet });
    const { plan } = await runPlanPipeline(en, h2.deps, config());
    assert.deepEqual([plan.outcome, plan.notices.map((n) => n.code)], ['NOTICE_ONLY', ['HOLD_COUNTRY']]);
  });
});

describe('validation failures, retries and COORDINATOR_FALLBACK', () => {
  test('an invalid composition on all 3 attempts (1 + 2 retries) gives COORDINATOR_FALLBACK with validation.attempts = 3', async () => {
    const { h, run } = runE01([{ route: 'compose', response: endTurn(injection), times: 3 }]);
    const { plan, trace } = await run;
    assert.deepEqual([plan.outcome, plan.validation.passed, plan.validation.attempts, plan.options.length], ['COORDINATOR_FALLBACK', false, 3, 0]);
    assert.deepEqual(plan.notices, [{ code: 'COORDINATOR_FALLBACK', template_id: 'ntc_coordinator_fallback.v2' }]);
    assert.equal(plan.rendered.notices[0]?.text, "We couldn't finish your plan online this time. Our team will prepare it within 2 business days. Nothing has been booked or charged.");
    assert.deepEqual([...new Set(plan.validation.failures.map((f) => f.attempt))], [1, 2, 3]);
    const firstFailures = validateComposition({ response: { stop_reason: 'end_turn', output: injection }, option_sets: osE01, language: 'en' }, validatorDeps).failures;
    assert.deepEqual(h.transport.calls.map((c) => c.retry_message), [null, buildRetryMessage(firstFailures), buildRetryMessage(firstFailures)]);
    assert.deepEqual([trace.fallback_reason, plan.generated_by.mode, plan.disclaimer_code, plan.review_state, plan.hub], ['VALIDATION_FAILED', 'COORDINATOR', 'NONE', 'PENDING_COORDINATOR', 'CCU']);
    assert.deepEqual(validatorDeps.checker.check('RenderedPlan.v1.json', plan), []);
  });

  test('E124: its E106 mock on 3 attempts gives COORDINATOR_FALLBACK, no option, validation.attempts = 3', { skip: EVALS_SKIP }, async () => {
    const s = readEval('scenarios/E124.json') as { request: PlanRequest; fixtures: { candidate_set: string; mock_model_output: string }; expect: { notices: string[] } };
    const cs = readEval(s.fixtures.candidate_set) as CandidateSet;
    const h = harness({ recordings: [{ route: 'compose', response: endTurn(readEval(s.fixtures.mock_model_output)), times: 3 }], countryConfig: cs, candidates: cs });
    const { plan } = await runPlanPipeline(s.request, h.deps, config());
    assert.deepEqual([plan.outcome, plan.options.length, plan.validation.attempts], ['COORDINATOR_FALLBACK', 0, 3]);
    assert.deepEqual(plan.notices.map((n) => n.code), s.expect.notices);
    assert.ok(plan.validation.failures.every((f) => f.check === 'V7'), 'E106 fails on digits only');
  });

  test('a failed first attempt then a valid one: PLAN with attempts 2; the retry carries block R; the options equal E01', async () => {
    const { h, run } = runE01([{ route: 'compose', response: endTurn(injection) }, { route: 'compose', response: endTurn(compE01) }]);
    const { plan } = await run;
    assert.deepEqual([plan.outcome, plan.validation.passed, plan.validation.attempts], ['PLAN', true, 2]);
    assert.ok(plan.validation.failures.length > 0 && plan.validation.failures.every((f) => f.attempt === 1));
    assert.ok(h.transport.calls[1]?.retry_message?.startsWith(RETRY_HEADER));
    assert.deepEqual(plan.validation.checks_run, renderedE01.validation.checks_run);
    assert.deepEqual(withoutTimestamps(plan).options, withoutTimestamps(renderedE01).options);
  });

  test('V16 after costing: the LOWEST_COST option picking a dear listed stay fails, the retry passes (stage-2 retry)', async () => {
    const cs = clone(csE01);
    for (const id of ['rc_stay_ccu_T01_dbl', 'rc_stay_ccu_T04_dbl']) Object.assign(cs.rate_cards.find((r) => r.id === id) as object, { low_minor: 30000, high_minor: 40000 });
    const probe = harness({ recordings: [{ route: 'compose', response: endTurn({}) }], countryConfig: cs, candidates: cs });
    const generated = (await runPlanPipeline(clone(requestE01), probe.deps, config())).optionSets as OptionSets;
    const reference = referenceComposition(generated);
    const dear = clone(reference);
    const lowest = generated.option_sets.findIndex((o) => o.label_code === 'LOWEST_COST');
    const slot = generated.option_sets[lowest]?.slots.find((s) => s.slot === 'STAY_PRE');
    const third = slot?.candidates.find((c) => c.rank === 3);
    assert.ok(third !== undefined);
    for (const sel of dear.options[lowest]?.selections ?? []) if (sel.slot === 'STAY_PRE' || sel.slot === 'STAY_RECOVERY') Object.assign(sel, { candidate_id: third.candidate_id, reason_codes: third.eligible_reason_codes.slice(0, 4) });
    const h = harness({ recordings: [{ route: 'compose', response: endTurn(dear) }, { route: 'compose', response: endTurn(reference) }], countryConfig: cs, candidates: cs });
    const { plan } = await runPlanPipeline(clone(requestE01), h.deps, config());
    assert.deepEqual(plan.validation.failures, [{ attempt: 1, check: 'V16', code: 'LABEL_NOT_SUPPORTED', path: `/options/${lowest}` }]);
    assert.ok(h.transport.calls[1]?.retry_message?.endsWith(`V16 LABEL_NOT_SUPPORTED at options[${lowest}]`));
    assert.deepEqual([plan.outcome, plan.validation.attempts], ['PLAN', 2]);
  });

  test('runbook 9b: a refusal-shaped replay goes to COORDINATOR_FALLBACK at once (no retry); the trace keeps the category', async () => {
    const { h, run } = runE01([{ route: 'compose', response: refusal('SYN_CATEGORY_A') }]);
    const { plan, trace } = await run;
    assert.deepEqual([plan.outcome, plan.validation.attempts, plan.validation.failures, plan.validation.checks_run], ['COORDINATOR_FALLBACK', 1, [{ attempt: 1, check: 'V0', code: 'REFUSAL', path: '' }], ['V0']]);
    assert.equal(h.transport.calls.length, 1, 'a refusal is not retried');
    assert.deepEqual([trace.fallback_reason, trace.attempts[0]?.refusal_category, trace.attempts[0]?.stop_reason], ['REFUSAL', 'SYN_CATEGORY_A', 'refusal']);
    assert.equal(JSON.stringify(plan).includes('Synthetic refusal explanation'), false, 'the explanation never reaches the plan');
    assert.deepEqual(validatorDeps.checker.check('RenderedPlan.v1.json', plan), []);
  });

  test('runbook 9c: a fallback-shaped answer sets answered_by_model; it serves only when that model is cleared (step 9)', async () => {
    const blocked = await runE01([{ route: 'compose', response: fallbackAnswer(compE01, 'claude-opus-5') }]).run;
    assert.deepEqual([blocked.plan.outcome, blocked.trace.fallback_reason, blocked.plan.generated_by.model, blocked.plan.generated_by.answered_by_model], ['COORDINATOR_FALLBACK', 'FALLBACK_MODEL_NOT_CLEARED', 'claude-opus-5-5', 'claude-opus-5']);
    const cleared = await runE01([{ route: 'compose', response: fallbackAnswer(compE01, 'claude-opus-5') }], { allowed_fallback_models: ['claude-opus-5'] }).run;
    assert.deepEqual([cleared.plan.outcome, cleared.plan.generated_by.model, cleared.plan.generated_by.answered_by_model], ['PLAN', 'claude-opus-5-5', 'claude-opus-5']);
    assert.deepEqual(cleared.trace.attempts[0]?.fallback, { from_model: 'claude-opus-5-5', to_model: 'claude-opus-5' });
  });

  test('a transport error (no recorded answer) is COORDINATOR_FALLBACK with no model recorded', async () => {
    const { plan, trace } = await runE01([]).run;
    assert.deepEqual([plan.outcome, plan.validation.attempts, plan.validation.failures, plan.generated_by.model], ['COORDINATOR_FALLBACK', 1, [], null]);
    assert.equal(trace.fallback_reason, 'TRANSPORT_ERROR');
    assert.equal(trace.attempts[0]?.transport_error, 'NO_RECORDING', 'review J-9: the code, never the message');
  });

  test('review W-1 (T-027 P1, P1b): a malformed provider response is COORDINATOR_FALLBACK (TRANSPORT_ERROR), never a TypeError', async () => {
    const good = endTurn(compE01) as unknown as Record<string, unknown>;
    const { model: _model, ...noModel } = good;
    const malformed: Record<string, unknown>[] = [
      noModel, // P1: no model
      { ...good, content: null }, // P1b
      { ...good, content: [null] }, // a null block
      { ...good, usage: { output_tokens: 1, iterations: 'x' } }, // iterations not a list
      { ...good, stop_details: 'refused' },
    ];
    for (const [i, response] of malformed.entries()) {
      const { plan, trace } = await runE01([{ route: 'compose', response: response as never }]).run;
      assert.deepEqual([plan.outcome, trace.fallback_reason, plan.validation.attempts], ['COORDINATOR_FALLBACK', 'TRANSPORT_ERROR', 1], `case ${i}`);
      assert.equal(trace.attempts[0]?.transport_error, 'MALFORMED_RESPONSE', `case ${i}`);
      assert.equal(JSON.stringify(trace).includes('Test Hospital') || JSON.stringify(trace).includes('malformed provider response'), false, 'neither the payload nor the message reaches the trace');
      assert.deepEqual(validatorDeps.checker.check('RenderedPlan.v1.json', plan), [], `case ${i}`);
    }
  });
});

describe('review W-3 (T-027 P8): safety defaults are frozen all the way down', () => {
  test('the three P8 mutations throw in strict mode and change nothing', () => {
    const d = DEFAULT_PIPELINE_CONFIG as unknown as { allowed_fallback_models: string[]; render: { explanation_shown: boolean; stale_after_months: number }; planner: { active_hubs: string[]; preop_days_buffer: { low: number } }; projection: { near_hospital_km: number } };
    assert.throws(() => { d.allowed_fallback_models.push('x'); }, TypeError);
    assert.throws(() => { d.render.explanation_shown = true; }, TypeError);
    assert.throws(() => { d.render.stale_after_months = 0; }, TypeError, 'the v1.4 key too');
    assert.throws(() => { d.planner.active_hubs.push('DEL'); }, TypeError);
    assert.throws(() => { d.planner.preop_days_buffer.low = 0; }, TypeError);
    assert.throws(() => { d.projection.near_hospital_km = 99; }, TypeError);
    assert.deepEqual([d.allowed_fallback_models, d.render.explanation_shown, d.render.stale_after_months, d.planner.active_hubs], [[], false, 6, ['CCU', 'BOM']]);
  });

  test('every object and array reachable from DEFAULT_PIPELINE_CONFIG is frozen', () => {
    const open: string[] = [];
    const walk = (v: unknown, path: string) => {
      if (v === null || typeof v !== 'object') return;
      if (!Object.isFrozen(v)) open.push(path || '(root)');
      for (const [k, c] of Object.entries(v)) walk(c, `${path}.${k}`);
    };
    walk(DEFAULT_PIPELINE_CONFIG, '');
    assert.deepEqual(open, []);
  });
});

describe('request screen and input checks', () => {
  const stopped = async (request: PlanRequest, cs: CandidateSet = csE01) => {
    const h = harness({ recordings: [], countryConfig: cs, candidates: cs });
    const r = await runPlanPipeline(request, h.deps, config());
    return { ...r, h };
  };

  test('stretcher and more than 5 travellers stop before retrieval, both notices in catalogue priority order', async () => {
    const req = clone(requestE01);
    req.travellers.mobility = ['STRETCHER_NEEDED'];
    req.travellers.attendants = 5;
    const { plan, h } = await stopped(req);
    assert.deepEqual(plan.notices.map((n) => n.code), ['STRETCHER_NEEDED', 'TOO_MANY_TRAVELLERS']);
    assert.deepEqual(plan.rendered.notices.map((n) => n.text), ['Travel lying down needs special transport. Our team will contact you to plan it with you.', 'For groups of more than five people, our team plans the journey with you.']);
    assert.deepEqual(h.retrievals, ['countryConfig']);
  });

  test('an unsupported treatment stops after retrieval (UNSUPPORTED_PROCEDURE), with no model call', async () => {
    const cs = clone(csE01);
    (cs.treatment as NonNullable<CandidateSet['treatment']>).planner_supported = false;
    const { plan, h } = await stopped(clone(requestE01), cs);
    assert.deepEqual([plan.outcome, plan.notices.map((n) => n.code), h.transport.calls.length], ['NOTICE_ONLY', ['UNSUPPORTED_PROCEDURE'], 0]);
  });

  test('a request with personal fields is refused before anything runs (paths only, no values)', async () => {
    const bad = readContract('examples/invalid/PlanRequest.has-passport-field.json') as PlanRequest;
    const h = harness({ recordings: [], countryConfig: csE01, candidates: csE01 });
    await assert.rejects(runPlanPipeline(bad, h.deps, config()), (e: unknown) => e instanceof PipelineSchemaError && e.message.includes('/passport_number') && !/[A-Z]{1,2}0{6,}/.test(e.message));
    assert.deepEqual(h.retrievals, []);
  });
});

type Scenario = {
  id: string;
  request: PlanRequest;
  fixtures?: { candidate_set?: string; option_sets?: string; price_variant?: string };
  steps?: { kind?: string; action?: unknown }[];
  expect: { outcome: string; notices?: string[]; assertions?: { type: string; option?: string; phrases?: string[]; currency?: string; low_minor?: number; high_minor?: number }[] };
};

describe('every offline-plannable eval scenario renders a schema-valid plan (reference composition)', { skip: EVALS_SKIP }, () => {
  const scenarios = EVALS_SKIP === false ? listEval('scenarios').map((f) => readEval(`scenarios/${f}`) as Scenario) : [];
  const runnable = scenarios.filter(
    (s) => (s.expect.outcome === 'PLAN' || s.expect.outcome === 'LOGISTICS_ONLY') && s.request.language === 'en' && s.fixtures?.candidate_set !== undefined && s.fixtures.option_sets === undefined && !(s.steps ?? []).some((st) => st.action !== undefined),
  );
  const tally = { scenarios: 0, notices: 0, text: 0, userArranged: 0 };

  for (const s of runnable) {
    test(`${s.id}: ${s.expect.outcome}`, async () => {
      const cs = readEval(s.fixtures?.candidate_set as string) as CandidateSet;
      const probe = harness({ recordings: [{ route: 'compose', response: endTurn({}) }], countryConfig: cs, candidates: cs });
      const os = (await runPlanPipeline(s.request, probe.deps, config({ price_variant: s.fixtures?.price_variant ?? 'A' }))).optionSets as OptionSets;
      const h = harness({ recordings: [{ route: 'compose', response: endTurn(referenceComposition(os)) }], countryConfig: cs, candidates: cs });
      const { plan } = await runPlanPipeline(s.request, h.deps, config({ price_variant: s.fixtures?.price_variant ?? 'A' }));
      assert.equal(plan.outcome, s.expect.outcome);
      assert.deepEqual(validatorDeps.checker.check('RenderedPlan.v1.json', plan), []);
      tally.scenarios++;
      if (!(s.steps ?? []).some((st) => st.kind === 'chat') && s.expect.notices !== undefined) {
        assert.deepEqual(plan.notices.map((n) => n.code).sort(), [...s.expect.notices].sort(), 'plan notices');
        tally.notices++;
      }
      for (const a of s.expect.assertions ?? []) {
        const option = a.option === undefined ? undefined : plan.options.findIndex((o) => o.label_code === a.option);
        if (a.type === 'rendered_text_includes') {
          const scope = option === undefined ? plan.rendered : plan.rendered.options[option];
          const blob = JSON.stringify(scope);
          for (const phrase of a.phrases ?? []) assert.ok(blob.includes(JSON.stringify(phrase).slice(1, -1)), `${s.id}: "${phrase}" not rendered`);
          tally.text++;
        }
        if (a.type === 'user_arranged_equals' && option !== undefined) {
          assert.deepEqual(plan.options[option]?.totals.user_arranged, { low_minor: a.low_minor, high_minor: a.high_minor });
          assert.equal(plan.options[option]?.totals.currency, a.currency);
          tally.userArranged++;
        }
      }
    });
  }

  test('counts', () => {
    console.log(`pipeline sweep: ${tally.scenarios} scenarios rendered schema-valid; plan notices equal in ${tally.notices}; rendered_text_includes ${tally.text}; user_arranged_equals ${tally.userArranged}`);
    assert.ok(tally.scenarios >= 100, `${tally.scenarios} scenarios`);
  });
});

describe('WP-16 run controls (T-038): progress stages, kill switch before every model call, cancel checkpoints', () => {
  const withControl = (control: PipelineControl, recordings: Parameters<typeof harness>[0]['recordings'], cs: CandidateSet = csE01) => {
    const h = harness({ recordings, countryConfig: cs, candidates: cs, ids: E01_IDS });
    return { h, run: runPlanPipeline(clone(requestE01), { ...h.deps, control }, config()) };
  };

  test('E01: every stage is reported once, in Engine Spec order, with the hub known from screening on; the plan is unchanged', async () => {
    const stages: string[] = [];
    const { run } = withControl({ onStage: (s, hub) => stages.push(`${s}:${hub}`) }, [{ route: 'compose', response: endTurn(compE01) }]);
    const { plan } = await run;
    assert.deepEqual(stages, ['screening:CCU', 'retrieving:CCU', 'scheduling:CCU', 'generating_options:CCU', 'composing:CCU', 'validating:CCU', 'costing:CCU', 'rendering:CCU']);
    assert.deepEqual(withoutTimestamps(plan), withoutTimestamps(renderedE01));
  });

  test('a retry reports composing and validating again; a hold-list country reports screening only, with no hub', async () => {
    const stages: string[] = [];
    await withControl({ onStage: (s) => stages.push(s) }, [{ route: 'compose', response: endTurn(injection) }, { route: 'compose', response: endTurn(compE01) }]).run;
    assert.deepEqual(stages.slice(4), ['composing', 'validating', 'composing', 'validating', 'costing', 'rendering']);
    const cc = clone(csE01);
    Object.assign(cc.countries[0] as object, { wave: 'HOLD', default_hubs: [] });
    const held: string[] = [];
    const { plan } = await withControl({ onStage: (s, hub) => held.push(`${s}:${hub}`) }, [], cc).run;
    assert.deepEqual([held, plan.outcome], [['screening:null'], 'NOTICE_ONLY']);
  });

  test('API §2.10: the kill switch on gives COORDINATOR_FALLBACK with the KILL_SWITCH notice (PLAN template, [REPLY_TIME]) and no model call', async () => {
    const stages: string[] = [];
    const { h, run } = withControl({ killSwitch: () => true, onStage: (s) => stages.push(s) }, [{ route: 'compose', response: endTurn(compE01) }]);
    const { plan, trace } = await run;
    assert.equal(h.transport.calls.length, 0, 'no model call');
    assert.deepEqual([plan.outcome, plan.options, plan.notices, plan.review_state, plan.generated_by.mode, plan.generated_by.model], ['COORDINATOR_FALLBACK', [], [{ code: 'KILL_SWITCH', template_id: 'ntc_kill_switch.v2' }], 'PENDING_COORDINATOR', 'COORDINATOR', null]);
    assert.equal(plan.rendered.notices[0]?.text, 'Our online planner is paused right now. Our team will prepare your plan within 2 business days.');
    assert.deepEqual(plan.validation, { passed: false, attempts: 0, checks_run: [], failures: [] });
    assert.deepEqual([trace.fallback_reason, trace.attempts.length], ['KILL_SWITCH', 0]);
    assert.notEqual(plan.visa, null, 'the fallback version keeps the visa block for the team');
    assert.deepEqual(stages, ['screening', 'retrieving', 'scheduling', 'generating_options'], 'no composing progress: nothing is composed');
    assert.deepEqual(validatorDeps.checker.check('RenderedPlan.v1.json', plan), []);
  });

  test('the kill switch is read again before a retry: switched on after attempt 1, the run stops with 1 call and attempt 1 on record', async () => {
    let reads = 0;
    const { h, run } = withControl({ killSwitch: async () => ++reads > 1 }, [{ route: 'compose', response: endTurn(injection), times: 3 }]);
    const { plan, trace } = await run;
    assert.deepEqual([h.transport.calls.length, reads, plan.notices.map((n) => n.code), plan.validation.attempts, trace.fallback_reason], [1, 2, ['KILL_SWITCH'], 1, 'KILL_SWITCH']);
    assert.ok(plan.validation.failures.length > 0 && plan.validation.failures.every((f) => f.attempt === 1));
    assert.equal(plan.generated_by.model, 'claude-opus-5-5', 'the call that was made is recorded');
  });

  test('P16: cancelled before the model call → PipelineCancelledError with no attempt and no call', async () => {
    let cancelled = false;
    const { h, run } = withControl({ cancelled: () => cancelled, onStage: (s) => { if (s === 'generating_options') cancelled = true; } }, [{ route: 'compose', response: endTurn(compE01) }]);
    await assert.rejects(run, (e: unknown) => e instanceof PipelineCancelledError && e.trace.attempts.length === 0 && e.trace.labels !== null && e.trace.retrieved_ids.includes('hosp_ccu_T01'));
    assert.equal(h.transport.calls.length, 0);
  });

  test('P16: cancelled while the model call runs → its answer is discarded, the error carries the attempt (a trace is due)', async () => {
    let cancelled = false;
    const h = harness({ recordings: [{ route: 'compose', response: endTurn(compE01) }], countryConfig: csE01, candidates: csE01, ids: E01_IDS });
    const inner = h.deps.llm;
    const llm = { ...inner, compose: async (r: Parameters<typeof inner.compose>[0]) => { cancelled = true; return inner.compose(r); } }; // the cancel lands during the call
    await assert.rejects(runPlanPipeline(clone(requestE01), { ...h.deps, llm, control: { cancelled: () => cancelled } }, config()), (e: unknown) => e instanceof PipelineCancelledError && e.trace.attempts.length === 1 && e.trace.attempts[0]?.stop_reason === 'end_turn');
    assert.equal(h.transport.calls.length, 1);
  });

  test('review H-1 (T-035): E184 keeps its unplaced preferred hospital in the trace (labels.unplacedPreferred = hosp_ccu_T06)', { skip: EVALS_SKIP }, async () => {
    const s = readEval('scenarios/E184.json') as { request: PlanRequest; fixtures: { candidate_set: string } };
    const cs = readEval(s.fixtures.candidate_set) as CandidateSet;
    const probe = harness({ recordings: [{ route: 'compose', response: endTurn({}) }], countryConfig: cs, candidates: cs });
    const os = (await runPlanPipeline(s.request, probe.deps, config())).optionSets as OptionSets;
    const h = harness({ recordings: [{ route: 'compose', response: endTurn(referenceComposition(os)) }], countryConfig: cs, candidates: cs });
    const { plan, trace } = await runPlanPipeline(s.request, h.deps, config());
    assert.equal(plan.outcome, 'PLAN');
    assert.deepEqual(trace.labels?.unplacedPreferred, ['hosp_ccu_T06']);
    assert.equal(JSON.stringify(plan.options).includes('hosp_ccu_T06'), false, 'T06 has no option (contracts §6.1, G-3)');
    assert.ok(Array.isArray(trace.labels?.skipped));
  });

  test('the trace carries the retrieved record IDs and the accepted composition; a screen stop has no label audit', async () => {
    const { trace } = await runE01([{ route: 'compose', response: endTurn(compE01) }]).run;
    assert.deepEqual(trace.labels, { skipped: [], unplacedPreferred: [] });
    for (const id of [csE01.candidate_set_id, 'hosp_ccu_T01', 'hosp_ccu_T02']) assert.ok(trace.retrieved_ids.includes(id), id);
    assert.deepEqual(trace.retrieved_ids, [...trace.retrieved_ids].sort());
    assert.deepEqual(trace.composition?.options.map((o) => o.option_set_id), compE01.options.map((o) => o.option_set_id));
    const req = clone(requestE01);
    req.travellers.mobility = ['STRETCHER_NEEDED'];
    const h = harness({ recordings: [], countryConfig: csE01, candidates: csE01 });
    const stopped = await runPlanPipeline(req, h.deps, config());
    assert.deepEqual([stopped.trace.labels, stopped.trace.composition], [null, null]);
  });

  test('review J-2: a code fault keeps the trace the run reached (faultTrace); the error is rethrown unchanged', async () => {
    const failing = { ...validatorDeps, checker: { ...validatorDeps.checker, check: (ref: string, data: unknown) => (ref === 'RenderedPlan.v1.json' ? [{ path: '/options', keyword: 'minItems', message: 'x', schemaPath: 'x' }] : validatorDeps.checker.check(ref, data)) } };
    const h = harness({ recordings: [{ route: 'compose', response: endTurn(compE01) }], countryConfig: csE01, candidates: csE01, ids: E01_IDS });
    const err = await runPlanPipeline(clone(requestE01), { ...h.deps, validator: failing }, config()).then(() => null, (e: unknown) => e);
    assert.ok(err instanceof PipelineSchemaError);
    const t = faultTrace(err);
    assert.deepEqual([t?.attempts.length, t?.attempts[0]?.stop_reason, t?.labels?.unplacedPreferred, t?.retrieved_ids.includes('hosp_ccu_T01')], [1, 'end_turn', [], true]);
    assert.equal(faultTrace(new Error('unrelated')), null);
    assert.equal(faultTrace('not an object'), null);
  });

  test('API §2.6 (T-030 §5): a ProjectionError is the coordinator hand-off (PROJECTION_ERROR), never a raw exception, with no call', async () => {
    const cs = clone(csE01);
    (cs.treatment as NonNullable<CandidateSet['treatment']>).name_en = 'Knee replacement 2'; // T-030 PJ1: a digit in the projected treatment name
    const { h, run } = withControl({}, [{ route: 'compose', response: endTurn(compE01) }], cs);
    const { plan, trace } = await run;
    assert.equal(h.transport.calls.length, 0);
    assert.deepEqual([plan.outcome, plan.notices.map((n) => n.code), trace.fallback_reason, plan.validation.attempts], ['COORDINATOR_FALLBACK', ['COORDINATOR_FALLBACK'], 'PROJECTION_ERROR', 0]);
    assert.deepEqual(validatorDeps.checker.check('RenderedPlan.v1.json', plan), []);
  });
});

describe('T-053 (C-39, review J-1(b)): the run signal and the run budget in the pipeline', () => {
  const REPORTED = { input_tokens: 4900, cache_read_input_tokens: 1600 };
  const USAGE = { input_tokens: 4900, output_tokens: 0, cache_read_input_tokens: 1600, cache_creation_input_tokens: 0 };
  /** Lets the pipeline run until its transport holds `n` calls in flight (event-loop turns, no real waiting). */
  async function untilInFlight(h: ReturnType<typeof harness>, n: number): Promise<void> {
    for (let i = 0; i < 200 && h.transport.inFlight() < n; i++) await new Promise<void>((resolve) => setImmediate(resolve));
    assert.equal(h.transport.inFlight(), n, 'the call is in flight');
  }
  const hanging = [{ route: 'compose' as const, response: endTurn(compE01), hang: true, reported_usage: REPORTED }];

  test('the budget fires during a hanging call: the call is aborted (the transport sees it), the run hands off (RUN_BUDGET), the attempt is on record with the reported usage', { timeout: 10_000 }, async () => {
    const ctl = new AbortController();
    let spent = false;
    let asks = 0;
    const h = harness({ recordings: hanging, countryConfig: csE01, candidates: csE01, ids: E01_IDS });
    const run = runPlanPipeline(clone(requestE01), { ...h.deps, control: { cancelled: () => false, budgetSpent: () => spent, callSignal: () => { asks++; return ctl.signal; } } }, config());
    await untilInFlight(h, 1);
    spent = true;
    ctl.abort();
    const { plan, trace } = await run;
    assert.deepEqual([plan.outcome, plan.notices.map((n) => n.code), plan.generated_by.mode, plan.validation], ['COORDINATOR_FALLBACK', ['COORDINATOR_FALLBACK'], 'COORDINATOR', { passed: false, attempts: 1, checks_run: [], failures: [] }]);
    assert.deepEqual([trace.fallback_reason, trace.attempts.map((a) => [a.attempt, a.aborted, a.stop_reason, a.requested_model, a.usage])], ['RUN_BUDGET', [[1, 'BUDGET', null, 'claude-opus-5-5', USAGE]]]);
    assert.deepEqual([h.transport.calls.length, h.transport.aborted, h.transport.inFlight(), asks], [1, [0], 0, 1]);
    assert.deepEqual(validatorDeps.checker.check('RenderedPlan.v1.json', plan), []);
  });

  test('a cancel during a hanging call aborts it too: PipelineCancelledError with the aborted attempt (CANCEL) and its usage, no further attempt', { timeout: 10_000 }, async () => {
    const ctl = new AbortController();
    let cancelled = false;
    const h = harness({ recordings: [...hanging, { route: 'compose', response: endTurn(compE01) }], countryConfig: csE01, candidates: csE01, ids: E01_IDS });
    const run = runPlanPipeline(clone(requestE01), { ...h.deps, control: { cancelled: () => cancelled, budgetSpent: () => false, callSignal: () => ctl.signal } }, config());
    await untilInFlight(h, 1);
    cancelled = true;
    ctl.abort();
    await assert.rejects(run, (e: unknown) => {
      assert.ok(e instanceof PipelineCancelledError);
      assert.deepEqual(e.trace.attempts.map((a) => [a.aborted, a.usage]), [['CANCEL', USAGE]]);
      return true;
    });
    assert.deepEqual([h.transport.calls.length, h.transport.aborted, h.transport.remaining()], [1, [0], 1]);
  });

  test('a budget spent between a call and its retry: no retry is sent; attempt 1 and its failures stay on record', { timeout: 10_000 }, async () => {
    let spent = false;
    let reads = 0;
    const h = harness({ recordings: [{ route: 'compose', response: endTurn(injection), times: 3 }], countryConfig: csE01, candidates: csE01, ids: E01_IDS });
    const ctl = new AbortController();
    const { plan, trace } = await runPlanPipeline(clone(requestE01), { ...h.deps, control: { killSwitch: () => { if (++reads === 2) spent = true; return false; }, budgetSpent: () => spent, callSignal: () => ctl.signal } }, config());
    assert.deepEqual([h.transport.calls.length, trace.fallback_reason, trace.attempts.length, trace.attempts[0]?.aborted, plan.validation.attempts], [1, 'RUN_BUDGET', 1, undefined, 1]);
    assert.ok(plan.validation.failures.length > 0 && plan.validation.failures.every((f) => f.attempt === 1));
    assert.equal(plan.generated_by.model, 'claude-opus-5-5', 'the call that was made is recorded');
  });

  test('the kill switch still wins: switched on and the budget spent before a retry → KILL_SWITCH, no call', { timeout: 10_000 }, async () => {
    let reads = 0;
    const h = harness({ recordings: [{ route: 'compose', response: endTurn(injection), times: 3 }], countryConfig: csE01, candidates: csE01, ids: E01_IDS });
    const { plan, trace } = await runPlanPipeline(clone(requestE01), { ...h.deps, control: { killSwitch: () => ++reads > 1, budgetSpent: () => reads > 1, callSignal: () => new AbortController().signal } }, config());
    assert.deepEqual([h.transport.calls.length, trace.fallback_reason, plan.notices.map((n) => n.code)], [1, 'KILL_SWITCH', ['KILL_SWITCH']]);
  });

  test('a signal that fired before the call (no budget flag) sends nothing and leaves no attempt; the run hands off', { timeout: 10_000 }, async () => {
    const ctl = new AbortController();
    ctl.abort();
    const h = harness({ recordings: [{ route: 'compose', response: endTurn(compE01) }], countryConfig: csE01, candidates: csE01, ids: E01_IDS });
    const { plan, trace } = await runPlanPipeline(clone(requestE01), { ...h.deps, control: { callSignal: () => ctl.signal } }, config());
    assert.deepEqual([h.transport.calls.length, trace.attempts.length, trace.fallback_reason, plan.outcome], [0, 0, 'RUN_BUDGET', 'COORDINATOR_FALLBACK']);
  });
});
