// P16 for the part-2 runs (review R-1, T-046; API §4 P16): a P5 chat turn or a P7 regenerate stops at its next
// checkpoint, ends with `done` CANCELLED and stores nothing after the cancel point (no version, no reply, no notice row).
// T-053 (C-39, review J-1(b); API v1.2.4 §2.7, P16): every model call takes the run's abort signal, so a cancel aborts
// the call in flight itself (the transport sees the signal) and the run ends at once; the aborted call's trace is
// written once the run has ended (P1's rule: a paid call is always on record), with the usage the transport had
// reported. A model or transport that does not honour the signal is discarded when it returns and traced then. P13
// cancels through the same path (RunHandle.abort), so its late trace is stored erased by the store's tombstone (R-4).
// The run budget (planner.run.budget_s) aborts the call the same way; then the caller ends the turn with its route's
// fallback (RunBudgetSpent).

import { LlmAbortedError, type AbortedCall } from '../../llm/types.ts';
import type { HandlerContext } from './context.ts';
import { cancelledData } from './events.ts';
import type { RunHandle } from './runs.ts';

/** Thrown at a checkpoint once P16 (or P13) asked the run to stop. `after` runs once the run has ended: late traces. */
export class RunCancelled extends Error {
  override name = 'RunCancelled';
  readonly after: (() => Promise<void>)[] = [];
  /** A model call had started in this run (the `done` event's `model_called`). */
  modelCalled = false;
}

/**
 * T-053: the run budget (`planner.run.budget_s`) was spent before or during a model call of a P5 or P7 run. A call in
 * flight has been aborted; the caller ends the turn with its route's fallback (the TURN COORDINATOR_FALLBACK notice).
 */
export class RunBudgetSpent extends Error {
  override name = 'RunBudgetSpent';
  /** The call the budget stopped in flight, for the trace; null when it was spent before the call (nothing was sent). */
  readonly call: AbortedCall | null;
  constructor(call: AbortedCall | null) {
    super(call === null ? 'run budget spent before the model call' : `run budget spent during ${call.route} attempt ${call.attempt}`);
    this.call = call;
  }
}

/** T-053: a sent model call the run's signal stopped, and why: a cancel (P16, P13) or the run budget. */
export type StoppedCall = AbortedCall & { cause: 'CANCEL' | 'BUDGET' };

/** T-053: what an ai_traces row keeps of its stopped calls (in `validation.aborted`): attempt and cause, codes only. */
export function stoppedCalls(list: readonly StoppedCall[]): { attempt: number; cause: 'CANCEL' | 'BUDGET' }[] {
  return list.map((c) => ({ attempt: c.attempt, cause: c.cause }));
}

/** A checkpoint: throws RunCancelled when the run was asked to stop. */
export function checkpoint(run: RunHandle): void {
  if (run.cancelRequested()) throw new RunCancelled();
}

/** The call a signal stopped after it was sent (a paid call), or null. */
function sentAbort(e: unknown): AbortedCall | null {
  return e instanceof LlmAbortedError && e.call.sent ? e.call : null;
}

/**
 * Starts a model call and awaits it unless the run is cancelled first. `start` makes the call with the run's signal: it
 * is invoked only after the checkpoint, so a cancel that landed before the call sends nothing (review R-9: an argument
 * would be evaluated, and the call sent, before any check here). T-053: the run budget is read there too (spent: no
 * call, RunBudgetSpent), and the budget starts with the run's first call.
 * - A cancel during the call (P16, P13): the call is aborted through the signal and RunCancelled is thrown at once;
 *   `onLate` gets, after the run has ended, the call's result (a call that ignored its signal) or what is known of the
 *   aborted call, to write its trace. The answer is never used.
 * - The budget during the call: the call is aborted; RunBudgetSpent carries what is known of it.
 */
export async function untilCancelled<T>(run: RunHandle, start: (signal: AbortSignal) => Promise<T>, onLate: (late: T | null, aborted: AbortedCall | null) => Promise<void>): Promise<T> {
  checkpoint(run);
  if (run.budgetSpent()) throw new RunBudgetSpent(null);
  run.armBudget();
  const call = start(run.signal);
  const first = await Promise.race([call.then((value) => ({ value }), (error: unknown) => ({ error })), run.cancelled.then(() => 'cancel' as const)]);
  const cancelled = (): RunCancelled => {
    const e = new RunCancelled();
    e.modelCalled = true;
    e.after.push(async () => {
      const end = await call.then((value) => ({ value }), (error: unknown) => ({ error }));
      await onLate('value' in end ? end.value : null, 'error' in end ? sentAbort(end.error) : null);
    });
    return e;
  };
  if (first === 'cancel') throw cancelled();
  if ('error' in first) {
    if (!(first.error instanceof LlmAbortedError)) throw first.error;
    if (run.cancelRequested()) throw cancelled();
    throw new RunBudgetSpent(sentAbort(first.error));
  }
  if (run.cancelRequested()) {
    // The answer arrived with or after the cancel: discarded, but the paid call is still traced.
    const e = new RunCancelled();
    e.modelCalled = true;
    const value = first.value;
    e.after.push(async () => onLate(value, null));
    throw e;
  }
  return first.value;
}

/**
 * Ends a cancelled run (P16, or P13's abort): the run row CANCELLED with its terminal event, `done` CANCELLED at once,
 * then the deferred work (late traces). After P13 the row is gone (a no-op) and the event is dropped (the run was
 * aborted); a store failure is alerted, never thrown.
 */
export async function endCancelled(hc: HandlerContext, run: RunHandle, e: RunCancelled, modelCalled: boolean): Promise<void> {
  const done = cancelledData(modelCalled || e.modelCalled);
  const where = { request_id: null, plan_id: run.plan_id, run_id: run.run_id };
  await hc.deps.store.finishRunWithTrace(run.run_id, { state: 'CANCELLED', ended_at: hc.nowIso(), last_seq: run.nextSeq(), result: 'CANCELLED', terminal: done as unknown as Record<string, unknown> }, null).catch((x: unknown) => hc.alert({ code: 'STORE_ERROR', error: x, ...where }));
  if (!run.ended()) run.emit('done', done);
  for (const f of e.after) await f().catch((x: unknown) => hc.alert({ code: 'STORE_ERROR', error: x, ...where }));
}
