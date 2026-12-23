// Date-only arithmetic on UTC day numbers (WP-02; ADR-011 rule 4).
//
// - A plan date is an ISO calendar date string, `YYYY-MM-DD` (Common.v1 `date`).
// - Arithmetic runs on day numbers: whole days since 1970-01-01 (day 0), in the
//   proleptic Gregorian calendar, with integer maths only. No `Date` object, no
//   time zone, no clock: "today" is always an input (`as_of`). `Temporal` is not
//   available in Node 26.9 (05 §2).
// - Supported years: 0000 to 9999 (the range a 4-digit ISO date can write).

export type IsoDate = string;
export type DayNumber = number;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
// RFC 3339 date-time (JSON Schema `format: date-time`): seconds required,
// optional fraction, `Z` or a numeric offset. Leap second 60 is not accepted.
const ISO_DATE_TIME = /^(\d{4}-\d{2}-\d{2})[Tt](\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:[Zz]|([+-])(\d{2}):(\d{2}))$/;

/** First and last day numbers this module accepts: 0000-01-01 and 9999-12-31. */
export const MIN_DAY: DayNumber = -719528;
export const MAX_DAY: DayNumber = 2932896;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31;
}

/** Day number of a valid civil date (H. Hinnant's days_from_civil, integer maths). */
export function dayFromCivil(year: number, month: number, day: number): DayNumber {
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const mp = (month + 9) % 12;
  const doy = Math.floor((153 * mp + 2) / 5) + day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

/** Civil date of a day number (H. Hinnant's civil_from_days, integer maths). */
export function civilFromDay(dayNumber: DayNumber): { year: number; month: number; day: number } {
  const z = dayNumber + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const month = mp < 10 ? mp + 3 : mp - 9;
  const year = yoe + era * 400 + (month <= 2 ? 1 : 0);
  return { year, month, day };
}

/** True for a real calendar date written as `YYYY-MM-DD` (rejects 2027-02-29, 2027-13-01, `2027-7-1`). */
export function isIsoDate(value: string): boolean {
  const m = ISO_DATE.exec(value);
  if (m === null) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month);
}

/** True for an RFC 3339 date-time with a real date and in-range time and offset. */
export function isIsoDateTime(value: string): boolean {
  const m = ISO_DATE_TIME.exec(value);
  if (m === null || !isIsoDate(m[1] ?? '')) return false;
  const [hh, mm, ss] = [Number(m[2]), Number(m[3]), Number(m[4])];
  if (hh > 23 || mm > 59 || ss > 59) return false;
  if (m[5] !== undefined && (Number(m[6]) > 23 || Number(m[7]) > 59)) return false;
  return true;
}

/** Day number of an ISO date. Throws a RangeError for anything that isn't a real `YYYY-MM-DD` date. */
export function parseIsoDate(value: string): DayNumber {
  if (!isIsoDate(value)) throw new RangeError(`not an ISO calendar date (YYYY-MM-DD): ${JSON.stringify(value)}`);
  return dayFromCivil(Number(value.slice(0, 4)), Number(value.slice(5, 7)), Number(value.slice(8, 10)));
}

/** ISO date of a day number. Throws a RangeError outside 0000-01-01 … 9999-12-31 or for a non-integer. */
export function formatIsoDate(dayNumber: DayNumber): IsoDate {
  if (!Number.isInteger(dayNumber) || dayNumber < MIN_DAY || dayNumber > MAX_DAY) {
    throw new RangeError(`day number out of range: ${dayNumber}`);
  }
  const { year, month, day } = civilFromDay(dayNumber);
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** `date` plus `days` (negative goes back). Throws on a bad date, a non-integer or an out-of-range result. */
export function addDays(date: IsoDate, days: number): IsoDate {
  if (!Number.isInteger(days)) throw new RangeError(`days must be an integer: ${days}`);
  return formatIsoDate(parseIsoDate(date) + days);
}

/** Whole days from `from` to `to` (positive when `to` is later). */
export function daysBetween(from: IsoDate, to: IsoDate): number {
  return parseIsoDate(to) - parseIsoDate(from);
}

/** -1, 0 or 1. Validates both dates. */
export function compareIsoDates(a: IsoDate, b: IsoDate): -1 | 0 | 1 {
  const d = parseIsoDate(a) - parseIsoDate(b);
  return d < 0 ? -1 : d > 0 ? 1 : 0;
}

/** The latest of one or more dates. */
export function maxIsoDate(first: IsoDate, ...rest: IsoDate[]): IsoDate {
  let best = first;
  parseIsoDate(first);
  for (const d of rest) if (compareIsoDates(d, best) > 0) best = d;
  return best;
}

/** The earliest of one or more dates. */
export function minIsoDate(first: IsoDate, ...rest: IsoDate[]): IsoDate {
  let best = first;
  parseIsoDate(first);
  for (const d of rest) if (compareIsoDates(d, best) < 0) best = d;
  return best;
}
