// PlanComposition.v1 types: contracts v1.5.1, contracts/v1.5.1/schemas/PlanComposition.v1.json (ADR-013).
//
// A hand-maintained TypeScript view of the schema. The schema is the contract of
// record and wins on any difference. Erasable syntax only (ADR-011).
// - Named parts of a schema are `<Schema><Def>` (CandidateSetHospital); Common.v1
//   parts keep their own names (HospitalId, LabelCode), and inline enums equal to a
//   Common enum use the Common type.
// - Patterns, lengths, numeric bounds and conditional rules (allOf if/then, oneOf,
//   anyOf of `required`) are not expressed here: the contract checker enforces them.
// - First drafted mechanically from the schema by a throwaway script (not shipped),
//   then edited by hand. types.test.ts checks every property name and enum value
//   against the schema copy; WP-12's tsc checks the examples against these types.
//
// The same type serves PlanComposition.v1.validator.json, which adds only limits
// (maxItems, uniqueItems, lengths) to this shape.

import type { AssumptionCode, LabelCode, MissingField, ReasonCode, Slot } from './common.ts';

/** One slot choice: a candidate listed for the slot, and reason codes eligible for it (V3, V13). */
export type PlanCompositionSelection = {
  slot: Slot;
  /** One of the listed candidates for this slot in this option set. */
  candidate_id: string;
  /** Only codes listed as eligible for this candidate. */
  reason_codes: ReasonCode[];
};

/** One entry per option set: copied ID and label, the selections, and the hidden one-sentence explanation (C-20). */
export type PlanCompositionOption = {
  /** Copy from OPTION_SETS. */
  option_set_id: string;
  /** Copy from OPTION_SETS. */
  label_code: LabelCode;
  /** One selection for every OPEN slot of this option set. HOSPITAL: copy its single candidate. */
  selections: PlanCompositionSelection[];
  /** One short sentence that introduces the option, for our team: stored, not shown to the user. Words and placeholders only. No digits, durations, relative dates or claims about recovery, risk or results. */
  explanation: string;
};

/** The compose model's structured output (v1.3, C-18): codes and choices, a hidden explanation per option, and up to three clarifying questions. No headline, assumption text or missing-information reason. */
export type PlanComposition = {
  /** One entry per option set in OPTION_SETS, at most three. */
  options: PlanCompositionOption[];
  /** One entry for every mandatory assumption code, plus any allowed code you need. Codes only: our system shows reviewed text for each code. */
  assumptions: { code: AssumptionCode }[];
  /** The field code for each important piece of missing information. Codes only: our system shows reviewed text for each code. */
  missing_info: { field: MissingField }[];
  /** At most three short questions, shown to the user. Empty if nothing important is missing. Words and placeholders only. No digits. */
  clarifying_questions: string[];
};
