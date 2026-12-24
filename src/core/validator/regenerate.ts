// The regenerate route's validator, with V15 (WP-07; contracts README §5.1 V15;
// prompts/regenerate-item.v1.txt "AFTER"; RegenerateItem.v1.json; AC-D4).
//
// `validateRegeneration` checks one RegenerateItem output against the slot the user
// asked to change:
// - V0, V1 (RegenerateItem.v1.json, lengths excluded) and V10 in code (explanation
//   1–400 code points; reason codes ≤ 4 and unique), as the schema description says;
// - V2:UNKNOWN_OPTION when the output names another option set (no V3/V13/V15 then);
// - V15:SLOT_LOCKED when the item the output would change is locked;
// - V15:HOSPITAL_TOUCHED when the candidate is a hospital (HOSPITAL is never
//   regenerated here; a hospital change is a new compose run);
// - a different slot than the one asked for: V15:EDIT_LOST if that item holds an
//   earlier user edit, else V3:SLOTS_NOT_FILLED_ONCE;
// - otherwise V3:CANDIDATE_NOT_LISTED (not in the new top 3) or V13 (reason codes);
// - V4 (the option's placeholder list, own option only) and V6–V9, V11 on the explanation.
// `checkRegenerationApplied` is the guard after code applies the change: the hospital,
// locked items and earlier user edits are unchanged (AC-D4).

import type { EditedBy, Slot } from '../contracts/types/common.ts';
import type { RegenerateItem } from '../contracts/types/regenerate-item.ts';
import type { RenderedPlanOption } from '../contracts/types/rendered-plan.ts';
import type { OutputLanguage } from '../safety/output-check.ts';
import { failure, type Failure } from './codes.ts';
import { checkRegenerateV10, checkV0, checkV1, type ModelResponse } from './schema-checks.ts';
import { checkModelText, checkPlaceholders } from './text-checks.ts';
import { makeResult, REGENERATE_SCHEMA_ID, type ValidationResult, type ValidatorDeps } from './validator.ts';

export type RegenerateContext = {
  /** The option the user is changing, and the slot they asked to change. */
  option_set_id: string;
  slot: Slot;
  /** The generator's new top 3 for that slot, with eligible reason codes. */
  candidates: readonly { candidate_id: string; eligible_reason_codes: readonly string[] }[];
  /** Placeholders valid for this option. */
  placeholders: readonly string[];
  /** The option's current items (slot, lock and editor). */
  items: readonly { item_id: string; slot: Slot | null; locked: boolean; edited_by: EditedBy }[];
  /** The option's hospital. */
  hospital_id: string | null;
};

export type RegenerateValidationInput = { response: ModelResponse; context: RegenerateContext; language: OutputLanguage };

/** V0, V1, V2, V3, V4, V6–V11, V13 and V15 on a regenerate-route response. */
export function validateRegeneration(input: RegenerateValidationInput, deps: ValidatorDeps): ValidationResult<RegenerateItem> {
  const v0 = checkV0(input.response, deps.regenerateSchema);
  if (v0.failures.length > 0) return makeResult(v0.failures, ['V0'], null);
  const v1 = checkV1(deps.checker, REGENERATE_SCHEMA_ID, v0.value);
  if (v1.length > 0) return makeResult(v1, ['V0', 'V1'], null);
  const out = v0.value as RegenerateItem;
  const ctx = input.context;
  const failures: Failure[] = [...checkRegenerateV10(out)];
  const sameOption = out.option_set_id === ctx.option_set_id;
  if (!sameOption) {
    failures.push(failure('V2', 'UNKNOWN_OPTION', '/option_set_id'));
  } else {
    // Every item of the slot counts (review N-4): STAY_PRE can hold stay_pre and stay_attendant_inpatient.
    const inSlot = ctx.items.filter((i) => i.slot === out.slot);
    const isHospital = out.candidate_id.startsWith('hosp_') || out.candidate_id === ctx.hospital_id;
    if (inSlot.some((i) => i.locked)) failures.push(failure('V15', 'SLOT_LOCKED', '/slot'));
    else if (isHospital) failures.push(failure('V15', 'HOSPITAL_TOUCHED', '/candidate_id'));
    else if (out.slot !== ctx.slot) failures.push(inSlot.some((i) => i.edited_by === 'USER') ? failure('V15', 'EDIT_LOST', '/slot') : failure('V3', 'SLOTS_NOT_FILLED_ONCE', '/slot'));
    else {
      const candidate = ctx.candidates.find((c) => c.candidate_id === out.candidate_id);
      if (candidate === undefined) failures.push(failure('V3', 'CANDIDATE_NOT_LISTED', '/candidate_id'));
      else {
        const eligible = new Set(candidate.eligible_reason_codes);
        out.reason_codes.forEach((code, k) => {
          if (!eligible.has(code)) failures.push(failure('V13', 'REASON_NOT_ELIGIBLE', `/reason_codes/${k}`));
        });
      }
    }
  }
  const letter = /^opt_([A-Z])$/.exec(ctx.option_set_id)?.[1] ?? null;
  failures.push(...checkPlaceholders(out.explanation, '/explanation', new Set(ctx.placeholders), sameOption ? letter : null));
  failures.push(...checkModelText(out.explanation, '/explanation', input.language, deps.lexicon));
  return makeResult(failures, ['V0', 'V1', 'V2', 'V3', 'V4', 'V6', 'V7', 'V8', 'V9', 'V10', 'V11', 'V13', 'V15'], out);
}

function sameItem(a: RenderedPlanOption['items'][number], b: RenderedPlanOption['items'][number] | undefined): boolean {
  return b !== undefined && a.provider_ref === b.provider_ref && JSON.stringify(a.dates) === JSON.stringify(b.dates);
}

/**
 * V15 after code applied a regenerated item: the hospital is untouched, locked items
 * are unchanged, and every earlier user edit other than the target item is kept (AC-D4).
 */
export function checkRegenerationApplied(before: RenderedPlanOption, after: RenderedPlanOption, targetItemId: string): Failure[] {
  const out: Failure[] = [];
  const afterById = new Map(after.items.map((i) => [i.item_id, i]));
  const hospitalItem = (o: RenderedPlanOption) => o.items.find((i) => i.slot === 'HOSPITAL')?.provider_ref ?? null;
  if (before.hospital_id !== after.hospital_id || hospitalItem(before) !== hospitalItem(after)) out.push(failure('V15', 'HOSPITAL_TOUCHED', '/hospital_id'));
  before.items.forEach((item, i) => {
    const now = afterById.get(item.item_id);
    if (item.locked && !sameItem(item, now)) out.push(failure('V15', 'SLOT_LOCKED', `/items/${i}`));
    else if (item.item_id !== targetItemId && item.edited_by === 'USER' && !sameItem(item, now)) out.push(failure('V15', 'EDIT_LOST', `/items/${i}`));
  });
  return out;
}
