// The renderer's catalogue strings are verbatim copies of contracts/v1.4/safety/notice-templates.md (C-10).

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { ASSUMPTION_CODES, ITEM_KEYS, LABEL_CODES, MISSING_FIELDS, NOTICE_CODES, WARNING_CODES } from '../contracts/types/common.ts';
import { SCREEN_NOTICE_TEMPLATES } from '../safety/notices.ts';
import { CONTRACTS_DIR } from '../test-support/contracts.ts';
import { ASSUMPTION_TEMPLATES, CATALOGUE_INLINE, CATALOGUE_TABLES, chipText, HEADLINE_TEMPLATES, missingTemplate, NOTICE_TEMPLATES, text, titleTemplate, TURN_NOTICE_TEMPLATES, WARNING_CHIP_TEMPLATES } from './catalogue.ts';

const lines = readFileSync(join(CONTRACTS_DIR, 'safety', 'notice-templates.md'), 'utf8').split('\n');

describe('catalogue strings equal notice-templates.md (contracts v1.4)', () => {
  test('every table string is a cell of the row that carries its template ID', () => {
    const problems: string[] = [];
    for (const [id, value] of Object.entries(CATALOGUE_TABLES)) {
      // A template ID can also be cited in another table (v1.4: the slot table cites ntc_emergency.v2), so any row that carries the ID and has the text as a cell counts.
      const rows = lines.filter((l) => l.startsWith('|') && l.includes(`\`${id}\``));
      if (rows.length === 0) problems.push(`${id}: no row`);
      else if (!rows.some((row) => row.split('|').map((c) => c.trim()).includes(value))) problems.push(`${id}: text differs`);
    }
    assert.deepEqual(problems, []);
  });

  test('every inline string follows its template ID on a catalogue line (then " ·", " (", "." or the line end)', () => {
    const problems: string[] = [];
    for (const [id, value] of Object.entries(CATALOGUE_INLINE)) {
      // After the ID: the text, or a source note "(…):" and then the text (the disclaimer line).
      // An ID can also be cited elsewhere (e.g. in a slot note), so any line that defines it counts.
      const rests = lines.filter((l) => l.includes(`\`${id}\``)).map((l) => l.slice(l.indexOf(`\`${id}\``) + id.length + 2).replace(/^ \([^)]*\):/, ''));
      const rest = rests.find((r) => r.startsWith(` ${value}`));
      if (rest === undefined) {
        problems.push(`${id}: ${rests.length === 0 ? 'not found' : 'text differs'}`);
        continue;
      }
      const after = rest.slice(value.length + 1);
      if (!(after === '' || after.startsWith(' ·') || after.startsWith(' (') || after.startsWith('.') || after.startsWith(':'))) problems.push(`${id}: followed by ${JSON.stringify(after.slice(0, 12))}`);
    }
    assert.deepEqual(problems, []);
  });

  test('the maps cover every code: notices 25 (+2 TURN templates), assumptions 23, missing fields 10, labels 7, item titles 18, warning chips 27', () => {
    for (const code of NOTICE_CODES) assert.ok(CATALOGUE_TABLES[NOTICE_TEMPLATES[code]], code);
    for (const id of Object.values(TURN_NOTICE_TEMPLATES)) assert.ok(CATALOGUE_TABLES[id as string], id);
    for (const code of WARNING_CODES) assert.ok(WARNING_CHIP_TEMPLATES[code].startsWith('chip_'), code);
    assert.equal(WARNING_CODES.filter((c) => chipText(c) !== null).length, 19, 'chips with a text (v1.4: VISA_LEAD_NOT_MET has one); the other 8 are never shown or notice only');
    for (const code of ASSUMPTION_CODES) assert.ok(CATALOGUE_TABLES[ASSUMPTION_TEMPLATES[code]], code);
    for (const field of MISSING_FIELDS) assert.ok(CATALOGUE_TABLES[missingTemplate(field)], field);
    for (const label of LABEL_CODES) assert.ok(CATALOGUE_TABLES[HEADLINE_TEMPLATES[label]], label);
    for (const key of ITEM_KEYS) assert.ok(CATALOGUE_INLINE[titleTemplate(key)], key);
    assert.deepEqual([NOTICE_CODES.length, ASSUMPTION_CODES.length, MISSING_FIELDS.length, LABEL_CODES.length, ITEM_KEYS.length, WARNING_CODES.length], [25, 23, 10, 7, 18, 27]);
  });

  test('the screen notices of WP-06 use the same template IDs', () => {
    for (const [code, id] of Object.entries(SCREEN_NOTICE_TEMPLATES)) assert.equal(NOTICE_TEMPLATES[code as keyof typeof NOTICE_TEMPLATES], id, code);
  });

  test('text() throws for an unknown template', () => {
    assert.throws(() => text('ntc_unknown.v1'), RangeError);
  });
});
