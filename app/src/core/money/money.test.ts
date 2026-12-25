import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { readContract } from '../test-support/contracts.ts';
import {
  assertMinor,
  convertMinor,
  convertRangeOutward,
  CURRENCY_EXPONENTS,
  decimalToMinor,
  exponentOf,
  type FxRate,
  groupDigits,
  majorToMinor,
  minorToMajorParts,
  parseRate,
  percentOfRangeOutward,
  roundDownToStep,
  roundingStep,
  roundRangeOutward,
  roundUpToStep,
  sumRanges,
  toBengaliDigits,
} from './money.ts';

const usd = (low: number, high: number) => ({ currency: 'USD', low_minor: low, high_minor: high });
const FX_E01: FxRate = { id: 'fx_USD_BDT_SYN', base: 'USD', quote: 'BDT', rate: '120.00000000' };

describe('currencies and minor units', () => {
  test('exponents: 2 for most, 0 for UGX, 3 for IQD and OMR; unknown currencies throw', () => {
    assert.equal(exponentOf('USD'), 2);
    assert.equal(exponentOf('BDT'), 2);
    assert.equal(exponentOf('UGX'), 0);
    assert.equal(exponentOf('IQD'), 3);
    assert.equal(exponentOf('OMR'), 3);
    assert.throws(() => exponentOf('XXX'), /unknown currency "XXX"/);
    assert.throws(() => exponentOf('toString'), /unknown currency/);
  });

  test('every currency in Sprint-0 countries.csv, plus INR, has an exponent', () => {
    const codes = ['BDT', 'KES', 'UGX', 'TZS', 'NGN', 'IQD', 'UZS', 'TMT', 'OMR', 'AED', 'SAR', 'SOS', 'ETB', 'MVR', 'LKR', 'NPR', 'USD', 'GBP', 'CAD', 'AUD', 'EUR', 'AFN', 'YER', 'SDG', 'RUB', 'IRR', 'INR'];
    assert.deepEqual(Object.keys(CURRENCY_EXPONENTS).sort(), [...codes].sort());
  });

  test('assertMinor rejects floats and unsafe integers', () => {
    assert.equal(assertMinor(162000), 162000);
    assert.throws(() => assertMinor(1620.5), /safe integer/);
    assert.throws(() => assertMinor(Number.MAX_SAFE_INTEGER + 1), /safe integer/);
    assert.throws(() => assertMinor(Number.NaN), /safe integer/);
  });

  test('majorToMinor (budget.max is in major units) and decimalToMinor (CSV major units, DM-1)', () => {
    assert.equal(majorToMinor(9000, 'USD'), 900000);
    assert.equal(majorToMinor(9000, 'UGX'), 9000);
    assert.equal(majorToMinor(5, 'OMR'), 5000);
    assert.throws(() => majorToMinor(9000.5, 'USD'), /safe integer/);
    assert.equal(decimalToMinor('1234.5', 'USD'), 123450);
    assert.equal(decimalToMinor('1234.50', 'USD'), 123450);
    assert.equal(decimalToMinor('1234', 'USD'), 123400);
    assert.equal(decimalToMinor('0.125', 'IQD'), 125);
    assert.equal(decimalToMinor('3800', 'UGX'), 3800);
    for (const bad of ['1234.567', '-5', '1e3', ' 12', '12.', '.5', '1,234']) assert.throws(() => decimalToMinor(bad, 'USD'), RangeError, bad);
    assert.throws(() => decimalToMinor('5.5', 'UGX'), /more decimal places/);
  });
});

describe('outward rounding to 10 units of the plan currency (README §6.3)', () => {
  test('the step is 10 major units in minor units', () => {
    assert.equal(roundingStep('USD'), 1000);
    assert.equal(roundingStep('UGX'), 10);
    assert.equal(roundingStep('OMR'), 10000);
    assert.equal(roundingStep('BDT', 100), 10000, 'local display rounds to 100 (Q11)');
    assert.throws(() => roundingStep('USD', 0), RangeError);
  });

  test('edge cases: exact multiples stay, one minor unit either side moves, zero stays zero', () => {
    assert.deepEqual(roundRangeOutward(usd(162000, 249000)), usd(162000, 249000));
    assert.deepEqual(roundRangeOutward(usd(162001, 248999)), usd(162000, 249000));
    assert.deepEqual(roundRangeOutward(usd(161999, 249001)), usd(161000, 250000));
    assert.deepEqual(roundRangeOutward(usd(0, 0)), usd(0, 0));
    assert.deepEqual(roundRangeOutward(usd(1, 1)), usd(0, 1000), 'a single cent widens to 0–10');
    assert.deepEqual(roundRangeOutward(usd(1500, 1500)), usd(1000, 2000), 'low equals high: still outward');
    assert.deepEqual(roundRangeOutward({ currency: 'UGX', low_minor: 3805, high_minor: 3805 }), { currency: 'UGX', low_minor: 3800, high_minor: 3810 });
  });

  test('floor and ceil to a step are correct for negative amounts too', () => {
    assert.equal(roundDownToStep(-1, 1000), -1000);
    assert.equal(roundUpToStep(-1, 1000), 0);
    assert.equal(roundDownToStep(-1000, 1000), -1000);
    assert.equal(roundUpToStep(999, 1000), 1000);
    assert.throws(() => roundDownToStep(10, 0), RangeError);
    assert.throws(() => roundUpToStep(10.5, 10), RangeError);
  });

  test('reproduces every rounded item cost of RenderedPlan.E01 from its raw cost', () => {
    const plan = readContract('examples/RenderedPlan.E01.json') as {
      options: { items: { item_key: string; cost: null | { currency: string; raw_low_minor: number; raw_high_minor: number; low_minor: number; high_minor: number } }[] }[];
    };
    let checked = 0;
    for (const option of plan.options) {
      for (const item of option.items) {
        if (item.cost === null) continue;
        const rounded = roundRangeOutward({ currency: item.cost.currency, low_minor: item.cost.raw_low_minor, high_minor: item.cost.raw_high_minor });
        assert.deepEqual([rounded.low_minor, rounded.high_minor], [item.cost.low_minor, item.cost.high_minor], item.item_key);
        checked++;
      }
    }
    assert.ok(checked >= 27, `checked ${checked} item costs`);
  });

  test('rejects malformed ranges', () => {
    assert.throws(() => roundRangeOutward(usd(2, 1)), /above high_minor/);
    assert.throws(() => roundRangeOutward(usd(1.5, 2)), /safe integer/);
    assert.throws(() => roundRangeOutward({ currency: 'XXX', low_minor: 0, high_minor: 0 }), /unknown currency/);
  });
});

describe('sums and percentages', () => {
  test('sumRanges adds low with low, high with high, in one currency only', () => {
    assert.deepEqual(sumRanges('USD', [usd(21000, 31000), usd(9000, 18000), usd(40000, 40000)]), usd(70000, 89000));
    assert.deepEqual(sumRanges('USD', []), usd(0, 0));
    assert.throws(() => sumRanges('USD', [usd(1, 2), { currency: 'BDT', low_minor: 1, high_minor: 2 }]), /without an FX conversion/);
    assert.throws(() => sumRanges('USD', [usd(Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER), usd(1, 1)]), /overflows/);
  });

  test('percentOfRangeOutward floors the low and ceils the high (E01 contingency: 10% of 1,110–1,900 → 111–190)', () => {
    assert.deepEqual(percentOfRangeOutward(usd(111000, 190000), 10), usd(11100, 19000));
    assert.deepEqual(roundRangeOutward(percentOfRangeOutward(usd(111000, 190000), 10)), usd(11000, 19000));
    assert.deepEqual(percentOfRangeOutward(usd(105, 105), 10), usd(10, 11));
    assert.throws(() => percentOfRangeOutward(usd(1, 2), 10.5), RangeError);
  });
});

describe('FX conversion with a rate ID', () => {
  test('parseRate keeps the rate exact; malformed or zero rates throw', () => {
    assert.deepEqual(parseRate('120.00000000'), { units: 12000000000n, scale: 8 });
    assert.deepEqual(parseRate('0.5'), { units: 5n, scale: 1 });
    for (const bad of ['120', '120.000000001', '-1.0', '1e2', '0.00000000', '12345678901.0']) assert.throws(() => parseRate(bad), RangeError, bad);
  });

  test('E01 local display: option totals at 120.00000000, outward to BDT 100, equal RenderedPlan.E01', () => {
    const plan = readContract('examples/RenderedPlan.E01.json') as {
      options: { totals: Record<string, unknown> & { local_display: Record<string, unknown> } }[];
    };
    for (const option of plan.options) {
      for (const key of ['excl_hospital', 'incl_indicative_hospital', 'pay_to_hospital_direct']) {
        const plan_range = option.totals[key] as { low_minor: number; high_minor: number };
        const local = convertRangeOutward(usd(plan_range.low_minor, plan_range.high_minor), 'BDT', FX_E01);
        assert.equal(local.fx_rate_id, 'fx_USD_BDT_SYN');
        const shown = roundRangeOutward(local, 100);
        assert.deepEqual({ low_minor: shown.low_minor, high_minor: shown.high_minor }, option.totals.local_display[key], key);
        assert.equal(shown.fx_rate_id, option.totals.local_display['fx_rate_id'], `${key}: the rounded local range keeps its rate ID`);
      }
    }
  });

  test('R-3: rounding a converted range keeps its fx_rate_id (Data Model §1)', () => {
    const rounded = roundRangeOutward(convertRangeOutward(usd(162000, 249000), 'BDT', FX_E01), 100);
    assert.deepEqual(rounded, { currency: 'BDT', low_minor: 19440000, high_minor: 29880000, fx_rate_id: 'fx_USD_BDT_SYN' });
    assert.deepEqual(roundRangeOutward(usd(162001, 248999)), usd(162000, 249000), 'a plain range gains no field');
  });

  test('a rate with decimals rounds outward, never to nearest', () => {
    const fx: FxRate = { id: 'fx_USD_KES_SYN', base: 'USD', quote: 'KES', rate: '129.37500000' };
    assert.equal(convertMinor(100, 'USD', 'KES', fx, 'floor'), 12937);
    assert.equal(convertMinor(100, 'USD', 'KES', fx, 'ceil'), 12938);
    assert.deepEqual(convertRangeOutward(usd(100, 100), 'KES', fx), { currency: 'KES', low_minor: 12937, high_minor: 12938, fx_rate_id: 'fx_USD_KES_SYN' });
    assert.equal(convertMinor(200, 'USD', 'KES', fx, 'floor'), 25875, 'exact results are not moved');
    assert.equal(convertMinor(200, 'USD', 'KES', fx, 'ceil'), 25875);
  });

  test('both directions of a rate, and currencies with different exponents', () => {
    assert.equal(convertMinor(19440000, 'BDT', 'USD', FX_E01, 'floor'), 162000);
    assert.equal(convertMinor(100, 'BDT', 'USD', FX_E01, 'floor'), 0, '1 BDT = 0.83 US cents');
    assert.equal(convertMinor(100, 'BDT', 'USD', FX_E01, 'ceil'), 1);
    const ugx: FxRate = { id: 'fx_USD_UGX_SYN', base: 'USD', quote: 'UGX', rate: '3700.00000000' };
    assert.equal(convertMinor(162000, 'USD', 'UGX', ugx, 'floor'), 5994000);
    assert.equal(convertMinor(5994000, 'UGX', 'USD', ugx, 'ceil'), 162000);
    const omr: FxRate = { id: 'fx_USD_OMR_SYN', base: 'USD', quote: 'OMR', rate: '0.38500000' };
    assert.equal(convertMinor(100000, 'USD', 'OMR', omr, 'floor'), 385000);
  });

  test('a pair the rate does not cover throws', () => {
    assert.throws(() => convertMinor(100, 'USD', 'KES', FX_E01, 'floor'), /cannot convert USD to KES/);
    assert.throws(() => convertMinor(100.5, 'USD', 'BDT', FX_E01, 'floor'), /safe integer/);
  });
});

describe('display helpers for the renderer (WP-08)', () => {
  test('minorToMajorParts is exact', () => {
    assert.deepEqual(minorToMajorParts(162050, 'USD'), { negative: false, integer: '1620', fraction: '50' });
    assert.deepEqual(minorToMajorParts(5, 'USD'), { negative: false, integer: '0', fraction: '05' });
    assert.deepEqual(minorToMajorParts(-1500, 'USD'), { negative: true, integer: '15', fraction: '00' });
    assert.deepEqual(minorToMajorParts(3800, 'UGX'), { negative: false, integer: '3800', fraction: '' });
    assert.deepEqual(minorToMajorParts(1, 'OMR'), { negative: false, integer: '0', fraction: '001' });
  });

  test('groupDigits: international and Indian (lakh, crore) match Intl and the E01 strings', () => {
    assert.equal(groupDigits('1620', 'international'), '1,620');
    assert.equal(groupDigits('194400', 'indian'), '1,94,400');
    assert.equal(groupDigits('298800', 'indian'), '2,98,800');
    assert.equal(groupDigits('999', 'indian'), '999');
    assert.equal(groupDigits('1234567890', 'international'), '1,234,567,890');
    for (const n of [0, 7, 12, 123, 1234, 12345, 123456, 1234567, 12345678, 123456789, 1234567890]) {
      assert.equal(groupDigits(String(n), 'international'), new Intl.NumberFormat('en-US').format(n), `${n}`);
      assert.equal(groupDigits(String(n), 'indian'), new Intl.NumberFormat('en-IN').format(n), `${n}`);
    }
    assert.throws(() => groupDigits('1,234', 'indian'), RangeError);
    assert.throws(() => groupDigits('', 'indian'), RangeError);
  });

  test('toBengaliDigits maps only ASCII digits', () => {
    assert.equal(toBengaliDigits('1,94,400'), '১,৯৪,৪০০');
    assert.equal(toBengaliDigits(groupDigits('1234567', 'indian')), new Intl.NumberFormat('bn-BD').format(1234567));
    assert.equal(toBengaliDigits('US$ 0-9'), 'US$ ০-৯');
  });
});
