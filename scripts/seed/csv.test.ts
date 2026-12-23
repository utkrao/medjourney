import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseCsv } from './csv.ts';

test('plain rows, with the line each record starts on', () => {
  assert.deepEqual(parseCsv('a,b,c\n1,2,3\n'), [
    { line: 1, cells: ['a', 'b', 'c'] },
    { line: 2, cells: ['1', '2', '3'] },
  ]);
});

test('quoted fields hold commas, doubled quotes and line breaks', () => {
  const rows = parseCsv('id,note\nx,"a, b"\ny,"say ""hi"""\nz,"two\nlines"\nw,after\n');
  assert.deepEqual(rows.map((r) => r.cells), [['id', 'note'], ['x', 'a, b'], ['y', 'say "hi"'], ['z', 'two\nlines'], ['w', 'after']]);
  assert.deepEqual(rows.map((r) => r.line), [1, 2, 3, 4, 6]);
});

test('CRLF line ends, a byte-order mark, blank lines and a missing final newline', () => {
  assert.deepEqual(parseCsv('﻿a,b\r\n\r\n1,2\r\n\n3,4').map((r) => r.cells), [['a', 'b'], ['1', '2'], ['3', '4']]);
});

test('empty cells are kept, including trailing ones', () => {
  assert.deepEqual(parseCsv('a,b,c\n,,\n1,,\n').map((r) => r.cells), [['a', 'b', 'c'], ['', '', ''], ['1', '', '']]);
});

test('malformed quoting is an error, never a guess', () => {
  assert.throws(() => parseCsv('a,b\n1,"open\n'), /not closed/);
  assert.throws(() => parseCsv('a,b\n1,x"y\n'), /quote inside an unquoted field/);
});
