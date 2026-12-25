// Redaction (WP-06; lexicons.v0.json `redaction_patterns`, lexicon 0.3.0; README §2,
// T02-M3, AC-D13 widened).
//
// - Runs on the redaction-normalised text (no case-folding), pattern by pattern in the
//   listed order. Each pattern replaces its `replace_group` (0 = the whole match) with
//   its token: [document_number], [contact] or [name].
// - RD-007 (phones) replaces only matches holding min_digits…max_digits digits, so
//   dates (8 digits) are kept.
// - Name patterns with use_stop_words follow matching.name_rule: if the first captured
//   token is a stop word or ends in -ing or -ly, nothing is redacted; otherwise the
//   tokens up to the first stop word are. Interpretation: a token is compared with the
//   stop words after trimming the `'`, `.` and `-` the capture class allows at its
//   ends, so "I am fine." keeps "fine." (a stop word) instead of redacting it.
// - The result carries counts per class, never the matched values (DM-15).

import { normaliseForRedaction } from './normalise.ts';
import type { CompiledLexicon, CompiledRedaction, RedactionClass } from './lexicon.ts';

export type RedactionCounts = Partial<Record<RedactionClass, number>>;

export type RedactionResult = {
  /** The text with every redacted span replaced by its token. */
  text: string;
  /** Spans replaced, per class. Classes with no replacement are absent. */
  counts: RedactionCounts;
  /** Entry IDs that replaced at least one span (no values). */
  entryIds: string[];
};

const TOKEN = /\S+/gu;
const TRIM = /^['.-]+|['.-]+$/g;

/**
 * The part of a captured name to redact under the stop-word rule, as a length from
 * the start of the capture, or 0 when nothing is redacted.
 */
export function namePrefixLength(captured: string, stopWords: ReadonlySet<string>): number {
  const tokens = [...captured.matchAll(TOKEN)];
  const first = tokens[0];
  if (first === undefined) return 0;
  const head = first[0].replace(TRIM, '').toLowerCase();
  if (head === '' || stopWords.has(head) || head.endsWith('ing') || head.endsWith('ly')) return 0;
  let end = 0;
  for (const t of tokens) {
    if (stopWords.has(t[0].replace(TRIM, '').toLowerCase())) break;
    end = (t.index as number) + t[0].length;
  }
  return end;
}

function digitCount(s: string): number {
  return s.replace(/[^0-9]/g, '').length;
}

/** Spans [start, end) that one redaction pattern replaces in `text`. */
function spansFor(text: string, p: CompiledRedaction, stopWords: ReadonlySet<string>): [number, number][] {
  const spans: [number, number][] = [];
  for (const m of text.matchAll(p.re)) {
    const where = m.indices?.[p.group];
    if (where === undefined) continue;
    const [start, end] = where;
    if (end <= start) continue;
    const captured = text.slice(start, end);
    if (p.minDigits !== null || p.maxDigits !== null) {
      const n = digitCount(captured);
      if ((p.minDigits !== null && n < p.minDigits) || (p.maxDigits !== null && n > p.maxDigits)) continue;
    }
    if (p.useStopWords) {
      const len = namePrefixLength(captured, stopWords);
      if (len === 0) continue;
      spans.push([start, start + len]);
    } else {
      spans.push([start, end]);
    }
  }
  return spans;
}

/** Redacts text that is already redaction-normalised. */
export function redactNormalised(text: string, lexicon: CompiledLexicon): RedactionResult {
  let out = text;
  const counts: RedactionCounts = {};
  const entryIds: string[] = [];
  for (const p of lexicon.redaction) {
    const spans = spansFor(out, p, lexicon.stopWords);
    if (spans.length === 0) continue;
    for (let i = spans.length - 1; i >= 0; i--) {
      const [start, end] = spans[i] as [number, number];
      out = out.slice(0, start) + p.replacement + out.slice(end);
    }
    counts[p.class] = (counts[p.class] ?? 0) + spans.length;
    entryIds.push(p.id);
  }
  return { text: out, counts, entryIds };
}

/** Normalises (no case-folding) and redacts raw text. */
export function redact(raw: string, lexicon: CompiledLexicon): RedactionResult {
  return redactNormalised(normaliseForRedaction(raw), lexicon);
}

/** Adds two count objects. */
export function addCounts(a: RedactionCounts, b: RedactionCounts): RedactionCounts {
  const out: RedactionCounts = { ...a };
  for (const [k, v] of Object.entries(b) as [RedactionClass, number][]) out[k] = (out[k] ?? 0) + v;
  return out;
}
