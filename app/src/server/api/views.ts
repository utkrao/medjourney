// The client projection and the JSON views (WP-16 part 1; API contract v1.1 §2.9, §3; PlanView.v1).
//
// Plans leave the server only in the client projection of RenderedPlan.v1 (still valid against it):
// - `options[].explain.text_template` is "" and every item's `explain.text_template` is null, and
//   `rendered.options[].explanation` is null: they hold the model's hidden explanation (C-20);
// - the stored, unresolved `clarifying_questions` are sent as [] (T05-M2); the client shows
//   `rendered.clarifying_questions`, resolved by code;
// - `generated_by.explanation_shown` is false (the server refuses to start otherwise, config.ts).
// Everything else of the version goes to its owner as stored, including `inputs_snapshot` (their own answers).

import type { RenderedPlan } from '../../core/contracts/types/rendered-plan.ts';
import type { PlanSessionRecord, VersionRecord } from './store.ts';
import type { PlanSessionView, PlanView, VersionListItem } from './types.ts';

type Option = RenderedPlan['options'][number];

/** One option in the client projection (PlanDiff.v1 `client_option`). */
export function clientOption(option: Option): Option {
  const o = structuredClone(option);
  o.explain.text_template = '';
  for (const it of o.items) it.explain.text_template = null;
  return o;
}

/** A version in the client projection (PlanView.v1 `client_plan`). */
export function clientPlan(plan: RenderedPlan): RenderedPlan {
  const p = structuredClone(plan);
  p.options = p.options.map(clientOption);
  for (const r of p.rendered.options) r.explanation = null;
  p.clarifying_questions = [];
  p.generated_by.explanation_shown = false;
  return p;
}

/** Outcomes a patient can't edit (API §2.6 PLAN_READ_ONLY NOT_EDITABLE_OUTCOME). */
export const NOT_EDITABLE: readonly RenderedPlan['outcome'][] = ['NOTICE_ONLY', 'COORDINATOR_FALLBACK'];

/**
 * The `plan_session` block (API §3) for the session's current version. T-042c: a claimed session (P14) is CLAIMED with
 * no `expires_at`; a requested journey (P12) sets `journey_id` and makes the plan read-only (JOURNEY_REQUESTED, which
 * comes before NOT_EDITABLE_OUTCOME): later changes are the coordinator's.
 */
export function planSessionView(p: { session: PlanSessionRecord; current: VersionRecord | null; activeRunId: string | null; chatTurnsToday: number; chatTurnsLimit: number; journeyId?: string | null }): PlanSessionView {
  const { session, current } = p;
  const journeyId = p.journeyId ?? null;
  const notEditable = current !== null && NOT_EDITABLE.includes(current.plan.outcome);
  const readOnly = notEditable || journeyId !== null;
  // Undo (API §3): the current version has a parent, was made by a change that can be undone, is not itself an undo, and
  // the plan is not read-only, except a NOTICE_ONLY or COORDINATOR_FALLBACK version P10 recomposed: "Undo returns to the
  // plan" (API §4 P10 screens and kill switch; T-042c).
  const recomposedNotice = notEditable && journeyId === null && current?.diff?.cause.action === 'RECOMPOSE';
  const undoable = current !== null && current.parent_n !== null && current.diff !== null && current.diff.undoable && current.diff.cause.action !== 'UNDO' && (!readOnly || recomposedNotice);
  // Chat needs a version to talk about. Review J-11 (API v1.2 §3): with none (a P1 cancelled before version 1) the reason is
  // NO_VERSION, so READ_ONLY now always comes with read_only true. The first reason that applies, in the contract's order.
  const chatReason = session.consent_c8_at === null ? 'C8_MISSING' : readOnly ? 'READ_ONLY' : p.chatTurnsToday >= p.chatTurnsLimit ? 'LIMIT_REACHED' : current === null ? 'NO_VERSION' : null;
  return {
    plan_id: session.id,
    state: session.user_id === null ? 'ANONYMOUS' : 'CLAIMED',
    language: session.language,
    created_at: session.created_at,
    expires_at: session.expires_at,
    current_version: current?.n ?? null,
    read_only: readOnly,
    read_only_reason: journeyId !== null ? 'JOURNEY_REQUESTED' : notEditable ? 'NOT_EDITABLE_OUTCOME' : null,
    journey_id: journeyId,
    active_run_id: p.activeRunId,
    undo: undoable ? { available: true, restores_version: current?.parent_n ?? null } : { available: false, restores_version: null },
    chat: { enabled: chatReason === null, disabled_reason: chatReason, turns_today: p.chatTurnsToday, turns_limit: p.chatTurnsLimit },
  };
}

/** PlanView.v1: the session block, one version in the client projection and its diff. */
export function planView(sessionView: PlanSessionView, shown: VersionRecord | null): PlanView {
  return { plan_session: sessionView, plan: shown === null ? null : clientPlan(shown.plan), diff_from_parent: shown === null ? null : structuredClone(shown.diff) };
}

/** One row of P4's version list (API §3): the diff's cause action, how many changes, which options. */
export function versionListItem(v: VersionRecord): VersionListItem {
  const options = new Set<string>();
  for (const c of v.diff?.changes ?? []) if (typeof c.option_id === 'string') options.add(c.option_id);
  for (const t of v.diff?.totals ?? []) options.add(t.option_id);
  return {
    version: v.n,
    parent_version: v.parent_n,
    created_at: v.created_at,
    created_by: v.created_by,
    outcome: v.plan.outcome,
    review_state: v.review_state,
    cause_action: v.diff?.cause.action ?? null,
    changes_count: v.diff?.changes.length ?? 0,
    options_changed: [...options].sort(),
  };
}
