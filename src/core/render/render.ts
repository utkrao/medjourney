// The renderer (WP-08; Engine Spec v1 §1 step 10 and §4; contracts v1.4 README §5.4, §7, §7.2;
// schemas/RenderedPlan.v1.json; safety/notice-templates.md).
//
// Pure: every input is passed in (the clock's `created_at` too), nothing is read or written.
// It turns the generator's option sets, the validated composition, the cost engine's results
// and the final rule runs into a RenderedPlan.v1:
// - structured fields map from OptionSets, the costed items and the composition (README §7);
// - every user-facing sentence comes from the catalogue (C-10, C-18): headlines, "Why this?"
//   lines from the selected reason codes, assumption sentences, missing-information lines,
//   visa lines, notices, item and milestone texts, the disclaimer;
// - placeholders ({{hospital:…}}, {{date:…}}, {{total:…}} …) resolve to record names and
//   engine values formatted per catalogue §7. The only model text shown is the clarifying
//   questions; the model's explanation is shown only when `explanation_shown` is true, and
//   is null otherwise, whatever the composition carries (C-20, QA A-1).
// - v1.4: `rendered.warnings[]` stores each chip as shown (PC-2), with the catalogue §2 display
//   rules applied here, not in the UI (D32; proposal 2); notices use their scope's template
//   (PC-5); `[STALE_PERIOD]` is a slot (KD-1); an unknown official visa fee shows "Fee not known
//   yet" (design note §6.3 proposal 3).
// `renderNoticePlan` renders a plan with no options: NOTICE_ONLY (the screen stopped it) or
// COORDINATOR_FALLBACK (validation failed after the retries, a refusal, a provider error).
//
// Readings where the contracts are silent are listed in the T-026 report (decisions); each is
// pinned by a test.

import type { CandidateSet, CandidateSetHospital } from '../contracts/types/candidate-set.ts';
import {
  ITEM_FLAGS,
  NOTICE_CODES,
  WARNING_CODES,
  type AssumptionCode,
  type Confidence,
  type IsoDate,
  type IsoDateTime,
  type ItemKey,
  type Language,
  type NoticeCode,
  type RecordId,
  type RequiredConfirmation,
  type ReviewState,
  type Slot,
  type WarningCode,
} from '../contracts/types/common.ts';
import type { OptionSets, OptionSetsItem, OptionSetsItemDates, OptionSetsOptionSet, OptionSetsWarning } from '../contracts/types/option-sets.ts';
import type { PlanComposition, PlanCompositionOption } from '../contracts/types/plan-composition.ts';
import type { PlanRequest } from '../contracts/types/plan-request.ts';
import type { RenderedPlan, RenderedPlanItem, RenderedPlanRenderedItem, RenderedPlanRenderedTotals } from '../contracts/types/rendered-plan.ts';
import { findFxRate, weakestConfidence, type CostedItem, type OptionCost } from '../cost/cost.ts';
import { compareIsoDates, daysBetween } from '../dates/dates.ts';
import { twelveMonthsBefore } from '../generator/candidates.ts';
import { staleRecordIds } from '../generator/stale.ts';
import { convertRangeOutward, roundRangeOutward } from '../money/money.ts';
import type { RuleRun } from '../rules/run.ts';
import { ASSUMPTION_TEMPLATES, chipText, confidenceTemplate, HEADLINE_TEMPLATES, missingTemplate, noticeTemplate, statusTemplate, text, titleTemplate, visaRouteTemplate, type NoticeScope } from './catalogue.ts';
import { fillSlots, formatCountRange, formatDate, formatDateRange, formatKm, formatMoney, formatMoneyRange, tierWord } from './format.ts';

export const TIME_ZONE = 'Asia/Kolkata';

export type RenderConfig = {
  /** `[REPLY_TIME]` (C-13, F-15: "within 2 business days"); null drops the slot and the space before it. */
  reply_time: string | null;
  /** `{?HOTLINE: …}` renders only when a staffed line is configured (C-13, F-15); null until then. */
  hotline: string | null;
  /** `[EMERGENCY NUMBER]`: India's public number (C-28: 112 [VERIFY]). Needed only by the EMERGENCY notice. */
  emergency_number: string | null;
  /** Feature flag show_model_explanation (C-20: false). */
  explanation_shown: boolean;
  /** `[LIMIT]` when the visa rule sets none (README §6.2 attendant_limit_default: 2 [VERIFY]). */
  attendant_limit_default: number;
  /** Local display rounding for the user-arranged total (README Q11: 100), as the cost engine rounds the others. */
  local_rounding_major_units: number;
  /** `[STALE_PERIOD]` and the stale-record rule (contracts v1.4 README §6.2 stale_after_months: 6). */
  stale_after_months: number;
};

export type PlanIds = { plan_id: string; itinerary_id: string; ai_trace_id: string | null };

export class RenderError extends Error {
  override name = 'RenderError';
}

/**
 * The languages the catalogue has text for (T-026 decision 10: never English labelled as Bengali). Bengali joins
 * after the native and clinical reviews (FA-8). The pipeline checks this before retrieval or any model call (review W-2).
 */
export const RENDER_LANGUAGES: readonly Language[] = Object.freeze(['en']);

export const canRender = (language: Language): boolean => RENDER_LANGUAGES.includes(language);

// ---------------------------------------------------------------------------------
// Notices

/** `[STALE_PERIOD]` as shown: "6 months" (catalogue slots, v1.4 KD-1); a configured 1 reads "1 month" (T-032b review Y-1). */
export const stalePeriod = (config: Pick<RenderConfig, 'stale_after_months'>): string => `${config.stale_after_months} ${config.stale_after_months === 1 ? 'month' : 'months'}`;

/** A notice's text with its slots filled (catalogue "Slots"), in its scope (v1.4, PC-5: TURN texts make no promise). */
export function noticeText(code: NoticeCode, config: RenderConfig, scope: NoticeScope = 'PLAN'): string {
  let t = text(noticeTemplate(code, scope)).replaceAll('[STALE_PERIOD]', stalePeriod(config));
  t = t.replace(/\s*\{\?HOTLINE: ([^}]*)\}/, (_whole, sentence: string) => (config.hotline === null ? '' : ` ${sentence.replace('[HOTLINE]', config.hotline)}`));
  t = config.reply_time === null ? t.replace(/ \[REPLY_TIME\]/g, '') : t.replaceAll('[REPLY_TIME]', config.reply_time);
  if (t.includes('[EMERGENCY NUMBER]')) {
    if (config.emergency_number === null) throw new RenderError('the EMERGENCY notice needs config emergency_number (C-28)');
    t = t.replaceAll('[EMERGENCY NUMBER]', config.emergency_number);
  }
  return t;
}

// A stored plan's notices are PLAN scope: a plan version is the record (v1.4, PC-5).
const noticesOf = (codes: readonly NoticeCode[]) => codes.map((code) => ({ code, template_id: noticeTemplate(code, 'PLAN') }));

/**
 * `rendered.warnings[]` (v1.4, PC-2): one entry per warning, same order, with catalogue §2's display rules, per option:
 * no text → not shown ("never shown", "notice only"); D32: ARRIVAL_TOO_LATE is not shown where FLIGHT_LANDS_TOO_LATE is;
 * proposal 2: VISA_LEAD_NOT_MET is shown (with D4's text) only where VISA_TIMING_AT_RISK is not.
 */
export function renderedWarnings(warnings: readonly OptionSetsWarning[], slots: Record<string, string>): RenderedPlan['rendered']['warnings'] {
  const on = (option: string | null | undefined, code: string) => warnings.some((w) => w.code === code && (w.option_id ?? null) === (option ?? null));
  return warnings.map((w) => {
    const chip = chipText(w.code);
    const hidden = chip === null || (w.code === 'ARRIVAL_TOO_LATE' && on(w.option_id, 'FLIGHT_LANDS_TOO_LATE')) || (w.code === 'VISA_LEAD_NOT_MET' && on(w.option_id, 'VISA_TIMING_AT_RISK'));
    return { code: w.code, option_id: w.option_id ?? null, item_id: w.item_id ?? null, text: hidden ? null : fillSlots(chip, slots), shown: !hidden };
  });
}

// ---------------------------------------------------------------------------------
// Records

function hospitalOf(cs: CandidateSet, id: string): CandidateSetHospital {
  const h = cs.hospitals.find((x) => x.id === id);
  if (h === undefined) throw new RenderError(`no hospital record ${id}`);
  return h;
}

type NamedRecord = { id: string; display_name: string; confidence?: Confidence };

function records(cs: CandidateSet): NamedRecord[] {
  return [...cs.hospitals, ...cs.stays, ...cs.transfer_operators, ...cs.interpreters, ...cs.care_providers, ...cs.travel_agents];
}

function displayName(cs: CandidateSet, id: string): string {
  const r = records(cs).find((x) => x.id === id);
  if (r === undefined) throw new RenderError(`no provider record ${id}`);
  return r.display_name;
}

/** "JCI and NABH-accredited (checked 10 May 2027)": ACCREDITED records checked within 12 months (ACCREDITED_VERIFIED), earliest check date. */
export function accreditationText(h: CandidateSetHospital, asOf: IsoDate): string {
  const since = twelveMonthsBefore(asOf);
  const verified = h.accreditations.filter((a) => a.status === 'ACCREDITED' && compareIsoDates(a.checked_at, since) >= 0 && compareIsoDates(a.checked_at, asOf) <= 0);
  if (verified.length === 0) throw new RenderError(`${h.id} has no verified accreditation to show`);
  const bodies = [...new Set(verified.map((a) => a.body))];
  const list = bodies.length === 1 ? (bodies[0] as string) : `${bodies.slice(0, -1).join(', ')} and ${bodies[bodies.length - 1]}`;
  const checked = verified.map((a) => a.checked_at).reduce((m, d) => (compareIsoDates(d, m) < 0 ? d : m));
  return `${list}-accredited (checked ${formatDate(checked)})`;
}

// ---------------------------------------------------------------------------------
// Dates and anchors

const startRange = (d: { start: IsoDate | null; start_latest: IsoDate | null }): string | null => (d.start === null ? null : formatDateRange(d.start, d.start_latest ?? d.start));

/** date_text of an item (catalogue §6 Dates). */
function itemDateText(item: OptionSetsItem): string {
  const d = item.dates;
  if (d.start === null && d.end === null) return text('dt_none.v1');
  const start = startRange(d) ?? text('dt_none.v1');
  if (item.flags.includes('UNSCHEDULED')) return fillSlots(text('dt_unscheduled.v1'), { RANGE: start });
  const endFrom = d.end ?? d.start;
  const end = endFrom === null ? text('dt_none.v1') : formatDateRange(endFrom, d.end_latest ?? endFrom);
  const single = d.start === (d.start_latest ?? d.start) && d.start === d.end && d.end === (d.end_latest ?? d.end);
  return single ? fillSlots(text('dt_planned_single.v1'), { DATE: start }) : fillSlots(text('dt_planned_range.v1'), { START: start, END: end });
}

/** The item (key and field) whose date each item's start follows (Engine Spec §5 offsets; README §7.1 one-level anchors). */
const ANCHORS: Partial<Record<ItemKey, readonly [ItemKey[], 'start' | 'end']>> = {
  hospital_treatment: [['hospital_consult'], 'start'],
  flight_out: [['hospital_consult'], 'start'],
  ground_travel_out: [['hospital_consult'], 'start'],
  interpreter: [['hospital_consult'], 'start'],
  stay_pre: [['flight_out', 'ground_travel_out'], 'start'],
  transfer: [['flight_out', 'ground_travel_out'], 'start'],
  stay_attendant_inpatient: [['hospital_treatment'], 'start'],
  stay_recovery: [['hospital_treatment'], 'end'],
  care_physio: [['hospital_treatment'], 'end'],
  care_nursing: [['hospital_treatment'], 'end'],
  equipment: [['hospital_treatment'], 'end'],
  flight_return: [['hospital_treatment'], 'end'],
  ground_travel_return: [['hospital_treatment'], 'end'],
  followup: [['hospital_treatment'], 'end'],
};

function anchorFor(option: OptionSetsOptionSet, keys: readonly ItemKey[], field: 'start' | 'end', start: IsoDate | null): RenderedPlanItem['dates']['anchor'] {
  if (start === null) return null;
  for (const key of keys) {
    const target = option.items.find((i) => i.item_key === key);
    if (target === undefined) continue;
    const at = target.dates[field];
    return at === null ? null : { item_id: target.item_id, field, offset_days: daysBetween(at, start) };
  }
  return null;
}

/**
 * The anchor the renderer gives `item` in `option` (null when its key has none). R-7: ADD_ITEM reads it for a service a
 * P10 recompose left out, which the version's plan doesn't show.
 */
export function itemAnchor(option: OptionSetsOptionSet, item: Pick<OptionSetsOptionSet['items'][number], 'item_key' | 'dates'>): RenderedPlanItem['dates']['anchor'] {
  const a = ANCHORS[item.item_key];
  return a === undefined ? null : anchorFor(option, a[0], a[1], item.dates.start);
}

function renderedDates(option: OptionSetsOptionSet, dates: OptionSetsItemDates, anchor: readonly [ItemKey[], 'start' | 'end'] | undefined): RenderedPlanItem['dates'] {
  return {
    start: dates.start,
    start_latest: dates.start_latest,
    end: dates.end,
    end_latest: dates.end_latest,
    date_confidence: dates.date_confidence,
    anchor: anchor === undefined ? null : anchorFor(option, anchor[0], anchor[1], dates.start),
    tz: TIME_ZONE,
  };
}

// ---------------------------------------------------------------------------------
// Plan context: everything placeholders and texts read

type Ctx = {
  cs: CandidateSet;
  os: OptionSets;
  config: RenderConfig;
  costs: Map<string, OptionCost>;
  totals: Map<string, RenderedPlanRenderedTotals>;
  items: Map<string, { item: OptionSetsItem; costed: CostedItem }>;
  milestones: Map<string, OptionSetsOptionSet['milestones'][number]>;
  hubCity: string;
  /** Stale protocols, packages and rate cards (generator/stale.ts). */
  stale: ReadonlySet<string>;
};

function costedOf(ctx: Ctx, itemId: string): { item: OptionSetsItem; costed: CostedItem } {
  const found = ctx.items.get(itemId);
  if (found === undefined) throw new RenderError(`no item ${itemId}`);
  return found;
}

function costText(item: OptionSetsItem, costed: CostedItem): string {
  const c = costed.cost;
  // v1.4 (design note §6.3 proposal 3, D31): nobody quotes an official visa fee, so an unknown one is "Fee not known yet".
  if (c === null && costed.excluded === 'VISA_FEE_UNKNOWN') return text('cst_fee_not_known.v1');
  if (c === null) return text(item.type === 'HOSPITAL_CONSULT' ? 'prc_in_hospital_package.v1' : 'cst_awaiting_quote.v1');
  return c.low_minor === c.high_minor
    ? fillSlots(text('cst_fixed.v1'), { 'US$ AMOUNT': formatMoney(c.low_minor, c.currency) })
    : fillSlots(text('cst_range.v1'), { 'US$ RANGE': formatMoneyRange(c.low_minor, c.high_minor, c.currency) });
}

function totalText(range: { low_minor: number; high_minor: number } | null, currency: string): string {
  return range === null ? text('tot_not_available.v1') : formatMoneyRange(range.low_minor, range.high_minor, currency);
}

function totalsText(cost: OptionCost, cs: CandidateSet, config: RenderConfig): RenderedPlanRenderedTotals {
  const t = cost.totals;
  const local = t.local_display;
  const localText = (r: { low_minor: number; high_minor: number } | null): string | null => (local === null || r === null ? null : formatMoneyRange(r.low_minor, r.high_minor, local.currency));
  let localUserArranged: string | null = null;
  if (t.user_arranged !== null && local !== null) {
    // The cost engine has no local user-arranged total; convert it the way it converts the others (outward, then rounded outward).
    const fx = cs.fx_rates.find((r) => r.id === local.fx_rate_id);
    if (fx === undefined) throw new RenderError(`no FX rate ${local.fx_rate_id}`);
    const shown = roundRangeOutward(convertRangeOutward({ currency: t.currency, ...t.user_arranged }, local.currency, fx), config.local_rounding_major_units);
    localUserArranged = formatMoneyRange(shown.low_minor, shown.high_minor, shown.currency);
  }
  return {
    excl_hospital: totalText(t.excl_hospital, t.currency),
    incl_indicative_hospital: totalText(t.incl_indicative_hospital, t.currency),
    pay_to_hospital_direct: totalText(t.pay_to_hospital_direct, t.currency),
    local_excl_hospital: localText(local?.excl_hospital ?? null),
    local_incl_indicative_hospital: localText(local?.incl_indicative_hospital ?? null),
    local_pay_to_hospital_direct: localText(local?.pay_to_hospital_direct ?? null),
    user_arranged: t.user_arranged === null ? null : formatMoneyRange(t.user_arranged.low_minor, t.user_arranged.high_minor, t.currency),
    local_user_arranged: localUserArranged,
  };
}

const PLACEHOLDER = /\{\{([a-z_]+)((?::[A-Za-z0-9_.]+)*)\}\}/g;

/** Resolves one placeholder token's kind and arguments to display text. Throws on anything unknown (V4 should have stopped it). */
function resolveToken(ctx: Ctx, kind: string, args: readonly string[]): string {
  const [a, b] = args;
  const need = (n: number) => {
    if (args.length !== n) throw new RenderError(`placeholder ${kind} takes ${n} argument(s), got ${args.length}`);
  };
  switch (kind) {
    case 'hospital':
      need(1);
      return hospitalOf(ctx.cs, a as string).display_name;
    case 'accreditation':
      need(1);
      return accreditationText(hospitalOf(ctx.cs, a as string), ctx.os.as_of);
    case 'provider':
      need(1);
      return displayName(ctx.cs, a as string);
    case 'distance': {
      need(2);
      const stay = ctx.cs.stays.find((s) => s.id === a);
      const km = stay?.distances.find((d) => d.hospital_id === b)?.km;
      if (km === undefined) throw new RenderError(`no distance from ${a} to ${b}`);
      return formatKm(km);
    }
    case 'cost': {
      need(1);
      const { item, costed } = costedOf(ctx, a as string);
      return costText(item, costed);
    }
    case 'date': {
      need(1);
      const target = ctx.items.get(a as string)?.item.dates ?? ctx.milestones.get(a as string)?.dates;
      if (target === undefined) throw new RenderError(`no item or milestone ${a}`);
      return startRange(target) ?? text('dt_none.v1');
    }
    case 'nights': {
      need(1);
      const q = costedOf(ctx, a as string).item.quantities;
      if (q.nights_low === undefined || q.nights_high === undefined) throw new RenderError(`${a} has no nights`);
      return `${formatCountRange(q.nights_low, q.nights_high)} ${q.nights_high === 1 ? 'night' : 'nights'}`;
    }
    case 'flight_route': {
      need(1);
      const { item } = costedOf(ctx, a as string);
      const fare = ctx.cs.flight_estimates.find((f) => item.source_record_ids.includes(f.id));
      if (fare === undefined) throw new RenderError(`${a} has no fare`);
      return `${fare.origin_iata} → ${fare.dest_iata}${fare.nonstop ? ', nonstop' : ''}`;
    }
    case 'total': {
      need(2);
      const t = ctx.totals.get(a as string);
      if (t === undefined) throw new RenderError(`no option ${a}`);
      if (b === 'excl_hospital') return t.excl_hospital;
      if (b === 'incl_hospital') return t.incl_indicative_hospital;
      if (b === 'hospital_direct') return t.pay_to_hospital_direct;
      throw new RenderError(`unknown total ${b}`);
    }
    case 'visa_lead': {
      need(0);
      const v = ctx.os.visa;
      if (v.apply_min_days === null || v.apply_max_days === null) return text('vis_route_unknown.v1').replace(/\.$/, '');
      return fillSlots(text('vis_apply_window.v1'), { APPLY_WINDOW: formatCountRange(v.apply_min_days, v.apply_max_days) }).replace(/\.$/, '');
    }
    case 'count': {
      need(1);
      const t = ctx.os.travellers;
      if (a === 'travellers') return String(t.patients + t.attendants_planned);
      if (a === 'attendants') return String(t.attendants_planned);
      if (a === 'rooms') return String(t.rooms);
      throw new RenderError(`unknown count ${a}`);
    }
    default:
      throw new RenderError(`unknown placeholder kind ${kind}`);
  }
}

/** Replaces every placeholder in a code template or a validated model text. */
export function resolvePlaceholders(ctx: Ctx, template: string): string {
  return template.replace(PLACEHOLDER, (_whole, kind: string, rest: string) => resolveToken(ctx, kind, rest === '' ? [] : rest.slice(1).split(':')));
}

// ---------------------------------------------------------------------------------
// "Why this?" lines (catalogue §5)

const STAY_SLOTS: readonly Slot[] = ['STAY_PRE', 'STAY_RECOVERY'];

function whyTemplate(code: string, slot: Slot): string {
  if (slot === 'HOSPITAL') {
    const map: Record<string, string> = {
      ACCREDITED_VERIFIED: 'why_accredited_verified.v1',
      LANGUAGE_MATCH: 'why_language_match_hospital.v1',
      NONSTOP_FLIGHTS: 'why_nonstop_flights.v1',
      EARLIEST_AVAILABLE: 'why_earliest_available.v2',
      LOWEST_RANGE: 'why_lowest_range_hospital.v2',
      IN_BUDGET: 'why_in_budget.v1',
      PATIENT_PREFERENCE: 'why_patient_preference_hospital.v1',
    };
    const id = map[code];
    if (id === undefined) throw new RenderError(`no "Why this?" line for ${code} on HOSPITAL`);
    return id;
  }
  if (code === 'ONLY_VERIFIED_OPTION') return 'why_only_verified_option.v1';
  const stay = STAY_SLOTS.includes(slot);
  if (code === 'LOWEST_RANGE' && slot !== 'EQUIPMENT') return 'why_lowest_range_provider.v1';
  if (code === 'LANGUAGE_MATCH' && (stay || slot === 'INTERPRETER')) return 'why_language_match_provider.v1';
  if (code === 'ACCESSIBLE' && stay) return 'why_accessible_stay.v1';
  if (code === 'ACCESSIBLE' && slot === 'TRANSFER') return 'why_accessible_cab.v1';
  if (stay && code === 'NEAR_HOSPITAL') return 'why_near_hospital.v1';
  if (stay && code === 'KITCHEN') return 'why_kitchen.v1';
  if (stay && code === 'PATIENT_PREFERENCE') return 'why_patient_preference_provider.v1';
  throw new RenderError(`no "Why this?" line for ${code} on ${slot}`);
}

/** Fills H (hospital), X (candidate) and <opt> in a catalogue template's placeholders. */
/** A catalogue template token: like a placeholder, but its arguments may hold the H, X and <opt> markers. */
const TEMPLATE_TOKEN = /\{\{([a-z_]+)((?::[^:{}]+)*)\}\}/g;

function bindTemplate(template: string, option: OptionSetsOptionSet, candidate: string): string {
  const letter = option.option_set_id.slice(-1);
  return template.replace(TEMPLATE_TOKEN, (_whole, kind: string, rest: string) => {
    const args = rest === '' ? [] : rest.slice(1).split(':');
    const bound = args.map((arg) => {
      if (arg === 'H') {
        if (option.hospital_id === null) throw new RenderError(`${option.option_set_id} has no hospital for {{${kind}:H}}`);
        return option.hospital_id;
      }
      if (arg === 'X') return candidate;
      return arg.replace('<opt>', letter === undefined ? '' : letter);
    });
    // `{{total:<opt>:…}}` names the option itself; `it_<opt>_…` names its items.
    const fixed = kind === 'total' ? bound.map((x, i) => (i === 0 && x === letter ? option.option_set_id : x)) : bound;
    return `{{${kind}${fixed.map((x) => `:${x}`).join('')}}}`;
  });
}

function whyLines(ctx: Ctx, option: OptionSetsOptionSet, comp: PlanCompositionOption): string[] {
  const lines: string[] = [];
  for (const sel of comp.selections) {
    for (const code of sel.reason_codes) {
      const line = resolvePlaceholders(ctx, bindTemplate(text(whyTemplate(code, sel.slot)), option, sel.candidate_id));
      if (!lines.includes(line)) lines.push(line); // the same candidate in both stay slots: each line once (catalogue §5)
    }
  }
  return lines;
}

// ---------------------------------------------------------------------------------
// Items

function recordConfidence(cs: CandidateSet, id: string): Confidence | undefined {
  const lists: readonly (readonly { id: string; confidence: Confidence }[])[] = [cs.procedure_protocols, cs.hospital_packages, cs.hospitals, cs.stays, cs.transfer_operators, cs.interpreters, cs.care_providers, cs.travel_agents, cs.rate_cards, cs.visa_fees, cs.flight_estimates, cs.package_prices];
  for (const list of lists) {
    const r = list.find((x) => x.id === id);
    if (r !== undefined) return r.confidence;
  }
  return cs.visa_rule?.id === id ? cs.visa_rule.confidence : undefined;
}

/** The item's confidence: its price's; for an item with no price line of its own (consult, follow-ups), its source records' (weakest), else its provider's. */
function itemConfidence(cs: CandidateSet, item: OptionSetsItem, costed: CostedItem): Confidence {
  if (costed.confidence !== null) return costed.confidence;
  const fromSources = item.source_record_ids.map((id) => recordConfidence(cs, id)).filter((c): c is Confidence => c !== undefined);
  if (fromSources.length > 0) return weakestConfidence(fromSources);
  const fromProvider = costed.provider_ref === null ? undefined : recordConfidence(cs, costed.provider_ref);
  return fromProvider ?? 'UNKNOWN';
}

function confidenceText(item: OptionSetsItem, costed: CostedItem, confidence: Confidence): string {
  if (costed.excluded !== null) return text('prc_not_in_totals.v1');
  if (item.type === 'PACKAGE_FEE') return text('prc_fixed_fee.v1');
  if (item.type === 'VISA') return text('prc_official_fee.v1');
  if (item.type === 'CONTINGENCY') return text('prc_planning_buffer.v1');
  return text(confidenceTemplate(confidence));
}

function noteText(ctx: Ctx, item: OptionSetsItem, costed: CostedItem): string | null {
  if (costed.cost === null) return null;
  const q = item.quantities;
  switch (item.item_key) {
    case 'hospital_treatment':
      return text('note_hospital_price.v1');
    case 'stay_pre':
    case 'stay_recovery':
    case 'stay_attendant_inpatient': {
      if (q.nights_low === undefined || q.nights_high === undefined || q.rooms === undefined) throw new RenderError(`${item.item_id}: a stay needs nights and rooms`);
      const t = ctx.os.travellers;
      const travellers = item.item_key === 'stay_attendant_inpatient' ? t.attendants_planned : t.patients + t.attendants_planned;
      return fillSlots(text('note_stay_nights.v1'), { NIGHTS: formatCountRange(q.nights_low, q.nights_high), ROOMS: String(q.rooms), TRAVELLERS: String(travellers) });
    }
    case 'flight_return': {
      const fare = ctx.cs.flight_estimates.find((f) => item.source_record_ids.includes(f.id));
      return fare?.fare_type === 'FLEXIBLE' && item.required_confirmations.includes('AIRLINE_ASSISTANCE_MEDIF') ? text('note_flight_home.v1') : null;
    }
    case 'visa':
      return item.pay_to === 'OFFICIAL_PORTAL' ? text('note_visa_fee.v1') : null;
    default:
      return null;
  }
}

function renderedItem(ctx: Ctx, item: OptionSetsItem, costed: CostedItem, confidence: Confidence): RenderedPlanRenderedItem {
  const c = costed.cost;
  return {
    item_id: item.item_id,
    title: fillSlots(text(titleTemplate(item.item_key)), { HUB_CITY: ctx.hubCity, TIER: tierWord(ctx.os.package_tier) }),
    provider_text: costed.provider_ref === null ? null : displayName(ctx.cs, costed.provider_ref),
    date_text: itemDateText(item),
    cost_text: costText(item, costed),
    status_text: text(statusTemplate('ESTIMATED')),
    confidence_text: confidenceText(item, costed, confidence),
    note: noteText(ctx, item, costed),
    includes_text: c === null || c.inclusions.length === 0 ? null : fillSlots(text('cst_includes.v1'), { LIST: c.inclusions.join('; ') }),
    excludes_text: c === null || c.exclusions.length === 0 ? null : fillSlots(text('cst_excludes.v1'), { LIST: c.exclusions.join('; ') }),
    valid_until_text: c === null || c.valid_until === null ? null : fillSlots(text('cst_valid_until.v1'), { DATE: formatDate(c.valid_until) }),
  };
}

function structuredItem(ctx: Ctx, option: OptionSetsOptionSet, item: OptionSetsItem, costed: CostedItem, confidence: Confidence, reasons: readonly string[], stale: boolean): RenderedPlanItem {
  const fare = item.type === 'FLIGHT' ? ctx.cs.flight_estimates.find((f) => item.source_record_ids.includes(f.id)) : undefined;
  const sources = item.source_record_ids.length > 0 ? item.source_record_ids : costed.price_record_ids;
  return {
    item_id: item.item_id,
    item_key: item.item_key,
    slot: item.slot,
    type: item.type,
    provider_ref: costed.provider_ref,
    status: 'ESTIMATED',
    // STALE_DATA follows the final pick's records, not the generator's rank-1 pick (review G-2).
    flags: ITEM_FLAGS.filter((f) => (f === 'STALE_DATA' ? stale : item.flags.includes(f))),
    confidence,
    source_ref: item.type === 'CONTINGENCY' ? 'config' : sources.join(';'),
    last_verified_at: fare === undefined ? null : fare.fetched_at.slice(0, 10),
    dates: renderedDates(option, item.dates, ANCHORS[item.item_key]),
    cost: costed.cost,
    pay_to: item.pay_to,
    depends_on: [...item.depends_on],
    rule_refs: [...item.rule_refs],
    // PC-7 (contracts §7.3): an item the generator pinned for the user (P10 recompose) is still locked.
    locked: item.fixed_by === 'LOCKED_BY_USER',
    edited_by: 'AI',
    explain: { reason_codes: [...reasons] as RenderedPlanItem['explain']['reason_codes'], text_template: null },
  };
}

// ---------------------------------------------------------------------------------
// Plan-level lists

/**
 * Warnings and notices of the final plan, from the final rule runs (the model's picks), as the generator derives them (WP-05 step 5).
 * `staleItems` (option ID → item IDs resting on a stale record, from the final picks; review G-2) replaces the generator's
 * rank-1 STALE_DATA warnings and notice when given.
 */
export function planSignals(os: OptionSets, runs: readonly RuleRun[], staleItems?: ReadonlyMap<string, readonly string[]>): { warnings: OptionSetsWarning[]; notices: NoticeCode[] } {
  const warnings: OptionSetsWarning[] = [];
  const notices = new Set<NoticeCode>(os.screen.notices);
  if (staleItems !== undefined) {
    notices.delete('STALE_DATA');
    if ([...staleItems.values()].some((ids) => ids.length > 0)) notices.add('STALE_DATA');
  }
  os.option_sets.forEach((option, i) => {
    const run = runs[i];
    if (run === undefined) throw new RenderError(`no rule run for ${option.option_set_id}`);
    const carried = new Set<string>([...option.items.flatMap((it) => [...it.flags, ...it.required_confirmations]), ...option.milestones.flatMap((m) => m.required_confirmations)]);
    for (const r of run.results) {
      if (r.outcome !== 'FLAG' && r.outcome !== 'WARN') continue;
      for (const code of r.codes) {
        if (carried.has(code)) continue;
        if ((WARNING_CODES as readonly string[]).includes(code)) {
          if (!warnings.some((w) => w.code === code && w.option_id === option.option_set_id && w.rule_ref === r.rule)) {
            warnings.push({ code: code as WarningCode, severity: r.outcome === 'WARN' ? 'WARN' : 'INFO', rule_ref: r.rule, option_id: option.option_set_id });
          }
        } else if ((NOTICE_CODES as readonly string[]).includes(code)) {
          notices.add(code as NoticeCode);
        }
      }
    }
    // Warnings the generator raises outside the rules (e.g. STALE_DATA on an item) travel as they are,
    // except STALE_DATA when the final picks are given: then it follows them (review G-2).
    for (const w of os.warnings) {
      if (w.option_id !== option.option_set_id || (w.rule_ref !== null && w.rule_ref !== undefined)) continue;
      if (staleItems !== undefined && w.code === 'STALE_DATA') continue;
      warnings.push({ ...w });
    }
    for (const id of staleItems?.get(option.option_set_id) ?? []) warnings.push({ code: 'STALE_DATA', severity: 'WARN', rule_ref: null, option_id: option.option_set_id, item_id: id });
  });
  for (const w of os.warnings) if (w.option_id === undefined || w.option_id === null) warnings.push({ ...w });
  return { warnings, notices: NOTICE_CODES.filter((c) => notices.has(c)) };
}

/** required_confirmations: per code, the item IDs that carry it, in first-seen order (RenderedPlan.E01). */
function requiredConfirmations(os: OptionSets): RenderedPlan['required_confirmations'] {
  const out: { code: RequiredConfirmation; item_ids: string[] }[] = [];
  for (const option of os.option_sets) {
    for (const item of option.items) {
      for (const code of item.required_confirmations) {
        let entry = out.find((e) => e.code === code);
        if (entry === undefined) {
          entry = { code, item_ids: [] };
          out.push(entry);
        }
        entry.item_ids.push(item.item_id);
      }
    }
  }
  return out;
}

const pushUnique = (list: RecordId[], ids: readonly (RecordId | null | undefined)[]) => {
  for (const id of ids) if (id !== null && id !== undefined && !list.includes(id)) list.push(id);
};

/** Records each assumption rests on (README §7 `assumptions[].source_ids`), in option order. */
function assumptionSources(code: AssumptionCode, ctx: Ctx, residenceId: RecordId | null): RecordId[] {
  const { cs, os } = ctx;
  const out: RecordId[] = [];
  const all = os.option_sets.flatMap((o) => o.items.map((item) => ({ option: o, item, costed: costedOf(ctx, item.item_id).costed })));
  const fares = (pick: (f: CandidateSet['flight_estimates'][number]) => boolean) =>
    all.filter((x) => x.item.type === 'FLIGHT').flatMap((x) => x.item.source_record_ids.filter((id) => cs.flight_estimates.some((f) => f.id === id && pick(f))));
  const hospitals = os.option_sets.map((o) => o.hospital_id);
  switch (code) {
    case 'PROTOCOL_DURATIONS':
      pushUnique(out, all.flatMap((x) => x.item.source_record_ids.filter((id) => cs.procedure_protocols.some((p) => p.id === id))));
      break;
    case 'FLEXIBLE_RETURN_FARE':
      pushUnique(out, all.filter((x) => x.item.item_key === 'flight_return').flatMap((x) => x.item.source_record_ids.filter((id) => cs.flight_estimates.some((f) => f.id === id && f.fare_type === 'FLEXIBLE'))));
      break;
    case 'FARES_NOT_HELD':
      pushUnique(out, fares((f) => f.source === 'FARE_API'));
      break;
    case 'FARES_FROM_HISTORY':
      pushUnique(out, fares((f) => f.source === 'HISTORY'));
      break;
    case 'HOSPITAL_PRICE_INDICATIVE':
      pushUnique(out, all.filter((x) => x.item.type === 'HOSPITAL_TREATMENT' && x.costed.cost !== null).flatMap((x) => x.costed.price_record_ids));
      break;
    case 'HOSPITAL_PRICE_UNKNOWN':
      pushUnique(out, all.filter((x) => x.item.type === 'HOSPITAL_TREATMENT' && x.costed.excluded === 'HOSPITAL_PRICE_UNKNOWN').map((x) => x.item.provider_ref));
      break;
    case 'VISA_ROUTE':
    case 'VISA_FEE_UNKNOWN':
    case 'VISA_ATTENDANT_LIMIT':
      pushUnique(out, [os.visa.visa_rule_id]);
      break;
    case 'VISA_FEE_GRATIS_AIR':
      pushUnique(out, all.filter((x) => x.item.type === 'VISA').flatMap((x) => x.item.source_record_ids.filter((id) => cs.visa_fees.some((f) => f.id === id))));
      break;
    case 'ATTENDANT_STAYS_WITH_PATIENT':
      pushUnique(out, hospitals.filter((id) => id !== null && hospitalOf(cs, id).services.includes('ATTENDANT_STAY')));
      break;
    case 'NO_INTERPRETER_NEEDED':
      pushUnique(out, hospitals);
      break;
    case 'CARE_TO_BE_CONFIRMED':
      pushUnique(out, all.filter((x) => x.item.type === 'CARE_SERVICE').map((x) => x.costed.provider_ref));
      break;
    case 'PACKAGE_TIER':
      pushUnique(out, all.filter((x) => x.item.type === 'PACKAGE_FEE').flatMap((x) => x.item.source_record_ids));
      break;
    case 'WAVE4_BOOK_OWN_FLIGHTS':
      pushUnique(out, [residenceId]);
      break;
    case 'HUB_FROM_COUNTRY_CONFIG':
      pushUnique(out, [residenceId, cs.hub?.id]);
      break;
    case 'STALE_DATA_PRESENT':
      pushUnique(out, all.flatMap((x) => [...x.item.source_record_ids, ...x.costed.price_record_ids]).filter((id) => ctx.stale.has(id)));
      break;
    case 'FX_CONVERTED':
      pushUnique(out, all.map((x) => x.costed.cost?.fx_rate_id));
      break;
    default:
      // PLANNING_BUFFER_NOT_MEDICAL_ADVICE, WINDOW_DATES_TBD, RETURN_UNSCHEDULED, ROOM_SHARED_BY_TRAVELLERS,
      // BUDGET_NOT_GIVEN: they rest on configuration or the request, not on a record.
      break;
  }
  return out;
}

function visaLines(visa: RenderedPlan['visa']): string[] {
  if (visa === null) return [];
  const lines = [text(visaRouteTemplate(visa.visa_rule_id === null ? null : visa.route))];
  if (visa.route === 'IN_PERSON_MEDICAL' && visa.in_person_location !== null) lines.push(fillSlots(text('vis_in_person_location.v1'), { IN_PERSON_LOCATION: visa.in_person_location }));
  if (visa.apply_min_days !== null && visa.apply_max_days !== null && visa.visa_rule_id !== null && visa.route !== 'NONE_REQUIRED') {
    lines.push(fillSlots(text('vis_apply_window.v1'), { APPLY_WINDOW: formatCountRange(visa.apply_min_days, visa.apply_max_days) }));
  }
  return lines;
}

/** The plan's currency block: the residence currency is the display currency when a rate to it exists. */
export function currencyBlock(cs: CandidateSet, request: PlanRequest, planCurrency: string): RenderedPlan['currency'] {
  const display = cs.countries.find((c) => c.iso2 === request.origin.country)?.currency ?? null;
  const fx = display === null || display === planCurrency ? undefined : findFxRate(cs.fx_rates, planCurrency, display);
  if (display === null || fx === undefined) return { plan_currency: planCurrency, display_currency: null, fx_rate_id: null, fx_rate: null };
  return { plan_currency: planCurrency, display_currency: display, fx_rate_id: fx.id, fx_rate: fx.rate };
}

/** The plan's visa block (README §7), from the option sets and the visa rule. */
export function visaBlock(os: OptionSets, cs: CandidateSet): NonNullable<RenderedPlan['visa']> {
  const rule = cs.visa_rule !== null && cs.visa_rule.id === os.visa.visa_rule_id ? cs.visa_rule : null;
  return {
    route: os.visa.route,
    visa_rule_id: os.visa.visa_rule_id,
    apply_min_days: os.visa.apply_min_days,
    apply_max_days: os.visa.apply_max_days,
    earliest_arrival: os.visa.earliest_arrival,
    attendants_planned: os.travellers.attendants_planned,
    // No visa rule: nothing is checked yet, so the status is VERIFY (the coordinator checks the route).
    source_status: rule?.status ?? 'VERIFY',
    in_person_location: rule?.in_person_location ?? null,
  };
}

// ---------------------------------------------------------------------------------
// renderPlan

export type RenderPlanInput = {
  ids: PlanIds;
  created_at: IsoDateTime;
  review_state: ReviewState;
  request: PlanRequest;
  candidateSet: CandidateSet;
  optionSets: OptionSets;
  /** The composition that passed V0–V16 (V0-normalised). */
  composition: PlanComposition;
  /** The cost engine's result per option, in option-set order, on the composition's picks. */
  costs: readonly OptionCost[];
  /** The final rule run per option, in option-set order (the V5 inputs). */
  runs: readonly RuleRun[];
  generated_by: RenderedPlan['generated_by'];
  validation: RenderedPlan['validation'];
  config: RenderConfig;
};

/** The placeholder context of a plan: per option its cost, totals text, items with their costed lines, and milestones. */
function buildContext(cs: CandidateSet, os: OptionSets, costs: readonly OptionCost[], config: RenderConfig): Ctx {
  if (cs.hub === null) throw new RenderError('a plan needs the hub record');
  const ctx: Ctx = { cs, os, config, costs: new Map(), totals: new Map(), items: new Map(), milestones: new Map(), hubCity: cs.hub.city, stale: staleRecordIds(cs, config.stale_after_months) };
  os.option_sets.forEach((option, i) => {
    const cost = costs[i] as OptionCost;
    if (cost === undefined || cost.option_id !== option.option_set_id) throw new RenderError(`cost ${cost?.option_id} is not for ${option.option_set_id}`);
    ctx.costs.set(option.option_set_id, cost);
    ctx.totals.set(option.option_set_id, totalsText(cost, cs, config));
    option.items.forEach((item, j) => {
      const costed = cost.items[j];
      if (costed === undefined || costed.item_id !== item.item_id) throw new RenderError(`costed items of ${option.option_set_id} do not follow its items`);
      ctx.items.set(item.item_id, { item, costed });
    });
    for (const m of option.milestones) ctx.milestones.set(m.milestone_id, m);
  });
  return ctx;
}

/**
 * Resolves the placeholders of a validated model text (a chat reply, API v1.2 P5 step 9; T05-m4) against a version's
 * working set: the same context renderPlan builds, so a value reads exactly as in the version's own texts. Throws
 * RenderError on a token it can't resolve (the caller treats that as a failed reply, never shows it).
 */
export function placeholderResolver(input: { candidateSet: CandidateSet; optionSets: OptionSets; costs: readonly OptionCost[]; config: RenderConfig }): (text: string) => string {
  const ctx = buildContext(input.candidateSet, input.optionSets, input.costs, input.config);
  return (text) => resolvePlaceholders(ctx, text);
}

/** Renders a PLAN or LOGISTICS_ONLY RenderedPlan. Pure. */
export function renderPlan(input: RenderPlanInput): RenderedPlan {
  const { request, candidateSet: cs, optionSets: os, composition: comp, config } = input;
  if (!canRender(request.language)) throw new RenderError(`no ${request.language} catalogue text yet (BN cells are placeholders, FA-8): only ${RENDER_LANGUAGES.join(', ')} renders`);
  if (input.generated_by.explanation_shown !== config.explanation_shown) throw new RenderError('generated_by.explanation_shown must equal the explanation_shown flag');
  if (os.option_sets.length === 0) throw new RenderError('a plan needs at least one option (use renderNoticePlan)');
  if (input.costs.length !== os.option_sets.length || input.runs.length !== os.option_sets.length) throw new RenderError('one cost and one rule run per option');
  if (cs.hub === null) throw new RenderError('a plan needs the hub record');

  const ctx = buildContext(cs, os, input.costs, config);

  const residenceId = cs.countries.find((c) => c.iso2 === request.origin.country)?.id ?? null;
  // Review G-2: STALE_DATA follows the records of the final picks (the model may pick rank 2 or 3).
  const isStaleItem = (item: OptionSetsItem, costed: CostedItem) => [...item.source_record_ids, ...costed.price_record_ids].some((id) => ctx.stale.has(id));
  const staleItems = new Map(os.option_sets.map((o) => [o.option_set_id, o.items.filter((it) => isStaleItem(it, costedOf(ctx, it.item_id).costed)).map((it) => it.item_id)]));
  const anyStale = [...staleItems.values()].some((ids) => ids.length > 0);
  const signals = planSignals(os, input.runs, staleItems);
  const options: RenderedPlan['options'] = [];
  const renderedOptions: RenderedPlan['rendered']['options'] = [];
  for (const option of os.option_sets) {
    const c = comp.options.find((o) => o.option_set_id === option.option_set_id);
    if (c === undefined) throw new RenderError(`the composition has no entry for ${option.option_set_id}`);
    const reasonsBySlot = new Map(c.selections.map((s) => [s.slot, s.reason_codes]));
    const items: RenderedPlanItem[] = [];
    const renderedItems: RenderedPlanRenderedItem[] = [];
    for (const item of option.items) {
      const { costed } = costedOf(ctx, item.item_id);
      const confidence = itemConfidence(cs, item, costed);
      items.push(structuredItem(ctx, option, item, costed, confidence, item.slot === null ? [] : (reasonsBySlot.get(item.slot) ?? []), isStaleItem(item, costed)));
      renderedItems.push(renderedItem(ctx, item, costed, confidence));
    }
    const headlineId = HEADLINE_TEMPLATES[option.label_code];
    const headlineTemplate = option.hospital_id === null ? text(headlineId) : text(headlineId).replaceAll('{{hospital:H}}', `{{hospital:${option.hospital_id}}}`);
    const cost = ctx.costs.get(option.option_set_id) as OptionCost;
    options.push({
      option_id: option.option_set_id,
      label_code: option.label_code,
      rank: option.rank,
      hospital_id: option.hospital_id,
      flags: [...option.flags],
      explain: {
        headline_template_id: headlineId,
        headline_template: headlineTemplate,
        text_template: c.explanation,
        reason_codes: [...new Set(c.selections.flatMap((s) => s.reason_codes))].sort() as RenderedPlanItem['explain']['reason_codes'],
      },
      totals: cost.totals,
      items,
      milestones: option.milestones.map((m) => ({
        milestone_id: m.milestone_id,
        milestone_key: m.milestone_key,
        decided_by: m.decided_by,
        dates: renderedDates(option, m.dates, [['hospital_treatment'], 'end']),
        depends_on: [...m.depends_on],
        rule_refs: [...m.rule_refs],
      })),
    });
    renderedOptions.push({
      option_id: option.option_set_id,
      headline: resolvePlaceholders(ctx, headlineTemplate),
      // C-20 / QA A-1: the model's explanation is shown only behind the flag; otherwise null, whatever the composition holds.
      explanation: config.explanation_shown ? resolvePlaceholders(ctx, c.explanation) : null,
      why_lines: whyLines(ctx, option, c),
      totals_text: ctx.totals.get(option.option_set_id) as RenderedPlanRenderedTotals,
      items: renderedItems,
      milestones: option.milestones.map((m) => ({
        milestone_id: m.milestone_id,
        title: text('ms_travel_clearance_title.v1'),
        tag: text('ms_hospital_decides_tag.v1'),
        date_text: fillSlots(text('dt_hospital_decides.v1'), { RANGE: startRange(m.dates) ?? text('dt_none.v1') }),
      })),
    });
  }

  const visa = visaBlock(os, cs);
  const limit = String(cs.visa_rule?.attendant_limit ?? config.attendant_limit_default);
  const assumptionSlots = { LIMIT: limit, TIER: tierWord(os.package_tier), HUB_CITY: cs.hub.city, STALE_PERIOD: stalePeriod(config) };
  // STALE_DATA_PRESENT follows the final records too (README §6.4, review G-2): added when the model's picks rest
  // on a stale record and the composition lacks it; dropped when no final record is stale.
  const codes = comp.assumptions.map((a) => a.code).filter((code) => code !== 'STALE_DATA_PRESENT' || anyStale);
  if (anyStale && !codes.includes('STALE_DATA_PRESENT')) codes.push('STALE_DATA_PRESENT');
  const assumptions = codes.map((code) => ({ code })).map((a) => {
    const id = ASSUMPTION_TEMPLATES[a.code];
    return { code: a.code, template_id: id, text_template: text(id), source_ids: assumptionSources(a.code, ctx, residenceId) };
  });
  const missing = comp.missing_info.map((m) => ({ field: m.field, template_id: missingTemplate(m.field), why_template: text(missingTemplate(m.field)) }));
  const logisticsOnly = os.option_sets.length === 1 && os.option_sets[0]?.label_code === 'LOGISTICS_ONLY';
  const planCurrency = input.costs[0]?.totals.currency as string;

  return {
    schema_version: 'RenderedPlan.v1',
    plan_id: input.ids.plan_id,
    itinerary_id: input.ids.itinerary_id,
    version: 1,
    parent_version: null,
    created_at: input.created_at,
    created_by: 'AI',
    origin: 'AI_PLANNER',
    review_state: input.review_state,
    ai_trace_id: input.ids.ai_trace_id,
    generated_by: input.generated_by,
    language: request.language,
    outcome: logisticsOnly ? 'LOGISTICS_ONLY' : 'PLAN',
    disclaimer_code: input.generated_by.mode === 'AI_DRAFT' ? 'AI_DRAFT_NOT_CONFIRMED' : 'COORDINATOR_DRAFT',
    as_of: os.as_of,
    inputs_snapshot: request,
    candidate_set_id: os.candidate_set_id,
    option_sets_id: os.option_sets_id,
    hub: os.hub,
    visa,
    currency: currencyBlock(cs, request, planCurrency),
    assumptions,
    missing_info: missing,
    clarifying_questions: [...comp.clarifying_questions],
    notices: noticesOf(signals.notices),
    warnings: signals.warnings,
    required_confirmations: requiredConfirmations(os),
    options,
    rendered: {
      language: request.language,
      disclaimer_text: text('dsc_ai_draft.v1'),
      visa_lines: visaLines(visa),
      options: renderedOptions,
      assumptions: assumptions.map((a) => fillSlots(a.text_template, assumptionSlots)),
      missing_info: missing.map((m) => m.why_template),
      clarifying_questions: comp.clarifying_questions.map((q) => resolvePlaceholders(ctx, q)),
      notices: signals.notices.map((code) => ({ code, text: noticeText(code, config) })),
      warnings: renderedWarnings(signals.warnings, { LIMIT: limit, STALE_PERIOD: stalePeriod(config) }),
    },
    validation: input.validation,
  };
}

// ---------------------------------------------------------------------------------
// renderNoticePlan

export type RenderNoticeInput = {
  ids: PlanIds;
  created_at: IsoDateTime;
  review_state: ReviewState;
  request: PlanRequest;
  outcome: 'NOTICE_ONLY' | 'COORDINATOR_FALLBACK';
  notices: readonly NoticeCode[];
  warnings: readonly OptionSetsWarning[];
  as_of: IsoDate;
  generated_by: RenderedPlan['generated_by'];
  validation: RenderedPlan['validation'];
  /** What the run got before it stopped (COORDINATOR_FALLBACK); absent for a screen stop. */
  context?: { candidateSet: CandidateSet; optionSets: OptionSets; planCurrency: string };
  plan_currency: string;
  config: RenderConfig;
};

/** Renders a RenderedPlan with no options (NOTICE_ONLY or COORDINATOR_FALLBACK). Pure. */
export function renderNoticePlan(input: RenderNoticeInput): RenderedPlan {
  const { request, context, config } = input;
  if (!canRender(request.language)) throw new RenderError(`no ${request.language} catalogue text yet (FA-8): only ${RENDER_LANGUAGES.join(', ')} renders`);
  if (input.notices.length === 0) throw new RenderError('a plan with no options must carry at least one notice');
  const visa = context === undefined ? null : visaBlock(context.optionSets, context.candidateSet);
  return {
    schema_version: 'RenderedPlan.v1',
    plan_id: input.ids.plan_id,
    itinerary_id: input.ids.itinerary_id,
    version: 1,
    parent_version: null,
    created_at: input.created_at,
    created_by: 'AI',
    origin: 'AI_PLANNER',
    review_state: input.review_state,
    ai_trace_id: input.ids.ai_trace_id,
    generated_by: input.generated_by,
    language: request.language,
    outcome: input.outcome,
    disclaimer_code: 'NONE',
    as_of: input.as_of,
    inputs_snapshot: request,
    candidate_set_id: context?.optionSets.candidate_set_id ?? null,
    option_sets_id: context?.optionSets.option_sets_id ?? null,
    hub: context?.optionSets.hub ?? null,
    visa,
    currency: context === undefined ? { plan_currency: input.plan_currency, display_currency: null, fx_rate_id: null, fx_rate: null } : currencyBlock(context.candidateSet, request, context.planCurrency),
    assumptions: [],
    missing_info: [],
    clarifying_questions: [],
    notices: noticesOf(input.notices),
    warnings: input.warnings.map((w) => ({ ...w })),
    required_confirmations: [],
    options: [],
    rendered: {
      language: request.language,
      disclaimer_text: null,
      visa_lines: visaLines(visa),
      options: [],
      assumptions: [],
      missing_info: [],
      clarifying_questions: [],
      notices: input.notices.map((code) => ({ code, text: noticeText(code, config) })),
      warnings: renderedWarnings(input.warnings, { LIMIT: String(config.attendant_limit_default), STALE_PERIOD: stalePeriod(config) }),
    },
    validation: input.validation,
  };
}
