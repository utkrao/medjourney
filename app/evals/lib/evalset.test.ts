// WP-09: the in-repo eval-set copy, its manifest and drift check (WP-02's rules with
// EVALS_SPEC), the per-file hash check, and the repointed test reader.

import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test, type TestContext } from 'node:test';
import { check, copy, findSourceRoot, readContractFiles } from '../../scripts/check-manifest.ts';
import { buildManifest, CONTRACTS_SPEC, EVALS_SPEC, EVALSET_VERSION, isContractPath, parseManifest, serialiseManifest } from '../../scripts/lib/manifest.ts';
import { EVALS_DIR, findEvalsDir, readEval } from '../../src/core/test-support/planner-evals.ts';
import { REPO_ROOT } from './context.ts';
import { EVALS_DIR_DEFAULT, fixturePaths, FixtureHashError, openEvalSet, scenarioOrder } from './evalset.ts';

const base = mkdtempSync(join(tmpdir(), 'mj-evalset-'));
after(() => rmSync(base, { recursive: true, force: true }));

function capture(t: TestContext): string[] {
  const lines: string[] = [];
  t.mock.method(console, 'log', (...a: unknown[]) => lines.push(a.join(' ')));
  t.mock.method(console, 'error', (...a: unknown[]) => lines.push(a.join(' ')));
  return lines;
}

describe('the in-repo copy evals/v1.4.1', () => {
  test('its manifest lists all 293 files of eval set v1.4.1 (208 scenarios, 41 fixtures, 41 mocks, 3 root files: H-8), with the eval-set version', () => {
    const set = openEvalSet();
    assert.equal(set.manifest.evalset_version, EVALSET_VERSION);
    assert.equal(set.manifest.source, 'Sprint-1/planner/evals');
    assert.deepEqual(set.manifest.folders, ['scenarios', 'fixtures']);
    const paths = set.manifest.files.map((f) => f.path);
    assert.equal(paths.length, 293);
    assert.equal(paths.filter((p) => p.startsWith('scenarios/')).length, 208);
    assert.equal(paths.filter((p) => p.startsWith('fixtures/mock/')).length, 41);
    assert.deepEqual(paths.filter((p) => !p.includes('/')), ['README.md', 'coverage.md', 'human-rubric.md']);
    assert.equal(set.scenarioFiles().length, 208);
  });

  test('every fixture a scenario names is in the manifest', () => {
    const set = openEvalSet();
    const listed = new Set(set.manifest.files.map((f) => f.path));
    for (const f of set.scenarioFiles()) for (const p of fixturePaths(set.read(`scenarios/${f}`) as never)) assert.ok(listed.has(p), `${f}: ${p}`);
  });

  test('the repointed test reader finds this repository\'s copy and never walks out of app/', () => {
    assert.equal(EVALS_DIR, EVALS_DIR_DEFAULT);
    assert.ok(EVALS_DIR?.startsWith(REPO_ROOT));
    assert.equal((readEval('scenarios/E01.json') as { id: string }).id, 'E01');
    // From a folder with a package.json and no copy, the walk stops there (the repository root).
    const lone = join(base, 'lone', 'src', 'x');
    mkdirSync(lone, { recursive: true });
    writeFileSync(join(base, 'lone', 'package.json'), '{}\n');
    assert.equal(findEvalsDir(lone), null);
  });

  test('scenario order: E01 < E01b < E02 < E100', () => {
    assert.deepEqual(['E100.json', 'E02.json', 'E01b.json', 'E01.json'].sort((a, b) => scenarioOrder(a) - scenarioOrder(b)), ['E01.json', 'E01b.json', 'E02.json', 'E100.json']);
  });
});

describe('fixture hash check (evals README §2.2 step 1, §11)', () => {
  const copyTree = (name: string): string => {
    const dir = join(base, name);
    cpSync(EVALS_DIR_DEFAULT, dir, { recursive: true });
    return dir;
  };

  test('a changed byte in a fixture is refused before the harness reads it', () => {
    const dir = copyTree('edited');
    const file = join(dir, 'fixtures', 'cs_ccu_tkr_bd_base.json');
    writeFileSync(file, readFileSync(file, 'utf8').replace('"as_of": "2027-07-01"', '"as_of": "2027-07-02"'));
    const set = openEvalSet(dir);
    assert.throws(() => set.read('fixtures/cs_ccu_tkr_bd_base.json'), (e: unknown) => e instanceof FixtureHashError && /SHA-256 differs/.test((e as Error).message));
    assert.equal((set.read('fixtures/cs_ccu_tkr_np.json') as { synthetic: boolean }).synthetic, true, 'an untouched fixture still reads');
  });

  test('an unlisted or missing file is refused', () => {
    const dir = copyTree('unlisted');
    writeFileSync(join(dir, 'fixtures', 'cs_new.json'), '{}\n');
    rmSync(join(dir, 'fixtures', 'cs_ccu_tkr_np.json'));
    const set = openEvalSet(dir);
    assert.throws(() => set.read('fixtures/cs_new.json'), /not listed/);
    assert.throws(() => set.read('fixtures/cs_ccu_tkr_np.json'), /missing/);
  });
});

// The drift check against the real Sprint-1/planner/evals is check.sh's eval-set manifest step;
// these tests use throwaway trees, so no test reads eval data outside app/.
describe('manifest and drift check for the eval set (scripts/check-manifest.ts --evals, EVALS_SPEC)', () => {
  function makeTree(name: string): { app: string; evals: string } {
    const root = join(base, name);
    const evals = join(root, 'Sprint-1', 'planner', 'evals');
    for (const [rel, text] of Object.entries({ 'scenarios/E01.json': '{"id":"E01"}\n', 'fixtures/cs_a.json': '{}\n', 'fixtures/mock/pc_a.json': '{}\n', 'README.md': '# eval README\n', 'NOTES.md': '# not copied\n' })) {
      mkdirSync(join(evals, rel, '..'), { recursive: true });
      writeFileSync(join(evals, rel), text);
    }
    mkdirSync(join(root, 'Sprint-1', 'planner', 'schemas'), { recursive: true });
    const app = join(root, 'app');
    mkdirSync(app, { recursive: true });
    return { app, evals };
  }

  test('copy writes scenarios, fixtures and the README (H-8; not other root files) and a manifest; check passes; a frozen copy is not refreshed', (t) => {
    const out = capture(t);
    const { app } = makeTree('fresh');
    assert.notEqual(findSourceRoot(app, EVALS_SPEC), null);
    assert.equal(copy(app, EVALS_SPEC), 0);
    assert.deepEqual([...readContractFiles(join(app, 'evals/v1.4.1'), EVALS_SPEC).keys()].sort(), ['README.md', 'fixtures/cs_a.json', 'fixtures/mock/pc_a.json', 'scenarios/E01.json']);
    assert.equal(check(app, EVALS_SPEC), 0);
    assert.ok(out.some((l) => l.includes('eval-set manifest: evals/v1.4.1 matches MANIFEST.json and Sprint-1/planner/evals')), out.join('\n'));
    assert.equal(copy(app, EVALS_SPEC), 1);
  });

  test('an edited copy and drift in Sprint-1/planner/evals both fail the check', (t) => {
    const out = capture(t);
    const { app, evals } = makeTree('drift');
    assert.equal(copy(app, EVALS_SPEC), 0);
    writeFileSync(join(app, 'evals/v1.4.1/scenarios/E01.json'), '{"id":"E02"}\n');
    assert.equal(check(app, EVALS_SPEC), 1);
    assert.ok(out.some((l) => l.startsWith('BLOCKED: scenarios/E01.json: copy differs from MANIFEST.json')));
    writeFileSync(join(app, 'evals/v1.4.1/scenarios/E01.json'), '{"id":"E01"}\n');
    assert.equal(check(app, EVALS_SPEC), 0);
    writeFileSync(join(evals, 'README.md'), '# eval README, edited\n');
    assert.equal(check(app, EVALS_SPEC), 1, 'review H-8: an edit to the eval README is drift now');
    assert.ok(out.some((l) => l.includes('README.md: Sprint-1/planner/evals has changed since the copy')));
    writeFileSync(join(evals, 'README.md'), '# eval README\n');
    writeFileSync(join(evals, 'fixtures/cs_b.json'), '{}\n');
    assert.equal(check(app, EVALS_SPEC), 1);
    assert.ok(out.some((l) => l.includes('fixtures/cs_b.json: new in Sprint-1/planner/evals, not in the copy (drift)')));
  });

  test('the eval spec and the contracts spec keep their own folders and version keys', () => {
    assert.equal(isContractPath('scenarios/E01.json', EVALS_SPEC), true);
    assert.equal(isContractPath('scenarios/E01.json', CONTRACTS_SPEC), false);
    assert.equal(isContractPath('schemas/A.v1.json', EVALS_SPEC), false);
    const m = buildManifest(new Map([['scenarios/E01.json', new TextEncoder().encode('{}')]]), EVALS_SPEC);
    assert.deepEqual(Object.keys(m), ['manifest_version', 'evalset_version', 'source', 'folders', 'note', 'files']);
    assert.throws(() => parseManifest(serialiseManifest(m)), /contracts_version is undefined/);
    assert.equal(parseManifest(serialiseManifest(m), EVALS_SPEC).evalset_version, EVALSET_VERSION);
  });

});
