import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkCoreExtension, checkCoreFile, extractSpecifiers } from './import-boundary.ts';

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
