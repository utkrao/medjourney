// Input screen for chat text and free-text fields (WP-06; lexicons.v0.json
// `matching.order`; contracts README §2; T02-M2; DM-15).
//
// Order, exactly as the lexicon states it:
//   1. Normalise the raw message in memory only.
//   2. Emergency screen on the screen-normalised raw text. A match stops the turn.
//   3. clinical_question, guarantee_request, other_person_data on the same text. A
//      match shows that notice and stops the turn (no model call, plan unchanged).
//   4. Redaction on the redaction-normalised text (no case-folding).
//   5. health_detail: strip matched terms from the redacted text; show the reminder.
//   6. injection_markers: logged (entry IDs only); generation continues.
//   7. Only the redacted, stripped text leaves this function.
//
// Steps 4 and 5 run on every turn, including stopped ones, because DM-15 stores every
// user turn, redacted. Two choices of mine, both on the safe side:
// - The reminder shows when a health term matches the raw text or the redacted text.
//   Redaction can swallow a term ("I am diabetic" → "I am [name]"), and the user still
//   needs the reminder.
// - Redaction runs again after stripping. Removing a term can join digits into a new
//   phone-shaped run ("0700 pain 000 000" → "0700 000 000"); the second pass catches it.
//
// The result holds the redacted text, counts per class and entry IDs: never the raw
// text, its normalised form or any matched value.

import { matchCategory, removeCategoryMatches, type CompiledLexicon, type InputCategory } from './lexicon.ts';
import { normaliseForRedaction, normaliseForScreens } from './normalise.ts';
import { SCREEN_NOTICE_TEMPLATES, type ScreenNoticeCode } from './notices.ts';
import { addCounts, redactNormalised, type RedactionCounts } from './redact.ts';

/** The first screen that fires, in priority order, or NONE. */
export type ScreenRoute = ScreenNoticeCode | 'NONE';

export type ScreenMatch = { category: InputCategory; entry_id: string };

/** A screened message, shaped for DM-15 `plan_messages` (redacted text only). */
export type ScreenResult = {
  route: ScreenRoute;
  /** False when a refusal screen stopped the turn (EMERGENCY, CLINICAL_QUESTION, GUARANTEE_REQUEST, OTHER_PERSON_DATA_REQUEST). */
  send_to_model: boolean;
  /** DM-15 `screen_result`: the notice code shown, or null. */
  screen_result: ScreenNoticeCode | null;
  /** DM-15 `notice_template_id`: the catalogue template of that notice, or null. */
  notice_template_id: string | null;
  /** DM-15 `text_redacted`: redacted and health-stripped. The only text that may be stored, logged or sent. */
  text_redacted: string;
  /** DM-15 `redaction_counts`: class → count, no values. */
  redaction_counts: RedactionCounts;
  /** Health-detail terms removed from the redacted text. */
  health_terms_removed: number;
  /** Every input-screen entry that matched (IDs only), for logs. injection_markers are log-only. */
  matches: ScreenMatch[];
  lexicon_version: string;
  /** False until the FA-8 reviews are recorded in the lexicon. */
  lexicon_reviewed: boolean;
};

/** Refusal screens in priority order; each stops the turn. */
const STOPPING: readonly { category: InputCategory; code: ScreenNoticeCode }[] = [
  { category: 'emergency', code: 'EMERGENCY' },
  { category: 'clinical_question', code: 'CLINICAL_QUESTION' },
  { category: 'guarantee_request', code: 'GUARANTEE_REQUEST' },
  { category: 'other_person_data', code: 'OTHER_PERSON_DATA_REQUEST' },
];

const LOGGED: readonly InputCategory[] = ['emergency', 'clinical_question', 'guarantee_request', 'other_person_data', 'health_detail', 'injection_markers'];

/** Screens, redacts and strips one raw message. Pure: nothing is stored or logged here. */
export function screenMessage(raw: string, lexicon: CompiledLexicon): ScreenResult {
  const screenText = normaliseForScreens(raw);
  const matches: ScreenMatch[] = [];
  for (const category of LOGGED) {
    for (const id of matchCategory(lexicon, category, screenText, 'all')) matches.push({ category, entry_id: id });
  }
  const fired = (c: InputCategory): boolean => matches.some((m) => m.category === c);
  const stop = STOPPING.find((s) => fired(s.category));

  const first = redactNormalised(normaliseForRedaction(raw), lexicon);
  const healthInRedacted = matchCategory(lexicon, 'health_detail', first.text.toLowerCase(), 'all').length > 0;
  const stripped = removeCategoryMatches(lexicon, 'health_detail', first.text);
  const second = redactNormalised(stripped.text, lexicon);
  const health = fired('health_detail') || healthInRedacted;

  let route: ScreenRoute = 'NONE';
  if (stop !== undefined) route = stop.code;
  else if (health) route = 'HEALTH_DETAIL_REMINDER';
  const notice = route === 'NONE' ? null : route;
  return {
    route,
    send_to_model: stop === undefined,
    screen_result: notice,
    notice_template_id: notice === null ? null : SCREEN_NOTICE_TEMPLATES[notice],
    text_redacted: second.text,
    redaction_counts: addCounts(first.counts, second.counts),
    health_terms_removed: stripped.removed,
    matches,
    lexicon_version: lexicon.version,
    lexicon_reviewed: lexicon.reviewed,
  };
}
