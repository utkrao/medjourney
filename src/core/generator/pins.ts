// Compose with locked items (contracts README §7.3, PC-7; frozen copy: CONTRACTS_DIR; C-45; API P10 recompose). Pure:
// no clock, no I/O, no model. mj-tech-lead builds it (T-042c); mj-ai-engineer reviews it (T-045).
//
// §7.3: a compose run on an existing plan keeps every locked item. The generator pins it: the item keeps its
// provider_ref and dates, with fixed_by LOCKED_BY_USER, and its slot is OPEN with exactly one candidate, the locked
// provider, at rank 1, so V3 accepts only that candidate. A locked item whose provider is no longer retrievable is
// unpinned and flagged NEEDS_COORDINATOR. Rule context: the run is AI_DRAFT, except that a parent USER_EDIT WARN that
// rests on a locked item stays WARN, so the user's own choice never fails V5 and never sends the run to a coordinator.
//
// Readings where §7.3 is silent (spec gaps, listed in ops/reports/T-042c.md for T-045 and the next contracts version):
// 1. Which new option inherits a lock: the one with the parent option's hospital (stays and cabs are ranked against that
//    hospital; null = the LOGISTICS_ONLY option). A locked hospital (P8 locks hospital_consult and hospital_treatment
//    together) keeps an option: it is placed as a chosen hospital is (§6.1 PATIENT_CHOICE rule) when it wins no label,
//    without PATIENT_PREFERENCE (that code stays for `preferences.hospital_ids`). One that is no longer considered, or
//    can't be placed, joins `unplacedPreferred`, so the Q17 notice tells the user. Locks of a parent option whose
//    hospital gets no option are dropped and reported (HOSPITAL_NOT_IN_PLAN): no item exists to flag.
// 2. Hospital items keep the hospital; their dates are the hospital's (HOSPITAL_DECIDES, §7.1), so they follow the
//    skeleton. Slot items and flights keep their dates; a stay's nights follow its dates (as §7.1). Items anchored to a
//    pinned outbound flight's start (stay_pre, transfer: the renderer's ANCHORS) follow it, one level, as §7.1.
// 3. "Retrievable" = the provider is in the slot's eligible pool for the option (the candidate set, the hub, D10 for the
//    travellers' mobility, a rate card; an interpreter speaks a traveller language). A flight keeps its agent only if the
//    generator plans the same agent.
// 4. The pinned candidate's reason codes are the record's own (NEAR_HOSPITAL, ACCESSIBLE, KITCHEN, LANGUAGE_MATCH,
//    PATIENT_PREFERENCE for a stay preference). Comparative codes (LOWEST_RANGE, ONLY_VERIFIED_OPTION) are never given:
//    a single pinned candidate is compared with nothing (the §7.5 reading).
// 5. "Rests only on a locked item's own dates or provider" = the rule is in a pinned item's rule_refs, and every warning
//    code of its USER_EDIT WARN is one the parent option already showed for that rule. Anything else is AI_DRAFT.

import { WARNING_CODES, type ItemFlag, type ItemKey, type OptionId, type ReasonCode, type RecordId, type RuleId, type Slot } from '../contracts/types/common.ts';
import type { OptionSetsItem, OptionSetsItemDates, OptionSetsOptionSet } from '../contracts/types/option-sets.ts';
import { addDays, daysBetween } from '../dates/dates.ts';
import { runRules, type OptionRuleFacts, type RuleRun } from '../rules/run.ts';
import type { RulesConfig } from '../rules/types.ts';
import { rankCabs, rankInterpreters, rankPhysio, rankStays } from './candidates.ts';
import { GeneratorInputError } from './config.ts';
import type { BuiltOption, PlanContext } from './options.ts';

/** One locked item of the parent version (its rendered item: key, provider, dates). */
export type LockedItem = { item_key: ItemKey; provider_ref: RecordId | null; dates: OptionSetsItemDates };

/** The locked items of one parent option, and the WARNs it showed (rule and warning code), which may stay WARN (§7.3). */
export type LockedOption = {
  /** The parent option's hospital; null for a LOGISTICS_ONLY option. */
  hospital_id: RecordId | null;
  items: readonly LockedItem[];
  warns: readonly { rule_ref: RuleId; code: string }[];
};

/** Why a locked item could not be kept. */
export type UnpinReason = 'NOT_RETRIEVABLE' | 'NOT_PLACED' | 'NOT_IN_OPTION' | 'HOSPITAL_NOT_IN_PLAN';

/** The pins of one new option: what the pipeline's V5 rule run needs (runRulesWithPins). */
export type PinnedOption = { option_id: OptionId; item_ids: string[]; rule_refs: RuleId[]; warns: { rule_ref: RuleId; code: string }[] };

/** The pin audit of a run (for the trace and the API): kept per option, and every lock that was dropped, with why. */
export type PinAudit = { options: PinnedOption[]; unpinned: { hospital_id: RecordId | null; item_key: ItemKey; reason: UnpinReason }[] };

/** A rule BLOCK that rests on a locked item and isn't one of the parent's WARNs: the run can't keep the lock (API P10: 409 EDIT_BLOCKED). */
export class LockedItemBlockError extends GeneratorInputError {
  override name = 'LockedItemBlockError';
  readonly blocked: { option_id: OptionId; rule: RuleId; codes: string[] }[];
  constructor(blocked: { option_id: OptionId; rule: RuleId; codes: string[] }[]) {
    super(`a locked item makes ${blocked.map((b) => `${b.option_id} ${b.rule}`).join(', ')} BLOCK (contracts §7.3)`);
    this.blocked = blocked;
  }
}

const HOSPITAL_KEYS: ReadonlySet<ItemKey> = new Set(['hospital_consult', 'hospital_treatment']);
const STAY_SLOTS: ReadonlySet<Slot> = new Set(['STAY_PRE', 'STAY_RECOVERY']);
/** Items whose start follows the outbound flight's start (render.ts ANCHORS; §7.1 one level). */
const FLIGHT_FOLLOWERS: readonly ItemKey[] = ['stay_pre', 'transfer'];
const COMPARATIVE: ReadonlySet<ReasonCode> = new Set(['LOWEST_RANGE', 'ONLY_VERIFIED_OPTION']);
const sortFlags = (flags: readonly ItemFlag[], order: readonly ItemFlag[]): ItemFlag[] => order.filter((f) => flags.includes(f));

/** Hospitals whose hospital item is locked, in parent order (they keep an option, reading 1). */
export function lockedHospitals(locked: readonly LockedOption[]): RecordId[] {
  const out: RecordId[] = [];
  for (const l of locked) if (l.hospital_id !== null && l.items.some((i) => HOSPITAL_KEYS.has(i.item_key)) && !out.includes(l.hospital_id)) out.push(l.hospital_id);
  return out;
}

/** The record's own reason codes as the pinned slot's only candidate, or null when it is not in the slot's eligible pool (reading 3, 4). */
function pinnedCandidate(ctx: PlanContext, option: OptionSetsOptionSet, item: OptionSetsItem, id: RecordId): ReasonCode[] | null {
  const { cs, config } = ctx;
  const slot = item.slot as Slot;
  let reasons: readonly ReasonCode[] | undefined;
  if (STAY_SLOTS.has(slot)) {
    const s = ctx.stays.find((x) => x.stay.id === id);
    reasons = s === undefined ? undefined : rankStays({ stays: [s], hospitalId: option.hospital_id, byPrice: false, travellerLanguages: ctx.travellerLanguages, stayPreferences: ctx.stayPreferences, nearKm: config.near_hospital_km })[0]?.reasons;
  } else if (slot === 'TRANSFER') {
    const cab = cs.transfer_operators.find((c) => c.id === id);
    const q = item.quantities;
    reasons = cab === undefined ? undefined : rankCabs({ cs: { ...cs, transfer_operators: [cab] }, hub: ctx.hub, mobility: ctx.mobility, airportTrips: q.airport_trips ?? 2, days: { low: q.daily_days_low ?? 0, high: q.daily_days_high ?? 0 }, planCurrency: config.plan_currency })[0]?.reasons;
  } else if (slot === 'INTERPRETER') {
    const p = cs.interpreters.find((x) => x.id === id);
    reasons = p === undefined ? undefined : rankInterpreters({ ...cs, interpreters: [p] }, ctx.hub, ctx.travellerLanguages, config.plan_currency)[0]?.reasons;
  } else if (slot === 'CARE_PHYSIO') {
    const p = cs.care_providers.find((x) => x.id === id);
    reasons = p === undefined ? undefined : rankPhysio({ ...cs, care_providers: [p] }, ctx.hub, config.plan_currency)[0]?.reasons;
  }
  return reasons === undefined ? null : reasons.filter((r) => !COMPARATIVE.has(r));
}

function nightsFromDates(item: OptionSetsItem): void {
  const d = item.dates;
  if (d.start === null || d.end === null) return;
  item.quantities.nights_low = daysBetween(d.start, d.end);
  item.quantities.nights_high = daysBetween(d.start_latest ?? d.start, d.end_latest ?? d.end);
}

/**
 * Pins one new option's locked items, in place on `built` (contracts §7.3 with readings 2–4). Returns the option's pins
 * (empty `item_ids` when none could be kept) and the locks it dropped.
 */
export function applyPins(p: { built: BuiltOption; locked: LockedOption; ctx: PlanContext; flagOrder: readonly ItemFlag[] }): { pinned: PinnedOption; unpinned: PinAudit['unpinned'] } {
  const option = p.built.option;
  const pinned: PinnedOption = { option_id: option.option_set_id, item_ids: [], rule_refs: [], warns: p.locked.warns.map((w) => ({ ...w })) };
  const unpinned: PinAudit['unpinned'] = [];
  const drop = (key: ItemKey, reason: UnpinReason, item?: OptionSetsItem) => {
    unpinned.push({ hospital_id: p.locked.hospital_id, item_key: key, reason });
    if (item !== undefined && reason === 'NOT_RETRIEVABLE') item.flags = sortFlags([...item.flags, 'NEEDS_COORDINATOR'], p.flagOrder);
  };
  const pin = (item: OptionSetsItem) => {
    item.fixed_by = 'LOCKED_BY_USER';
    pinned.item_ids.push(item.item_id);
    for (const r of item.rule_refs) if (!pinned.rule_refs.includes(r)) pinned.rule_refs.push(r);
  };
  let flightShift: { start: number; latest: number } | null = null;
  const keys = new Set(p.locked.items.map((l) => l.item_key));

  for (const lock of p.locked.items) {
    const item = option.items.find((i) => i.item_key === lock.item_key);
    if (item === undefined) {
      drop(lock.item_key, 'NOT_IN_OPTION'); // e.g. an interpreter no longer needed, care no longer in the package
      continue;
    }
    if (HOSPITAL_KEYS.has(lock.item_key)) {
      pin(item); // the hospital is the option's own (reading 1); its dates are the hospital's (reading 2)
      continue;
    }
    if (item.type === 'FLIGHT') {
      if (lock.provider_ref !== item.provider_ref) {
        drop(lock.item_key, 'NOT_RETRIEVABLE', item);
        continue;
      }
      if (lock.item_key === 'flight_out' && item.dates.start !== null && lock.dates.start !== null) {
        flightShift = { start: daysBetween(item.dates.start, lock.dates.start), latest: daysBetween(item.dates.start_latest ?? item.dates.start, lock.dates.start_latest ?? lock.dates.start) };
      }
      item.dates = { ...lock.dates };
      pin(item);
      continue;
    }
    const slot = item.slot === null ? undefined : option.slots.find((s) => s.slot === item.slot);
    const reasons = slot === undefined || lock.provider_ref === null ? null : pinnedCandidate(p.ctx, option, item, lock.provider_ref);
    if (slot === undefined || reasons === null) {
      drop(lock.item_key, 'NOT_RETRIEVABLE', item);
      continue;
    }
    item.provider_ref = lock.provider_ref;
    item.dates = { ...lock.dates };
    if (item.type === 'ACCOMMODATION') nightsFromDates(item);
    // One candidate, the locked provider, at rank 1 (V3 accepts only it).
    slot.state = 'OPEN';
    slot.candidates = [{ candidate_id: lock.provider_ref as RecordId, rank: 1, eligible_reason_codes: reasons }];
    p.built.slotCandidates[slot.slot] = [lock.provider_ref as RecordId];
    item.flags = item.flags.filter((f) => f !== 'NEEDS_COORDINATOR');
    pin(item);
  }

  // Reading 2: items anchored to a pinned outbound flight's start follow it, one level, unless pinned themselves; a
  // follower that would end before it starts stays where the skeleton put it (the rules then judge the plan).
  if (flightShift !== null && (flightShift.start !== 0 || flightShift.latest !== 0)) {
    for (const key of FLIGHT_FOLLOWERS) {
      if (keys.has(key)) continue;
      const f = option.items.find((i) => i.item_key === key);
      if (f === undefined || f.dates.start === null) continue;
      const start = addDays(f.dates.start, flightShift.start);
      const latest = f.dates.start_latest === null ? null : addDays(f.dates.start_latest, flightShift.latest);
      if ((f.dates.end !== null && start > f.dates.end) || (latest !== null && f.dates.end_latest !== null && latest > f.dates.end_latest)) continue;
      f.dates = { ...f.dates, start, start_latest: latest };
      if (f.type === 'ACCOMMODATION') nightsFromDates(f);
    }
  }
  return { pinned, unpinned };
}

/**
 * Rules D1–D20 on one option of a compose run with pins (§7.3): AI_DRAFT, except that a BLOCK whose USER_EDIT outcome is
 * one of the parent's WARNs resting on a pinned item stays that WARN (reading 5). Without pins this is runRules in
 * AI_DRAFT, unchanged. The generator and the pipeline's V5 step both run it, so the two can't disagree.
 */
export function runRulesWithPins(facts: OptionRuleFacts, config: RulesConfig, pins: PinnedOption | undefined): RuleRun {
  const draft = runRules(facts, 'AI_DRAFT', config);
  if (pins === undefined || pins.item_ids.length === 0 || draft.blocked.length === 0) return draft;
  const user = runRules(facts, 'USER_EDIT', config);
  const results = draft.results.map((r, i) => {
    const u = user.results[i];
    if (r.outcome !== 'BLOCK' || u === undefined || u.outcome !== 'WARN' || !pins.rule_refs.includes(r.rule)) return r;
    const shown = new Set(pins.warns.filter((w) => w.rule_ref === r.rule).map((w) => w.code));
    const codes = u.codes.filter((c) => (WARNING_CODES as readonly string[]).includes(c));
    return codes.length > 0 && codes.every((c) => shown.has(c)) ? u : r;
  });
  return { ...draft, results, blocked: results.filter((r) => r.outcome === 'BLOCK').map((r) => r.rule) };
}
