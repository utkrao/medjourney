import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  addDays,
  civilFromDay,
  compareIsoDates,
  dayFromCivil,
  daysBetween,
  daysInMonth,
  formatIsoDate,
  isIsoDate,
  isIsoDateTime,
  isLeapYear,
  MAX_DAY,
  maxIsoDate,
  MIN_DAY,
  minIsoDate,
  parseIsoDate,
} from './dates.ts';

// Test code may use Date; the module under test never does. Date.UTC is the oracle.
const oracle = (iso: string): number => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / 86_400_000;

describe('day numbers', () => {
  test('known anchors: the epoch, E01 dates, the supported bounds', () => {
    assert.equal(parseIsoDate('1970-01-01'), 0);
    assert.equal(parseIsoDate('1969-12-31'), -1);
    assert.equal(parseIsoDate('2027-07-01'), 21000);
    assert.equal(parseIsoDate('0000-01-01'), MIN_DAY);
    assert.equal(parseIsoDate('9999-12-31'), MAX_DAY);
    assert.equal(formatIsoDate(MIN_DAY), '0000-01-01');
    assert.equal(formatIsoDate(MAX_DAY), '9999-12-31');
  });

  test('round trip: every day from 1899-12-31 to 2101-01-01 matches Date.UTC and formats back', () => {
    const start = parseIsoDate('1899-12-31');
    const end = parseIsoDate('2101-01-01');
    let previous = '';
    for (let n = start; n <= end; n++) {
      const iso = formatIsoDate(n);
      assert.equal(parseIsoDate(iso), n, iso);
      assert.equal(oracle(iso), n, iso);
      assert.ok(iso > previous, 'ISO strings sort like day numbers');
      previous = iso;
    }
  });

  test('round trip at sampled days across the whole supported range', () => {
    for (let n = MIN_DAY; n <= MAX_DAY; n += 997) {
      const { year, month, day } = civilFromDay(n);
      assert.equal(dayFromCivil(year, month, day), n);
      assert.equal(parseIsoDate(formatIsoDate(n)), n);
    }
  });

  test('formatIsoDate rejects fractions and out-of-range day numbers', () => {
    assert.throws(() => formatIsoDate(1.5), RangeError);
    assert.throws(() => formatIsoDate(MIN_DAY - 1), RangeError);
    assert.throws(() => formatIsoDate(MAX_DAY + 1), RangeError);
  });
});

describe('calendar rules', () => {
  test('leap years: divisible by 4, except centuries not divisible by 400', () => {
    assert.deepEqual([1900, 2000, 2024, 2027, 2028, 2100, 2400].map(isLeapYear), [false, true, true, false, true, false, true]);
    assert.equal(daysInMonth(2028, 2), 29);
    assert.equal(daysInMonth(2027, 2), 28);
    assert.equal(daysInMonth(2100, 2), 28);
    assert.deepEqual([1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => daysInMonth(2027, m)), [31, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]);
  });

  test('isIsoDate accepts only real YYYY-MM-DD dates', () => {
    for (const ok of ['2027-07-01', '2028-02-29', '2000-02-29', '0000-01-01', '9999-12-31']) assert.equal(isIsoDate(ok), true, ok);
    for (const bad of ['2027-02-29', '1900-02-29', '2027-13-01', '2027-00-10', '2027-04-31', '2027-7-1', '27-07-01', '2027-07-01T00:00:00Z', ' 2027-07-01', '2027/07/01', '২০২৭-০৭-০১', '']) {
      assert.equal(isIsoDate(bad), false, bad);
    }
    assert.throws(() => parseIsoDate('2027-02-29'), /not an ISO calendar date/);
  });

  test('isIsoDateTime follows RFC 3339 (seconds required, offsets in range)', () => {
    for (const ok of ['2027-07-01T04:30:21Z', '2027-07-01t04:30:21z', '2027-07-01T04:30:21.5Z', '2027-07-01T23:59:59+05:30', '2027-07-01T00:00:00-12:00']) {
      assert.equal(isIsoDateTime(ok), true, ok);
    }
    for (const bad of ['2027-07-01T04:30Z', '2027-07-01 04:30:21Z', '2027-07-01T04:30:21', '2027-02-30T00:00:00Z', '2027-07-01T24:00:00Z', '2027-07-01T00:60:00Z', '2027-07-01T00:00:60Z', '2027-07-01T00:00:00+05:60', '2027-07-01T00:00:00+24:00']) {
      assert.equal(isIsoDateTime(bad), false, bad);
    }
  });
});

describe('arithmetic', () => {
  test('addDays crosses months, years and leap days', () => {
    assert.equal(addDays('2027-07-15', 1), '2027-07-16');
    assert.equal(addDays('2027-07-31', 1), '2027-08-01');
    assert.equal(addDays('2027-12-31', 1), '2028-01-01');
    assert.equal(addDays('2028-02-28', 1), '2028-02-29');
    assert.equal(addDays('2028-02-29', 1), '2028-03-01');
    assert.equal(addDays('2027-02-28', 1), '2027-03-01');
    assert.equal(addDays('2027-03-01', -1), '2027-02-28');
    assert.equal(addDays('2027-07-01', 0), '2027-07-01');
    assert.equal(addDays('2027-07-01', 366), '2028-07-01');
    assert.throws(() => addDays('2027-07-01', 0.5), RangeError);
    assert.throws(() => addDays('9999-12-31', 1), RangeError);
  });

  test('E01 anchors (README §6.1): earliest arrival = visa anchor + 1; first appointment = anchor + 2', () => {
    const visaDecision = '2027-07-12';
    assert.equal(addDays(visaDecision, 1), '2027-07-13');
    assert.equal(addDays(visaDecision, 2), '2027-07-14');
    assert.equal(daysBetween('2027-07-15', '2027-07-16'), 1, 'arrival is the day before the first appointment');
  });

  test('daysBetween and compareIsoDates', () => {
    assert.equal(daysBetween('2027-07-01', '2027-08-31'), 61);
    assert.equal(daysBetween('2027-08-31', '2027-07-01'), -61);
    assert.equal(daysBetween('2028-02-01', '2028-03-01'), 29);
    assert.equal(compareIsoDates('2027-07-01', '2027-07-02'), -1);
    assert.equal(compareIsoDates('2027-07-02', '2027-07-02'), 0);
    assert.equal(compareIsoDates('2028-01-01', '2027-12-31'), 1);
    assert.throws(() => compareIsoDates('2027-07-01', 'tomorrow'), RangeError);
  });

  test('minIsoDate and maxIsoDate validate every date', () => {
    assert.equal(maxIsoDate('2027-07-01', '2027-07-15', '2026-12-24'), '2027-07-15');
    assert.equal(minIsoDate('2027-07-01', '2027-07-15', '2026-12-24'), '2026-12-24');
    assert.equal(maxIsoDate('2027-07-01'), '2027-07-01');
    assert.throws(() => maxIsoDate('2027-07-32'), RangeError);
    assert.throws(() => minIsoDate('2027-07-01', 'x'), RangeError);
  });
});
