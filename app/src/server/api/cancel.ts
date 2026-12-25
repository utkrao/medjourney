// P16 for the part-2 runs (review R-1, T-046; API §4 P16): a P5 chat turn or a P7 regenerate stops at its next
// checkpoint, ends with `done` CANCELLED and stores nothing after the cancel point (no version, no reply, no notice row).
// The transport has no abort yet (the J-1(b) gate before WP-13), so a model call already in flight keeps running: the run
// ends at once, the call's answer is discarded when it returns, and its trace is written then (P1's rule), so a paid
// call is always on record. P13 cancels through the same path (RunHandle.abort), so its late trace is stored erased by
// the store's tombstone (review R-4).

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

/** A checkpoint: throws RunCancelled when the run was asked to stop. */
export function checkpoint(run: RunHandle): void {
  if (run.cancelRequested()) throw new RunCancelled();
}

/**
 * Starts a model call and awaits it unless the run is cancelled first. `start` makes the call: it is invoked only after
 * the checkpoint, so a cancel that landed before the call sends nothing (review R-9: an argument would be evaluated, and
 * the call sent, before any check here). On a cancel during the call, throws RunCancelled at once; `onLate` gets the
 * call's result (or null when it failed) after the run has ended, to write its trace. The answer is never used.
 */
export async function untilCancelled<T>(run: RunHandle, start: () => Promise<T>, onLate: (late: T | null) => Promise<void>): Promise<T> {
  checkpoint(run);
  const call = start();
  const first = await Promise.race([call.then((value) => ({ value }), (error: unknown) => ({ error })), run.cancelled.then(() => 'cancel' as const)]);
  if (first === 'cancel') {
    const e = new RunCancelled();
    e.modelCalled = true;
    e.after.push(async () => onLate(await call.then((v) => v, () => null)));
    throw e;
  }
  if ('error' in first) throw first.error;
  if (run.cancelRequested()) {
    // The answer arrived with or after the cancel: discarded, but the paid call is still traced.
    const e = new RunCancelled();
    e.modelCalled = true;
    const value = first.value;
    e.after.push(async () => onLate(value));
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
