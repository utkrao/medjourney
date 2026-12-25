// The plan's lifecycle routes (WP-16 part 2, T-042c; API contract v1.2 §2.4, §2.12, §4 P13).
//
//   POST   /api/v1/plans/{plan_id}/options/{option_id}/request-journey  →  201  P12 request the journey (below)
//   DELETE /api/v1/plans/{plan_id}   (no body, or {})                     →  204  P13 delete (C8 withdrawal)
//   POST   /api/v1/plans/{plan_id}/claim   {}                             →  view P14 claim an anonymous plan (below)
//
// P13 erases at once, in one store transaction (PlanStore.eraseSession): the chat rows, every version with its working
// set, the runs, the plan's idempotency keys, the itinerary and the session with its inputs. The session's AI traces
// keep metrics only (store.ts metricsOnly: no output, inputs hash, refusal, session or run; metric flags only), and
// whether `retrieved_ids` go is ONE setting, `erasure_drop_retrieved_ids` (review J-10): PENDING COUNSEL (FA-3,
// DM-17), designed for, not final; it drops them by default. The C8 withdrawal is appended (IDs and times only) and the
// audit row PLAN_SESSION_DELETED holds IDs only. An active run ends at once with `error` PLAN_NOT_FOUND (not retryable);
// anything it writes later is dropped or stored erased. Rate-limit counters stay until they expire (24 h). After it,
// every route answers 404. A plan with a journey can't be deleted here (409 PLAN_HAS_JOURNEY: after a journey,
// withdrawal follows the C2 flow, AC-A3). P13's own key is kept (scoped to the caller, not to the plan), so a retry
// with it replays 204.

import type { HandlerContext } from './context.ts';
import { sameHash } from './device.ts';
import { versionField } from './edits.ts';
import { ApiError, canonicalJson, isoAt, jsonResponse, noContent, optionalJsonBody, parseObject, readBody, sha256Text, unknownFields, type ResponseContext } from './http.ts';
import type { IdempotencyRecord } from './store.ts';
import { planView } from './views.ts';

const KEY_TTL_MS = 86_400_000; // §2.5: keys kept 24 h

/** §2.5 replay of a stored JSON-route answer, 204 included. */
function replay(k: IdempotencyRecord, requestHash: string, ctx: ResponseContext): Response {
  if (k.request_hash !== requestHash) throw new ApiError('IDEMPOTENCY_KEY_REUSED');
  return k.response_status === 204 ? noContent(ctx) : jsonResponse(k.response_status ?? 200, k.response_ref, ctx);
}

/** P13. */
export async function deletePlan(hc: HandlerContext, request: Request, url: URL, route: { plan: string }, device: string | null, ctx: ResponseContext): Promise<Response> {
  const key = hc.writeChecks(request, { bodyOptional: true });
  const body = await optionalJsonBody(request);
  const extra = unknownFields(body, []);
  if (extra.length > 0) throw new ApiError('VALIDATION_FAILED', { fields: extra });
  if (device === null) throw new ApiError('PLAN_NOT_FOUND');
  const keyRoute = `DELETE ${url.pathname}`;
  const requestHash = sha256Text(canonicalJson(body));
  // The key first: once the plan is gone, a retry with the same key still gets its 204 (§2.5).
  const existing = await hc.deps.store.getIdempotencyKey(device, keyRoute, key, hc.nowIso());
  if (existing !== null) return replay(existing, requestHash, ctx);

  const session = await hc.ownedSession(route.plan, device);
  const { sessionView } = await hc.viewOf(session);
  if (sessionView.journey_id !== null) throw new ApiError('PLAN_HAS_JOURNEY');
  // An active run ends now with `error` PLAN_NOT_FOUND; its work stops at its next checkpoint (P16's path).
  const active = await hc.deps.store.activeRun(session.id);
  if (active !== null) hc.runs.get(active.id)?.abort({ code: 'PLAN_NOT_FOUND', retryable: false, retry_after_s: null });

  const nowMs = hc.deps.now();
  const at = isoAt(nowMs);
  const c8 = (await hc.deps.store.listConsents(session.id)).find((c) => c.type === 'C8' && c.withdrawn_at === null);
  const result = await hc.deps.store.eraseSession({
    planSessionId: session.id,
    at,
    withdrawal: { id: hc.newId('cns'), subject_user_id: session.user_id, plan_session_id: session.id, type: 'C8', text_version_hash: c8?.text_version_hash ?? sha256Text(hc.config.c8_text_version), scope: { withdraws: c8?.id ?? null }, granted_at: c8?.granted_at ?? at, withdrawn_at: at, recorded_at: at },
    audit: { id: hc.newId('aud'), action: 'PLAN_SESSION_DELETED', plan_session_id: session.id, journey_id: null, user_id: session.user_id, at },
    idempotency: { scope_hash: device, route: keyRoute, key, request_hash: requestHash, response_status: 204, response_ref: null, run_id: null, created_at: at, expires_at: isoAt(nowMs + KEY_TTL_MS) },
    dropRetrievedIds: hc.config.erasure_drop_retrieved_ids,
  });
  if (!result.created) return replay(result.existing, requestHash, ctx);
  // Review N-4: "at once" includes the plan's run buffers (redacted chat echo, option events), not after their TTL.
  hc.runs.forgetPlan(session.id);
  return noContent(ctx);
}

// ---------------------------------------------------------------------------------------------------------- P12
//
//   POST /api/v1/plans/{plan_id}/options/{option_id}/request-journey   {"base_version", "hospital_ids", "role", "consents"}  →  201
//
// API §4 P12: the hand-off to the coordinator queue. Only the account that claimed the plan (401 otherwise: sign up
// first, UX 07-F; another account's plan is 404). The version must be current (409) and a plan (PLAN or
// LOGISTICS_ONLY; else 409 PLAN_READ_ONLY), no run active (409), the option in it (404 OPTION_NOT_FOUND); 0–3 unique
// hospitals, each a verified hospital of the plan's hub and procedure from its candidate set, at least one unless the
// option is LOGISTICS_ONLY (400); C2 and one C3 per hospital at the current text versions, and C7 for a CAREGIVER (403
// CONSENT_REQUIRED); one journey per plan (409 JOURNEY_EXISTS; the same key replays its 201). Effect: the journeys row
// (PLANNING, linked to the itinerary, version and option; DM-22), the consent records, the audit row
// JOURNEY_REQUESTED, the key, in one store transaction. The plan becomes read-only (JOURNEY_REQUESTED). No new version.
// Nothing is booked, charged or sent to a hospital (G-9), and no money figure is written or returned (C-12).

const HOSPITAL_ID = /^hosp_[A-Za-z0-9_]+$/;
const OPTION_ID = /^opt_[A-Z]$/;
const isObj = (x: unknown): x is Record<string, unknown> => x !== null && typeof x === 'object' && !Array.isArray(x);

type JourneyBody = { base: number; hospital_ids: string[]; role: 'SELF' | 'CAREGIVER'; consents: { c2_text_version: string | null; c3: { hospital_id: string; text_version: string }[]; c7_text_version: string | null } };

function checkJourneyBody(body: Record<string, unknown>): JourneyBody {
  const fields = unknownFields(body, ['base_version', 'hospital_ids', 'role', 'consents']);
  const base = versionField(body, 'base_version', fields);
  const ids = body['hospital_ids'];
  if (ids === undefined) fields.push({ path: '/hospital_ids', reason: 'REQUIRED' });
  else if (!Array.isArray(ids)) fields.push({ path: '/hospital_ids', reason: 'TYPE' });
  else {
    if (ids.length > 3) fields.push({ path: '/hospital_ids', reason: 'RANGE' });
    ids.forEach((id, i) => {
      if (typeof id !== 'string' || !HOSPITAL_ID.test(id)) fields.push({ path: `/hospital_ids/${i}`, reason: 'PATTERN' });
      else if (ids.indexOf(id) !== i) fields.push({ path: `/hospital_ids/${i}`, reason: 'CONSTRAINT' });
    });
  }
  const role = body['role'];
  if (role === undefined) fields.push({ path: '/role', reason: 'REQUIRED' });
  else if (role !== 'SELF' && role !== 'CAREGIVER') fields.push({ path: '/role', reason: 'ENUM' });
  const c = body['consents'];
  if (c === undefined) fields.push({ path: '/consents', reason: 'REQUIRED' });
  else if (!isObj(c)) fields.push({ path: '/consents', reason: 'TYPE' });
  else {
    fields.push(...unknownFields(c, ['c2_text_version', 'c3', 'c7_text_version'], '/consents'));
    for (const k of ['c2_text_version', 'c7_text_version'] as const) {
      const v = c[k];
      if (v === undefined) fields.push({ path: `/consents/${k}`, reason: 'REQUIRED' });
      else if (v !== null && (typeof v !== 'string' || v.length < 1 || v.length > 64)) fields.push({ path: `/consents/${k}`, reason: 'TYPE' });
    }
    const c3 = c['c3'];
    if (c3 === undefined) fields.push({ path: '/consents/c3', reason: 'REQUIRED' });
    else if (!Array.isArray(c3) || c3.length > 3) fields.push({ path: '/consents/c3', reason: Array.isArray(c3) ? 'RANGE' : 'TYPE' });
    else c3.forEach((x, i) => {
      if (!isObj(x)) return fields.push({ path: `/consents/c3/${i}`, reason: 'TYPE' });
      fields.push(...unknownFields(x, ['hospital_id', 'text_version'], `/consents/c3/${i}`));
      if (typeof x['hospital_id'] !== 'string' || !HOSPITAL_ID.test(x['hospital_id'])) fields.push({ path: `/consents/c3/${i}/hospital_id`, reason: 'PATTERN' });
      if (typeof x['text_version'] !== 'string' || x['text_version'].length < 1 || x['text_version'].length > 64) fields.push({ path: `/consents/c3/${i}/text_version`, reason: 'TYPE' });
      return undefined;
    });
  }
  if (fields.length > 0) throw new ApiError('VALIDATION_FAILED', { fields });
  return { base, hospital_ids: ids as string[], role: role as JourneyBody['role'], consents: c as JourneyBody['consents'] };
}

/** P12. */
export async function requestJourney(hc: HandlerContext, request: Request, url: URL, route: { plan: string; option: string }, scope: string | null, ctx: ResponseContext): Promise<Response> {
  const key = hc.writeChecks(request);
  const body = parseObject(await readBody(request));
  const p = checkJourneyBody(body);
  const session = await hc.ownedSession(route.plan, scope);
  const { user } = hc.caller();
  if (user === null || session.user_id !== user) throw new ApiError('UNAUTHENTICATED'); // §2.4: sign up and claim first
  const keyRoute = `POST ${url.pathname}`;
  const requestHash = sha256Text(canonicalJson(body));
  const existing = await hc.deps.store.getIdempotencyKey(scope as string, keyRoute, key, hc.nowIso());
  if (existing !== null) return replay(existing, requestHash, ctx);

  const { itinerary, current, sessionView } = await hc.viewOf(session);
  if (sessionView.journey_id !== null) throw new ApiError('JOURNEY_EXISTS');
  if (current === null || current.n !== p.base) throw new ApiError('VERSION_CONFLICT', current === null ? {} : { current_version: current.n });
  if (current.plan.outcome !== 'PLAN' && current.plan.outcome !== 'LOGISTICS_ONLY') throw new ApiError('PLAN_READ_ONLY', { reason: 'NOT_EDITABLE_OUTCOME' });
  const active = await hc.deps.store.activeRun(session.id);
  if (active !== null) throw new ApiError('RUN_IN_PROGRESS', { run_id: active.id });
  const option = OPTION_ID.test(route.option) ? current.plan.options.find((o) => o.option_id === route.option) : undefined;
  if (option === undefined || itinerary === null) throw new ApiError('OPTION_NOT_FOUND');
  // Each hospital: verified, of the plan's hub and procedure, from the plan's own candidate set.
  const cs = current.working_set?.candidateSet;
  const hub = current.working_set?.optionSets.hub ?? null;
  const procedure = current.plan.inputs_snapshot.procedure.code;
  const verified = new Set((cs?.hospitals ?? []).filter((h) => h.verification_status === 'VERIFIED' && h.hub_code === hub && h.procedure_codes.includes(procedure)).map((h) => h.id));
  const wrong = p.hospital_ids.flatMap((id, i) => (verified.has(id) ? [] : [{ path: `/hospital_ids/${i}`, reason: 'CONSTRAINT' as const }]));
  if (wrong.length > 0) throw new ApiError('VALIDATION_FAILED', { fields: wrong });
  if (p.hospital_ids.length === 0 && option.label_code !== 'LOGISTICS_ONLY') throw new ApiError('VALIDATION_FAILED', { fields: [{ path: '/hospital_ids', reason: 'RANGE' }] });
  // Consents at the current text versions (Module A C2, C3 per hospital, C7 for a caregiver; AC-A2).
  const versions = hc.config.consent_text_versions;
  const consentError = (type: string, given: string | null | undefined, current: string | null) => (given == null ? new ApiError('CONSENT_REQUIRED', { consent: { type, reason: 'MISSING' } }) : current === null || given !== current ? new ApiError('CONSENT_REQUIRED', { consent: { type, reason: 'OUTDATED' } }) : null);
  const c2 = consentError('C2', p.consents.c2_text_version, versions.c2);
  if (c2 !== null) throw c2;
  for (const id of p.hospital_ids) {
    const given = p.consents.c3.filter((x) => x.hospital_id === id);
    const e = consentError('C3', given.length === 1 ? given[0]?.text_version : null, versions.c3);
    if (e !== null) throw e;
  }
  if (p.consents.c3.some((x) => !p.hospital_ids.includes(x.hospital_id))) throw new ApiError('VALIDATION_FAILED', { fields: [{ path: '/consents/c3', reason: 'CONSTRAINT' }] });
  if (p.role === 'CAREGIVER') {
    const c7 = consentError('C7', p.consents.c7_text_version, versions.c7);
    if (c7 !== null) throw c7;
  }

  const nowMs = hc.deps.now();
  const at = isoAt(nowMs);
  const journeyId = hc.newId('jrn');
  const consent = (type: 'C2' | 'C3' | 'C7', version: string, extra: Record<string, unknown>) => ({ id: hc.newId('cns'), subject_user_id: user, plan_session_id: session.id, type, text_version_hash: sha256Text(version), scope: { journey_id: journeyId, ...extra }, granted_at: at, withdrawn_at: null, recorded_at: at });
  const consents = [
    consent('C2', p.consents.c2_text_version as string, {}),
    ...p.hospital_ids.map((id) => consent('C3', versions.c3 as string, { hospital_id: id })),
    ...(p.role === 'CAREGIVER' ? [consent('C7', versions.c7 as string, {})] : []),
  ];
  const response = { journey_id: journeyId, state: 'PLANNING', plan_id: session.id, version: current.n, option_id: option.option_id };
  const result = await hc.deps.store.createJourney({
    journey: { id: journeyId, user_id: user, plan_session_id: session.id, itinerary_id: itinerary.id, plan_version_n: current.n, option_id: option.option_id, state: 'PLANNING', hospital_ids: [...p.hospital_ids], role: p.role, created_at: at },
    consents,
    audit: { id: hc.newId('aud'), action: 'JOURNEY_REQUESTED', plan_session_id: session.id, journey_id: journeyId, user_id: user, at },
    idempotency: { scope_hash: scope as string, route: keyRoute, key, request_hash: requestHash, response_status: 201, response_ref: response, run_id: null, created_at: at, expires_at: isoAt(nowMs + KEY_TTL_MS) },
  });
  if (!result.created) {
    if ('existing' in result) return replay(result.existing, requestHash, ctx);
    if ('journey_exists' in result) throw new ApiError('JOURNEY_EXISTS');
    throw new ApiError('VERSION_CONFLICT', result.current_version === null ? {} : { current_version: result.current_version });
  }
  return jsonResponse(201, response, ctx);
}

// ---------------------------------------------------------------------------------------------------------- P14
//
//   POST /api/v1/plans/{plan_id}/claim   {}  →  PlanView
//
// API §4 P14, §2.4: an account session (401) and the device cookie that made the plan (404 otherwise: it proves
// possession); a plan someone else claimed is 409 ALREADY_CLAIMED, one this user claimed is 200 (idempotent). Effect,
// in one store transaction: user_id and claimed_at set, expires_at null; the C8 record linked to the user (a new row);
// the audit row PLAN_CLAIMED; no new version and no write to the append-only plan_messages (B-8: message expiry follows
// the session). From then on only the account opens the plan, never the cookie.

/** P14. */
export async function claimPlan(hc: HandlerContext, request: Request, url: URL, route: { plan: string }, scope: string | null, ctx: ResponseContext): Promise<Response> {
  const key = hc.writeChecks(request);
  const body = parseObject(await readBody(request), {});
  const extra = unknownFields(body, []);
  if (extra.length > 0) throw new ApiError('VALIDATION_FAILED', { fields: extra });
  const { device, user } = hc.caller();
  if (user === null) throw new ApiError('UNAUTHENTICATED');
  if (!/^pln_[A-Za-z0-9_]+$/.test(route.plan)) throw new ApiError('PLAN_NOT_FOUND');
  const s = await hc.deps.store.getSession(route.plan);
  // Possession: the cookie that made the plan (a plan claimed by this user also opens with the account alone).
  const madeHere = s !== null && device !== null && s.anon_device_hash !== null && sameHash(s.anon_device_hash, device);
  if (s === null || !(madeHere || s.user_id === user)) throw new ApiError('PLAN_NOT_FOUND');
  if (s.user_id !== null && s.user_id !== user) throw new ApiError('ALREADY_CLAIMED');
  if (s.expires_at !== null && hc.nowIso() >= s.expires_at) throw new ApiError('PLAN_EXPIRED');
  const keyRoute = `POST ${url.pathname}`;
  const requestHash = sha256Text(canonicalJson(body));
  const existing = await hc.deps.store.getIdempotencyKey(scope as string, keyRoute, key, hc.nowIso());
  if (existing !== null) return replay(existing, requestHash, ctx);

  const nowMs = hc.deps.now();
  const at = isoAt(nowMs);
  const claimed = s.user_id === user ? s : { ...s, user_id: user, claimed_at: at, expires_at: null, last_activity_at: at };
  const { current, sessionView } = await hc.viewOf(claimed);
  const response = planView(sessionView, current) as unknown as Record<string, unknown>;
  const c8 = (await hc.deps.store.listConsents(s.id)).find((c) => c.type === 'C8' && c.withdrawn_at === null && c.subject_user_id === null);
  const result = await hc.deps.store.claimSession({
    planSessionId: s.id,
    userId: user,
    at,
    consent: s.user_id === user || c8 === undefined ? null : { id: hc.newId('cns'), subject_user_id: user, plan_session_id: s.id, type: 'C8', text_version_hash: c8.text_version_hash, scope: { links: c8.id }, granted_at: c8.granted_at, withdrawn_at: null, recorded_at: at },
    audit: { id: hc.newId('aud'), action: 'PLAN_CLAIMED', plan_session_id: s.id, journey_id: null, user_id: user, at },
    idempotency: { scope_hash: scope as string, route: keyRoute, key, request_hash: requestHash, response_status: 200, response_ref: response, run_id: null, created_at: at, expires_at: isoAt(nowMs + KEY_TTL_MS) },
  });
  if (!result.created) {
    if ('existing' in result) return replay(result.existing, requestHash, ctx);
    throw new ApiError('ALREADY_CLAIMED');
  }
  return jsonResponse(200, response, ctx);
}
