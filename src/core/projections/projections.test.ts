// Projections P0–P3 (WP-06 acceptance):
// - P0–P2 for E01 deep-equal examples/ModelView.E01.json, and so do the run's
//   placeholders and assumption codes;
// - no digit (outside record IDs), price, date, name or URL in P0–P2 for E01;
// - invalid/PlanRequest.has-passport-field is refused, and the error carries no values;
// - every projection is checked against ModelView.v1.json before it is returned.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createChecker } from '../contracts/checker.ts';
import type { CandidateSet } from '../contracts/types/candidate-set.ts';
import type { ModelView } from '../contracts/types/model-view.ts';
import type { OptionSets } from '../contracts/types/option-sets.ts';
import type { PlanRequest } from '../contracts/types/plan-request.ts';
import type { RenderedPlan } from '../contracts/types/rendered-plan.ts';
import { clone, loadSchemas, readContract } from '../test-support/contracts.ts';
import { buildChatView, buildComposeView, chatHistory, clarifyingQuestionsTurn, DEFAULT_PROJECTION_CONFIG, projectP0, projectP1, projectP2, ProjectionError } from './projections.ts';

const checker = createChecker(loadSchemas());
const request = readContract('examples/PlanRequest.E01.json') as PlanRequest;
const candidateSet = readContract('examples/CandidateSet.E01.json') as CandidateSet;
const optionSets = readContract('examples/OptionSets.E01.json') as OptionSets;
const rendered = readContract('examples/RenderedPlan.E01.json') as RenderedPlan;
const expected = readContract('examples/ModelView.E01.json') as ModelView;
const view = buildComposeView({ request, candidateSet, optionSets }, checker);

describe('E01: the compose view deep-equals ModelView.E01', () => {
  test('P0, P1 and P2 deep-equal examples/ModelView.E01.json', () => {
    assert.deepEqual(view.compose.P0, expected.compose.P0);
    assert.deepEqual(view.compose.P1, expected.compose.P1);
    assert.deepEqual(view.compose.P2, expected.compose.P2);
  });

  test('placeholders and assumption codes too, so the whole compose block is equal', () => {
    assert.deepEqual(view.compose, expected.compose);
    assert.equal(view.schema_version, 'ModelView.v1');
    assert.deepEqual(checker.check('ModelView.v1.json', view), []);
  });

  test('the inputs are not changed by projecting them', () => {
    assert.deepEqual(request, readContract('examples/PlanRequest.E01.json'));
    assert.deepEqual(optionSets, readContract('examples/OptionSets.E01.json'));
  });
});

describe('E01: nothing in P0–P2 but allow-listed attributes', () => {
  const p = { P0: view.compose.P0, P1: view.compose.P1, P2: view.compose.P2 };
  const RECORD_ID = /^[a-z][a-z0-9]*_[A-Za-z0-9_]+$/;
  const strings: string[] = [];
  const numbers: number[] = [];
  const keys: string[] = [];
  (function walk(v: unknown): void {
    if (typeof v === 'string') strings.push(v);
    else if (typeof v === 'number') numbers.push(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (typeof v === 'object' && v !== null) {
      for (const [k, x] of Object.entries(v)) {
        keys.push(k);
        walk(x);
      }
    }
  })(Object.values(p));
  const json = JSON.stringify(p);

  test('no digit in any string or key except inside a record ID', () => {
    for (const s of strings) if (/\p{Nd}/u.test(s)) assert.match(s, RECORD_ID, `digit outside a record ID: ${s}`);
    for (const k of keys) assert.doesNotMatch(k, /\p{Nd}/u);
    assert.ok(strings.some((s) => s === 'hosp_ccu_T01'), 'record IDs are present (and are the only strings with digits)');
  });

  test('no price, amount, count, km or other number: P0–P2 hold no JSON numbers at all', () => {
    assert.deepEqual(numbers, []);
    assert.doesNotMatch(json, /US\$|৳|USD|BDT|_minor|"km"|"rate"/);
  });

  test('no date or date-time', () => {
    assert.doesNotMatch(json, /\d{4}-\d{2}-\d{2}/);
  });

  test('no name: no display, supplier or person name, partner note or source text from the CandidateSet', () => {
    const NEVER_SENT = new Set(['display_name', 'supplied_by_name', 'supplied_by_role', 'source_ref', 'source_url', 'fixture_note', 'licence_ref', 'conditions', 'attendant_scheme_note', 'validity_note', 'extension_note', 'offer_ref', 'option_code', 'source_document', 'verified_by', 'name_en']);
    const leaked: string[] = [];
    (function walk(v: unknown, key: string): void {
      if (typeof v === 'string' && NEVER_SENT.has(key) && v.length > 3) leaked.push(v);
      else if (Array.isArray(v)) v.forEach((x) => walk(x, key));
      else if (typeof v === 'object' && v !== null) for (const [k, x] of Object.entries(v)) walk(x, k);
    })(candidateSet, '');
    assert.ok(leaked.length > 20, 'the fixture has such text to leak');
    // Treatment name and hub city are allow-listed (README §4 P1); country names are not.
    for (const s of leaked.filter((x) => x !== candidateSet.treatment?.name_en)) assert.ok(!json.includes(s), `leaked: ${s}`);
    assert.doesNotMatch(json, /synthetic\)|Test Hospital|Test Stay|Synthetic Desk/i);
  });

  test('no URL, email or inclusion and exclusion text', () => {
    assert.doesNotMatch(json, /https?:|www\.|:\/\/|example\.invalid|@/);
    for (const pkg of candidateSet.hospital_packages) for (const line of [...pkg.inclusions, ...pkg.exclusions]) assert.ok(!json.includes(line));
  });

  test('placeholders carry digits only inside record IDs', () => {
    for (const ph of view.compose.placeholders) {
      const inner = ph.slice(2, -2).split(':').filter((seg) => !RECORD_ID.test(seg));
      for (const seg of inner) assert.doesNotMatch(seg, /\p{Nd}/u, ph);
    }
  });
});

describe('refused inputs and failing projections', () => {
  test('invalid/PlanRequest.has-passport-field is refused before projection; the error names paths, not values', () => {
    const bad = readContract('examples/invalid/PlanRequest.has-passport-field.json') as PlanRequest;
    let error: unknown;
    try {
      buildComposeView({ request: bad, candidateSet, optionSets }, checker);
    } catch (e) {
      error = e;
    }
    assert.ok(error instanceof ProjectionError);
    assert.equal(error.schema, 'PlanRequest.v1.json');
    const issues = error.issues.map((i) => `${i.path} ${i.keyword}`);
    assert.ok(issues.includes('/passport_number additionalProperties'));
    assert.ok(issues.includes('/travellers/patient_name additionalProperties'));
    assert.ok(!error.message.includes('A00000000') && !error.message.includes('Test Person'), error.message);
  });

  test('a digit in an allow-listed free string fails ModelView before any model call (defence in depth)', () => {
    const cs = clone(candidateSet);
    cs.hub = { ...cs.hub!, city: 'Kolkata 700001' };
    assert.throws(() => buildComposeView({ request, candidateSet: cs, optionSets }, checker), (e: Error) => e instanceof ProjectionError && /compose view: ModelView\.v1\.json rejected it at \/compose\/P1\/hub\/city \(pattern\)/.test(e.message) && !e.message.includes('700001'));
  });

  test('an in-person visa location with a digit or a URL fails; a plain place name passes', () => {
    const cs = clone(candidateSet);
    cs.visa_rule = { ...cs.visa_rule!, route: 'IN_PERSON_MEDICAL', in_person_location: 'Addis Ababa or Nairobi' };
    assert.equal(buildComposeView({ request, candidateSet: cs, optionSets }, checker).compose.P1.visa?.in_person_location, 'Addis Ababa or Nairobi');
    cs.visa_rule = { ...cs.visa_rule, in_person_location: 'See https://example.invalid/visa' };
    assert.throws(() => buildComposeView({ request, candidateSet: cs, optionSets }, checker), /in_person_location/);
  });

  test('extra fields on an input are refused by the input schema (nothing can ride along)', () => {
    const cs = clone(candidateSet) as unknown as { hospitals: Record<string, unknown>[] };
    cs.hospitals[0]!['contact_phone'] = '+880 1700-000000';
    assert.throws(() => buildComposeView({ request, candidateSet: cs as unknown as CandidateSet, optionSets }, checker), (e: Error) => e instanceof ProjectionError && e.schema === 'CandidateSet.v1.json');
  });

  test('OptionSets with no option set cannot be projected', () => {
    const os = clone(optionSets);
    os.option_sets = [];
    assert.throws(() => projectP2(os), ProjectionError);
  });
});

describe('allow-list details', () => {
  test('P0 defaults: languages fall back to the request language, package to ESSENTIAL (C-05), absent lists to []', () => {
    const r = clone(request);
    delete r.travellers.languages;
    delete r.travellers.mobility;
    delete r.preferences;
    const p0 = projectP0(r);
    assert.deepEqual([p0.languages, p0.package, p0.mobility, p0.stay_preferences, p0.preferred_hospital_ids, p0.priority], [['en'], 'ESSENTIAL', [], [], [], null]);
    assert.deepEqual([projectP0({ ...r, budget: { currency: 'USD', max: 9000 }, travellers: { attendants: 0 } }).budget_given, projectP0({ ...r, travellers: { attendants: 0 } }).has_attendants], [true, false]);
  });

  test('P1: only ACCREDITED bodies; near_hospital_ids follow near_hospital_km; Wave-4 follows the residence row', () => {
    const cs = clone(candidateSet);
    cs.hospitals[0]!.accreditations[0]!.status = 'EXPIRED';
    cs.countries[0]!.wave4_no_flight_packages = true;
    const p1 = projectP1(cs, 'BD', { ...DEFAULT_PROJECTION_CONFIG, near_hospital_km: 3 });
    assert.deepEqual(p1.hospitals[0]!.accreditation_bodies, ['NABH']);
    assert.deepEqual(p1.stays[0]!.near_hospital_ids, ['hosp_ccu_T01', 'hosp_ccu_T02']);
    assert.equal(p1.self_booked_flights_only, true);
    assert.equal(projectP1(cs, 'KE').self_booked_flights_only, false, 'a residence with no row is not Wave-4');
  });

  test('P1: null hub, treatment and visa rule project to null; interpreters keep only ID and languages; a stay without languages gets []', () => {
    const cs = clone(candidateSet) as unknown as Record<string, any>;
    cs['hub'] = null;
    cs['treatment'] = null;
    cs['visa_rule'] = null;
    cs['interpreters'] = [{ id: 'int_ccu_T01', display_name: 'Test Interpreter T01 (synthetic)', languages: ['so', 'en'], rate_card_ids: [] }];
    delete cs['stays'][0].languages;
    const p1 = projectP1(cs as unknown as CandidateSet, 'BD');
    assert.deepEqual([p1.hub, p1.treatment, p1.visa], [null, null, null]);
    assert.deepEqual(p1.interpreters, [{ id: 'int_ccu_T01', languages: ['so', 'en'] }]);
    assert.deepEqual(p1.stays[0]!.languages, []);
  });

  test('P2: candidates in rank order whatever the input order; any planning buffer makes duration_source PLANNING_BUFFER', () => {
    const os = clone(optionSets);
    os.option_sets[0]!.slots[1]!.candidates.reverse();
    os.option_sets[2]!.duration_source = 'PLANNING_BUFFER';
    const p2 = projectP2(os);
    assert.deepEqual(p2.option_sets[0]!.slots[1]!.candidates.map((c) => c.candidate_id), ['stay_ccu_T01', 'stay_ccu_T04', 'stay_ccu_T02']);
    assert.equal(p2.duration_source, 'PLANNING_BUFFER');
  });
});

describe('P3 (chat) from RenderedPlan.E01', () => {
  const p3 = buildChatView(rendered, checker);
  test('options, selections, items and milestones deep-equal ModelView.E01 chat.P3; it passes ModelView', () => {
    assert.deepEqual(p3.options, expected.chat!.P3.options);
    assert.deepEqual(p3.notice_codes, expected.chat!.P3.notice_codes);
    assert.deepEqual(checker.check('ModelView.v1.json#/$defs/P3', p3), []);
  });

  test('assumption_codes follow the RenderedPlan, and ModelView.E01 now lists the same 8 (contracts v1.4, review C-3)', () => {
    assert.deepEqual(p3.assumption_codes, rendered.assumptions.map((a) => a.code));
    assert.equal(p3.assumption_codes.length, 8);
    assert.deepEqual(expected.chat!.P3.assumption_codes, p3.assumption_codes);
  });

  test('an invalid RenderedPlan is refused', () => {
    const bad = clone(rendered) as unknown as Record<string, unknown>;
    bad['patient_name'] = 'Test Person';
    assert.throws(() => buildChatView(bad as unknown as RenderedPlan, checker), (e: Error) => e instanceof ProjectionError && e.schema === 'RenderedPlan.v1.json');
  });
});

describe('PC-8 (contracts v1.5 §4.1): clarifying questions as an earlier ASSISTANT turn in chat history', () => {
  const plan = clone(rendered);
  plan.clarifying_questions = ['Is {{hospital:hosp_ccu_T01}} the hospital you had in mind?', 'Do you have a budget in mind for the part you pay to MedJourney?'];
  plan.rendered.clarifying_questions = ['Is Test Hospital T01 (synthetic) the hospital you had in mind?', 'Do you have a budget in mind for the part you pay to MedJourney?'];

  test('the stored questions, placeholders unresolved, one per line, before the earlier turns', () => {
    const earlier = [
      { role: 'user' as const, text: 'Can you find a cheaper stay?' },
      { role: 'assistant' as const, text: 'I changed the stay to {{provider:stay_ccu_T02}}.' },
    ];
    assert.deepEqual(chatHistory(plan, earlier), [
      { role: 'assistant', text: 'Is {{hospital:hosp_ccu_T01}} the hospital you had in mind?\nDo you have a budget in mind for the part you pay to MedJourney?' },
      ...earlier,
    ]);
  });

  test('never the resolved text: no display name reaches the model', () => {
    const turn = clarifyingQuestionsTurn(plan);
    assert.ok(turn !== null && !turn.text.includes('Test Hospital'));
  });

  test('no questions, no turn: the history is the earlier turns alone (E01 asks one, so it gets one)', () => {
    const none = clone(rendered);
    none.clarifying_questions = [];
    assert.equal(clarifyingQuestionsTurn(none), null);
    assert.deepEqual(chatHistory(none, [{ role: 'user', text: 'Hello' }]), [{ role: 'user', text: 'Hello' }]);
    assert.deepEqual(chatHistory(rendered, []), [{ role: 'assistant', text: 'Do you have a budget in mind for the part you pay to MedJourney?' }]);
  });
});
