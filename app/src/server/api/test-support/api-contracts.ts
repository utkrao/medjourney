// Test support (WP-16, T-038): the frozen API contract copy (contracts/api-v1.2.4, manifest-checked by
// `node scripts/check-manifest.ts --api`) and one WP-02 checker over contracts v1.5.1 plus the API schemas,
// so tests check every event against PlanEvent.v1 and every view against PlanView.v1 (API §9).
// Also a stream checker for the §2.8 rules, with T-035's H-4 rule (envelope IDs constant per run).

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createChecker, type Checker } from '../../../core/contracts/checker.ts';
import { loadSchemas } from '../../../core/test-support/contracts.ts';
import { API_SPEC } from '../../../../scripts/lib/manifest.ts';

/** Absolute path of the API contract copy (API_SPEC.dir, contracts/api-v1.2.4) in this repository (or in the pre-commit snapshot). */
export const API_CONTRACTS_DIR = join(import.meta.dirname, '..', '..', '..', '..', API_SPEC.dir);

/**
 * Parsed JSON of a file in the API copy, e.g. readApiContract('examples/PlanEvent.E01-create-stream.json'). API v1.2.1
 * (T-042c) carries contracts v1.5.1 text (optgen-1.5.1, the E29 change), so examples are read as they are: the
 * overlay CONTRACTS_V151_EXAMPLE_TEXT is gone.
 */
export function readApiContract(rel: string): unknown {
  return JSON.parse(readFileSync(join(API_CONTRACTS_DIR, rel), 'utf8'));
}

/** Sorted file names of a folder of the API copy. */
export function apiContractFiles(folder: string): string[] {
  return readdirSync(join(API_CONTRACTS_DIR, folder)).filter((f) => f.endsWith('.json')).sort();
}

/** One checker over contracts v1.5 and the API schemas (PlanEvent, PlanDiff and PlanView refer to RenderedPlan and Common). */
export const apiChecker: Checker = createChecker([...loadSchemas(), ...apiContractFiles('schemas').map((f) => readApiContract(`schemas/${f}`))]);

/** The parts of an event the stream rules read. */
export type StreamEvent = { plan_id: string; run_id: string; run_kind: string; seq: number; type: string; data: Record<string, unknown> };

const LABEL_ORDER = ['checking_hospitals', 'visa_timing', 'pricing', 'composing'];

/**
 * Problems with one run's events (API §2.8). Every run: the envelope IDs and run kind never change (H-4), seq runs
 * 1, 2, 3 …, exactly one terminal event (`done` or `error`), last. COMPOSE runs also follow
 * `progress`* → `notice`* → (`option`+ → `warning`*)? → terminal, each progress label at most once and in order, and
 * option events numbered 1…count of one version. An empty list means the stream follows the rules.
 */
export function streamProblems(events: readonly StreamEvent[]): string[] {
  const problems: string[] = [];
  const first = events[0];
  if (first === undefined) return ['no events'];
  events.forEach((e, i) => {
    for (const key of ['plan_id', 'run_id', 'run_kind'] as const) if (e[key] !== first[key]) problems.push(`${key} differs at seq ${e.seq} (H-4: envelope IDs are constant per run)`);
    if (e.seq !== i + 1) problems.push(`seq ${e.seq} at position ${i + 1}`);
  });
  const terminals = events.filter((e) => e.type === 'done' || e.type === 'error');
  if (terminals.length !== 1 || terminals[0] !== events[events.length - 1]) problems.push('exactly one terminal event, last');
  if (first.run_kind === 'COMPOSE') {
    const rank: Record<string, number> = { progress: 0, notice: 1, option: 2, warning: 3, done: 4, error: 4 };
    let last = -1;
    let label = -1;
    for (const e of events) {
      const r = rank[e.type];
      if (r === undefined) problems.push(`${e.type} is not a COMPOSE event`);
      else if (r < last) problems.push(`${e.type} at seq ${e.seq} comes after a later kind`);
      else last = r;
      if (e.type === 'warning' && !events.some((o) => o.type === 'option')) problems.push(`warning at seq ${e.seq} with no option`);
      if (e.type === 'progress') {
        const k = LABEL_ORDER.indexOf(String(e.data['label_key']));
        if (k <= label) problems.push(`progress ${String(e.data['label_key'])} at seq ${e.seq} repeats or goes back`);
        label = Math.max(label, k);
      }
    }
    const options = events.filter((e) => e.type === 'option');
    options.forEach((o, i) => {
      if (o.data['index'] !== i + 1 || o.data['count'] !== options.length) problems.push(`option ${i + 1}: index ${String(o.data['index'])} of ${String(o.data['count'])}`);
      if (o.data['version'] !== options[0]?.data['version']) problems.push(`option ${i + 1} is of another version`);
    });
  }
  if (first.run_kind === 'CHAT') problems.push(...chatOrderProblems(events));
  if (first.run_kind === 'REQUEST_CHANGE') {
    // API §2.8 REQUEST_CHANGE (P10 recompute, T-042c): progress* → notice* → (plan_changed → option+ → warning*)? → done.
    const rank: Record<string, number> = { progress: 0, notice: 1, plan_changed: 2, option: 3, warning: 4, done: 5, error: 5 };
    let last = -1;
    for (const e of events) {
      const r = rank[e.type];
      if (r === undefined) problems.push(`${e.type} is not a REQUEST_CHANGE event`);
      else if (r < last) problems.push(`${e.type} at seq ${e.seq} comes after a later kind`);
      else last = r;
    }
    const changed = events.filter((e) => e.type === 'plan_changed').length;
    const options = events.filter((e) => e.type === 'option');
    if (changed > 1) problems.push('more than one plan_changed');
    if ((changed === 1) !== (options.length > 0)) problems.push('a plan_changed is followed by its options, and options come only after one');
    options.forEach((o, i) => {
      if (o.data['index'] !== i + 1 || o.data['count'] !== options.length) problems.push(`option ${i + 1}: index ${String(o.data['index'])} of ${String(o.data['count'])}`);
    });
  }
  return problems;
}

/**
 * API §2.8 CHAT order with T05-m1 (v1.1) and the v1.2 notes: `message`(USER) first (an EMERGENCY in a session with no
 * version yet starts with its notice); HEALTH_DETAIL_REMINDER only right after it; a PLAN notice only at the end of a
 * change block (v1.2.3, R-3); any other notice, and the one `message`(ASSISTANT), end the turn: only the terminal event
 * may follow. A screened turn has no model-phase event.
 * v1.2.5: V-5 (T-058): a turn stopped before its USER row is stored sends only its terminal event, `error` (the
 * watchdog) or `done` CANCELLED (P16 plus the cancel grace), and nothing looser. W-5 (C-57): the EMERGENCY ALERT shown
 * from a discarded late answer is followed by the TURN COORDINATOR_FALLBACK notice, right after it, once.
 */
export function chatOrderProblems(events: readonly StreamEvent[]): string[] {
  const problems: string[] = [];
  const isNotice = (e: StreamEvent | undefined, code?: string) => e?.type === 'notice' && (code === undefined || e.data['code'] === code);
  const first = events[0];
  // V-5: exactly the two terminal-only streams of a turn stopped before its USER row.
  if (events.length === 1 && first !== undefined && (first.type === 'error' || (first.type === 'done' && first.data['result'] === 'CANCELLED'))) return problems;
  const userFirst = first?.type === 'message' && first.data['role'] === 'USER';
  if (!userFirst && !isNotice(first, 'EMERGENCY')) problems.push('a CHAT run starts with message(USER)');
  let ended = false;
  events.forEach((e, i) => {
    if (i === 0) return;
    if (e.type === 'done' || e.type === 'error') return;
    // A change turn's regenerate closes its tool_status after its notice (REGENERATE order inside a CHAT run, T-042b).
    // W-5 (v1.2.5): the TURN fallback notice right after a discarded answer's EMERGENCY ALERT.
    const w5 = isNotice(e, 'COORDINATOR_FALLBACK') && e.data['scope'] === 'TURN' && isNotice(events[i - 1], 'EMERGENCY');
    if (ended && !w5 && !(e.type === 'tool_status' && e.data['state'] !== 'STARTED')) problems.push(`${e.type} at seq ${e.seq} follows the event that ended the turn`);
    if (e.type === 'message' && e.data['role'] === 'USER') problems.push(`a second message(USER) at seq ${e.seq}`);
    if (isNotice(e, 'HEALTH_DETAIL_REMINDER')) {
      if (!(i === 1 && userFirst)) problems.push(`HEALTH_DETAIL_REMINDER at seq ${e.seq} is not right after message(USER)`);
      return;
    }
    // A PLAN-scope notice belongs to a change block (a regenerate's MISSING_DATA_*): it ends the block, right after its
    // option or warning events (API v1.2.3 §2.8, R-3). A TURN notice or the reply ends the turn.
    if (e.type === 'notice' && e.data['scope'] === 'PLAN' && !['option', 'warning'].includes(events[i - 1]?.type ?? '')) problems.push(`a PLAN notice at seq ${e.seq} is not at the end of a change block`);
    if ((e.type === 'notice' && e.data['scope'] !== 'PLAN') || (e.type === 'message' && e.data['role'] === 'ASSISTANT')) ended = true;
  });
  const done = events[events.length - 1];
  if (done?.type === 'done' && done.data['no_change_reason'] === 'SCREENED' && events.some((e) => ['tool_status', 'action_required', 'plan_changed', 'option', 'warning'].includes(e.type) || (e.type === 'message' && e.data['role'] === 'ASSISTANT'))) problems.push('a screened turn has a model-phase event');
  return problems;
}

/** Events grouped by run_id, in file order (an example file may hold several short runs). */
export function byRun<T extends StreamEvent>(events: readonly T[]): T[][] {
  const runs = new Map<string, T[]>();
  for (const e of events) runs.set(e.run_id, [...(runs.get(e.run_id) ?? []), e]);
  return [...runs.values()];
}
