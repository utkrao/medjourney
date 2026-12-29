// Review U-1 (T-057 cross-review of T-053; API v1.2.4 §2.7, P16): the server ends a run that its own work can't end,
// because the work is hung outside a model call (a retrieval, store or rate read that doesn't answer). runs.ts finds
// such a run (its watchdog, `planner.run.grace_s` after the run's deadline; or the same grace after a P16) and hands it
// to the route's `onStuck` handler, which is closeStuckRun:
// - after a P16 ('CANCEL'): any open `tool_status` closes FAILED, then `done` CANCELLED, as the work would have sent;
// - after the deadline ('STALL'): open `tool_status` FAILED, then `error` INTERNAL_ERROR (retryable) with a
//   RUN_STALLED alert. The route's own fallback is used when the work reaches it in time (it reads the spent budget at
//   its next model-call checkpoint); a run still hung after the grace can't build or store it safely (the hung call may
//   be the store itself), so it ends terminally;
// - the compose run's slot is released (once) and, after a stall, its daily plan given back; the run row is written
//   CANCELLED or FAILED, so the plan is unlocked. The stream ends first; the row is written after it, and a failed
//   write is alerted, never thrown.
// From then on the work's own late events are dropped quietly (RunHandle.close), and its late paths store nothing but
// a paid call's trace. A store write that was already in flight may still land: bounding store and retrieval calls
// themselves is T-052's (their run signal or a statement timeout, review U-1 (4)).

import type { HandlerContext } from './context.ts';
import { cancelledData } from './events.ts';
import type { RunHandle } from './runs.ts';
import type { PlanEvent } from './types.ts';

type ToolStatus = { tool: string; state: string; option_id: string | null; slot: string | null };

/** The `tool_status` events of a run still open (STARTED with no FINISHED or FAILED after it), outermost first. */
export function openToolStatuses(events: readonly PlanEvent[]): ToolStatus[] {
  const open: ToolStatus[] = [];
  for (const e of events) {
    if (e.type !== 'tool_status') continue;
    const d = e.data as ToolStatus;
    if (d.state === 'STARTED') open.push(d);
    else {
      const i = open.map((x) => x.tool).lastIndexOf(d.tool);
      if (i >= 0) open.splice(i, 1);
    }
  }
  return open;
}

/** Names a run the watchdog ended in an alert (only its name travels). */
class RunStalled extends Error {
  override name = 'RunStalled';
}

/** Review U-1: the `onStuck` handler of every streamed route (P1, P5, P7, P10). See the file note. */
export function closeStuckRun(hc: HandlerContext, run: RunHandle, why: 'CANCEL' | 'STALL', p: { requestId: string | null; releaseSlot?: () => void; refund?: () => Promise<void> }): void {
  if (run.ended()) return;
  const where = { request_id: p.requestId, plan_id: run.plan_id, run_id: run.run_id };
  p.releaseSlot?.();
  for (const s of openToolStatuses(run.events()).reverse()) run.emit('tool_status', { ...s, state: 'FAILED' } as PlanEvent['data']);
  const at = hc.nowIso();
  if (why === 'CANCEL') {
    const done = cancelledData(run.modelCalls() > 0);
    if (!run.close('done', done)) return;
    hc.track(hc.deps.store.finishRunWithTrace(run.run_id, { state: 'CANCELLED', ended_at: at, last_seq: run.nextSeq() - 1, result: 'CANCELLED', terminal: done as unknown as Record<string, unknown> }, null).catch((x: unknown) => hc.alert({ code: 'STORE_ERROR', error: x, ...where })));
    return;
  }
  if (!run.close('error', { code: 'INTERNAL_ERROR', retryable: true, retry_after_s: null })) return;
  hc.alert({ code: 'RUN_STALLED', error: new RunStalled(), ...where });
  hc.track(hc.deps.store.finishRun(run.run_id, { state: 'FAILED', ended_at: at, last_seq: run.nextSeq() - 1, result: 'INTERNAL_ERROR' }).catch((x: unknown) => hc.alert({ code: 'STORE_ERROR', error: x, ...where })));
  const refund = p.refund;
  if (refund !== undefined) hc.track(refund().catch((x: unknown) => hc.alert({ code: 'STORE_ERROR', error: x, ...where })));
}
