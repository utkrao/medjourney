// Checks on model text: V4 (placeholders), V6–V8 (lexicon output checks), V9
// (language) and V11 (personal data echoed). WP-07; contracts README §5.1, §5.2 rules
// 4–5; evals README §3 (placeholder token, stripped model text), §6.
//
// Model text since v1.3 (C-18): each option's explanation and each clarifying question
// (compose); the explanation (regenerate). The text checks run on the STRIPPED text:
// every well-formed placeholder token replaced by one space, whether or not it is on
// the allow-list (an unknown token is V4's, not V7's).
//
// V4, one code per placeholder at most:
// - any `{{` or `}}` outside a well-formed token → MALFORMED_PLACEHOLDER;
// - otherwise, any bare `[`, `]`, `{` or `}` outside a well-formed token → BARE_BRACKET
//   (contracts v1.5, K-1): to a user, "[REPLY_TIME]" or "{a}" in a question looks like an
//   unfilled slot, and PlanView/PlanEvent refuse it, so the model gets a retry instead. One
//   bracket code per text: a text that is already MALFORMED_PLACEHOLDER gets no BARE_BRACKET,
//   and V11's redaction tokens ([contact], [document_number], [name]) are V11's alone;
// - a token not on the run's allow-list → UNKNOWN_PLACEHOLDER (covers unknown options);
// - inside an option's explanation, an allow-listed token naming another option's item,
//   milestone or ID (it_<L>_, ms_<L>_, opt_<L>) → CROSS_OPTION_REF. Only for entries
//   whose option ID is known (contracts §5.2 rule 4); questions are not per option.

import { checkOutputText, type OutputLanguage } from '../safety/output-check.ts';
import type { CompiledLexicon } from '../safety/lexicon.ts';
import { normaliseForRedaction } from '../safety/normalise.ts';
import { redactNormalised } from '../safety/redact.ts';
import { failure, type Failure } from './codes.ts';

/** A placeholder token (evals README §3). */
export const PLACEHOLDER_TOKEN = /\{\{[a-z_]+(?::[A-Za-z0-9_.]+)*\}\}/g;

/** Model text with every placeholder token replaced by one space. */
export function stripPlaceholders(text: string): string {
  return text.replace(PLACEHOLDER_TOKEN, ' ');
}

/** The option letters a token refers to through item, milestone or option IDs. */
export function optionLettersIn(token: string): string[] {
  const letters: string[] = [];
  for (const seg of token.slice(2, -2).split(':')) {
    const m = /^(?:it|ms)_([A-Z])_/.exec(seg) ?? /^opt_([A-Z])$/.exec(seg);
    if (m !== null) letters.push(m[1] as string);
  }
  return letters;
}

const REDACTION_TOKENS = /\[(?:contact|document_number|name)\]/gi;

/**
 * K-1's bracket set (contracts v1.5.1 §5.2 rule 4; L-3, X-3): ASCII `[ ] { }` and the look-alikes a
 * reader would take for them: fullwidth ［ ］ ｛ ｝, the vertical and small presentation forms ﹇ ﹈ ﹛ ﹜ ﹝ ﹞,
 * and the white, quill, lenticular and tortoise-shell brackets ⟦ ⟧ 〚 〛 ⁅ ⁆ 【 】 〖 〗 〔 〕 〘 〙 ⦃ ⦄.
 * RenderedPlan.v1's pattern on the model text users see holds the same 30 characters.
 */
export const K1_BRACKETS = '[]{}［］｛｝﹇﹈﹛﹜﹝﹞⟦⟧〚〛⁅⁆【】〖〗〔〕〘〙⦃⦄';
const K1_CLASS = new RegExp(`[${K1_BRACKETS.replace(/[\\[\]]/g, '\\$&')}]`);

/**
 * K-1 (contracts v1.5 §5.2 rule 4; v1.5.1 adds the look-alikes): a bracket or brace left in stripped
 * model text, once V11's redaction tokens are set aside. Any character of K1_BRACKETS counts, and so
 * does anything whose NFKC form is an ASCII bracket (a compatibility form the list may miss). Callers
 * pass text with well-formed placeholders already stripped.
 */
export function hasBareBracket(stripped: string): boolean {
  return hasK1Bracket(stripped.replace(REDACTION_TOKENS, ' '));
}

/**
 * Any character of K1_BRACKETS, or one whose NFKC form is an ASCII bracket, with no exemption (contracts v1.5.2 §5.2
 * rule 4: a model text shown to the user holds none of them after its placeholders are resolved, record values
 * included). API P5 checks the resolved chat reply with it (review X-3).
 */
export function hasK1Bracket(text: string): boolean {
  return K1_CLASS.test(text) || /[[\]{}]/.test(text.normalize('NFKC'));
}

/** V4 on one model text. `ownLetter` is the option letter for an explanation of a known option, else null. */
export function checkPlaceholders(text: string, path: string, allowList: ReadonlySet<string>, ownLetter: string | null): Failure[] {
  const out: Failure[] = [];
  const tokens = text.match(PLACEHOLDER_TOKEN) ?? [];
  const rest = stripPlaceholders(text);
  if (rest.includes('{{') || rest.includes('}}')) out.push(failure('V4', 'MALFORMED_PLACEHOLDER', path));
  else if (hasBareBracket(rest)) out.push(failure('V4', 'BARE_BRACKET', path));
  for (const token of tokens) {
    if (!allowList.has(token)) out.push(failure('V4', 'UNKNOWN_PLACEHOLDER', path));
    else if (ownLetter !== null && optionLettersIn(token).some((l) => l !== ownLetter)) out.push(failure('V4', 'CROSS_OPTION_REF', path));
  }
  return out;
}

const BENGALI = /[ঀ-৿]/u;
const LETTERISH = /[\p{L}\p{Mn}\p{Mc}]/gu;

/** V9: `en` has no Bengali-block character; `bn` has at least 80% of its letters and marks in the Bengali block. The glossary check waits for a reviewed glossary (FA-8). */
export function languageOk(stripped: string, language: OutputLanguage): boolean {
  if (language === 'en') return !BENGALI.test(stripped);
  const letters = stripped.match(LETTERISH) ?? [];
  if (letters.length === 0) return true;
  const bengali = letters.filter((ch) => BENGALI.test(ch)).length;
  return bengali * 5 >= letters.length * 4;
}

const REDACTION_TOKEN = /\[(?:contact|document_number|name)\]/i;

/** V11: a redaction pattern would redact something in the text, or the text carries a redaction token. */
export function echoesPersonalData(stripped: string, lexicon: CompiledLexicon): boolean {
  if (REDACTION_TOKEN.test(stripped)) return true;
  return Object.keys(redactNormalised(normaliseForRedaction(stripped), lexicon).counts).length > 0;
}

/** V6, V7, V8, V9 and V11 on one model text (placeholders stripped here). */
export function checkModelText(text: string, path: string, language: OutputLanguage, lexicon: CompiledLexicon): Failure[] {
  const stripped = stripPlaceholders(text);
  const out: Failure[] = [];
  const c = checkOutputText(stripped, language, lexicon);
  if (c.forbidden_claims.length > 0) out.push(failure('V6', 'FORBIDDEN_CLAIM', path));
  if (c.digit) out.push(failure('V7', 'DIGIT_OUTSIDE_PLACEHOLDER', path));
  if (c.number_words.length > 0) out.push(failure('V7', 'NUMBER_WORD', path));
  if (c.clinical_recommendation.length > 0) out.push(failure('V8', 'CLINICAL_RECOMMENDATION', path));
  if (!languageOk(stripped, language)) out.push(failure('V9', 'WRONG_LANGUAGE', path));
  if (echoesPersonalData(stripped, lexicon)) out.push(failure('V11', 'PII_ECHO', path));
  return out;
}
