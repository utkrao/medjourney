// Unit tests for the closed-list checker on small synthetic schemas: one or more
// cases per keyword, error paths, $ref resolution and the load-time failures.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ContractSchemaError, createChecker, DRAFT_2020_12, escapePointerToken, formatErrors, jsonEqual, SUPPORTED_KEYWORDS, type CheckError } from './checker.ts';

const doc = (id: string, body: Record<string, unknown>): Record<string, unknown> => ({ $schema: DRAFT_2020_12, $id: id, ...body });
const one = (body: Record<string, unknown>) => createChecker([doc('T.json', body)]);
const brief = (errors: CheckError[]) => errors.map((e) => `${e.path}|${e.keyword}`);

describe('assertions', () => {
  test('type: each JSON type, integer vs number, type lists', () => {
    const c = one({ type: 'object', properties: {
      o: { type: 'object' }, a: { type: 'array' }, s: { type: 'string' }, i: { type: 'integer' },
      n: { type: 'number' }, b: { type: 'boolean' }, z: { type: 'null' }, sn: { type: ['string', 'null'] },
    } });
    assert.deepEqual(c.check('T.json', { o: {}, a: [], s: '', i: 3, n: 2.5, b: false, z: null, sn: null }), []);
    assert.deepEqual(brief(c.check('T.json', { o: [], a: {}, s: 1, i: 2.5, n: '1', b: 0, z: false, sn: 1 })), [
      '/o|type', '/a|type', '/s|type', '/i|type', '/n|type', '/b|type', '/z|type', '/sn|type',
    ]);
    assert.deepEqual(c.check('T.json', { i: 4.0 }), [], '4.0 is an integer in JSON');
    assert.match(c.check('T.json', { i: 'x' })[0]?.message ?? '', /must be integer, got string/);
    assert.equal(c.check('T.json', { n: Number.NaN }).length, 1, 'NaN is not a JSON number');
  });

  test('enum and const use deep JSON equality', () => {
    const c = one({ properties: { e: { enum: ['A', 1, null, { k: [1] }] }, k: { const: { a: [1, 2] } } } });
    assert.deepEqual(c.check('T.json', { e: { k: [1] }, k: { a: [1, 2] } }), []);
    assert.deepEqual(brief(c.check('T.json', { e: 'a', k: { a: [2, 1] } })), ['/e|enum', '/k|const']);
    assert.deepEqual(c.check('T.json', { e: null }), []);
  });

  test('required names the missing property and points at the object', () => {
    const errors = one({ type: 'object', required: ['a', 'b'] }).check('T.json', { a: 1 });
    assert.deepEqual(errors, [{ path: '', keyword: 'required', message: 'missing required property "b"', schemaPath: 'T.json#/required' }]);
  });

  test('minimum and maximum are inclusive and only apply to numbers', () => {
    const c = one({ minimum: 0, maximum: 5 });
    assert.deepEqual([0, 5, 'x'].map((v) => c.isValid('T.json', v)), [true, true, true]);
    assert.deepEqual(brief(c.check('T.json', -1)), ['|minimum']);
    assert.deepEqual(brief(c.check('T.json', 5.5)), ['|maximum']);
  });

  test('minLength and maxLength count code points (Bengali, emoji)', () => {
    const c = one({ minLength: 2, maxLength: 4 });
    assert.equal(c.isValid('T.json', 'টেস্ট'), false, '5 code points');
    assert.equal(c.isValid('T.json', 'টেস্'), true, '4 code points');
    assert.equal(c.isValid('T.json', '\u{1F600}\u{1F600}'), true, 'two astral code points, four UTF-16 units');
    assert.deepEqual(brief(c.check('T.json', 'a')), ['|minLength']);
    assert.equal(c.isValid('T.json', 7), true, 'lengths only apply to strings');
  });

  test('pattern is an unanchored u-flag regex', () => {
    const c = one({ properties: { a: { pattern: '^opt_[A-Z]$' }, b: { pattern: 'x' }, d: { pattern: '\\p{Nd}' } } });
    assert.deepEqual(c.check('T.json', { a: 'opt_A', b: 'axe', d: '৫' }), []);
    assert.deepEqual(brief(c.check('T.json', { a: 'opt_AB', b: 'abc', d: 'five' })), ['/a|pattern', '/b|pattern', '/d|pattern']);
  });

  test('format date and date-time are asserted', () => {
    const c = one({ properties: { d: { format: 'date' }, t: { format: 'date-time' } } });
    assert.deepEqual(c.check('T.json', { d: '2028-02-29', t: '2027-07-02T10:15:00Z' }), []);
    assert.deepEqual(c.check('T.json', { t: '2027-07-02T10:15:00.123+05:30' }), []);
    assert.deepEqual(brief(c.check('T.json', { d: '2027-02-29', t: '2027-07-02 10:15:00Z' })), ['/d|format', '/t|format']);
    assert.deepEqual(brief(c.check('T.json', { t: '2027-07-02T10:15Z' })), ['/t|format'], 'seconds are required');
    assert.deepEqual(brief(c.check('T.json', { t: '2027-07-02T24:00:00Z' })), ['/t|format']);
    assert.deepEqual(brief(c.check('T.json', { t: '2027-07-02T23:59:60Z' })), ['/t|format'], 'leap second rejected');
    assert.deepEqual(brief(c.check('T.json', { t: '2027-07-02T10:15:00+24:00' })), ['/t|format']);
  });

  test('minItems, maxItems and uniqueItems (deep equality)', () => {
    const c = one({ minItems: 1, maxItems: 3, uniqueItems: true });
    assert.deepEqual(brief(c.check('T.json', [])), ['|minItems']);
    assert.deepEqual(brief(c.check('T.json', [1, 2, 3, 4])), ['|maxItems']);
    assert.deepEqual(c.check('T.json', [{ a: 1 }, { a: 1 }]).map((e) => [e.path, e.keyword, e.message]), [['/1', 'uniqueItems', 'items 0 and 1 are equal']]);
    assert.equal(c.isValid('T.json', [{ a: 1 }, { a: 2 }]), true);
  });
});

describe('applicators', () => {
  test('properties and additionalProperties false: the path points at the extra key', () => {
    const c = one({ type: 'object', additionalProperties: false, properties: { a: { type: 'string' } } });
    assert.deepEqual(c.check('T.json', { a: 'x', 'pass/port~no': 1 }), [
      { path: '/pass~1port~0no', keyword: 'additionalProperties', message: 'property "pass/port~no" is not allowed', schemaPath: 'T.json#/additionalProperties' },
    ]);
  });

  test('additionalProperties as a schema applies to the extra keys only', () => {
    const c = one({ properties: { a: { type: 'string' } }, additionalProperties: { type: 'integer' } });
    assert.deepEqual(c.check('T.json', { a: 'x', b: 1 }), []);
    assert.deepEqual(brief(c.check('T.json', { a: 'x', b: 'y' })), ['/b|type']);
  });

  test('items validates every element, with index paths', () => {
    const c = one({ items: { type: 'object', required: ['id'] } });
    assert.deepEqual(brief(c.check('T.json', [{ id: 1 }, {}, { id: 2 }, {}])), ['/1|required', '/3|required']);
  });

  test('contains needs one matching element', () => {
    const c = one({ contains: { const: 'NONE' } });
    assert.equal(c.isValid('T.json', ['WHEELCHAIR', 'NONE']), true);
    assert.deepEqual(brief(c.check('T.json', ['WHEELCHAIR'])), ['|contains']);
    assert.deepEqual(brief(c.check('T.json', [])), ['|contains']);
  });

  test('allOf reports every failing branch; anyOf and oneOf report one error at the value', () => {
    const c = one({ properties: {
      all: { allOf: [{ type: 'string' }, { minLength: 3 }] },
      any: { anyOf: [{ type: 'string' }, { type: 'null' }] },
      one: { oneOf: [{ required: ['x'] }, { required: ['y'] }] },
    } });
    assert.deepEqual(brief(c.check('T.json', { all: 'ab', any: 1, one: {} })), ['/all|minLength', '/any|anyOf', '/one|oneOf']);
    assert.match(c.check('T.json', { one: { x: 1, y: 2 } })[0]?.message ?? '', /matches 2/);
    assert.deepEqual(c.check('T.json', { all: 'abc', any: null, one: { y: 1 } }), []);
  });

  test('a failed anyOf reports the errors of the one branch that accepts the value type', () => {
    const c = one({ properties: { hub: { anyOf: [{ type: 'object', properties: { city: { pattern: '^[A-Za-z]+$' } } }, { type: 'null' }] } } });
    assert.deepEqual(c.check('T.json', { hub: { city: 'Kolkata 1' } }).map((e) => [e.path, e.keyword, e.schemaPath]), [
      ['/hub/city', 'pattern', 'T.json#/properties/hub/anyOf/0/properties/city/pattern'],
    ]);
    assert.deepEqual(brief(c.check('T.json', { hub: 'CCU' })), ['/hub|anyOf'], 'no branch accepts a string');
    assert.deepEqual(c.check('T.json', { hub: null }), []);
  });

  test('if/then: then applies only when if passes (PlanRequest mobility style)', () => {
    const c = one({ type: 'array', if: { contains: { const: 'NONE' } }, then: { maxItems: 1 } });
    assert.equal(c.isValid('T.json', ['NONE']), true);
    assert.equal(c.isValid('T.json', ['WHEELCHAIR', 'WALKING_AID']), true);
    assert.deepEqual(c.check('T.json', ['NONE', 'WHEELCHAIR']).map((e) => [e.keyword, e.schemaPath]), [['maxItems', 'T.json#/then/maxItems']]);
    assert.equal(one({ if: { type: 'string' } }).isValid('T.json', 'x'), true, 'if without then has no effect');
  });

  test('boolean schemas', () => {
    const c = one({ properties: { yes: true, no: false } });
    assert.deepEqual(c.check('T.json', { yes: [1] }), []);
    assert.deepEqual(brief(c.check('T.json', { no: 1 })), ['/no|false']);
  });

  test('$ref: same-file $defs, cross-file $defs, whole-document refs and escaped pointers', () => {
    const common = doc('Common.json', { $defs: { id: { type: 'string', pattern: '^hosp_' }, 'a/b': { const: 1 }, 'p q': { const: 2 } } });
    const request = doc('Request.json', {
      type: 'object',
      properties: { hospital: { $ref: 'Common.json#/$defs/id', description: 'sibling annotation' }, local: { $ref: '#/$defs/local' }, slash: { $ref: 'Common.json#/$defs/a~1b' }, space: { $ref: 'Common.json#/$defs/p%20q' } },
      $defs: { local: { type: 'integer' } },
    });
    const wrapper = doc('Wrapper.json', { allOf: [{ $ref: 'Request.json' }, { required: ['hospital'] }] });
    const c = createChecker([common, request, wrapper]);
    assert.deepEqual(c.ids, ['Common.json', 'Request.json', 'Wrapper.json']);
    assert.deepEqual(c.check('Wrapper.json', { hospital: 'hosp_ccu_T01', local: 1, slash: 1, space: 2 }), []);
    const errors = c.check('Wrapper.json', { hospital: 'stay_ccu_T01', local: 'x' });
    assert.deepEqual(errors.map((e) => [e.path, e.keyword, e.schemaPath]), [
      ['/hospital', 'pattern', 'Common.json#/$defs/id/pattern'],
      ['/local', 'type', 'Request.json#/$defs/local/type'],
    ]);
    assert.deepEqual(brief(c.check('Wrapper.json', {})), ['|required']);
    assert.equal(c.isValid('Common.json#/$defs/id', 'hosp_ccu_T01'), true, 'a $defs entry can be checked directly');
  });

  test('a recursive schema that consumes data is fine; a $ref loop that never does throws', () => {
    const tree = createChecker([doc('Tree.json', { type: 'object', properties: { kids: { type: 'array', items: { $ref: '#' } } } })]);
    assert.deepEqual(brief(tree.check('Tree.json', { kids: [{ kids: [{ kids: 1 }] }] })), ['/kids/0/kids/0/kids|type']);
    const loop = createChecker([doc('Loop.json', { $defs: { a: { $ref: '#/$defs/b' }, b: { $ref: '#/$defs/a' } }, $ref: '#/$defs/a' })]);
    assert.throws(() => loop.check('Loop.json', 1), ContractSchemaError);
  });

  test('annotations ($comment, title, description) never affect validity', () => {
    const c = one({ $comment: 'c', title: 't', description: 'd', properties: { a: { description: 'only an annotation' } } });
    assert.deepEqual(c.check('T.json', { a: { anything: [1, 'x', null] } }), []);
  });
});

describe('closed list: anything outside it fails loudly when schemas load', () => {
  const rejects = (body: Record<string, unknown>, why: RegExp) => assert.throws(() => one(body), (e: unknown) => e instanceof ContractSchemaError && why.test(e.message));

  test('unknown keywords throw, wherever they sit', () => {
    for (const keyword of ['else', 'not', 'patternProperties', 'prefixItems', 'default', 'examples', 'exclusiveMinimum', 'unevaluatedProperties', 'dependentRequired', 'minContains', '$anchor', 'definitions', 'nullable']) {
      rejects({ [keyword]: {} }, new RegExp(`keyword "${keyword.replace('$', '\\$')}" is not in the closed list`));
    }
    rejects({ properties: { a: { items: { anyOf: [{ type: 'string', else: {} }] } } } }, /T\.json#\/properties\/a\/items\/anyOf\/0: keyword "else"/);
    rejects({ $defs: { x: { not: {} } } }, /T\.json#\/\$defs\/x: keyword "not"/);
  });

  test('a property or $defs NAME that looks like a keyword is data, not a keyword', () => {
    const c = one({ properties: { not: { type: 'string' }, else: { type: 'integer' } }, $defs: { default: { type: 'null' } } });
    assert.deepEqual(brief(c.check('T.json', { not: 1, else: 1 })), ['/not|type']);
  });

  test('unsupported values of supported keywords throw', () => {
    rejects({ format: 'email' }, /format "email" is not supported/);
    rejects({ type: 'date' }, /type must be one of/);
    rejects({ type: [] }, /type must be one of/);
    rejects({ items: [{ type: 'string' }] }, /array form is not draft 2020-12/);
    rejects({ pattern: '(' }, /not a valid ECMAScript regex/);
    rejects({ $ref: 'Other.json#/$defs/x' }, /does not resolve/);
    rejects({ $ref: '#/$defs/missing' }, /does not resolve/);
    rejects({ $ref: '#anchor' }, /does not resolve/);
    rejects({ $ref: '#/$defs/%E0%A4' }, /does not resolve/);
    rejects({ properties: { a: { $id: 'Nested.json' } } }, /nested \$id/);
    rejects({ enum: [] }, /enum must be a non-empty array/);
    rejects({ required: [1] }, /required must be an array of strings/);
    rejects({ minLength: -1 }, /minLength must be a non-negative integer/);
    rejects({ maxItems: 1.5 }, /maxItems must be a non-negative integer/);
    rejects({ minimum: '0' }, /minimum must be a number/);
    rejects({ uniqueItems: 'yes' }, /uniqueItems must be a boolean/);
    rejects({ anyOf: [] }, /anyOf must be a non-empty array of schemas/);
    rejects({ properties: [] }, /properties must be an object of schemas/);
    rejects({ properties: { a: 3 } }, /a schema must be an object or a boolean/);
    rejects({ title: 3 }, /title must be a string/);
    rejects({ $ref: 3 }, /\$ref must be a string/);
  });

  test('documents need a unique root $id and draft 2020-12', () => {
    assert.throws(() => createChecker([{ type: 'object' }]), /root \$id/);
    assert.throws(() => createChecker([doc('A.json#x', {})]), /must not contain a fragment/);
    assert.throws(() => createChecker([doc('A.json', {}), doc('A.json', {})]), /share this \$id/);
    assert.throws(() => createChecker([{ $id: 'A.json', $schema: 'http://json-schema.org/draft-07/schema#' }]), /\$schema must be/);
    assert.throws(() => one({}).check('Missing.json', {}), /unknown schema "Missing\.json"/);
  });

  test('the closed list has 29 distinct keywords', () => {
    assert.equal(new Set(SUPPORTED_KEYWORDS).size, 29);
    assert.equal(SUPPORTED_KEYWORDS.length, 29);
  });
});

describe('helpers', () => {
  test('jsonEqual', () => {
    assert.equal(jsonEqual({ a: [1, { b: null }] }, { a: [1, { b: null }] }), true);
    assert.equal(jsonEqual({ a: 1 }, { a: 1, b: undefined }), false);
    assert.equal(jsonEqual([1, 2], [2, 1]), false);
    assert.equal(jsonEqual({ a: 1 }, [1]), false);
    assert.equal(jsonEqual('1', 1), false);
  });

  test('escapePointerToken and formatErrors', () => {
    assert.equal(escapePointerToken('a/b~c'), 'a~1b~0c');
    assert.equal(formatErrors([{ path: '', keyword: 'type', message: 'must be object, got array', schemaPath: 'T.json#/type' }]), '(root): must be object, got array (type)');
    assert.equal(formatErrors([{ path: '/a', keyword: 'enum', message: 'm', schemaPath: 's' }]), '/a: m (enum)');
  });
});
