// Unit tests for the static SQL reader (T-024). The reader is test code: it backs
// db/migrations.test.ts and scripts/seed/seed.test.ts.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apply, createdObjects, droppedObjects, emptySchema, parseSql, splitStatements } from './sql.ts';

test('statements split on top-level semicolons; comments go, strings and dollar bodies become placeholders', () => {
  const raw = splitStatements("-- head; comment\ncreate type t as enum ('a;b', 'it''s');\n/* block; /* nested */ */ create function f() returns trigger language plpgsql as $$ begin; end; $$;\n");
  assert.deepEqual(raw.map((r) => r.code), ["create type t as enum ('@0', '@1')", "create function f() returns trigger language plpgsql as '@0'"]);
  assert.deepEqual(raw[0]?.strings, ['a;b', "it's"]);
  assert.equal(raw[1]?.line, 3);
});

test('create table: columns, inline and table foreign keys, checks with their strings restored', () => {
  const [s] = parseSql(`create table b (
    id text primary key,
    a_id text not null references a (id) on delete cascade,
    n numeric(18, 8),
    status text not null default 'X',
    constraint b_status check (status in ('X', 'Y')),
    constraint b_pair_fk foreign key (id, n) references c (id, n)
  );`);
  assert.equal(s?.kind, 'create-table');
  if (s?.kind !== 'create-table') return;
  assert.deepEqual(s.columns.map((c) => [c.name, c.type, c.notNull, c.hasDefault, c.references]), [
    ['id', 'text', true, false, null],
    ['a_id', 'text', true, false, 'a'],
    ['n', 'numeric(18, 8)', false, false, null],
    ['status', 'text', true, true, null],
  ]);
  assert.deepEqual(s.constraints.filter((k) => k.kind === 'foreign-key').map((k) => [k.columns, k.references]), [[['a_id'], 'a'], [['id', 'n'], 'c']]);
  assert.equal(s.constraints.find((k) => k.name === 'b_status')?.body, "check (status in ('x', 'y'))");
});

test('indexes, triggers, comments, alter and drop forms; anything else is unknown', () => {
  const kinds = parseSql(`
    create unique index i on t (coalesce(a, ''), b) where c;
    create trigger g before update or delete on t for each row execute function f();
    comment on table t is 'PD. x';
    alter table t add constraint k foreign key (a) references u (id);
    alter table t drop constraint k;
    drop function f();
    grant select on t to someone;
  `).map((s) => s.kind);
  assert.deepEqual(kinds, ['create-index', 'create-trigger', 'comment', 'add-constraint', 'drop-constraint', 'drop', 'unknown']);
});

test('the simulation rejects missing types, forward references, unsafe drops and unknown forms', () => {
  const s = emptySchema();
  assert.deepEqual(apply(s, parseSql('create table a (id text primary key, k kind_t);'), 'f'), ['f: a.k: type kind_t does not exist yet']);
  const t = emptySchema();
  apply(t, parseSql('create table a (id text primary key); create table b (id text primary key, a_id text references a (id));'), 'up');
  assert.deepEqual(apply(t, parseSql('drop table a;'), 'down'), ['down: drop table a while referenced by b']);
  assert.match(apply(emptySchema(), parseSql('vacuum;'), 'x')[0] ?? '', /statement form not recognised/);
});

test('created and dropped objects use the same notation', () => {
  const up = parseSql('create type e as enum (\'a\'); create table a (id text primary key); alter table a add constraint k check (true);');
  const down = parseSql('alter table a drop constraint k; drop table a; drop type e;');
  assert.deepEqual(createdObjects(up).sort(), droppedObjects(down).sort());
});
