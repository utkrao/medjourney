// WP-08 display formats (catalogue §7).

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { fillSlots, formatCountRange, formatDate, formatDateRange, formatKm, formatMoney, formatMoneyRange, tierWord } from './format.ts';

describe('dates (catalogue §7)', () => {
  test('single date, same month, across months, across years', () => {
    assert.equal(formatDate('2027-07-05'), '5 Jul 2027');
    assert.equal(formatDateRange('2027-07-15', '2027-07-15'), '15 Jul 2027');
    assert.equal(formatDateRange('2027-07-17', '2027-07-18'), '17–18 Jul 2027');
    assert.equal(formatDateRange('2027-07-31', '2027-08-06'), '31 Jul – 6 Aug 2027');
    assert.equal(formatDateRange('2027-12-31', '2028-01-02'), '31 Dec 2027 – 2 Jan 2028');
    assert.throws(() => formatDateRange('2027-07-18', '2027-07-17'), RangeError);
  });
});

describe('money (catalogue §7; DS §7)', () => {
  test('USD with commas, BDT with lakh grouping, other currencies by ISO code; ranges with an en dash', () => {
    assert.equal(formatMoney(124000, 'USD'), 'US$1,240');
    assert.equal(formatMoney(0, 'USD'), 'US$0');
    assert.equal(formatMoneyRange(162000, 249000, 'USD'), 'US$1,620–2,490');
    assert.equal(formatMoneyRange(40000, 40000, 'USD'), 'US$400');
    assert.equal(formatMoneyRange(19440000, 29880000, 'BDT'), '৳1,94,400–2,98,800');
    assert.equal(formatMoney(14880000, 'BDT'), '৳1,48,800');
    assert.equal(formatMoneyRange(200000, 300000, 'EUR'), 'EUR 2,000–3,000');
    assert.equal(formatMoney(123450, 'USD'), 'US$1,234.50', 'a non-zero fraction shows');
    assert.equal(formatMoney(380, 'UGX'), 'UGX 380', 'zero-exponent currency');
  });
});

describe('other formats', () => {
  test('distance, counts, tier word, slot filling', () => {
    assert.equal(formatKm(0.5), '0.5 km');
    assert.equal(formatKm(1), '1.0 km');
    assert.throws(() => formatKm(-1), RangeError);
    assert.equal(formatCountRange(2, 3), '2–3');
    assert.equal(formatCountRange(3, 3), '3');
    assert.equal(tierWord('ESSENTIAL'), 'Essential');
    assert.equal(fillSlots('Journey [TIER] service fee', { TIER: 'Essential' }), 'Journey Essential service fee');
    assert.equal(fillSlots('[US$ RANGE]', { 'US$ RANGE': 'US$1–2' }), 'US$1–2');
    assert.throws(() => fillSlots('Flight to [HUB_CITY]', {}), /HUB_CITY/);
  });
});
