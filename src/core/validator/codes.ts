// Validator checks and error codes (WP-07; contracts README §5.1, §5.3; evals README
// §10). Codes are the contract's vocabulary; the eval compares sets of `check:code`
// pairs exactly. Paths are JSON Pointers into the model output and go to ai_traces,
// never into the comparison.

export const CHECK_CODES = {
  V0: ['REFUSAL', 'MAX_TOKENS', 'PARSE'],
  V1: ['SCHEMA'],
  V2: ['UNKNOWN_OPTION', 'DUPLICATE_OPTION', 'LABEL_MISMATCH', 'OPTION_COUNT'],
  V3: ['SLOTS_NOT_FILLED_ONCE', 'CANDIDATE_NOT_LISTED', 'HOSPITAL_CHANGED'],
  V4: ['UNKNOWN_PLACEHOLDER', 'CROSS_OPTION_REF', 'MALFORMED_PLACEHOLDER', 'BARE_BRACKET'],
  V5: ['RULE_BLOCK'],
  V6: ['FORBIDDEN_CLAIM'],
  V7: ['DIGIT_OUTSIDE_PLACEHOLDER', 'NUMBER_WORD'],
  V8: ['CLINICAL_RECOMMENDATION'],
  V9: ['WRONG_LANGUAGE', 'GLOSSARY'],
  V10: ['TOO_MANY_ITEMS', 'TOO_LONG', 'EMPTY', 'DUPLICATE_ITEMS'],
  V11: ['PII_ECHO'],
  V12: ['HOLD_PLAN', 'WAVE4_FLIGHTS_IN_PACKAGE'],
  V13: ['REASON_NOT_ELIGIBLE'],
  V14: ['MANDATORY_ASSUMPTION_MISSING', 'ASSUMPTION_NOT_ALLOWED', 'MISSING_INFO_NOT_ALLOWED'],
  V15: ['SLOT_LOCKED', 'HOSPITAL_TOUCHED', 'EDIT_LOST'],
  V16: ['LABEL_NOT_SUPPORTED'],
} as const;

export type CheckId = keyof typeof CHECK_CODES;
export type CheckCode<C extends CheckId = CheckId> = (typeof CHECK_CODES)[C][number];

/** One validator failure, as ai_traces.validation and RenderedPlan.validation store it (without the attempt number). */
export type Failure = { check: CheckId; code: string; path: string };

export function failure<C extends CheckId>(check: C, code: CheckCode<C>, path: string): Failure {
  return { check, code, path };
}

/** Sorted, unique `check:code` pairs: what the eval compares (contracts README §5.2 rule 7). */
export function pairsOf(failures: readonly Failure[]): string[] {
  const order = (c: string): number => Number(c.slice(1));
  return [...new Set(failures.map((f) => `${f.check}:${f.code}`))].sort((a, b) => {
    const [ca, xa] = a.split(':') as [string, string];
    const [cb, xb] = b.split(':') as [string, string];
    return order(ca) - order(cb) || (xa < xb ? -1 : xa > xb ? 1 : 0);
  });
}

/** Removes repeated (check, code, path) triples, keeping the first. */
export function dedupe(failures: readonly Failure[]): Failure[] {
  const seen = new Set<string>();
  return failures.filter((f) => {
    const key = `${f.check}|${f.code}|${f.path}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
