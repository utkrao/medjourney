// Display formats for the renderer (WP-08; catalogue §7 Formats; Design System §7).
//
// - Dates: `15 Jul 2027`; a same-month range `17–18 Jul 2027`; across months
//   `31 Jul – 6 Aug 2027`; across years `31 Dec 2027 – 2 Jan 2028`.
// - Money: USD `US$1,620`, ranges `US$1,620–2,490`; BDT `৳` with lakh grouping
//   (`৳1,94,400–2,98,800`). The catalogue sets only these two. Any other currency is
//   written `<ISO code> 1,234` with international grouping until design (T-003b) sets it.
//   A fraction shows only when it isn't zero (amounts are rounded to whole units anyway).
// - Distances: `0.5 km` (one decimal place). Counts: `2–3`.
// Code-written numbers only (G-11): nothing here reads model text.

import { daysBetween, parseIsoDate, civilFromDay, type IsoDate } from '../dates/dates.ts';
import { groupDigits, minorToMajorParts } from '../money/money.ts';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

function parts(date: IsoDate): { day: number; month: string; year: number } {
  const c = civilFromDay(parseIsoDate(date));
  return { day: c.day, month: MONTHS[c.month - 1] as string, year: c.year };
}

/** `15 Jul 2027`. */
export function formatDate(date: IsoDate): string {
  const p = parts(date);
  return `${p.day} ${p.month} ${p.year}`;
}

/** A date range in catalogue §7 form; one date when both ends are the same day. Throws if `to` is before `from`. */
export function formatDateRange(from: IsoDate, to: IsoDate): string {
  if (daysBetween(from, to) < 0) throw new RangeError(`date range ends before it starts: ${from} to ${to}`);
  if (from === to) return formatDate(from);
  const a = parts(from);
  const b = parts(to);
  if (a.year === b.year && a.month === b.month) return `${a.day}–${b.day} ${b.month} ${b.year}`;
  if (a.year === b.year) return `${a.day} ${a.month} – ${b.day} ${b.month} ${b.year}`;
  return `${formatDate(from)} – ${formatDate(to)}`;
}

function amount(minor: number, currency: string): string {
  const { negative, integer, fraction } = minorToMajorParts(minor, currency);
  const whole = groupDigits(integer, currency === 'BDT' || currency === 'INR' ? 'indian' : 'international');
  return `${negative ? '-' : ''}${whole}${/^0*$/.test(fraction) ? '' : `.${fraction}`}`;
}

function symbol(currency: string): string {
  if (currency === 'USD') return 'US$';
  if (currency === 'BDT') return '৳';
  return `${currency} `;
}

/** `US$1,240`, `৳1,48,800`, `KES 1,240`. */
export function formatMoney(minor: number, currency: string): string {
  return `${symbol(currency)}${amount(minor, currency)}`;
}

/** `US$1,620–2,490`; one amount when low equals high. */
export function formatMoneyRange(low: number, high: number, currency: string): string {
  if (low === high) return formatMoney(low, currency);
  return `${symbol(currency)}${amount(low, currency)}–${amount(high, currency)}`;
}

/** `0.5 km`, `1.0 km`. */
export function formatKm(km: number): string {
  if (!Number.isFinite(km) || km < 0) throw new RangeError(`distance must be a non-negative number, got ${km}`);
  return `${km.toFixed(1)} km`;
}

/** `2–3`, or `3` when both ends are equal. */
export function formatCountRange(low: number, high: number): string {
  return low === high ? `${low}` : `${low}–${high}`;
}

/** `Essential` from ESSENTIAL (the tier word of ttl_package_fee.v1). */
export function tierWord(tier: string): string {
  return tier.charAt(0) + tier.slice(1).toLowerCase();
}

/** Fills `[SLOT]` tokens; a slot without a value throws, so no template ships half-filled. */
export function fillSlots(template: string, slots: Readonly<Record<string, string>>): string {
  return template.replace(/\[([A-Z_$ ]+)\]/g, (whole, name: string) => {
    const value = slots[name];
    if (value === undefined) throw new RangeError(`template slot ${whole} has no value`);
    return value;
  });
}
