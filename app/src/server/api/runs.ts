// The SSE runner (WP-16 part 1; API contract v1.1 §2.8, P15, P16): a registry of runs, each with its event buffer.
//
// - Every event gets the envelope (schema_version, type, plan_id, run_id, run_kind, seq 1, 2, 3 …, at) and is framed
//   as `id: <seq>`, `event: <type>`, `data: <one JSON line>`, blank line. Open streams get `: ping` every
//   `planner.sse.heartbeat_s`.
// - Exactly one terminal event (`done` or `error`), last; nothing is emitted after it.
// - A stream is a subscription: it gets the buffered events after a seq, then live ones. Closing it does not cancel
//   the run (so P15 can resume); only P16 does, through `requestCancel`.
// - The buffer lives `planner.run.buffer_ttl_s` after the run ends; then the run is gone (P15: 404 RUN_NOT_FOUND).
// - T-053 (C-39, review J-1(b); API v1.2.4 §2.7): each run has an AbortSignal, aborted by a cancel (P16, P13's abort)
//   or by its budget (`planner.run.budget_s`). The budget starts at the run's first model call (`armBudget`) and is one
//   deadline for every model call and retry after it; it is cleared when the run ends or is cancelled.
// In production the buffer lives in the job store (Redis, DM-20); here, in this process.

import { isoAt } from './http.ts';
import type { EventType, PlanEvent, RunKind } from './types.ts';

export type Timers = {
  setInterval(fn: () => void, ms: number): unknown;
  clearInterval(handle: unknown): void;
  /** T-053: the run budget's timer. Without both of these, Node's own (unref'd) are used. */
  setTimeout?(fn: () => void, ms: number): unknown;
  clearTimeout?(handle: unknown): void;
};

/** Node's timers, unref'd so an idle heartbeat (or a run budget) never keeps a process alive by itself. */
export const NODE_TIMERS: Required<Timers> = {
  setInterval(fn, ms) {
    const h = setInterval(fn, ms);
    h.unref();
    return h;
  },
  clearInterval(h) {
    clearInterval(h as ReturnType<typeof setInterval>);
  },
  setTimeout(fn, ms) {
    const h = setTimeout(fn, ms);
    h.unref();
    return h;
  },
  clearTimeout(h) {
    clearTimeout(h as ReturnType<typeof setTimeout>);
  },
};

export type RunHandle = {
  readonly run_id: string;
  readonly plan_id: string;
  readonly kind: RunKind;
  /** The events so far, in seq order (copies). */
  events(): PlanEvent[];
  /** True once the terminal event is out. */
  ended(): boolean;
  /** True once P16 asked to cancel. */
  cancelRequested(): boolean;
  /** Resolves when P16 asks to cancel. */
  readonly cancelled: Promise<void>;
  /**
   * T-053 (C-39, review J-1(b)): aborted when the run is cancelled (P16, P13's abort) or its budget is spent. Every model
   * call of the run takes it, so the transport stops the call itself, not only the run.
   */
  readonly signal: AbortSignal;
  /** T-053: true once the run budget (`planner.run.budget_s`) has fired. A cancel is not a spent budget. */
  budgetSpent(): boolean;
  /**
   * T-053: starts the run budget at the run's first model call: one deadline for every model call and retry after it.
   * A no-op once started, without a budget, once the run was cancelled, or after it ended.
   */
  armBudget(): void;
  /** Appends and sends one event; the terminal one ends the run. Throws after the terminal event. */
  emit(type: EventType, data: PlanEvent['data']): PlanEvent;
  /** The seq the next event will get. */
  nextSeq(): number;
  /** A stream of the events after `afterSeq` (0 = all), then live ones until the terminal event. */
  subscribe(afterSeq: number): ReadableStream<Uint8Array>;
  /** P16: asks the run to stop. false when it has already ended. */
  requestCancel(): boolean;
  /**
   * P13 (T-042c): the plan is gone. Asks the run to stop, ends its stream now with this `error`, and from then on its
   * own late events are dropped quietly (its work may still be finishing). false when it had already ended.
   */
  abort(error: { code: 'PLAN_NOT_FOUND'; retryable: false; retry_after_s: null }): boolean;
};

export type RunRegistry = {
  start(run: { plan_id: string; run_id: string; kind: RunKind }): RunHandle;
  /** The run, or null when unknown or its buffer has expired. */
  get(runId: string): RunHandle | null;
  /**
   * P13 (review N-4): drops every run buffer of a plan at once (the redacted chat echo, option events), instead of
   * keeping it for `planner.run.buffer_ttl_s`. A run still going should be aborted first. Returns how many were dropped.
   */
  forgetPlan(planId: string): number;
};

const encoder = new TextEncoder();

/** One SSE frame (API §2.8). JSON.stringify never writes a raw line break, so `data` is one line. */
export function sseFrame(event: PlanEvent): string {
  return `id: ${event.seq}\nevent: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
}

export const HEARTBEAT_FRAME = ': ping\n\n';

export function createRunRegistry(opts: { now: () => number; bufferTtlS: number; heartbeatS: number; timers?: Timers; budgetS?: number }): RunRegistry {
  const timers = opts.timers ?? NODE_TIMERS;
  // The budget timer and its clear come from the same source: the given timers if they have both, else Node's.
  const budgetTimers: Required<Pick<Timers, 'setTimeout' | 'clearTimeout'>> = timers.setTimeout !== undefined && timers.clearTimeout !== undefined ? { setTimeout: timers.setTimeout.bind(timers), clearTimeout: timers.clearTimeout.bind(timers) } : NODE_TIMERS;
  const runs = new Map<string, { handle: RunHandle; endedAt: () => number | null }>();

  const sweep = (): void => {
    const now = opts.now();
    for (const [id, r] of runs) {
      const at = r.endedAt();
      if (at !== null && now >= at + opts.bufferTtlS * 1000) runs.delete(id);
    }
  };

  return {
    start({ plan_id, run_id, kind }) {
      sweep();
      if (runs.has(run_id)) throw new RangeError(`run ${run_id} exists`);
      const events: PlanEvent[] = [];
      const subscribers = new Set<{ controller: ReadableStreamDefaultController<Uint8Array>; heartbeat: unknown }>();
      let endedAt: number | null = null;
      let aborted = false;
      let cancelRequested = false;
      let resolveCancel: () => void = () => {};
      const cancelled = new Promise<void>((resolve) => {
        resolveCancel = resolve;
      });
      const controller = new AbortController();
      let budgetTimer: unknown = null;
      let budgetArmed = false;
      let budgetFired = false;
      const stopBudget = (): void => {
        if (budgetTimer !== null) budgetTimers.clearTimeout(budgetTimer);
        budgetTimer = null;
      };
      const drop = (sub: { controller: ReadableStreamDefaultController<Uint8Array>; heartbeat: unknown }, close: boolean): void => {
        timers.clearInterval(sub.heartbeat);
        subscribers.delete(sub);
        if (close) {
          try {
            sub.controller.close();
          } catch {
            // the client already went away
          }
        }
      };
      const send = (sub: { controller: ReadableStreamDefaultController<Uint8Array>; heartbeat: unknown }, text: string): void => {
        try {
          sub.controller.enqueue(encoder.encode(text));
        } catch {
          drop(sub, false);
        }
      };

      const handle: RunHandle = {
        run_id,
        plan_id,
        kind,
        cancelled,
        signal: controller.signal,
        budgetSpent: () => budgetFired,
        armBudget() {
          if (budgetArmed || opts.budgetS === undefined || endedAt !== null || controller.signal.aborted) return;
          budgetArmed = true;
          budgetTimer = budgetTimers.setTimeout(() => {
            budgetTimer = null;
            if (endedAt !== null || controller.signal.aborted) return;
            budgetFired = true;
            controller.abort();
          }, opts.budgetS * 1000);
        },
        events: () => structuredClone(events),
        ended: () => endedAt !== null,
        cancelRequested: () => cancelRequested,
        nextSeq: () => events.length + 1,
        emit(type, data) {
          if (endedAt !== null && aborted) return structuredClone(events[events.length - 1] as PlanEvent); // P13 ended it: late events are dropped
          if (endedAt !== null) throw new RangeError(`run ${run_id} has ended: nothing follows its terminal event`);
          const event: PlanEvent = { schema_version: 'PlanEvent.v1', type, plan_id, run_id, run_kind: kind, seq: events.length + 1, at: isoAt(opts.now()), data: structuredClone(data) };
          events.push(event);
          const frame = sseFrame(event);
          for (const sub of [...subscribers]) send(sub, frame);
          if (type === 'done' || type === 'error') {
            endedAt = opts.now();
            stopBudget();
            for (const sub of [...subscribers]) drop(sub, true);
          }
          return structuredClone(event);
        },
        subscribe(afterSeq) {
          let sub: { controller: ReadableStreamDefaultController<Uint8Array>; heartbeat: unknown } | null = null;
          return new ReadableStream<Uint8Array>({
            start(controller) {
              for (const e of events) if (e.seq > afterSeq) controller.enqueue(encoder.encode(sseFrame(e)));
              if (endedAt !== null) {
                controller.close();
                return;
              }
              const self = { controller, heartbeat: null as unknown };
              self.heartbeat = timers.setInterval(() => send(self, HEARTBEAT_FRAME), opts.heartbeatS * 1000);
              sub = self;
              subscribers.add(self);
            },
            cancel() {
              // The client closed the stream: stop sending to it. The run goes on (API §2.8).
              if (sub !== null) drop(sub, false);
            },
          });
        },
        requestCancel() {
          if (endedAt !== null) return false;
          cancelRequested = true;
          resolveCancel();
          // T-053: the run's model call in flight is aborted too (its transport sees the signal); the budget stops.
          stopBudget();
          if (!controller.signal.aborted) controller.abort();
          return true;
        },
        abort(error) {
          if (endedAt !== null) return false;
          handle.requestCancel();
          handle.emit('error', error);
          aborted = true;
          return true;
        },
      };
      runs.set(run_id, { handle, endedAt: () => endedAt });
      return handle;
    },

    get(runId) {
      sweep();
      return runs.get(runId)?.handle ?? null;
    },

    forgetPlan(planId) {
      let n = 0;
      for (const [id, r] of [...runs]) {
        if (r.handle.plan_id !== planId) continue;
        runs.delete(id);
        n++;
      }
      return n;
    },
  };
}
