// End-to-end tests for scripts/check-manifest.ts on a throwaway tree in the OS temp
// folder: copy, check, a changed byte in the copy, drift in the source, the frozen-copy
// refusal and the "source not found" warning.

import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test, type TestContext } from 'node:test';
import { check, copy, findSourceRoot, main, readContractFiles, specFor } from './check-manifest.ts';
import { API_SPEC, CONTRACTS_SPEC, EVALS_SPEC } from './lib/manifest.ts';

const base = mkdtempSync(join(tmpdir(), 'mj-manifest-'));
after(() => rmSync(base, { recursive: true, force: true }));

function capture(t: TestContext): string[] {
  const lines: string[] = [];
  t.mock.method(console, 'log', (...a: unknown[]) => lines.push(a.join(' ')));
  t.mock.method(console, 'error', (...a: unknown[]) => lines.push(a.join(' ')));
  return lines;
}

function makeTree(name: string): { root: string; app: string; planner: string } {
  const root = join(base, name);
  const planner = join(root, 'Sprint-1', 'planner');
  for (const [rel, text] of Object.entries({
    'schemas/A.v1.json': '{"$id":"A.v1.json"}\n',
    'examples/A.E01.json': '{}\n',
    'examples/invalid/A.bad.json': '{"x":1}\n',
    'rules/r.md': '# rules\n',
    'safety/s.json': '{}\n',
    'prompts/p.txt': 'prompt\n',
    'evals/E01.json': '{}\n',
    'README.md': '# contracts\n',
    'NOTES.md': 'not frozen\n',
  })) {
    mkdirSync(join(planner, rel, '..'), { recursive: true });
    writeFileSync(join(planner, rel), text);
  }
  const app = join(root, 'app');
  mkdirSync(app, { recursive: true });
  return { root, app, planner };
}

test('copy writes the five folders and the README (not evals, not other root files; R-5) and a manifest; check then passes', (t) => {
  const out = capture(t);
  const { root, app } = makeTree('fresh');
  assert.equal(findSourceRoot(app), root);
  assert.equal(copy(app), 0);
  assert.deepEqual([...readContractFiles(join(app, 'contracts/v1.4')).keys()].sort(), [
    'README.md', 'examples/A.E01.json', 'examples/invalid/A.bad.json', 'prompts/p.txt', 'rules/r.md', 'safety/s.json', 'schemas/A.v1.json',
  ]);
  assert.equal(check(app), 0);
  assert.ok(out.some((l) => l.includes('matches MANIFEST.json and Sprint-1/planner')), out.join('\n'));
});

test('a frozen copy is never refreshed in place', (t) => {
  const out = capture(t);
  const { app } = makeTree('frozen');
  assert.equal(copy(app), 0);
  assert.equal(copy(app), 1);
  assert.ok(out.some((l) => l.includes('is a frozen copy')));
});

test('one changed byte in the copy fails the check; restoring it passes again', (t) => {
  const out = capture(t);
  const { app } = makeTree('edited');
  assert.equal(copy(app), 0);
  const file = join(app, 'contracts/v1.4/rules/r.md');
  const original = readFileSync(file);
  writeFileSync(file, '# Rules\n');
  assert.equal(check(app), 1);
  assert.ok(out.some((l) => l.startsWith('BLOCKED: rules/r.md: copy differs from MANIFEST.json')), out.join('\n'));
  assert.ok(out.some((l) => l.includes('rules/r.md: the copy was edited; first difference from Sprint-1/planner at byte offset 2')), 'the source comparison points at the byte');
  writeFileSync(file, original);
  assert.equal(check(app), 0);
});

test('drift in the source fails the check (changed, added, removed)', (t) => {
  const out = capture(t);
  const { app, planner } = makeTree('drift');
  assert.equal(copy(app), 0);
  writeFileSync(join(planner, 'safety/s.json'), '{"v":2}\n');
  writeFileSync(join(planner, 'prompts/new.txt'), 'x\n');
  rmSync(join(planner, 'examples/A.E01.json'));
  writeFileSync(join(planner, 'README.md'), '# contracts, changed\n'); // R-5: the README is frozen too
  writeFileSync(join(planner, 'NOTES.md'), 'still not frozen\n');
  assert.equal(check(app), 1);
  assert.ok(!out.some((l) => l.includes('NOTES.md')), 'other root files are not part of the copy');
  for (const expected of ['safety/s.json: Sprint-1/planner has changed', 'prompts/new.txt: new in Sprint-1/planner', 'examples/A.E01.json: no longer in Sprint-1/planner', 'README.md: Sprint-1/planner has changed']) {
    assert.ok(out.some((l) => l.includes(expected)), expected);
  }
});

test('outside the MedJourney tree: warns, skips the source half, still checks the copy', (t) => {
  const out = capture(t);
  const { app } = makeTree('moved');
  assert.equal(copy(app), 0);
  const elsewhere = join(base, 'elsewhere', 'app');
  cpSync(app, elsewhere, { recursive: true });
  assert.equal(findSourceRoot(elsewhere), null);
  assert.equal(check(elsewhere), 0);
  assert.ok(out.some((l) => l.startsWith('WARN: Sprint-1/planner not found')));
  writeFileSync(join(elsewhere, 'contracts/v1.4/schemas/A.v1.json'), '{}\n');
  assert.equal(check(elsewhere), 1);
});

test('a missing or malformed manifest blocks', (t) => {
  const out = capture(t);
  const { app } = makeTree('nomanifest');
  assert.equal(check(app), 1);
  assert.equal(copy(app), 0);
  writeFileSync(join(app, 'contracts/v1.4/MANIFEST.json'), '{"manifest_version":2}');
  assert.equal(check(app), 1);
  assert.ok(out.some((l) => l.includes('manifest_version must be 1')));
});

test('--api copies and checks the API contract (Sprint-2/api: schemas, examples, api-contract-v1.md) on its own manifest (T-038)', (t) => {
  const out = capture(t);
  const { root, app } = makeTree('api');
  const api = join(root, 'Sprint-2', 'api');
  for (const [rel, text] of Object.entries({ 'schemas/PlanEvent.v1.json': '{"$id":"PlanEvent.v1.json"}\n', 'examples/PlanEvent.E01.json': '[]\n', 'api-contract-v1.md': '# api\n', 'check.py': 'not frozen\n' })) {
    mkdirSync(join(api, rel, '..'), { recursive: true });
    writeFileSync(join(api, rel), text);
  }
  assert.deepEqual([specFor([]), specFor(['--evals']), specFor(['--api', '--copy']), specFor(['--api', '--evals'])], [CONTRACTS_SPEC, EVALS_SPEC, API_SPEC, null]);
  assert.equal(main(['--api', '--copy'], app), 0);
  assert.deepEqual([...readContractFiles(join(app, 'contracts/api-v1.1'), API_SPEC).keys()].sort(), ['api-contract-v1.md', 'examples/PlanEvent.E01.json', 'schemas/PlanEvent.v1.json']);
  assert.equal(main(['--api'], app), 0);
  assert.ok(out.some((l) => l.includes('API contract manifest: contracts/api-v1.1 matches MANIFEST.json and Sprint-2/api')), out.join('\n'));
  writeFileSync(join(api, 'api-contract-v1.md'), '# api, edited\n');
  assert.equal(main(['--api'], app), 1, 'a changed contract text is drift');
  assert.equal(main(['--api', '--evals'], app), 2);
  assert.equal(main(['--api', '--copy'], app), 1, 'a frozen copy is never refreshed');
});
