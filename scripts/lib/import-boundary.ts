// Import boundary and purity rules for src/core (WP-01; 05-build-plan.md §1).
// Pure functions: a repo-relative path and its source text in, violations out.
//
// Rules:
// 1. Every file in src/core imports only `node:*` and other src/core files.
// 2. Runtime code (not test code, see isTestCode) imports only the built-ins in
//    CORE_RUNTIME_BUILTINS: none of them does I/O.
// 3. Runtime code does not read the clock, the environment or the network, and
//    does not use Math.random (inject a random source) or timers.
// 4. Runtime code does not import test code.
// 5. Code files in src/core are `.ts` only.
//
// Outbound rule for src/server (review R-2, T-046): the API sends nothing out. See
// checkServerFile: no network, mail or process built-ins (only the local adapter keeps
// node:http, to serve), no packages, no mail-named modules, no imports from outside src/
// in runtime code, and no fetch or other network globals.
//
// The scan is regex-based and fails closed: an import-like phrase in a code line
// is checked even if it sits in a string. Lines that start with `//` or `*`
// (comment lines) are skipped; rephrase a trailing comment if it trips a rule.

import { posix } from 'node:path';
import { isTestCode } from './repo.ts';

export const CORE_DIR = 'src/core';

/** Built-ins that runtime core code may import. None of them does I/O. */
export const CORE_RUNTIME_BUILTINS: ReadonlySet<string> = new Set([
  'node:assert',
  'node:assert/strict',
  'node:buffer',
  'node:crypto',
  'node:util',
]);

export type Violation = { line: number; message: string };

type Specifier = { line: number; spec: string | null; via: string };

const SPECIFIER_PATTERNS: readonly { via: string; re: RegExp }[] = [
  { via: 'from', re: /\bfrom\s*(['"])([^'"\n]*)\1/g },
  { via: 'import', re: /\bimport\s*(['"])([^'"\n]*)\1/g },
  { via: 'import()', re: /\bimport\s*\(\s*(['"])([^'"\n]*)\1/g },
];

/** Constructs whose target can't be checked statically. */
const UNCHECKABLE_PATTERNS: readonly { via: string; re: RegExp }[] = [
  { via: 'import() with a non-literal specifier', re: /\bimport\s*\(\s*(?!['"])/g },
  { via: 'require()', re: /\brequire\s*\(/g },
];

const IMPURE_PATTERNS: readonly { re: RegExp; message: string }[] = [
  { re: /\bDate\.now\s*\(/g, message: 'Date.now() reads the clock; take the time (as_of) as an input' },
  { re: /\bnew\s+Date\s*\(\s*\)/g, message: 'new Date() reads the clock; take the time (as_of) as an input' },
  { re: /(?<![\w.$]|new\s+)Date\s*\(\s*\)/g, message: 'Date() reads the clock; take the time (as_of) as an input' },
  { re: /\bperformance\.now\s*\(/g, message: 'performance.now() reads the clock' },
  { re: /(?<![\w.$])process\./g, message: 'process.* (environment, clock, exit) is outside the pure core; pass values in' },
  { re: /\bglobalThis\b/g, message: 'globalThis can reach the clock and I/O; use explicit imports and inputs' },
  { re: /\bMath\.random\s*\(/g, message: 'Math.random() is not reproducible; inject a random source' },
  { re: /(?<![\w.$])fetch\s*\(/g, message: 'fetch() is network I/O' },
  { re: /\b(?:XMLHttpRequest|WebSocket|EventSource)\b/g, message: 'network I/O' },
  { re: /(?<![\w.$])(?:setTimeout|setInterval|setImmediate)\s*\(/g, message: 'timers make the core non-deterministic' },
  { re: /(?<![\w.$])eval\s*\(|\bnew\s+Function\s*\(/g, message: 'dynamic code evaluation' },
];

const NON_TS_CODE = /\.(?:js|mjs|cjs|mts|cts|jsx|tsx)$/;

function lineStarts(source: string): number[] {
  const starts = [0];
  for (let i = 0; i < source.length; i++) if (source[i] === '\n') starts.push(i + 1);
  return starts;
}

function lineOf(starts: readonly number[], index: number): number {
  let lo = 0;
  let hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if ((starts[mid] ?? 0) <= index) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
}

/** True if the match at `index` sits on a comment line (`//`, `*`) or inside a leading block comment. */
function inCommentLine(source: string, starts: readonly number[], index: number): boolean {
  const start = starts[lineOf(starts, index) - 1] ?? 0;
  const lineEnd = source.indexOf('\n', start);
  const line = source.slice(start, lineEnd === -1 ? source.length : lineEnd);
  const trimmed = line.trimStart();
  if (trimmed.startsWith('//') || trimmed.startsWith('*')) return true;
  if (trimmed.startsWith('/*')) {
    const close = line.indexOf('*/');
    return close === -1 || index - start < close + 2;
  }
  return false;
}

/** Import specifiers found in `source`; `spec` is null where it can't be read statically. */
export function extractSpecifiers(source: string): Specifier[] {
  const starts = lineStarts(source);
  const found: { index: number; spec: string | null; via: string }[] = [];
  for (const { via, re } of SPECIFIER_PATTERNS) {
    for (const m of source.matchAll(re)) found.push({ index: m.index, spec: m[2] ?? '', via });
  }
  for (const { via, re } of UNCHECKABLE_PATTERNS) {
    for (const m of source.matchAll(re)) found.push({ index: m.index, spec: null, via });
  }
  return found
    .filter((f) => !inCommentLine(source, starts, f.index))
    .sort((a, b) => a.index - b.index)
    .map((f) => ({ line: lineOf(starts, f.index), spec: f.spec, via: f.via }));
}

/** Violations of the boundary and purity rules for one file in src/core. */
export function checkCoreFile(rel: string, source: string): Violation[] {
  const violations: Violation[] = [];
  const test = isTestCode(rel);
  for (const { line, spec, via } of extractSpecifiers(source)) {
    if (spec === null) {
      violations.push({ line, message: `${via} can't be checked; use a static import of node:* or a src/core file` });
      continue;
    }
    if (spec.startsWith('node:')) {
      if (!test && !CORE_RUNTIME_BUILTINS.has(spec)) {
        const allowed = [...CORE_RUNTIME_BUILTINS].join(', ');
        violations.push({ line, message: `${spec} is not allowed in runtime core code (allowed: ${allowed}); I/O belongs outside src/core` });
      }
      continue;
    }
    if (spec.startsWith('./') || spec.startsWith('../')) {
      const target = posix.normalize(posix.join(posix.dirname(rel), spec.split('?')[0] ?? ''));
      if (target !== CORE_DIR && !target.startsWith(CORE_DIR + '/')) {
        violations.push({ line, message: `${spec} resolves outside src/core (${target})` });
      } else if (!test && isTestCode(target)) {
        violations.push({ line, message: `runtime core code imports test code (${spec})` });
      }
      continue;
    }
    violations.push({ line, message: `${spec}: src/core may import only node:* and other src/core files` });
  }
  if (!test) {
    const starts = lineStarts(source);
    for (const { re, message } of IMPURE_PATTERNS) {
      for (const m of source.matchAll(re)) {
        if (inCommentLine(source, starts, m.index)) continue;
        violations.push({ line: lineOf(starts, m.index), message });
      }
    }
  }
  return violations.sort((a, b) => a.line - b.line);
}

/** Why a file in src/core has the wrong extension, or null. */
export function checkCoreExtension(rel: string): string | null {
  return NON_TS_CODE.test(rel) ? 'code in src/core is .ts only (erasable TypeScript, ADR-011)' : null;
}

export const SERVER_DIR = 'src/server';

/** Built-ins that reach the network or start another program (an HTTP or mail tool), named without `node:`. */
export const SERVER_BLOCKED_BUILTINS: ReadonlySet<string> = new Set([
  'child_process',
  'dgram',
  'dns',
  'dns/promises',
  'http',
  'http2',
  'https',
  'net',
  'tls',
]);

/** The only exception: the local adapter serves the API over node:http and makes no outbound call. */
export const SERVER_BUILTIN_EXCEPTIONS: ReadonlyMap<string, ReadonlySet<string>> = new Map([
  ['src/server/api/node-adapter.ts', new Set(['node:http'])],
]);

/** Where src/server imports may resolve: runtime code stays in src/; tests may also use the gate and eval helpers. */
const SERVER_RUNTIME_ROOTS: readonly string[] = ['src'];
const SERVER_TEST_ROOTS: readonly string[] = ['src', 'scripts/lib', 'evals/lib'];

/** A module named like a mail transport, as a package or a file. */
const MAIL_MODULE = /(?:^|[/._@-])(?:e?mail(?:er)?|smtp|sendmail|nodemailer|ses|sendgrid|postmark|mailgun)(?:[/._-]|$)/i;

/**
 * Network globals. Runtime code may not name them at all; test code may replace them with spies
 * (`globalThis.fetch = spy`) but may not call or construct them.
 */
const SERVER_RUNTIME_GLOBALS: readonly { re: RegExp; message: string }[] = [
  { re: /(?<![\w$])(?:fetch|sendBeacon|XMLHttpRequest|WebSocket|EventSource)(?![\w$])/g, message: 'network I/O (fetch, sendBeacon, XMLHttpRequest, WebSocket, EventSource); src/server sends nothing out' },
];
const SERVER_TEST_GLOBALS: readonly { re: RegExp; message: string }[] = [
  { re: /(?<![\w$])(?:fetch|sendBeacon)\s*\(/g, message: 'a fetch() or sendBeacon() call is outbound network I/O; tests in src/server send nothing out' },
  { re: /\bnew\s+(?:globalThis\s*\.\s*)?(?:XMLHttpRequest|WebSocket|EventSource)\b/g, message: 'opening a socket or request is outbound network I/O; tests in src/server send nothing out' },
];

/** Violations of the outbound rule for one file in src/server (runtime and test code). */
export function checkServerFile(rel: string, source: string): Violation[] {
  const violations: Violation[] = [];
  const test = isTestCode(rel);
  const excepted = SERVER_BUILTIN_EXCEPTIONS.get(rel);
  for (const { line, spec, via } of extractSpecifiers(source)) {
    if (spec === null) {
      violations.push({ line, message: `${via} can't be checked; use a static import` });
      continue;
    }
    if (spec.startsWith('./') || spec.startsWith('../')) {
      const target = posix.normalize(posix.join(posix.dirname(rel), spec.split('?')[0] ?? ''));
      const roots = test ? SERVER_TEST_ROOTS : SERVER_RUNTIME_ROOTS;
      if (MAIL_MODULE.test(target.slice(target.lastIndexOf('/') + 1))) {
        violations.push({ line, message: `${spec} looks like a mail transport; src/server sends no mail` });
      } else if (!roots.some((r) => target === r || target.startsWith(r + '/'))) {
        violations.push({ line, message: `${spec} resolves outside ${roots.join(', ')} (${target})` });
      }
      continue;
    }
    const builtin = spec.startsWith('node:') ? spec.slice('node:'.length) : null;
    if (builtin !== null) {
      if (SERVER_BLOCKED_BUILTINS.has(builtin) && !excepted?.has(spec)) {
        violations.push({ line, message: `${spec} reaches the network or another program; src/server sends nothing out (only ${[...SERVER_BUILTIN_EXCEPTIONS.keys()].join(', ')} keeps node:http, to serve)` });
      }
      continue;
    }
    if (MAIL_MODULE.test(spec)) {
      violations.push({ line, message: `${spec} looks like a mail transport; src/server sends no mail` });
    } else if (SERVER_BLOCKED_BUILTINS.has(spec)) {
      violations.push({ line, message: `${spec} reaches the network or another program; src/server sends nothing out` });
    } else {
      violations.push({ line, message: `${spec}: src/server may import only node:* built-ins and repository files (no packages)` });
    }
  }
  const starts = lineStarts(source);
  for (const { re, message } of test ? SERVER_TEST_GLOBALS : SERVER_RUNTIME_GLOBALS) {
    for (const m of source.matchAll(re)) {
      if (inCommentLine(source, starts, m.index)) continue;
      violations.push({ line: lineOf(starts, m.index), message });
    }
  }
  return violations.sort((a, b) => a.line - b.line);
}
