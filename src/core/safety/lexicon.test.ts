// Lexicon compiler and normalisation (WP-06). The lexicon is read from the frozen
// contracts copy and never edited; mutations are made on deep copies.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { clone, readContract } from '../test-support/contracts.ts';
import { compileLexicon, INPUT_CATEGORIES, LexiconError, matchCategory, OUTPUT_CATEGORIES, removeCategoryMatches, type Lexicon } from './lexicon.ts';
import { digitsToAscii, digitValue, normaliseForRedaction, normaliseForScreens } from './normalise.ts';

const raw = readContract('safety/lexicons.v0.json') as Lexicon;
const lexicon = compileLexicon(raw);

describe('lexicon 0.3.0 stays UNREVIEWED (FA-8)', () => {
  test('version 0.3.0 (written for contracts v1.3, unchanged in v1.4); neither review recorded; compiled lexicon reports reviewed = false', () => {
    assert.equal(raw.lexicon_version, '0.3.0');
    assert.equal(raw.contracts_version, 'v1.3');
    assert.equal(raw.review.clinical_advisor.reviewed, false);
    assert.equal(raw.review.bengali_reviewer.reviewed, false);
    assert.match(raw.status, /NOT CLINICALLY REVIEWED/);
    assert.equal(lexicon.reviewed, false);
  });

  test('every entry is UNREVIEWED or PLACEHOLDER; PLACEHOLDER entries are skipped', () => {
    let used = 0;
    let skipped = 0;
    for (const name of [...INPUT_CATEGORIES, ...OUTPUT_CATEGORIES]) {
      for (const e of (raw.categories[name] as { entries: { status: string }[] }).entries) {
        assert.ok(e.status === 'UNREVIEWED' || e.status === 'PLACEHOLDER', `${name}: ${e.status}`);
        if (e.status === 'PLACEHOLDER') skipped++;
        else used++;
      }
      assert.equal(lexicon.categories[name].length, (raw.categories[name] as { entries: { status: string }[] }).entries.filter((e) => e.status === 'UNREVIEWED').length);
    }
    assert.equal(used + skipped, 111);
    assert.equal(skipped, 7);
    assert.equal(lexicon.redaction.length, 12);
    for (const e of raw.redaction_patterns.entries) assert.equal(e.status, 'UNREVIEWED');
  });

  test('a REVIEWED (or any unknown) status is refused until the code is changed on purpose', () => {
    const changed = clone(raw);
    (changed.categories['emergency'] as { entries: { status: string }[] }).entries[0]!.status = 'REVIEWED';
    assert.throws(() => compileLexicon(changed), (e: Error) => e instanceof LexiconError && /emergency\/EM-EN-001: unknown status "REVIEWED"/.test(e.message));
    const red = clone(raw);
    red.redaction_patterns.entries[0]!.status = 'DONE';
    assert.throws(() => compileLexicon(red), /redaction\/RD-001: unknown status/);
  });

  test('shape errors throw: unknown or missing category, unknown kind, bad regex, duplicate ID, bad class or group', () => {
    const extra = clone(raw);
    extra.categories['tourism'] = { applies_to: 'x', action: 'x', notice_code: null, entries: [] };
    assert.throws(() => compileLexicon(extra), /unknown category "tourism"/);
    const missing = clone(raw);
    delete missing.categories['number_words'];
    assert.throws(() => compileLexicon(missing), /category number_words is missing/);
    const kind = clone(raw);
    kind.categories['guarantee_request']!.entries[0]!.kind = 'glob' as 'regex';
    assert.throws(() => compileLexicon(kind), /unknown kind "glob"/);
    const bad = clone(raw);
    bad.categories['guarantee_request']!.entries[0]!.value = '(unclosed';
    assert.throws(() => compileLexicon(bad), /GR-EN-001: regex does not compile/);
    const dup = clone(raw);
    dup.categories['guarantee_request']!.entries[1]!.id = 'GR-EN-001';
    assert.throws(() => compileLexicon(dup), /GR-EN-001: duplicate entry ID/);
    const cls = clone(raw);
    cls.redaction_patterns.entries[0]!.class = 'PHONE';
    assert.throws(() => compileLexicon(cls), /unknown class "PHONE"/);
    const grp = clone(raw);
    grp.redaction_patterns.entries[0]!.replace_group = -1;
    assert.throws(() => compileLexicon(grp), /replace_group/);
    const rk = clone(raw);
    rk.redaction_patterns.entries[0]!.kind = 'phrase';
    assert.throws(() => compileLexicon(rk), /only regex entries/);
    const rre = clone(raw);
    rre.redaction_patterns.entries[0]!.value = '[';
    assert.throws(() => compileLexicon(rre), /RD-001: regex does not compile/);
  });

  test('notice codes come from the categories', () => {
    assert.equal(lexicon.noticeCodes.emergency, 'EMERGENCY');
    assert.equal(lexicon.noticeCodes.health_detail, 'HEALTH_DETAIL_REMINDER');
    assert.equal(lexicon.noticeCodes.injection_markers, null);
    assert.equal(lexicon.noticeCodes.forbidden_claims, null);
  });
});

describe('phrase matching: Unicode-aware edges, never \\b', () => {
  test('no letter or digit immediately before or after', () => {
    assert.deepEqual(matchCategory(lexicon, 'emergency', 'had a stroke last year'), ['EM-EN-009']);
    assert.deepEqual(matchCategory(lexicon, 'emergency', 'two strokes of luck'), []);
    assert.deepEqual(matchCategory(lexicon, 'emergency', 'heart attack!'), ['EM-EN-004']);
    assert.deepEqual(matchCategory(lexicon, 'emergency', 'xheart attack'), []);
  });

  test('Bengali phrases match inside a sentence; a Bengali letter next to the phrase blocks it', () => {
    assert.deepEqual(matchCategory(lexicon, 'emergency', 'আমার বাবার বুকে ব্যথা হচ্ছে'), ['EM-BN-001']);
    assert.deepEqual(matchCategory(lexicon, 'health_detail', 'জ্বরক'), []);
  });

  test('output scope: English entries always, Bengali entries only for a bn run', () => {
    assert.deepEqual(matchCategory(lexicon, 'forbidden_claims', 'সেরা', 'en'), []);
    assert.deepEqual(matchCategory(lexicon, 'forbidden_claims', 'সেরা', 'bn'), ['FC-BN-003']);
    assert.deepEqual(matchCategory(lexicon, 'forbidden_claims', 'the best', 'bn'), ['FC-EN-005']);
  });

  test('removeCategoryMatches strips every match and collapses spaces', () => {
    assert.deepEqual(removeCategoryMatches(lexicon, 'health_detail', 'My knee pain and swelling are bad'), { text: 'My knee and are bad', removed: 2 });
    assert.deepEqual(removeCategoryMatches(lexicon, 'health_detail', 'Nothing to strip'), { text: 'Nothing to strip', removed: 0 });
  });
});

describe('normalisation', () => {
  test('every Unicode decimal digit maps to ASCII (Bengali, Arabic-Indic, Devanagari, fullwidth via NFKC)', () => {
    assert.equal(digitsToAscii('০১২৩৪৫৬৭৮৯'), '0123456789');
    assert.equal(digitsToAscii('٠١٢٣٤٥٦٧٨٩'), '0123456789');
    assert.equal(digitsToAscii('०९'), '09');
    assert.equal(digitValue('৭'), 7);
    assert.equal(normaliseForRedaction('１２'), '12');
    assert.equal(digitsToAscii('no digits'), 'no digits');
  });

  test('redaction form keeps case; screen form case-folds; quotes, whitespace and trimming', () => {
    assert.equal(normaliseForRedaction('  My Name\n is ‘Test’ “Person”  '), 'My Name is \'Test\' "Person"');
    assert.equal(normaliseForScreens('  I Am  BLEEDING\tHeavily '), 'i am bleeding heavily');
    assert.equal(normaliseForScreens('can’t breathe'), "can't breathe");
  });
});
