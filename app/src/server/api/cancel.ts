// P16 for the part-2 runs (review R-1, T-046; API §4 P16): a P5 chat turn or a P7 regenerate stops at its next
// checkpoint, ends with `done` CANCELLED and stores nothing after the cancel point (no version, no reply, no notice row).
// T-053 (C-39, review J-1(b); API v1.2.4 §2.7, P16): every model call takes the run's abort signal, so a cancel aborts
// the call in flight itself (the transport sees the signal) and the run ends at once; the aborted call's trace is
// written once the run has ended (P1's rule: a paid call is always on record), with the usage the transport had
// reported. A model or transport that does not honour the signal is discarded when it returns and traced then. P13
// cancels through the same path (RunHandle.abort), so its late trace is stored erased by the store's tombstone (R-4).
// The run budget (planner.run.budget_s) aborts the call the same way; then the caller ends the turn with its route's
// fallback (RunBudgetSpent).

import { LlmAbortedError, type AbortedCall, type LlmResult } from '../../llm/types.ts';
import type { HandlerContext } from './context.ts';
import { cancelledData } from './events.ts';
import type { RunHandle } from './runs.ts';

/** Thrown at a checkpoint once P16 (or P13) asked the run to stop. `after` runs once the run has ended: late traces. */
export class RunCancelled extends Error {
  override name = 'RunCancelled';
  readonly after: (() => Promise<void>)[] = [];
  /** A model call had started in this run (the `done` event's `model_called`). */
  modelCalled = false;
  /**
   * Review V-3 (a) (T-058, T-061): the call's answer when it resolved with, or just before, the cancel (in the same
   * macrotask), so the caller can still apply C-54's rule (an EMERGENCY notice that arrived before the cancel is shown).
   * Anything else in it is dropped (R-1); it is traced by `after` as before.
   */
  arrived: LlmResult | null = null;
}

/**
 * Review V-3 (a): the call's answer if it settles within the current macrotask (it resolved with, or just before, the
 * cancel: its resolution is only a few microtasks behind), else null. A call still pending after that, or one the abort
 * rejected, gives null. One event-loop turn, never a timer: no clock is involved.
 */
async function arrivedWithCancel(call: Promise<LlmResult>): Promise<LlmResult | null> {
  let got: LlmResult | null = null;
  call.then((value) => { got = value; }, () => undefined);
  await new Promise<void>((resolve) => setImmediate(resolve));
  return got;
}

/**
 * T-053: the run budget (`planner.run.budget_s`) was spent before or during a model call of a P5 or P7 run. A call in
 * flight has been aborted; the caller ends the turn with its route's fallback (the TURN COORDINATOR_FALLBACK notice).
 */
export class RunBudgetSpent extends Error {
  override name = 'RunBudgetSpent';
  /** The call the budget stopped in flight, for the trace; null when it was spent before the call (nothing was sent). */
  readonly call: AbortedCall | null;
  /**
   * Review W-5 (T-062; C-57, F-46 (1)): the answer itself when it came back after the budget fired (the late-answer
   * guard discarded it), so the caller can still show an EMERGENCY `show_notice` in it; nothing else in it is used.
   */
  readonly answer: LlmResult | null;
  constructor(call: AbortedCall | null, answer: LlmResult | null = null) {
    super(call === null ? 'run budget spent before the model call' : `run budget spent during ${call.route} attempt ${call.attempt}`);
    this.call = call;
    this.answer = answer;
  }
}

/**
 * T-053: a sent model call the run's signal stopped, and why: a cancel (P16, P13) or the run budget. `call` is its place
 * among the run's model calls of that trace (1–3; review U-8, T-057), so two stopped calls of one CHAT turn differ.
 */
export type StoppedCall = AbortedCall & { cause: 'CANCEL' | 'BUDGET'; call: number };

/** T-053: what an ai_traces row keeps of its stopped calls (in `validation.aborted`): place, attempt and cause, codes only. */
export function stoppedCalls(list: readonly StoppedCall[]): { call: number; attempt: number; cause: 'CANCEL' | 'BUDGET' }[] {
  return list.map((c) => ({ call: c.call, attempt: c.attempt, cause: c.cause }));
}

/**
 * T-057: the trace flags of a run its stop ended: a cancel (P16) or an erasure (P13) is `cancelled`; a run the watchdog
 * ended (review U-1) is a fault instead (`fault` RunStalled, `error_code` INTERNAL_ERROR), as its stream ended in `error`.
 */
export function stopFlags(run: RunHandle): { cancelled: boolean; fault?: string; error_code?: string } {
  return run.stopReason() === 'STALL' ? { cancelled: false, fault: 'RunStalled', error_code: 'INTERNAL_ERROR' } : { cancelled: true };
}

/** A checkpoint: throws RunCancelled when the run was asked to stop. */
export function checkpoint(run: RunHandle): void {
  if (run.cancelRequested()) throw new RunCancelled();
}

/** The call a signal stopped after it was sent (a paid call), or null. */
function sentAbort(e: unknown): AbortedCall | null {
  return e instanceof LlmAbortedError && e.call.sent ? e.call : null;
}

/** Review V-1 (T-061), W-4 (T-062): an answer that came back after the run's signal, budget or cancel, as the stopped call it counts as. */
export function lateAnswer(r: LlmResult): AbortedCall {
  return { route: r.route, attempt: r.attempt, requested_model: r.requested_model, effort: r.effort, prompt_version: r.prompt_version, schema_version: r.schema_version, sent: true, usage: r.usage };
}

/**
 * Starts a model call and awaits it unless the run is cancelled first. `start` makes the call with the run's signal: it
 * is invoked only after the checkpoint, so a cancel that landed before the call sends nothing (review R-9: an argument
 * would be evaluated, and the call sent, before any check here). T-053: the run budget is read there too (spent: no
 * call, RunBudgetSpent), and the budget starts with the run's first call.
 * - A cancel during the call (P16, P13): the call is aborted through the signal and RunCancelled is thrown at once;
 *   `onLate` gets, after the run has ended, the call's result (a call that ignored its signal) or what is known of the
 *   aborted call, to write its trace. The answer is never used.
 * - The budget during the call: the call is aborted; RunBudgetSpent carries what is known of it. Review V-1 (T-061): so
 *   does an answer that comes back after the budget fired (a model interface that ignores its signal): it is not used.
 */
export async function untilCancelled(run: RunHandle, start: (signal: AbortSignal) => Promise<LlmResult>, onLate: (late: LlmResult | null, aborted: AbortedCall | null) => Promise<void>): Promise<LlmResult> {
  checkpoint(run);
  if (run.budgetSpent()) throw new RunBudgetSpent(null);
  run.armBudget();
  run.markModelCall();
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
  if (first === 'cancel') {
    const e = cancelled();
    e.arrived = await arrivedWithCancel(call); // V-3 (a)
    throw e;
  }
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
    e.arrived = value; // V-3 (a): the caller may still show an EMERGENCY notice (C-54)
    e.after.push(async () => onLate(value, null));
    throw e;
  }
  // Review V-1 (T-058, T-061): an answer that comes back after the budget fired (the signal aborted) counts as a call the
  // budget stopped, whatever model interface produced it: its usage goes to the trace, the answer is never used.
  if (run.signal.aborted || run.budgetSpent()) throw new RunBudgetSpent(lateAnswer(first.value), first.value);
  return first.value;
}

/**
 * Ends a cancelled run (P16, or P13's abort): the run row CANCELLED with its terminal event, `done` CANCELLED at once,
 * then the deferred work (late traces). After P13 the row is gone (a no-op) and the event is dropped (the run was
 * aborted); a store failure is alerted, never thrown. T-057: a run the server has already closed (closeStuckRun: the
 * cancel grace or the watchdog) has its row and terminal event already; only the late traces are left.
 */
export async function endCancelled(hc: HandlerContext, run: RunHandle, e: RunCancelled, modelCalled: boolean): Promise<void> {
  const done = cancelledData(modelCalled || e.modelCalled);
  const where = { request_id: null, plan_id: run.plan_id, run_id: run.run_id };
  if (run.closedBy() !== 'SERVER') {
    await hc.deps.store.finishRunWithTrace(run.run_id, { state: 'CANCELLED', ended_at: hc.nowIso(), last_seq: run.nextSeq(), result: 'CANCELLED', terminal: done as unknown as Record<string, unknown> }, null).catch((x: unknown) => hc.alert({ code: 'STORE_ERROR', error: x, ...where }));
    if (!run.ended()) run.emit('done', done);
  }
  for (const f of e.after) await f().catch((x: unknown) => hc.alert({ code: 'STORE_ERROR', error: x, ...where }));
}
