// T-053 (C-39, review J-1(b)): the abort signal through the LLM interface and the replay transport. Every call takes the
// run's AbortSignal; the transport sees it and stops the call; nothing is sent once it has fired; an aborted call carries
// the usage the transport had reported. Slow recordings run on injected timers: no test waits for real time.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createPlannerLlm } from './client.ts';
import { createRecordingTransport, createReplayTransport, type ReplayTimers } from './replay.ts';
import { endTurn, toolCall } from './test-support/recordings.ts';
import { DEFAULT_ROUTES, LlmAbortedError, LlmTransportError, type LlmTransport, type RawResponse, type TransportOptions, type TransportRequest } from './types.ts';

const VIEW = { schema_version: 'ModelView.v1' };
const REPORTED = { input_tokens: 4900, output_tokens: 0, cache_read_input_tokens: 1600, cache_creation_input_tokens: 0 };
const compose = { view: VIEW, language: 'en' as const, attempt: 1, retry_message: null };
const request = (attempt = 1): TransportRequest => ({ ...DEFAULT_ROUTES.compose, route: 'compose', attempt, language: 'en', input: { n: attempt }, retry_message: attempt === 1 ? null : 'R' });

/** Timers a test moves by hand: `advance(ms)` fires what is due, earliest first. */
function fakeTimers(): ReplayTimers & { advance(ms: number): void; pending(): number } {
  let now = 0;
  let next = 1;
  const due = new Map<number, { at: number; fn: () => void }>();
  return {
    setTimeout(fn, ms) {
      due.set(next, { at: now + ms, fn });
      return next++;
    },
    clearTimeout(h) {
      due.delete(h as number);
    },
    advance(ms) {
      now += ms;
      for (const [id, t] of [...due.entries()].sort((a, b) => a[1].at - b[1].at)) {
        if (t.at > now) break;
        due.delete(id);
        t.fn();
      }
    },
    pending: () => due.size,
  };
}

/** A settled-or-not probe: true once the promise has settled (checked after the microtasks have run). */
function settles(p: Promise<unknown>): () => boolean {
  let done = false;
  p.then(() => { done = true; }, () => { done = true; });
  return () => done;
}
const tick = () => new Promise<void>((resolve) => setImmediate(resolve));

describe('T-053: the replay transport honours the abort signal', () => {
  test('a hanging recording stays in flight until its signal fires; then LlmAbortedError with the usage it reported, listed in `aborted`', { timeout: 10_000 }, async () => {
    const t = createReplayTransport([{ route: 'compose', response: endTurn({ n: 1 }), hang: true, reported_usage: REPORTED }]);
    const ctl = new AbortController();
    const reports: unknown[] = [];
    const p = t.send(request(), { signal: ctl.signal, onUsage: (u) => reports.push(u) });
    const done = settles(p);
    await tick();
    assert.deepEqual([done(), t.inFlight(), t.calls.length, t.aborted, reports], [false, 1, 1, [], [REPORTED]], 'sent, usage reported at once, still in flight');
    ctl.abort();
    await assert.rejects(p, (e: unknown) => e instanceof LlmAbortedError && e.call.sent && e.call.attempt === 1 && e.call.route === 'compose' && JSON.stringify(e.call.usage) === JSON.stringify(REPORTED));
    assert.deepEqual([t.inFlight(), t.aborted, t.remaining('compose')], [0, [0], 0]);
  });

  test('a slow recording answers after delay_ms on the injected timers; an abort before that rejects and clears its timer', { timeout: 10_000 }, async () => {
    const timers = fakeTimers();
    const t = createReplayTransport([{ route: 'compose', response: endTurn({ n: 1 }), delay_ms: 30_000 }, { route: 'compose', response: endTurn({ n: 2 }), delay_ms: 30_000 }], { timers });
    const slow = t.send(request(1), { signal: new AbortController().signal });
    const done = settles(slow);
    timers.advance(29_999);
    await tick();
    assert.equal(done(), false);
    timers.advance(1);
    assert.equal(((await slow).content[0] as { text: string }).text, '{"n":1}');
    const ctl = new AbortController();
    const cut = t.send(request(2), { signal: ctl.signal });
    assert.equal(timers.pending(), 1);
    ctl.abort();
    await assert.rejects(cut, (e: unknown) => e instanceof LlmAbortedError && e.call.usage === null);
    assert.deepEqual([timers.pending(), t.aborted, t.inFlight()], [0, [1], 0], 'the timer is cleared: nothing answers later');
  });

  test('a signal that fired before the call sends nothing and uses up no recording', { timeout: 10_000 }, async () => {
    const t = createReplayTransport([{ route: 'compose', response: endTurn({}) }]);
    const ctl = new AbortController();
    ctl.abort();
    await assert.rejects(t.send(request(), { signal: ctl.signal }), (e: unknown) => e instanceof LlmAbortedError && !e.call.sent);
    assert.deepEqual([t.calls.length, t.remaining(), t.aborted], [0, 1, []]);
  });

  test('a recording either hangs or is slow, with a whole number of milliseconds', { timeout: 10_000 }, () => {
    assert.throws(() => createReplayTransport([{ route: 'compose', response: endTurn({}), hang: true, delay_ms: 5 }]), RangeError);
    for (const delay_ms of [-1, 1.5]) assert.throws(() => createReplayTransport([{ route: 'compose', response: endTurn({}), delay_ms }]), RangeError);
  });
});

describe('T-053: the planner LLM client takes the run signal on every route', () => {
  test('nothing is sent once the signal has fired (compose, chat, regenerate)', { timeout: 10_000 }, async () => {
    const t = createReplayTransport([{ route: 'compose', response: endTurn({}) }, { route: 'chat', response: endTurn('x') }, { route: 'regenerate', response: endTurn({}) }]);
    const llm = createPlannerLlm(t);
    const ctl = new AbortController();
    ctl.abort();
    const unsent = (e: unknown) => e instanceof LlmAbortedError && !e.call.sent && e.call.usage === null;
    await assert.rejects(llm.compose(compose, { signal: ctl.signal }), unsent);
    await assert.rejects(llm.chat({ view: {}, text_redacted: 'x', language: 'en' }, { signal: ctl.signal }), unsent);
    await assert.rejects(llm.regenerate({ context: {}, language: 'en' }, { signal: ctl.signal }), unsent);
    assert.equal(t.calls.length, 0);
  });

  test('the client itself refuses to send after an abort: a transport that never checks its signal gets no call', { timeout: 10_000 }, async () => {
    let sends = 0;
    const blind: LlmTransport = { send: async () => { sends++; return endTurn({}); } };
    const ctl = new AbortController();
    ctl.abort();
    await assert.rejects(createPlannerLlm(blind).compose(compose, { signal: ctl.signal }), (e: unknown) => e instanceof LlmAbortedError && !e.call.sent);
    assert.equal(sends, 0);
  });

  test('a call in flight: the transport sees the signal; the call rejects with what is known (route, attempt, versions, the reported usage)', { timeout: 10_000 }, async () => {
    const t = createReplayTransport([{ route: 'chat', response: toolCall('show_notice', { code: 'OUT_OF_SCOPE' }), hang: true, reported_usage: { input_tokens: 812, cache_read_input_tokens: 600 } }]);
    const ctl = new AbortController();
    const p = createPlannerLlm(t).chat({ view: {}, text_redacted: 'Which stay is nearest?', language: 'en', attempt: 2, retry_message: 'R' }, { signal: ctl.signal });
    await tick();
    assert.equal(t.inFlight(), 1);
    ctl.abort();
    await assert.rejects(p, (e: unknown) => {
      assert.ok(e instanceof LlmAbortedError);
      assert.deepEqual(e.call, { route: 'chat', attempt: 2, requested_model: 'claude-opus-5-5', effort: 'low', prompt_version: 'chat-refine.v1.2', schema_version: null, sent: true, usage: { input_tokens: 812, output_tokens: 0, cache_read_input_tokens: 600, cache_creation_input_tokens: 0 } });
      return true;
    });
    assert.deepEqual(t.aborted, [0], 'the transport stopped the call itself');
  });

  test('a transport that ignores its signal still can\'t hold the call: it ends at the abort with the usage it reported, and its late answer is dropped', { timeout: 10_000 }, async () => {
    let answer: (raw: RawResponse) => void = () => {};
    const seen: TransportOptions[] = [];
    const deaf: LlmTransport = {
      send(_r, o) {
        seen.push(o ?? {});
        o?.onUsage?.({ input_tokens: 4900 });
        return new Promise<RawResponse>((resolve) => { answer = resolve; });
      },
    };
    const ctl = new AbortController();
    const p = createPlannerLlm(deaf).compose(compose, { signal: ctl.signal });
    ctl.abort();
    await assert.rejects(p, (e: unknown) => e instanceof LlmAbortedError && e.call.sent && e.call.usage?.input_tokens === 4900);
    assert.equal(seen[0]?.signal, ctl.signal, 'the transport was given the signal');
    answer(endTurn({ late: true })); // nothing waits for it any more
    await tick();
  });

  test('review U-2 (T-057): usage reported in parts (message_start counts, then a message_delta with output only) is merged count by count, so the aborted call keeps every count', { timeout: 10_000 }, async () => {
    const split: LlmTransport = {
      send(_r, o) {
        o?.onUsage?.({ input_tokens: 4900, cache_read_input_tokens: 1600, output_tokens: 1 });
        o?.onUsage?.({ output_tokens: 300 });
        o?.onUsage?.({ output_tokens: 120 }); // an out-of-order or stale report never lowers a count
        return new Promise<RawResponse>(() => {});
      },
    };
    const ctl = new AbortController();
    const p = createPlannerLlm(split).compose(compose, { signal: ctl.signal });
    ctl.abort();
    await assert.rejects(p, (e: unknown) => {
      assert.ok(e instanceof LlmAbortedError);
      assert.deepEqual(e.call.usage, { input_tokens: 4900, output_tokens: 300, cache_read_input_tokens: 1600, cache_creation_input_tokens: 0 });
      return true;
    });
  });

  test('an answer that arrived before the abort is returned; the client leaves no listener on the run signal', { timeout: 10_000 }, async () => {
    const listeners = new Set<unknown>();
    const ctl = new AbortController();
    const signal = {
      get aborted() { return ctl.signal.aborted; },
      addEventListener(type: string, fn: unknown, o?: unknown) { listeners.add(fn); ctl.signal.addEventListener(type, fn as () => void, o as AddEventListenerOptions); },
      removeEventListener(type: string, fn: unknown) { listeners.delete(fn); ctl.signal.removeEventListener(type, fn as () => void); },
    } as unknown as AbortSignal;
    const t = createReplayTransport([{ route: 'compose', response: endTurn({ n: 1 }) }, { route: 'compose', response: endTurn({ n: 2 }), delay_ms: 10, }], { timers: { setTimeout: (fn) => { queueMicrotask(fn); return 1; }, clearTimeout: () => {} } });
    const llm = createPlannerLlm(t);
    const r = await llm.compose(compose, { signal });
    const r2 = await llm.compose({ ...compose, attempt: 2, retry_message: 'R' }, { signal });
    ctl.abort();
    assert.deepEqual([r.output, r2.output, listeners.size, t.aborted], ['{"n":1}', '{"n":2}', 0, []]);
  });

  test('a provider failure while the signal is live is still LlmTransportError (the coordinator fallback), not an abort', { timeout: 10_000 }, async () => {
    const llm = createPlannerLlm(createReplayTransport([]));
    await assert.rejects(llm.compose(compose, { signal: new AbortController().signal }), (e: unknown) => e instanceof LlmTransportError && e.code === 'NO_RECORDING');
  });

  test('without a signal the transport is called as before (no options); the recording transport passes the signal and usage through', { timeout: 10_000 }, async () => {
    const got: (TransportOptions | undefined)[] = [];
    const inner = createReplayTransport([{ route: 'compose', response: endTurn({}), times: 2 }]);
    const spy: LlmTransport = { send: (r, o) => { got.push(o); return o === undefined ? inner.send(r) : inner.send(r, o); } };
    const recorder = createRecordingTransport(spy);
    const llm = createPlannerLlm(recorder);
    await llm.compose(compose);
    const ctl = new AbortController();
    await llm.compose({ ...compose, attempt: 2, retry_message: 'R' }, { signal: ctl.signal });
    assert.deepEqual([got[0], got[1]?.signal === ctl.signal, typeof got[1]?.onUsage, recorder.pairs.length], [undefined, true, 'function', 2]);
  });
});
