// Record/replay transports (WP-10; spike runbook §0 "test the refusal path with recorded or
// mocked responses", step 9b–c).
//
// - `createReplayTransport(recordings)`: returns recorded raw responses, in order, per route.
//   A recording may repeat (`times`, e.g. E124's invalid mock on all 3 attempts). Every
//   request is kept in `calls`, so a test can check what would have been sent (the retry's
//   block R, the attempt number). No recording left for a route → LlmTransportError, which
//   the pipeline treats like a provider error (COORDINATOR_FALLBACK).
// - `createRecordingTransport(inner)`: passes each request to `inner` and keeps the
//   request/response pair, so the live adapter (WP-13) can capture recordings. It stores
//   nothing on disk itself.
// Responses are deep-copied in and out, so a caller can't change a recording.

import { LlmTransportError, type LlmRoute, type LlmTransport, type RawResponse, type TransportRequest } from './types.ts';

export type Recording = {
  route: LlmRoute;
  response: RawResponse;
  /** How many calls this recording answers (default 1). */
  times?: number;
  /** Why the recording exists (synthetic fixture note); never sent anywhere. */
  note?: string;
};

export type ReplayTransport = LlmTransport & {
  /** Every request received, in order (deep copies). */
  readonly calls: TransportRequest[];
  /** Recorded answers not used yet, per route. */
  remaining(route?: LlmRoute): number;
};

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** A transport that answers from recordings, with no network. */
export function createReplayTransport(recordings: readonly Recording[]): ReplayTransport {
  const queues = new Map<LlmRoute, { response: RawResponse; left: number }[]>();
  for (const r of recordings) {
    const times = r.times ?? 1;
    if (!Number.isSafeInteger(times) || times < 1) throw new RangeError(`recording times must be a positive integer, got ${times}`);
    const queue = queues.get(r.route) ?? [];
    queue.push({ response: copy(r.response), left: times });
    queues.set(r.route, queue);
  }
  const calls: TransportRequest[] = [];
  return {
    calls,
    remaining(route?: LlmRoute): number {
      const routes = route === undefined ? [...queues.keys()] : [route];
      return routes.reduce((n, k) => n + (queues.get(k) ?? []).reduce((m, e) => m + e.left, 0), 0);
    },
    async send(request: TransportRequest): Promise<RawResponse> {
      calls.push(copy(request));
      const queue = queues.get(request.route) ?? [];
      const next = queue[0];
      if (next === undefined) throw new LlmTransportError(`replay: no recorded ${request.route} response left for attempt ${request.attempt}`, 'NO_RECORDING');
      next.left -= 1;
      if (next.left === 0) queue.shift();
      return copy(next.response);
    },
  };
}

export type RecordedPair = { request: TransportRequest; response: RawResponse };

export type RecordingTransport = LlmTransport & {
  readonly pairs: RecordedPair[];
  /** The pairs as replay recordings. */
  toRecordings(): Recording[];
};

/** Wraps a transport and keeps every request/response pair (in memory). */
export function createRecordingTransport(inner: LlmTransport): RecordingTransport {
  const pairs: RecordedPair[] = [];
  return {
    pairs,
    toRecordings: () => pairs.map((p) => ({ route: p.request.route, response: copy(p.response) })),
    async send(request: TransportRequest): Promise<RawResponse> {
      const response = await inner.send(request);
      pairs.push({ request: copy(request), response: copy(response) });
      return copy(response);
    },
  };
}
