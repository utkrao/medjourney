// The renderer's catalogue strings are verbatim copies of contracts/v1.5.4/safety/notice-templates.md (C-10).

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { ASSUMPTION_CODES, ITEM_KEYS, LABEL_CODES, MISSING_FIELDS, NOTICE_CODES, WARNING_CODES } from '../contracts/types/common.ts';
import { SCREEN_NOTICE_TEMPLATES } from '../safety/notices.ts';
import { CONTRACTS_DIR } from '../test-support/contracts.ts';
import { ASSUMPTION_TEMPLATES, CATALOGUE_INLINE, CATALOGUE_TABLES, chipText, FLAG_TEMPLATES, HEADLINE_TEMPLATES, LABEL_CHIPS, missingTemplate, NOTICE_TEMPLATES, PROGRESS_LABELS, PROGRESS_TEMPLATES, text, titleTemplate, TURN_NOTICE_TEMPLATES, WARNING_CHIP_TEMPLATES } from './catalogue.ts';

const lines = readFileSync(join(CONTRACTS_DIR, 'safety', 'notice-templates.md'), 'utf8').split('\n');

/** The cells of a Markdown table row, trimmed (the empty ends removed). */
const cells = (row: string): string[] => row.split('|').slice(1, -1).map((c) => c.trim());

/**
 * The one row that defines a template ID: its first cell is the ID, or (catalogue §4) its "Headline template ID" cell is.
 * Other rows may only cite the ID (the slot table cites ntc_emergency.v2; the changelog cites many); they never count (review Y-2).
 */
function definingRow(rows: readonly string[], id: string): string | null {
  const key = `\`${id}\``;
  const found = rows.filter((l) => l.startsWith('|') && (cells(l)[0] === key || (id.startsWith('hdl_') && cells(l)[3] === key)));
  return found.length === 1 ? (found[0] as string) : null;
}

describe('catalogue strings equal notice-templates.md (contracts v1.5)', () => {
  test('every table string is a cell of the row that defines its template ID', () => {
    const problems: string[] = [];
    for (const [id, value] of Object.entries(CATALOGUE_TABLES)) {
      const row = definingRow(lines, id);
      if (row === null) problems.push(`${id}: no defining row (or more than one)`);
      else if (!cells(row).includes(value)) problems.push(`${id}: text differs`);
    }
    assert.deepEqual(problems, []);
  });

  test('PC-3 (WP-16): each progress template is its defining row: template ID, label key, active text, done text', () => {
    assert.deepEqual(Object.keys(PROGRESS_TEMPLATES), [...PROGRESS_LABELS]);
    for (const label of PROGRESS_LABELS) {
      const t = PROGRESS_TEMPLATES[label];
      assert.deepEqual(cells(definingRow(lines, t.template_id) ?? ''), [`\`${t.template_id}\``, label, t.text, t.done_text], label);
    }
  });

  test('T-032b review Y-2: a row that only cites an ID (slot table, changelog) never stands in for its defining row', () => {
    const sample = [
      '| `[EMERGENCY NUMBER]` | Config | Fills the sentence of `ntc_emergency.v2` | Old text |',
      '| `ntc_emergency.v2` | EMERGENCY | When | Effect | New text | [BN pending] |',
      '| `lbl_custom.v1` | CUSTOM | Changed by you | `hdl_custom.v1` | {{hospital:H}}: your changed plan |',
    ];
    assert.equal(definingRow(sample, 'ntc_emergency.v2'), sample[1]);
    assert.equal(cells(definingRow(sample, 'ntc_emergency.v2') ?? '').includes('Old text'), false, 'the citing row\'s cell is not accepted');
    assert.equal(definingRow(sample, 'hdl_custom.v1'), sample[2], 'a headline is defined by the label row\'s headline-ID cell');
    assert.equal(definingRow([...sample, sample[1] as string], 'ntc_emergency.v2'), null, 'two defining rows are ambiguous');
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

  test('the maps cover every code: notices 26 (+2 TURN templates; v1.5 Q17), assumptions 23, missing fields 10, labels 7, item titles 18, warning chips 27', () => {
    for (const code of NOTICE_CODES) assert.ok(CATALOGUE_TABLES[NOTICE_TEMPLATES[code]], code);
    for (const id of Object.values(TURN_NOTICE_TEMPLATES)) assert.ok(CATALOGUE_TABLES[id as string], id);
    for (const code of WARNING_CODES) assert.ok(WARNING_CHIP_TEMPLATES[code].startsWith('chip_'), code);
    assert.equal(WARNING_CODES.filter((c) => chipText(c) !== null).length, 19, 'chips with a text (v1.4: VISA_LEAD_NOT_MET has one); the other 8 are never shown or notice only');
    for (const code of ASSUMPTION_CODES) assert.ok(CATALOGUE_TABLES[ASSUMPTION_TEMPLATES[code]], code);
    for (const field of MISSING_FIELDS) assert.ok(CATALOGUE_TABLES[missingTemplate(field)], field);
    for (const label of LABEL_CODES) assert.ok(CATALOGUE_TABLES[HEADLINE_TEMPLATES[label]], label);
    for (const key of ITEM_KEYS) assert.ok(CATALOGUE_INLINE[titleTemplate(key)], key);
    assert.deepEqual([NOTICE_CODES.length, ASSUMPTION_CODES.length, MISSING_FIELDS.length, LABEL_CODES.length, ITEM_KEYS.length, WARNING_CODES.length], [26, 23, 10, 7, 18, 27]);
  });

  test('the screen notices of WP-06 use the same template IDs', () => {
    for (const [code, id] of Object.entries(SCREEN_NOTICE_TEMPLATES)) assert.equal(NOTICE_TEMPLATES[code as keyof typeof NOTICE_TEMPLATES], id, code);
  });

  test('text() throws for an unknown template', () => {
    assert.throws(() => text('ntc_unknown.v1'), RangeError);
  });
});

describe('label chips and flag words (WP-16 part 2: PlanDiff texts, T-042b)', () => {
  test('LABEL_CHIPS equal the label table\'s chip cell; FLAG_TEMPLATES cover every item flag and resolve to catalogue text', () => {
    const lines = readFileSync(join(CONTRACTS_DIR, 'safety', 'notice-templates.md'), 'utf8').split('\n');
    for (const [code, chip] of Object.entries(LABEL_CHIPS)) {
      const row = lines.find((l) => l.startsWith('| `lbl_') && l.includes(`| ${code} |`)) ?? '';
      assert.equal(row.split('|').map((c) => c.trim())[3], chip, code);
    }
    for (const [flag, id] of Object.entries(FLAG_TEMPLATES)) assert.ok(text(id).length > 0, flag);
    assert.equal(Object.keys(FLAG_TEMPLATES).length, 7);
  });
});
