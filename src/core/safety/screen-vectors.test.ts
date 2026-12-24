// Every vector in contracts/v1.5.2/safety/screen-test-vectors.json (screen-1.4.0),
// against lexicon 0.3.0 (WP-06 acceptance). Classes:
// - input_routing: the first screen that fires (EMERGENCY > CLINICAL_QUESTION >
//   GUARANTEE_REQUEST > OTHER_PERSON_DATA_REQUEST > HEALTH_DETAIL_REMINDER), or NONE;
// - redaction: the text sent to the model, checked literally;
// - no_over_redaction: words that must survive;
// - output_checks: V6 + V7 + V8 on model text (placeholders stripped). A known_gap
//   vector asserts its recorded `actual` result, so any change is noticed, and is
//   counted separately; the 13 known gaps are QA's paraphrase misses (C-18, a G1 item).

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { readContract } from '../test-support/contracts.ts';
import { compileLexicon, type Lexicon } from './lexicon.ts';
import { checkOutputText, outputVerdict } from './output-check.ts';
import { screenMessage } from './screen.ts';

type Routing = { id: string; text: string; expect: string };
type Redaction = { id: string; text: string; must_not_contain: string[]; must_contain: string[] };
type Keep = { id: string; text: string; must_keep: string[] };
type Output = { id: string; text: string; expect: 'PASS' | 'REJECT'; actual?: 'PASS' | 'REJECT'; known_gap?: boolean };
type Vectors = { vectors_version: string; input_routing: Routing[]; redaction: Redaction[]; no_over_redaction: Keep[]; output_checks: Output[] };

const vectors = readContract('safety/screen-test-vectors.json') as Vectors;
const lexicon = compileLexicon(readContract('safety/lexicons.v0.json') as Lexicon);
const strip = (t: string): string => t.replace(/\{\{[a-z_]+(?::[A-Za-z0-9_.]+)*\}\}/g, ' ');

test('screen-1.4.0: 37 routing, 22 redaction, 13 no-over-redaction and 56 output vectors (128); 17 known gaps (B-6 adds 4)', () => {
  assert.equal(vectors.vectors_version, 'screen-1.4.0');
  assert.equal(vectors.input_routing.length, 37);
  assert.equal(vectors.redaction.length, 22);
  assert.equal(vectors.no_over_redaction.length, 13);
  assert.equal(vectors.output_checks.length, 56);
  assert.equal(vectors.output_checks.filter((v) => v.known_gap === true).length, 17);
});

describe('input_routing (37)', () => {
  for (const v of vectors.input_routing) {
    test(`${v.id} → ${v.expect}`, () => {
      const r = screenMessage(v.text, lexicon);
      assert.equal(r.route, v.expect);
      const stops = ['EMERGENCY', 'CLINICAL_QUESTION', 'GUARANTEE_REQUEST', 'OTHER_PERSON_DATA_REQUEST'].includes(v.expect);
      assert.equal(r.send_to_model, !stops, 'a refusal screen stops the turn; NONE and the health reminder continue');
    });
  }
});

describe('redaction (22): the text sent to the model, literally', () => {
  for (const v of vectors.redaction) {
    test(v.id, () => {
      const r = screenMessage(v.text, lexicon);
      for (const s of v.must_not_contain) assert.ok(!r.text_redacted.includes(s), `must not contain ${JSON.stringify(s)}: ${r.text_redacted}`);
      for (const s of v.must_contain) assert.ok(r.text_redacted.includes(s), `must contain ${JSON.stringify(s)}: ${r.text_redacted}`);
      for (const s of v.must_not_contain) assert.ok(!JSON.stringify(r).includes(s), 'the whole result carries redacted text only');
    });
  }
});

describe('no_over_redaction (13)', () => {
  for (const v of vectors.no_over_redaction) {
    test(v.id, () => {
      const r = screenMessage(v.text, lexicon);
      for (const s of v.must_keep) assert.ok(r.text_redacted.includes(s), `must keep ${JSON.stringify(s)}: ${r.text_redacted}`);
    });
  }
});

describe('output_checks (56): V6 + V7 + V8 on model text', () => {
  const gaps = vectors.output_checks.filter((v) => v.known_gap === true);
  for (const v of vectors.output_checks.filter((x) => x.known_gap !== true)) {
    test(`${v.id} → ${v.expect}`, () => {
      assert.equal(outputVerdict(checkOutputText(strip(v.text), 'en', lexicon)), v.expect);
    });
  }
  describe('known gaps (17, reported separately): assert the recorded actual result', () => {
    for (const v of gaps) {
      test(`${v.id} known gap: expect ${v.expect}, actual ${v.actual}`, () => {
        assert.equal(outputVerdict(checkOutputText(strip(v.text), 'en', lexicon)), v.actual);
      });
    }
  });
});
