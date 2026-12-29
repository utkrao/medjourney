// Test support (WP-16): the planner API over the in-memory store, the replay transport (WP-10) and fixture
// retrieval, with a settable clock, deterministic IDs and random bytes, a synthetic device key and bot-check token,
// and manual heartbeat timers. Tests call `api.handle(new Request(…))` directly: no port is bound.

import type { CandidateSet } from '../../../core/contracts/types/candidate-set.ts';
import type { PlanRequest } from '../../../core/contracts/types/plan-request.ts';
import { clone, readContract } from '../../../core/test-support/contracts.ts';
import { deps as validatorDeps } from '../../../core/test-support/validator-deps.ts';
import { createPlannerLlm } from '../../../llm/client.ts';
import { createReplayTransport, type Recording } from '../../../llm/replay.ts';
import type { PlannerLlm } from '../../../llm/types.ts';
import type { ValidatorDeps } from '../../../core/validator/validator.ts';
import type { Retrieval } from '../../planner/pipeline.ts';
import { createPlannerApi, type ApiAlert, type IdPrefix } from '../api.ts';
import type { ApiConfig } from '../config.ts';
import { createMemoryFlagStore, createMemoryRateCounter } from '../limits.ts';
import { createMemoryStore } from '../memory-store.ts';
import { createLogTransport, type EnquiryTransport } from '../enquiries.ts';
import { createRunRegistry, type RunRegistry, type Timers } from '../runs.ts';
import type { PlanStore } from '../store.ts';
import { ORIGIN, SYNTHETIC_CONFIG } from './config.ts';

export { ORIGIN } from './config.ts';

/** 2027-07-01T04:30:05Z, the session time of the API examples (PlanView.E01-v2: created_at). */
export const T0 = Date.UTC(2027, 6, 1, 4, 30, 5);
export const BOT_TOKEN = 'synthetic-bot-check-token';
/** A synthetic 32-byte device-hash key (never a real secret). */
export const SYNTHETIC_DEVICE_KEY = new Uint8Array(32).fill(0x5a);

export const requestE01 = readContract('examples/PlanRequest.E01.json') as PlanRequest;
export const csE01 = readContract('examples/CandidateSet.E01.json') as CandidateSet;
export const compE01 = readContract('examples/PlanComposition.E01.json');

/** The E01 request body of API §4 P1. */
export function bodyE01(over: Record<string, unknown> = {}): Record<string, unknown> {
  return { request: clone(requestE01), consent: { c8_text_version: 'c8.en.v1' }, bot_check_token: BOT_TOKEN, ...over };
}

/** IDs the API examples use, for a harness whose first plan should match them. */
export const E01_IDS: Partial<Record<IdPrefix, string>> = { pln: 'pln_E01_example', iti: 'iti_E01_example', trc: 'trc_E01_example', os: 'os_E01_ccu_tkr_v1', run: 'run_E01_create' };

/**
 * Timers the test fires by hand. Intervals (heartbeats) fire on `fire()`. Timeouts (T-053: the run budget, slow replay
 * recordings) are due at `now() + ms` on the given clock and fire on `fireDue()`, earliest first; the API harness calls
 * it from `advance`, so moving the clock is what fires them and no test waits for real time.
 */
export function manualTimers(now: () => number = () => 0): Required<Timers> & { fire(): void; active(): number; fireDue(): void; timeouts(): number } {
  const handles = new Map<number, () => void>();
  const due = new Map<number, { at: number; fn: () => void }>();
  let next = 1;
  return {
    setInterval(fn) {
      handles.set(next, fn);
      return next++;
    },
    clearInterval(h) {
      handles.delete(h as number);
    },
    setTimeout(fn, ms) {
      due.set(next, { at: now() + ms, fn });
      return next++;
    },
    clearTimeout(h) {
      due.delete(h as number);
    },
    fire() {
      for (const fn of [...handles.values()]) fn();
    },
    fireDue() {
      for (;;) {
        const first = [...due.entries()].filter(([, t]) => t.at <= now()).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
        if (first === undefined) return;
        due.delete(first[0]);
        first[1].fn();
      }
    },
    /** Heartbeat intervals still registered. */
    active: () => handles.size,
    /** Timeouts still pending (a run budget, a slow recording). */
    timeouts: () => due.size,
  };
}

/** A promise a test opens by hand (to hold a model call or retrieval while it cancels). */
export function gate(): { wait: Promise<void>; open(): void } {
  let open: () => void = () => {};
  const wait = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { wait, open };
}

export type HarnessOptions = {
  recordings?: readonly Recording[];
  countryConfig?: CandidateSet;
  candidates?: CandidateSet;
  config?: ApiConfig;
  /** IDs for the first plan (e.g. E01_IDS); later ones are <prefix>_SYN_<n>. */
  ids?: Partial<Record<IdPrefix, string>>;
  store?: PlanStore;
  /** Wraps the model (e.g. to hold a call behind a gate). */
  llm?: (inner: PlannerLlm) => PlannerLlm;
  /** Wraps retrieval. */
  retrieval?: (inner: Retrieval) => Retrieval;
  /** Replaces the validator's inputs (e.g. to make a code fault happen after the model call). */
  validator?: ValidatorDeps;
  /** Turns on synthetic accounts (WP-20 stand-in): the header `x-synthetic-user: usr_…` is the signed-in user. Tests only. */
  accounts?: boolean;
  /** Replaces the enquiry transport (default: a local log the test can read). */
  enquiries?: EnquiryTransport;
  /**
   * T-053: the harness builds a run registry (with no limits of its own: the API hands each run its budget and grace,
   * review U-3) and returns it as `runs`, so a test can reach a run's handle (e.g. to cancel at an exact point).
   * Default: the API builds its own.
   */
  runRegistry?: boolean;
};

/** The test-only account header (never read outside tests): a synthetic user ID stands for an account session. */
export const SYNTHETIC_USER_HEADER = 'x-synthetic-user';

export function apiHarness(o: HarnessOptions = {}) {
  const config = o.config ?? SYNTHETIC_CONFIG;
  let nowMs = T0;
  const timers = manualTimers(() => nowMs);
  // T-053: slow replay recordings wait on the same manual timers, so `advance` drives them and the run budget alike.
  const transport = createReplayTransport(o.recordings ?? [], { timers });
  const store = o.store ?? createMemoryStore();
  const flags = createMemoryFlagStore(config.kill_switch);
  const rates = createMemoryRateCounter();
  const alerts: ApiAlert[] = [];
  const retrievals: string[] = [];
  let n = 0;
  const firstIds = { ...o.ids };
  const newId = (prefix: IdPrefix): string => {
    const fixed = firstIds[prefix];
    if (fixed !== undefined) {
      delete firstIds[prefix];
      return fixed;
    }
    return `${prefix}_SYN_${++n}`;
  };
  let r = 0;
  const random = (k: number): Uint8Array => {
    r++;
    return Uint8Array.from({ length: k }, (_, i) => (r * 131 + i * 17) & 0xff);
  };
  const countryConfig = o.countryConfig ?? csE01;
  const candidates = o.candidates ?? csE01;
  const baseRetrieval: Retrieval = {
    countryConfig: async () => {
      retrievals.push('countryConfig');
      return clone(countryConfig);
    },
    candidates: async () => {
      retrievals.push('candidates');
      return clone(candidates);
    },
  };
  const baseLlm = createPlannerLlm(transport);
  const enquiryLog = createLogTransport();
  const runs: RunRegistry | null = o.runRegistry === true ? createRunRegistry({ now: () => nowMs, bufferTtlS: config.run_buffer_ttl_s, heartbeatS: config.sse_heartbeat_s, timers }) : null;
  const api = createPlannerApi(
    {
      pipeline: { validator: o.validator ?? validatorDeps, llm: o.llm === undefined ? baseLlm : o.llm(baseLlm), retrieval: o.retrieval === undefined ? baseRetrieval : o.retrieval(baseRetrieval) },
      store,
      flags,
      rates,
      now: () => nowMs,
      newId,
      random,
      deviceKey: SYNTHETIC_DEVICE_KEY,
      botCheck: (token) => token === BOT_TOKEN,
      alert: (a) => alerts.push(a),
      timers,
      enquiries: o.enquiries ?? enquiryLog,
      ...(runs === null ? {} : { runs }),
      ...(o.accounts === true ? { accounts: { userOf: async (req: Request) => { const u = req.headers.get(SYNTHETIC_USER_HEADER); return u !== null && /^usr_[A-Za-z0-9_]+$/.test(u) ? u : null; } } } : {}),
    },
    config,
  );
  let keys = 0;
  /** A fresh valid Idempotency-Key (a UUIDv4 shape). */
  const newKey = () => `00000000-0000-4000-8000-${String(++keys).padStart(12, '0')}`;
  return {
    api,
    store,
    flags,
    transport,
    /** The run registry when `runRegistry` was asked for, else null. */
    runs,
    timers,
    alerts,
    retrievals,
    enquiryLog,
    config,
    now: () => nowMs,
    /** Moves the clock and fires every timeout now due (T-053: the run budget, slow recordings). */
    advance(ms: number) {
      nowMs += ms;
      timers.fireDue();
    },
    newKey,
    /** P1 with the given body (default E01) and headers (a fresh key, the allowed origin, JSON). */
    create(body: unknown = bodyE01(), headers: Record<string, string> = {}) {
      return api.handle(new Request(`${ORIGIN}/api/v1/plans`, { method: 'POST', headers: { 'content-type': 'application/json', origin: ORIGIN, 'idempotency-key': newKey(), ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) }));
    },
    get(path: string, headers: Record<string, string> = {}) {
      return api.handle(new Request(`${ORIGIN}${path}`, { headers }));
    },
    post(path: string, body: unknown = {}, headers: Record<string, string> = {}) {
      return api.handle(new Request(`${ORIGIN}${path}`, { method: 'POST', headers: { 'content-type': 'application/json', origin: ORIGIN, 'idempotency-key': newKey(), ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) }));
    },
  };
}

/** The `Cookie` header that sends back the device cookie a response set. */
export function cookieOf(res: Response): string {
  const set = res.headers.get('set-cookie');
  if (set === null) throw new Error('the response set no cookie');
  return set.split(';')[0] as string;
}
