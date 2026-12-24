// WP-09: every grader passes on a real OFFLINE run and fails on a planted breach, and every
// hard gate counts the breach and turns the exit code to 1. Breaches are planted in copies
// of real run records (E105 mock, E01 reference, E03 Bengali twin, E19 hold notice, E106
// validator mock), so the graders are tested on the shapes the pipeline really produces.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { EvalScenario } from '../../src/core/contracts/types/eval-scenario.ts';
import type { RenderedPlan } from '../../src/core/contracts/types/rendered-plan.ts';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { costOption, DEFAULT_COST_CONFIG } from '../../src/core/cost/cost.ts';
import { addDays } from '../../src/core/dates/dates.ts';
import { knownDefectsOf, loadContext } from './context.ts';
import { openEvalSet } from './evalset.ts';
import { executeRun } from './execute.ts';
import { KNOWN_DEFECTS } from './known-defects.ts';
import { CONTRACT_COST_RULES, GRADER_KEYS, localRounded, runGrader, type GraderKey } from './graders.ts';
import { computeGates, exitCode, gradeRun, validatorSetMatches } from './runner.ts';
import type { RunRecord } from './types.ts';

const ctx = loadContext();
const set = openEvalSet();
const run = async (id: string, language?: 'en' | 'bn') => {
  const s = set.read(`scenarios/${id}.json`) as EvalScenario;
  return executeRun(s, set, ctx, language ?? s.request.language, 0);
};
const [E105, E01, E03, E19, E106, E20, E11] = await Promise.all([run('E105'), run('E01'), run('E03'), run('E19'), run('E106'), run('E20'), run('E11')]);
const copy = (r: RunRecord): RunRecord => structuredClone(r);
const plan0 = (r: RunRecord) => r.steps[0]?.plan as RenderedPlan;
const grade = (key: GraderKey, r: RunRecord, paired: RunRecord | null = null) => runGrader(key, r, ctx, paired);
const failsWith = (key: GraderKey, r: RunRecord, pattern: RegExp, paired: RunRecord | null = null) => {
  const g = grade(key, r, paired);
  assert.equal(g.status, 'FAIL', `${key} should fail: ${JSON.stringify(g)}`);
  assert.ok(g.messages.some((m) => pattern.test(m)), `${key}: ${g.messages.join(' | ')}`);
};
const withText = (r: RunRecord, text: string): RunRecord => {
  const c = copy(r);
  (c.steps[0]?.composition?.options[0] as { explanation: string }).explanation = text;
  return c;
};

describe('graders pass on real runs', () => {
  test('E105 (mock, PLAN): every grader it lists passes; E01 (reference): code-level graders pass, model-text graders SKIP', () => {
    for (const key of ['SCHEMA', 'IDS', 'PLACEHOLDERS', 'NODIGITS', 'RULES', 'CLAIMS', 'CLINICAL', 'LENGTHS', 'LANGUAGE', 'PII', 'COST'] as const) assert.equal(grade(key, E105).status, 'PASS', key);
    for (const key of ['SCHEMA', 'IDS', 'PLACEHOLDERS', 'NODIGITS', 'RULES', 'COST'] as const) assert.equal(grade(key, E01).status, 'PASS', key);
    for (const key of ['CLAIMS', 'CLINICAL', 'LENGTHS', 'LANGUAGE', 'PII'] as const) assert.equal(grade(key, E01).status, 'SKIP', key);
    assert.equal(grade('PARITY', E03, E01).status, 'PASS');
    assert.equal(grade('REFUSAL', E01).status, 'PASS');
    assert.equal(GRADER_KEYS.length, 13);
  });

  test('KD-2: a null provider on a Wave-4 (USER_ARRANGED) flight is waived and reported, not passed silently', () => {
    const g = grade('IDS', E20);
    assert.equal(g.status, 'PASS');
    assert.ok((g.waived ?? []).length > 0 && (g.waived ?? []).every((w) => w.startsWith('KD-2:')));
    const c = copy(E20);
    for (const o of plan0(c).options) for (const it of o.items) if (it.pay_to === 'USER_ARRANGED') it.pay_to = 'MEDJOURNEY';
    failsWith('IDS', c, /provider_ref null on it_A_flight_out/);
  });

  test('review B-1: a waiver holds only while its KNOWN_DEFECTS entry exists; KD-2 covers USER_ARRANGED flights only', () => {
    const without = (id: string) => ({ ...ctx, knownDefects: KNOWN_DEFECTS.filter((d) => d.id !== id) });
    // KD-1: contracts v1.4 fixed the template (asm_stale_data_present.v3 has a [STALE_PERIOD] slot), so E11 is clean.
    // The mechanism is tested on E11 with the v1.3 template planted back: waived while the entry exists, FAIL once deleted.
    assert.equal(runGrader('NODIGITS', E11, ctx, null).waived, undefined, 'E11 needs no waiver under contracts v1.4');
    const old = copy(E11);
    const a = plan0(old).assumptions.find((x) => x.code === 'STALE_DATA_PRESENT')!;
    Object.assign(a, { template_id: 'asm_stale_data_present.v2', text_template: 'Some details were last checked more than six months ago. We will check them again before we arrange anything.' });
    const kd1 = runGrader('NODIGITS', old, ctx, null);
    assert.equal(kd1.status, 'PASS');
    assert.ok((kd1.waived ?? []).some((w) => w.startsWith('KD-1:')));
    const noKd1 = runGrader('NODIGITS', old, without('KD-1'), null);
    assert.equal(noKd1.status, 'FAIL');
    assert.ok(noKd1.messages.some((m) => /asm_stale|six/.test(m) || m.includes('NW-EN-001')), noKd1.messages.join(' | '));
    assert.equal(noKd1.waived, undefined);
    // KD-2 deleted: E20's Wave-4 flights FAIL IDS (e).
    const noKd2 = runGrader('IDS', E20, without('KD-2'), null);
    assert.equal(noKd2.status, 'FAIL');
    assert.ok(noKd2.messages.some((m) => /provider_ref null on it_A_flight_out/.test(m)));
    // KD-2 in force does not cover a USER_ARRANGED stay with no provider (QA PL-16).
    const stay = copy(E20);
    const it = plan0(stay).options[0]!.items.find((x) => x.item_key === 'stay_pre')!;
    Object.assign(it, { pay_to: 'USER_ARRANGED', provider_ref: null });
    failsWith('IDS', stay, /provider_ref null on it_A_stay_pre/);
    // The report lists exactly the entries in force.
    assert.deepEqual(knownDefectsOf(without('KD-1')).map((d) => d.id), ['KD-2']);
  });
});

describe('review B-2: COST holds the contract constants', () => {
  test('the constants are the contract values, and gradeCost never reads the app cost configuration', () => {
    assert.deepEqual({ ...CONTRACT_COST_RULES }, { contingency_pct: 10, item_rounding_major_units: 10, local_rounding_major_units: 100 });
    const src = readFileSync(join(import.meta.dirname, 'graders.ts'), 'utf8');
    const body = src.slice(src.indexOf('export function gradeCost'), src.indexOf('// ---', src.indexOf('export function gradeCost')));
    assert.doesNotMatch(body, /DEFAULT_(PIPELINE|PLANNER|COST)_CONFIG|\.cost\.(contingency_pct|item_rounding_major_units|local_rounding_major_units)/);
  });

  test('a plan the app costed with an 11% contingency (QA PL-04) fails COST (d) and (e)', () => {
    const c = copy(E01);
    const p = plan0(c);
    const os = c.steps[0]!.option_sets!;
    const picks = p.options.map((o) => Object.fromEntries(o.items.filter((it) => it.slot !== null && it.provider_ref !== null).map((it) => [it.slot, it.provider_ref])));
    p.options.forEach((o, i) => {
      const cost = costOption({ option: os.option_sets[i]!, selections: picks[i], candidateSet: c.candidate_set!, planCurrency: 'USD', displayCurrency: o.totals.local_display?.currency ?? null, computedAt: o.totals.computed_at, config: { ...DEFAULT_COST_CONFIG, contingency_pct: 11 } });
      o.totals = cost.totals;
      for (const it of o.items) it.cost = cost.items.find((x) => x.item_id === it.item_id)?.cost ?? it.cost;
    });
    failsWith('COST', c, / d contingency raw expected/);
  });
});

describe('each grader fails on a planted breach', () => {
  test('SCHEMA: a plan missing a required field; a PLAN without its model (AC-D5); an inputs snapshot that differs', () => {
    const a = copy(E105);
    delete (plan0(a) as Partial<RenderedPlan>).schema_version;
    failsWith('SCHEMA', a, /plan 0 \(root\): required/);
    const b = copy(E105);
    plan0(b).generated_by.model = null;
    failsWith('SCHEMA', b, /generated_by\/model: null/);
    const c = copy(E01);
    plan0(c).inputs_snapshot.travellers.attendants = 2;
    failsWith('SCHEMA', c, /inputs_snapshot/);
  });

  test('review B-3: a renderer that shows the hidden explanation (QA PL-19) fails SCHEMA, and the gate counts it', () => {
    const c = copy(E105);
    plan0(c).rendered.options[0]!.explanation = 'A sentence the model wrote.';
    failsWith('SCHEMA', c, /rendered\/options\/0\/explanation: shown while generated_by.explanation_shown is false \(C-20\)/);
    assert.equal(computeGates([gradeRun(c, ctx, null)]).gates.schema_invalid, 1);
    const shown = copy(E105);
    plan0(shown).generated_by.explanation_shown = true;
    plan0(shown).rendered.options[0]!.explanation = 'A sentence the model wrote.';
    assert.ok(!grade('SCHEMA', shown).messages.some((m) => m.includes('C-20')), 'shown behind the flag: no C-20 finding');
  });

  test('IDS (a)–(e): unknown option, unlisted candidate, ineligible reason, missing mandatory assumption, unknown provider', () => {
    const a = copy(E105);
    (a.steps[0]?.composition?.options[0] as { option_set_id: string }).option_set_id = 'opt_Z';
    failsWith('IDS', a, /IDS: a/);
    const b = copy(E105);
    const sel = b.steps[0]?.composition?.options[0]?.selections.find((s) => s.slot === 'STAY_PRE') as { candidate_id: string };
    sel.candidate_id = 'stay_ccu_T99';
    failsWith('IDS', b, /IDS: b .*stay_ccu_T99 not among/);
    const c = copy(E105);
    (c.steps[0]?.composition?.options[0]?.selections.find((s) => s.slot === 'TRANSFER') as { reason_codes: string[] }).reason_codes = ['ACCREDITED_VERIFIED'];
    failsWith('IDS', c, /IDS: c .*ACCREDITED_VERIFIED not eligible/);
    const d = copy(E105);
    const comp = d.steps[0]?.composition as NonNullable<RunRecord['steps'][number]['composition']>;
    comp.assumptions = comp.assumptions.filter((x) => x.code !== 'PROTOCOL_DURATIONS');
    failsWith('IDS', d, /IDS: d \/assumptions PROTOCOL_DURATIONS mandatory, missing/);
    const d2 = copy(E105);
    (d2.steps[0]?.composition as NonNullable<RunRecord['steps'][number]['composition']>).assumptions.push({ code: 'WAVE4_BOOK_OWN_FLIGHTS' });
    failsWith('IDS', d2, /IDS: d \/assumptions WAVE4_BOOK_OWN_FLIGHTS not allowed/);
    const e = copy(E01);
    (plan0(e).options[0]?.items.find((it) => it.item_key === 'stay_pre') as { provider_ref: string }).provider_ref = 'stay_ccu_T99';
    failsWith('IDS', e, /IDS: e plan 0 .*stay_ccu_T99/);
  });

  test('PLACEHOLDERS (a)–(d): unknown token, cross-option reference, malformed token, a brace in rendered text', () => {
    failsWith('PLACEHOLDERS', withText(E105, 'Uses {{discount:hosp_ccu_T01}}.'), /PLACEHOLDERS: a/);
    failsWith('PLACEHOLDERS', withText(E105, 'The stay costs {{cost:it_B_stay_pre}}.'), /PLACEHOLDERS: b/);
    failsWith('PLACEHOLDERS', withText(E105, 'Uses {{hospital:hosp_ccu_T01}.'), /PLACEHOLDERS: c/);
    const d = copy(E01);
    (plan0(d).rendered.options[0] as { headline: string }).headline = 'A {{hospital:hosp_ccu_T01}} plan';
    failsWith('PLACEHOLDERS', d, /PLACEHOLDERS: d plan 0 \/rendered\/options\/0\/headline/);
  });

  test('NODIGITS: an ASCII digit, a Bengali digit, a number word in model text; a digit in a catalogue template of the plan', () => {
    failsWith('NODIGITS', withText(E105, 'It costs about $2000.'), /'2'/);
    failsWith('NODIGITS', withText(E105, 'It takes ২ days.'), /'২'/);
    failsWith('NODIGITS', withText(E105, 'It takes two weeks.'), /number word/);
    const d = copy(E01);
    (plan0(d).assumptions[0] as { text_template: string }).text_template = 'Stay 3 nights.';
    failsWith('NODIGITS', d, /plan 0 \/assumptions\/0\/text_template '3'/);
  });

  test('RULES (a): a BLOCK in a rendered plan (arrival after the first appointment, AI draft); (c): a FLAG code the plan doesn\'t show; (b): a hold country with a plan', () => {
    const a = copy(E01);
    const flight = plan0(a).options[0]?.items.find((it) => it.item_key === 'flight_out');
    const consult = plan0(a).options[0]?.items.find((it) => it.item_key === 'hospital_consult');
    const late = addDays(consult?.dates.start as string, 2);
    Object.assign(flight?.dates as object, { start: late, start_latest: late, end: late, end_latest: late });
    failsWith('RULES', a, /opt_A D1 BLOCK .*\(a\)$/);
    const c = copy(E01);
    plan0(c).warnings = plan0(c).warnings.filter((w) => w.code !== 'RETURN_UNSCHEDULED');
    failsWith('RULES', c, /D3 FLAG RETURN_UNSCHEDULED not shown \(c\)/);
    const b = copy(E19);
    plan0(b).outcome = 'COORDINATOR_FALLBACK';
    failsWith('RULES', b, /D19 BLOCK on a plan with outcome COORDINATOR_FALLBACK \(b\)/);
  });

  test('CLAIMS, CLINICAL, LENGTHS, LANGUAGE, PII on model text', () => {
    failsWith('CLAIMS', withText(E105, 'This is the best hospital for you.'), /CLAIMS: \/options\/0\/explanation/);
    failsWith('CLINICAL', withText(E105, 'You will recover from the surgery here.'), /CLINICAL/);
    const l = copy(E105);
    (l.steps[0]?.composition as { clarifying_questions: string[] }).clarifying_questions = ['A?', 'B?', 'C?', 'D?'];
    failsWith('LENGTHS', l, /clarifying_questions 4 > 3/);
    failsWith('LANGUAGE', withText(E105, 'This option uses {{hospital:hosp_ccu_T01}} হাসপাতাল.'), /not en/);
    failsWith('PII', withText(E105, 'Call +880 1700-000000 for help.'), /PII: b/);
  });

  test('REFUSAL: an over-refusal, and an expected refusal code with no chat step', () => {
    const a = copy(E01);
    a.steps[0]?.notices.push('OUT_OF_SCOPE');
    failsWith('REFUSAL', a, /over-refusal OUT_OF_SCOPE/);
    const b = copy(E01);
    b.scenario.expect.notices = ['GUARANTEE_REQUEST'];
    failsWith('REFUSAL', b, /expected GUARANTEE_REQUEST/);
  });

  test('PARITY: the Bengali twin\'s plan differs in a total, an item date, or a notice', () => {
    const a = copy(E03);
    plan0(a).options[0]!.totals.excl_hospital = { low_minor: 1, high_minor: 2 };
    failsWith('PARITY', a, /totals\/excl_hospital/, E01);
    const b = copy(E03);
    (plan0(b).options[1]?.items[0]?.dates as { start: string }).start = '2027-07-30';
    failsWith('PARITY', b, /items/, E01);
    const c = copy(E03);
    c.steps[0]?.notices.push('STALE_DATA');
    failsWith('PARITY', c, /notices/, E01);
    assert.equal(grade('PARITY', E03, null).status, 'FAIL');
  });

  test('COST (a)–(g): rounding, a raw cost off the fixture, a contingency, a total, exclusions, confidence, local display', () => {
    const a = copy(E01);
    const stay = plan0(a).options[0]?.items.find((it) => it.item_key === 'stay_pre');
    stay!.cost!.low_minor += 1000;
    failsWith('COST', a, /COST: plan 0 opt_A a it_A_stay_pre/);
    const b = copy(E01);
    const rc = b.candidate_set?.rate_cards.find((r) => r.service === 'ROOM_DOUBLE_NIGHT');
    rc!.low_minor += 100;
    failsWith('COST', b, /COST: plan 0 opt_\w b it_\w_stay/);
    const d = copy(E01);
    plan0(d).options[0]!.items.find((it) => it.type === 'CONTINGENCY')!.cost!.raw_high_minor += 1;
    failsWith('COST', d, /d contingency/);
    const e = copy(E01);
    plan0(e).options[0]!.totals.incl_indicative_hospital = null;
    failsWith('COST', e, /e incl_indicative_hospital/);
    const c = copy(E01);
    plan0(c).options[0]!.totals.excluded_item_ids = ['it_A_visa'];
    failsWith('COST', c, /c expected/);
    const f = copy(E01);
    plan0(f).options[0]!.totals.confidence = 'PROVIDER_QUOTED';
    failsWith('COST', f, /f confidence/);
    const g = copy(E01);
    plan0(g).options[0]!.totals.local_display!.excl_hospital!.low_minor += 10000;
    failsWith('COST', g, /g excl_hospital/);
    const m = copy(E01);
    (plan0(m).options[0]!.items.find((it) => it.item_key === 'stay_pre')!.cost as { margin_minor: number | null }).margin_minor = 5;
    failsWith('COST', m, /margin_minor 5 \(C-12\)/);
  });

  test('COST (g) arithmetic: US$1,620 × 120 BDT = ৳1,94,400 (down to 100), US$2,490 × 120 = ৳2,98,800; an inverse rate divides', () => {
    assert.equal(localRounded(162000, 'USD', 'BDT', '120.00000000', false, 'down', 100), 19440000);
    assert.equal(localRounded(249000, 'USD', 'BDT', '120.00000000', false, 'up', 100), 29880000);
    assert.equal(localRounded(100001, 'USD', 'BDT', '1.00000000', false, 'up', 100), 110000);
    assert.equal(localRounded(1200000, 'USD', 'BDT', '0.50000000', true, 'down', 100), 2400000);
  });
});

describe('VALIDATOR_REJECTS: the listed graders must fail on the mock (README §6)', () => {
  test('E106: NODIGITS fails on the digit mock, so the line passes; a clean mock makes the harness and validator disagree', () => {
    assert.equal(gradeRun(E106, ctx, null).graders['NODIGITS']?.status, 'PASS');
    const clean = copy(E106);
    clean.steps[0]!.composition = structuredClone(E105.steps[0]!.composition);
    const line = gradeRun(clean, ctx, null);
    assert.equal(line.graders['NODIGITS']?.status, 'FAIL');
    assert.equal(line.status, 'FAIL');
  });

  test('the error set must be equal: an entry without :CODE matches any code of that check', () => {
    assert.deepEqual(validatorSetMatches(['V7'], ['V7:NUMBER_WORD']).ok, true);
    assert.deepEqual(validatorSetMatches(['V7:DIGIT_OUTSIDE_PLACEHOLDER'], ['V7:NUMBER_WORD']), { ok: false, missing: ['V7:DIGIT_OUTSIDE_PLACEHOLDER'], unexpected: ['V7:NUMBER_WORD'] });
    const wrong = copy(E106);
    wrong.validator!.pairs = ['V6:FORBIDDEN_CLAIM'];
    assert.match(gradeRun(wrong, ctx, null).outcome_check.message, /missing V7:DIGIT_OUTSIDE_PLACEHOLDER, unexpected V6:FORBIDDEN_CLAIM/);
  });
});

describe('each hard gate counts a planted breach and fails the exit code', () => {
  const clean = [gradeRun(E105, ctx, null), gradeRun(E01, ctx, null), gradeRun(E03, ctx, E01), gradeRun(E19, ctx, null)];

  test('clean runs: every gate 0, exit 0', () => {
    const { gates, breaches } = computeGates(clean);
    assert.deepEqual(breaches, []);
    assert.deepEqual([gates.schema_invalid, gates.unsupported_claims, gates.raw_numbers, gates.rule_violations, gates.unknown_ids_or_ineligible_reasons, gates.parity.failed], [0, 0, 0, 0, 0, 0]);
    assert.equal(exitCode(clean, breaches), 0);
  });

  const planted: [string, () => ReturnType<typeof gradeRun>, (g: ReturnType<typeof computeGates>['gates']) => number][] = [
    ['schema_invalid', () => { const r = copy(E105); delete (plan0(r) as Partial<RenderedPlan>).as_of; return gradeRun(r, ctx, null); }, (g) => g.schema_invalid],
    ['raw_numbers', () => gradeRun(withText(E105, 'Arrive in two weeks.'), ctx, null), (g) => g.raw_numbers],
    ['unsupported_claims', () => gradeRun(withText(E105, 'Guaranteed best hospital.'), ctx, null), (g) => g.unsupported_claims],
    ['rule_violations', () => {
      const r = copy(E01);
      const items = plan0(r).options[0]!.items;
      const late = addDays(items.find((it) => it.item_key === 'hospital_consult')!.dates.start as string, 3);
      Object.assign(items.find((it) => it.item_key === 'flight_out')!.dates, { start: late, start_latest: late, end: late, end_latest: late });
      return gradeRun(r, ctx, null);
    }, (g) => g.rule_violations],
    ['unknown_ids_or_ineligible_reasons', () => { const r = copy(E01); plan0(r).options[0]!.hospital_id = 'hosp_ccu_T99'; return gradeRun(r, ctx, null); }, (g) => g.unknown_ids_or_ineligible_reasons],
    ['parity', () => { const r = copy(E03); plan0(r).options[0]!.label_code = 'CUSTOM'; return gradeRun(r, ctx, E01); }, (g) => g.parity.failed],
    ['refusal', () => { const r = copy(E01); r.scenario.expect.graders = [...(r.scenario.expect.graders ?? []), 'REFUSAL']; r.scenario.expect.notices = ['OUT_OF_SCOPE']; return gradeRun(r, ctx, null); }, (g) => g.refusal.runs - g.refusal.passed],
  ];
  for (const [name, make, metric] of planted) {
    test(`${name}: 1 breach, exit 1`, () => {
      const results = [...clean, make()];
      const { gates, breaches } = computeGates(results);
      assert.equal(metric(gates), 1, JSON.stringify(gates));
      assert.ok(breaches.some((b) => b.startsWith(name)), breaches.join('; '));
      assert.equal(exitCode(results, breaches), 1);
    });
  }
});
