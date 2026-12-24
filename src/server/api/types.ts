// Planner API shapes (WP-16; API contract v1.2.1 §3, §5; contracts/api-v1.2.3/schemas).
//
// Hand-written TypeScript views of PlanEvent.v1, PlanView.v1 and the parts of PlanDiff.v1 the server reads
// (ADR-013: the JSON Schemas are the contract of record and win on any difference). The tests check every event
// and every view the handlers produce against the schemas with the WP-02 checker. Erasable syntax only.

import type { HubCode, IsoDateTime, Language, NoticeCode, ReviewState, Severity, WarningCode } from '../../core/contracts/types/common.ts';
import type { RenderedPlan } from '../../core/contracts/types/rendered-plan.ts';
import type { ProgressLabel } from '../../core/render/catalogue.ts';
import type { PipelineStage } from '../planner/pipeline.ts';

export type RunKind = 'COMPOSE' | 'CHAT' | 'REGENERATE' | 'REQUEST_CHANGE';

export type EventType = 'progress' | 'notice' | 'option' | 'warning' | 'message' | 'tool_status' | 'plan_changed' | 'action_required' | 'done' | 'error';

export type ProgressData = { stage: PipelineStage; label_key: ProgressLabel; template_id: string; text: string; done_text: string; hub: HubCode | null };

export type ConfigSlot = 'REPLY_TIME' | 'HOTLINE' | 'EMERGENCY_NUMBER';

export type NoticeData = {
  code: NoticeCode;
  template_id: string;
  text: string;
  severity: Severity;
  scope: 'PLAN' | 'TURN';
  presentation: 'ALERT' | 'BANNER' | 'CHAT_REPLY';
  config_slots: ConfigSlot[];
  plan_unchanged: boolean;
};

export type OptionData = { version: number; index: number; count: number; option: RenderedPlan['options'][number]; rendered: RenderedPlan['rendered']['options'][number] };

export type WarningData = {
  version: number;
  code: WarningCode;
  severity: 'INFO' | 'WARN';
  rule_ref: string | null;
  option_id: string | null;
  item_id: string | null;
  template_id: string;
  shown: boolean;
  text: string | null;
  is_new: boolean;
};

export type NoChangeReason = 'ANSWERED' | 'SCREENED' | 'NOTICE_SHOWN' | 'KILL_SWITCH' | 'FORM_REQUESTED' | 'SLOT_LOCKED' | 'NO_ALTERNATIVE' | 'NOT_SUPPORTED' | 'CHANGE_FAILED' | 'FALLBACK';

export type DoneData = {
  result: 'VERSION_CREATED' | 'NO_CHANGE' | 'CANCELLED';
  version: number | null;
  parent_version: number | null;
  outcome: RenderedPlan['outcome'] | null;
  option_count: number | null;
  review_state: ReviewState | null;
  no_change_reason: NoChangeReason | null;
  model_called: boolean;
};

export type StreamErrorCode = 'INTERNAL_ERROR' | 'SERVICE_UNAVAILABLE' | 'STREAM_TIMEOUT' | 'PLAN_NOT_FOUND';

export type ErrorData = { code: StreamErrorCode; retryable: boolean; retry_after_s: number | null };

/** One server-sent event (PlanEvent.v1). Part 1 emits progress, notice, option, warning, done and error. */
export type PlanEvent = {
  schema_version: 'PlanEvent.v1';
  type: EventType;
  plan_id: string;
  run_id: string;
  run_kind: RunKind;
  seq: number;
  at: IsoDateTime;
  data: ProgressData | NoticeData | OptionData | WarningData | DoneData | ErrorData | Record<string, unknown>;
};

/** The parts of PlanDiff.v1 the server reads (the full diff is stored and returned as it is). */
export type PlanDiff = {
  schema_version: 'PlanDiff.v1';
  from_version: number;
  to_version: number;
  cause: { action: string; [key: string]: unknown };
  undoable: boolean;
  changes: { option_id: string | null; [key: string]: unknown }[];
  totals: { option_id: string; [key: string]: unknown }[];
  [key: string]: unknown;
};

export type PlanSessionView = {
  plan_id: string;
  state: 'ANONYMOUS' | 'CLAIMED';
  language: Language;
  created_at: IsoDateTime;
  expires_at: IsoDateTime | null;
  current_version: number | null;
  read_only: boolean;
  read_only_reason: 'JOURNEY_REQUESTED' | 'NOT_EDITABLE_OUTCOME' | null;
  journey_id: string | null;
  active_run_id: string | null;
  undo: { available: boolean; restores_version: number | null };
  chat: { enabled: boolean; disabled_reason: 'C8_MISSING' | 'READ_ONLY' | 'LIMIT_REACHED' | 'NO_VERSION' | null; turns_today: number; turns_limit: number };
};

/** PlanView.v1: what P2, P3 (and later P8, P9, P11, P14) return. */
export type PlanView = { plan_session: PlanSessionView; plan: RenderedPlan | null; diff_from_parent: PlanDiff | null };

/** P4's version list (API §3). */
export type VersionListItem = {
  version: number;
  parent_version: number | null;
  created_at: IsoDateTime;
  created_by: RenderedPlan['created_by'];
  outcome: RenderedPlan['outcome'];
  review_state: ReviewState;
  cause_action: string | null;
  changes_count: number;
  options_changed: string[];
};

export type VersionList = { plan_id: string; current_version: number | null; versions: VersionListItem[] };
