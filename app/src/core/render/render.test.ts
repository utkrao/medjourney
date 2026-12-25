// WP-08 renderer, unit level: placeholders of every kind, notice slots, "Why this?" templates,
// signals from the final rule runs, and the error paths. End-to-end deep-equals are in
// src/server/planner/pipeline.test.ts.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { CandidateSet, CandidateSetHospital } from '../contracts/types/candidate-set.ts';
import type { OptionSets } from '../contracts/types/option-sets.ts';
import type { PlanComposition } from '../contracts/types/plan-composition.ts';
import type { PlanRequest } from '../contracts/types/plan-request.ts';
import { costOption } from '../cost/cost.ts';
import { DEFAULT_PLANNER_CONFIG } from '../generator/config.ts';
import { buildOptionRuleFacts } from '../rules/facts.ts';
import { runRules } from '../rules/run.ts';
import { clone, readContract } from '../test-support/contracts.ts';
import { accreditationText, noticeText, placeholderResolver, planSignals, renderedWarnings, renderNoticePlan, renderPlan, RenderError, stalePeriod, type RenderConfig, type RenderPlanInput } from './render.ts';

const request = readContract('examples/PlanRequest.E01.json') as PlanRequest;
const cs = readContract('examples/CandidateSet.E01.json') as CandidateSet;
const os = readContract('examples/OptionSets.E01.json') as OptionSets;
const comp = readContract('examples/PlanComposition.E01.json') as PlanComposition;

const CONFIG: RenderConfig = { reply_time: 'within 2 business days', hotline: null, emergency_number: null, explanation_shown: false, attendant_limit_default: 2, local_rounding_major_units: 100, stale_after_months: 6 };
const versions = { generator_version: 'optgen-1.4.0', rules_version: 'rules-1.2.0', cost_engine_version: 'cost-1.2.0' };

function input(over: Partial<RenderPlanInput> = {}): RenderPlanInput {
  const options = over.optionSets ?? os;
  const composition = over.composition ?? comp;
  const set = over.candidateSet ?? cs;
  const picks = options.option_sets.map((o) => Object.fromEntries((composition.options.find((c) => c.option_set_id === o.option_set_id)?.selections ?? []).map((s) => [s.slot, s.candidate_id])));
  return {
    ids: { plan_id: 'pln_SYN', itinerary_id: 'iti_SYN', ai_trace_id: 'trc_SYN' },
    created_at: '2027-07-01T04:30:22Z',
    review_state: 'PENDING_COORDINATOR',
    request,
    candidateSet: set,
    optionSets: options,
    composition,
    costs: options.option_sets.map((option, i) => costOption({ option, selections: picks[i], candidateSet: set, planCurrency: 'USD', displayCurrency: 'BDT', computedAt: '2027-07-01T04:30:21Z' })),
    runs: options.option_sets.map((option, i) => runRules(buildOptionRuleFacts({ optionSets: options, option, candidateSet: set, request, selections: picks[i], activeHubs: DEFAULT_PLANNER_CONFIG.active_hubs }))),
    generated_by: { mode: 'AI_DRAFT', model: 'claude-opus-5-5', answered_by_model: 'claude-opus-5-5', effort: 'medium', prompt_version: 'compose.v1.3', schema_version: 'PlanComposition.v1 (contracts v1.3)', ...versions, explanation_shown: false },
    validation: { passed: true, attempts: 1, checks_run: ['V0'], failures: [] },
    config: CONFIG,
    ...over,
  };
}

describe('placeholders in model text (clarifying questions) resolve to code values', () => {
  test('every placeholder kind of the run allow-list', () => {
    const c = clone(comp);
    c.clarifying_questions = [
      '{{hospital:hosp_ccu_T02}} | {{accreditation:hosp_ccu_T01}} | {{provider:cab_ccu_T01}} | {{distance:stay_ccu_T01:hosp_ccu_T01}}',
      '{{cost:it_A_stay_pre}} | {{cost:it_A_hospital_consult}} | {{date:it_A_flight_out}} | {{date:ms_A_clearance}} | {{date:it_A_package_fee}} | {{nights:it_A_stay_recovery}}',
      '{{flight_route:it_A_flight_out}} | {{total:opt_C:excl_hospital}} | {{total:opt_C:incl_hospital}} | {{total:opt_C:hospital_direct}} | {{visa_lead}} | {{count:travellers}} {{count:attendants}} {{count:rooms}}',
    ];
    const plan = renderPlan(input({ composition: c }));
    assert.deepEqual(plan.rendered.clarifying_questions, [
      'Test Hospital T02 (synthetic) | JCI and NABH-accredited (checked 10 May 2027) | Test Cabs T01 (synthetic) | 0.5 km',
      "US$90–180 | Included in the hospital's package | 15 Jul 2027 | 31 Jul – 6 Aug 2027 | — | 11–15 nights",
      'DAC → CCU, nonstop | US$1,530–2,210 | US$4,530–6,410 | US$3,000–4,200 | Apply 4–120 days before you travel | 2 1 1',
    ]);
    assert.deepEqual(plan.clarifying_questions, c.clarifying_questions, 'the stored questions keep their placeholders');
  });

  test('an unknown kind, a wrong arity or an unknown record throws RenderError', () => {
    for (const q of ['{{discount:hosp_ccu_T01}}', '{{hospital:hosp_ccu_T01:x}}', '{{hospital:hosp_ccu_T09}}', '{{total:opt_A:margin}}', '{{count:pets}}', '{{distance:stay_ccu_T01:hosp_ccu_T09}}', '{{nights:it_A_visa}}', '{{date:it_A_nothing}}']) {
      const c = clone(comp);
      c.clarifying_questions = [q];
      assert.throws(() => renderPlan(input({ composition: c })), RenderError, q);
    }
  });
});

describe('placeholderResolver (WP-16 part 2: chat replies resolved against a version, T05-m4)', () => {
  test('resolves exactly as renderPlan does for the same working set; an unknown token throws RenderError', () => {
    const i = input();
    const resolve = placeholderResolver({ candidateSet: i.candidateSet, optionSets: i.optionSets, costs: i.costs, config: i.config });
    const c = clone(comp);
    const text = '{{provider:cab_ccu_T01}} costs {{cost:it_A_stay_pre}}; the total is {{total:opt_C:excl_hospital}} and the stay is {{distance:stay_ccu_T01:hosp_ccu_T01}} away.';
    c.clarifying_questions = [text];
    assert.equal(resolve(text), renderPlan(input({ composition: c })).rendered.clarifying_questions[0]);
    assert.throws(() => resolve('{{cost:it_Z_nothing}}'), RenderError);
    assert.throws(() => placeholderResolver({ ...i, costs: i.costs.slice(1) }), RenderError, 'one cost per option, in order');
  });
});

describe('notice slots (catalogue "Slots")', () => {
  test('[REPLY_TIME] filled or dropped with its space; {?HOTLINE: …} only when configured; [EMERGENCY NUMBER] required', () => {
    assert.equal(noticeText('KILL_SWITCH', CONFIG), 'Our online planner is paused right now. Our team will prepare your plan within 2 business days.');
    assert.equal(noticeText('KILL_SWITCH', { ...CONFIG, reply_time: null }), 'Our online planner is paused right now. Our team will prepare your plan.');
    assert.throws(() => noticeText('EMERGENCY', CONFIG), RenderError);
    const emergency = { ...CONFIG, emergency_number: '112' };
    assert.equal(noticeText('EMERGENCY', emergency), "This sounds urgent. Please contact your local emergency services or go to the nearest hospital now. If you're already in India, call 112.");
    assert.equal(noticeText('EMERGENCY', { ...emergency, hotline: '+91 00000 00000' }), "This sounds urgent. Please contact your local emergency services or go to the nearest hospital now. If you're already in India, call 112. You can also call our team on +91 00000 00000.");
  });
});

describe('accreditation text', () => {
  const base = cs.hospitals[0] as CandidateSetHospital;
  test('bodies verified within 12 months, joined with commas and "and"; the earliest check date', () => {
    const h: CandidateSetHospital = { ...clone(base), accreditations: [
      { body: 'JCI', status: 'ACCREDITED', source_url: 'https://example.invalid/a', checked_at: '2027-05-10' },
      { body: 'NABH', status: 'ACCREDITED', source_url: 'https://example.invalid/b', checked_at: '2027-03-02' },
      { body: 'NABL', status: 'ACCREDITED', source_url: 'https://example.invalid/c', checked_at: '2027-06-01' },
      { body: 'JCI', status: 'EXPIRED', source_url: 'https://example.invalid/d', checked_at: '2027-06-01' },
    ] };
    assert.equal(accreditationText(h, '2027-07-01'), 'JCI, NABH and NABL-accredited (checked 2 Mar 2027)');
    assert.equal(accreditationText({ ...h, accreditations: h.accreditations.slice(1, 2) }, '2027-07-01'), 'NABH-accredited (checked 2 Mar 2027)');
    assert.throws(() => accreditationText({ ...h, accreditations: [{ body: 'JCI', status: 'ACCREDITED', source_url: 'https://example.invalid/e', checked_at: '2026-06-30' }] }, '2027-07-01'), RenderError, 'older than 12 months is not verified');
  });
});

describe('"Why this?" lines for every slot kind', () => {
  test('interpreter, accessible cab, care and only-verified templates; a hospital code on a non-hospital slot throws', () => {
    const o = clone(os);
    const a = o.option_sets[0] as OptionSets['option_sets'][number];
    a.slots = a.slots.map((s) => (s.slot === 'TRANSFER' ? { ...s, candidates: [...s.candidates] } : s));
    const c = clone(comp);
    const first = c.options[0] as PlanComposition['options'][number];
    first.selections = [
      { slot: 'HOSPITAL', candidate_id: 'hosp_ccu_T01', reason_codes: ['NONSTOP_FLIGHTS'] },
      { slot: 'STAY_PRE', candidate_id: 'stay_ccu_T01', reason_codes: ['LANGUAGE_MATCH', 'ONLY_VERIFIED_OPTION'] },
      { slot: 'STAY_RECOVERY', candidate_id: 'stay_ccu_T01', reason_codes: ['PATIENT_PREFERENCE', 'KITCHEN'] },
      { slot: 'TRANSFER', candidate_id: 'cab_ccu_T02', reason_codes: ['ACCESSIBLE'] },
    ];
    const plan = renderPlan(input({ optionSets: o, composition: c }));
    assert.deepEqual(plan.rendered.options[0]?.why_lines, [
      'Flights: DAC → CCU, nonstop.',
      'Staff at Test Stay T01 (synthetic) speak your language.',
      'Test Stay T01 (synthetic) is the only verified choice for this.',
      'Test Stay T01 (synthetic) matches what you asked for.',
      'Test Stay T01 (synthetic) has a kitchen.',
      'Test Access Cabs T02 (synthetic) has a wheelchair-accessible vehicle.',
    ]);
    first.selections[3] = { slot: 'TRANSFER', candidate_id: 'cab_ccu_T02', reason_codes: ['NEAR_HOSPITAL'] };
    assert.throws(() => renderPlan(input({ optionSets: o, composition: c })), RenderError);
    first.selections[3] = { slot: 'TRANSFER', candidate_id: 'cab_ccu_T02', reason_codes: ['ACCESSIBLE'] };
    first.selections[0] = { slot: 'HOSPITAL', candidate_id: 'hosp_ccu_T01', reason_codes: ['ONLY_VERIFIED_OPTION'] };
    assert.throws(() => renderPlan(input({ optionSets: o, composition: c })), RenderError);
  });
});

describe('signals from the final rule runs', () => {
  test('rule warnings per option, generator-only warnings (rule_ref null) and plan-level ones travel; rule notice codes join the notices', () => {
    const o = clone(os);
    o.warnings.push({ code: 'STALE_DATA', severity: 'WARN', rule_ref: null, option_id: 'opt_B', item_id: 'it_B_stay_pre' }, { code: 'HUB_OVERRIDDEN_BY_USER', severity: 'INFO', rule_ref: 'D18' });
    o.screen.notices = ['STALE_DATA'];
    const runs = input({ optionSets: o }).runs.map((r) => clone(r));
    const d14 = runs[2]?.results.find((x) => x.rule === 'D14');
    assert.ok(d14);
    Object.assign(d14, { outcome: 'FLAG', codes: ['VISA_ROUTE_UNKNOWN', 'NEEDS_COORDINATOR', 'MISSING_DATA_VISA_ROUTE'] });
    const s = planSignals(o, runs);
    assert.deepEqual(s.warnings.map((w) => `${w.code}/${w.option_id ?? '-'}/${w.rule_ref ?? '-'}`), [
      'RETURN_UNSCHEDULED/opt_A/D3',
      'RETURN_UNSCHEDULED/opt_B/D3',
      'STALE_DATA/opt_B/-',
      'RETURN_UNSCHEDULED/opt_C/D3',
      'VISA_ROUTE_UNKNOWN/opt_C/D14',
      'HUB_OVERRIDDEN_BY_USER/-/D18',
    ]);
    assert.deepEqual(s.notices, ['MISSING_DATA_VISA_ROUTE', 'STALE_DATA']);
    assert.throws(() => planSignals(o, runs.slice(0, 2)), RenderError);
  });
});

describe('guards', () => {
  test('Bengali, mismatched inputs, a missing hub and an empty notice plan are refused', () => {
    assert.throws(() => renderPlan(input({ request: { ...request, language: 'bn' } })), /no bn catalogue/);
    assert.throws(() => renderPlan(input({ config: { ...CONFIG, explanation_shown: true } })), RenderError);
    const i = input();
    assert.throws(() => renderPlan({ ...i, costs: i.costs.slice(1) }), RenderError);
    assert.throws(() => renderPlan({ ...i, costs: [i.costs[1], i.costs[0], i.costs[2]] as typeof i.costs }), RenderError);
    assert.throws(() => renderPlan(input({ candidateSet: { ...cs, hub: null } })), RenderError);
    assert.throws(() => renderPlan(input({ optionSets: { ...os, option_sets: [] } })), RenderError);
    const c = clone(comp);
    c.options = c.options.slice(1);
    assert.throws(() => renderPlan(input({ composition: c })), RenderError);
    const notice = { ids: i.ids, created_at: i.created_at, review_state: 'NOT_REQUIRED', request, outcome: 'NOTICE_ONLY', notices: [], warnings: [], as_of: '2027-07-01', generated_by: i.generated_by, validation: i.validation, plan_currency: 'USD', config: CONFIG } as const;
    assert.throws(() => renderNoticePlan(notice), RenderError);
    assert.throws(() => renderNoticePlan({ ...notice, notices: ['HOLD_COUNTRY'], request: { ...request, language: 'bn' } }), RenderError);
  });

  test('a logistics-only option: no hospital, LOGISTICS_ONLY outcome and headline, "Awaiting quote" hospital line not in totals', () => {
    const o = clone(os);
    const a = o.option_sets[0] as OptionSets['option_sets'][number];
    a.label_code = 'LOGISTICS_ONLY';
    a.hospital_id = null;
    a.slots = a.slots.map((s) => (s.slot === 'HOSPITAL' ? { ...s, state: 'NONE_AVAILABLE', candidates: [] } : s));
    for (const it of a.items) if (it.item_key === 'hospital_consult' || it.item_key === 'hospital_treatment') Object.assign(it, { provider_ref: null, source_record_ids: [], flags: ['NEEDS_COORDINATOR', 'UNSELECTED'] });
    o.option_sets = [a];
    const c = clone(comp);
    c.options = [{
      option_set_id: 'opt_A',
      label_code: 'LOGISTICS_ONLY',
      selections: [
        { slot: 'STAY_PRE', candidate_id: 'stay_ccu_T01', reason_codes: ['ACCESSIBLE'] },
        { slot: 'STAY_RECOVERY', candidate_id: 'stay_ccu_T01', reason_codes: ['ACCESSIBLE'] },
        { slot: 'TRANSFER', candidate_id: 'cab_ccu_T01', reason_codes: ['LOWEST_RANGE'] },
      ],
      explanation: 'Travel and stay only.',
    }];
    const plan = renderPlan(input({ optionSets: o, composition: c }));
    assert.equal(plan.outcome, 'LOGISTICS_ONLY');
    assert.equal(plan.rendered.options[0]?.headline, 'Travel, stay and visa. Hospital not chosen yet');
    const treatment = plan.rendered.options[0]?.items.find((x) => x.item_id === 'it_A_hospital_treatment');
    assert.deepEqual([treatment?.provider_text, treatment?.cost_text, treatment?.confidence_text, treatment?.note], [null, 'Awaiting quote', 'Not in totals', null]);
    assert.deepEqual(plan.rendered.options[0]?.totals_text.incl_indicative_hospital, 'Not available yet');
    assert.equal(plan.options[0]?.items[0]?.confidence, 'UNKNOWN', 'a consult with no record and no provider');
  });
});

describe('request screen', () => {
  test('a missing country row throws; no treatment record is UNSUPPORTED_PROCEDURE; a passing request continues', async () => {
    const { screenRequest, screenTreatment, RequestScreenError } = await import('./request-screen.ts');
    assert.throws(() => screenRequest({ ...request, nationality: 'KE' }, cs.countries), RequestScreenError);
    assert.equal(screenRequest(request, cs.countries), null);
    assert.deepEqual(screenTreatment(request, null), { notices: ['UNSUPPORTED_PROCEDURE'], warnings: [] });
    assert.deepEqual(screenTreatment({ ...request, procedure: { code: 'ORTHO_THR' } }, cs.treatment), { notices: ['UNSUPPORTED_PROCEDURE'], warnings: [] });
    assert.equal(screenTreatment(request, cs.treatment), null);
  });
});

describe('review G-2: STALE_DATA follows the final picks, not the rank-1 picks', () => {
  test('the model picks a rank-2 stay whose rate card is stale: flag, warning, notice and STALE_DATA_PRESENT are added', () => {
    const set = clone(cs);
    (set.rate_cards.find((c) => c.id === 'rc_stay_ccu_T04_dbl') as { valid_until: string }).valid_until = '2027-06-30';
    const c = clone(comp);
    for (const s of (c.options[0] as PlanComposition['options'][number]).selections) if (s.slot === 'STAY_PRE') Object.assign(s, { candidate_id: 'stay_ccu_T04', reason_codes: [] });
    const plan = renderPlan(input({ candidateSet: set, composition: c }));
    const stay = plan.options[0]?.items.find((it) => it.item_key === 'stay_pre');
    assert.deepEqual(stay?.flags, ['STALE_DATA']);
    assert.ok(plan.warnings.some((w) => w.code === 'STALE_DATA' && w.item_id === stay?.item_id));
    assert.ok(!plan.options[0]?.items.find((it) => it.item_key === 'stay_recovery')?.flags.includes('STALE_DATA'), 'the recovery stay is still the fresh rank-1 pick');
    assert.ok(plan.notices.some((n) => n.code === 'STALE_DATA'));
    assert.equal(plan.assumptions.at(-1)?.code, 'STALE_DATA_PRESENT');
    assert.ok(plan.assumptions.at(-1)?.source_ids.includes('rc_stay_ccu_T04_dbl'));
  });

  test('the generator flagged a stale rank-1 pick but the model picked a fresh one: the flag, warning, notice and assumption are dropped', () => {
    const o = clone(os);
    const a = o.option_sets[0] as OptionSets['option_sets'][number];
    const stayPre = a.items.find((it) => it.item_key === 'stay_pre') as OptionSets['option_sets'][number]['items'][number];
    stayPre.flags = ['STALE_DATA'];
    o.warnings.push({ code: 'STALE_DATA', severity: 'WARN', rule_ref: null, option_id: a.option_set_id, item_id: stayPre.item_id });
    o.screen.notices = ['STALE_DATA'];
    const c = clone(comp);
    c.assumptions.push({ code: 'STALE_DATA_PRESENT' });
    const plan = renderPlan(input({ optionSets: o, composition: c }));
    assert.deepEqual(plan.options[0]?.items.find((it) => it.item_key === 'stay_pre')?.flags, []);
    assert.ok(!plan.warnings.some((w) => w.code === 'STALE_DATA'));
    assert.ok(!plan.notices.some((n) => n.code === 'STALE_DATA'));
    assert.ok(!plan.assumptions.some((x) => x.code === 'STALE_DATA_PRESENT'));
  });
});

describe('contracts v1.4 renderer rules', () => {
  test('PC-2: rendered.warnings has one entry per warning, same order, with the chip text as shown', () => {
    const plan = renderPlan(input());
    assert.equal(plan.rendered.warnings.length, plan.warnings.length);
    assert.deepEqual(plan.rendered.warnings[0], { code: 'RETURN_UNSCHEDULED', option_id: 'opt_A', item_id: null, text: 'Return flight: date not set until your hospital says you can travel', shown: true });
  });

  test('D32 and proposal 2: display rules per option; never-shown codes; slots filled', () => {
    const w = (code: string, option_id: string | null = 'opt_A') => ({ code, severity: 'WARN', rule_ref: 'D1', option_id }) as never;
    const out = renderedWarnings([w('ARRIVAL_TOO_LATE'), w('FLIGHT_LANDS_TOO_LATE'), w('ARRIVAL_TOO_LATE', 'opt_B'), w('VISA_LEAD_NOT_MET'), w('VISA_TIMING_AT_RISK'), w('VISA_LEAD_NOT_MET', 'opt_C'), w('PICKUP_MISMATCH'), w('HOLD_COUNTRY', null), w('ATTENDANT_LIMIT_EXCEEDED'), w('STALE_DATA')], { LIMIT: '2', STALE_PERIOD: '6 months' });
    assert.deepEqual(out.map((x) => `${x.code}/${x.option_id}:${x.shown ? x.text : 'hidden'}`), [
      'ARRIVAL_TOO_LATE/opt_A:hidden', // D32: D11's chip says it on this option
      'FLIGHT_LANDS_TOO_LATE/opt_A:Your flight lands too close to your first appointment',
      'ARRIVAL_TOO_LATE/opt_B:You would arrive too close to your first appointment', // no flight chip on opt_B
      'VISA_LEAD_NOT_MET/opt_A:hidden', // proposal 2: D4's chip is on the option
      'VISA_TIMING_AT_RISK/opt_A:The visa may not be ready before you arrive',
      'VISA_LEAD_NOT_MET/opt_C:The visa may not be ready before you arrive', // shown with D4's text where D4's chip is absent
      'PICKUP_MISMATCH/opt_A:hidden', // never shown
      'HOLD_COUNTRY/null:hidden', // notice only
      'ATTENDANT_LIMIT_EXCEEDED/opt_A:Up to 2 companions can travel on a medical attendant visa. Others need a different visa type',
      'STALE_DATA/opt_A:Last checked over 6 months ago',
    ]);
    assert.ok(out.every((x) => (x.shown ? typeof x.text === 'string' : x.text === null)));
  });

  test('PC-5: TURN-scope kill switch and fallback texts make no promise; PLAN scope keeps it; NO_ALTERNATIVE and CHANGE_FAILED', () => {
    assert.equal(noticeText('KILL_SWITCH', CONFIG, 'TURN'), 'Our online planner is paused right now. Your plan is saved as it is.');
    assert.equal(noticeText('COORDINATOR_FALLBACK', CONFIG, 'TURN'), "We couldn't answer this online right now. Your plan is saved as it is. Nothing has been booked or charged.");
    assert.match(noticeText('KILL_SWITCH', CONFIG), /Our team will prepare your plan within 2 business days\.$/);
    for (const code of ['KILL_SWITCH', 'COORDINATOR_FALLBACK', 'NO_ALTERNATIVE', 'CHANGE_FAILED'] as const) assert.doesNotMatch(noticeText(code, CONFIG, 'TURN'), /our team will|\[|\{/i, code);
    assert.equal(noticeText('NO_ALTERNATIVE', CONFIG), "We couldn't find another checked choice that fits. Your plan hasn't changed.");
  });

  test('KD-1: [STALE_PERIOD] fills the stale-data notice and assumption sentence; the stored template keeps the slot, no number word', () => {
    assert.equal(noticeText('STALE_DATA', CONFIG), "Some details were last checked more than 6 months ago. We'll check them again before anything is arranged.");
    const c = clone(comp);
    c.assumptions.push({ code: 'STALE_DATA_PRESENT' });
    const set = clone(cs);
    (set.rate_cards.find((r) => r.id === 'rc_stay_ccu_T01_dbl') as { valid_until: string }).valid_until = '2027-06-30';
    const plan = renderPlan(input({ composition: c, candidateSet: set }));
    const i = plan.assumptions.findIndex((a) => a.code === 'STALE_DATA_PRESENT');
    assert.equal(plan.assumptions[i]?.template_id, 'asm_stale_data_present.v3');
    assert.match(plan.assumptions[i]?.text_template ?? '', /\[STALE_PERIOD\]/);
    assert.equal(plan.rendered.assumptions[i], 'Some details were last checked more than 6 months ago. We will check them again before we arrange anything.');
  });

  test('T-032b review Y-1: [STALE_PERIOD] is grammatical for any configured period ("1 month", "12 months")', () => {
    assert.equal(noticeText('STALE_DATA', { ...CONFIG, stale_after_months: 1 }), "Some details were last checked more than 1 month ago. We'll check them again before anything is arranged.");
    assert.equal(noticeText('STALE_DATA', { ...CONFIG, stale_after_months: 12 }), "Some details were last checked more than 12 months ago. We'll check them again before anything is arranged.");
    const [chip] = renderedWarnings([{ code: 'STALE_DATA', severity: 'WARN', rule_ref: null, option_id: 'opt_A', item_id: 'it_A_stay_pre' }], { STALE_PERIOD: stalePeriod({ stale_after_months: 1 }) });
    assert.equal(chip?.text, 'Last checked over 1 month ago');
  });

  test('design note §6.3 proposal 3: an unknown official visa fee shows "Fee not known yet", never "Awaiting quote"', () => {
    const set = clone(cs);
    set.visa_fees = [];
    const plan = renderPlan(input({ candidateSet: set }));
    const i = plan.options[0]!.items.findIndex((it) => it.type === 'VISA');
    assert.equal(plan.options[0]!.items[i]!.cost, null);
    assert.equal(plan.rendered.options[0]!.items[i]!.cost_text, 'Fee not known yet');
    assert.equal(plan.rendered.options[0]!.items[i]!.confidence_text, 'Not in totals');
  });

  test('PC-6 headlines: EARLIEST and LOWEST_COST compare with "the options we suggested" (v1.5: hdl_lowest_cost.v3, T33-m5)', () => {
    const plan = renderPlan(input());
    assert.deepEqual(plan.options.map((o) => o.explain.headline_template_id), ['hdl_balanced.v1', 'hdl_earliest.v2', 'hdl_lowest_cost.v3']);
    assert.match(plan.rendered.options[2]!.headline, /: the lowest cost estimate of the options we suggested$/);
  });

  test('contracts v1.5 Y-3: the superlative "Why this?" lines say "of the options we suggested", never "of these options"', () => {
    const plan = renderPlan(input());
    assert.ok(plan.rendered.options[1]!.why_lines.includes('It has the earliest planned first appointment of the options we suggested: 14 Jul 2027.'));
    assert.ok(plan.rendered.options[2]!.why_lines.includes('It has the lowest cost estimate of the options we suggested: US$4,530–6,410.'));
    assert.ok(!plan.rendered.options.flatMap((o) => o.why_lines).some((l) => l.includes('of these options')));
  });
});
