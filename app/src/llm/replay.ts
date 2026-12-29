// Record/replay transports (WP-10; spike runbook §0 "test the refusal path with recorded or
// mocked responses", step 9b–c).
//
// - `createReplayTransport(recordings)`: returns recorded raw responses, in order, per route.
//   A recording may repeat (`times`, e.g. E124's invalid mock on all 3 attempts). Every
//   request is kept in `calls`, so a test can check what would have been sent (the retry's
//   block R, the attempt number). No recording left for a route → LlmTransportError, which
//   the pipeline treats like a provider error (COORDINATOR_FALLBACK).
// - T-053 (C-39, review J-1(b)): the transport honours the call's abort signal. A recording can
//   be slow (`delay_ms`, on the transport's timers, which tests inject) or hang (`hang`: only the
//   abort ends it), and can report usage as soon as the call starts (`reported_usage`, as a
//   stream's message_start does). An aborted call rejects with LlmAbortedError and is listed in
//   `aborted`; a signal that fired before the call sends nothing.
// - `createRecordingTransport(inner)`: passes each request to `inner` and keeps the
//   request/response pair, so the live adapter (WP-13) can capture recordings. It stores
//   nothing on disk itself.
// Responses are deep-copied in and out, so a caller can't change a recording.

import { usageFrom } from './client.ts';
import { abortedCallOf, LlmAbortedError, LlmTransportError, type LlmRoute, type LlmTransport, type RawResponse, type TransportOptions, type TransportRequest } from './types.ts';

export type Recording = {
  route: LlmRoute;
  response: RawResponse;
  /** How many calls this recording answers (default 1). */
  times?: number;
  /** Why the recording exists (synthetic fixture note); never sent anywhere. */
  note?: string;
  /** T-053: the call never answers by itself; only its abort signal ends it (a provider that hangs). */
  hang?: boolean;
  /** T-053: the call answers after this many milliseconds on the transport's timers (a slow provider); its abort ends it sooner. */
  delay_ms?: number;
  /** T-053: usage the provider reports as soon as the call starts (a stream's message_start), through TransportOptions.onUsage. */
  reported_usage?: NonNullable<RawResponse['usage']>;
};

/** The timers a slow recording waits on (tests inject manual ones; default: Node's). */
export type ReplayTimers = { setTimeout(fn: () => void, ms: number): unknown; clearTimeout(handle: unknown): void };

const NODE_TIMEOUTS: ReplayTimers = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

export type ReplayTransport = LlmTransport & {
  /** Every request received, in order (deep copies). */
  readonly calls: TransportRequest[];
  /** T-053: indexes into `calls` of the calls their abort signal stopped, in the order they stopped. */
  readonly aborted: number[];
  /** T-053: calls sent and not answered or aborted yet (slow or hanging recordings). */
  inFlight(): number;
  /** Recorded answers not used yet, per route. */
  remaining(route?: LlmRoute): number;
};

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

type Entry = { response: RawResponse; left: number; hang: boolean; delay_ms: number | null; reported_usage: NonNullable<RawResponse['usage']> | null };

/** A transport that answers from recordings, with no network. */
export function createReplayTransport(recordings: readonly Recording[], options: { timers?: ReplayTimers } = {}): ReplayTransport {
  const timers = options.timers ?? NODE_TIMEOUTS;
  const queues = new Map<LlmRoute, Entry[]>();
  for (const r of recordings) {
    const times = r.times ?? 1;
    if (!Number.isSafeInteger(times) || times < 1) throw new RangeError(`recording times must be a positive integer, got ${times}`);
    if (r.delay_ms !== undefined && (!Number.isSafeInteger(r.delay_ms) || r.delay_ms < 0)) throw new RangeError(`recording delay_ms must be a whole number of milliseconds, got ${r.delay_ms}`);
    if (r.hang === true && r.delay_ms !== undefined) throw new RangeError('a recording either hangs or answers after delay_ms, not both');
    const queue = queues.get(r.route) ?? [];
    queue.push({ response: copy(r.response), left: times, hang: r.hang === true, delay_ms: r.delay_ms ?? null, reported_usage: r.reported_usage === undefined ? null : copy(r.reported_usage) });
    queues.set(r.route, queue);
  }
  const calls: TransportRequest[] = [];
  const aborted: number[] = [];
  let flying = 0;
  return {
    calls,
    aborted,
    inFlight: () => flying,
    remaining(route?: LlmRoute): number {
      const routes = route === undefined ? [...queues.keys()] : [route];
      return routes.reduce((n, k) => n + (queues.get(k) ?? []).reduce((m, e) => m + e.left, 0), 0);
    },
    send(request: TransportRequest, opts: TransportOptions = {}): Promise<RawResponse> {
      const { signal, onUsage } = opts;
      // T-053: a signal that fired before the call sends nothing (and uses up no recording).
      if (signal?.aborted === true) return Promise.reject(new LlmAbortedError(abortedCallOf(request, false, null)));
      const index = calls.push(copy(request)) - 1;
      const queue = queues.get(request.route) ?? [];
      const next = queue[0];
      if (next === undefined) return Promise.reject(new LlmTransportError(`replay: no recorded ${request.route} response left for attempt ${request.attempt}`, 'NO_RECORDING'));
      next.left -= 1;
      if (next.left === 0) queue.shift();
      if (next.reported_usage !== null) onUsage?.(copy(next.reported_usage));
      if (!next.hang && next.delay_ms === null) return Promise.resolve(copy(next.response));
      // In flight until the delay passes (a slow recording) or the signal fires.
      const usage = next.reported_usage === null ? null : usageFrom(next.reported_usage);
      return new Promise<RawResponse>((resolve, reject) => {
        let timer: unknown = null;
        flying++;
        const end = (): void => {
          flying--;
          signal?.removeEventListener('abort', onAbort);
          if (timer !== null) timers.clearTimeout(timer);
          timer = null;
        };
        const onAbort = (): void => {
          end();
          aborted.push(index);
          reject(new LlmAbortedError(abortedCallOf(request, true, usage)));
        };
        signal?.addEventListener('abort', onAbort, { once: true });
        if (next.delay_ms !== null) {
          timer = timers.setTimeout(() => {
            timer = null;
            end();
            resolve(copy(next.response));
          }, next.delay_ms);
        }
      });
    },
  };
}

export type RecordedPair = { request: TransportRequest; response: RawResponse };

export type RecordingTransport = LlmTransport & {
  readonly pairs: RecordedPair[];
  /** The pairs as replay recordings. */
  toRecordings(): Recording[];
};

/** Wraps a transport and keeps every request/response pair (in memory). The signal and usage callback pass through (T-053). */
export function createRecordingTransport(inner: LlmTransport): RecordingTransport {
  const pairs: RecordedPair[] = [];
  return {
    pairs,
    toRecordings: () => pairs.map((p) => ({ route: p.request.route, response: copy(p.response) })),
    async send(request: TransportRequest, options?: TransportOptions): Promise<RawResponse> {
      const response = await (options === undefined ? inner.send(request) : inner.send(request, options));
      pairs.push({ request: copy(request), response: copy(response) });
      return copy(response);
    },
  };
}
