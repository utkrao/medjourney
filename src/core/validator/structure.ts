// V2 (options), V3 (selections), V13 (reason codes) and V14 (assumption codes and, v1.5,
// missing-information fields), with
// the precedence of contracts README §5.2 (X-M8). WP-07.
//
// §5.2 rules applied here:
// 2. For each option entry in order: an unknown ID → V2:UNKNOWN_OPTION; a repeated ID
//    → V2:DUPLICATE_OPTION on the repeat. Those entries get no V3 and no V13 (their
//    explanation still gets V4 and the text checks, elsewhere). A known entry with the
//    wrong label → V2:LABEL_MISMATCH, and V3 still runs. If the known, unique entries
//    don't cover every option set → one V2:OPTION_COUNT.
// 3. Known entries only: HOSPITAL ≠ the generator's hospital → V3:HOSPITAL_CHANGED (it
//    supersedes CANDIDATE_NOT_LISTED); another candidate not in its slot's top 3 →
//    V3:CANDIDATE_NOT_LISTED; slot coverage wrong → one V3:SLOTS_NOT_FILLED_ONCE per
//    option. A selection that fails V3 is not checked by V13.
// Interpretation where §5.2 is silent: a selection for a slot that is not OPEN, or a
// second selection for an OPEN slot, is a coverage error (SLOTS_NOT_FILLED_ONCE); that
// selection counts as failing V3, so V13 skips it.

import type { OptionSets, OptionSetsOptionSet } from '../contracts/types/option-sets.ts';
import type { PlanComposition } from '../contracts/types/plan-composition.ts';
import { failure, type Failure } from './codes.ts';

/** How V2 classified each option entry of the composition. */
export type EntryInfo = {
  index: number;
  optionSetId: string;
  /** The option set when the ID is known (repeats included), else null. */
  set: OptionSetsOptionSet | null;
  /** True for the first entry with a known ID; V3 and V13 run only on these. */
  primary: boolean;
};

export type StructureResult = { failures: Failure[]; entries: EntryInfo[] };

/** V2, V3 and V13 for a composition that passed V0 and V1. */
export function checkOptionsAndSelections(comp: PlanComposition, optionSets: OptionSets): StructureResult {
  const failures: Failure[] = [];
  const byId = new Map(optionSets.option_sets.map((s) => [s.option_set_id, s]));
  const seen = new Set<string>();
  const entries: EntryInfo[] = comp.options.map((o, index) => {
    const set = byId.get(o.option_set_id) ?? null;
    const at = `/options/${index}`;
    if (set === null) {
      failures.push(failure('V2', 'UNKNOWN_OPTION', `${at}/option_set_id`));
      return { index, optionSetId: o.option_set_id, set, primary: false };
    }
    if (seen.has(o.option_set_id)) {
      failures.push(failure('V2', 'DUPLICATE_OPTION', `${at}/option_set_id`));
      return { index, optionSetId: o.option_set_id, set, primary: false };
    }
    seen.add(o.option_set_id);
    if (o.label_code !== set.label_code) failures.push(failure('V2', 'LABEL_MISMATCH', `${at}/label_code`));
    return { index, optionSetId: o.option_set_id, set, primary: true };
  });
  if (optionSets.option_sets.some((s) => !seen.has(s.option_set_id))) failures.push(failure('V2', 'OPTION_COUNT', '/options'));

  for (const e of entries) {
    if (!e.primary || e.set === null) continue;
    const option = comp.options[e.index] as PlanComposition['options'][number];
    const set = e.set;
    const at = `/options/${e.index}/selections`;
    const counts = new Map<string, number>();
    const failedV3 = new Set<number>();
    let coverageBad = false;
    option.selections.forEach((sel, j) => {
      const slot = set.slots.find((s) => s.slot === sel.slot);
      const n = (counts.get(sel.slot) ?? 0) + 1;
      counts.set(sel.slot, n);
      if (slot === undefined || slot.state !== 'OPEN' || n > 1) {
        coverageBad = true;
        failedV3.add(j);
        return;
      }
      if (sel.slot === 'HOSPITAL') {
        if (sel.candidate_id !== set.hospital_id) {
          failures.push(failure('V3', 'HOSPITAL_CHANGED', `${at}/${j}/candidate_id`));
          failedV3.add(j);
        }
      } else if (!slot.candidates.some((c) => c.candidate_id === sel.candidate_id)) {
        failures.push(failure('V3', 'CANDIDATE_NOT_LISTED', `${at}/${j}/candidate_id`));
        failedV3.add(j);
      }
    });
    for (const s of set.slots) if (s.state === 'OPEN' && counts.get(s.slot) !== 1) coverageBad = true;
    if (coverageBad) failures.push(failure('V3', 'SLOTS_NOT_FILLED_ONCE', at));

    // V13: only selections that passed V3.
    option.selections.forEach((sel, j) => {
      if (failedV3.has(j)) return;
      const slot = set.slots.find((s) => s.slot === sel.slot);
      const candidate = slot?.candidates.find((c) => c.candidate_id === sel.candidate_id);
      const eligible = new Set(candidate?.eligible_reason_codes ?? []);
      sel.reason_codes.forEach((code, k) => {
        if (!eligible.has(code)) failures.push(failure('V13', 'REASON_NOT_ELIGIBLE', `${at}/${j}/reason_codes/${k}`));
      });
    });
  }
  return { failures, entries };
}

/** V14: assumption codes ⊆ allowed, and every mandatory code present (OptionSets.assumption_codes). */
export function checkAssumptions(comp: PlanComposition, optionSets: OptionSets): Failure[] {
  const failures: Failure[] = [];
  const allowed = new Set<string>(optionSets.assumption_codes.allowed);
  const given = new Set<string>(comp.assumptions.map((a) => a.code));
  comp.assumptions.forEach((a, k) => {
    if (!allowed.has(a.code)) failures.push(failure('V14', 'ASSUMPTION_NOT_ALLOWED', `/assumptions/${k}/code`));
  });
  for (const code of optionSets.assumption_codes.mandatory) {
    if (!given.has(code)) failures.push(failure('V14', 'MANDATORY_ASSUMPTION_MISSING', '/assumptions'));
  }
  return failures;
}

/**
 * V14, contracts v1.5 (Q13): every missing-information field is on the generator's allow-list
 * (OptionSets.missing_info_fields.allowed, computed from the request by generator/missing-info.ts).
 */
export function checkMissingInfo(comp: PlanComposition, allowed: readonly string[]): Failure[] {
  const ok = new Set(allowed);
  const failures: Failure[] = [];
  comp.missing_info.forEach((m, k) => {
    if (!ok.has(m.field)) failures.push(failure('V14', 'MISSING_INFO_NOT_ALLOWED', `/missing_info/${k}/field`));
  });
  return failures;
}
