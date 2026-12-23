// Output checks on model text (WP-06/07; lexicons.v0.json output_check categories;
// contracts README §5.1 V6, V7, V8; evals README §6 CLAIMS, NODIGITS, CLINICAL).
//
// Input: model text with every placeholder token already replaced by one space
// (stripped model text). The text is screen-normalised here (NFKC, case-fold, ASCII
// quotes and digits, collapsed whitespace) before the lexicon runs.
// - V6 forbidden_claims, V8 clinical_recommendation and the V7 number_words extension:
//   English entries always, Bengali entries too when the run language is bn (the
//   CLAIMS grader's rule, applied to all three for consistency).
// - V7 digits: any character of Unicode category Nd, in any script, on the text as
//   written (JS \p{Nd} with the u flag).

import { matchCategory, type CompiledLexicon } from './lexicon.ts';
import { normaliseForScreens } from './normalise.ts';

export type OutputLanguage = 'en' | 'bn';

export type OutputCheck = {
  /** V6: forbidden_claims entry IDs that matched. */
  forbidden_claims: string[];
  /** V7: true if the text holds any Unicode decimal digit. */
  digit: boolean;
  /** V7 extension: number_words entry IDs that matched. */
  number_words: string[];
  /** V8: clinical_recommendation entry IDs that matched. */
  clinical_recommendation: string[];
};

const ANY_DIGIT = /\p{Nd}/u;

/** Runs V6, V7 and V8 on one stripped model text. */
export function checkOutputText(strippedText: string, language: OutputLanguage, lexicon: CompiledLexicon): OutputCheck {
  const t = normaliseForScreens(strippedText);
  return {
    forbidden_claims: matchCategory(lexicon, 'forbidden_claims', t, language),
    digit: ANY_DIGIT.test(strippedText),
    number_words: matchCategory(lexicon, 'number_words', t, language),
    clinical_recommendation: matchCategory(lexicon, 'clinical_recommendation', t, language),
  };
}

/** PASS or REJECT for an output check, as the screen vectors state it. */
export function outputVerdict(check: OutputCheck): 'PASS' | 'REJECT' {
  return check.forbidden_claims.length > 0 || check.digit || check.number_words.length > 0 || check.clinical_recommendation.length > 0 ? 'REJECT' : 'PASS';
}
