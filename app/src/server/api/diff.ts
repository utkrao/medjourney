// The diff engine (WP-16 part 2, T-042b; API contract v1.2 §6; PlanDiff.v1): one function for every user version
// (P7, P8, P9, P10, P11), comparing a version with its parent.
//
// - changes[]: options in rank order; per option its fields (option added or removed, label_code, hospital_id), then
//   its items in the version's item order (removed items after), then its milestones; per item the fields in §6's
//   order: item (added or removed), provider_ref, dates, cost, flags, locked, edited_by, confidence, pay_to, status,
//   reason_codes. A removed or added item gives `item`, then `provider_ref` and `cost` to or from null (v1.2 P9).
// - before_text and after_text are the two versions' rendered strings (provider, date, cost, status and confidence
//   text; label chip; flag words), so a client never formats a value. Fields with no rendered string carry null.
// - moved_by (dates only): what the caller says moved each item (DIRECT, ANCHOR), else RECOMPUTE.
// - totals[]: each option whose totals changed (ignoring computed_at), whole totals and totals text before and after.
// - warnings_added / warnings_removed: the version's warnings[] compared as a multiset.
// Values go out in the client projection (no hidden explanation, C-20).

import type { RenderedPlan } from '../../core/contracts/types/rendered-plan.ts';
import { FLAG_TEMPLATES, LABEL_CHIPS, text } from '../../core/render/catalogue.ts';
import type { PlanDiff } from './types.ts';
import { clientOption } from './views.ts';

type Option = RenderedPlan['options'][number];
type Item = Option['items'][number];
type RenderedOption = RenderedPlan['rendered']['options'][number];
type RenderedItem = RenderedOption['items'][number];
export type MovedBy = 'DIRECT' | 'ANCHOR' | 'RECOMPUTE';
export type Change = PlanDiff['changes'][number];

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const clientItem = (it: Item): Item => ({ ...structuredClone(it), explain: { ...structuredClone(it.explain), text_template: null } });
const flagWords = (flags: readonly string[]): string | null => (flags.length === 0 ? null : flags.map((f) => text(FLAG_TEMPLATES[f as keyof typeof FLAG_TEMPLATES])).join(' · '));

/** Item fields in §6's order, each with its rendered text (null where nothing renders it). */
const ITEM_FIELDS: readonly { field: string; value: (it: Item) => unknown; text: (r: RenderedItem | undefined, it: Item) => string | null }[] = [
  { field: 'provider_ref', value: (it) => it.provider_ref, text: (r) => r?.provider_text ?? null },
  { field: 'dates', value: (it) => it.dates, text: (r) => r?.date_text ?? null },
  { field: 'cost', value: (it) => it.cost, text: (r) => r?.cost_text ?? null },
  { field: 'flags', value: (it) => it.flags, text: (_r, it) => flagWords(it.flags) },
  { field: 'locked', value: (it) => it.locked, text: () => null },
  { field: 'edited_by', value: (it) => it.edited_by, text: () => null },
  { field: 'confidence', value: (it) => it.confidence, text: (r) => r?.confidence_text ?? null },
  { field: 'pay_to', value: (it) => it.pay_to, text: () => null },
  { field: 'status', value: (it) => it.status, text: (r) => r?.status_text ?? null },
  { field: 'reason_codes', value: (it) => it.explain.reason_codes, text: () => null },
];

function change(option_id: string, item_id: string | null, milestone_id: string | null, field: string, before: unknown, after: unknown, before_text: string | null, after_text: string | null, moved_by: MovedBy | null): Change {
  return { option_id, item_id, milestone_id, field, before: structuredClone(before), after: structuredClone(after), before_text, after_text, moved_by };
}

/** The PlanDiff.v1 of `child` against `parent` (its parent version). */
export function planDiff(p: { parent: RenderedPlan; child: RenderedPlan; cause: PlanDiff['cause']; created_at: string; undoable: boolean; moved?: ReadonlyMap<string, MovedBy> }): PlanDiff {
  const { parent, child } = p;
  const changes: Change[] = [];
  const totals: PlanDiff['totals'] = [];
  const rOf = (plan: RenderedPlan, optionId: string) => plan.rendered.options.find((r) => r.option_id === optionId);
  const optionIds = [...child.options.map((o) => o.option_id), ...parent.options.map((o) => o.option_id).filter((id) => !child.options.some((o) => o.option_id === id))];
  for (const optionId of optionIds) {
    const a = parent.options.find((o) => o.option_id === optionId);
    const b = child.options.find((o) => o.option_id === optionId);
    const ra = rOf(parent, optionId);
    const rb = rOf(child, optionId);
    if (a === undefined || b === undefined) {
      changes.push(change(optionId, null, null, 'option', a === undefined ? null : clientOption(a), b === undefined ? null : clientOption(b), ra?.headline ?? null, rb?.headline ?? null, null));
      continue;
    }
    if (a.label_code !== b.label_code) changes.push(change(optionId, null, null, 'label_code', a.label_code, b.label_code, LABEL_CHIPS[a.label_code], LABEL_CHIPS[b.label_code], null));
    if (a.hospital_id !== b.hospital_id) changes.push(change(optionId, null, null, 'hospital_id', a.hospital_id, b.hospital_id, null, null, null));
    const itemIds = [...b.items.map((it) => it.item_id), ...a.items.map((it) => it.item_id).filter((id) => !b.items.some((it) => it.item_id === id))];
    for (const itemId of itemIds) {
      const x = a.items.find((it) => it.item_id === itemId);
      const y = b.items.find((it) => it.item_id === itemId);
      const rx = ra?.items.find((r) => r.item_id === itemId);
      const ry = rb?.items.find((r) => r.item_id === itemId);
      if (x === undefined || y === undefined) {
        // v1.2 P9: a removed or added item gives `item`, then provider_ref and cost to or from null.
        changes.push(change(optionId, itemId, null, 'item', x === undefined ? null : clientItem(x), y === undefined ? null : clientItem(y), rx?.title ?? null, ry?.title ?? null, null));
        changes.push(change(optionId, itemId, null, 'provider_ref', x?.provider_ref ?? null, y?.provider_ref ?? null, rx?.provider_text ?? null, ry?.provider_text ?? null, null));
        changes.push(change(optionId, itemId, null, 'cost', x?.cost ?? null, y?.cost ?? null, rx?.cost_text ?? null, ry?.cost_text ?? null, null));
        continue;
      }
      for (const f of ITEM_FIELDS) {
        const before = f.value(x);
        const after = f.value(y);
        if (same(before, after)) continue;
        changes.push(change(optionId, itemId, null, f.field, before, after, f.text(rx, x), f.text(ry, y), f.field === 'dates' ? (p.moved?.get(itemId) ?? 'RECOMPUTE') : null));
      }
    }
    for (const m of b.milestones) {
      const before = a.milestones.find((x) => x.milestone_id === m.milestone_id);
      if (before === undefined || same(before.dates, m.dates)) continue;
      const tx = ra?.milestones.find((r) => r.milestone_id === m.milestone_id)?.date_text ?? null;
      const ty = rb?.milestones.find((r) => r.milestone_id === m.milestone_id)?.date_text ?? null;
      changes.push(change(optionId, null, m.milestone_id, 'milestone_dates', before.dates, m.dates, tx, ty, 'RECOMPUTE'));
    }
    const untimed = (t: Option['totals']) => ({ ...t, computed_at: null });
    if (!same(untimed(a.totals), untimed(b.totals))) totals.push({ option_id: optionId, before: structuredClone(a.totals), after: structuredClone(b.totals), before_text: structuredClone(ra?.totals_text ?? null), after_text: structuredClone(rb?.totals_text ?? null) });
  }
  return {
    schema_version: 'PlanDiff.v1',
    plan_id: child.plan_id,
    from_version: parent.version,
    to_version: child.version,
    created_at: p.created_at,
    created_by: child.created_by === 'AI' ? 'AI' : 'USER',
    rule_context: child.created_by === 'AI' ? 'AI_DRAFT' : 'USER_EDIT',
    cause: structuredClone(p.cause),
    undoable: p.undoable,
    changes,
    totals,
    warnings_added: multisetMinus(child.warnings, parent.warnings),
    warnings_removed: multisetMinus(parent.warnings, child.warnings),
  };
}

/** The entries of `a` not matched one for one in `b`, in `a`'s order. */
function multisetMinus<T>(a: readonly T[], b: readonly T[]): T[] {
  const left = b.map((x) => JSON.stringify(x));
  const out: T[] = [];
  for (const x of a) {
    const k = left.indexOf(JSON.stringify(x));
    if (k >= 0) left.splice(k, 1);
    else out.push(structuredClone(x));
  }
  return out;
}

/**
 * Carries what a re-render from option sets can't know from its parent: locks (P8) and earlier user edits (`edited_by`
 * USER), item by item, then the markers of this change. Without it a regenerate or an edit would unlock items.
 */
export function carryUserMarks(parent: RenderedPlan, child: RenderedPlan, marks: ReadonlyMap<string, Item['edited_by']>): void {
  for (const o of child.options) {
    const before = parent.options.find((x) => x.option_id === o.option_id);
    for (const it of o.items) {
      const b = before?.items.find((x) => x.item_id === it.item_id);
      if (b !== undefined) {
        it.locked = b.locked;
        if (b.edited_by === 'USER') it.edited_by = 'USER';
      }
      const m = marks.get(it.item_id);
      if (m !== undefined) it.edited_by = m;
    }
  }
}
