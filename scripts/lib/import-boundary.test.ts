import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkCoreExtension, checkCoreFile, checkServerFile, extractSpecifiers } from './import-boundary.ts';

const RUNTIME = 'src/core/money/money.ts';
const TEST = 'src/core/money/money.test.ts';
const messages = (rel: string, src: string): string[] => checkCoreFile(rel, src).map((v) => `${v.line}: ${v.message}`);

test('extracts static, side-effect, re-export, type and dynamic specifiers with line numbers', () => {
  const src = [
    "import { a } from './a.ts';",
    "import type { B } from '../b/b.ts';",
    "import './side.ts';",
    "export * from './c.ts';",
    'import {',
    '  d,',
    "} from 'node:crypto';",
    "const m = await import('./lazy.ts');",
    "type T = import('./t.ts').T;",
  ].join('\n');
  assert.deepEqual(
    extractSpecifiers(src).map((s) => [s.line, s.spec]),
    [[1, './a.ts'], [2, '../b/b.ts'], [3, './side.ts'], [4, './c.ts'], [7, 'node:crypto'], [8, './lazy.ts'], [9, './t.ts']],
  );
});

test('runtime core: allows non-I/O built-ins and src/core files', () => {
  const src = [
    "import { createHash } from 'node:crypto';",
    "import { isDeepStrictEqual } from 'node:util';",
    "import { toMinor } from '../money/money.ts';",
    "import schema from './schema.json' with { type: 'json' };",
  ].join('\n');
  assert.deepEqual(messages('src/core/ids/ids.ts', src), []);
});

test('runtime core: blocks I/O built-ins, packages, bare built-ins and paths outside src/core', () => {
  const src = [
    "import { readFileSync } from 'node:fs';",
    "import lodash from 'lodash';",
    "import fs from 'fs';",
    "import v from '../../../contracts/v1.3/schemas/x.json' with { type: 'json' };",
    "import { walk } from '../../../scripts/lib/repo.ts';",
  ].join('\n');
  const out = messages(RUNTIME, src);
  assert.equal(out.length, 5, out.join('\n'));
  assert.match(out[0] ?? '', /^1: node:fs is not allowed in runtime core code/);
  assert.match(out[1] ?? '', /^2: lodash: src\/core may import only/);
  assert.match(out[2] ?? '', /^3: fs: src\/core may import only/);
  assert.match(out[3] ?? '', /^4: .*resolves outside src\/core \(contracts\/v1\.3/);
  assert.match(out[4] ?? '', /^5: .*resolves outside src\/core \(scripts\/lib/);
});

test('test code: any node:* built-in, still only src/core files', () => {
  const src = [
    "import { test } from 'node:test';",
    "import { readFileSync } from 'node:fs';",
    "import { toMinor } from './money.ts';",
    "import x from '../../../fixtures/a.json' with { type: 'json' };",
  ].join('\n');
  const out = messages(TEST, src);
  assert.equal(out.length, 1, out.join('\n'));
  assert.match(out[0] ?? '', /^4: .*resolves outside src\/core/);
  assert.deepEqual(messages('src/core/contracts/test-support/load.ts', "import { readdirSync } from 'node:fs';"), []);
});

test('runtime core must not import test code', () => {
  const out = messages(RUNTIME, "import { load } from '../contracts/test-support/load.ts';");
  assert.match(out[0] ?? '', /imports test code/);
});

test('blocks imports that cannot be checked statically', () => {
  const out = messages(RUNTIME, ['const name = "x";', 'await import(name);', "const fs = require('node:fs');"].join('\n'));
  assert.equal(out.length, 2, out.join('\n'));
  assert.match(out[0] ?? '', /^2: import\(\) with a non-literal specifier/);
  assert.match(out[1] ?? '', /^3: require\(\)/);
});

test('skips comment lines, but not code after a closed block comment', () => {
  const src = [
    "// import { readFileSync } from 'node:fs';",
    '/**',
    " * Example: import x from 'lodash'; Date.now() is not used here.",
    ' */',
    "/* note */ import fs from 'node:fs';",
  ].join('\n');
  const out = messages(RUNTIME, src);
  assert.equal(out.length, 1, out.join('\n'));
  assert.match(out[0] ?? '', /^5: node:fs is not allowed/);
});

test('runtime core: blocks clock, environment, randomness, network, timers and eval', () => {
  const src = [
    'const a = Date.now();',
    'const b = new Date();',
    'const c = Date();',
    'const d = performance.now();',
    'const e = process.env.X;',
    'const f = Math.random();',
    'await fetch(url);',
    'setTimeout(run, 1);',
    'const g = globalThis.crypto;',
    'eval(code);',
    'const ws = new WebSocket(u);',
  ].join('\n');
  const lines = checkCoreFile(RUNTIME, src).map((v) => v.line);
  assert.deepEqual(lines, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
});

test('runtime core: allows pure date and property uses', () => {
  const src = [
    'const a = new Date(0);',
    'const b = Date.UTC(2026, 11, 23);',
    'const c = Date.parse("2026-12-23");',
    'const d = plan.process.step;',
    'const e = client.fetch;',
  ].join('\n');
  assert.deepEqual(messages(RUNTIME, src), []);
});

test('test code may use the clock', () => {
  assert.deepEqual(messages(TEST, 'const t0 = Date.now();'), []);
});

test('code in src/core is .ts only', () => {
  for (const p of ['src/core/a.js', 'src/core/a.mjs', 'src/core/a.cjs', 'src/core/a.mts', 'src/core/a.tsx']) {
    assert.ok(checkCoreExtension(p), p);
  }
  for (const p of ['src/core/a.ts', 'src/core/a.json', 'src/core/README.md', 'src/core/money/.gitkeep']) {
    assert.equal(checkCoreExtension(p), null, p);
  }
});

// Outbound rule for src/server (review R-2, T-046).
const SERVER_RUNTIME = 'src/server/api/enquiries.ts';
const SERVER_TEST = 'src/server/api/p17-enquiries.test.ts';
const ADAPTER = 'src/server/api/node-adapter.ts';
const serverMessages = (rel: string, src: string): string[] => checkServerFile(rel, src).map((v) => `${v.line}: ${v.message}`);

test('src/server: allows non-network built-ins and files in src/', () => {
  const src = [
    "import { AsyncLocalStorage } from 'node:async_hooks';",
    "import { randomUUID } from 'node:crypto';",
    "import { Readable } from 'node:stream';",
    "import { layout } from '../../core/generator/generate.ts';",
    "import type { LlmClient } from '../../llm/client.ts';",
    "import { cancelledData } from './events.ts';",
  ].join('\n');
  assert.deepEqual(serverMessages(SERVER_RUNTIME, src), []);
  assert.deepEqual(serverMessages('src/server/planner/pipeline.ts', src), []);
});

test('src/server: blocks network, mail and process built-ins, with or without node:, in runtime and test code', () => {
  const specs = ['node:http', 'node:https', 'node:http2', 'node:net', 'node:tls', 'node:dns', 'node:dns/promises', 'node:dgram', 'node:child_process', 'https', 'net', 'dns'];
  const src = specs.map((s) => `import x from '${s}';`).join('\n');
  for (const rel of [SERVER_RUNTIME, SERVER_TEST, 'src/server/api/test-support/harness.ts']) {
    const out = serverMessages(rel, src);
    assert.equal(out.length, specs.length, `${rel}\n${out.join('\n')}`);
    for (const [i, line] of out.entries()) assert.match(line, new RegExp(`^${i + 1}: .*(reaches the network or another program)`));
  }
});

test('src/server: only the local adapter keeps node:http, and nothing else', () => {
  assert.deepEqual(serverMessages(ADAPTER, "import { createServer } from 'node:http';"), []);
  const out = serverMessages(ADAPTER, ["import { request } from 'node:https';", "import { connect } from 'node:net';", "import { get } from 'http';"].join('\n'));
  assert.equal(out.length, 3, out.join('\n'));
  assert.match(serverMessages('src/server/api/api.ts', "import { createServer } from 'node:http';")[0] ?? '', /node:http reaches the network/);
  assert.match(serverMessages('src/server/api/node-adapter.test.ts', "import { request } from 'node:http';")[0] ?? '', /node:http reaches the network/);
});

test('src/server: blocks packages and mail transports, as packages or files', () => {
  const src = [
    "import nodemailer from 'nodemailer';",
    "import { SESClient } from '@aws-sdk/client-ses';",
    "import sg from '@sendgrid/mail';",
    "import { send } from './mailer.ts';",
    "import { smtp } from '../../core/notify/smtp.ts';",
    "import { post } from './email-transport.ts';",
    "import axios from 'axios';",
  ].join('\n');
  const out = serverMessages(SERVER_RUNTIME, src);
  assert.equal(out.length, 7, out.join('\n'));
  for (const i of [0, 1, 2, 3, 4, 5]) assert.match(out[i] ?? '', /looks like a mail transport/);
  assert.match(out[6] ?? '', /^7: axios: src\/server may import only node:\* built-ins and repository files/);
  // Look-alike names that are not mail modules stay allowed.
  assert.deepEqual(serverMessages(SERVER_RUNTIME, "import { x } from '../../core/generator/uses.ts';\nimport { y } from './messages.ts';"), []);
});

test('src/server: runtime imports stay in src/; tests may also use the gate and eval helpers', () => {
  const src = [
    "import { repoRoot } from '../../../scripts/lib/repo.ts';",
    "import { runEval } from '../../../evals/lib/execute.ts';",
    "import x from '../../../contracts/api-v1.2.3/schemas/x.json' with { type: 'json' };",
  ].join('\n');
  const runtime = serverMessages(SERVER_RUNTIME, src);
  assert.equal(runtime.length, 3, runtime.join('\n'));
  for (const line of runtime) assert.match(line, /resolves outside src \(/);
  const tests = serverMessages(SERVER_TEST, src);
  assert.equal(tests.length, 1, tests.join('\n'));
  assert.match(tests[0] ?? '', /^3: .*resolves outside src, scripts\/lib, evals\/lib \(contracts\//);
});

test('src/server: runtime code never names fetch; tests may replace it with a spy but not call it', () => {
  const runtime = [
    'await fetch(url);',
    'await globalThis.fetch(url);',
    'const send = fetch;',
    "const f = globalThis['fetch'];",
    'const ok = client.fetch;',
  ].join('\n');
  assert.deepEqual(checkServerFile(SERVER_RUNTIME, runtime).map((v) => v.line), [1, 2, 3, 4, 5]);
  const spy = ['const real = globalThis.fetch;', 'globalThis.fetch = spy as typeof fetch;', 'globalThis.fetch = real;'].join('\n');
  assert.deepEqual(serverMessages(SERVER_TEST, spy), []);
  const calls = ['await fetch(url);', 'await globalThis.fetch (url);'].join('\n');
  assert.deepEqual(checkServerFile(SERVER_TEST, calls).map((v) => v.line), [1, 2]);
  // Words that only contain fetch are not the global.
  assert.deepEqual(serverMessages(SERVER_RUNTIME, 'const prefetchCount = fetchPlanCount;'), []);
});

test('src/server: blocks other network globals and imports that cannot be checked', () => {
  const src = [
    'const ws = new WebSocket(u);',
    'const es = new EventSource(u);',
    'const xhr = new XMLHttpRequest();',
    'navigator.sendBeacon(u, body);',
    'const name = "nodemailer";',
    'await import(name);',
    "const m = require('nodemailer');",
    '// fetch(url) in a comment line is skipped',
  ].join('\n');
  for (const rel of [SERVER_RUNTIME, SERVER_TEST]) {
    assert.deepEqual(checkServerFile(rel, src).map((v) => v.line), [1, 2, 3, 4, 6, 7], rel);
  }
  const spies = ['const real = globalThis.WebSocket;', 'globalThis.WebSocket = class {} as unknown as typeof WebSocket;', 'const w = new globalThis.WebSocket(u);'].join('\n');
  assert.deepEqual(checkServerFile(SERVER_TEST, spies).map((v) => v.line), [3], 'a test may replace the global, not open one');
  assert.deepEqual(checkServerFile(SERVER_RUNTIME, spies).map((v) => v.line), [1, 2, 2, 3]);
});
