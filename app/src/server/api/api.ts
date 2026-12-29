// The planner API (WP-16; API contract v1.2 §1–§5, §9; C-32, C-34; briefs T-038, T-042a).
//
//   POST /api/v1/plans                                  P1  create plan (stream, COMPOSE)
//   GET  /api/v1/plans/{plan_id}                        P2  current version (PlanView)
//   GET  /api/v1/plans/{plan_id}/versions/{n}           P3  version n (PlanView)
//   GET  /api/v1/plans/{plan_id}/versions               P4  version list (PlanVersionList)
//   POST /api/v1/plans/{plan_id}/messages               P5  chat turn (stream, CHAT)          chat.ts (part 2)
//   GET  /api/v1/plans/{plan_id}/messages               P6  chat history (PlanMessageList)    chat.ts (part 2)
//   POST /api/v1/plans/{plan_id}/items/{item_id}/regenerate P7 regenerate (stream, REGENERATE) regenerate.ts
//   PUT  /api/v1/plans/{plan_id}/items/{item_id}/lock   P8  lock or unlock (PlanView)         edits.ts (part 2)
//   GET  /api/v1/plans/{plan_id}/runs/{run_id}/events   P15 resume a run's events (stream)
//   POST /api/v1/plans/{plan_id}/runs/{run_id}/cancel   P16 cancel a run (202)
//
// Framework-neutral: `handle(Request) → Response` on the Node 26 Web globals, SSE over ReadableStream (C-34). The
// node:http adapter (node-adapter.ts) is for local runs; tests call `handle` directly and bind no port.
// Every route not built yet (P7, P9–P14: T-042a/T-042b) and every unknown path answers 404 PLAN_NOT_FOUND. No handler lets a raw
// exception out: anything unexpected is 500 INTERNAL_ERROR (or a stream `error`) with an alert of codes and IDs.

import { AsyncLocalStorage } from 'node:async_hooks';
import { deepFreeze } from '../../core/freeze.ts';
import type { PlanRequest } from '../../core/contracts/types/plan-request.ts';
import { compareIsoDates } from '../../core/dates/dates.ts';
import { ulid } from '../../core/ids/ids.ts';
import { canRender } from '../../core/render/render.ts';
import { faultTrace, PipelineCancelledError, runPlanPipeline, type PipelineControl, type PipelineDeps, type PipelineExtras, type PipelineResult, type Retrieval, type TraceSoFar } from '../planner/pipeline.ts';
import { ApiStartupError, assertStartable, type ApiConfig } from './config.ts';
import { deviceCookie, deviceHash, newDeviceToken, readDeviceToken, sameHash } from './device.ts';
import { cancelledData, createProgressTracker, optionData, planNoticeData, versionCreatedData, warningData } from './events.ts';
import { ApiError, baseHeaders, canonicalJson, errorResponse, fieldsOf, isJson, isoAt, jsonResponse, optionalJsonBody, parseObject, readBody, sha256Text, ULID_PATTERN, unknownFields, UUID_V4_PATTERN, type FieldError, type ResponseContext } from './http.ts';
import type { FlagStore, RateCounter } from './limits.ts';
import { createRunRegistry, timeoutsOf, type RunHandle, type RunRegistry, type Timers } from './runs.ts';
import type { IdempotencyRecord, PlanSessionRecord, PlanStore, RunRecord, VersionRecord } from './store.ts';
import { composeTraceRow } from './traces.ts';
import type { PlanDiff, PlanEvent } from './types.ts';
import { planDiff } from './diff.ts';
import { planSessionView, planView, versionListItem } from './views.ts';
import type { HandlerContext } from './context.ts';
import { editItem, lockItem, undo } from './edits.ts';
import { regenerateItem } from './regenerate.ts';
import { chatHistoryList, chatTurn } from './chat.ts';
import { requestChanges } from './request-changes.ts';
import { claimPlan, deletePlan, requestJourney } from './lifecycle.ts';
import { createEnquiry, createLogTransport, type EnquiryTransport } from './enquiries.ts';
import { closeStuckRun } from './supervise.ts';

/** The ID prefixes the API mints (Data Model §1: a ULID after the prefix). `ver` and `cns` name version and consent rows. */
export type IdPrefix = 'pln' | 'iti' | 'trc' | 'os' | 'run' | 'ver' | 'cns' | 'pmsg' | 'aud' | 'jrn' | 'enq';

/** An alert to the console (API §2.6): codes and IDs only, never a request body, model text or a stack. */
/** T-057: RUN_STALLED, a run the watchdog ended (hung outside a model call, review U-1). */
export type ApiAlert = { code: 'PROJECTION_ERROR' | 'PIPELINE_ERROR' | 'STORE_ERROR' | 'HANDLER_ERROR' | 'FLAG_STORE_ERROR' | 'NOTIFY_ERROR' | 'RECORD_TEXT' | 'RUN_STALLED'; error: string; request_id: string | null; plan_id: string | null; run_id: string | null };

export type PlannerApiDeps = {
  /** The WP-08 pipeline's I/O: the validator, the model (the replay transport, WP-10) and retrieval. */
  pipeline: Pick<PipelineDeps, 'validator' | 'llm' | 'retrieval'>;
  store: PlanStore;
  flags: FlagStore;
  rates: RateCounter;
  /** Epoch milliseconds. */
  now: () => number;
  /** Mints an ID with a prefix; default: the prefix and a ULID. */
  newId?: (prefix: IdPrefix) => string;
  /** Random bytes (device tokens, ULIDs). */
  random: (n: number) => Uint8Array;
  /** The device-hash key, at least 32 bytes (a secret: from the vault in production; never in a file). */
  deviceKey: Uint8Array;
  /** Verifies a bot-check token (provider not chosen yet, API §12). */
  botCheck: (token: string) => boolean | Promise<boolean>;
  alert: (alert: ApiAlert) => void;
  /** Heartbeat intervals and (T-053) the run budget's timer; default Node's, unref'd. Tests pass manual ones. */
  timers?: Timers;
  /**
   * The account session (WP-20: the auth provider is not chosen yet, API §12). Returns the signed-in user's ID
   * (`usr_…`) or null. Absent: no accounts, every caller is anonymous, and P12 and P14 answer 401.
   */
  accounts?: { userOf(request: Request): Promise<string | null> };
  /** Where a new enquiry is announced (P17). Default: the local log transport; there is no outbound email (C-44). */
  enquiries?: EnquiryTransport;
  /**
   * The run registry (default: one in this process, built from the configuration: buffer TTL, heartbeat). WP-14 may
   * pass one over the job store (DM-20); a test passes its own to reach a run's handle (T-053). Either way the API hands
   * every run its limits (budget, grace) from its own frozen configuration (review U-3, T-057): a registry can't drop them.
   */
  runs?: RunRegistry;
};

export type PlannerApi = {
  handle(request: Request): Promise<Response>;
  /** Settles when every run started so far has finished its background work (tests). */
  idle(): Promise<void>;
};

const BASE = '/api/v1/plans';
const PLAN_ID = /^pln_[A-Za-z0-9_]+$/;
const RUN_ID = /^run_[A-Za-z0-9_]+$/;
const DAY_MS = 86_400_000;
const DEVICE_COOKIE_DAYS = 30; // API §2.4
const KEY_TTL_MS = DAY_MS; // §2.5: idempotency keys kept 24 h
const VERSIONS_PAGE = 50; // §3

type Route =
  | { id: 'P1' }
  | { id: 'P2'; plan: string }
  | { id: 'P3'; plan: string; n: string }
  | { id: 'P4'; plan: string }
  | { id: 'P5'; plan: string }
  | { id: 'P6'; plan: string }
  | { id: 'P7'; plan: string; item: string }
  | { id: 'P9'; plan: string }
  | { id: 'P10'; plan: string }
  | { id: 'P12'; plan: string; option: string }
  | { id: 'P13'; plan: string }
  | { id: 'P14'; plan: string }
  | { id: 'P17'; plan: string }
  | { id: 'P11'; plan: string }
  | { id: 'P8'; plan: string; item: string }
  | { id: 'P15'; plan: string; run: string }
  | { id: 'P16'; plan: string; run: string };

function match(method: string, path: string): Route | null {
  if (path === BASE) return method === 'POST' ? { id: 'P1' } : null;
  if (!path.startsWith(`${BASE}/`)) return null;
  const parts = path.slice(BASE.length + 1).split('/');
  const [plan, a, b, c] = parts;
  if (plan === undefined || plan === '') return null;
  if (parts.length === 1) return method === 'GET' ? { id: 'P2', plan } : method === 'DELETE' ? { id: 'P13', plan } : null;
  if (parts.length === 2 && a === 'versions') return method === 'GET' ? { id: 'P4', plan } : null;
  if (parts.length === 2 && a === 'edits') return method === 'POST' ? { id: 'P9', plan } : null;
  if (parts.length === 2 && a === 'undo') return method === 'POST' ? { id: 'P11', plan } : null;
  if (parts.length === 2 && a === 'request-changes') return method === 'POST' ? { id: 'P10', plan } : null;
  if (parts.length === 2 && a === 'claim') return method === 'POST' ? { id: 'P14', plan } : null;
  if (parts.length === 2 && a === 'enquiries') return method === 'POST' ? { id: 'P17', plan } : null;
  if (parts.length === 4 && a === 'options' && b !== undefined && c === 'request-journey') return method === 'POST' ? { id: 'P12', plan, option: b } : null;
  if (parts.length === 2 && a === 'messages') return method === 'POST' ? { id: 'P5', plan } : method === 'GET' ? { id: 'P6', plan } : null;
  if (parts.length === 4 && a === 'items' && b !== undefined && c === 'lock') return method === 'PUT' ? { id: 'P8', plan, item: b } : null;
  if (parts.length === 4 && a === 'items' && b !== undefined && c === 'regenerate') return method === 'POST' ? { id: 'P7', plan, item: b } : null;
  if (parts.length === 3 && a === 'versions' && b !== undefined) return method === 'GET' ? { id: 'P3', plan, n: b } : null;
  if (parts.length === 4 && a === 'runs' && b !== undefined && c === 'events') return method === 'GET' ? { id: 'P15', plan, run: b } : null;
  if (parts.length === 4 && a === 'runs' && b !== undefined && c === 'cancel') return method === 'POST' ? { id: 'P16', plan, run: b } : null;
  return null;
}

/** The P1 body members (API §4 P1); the body is closed. */
const P1_MEMBERS = ['request', 'consent', 'bot_check_token'] as const;

/** Creates the planner API. Throws ApiStartupError when it must not start (H-3 and the other config.ts rules). */
export function createPlannerApi(input: PlannerApiDeps, given: ApiConfig): PlannerApi {
  // Review K-7: a deep-frozen copy, so the start-up checks (H-3, J-3, K-2, C-20) hold for the server's whole life: a
  // later change to the caller's object (or a handler's mistake) can't reach emergency_number or explanation_shown.
  const config: ApiConfig = deepFreeze(structuredClone(given));
  assertStartable(config);
  const deps: PlannerApiDeps & { enquiries: EnquiryTransport } = { ...input, enquiries: input.enquiries ?? createLogTransport() };
  if (deps.deviceKey.length < 32) throw new ApiStartupError("the planner API can't start: the device-hash key must be at least 32 bytes");
  const newId = deps.newId ?? ((prefix: IdPrefix) => `${prefix}_${ulid(deps.now(), deps.random)}`);
  // T-053, T-057 (review U-3): every run gets its limits from the frozen configuration (planner.run.budget_s and
  // planner.run.grace_s), whichever registry holds it, so an injected registry can't silently turn the budget off.
  const registry = deps.runs ?? createRunRegistry({ now: deps.now, bufferTtlS: config.run_buffer_ttl_s, heartbeatS: config.sse_heartbeat_s, timers: deps.timers });
  const limits = Object.freeze({ budgetS: config.run_budget_s, graceS: config.run_grace_s });
  const runs: RunRegistry = { start: (r) => registry.start({ ...r, limits }), get: (id) => registry.get(id), forgetPlan: (id) => registry.forgetPlan(id) };
  const pending = new Set<Promise<void>>();
  /** P1 requests between their key lookup and their claim, by device, route and key (review J-5). */
  const inflight = new Map<string, Promise<void>>();
  let generations = 0;
  /** The caller of the request being handled (API §2.4): its device hash and its account, if signed in. */
  const access = new AsyncLocalStorage<{ device: string | null; user: string | null }>();
  const nowIso = () => isoAt(deps.now());
  const alert = (a: Omit<ApiAlert, 'error'> & { error: unknown }) => {
    try {
      deps.alert({ ...a, error: a.error instanceof Error ? a.error.name : 'Error' });
    } catch {
      // an alert sink must never break a request
    }
  };

  /**
   * FLAG-1, read before every model call (API §2.10). Review K-8 (decided in C-40; API v1.2 §2.10): a flag store that
   * can't be read counts as ON, so the run takes its kill-switch path (the coordinator hand-off keeps the answers) and
   * never ends in an error. The failed read is alerted with codes and IDs only. Review U-1 (1) (T-057): the read is
   * bounded: no answer within `planner.kill_switch.read_timeout_s` counts as unreadable too (on, FLAG_STORE_ERROR).
   * Review V-7 (T-058; F-46 (2), API v1.2.5 §2.10): an answer that is not a boolean (`"true"`, `1`, `null`, an object)
   * counts as unreadable too: on, FLAG_STORE_ERROR. Only `true` (on) and `false` (off) are flag values.
   */
  const timeouts = timeoutsOf(deps.timers);
  const TIMED_OUT: unique symbol = Symbol('flag read timed out');
  async function killSwitchOn(where: { request_id: string; plan_id: string; run_id: string }): Promise<boolean> {
    let timer: unknown = null;
    const late = new Promise<typeof TIMED_OUT>((resolve) => {
      timer = timeouts.setTimeout(() => resolve(TIMED_OUT), config.kill_switch_read_timeout_s * 1000);
    });
    const read: Promise<unknown> = Promise.resolve().then(() => deps.flags.killSwitch());
    try {
      const first = await Promise.race([read, late]);
      if (first === TIMED_OUT) {
        read.catch(() => undefined); // a read that fails after the bound changes nothing
        alert({ code: 'FLAG_STORE_ERROR', error: new FlagReadTimeout(), ...where });
        return true;
      }
      if (typeof first !== 'boolean') {
        alert({ code: 'FLAG_STORE_ERROR', error: new FlagValueInvalid(), ...where });
        return true;
      }
      return first;
    } catch (e) {
      alert({ code: 'FLAG_STORE_ERROR', error: e, ...where });
      return true;
    } finally {
      timeouts.clearTimeout(timer);
    }
  }

  // ---------------------------------------------------------------- access (API §2.4)

  /**
   * The caller's own plan, or 404 (a plan's existence is never revealed); 410 once expired (API §2.4). An anonymous plan
   * opens with the device cookie that made it; a claimed plan (P14) only with its owner's account session, never with
   * the cookie. `scope` is the caller's key scope (the device hash, or the user for a signed-in caller).
   */
  async function ownedSession(planId: string, scope: string | null): Promise<PlanSessionRecord> {
    if (!PLAN_ID.test(planId)) throw new ApiError('PLAN_NOT_FOUND');
    const who = access.getStore() ?? { device: scope, user: null };
    const s = await deps.store.getSession(planId);
    if (s === null) throw new ApiError('PLAN_NOT_FOUND');
    const mine = s.user_id !== null ? who.user !== null && who.user === s.user_id : who.device !== null && s.anon_device_hash !== null && sameHash(s.anon_device_hash, who.device);
    if (!mine) throw new ApiError('PLAN_NOT_FOUND');
    if (s.expires_at !== null && nowIso() >= s.expires_at) throw new ApiError('PLAN_EXPIRED');
    return s;
  }

  /** The run of this plan, or 404 RUN_NOT_FOUND. */
  async function ownedRun(session: PlanSessionRecord, runId: string): Promise<RunRecord> {
    if (!RUN_ID.test(runId)) throw new ApiError('RUN_NOT_FOUND');
    const r = await deps.store.getRun(runId);
    if (r === null || r.plan_session_id !== session.id) throw new ApiError('RUN_NOT_FOUND');
    return r;
  }

  // ---------------------------------------------------------------- writes (API §2.1, §2.4, §2.5)

  /**
   * Origin allow-list (403), JSON content type (415) and a ULID or UUIDv4 Idempotency-Key (400), before the body is read.
   * `bodyOptional` (P13, P16; review K-9): a request with no Content-Type may come without a body (optionalJsonBody).
   */
  function writeChecks(request: Request, opts: { bodyOptional?: boolean } = {}): string {
    const origin = request.headers.get('origin');
    if (origin === null || !config.allowed_origins.includes(origin)) throw new ApiError('ORIGIN_NOT_ALLOWED');
    if (!isJson(request) && !(opts.bodyOptional === true && request.headers.get('content-type') === null)) throw new ApiError('UNSUPPORTED_MEDIA_TYPE');
    const key = request.headers.get('idempotency-key');
    if (key === null || !(ULID_PATTERN.test(key) || UUID_V4_PATTERN.test(key))) throw new ApiError('IDEMPOTENCY_KEY_REQUIRED');
    return key;
  }

  function sseResponse(body: ReadableStream<Uint8Array>, ctx: ResponseContext, planId: string, runId: string): Response {
    const h = baseHeaders(ctx, 'text/event-stream; charset=utf-8');
    h.set('X-Accel-Buffering', 'no');
    h.set('MJ-Plan-Id', planId);
    h.set('MJ-Run-Id', runId);
    return new Response(body, { status: 200, headers: h });
  }

  /** A stream of one event (a terminal event rebuilt once the run's buffer is gone, API §2.5). */
  function oneEvent(event: PlanEvent): ReadableStream<Uint8Array> {
    return new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(`id: ${event.seq}\nevent: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`));
        controller.close();
      },
    });
  }

  /**
   * §2.5: the same key and body on a stream route re-attach to the same run, from seq 1 (as P15); once the buffer is
   * gone, the run's terminal event is rebuilt from what is stored.
   */
  async function reattach(key: IdempotencyRecord, ctx: ResponseContext): Promise<Response> {
    const runId = key.run_id as string;
    const live = runs.get(runId);
    if (live !== null) return sseResponse(live.subscribe(0), ctx, live.plan_id, runId);
    const r = await deps.store.getRun(runId);
    if (r === null) throw new ApiError('RUN_NOT_FOUND');
    const envelope = { schema_version: 'PlanEvent.v1' as const, plan_id: r.plan_session_id, run_id: r.id, run_kind: r.kind, seq: Math.max(1, r.last_seq), at: r.ended_at ?? nowIso() };
    const itinerary = await deps.store.getItinerary(r.plan_session_id);
    const v = itinerary === null ? null : await deps.store.getVersion(itinerary.id, 1);
    const tr = v?.ai_trace_id ? await deps.store.getTrace(v.ai_trace_id) : null;
    let event: PlanEvent;
    if (r.state === 'DONE' && v !== null) event = { ...envelope, type: 'done', data: versionCreatedData(v.plan, (tr?.attempts ?? 0) > 0) };
    else if (r.state === 'CANCELLED') event = { ...envelope, type: 'done', data: cancelledData((await deps.store.listTraces(r.plan_session_id)).some((t) => t.run_id === r.id)) };
    else event = { ...envelope, type: 'error', data: { code: 'INTERNAL_ERROR', retryable: true, retry_after_s: null } };
    return sseResponse(oneEvent(event), ctx, r.plan_session_id, r.id);
  }

  // ---------------------------------------------------------------- P1

  /** P1 body checks (§4 P1): closed envelope, PlanRequest.v1, the normaliser rule; paths only, never values. */
  function checkP1Body(body: Record<string, unknown>): PlanRequest {
    const fields: FieldError[] = unknownFields(body, P1_MEMBERS);
    if (body['request'] === undefined) fields.push({ path: '/request', reason: 'REQUIRED' });
    else fields.push(...fieldsOf(deps.pipeline.validator.checker.check('PlanRequest.v1.json', body['request']), '/request'));
    const consent = body['consent'];
    if (consent !== undefined) {
      if (consent === null || typeof consent !== 'object' || Array.isArray(consent)) fields.push({ path: '/consent', reason: 'TYPE' });
      else {
        fields.push(...unknownFields(consent as Record<string, unknown>, ['c8_text_version'], '/consent'));
        const v = (consent as Record<string, unknown>)['c8_text_version'];
        if (v === undefined) fields.push({ path: '/consent/c8_text_version', reason: 'REQUIRED' });
        else if (typeof v !== 'string') fields.push({ path: '/consent/c8_text_version', reason: 'TYPE' });
        else if (v.length < 1 || v.length > 64) fields.push({ path: '/consent/c8_text_version', reason: 'RANGE' });
      }
    }
    const token = body['bot_check_token'];
    if (token !== undefined && typeof token !== 'string') fields.push({ path: '/bot_check_token', reason: 'TYPE' });
    else if (typeof token === 'string' && (token.length < 1 || token.length > 2048)) fields.push({ path: '/bot_check_token', reason: 'RANGE' });
    if (fields.length > 0) throw new ApiError('VALIDATION_FAILED', { fields });
    const request = body['request'] as PlanRequest;
    // The normaliser rule the contract names (§2.6): a window can't end before it starts.
    if (request.timing.from !== undefined && request.timing.to !== undefined && compareIsoDates(request.timing.to, request.timing.from) < 0) {
      throw new ApiError('VALIDATION_FAILED', { fields: [{ path: '/request/timing/to', reason: 'RANGE' }] });
    }
    return request;
  }

  async function createPlan(request: Request, ctx: ResponseContext): Promise<Response> {
    const key = writeChecks(request);
    const body = parseObject(await readBody(request));
    const planRequest = checkP1Body(body);
    const route = `POST ${BASE}`;
    const requestHash = sha256Text(canonicalJson(body));
    const knownToken = readDeviceToken(request);
    const p = { request: planRequest, body, key, route, requestHash, knownToken };
    if (knownToken === null) return startPlan(p, ctx); // a new device has no key stored or in flight
    // Review J-5: a request with the same device and key as one still in flight waits for it, then finds its stored
    // key and re-attaches (one run, one daily plan). The entry is set before any await, so two can't both miss it.
    const flight = JSON.stringify([deviceHash(deps.deviceKey, knownToken), route, key]);
    for (let waiting = inflight.get(flight); waiting !== undefined; waiting = inflight.get(flight)) await waiting;
    let landed: () => void = () => {};
    inflight.set(flight, new Promise<void>((resolve) => { landed = resolve; }));
    try {
      // §2.5: the same key and body re-attach before any other check (a replay never counts against a limit).
      const existing = await deps.store.getIdempotencyKey(deviceHash(deps.deviceKey, knownToken), route, key, nowIso());
      if (existing !== null) {
        if (existing.request_hash !== requestHash) throw new ApiError('IDEMPOTENCY_KEY_REUSED');
        return await reattach(existing, ctx);
      }
      return await startPlan(p, ctx);
    } finally {
      inflight.delete(flight);
      landed();
    }
  }

  /** P1 after the key lookup: the §4 checks, the daily count, the slot, the session and the run. */
  async function startPlan(p: { request: PlanRequest; body: Record<string, unknown>; key: string; route: string; requestHash: string; knownToken: string | null }, ctx: ResponseContext): Promise<Response> {
    const { request: planRequest, body, key, route, requestHash, knownToken } = p;
    // §4 P1 checks, in the contract's order.
    if (!canRender(planRequest.language)) throw new ApiError('LANGUAGE_NOT_AVAILABLE', { fields: [{ path: '/request/language', reason: 'CONSTRAINT' }] });
    const consent = body['consent'] as { c8_text_version: string } | undefined;
    if (consent === undefined) throw new ApiError('CONSENT_REQUIRED', { consent: { type: 'C8', reason: 'MISSING' } });
    if (consent.c8_text_version !== config.c8_text_version) throw new ApiError('CONSENT_REQUIRED', { consent: { type: 'C8', reason: 'OUTDATED' } });
    const token = body['bot_check_token'];
    if (typeof token !== 'string' || !(await deps.botCheck(token))) throw new ApiError('BOT_CHECK_FAILED');
    const deviceToken = knownToken ?? newDeviceToken(deps.random);
    const device = deviceHash(deps.deviceKey, deviceToken);
    const nowMs = deps.now();
    const dailyKey = `plans:${device}`;
    const limited = (retry_after_s: number) => new ApiError('RATE_LIMITED', { limit: 'DAILY_PLANS', limit_value: config.anon_plans_per_device_per_day, retry_after_s });
    const used = await deps.rates.peek(dailyKey, DAY_MS, nowMs);
    if (used.count >= config.anon_plans_per_device_per_day) throw limited(used.retry_after_s);
    if (generations >= config.max_concurrent_generations) throw new ApiError('SERVICE_UNAVAILABLE', { retry_after_s: config.unavailable_retry_after_s });
    // Review J-1: the slot is taken in the same synchronous step as the check, before any await, so simultaneous
    // requests can't all pass the cap. Every exit that doesn't hand it to a run gives it back (finally below); a run
    // gives it back, once, when its pipeline settles. T-053 (J-1(b) closed, API v1.2.4): a cancel or the run budget
    // aborts a hung model call, so the pipeline settles at once and the slot comes back.
    const slot = takeSlot();
    // Review J-5: this request's daily plan is given back if no run of its own starts (a duplicate, a 5xx before the
    // stream opens) or if its run fails on our side (failRun). A user's cancel still counts.
    const refund = () => deps.rates.refund(dailyKey, nowMs, DAY_MS);
    let counted = false;
    let started = false;
    try {
      // Counted only now: a 503 never uses up one of the patient's plans for the day.
      const daily = await deps.rates.take(dailyKey, config.anon_plans_per_device_per_day, DAY_MS, nowMs);
      if (!daily.allowed) throw limited(daily.retry_after_s);
      counted = true;

      const at = isoAt(nowMs);
      const ids = { plan: newId('pln'), itinerary: newId('iti'), trace: newId('trc'), run: newId('run') };
      const claim = await deps.store.beginCompose({
        session: { id: ids.plan, user_id: null, anon_device_hash: device, language: planRequest.language, inputs: planRequest, consent_c8_at: at, chat_turns: 0, price_variant: config.pipeline.price_variant, created_at: at, expires_at: isoAt(nowMs + config.anon_session_days * DAY_MS), claimed_at: null, last_activity_at: at },
        itinerary: { id: ids.itinerary, plan_session_id: ids.plan, journey_id: null, origin: 'AI_PLANNER', current_version_n: null, created_at: at },
        consent: { id: newId('cns'), subject_user_id: null, plan_session_id: ids.plan, type: 'C8', text_version_hash: sha256Text(config.c8_text_version), scope: {}, granted_at: at, withdrawn_at: null, recorded_at: at },
        run: { id: ids.run, plan_session_id: ids.plan, kind: 'COMPOSE', state: 'RUNNING', started_at: at, ended_at: null, last_seq: 0, result: null },
        idempotency: { scope_hash: device, route, key, request_hash: requestHash, response_status: 200, response_ref: null, run_id: ids.run, created_at: at, expires_at: isoAt(nowMs + KEY_TTL_MS) },
      });
      if (!claim.created) {
        counted = false;
        await refund(); // another request made this run (a duplicate only the store saw)
        if (claim.existing.request_hash !== requestHash) throw new ApiError('IDEMPOTENCY_KEY_REUSED');
        return await reattach(claim.existing, ctx);
      }
      const run = runs.start({ plan_id: ids.plan, run_id: ids.run, kind: 'COMPOSE' });
      started = true; // from here the run owns the refund (failRun)
      const stream = run.subscribe(0); // subscribed before the run emits anything
      const work = composeRun({ run, request: planRequest, ids, startedMs: nowMs, requestId: ctx.requestId, slot, refund }).catch(async (e: unknown) => {
        alert({ code: 'HANDLER_ERROR', error: e, request_id: ctx.requestId, plan_id: ids.plan, run_id: ids.run });
        if (!run.ended()) {
          run.emit('error', { code: 'INTERNAL_ERROR', retryable: true, retry_after_s: null });
          await refund();
        }
      });
      pending.add(work);
      void work.finally(() => pending.delete(work));
      return sseResponse(stream, { ...ctx, setCookie: knownToken === null ? deviceCookie(deviceToken, DEVICE_COOKIE_DAYS) : null }, ids.plan, ids.run);
    } catch (e) {
      if (counted && !started) await refund(); // a 5xx (or any refusal) after the count: no plan was made
      throw e;
    } finally {
      slot.releaseUnlessHanded();
    }
  }

  /** One generation slot (§2.7 planner.max_concurrent_generations): taken at once; released once, by the request or by the run it is handed to. */
  function takeSlot(): { handOver(): () => void; releaseUnlessHanded(): void } {
    if (generations >= config.max_concurrent_generations) throw new ApiError('SERVICE_UNAVAILABLE', { retry_after_s: config.unavailable_retry_after_s });
    generations++;
    let held = true;
    let handed = false;
    const release = () => {
      if (held) {
        held = false;
        generations--;
      }
    };
    return {
      handOver() {
        handed = true;
        return release;
      },
      releaseUnlessHanded() {
        if (!handed) release();
      },
    };
  }

  /**
   * The COMPOSE run (§4 P1): the pipeline with progress, the kill switch before every model call and the cancel
   * checkpoints; then version 1, its trace and the run's end in one transaction; then the version's notices,
   * options and warnings; then `done`. A cancel (P16) ends the stream at once with `done` CANCELLED and stores no
   * version; the trace follows if a model call had started.
   * P10 recompose (T-042c) runs the same: with `parent` the version is parent + 1 with its PlanDiff (cause RECOMPOSE,
   * created_by AI), `extras` carries the locked items (PC-7), `retrieval` the candidate set P10 already read, and the
   * run's `done` is stored with it for a replay.
   */
  async function composeRun(p: { run: RunHandle; request: PlanRequest; ids: { plan: string; itinerary: string; trace: string; run: string }; startedMs: number; requestId: string; slot: ReturnType<typeof takeSlot>; refund: () => Promise<void>; parent?: VersionRecord | null; cause?: PlanDiff['cause']; extras?: PipelineExtras; retrieval?: Retrieval; storeTerminal?: boolean }): Promise<void> {
    const { run, ids } = p;
    const progress = createProgressTracker();
    let modelCalled = false;
    const control: PipelineControl = {
      onStage(stage, hub) {
        if (stage === 'composing') modelCalled = true; // the pipeline reports composing right before each model call
        const data = progress.next(stage, hub);
        if (data !== null && !run.ended()) run.emit('progress', data);
      },
      killSwitch: () => killSwitchOn({ request_id: p.requestId, plan_id: ids.plan, run_id: ids.run }),
      cancelled: () => run.cancelRequested(),
      // T-053 (C-39, review J-1(b)): every compose call takes the run's signal, so P16, P13 and the budget abort the call
      // itself and the pipeline settles at once (the slot is released below).
      callSignal: () => {
        run.markModelCall();
        return run.signal;
      },
      budgetSpent: () => run.budgetSpent(),
    };
    const pipelineDeps: PipelineDeps = {
      ...deps.pipeline,
      ...(p.retrieval === undefined ? {} : { retrieval: p.retrieval }),
      clock: nowIso,
      newId: (kind) => (kind === 'plan' ? ids.plan : kind === 'itinerary' ? ids.itinerary : kind === 'trace' ? ids.trace : newId('os')),
      control,
    };
    // The run owns the slot from here (runPlanPipeline never throws synchronously): released when the pipeline settles,
    // or at once when P16 or P13 stops the run (review U-1 (2), T-057); the release is idempotent: once either way.
    const releaseSlot = p.slot.handOver();
    // T-057 decision (b): a compose run's budget starts with the run, so a run slow before its first model call ends in
    // the coordinator hand-off (model_called false, as the kill switch's) at its next model-call checkpoint. A run hung
    // outside a model call past the budget and planner.run.grace_s is ended by the watchdog: error, slot back, daily plan
    // given back (review U-1 (3)).
    run.armBudget();
    run.onStuck((why) => closeStuckRun(hc, run, why, { requestId: p.requestId, releaseSlot, ...(why === 'STALL' ? { refund: p.refund } : {}) }));
    const settled: Promise<{ ok: true; result: PipelineResult } | { ok: false; error: unknown }> = runPlanPipeline(p.request, pipelineDeps, config.pipeline, p.extras ?? {})
      .then((result) => ({ ok: true as const, result }), (error: unknown) => ({ ok: false as const, error }))
      .finally(releaseSlot);
    const first = await Promise.race([settled, run.cancelled.then(() => 'cancel' as const)]);

    if (first === 'cancel' || (!first.ok && first.error instanceof PipelineCancelledError)) {
      releaseSlot(); // review U-1 (2): at once, even while the pipeline is hung outside a model call
      // A run the server closed (the watchdog, review U-1 (3)) has its terminal event and row already.
      if (run.closedBy() !== 'SERVER') {
        await deps.store.finishRun(ids.run, { state: 'CANCELLED', ended_at: nowIso(), last_seq: run.nextSeq(), result: 'CANCELLED' });
        run.emit('done', cancelledData(modelCalled));
      }
      const stalled = run.stopReason() === 'STALL';
      // P16: no version; a trace once the pipeline stops, if a model call had started.
      const writeTrace = async (): Promise<void> => {
        const end = await settled;
        const fault = !end.ok && !(end.error instanceof PipelineCancelledError) ? end.error : null;
        const sofar = end.ok ? end.result.trace : end.error instanceof PipelineCancelledError ? end.error.trace : faultTrace(end.error);
        if (fault !== null) alert({ code: 'PIPELINE_ERROR', error: fault, request_id: p.requestId, plan_id: ids.plan, run_id: ids.run });
        if (sofar !== null && sofar.attempts.length > 0) {
          const trace = 'outcome' in sofar ? sofar : { ...sofar, outcome: null, fallback_reason: null, composition: null };
          await deps.store.insertTrace(composeTraceRow({ id: ids.trace, plan_session_id: ids.plan, run_id: ids.run, request: p.request, plan: null, trace, cancelled: !stalled, fault: fault !== null ? errorName(fault) : stalled ? 'RunStalled' : null, latency_ms: deps.now() - p.startedMs, created_at: nowIso() }));
        }
      };
      // A stalled pipeline may never settle: its late trace is written if it does, without holding the run's work.
      if (stalled) {
        writeTrace().catch((e: unknown) => alert({ code: 'STORE_ERROR', error: e, request_id: p.requestId, plan_id: ids.plan, run_id: ids.run }));
        return;
      }
      await writeTrace();
      return;
    }
    if (!first.ok) {
      // §2.6: a code or data fault (RenderError, RequestScreenError, a plan that fails its schema …) is a stream error
      // with an alert; no version, notice or promise is stored or shown. Review J-2: if a model call was made, its
      // trace is still written (tokens, latency, the fault's name), because §2.12 wants one COMPOSE row per run.
      alert({ code: 'PIPELINE_ERROR', error: first.error, request_id: p.requestId, plan_id: ids.plan, run_id: ids.run });
      await writeFaultTrace(p, faultTrace(first.error), first.error);
      await failRun(run, p.refund);
      return;
    }

    const { plan, trace } = first.result;
    // P10 recompose: the version follows its parent, and the diff says what the new answers changed (API §6).
    const parent = p.parent ?? null;
    let diff: PlanDiff | null = null;
    if (parent !== null) {
      Object.assign(plan, { version: parent.n + 1, parent_version: parent.n });
      // A locked item the run kept (PC-7) keeps the user's mark too. Review N-6: a lock follows its hospital (PC-7
      // reading 1), whose option letter may change, so the parent item is found by hospital and item key.
      for (const o of plan.options) for (const it of o.items) {
        if (!it.locked) continue;
        const was = parent.plan.options.find((x) => x.hospital_id === o.hospital_id)?.items.find((x) => x.item_key === it.item_key && x.locked);
        if (was?.edited_by === 'USER' && was.provider_ref === it.provider_ref) it.edited_by = 'USER';
      }
      diff = planDiff({ parent: parent.plan, child: plan, cause: p.cause ?? { action: 'RECOMPOSE', via: 'UI' }, created_at: plan.created_at, undoable: true });
    }
    if (trace.fallback_reason === 'PROJECTION_ERROR') alert({ code: 'PROJECTION_ERROR', error: new ProjectionAlert(), request_id: p.requestId, plan_id: ids.plan, run_id: ids.run });
    // Review X-5: a record broke the record-text rule and was refused; the trace names it (kind, ID), the alert carries codes.
    if ((trace.records_refused?.length ?? 0) > 0) alert({ code: 'RECORD_TEXT', error: new RecordTextAlert(), request_id: p.requestId, plan_id: ids.plan, run_id: ids.run });
    // Every payload is built before anything is stored, so a payload that can't be built ends the run with nothing
    // stored, and once the version is stored its events always go out (§2.8: nothing shown is ever taken back).
    let events: { type: 'notice' | 'option' | 'warning'; data: PlanEvent['data'] }[];
    try {
      events = [
        ...planNoticeData(plan, config.pipeline.render).map((data) => ({ type: 'notice' as const, data })),
        ...plan.options.map((_, i) => ({ type: 'option' as const, data: optionData(plan, i) })),
        // §2.8: warnings only follow options.
        ...(plan.options.length > 0 ? plan.warnings.map((_, i) => ({ type: 'warning' as const, data: warningData(plan, i, true) })) : []),
      ];
    } catch (e) {
      alert({ code: 'PIPELINE_ERROR', error: e, request_id: p.requestId, plan_id: ids.plan, run_id: ids.run });
      await failRun(run, p.refund);
      return;
    }
    const doneSeq = run.nextSeq() + events.length;
    const done = versionCreatedData(plan, modelCalled);
    try {
      await deps.store.commitCompose({
        version: { id: newId('ver'), itinerary_id: ids.itinerary, n: plan.version, parent_n: plan.parent_version, created_by: plan.created_by, diff, ai_trace_id: plan.ai_trace_id, review_state: plan.review_state, plan, working_set: first.result.workingSet, created_at: plan.created_at },
        trace: composeTraceRow({ id: ids.trace, plan_session_id: ids.plan, run_id: ids.run, request: p.request, plan, trace, cancelled: false, latency_ms: deps.now() - p.startedMs, created_at: nowIso() }),
        run: { id: ids.run, ended_at: nowIso(), last_seq: doneSeq, ...(p.storeTerminal === true ? { terminal: done as unknown as Record<string, unknown> } : {}) },
      });
    } catch (e) {
      // Review V-2 (b) (T-058, T-061): the server ended the run while its commit waited (the watchdog, or P16 + grace),
      // so the store refused the version. The run is already ended; the paid call's trace is written alone.
      if (run.closedBy() === 'SERVER') return writeClosedTrace(p, trace);
      // Nothing was stored, so nothing of the version is shown (§2.8) and no reply is promised (C-13).
      alert({ code: 'STORE_ERROR', error: e, request_id: p.requestId, plan_id: ids.plan, run_id: ids.run });
      await failRun(run, p.refund);
      return;
    }
    // §2.8: sent only now that the version is stored.
    for (const e of events) run.emit(e.type, e.data);
    run.emit('done', done);
  }

  /** Review J-2: the COMPOSE row of a run a code fault ended after at least one model call. A store failure here is alerted, never thrown. */
  async function writeFaultTrace(p: { request: PlanRequest; ids: { plan: string; trace: string; run: string }; startedMs: number; requestId: string }, sofar: TraceSoFar | null, error: unknown): Promise<void> {
    if (sofar === null || sofar.attempts.length === 0) return;
    try {
      await deps.store.insertTrace(composeTraceRow({ id: p.ids.trace, plan_session_id: p.ids.plan, run_id: p.ids.run, request: p.request, plan: null, trace: { ...sofar, outcome: null, fallback_reason: null, composition: null }, cancelled: false, fault: errorName(error), latency_ms: deps.now() - p.startedMs, created_at: nowIso() }));
    } catch (e) {
      alert({ code: 'STORE_ERROR', error: e, request_id: p.requestId, plan_id: p.ids.plan, run_id: p.ids.run });
    }
  }

  /**
   * Review V-2 (b) (T-058, T-061): the COMPOSE row of a run the server ended while its commit waited, written alone (no
   * version, no output), flagged as its stop says: `fault` RunStalled after the watchdog, `cancelled` after P16 + grace.
   * Only when a model call was made (a paid call is always on record). A store failure here is alerted, never thrown.
   */
  async function writeClosedTrace(p: { run: RunHandle; request: PlanRequest; ids: { plan: string; trace: string; run: string }; startedMs: number; requestId: string }, trace: PipelineResult['trace']): Promise<void> {
    if (trace.attempts.length === 0) return;
    const stalled = p.run.stopReason() === 'STALL';
    try {
      await deps.store.insertTrace(composeTraceRow({ id: p.ids.trace, plan_session_id: p.ids.plan, run_id: p.ids.run, request: p.request, plan: null, trace: { ...trace, composition: null }, cancelled: !stalled, fault: stalled ? 'RunStalled' : null, latency_ms: deps.now() - p.startedMs, created_at: nowIso() }));
    } catch (e) {
      alert({ code: 'STORE_ERROR', error: e, request_id: p.requestId, plan_id: p.ids.plan, run_id: p.ids.run });
    }
  }

  /** A run that fails on our side: FAILED, a stream `error` (retryable), and its daily plan given back (review J-5). */
  async function failRun(run: RunHandle, refund: () => Promise<void>): Promise<void> {
    if (run.closedBy() === 'SERVER') return; // T-057: the watchdog ended it already (its row, error and refund)
    try {
      await deps.store.finishRun(run.run_id, { state: 'FAILED', ended_at: nowIso(), last_seq: run.nextSeq(), result: 'INTERNAL_ERROR' });
    } finally {
      if (!run.ended()) run.emit('error', { code: 'INTERNAL_ERROR', retryable: true, retry_after_s: null });
      await refund();
    }
  }

  // ---------------------------------------------------------------- P2, P3, P4

  async function viewOf(session: PlanSessionRecord) {
    const itinerary = await deps.store.getItinerary(session.id);
    const current = itinerary?.current_version_n == null ? null : await deps.store.getVersion(itinerary.id, itinerary.current_version_n);
    const active = await deps.store.activeRun(session.id);
    const turns = (await deps.rates.peek(`chat:${session.id}`, DAY_MS, deps.now())).count;
    return { itinerary, current, sessionView: planSessionView({ session, current, activeRunId: active?.id ?? null, chatTurnsToday: turns, chatTurnsLimit: config.chat_turns_per_plan_per_day, journeyId: itinerary?.journey_id ?? null }) };
  }

  async function getPlan(route: { plan: string }, device: string | null, ctx: ResponseContext): Promise<Response> {
    const session = await ownedSession(route.plan, device);
    const { current, sessionView } = await viewOf(session);
    return jsonResponse(200, planView(sessionView, current), ctx);
  }

  async function getVersion(route: { plan: string; n: string }, device: string | null, ctx: ResponseContext): Promise<Response> {
    const session = await ownedSession(route.plan, device);
    if (!/^[1-9][0-9]{0,8}$/.test(route.n)) throw new ApiError('PLAN_NOT_FOUND');
    const { itinerary, sessionView } = await viewOf(session);
    const shown = itinerary === null ? null : await deps.store.getVersion(itinerary.id, Number(route.n));
    if (shown === null) throw new ApiError('PLAN_NOT_FOUND');
    return jsonResponse(200, planView(sessionView, shown), ctx);
  }

  async function listVersions(route: { plan: string }, url: URL, device: string | null, ctx: ResponseContext): Promise<Response> {
    const session = await ownedSession(route.plan, device);
    const before = url.searchParams.get('before');
    if (before !== null && !/^[1-9][0-9]{0,8}$/.test(before)) throw new ApiError('VALIDATION_FAILED');
    const itinerary = await deps.store.getItinerary(session.id);
    const versions = itinerary === null ? [] : await deps.store.listVersions(itinerary.id, { before: before === null ? null : Number(before), limit: VERSIONS_PAGE });
    return jsonResponse(200, { plan_id: session.id, current_version: itinerary?.current_version_n ?? null, versions: versions.map(versionListItem) }, ctx);
  }

  // ---------------------------------------------------------------- P15, P16

  async function resume(request: Request, route: { plan: string; run: string }, device: string | null, ctx: ResponseContext): Promise<Response> {
    const session = await ownedSession(route.plan, device);
    await ownedRun(session, route.run);
    const live = runs.get(route.run);
    if (live === null) throw new ApiError('RUN_NOT_FOUND'); // §2.8: the buffer is gone; the client reads the plan (P2)
    const last = request.headers.get('last-event-id');
    if (last !== null && !/^(0|[1-9][0-9]{0,8})$/.test(last)) throw new ApiError('VALIDATION_FAILED');
    return sseResponse(live.subscribe(last === null ? 0 : Number(last)), ctx, session.id, live.run_id);
  }

  async function cancel(request: Request, url: URL, route: { plan: string; run: string }, device: string | null, ctx: ResponseContext): Promise<Response> {
    // Review K-9 (API v1.2.1 P16): the body is optional; a request with no body needs no Content-Type.
    const key = writeChecks(request, { bodyOptional: true });
    const body = await optionalJsonBody(request);
    const extra = unknownFields(body, []);
    if (extra.length > 0) throw new ApiError('VALIDATION_FAILED', { fields: extra });
    const session = await ownedSession(route.plan, device);
    await ownedRun(session, route.run);
    const scope = device as string;
    const keyRoute = `POST ${url.pathname}`;
    const requestHash = sha256Text(canonicalJson(body));
    const replay = (k: IdempotencyRecord): Response => {
      if (k.request_hash !== requestHash) throw new ApiError('IDEMPOTENCY_KEY_REUSED');
      return jsonResponse(k.response_status ?? 202, k.response_ref, ctx);
    };
    const existing = await deps.store.getIdempotencyKey(scope, keyRoute, key, nowIso());
    if (existing !== null) return replay(existing);
    const response = { run_id: route.run };
    const nowMs = deps.now();
    const claim = await deps.store.claimIdempotencyKey({ scope_hash: scope, route: keyRoute, key, request_hash: requestHash, response_status: 202, response_ref: response, run_id: null, created_at: isoAt(nowMs), expires_at: isoAt(nowMs + KEY_TTL_MS) });
    if (!claim.created) return replay(claim.existing);
    runs.get(route.run)?.requestCancel(); // a run that has ended is left as it is (202: nothing to stop)
    return jsonResponse(202, response, ctx);
  }

  // ---------------------------------------------------------------- part 2 (chat.ts, edits.ts)

  const hc: HandlerContext = {
    deps,
    config,
    runs,
    newId,
    nowIso,
    alert,
    ownedSession,
    writeChecks,
    sseResponse,
    track(work) {
      pending.add(work);
      void work.finally(() => pending.delete(work));
    },
    killSwitchOn,
    viewOf,
    takeSlot,
    composeRun,
    caller: () => access.getStore() ?? { device: null, user: null },
  };

  // ---------------------------------------------------------------- dispatch

  return {
    async handle(request) {
      const sent = request.headers.get('x-request-id');
      const ctx: ResponseContext = { requestId: sent !== null && ULID_PATTERN.test(sent) ? sent : ulid(deps.now(), deps.random), contract: config.contract, setCookie: null };
      try {
        const url = new URL(request.url);
        const route = match(request.method, url.pathname);
        if (route === null) throw new ApiError('PLAN_NOT_FOUND');
        const token = readDeviceToken(request);
        const deviceOnly = token === null ? null : deviceHash(deps.deviceKey, token);
        // T-042c: the account session, if any (WP-20 supplies it). Keys and limits are scoped to the user when signed in.
        const user = deps.accounts === undefined ? null : await deps.accounts.userOf(request);
        const device = user !== null ? `usr:${user}` : deviceOnly;
        return await access.run({ device: deviceOnly, user }, () => dispatch(route, request, url, device, ctx));
      } catch (e) {
        if (e instanceof ApiError) return errorResponse(e, ctx);
        alert({ code: 'HANDLER_ERROR', error: e, request_id: ctx.requestId, plan_id: null, run_id: null });
        return errorResponse(new ApiError('INTERNAL_ERROR'), ctx);
      }
    },
    async idle() {
      while (pending.size > 0) await Promise.all([...pending]);
    },
  };

  async function dispatch(route: Route, request: Request, url: URL, device: string | null, ctx: ResponseContext): Promise<Response> {
      try {
        switch (route.id) {
          case 'P1':
            return await createPlan(request, ctx);
          case 'P2':
            return await getPlan(route, device, ctx);
          case 'P3':
            return await getVersion(route, device, ctx);
          case 'P4':
            return await listVersions(route, url, device, ctx);
          case 'P5':
            return await chatTurn(hc, request, url, route, device, ctx);
          case 'P6':
            return await chatHistoryList(hc, route, url, device, ctx);
          case 'P7':
            return await regenerateItem(hc, request, url, route, device, ctx);
          case 'P8':
            return await lockItem(hc, request, url, route, device, ctx);
          case 'P9':
            return await editItem(hc, request, url, route, device, ctx);
          case 'P10':
            return await requestChanges(hc, request, url, route, device, ctx);
          case 'P11':
            return await undo(hc, request, url, route, device, ctx);
          case 'P12':
            return await requestJourney(hc, request, url, route, device, ctx);
          case 'P13':
            return await deletePlan(hc, request, url, route, device, ctx);
          case 'P14':
            return await claimPlan(hc, request, url, route, device, ctx);
          case 'P17':
            return await createEnquiry(hc, request, url, route, device, ctx);
          case 'P15':
            return await resume(request, route, device, ctx);
          case 'P16':
            return await cancel(request, url, route, device, ctx);
        }
      } catch (e) {
        if (e instanceof ApiError) return errorResponse(e, ctx);
        alert({ code: 'HANDLER_ERROR', error: e, request_id: ctx.requestId, plan_id: null, run_id: null });
        return errorResponse(new ApiError('INTERNAL_ERROR'), ctx);
      }
  }
}

/** An error's class name (the only part of an error that is ever stored or alerted). */
function errorName(e: unknown): string {
  return e instanceof Error ? e.name : 'Error';
}

/** Names a record refused by the record-text rule in an alert (review X-5; contracts v1.5.2 §5.2 rule 4). */
class RecordTextAlert extends Error {
  override name = 'RecordTextError';
}

/** Review U-1 (1) (T-057): a flag-store read that didn't answer within planner.kill_switch.read_timeout_s (only its name travels). */
class FlagReadTimeout extends Error {
  override name = 'FlagReadTimeout';
}

/** Review V-7 (T-058, T-063): a flag-store answer that is not a boolean (only its name travels, never the value). */
class FlagValueInvalid extends Error {
  override name = 'FlagValueInvalid';
}

/** Names a ProjectionError hand-off in an alert (the pipeline handled the error itself; only its name travels). */
class ProjectionAlert extends Error {
  override name = 'ProjectionError';
}
