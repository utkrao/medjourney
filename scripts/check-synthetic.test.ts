// End-to-end tests for scripts/check-synthetic.ts on a throwaway tree in the OS temp
// folder. Bad values are assembled at run time; the hospital list is invented.

import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test, type TestContext } from 'node:test';
import { loadHospitalTokens, main } from './check-synthetic.ts';
import { repoRoot } from './lib/repo.ts';

const base = mkdtempSync(join(tmpdir(), 'mj-synthetic-'));
after(() => rmSync(base, { recursive: true, force: true }));

function capture(t: TestContext): string[] {
  const lines: string[] = [];
  t.mock.method(console, 'log', (...a: unknown[]) => lines.push(a.join(' ')));
  t.mock.method(console, 'error', (...a: unknown[]) => lines.push(a.join(' ')));
  return lines;
}

function makeApp(name: string, withHospitalLists: boolean): string {
  const root = join(base, name);
  const app = join(root, 'app');
  for (const rel of ['safety/lexicons.v0.json', 'schemas/CandidateSet.v1.json']) {
    mkdirSync(join(app, 'contracts/v1.5.1', rel, '..'), { recursive: true });
    copyFileSync(join(repoRoot, 'contracts/v1.5.1', rel), join(app, 'contracts/v1.5.1', rel));
  }
  mkdirSync(join(app, 'fixtures'), { recursive: true });
  writeFileSync(join(app, 'fixtures', '.gitkeep'), '');
  if (withHospitalLists) {
    mkdirSync(join(root, 'Phase-0'), { recursive: true });
    writeFileSync(join(root, 'Phase-0/06-Mumbai-Hospital-Targets.md'), '| # | Hospital |\n|---|---|\n| 1 | **Testwell Hospital, Sometown** |\n');
    writeFileSync(join(root, 'Phase-0/07-Kolkata-Hospital-Targets.md'), '| # | Hospital |\n|---|---|\n| 1 | **Quillmark Hospital** |\n');
  }
  return app;
}

test('a clean tree passes, and the lists are found by walking up', (t) => {
  const out = capture(t);
  const app = makeApp('clean', true);
  writeFileSync(join(app, 'fixtures/ok.json'), JSON.stringify({ schema_version: 'CandidateSet.v1', synthetic: true, phone: '+880 1700-000000', name: 'Test Hospital T01 (synthetic)' }));
  writeFileSync(join(app, 'fixtures/ok.md'), 'Call 0700 000 000. My name is Test Person.\n');
  assert.deepEqual(loadHospitalTokens(app), { tokens: ['quillmark', 'testwell'], missing: [] });
  assert.equal(main(app), 0);
  assert.ok(out.some((l) => l.includes('; 0 violations')), out.join('\n'));
});

test('planted bad values fail with their file, location and rule', (t) => {
  const out = capture(t);
  const app = makeApp('bad', true);
  const phone = `+254 7${'1'.repeat(8)}`;
  writeFileSync(join(app, 'fixtures/bad.json'), JSON.stringify({ schema_version: 'CandidateSet.v1', contact: phone, hospitals: [{ display_name: 'Testwell Hospital' }] }));
  writeFileSync(join(app, 'fixtures/bad.txt'), `ok line\npassport A${'1'.repeat(8)}\n`);
  assert.equal(main(app), 1);
  const blocked = out.filter((l) => l.startsWith('BLOCKED:'));
  assert.deepEqual(blocked.map((l) => l.split(': ').slice(1, 3).join(': ')), [
    'fixtures/bad.json:$.contact: phone',
    'fixtures/bad.json:$.hospitals[0].display_name: real-hospital-name',
    'fixtures/bad.json:$: synthetic-flag',
    'fixtures/bad.txt:2: document-number', // RD-001: keyword "passport" + number
    'fixtures/bad.txt:2: document-number', // RD-003: passport shape
  ]);
  assert.ok(out.some((l) => l.includes('5 violation(s)')));
});

test('outside the MedJourney tree: warns about the hospital lists, still checks the rest', (t) => {
  const out = capture(t);
  const app = makeApp('nolists', false);
  assert.equal(main(app), 0);
  assert.equal(out.filter((l) => l.startsWith('WARN: Phase-0/')).length, 2);
});

test('binary and invalid JSON files fail closed; a missing lexicon blocks', (t) => {
  const out = capture(t);
  const app = makeApp('unreadable', true);
  writeFileSync(join(app, 'fixtures/blob.bin'), Uint8Array.from([0, 1, 2]));
  writeFileSync(join(app, 'fixtures/broken.json'), '{');
  assert.equal(main(app), 1);
  assert.ok(out.some((l) => l.includes('fixtures/blob.bin: unreadable: binary file')));
  assert.ok(out.some((l) => l.includes('fixtures/broken.json: unreadable: invalid JSON')));
  rmSync(join(app, 'contracts/v1.5.1/safety/lexicons.v0.json'));
  assert.equal(main(app), 1);
  assert.ok(out.some((l) => l.includes('lexicons.v0.json not found')));
});
