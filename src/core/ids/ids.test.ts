import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createChecker } from '../contracts/checker.ts';
import { loadSchemas, readContract } from '../test-support/contracts.ts';
import {
  CROCKFORD,
  createIdGenerator,
  cryptoRandom,
  formatId,
  hasPrefix,
  ID_PREFIXES,
  isRecordId,
  itemId,
  MAX_ULID_TIME,
  milestoneId,
  optionId,
  optionLetter,
  prefixOf,
  type RandomSource,
  ulid,
  ulidTime,
} from './ids.ts';

const zeros: RandomSource = (n) => new Uint8Array(n);
const ones: RandomSource = (n) => new Uint8Array(n).fill(0xff);
const counter = (): RandomSource => {
  let i = 0;
  return (n) => Uint8Array.from({ length: n }, () => i++ & 0xff);
};
const checker = createChecker(loadSchemas());
const T = Date.UTC(2027, 6, 1, 4, 30, 21); // 2027-07-01T04:30:21Z, as an injected input

describe('ULID', () => {
  test('known encodings (time in the first 10 characters, randomness in the last 16)', () => {
    assert.equal(ulid(0, zeros), '00000000000000000000000000');
    assert.equal(ulid(MAX_ULID_TIME, ones), '7ZZZZZZZZZZZZZZZZZZZZZZZZZ');
    assert.equal(ulid(1, zeros), '00000000010000000000000000');
    assert.equal(ulid(32, zeros), '00000000100000000000000000');
    assert.equal(ulid(0, (n) => Uint8Array.from({ length: n }, (_, i) => (i === n - 1 ? 1 : 0))), '00000000000000000000000001');
  });

  test('time round trip, and ULIDs sort by time', () => {
    for (const t of [0, 1, 31, 32, T, T + 1, MAX_ULID_TIME]) assert.equal(ulidTime(ulid(t, cryptoRandom)), t);
    const ids = [T + 2, T, T + 1].map((t) => ulid(t, zeros));
    assert.deepEqual([...ids].sort(), [T, T + 1, T + 2].map((t) => ulid(t, zeros)));
  });

  test('only Crockford base32 characters, 26 of them', () => {
    const id = ulid(T, cryptoRandom);
    assert.equal(id.length, 26);
    assert.ok([...id].every((c) => CROCKFORD.includes(c)), id);
    assert.ok(!/[ILOU]/.test(CROCKFORD));
  });

  test('deterministic with an injected random source; varied with node:crypto', () => {
    assert.equal(ulid(T, counter()), ulid(T, counter()));
    assert.notEqual(ulid(T, cryptoRandom), ulid(T, cryptoRandom));
  });

  test('rejects bad times, short random sources and non-ULIDs', () => {
    for (const t of [-1, MAX_ULID_TIME + 1, 1.5, Number.NaN]) assert.throws(() => ulid(t, zeros), RangeError, String(t));
    assert.throws(() => ulid(0, (n) => new Uint8Array(n - 1)), /expected 10/);
    for (const bad of ['8ZZZZZZZZZZZZZZZZZZZZZZZZZ', '0000000000000000000000000', '0000000000000000000000000I', 'hosp_ccu_T01']) {
      assert.throws(() => ulidTime(bad), RangeError, bad);
    }
  });
});

describe('record IDs', () => {
  test('the generator uses only injected time and randomness', () => {
    let now = T;
    const gen = createIdGenerator({ now: () => now, random: zeros });
    const a = gen.next(ID_PREFIXES.plan_session);
    now += 1;
    const b = gen.next('pln');
    assert.equal(a, `pln_${ulid(T, zeros)}`);
    assert.ok(a < b, 'later IDs sort after earlier ones');
    assert.equal(ulidTime(b.slice(4)), T + 1);
    assert.match(createIdGenerator({ now: () => T }).next('jrn'), /^jrn_[0-9A-HJKMNP-TV-Z]{26}$/, 'default random source: node:crypto');
  });

  test('generated IDs match the contracts ID patterns (checked by the contract checker)', () => {
    const gen = createIdGenerator({ now: () => T, random: counter() });
    assert.deepEqual(checker.check('Common.v1.json#/$defs/hospital_id', gen.next('hosp', 'ccu')), []);
    assert.deepEqual(checker.check('Common.v1.json#/$defs/record_id', gen.next('pln')), []);
    assert.deepEqual(checker.check('RenderedPlan.v1.json#/properties/plan_id', gen.next('pln')), []);
    assert.deepEqual(checker.check('RenderedPlan.v1.json#/properties/itinerary_id', gen.next('iti')), []);
    assert.deepEqual(checker.check('Common.v1.json#/$defs/option_id', optionId(2)), []);
    assert.deepEqual(checker.check('Common.v1.json#/$defs/item_id', itemId('opt_A', 'flight_out')), []);
    assert.deepEqual(checker.check('Common.v1.json#/$defs/item_id', itemId('opt_C', 'followup', 2)), []);
    assert.deepEqual(checker.check('Common.v1.json#/$defs/milestone_id', milestoneId('opt_A', 'clearance')), []);
  });

  test('formatId checks every part', () => {
    assert.equal(formatId('hosp', 'T01', 'ccu'), 'hosp_ccu_T01');
    assert.equal(formatId('stay', 'ccu_T01'), 'stay_ccu_T01');
    for (const [prefix, body, scope] of [['Hosp', 'x'], ['1x', 'x'], ['hosp', 'a-b'], ['hosp', ''], ['hosp', 'x', 'CCU'], ['hosp', 'x', 'kolk']] as [string, string, string?][]) {
      assert.throws(() => formatId(prefix, body, scope), RangeError, `${prefix} ${body} ${scope}`);
    }
  });

  test('R-4: formatId with a scope cannot produce an invalid scoped ID (no underscore in the body)', () => {
    assert.throws(() => formatId('hosp', 'T_01', 'ccu'), RangeError, 'hosp_ccu_T_01 would fail Common hospital_id');
    const ok = formatId('hosp', 'T01', 'ccu');
    assert.deepEqual(checker.check('Common.v1.json#/$defs/hospital_id', ok), []);
    assert.equal(formatId('stay', 'ccu_T01'), 'stay_ccu_T01', 'without a scope, underscores stay allowed (record_id)');
  });

  test('isRecordId, prefixOf and hasPrefix', () => {
    assert.equal(isRecordId('hosp_ccu_T01'), true);
    assert.equal(isRecordId('it_A_flight_out'), true);
    assert.equal(isRecordId('E01'), false);
    assert.equal(isRecordId('hosp_'), false);
    assert.equal(prefixOf('hosp_ccu_T01'), 'hosp');
    assert.equal(prefixOf('pkgfee_ESSENTIAL_A'), 'pkgfee');
    assert.throws(() => prefixOf('not an id'), RangeError);
    assert.equal(hasPrefix('stay_ccu_T01', 'stay'), true);
    assert.equal(hasPrefix('stay_ccu_T01', 'hosp'), false);
    assert.equal(hasPrefix('x', 'hosp'), false);
  });

  test('every record ID in the E01 examples has a known shape', () => {
    // Sample of fixture IDs (contracts README §3: readable synthetic IDs).
    for (const id of ['hosp_ccu_T01', 'stay_ccu_T02', 'cab_ccu_T01', 'fx_USD_BDT_SYN', 'pkgfee_ESSENTIAL_A', 'cs_E01_ccu_tkr_v1', 'os_E01_ccu_tkr_v1', 'pln_E01_example', 'trc_E01_example']) {
      assert.equal(isRecordId(id), true, id);
    }
  });
});

describe('plan-local IDs (assigned by the generator before composition)', () => {
  test('optionId and optionLetter', () => {
    assert.deepEqual([0, 1, 2, 25].map(optionId), ['opt_A', 'opt_B', 'opt_C', 'opt_Z']);
    assert.throws(() => optionId(26), RangeError);
    assert.throws(() => optionId(-1), RangeError);
    assert.equal(optionLetter('opt_B'), 'B');
    assert.throws(() => optionLetter('opt_b'), RangeError);
  });

  test('itemId and milestoneId match the E01 option sets', () => {
    assert.equal(itemId('opt_A', 'hospital_consult'), 'it_A_hospital_consult');
    assert.equal(itemId('opt_B', 'stay_pre'), 'it_B_stay_pre');
    assert.equal(itemId('opt_A', 'followup', 1), 'it_A_followup_1');
    assert.equal(milestoneId('opt_A', 'clearance'), 'ms_A_clearance');
    assert.throws(() => itemId('opt_A', 'Flight'), RangeError);
    assert.throws(() => itemId('opt_A', 'visa', 0), RangeError);
    assert.throws(() => milestoneId('opt_A', 'Clearance'), RangeError);
  });

  test('the generator item and milestone IDs in OptionSets.E01 all rebuild from their option and key', () => {
    const sets = readContract('examples/OptionSets.E01.json') as { option_sets: { option_set_id: string; items: { item_id: string; item_key: string }[]; milestones: { milestone_id: string }[] }[] };
    for (const set of sets.option_sets) {
      for (const item of set.items) assert.equal(itemId(set.option_set_id, item.item_key), item.item_id);
      for (const ms of set.milestones) assert.equal(milestoneId(set.option_set_id, ms.milestone_id.split('_').slice(2).join('_')), ms.milestone_id);
    }
  });
});
