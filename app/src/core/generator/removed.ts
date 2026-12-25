// Services the patient removed stay removed after a P10 recompose (review R-7, C-48; contracts v1.5.4 §7.3, §7.4).
// Pure functions: the generator leaves them out of the option that holds the hospital they were removed from, and
// keeps the generator's form of each one so ADD_ITEM can put it back (§7.4, X-6).

import type { ItemKey, RecordId } from '../contracts/types/common.ts';
import type { OptionSets, OptionSetsItem, OptionSetsOptionSet, OptionSetsSlot } from '../contracts/types/option-sets.ts';

/** Item keys a user may remove (contracts v1.5 §7.4): services the traveller may arrange or decline. */
export const REMOVABLE_ITEM_KEYS: readonly ItemKey[] = Object.freeze(['transfer', 'care_physio', 'care_nursing', 'equipment'] as const);

/** The services the patient removed from one parent option, by that option's hospital (null: LOGISTICS_ONLY), as locks are (§7.3 reading 1). */
export type RemovedServices = { hospital_id: RecordId | null; item_keys: readonly ItemKey[] };

/** What one option left out: its items and slots, and the generator's full order of each, to put them back. */
export type LeftOut = { option_set_id: string; items: OptionSetsItem[]; slots: OptionSetsSlot[]; item_order: string[]; slot_order: string[] };

/** The removable keys removed from the option of `hospitalId`; keys outside REMOVABLE_ITEM_KEYS are ignored. */
export function removedKeys(removed: readonly RemovedServices[], hospitalId: RecordId | null): ReadonlySet<ItemKey> {
  return new Set(removed.filter((r) => r.hospital_id === hospitalId).flatMap((r) => r.item_keys.filter((k) => REMOVABLE_ITEM_KEYS.includes(k))));
}

/** Takes the items with `keys`, and their slots, out of `option` (in place); returns what was left out. */
export function leaveOut(option: OptionSetsOptionSet, keys: ReadonlySet<ItemKey>): LeftOut {
  const out: LeftOut = { option_set_id: option.option_set_id, items: [], slots: [], item_order: option.items.map((it) => it.item_id), slot_order: option.slots.map((s) => s.slot) };
  if (keys.size === 0) return out;
  const ids = new Set(option.items.filter((it) => keys.has(it.item_key)).map((it) => it.item_id));
  out.items = option.items.filter((it) => ids.has(it.item_id));
  out.slots = option.slots.filter((s) => ids.has(s.item_id));
  option.items = option.items.filter((it) => !ids.has(it.item_id));
  option.slots = option.slots.filter((s) => !ids.has(s.item_id));
  return out;
}

/**
 * The option sets with every left-out item and slot put back in the generator's order: the generator's form of each
 * item, for ADD_ITEM (§7.4, X-6). Costs and totals stay those of the options as planned (ADD_ITEM reads items and slots).
 */
export function withLeftOut(os: OptionSets, leftOut: readonly LeftOut[]): OptionSets {
  const full = structuredClone(os);
  for (const l of leftOut) {
    if (l.items.length === 0) continue;
    const option = full.option_sets.find((o) => o.option_set_id === l.option_set_id);
    if (option === undefined) continue;
    const item = (id: string) => l.item_order.indexOf(id);
    const slot = (s: string) => l.slot_order.indexOf(s);
    option.items = [...option.items, ...structuredClone(l.items)].sort((a, b) => item(a.item_id) - item(b.item_id));
    option.slots = [...option.slots, ...structuredClone(l.slots)].sort((a, b) => slot(a.slot) - slot(b.slot));
  }
  return full;
}
