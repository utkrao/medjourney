// The plan's lifecycle routes (WP-16 part 2, T-042c; API contract v1.2 §2.4, §2.12, §4 P13).
//
//   DELETE /api/v1/plans/{plan_id}   (no body, or {})   →  204                                         P13 delete (C8 withdrawal)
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
import { ApiError, canonicalJson, isoAt, jsonResponse, noContent, optionalJsonBody, sha256Text, unknownFields, type ResponseContext } from './http.ts';
import type { IdempotencyRecord } from './store.ts';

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
  return noContent(ctx);
}
