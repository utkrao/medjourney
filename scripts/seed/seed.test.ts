// fixtures/seed/ checks (WP-11, T-024): one file per template, every record synthetic,
// the synthetic-data rule passes, the rows fit the migrations' tables, the files match
// the converter's output, and the CLI writes nothing when a template has an error.

import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test, type TestContext } from 'node:test';
import { loadHospitalTokens } from '../check-synthetic.ts';
import { sha256 } from '../lib/manifest.ts';
import { repoRoot, walkFiles } from '../lib/repo.ts';
import { compileRules, type Lexicon, scanJson } from '../lib/synthetic.ts';
import { apply, emptySchema, parseSql } from '../../db/test-support/sql.ts';
import { convertTemplates, isSourceReference, SEED_FORMAT, type SeedFile, serialiseSeed, TABLE_SPECS } from './convert.ts';
import { findTemplates, main, readTemplates, referenceClashes, SEED_DIR } from './seed.ts';

const seedDir = join(repoRoot, SEED_DIR);
const seedFiles = readdirSync(seedDir).filter((f) => f.endsWith('.json')).sort();
const load = (f: string): SeedFile => JSON.parse(readFileSync(join(seedDir, f), 'utf8')) as SeedFile;
const byTable = new Map(seedFiles.map((f) => [load(f).table, load(f)]));

const base = mkdtempSync(join(tmpdir(), 'mj-seed-'));
after(() => rmSync(base, { recursive: true, force: true }));

function quiet(t: TestContext): string[] {
  const lines: string[] = [];
  t.mock.method(console, 'log', (...a: unknown[]) => lines.push(a.join(' ')));
  t.mock.method(console, 'error', (...a: unknown[]) => lines.push(a.join(' ')));
  return lines;
}

describe('fixtures/seed', () => {
  test('one file per template table, named <table>.json, nothing else', () => {
    assert.deepEqual(seedFiles, TABLE_SPECS.map((s) => `${s.table}.json`).sort());
    for (const f of seedFiles) assert.equal(load(f).table, f.replace(/\.json$/, ''));
  });

  test('every file and every record is marked synthetic: true', () => {
    for (const f of seedFiles) {
      const file = load(f);
      assert.equal(file.seed_format, SEED_FORMAT);
      assert.equal(file.synthetic, true, f);
      for (const row of file.rows) assert.equal(row['synthetic'], true, `${f}: ${JSON.stringify(row).slice(0, 60)}`);
    }
  });

  test('the synthetic-data rule passes: no real names, numbers or hospital names (contracts README §3, Phase-0/06, /07)', () => {
    const lexicon = JSON.parse(readFileSync(join(repoRoot, 'contracts/v1.5.2/safety/lexicons.v0.json'), 'utf8')) as Lexicon;
    const { tokens } = loadHospitalTokens(repoRoot);
    const rules = compileRules(lexicon, tokens);
    const findings = seedFiles.flatMap((f) => scanJson(load(f), `${SEED_DIR}/${f}`, rules));
    assert.deepEqual(findings, []);
  });

  test('review B-11 (T-030): every ACTIVE hub and every active package fee carries source_ref and verified_at (CandidateSet.v1 needs both)', () => {
    const missing: string[] = [];
    for (const row of load('hubs.json').rows) if (row['status'] === 'ACTIVE' && (row['source_ref'] == null || row['verified_at'] == null)) missing.push(`hub ${String(row['code'])}`);
    for (const row of load('package_prices.json').rows) if (row['active'] === true && (row['source_ref'] == null || row['verified_at'] == null)) missing.push(`fee ${String(row['id'])}`);
    assert.deepEqual(missing, []);
    assert.ok(load('hubs.json').rows.some((r) => r['status'] === 'ACTIVE'), 'the seed has active hubs to check');
  });

  test("review H-7 (T-035): the seed's own verified rows pass the D-2 source rule (ACTIVE hubs, active package fees, VERIFIED hospitals)", () => {
    const rows = [
      ...load('hubs.json').rows.filter((r) => r['status'] === 'ACTIVE').map((r) => [`hub ${String(r['code'])}`, r['source_ref']] as const),
      ...load('package_prices.json').rows.filter((r) => r['active'] === true).map((r) => [`fee ${String(r['id'])}`, r['source_ref']] as const),
      ...load('hospitals.json').rows.filter((r) => r['verification_status'] === 'VERIFIED').map((r) => [`hospital ${String(r['id'])}`, r['source_ref']] as const),
    ];
    assert.ok(rows.length >= 9, `${rows.length} rows checked (2 hubs and 7 fees at least)`);
    assert.deepEqual(rows.filter(([, source]) => typeof source !== 'string' || !isSourceReference(source)).map(([what]) => what), []);
  });

  test('hospitals are placeholders only: hosp_<hub>_Snn and "Test Hospital Snn (synthetic)", no contacts (D-3: the seed has its own S scope)', () => {
    const rows = byTable.get('hospitals')?.rows ?? [];
    assert.ok(rows.length > 0);
    for (const r of rows) {
      assert.match(String(r['id']), /^hosp_[a-z]{3}_S[0-9]{2}$/);
      assert.match(String(r['display_name']), /^Test Hospital S[0-9]{2} \(synthetic\)$/);
      assert.equal(String(r['id']).slice(-3), String(r['display_name']).slice(14, 17));
      for (const k of ['legal_name', 'address', 'intl_desk_contact']) assert.ok(!(k in r), k);
      assert.deepEqual(r['accreditations'], []);
    }
  });

  test('review D-3 (T-024): no placeholder ID of the seed names a record in the contracts examples or the eval set', () => {
    // Every string value in contracts/v1.5.2/examples and evals/v1.4.1 (scenarios and fixtures).
    const strings = new Set<string>();
    const collect = (v: unknown): void => {
      if (typeof v === 'string') strings.add(v);
      else if (Array.isArray(v)) v.forEach(collect);
      else if (v !== null && typeof v === 'object') Object.values(v).forEach(collect);
    };
    for (const dir of [join(repoRoot, 'contracts', 'v1.5.2', 'examples'), join(repoRoot, 'evals', 'v1.4.1')]) {
      for (const rel of walkFiles(dir)) if (rel.endsWith('.json')) collect(JSON.parse(readFileSync(join(dir, rel), 'utf8')));
    }
    assert.ok(strings.has('hosp_ccu_T01'), 'the contract and eval hospitals are scanned');
    const placeholders = ['hospitals', 'partner_orgs', 'procedure_protocols', 'hospital_packages', 'rate_cards'].flatMap((t) => (byTable.get(t)?.rows ?? []).map((r) => String(r['id'])));
    assert.ok(placeholders.length > 0);
    assert.deepEqual(placeholders.filter((id) => strings.has(id)), []);
  });
});

describe('review K-10 (T-040; T-042c): one set per database', () => {
  test('the seed and the contract and eval fixtures share reference IDs; these clash in content, so WP-14 loads one set per database', () => {
    const fixtures: Record<string, unknown>[] = [];
    const collect = (v: unknown): void => {
      if (Array.isArray(v)) v.forEach(collect);
      else if (v !== null && typeof v === 'object') {
        if (typeof (v as { id?: unknown }).id === 'string') fixtures.push(v as Record<string, unknown>);
        Object.values(v).forEach(collect);
      }
    };
    for (const dir of [join(repoRoot, 'contracts', 'v1.5.2', 'examples'), join(repoRoot, 'evals', 'v1.4.1')]) {
      for (const rel of walkFiles(dir)) if (rel.endsWith('.json')) collect(JSON.parse(readFileSync(join(dir, rel), 'utf8')));
    }
    const seedRows = [...byTable.values()].flatMap((t) => t.rows as Record<string, unknown>[]);
    const shared = [...new Set(seedRows.map((r) => String(r['id'])).filter((id) => fixtures.some((f) => f['id'] === id)))].sort();
    assert.deepEqual(shared.filter((id) => !/^(visa_[a-z]{2}_v\d+|pkgfee_[A-Z]+(_[A-C])?)$/.test(id)), [], 'only reference rows (visa rules, package fees) share IDs; placeholders never do (D-3)');
    assert.deepEqual(referenceClashes(seedRows, fixtures), [
      { id: 'visa_bd_v1', fields: ['attendant_scheme_note'] },
      { id: 'visa_ke_v1', fields: ['extension_note', 'validity_note'] },
      { id: 'visa_lk_v1', fields: ['extension_note', 'validity_note'] },
    ]);
  });
});

describe('seed rows fit the migrations (static; WP-14 loads them)', () => {
  const schema = emptySchema();
  const migrations = join(repoRoot, 'db', 'migrations');
  const problems = readdirSync(migrations).filter((f) => f.endsWith('.up.sql')).sort().flatMap((f) => apply(schema, parseSql(readFileSync(join(migrations, f), 'utf8')), f));

  test('the migrations parse cleanly', () => {
    assert.deepEqual(problems, []);
  });

  test('every row key is a column of its table (except the synthetic marker), and every required column is filled', () => {
    for (const [name, file] of byTable) {
      const table = schema.tables.get(name);
      assert.ok(table !== undefined, `no table ${name} in db/migrations`);
      const columns = new Map(table.columns.map((c) => [c.name, c]));
      const required = table.columns.filter((c) => c.notNull && !c.hasDefault && !c.generated).map((c) => c.name);
      for (const row of file.rows) {
        for (const key of Object.keys(row)) {
          if (key === 'synthetic') continue;
          assert.ok(columns.has(key), `${name}: ${key} is not a column`);
          assert.ok(!(columns.get(key)?.generated ?? false), `${name}: ${key} is generated by the database`);
        }
        for (const c of required) assert.ok(row[c] !== undefined && row[c] !== null, `${name}.${c} is NOT NULL but missing in ${JSON.stringify(row).slice(0, 80)}`);
      }
    }
  });

  test('money columns are integers (minor units), and references inside the seed resolve', () => {
    for (const [name, file] of byTable) for (const row of file.rows) for (const [k, v] of Object.entries(row)) if (k.endsWith('_minor') && v !== null) assert.ok(Number.isSafeInteger(v), `${name}.${k}`);
    const hubs = new Set((byTable.get('hubs')?.rows ?? []).map((r) => r['code']));
    const countries = new Set((byTable.get('countries')?.rows ?? []).map((r) => r['iso2']));
    for (const r of byTable.get('countries')?.rows ?? []) for (const h of r['default_hubs'] as string[]) assert.ok(hubs.has(h), `countries ${r['iso2']}: hub ${h}`);
    for (const r of byTable.get('visa_rules')?.rows ?? []) assert.ok(countries.has(r['nationality_iso2']), `visa_rules ${r['id']}`);
    for (const r of byTable.get('hospitals')?.rows ?? []) assert.ok(hubs.has(r['hub_code']), `hospitals ${r['id']}`);
  });
});

describe('fixtures match the converter', () => {
  const dir = findTemplates(repoRoot);

  test('each file equals the converter output for its template (a changed template is reported, not failed)', (t) => {
    if (dir === null) {
      t.skip('Sprint-0/planner-data-templates not found above the repository');
      return;
    }
    const texts = readTemplates(dir);
    const { files, errors } = convertTemplates(texts);
    assert.deepEqual(errors, []);
    for (const fresh of files) {
      const stored = readFileSync(join(seedDir, `${fresh.table}.json`), 'utf8');
      const storedHash = (JSON.parse(stored) as SeedFile).template_sha256;
      const spec = TABLE_SPECS.find((s) => s.table === fresh.table);
      const currentHash = sha256(new TextEncoder().encode(texts.get(spec?.template ?? '') ?? ''));
      if (storedHash !== currentHash) {
        // The partnerships track edits the templates; that must not block engineering commits.
        t.diagnostic(`${fresh.table}: ${spec?.template} changed since the seed was generated: run node scripts/seed/seed.ts`);
        continue;
      }
      assert.equal(stored, serialiseSeed(fresh), `${fresh.table}.json was edited by hand or the converter changed: run node scripts/seed/seed.ts`);
    }
  });

  test('the CLI --check passes on this tree, and writes nothing when a template has an error', (t) => {
    const out = quiet(t);
    if (dir !== null) assert.equal(main(['--check']), 0, out.join('\n'));
    const bad = join(base, 'templates');
    mkdirSync(bad, { recursive: true });
    for (const spec of TABLE_SPECS) writeFileSync(join(bad, spec.template), dir === null ? 'x\n' : readFileSync(join(dir, spec.template), 'utf8'));
    writeFileSync(join(bad, 'package_prices.csv'), 'tier,variant,fee,currency,effective_from,active,notes\nESSENTIAL,A,400.001,USD,2027-06-07,true,\n');
    const target = join(base, 'out');
    assert.equal(main(['--templates', bad, '--out', target]), 1);
    assert.equal(existsSync(target), false);
    assert.ok(out.some((l) => /package_prices\.csv:2: fee: .*more decimal places than USD/.test(l)), out.join('\n'));
  });
});
