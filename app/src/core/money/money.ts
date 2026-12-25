// Money primitives (WP-02; ADR-007; contracts README §3 and §6.3).
//
// - Amounts are integer minor units with a currency (Common.v1 `minor_units`, which
//   is an integer). Ranges are { currency, low_minor, high_minor }. No floats are ever
//   stored or returned: every operation checks for safe integers, and multiplication
//   and division run on BigInt with an explicit rounding direction.
// - "Outward" rounding widens a range: the low end rounds down, the high end up.
//   Plan currency items round outward to 10 major units; local display to 100
//   (README §6.3 and Q11).
// - FX rates are decimal strings with up to 8 places (CandidateSet `fx_rates.rate`,
//   Data Model numeric(18,8)), quoted as `quote` per one `base`. A conversion carries
//   the rate's ID (Data Model §1: every converted amount stores fx_rate_id).
// - Digit grouping helpers for the renderer (WP-08): international (1,620) and Indian
//   lakh grouping (1,94,400, Design System §7), and Bengali digits. Whether Bengali
//   output uses Bengali or Latin digits is T-003's call (README Q7), not this module's.

import type { MoneyRange } from '../contracts/types/common.ts';

export type { MoneyRange };

/**
 * ISO 4217 minor-unit exponents [F, ISO 4217 list] for INR (hub) and every currency in
 * Sprint-0 countries.csv. An unlisted currency throws: add it here with its exponent.
 */
export const CURRENCY_EXPONENTS: Readonly<Record<string, number>> = {
  AED: 2,
  AFN: 2,
  AUD: 2,
  BDT: 2,
  CAD: 2,
  ETB: 2,
  EUR: 2,
  GBP: 2,
  INR: 2,
  IQD: 3,
  IRR: 2,
  KES: 2,
  LKR: 2,
  MVR: 2,
  NGN: 2,
  NPR: 2,
  OMR: 3,
  RUB: 2,
  SAR: 2,
  SDG: 2,
  SOS: 2,
  TMT: 2,
  TZS: 2,
  UGX: 0,
  USD: 2,
  UZS: 2,
  YER: 2,
};

/** An FX rate record as the cost engine needs it (CandidateSet `fx_rates[]`). */
export type FxRate = { id: string; base: string; quote: string; rate: string };

/** A range converted with an FX rate: the rate ID travels with the amounts. */
export type ConvertedRange = MoneyRange & { fx_rate_id: string };

export type Rounding = 'floor' | 'ceil';

const RATE = /^([0-9]{1,10})\.([0-9]{1,8})$/;

/** Minor-unit exponent of a currency. Throws for a currency not in CURRENCY_EXPONENTS. */
export function exponentOf(currency: string): number {
  const exp = Object.hasOwn(CURRENCY_EXPONENTS, currency) ? CURRENCY_EXPONENTS[currency] : undefined;
  if (exp === undefined) throw new RangeError(`unknown currency ${JSON.stringify(currency)}: add its ISO 4217 exponent to CURRENCY_EXPONENTS`);
  return exp;
}

/** Throws unless `value` is a safe integer (minor units are never fractional). */
export function assertMinor(value: number, what = 'amount'): number {
  if (!Number.isSafeInteger(value)) throw new RangeError(`${what} must be a safe integer of minor units, got ${value}`);
  return value;
}

function toSafe(value: bigint, what: string): number {
  if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < BigInt(Number.MIN_SAFE_INTEGER)) {
    throw new RangeError(`${what} overflows the safe integer range`);
  }
  return Number(value);
}

/** a / b rounded towards -infinity (floor) or +infinity (ceil); b > 0. */
function divide(a: bigint, b: bigint, rounding: Rounding): bigint {
  const q = a / b; // truncates towards zero
  const r = a % b;
  if (r === 0n) return q;
  if (rounding === 'floor') return a < 0n ? q - 1n : q;
  return a > 0n ? q + 1n : q;
}

function checkRange(range: MoneyRange): void {
  exponentOf(range.currency);
  assertMinor(range.low_minor, 'low_minor');
  assertMinor(range.high_minor, 'high_minor');
  if (range.low_minor > range.high_minor) throw new RangeError(`low_minor ${range.low_minor} is above high_minor ${range.high_minor}`);
}

/** Integer major units to minor units (e.g. PlanRequest budget.max: 9000 USD → 900000). */
export function majorToMinor(major: number, currency: string): number {
  if (!Number.isSafeInteger(major)) throw new RangeError(`major amount must be a safe integer, got ${major}`);
  return toSafe(BigInt(major) * 10n ** BigInt(exponentOf(currency)), 'amount');
}

/**
 * An exact decimal string in major units to minor units ("1234.5" USD → 123450),
 * for CSV imports (DM-1: major units × 10^exponent). More decimal places than the
 * currency has, a sign, an exponent or spaces are errors, never rounded away.
 */
export function decimalToMinor(text: string, currency: string): number {
  const exp = exponentOf(currency);
  const m = /^([0-9]+)(?:\.([0-9]+))?$/.exec(text);
  if (m === null) throw new RangeError(`not a plain decimal amount: ${JSON.stringify(text)}`);
  const fraction = m[2] ?? '';
  if (fraction.length > exp) throw new RangeError(`${JSON.stringify(text)} has more decimal places than ${currency} (${exp})`);
  return toSafe(BigInt(m[1] as string) * 10n ** BigInt(exp) + BigInt(fraction.padEnd(exp, '0') || '0'), 'amount');
}

/** The minor-unit step for rounding to `majorUnits` whole units of a currency (10 USD → 1000). */
export function roundingStep(currency: string, majorUnits = 10): number {
  if (!Number.isSafeInteger(majorUnits) || majorUnits <= 0) throw new RangeError(`majorUnits must be a positive integer, got ${majorUnits}`);
  return toSafe(BigInt(majorUnits) * 10n ** BigInt(exponentOf(currency)), 'step');
}

/** The multiple of `step` at or below `minor`. */
export function roundDownToStep(minor: number, step: number): number {
  assertMinor(minor);
  if (!Number.isSafeInteger(step) || step <= 0) throw new RangeError(`step must be a positive integer, got ${step}`);
  return toSafe(divide(BigInt(minor), BigInt(step), 'floor') * BigInt(step), 'amount');
}

/** The multiple of `step` at or above `minor`. */
export function roundUpToStep(minor: number, step: number): number {
  assertMinor(minor);
  if (!Number.isSafeInteger(step) || step <= 0) throw new RangeError(`step must be a positive integer, got ${step}`);
  return toSafe(divide(BigInt(minor), BigInt(step), 'ceil') * BigInt(step), 'amount');
}

/**
 * Rounds a range outward to `majorUnits` of its currency: low down, high up (default 10 units).
 * Every other field travels with it, so a converted range keeps its `fx_rate_id` (Data Model §1;
 * review R-3).
 */
export function roundRangeOutward<R extends MoneyRange>(range: R, majorUnits = 10): R {
  checkRange(range);
  const step = roundingStep(range.currency, majorUnits);
  return { ...range, low_minor: roundDownToStep(range.low_minor, step), high_minor: roundUpToStep(range.high_minor, step) };
}

/** Sum of ranges in one currency (low with low, high with high). Throws on mixed currencies. */
export function sumRanges(currency: string, ranges: readonly MoneyRange[]): MoneyRange {
  exponentOf(currency);
  let low = 0n;
  let high = 0n;
  for (const r of ranges) {
    checkRange(r);
    if (r.currency !== currency) throw new RangeError(`cannot add ${r.currency} to ${currency} without an FX conversion`);
    low += BigInt(r.low_minor);
    high += BigInt(r.high_minor);
  }
  return { currency, low_minor: toSafe(low, 'low_minor'), high_minor: toSafe(high, 'high_minor') };
}

/** `percent`% of a range, widened: low floored, high ceiled (e.g. contingency, README §6.3). */
export function percentOfRangeOutward(range: MoneyRange, percent: number): MoneyRange {
  checkRange(range);
  if (!Number.isSafeInteger(percent) || percent < 0) throw new RangeError(`percent must be a non-negative integer, got ${percent}`);
  const p = BigInt(percent);
  return {
    currency: range.currency,
    low_minor: toSafe(divide(BigInt(range.low_minor) * p, 100n, 'floor'), 'low_minor'),
    high_minor: toSafe(divide(BigInt(range.high_minor) * p, 100n, 'ceil'), 'high_minor'),
  };
}

/** A rate string as an exact fraction units / 10^scale. Throws unless it matches ^[0-9]{1,10}\.[0-9]{1,8}$ and is above zero. */
export function parseRate(rate: string): { units: bigint; scale: number } {
  const m = RATE.exec(rate);
  if (m === null) throw new RangeError(`FX rate must be a decimal string like 120.00000000, got ${JSON.stringify(rate)}`);
  const fraction = m[2] as string;
  const units = BigInt(`${m[1]}${fraction}`);
  if (units === 0n) throw new RangeError('FX rate must be above zero');
  return { units, scale: fraction.length };
}

/**
 * Converts minor units of `from` into minor units of `to` with an FX rate, rounding
 * as asked. Works in both directions of the rate (base → quote multiplies, quote →
 * base divides); any other pair throws. Exponents may differ (USD 2 → UGX 0).
 */
export function convertMinor(amountMinor: number, from: string, to: string, fx: FxRate, rounding: Rounding): number {
  assertMinor(amountMinor);
  const { units, scale } = parseRate(fx.rate);
  const expFrom = BigInt(exponentOf(from));
  const expTo = BigInt(exponentOf(to));
  const amount = BigInt(amountMinor);
  if (from === fx.base && to === fx.quote) {
    return toSafe(divide(amount * units * 10n ** expTo, 10n ** BigInt(scale) * 10n ** expFrom, rounding), 'converted amount');
  }
  if (from === fx.quote && to === fx.base) {
    return toSafe(divide(amount * 10n ** BigInt(scale) * 10n ** expTo, units * 10n ** expFrom, rounding), 'converted amount');
  }
  throw new RangeError(`FX rate ${fx.id} (${fx.base}→${fx.quote}) cannot convert ${from} to ${to}`);
}

/** Converts a range with an FX rate, rounding outward (low down, high up), and records the rate ID. */
export function convertRangeOutward(range: MoneyRange, to: string, fx: FxRate): ConvertedRange {
  checkRange(range);
  return {
    currency: to,
    low_minor: convertMinor(range.low_minor, range.currency, to, fx, 'floor'),
    high_minor: convertMinor(range.high_minor, range.currency, to, fx, 'ceil'),
    fx_rate_id: fx.id,
  };
}

/** Exact major-unit parts of a minor amount: 162050 USD → { negative: false, integer: '1620', fraction: '50' }. */
export function minorToMajorParts(minor: number, currency: string): { negative: boolean; integer: string; fraction: string } {
  assertMinor(minor);
  const exp = exponentOf(currency);
  const digits = String(Math.abs(minor)).padStart(exp + 1, '0');
  return { negative: minor < 0, integer: digits.slice(0, digits.length - exp), fraction: digits.slice(digits.length - exp) };
}

/**
 * Groups a run of ASCII digits with commas: 'international' in threes (1,234,567),
 * 'indian' as lakh and crore (12,34,567: the last three, then twos).
 */
export function groupDigits(digits: string, style: 'international' | 'indian'): string {
  if (!/^[0-9]+$/.test(digits)) throw new RangeError(`groupDigits takes ASCII digits only, got ${JSON.stringify(digits)}`);
  if (digits.length <= 3) return digits;
  const head = digits.slice(0, -3);
  const tail = digits.slice(-3);
  const size = style === 'indian' ? 2 : 3;
  const groups: string[] = [];
  for (let end = head.length; end > 0; end -= size) groups.unshift(head.slice(Math.max(0, end - size), end));
  return `${groups.join(',')},${tail}`;
}

const BENGALI_ZERO = 0x09e6;

/** ASCII digits 0-9 to Bengali digits ০-৯; every other character is kept. */
export function toBengaliDigits(text: string): string {
  return text.replace(/[0-9]/g, (d) => String.fromCodePoint(BENGALI_ZERO + Number(d)));
}
