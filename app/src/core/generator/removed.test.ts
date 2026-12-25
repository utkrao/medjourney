// Review R-7 (T-046, C-48; contracts v1.5.4 §7.3, §7.4): services the patient removed stay removed through a P10
// recompose. The generator leaves them out of the option that holds their hospital, from the first build on, and keeps
// their generator form for ADD_ITEM.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CandidateSet } from '../contracts/types/candidate-set.ts';
import type { OptionSets, OptionSetsOptionSet } from '../contracts/types/option-sets.ts';
import type { PlanRequest } from '../contracts/types/plan-request.ts';
import { createChecker, formatErrors } from '../contracts/checker.ts';
import { clone, loadSchemas, readContract } from '../test-support/contracts.ts';
import { generateOptionSets, type GenerateResult } from './generate.ts';
import { leaveOut, REMOVABLE_ITEM_KEYS, removedKeys, withLeftOut, type RemovedServices } from './removed.ts';

const REQUEST = readContract('examples/PlanRequest.E01.json') as PlanRequest;
const CS = readContract('examples/CandidateSet.E01.json') as CandidateSet;
const checker = createChecker(loadSchemas());

function gen(removed?: readonly RemovedServices[]): GenerateResult {
  const result = generateOptionSets({ request: clone(REQUEST), candidateSet: clone(CS), optionSetsId: 'os_unit_test', ...(removed === undefined ? {} : { removed }) });
  const errors = checker.check('OptionSets.v1.json', result.optionSets);
  assert.equal(errors.length, 0, formatErrors(errors));
  return result;
}
const base = gen();
const opt = (os: OptionSets, hospital: string | null) => os.option_sets.find((o) => o.hospital_id === hospital) as OptionSetsOptionSet;
const keys = (o: OptionSetsOptionSet) => o.items.map((i) => i.item_key);
const withoutTotals = (os: OptionSets) => os.option_sets.map(({ provisional_totals: _t, selection_basis: _s, ...rest }) => rest);

describe('R-7: nothing removed changes nothing', () => {
  it('E01 with no `removed` and with an empty one is unchanged; nothing is restorable', () => {
    const empty = gen([]);
    assert.deepEqual(empty.optionSets, base.optionSets);
    assert.deepEqual(empty.costs, base.costs);
    assert.deepEqual([base.restorable, empty.restorable], [null, null]);
  });
});

describe('R-7: a removed service is left out of its hospital\'s option', () => {
  it('the transfer removed from T01\'s option: that option has no transfer item or TRANSFER slot, costs less and D6 is NOT_APPLICABLE; the other options keep their items and costs, every label stays', () => {
    const r = gen([{ hospital_id: 'hosp_ccu_T01', item_keys: ['transfer'] }]);
    const a = opt(r.optionSets, 'hosp_ccu_T01');
    const was = opt(base.optionSets, 'hosp_ccu_T01');
    assert.deepEqual(keys(a), keys(was).filter((k) => k !== 'transfer'));
    assert.equal(a.slots.some((s) => s.slot === 'TRANSFER'), false);
    assert.ok((a.provisional_totals.incl_midpoint_minor ?? 0) < (was.provisional_totals.incl_midpoint_minor ?? 0), 'the option costs less');
    const i = r.optionSets.option_sets.indexOf(a);
    assert.deepEqual(r.rules[i]?.results.find((x) => x.rule === 'D6')?.outcome, 'NOT_APPLICABLE');
    assert.deepEqual(base.rules[i]?.results.find((x) => x.rule === 'D6')?.codes, ['FLIGHT_DETAILS_FOR_PICKUP']);
    // The other options keep their items, slots and costs; their BALANCED scores move, since T01's metrics are read
    // as the patient will see the option (the label metrics are built without the service too).
    const rest = (o: OptionSetsOptionSet) => ({ ...o, selection_basis: { ...o.selection_basis, balanced_score_milli: null } });
    for (const h of ['hosp_ccu_T02', 'hosp_ccu_T03']) assert.deepEqual(rest(opt(r.optionSets, h)), rest(opt(base.optionSets, h)), h);
    assert.deepEqual(r.optionSets.option_sets.map((o) => [o.hospital_id, o.label_code]), base.optionSets.option_sets.map((o) => [o.hospital_id, o.label_code]));
  });

  it('`restorable` is the run with the left-out service put back in its generator form and order (ADD_ITEM reads it)', () => {
    const r = gen([{ hospital_id: 'hosp_ccu_T01', item_keys: ['transfer'] }]);
    assert.notEqual(r.restorable, null);
    assert.deepEqual(withoutTotals(r.restorable as OptionSets), withoutTotals(base.optionSets));
    assert.deepEqual(keys(opt(r.restorable as OptionSets, 'hosp_ccu_T01')), keys(opt(base.optionSets, 'hosp_ccu_T01')));
  });

  it('only removable keys count; a hospital with no option, or a key the option lacks, changes nothing', () => {
    assert.deepEqual(REMOVABLE_ITEM_KEYS, ['transfer', 'care_physio', 'care_nursing', 'equipment']);
    const r = gen([
      { hospital_id: 'hosp_ccu_T01', item_keys: ['visa', 'flight_out', 'stay_pre', 'interpreter', 'package_fee'] },
      { hospital_id: 'hosp_not_in_plan', item_keys: ['transfer'] },
      { hospital_id: 'hosp_ccu_T02', item_keys: ['care_nursing', 'equipment'] },
    ]);
    assert.deepEqual(r.optionSets, base.optionSets);
    assert.equal(r.restorable, null);
    assert.deepEqual([...removedKeys([{ hospital_id: null, item_keys: ['transfer', 'visa'] }], null)], ['transfer']);
  });

  it('leaveOut and withLeftOut round-trip an option in the generator\'s order', () => {
    const os = clone(base.optionSets);
    const a = os.option_sets[0] as OptionSetsOptionSet;
    const out = leaveOut(a, new Set(['transfer'] as const));
    assert.deepEqual([out.items.map((i) => i.item_key), out.slots.map((s) => s.slot)], [['transfer'], ['TRANSFER']]);
    assert.deepEqual(withLeftOut(os, [out]), base.optionSets);
  });
});
