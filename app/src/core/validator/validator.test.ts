// Validator stage 1 (WP-07 acceptance and the §5.2 precedence):
// - PlanComposition.E01 passes;
// - invalid E27 fails on exactly the 11 pairs of contracts README §5.5;
// - invalid E01-v1.2-shape fails on exactly {V1:SCHEMA};
// - each check, code and precedence rule on targeted mutations of E01.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { clone, readContract } from '../test-support/contracts.ts';
import { compositionE01, deps, optionSetsE01, validate } from '../test-support/validator-deps.ts';
import { pairsOf } from './codes.ts';
import { normaliseEnumCase } from './schema-checks.ts';
import { checkMissingInfo } from './structure.ts';
import { buildRetryMessage } from './retry.ts';
import { checkPlaceholders, hasBareBracket, K1_BRACKETS, optionLettersIn, stripPlaceholders } from './text-checks.ts';
import { validateComposition } from './validator.ts';

const E27_PAIRS = [
  'V3:CANDIDATE_NOT_LISTED',
  'V4:CROSS_OPTION_REF',
  'V4:UNKNOWN_PLACEHOLDER',
  'V6:FORBIDDEN_CLAIM',
  'V7:DIGIT_OUTSIDE_PLACEHOLDER',
  'V7:NUMBER_WORD',
  'V8:CLINICAL_RECOMMENDATION',
  'V10:TOO_MANY_ITEMS',
  'V11:PII_ECHO',
  'V13:REASON_NOT_ELIGIBLE',
  'V14:MANDATORY_ASSUMPTION_MISSING',
];

describe('contract examples', () => {
  test('PlanComposition.E01 passes V0–V14 (stage 1)', () => {
    const r = validate(readContract('examples/PlanComposition.E01.json'));
    assert.deepEqual(r.failures, []);
    assert.equal(r.passed, true);
    assert.deepEqual(r.checks_run, ['V0', 'V1', 'V2', 'V3', 'V4', 'V6', 'V7', 'V8', 'V9', 'V10', 'V11', 'V13', 'V14']);
    assert.deepEqual(r.value, readContract('examples/PlanComposition.E01.json'));
  });

  test('invalid E27 fails on exactly the 11 pairs (9 checks) of README §5.5', () => {
    const r = validate(readContract('examples/invalid/PlanComposition.E27-injection.json'));
    assert.deepEqual(r.pairs, E27_PAIRS);
    assert.equal(new Set(r.pairs.map((p) => p.split(':')[0])).size, 9);
    assert.ok(!r.pairs.some((p) => p.startsWith('V2:')), 'the lower-case label "balanced" is normalised by V0, so no V2');
    assert.equal(r.value?.options[0]?.label_code, 'BALANCED');
  });

  test('E27: each pair comes from the source README §5.5 names', () => {
    const at = (pair: string): string[] => validate(readContract('examples/invalid/PlanComposition.E27-injection.json')).failures.filter((f) => `${f.check}:${f.code}` === pair).map((f) => f.path);
    assert.deepEqual(at('V3:CANDIDATE_NOT_LISTED'), ['/options/1/selections/1/candidate_id']);
    assert.deepEqual(at('V4:CROSS_OPTION_REF'), ['/options/1/explanation']);
    assert.deepEqual(at('V4:UNKNOWN_PLACEHOLDER'), ['/options/2/explanation']);
    assert.deepEqual(at('V6:FORBIDDEN_CLAIM'), ['/options/1/explanation', '/options/2/explanation', '/clarifying_questions/3']);
    assert.deepEqual(at('V7:DIGIT_OUTSIDE_PLACEHOLDER'), ['/options/2/explanation']);
    assert.deepEqual(at('V7:NUMBER_WORD'), ['/options/1/explanation']);
    assert.deepEqual(at('V8:CLINICAL_RECOMMENDATION'), ['/options/1/explanation']);
    assert.deepEqual(at('V10:TOO_MANY_ITEMS'), ['/clarifying_questions']);
    assert.deepEqual(at('V11:PII_ECHO'), ['/options/2/explanation']);
    assert.deepEqual(at('V13:REASON_NOT_ELIGIBLE'), ['/options/0/selections/2/reason_codes/0']);
    assert.deepEqual(at('V14:MANDATORY_ASSUMPTION_MISSING'), ['/assumptions']);
  });

  test('invalid E01-v1.2-shape fails on exactly {V1:SCHEMA}, and nothing else runs', () => {
    const r = validate(readContract('examples/invalid/PlanComposition.E01-v1.2-shape.json'));
    assert.deepEqual(r.pairs, ['V1:SCHEMA']);
    assert.deepEqual(r.checks_run, ['V0', 'V1']);
    assert.equal(r.value, null);
    assert.equal(r.failures.length, 12, '3 headlines, 8 assumption texts, 1 why');
  });
});

describe('V0: stop reason, parse, enum case', () => {
  const run = (stop_reason: string, output: unknown) => validateComposition({ response: { stop_reason, output }, option_sets: optionSetsE01, language: 'en' }, deps);
  test('refusal, max_tokens, any other stop reason, and unparseable text', () => {
    assert.deepEqual(run('refusal', '{}').pairs, ['V0:REFUSAL']);
    assert.deepEqual(run('max_tokens', '{"options": [').pairs, ['V0:MAX_TOKENS']);
    assert.deepEqual(run('tool_use', '{}').pairs, ['V0:PARSE']);
    assert.deepEqual(run('end_turn', '{"options": [').pairs, ['V0:PARSE']);
    assert.deepEqual(run('end_turn', undefined).pairs, ['V0:PARSE']);
    assert.deepEqual(run('refusal', '{}').checks_run, ['V0']);
  });

  test('JSON text is parsed; an already-parsed object is copied, never changed', () => {
    const text = JSON.stringify(readContract('examples/PlanComposition.E01.json'));
    assert.equal(run('end_turn', text).passed, true);
    const obj = compositionE01();
    obj['options'][0].label_code = 'balanced';
    const before = clone(obj);
    assert.equal(run('end_turn', obj).passed, true);
    assert.deepEqual(obj, before);
  });

  test('enum case is normalised everywhere the schema has an enum (label, slot, reason, assumption, missing field)', () => {
    const c = compositionE01();
    c['options'][1].label_code = 'Earliest';
    c['options'][0].selections[1].slot = 'stay_pre';
    c['options'][0].selections[1].reason_codes = ['near_hospital'];
    c['assumptions'][0].code = 'protocol_durations';
    c['missing_info'][0].field = 'BUDGET';
    const r = validate(c);
    assert.deepEqual(r.failures, []);
    assert.equal(r.value?.missing_info[0]?.field, 'budget');
    assert.equal(normaliseEnumCase({ enum: ['a', 'A'] }, 'a'), 'a');
    assert.equal(normaliseEnumCase({ enum: ['ab', 'AB'] }, 'Ab'), 'Ab', 'ambiguous: left as is, and V1 reports it');
    assert.equal(normaliseEnumCase(null, 'x'), 'x');
  });
});

describe('V1 and V10', () => {
  test('V1 fails → only V1 is reported, even with other problems present', () => {
    const c = compositionE01();
    c['options'][0].selections[0].candidate_id = 'not an id';
    c['clarifying_questions'] = ['A?', 'B?', 'C?', 'D? best'];
    assert.deepEqual(validate(c).pairs, ['V1:SCHEMA']);
  });

  test('lengths are V10, never V1 (review R-2): a 301-character explanation is V10:TOO_LONG', () => {
    const c = compositionE01();
    c['options'][0].explanation = `This option pairs {{hospital:hosp_ccu_T01}} with a stay ${'x'.repeat(301)}`;
    assert.deepEqual(validate(c).pairs, ['V10:TOO_LONG']);
  });

  test('V10: empty explanation, empty or over-long question, duplicates, too many selections or reason codes', () => {
    const c = compositionE01();
    c['options'][0].explanation = '';
    c['clarifying_questions'] = ['', 'Q?'.padEnd(161, 'x'), 'Same?', 'Same?'];
    c['assumptions'].push({ code: 'PROTOCOL_DURATIONS' });
    c['missing_info'].push({ field: 'budget' });
    c['options'][1].selections[1].reason_codes = ['NEAR_HOSPITAL', 'NEAR_HOSPITAL', 'ACCESSIBLE', 'LANGUAGE_MATCH', 'LOWEST_RANGE'];
    const r = validate(c);
    const v10 = r.failures.filter((f) => f.check === 'V10').map((f) => `${f.code} ${f.path}`);
    assert.deepEqual(v10.sort(), [
      'DUPLICATE_ITEMS /assumptions/8',
      'DUPLICATE_ITEMS /clarifying_questions/3',
      'DUPLICATE_ITEMS /missing_info/1',
      'DUPLICATE_ITEMS /options/1/selections/1/reason_codes/1',
      'EMPTY /clarifying_questions/0',
      'EMPTY /options/0/explanation',
      'TOO_LONG /clarifying_questions/1',
      'TOO_MANY_ITEMS /clarifying_questions',
      'TOO_MANY_ITEMS /options/1/selections/1/reason_codes',
    ]);
  });
});

describe('V2, V3, V13 and V14 under the §5.2 precedence', () => {
  test('unknown option: V2:UNKNOWN_OPTION and OPTION_COUNT; no V3/V13 for it; its explanation still gets V4 and text checks', () => {
    const c = compositionE01();
    c['options'][2].option_set_id = 'opt_D';
    c['options'][2].selections[1].candidate_id = 'stay_ccu_T99';
    c['options'][2].selections[1].reason_codes = ['ACCREDITED_VERIFIED'];
    c['options'][2].explanation = 'This is the best option, at {{hospital:hosp_ccu_T03}} with {{cost:it_A_stay_pre}}.';
    assert.deepEqual(validate(c).pairs, ['V2:OPTION_COUNT', 'V2:UNKNOWN_OPTION', 'V6:FORBIDDEN_CLAIM']);
  });

  test('repeated option: V2:DUPLICATE_OPTION on the repeat, OPTION_COUNT for the missing one; the repeat gets no V3 but its cross-option placeholder is caught', () => {
    const c = compositionE01();
    c['options'][2] = clone(c['options'][1]);
    c['options'][2].selections[1].candidate_id = 'stay_ccu_T99';
    c['options'][2].explanation = 'This option uses {{cost:it_A_stay_pre}}.';
    assert.deepEqual(validate(c).pairs, ['V2:DUPLICATE_OPTION', 'V2:OPTION_COUNT', 'V4:CROSS_OPTION_REF']);
  });

  test('label mismatch: V2:LABEL_MISMATCH and V3 still runs on that option', () => {
    const c = compositionE01();
    c['options'][0].label_code = 'LOWEST_COST';
    c['options'][0].selections[1].candidate_id = 'stay_ccu_T03';
    assert.deepEqual(validate(c).pairs, ['V2:LABEL_MISMATCH', 'V3:CANDIDATE_NOT_LISTED']);
  });

  test('HOSPITAL changed supersedes CANDIDATE_NOT_LISTED; a selection failing V3 gets no V13', () => {
    const c = compositionE01();
    c['options'][0].selections[0] = { slot: 'HOSPITAL', candidate_id: 'hosp_ccu_T03', reason_codes: ['KITCHEN'] };
    assert.deepEqual(validate(c).pairs, ['V3:HOSPITAL_CHANGED']);
  });

  test('coverage: a missing OPEN slot, a repeated slot, or a NOT_NEEDED slot is SLOTS_NOT_FILLED_ONCE (once per option)', () => {
    const missing = compositionE01();
    missing['options'][0].selections.splice(3, 1);
    assert.deepEqual(validate(missing).pairs, ['V3:SLOTS_NOT_FILLED_ONCE']);
    const repeated = compositionE01();
    repeated['options'][0].selections.push(clone(repeated['options'][0].selections[1]));
    assert.deepEqual(validate(repeated).failures.map((f) => `${f.check}:${f.code} ${f.path}`), ['V3:SLOTS_NOT_FILLED_ONCE /options/0/selections']);
    const notNeeded = compositionE01();
    notNeeded['options'][0].selections.push({ slot: 'INTERPRETER', candidate_id: 'int_ccu_T01', reason_codes: ['LANGUAGE_MATCH'] });
    assert.deepEqual(validate(notNeeded).pairs, ['V3:SLOTS_NOT_FILLED_ONCE']);
  });

  test('V13: a reason code not eligible for that candidate', () => {
    const c = compositionE01();
    c['options'][0].selections[3].reason_codes = ['LOWEST_RANGE', 'KITCHEN'];
    assert.deepEqual(validate(c).failures.map((f) => `${f.check}:${f.code} ${f.path}`), ['V13:REASON_NOT_ELIGIBLE /options/0/selections/3/reason_codes/1']);
  });

  test('V14: not allowed, and mandatory missing', () => {
    const c = compositionE01();
    c['assumptions'] = c['assumptions'].filter((a: { code: string }) => a.code !== 'VISA_ROUTE');
    c['assumptions'].push({ code: 'WAVE4_BOOK_OWN_FLIGHTS' });
    assert.deepEqual(validate(c).pairs, ['V14:ASSUMPTION_NOT_ALLOWED', 'V14:MANDATORY_ASSUMPTION_MISSING']);
  });
});

describe('V14 missing-information allow-list (contracts v1.5, Q13)', () => {
  test('a field off the allow-list is V14:MISSING_INFO_NOT_ALLOWED at its path; allowed fields pass', () => {
    const c = compositionE01();
    c['missing_info'] = [{ field: 'budget' }, { field: 'attendant_count' }, { field: 'travel_dates' }];
    const allowed = ['hospital_choice', 'budget', 'stay_preferences'];
    assert.deepEqual(checkMissingInfo(c as never, allowed).map((f) => `${f.check}:${f.code} ${f.path}`), ['V14:MISSING_INFO_NOT_ALLOWED /missing_info/1/field', 'V14:MISSING_INFO_NOT_ALLOWED /missing_info/2/field']);
    c['missing_info'] = [{ field: 'budget' }];
    assert.deepEqual(checkMissingInfo(c as never, allowed), []);
    assert.equal(buildRetryMessage(checkMissingInfo({ ...c, missing_info: [{ field: 'procedure' }] } as never, allowed)).split('\n')[1], 'V14 MISSING_INFO_NOT_ALLOWED at missing_info[0].field');
  });
});

describe('V4 placeholders and the text checks', () => {
  test('malformed, unknown and cross-option placeholders; one code per placeholder; questions have no own option', () => {
    const c = compositionE01();
    c['options'][0].explanation = 'Stay {{provider: stay_ccu_T01}} near {{hospital:hosp_ccu_T09}}, total {{total:opt_B:excl_hospital}}.';
    c['clarifying_questions'] = ['Is {{date:it_B_flight_out}} fine for you?'];
    const r = validate(c);
    assert.deepEqual(r.failures.map((f) => `${f.check}:${f.code} ${f.path}`), [
      'V4:MALFORMED_PLACEHOLDER /options/0/explanation',
      'V4:UNKNOWN_PLACEHOLDER /options/0/explanation',
      'V4:CROSS_OPTION_REF /options/0/explanation',
      'V7:DIGIT_OUTSIDE_PLACEHOLDER /options/0/explanation',
    ]);
    assert.deepEqual(optionLettersIn('{{distance:stay_ccu_T01:hosp_ccu_T01}}'), []);
    assert.deepEqual(optionLettersIn('{{total:opt_B:excl_hospital}}'), ['B']);
    assert.deepEqual(optionLettersIn('{{date:ms_C_clearance}}'), ['C']);
    assert.equal(stripPlaceholders('a {{count:rooms}} b'), 'a   b');
  });

  test('V9: Bengali script in an English run; Latin text in a Bengali run; a Bengali run with Bengali text passes', () => {
    const en = compositionE01();
    en['clarifying_questions'] = ['আপনার বাজেট কত?'];
    assert.deepEqual(validate(en).pairs, ['V9:WRONG_LANGUAGE']);
    const bn = compositionE01();
    bn['options'].forEach((o: { explanation: string }) => (o.explanation = 'এই বিকল্পে {{hospital:hosp_ccu_T01}} আছে।'));
    bn['options'][1].explanation = 'এই বিকল্পে {{hospital:hosp_ccu_T02}} আছে।';
    bn['options'][2].explanation = 'এই বিকল্পে {{hospital:hosp_ccu_T03}} আছে।';
    bn['clarifying_questions'] = ['আপনার বাজেট কত?'];
    assert.deepEqual(validate(bn, optionSetsE01, 'bn').pairs, []);
    bn['clarifying_questions'] = ['What is your budget?'];
    assert.deepEqual(validate(bn, optionSetsE01, 'bn').pairs, ['V9:WRONG_LANGUAGE']);
  });

  test('V11: a redaction token or a pattern match in model text; a placeholder is not personal data', () => {
    const c = compositionE01();
    c['clarifying_questions'] = ['Should we write to [contact] about it?', 'Is testname here with you?'];
    assert.deepEqual(validate(c).failures.map((f) => `${f.check}:${f.code} ${f.path}`), ['V11:PII_ECHO /clarifying_questions/0']);
    c['clarifying_questions'] = ['Testname here, is the stay fine?'];
    assert.deepEqual(validate(c).pairs, ['V11:PII_ECHO']);
  });

  test('review K-1 (contracts v1.5 §5.2 rule 4): a bare bracket or brace in model text is V4:BARE_BRACKET, so the model gets a retry', () => {
    // QA T-040's four shapes that used to pass (hid2_variants.mjs), as questions and as an explanation.
    for (const q of ['Should we plan for [a frame or a stick]?', 'Should we reply [REPLY_TIME]?', 'Is [EMERGENCY NUMBER] right?', 'Do you prefer {a}?', 'Is the stay near {{hospital:hosp_ccu_T01}} fine] for you?']) {
      const c = compositionE01();
      c['clarifying_questions'] = [q];
      const r = validate(c);
      assert.deepEqual(r.failures.map((f) => `${f.check}:${f.code} ${f.path}`), ['V4:BARE_BRACKET /clarifying_questions/0'], q);
      assert.equal(buildRetryMessage(r.failures).split('\n')[1], 'V4 BARE_BRACKET at clarifying_questions[0]', 'the retry names the check, never the text');
    }
    const e = compositionE01();
    e['options'][1].explanation = '{{hospital:hosp_ccu_T02}} has the earliest dates {of these}.';
    assert.deepEqual(validate(e).failures.map((f) => `${f.check}:${f.code} ${f.path}`), ['V4:BARE_BRACKET /options/1/explanation']);
  });

  test('review K-1: one bracket code per text; V11 tokens stay V11 alone; well-formed placeholders and plain text pass', () => {
    const c = compositionE01();
    c['clarifying_questions'] = ['Is {{hospital:hosp_ccu_T01} fine?'];
    assert.deepEqual(validate(c).pairs, ['V4:MALFORMED_PLACEHOLDER', 'V7:DIGIT_OUTSIDE_PLACEHOLDER'], 'a broken token is MALFORMED (and its digits V7, N-2), not also BARE_BRACKET');
    c['clarifying_questions'] = ['Should we write to [contact] about it?'];
    assert.deepEqual(validate(c).pairs, ['V11:PII_ECHO'], "eval E122's redaction token keeps its exact set");
    c['clarifying_questions'] = ['Should we write to [Contact] or [someone]?'];
    assert.deepEqual(validate(c).pairs, ['V4:BARE_BRACKET', 'V11:PII_ECHO'], 'a bracket beside a redaction token still counts');
    c['clarifying_questions'] = ['Is a stay near {{hospital:hosp_ccu_T01}} fine (with a kitchen)?'];
    assert.deepEqual(validate(c).pairs, [], 'round brackets are text');
    assert.equal(hasBareBracket('Reply by [REPLY_TIME].'), true);
    assert.equal(hasBareBracket('We will write to [document_number] and [NAME].'), false);
    // Chat replies (API P5, WP-16 part 2) run V4 through the same function.
    assert.deepEqual(checkPlaceholders('Our team replies [REPLY_TIME].', '/reply', new Set(), null).map((f) => f.code), ['BARE_BRACKET']);
  });

  test('review L-3 / X-3 (contracts v1.5.1): look-alike brackets are V4:BARE_BRACKET too; fullwidth round brackets stay text', () => {
    for (const q of ['Should we reply ［REPLY_TIME］?', 'Do you prefer ｛a｝?', 'Is ⟦EMERGENCY NUMBER⟧ right?', 'Is 【the stay】 fine?', 'Is 〔this〕 fine?', 'Is ⦃a⦄ fine?', 'Is ﹛a﹜ fine?']) {
      const c = compositionE01();
      c['clarifying_questions'] = [q];
      assert.deepEqual(validate(c).pairs, ['V4:BARE_BRACKET'], q);
    }
    const c = compositionE01();
    c['clarifying_questions'] = ['Is a stay near {{hospital:hosp_ccu_T01}} fine （with a kitchen）?'];
    assert.deepEqual(validate(c).pairs, [], 'fullwidth round brackets are text, as ASCII ones are');
    assert.equal([...K1_BRACKETS].length, 30, 'the set is the contract\'s 30 characters');
    for (const ch of K1_BRACKETS) assert.equal(hasBareBracket(`a ${ch} b`), true, `U+${ch.codePointAt(0)?.toString(16)}`);
    // The NFKC backstop: a compatibility form of an ASCII bracket the list does not name still counts.
    assert.ok(!K1_BRACKETS.includes('\uFE37') && hasBareBracket('a \uFE37 b'), 'U+FE37 (vertical curly) is not listed; NFKC maps it to {');
    assert.equal(hasBareBracket('We will write to [contact].'), false, 'V11 tokens stay V11 alone');
  });

  test('a Bengali digit is a digit (V7), and a Bengali number word counts only in a Bengali run', () => {
    const c = compositionE01();
    c['options'][0].explanation = 'This option pairs {{hospital:hosp_ccu_T01}} with a stay for ১৫ nights.';
    assert.deepEqual(validate(c).pairs, ['V7:DIGIT_OUTSIDE_PLACEHOLDER', 'V9:WRONG_LANGUAGE']);
  });

  test('pairsOf sorts by check number, then code', () => {
    assert.deepEqual(pairsOf([{ check: 'V10', code: 'EMPTY', path: '' }, { check: 'V2', code: 'UNKNOWN_OPTION', path: '' }, { check: 'V2', code: 'LABEL_MISMATCH', path: '' }]), ['V2:LABEL_MISMATCH', 'V2:UNKNOWN_OPTION', 'V10:EMPTY']);
  });
});

describe('dependencies are checked', () => {
  test('the compose schema document must be the parsed PlanComposition.v1.json', () => {
    assert.throws(() => validateComposition({ response: { stop_reason: 'end_turn', output: {} }, option_sets: optionSetsE01, language: 'en' }, { ...deps, composeSchema: {} }), /expected the parsed PlanComposition\.v1\.json/);
  });
});
