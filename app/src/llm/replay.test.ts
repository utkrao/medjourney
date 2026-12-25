// WP-10: the replay transport, and the rule that src/llm opens no socket, loads no SDK and
// reads no key or environment variable (05 build plan WP-10: "No SDK and no network").

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { createReplayTransport } from './replay.ts';
import { endTurn } from './test-support/recordings.ts';
import { LlmTransportError, type TransportRequest } from './types.ts';

const request = (route: TransportRequest['route'], attempt = 1): TransportRequest => ({
  route, model: 'claude-opus-5-5', effort: 'medium', prompt_version: 'compose.v1.3', schema_version: null, attempt, language: 'en', input: { n: attempt }, retry_message: attempt === 1 ? null : 'R',
});

describe('createReplayTransport', () => {
  test('answers in order per route; times repeats a recording; calls are kept; exhaustion throws LlmTransportError', async () => {
    const t = createReplayTransport([
      { route: 'compose', response: endTurn({ n: 1 }), times: 2 },
      { route: 'chat', response: endTurn('hello') },
      { route: 'compose', response: endTurn({ n: 2 }) },
    ]);
    assert.equal(t.remaining(), 4);
    assert.equal(t.remaining('compose'), 3);
    const texts: string[] = [];
    for (const attempt of [1, 2, 3]) {
      const r = await t.send(request('compose', attempt));
      texts.push((r.content[0] as { text: string }).text);
    }
    assert.deepEqual(texts, ['{"n":1}', '{"n":1}', '{"n":2}']);
    assert.equal(t.remaining('compose'), 0);
    await assert.rejects(t.send(request('compose', 1)), (e: unknown) => e instanceof LlmTransportError && e.code === 'NO_RECORDING');
    await assert.rejects(t.send(request('regenerate')), LlmTransportError);
    assert.equal(t.remaining('chat'), 1);
    assert.deepEqual(t.calls.map((c) => [c.route, c.attempt]), [['compose', 1], ['compose', 2], ['compose', 3], ['compose', 1], ['regenerate', 1]]);
  });

  test('recordings and calls are copies: changing a returned response or a sent request changes nothing recorded', async () => {
    const original = endTurn({ n: 1 });
    const t = createReplayTransport([{ route: 'compose', response: original, times: 2 }]);
    original.model = 'changed';
    const first = await t.send(request('compose'));
    first.model = 'changed again';
    const second = await t.send(request('compose', 2));
    assert.equal(second.model, 'claude-opus-5-5');
    const sent = request('compose');
    const t2 = createReplayTransport([{ route: 'compose', response: endTurn({}) }]);
    await t2.send(sent);
    (sent.input as { n: number }).n = 99;
    assert.deepEqual(t2.calls[0]?.input, { n: 1 });
  });

  test('times must be a positive integer', () => {
    assert.throws(() => createReplayTransport([{ route: 'compose', response: endTurn({}), times: 0 }]), RangeError);
    assert.throws(() => createReplayTransport([{ route: 'compose', response: endTurn({}), times: 1.5 }]), RangeError);
  });
});

describe('src/llm: no network, no SDK, no key, no environment (WP-10)', () => {
  const dir = import.meta.dirname;
  const files = (d: string): string[] =>
    readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(d, e.name)) : e.name.endsWith('.ts') && !e.name.endsWith('.test.ts') ? [join(d, e.name)] : []));
  const FORBIDDEN: readonly [RegExp, string][] = [
    [/\bfetch\s*\(/, 'fetch('],
    [/from\s+['"]node:(?:http|https|net|tls|dgram|dns|http2|child_process|worker_threads|fs)['"]/, 'a network, process or file-system module'],
    [/\bprocess\.env\b/, 'process.env'],
    [/ANTHROPIC_API_KEY|x-api-key|api\.anthropic\.com/i, 'a key name or the API host'],
    [/@anthropic-ai\/sdk|from\s+['"](?!\.|node:)/, 'an SDK or any package import'],
    [/\bWebSocket\b|\bXMLHttpRequest\b|\bEventSource\b/, 'a browser network API'],
  ];

  test('no runtime file in src/llm uses fetch, sockets, the file system, process.env, a key name, the API host or a package', () => {
    const runtime = files(dir);
    assert.ok(runtime.length >= 4, `found ${runtime.length} runtime files`);
    const hits: string[] = [];
    for (const f of runtime) {
      const src = readFileSync(f, 'utf8');
      for (const [re, what] of FORBIDDEN) if (re.test(src)) hits.push(`${f.slice(dir.length + 1)}: ${what}`);
    }
    assert.deepEqual(hits, []);
  });
});
