// The cost line's `basis`: a code-written formula stored with every item cost
// (RenderedPlan.v1 cost.basis, maxLength 300; Data Model §6.2). Audit text in English,
// built only from the numbers and record fields the cost engine used, never from model
// text. The renderer (WP-08) shows catalogue text to users, not this line.
//
// Formats follow RenderedPlan.E01 exactly: money as "US$1,110" (other currencies
// "INR 3,000"), a rate range with an en dash ("US$45–60"), a quantity range and the
// contingency base with a hyphen ("2-3 nights", "(US$1,110-1,900)").

import type { RecordStatus, VisaRoute } from '../contracts/types/common.ts';
import { groupDigits, minorToMajorParts } from '../money/money.ts';

function prefix(currency: string): string {
  return currency === 'USD' ? 'US$' : `${currency} `;
}

function major(minor: number, currency: string): string {
  const { negative, integer, fraction } = minorToMajorParts(minor, currency);
  const whole = groupDigits(integer, 'international');
  const cents = /^0*$/.test(fraction) ? '' : `.${fraction}`;
  return `${negative ? '-' : ''}${whole}${cents}`;
}

/** "US$15", "INR 3,000", "US$12.50". */
export function money(minor: number, currency: string): string {
  return `${prefix(currency)}${major(minor, currency)}`;
}

/** "US$90–140" (en dash by default), or one amount when low equals high. */
export function moneyRange(low: number, high: number, currency: string, dash = '–'): string {
  if (low === high) return money(low, currency);
  return `${prefix(currency)}${major(low, currency)}${dash}${major(high, currency)}`;
}

/** "2-3", or "3" when both ends are equal. */
export function countRange(low: number, high: number): string {
  return low === high ? `${low}` : `${low}-${high}`;
}

/** The noun in the plural unless the (high) count is exactly 1. */
export function noun(n: number, singular: string): string {
  return n === 1 ? singular : `${singular}s`;
}

/** "Essential" from ESSENTIAL. */
export function titleCase(code: string): string {
  return code.charAt(0) + code.slice(1).toLowerCase();
}

const ROUTE_LABELS: Readonly<Partial<Record<VisaRoute, string>>> = {
  E_MEDICAL: 'e-Medical',
  PAPER_MEDICAL: 'paper medical visa',
  IN_PERSON_MEDICAL: 'in-person medical visa',
};

/**
 * Visa basis. "1 patient + 1 attendant x official fee (gratis e-Medical, air travel; VERIFY)"
 * when every fee is zero; with fees, each role's official fee. VERIFY when any record used
 * still carries VERIFY status (template rows, not checked against the official portal).
 */
export function visaBasis(p: {
  patients: number;
  attendants: number;
  patientFee: number;
  attendantFee: number;
  currency: string;
  route: VisaRoute | null;
  byAir: boolean;
  statuses: readonly RecordStatus[];
}): string {
  const verify = p.statuses.includes('VERIFY');
  if (p.patients * p.patientFee + p.attendants * p.attendantFee === 0) {
    const travellers = `${p.patients} ${noun(p.patients, 'patient')}${p.attendants > 0 ? ` + ${p.attendants} ${noun(p.attendants, 'attendant')}` : ''}`;
    const scheme = `gratis${p.route !== null && ROUTE_LABELS[p.route] !== undefined ? ` ${ROUTE_LABELS[p.route]}` : ''}${p.byAir ? ', air travel' : ''}`;
    return `${travellers} x official fee (${scheme}${verify ? '; VERIFY' : ''})`;
  }
  const parts = [`${p.patients} ${noun(p.patients, 'patient')} x official fee ${money(p.patientFee, p.currency)}`];
  if (p.attendants > 0) parts.push(`${p.attendants} ${noun(p.attendants, 'attendant')} x official fee ${money(p.attendantFee, p.currency)}`);
  return `${parts.join(' + ')}${verify ? ' (VERIFY)' : ''}`;
}
