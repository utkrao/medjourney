// The enquiry route (WP-16 part 2, T-042c; API contract v1.2.1 §4 P17, §7, §12 T05-m7; C-33, C-44; F-15, F-30).
//
//   POST /api/v1/plans/{plan_id}/enquiries   {"contact_email", "notice_code", "consent": {"c1_text_version"}}  →  201
//
// The record behind a notice that promises contact ("Our team will contact you [REPLY_TIME]"): linked to the plan, so
// the founder (who answers enquiries by email, F-15) knows which plan and which notice it is about. Email only (F-15,
// F-30): no phone, no call-back, no free text. Checks: write checks (403, 415, 400 key), access (404, 410; a claimed
// plan with its account), the body (400: paths only, the address is never echoed), the current version carries that
// notice and it is one that promises contact (400 CONSTRAINT), the contact consent at its current text version (403;
// none is current until counsel's text exists, C-44, so the route fails closed until then), the burst limit (429).
// Effect: the enquiry, its consent record and the key in one store transaction ("no reply promise without a record"),
// then one notification through the enquiry transport. There is NO outbound email: the only transport is a local log
// that keeps the enquiry's ID, plan ID and notice code (never the address, API §2.12). P13 erases the plan's enquiries
// with it. Kill switch: unaffected (no model).

import type { NoticeCode } from '../../core/contracts/types/common.ts';
import type { HandlerContext } from './context.ts';
import { ApiError, canonicalJson, isoAt, jsonResponse, parseObject, readBody, sha256Text, unknownFields, type FieldError, type ResponseContext } from './http.ts';
import type { IdempotencyRecord } from './store.ts';

/**
 * Notices whose text promises that our team gets in touch (API §12 T05-m7: HOLD_COUNTRY, STRETCHER_NEEDED,
 * TOO_MANY_TRAVELLERS, UNSUPPORTED_PROCEDURE, the MISSING_DATA_* notices saying "our team will…"), plus the PLAN-scope
 * COORDINATOR_FALLBACK and KILL_SWITCH ("Our team will prepare your plan [REPLY_TIME]"), whose reply needs a way to
 * reach an anonymous patient. A test ties this list to the catalogue texts.
 */
export const CONTACT_NOTICES: readonly NoticeCode[] = Object.freeze([
  'HOLD_COUNTRY',
  'COORDINATOR_FALLBACK',
  'KILL_SWITCH',
  'UNSUPPORTED_PROCEDURE',
  'STRETCHER_NEEDED',
  'TOO_MANY_TRAVELLERS',
  'MISSING_DATA_NO_VERIFIED_HOSPITAL',
  'MISSING_DATA_NO_ACCESSIBLE_STAY',
  'MISSING_DATA_NO_INTERPRETER',
  'MISSING_DATA_VISA_ROUTE',
] as const);

/** What the enquiry transport is told: IDs and a code, never the address or any text (API §2.12). */
export type EnquiryNotice = { enquiry_id: string; plan_id: string; notice_code: NoticeCode; at: string };

/** Where a new enquiry is announced to the person who answers it. WP-16 has only the local log; email waits for F-37's SES setup and the founder's approval. */
export type EnquiryTransport = { notify(n: EnquiryNotice): Promise<void> };

/** The local log transport: keeps each notice in memory and sends nothing anywhere (no outbound email, C-44). */
export function createLogTransport(): EnquiryTransport & { readonly entries: readonly EnquiryNotice[] } {
  const entries: EnquiryNotice[] = [];
  return {
    entries,
    async notify(n) {
      entries.push({ ...n });
    },
  };
}

/** A plain address (RFC 5321 lengths): local part of 1–64 visible characters, a dotted domain, 254 characters in all. */
const EMAIL = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;
const KEY_TTL_MS = 86_400_000;
const MINUTE_MS = 60_000;

function checkBody(body: Record<string, unknown>): { email: string; notice: NoticeCode; c1: string } {
  const fields: FieldError[] = unknownFields(body, ['contact_email', 'notice_code', 'consent']);
  const email = body['contact_email'];
  if (email === undefined) fields.push({ path: '/contact_email', reason: 'REQUIRED' });
  else if (typeof email !== 'string') fields.push({ path: '/contact_email', reason: 'TYPE' });
  else if (email.length > 254 || !EMAIL.test(email)) fields.push({ path: '/contact_email', reason: 'FORMAT' });
  const notice = body['notice_code'];
  if (notice === undefined) fields.push({ path: '/notice_code', reason: 'REQUIRED' });
  else if (typeof notice !== 'string' || !/^[A-Z0-9_]{1,40}$/.test(notice)) fields.push({ path: '/notice_code', reason: 'PATTERN' });
  const consent = body['consent'];
  if (consent === undefined) fields.push({ path: '/consent', reason: 'REQUIRED' });
  else if (consent === null || typeof consent !== 'object' || Array.isArray(consent)) fields.push({ path: '/consent', reason: 'TYPE' });
  else {
    fields.push(...unknownFields(consent as Record<string, unknown>, ['c1_text_version'], '/consent'));
    const v = (consent as Record<string, unknown>)['c1_text_version'];
    if (v === undefined) fields.push({ path: '/consent/c1_text_version', reason: 'REQUIRED' });
    else if (typeof v !== 'string' || v.length < 1 || v.length > 64) fields.push({ path: '/consent/c1_text_version', reason: 'TYPE' });
  }
  if (fields.length > 0) throw new ApiError('VALIDATION_FAILED', { fields });
  return { email: email as string, notice: notice as NoticeCode, c1: (consent as { c1_text_version: string }).c1_text_version };
}

function replay(k: IdempotencyRecord, requestHash: string, ctx: ResponseContext): Response {
  if (k.request_hash !== requestHash) throw new ApiError('IDEMPOTENCY_KEY_REUSED');
  return jsonResponse(k.response_status ?? 201, k.response_ref, ctx);
}

/** The enquiry route. */
export async function createEnquiry(hc: HandlerContext, request: Request, url: URL, route: { plan: string }, scope: string | null, ctx: ResponseContext): Promise<Response> {
  const key = hc.writeChecks(request);
  const body = parseObject(await readBody(request));
  const p = checkBody(body);
  const session = await hc.ownedSession(route.plan, scope);
  const keyRoute = `POST ${url.pathname}`;
  // The key's hash covers the address through a hash only (§2.5 stores hashes, never the body).
  const requestHash = sha256Text(canonicalJson(body));
  const existing = await hc.deps.store.getIdempotencyKey(scope as string, keyRoute, key, hc.nowIso());
  if (existing !== null) return replay(existing, requestHash, ctx);

  const { current } = await hc.viewOf(session);
  if (current === null || !CONTACT_NOTICES.includes(p.notice) || !current.plan.notices.some((n) => n.code === p.notice)) throw new ApiError('VALIDATION_FAILED', { fields: [{ path: '/notice_code', reason: 'CONSTRAINT' }] });
  const c1 = hc.config.consent_text_versions.c1;
  if (c1 === null || p.c1 !== c1) throw new ApiError('CONSENT_REQUIRED', { consent: { type: 'C1', reason: 'OUTDATED' } });
  const nowMs = hc.deps.now();
  const burst = await hc.deps.rates.take(`burst:${scope as string}`, hc.config.burst_writes_per_minute, MINUTE_MS, nowMs);
  if (!burst.allowed) throw new ApiError('RATE_LIMITED', { limit: 'BURST', limit_value: hc.config.burst_writes_per_minute, retry_after_s: burst.retry_after_s });

  const at = isoAt(nowMs);
  const id = hc.newId('enq');
  const consentId = hc.newId('cns');
  const response = { enquiry_id: id, plan_id: session.id, notice_code: p.notice, state: 'RECEIVED' };
  const result = await hc.deps.store.createEnquiry({
    enquiry: { id, plan_session_id: session.id, plan_version_n: current.n, notice_code: p.notice, contact_email: p.email, consent_id: consentId, created_at: at },
    consent: { id: consentId, subject_user_id: session.user_id, plan_session_id: session.id, type: 'C1', text_version_hash: sha256Text(c1), scope: { enquiry_id: id, notice_code: p.notice }, granted_at: at, withdrawn_at: null, recorded_at: at },
    idempotency: { scope_hash: scope as string, route: keyRoute, key, request_hash: requestHash, response_status: 201, response_ref: response, run_id: null, created_at: at, expires_at: isoAt(nowMs + KEY_TTL_MS) },
  });
  if (!result.created) return replay(result.existing, requestHash, ctx);
  // The record exists; now tell whoever answers (IDs and the code only). A failed notification is alerted, never an error.
  try {
    await hc.deps.enquiries.notify({ enquiry_id: id, plan_id: session.id, notice_code: p.notice, at });
  } catch (e) {
    hc.alert({ code: 'NOTIFY_ERROR', error: e, request_id: ctx.requestId, plan_id: session.id, run_id: null });
  }
  return jsonResponse(201, response, ctx);
}
