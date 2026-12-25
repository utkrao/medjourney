// PlanEvent payloads of a COMPOSE run (WP-16 part 1; API contract v1.1 §4 P1, §5, §5.1; PlanEvent.v1).
//
// Every user-visible string comes from code: progress labels from the catalogue's prg_*.v1 templates with
// [HUB_CITY] filled, notice and chip texts exactly as the stored version holds them (`rendered.notices`,
// `rendered.warnings`), options in the client projection. Nothing here formats a number or reads model text.

import type { HubCode, NoticeCode, Severity } from '../../core/contracts/types/common.ts';
import type { RenderedPlan } from '../../core/contracts/types/rendered-plan.ts';
import { noticeTemplate, PROGRESS_LABELS, PROGRESS_TEMPLATES, text, WARNING_CHIP_TEMPLATES, type ProgressLabel } from '../../core/render/catalogue.ts';
import { noticeText, type RenderConfig } from '../../core/render/render.ts';
import type { PipelineStage } from '../planner/pipeline.ts';
import type { ConfigSlot, DoneData, NoticeData, OptionData, ProgressData, WarningData } from './types.ts';
import { clientOption } from './views.ts';

/** Hub city names (decision D2: Kolkata and Mumbai; the seed's hubs rows). They fill `[HUB_CITY]`. */
export const HUB_CITIES: Readonly<Record<HubCode, string>> = Object.freeze({ CCU: 'Kolkata', BOM: 'Mumbai' });

/** API §5.1: the label each Engine Spec stage shows. */
export const STAGE_LABELS: Readonly<Record<PipelineStage, ProgressLabel>> = Object.freeze({
  screening: 'checking_hospitals',
  retrieving: 'checking_hospitals',
  scheduling: 'visa_timing',
  generating_options: 'pricing',
  composing: 'composing',
  validating: 'composing',
  costing: 'composing',
  rendering: 'composing',
});

/**
 * Turns pipeline stages into progress payloads (API §5.1): each label at most once per run, in order.
 *
 * Review J-7 (T-039): a screen can stop the run at `screening` (a hold by residence or by nationality, a stretcher, more
 * than five travellers), and then no hospital is checked. So `checking_hospitals` ("Checked verified hospitals in
 * [HUB_CITY]") is sent only once the run passes the screen and retrieval starts. It names the label's first stage,
 * `screening`, as the API examples do. A run a screen stops sends its notice with no progress at all. The label also
 * needs the hub city for its done text, so it is skipped when no hub is known.
 */
export function createProgressTracker(): { next(stage: PipelineStage, hub: HubCode | null): ProgressData | null } {
  let reached = -1;
  let screened = false;
  return {
    next(stage, hub) {
      if (stage === 'screening') {
        screened = true; // held: nothing is claimed until the screen has passed
        return null;
      }
      const label = STAGE_LABELS[stage];
      const index = PROGRESS_LABELS.indexOf(label);
      if (index <= reached) return null;
      const t = PROGRESS_TEMPLATES[label];
      const city = hub === null ? undefined : HUB_CITIES[hub];
      if (t.done_text.includes('[HUB_CITY]') && city === undefined) return null;
      reached = index;
      return { stage: label === 'checking_hospitals' && screened ? 'screening' : stage, label_key: label, template_id: t.template_id, text: t.text, done_text: t.done_text.replace('[HUB_CITY]', city ?? ''), hub };
    },
  };
}

/** Catalogue v1.5 §1 "Priority" when several notices apply to one screen. Codes not listed (chat replies, change turns) come after, in stored order. */
export const NOTICE_PRIORITY: readonly NoticeCode[] = Object.freeze([
  'EMERGENCY',
  'HOLD_COUNTRY',
  'KILL_SWITCH',
  'COORDINATOR_FALLBACK',
  'UNSUPPORTED_PROCEDURE',
  'STRETCHER_NEEDED',
  'TOO_MANY_TRAVELLERS',
  'MISSING_DATA_NO_VERIFIED_HOSPITAL',
  'PROCEDURE_NOT_DECIDED',
  'PREFERRED_HOSPITAL_NOT_PLACED',
  'WAVE4_BOOK_OWN_FLIGHTS',
  'MISSING_DATA_VISA_ROUTE',
  'MISSING_DATA_NO_ACCESSIBLE_STAY',
  'MISSING_DATA_NO_INTERPRETER',
  'MISSING_DATA_HOSPITAL_PRICE',
  'MISSING_DATA_NO_PROTOCOL',
  'MISSING_DATA_FARES_FROM_HISTORY',
  'STALE_DATA',
] as const);

/** Each notice code's severity (catalogue v1.5 §1 "Effect · severity"; PlanEvent.v1 pins one per code). */
export const NOTICE_SEVERITY: Readonly<Record<NoticeCode, Severity>> = Object.freeze({
  EMERGENCY: 'BLOCK',
  CLINICAL_QUESTION: 'INFO',
  HOLD_COUNTRY: 'BLOCK',
  WAVE4_BOOK_OWN_FLIGHTS: 'INFO',
  COORDINATOR_FALLBACK: 'WARN',
  KILL_SWITCH: 'WARN',
  UNSUPPORTED_PROCEDURE: 'BLOCK',
  STRETCHER_NEEDED: 'BLOCK',
  TOO_MANY_TRAVELLERS: 'BLOCK',
  PROCEDURE_NOT_DECIDED: 'INFO',
  HEALTH_DETAIL_REMINDER: 'INFO',
  GUARANTEE_REQUEST: 'INFO',
  TOURISM_NOT_AVAILABLE: 'INFO',
  OUT_OF_SCOPE: 'INFO',
  OTHER_PERSON_DATA_REQUEST: 'INFO',
  MISSING_DATA_NO_VERIFIED_HOSPITAL: 'WARN',
  MISSING_DATA_NO_PROTOCOL: 'INFO',
  MISSING_DATA_HOSPITAL_PRICE: 'INFO',
  MISSING_DATA_NO_ACCESSIBLE_STAY: 'WARN',
  MISSING_DATA_NO_INTERPRETER: 'WARN',
  MISSING_DATA_VISA_ROUTE: 'WARN',
  MISSING_DATA_FARES_FROM_HISTORY: 'INFO',
  STALE_DATA: 'INFO',
  NO_ALTERNATIVE: 'INFO',
  CHANGE_FAILED: 'WARN',
  PREFERRED_HOSPITAL_NOT_PLACED: 'INFO', // contracts v1.5 (Q17)
});

/**
 * The configuration slots a template's text was filled from (a dropped slot is not listed), in the order the text uses
 * them (API v1.2 §5, H-2: the EMERGENCY notice lists EMERGENCY_NUMBER, then HOTLINE when a line is configured).
 */
export function configSlots(templateId: string, render: Pick<RenderConfig, 'reply_time' | 'hotline'>): ConfigSlot[] {
  const t = text(templateId);
  const found: [number, ConfigSlot][] = [];
  if (t.includes('[REPLY_TIME]') && render.reply_time !== null) found.push([t.indexOf('[REPLY_TIME]'), 'REPLY_TIME']);
  if (t.includes('{?HOTLINE:') && render.hotline !== null) found.push([t.indexOf('{?HOTLINE:'), 'HOTLINE']);
  if (t.includes('[EMERGENCY NUMBER]')) found.push([t.indexOf('[EMERGENCY NUMBER]'), 'EMERGENCY_NUMBER']);
  return found.sort((a, b) => a[0] - b[0]).map(([, slot]) => slot);
}

/** Chat replies a screen or the model's show_notice can send (catalogue §1: "chat replies"). EMERGENCY is an ALERT. */
export const CHAT_REPLY_CODES: readonly NoticeCode[] = Object.freeze(['CLINICAL_QUESTION', 'GUARANTEE_REQUEST', 'TOURISM_NOT_AVAILABLE', 'OUT_OF_SCOPE', 'OTHER_PERSON_DATA_REQUEST', 'HEALTH_DETAIL_REMINDER'] as const);

/**
 * A TURN-scope notice payload (P5 chat, P7 regenerate; API §2.10, §5): the catalogue text of its TURN template with
 * configuration filled, never a promise (PC-5). EMERGENCY is always an ALERT (H-2: its text carries India's number and
 * the hotline sentence only when a line is configured); chat replies are CHAT_REPLY; change-turn notices take the
 * caller's presentation (CHAT_REPLY in a chat turn, BANNER in a regenerate turn, T33-m4).
 */
export function turnNoticeData(code: NoticeCode, render: RenderConfig, presentation: 'BANNER' | 'CHAT_REPLY'): NoticeData {
  const template_id = noticeTemplate(code, 'TURN');
  const shown = code === 'EMERGENCY' ? 'ALERT' : CHAT_REPLY_CODES.includes(code) ? 'CHAT_REPLY' : presentation;
  return { code, template_id, text: noticeText(code, render, 'TURN'), severity: NOTICE_SEVERITY[code], scope: 'TURN', presentation: shown, config_slots: configSlots(template_id, render), plan_unchanged: true };
}

/**
 * The version's notices as PLAN-scope `notice` payloads, in catalogue priority order (API §4 P1, T-032b Y-5); the
 * stored `RenderedPlan.notices` keeps its own order. The text is the stored `rendered.notices[i].text`, never a new render.
 */
export function planNoticeData(plan: RenderedPlan, render: Pick<RenderConfig, 'reply_time' | 'hotline'>): NoticeData[] {
  const rank = (code: NoticeCode) => {
    const i = NOTICE_PRIORITY.indexOf(code);
    return i < 0 ? NOTICE_PRIORITY.length : i;
  };
  return plan.notices
    .map((n, i) => ({ n, shown: plan.rendered.notices[i], i }))
    .sort((a, b) => rank(a.n.code) - rank(b.n.code) || a.i - b.i)
    .map(({ n, shown }) => {
      if (shown === undefined || shown.code !== n.code) throw new RangeError(`rendered.notices does not match notices at ${n.code}`);
      return { code: n.code, template_id: n.template_id, text: shown.text, severity: NOTICE_SEVERITY[n.code], scope: 'PLAN', presentation: 'BANNER', config_slots: configSlots(n.template_id, render), plan_unchanged: false };
    });
}

/** The `option` payload of option i (0-based) of a stored version: client projection, explanation null (C-20). */
export function optionData(plan: RenderedPlan, i: number): OptionData {
  const option = plan.options[i];
  const rendered = plan.rendered.options[i];
  if (option === undefined || rendered === undefined) throw new RangeError(`no option ${i}`);
  return { version: plan.version, index: i + 1, count: plan.options.length, option: clientOption(option), rendered: { ...structuredClone(rendered), explanation: null } };
}

/** The `warning` payload of warning i: the chip exactly as `rendered.warnings[i]` stores it (PC-2; the UI never decides). */
export function warningData(plan: RenderedPlan, i: number, isNew: boolean): WarningData {
  const w = plan.warnings[i];
  const chip = plan.rendered.warnings[i];
  if (w === undefined || chip === undefined || chip.code !== w.code) throw new RangeError(`rendered.warnings does not match warnings at ${i}`);
  if (w.severity === 'BLOCK') throw new RangeError(`a BLOCK warning never reaches a rendered plan's events (${w.code})`);
  return { version: plan.version, code: w.code, severity: w.severity, rule_ref: w.rule_ref ?? null, option_id: w.option_id ?? null, item_id: w.item_id ?? null, template_id: WARNING_CHIP_TEMPLATES[w.code], shown: chip.shown, text: chip.text, is_new: isNew };
}

/** `done` for a run that created `plan` (API §5). */
export function versionCreatedData(plan: RenderedPlan, modelCalled: boolean): DoneData {
  return { result: 'VERSION_CREATED', version: plan.version, parent_version: plan.parent_version, outcome: plan.outcome, option_count: plan.options.length, review_state: plan.review_state, no_change_reason: null, model_called: modelCalled };
}

/** `done` for a cancelled run (P16): nothing stored. */
export function cancelledData(modelCalled: boolean): DoneData {
  return { result: 'CANCELLED', version: null, parent_version: null, outcome: null, option_count: null, review_state: null, no_change_reason: null, model_called: modelCalled };
}
