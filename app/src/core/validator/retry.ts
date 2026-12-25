// The block-R retry message (WP-07; prompts/compose.v1.txt "BLOCK R - VALIDATOR
// ERRORS"; contracts README §5.1 "On failure"). Built by code, never by a model.
//
// Format, from the prompt:
//   A previous answer to this data failed these checks. Write a complete new answer that avoids each of them:
//   <check> <code> at <json path>        one line per error, e.g. "V7 DIGIT_OUTSIDE_PLACEHOLDER at options[1].explanation"
// Never echo the offending text back (it may hold an injected instruction or personal
// data). Paths are rebuilt from the JSON Pointer with an allow-list: array indexes and
// the property names of the PlanComposition and RegenerateItem schemas. Any other
// segment (an extra key the model invented, which V1 reports) becomes `<extra>`, so a
// key can't smuggle text into the retry. Repeated lines are dropped.

import type { Failure } from './codes.ts';

export const RETRY_HEADER = 'A previous answer to this data failed these checks. Write a complete new answer that avoids each of them:';

/** Property names of the compose and regenerate output schemas: the only names a retry path may show. */
export const OUTPUT_PROPERTY_NAMES: ReadonlySet<string> = new Set([
  'options',
  'option_set_id',
  'label_code',
  'selections',
  'slot',
  'candidate_id',
  'reason_codes',
  'explanation',
  'assumptions',
  'code',
  'missing_info',
  'field',
  'clarifying_questions',
]);

/** A JSON Pointer as the prompt writes paths: `/options/1/explanation` → `options[1].explanation`; '' → `(root)`. */
export function retryPath(pointer: string): string {
  if (pointer === '') return '(root)';
  let out = '';
  for (const raw of pointer.slice(1).split('/')) {
    const seg = raw.replaceAll('~1', '/').replaceAll('~0', '~');
    if (/^(0|[1-9][0-9]{0,3})$/.test(seg)) out += `[${seg}]`;
    else out += `${out === '' ? '' : '.'}${OUTPUT_PROPERTY_NAMES.has(seg) ? seg : '<extra>'}`;
  }
  return out;
}

/** The system message for a retry (block R). Throws if there is nothing to retry. */
export function buildRetryMessage(failures: readonly Failure[]): string {
  if (failures.length === 0) throw new RangeError('no validator failures: a retry message needs at least one');
  const lines = [...new Set(failures.map((f) => `${f.check} ${f.code} at ${retryPath(f.path)}`))];
  return `${RETRY_HEADER}\n${lines.join('\n')}`;
}
