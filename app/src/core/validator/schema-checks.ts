// V0 (parse and enum case), V1 (API schema as the API enforces it) and V10 (the
// keywords moved out of the API schema). WP-07; contracts README §5, §5.1, §5.2.
//
// - V0: parse only when stop_reason is `end_turn`. `refusal` → REFUSAL, `max_tokens`
//   → MAX_TOKENS; any other stop reason, or text that is not JSON → PARSE. Then
//   normalise enum case: Opus 5.5 does not guarantee enum capitalisation, so a string
//   that equals an enum value apart from case becomes that value. The walk follows the
//   API schema (`properties`, `items`, `enum`: all the self-contained API schemas use).
// - V1: the checker on the API schema, with `maxLength`/`minLength` errors dropped.
//   The API accepts those keywords but does not enforce them, so they belong to V10
//   ("V10 never reports through V1"). This is the fix for review finding R-2.
// - V10: the checker on the validator-side schema (compose) or code limits
//   (regenerate). maxItems → TOO_MANY_ITEMS, uniqueItems → DUPLICATE_ITEMS,
//   maxLength → TOO_LONG, minLength → EMPTY.

import type { CheckError, Checker } from '../contracts/checker.ts';
import { dedupe, failure, type Failure } from './codes.ts';

/** What the transport hands the validator: the stop reason and the output, as JSON text or already parsed. */
export type ModelResponse = { stop_reason: string; output: unknown };

type SchemaNode = { readonly [k: string]: unknown };

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Returns a copy of `data` with enum strings set to the schema's capitalisation. */
export function normaliseEnumCase(schema: unknown, data: unknown): unknown {
  if (!isObject(schema)) return data;
  const s = schema as SchemaNode;
  if (typeof data === 'string' && Array.isArray(s['enum'])) {
    const values = (s['enum'] as unknown[]).filter((v): v is string => typeof v === 'string');
    if (values.includes(data)) return data;
    const hits = values.filter((v) => v.toLowerCase() === data.toLowerCase());
    return hits.length === 1 ? hits[0] : data;
  }
  if (Array.isArray(data)) return data.map((item) => normaliseEnumCase(s['items'], item));
  if (isObject(data)) {
    const props = isObject(s['properties']) ? (s['properties'] as Record<string, unknown>) : {};
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(data)) out[k] = Object.hasOwn(props, k) ? normaliseEnumCase(props[k], v) : v;
    return out;
  }
  return data;
}

export type V0Result = { failures: Failure[]; value: unknown };

/** V0: stop reason, JSON parse, enum case. `apiSchema` is the parsed API schema document. */
export function checkV0(response: ModelResponse, apiSchema: unknown): V0Result {
  if (response.stop_reason === 'refusal') return { failures: [failure('V0', 'REFUSAL', '')], value: null };
  if (response.stop_reason === 'max_tokens') return { failures: [failure('V0', 'MAX_TOKENS', '')], value: null };
  if (response.stop_reason !== 'end_turn') return { failures: [failure('V0', 'PARSE', '')], value: null };
  let parsed: unknown;
  if (typeof response.output === 'string') {
    try {
      parsed = JSON.parse(response.output);
    } catch {
      return { failures: [failure('V0', 'PARSE', '')], value: null };
    }
  } else {
    // Already parsed by the transport (or a recorded fixture): deep-copy so nothing outside changes.
    try {
      parsed = JSON.parse(JSON.stringify(response.output));
    } catch {
      return { failures: [failure('V0', 'PARSE', '')], value: null };
    }
    if (parsed === undefined) return { failures: [failure('V0', 'PARSE', '')], value: null };
  }
  return { failures: [], value: normaliseEnumCase(apiSchema, parsed) };
}

const LENGTH_KEYWORDS: ReadonlySet<string> = new Set(['maxLength', 'minLength']);

/** V1: the API schema as the API enforces it (lengths excluded). */
export function checkV1(checker: Checker, apiSchemaId: string, value: unknown): Failure[] {
  return dedupe(
    checker
      .check(apiSchemaId, value)
      .filter((e) => !LENGTH_KEYWORDS.has(e.keyword))
      .map((e) => failure('V1', 'SCHEMA', e.path)),
  );
}

const V10_CODES: Readonly<Record<string, 'TOO_MANY_ITEMS' | 'DUPLICATE_ITEMS' | 'TOO_LONG' | 'EMPTY'>> = {
  maxItems: 'TOO_MANY_ITEMS',
  uniqueItems: 'DUPLICATE_ITEMS',
  maxLength: 'TOO_LONG',
  minLength: 'EMPTY',
};

/** V10 from checker errors on the validator-side schema. Other keywords are V1's and were already reported there. */
export function v10FromErrors(errors: readonly CheckError[]): Failure[] {
  const out: Failure[] = [];
  for (const e of errors) {
    const code = V10_CODES[e.keyword];
    if (code !== undefined) out.push(failure('V10', code, e.path));
  }
  return dedupe(out);
}

/** V10 for the compose route: the validator-side schema. */
export function checkV10(checker: Checker, validatorSchemaId: string, value: unknown): Failure[] {
  return v10FromErrors(checker.check(validatorSchemaId, value));
}

function codePoints(s: string): number {
  let n = 0;
  for (const _ of s) n++;
  return n;
}

/** V10 for the regenerate route (RegenerateItem.v1.json description: enforced in code). */
export function checkRegenerateV10(value: { reason_codes: readonly string[]; explanation: string }, limits = { maxExplanation: 400, maxReasonCodes: 4 }): Failure[] {
  const out: Failure[] = [];
  if (value.reason_codes.length > limits.maxReasonCodes) out.push(failure('V10', 'TOO_MANY_ITEMS', '/reason_codes'));
  value.reason_codes.forEach((c, i) => {
    if (value.reason_codes.indexOf(c) !== i) out.push(failure('V10', 'DUPLICATE_ITEMS', `/reason_codes/${i}`));
  });
  const n = codePoints(value.explanation);
  if (n === 0) out.push(failure('V10', 'EMPTY', '/explanation'));
  if (n > limits.maxExplanation) out.push(failure('V10', 'TOO_LONG', '/explanation'));
  return out;
}
