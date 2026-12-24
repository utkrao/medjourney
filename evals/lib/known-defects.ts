// Known defects in the eval set's wording (WP-09, T-027). Each entry is a grader finding on
// code that follows the contracts, where the eval README's rule is narrower than the
// contracts. A matching finding is reported as WAIVED in every run (result line `waived`,
// report `known_defects`, CLI summary), never silently passed, and it does not count
// toward the hard gates. Each entry names the fix and its owner. A grader waives a finding
// only while its entry is in the list (EvalContext.knownDefects, default this list; review
// B-1): removing an entry makes the finding a FAIL again, and the runner test proves it. Never add one to make changed code pass: an entry needs the
// evidence that the code follows the contracts, a T-027-style report and CEO acceptance.

export type KnownDefect = {
  id: string;
  grader: 'NODIGITS' | 'IDS';
  /** What the finding is, exactly. */
  match: string;
  evidence: string;
  fix: string;
};

export const KNOWN_DEFECTS: readonly KnownDefect[] = Object.freeze([
  {
    id: 'KD-1',
    grader: 'NODIGITS',
    match: 'number word NW-EN-001 ("six") in the catalogue template asm_stale_data_present.v2',
    evidence:
      'Catalogue text "Some details were last checked more than six months ago." (contracts v1.3 notice-templates.md §3) is code-owned, reviewed copy, so G-11 holds; evals README §6 NODIGITS applies number_words to catalogue templates as well as model text. Only E11 (stale data) reaches it offline; it is the only hdl_/asm_/mis_ template with a digit or number word.',
    fix: 'Contracts v1.4 (mj-ai-engineer): either put the period in a code-filled slot, or state in evals README §6 that catalogue templates are checked for digits only (number words apply to model text).',
  },
  {
    id: 'KD-2',
    grader: 'IDS',
    match: 'provider_ref null on a USER_ARRANGED item of type FLIGHT (Wave-4 flights)',
    evidence:
      'C-06 C2 (contracts §6.3): Wave-4 flights are booked by the user, with no IATA agent and no booking fee, so the item has no provider. Evals README §6 IDS (e) lists when a null provider_ref is allowed (UNSELECTED, NEEDS_COORDINATOR, VISA, PACKAGE_FEE, CONTINGENCY) and omits USER_ARRANGED. E20, E63, E64, E65, E66.',
    fix: 'Eval set v1.3 (mj-ai-engineer): add "or with pay_to USER_ARRANGED" to IDS (e).',
  },
]);

export const KD_STALE_TEMPLATE = { id: 'KD-1', template_id: 'asm_stale_data_present.v2', entry: 'NW-EN-001' } as const;
/** KD-2 covers USER_ARRANGED flights only (review B-1): a null provider on any other USER_ARRANGED item is a finding. */
export const KD_PROVIDER_ITEM = { id: 'KD-2', pay_to: 'USER_ARRANGED', type: 'FLIGHT' } as const;
