// RegenerateItem.v1 types: contracts v1.5.2, contracts/v1.5.2/schemas/RegenerateItem.v1.json (ADR-013).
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

import type { ReasonCode } from './common.ts';

/** Contracts v1.3 (T-019): shape unchanged. */
export type RegenerateItem = {
  option_set_id: string;
  /** HOSPITAL is never regenerated here; a hospital change is a new compose run. */
  slot: 'STAY_PRE' | 'STAY_RECOVERY' | 'TRANSFER' | 'INTERPRETER' | 'CARE_PHYSIO' | 'CARE_NURSING' | 'EQUIPMENT';
  candidate_id: string;
  reason_codes: ReasonCode[];
  /** One or two sentences. Words and placeholders only. No digits. */
  explanation: string;
};
