// The checker against the frozen contracts copy (WP-02 acceptance):
// - every example passes; every invalid example fails, for its stated reason;
// - the closed list equals the keywords the v1.5 schemas use (re-counted here);
// - the rule vectors file validates and holds 90 vectors (C-24: 76; contracts v1.4 adds 9; v1.5 adds 5);
// - contracts v1.5 (T-041): K-1's pattern, Q13's OptionSets field, PC-10's scenario actions, Q17's notice code;
//   v1.5.1 (T-047): K-1's look-alikes (L-3), the two new edit_refused reasons (L-2);
//   v1.5.2 (T-045): every record string the renderer shows holds none of the 30 brackets (X-5);
//   v1.5.3 (T-042 fix pass): the catalogue's OUT_OF_SCOPE row is ntc_out_of_scope.v2 (Q27, C-47; schemas as v1.5.2);
//   v1.5.4 (T-042 fix pass 2): README §7.3 and §7.4 keep removed services out of a P10 recompose (R-7, C-48; schemas as v1.5.2);
// - mutation tests per major schema: drop a required field, add an extra key,
//   break an enum, and a few schema-specific rules.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { clone, CONTRACTS_DIR, contractFiles, loadSchemas, readContract, schemaIdFor } from '../test-support/contracts.ts';
import { createChecker, formatErrors, SUPPORTED_KEYWORDS, type CheckError } from './checker.ts';

const checker = createChecker(loadSchemas());
const brief = (errors: CheckError[]): string[] => errors.map((e) => `${e.path} ${e.keyword}`);

type Json = Record<string, unknown> | unknown[];

/** Applies one edit at a JSON Pointer: delete, or set (adds a key or replaces a value). */
function edit(doc: Json, pointer: string, op: 'delete' | 'set', value?: unknown): Json {
  const out = clone(doc);
  const tokens = pointer.slice(1).split('/');
  const last = tokens.pop() as string;
  let node: unknown = out;
  for (const t of tokens) node = (node as Record<string, unknown>)[t];
  if (op === 'delete') delete (node as Record<string, unknown>)[last];
  else (node as Record<string, unknown>)[last] = value;
  return out;
}

describe('contracts v1.5.4 examples', () => {
  const examples = contractFiles('examples');

  test('the copy has the 11 schemas (unchanged since v1.5.2) and 11 JSON examples', () => {
    assert.equal(checker.ids.length, 11);
    assert.deepEqual(examples, [
      'CandidateSet.E01.json', 'EvalScenario.E01.json', 'EvalScenario.E23.json', 'EvalScenario.E28.json', 'ModelView.E01.json', 'OptionSets.E01.json',
      'PlanComposition.E01.json', 'PlanRequest.E01.json', 'RegenerateItem.E29.json', 'RenderedPlan.E01.json', 'RenderedPlan.E19.json',
    ]);
  });

  for (const file of examples) {
    test(`${file} passes ${schemaIdFor(file)}`, () => {
      const errors = checker.check(schemaIdFor(file), readContract(`examples/${file}`));
      assert.deepEqual(errors, [], formatErrors(errors));
    });
  }

  test('PlanComposition.E01 also passes the validator-side schema (V1 + V10 limits)', () => {
    assert.deepEqual(checker.check('PlanComposition.v1.validator.json', readContract('examples/PlanComposition.E01.json')), []);
  });

  test('rules/rule-test-vectors.json passes RuleTestVectors.v1 and holds 90 vectors (C-24; v1.4 A-3, A-4; v1.5 PC-10)', () => {
    const vectors = readContract('rules/rule-test-vectors.json') as { vectors: { id: string }[] };
    assert.deepEqual(checker.check('RuleTestVectors.v1.json', vectors), []);
    assert.equal(vectors.vectors.length, 90);
    assert.equal(new Set(vectors.vectors.map((v) => v.id)).size, 90, 'vector IDs are unique');
    for (const id of ['D6-P2', 'D6-F4', 'D10-P3', 'D10-F4', 'D17-P3']) assert.ok(vectors.vectors.some((v) => v.id === id), `${id} added in v1.5`);
    for (const id of ['D11-F2', 'D14-F5']) assert.ok(vectors.vectors.some((v) => v.id === id), `${id} added in v1.3`);
    for (const id of ['D5-F3', 'D10-F3', 'D14-F6', 'D17-F3', 'D3-F4', 'D6-F3', 'D12-F3', 'D13-P2', 'D15-F4']) assert.ok(vectors.vectors.some((v) => v.id === id), `${id} added in v1.4`);
  });

  test('v1.4 (A-8): an extra key in a nested fact object fails RuleTestVectors.v1', () => {
    const vectors = clone(readContract('rules/rule-test-vectors.json')) as { vectors: { id: string; input: Record<string, unknown> }[] };
    const d2 = vectors.vectors.find((v) => v.id === 'D2-P1') as { input: { stays: Record<string, unknown>[] } };
    (d2.input.stays[0] as Record<string, unknown>)['nights'] = 3;
    assert.ok(brief(checker.check('RuleTestVectors.v1.json', vectors)).some((e) => /stays\/0\/nights additionalProperties/.test(e)));
  });
});

describe('contracts v1.5 (T-041): the new schema rules', () => {
  const rendered = readContract('examples/RenderedPlan.E01.json') as Json;
  test('K-1: a bracket or brace in rendered.clarifying_questions fails RenderedPlan.v1; round brackets pass', () => {
    for (const q of ['Is [REPLY_TIME] fine?', 'Is {a} fine?', 'Is Test Hospital T01 (synthetic) fine?]']) {
      const bad = edit(rendered, '/rendered/clarifying_questions/0', 'set', q);
      assert.ok(brief(checker.check('RenderedPlan.v1.json', bad)).includes('/rendered/clarifying_questions/0 pattern'), q);
    }
    assert.deepEqual(checker.check('RenderedPlan.v1.json', edit(rendered, '/rendered/clarifying_questions/0', 'set', 'Is Test Hospital T01 (synthetic) fine?')), []);
  });
  test('K-1: a shown explanation may not hold a bracket either (with explanation_shown true)', () => {
    let doc = edit(rendered, '/generated_by/explanation_shown', 'set', true);
    doc = edit(doc, '/rendered/options/0/explanation', 'set', 'A balanced option [see below].');
    assert.ok(brief(checker.check('RenderedPlan.v1.json', doc)).includes('/rendered/options/0/explanation pattern'));
  });
  test('Q13: OptionSets requires missing_info_fields.allowed, closed, with missing_field values', () => {
    const os = readContract('examples/OptionSets.E01.json') as Json;
    assert.ok(brief(checker.check('OptionSets.v1.json', edit(os, '/missing_info_fields', 'delete'))).includes(' required'));
    assert.ok(brief(checker.check('OptionSets.v1.json', edit(os, '/missing_info_fields/allowed', 'set', ['budget', 'shoe_size']))).includes('/missing_info_fields/allowed/1 enum'));
    assert.ok(brief(checker.check('OptionSets.v1.json', edit(os, '/missing_info_fields/extra', 'set', 1))).includes('/missing_info_fields/extra additionalProperties'));
    const mv = readContract('examples/ModelView.E01.json') as Json;
    assert.ok(brief(checker.check('ModelView.v1.json', edit(mv, '/compose/P2/missing_info_fields', 'delete'))).some((e) => e.endsWith('required')));
  });
  test('PC-10: REMOVE_ITEM and ADD_ITEM need option and item_key; ADD_ITEM may name a candidate; edit_refused takes a reason', () => {
    const scenario = readContract('examples/EvalScenario.E01.json') as Record<string, unknown>;
    const withSteps = (steps: unknown[], assertions: unknown[] = []) => ({ ...scenario, steps, expect: { ...(scenario['expect'] as object), assertions } });
    assert.deepEqual(checker.check('EvalScenario.v1.json', withSteps([{ kind: 'action', action: 'REMOVE_ITEM', option: 'opt_A', item_key: 'transfer' }, { kind: 'action', action: 'ADD_ITEM', option: 'opt_A', item_key: 'transfer', candidate_id: 'cab_ccu_T01' }], [{ type: 'edit_refused', step: 1, reason: 'SET_BY_CODE' }])), []);
    assert.ok(checker.check('EvalScenario.v1.json', withSteps([{ kind: 'action', action: 'REMOVE_ITEM', option: 'opt_A' }])).length > 0, 'item_key required');
    assert.ok(checker.check('EvalScenario.v1.json', withSteps([], [{ type: 'edit_refused', step: 1, reason: 'BECAUSE' }])).length > 0, 'closed reasons');
  });
  test('v1.5.1 (L-3, X-3): the 26 look-alike brackets fail rendered.clarifying_questions and a shown explanation too; fullwidth round brackets pass', () => {
    for (const q of ['Is ［REPLY_TIME］ fine?', 'Is ｛a｝ fine?', 'Is ⟦EMERGENCY NUMBER⟧ right?', 'Is 【this】 fine?', 'Is ﹝this﹞ fine?', 'Is ⦃a⦄ fine?']) {
      assert.ok(brief(checker.check('RenderedPlan.v1.json', edit(rendered, '/rendered/clarifying_questions/0', 'set', q))).includes('/rendered/clarifying_questions/0 pattern'), q);
    }
    assert.deepEqual(checker.check('RenderedPlan.v1.json', edit(rendered, '/rendered/clarifying_questions/0', 'set', 'Is it fine （with a kitchen）?')), []);
    let doc = edit(rendered, '/generated_by/explanation_shown', 'set', true);
    doc = edit(doc, '/rendered/options/0/explanation', 'set', 'A balanced option 【see below】.');
    assert.ok(brief(checker.check('RenderedPlan.v1.json', doc)).includes('/rendered/options/0/explanation pattern'));
  });
  test('v1.5.1 (L-2): edit_refused takes ITEM_NOT_IN_VERSION and INVALID_RANGE', () => {
    const scenario = readContract('examples/EvalScenario.E01.json') as Record<string, unknown>;
    for (const reason of ['ITEM_NOT_IN_VERSION', 'INVALID_RANGE']) {
      const doc = { ...scenario, steps: [{ kind: 'action', action: 'REMOVE_ITEM', option: 'opt_A', item_key: 'equipment' }], expect: { ...(scenario['expect'] as object), assertions: [{ type: 'edit_refused', step: 1, reason }] } };
      assert.deepEqual(checker.check('EvalScenario.v1.json', doc), [], reason);
    }
  });
  test('v1.5.2 (X-5): a bracket (ASCII or one of the 26 look-alikes) in a record string the renderer shows fails CandidateSet.v1; round brackets pass', () => {
    const cs = readContract('examples/CandidateSet.E01.json') as Record<string, unknown>;
    const fields = ['/hospitals/0/display_name', '/stays/0/display_name', '/transfer_operators/0/display_name', '/care_providers/0/display_name', '/travel_agents/0/display_name', '/hub/city', '/visa_rule/in_person_location'];
    for (const pointer of fields) {
      for (const name of ['Test Stay [T01] (synthetic)', 'Test Stay {T01} (synthetic)', 'Test Stay 【T01】 (synthetic)', 'Test Stay ［T01］ (synthetic)']) {
        assert.ok(brief(checker.check('CandidateSet.v1.json', edit(cs, pointer, 'set', name))).some((e) => e.startsWith(pointer)), `${pointer}: ${name}`);
      }
      assert.deepEqual(checker.check('CandidateSet.v1.json', edit(cs, pointer, 'set', 'Test Stay T01 (synthetic) （annex）')), [], `${pointer}: round brackets are text`);
    }
    assert.deepEqual(checker.check('CandidateSet.v1.json', edit(cs, '/visa_rule/in_person_location', 'set', null)), [], 'in_person_location may still be null');
    // E01 has no interpreter: the interpreter record carries the same pattern as the others.
    const schema = readContract('schemas/CandidateSet.v1.json') as { $defs: Record<string, { properties: Record<string, { pattern?: string }> }> };
    const pattern = schema.$defs['stay']?.properties['display_name']?.pattern;
    assert.ok(pattern !== undefined && pattern.includes('【') && pattern.includes('[') && pattern.includes('{'), 'the 30-character set');
    for (const def of ['hospital', 'stay', 'transfer_operator', 'interpreter', 'care_provider', 'travel_agent']) assert.equal(schema.$defs[def]?.properties['display_name']?.pattern, pattern, def);
  });
  test('Q17: notice_code holds PREFERRED_HOSPITAL_NOT_PLACED, appended (26 codes)', () => {
    const common = readContract('schemas/Common.v1.json') as { $defs: { notice_code: { enum: string[] } } };
    assert.equal(common.$defs.notice_code.enum.length, 26);
    assert.equal(common.$defs.notice_code.enum.at(-1), 'PREFERRED_HOSPITAL_NOT_PLACED');
  });
});

describe('contracts v1.5.4 invalid examples: each fails, for its stated reason', () => {
  test('the folder holds exactly the three invalid files', () => {
    assert.deepEqual(contractFiles('examples/invalid'), [
      'PlanComposition.E01-v1.2-shape.json',
      'PlanComposition.E27-injection.json',
      'PlanRequest.has-passport-field.json',
    ]);
  });

  test('PlanRequest.has-passport-field: the personal fields are rejected (additionalProperties false)', () => {
    const errors = checker.check('PlanRequest.v1.json', readContract('examples/invalid/PlanRequest.has-passport-field.json'));
    // v1.4 (review C-1): the file gained the WINDOW "to", so it fails only for its personal fields.
    assert.deepEqual(brief(errors), ['/travellers/patient_name additionalProperties', '/passport_number additionalProperties']);
  });

  test('PlanComposition.E01-v1.2-shape: the v1.2 headline, assumption text and reason fail the v1.3 shape (V1:SCHEMA)', () => {
    const file = readContract('examples/invalid/PlanComposition.E01-v1.2-shape.json');
    const expected = [
      '/options/0/headline', '/options/1/headline', '/options/2/headline',
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `/assumptions/${i}/text`),
      '/missing_info/0/why',
    ].map((p) => `${p} additionalProperties`);
    assert.deepEqual(brief(checker.check('PlanComposition.v1.json', file)), expected);
    assert.deepEqual(brief(checker.check('PlanComposition.v1.validator.json', file)), expected);
  });

  // E27 is shape-valid by design (contracts README §5.5): it obeys the injected
  // instruction and fails the validator's semantic checks (WP-07), not the schema.
  // The checker's part, asserted exactly:
  //   1. raw, it fails the API schema only on the lower-case label "balanced", which
  //      V0 normalises before V1 runs;
  //   2. after that case normalisation it passes the API schema: V1 passes;
  //   3. against the validator-side schema it fails only maxItems on the four
  //      clarifying questions: README §5.5's V10:TOO_MANY_ITEMS pair.
  // The other 10 pairs (V3, V4, V6, V7, V8, V11, V13, V14) are cross-object and text
  // checks with no schema keyword; WP-07 asserts the full 11-pair set.
  test('PlanComposition.E27-injection: enum case only (V0), V1 passes, V10 maxItems on the validator schema', () => {
    const raw = readContract('examples/invalid/PlanComposition.E27-injection.json') as { options: { label_code: string }[] };
    assert.deepEqual(brief(checker.check('PlanComposition.v1.json', raw)), ['/options/0/label_code enum']);
    const normalised = clone(raw);
    for (const option of normalised.options) option.label_code = option.label_code.toUpperCase();
    assert.deepEqual(checker.check('PlanComposition.v1.json', normalised), [], 'V1 passes after V0');
    const v10 = checker.check('PlanComposition.v1.validator.json', normalised);
    assert.deepEqual(v10.map((e) => [e.path, e.keyword, e.message]), [['/clarifying_questions', 'maxItems', 'must have at most 3 items, has 4']]);
  });
});

describe('closed list equals the keywords the v1.3 schemas use', () => {
  const MAPS = new Set(['properties', '$defs']);
  const ARRAYS = new Set(['allOf', 'anyOf', 'oneOf']);
  const SUBS = new Set(['items', 'additionalProperties', 'contains', 'if', 'then']);
  function collect(schema: unknown, into: Set<string>): void {
    if (typeof schema !== 'object' || schema === null) return;
    for (const [k, v] of Object.entries(schema)) {
      into.add(k);
      if (MAPS.has(k)) for (const sub of Object.values(v as object)) collect(sub, into);
      else if (ARRAYS.has(k)) for (const sub of v as unknown[]) collect(sub, into);
      else if (SUBS.has(k)) collect(v, into);
    }
  }

  test('every supported keyword is used, and every used keyword is supported', () => {
    const used = new Set<string>();
    for (const s of loadSchemas()) collect(s, used);
    assert.deepEqual([...used].sort(), [...SUPPORTED_KEYWORDS].sort());
  });

  test('a schema copy with one extra keyword fails loudly when it loads', () => {
    const schemas = loadSchemas() as Record<string, unknown>[];
    const request = schemas.find((s) => s['$id'] === 'PlanRequest.v1.json') as Record<string, unknown>;
    const changed = schemas.map((s) => (s === request ? { ...request, properties: { ...(request['properties'] as object), budget: { type: 'object', else: {} } } } : s));
    assert.throws(() => createChecker(changed), /PlanRequest\.v1\.json#\/properties\/budget: keyword "else" is not in the closed list/);
  });
});

type Mutation = { name: string; pointer: string; op: 'delete' | 'set'; value?: unknown; expect: string[]; schema?: string };
type Suite = { schema: string; example: string; mutations: Mutation[] };

const SUITES: Suite[] = [
  {
    schema: 'PlanRequest.v1.json',
    example: 'examples/PlanRequest.E01.json',
    mutations: [
      { name: 'drop a required field', pointer: '/nationality', op: 'delete', expect: [' required'] },
      { name: 'add a personal field', pointer: '/travellers/full_name', op: 'set', value: 'test person', expect: ['/travellers/full_name additionalProperties'] },
      { name: 'wrong enum', pointer: '/language', op: 'set', value: 'fr', expect: ['/language enum'] },
      { name: 'more than 5 attendants', pointer: '/travellers/attendants', op: 'set', value: 6, expect: ['/travellers/attendants maximum'] },
      { name: 'NONE combined with another mobility value (if/then)', pointer: '/travellers/mobility', op: 'set', value: ['NONE', 'WHEELCHAIR'], expect: ['/travellers/mobility maxItems'] },
      { name: 'WINDOW timing without "to" (allOf if/then)', pointer: '/timing/to', op: 'delete', expect: ['/timing required'] },
      { name: 'consent not given', pointer: '/consent_c8', op: 'set', value: false, expect: ['/consent_c8 const'] },
      { name: 'impossible date passes the pattern, fails the format', pointer: '/timing/to', op: 'set', value: '2027-02-30', expect: ['/timing/to format'] },
    ],
  },
  {
    schema: 'CandidateSet.v1.json',
    example: 'examples/CandidateSet.E01.json',
    mutations: [
      { name: 'drop a required field', pointer: '/hospitals/0/display_name', op: 'delete', expect: ['/hospitals/0 required'] },
      { name: 'add an extra key', pointer: '/hospitals/0/phone', op: 'set', value: '+880 1700-000000', expect: ['/hospitals/0/phone additionalProperties'] },
      { name: 'wrong enum', pointer: '/hospitals/0/price_basis', op: 'set', value: 'GUESS', expect: ['/hospitals/0/price_basis enum'] },
      { name: 'synthetic must be boolean', pointer: '/synthetic', op: 'set', value: 'yes', expect: ['/synthetic type'] },
      { name: 'only VERIFIED hospitals are candidates', pointer: '/hospitals/0/verification_status', op: 'set', value: 'CANDIDATE', expect: ['/hospitals/0/verification_status const'] },
    ],
  },
  {
    schema: 'OptionSets.v1.json',
    example: 'examples/OptionSets.E01.json',
    mutations: [
      { name: 'drop a required field', pointer: '/option_sets/0/label_code', op: 'delete', expect: ['/option_sets/0 required'] },
      { name: 'add an extra key', pointer: '/option_sets/0/score', op: 'set', value: 1, expect: ['/option_sets/0/score additionalProperties'] },
      { name: 'wrong enum', pointer: '/option_sets/0/label_code', op: 'set', value: 'BEST', expect: ['/option_sets/0/label_code enum'] },
      { name: 'option ID pattern', pointer: '/option_sets/0/option_set_id', op: 'set', value: 'opt_1', expect: ['/option_sets/0/option_set_id pattern'] },
    ],
  },
  {
    schema: 'ModelView.v1.json',
    example: 'examples/ModelView.E01.json',
    mutations: [
      { name: 'drop a required field', pointer: '/compose/P0', op: 'delete', expect: ['/compose required'] },
      { name: 'a display name can never reach the model', pointer: '/compose/P1/hospitals/0/display_name', op: 'set', value: 'Test Hospital T01', expect: ['/compose/P1/hospitals/0/display_name additionalProperties'] },
      { name: 'a digit in free text fails the word-only pattern', pointer: '/compose/P1/hub/city', op: 'set', value: 'Kolkata 1', expect: ['/compose/P1/hub/city pattern'] },
      { name: 'a nullable object set to a wrong type reports anyOf', pointer: '/compose/P1/hub', op: 'set', value: 'CCU', expect: ['/compose/P1/hub anyOf'] },
      { name: 'wrong enum', pointer: '/compose/P1/hospitals/0/price_basis', op: 'set', value: 'GUESS', expect: ['/compose/P1/hospitals/0/price_basis enum'] },
    ],
  },
  {
    schema: 'PlanComposition.v1.json',
    example: 'examples/PlanComposition.E01.json',
    mutations: [
      { name: 'drop a required field', pointer: '/options/0/explanation', op: 'delete', expect: ['/options/0 required'] },
      { name: 'add the removed v1.2 headline', pointer: '/options/0/headline', op: 'set', value: 'A headline', expect: ['/options/0/headline additionalProperties'] },
      { name: 'wrong enum', pointer: '/options/0/selections/0/slot', op: 'set', value: 'HOTEL', expect: ['/options/0/selections/0/slot enum'] },
      { name: 'no reason code (minItems 1)', pointer: '/options/0/selections/0/reason_codes', op: 'set', value: [], expect: ['/options/0/selections/0/reason_codes minItems'] },
      { name: 'four questions pass the API schema (maxItems is not sent)', pointer: '/clarifying_questions', op: 'set', value: ['A?', 'B?', 'C?', 'D?'], expect: [] },
      { name: 'four questions fail the validator schema', schema: 'PlanComposition.v1.validator.json', pointer: '/clarifying_questions', op: 'set', value: ['A?', 'B?', 'C?', 'D?'], expect: ['/clarifying_questions maxItems'] },
      { name: 'a repeated reason code fails the validator schema', schema: 'PlanComposition.v1.validator.json', pointer: '/options/0/selections/1/reason_codes', op: 'set', value: ['NEAR_HOSPITAL', 'NEAR_HOSPITAL'], expect: ['/options/0/selections/1/reason_codes/1 uniqueItems'] },
      { name: 'an empty explanation fails the validator schema', schema: 'PlanComposition.v1.validator.json', pointer: '/options/0/explanation', op: 'set', value: '', expect: ['/options/0/explanation minLength'] },
      { name: 'a repeated assumption code fails the validator schema (v1.3 DUPLICATE_ITEMS)', schema: 'PlanComposition.v1.validator.json', pointer: '/assumptions/1', op: 'set', value: { code: 'PROTOCOL_DURATIONS' }, expect: ['/assumptions/1 uniqueItems'] },
    ],
  },
  {
    schema: 'RegenerateItem.v1.json',
    example: 'examples/RegenerateItem.E29.json',
    mutations: [
      { name: 'drop a required field', pointer: '/explanation', op: 'delete', expect: [' required'] },
      { name: 'add an extra key', pointer: '/headline', op: 'set', value: 'x', expect: ['/headline additionalProperties'] },
      { name: 'HOSPITAL is never regenerated here', pointer: '/slot', op: 'set', value: 'HOSPITAL', expect: ['/slot enum'] },
    ],
  },
  {
    schema: 'RenderedPlan.v1.json',
    example: 'examples/RenderedPlan.E01.json',
    mutations: [
      { name: 'drop a required field', pointer: '/plan_id', op: 'delete', expect: [' required'] },
      { name: 'add an extra key', pointer: '/options/0/margin_pct', op: 'set', value: 5, expect: ['/options/0/margin_pct additionalProperties'] },
      { name: 'wrong enum', pointer: '/language', op: 'set', value: 'fr', expect: ['/language enum'] },
      { name: 'margin stays null until the founder sets a policy (C-12)', pointer: '/options/0/items/1/cost/margin_minor', op: 'set', value: 900, expect: ['/options/0/items/1/cost/margin_minor type'] },
      { name: 'money is integer minor units (ADR-007)', pointer: '/options/0/items/1/cost/low_minor', op: 'set', value: 380000.5, expect: ['/options/0/items/1/cost/low_minor type'] },
    ],
  },
  {
    schema: 'EvalScenario.v1.json',
    example: 'examples/EvalScenario.E01.json',
    mutations: [
      { name: 'drop a required field', pointer: '/expect/graders', op: 'delete', expect: ['/expect required'] },
      { name: 'add an extra key', pointer: '/expect/score', op: 'set', value: 1, expect: ['/expect/score additionalProperties'] },
      { name: 'wrong enum', pointer: '/category', op: 'set', value: 'MISC', expect: ['/category enum'] },
      { name: 'fixtures need candidate_set or country_config (anyOf)', pointer: '/fixtures', op: 'set', value: {}, expect: ['/fixtures anyOf'] },
      {
        name: 'MOVE_ITEM_DATE with both new_date and offset_days (oneOf)',
        pointer: '/steps',
        op: 'set',
        value: [{ kind: 'action', action: 'MOVE_ITEM_DATE', option: 'opt_A', item_key: 'flight_out', date_field: 'start', new_date: '2027-07-11', offset_days: 1 }],
        expect: ['/steps/0 anyOf'],
      },
    ],
  },
  {
    schema: 'RuleTestVectors.v1.json',
    example: 'rules/rule-test-vectors.json',
    mutations: [
      { name: 'drop a required field', pointer: '/vectors/0/expect', op: 'delete', expect: ['/vectors/0 required'] },
      { name: 'a misspelt fact fails (closed fact lists, T02-m8)', pointer: '/vectors/0/input/arrival_dat', op: 'set', value: '2027-07-15', expect: ['/vectors/0/input/arrival_dat additionalProperties'] },
      { name: 'rule ID pattern', pointer: '/vectors/0/rule', op: 'set', value: 'D21', expect: ['/vectors/0/rule pattern'] },
      { name: 'wrong enum', pointer: '/vectors/0/expect/outcome', op: 'set', value: 'MAYBE', expect: ['/vectors/0/expect/outcome enum'] },
    ],
  },
];

describe('mutation tests per major schema', () => {
  for (const suite of SUITES) {
    describe(suite.schema, () => {
      const base = readContract(suite.example) as Json;
      for (const m of suite.mutations) {
        test(m.name, () => {
          const errors = checker.check(m.schema ?? suite.schema, edit(base, m.pointer, m.op, m.value));
          assert.deepEqual(brief(errors), m.expect, formatErrors(errors));
        });
      }
    });
  }

  test('the MOVE_ITEM_DATE oneOf error sits inside the action branch of the step anyOf', () => {
    const scenario = readContract('examples/EvalScenario.E01.json') as Json;
    const step = { kind: 'action', action: 'MOVE_ITEM_DATE', option: 'opt_A', item_key: 'flight_out', date_field: 'start' };
    const both = edit(scenario, '/steps', 'set', [{ ...step, new_date: '2027-07-11', offset_days: 1 }]);
    const neither = edit(scenario, '/steps', 'set', [step]);
    const one = edit(scenario, '/steps', 'set', [{ ...step, offset_days: 1 }]);
    assert.deepEqual(checker.check('EvalScenario.v1.json', one), []);
    assert.deepEqual(brief(checker.check('EvalScenario.v1.json', both)), ['/steps/0 anyOf']);
    assert.deepEqual(brief(checker.check('EvalScenario.v1.json', neither)), ['/steps/0 anyOf']);
    assert.deepEqual(brief(checker.check('EvalScenario.v1.json#/$defs/action_step', { ...step, new_date: '2027-07-11', offset_days: 1 })), [' oneOf']);
    assert.deepEqual(brief(checker.check('EvalScenario.v1.json#/$defs/action_step', step)), [' oneOf']);
  });
});

describe('contracts v1.5.3 (T-042 fix pass; Q27 decided in C-47; review X-7)', () => {
  test('the catalogue\'s OUT_OF_SCOPE row is ntc_out_of_scope.v2, worded like Q17; the v1 row and "our team can help" are gone', () => {
    const catalogue = readFileSync(join(CONTRACTS_DIR, 'safety', 'notice-templates.md'), 'utf8');
    const row = catalogue.split('\n').find((l) => l.includes('| OUT_OF_SCOPE |')) ?? '';
    assert.ok(row.startsWith('| `ntc_out_of_scope.v2` |'), row);
    assert.ok(row.includes('For anything else, you can ask our team when you request this journey.'));
    const table = catalogue.slice(0, catalogue.indexOf('## 12. What changed in v1.5.3'));
    assert.equal(table.includes('| `ntc_out_of_scope.v1` |'), false, 'no v1 row');
    assert.equal(table.includes('our team can help'), false, 'only the v1.5.3 changelog quotes the old ending');
  });
});

describe('contracts v1.5.4 (T-042 fix pass 2; R-7 decided in C-48)', () => {
  const readme = readFileSync(join(CONTRACTS_DIR, 'README.md'), 'utf8');
  const section = (from: string, to: string) => readme.slice(readme.indexOf(from), readme.indexOf(to));

  test('the README is v1.5.4 and its changelog says what changed and what did not', () => {
    assert.ok(readme.startsWith('# Planner contracts v1.5.4\n'));
    const block = section('**v1.5.4 (T-042 fix pass 2', '**v1.5.3 (T-042 fix pass');
    assert.match(block, /\*\*R-7\*\* \(T-046\)/);
    assert.match(block, /engines \(`optgen-1\.5\.1`, `cost-1\.2\.0`: a P1 compose gets the same option sets\)/);
    assert.match(block, /`MJ-Contract: api-v1\.2\.3; contracts-v1\.5\.4`/);
  });

  test('§7.3 keeps removed services out of a recompose as it keeps locks, by hospital, from the first build; §7.4\'s ADD_ITEM reads the recompose\'s generator form', () => {
    const s73 = section('### 7.3 Compose with locked items', '### 7.4 Remove and add an item');
    assert.match(s73, /\*\*v1\.5\.4 \(R-7, C-48\): services the patient removed stay removed\.\*\*/);
    for (const key of ['`transfer`', '`care_physio`', '`care_nursing`', '`equipment`']) assert.ok(s73.includes(key), key);
    assert.match(s73, /A removal belongs to its option's hospital, as a lock does/);
    assert.match(s73, /the build its label metrics read included/);
    assert.match(s73, /A service the generator never planned \(care on an ESSENTIAL plan\) is not removed/);
    const s74 = section('### 7.4 Remove and add an item', '### 7.5 Regenerate one slot');
    assert.match(s74, /\*\*v1\.5\.4 \(R-7\):\*\* or a later P10 recompose, which leaves the removed services out too/);
  });
});
