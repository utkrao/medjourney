// WP-16 part 1: the node:http adapter for local runs. No port is bound: the listener and the local server's
// request handler are driven with in-memory request and response objects (a Server that never listens).

import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { describe, test } from 'node:test';
import { deps as validatorDeps } from '../../core/test-support/validator-deps.ts';
import { createPlannerLlm } from '../../llm/client.ts';
import { createReplayTransport } from '../../llm/replay.ts';
import { endTurn } from '../../llm/test-support/recordings.ts';
import { createPlannerApi } from './api.ts';
import { ApiStartupError } from './config.ts';
import { createMemoryFlagStore, createMemoryRateCounter } from './limits.ts';
import { createMemoryStore } from './memory-store.ts';
import { killSwitchFrom, LOCAL_BOT_TOKEN, localServer, nodeListener, parseArgs, toWebRequest, writeWebResponse, type NodeRequest, type NodeResponse } from './node-adapter.ts';
import { apiChecker, streamProblems } from './test-support/api-contracts.ts';
import { SYNTHETIC_CONFIG } from './test-support/config.ts';
import { apiHarness, bodyE01, compE01, gate, ORIGIN } from './test-support/harness.ts';
import { parseFrames } from './test-support/sse.ts';
import type { PlanEvent } from './types.ts';

function fakeRequest(method: string, url: string, headers: Record<string, string | string[]>, body?: string): NodeRequest {
  return Object.assign(Readable.from(body === undefined ? [] : [Buffer.from(body)]), { method, url, headers }) as unknown as NodeRequest;
}

function fakeResponse() {
  const chunks: Buffer[] = [];
  const headers = new Map<string, string>();
  const listeners = new Map<string, () => void>();
  let finish: () => void = () => {};
  const finished = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const res = {
    statusCode: 0,
    destroyed: false,
    setHeader(name: string, value: string) {
      headers.set(name, value);
      return res;
    },
    write(chunk: Uint8Array) {
      chunks.push(Buffer.from(chunk));
      return true;
    },
    end() {
      finish();
      return res;
    },
    on(event: string, fn: () => void) {
      listeners.set(event, fn);
      return res;
    },
    destroy() {
      res.destroyed = true;
      finish();
      return res;
    },
  };
  return { res: res as unknown as NodeResponse & { statusCode: number }, headers, finished, text: () => Buffer.concat(chunks).toString('utf8'), close: () => listeners.get('close')?.() };
}

describe('node:http adapter (local runs only)', () => {
  test('toWebRequest: method, URL on the origin, every header (repeated ones too) and the streamed body', async () => {
    const req = toWebRequest(fakeRequest('POST', '/api/v1/plans?x=1', { 'content-type': 'application/json', accept: ['text/event-stream', 'application/json'], cookie: ['a=1', 'b=2'] }, '{"a":1}'), ORIGIN);
    assert.deepEqual([req.method, req.url, req.headers.get('content-type'), req.headers.get('accept'), req.headers.get('cookie'), await req.text()], ['POST', `${ORIGIN}/api/v1/plans?x=1`, 'application/json', 'text/event-stream, application/json', 'a=1; b=2', '{"a":1}']);
    const get = toWebRequest(fakeRequest('GET', '/api/v1/plans/pln_SYN_1', {}), ORIGIN);
    assert.equal(get.body, null);
  });

  test('writeWebResponse: status, headers and body; a response with no body just ends', async () => {
    const out = fakeResponse();
    await writeWebResponse(new Response('{"ok":true}', { status: 201, headers: { 'cache-control': 'no-store' } }), out.res);
    assert.deepEqual([out.res.statusCode, out.headers.get('cache-control'), out.text()], [201, 'no-store', '{"ok":true}']);
    const empty = fakeResponse();
    await writeWebResponse(new Response(null, { status: 202 }), empty.res);
    assert.deepEqual([empty.res.statusCode, empty.text()], [202, '']);
  });

  test('the listener streams P1 end to end: every event PlanEvent.v1-valid, the stream rules hold, the cookie is set', async () => {
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }] });
    const out = fakeResponse();
    nodeListener(h.api, ORIGIN)(fakeRequest('POST', '/api/v1/plans', { 'content-type': 'application/json', origin: ORIGIN, 'idempotency-key': h.newKey() }, JSON.stringify(bodyE01())), out.res);
    await out.finished;
    assert.deepEqual([out.res.statusCode, out.headers.get('content-type')], [200, 'text/event-stream; charset=utf-8']);
    assert.match(out.headers.get('set-cookie') ?? '', /^mj_device=/);
    const events = parseFrames(out.text()).flatMap((f) => (f.kind === 'event' ? [f.data] : [])) as PlanEvent[];
    for (const e of events) assert.deepEqual(apiChecker.check('PlanEvent.v1.json', e), []);
    assert.deepEqual(streamProblems(events), []);
    assert.equal(events.length, 11);
  });

  test('a client that goes away cancels only its stream; the run finishes and is stored', async () => {
    const held = gate();
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }], llm: (inner) => ({ ...inner, compose: async (r) => { await held.wait; return inner.compose(r); } }) });
    const out = fakeResponse();
    nodeListener(h.api, ORIGIN)(fakeRequest('POST', '/api/v1/plans', { 'content-type': 'application/json', origin: ORIGIN, 'idempotency-key': h.newKey() }, JSON.stringify(bodyE01())), out.res);
    while (out.res.statusCode === 0) await new Promise((resolve) => setImmediate(resolve)); // the stream has started
    out.close(); // the client goes away mid-run
    await out.finished;
    held.open();
    await h.api.idle();
    assert.deepEqual([(await h.store.getVersion('iti_SYN_2', 1))?.n, (await h.store.getRun('run_SYN_4'))?.state], [1, 'DONE']);
  });

  test("review H-3: the local server doesn't start without an emergency number; with one it plans E01 offline (never listening here)", async () => {
    assert.throws(() => localServer({ port: 8787, emergencyNumber: null, killSwitch: false }), (e: unknown) => e instanceof ApiStartupError && /emergency_number is empty/.test((e as Error).message));
    const server = localServer({ port: 8787, emergencyNumber: '0000-0000', killSwitch: false });
    assert.equal(server.listening, false);
    const out = fakeResponse();
    const origin = 'http://127.0.0.1:8787';
    server.emit('request', fakeRequest('POST', '/api/v1/plans', { 'content-type': 'application/json', origin, 'idempotency-key': '01JFZ8Q4W5T7RS9ABCDEF12345' }, JSON.stringify(bodyE01({ bot_check_token: LOCAL_BOT_TOKEN }))), out.res);
    await out.finished;
    const events = parseFrames(out.text()).flatMap((f) => (f.kind === 'event' ? [f.data] : [])) as PlanEvent[];
    assert.deepEqual([out.res.statusCode, events.at(-1)?.type, (events.at(-1)?.data as { outcome: string }).outcome], [200, 'done', 'PLAN']);
    const refused = fakeResponse();
    server.emit('request', fakeRequest('POST', '/api/v1/plans', { 'content-type': 'application/json', origin: ORIGIN, 'idempotency-key': '01JFZ8Q4W5T7RS9ABCDEF12346' }, '{}'), refused.res);
    await refused.finished;
    assert.equal(refused.res.statusCode, 403, 'only its own 127.0.0.1 origin');
    assert.equal(server.listening, false);
  });

  test('PLANNER_KILL_SWITCH is on or off (unset is off); anything else refuses to start; --port and --emergency-number', () => {
    assert.deepEqual([killSwitchFrom(undefined), killSwitchFrom(''), killSwitchFrom('off'), killSwitchFrom('on')], [false, false, false, true]);
    assert.throws(() => killSwitchFrom('true'), /must be "on" or "off"/);
    assert.deepEqual(parseArgs([]), { port: 8787, emergencyNumber: null });
    assert.deepEqual(parseArgs(['--port', '9000', '--emergency-number', '0000-0000']), { port: 9000, emergencyNumber: '0000-0000' });
    assert.throws(() => parseArgs(['--port', '80']), /--port/);
  });

  test('the device-hash key must be at least 32 bytes', () => {
    assert.throws(() => createWithKey(new Uint8Array(16)), (e: unknown) => e instanceof ApiStartupError && /device-hash key/.test((e as Error).message));
    assert.doesNotThrow(() => createWithKey(new Uint8Array(32)));
  });
});

/** The planner API with the given device-hash key and otherwise inert synthetic deps. */
function createWithKey(key: Uint8Array) {
  const unused = async (): Promise<never> => {
    throw new Error('unused');
  };
  return createPlannerApi(
    {
      pipeline: { validator: validatorDeps, llm: createPlannerLlm(createReplayTransport([])), retrieval: { countryConfig: unused, candidates: unused } },
      store: createMemoryStore(),
      flags: createMemoryFlagStore(false),
      rates: createMemoryRateCounter(),
      now: () => 0,
      random: (n) => new Uint8Array(n),
      deviceKey: key,
      botCheck: () => false,
      alert: () => {},
    },
    SYNTHETIC_CONFIG,
  );
}
