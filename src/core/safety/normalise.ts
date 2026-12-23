// Text normalisation for the safety screens, redaction and output checks (WP-06;
// lexicons.v0.json `matching.normalise_for_screens` / `normalise_for_redaction`).
//
// Both forms: Unicode NFKC, curly quotes and apostrophes to ASCII, every Unicode
// decimal digit (category Nd, any script) to ASCII 0-9, whitespace runs to one space,
// trimmed. The screen form is also case-folded; the redaction form never is (each
// redaction pattern carries its own flags, T02-M3).
//
// The normalised text lives in memory only. Nothing here stores or logs it.

const SINGLE_QUOTES = /[‘’‚‛′]/g;
const DOUBLE_QUOTES = /[“”„‟″]/g;
const NON_ASCII_DIGIT = /(?![0-9])\p{Nd}/gu;
const IS_DIGIT = /^\p{Nd}$/u;

/**
 * The ASCII digit for one Unicode decimal digit. Unicode encodes every Nd digit set
 * as a contiguous run starting at zero, so the value is the distance to the start of
 * the run, modulo 10 (some runs of ten sit next to each other).
 */
export function digitValue(ch: string): number {
  let cp = ch.codePointAt(0) as number;
  let offset = 0;
  while (cp > 0 && IS_DIGIT.test(String.fromCodePoint(cp - 1))) {
    cp--;
    offset++;
  }
  return offset % 10;
}

/** Every Unicode decimal digit (Nd) to its ASCII digit; other characters unchanged. */
export function digitsToAscii(text: string): string {
  return text.replace(NON_ASCII_DIGIT, (ch) => String(digitValue(ch)));
}

/** NFKC, ASCII quotes, ASCII digits, collapsed and trimmed whitespace. Case is kept. */
export function normaliseForRedaction(text: string): string {
  return digitsToAscii(text.normalize('NFKC').replace(SINGLE_QUOTES, "'").replace(DOUBLE_QUOTES, '"'))
    .replace(/\s+/gu, ' ')
    .trim();
}

/** The redaction form, case-folded (lower case). Used by the input screens and the output checks. */
export function normaliseForScreens(text: string): string {
  return normaliseForRedaction(text).toLowerCase();
}
