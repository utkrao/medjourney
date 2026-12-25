// The hand-maintained types against the schema copy (ADR-013). There is no tsc until
// WP-12, so these tests check what can be checked at run time:
// - every Common enum array equals the schema enum, value for value and in order;
// - every property name in a schema appears as a field in its type file, and every
//   field in the type file is a property in the schema (vocabulary, both ways);
// - every enum and const string in a schema appears in its type file (quoted, as a
//   map key, or in common.ts), and every string literal in a type file is a schema value;
// - the self-contained API schemas (PlanComposition, RegenerateItem) repeat the
//   Common enums exactly, so the shared types are sound.
// Required-versus-optional and nesting are WP-12's tsc check against the examples.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { readContract } from '../test-support/contracts.ts';
import * as common from './types/common.ts';

type SchemaNode = { [k: string]: unknown };

const TYPE_FILES: Record<string, string> = {
  'Common.v1.json': 'common.ts',
  'CandidateSet.v1.json': 'candidate-set.ts',
  'EvalScenario.v1.json': 'eval-scenario.ts',
  'ModelView.v1.json': 'model-view.ts',
  'OptionSets.v1.json': 'option-sets.ts',
  'PlanComposition.v1.json': 'plan-composition.ts',
  'PlanRequest.v1.json': 'plan-request.ts',
  'RegenerateItem.v1.json': 'regenerate-item.ts',
  'RenderedPlan.v1.json': 'rendered-plan.ts',
  'RuleTestVectors.v1.json': 'rule-test-vectors.ts',
};

/** Common enum $defs and the runtime array that mirrors each one. */
const COMMON_ENUM_ARRAYS: Record<string, keyof typeof common> = {
  language: 'LANGUAGES',
  record_status: 'RECORD_STATUSES',
  confidence: 'CONFIDENCES',
  item_status: 'ITEM_STATUSES',
  item_flag: 'ITEM_FLAGS',
  item_type: 'ITEM_TYPES',
  date_confidence: 'DATE_CONFIDENCES',
  pay_to: 'PAY_TO_VALUES',
  visa_route: 'VISA_ROUTES',
  package_tier: 'PACKAGE_TIERS',
  market_wave: 'MARKET_WAVES',
  review_state: 'REVIEW_STATES',
  plan_origin: 'PLAN_ORIGINS',
  partner_type: 'PARTNER_TYPES',
  edited_by: 'EDITED_BY_VALUES',
  slot: 'SLOTS',
  label_code: 'LABEL_CODES',
  reason_code: 'REASON_CODES',
  item_key: 'ITEM_KEYS',
  assumption_code: 'ASSUMPTION_CODES',
  missing_field: 'MISSING_FIELDS',
  notice_code: 'NOTICE_CODES',
  warning_code: 'WARNING_CODES',
  required_confirmation: 'REQUIRED_CONFIRMATIONS',
  severity: 'SEVERITIES',
  rule_outcome: 'RULE_OUTCOMES',
  milestone_key: 'MILESTONE_KEYS',
  duration_source: 'DURATION_SOURCES',
};

const schema = (id: string): SchemaNode => readContract(`schemas/${id}`) as SchemaNode;
const typeSource = (file: string): string => readFileSync(join(import.meta.dirname, 'types', file), 'utf8');

/** Walks every subschema of a document. */
function walk(node: unknown, visit: (s: SchemaNode) => void): void {
  if (typeof node !== 'object' || node === null || Array.isArray(node)) return;
  const s = node as SchemaNode;
  visit(s);
  for (const key of ['properties', '$defs']) for (const sub of Object.values((s[key] as object | undefined) ?? {})) walk(sub, visit);
  for (const key of ['allOf', 'anyOf', 'oneOf']) for (const sub of (s[key] as unknown[] | undefined) ?? []) walk(sub, visit);
  for (const key of ['items', 'additionalProperties', 'contains', 'if', 'then']) walk(s[key], visit);
}

function schemaPropertyNames(doc: SchemaNode): Set<string> {
  const names = new Set<string>();
  walk(doc, (s) => {
    for (const name of Object.keys((s['properties'] as object | undefined) ?? {})) names.add(name);
  });
  return names;
}

function schemaStrings(doc: SchemaNode): Set<string> {
  const values = new Set<string>();
  walk(doc, (s) => {
    for (const v of (s['enum'] as unknown[] | undefined) ?? []) if (typeof v === 'string') values.add(v);
    if (typeof s['const'] === 'string') values.add(s['const']);
  });
  return values;
}

/** Code lines of a type file (comment lines dropped). */
function codeLines(source: string): string[] {
  return source.split('\n').filter((l) => {
    const t = l.trim();
    return t !== '' && !t.startsWith('//') && !t.startsWith('/*') && !t.startsWith('*');
  });
}

function typeFieldNames(source: string): Set<string> {
  const names = new Set<string>();
  for (const line of codeLines(source)) {
    const code = line.replace(/'[^']*'/g, "''");
    for (const m of code.matchAll(/([A-Za-z_][A-Za-z0-9_]*)\??:\s/g)) names.add(m[1] as string);
  }
  return names;
}

function typeStringLiterals(source: string): Set<string> {
  const values = new Set<string>();
  for (const line of codeLines(source)) {
    if (/^\s*import\b/.test(line)) continue;
    for (const m of line.matchAll(/'([^']*)'/g)) values.add(m[1] as string);
  }
  return values;
}

describe('Common enums: runtime arrays equal the schema', () => {
  const defs = schema('Common.v1.json')['$defs'] as Record<string, SchemaNode>;

  test('every Common enum has a runtime array, and every array has a Common enum', () => {
    const enumDefs = Object.keys(defs).filter((k) => Array.isArray(defs[k]?.['enum'])).sort();
    assert.deepEqual(enumDefs, Object.keys(COMMON_ENUM_ARRAYS).sort());
    const arrays = Object.keys(common).filter((k) => Array.isArray((common as Record<string, unknown>)[k])).sort();
    assert.deepEqual(arrays, Object.values(COMMON_ENUM_ARRAYS).sort());
  });

  for (const [def, name] of Object.entries(COMMON_ENUM_ARRAYS)) {
    test(`${name} = Common.v1 ${def}`, () => {
      assert.deepEqual(common[name], defs[def]?.['enum']);
    });
  }
});

describe('type files match their schema vocabulary', () => {
  for (const [id, file] of Object.entries(TYPE_FILES)) {
    test(`${file}: property names = ${id} property names`, () => {
      const fromSchema = schemaPropertyNames(schema(id));
      const fromType = typeFieldNames(typeSource(file));
      // A map keyed by schema values (RuleTestVectorsFacts: D1 … D20) has value keys, not property names.
      const values = schemaStrings(schema(id));
      assert.deepEqual([...fromSchema].filter((n) => !fromType.has(n)), [], `in ${id} but missing in ${file}`);
      assert.deepEqual([...fromType].filter((n) => !fromSchema.has(n) && !values.has(n)), [], `in ${file} but not a property in ${id}`);
    });

    test(`${file}: enum and const strings = ${id} values`, () => {
      const fromSchema = schemaStrings(schema(id));
      const own = typeStringLiterals(typeSource(file));
      const visible = new Set([...own, ...typeFieldNames(typeSource(file)), ...typeStringLiterals(typeSource('common.ts'))]);
      assert.deepEqual([...fromSchema].filter((v) => !visible.has(v)), [], `values in ${id} missing in ${file} (or common.ts)`);
      assert.deepEqual([...own].filter((v) => !fromSchema.has(v)), [], `literals in ${file} that ${id} doesn't have`);
    });
  }

  test('the validator-side schema adds no property name to PlanComposition', () => {
    const api = schemaPropertyNames(schema('PlanComposition.v1.json'));
    assert.deepEqual([...schemaPropertyNames(schema('PlanComposition.v1.validator.json'))].filter((n) => !api.has(n)), []);
  });
});

describe('self-contained API schemas repeat the Common enums exactly', () => {
  const items = (s: unknown): SchemaNode => (s as SchemaNode)['items'] as SchemaNode;
  const props = (s: unknown): Record<string, SchemaNode> => (s as SchemaNode)['properties'] as Record<string, SchemaNode>;

  test('PlanComposition.v1: label, slot, reason, assumption and missing-field enums', () => {
    const top = props(schema('PlanComposition.v1.json'));
    const option = props(items(top['options']));
    const selection = props(items(option['selections']));
    assert.deepEqual(option['label_code']?.['enum'], common.LABEL_CODES);
    assert.deepEqual(selection['slot']?.['enum'], common.SLOTS);
    assert.deepEqual(items(selection['reason_codes'])['enum'], common.REASON_CODES);
    assert.deepEqual(props(items(top['assumptions']))['code']?.['enum'], common.ASSUMPTION_CODES);
    assert.deepEqual(props(items(top['missing_info']))['field']?.['enum'], common.MISSING_FIELDS);
  });

  test('RegenerateItem.v1: reason codes; slots are Common slots minus HOSPITAL', () => {
    const top = props(schema('RegenerateItem.v1.json'));
    assert.deepEqual(items(top['reason_codes'])['enum'], common.REASON_CODES);
    assert.deepEqual(top['slot']?.['enum'], common.SLOTS.filter((s) => s !== 'HOSPITAL'));
  });
});
