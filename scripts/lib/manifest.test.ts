import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  API_SPEC,
  buildManifest,
  compareCopyToManifest,
  compareCopyToSource,
  CONTRACTS_VERSION,
  EVALS_SPEC,
  findUp,
  firstDifference,
  isContractPath,
  parseManifest,
  serialiseManifest,
  sha256,
} from './manifest.ts';

const bytes = (s: string): Uint8Array => new TextEncoder().encode(s);
const files = (entries: Record<string, string>): Map<string, Uint8Array> => new Map(Object.entries(entries).map(([k, v]) => [k, bytes(v)]));
const SAMPLE = { 'schemas/A.v1.json': '{"a":1}\n', 'examples/invalid/B.json': '{}', 'rules/r.md': '# r\n' };

describe('manifest', () => {
  test('sha256 has the sha256: prefix and 64 hex digits', () => {
    assert.equal(sha256(bytes('')), 'sha256:e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  });

  test('only the five copied folders and the two root files belong in the copy (no evals, no OS clutter; R-5)', () => {
    for (const ok of ['schemas/A.json', 'examples/invalid/B.json', 'rules/x.md', 'safety/l.json', 'prompts/p.txt', 'README.md', 'spike-runbook.md']) assert.equal(isContractPath(ok), true, ok);
    for (const no of ['MANIFEST.json', 'NOTES.md', 'evals/E01.json', 'schemas', 'schemas/.DS_Store', 'examples/Thumbs.db', '.gitkeep', 'docs/README.md']) assert.equal(isContractPath(no), false, no);
    // Review H-8 (eval set v1.4): the eval README, coverage and rubric are frozen with the scenarios and fixtures.
    for (const ok of ['README.md', 'coverage.md', 'human-rubric.md', 'scenarios/E01.json']) assert.equal(isContractPath(ok, EVALS_SPEC), true, ok);
    for (const no of ['NOTES.md', 'spike-runbook.md', 'MANIFEST.json']) assert.equal(isContractPath(no, EVALS_SPEC), false, no);
  });

  test('the API contract copy (T-038): schemas, examples and api-contract-v1.md only, with its own version key', () => {
    for (const ok of ['schemas/PlanEvent.v1.json', 'examples/PlanView.E124-fallback-version.json', 'api-contract-v1.md']) assert.equal(isContractPath(ok, API_SPEC), true, ok);
    for (const no of ['README.md', 'rules/x.md', 'MANIFEST.json', 'schemas/.DS_Store', 'check_t032b.py']) assert.equal(isContractPath(no, API_SPEC), false, no);
    const m = buildManifest(files({ 'schemas/P.v1.json': '{}', 'api-contract-v1.md': '# api\n', 'notes.md': 'x' }), API_SPEC);
    assert.deepEqual([m.api_contract_version, m.contracts_version, m.source, m.files.map((f) => f.path)], ['api-v1.2.3', undefined, 'Sprint-2/api', ['api-contract-v1.md', 'schemas/P.v1.json']]);
    assert.deepEqual(parseManifest(serialiseManifest(m), API_SPEC), m);
    assert.throws(() => parseManifest(serialiseManifest(m)), /contracts_version is undefined/, 'a contracts check refuses the API manifest');
  });

  test('buildManifest lists contract files sorted, with sizes and hashes', () => {
    const m = buildManifest(files({ ...SAMPLE, 'MANIFEST.json': 'x', 'safety/.DS_Store': 'x' }));
    assert.equal(m.contracts_version, CONTRACTS_VERSION);
    assert.deepEqual(m.folders, ['schemas', 'examples', 'rules', 'safety', 'prompts']);
    assert.deepEqual(m.files.map((f) => f.path), ['examples/invalid/B.json', 'rules/r.md', 'schemas/A.v1.json']);
    assert.deepEqual(m.files[2], { path: 'schemas/A.v1.json', bytes: 8, sha256: sha256(bytes('{"a":1}\n')) });
  });

  test('serialise and parse round trip byte-stably', () => {
    const text = serialiseManifest(buildManifest(files(SAMPLE)));
    assert.ok(text.endsWith('}\n'));
    assert.equal(serialiseManifest(parseManifest(text)), text);
  });

  test('parseManifest rejects anything unexpected', () => {
    const good = buildManifest(files(SAMPLE));
    const variant = (patch: Record<string, unknown>) => JSON.stringify({ ...good, ...patch });
    assert.throws(() => parseManifest('[]'), /not a JSON object/);
    assert.throws(() => parseManifest(variant({ manifest_version: 2 })), /manifest_version/);
    assert.throws(() => parseManifest(variant({ contracts_version: 'v1.3' })), /expected v1\.5\.4/);
    assert.throws(() => parseManifest(variant({ files: {} })), /files must be an array/);
    assert.throws(() => parseManifest(variant({ files: [{ path: 'schemas/A.json', bytes: 1 }] })), /needs path/);
    assert.throws(() => parseManifest(variant({ files: [{ path: 'schemas/A.json', bytes: 1, sha256: 'abc' }] })), /sha256:<64 hex>/);
    const hash = sha256(bytes('x'));
    assert.throws(() => parseManifest(variant({ files: [{ path: 'evals/E.json', bytes: 1, sha256: hash }] })), /not inside a copied folder/);
    const dup = { path: 'schemas/A.json', bytes: 1, sha256: hash };
    assert.throws(() => parseManifest(variant({ files: [dup, dup] })), /listed twice/);
  });

  test('firstDifference', () => {
    assert.equal(firstDifference(bytes('abc'), bytes('abc')), -1);
    assert.equal(firstDifference(bytes('abc'), bytes('abd')), 2);
    assert.equal(firstDifference(bytes('ab'), bytes('abc')), 2);
  });
});

describe('copy against manifest', () => {
  const manifest = buildManifest(files(SAMPLE));

  test('an untouched copy has no problems; OS clutter and the manifest itself are ignored', () => {
    assert.deepEqual(compareCopyToManifest(manifest, files({ ...SAMPLE, 'safety/.DS_Store': 'x' })), []);
  });

  test('one changed byte is caught and named', () => {
    const problems = compareCopyToManifest(manifest, files({ ...SAMPLE, 'schemas/A.v1.json': '{"a":2}\n' }));
    assert.equal(problems.length, 1);
    assert.match(problems[0] ?? '', /^schemas\/A\.v1\.json: copy differs from MANIFEST\.json .*The copy is frozen: restore it$/);
  });

  test('missing and unlisted files are caught', () => {
    const { 'rules/r.md': _gone, ...rest } = SAMPLE;
    assert.deepEqual(compareCopyToManifest(manifest, files({ ...rest, 'prompts/new.txt': 'x' })), [
      'rules/r.md: listed in MANIFEST.json but missing from the copy',
      'prompts/new.txt: in the copy but not listed in MANIFEST.json',
    ]);
  });
});

describe('copy against source (Sprint-1/planner)', () => {
  const manifest = buildManifest(files(SAMPLE));
  const copy = files(SAMPLE);

  test('an unchanged source has no problems; evals/ in the source is not compared', () => {
    assert.deepEqual(compareCopyToSource(manifest, files({ ...SAMPLE, 'evals/E01.json': '{}' }), copy), []);
  });

  test('a source edit is drift, with the offset of the first differing byte', () => {
    const problems = compareCopyToSource(manifest, files({ ...SAMPLE, 'rules/r.md': '# R\n' }), copy);
    assert.deepEqual(problems, ['rules/r.md: Sprint-1/planner has changed since the copy (first difference at byte offset 2) (drift)']);
  });

  test('an edited copy (source unchanged) is located to the byte', () => {
    assert.deepEqual(compareCopyToSource(manifest, files(SAMPLE), files({ ...SAMPLE, 'rules/r.md': '# rx\n' })), [
      'rules/r.md: the copy was edited; first difference from Sprint-1/planner at byte offset 3',
    ]);
  });

  test('a file added to or removed from the source is drift', () => {
    const { 'schemas/A.v1.json': _gone, ...rest } = SAMPLE;
    assert.deepEqual(compareCopyToSource(manifest, files({ ...rest, 'safety/new.json': '{}' }), copy), [
      'schemas/A.v1.json: no longer in Sprint-1/planner (drift)',
      'safety/new.json: new in Sprint-1/planner, not in the copy (drift)',
    ]);
  });
});

describe('findUp', () => {
  const parent = (d: string): string => (d === '/' ? '/' : d.slice(0, d.lastIndexOf('/')) || '/');

  test('finds the nearest directory with the source and stops at the root', () => {
    const has = (d: string) => d === '/work/MedJourney';
    assert.equal(findUp('/work/MedJourney/app', has, parent), '/work/MedJourney');
    assert.equal(findUp('/work/MedJourney/app/.git/mj-precommit.x', has, parent), '/work/MedJourney');
    assert.equal(findUp('/elsewhere/app', has, parent), null);
  });
});
