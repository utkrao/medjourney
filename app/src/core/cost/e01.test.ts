// WP-04 definition of done: E01 reproduces exactly. Inputs are the contract's own files
// (OptionSets.E01 items and quantities, PlanComposition.E01 picks, CandidateSet.E01
// prices); the expected values are RenderedPlan.E01's totals and item costs, deep-equal,
// plus OptionSets.E01's provisional totals. Nothing is re-typed.

import assert from 'node:assert/strict';
import { after, describe, test } from 'node:test';
import type { CandidateSet } from '../contracts/types/candidate-set.ts';
import type { RecordId, Slot } from '../contracts/types/common.ts';
import type { OptionSets } from '../contracts/types/option-sets.ts';
import type { PlanComposition } from '../contracts/types/plan-composition.ts';
import type { PlanRequest } from '../contracts/types/plan-request.ts';
import type { RenderedPlan } from '../contracts/types/rendered-plan.ts';
import { readContract } from '../test-support/contracts.ts';
import { costOption, type OptionCost } from './cost.ts';

const optionSets = readContract('examples/OptionSets.E01.json') as OptionSets;
const candidateSet = readContract('examples/CandidateSet.E01.json') as CandidateSet;
const composition = readContract('examples/PlanComposition.E01.json') as PlanComposition;
const rendered = readContract('examples/RenderedPlan.E01.json') as RenderedPlan;

const request = readContract('examples/PlanRequest.E01.json') as PlanRequest;

/** The local display currency is the residence country's (BD -> BDT). */
const residence = candidateSet.countries.find((c) => c.iso2 === request.origin.country);

function selectionsFor(optionId: string): Partial<Record<Slot, RecordId>> {
  const opt = composition.options.find((o) => o.option_set_id === optionId);
  assert.ok(opt, optionId);
  return Object.fromEntries(opt.selections.map((s) => [s.slot, s.candidate_id]));
}

function costE01(optionId: string): OptionCost {
  const option = optionSets.option_sets.find((o) => o.option_set_id === optionId);
  const shown = rendered.options.find((o) => o.option_id === optionId);
  assert.ok(option && shown && residence);
  return costOption({
    option,
    selections: selectionsFor(optionId),
    candidateSet,
    planCurrency: rendered.currency.plan_currency,
    displayCurrency: residence.currency,
    computedAt: shown.totals.computed_at,
  });
}

let totalsMatched = 0;
let itemsMatched = 0;

describe('E01 cost engine (RenderedPlan.E01, contracts v1.3)', () => {
  test('display currency comes from the residence country and the FX rate is the plan currency one', () => {
    assert.equal(residence?.currency, rendered.currency.display_currency);
    assert.equal(rendered.currency.plan_currency, 'USD');
  });

  for (const shown of rendered.options) {
    test(`${shown.option_id} (${shown.label_code}): totals deep-equal RenderedPlan.E01`, () => {
      const cost = costE01(shown.option_id);
      assert.deepEqual(cost.totals, shown.totals);
      for (const key of ['excl_hospital', 'incl_indicative_hospital', 'pay_to_hospital_direct'] as const) {
        const range = shown.totals[key];
        assert.ok(range, key);
        assert.equal(cost.totals[key]?.low_minor, range.low_minor);
        assert.equal(cost.totals[key]?.high_minor, range.high_minor);
        totalsMatched += 2;
      }
    });

    test(`${shown.option_id}: every item cost deep-equals RenderedPlan.E01 (raw, rounded, confidence, basis, source, G-6 fields)`, () => {
      const cost = costE01(shown.option_id);
      assert.deepEqual(cost.items.map((i) => i.item_id), shown.items.map((i) => i.item_id), 'same items, same order');
      for (const item of shown.items) {
        const costed = cost.items.find((i) => i.item_id === item.item_id);
        assert.ok(costed, item.item_id);
        assert.deepEqual(costed.cost, item.cost, item.item_id);
        assert.equal(costed.provider_ref, item.provider_ref, `${item.item_id} provider`);
        assert.equal(costed.pay_to, item.pay_to, `${item.item_id} pay_to`);
        if (item.cost !== null) {
          assert.equal(costed.confidence, item.confidence, `${item.item_id} confidence chip`);
          assert.equal(item.cost.margin_minor, null);
          itemsMatched += 1;
        }
      }
    });

    test(`${shown.option_id}: slot items name the rate cards they were priced from (RenderedPlan item source_ref)`, () => {
      const cost = costE01(shown.option_id);
      for (const item of shown.items.filter((i) => i.slot !== null && i.slot !== 'HOSPITAL')) {
        assert.equal(cost.items.find((i) => i.item_id === item.item_id)?.price_record_ids.join(';'), item.source_ref, item.item_id);
      }
    });

    test(`${shown.option_id}: provisional totals equal OptionSets.E01 (generator input)`, () => {
      const option = optionSets.option_sets.find((o) => o.option_set_id === shown.option_id);
      assert.deepEqual(costE01(shown.option_id).provisional_totals, option?.provisional_totals);
    });

    test(`${shown.option_id}: pay-to split adds up; contingency base; cost assumptions are mandatory codes`, () => {
      const cost = costE01(shown.option_id);
      const { MEDJOURNEY, OFFICIAL_PORTAL, HOSPITAL_DIRECT, USER_ARRANGED } = cost.pay_to_split;
      assert.equal(MEDJOURNEY.low_minor + OFFICIAL_PORTAL.low_minor, cost.totals.excl_hospital.low_minor);
      assert.equal(MEDJOURNEY.high_minor + OFFICIAL_PORTAL.high_minor, cost.totals.excl_hospital.high_minor);
      assert.deepEqual(HOSPITAL_DIRECT, cost.totals.pay_to_hospital_direct);
      assert.equal(USER_ARRANGED, null);
      assert.deepEqual(OFFICIAL_PORTAL, { low_minor: 0, high_minor: 0 }, 'BD gratis visa fees');
      const contingency = shown.items.find((i) => i.item_key === 'contingency');
      assert.equal(cost.contingency_base.low_minor * 10, (contingency?.cost?.raw_low_minor ?? 0) * 100, '10% of the base, low floored');
      for (const code of cost.cost_assumptions) assert.ok(optionSets.assumption_codes.mandatory.includes(code), code);
      assert.deepEqual(cost.cost_assumptions, ['HOSPITAL_PRICE_INDICATIVE']);
    });
  }

  test('the headline figures of the worked example §7: option A US$1,620-2,490 excl. hospital, US$5,420-7,690 incl.', () => {
    const a = costE01('opt_A').totals;
    assert.deepEqual(a.excl_hospital, { low_minor: 162000, high_minor: 249000 });
    assert.deepEqual(a.incl_indicative_hospital, { low_minor: 542000, high_minor: 769000 });
  });

  test('the selections matter: without picks the rank-1 candidates are used (same as E01 here)', () => {
    const option = optionSets.option_sets[0];
    assert.ok(option);
    const reference = costOption({ option, candidateSet, planCurrency: 'USD', displayCurrency: 'BDT', computedAt: '2027-07-01T04:30:21Z' });
    assert.deepEqual(reference.totals, costE01('opt_A').totals);
  });

  after(() => {
    console.log(`E01 cost engine: ${totalsMatched}/18 totals and ${itemsMatched}/27 item costs equal RenderedPlan.E01`);
  });
});
