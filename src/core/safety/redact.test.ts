// Redaction units (WP-06): the name rule, the phone digit filter, counts, order and
// idempotence. All values are synthetic (contracts README §3): zero-filled numbers and
// names from the fake-name list.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { readContract } from '../test-support/contracts.ts';
import { compileLexicon, type Lexicon } from './lexicon.ts';
import { addCounts, namePrefixLength, redact } from './redact.ts';

const lexicon = compileLexicon(readContract('safety/lexicons.v0.json') as Lexicon);
const stop = lexicon.stopWords;

describe('name rule (matching.name_rule)', () => {
  test('a stop word or an -ing/-ly word first means no redaction', () => {
    assert.equal(namePrefixLength('worried about', stop), 0);
    assert.equal(namePrefixLength('travelling with', stop), 0);
    assert.equal(namePrefixLength('really', stop), 0);
    assert.equal(namePrefixLength('', stop), 0);
  });

  test('otherwise the tokens up to the first stop word are redacted', () => {
    assert.equal(namePrefixLength('Test Person and', stop), 'Test Person'.length);
    assert.equal(namePrefixLength('testname', stop), 'testname'.length);
  });

  test("tokens are compared after trimming the ' . - the capture allows at their ends", () => {
    assert.equal(namePrefixLength('fine.', stop), 0, '"I am fine." keeps fine.');
    assert.equal(namePrefixLength('Testname so.', stop), 'Testname'.length);
  });

  test('in a sentence: "I am fine." and "I am Test Person and…"', () => {
    assert.equal(redact('I am fine.', lexicon).text, 'I am fine.');
    assert.equal(redact('I am Test Person and I need a room', lexicon).text, 'I am [name] and I need a room');
  });
});

describe('patterns, counts and order', () => {
  test('RD-007 replaces a phone only with 9 to 15 digits: a date survives, a long run does not reach it', () => {
    assert.equal(redact('fly on 2027-08-01', lexicon).text, 'fly on 2027-08-01');
    assert.deepEqual(redact('call +254 700 000 000', lexicon), { text: 'call [contact]', counts: { CONTACT: 1 }, entryIds: ['RD-007'] });
  });

  test('counts are per class and hold no values; several classes in one message', () => {
    const r = redact('My name is Test Person, email test.user@example.invalid, passport A00000000, phone 0700 000 000', lexicon);
    assert.equal(r.text, 'My name is [name], email [contact], passport [document_number], phone [contact]');
    assert.deepEqual(r.counts, { DOCUMENT_NUMBER: 1, CONTACT: 2, NAME: 1 });
    assert.deepEqual(r.entryIds, ['RD-001', 'RD-004', 'RD-007', 'RD-008']);
  });

  test('redaction is idempotent: the tokens never match a pattern', () => {
    const once = redact('passport bx-0000000, call 0000 000 0000, I am testname here', lexicon);
    const twice = redact(once.text, lexicon);
    assert.equal(twice.text, once.text);
    assert.deepEqual(twice.counts, {});
  });

  test('no case-folding: an upper-case name is still redacted (RD-T18 family)', () => {
    assert.equal(redact('MY NAME IS TEST PERSON', lexicon).text, 'MY NAME IS [name]');
  });

  test('Bengali digits are mapped before matching, so the output carries ASCII digits or tokens only', () => {
    assert.equal(redact('ফোন ০১৭০০০০০০০০', lexicon).text, 'ফোন [document_number]');
  });

  test('addCounts adds per class', () => {
    assert.deepEqual(addCounts({ NAME: 1 }, { NAME: 2, CONTACT: 1 }), { NAME: 3, CONTACT: 1 });
    assert.deepEqual(addCounts({}, {}), {});
  });
});
