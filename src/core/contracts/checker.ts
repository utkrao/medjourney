// Closed-list contract checker (WP-02; ADR-013). Validates JSON data against the
// contracts v1.3 JSON Schemas (draft 2020-12) with Node built-ins only.
//
// CLOSED LIST. It implements exactly the keywords the v1.3 schemas use, counted
// over all 11 files in contracts/v1.3/schemas/ (the keyword-coverage test re-counts
// them from the copy and fails if this list and the schemas ever differ):
//
//   identifiers and annotations, no effect on validity (5):
//     $schema (must be draft 2020-12), $id (document root only), $comment, title, description
//   applicators (11):
//     $ref (same-file and cross-file, by $id plus JSON Pointer), $defs, properties,
//     additionalProperties, items (single schema), contains, allOf, anyOf, oneOf, if, then
//   assertions (13):
//     type, enum, const, required, minimum, maximum, minLength, maxLength, pattern,
//     format (date, date-time only), minItems, maxItems, uniqueItems
//
// 29 keywords in all. 05-build-plan.md's WP-02 row listed 23 assertion and applicator
// keywords; v1.3 adds `oneOf` (EvalScenario MOVE_ITEM_DATE: exactly one of new_date or
// offset_days). Anything else (`else`, `not`, `patternProperties`, `prefixItems`,
// `default`, an unknown format or type, a nested `$id`, an anchor `$ref`) makes
// createChecker THROW a ContractSchemaError when the schemas are loaded: a schema
// change can't be silently ignored. Supporting a new keyword is a reviewed change here.
//
// Semantics follow draft 2020-12 with these notes:
// - `format` is asserted (not just annotated) for `date` (a real YYYY-MM-DD date) and
//   `date-time` (RFC 3339, seconds required; leap second 60 rejected).
// - String lengths count Unicode code points, as the spec and ajv do.
// - `pattern` is an ECMAScript regex with the `u` flag, unanchored, as written.
// - `if` without `then` has no effect; `then` without `if` is ignored.
// - Every error carries `path`, a JSON Pointer (RFC 6901) into the data, pointing at
//   the offending value: for `additionalProperties` the extra property itself; for
//   `required` the object that lacks the property (named in the message). `schemaPath`
//   points into the schema (`<$id>#<pointer>`).
// - A failed anyOf reports the errors of its one branch that accepts the value's type,
//   when exactly one does (a nullable `T | null` field reports T's errors, e.g. a bad
//   pattern inside a non-null object); otherwise one `anyOf` error at the value.
//   A failed oneOf reports one `oneOf` error with the number of matching branches.
//   `then` reports its own errors directly.
// - The checker validates shape only. Cross-object rules (IDs, eligible codes,
//   placeholders, digits, claims: validator V2–V16) are WP-07's.

import { isIsoDate, isIsoDateTime } from '../dates/dates.ts';

export const ANNOTATION_KEYWORDS = ['$schema', '$id', '$comment', 'title', 'description'] as const;
export const APPLICATOR_KEYWORDS = ['$ref', '$defs', 'properties', 'additionalProperties', 'items', 'contains', 'allOf', 'anyOf', 'oneOf', 'if', 'then'] as const;
export const ASSERTION_KEYWORDS = [
  'type',
  'enum',
  'const',
  'required',
  'minimum',
  'maximum',
  'minLength',
  'maxLength',
  'pattern',
  'format',
  'minItems',
  'maxItems',
  'uniqueItems',
] as const;
export const SUPPORTED_KEYWORDS: readonly string[] = [...ANNOTATION_KEYWORDS, ...APPLICATOR_KEYWORDS, ...ASSERTION_KEYWORDS];
export const SUPPORTED_FORMATS = ['date', 'date-time'] as const;
export const SUPPORTED_TYPES = ['object', 'array', 'string', 'integer', 'number', 'boolean', 'null'] as const;
export const DRAFT_2020_12 = 'https://json-schema.org/draft/2020-12/schema';

export type CheckError = {
  /** JSON Pointer into the data ('' = the root). */
  path: string;
  keyword: string;
  message: string;
  /** `<$id>#<JSON Pointer>` of the failing keyword in the schema. */
  schemaPath: string;
};

export type Checker = {
  /** The `$id` of every loaded schema document. */
  readonly ids: readonly string[];
  /** Errors for `data` against a schema `$id` (or `$id#/pointer`). Empty means valid. */
  check(schemaRef: string, data: unknown): CheckError[];
  isValid(schemaRef: string, data: unknown): boolean;
};

/** A schema that uses something outside the closed list, or is malformed. Thrown when schemas load. */
export class ContractSchemaError extends Error {
  override name = 'ContractSchemaError';
}

type Schema = boolean | { readonly [keyword: string]: unknown };
type Resolved = { schema: Schema; docId: string; pointer: string };

const SUPPORTED: ReadonlySet<string> = new Set(SUPPORTED_KEYWORDS);
const FORMATS: ReadonlySet<string> = new Set(SUPPORTED_FORMATS);
const TYPES: ReadonlySet<string> = new Set(SUPPORTED_TYPES);
const SCHEMA_MAP_KEYWORDS = ['properties', '$defs'] as const;
const SCHEMA_KEYWORDS = ['additionalProperties', 'items', 'contains', 'if', 'then'] as const;
const SCHEMA_ARRAY_KEYWORDS = ['allOf', 'anyOf', 'oneOf'] as const;
const COUNT_KEYWORDS = ['minLength', 'maxLength', 'minItems', 'maxItems'] as const;

/** JSON Pointer token escaping (RFC 6901). */
export function escapePointerToken(token: string): string {
  return token.replaceAll('~', '~0').replaceAll('/', '~1');
}

function unescapePointerToken(token: string): string {
  return token.replaceAll('~1', '/').replaceAll('~0', '~');
}

function isObject(value: unknown): value is { readonly [key: string]: unknown } {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isSchema(value: unknown): value is Schema {
  return typeof value === 'boolean' || isObject(value);
}

/** Deep equality for JSON values (enum, const, uniqueItems). */
export function jsonEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a)) {
    return Array.isArray(b) && a.length === b.length && a.every((v, i) => jsonEqual(v, b[i]));
  }
  if (isObject(a)) {
    if (!isObject(b)) return false;
    const ka = Object.keys(a);
    return ka.length === Object.keys(b).length && ka.every((k) => Object.hasOwn(b, k) && jsonEqual(a[k], b[k]));
  }
  return false;
}

function typeOf(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'number') return Number.isInteger(value) ? 'integer' : 'number';
  return typeof value;
}

function hasType(value: unknown, type: string): boolean {
  switch (type) {
    case 'object':
      return isObject(value);
    case 'array':
      return Array.isArray(value);
    case 'string':
      return typeof value === 'string';
    case 'integer':
      return typeof value === 'number' && Number.isInteger(value);
    case 'number':
      return typeof value === 'number' && Number.isFinite(value);
    case 'boolean':
      return typeof value === 'boolean';
    default:
      return value === null; // 'null' (the type list is validated when schemas load)
  }
}

function codePointLength(s: string): number {
  let n = 0;
  for (const _ of s) n++;
  return n;
}

function show(value: unknown): string {
  const text = JSON.stringify(value) ?? String(value);
  return text.length > 60 ? `${text.slice(0, 57)}...` : text;
}

/** Loads schema documents (each with a root `$id`), checks them against the closed list, and returns a checker. */
export function createChecker(documents: readonly unknown[]): Checker {
  const docs = new Map<string, Schema>();
  const patterns = new Map<string, RegExp>();

  for (const doc of documents) {
    if (!isObject(doc) || typeof doc['$id'] !== 'string' || doc['$id'] === '') {
      throw new ContractSchemaError('every schema document needs a root $id (string)');
    }
    const id = doc['$id'];
    if (id.includes('#')) throw new ContractSchemaError(`${id}: $id must not contain a fragment`);
    if (docs.has(id)) throw new ContractSchemaError(`${id}: two schema documents share this $id`);
    docs.set(id, doc);
  }

  const refs: { ref: string; docId: string; at: string }[] = [];

  function fail(at: string, why: string): never {
    throw new ContractSchemaError(`${at}: ${why}`);
  }

  function lint(schema: unknown, docId: string, pointer: string, isRoot: boolean): void {
    const at = `${docId}#${pointer}`;
    if (!isSchema(schema)) fail(at, 'a schema must be an object or a boolean');
    if (typeof schema === 'boolean') return;
    for (const [keyword, value] of Object.entries(schema)) {
      const here = `${pointer}/${escapePointerToken(keyword)}`;
      if (!SUPPORTED.has(keyword)) {
        fail(at, `keyword "${keyword}" is not in the closed list (checker.ts header). Add it to the checker, with tests, before a schema uses it`);
      }
      switch (keyword) {
        case '$schema':
          if (value !== DRAFT_2020_12) fail(at, `$schema must be ${DRAFT_2020_12}`);
          break;
        case '$id':
          if (!isRoot) fail(at, 'nested $id (a new base URI) is not supported');
          break;
        case '$comment':
        case 'title':
        case 'description':
          if (typeof value !== 'string') fail(at, `${keyword} must be a string`);
          break;
        case '$ref':
          if (typeof value !== 'string') fail(at, '$ref must be a string');
          refs.push({ ref: value, docId, at });
          break;
        case 'type': {
          const list = Array.isArray(value) ? value : [value];
          if (list.length === 0 || !list.every((t) => typeof t === 'string' && TYPES.has(t))) {
            fail(at, `type must be one of ${SUPPORTED_TYPES.join(', ')} (or a list of them)`);
          }
          break;
        }
        case 'enum':
          if (!Array.isArray(value) || value.length === 0) fail(at, 'enum must be a non-empty array');
          break;
        case 'required':
          if (!Array.isArray(value) || !value.every((v) => typeof v === 'string')) fail(at, 'required must be an array of strings');
          break;
        case 'minimum':
        case 'maximum':
          if (typeof value !== 'number' || !Number.isFinite(value)) fail(at, `${keyword} must be a number`);
          break;
        case 'pattern':
          if (typeof value !== 'string') fail(at, 'pattern must be a string');
          try {
            patterns.set(value, new RegExp(value, 'u'));
          } catch {
            fail(at, `pattern is not a valid ECMAScript regex with the u flag: ${value}`);
          }
          break;
        case 'format':
          if (typeof value !== 'string' || !FORMATS.has(value)) {
            fail(at, `format ${show(value)} is not supported (supported: ${SUPPORTED_FORMATS.join(', ')})`);
          }
          break;
        case 'uniqueItems':
          if (typeof value !== 'boolean') fail(at, 'uniqueItems must be a boolean');
          break;
        case 'const':
          break;
        default:
          if ((COUNT_KEYWORDS as readonly string[]).includes(keyword)) {
            if (!Number.isInteger(value) || (value as number) < 0) fail(at, `${keyword} must be a non-negative integer`);
          } else if ((SCHEMA_MAP_KEYWORDS as readonly string[]).includes(keyword)) {
            if (!isObject(value)) fail(at, `${keyword} must be an object of schemas`);
            for (const [name, sub] of Object.entries(value)) lint(sub, docId, `${here}/${escapePointerToken(name)}`, false);
          } else if ((SCHEMA_KEYWORDS as readonly string[]).includes(keyword)) {
            if (keyword === 'items' && Array.isArray(value)) fail(at, 'items must be a single schema (array form is not draft 2020-12)');
            lint(value, docId, here, false);
          } else if ((SCHEMA_ARRAY_KEYWORDS as readonly string[]).includes(keyword)) {
            if (!Array.isArray(value) || value.length === 0) fail(at, `${keyword} must be a non-empty array of schemas`);
            value.forEach((sub, i) => lint(sub, docId, `${here}/${i}`, false));
          }
      }
    }
  }

  function resolve(ref: string, baseDocId: string | null): Resolved | null {
    const hash = ref.indexOf('#');
    const docPart = hash === -1 ? ref : ref.slice(0, hash);
    const fragment = hash === -1 ? '' : ref.slice(hash + 1);
    const docId = docPart === '' ? baseDocId : docPart;
    if (docId === null) return null;
    let schema: unknown = docs.get(docId);
    if (schema === undefined) return null;
    if (fragment !== '' && !fragment.startsWith('/')) return null; // anchors are not supported
    let tokens: string[];
    try {
      tokens = fragment === '' ? [] : fragment.slice(1).split('/').map((t) => unescapePointerToken(decodeURIComponent(t)));
    } catch {
      return null; // malformed percent-encoding
    }
    for (const token of tokens) {
      if (Array.isArray(schema) && /^(0|[1-9][0-9]*)$/.test(token)) schema = schema[Number(token)];
      else if (isObject(schema) && Object.hasOwn(schema, token)) schema = schema[token];
      else return null;
    }
    return isSchema(schema) ? { schema, docId, pointer: fragment } : null;
  }

  for (const [id, doc] of docs) lint(doc, id, '', true);
  for (const { ref, docId, at } of refs) {
    if (resolve(ref, docId) === null) fail(at, `$ref ${show(ref)} does not resolve (cross-file refs name a loaded $id; fragments are JSON Pointers)`);
  }

  function validate(schema: Schema, data: unknown, path: string, docId: string, pointer: string, errors: CheckError[], stack: Set<string>): void {
    const err = (keyword: string, message: string, at: string = path): void => {
      errors.push({ path: at, keyword, message, schemaPath: `${docId}#${pointer}/${keyword}` });
    };
    if (schema === true) return;
    if (schema === false) {
      errors.push({ path, keyword: 'false', message: 'no value is allowed here', schemaPath: `${docId}#${pointer}` });
      return;
    }
    const s = schema;

    if (typeof s['$ref'] === 'string') {
      const target = resolve(s['$ref'], docId);
      if (target === null) throw new ContractSchemaError(`${docId}#${pointer}: unresolved $ref`);
      const key = `${target.docId}#${target.pointer}@${path}`;
      if (stack.has(key)) throw new ContractSchemaError(`${docId}#${pointer}: $ref cycle that never consumes data (${key})`);
      stack.add(key);
      validate(target.schema, data, path, target.docId, target.pointer, errors, stack);
      stack.delete(key);
    }

    if (s['type'] !== undefined) {
      const types = (Array.isArray(s['type']) ? s['type'] : [s['type']]) as string[];
      if (!types.some((t) => hasType(data, t))) err('type', `must be ${types.join(' or ')}, got ${typeOf(data)}`);
    }
    if (Array.isArray(s['enum']) && !s['enum'].some((v) => jsonEqual(v, data))) {
      err('enum', `must be one of ${show(s['enum'])}, got ${show(data)}`);
    }
    if (Object.hasOwn(s, 'const') && !jsonEqual(s['const'], data)) err('const', `must be ${show(s['const'])}, got ${show(data)}`);

    if (typeof data === 'string') {
      if (typeof s['minLength'] === 'number' && codePointLength(data) < s['minLength']) err('minLength', `must be at least ${s['minLength']} characters`);
      if (typeof s['maxLength'] === 'number' && codePointLength(data) > s['maxLength']) err('maxLength', `must be at most ${s['maxLength']} characters`);
      if (typeof s['pattern'] === 'string' && !(patterns.get(s['pattern']) as RegExp).test(data)) err('pattern', `must match ${s['pattern']}`);
      if (s['format'] === 'date' && !isIsoDate(data)) err('format', 'must be a calendar date (YYYY-MM-DD)');
      if (s['format'] === 'date-time' && !isIsoDateTime(data)) err('format', 'must be an RFC 3339 date-time');
    }
    if (typeof data === 'number') {
      if (typeof s['minimum'] === 'number' && data < s['minimum']) err('minimum', `must be >= ${s['minimum']}`);
      if (typeof s['maximum'] === 'number' && data > s['maximum']) err('maximum', `must be <= ${s['maximum']}`);
    }

    if (isObject(data)) {
      const props = isObject(s['properties']) ? s['properties'] : null;
      if (props !== null) {
        for (const [name, sub] of Object.entries(props)) {
          if (Object.hasOwn(data, name)) {
            const tok = escapePointerToken(name);
            validate(sub as Schema, data[name], `${path}/${tok}`, docId, `${pointer}/properties/${tok}`, errors, stack);
          }
        }
      }
      if (s['additionalProperties'] !== undefined) {
        for (const name of Object.keys(data)) {
          if (props !== null && Object.hasOwn(props, name)) continue;
          const at = `${path}/${escapePointerToken(name)}`;
          if (s['additionalProperties'] === false) err('additionalProperties', `property ${show(name)} is not allowed`, at);
          else validate(s['additionalProperties'] as Schema, data[name], at, docId, `${pointer}/additionalProperties`, errors, stack);
        }
      }
      if (Array.isArray(s['required'])) {
        for (const name of s['required'] as string[]) {
          if (!Object.hasOwn(data, name)) err('required', `missing required property ${show(name)}`);
        }
      }
    }

    if (Array.isArray(data)) {
      if (typeof s['minItems'] === 'number' && data.length < s['minItems']) err('minItems', `must have at least ${s['minItems']} items, has ${data.length}`);
      if (typeof s['maxItems'] === 'number' && data.length > s['maxItems']) err('maxItems', `must have at most ${s['maxItems']} items, has ${data.length}`);
      if (s['uniqueItems'] === true) {
        for (let i = 1; i < data.length; i++) {
          const j = data.slice(0, i).findIndex((prev) => jsonEqual(prev, data[i]));
          if (j !== -1) err('uniqueItems', `items ${j} and ${i} are equal`, `${path}/${i}`);
        }
      }
      if (s['items'] !== undefined) {
        data.forEach((item, i) => validate(s['items'] as Schema, item, `${path}/${i}`, docId, `${pointer}/items`, errors, stack));
      }
      if (s['contains'] !== undefined) {
        const matches = data.some((item, i) => passes(s['contains'] as Schema, item, `${path}/${i}`, docId, `${pointer}/contains`, stack));
        if (!matches) err('contains', 'must contain at least one matching item');
      }
    }

    if (Array.isArray(s['allOf'])) {
      s['allOf'].forEach((sub, i) => validate(sub as Schema, data, path, docId, `${pointer}/allOf/${i}`, errors, stack));
    }
    if (Array.isArray(s['anyOf'])) {
      const branches: CheckError[][] = [];
      for (const [i, sub] of s['anyOf'].entries()) {
        const branchErrors: CheckError[] = [];
        validate(sub as Schema, data, path, docId, `${pointer}/anyOf/${i}`, branchErrors, stack);
        if (branchErrors.length === 0) {
          branches.length = 0;
          break;
        }
        branches.push(branchErrors);
      }
      if (branches.length > 0) {
        const typeFits = branches.filter((b) => !b.some((e) => e.path === path && (e.keyword === 'type' || e.keyword === 'false')));
        if (typeFits.length === 1) errors.push(...(typeFits[0] as CheckError[]));
        else err('anyOf', `must match at least one of ${s['anyOf'].length} schemas, matches none`);
      }
    }
    if (Array.isArray(s['oneOf'])) {
      const n = s['oneOf'].filter((sub, i) => passes(sub as Schema, data, path, docId, `${pointer}/oneOf/${i}`, stack)).length;
      if (n !== 1) err('oneOf', `must match exactly one of ${s['oneOf'].length} schemas, matches ${n}`);
    }
    if (s['if'] !== undefined && s['then'] !== undefined && passes(s['if'] as Schema, data, path, docId, `${pointer}/if`, stack)) {
      validate(s['then'] as Schema, data, path, docId, `${pointer}/then`, errors, stack);
    }
  }

  function passes(schema: Schema, data: unknown, path: string, docId: string, pointer: string, stack: Set<string>): boolean {
    const sub: CheckError[] = [];
    validate(schema, data, path, docId, pointer, sub, stack);
    return sub.length === 0;
  }

  function check(schemaRef: string, data: unknown): CheckError[] {
    const target = resolve(schemaRef, null);
    if (target === null) throw new ContractSchemaError(`unknown schema ${show(schemaRef)} (loaded: ${[...docs.keys()].join(', ')})`);
    const errors: CheckError[] = [];
    validate(target.schema, data, '', target.docId, target.pointer, errors, new Set());
    return errors;
  }

  return {
    ids: [...docs.keys()],
    check,
    isValid: (schemaRef, data) => check(schemaRef, data).length === 0,
  };
}

/** One line per error, `path: message (keyword)`, for test and CLI output. */
export function formatErrors(errors: readonly CheckError[]): string {
  return errors.map((e) => `${e.path === '' ? '(root)' : e.path}: ${e.message} (${e.keyword})`).join('\n');
}
