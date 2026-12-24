// The regenerate route's validator and V15 (WP-07): RegenerateItem.E29 in its E01
// context, then one mutation per rule.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { RenderedPlan } from '../contracts/types/rendered-plan.ts';
import { clone, readContract } from '../test-support/contracts.ts';
import { deps, optionSetsE01 } from '../test-support/validator-deps.ts';
import type { CandidateSet } from '../contracts/types/candidate-set.ts';
import { rerankSlot } from '../generator/rerank.ts';
import { checkRegenerationApplied, validateRegeneration, type RegenerateContext } from './regenerate.ts';
import { optionLettersIn } from './text-checks.ts';

const rendered = readContract('examples/RenderedPlan.E01.json') as RenderedPlan;
const e29 = readContract('examples/RegenerateItem.E29.json') as Record<string, any>;
const optA = optionSetsE01.option_sets[0]!;

/** E29's context: option A's STAY_RECOVERY slot, its top 3, and option A's own placeholders. */
function context(): RegenerateContext {
  const slot = optA.slots.find((s) => s.slot === 'STAY_RECOVERY')!;
  return {
    option_set_id: 'opt_A',
    slot: 'STAY_RECOVERY',
    candidates: slot.candidates.map((c) => ({ candidate_id: c.candidate_id, eligible_reason_codes: c.eligible_reason_codes })),
    placeholders: optionSetsE01.placeholders.filter((p) => optionLettersIn(p).every((l) => l === 'A')),
    items: rendered.options[0]!.items.map((i) => ({ item_id: i.item_id, slot: i.slot, locked: i.locked, edited_by: i.edited_by })),
    hospital_id: 'hosp_ccu_T01',
  };
}

const run = (output: unknown, ctx: RegenerateContext = context(), stop_reason = 'end_turn') => validateRegeneration({ response: { stop_reason, output }, context: ctx, language: 'en' }, deps);

describe('RegenerateItem.E29', () => {
  test('passes in its context', () => {
    const r = run(e29);
    assert.deepEqual(r.failures, []);
    assert.deepEqual(r.value, e29);
    assert.ok(r.checks_run.includes('V15'));
  });

  test('V0 and V1 as for compose; a HOSPITAL slot is V1 (the schema has no HOSPITAL)', () => {
    assert.deepEqual(run(e29, context(), 'refusal').pairs, ['V0:REFUSAL']);
    assert.deepEqual(run({ ...e29, slot: 'HOSPITAL' }).pairs, ['V1:SCHEMA']);
    assert.deepEqual(run({ ...e29, slot: 'stay_recovery' }).pairs, [], 'enum case normalised by V0');
  });
});

describe('V15 and the slot rules', () => {
  test('SLOT_LOCKED when the item is locked', () => {
    const ctx = context();
    ctx.items = ctx.items.map((i) => (i.slot === 'STAY_RECOVERY' ? { ...i, locked: true } : i));
    assert.deepEqual(run(e29, ctx).pairs, ['V15:SLOT_LOCKED']);
  });

  test('review N-4: SLOT_LOCKED when any item of the slot is locked, whatever the item order (two STAY_PRE items)', () => {
    const base = context();
    const pre = base.items.find((i) => i.slot === 'STAY_PRE')!;
    const companion = { item_id: 'it_A_stay_attendant_inpatient', slot: 'STAY_PRE' as const, locked: true, edited_by: 'AI' as const };
    const out = { ...e29, slot: 'STAY_PRE' };
    for (const items of [[pre, companion], [companion, pre]]) {
      const ctx = { ...base, slot: 'STAY_PRE' as const, items: [...base.items.filter((i) => i.slot !== 'STAY_PRE'), ...items] };
      assert.deepEqual(run(out, ctx).pairs.filter((p) => p.startsWith('V15')), ['V15:SLOT_LOCKED'], items.map((i) => i.item_id).join(','));
    }
    const edited = { ...base, items: [...base.items.filter((i) => i.slot !== 'STAY_PRE'), pre, { ...companion, locked: false, edited_by: 'USER' as const }] };
    assert.deepEqual(run(out, edited).pairs, ['V15:EDIT_LOST'], 'a user edit on the second item of another slot is seen too');
  });

  test('HOSPITAL_TOUCHED when the candidate is a hospital', () => {
    assert.deepEqual(run({ ...e29, candidate_id: 'hosp_ccu_T02' }).pairs, ['V15:HOSPITAL_TOUCHED']);
  });

  test('another slot than asked: EDIT_LOST if it holds a user edit, else SLOTS_NOT_FILLED_ONCE', () => {
    assert.deepEqual(run({ ...e29, slot: 'STAY_PRE' }).pairs, ['V3:SLOTS_NOT_FILLED_ONCE']);
    const ctx = context();
    ctx.items = ctx.items.map((i) => (i.slot === 'STAY_PRE' ? { ...i, edited_by: 'USER' as const } : i));
    assert.deepEqual(run({ ...e29, slot: 'STAY_PRE' }, ctx).pairs, ['V15:EDIT_LOST']);
  });

  test('another option: V2:UNKNOWN_OPTION, and its placeholders get no own-option check', () => {
    assert.deepEqual(run({ ...e29, option_set_id: 'opt_B' }).pairs, ['V2:UNKNOWN_OPTION']);
  });

  test('candidate not in the new top 3; reason code not eligible', () => {
    assert.deepEqual(run({ ...e29, candidate_id: 'stay_ccu_T03' }).pairs, ['V3:CANDIDATE_NOT_LISTED']);
    assert.deepEqual(run({ ...e29, reason_codes: ['LOWEST_RANGE', 'KITCHEN'] }).pairs, ['V13:REASON_NOT_ELIGIBLE']);
  });

  test('V10 in code: explanation over 400 or empty; more than 4 or repeated reason codes (never V1)', () => {
    assert.deepEqual(run({ ...e29, explanation: 'x'.repeat(401) }).pairs, ['V10:TOO_LONG']);
    assert.deepEqual(run({ ...e29, explanation: '' }).pairs, ['V10:EMPTY']);
    assert.deepEqual(run({ ...e29, reason_codes: ['LOWEST_RANGE', 'LOWEST_RANGE', 'ACCESSIBLE', 'LANGUAGE_MATCH', 'ACCESSIBLE'] }).pairs, ['V10:DUPLICATE_ITEMS', 'V10:TOO_MANY_ITEMS']);
  });

  test('text checks on the explanation: digit, cross-option placeholder, claim', () => {
    assert.deepEqual(run({ ...e29, explanation: 'It costs {{cost:it_B_stay_recovery}} for 4 nights and is the best.' }).pairs, ['V4:UNKNOWN_PLACEHOLDER', 'V6:FORBIDDEN_CLAIM', 'V7:DIGIT_OUTSIDE_PLACEHOLDER']);
    const ctx = context();
    ctx.placeholders = optionSetsE01.placeholders;
    assert.deepEqual(run({ ...e29, explanation: 'It costs {{cost:it_B_stay_recovery}}.' }, ctx).pairs, ['V4:CROSS_OPTION_REF']);
  });

  test('review K-1: a bare bracket in the regenerate explanation is V4:BARE_BRACKET', () => {
    assert.deepEqual(run({ ...e29, explanation: 'This stay is closer, [see the map].' }).pairs, ['V4:BARE_BRACKET']);
  });
});

describe('RegenerateItem.E29 against the P7 re-rank (contracts v1.5.1 §7.5)', () => {
  test('E29 passes in the re-ranked context (CHEAPER from stay_ccu_T01: T03, then T02); its v1.5 LOWEST_RANGE would not', () => {
    const r = rerankSlot({ candidateSet: readContract('examples/CandidateSet.E01.json') as CandidateSet, optionSets: optionSetsE01, optionSetId: 'opt_A', slot: 'STAY_RECOVERY', changeType: 'CHEAPER', constraints: ['LOWER_COST'], currentPick: 'stay_ccu_T01', locked: false });
    assert.equal(r.outcome, 'RANKED');
    const ctx = { ...context(), candidates: r.outcome === 'RANKED' ? r.candidates : [] };
    assert.deepEqual(run(e29, ctx).failures, []);
    assert.deepEqual(run({ ...e29, reason_codes: ['LOWEST_RANGE', 'ACCESSIBLE'] }, ctx).pairs, ['V13:REASON_NOT_ELIGIBLE'], 'the v1.5 example under the re-rank');
    assert.deepEqual(run({ ...e29, candidate_id: 'stay_ccu_T04' }, ctx).pairs, ['V3:CANDIDATE_NOT_LISTED'], 'a dearer stay is not in the re-ranked list');
  });
});

describe('checkRegenerationApplied (AC-D4)', () => {
  const before = rendered.options[0]!;
  test('changing only the target item is clean', () => {
    const after = clone(before);
    after.items.find((i) => i.item_key === 'stay_recovery')!.provider_ref = 'stay_ccu_T02';
    assert.deepEqual(checkRegenerationApplied(before, after, 'it_A_stay_recovery'), []);
  });

  test('the hospital changed → HOSPITAL_TOUCHED; a locked item changed → SLOT_LOCKED; a user edit lost → EDIT_LOST', () => {
    const b = clone(before);
    b.items.find((i) => i.item_key === 'flight_out')!.locked = true;
    b.items.find((i) => i.item_key === 'transfer')!.edited_by = 'USER';
    const after = clone(b);
    after.hospital_id = 'hosp_ccu_T02';
    after.items.find((i) => i.item_key === 'flight_out')!.dates.start = '2027-07-14';
    after.items.find((i) => i.item_key === 'transfer')!.provider_ref = 'cab_ccu_T02';
    assert.deepEqual(checkRegenerationApplied(b, after, 'it_A_stay_recovery').map((f) => `${f.check}:${f.code} ${f.path}`), [
      'V15:HOSPITAL_TOUCHED /hospital_id',
      'V15:SLOT_LOCKED /items/2',
      'V15:EDIT_LOST /items/5',
    ]);
  });

  test('a user-edited item that disappears is lost too; the target item may change even if user-edited', () => {
    const b = clone(before);
    b.items.find((i) => i.item_key === 'stay_recovery')!.edited_by = 'USER';
    b.items.find((i) => i.item_key === 'stay_pre')!.edited_by = 'USER';
    const after = clone(b);
    after.items = after.items.filter((i) => i.item_key !== 'stay_pre');
    after.items.find((i) => i.item_key === 'stay_recovery')!.provider_ref = 'stay_ccu_T02';
    assert.deepEqual(checkRegenerationApplied(b, after, 'it_A_stay_recovery').map((f) => f.code), ['EDIT_LOST']);
  });
});
