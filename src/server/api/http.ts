// HTTP conventions of the planner API (WP-16 part 1; API contract v1.1 §2.1, §2.2, §2.5, §2.6).
// Web-standard Request/Response only (Node 26 globals), so the handlers run under node:http now and a Next.js
// route later (C-34).
//
// - Every response: `Cache-Control: no-store`, `MJ-Contract`, `X-Request-Id` (the client's if it is a ULID).
// - Errors: `{"error": {code, retryable, request_id, ...}}` with the §2.6 code table. An error never echoes a
//   submitted value and never carries model text: `fields[]` holds JSON Pointer paths and reasons only.
// - Bodies: JSON only (415 otherwise), at most 16 KB (413), closed (an unknown member is a 400).

import { createHash } from 'node:crypto';
import type { CheckError } from '../../core/contracts/checker.ts';

/** API §2.6: every error code with its HTTP status and whether the client may retry. */
export const ERROR_CODES = Object.freeze({
  VALIDATION_FAILED: { status: 400, retryable: false },
  IDEMPOTENCY_KEY_REQUIRED: { status: 400, retryable: false },
  UNAUTHENTICATED: { status: 401, retryable: false },
  CONSENT_REQUIRED: { status: 403, retryable: false },
  BOT_CHECK_FAILED: { status: 403, retryable: false },
  ORIGIN_NOT_ALLOWED: { status: 403, retryable: false },
  PLAN_NOT_FOUND: { status: 404, retryable: false },
  ITEM_NOT_FOUND: { status: 404, retryable: false },
  OPTION_NOT_FOUND: { status: 404, retryable: false },
  RUN_NOT_FOUND: { status: 404, retryable: false },
  PLAN_EXPIRED: { status: 410, retryable: false },
  PAYLOAD_TOO_LARGE: { status: 413, retryable: false },
  UNSUPPORTED_MEDIA_TYPE: { status: 415, retryable: false },
  LANGUAGE_NOT_AVAILABLE: { status: 422, retryable: false },
  IDEMPOTENCY_KEY_REUSED: { status: 422, retryable: false },
  EDIT_NOT_ALLOWED: { status: 422, retryable: false },
  VERSION_CONFLICT: { status: 409, retryable: false },
  RUN_IN_PROGRESS: { status: 409, retryable: true },
  ITEM_LOCKED: { status: 409, retryable: false },
  EDIT_BLOCKED: { status: 409, retryable: false },
  UNDO_NOT_AVAILABLE: { status: 409, retryable: false },
  PLAN_READ_ONLY: { status: 409, retryable: false },
  JOURNEY_EXISTS: { status: 409, retryable: false },
  ALREADY_CLAIMED: { status: 409, retryable: false },
  PLAN_HAS_JOURNEY: { status: 409, retryable: false },
  RATE_LIMITED: { status: 429, retryable: true },
  INTERNAL_ERROR: { status: 500, retryable: true },
  SERVICE_UNAVAILABLE: { status: 503, retryable: true },
} as const);

export type ApiErrorCode = keyof typeof ERROR_CODES;

/** `fields[].reason` (API §2.6). */
export type FieldReason = 'REQUIRED' | 'TYPE' | 'ENUM' | 'PATTERN' | 'RANGE' | 'UNKNOWN_FIELD' | 'CONST' | 'FORMAT' | 'CONSTRAINT';
export type FieldError = { path: string; reason: FieldReason };

/** The optional members of an error body, by code (API §2.6). */
export type ErrorExtra = {
  fields?: FieldError[];
  current_version?: number;
  run_id?: string;
  retry_after_s?: number;
  limit?: 'DAILY_PLANS' | 'CHAT_TURNS' | 'REGENERATIONS' | 'BURST';
  limit_value?: number;
  consent?: { type: string; reason: 'MISSING' | 'OUTDATED' | 'WITHDRAWN' };
  reason?: string;
  /** EDIT_BLOCKED: the rules that block (codes and IDs, never a value). */
  blocked_by?: { rule_ref: string; code: string | null; option_id: string | null; item_id: string | null }[];
};

/** A §2.6 error. The message is for logs and names codes only. */
export class ApiError extends Error {
  override name = 'ApiError';
  readonly code: ApiErrorCode;
  readonly extra: ErrorExtra;
  constructor(code: ApiErrorCode, extra: ErrorExtra = {}) {
    super(code);
    this.code = code;
    this.extra = extra;
  }
}

/** What every response of one request carries. */
export type ResponseContext = { requestId: string; contract: string; setCookie: string | null };

export const JSON_TYPE = 'application/json; charset=utf-8';
export const BODY_LIMIT_BYTES = 16 * 1024;

/** §2.1 headers of every response; `Set-Cookie` when the request made a new device cookie. */
export function baseHeaders(ctx: ResponseContext, contentType: string): Headers {
  const h = new Headers({ 'Content-Type': contentType, 'Cache-Control': 'no-store', 'MJ-Contract': ctx.contract, 'X-Request-Id': ctx.requestId });
  if (ctx.setCookie !== null) h.set('Set-Cookie', ctx.setCookie);
  return h;
}

export function jsonResponse(status: number, body: unknown, ctx: ResponseContext): Response {
  return new Response(JSON.stringify(body), { status, headers: baseHeaders(ctx, JSON_TYPE) });
}

/** The §2.6 error body. `Retry-After` goes with `retry_after_s`. */
export function errorResponse(err: ApiError, ctx: ResponseContext): Response {
  const { status, retryable } = ERROR_CODES[err.code];
  const res = jsonResponse(status, { error: { code: err.code, retryable, request_id: ctx.requestId, ...err.extra } }, ctx);
  if (err.extra.retry_after_s !== undefined) res.headers.set('Retry-After', String(err.extra.retry_after_s));
  return res;
}

/** The §2.6 reason for a WP-02 checker keyword. */
export function reasonOf(keyword: string): FieldReason {
  switch (keyword) {
    case 'required':
      return 'REQUIRED';
    case 'type':
      return 'TYPE';
    case 'enum':
      return 'ENUM';
    case 'pattern':
      return 'PATTERN';
    case 'minimum':
    case 'maximum':
    case 'minLength':
    case 'maxLength':
    case 'minItems':
    case 'maxItems':
      return 'RANGE';
    case 'additionalProperties':
      return 'UNKNOWN_FIELD';
    case 'const':
      return 'CONST';
    case 'format':
      return 'FORMAT';
    default:
      return 'CONSTRAINT';
  }
}

/** The parent of a JSON Pointer ("" for a top-level member). */
function parentPath(path: string): string {
  const i = path.lastIndexOf('/');
  return i <= 0 ? '' : path.slice(0, i);
}

/**
 * Checker errors as `fields[]` under a body path, e.g. `/request` (paths and reasons only, deduplicated). Review K-4:
 * an unknown member (additionalProperties) is reported at its parent's path, because its name is submitted content too.
 */
export function fieldsOf(errors: readonly CheckError[], prefix: string): FieldError[] {
  const seen = new Set<string>();
  const out: FieldError[] = [];
  for (const e of errors) {
    const path = e.keyword === 'additionalProperties' ? parentPath(e.path) : e.path;
    const f = { path: `${prefix}${path}`, reason: reasonOf(e.keyword) };
    const k = `${f.path} ${f.reason}`;
    if (!seen.has(k)) out.push(f);
    seen.add(k);
  }
  return out;
}

/** True when the request says its body is JSON (API §2.1: otherwise 415). */
export function isJson(request: Request): boolean {
  const type = request.headers.get('content-type') ?? '';
  return /^application\/json\s*(;|$)/i.test(type);
}

/** The body as text, at most `limit` bytes (413 above it, read no further); malformed UTF-8 is a 400. */
export async function readBody(request: Request, limit: number = BODY_LIMIT_BYTES): Promise<string> {
  const declared = request.headers.get('content-length');
  if (declared !== null && Number(declared) > limit) throw new ApiError('PAYLOAD_TOO_LARGE');
  if (request.body === null) return '';
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel();
      throw new ApiError('PAYLOAD_TOO_LARGE');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    bytes.set(c, at);
    at += c.byteLength;
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new ApiError('VALIDATION_FAILED', { fields: [{ path: '', reason: 'FORMAT' }] });
  }
}

/**
 * The body of a route whose body is optional (P13 DELETE, P16 cancel; review K-9): no body, or an empty one, is `{}`
 * with or without a Content-Type; a body that is there must be JSON (415 otherwise) and one object.
 */
export async function optionalJsonBody(request: Request): Promise<Record<string, unknown>> {
  const text = await readBody(request);
  if (text.trim() === '') return {};
  if (!isJson(request)) throw new ApiError('UNSUPPORTED_MEDIA_TYPE');
  return parseObject(text);
}

/** A 204 with the §2.1 headers and no body (P13). */
export function noContent(ctx: ResponseContext): Response {
  const h = baseHeaders(ctx, JSON_TYPE);
  h.delete('Content-Type');
  return new Response(null, { status: 204, headers: h });
}

/** Parses a body that must be one JSON object (an empty body is `{}` where allowed). */
export function parseObject(text: string, emptyIs: Record<string, unknown> | null = null): Record<string, unknown> {
  if (text.trim() === '' && emptyIs !== null) return emptyIs;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new ApiError('VALIDATION_FAILED', { fields: [{ path: '', reason: 'FORMAT' }] });
  }
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new ApiError('VALIDATION_FAILED', { fields: [{ path: '', reason: 'TYPE' }] });
  return value as Record<string, unknown>;
}

/**
 * `fields[]` for members of a closed object that aren't allowed (API §2.1: an unknown field is a 400). Review K-4 (API
 * v1.2.1 §2.1): one entry at the object's own path (`prefix`, "" for the body), never the member's name, which is
 * submitted content too (e.g. `call me on +880…` as a key).
 */
export function unknownFields(value: Record<string, unknown>, allowed: readonly string[], prefix = ''): FieldError[] {
  return Object.keys(value).some((k) => !allowed.includes(k)) ? [{ path: prefix, reason: 'UNKNOWN_FIELD' as const }] : [];
}

/** A ULID (Data Model §1; contracts ids.ts). */
export const ULID_PATTERN = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/;
/** A UUID version 4. */
export const UUID_V4_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** RFC 3339 UTC with whole seconds, as the contracts write timestamps (`2027-07-01T04:30:05Z`). */
export function isoAt(ms: number): string {
  return new Date(Math.floor(ms / 1000) * 1000).toISOString().replace('.000Z', 'Z');
}

/** JSON with object keys sorted at every level, so equal values hash equally whatever the key order. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    return `{${Object.keys(value)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonicalJson((value as Record<string, unknown>)[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
}

/** `sha256:<hex>` of a text (the manifests' form). */
export function sha256Text(text: string): string {
  return `sha256:${createHash('sha256').update(text, 'utf8').digest('hex')}`;
}
