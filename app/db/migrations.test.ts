// Static tests for the WP-11 migrations (T-024). Nothing executes SQL here: no Postgres,
// no packages until WP-14 (T-052). db/test-support/sql.ts reads the files and simulates
// what a database would check (object order, foreign keys, drops), and these tests check
// the Data Model v1 tables, the §8 order, indexes and checks, the append-only protection,
// up/down symmetry, the money rule, the DM register and the synthetic-data rule.

import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { loadHospitalTokens } from '../scripts/check-synthetic.ts';
import { findUp } from '../scripts/lib/manifest.ts';
import { repoRoot, walkParent } from '../scripts/lib/repo.ts';
import { compileRules, type Lexicon, scanText } from '../scripts/lib/synthetic.ts';
import {
  APPEND_ONLY_TABLES,
  CURRENCY_ELSEWHERE,
  DATA_MODEL_TABLES,
  DEFERRED_TABLES,
  DM_REGISTER,
  DM_TABLES,
  type Evidence,
  SECTION_8_GROUPS,
  SENSITIVITY_CLASSES,
} from './test-support/schema-spec.ts';
import { apply, createdObjects, droppedObjects, emptySchema, parseSql, type Schema, type Statement, type Table } from './test-support/sql.ts';

const DIR = join(repoRoot, 'db', 'migrations');
const FILE = /^([0-9]{4})_([a-z0-9_]+)\.(up|down)\.sql$/;

const files = readdirSync(DIR).filter((f) => f !== '.gitkeep').sort();
const ups = files.filter((f) => f.endsWith('.up.sql'));
const read = (f: string): string => readFileSync(join(DIR, f), 'utf8');
const parsed = new Map<string, Statement[]>(files.filter((f) => FILE.test(f)).map((f) => [f, parseSql(read(f))]));
const stmts = (f: string): Statement[] => parsed.get(f) ?? [];

/** The schema after every up file, in order. */
function upSchema(): { schema: Schema; problems: string[] } {
  const schema = emptySchema();
  const problems: string[] = [];
  for (const f of ups) problems.push(...apply(schema, stmts(f), f));
  return { schema, problems };
}
const { schema: full, problems: upProblems } = upSchema();
const table = (name: string): Table => {
  const t = full.tables.get(name);
  assert.ok(t !== undefined, `table ${name} is not created`);
  return t;
};
const column = (t: string, c: string) => table(t).columns.find((col) => col.name === c);
const indexesOn = (t: string) => [...full.indexes.values()].filter((i) => i.table === t);

describe('files', () => {
  test('every migration file is NNNN_name.up.sql or NNNN_name.down.sql, numbered 0001, 0002, … without gaps', () => {
    assert.deepEqual(files.filter((f) => !FILE.test(f)), []);
    assert.ok(ups.length >= 8);
    ups.forEach((f, i) => assert.equal(f.slice(0, 4), String(i + 1).padStart(4, '0'), f));
  });

  test('every up has a down with the same number and name, and every down has an up', () => {
    const downs = files.filter((f) => f.endsWith('.down.sql'));
    assert.deepEqual(downs.map((f) => f.replace('.down.', '.up.')), ups);
  });

  test('each up file says it was written, not run (WP-14 runs them)', () => {
    for (const f of ups) {
      const header = read(f).split('\n').filter((l) => l.startsWith('--')).slice(0, 4).join(' ');
      assert.match(header, /not run/, `${f}: header must say the SQL has not been run`);
    }
  });
});

describe('order and symmetry (simulated, no database)', () => {
  test('every statement is a recognised form, and the ups apply in order: no forward reference, duplicate or missing type', () => {
    assert.deepEqual(upProblems, []);
  });

  test('applying every down in reverse order drops everything the ups created, with no dangling dependency', () => {
    const { schema } = upSchema();
    const problems: string[] = [];
    for (const f of [...ups].reverse()) problems.push(...apply(schema, stmts(f.replace('.up.', '.down.')), f.replace('.up.', '.down.')));
    assert.deepEqual(problems, []);
    assert.deepEqual([...schema.tables.keys()], []);
    assert.deepEqual([...schema.types.keys()], []);
    assert.deepEqual([...schema.functions], []);
    assert.equal(schema.indexes.size + schema.triggers.size, 0);
  });

  test('each down drops exactly what its own up creates, tables in reverse creation order', () => {
    for (const up of ups) {
      const down = up.replace('.up.', '.down.');
      const created = createdObjects(stmts(up));
      const dropped = droppedObjects(stmts(down));
      assert.deepEqual([...dropped].sort(), [...created].sort(), down);
      const createdTables = created.filter((o) => o.startsWith('table:'));
      const droppedTables = dropped.filter((o) => o.startsWith('table:'));
      assert.deepEqual(droppedTables, [...createdTables].reverse(), `${down}: drop tables in reverse creation order`);
      assert.ok(!stmts(down).some((s) => s.kind.startsWith('create-') || s.kind === 'add-constraint'), `${down} must not create anything`);
    }
  });

  test('a forward reference is caught by the simulation (self-test)', () => {
    const problems = apply(emptySchema(), parseSql('create table a (id text primary key, b_id text references b (id));'), 'probe');
    assert.deepEqual(problems, ['probe: a: foreign key to b before b is created']);
  });
});

describe('Data Model v1 tables and §8 order', () => {
  const created = [...full.tables.keys()];

  test('every Data Model v1 table and every DM table exists, or is deferred with a reason', () => {
    const missing = [...DATA_MODEL_TABLES, ...DM_TABLES].filter((t) => !full.tables.has(t) && DEFERRED_TABLES[t] === undefined);
    assert.deepEqual(missing, []);
    for (const [t, why] of Object.entries(DEFERRED_TABLES)) assert.ok(why.length > 10, `${t}: give a reason`);
  });

  test('no table outside the Data Model and the DM proposals', () => {
    const known = new Set([...DATA_MODEL_TABLES, ...DM_TABLES]);
    assert.deepEqual(created.filter((t) => !known.has(t)), []);
  });

  test('creation follows the §8 order: enums, reference, partners/hospitals, users/consents, plans, journeys, audit/traces', () => {
    const groupOf = new Map<string, number>();
    SECTION_8_GROUPS.forEach((g, i) => g.tables.forEach((t) => groupOf.set(t, i)));
    assert.deepEqual(created.filter((t) => !groupOf.has(t)), [], 'every table belongs to one §8 group');
    assert.equal(groupOf.size, SECTION_8_GROUPS.reduce((n, g) => n + g.tables.length, 0), 'no table in two groups');
    let last = 0;
    for (const t of created) {
      const g = groupOf.get(t) as number;
      assert.ok(g >= last, `${t} (${SECTION_8_GROUPS[g]?.group}) is created after a table of a later §8 group`);
      last = g;
    }
    // Enums first: every type is created in the first file, before any table.
    const typeFiles = ups.filter((f) => stmts(f).some((s) => s.kind === 'create-type'));
    assert.deepEqual(typeFiles, [ups[0]]);
    assert.ok(!stmts(ups[0] as string).some((s) => s.kind === 'create-table'));
  });

  test('the table list covers every table the Data Model v1 document names in §3–§5 (when the document is found)', (t) => {
    const doc = 'Sprint-0/03-Data-Model-v1.md';
    const base = findUp(repoRoot, (dir) => existsSync(join(dir, doc)), walkParent());
    if (base === null) {
      t.skip(`${doc} not found above the repository: list check skipped`);
      return;
    }
    const text = readFileSync(join(base, doc), 'utf8');
    const body = text.slice(text.indexOf('## 3.'), text.indexOf('## 6.'));
    const named = new Set<string>();
    for (const line of body.split('\n')) {
      const where = line.startsWith('### ') ? line : line.startsWith('| `') ? (line.split('|')[1] ?? '') : '';
      for (const m of where.matchAll(/`([a-z][a-z0-9_]*)`/g)) named.add(m[1] as string);
    }
    assert.ok(named.size >= 40, `found only ${named.size} table names in ${doc}`);
    assert.deepEqual([...named].filter((n) => !DATA_MODEL_TABLES.includes(n)).sort(), []);
    assert.deepEqual(DATA_MODEL_TABLES.filter((n) => !named.has(n)), []);
  });

  test('every table has a comment that starts with its Data Model §1 sensitivity class', () => {
    const cls = `(?:${SENSITIVITY_CLASSES.join('|')})`;
    const re = new RegExp(`^${cls}(?:/${cls})*(?: \\([^)]*\\))?[.,] `);
    for (const t of full.tables.values()) assert.match(t.comment ?? '', re, `${t.name}: comment on table must start with a class, e.g. "PD. …"`);
  });
});

describe('§8 indexes and checks', () => {
  test('procedure_protocols (hospital_id, procedure_code) is unique where current', () => {
    assert.ok(indexesOn('procedure_protocols').some((i) => i.unique && i.columns === 'hospital_id, procedure_code' && i.where !== null));
  });

  test('itinerary_items is indexed on option_id and on status', () => {
    const idx = indexesOn('itinerary_items').map((i) => i.columns);
    assert.ok(idx.some((c) => c.split(', ').includes('option_id')), idx.join(' | '));
    assert.ok(idx.includes('status'));
  });

  test('journeys (state, assigned_coordinator_id), rate_cards (partner_id, service, valid_until), flight_estimates (origin_iata, dest_iata, window_start)', () => {
    assert.ok(indexesOn('journeys').some((i) => i.columns === 'state, assigned_coordinator_id'));
    assert.ok(indexesOn('rate_cards').some((i) => i.columns === 'partner_id, service, valid_until'));
    assert.ok(indexesOn('flight_estimates').some((i) => i.columns === 'origin_iata, dest_iata, window_start'));
  });

  test('AC-G4: care_tasks.plan_line_ref is not null and checked non-blank; the care plan has a source document', () => {
    assert.equal(column('care_tasks', 'plan_line_ref')?.notNull, true);
    assert.ok(table('care_tasks').constraints.some((k) => k.kind === 'check' && k.body.includes('plan_line_ref')));
    assert.equal(column('care_tasks', 'care_plan_id')?.notNull, true);
    assert.equal(column('care_plans', 'source_doc_id')?.notNull, true);
  });

  test("AC-K1: flight_bookings status TICKETED requires payment_id (and a PNR and ticket numbers)", () => {
    // By name: B-10's status list also mentions 'ticketed'.
    const k = table('flight_bookings').constraints.find((c) => c.kind === 'check' && c.name === 'flight_bookings_ticketed_needs_payment' && c.body.includes("'ticketed'"));
    assert.ok(k !== undefined);
    for (const part of ['payment_id is not null', 'pnr is not null', 'ticket_numbers is not null']) assert.ok(k.body.includes(part), part);
  });

  test('AC-L2: no invoice line refers to a hospital item (type tied to the item by a composite foreign key) or a hospital supplier', () => {
    const k = table('invoice_lines').constraints;
    const fk = k.find((c) => c.kind === 'foreign-key' && c.references === 'itinerary_items');
    // B-10 adds the item's payee to the key (was item_version_id, item_id, item_type).
    assert.deepEqual(fk?.columns, ['item_version_id', 'item_id', 'item_type', 'item_pay_to']);
    const noHospital = k.find((c) => c.kind === 'check' && c.body.includes('item_type not in'));
    assert.ok(noHospital !== undefined);
    for (const type of ['hospital_consult', 'hospital_treatment']) assert.ok(noHospital.body.includes(`'${type}'`), type);
    assert.ok(k.some((c) => c.kind === 'check' && c.body.includes("supplier_ref !~* '^hosp_'")));
    // The composite key needs a matching unique constraint on the item.
    assert.ok(table('itinerary_items').constraints.some((c) => c.kind === 'unique' && c.columns.join() === 'version_id,id,type,pay_to'));
  });

  test('review B-10 (T-030), AC-L2: the item payee and the supplier type are tied in by composite keys; only MEDJOURNEY items, never a HOSPITAL partner', () => {
    const k = table('invoice_lines').constraints;
    const itemFk = k.find((c) => c.name === 'invoice_lines_item_fk');
    assert.match(itemFk?.body ?? '', /match full/, 'all four item columns set, or none: a null payee cannot skip the key');
    assert.ok(k.find((c) => c.name === 'invoice_lines_item_paid_to_medjourney')?.body.includes("item_pay_to = 'medjourney'"));
    const supplierFk = k.find((c) => c.name === 'invoice_lines_supplier_fk');
    assert.deepEqual([supplierFk?.kind, supplierFk?.references, supplierFk?.columns], ['foreign-key', 'partner_orgs', ['supplier_ref', 'supplier_type']]);
    assert.match(supplierFk?.body ?? '', /match full/);
    assert.ok(k.find((c) => c.name === 'invoice_lines_supplier_not_hospital')?.body.includes("supplier_type <> 'hospital'"));
    assert.equal(column('invoice_lines', 'supplier_type')?.type, 'partner_type');
    assert.equal(column('invoice_lines', 'item_pay_to')?.type, 'pay_to');
    assert.ok(table('partner_orgs').constraints.some((c) => c.kind === 'unique' && c.columns.join() === 'id,type'));
  });

  test('review B-10 (T-030), AC-K1: closed flight status list, typed booking state, the payment of the same journey, no blank PNR', () => {
    const fb = table('flight_bookings').constraints;
    const status = fb.find((c) => c.name === 'flight_bookings_status');
    assert.ok(status !== undefined);
    for (const v of ['requested', 'ticketed', 'confirmed', 'cancelled']) assert.ok(status.body.includes(`'${v}'`), v);
    const pay = fb.find((c) => c.name === 'flight_bookings_payment_fk');
    assert.deepEqual([pay?.references, pay?.columns], ['payment_records', ['payment_id', 'journey_id']]);
    assert.ok(table('payment_records').constraints.some((c) => c.kind === 'unique' && c.columns.join() === 'id,journey_id'));
    assert.equal(column('flight_bookings', 'payment_id')?.references, null, 'only the composite key, so another journey\'s payment is refused');
    assert.ok(fb.find((c) => c.name === 'flight_bookings_ticketed_needs_payment')?.body.includes("btrim(pnr) <> ''"));
    assert.equal(column('booking_records', 'state')?.type, 'item_status');
  });

  test('every foreign key points at the primary key or a unique constraint of its target, column for column', () => {
    const problems: string[] = [];
    for (const t of full.tables.values()) {
      for (const k of t.constraints.filter((c) => c.kind === 'foreign-key')) {
        const m = /references ([a-z_][a-z0-9_]*)(?: \(([^)]*)\))?/.exec(k.body);
        const target = full.tables.get(m?.[1] ?? '');
        if (target === undefined) continue;
        const cols = (m?.[2] ?? '').split(',').map((x) => x.trim()).filter((x) => x !== '');
        const keys = target.constraints.filter((c) => c.kind === 'primary-key' || c.kind === 'unique').map((c) => c.columns.join());
        const wanted = cols.length === 0 ? (target.constraints.find((c) => c.kind === 'primary-key')?.columns.join() ?? '') : cols.join();
        if (!keys.includes(wanted)) problems.push(`${t.name}.${k.name ?? k.columns.join()} → ${target.name} (${wanted})`);
      }
    }
    assert.deepEqual(problems, []);
  });

  test('review D-1 (T-027): a PASS_THROUGH invoice line with neither a supplier nor an item is refused', () => {
    const k = table('invoice_lines').constraints.find((c) => c.name === 'invoice_lines_pass_through_classified');
    assert.ok(k !== undefined && k.kind === 'check');
    for (const part of ["kind <> 'pass_through'", 'supplier_ref is not null', 'item_id is not null']) assert.ok(k.body.includes(part), part); // the reader lower-cases bodies
  });

  test('C-12: margin_minor stays null in item costs and invoice lines', () => {
    assert.ok(table('itinerary_items').constraints.some((c) => c.name === 'itinerary_items_margin_null_c12' && c.body.includes("'margin_minor'")));
    assert.ok(table('invoice_lines').constraints.some((c) => c.name === 'invoice_lines_margin_null_c12' && c.body.includes('margin_minor is null')));
  });

  test('no source, no row: ACTIVE or VERIFIED planner data needs a source and a verification date', () => {
    const guarded = ['countries', 'visa_rules', 'visa_fees', 'partner_orgs', 'hospitals', 'procedure_protocols', 'rate_cards', 'hospital_packages'];
    for (const t of guarded) {
      const k = table(t).constraints.find((c) => c.kind === 'check' && /_(?:active|verified)_needs_source$/.test(c.name ?? ''));
      assert.ok(k !== undefined && k.body.includes('verified_at is not null'), t);
    }
  });
});

describe('review B-11 (T-030): no source, no row on every planner-data table the planner reads', () => {
  test('hubs, treatments, hospital_procedures and package_prices need a source and a verified date when the planner can use the row', () => {
    const want: [string, string, RegExp][] = [
      ['hubs', 'hubs_active_needs_source', /status <> 'active' or \(source_ref is not null and verified_at is not null\)/],
      ['treatments', 'treatments_supported_needs_source', /not planner_supported or \(source_ref is not null and verified_at is not null\)/],
      ['hospital_procedures', 'hospital_procedures_needs_source', /^check \(source_ref is not null and verified_at is not null\)$/],
      ['package_prices', 'package_prices_active_needs_source', /not active or \(source_ref is not null and verified_at is not null\)/],
    ];
    for (const [t, name, body] of want) assert.match(table(t).constraints.find((c) => c.name === name)?.body ?? '', body, `${t}.${name}`);
    for (const [t, c] of [['hubs', 'source_ref'], ['hubs', 'verified_at'], ['package_prices', 'verified_at']] as const) assert.notEqual(column(t, c), undefined, `${t}.${c}`);
  });

  test('planner_config (configuration, not verified data) names the source of every value; package fees are never active by default', () => {
    assert.match(table('planner_config').constraints.find((c) => c.name === 'planner_config_needs_source')?.body ?? '', /source_ref is not null/);
    assert.match(read(ups.find((f) => f.startsWith('0004')) as string), /\n {2}active boolean not null default false,\n/);
  });

  test('db/README section 4 states the rule per table', () => {
    const readme = readFileSync(join(repoRoot, 'db', 'README.md'), 'utf8');
    for (const t of ['hubs', 'treatments', 'hospital_procedures', 'package_prices', 'planner_config']) assert.match(readme, new RegExp(`\\b${t}\\b[^\\n]*(needs_source|source)`), t);
  });
});

describe('review B-8 (T-030): chat message expiry is derived from the session', () => {
  test('plan_messages has no per-row expiry column; plan_sessions holds expires_at and last_activity_at; the table comment and db/README §7 say so', () => {
    assert.equal(column('plan_messages', 'expires_at'), undefined, 'a per-row expiry would need an UPDATE of an append-only table at claim (P14)');
    assert.notEqual(column('plan_sessions', 'expires_at'), undefined);
    assert.equal(column('plan_sessions', 'last_activity_at')?.notNull, true);
    assert.match(table('plan_messages').comment ?? '', /derived from plan_sessions/);
    const readme = readFileSync(join(repoRoot, 'db', 'README.md'), 'utf8');
    const row = readme.split('\n').find((l) => l.startsWith('| Chat messages, redacted (DM-15r) |')) ?? '';
    assert.doesNotMatch(row, /plan_messages\.expires_at/);
    assert.match(row, /plan_sessions\.expires_at/);
    assert.match(row, /plan_sessions\.last_activity_at/);
  });

  test('the plan_messages cascade from plan_sessions is what removes anonymous messages', () => {
    const fk = table('plan_messages').constraints.find((k) => k.kind === 'foreign-key' && k.references === 'plan_sessions');
    assert.match(fk?.body ?? '', /on delete cascade/);
  });
});

describe('API v1.1 T05-m6: a NOTICE chat row keeps the text as shown', () => {
  test('text_shown is allowed on ASSISTANT and NOTICE rows only, and required on NOTICE rows with the template ID', () => {
    const k = table('plan_messages').constraints;
    assert.match(k.find((c) => c.name === 'plan_messages_text_shown_reply_only')?.body ?? '', /role in \('assistant', 'notice'\) or text_shown is null/);
    assert.match(k.find((c) => c.name === 'plan_messages_notice_has_template')?.body ?? '', /notice_template_id is not null and text_shown is not null/);
    assert.equal(k.some((c) => c.name === 'plan_messages_text_shown_assistant_only'), false);
  });
});

describe('append-only tables (Data Model §1, DM-15)', () => {
  const triggers = [...full.triggers.values()];
  const guards = new Set(['mj_append_only', 'mj_ai_traces_append_only']);

  test('each has a BEFORE UPDATE OR DELETE row trigger and a BEFORE TRUNCATE statement trigger on a guard function', () => {
    for (const t of APPEND_ONLY_TABLES) {
      const mine = triggers.filter((g) => g.table === t);
      assert.ok(
        mine.some((g) => g.timing === 'before' && g.level === 'row' && g.events.includes('update') && g.events.includes('delete') && guards.has(g.fn)),
        `${t}: missing the row trigger`,
      );
      assert.ok(mine.some((g) => g.timing === 'before' && g.level === 'statement' && g.events.join() === 'truncate' && guards.has(g.fn)), `${t}: missing the truncate trigger`);
      assert.match(table(t).comment ?? '', /append-only/, `${t}: the table comment must say it is append-only`);
    }
  });

  test('only those tables carry the guard, and only ai_traces has the DM-17 erasure exception', () => {
    assert.deepEqual([...new Set(triggers.filter((g) => guards.has(g.fn)).map((g) => g.table))].sort(), [...APPEND_ONLY_TABLES].sort());
    assert.deepEqual([...new Set(triggers.filter((g) => g.fn === 'mj_ai_traces_append_only').map((g) => g.table))], ['ai_traces']);
  });

  test('the guard functions reject the change unless it is an opted-in retention delete (or the ai_traces erasure)', () => {
    const guardFile = ups.find((f) => stmts(f).some((s) => s.kind === 'create-function' && s.name === 'mj_append_only')) as string;
    const sql = read(guardFile);
    assert.match(sql, /raise exception/);
    assert.match(sql, /current_setting\('mj\.retention_delete', true\) = 'on'/);
    assert.match(sql, /old\.erased_at is null/);
    assert.equal((sql.match(/return new;/g) ?? []).length, 1, 'only the ai_traces erasure branch may return NEW');
  });
});

describe('money and types (ADR-007)', () => {
  test('no float, real, double precision or money column anywhere', () => {
    for (const t of full.tables.values()) for (const c of t.columns) assert.doesNotMatch(c.type, /^(real|double precision|float|money)/, `${t.name}.${c.name}`);
  });

  test('every *_minor column is bigint, and its table has a currency (or says where it is)', () => {
    for (const t of full.tables.values()) {
      const minor = t.columns.filter((c) => c.name.endsWith('_minor'));
      for (const c of minor) assert.equal(c.type, 'bigint', `${t.name}.${c.name}`);
      if (minor.length > 0 && CURRENCY_ELSEWHERE[t.name] === undefined) {
        assert.ok(t.columns.some((c) => c.name === 'currency' || c.name.endsWith('_currency')), `${t.name} has money without a currency column`);
      }
    }
  });

  test('every enum type is Data Model §2 (with DM-6 UNKNOWN in visa_route)', () => {
    const section2 = ['item_status', 'item_flag', 'confidence', 'item_type', 'date_confidence', 'pay_to', 'journey_state', 'visa_route', 'package_tier', 'market_wave', 'consent_type', 'partner_type', 'review_state', 'plan_origin', 'severity'];
    assert.deepEqual([...full.types.keys()].sort(), [...section2].sort());
    assert.deepEqual(full.types.get('consent_type'), ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9', 'C10']);
  });
});

describe('DM-1…DM-23 register', () => {
  const holds = (e: Evidence): boolean => {
    if ('type' in e) return full.types.get(e.type)?.includes(e.value) ?? false;
    if ('columnComment' in e) return full.columnComments.get(e.columnComment)?.includes(e.contains) ?? false;
    const t = full.tables.get(e.table);
    if (t === undefined) return false;
    if ('column' in e) return t.columns.some((c) => c.name === e.column);
    if ('checkContains' in e) return t.constraints.some((c) => c.kind === 'check' && c.body.includes(e.checkContains));
    if ('commentContains' in e) return t.comment?.includes(e.commentContains) ?? false;
    return true;
  };

  test('DM-1 to DM-23 and DM-15r are each marked once', () => {
    const expected = [...Array.from({ length: 23 }, (_, i) => `DM-${i + 1}`), 'DM-15r'].sort();
    assert.deepEqual(DM_REGISTER.map((d) => d.id).sort(), expected);
  });

  test('every adopted proposal is visible in the schema; every deferred one says why', () => {
    for (const d of DM_REGISTER) {
      if (d.status === 'Adopted') {
        assert.ok(d.evidence.length > 0, d.id);
        for (const e of d.evidence) assert.ok(holds(e), `${d.id}: ${JSON.stringify(e)} not found in the migrations`);
      } else {
        assert.ok(d.summary.length > 20, `${d.id}: say why it is deferred`);
      }
    }
  });

  test('db/README.md lists the same status for every DM entry', () => {
    const readme = readFileSync(join(repoRoot, 'db', 'README.md'), 'utf8');
    const rows = new Map<string, string>();
    for (const m of readme.matchAll(/^\| (DM-[0-9]+r?) \| (Adopted|Deferred) \|/gm)) rows.set(m[1] as string, m[2] as string);
    for (const d of DM_REGISTER) assert.equal(rows.get(d.id), d.status, `${d.id} in db/README.md`);
    assert.equal(rows.size, DM_REGISTER.length);
  });
});

describe('synthetic-data rule over the SQL', () => {
  test('no real names, phone or document numbers, or real hospital names in the migration files', () => {
    const lexicon = JSON.parse(readFileSync(join(repoRoot, 'contracts/v1.5.4/safety/lexicons.v0.json'), 'utf8')) as Lexicon;
    const rules = compileRules(lexicon, loadHospitalTokens(repoRoot).tokens);
    const findings = files.flatMap((f) => read(f).split('\n').flatMap((line, i) => scanText(line, `${f}:${i + 1}`, rules)));
    assert.deepEqual(findings, []);
  });
});
