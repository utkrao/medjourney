// Repository policy as tests (WP-01): zero dependencies, npm install policy,
// ignore rules, Node version and executable hooks. WP-12 changes the dependency
// test when the founder allows the registry (FA-9); nothing else should.

import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { repoRoot } from './lib/repo.ts';

const read = (rel: string): string => readFileSync(join(repoRoot, rel), 'utf8');
const activeLines = (text: string): string[] =>
  text.split('\n').map((l) => l.trim()).filter((l) => l !== '' && !l.startsWith('#'));

test('package.json: private ES module, Node 26+, test and check scripts', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.type, 'module');
  assert.equal(pkg.private, true);
  assert.equal(pkg.engines?.node, '>=26');
  assert.equal(pkg.scripts?.test, 'node scripts/run-tests.ts');
  assert.equal(pkg.scripts?.check, 'sh scripts/check.sh');
});

test('package.json: zero dependencies until WP-12 (F-20; 05-build-plan.md §2)', () => {
  const pkg = JSON.parse(read('package.json'));
  for (const field of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies', 'bundleDependencies', 'bundledDependencies']) {
    assert.equal(pkg[field], undefined, `${field} must not exist before WP-12`);
  }
});

test('.npmrc: install scripts off, exact versions, strict engines', () => {
  const lines = activeLines(read('.npmrc'));
  for (const setting of ['ignore-scripts=true', 'save-exact=true', 'engine-strict=true']) {
    assert.ok(lines.includes(setting), setting);
  }
});

test('.nvmrc pins Node 26', () => {
  assert.equal(read('.nvmrc').trim(), '26');
});

test('.gitignore covers installs, environment files, keys, worktrees and logs', () => {
  const lines = activeLines(read('.gitignore'));
  for (const entry of ['node_modules/', '.env', '.env.*', '!.env.example', '.worktrees/', '.claude/', 'coverage/', '*.log', '.DS_Store', '*.pem', '*.key']) {
    assert.ok(lines.includes(entry), entry);
  }
});

// The whole-folder repository (F-34): the folder above app/ holds ops/ and the root .gitignore.
// In an app/-only clone (or its pre-commit snapshot) there is no such folder and the test is skipped.
const top = join(repoRoot, '..');
const wholeFolder = existsSync(join(top, 'ops', 'AGENT-HANDBOOK.md')) && existsSync(join(top, '.gitignore'));

test(
  'root .gitignore (whole-folder repository) covers worktrees at the root, installs, environment files and keys',
  { skip: wholeFolder ? false : 'app/ is not inside the whole-folder repository here' },
  () => {
    const lines = activeLines(readFileSync(join(top, '.gitignore'), 'utf8'));
    for (const entry of ['.worktrees/', 'node_modules/', '.env', '.env.*', '!.env.example', '*.pem', '*.key']) {
      assert.ok(lines.includes(entry), entry);
    }
  },
);

test('hooks and the gate are executable shell scripts', () => {
  for (const rel of ['scripts/hooks/pre-commit', 'scripts/hooks/commit-msg', 'scripts/hooks/pre-merge-commit']) {
    assert.ok((statSync(join(repoRoot, rel)).mode & 0o111) !== 0, `${rel} must be executable`);
    assert.ok(read(rel).startsWith('#!/bin/sh\n'), `${rel} must start with #!/bin/sh`);
  }
  assert.ok(read('scripts/check.sh').startsWith('#!/bin/sh\n'));
  assert.ok(read('scripts/check-hooks.sh').startsWith('#!/bin/sh\n'));
  assert.ok((statSync(join(repoRoot, 'scripts/check-hooks.sh')).mode & 0o111) !== 0, 'scripts/check-hooks.sh must be executable');
});

test('env.example (F-21): names and <placeholders> only, the same names as docs/configuration.md', () => {
  const lines = activeLines(read('env.example'));
  assert.ok(lines.length > 0);
  for (const line of lines) assert.match(line, /^[A-Z][A-Z0-9_]*=<[a-z0-9-]+>$/, `not NAME=<placeholder>: ${line}`);
  const template = lines.map((l) => l.slice(0, l.indexOf('=')));
  const section = read('docs/configuration.md').split('## Variables the app will need')[1]?.split('\n## ')[0] ?? '';
  const documented = [...section.matchAll(/^\| `([A-Z][A-Z0-9_]*)` \|/gm)].map((m) => m[1]);
  assert.deepEqual(template, documented);
});
