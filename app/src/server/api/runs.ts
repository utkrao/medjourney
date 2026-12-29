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
//   or by its budget (`planner.run.budget_s`). `armBudget` starts the budget (a compose run at its start, a P5 or P7
//   turn at its first model call): one deadline for every model call and retry after it.
// - Review U-1 (T-057): the run itself is bounded, not only its model calls. The limits come with each run (`start`'s
//   `limits`, from the API's frozen configuration: review U-3, so a registry can't drop them). A watchdog fires
//   `grace_s` after the run's deadline (its budget, or from its start + budget_s before the budget starts); a run still
//   open then is stuck outside a model call (a hung retrieval, store or flag read): the run is stopped (`stopReason`
//   STALL: its checkpoints stop it, nothing more is sent to the model) and its `onStuck` handler ends it. A run still
//   open `grace_s` after a P16 is handed to `onStuck` too ('CANCEL'). `close` ends a run from outside its work: the
//   work's own late events are then dropped quietly, as after P13's abort.
// - Every timer is cleared when the run ends.
// In production the buffer lives in the job store (Redis, DM-20); here, in this process.

import { isoAt } from './http.ts';
import type { EventType, PlanEvent, RunKind } from './types.ts';

export type Timers = {
  setInterval(fn: () => void, ms: number): unknown;
  clearInterval(handle: unknown): void;
  /** T-053, T-057: the run timers (budget, watchdog, grace). Without both of these, Node's own (unref'd) are used. */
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
  /** True once the run was asked to stop: P16, P13's abort, or (T-057) the watchdog. Its checkpoints then stop it. */
  cancelRequested(): boolean;
  /** Resolves when the run is asked to stop (P16, P13, the watchdog). */
  readonly cancelled: Promise<void>;
  /** T-057: why the run was asked to stop: CANCEL (P16), ERASURE (P13's abort), STALL (the watchdog), or null. */
  stopReason(): StopReason | null;
  /** T-057: who ended the run from outside its work: ERASURE (P13's abort) or SERVER (`close`), else null. */
  closedBy(): 'ERASURE' | 'SERVER' | null;
  /** T-057: model calls started in this run (`markModelCall`), for a `done` the server writes itself. */
  modelCalls(): number;
  /** T-057: counts a model call as it starts. */
  markModelCall(): void;
  /**
   * T-057 (review U-1): the handler that ends this run when it is stuck: 'STALL' when the watchdog finds it still open
   * `grace_s` after its deadline, 'CANCEL' when it is still open `grace_s` after a P16. Called once, synchronously,
   * from the timer, after the run was stopped. If it leaves the run open, the run is closed with `error` INTERNAL_ERROR.
   */
  onStuck(fn: (why: 'CANCEL' | 'STALL') => void): void;
  /**
   * T-057: ends the run from outside its work with this terminal event (and stops it, if it wasn't). From then on the
   * work's own late events are dropped quietly. false when the run had already ended.
   */
  close(type: 'done' | 'error', data: PlanEvent['data']): boolean;
  /**
   * T-053 (C-39, review J-1(b)): aborted when the run is cancelled (P16, P13's abort) or its budget is spent. Every model
   * call of the run takes it, so the transport stops the call itself, not only the run.
   */
  readonly signal: AbortSignal;
  /** T-053: true once the run budget (`planner.run.budget_s`) has fired. A cancel is not a spent budget. */
  budgetSpent(): boolean;
  /**
   * T-053: starts the run budget: one deadline for every model call and retry after it. A compose run starts it when
   * the run starts, a P5 or P7 turn at its first model call (T-057 decision (b)). A no-op once started, without limits,
   * once the run was stopped, or after it ended. The watchdog moves to grace_s after the budget.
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

/** T-057: why a run was asked to stop. */
export type StopReason = 'CANCEL' | 'ERASURE' | 'STALL';

/** T-053, T-057 (review U-3): a run's limits, from the API's frozen configuration. */
export type RunLimits = { budgetS: number; graceS: number };

export type RunRegistry = {
  /** Starts a run. With `limits`, the run has a budget, a watchdog and a cancel grace (review U-1, U-3). */
  start(run: { plan_id: string; run_id: string; kind: RunKind; limits?: RunLimits }): RunHandle;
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

/** The timeouts of `timers` if it has both setTimeout and clearTimeout, else Node's (unref'd): one source for a timer and its clear. */
export function timeoutsOf(timers: Timers | undefined): Required<Pick<Timers, 'setTimeout' | 'clearTimeout'>> {
  return timers?.setTimeout !== undefined && timers.clearTimeout !== undefined ? { setTimeout: timers.setTimeout.bind(timers), clearTimeout: timers.clearTimeout.bind(timers) } : NODE_TIMERS;
}

const STALLED_ERROR = { code: 'INTERNAL_ERROR', retryable: true, retry_after_s: null } as const;

export function createRunRegistry(opts: { now: () => number; bufferTtlS: number; heartbeatS: number; timers?: Timers }): RunRegistry {
  const timers = opts.timers ?? NODE_TIMERS;
  const runTimers = timeoutsOf(timers);
  const runs = new Map<string, { handle: RunHandle; endedAt: () => number | null }>();

  const sweep = (): void => {
    const now = opts.now();
    for (const [id, r] of runs) {
      const at = r.endedAt();
      if (at !== null && now >= at + opts.bufferTtlS * 1000) runs.delete(id);
    }
  };

  return {
    start({ plan_id, run_id, kind, limits }) {
      sweep();
      if (runs.has(run_id)) throw new RangeError(`run ${run_id} exists`);
      const events: PlanEvent[] = [];
      const subscribers = new Set<{ controller: ReadableStreamDefaultController<Uint8Array>; heartbeat: unknown }>();
      let endedAt: number | null = null;
      let closedBy: 'ERASURE' | 'SERVER' | null = null;
      let cancelRequested = false;
      let stopReason: StopReason | null = null;
      let resolveCancel: () => void = () => {};
      const cancelled = new Promise<void>((resolve) => {
        resolveCancel = resolve;
      });
      const controller = new AbortController();
      let budgetArmed = false;
      let budgetFired = false;
      let modelCalls = 0;
      let stuck: ((why: 'CANCEL' | 'STALL') => void) | null = null;
      // The run's timers: the budget (aborts the signal), the watchdog (a stuck run after its deadline), the cancel grace.
      const timer: { budget: unknown; watchdog: unknown; grace: unknown } = { budget: null, watchdog: null, grace: null };
      const clearTimer = (name: 'budget' | 'watchdog' | 'grace'): void => {
        if (timer[name] !== null) runTimers.clearTimeout(timer[name]);
        timer[name] = null;
      };
      const clearTimers = (): void => {
        clearTimer('budget');
        clearTimer('watchdog');
        clearTimer('grace');
      };
      /** Asks the run to stop: its checkpoints stop it, its model call is aborted, nothing more is sent. false if it already was. */
      const stop = (reason: StopReason): boolean => {
        if (endedAt !== null || cancelRequested) return false;
        cancelRequested = true;
        stopReason = reason;
        clearTimer('budget');
        clearTimer('watchdog');
        if (!controller.signal.aborted) controller.abort();
        resolveCancel();
        return true;
      };
      /** Hands a stuck run to its handler, once; a run the handler leaves open is closed with `error`. */
      const handStuck = (why: 'CANCEL' | 'STALL'): void => {
        if (endedAt !== null) return;
        const fn = stuck;
        stuck = null;
        try {
          fn?.(why);
        } finally {
          if (endedAt === null) handle.close('error', STALLED_ERROR);
        }
      };
      const watch = (ms: number): void => {
        clearTimer('watchdog');
        timer.watchdog = runTimers.setTimeout(() => {
          timer.watchdog = null;
          if (endedAt !== null) return;
          stop('STALL');
          handStuck('STALL');
        }, ms);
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
          if (budgetArmed || limits === undefined || endedAt !== null || cancelRequested) return;
          budgetArmed = true;
          timer.budget = runTimers.setTimeout(() => {
            timer.budget = null;
            if (endedAt !== null || cancelRequested) return;
            budgetFired = true;
            controller.abort();
          }, limits.budgetS * 1000);
          // The watchdog follows the deadline: grace_s after the budget.
          watch((limits.budgetS + limits.graceS) * 1000);
        },
        stopReason: () => stopReason,
        closedBy: () => closedBy,
        modelCalls: () => modelCalls,
        markModelCall() {
          modelCalls++;
        },
        onStuck(fn) {
          stuck = fn;
        },
        close(type, data) {
          if (endedAt !== null) return false;
          stop('STALL');
          handle.emit(type, data);
          closedBy = 'SERVER';
          return true;
        },
        events: () => structuredClone(events),
        ended: () => endedAt !== null,
        cancelRequested: () => cancelRequested,
        nextSeq: () => events.length + 1,
        emit(type, data) {
          if (endedAt !== null && closedBy !== null) return structuredClone(events[events.length - 1] as PlanEvent); // ended from outside (P13, close): late events are dropped
          if (endedAt !== null) throw new RangeError(`run ${run_id} has ended: nothing follows its terminal event`);
          const event: PlanEvent = { schema_version: 'PlanEvent.v1', type, plan_id, run_id, run_kind: kind, seq: events.length + 1, at: isoAt(opts.now()), data: structuredClone(data) };
          events.push(event);
          const frame = sseFrame(event);
          for (const sub of [...subscribers]) send(sub, frame);
          if (type === 'done' || type === 'error') {
            endedAt = opts.now();
            clearTimers();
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
          // T-053: the run's model call in flight is aborted too (its transport sees the signal); the budget stops.
          // T-057 (review U-1): a run still open grace_s later is stuck outside a model call and goes to onStuck.
          if (stop('CANCEL') && limits !== undefined) {
            timer.grace = runTimers.setTimeout(() => {
              timer.grace = null;
              handStuck('CANCEL');
            }, limits.graceS * 1000);
          }
          return true;
        },
        abort(error) {
          if (endedAt !== null) return false;
          stop('ERASURE');
          handle.emit('error', error);
          closedBy = 'ERASURE';
          return true;
        },
      };
      runs.set(run_id, { handle, endedAt: () => endedAt });
      // T-057 (review U-1): before its budget starts, the run's watchdog runs from its start (a P5 or P7 turn hung before
      // its first model call). armBudget moves it to grace_s after the budget.
      if (limits !== undefined) watch((limits.budgetS + limits.graceS) * 1000);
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
