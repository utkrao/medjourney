// WP-16 part 1: the SSE runner (API §2.8): envelope and framing, one terminal event, subscriptions that replay
// after a seq, closing a stream never cancels the run, heartbeat, buffer expiry, and the cancel signal (P16).

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createRunRegistry, HEARTBEAT_FRAME, sseFrame, type Timers } from './runs.ts';
import { parseFrames, readEvents, readFrames } from './test-support/sse.ts';

const T0 = Date.UTC(2027, 6, 1, 4, 30, 6);

function manualTimers(): Timers & { fire(): void; active(): number } {
  const handles = new Map<number, () => void>();
  let next = 1;
  return {
    setInterval(fn) {
      handles.set(next, fn);
      return next++;
    },
    clearInterval(h) {
      handles.delete(h as number);
    },
    fire() {
      for (const fn of handles.values()) fn();
    },
    active: () => handles.size,
  };
}

function registry(over: { now?: () => number; timers?: Timers } = {}) {
  let now = T0;
  const clock = over.now ?? (() => now);
  return { reg: createRunRegistry({ now: clock, bufferTtlS: 600, heartbeatS: 15, timers: over.timers ?? manualTimers() }), advance: (ms: number) => (now += ms) };
}

const progress = { stage: 'screening', label_key: 'checking_hospitals', template_id: 'prg_checking_hospitals.v1', text: 'Checking verified hospitals…', done_text: 'Checked verified hospitals in Kolkata', hub: 'CCU' };
const done = { result: 'CANCELLED', version: null, parent_version: null, outcome: null, option_count: null, review_state: null, no_change_reason: null, model_called: false };

describe('run registry and SSE framing (API §2.8)', () => {
  test('emit numbers events 1, 2, 3 … with the envelope; a frame is id, event and one data line', () => {
    const { reg } = registry();
    const run = reg.start({ plan_id: 'pln_SYN_a', run_id: 'run_SYN_a', kind: 'COMPOSE' });
    const e = run.emit('progress', progress);
    assert.deepEqual(e, { schema_version: 'PlanEvent.v1', type: 'progress', plan_id: 'pln_SYN_a', run_id: 'run_SYN_a', run_kind: 'COMPOSE', seq: 1, at: '2027-07-01T04:30:06Z', data: progress });
    assert.equal(sseFrame(e), `id: 1\nevent: progress\ndata: ${JSON.stringify(e)}\n\n`);
    assert.equal(sseFrame({ ...e, data: { ...progress, text: 'a\nb' } }).split('\n').length, 5, 'a line break inside a value stays escaped');
    assert.equal(run.nextSeq(), 2);
  });

  test('the terminal event ends the run and closes every stream; nothing can follow it', async () => {
    const { reg } = registry();
    const run = reg.start({ plan_id: 'pln_SYN_b', run_id: 'run_SYN_b', kind: 'COMPOSE' });
    const live = run.subscribe(0);
    run.emit('progress', progress);
    run.emit('done', done);
    assert.equal(run.ended(), true);
    assert.throws(() => run.emit('progress', progress), /nothing follows its terminal event/);
    assert.deepEqual((await readEvents(live)).map((e) => [e.seq, e.type]), [[1, 'progress'], [2, 'done']]);
  });

  test('a subscription replays the events after a seq, then live ones (P15); a late one after the end replays and closes', async () => {
    const { reg } = registry();
    const run = reg.start({ plan_id: 'pln_SYN_c', run_id: 'run_SYN_c', kind: 'COMPOSE' });
    run.emit('progress', progress);
    run.emit('progress', { ...progress, stage: 'scheduling', label_key: 'visa_timing' });
    const resumed = run.subscribe(1);
    run.emit('done', done);
    assert.deepEqual((await readEvents(resumed)).map((e) => e.seq), [2, 3]);
    assert.deepEqual((await readEvents(run.subscribe(3))).map((e) => e.seq), []);
    assert.deepEqual((await readEvents(run.subscribe(0))).map((e) => e.seq), [1, 2, 3]);
  });

  test('closing a stream does not cancel the run (API §2.8); the run goes on for other streams', async () => {
    const timers = manualTimers();
    const { reg } = registry({ timers });
    const run = reg.start({ plan_id: 'pln_SYN_d', run_id: 'run_SYN_d', kind: 'COMPOSE' });
    const first = run.subscribe(0);
    const second = run.subscribe(0);
    assert.equal(timers.active(), 2);
    await first.cancel();
    assert.equal(timers.active(), 1, "the closed stream's heartbeat stops");
    assert.equal(run.cancelRequested(), false);
    run.emit('progress', progress);
    run.emit('done', done);
    assert.equal((await readEvents(second)).length, 2);
    assert.equal(timers.active(), 0);
  });

  test('every open stream gets `: ping` on the heartbeat', async () => {
    const timers = manualTimers();
    const { reg } = registry({ timers });
    const run = reg.start({ plan_id: 'pln_SYN_e', run_id: 'run_SYN_e', kind: 'COMPOSE' });
    const s = run.subscribe(0);
    run.emit('progress', progress);
    timers.fire();
    run.emit('done', done);
    const frames = await readFrames(s);
    assert.deepEqual(frames.map((f) => (f.kind === 'comment' ? `:${f.text}` : f.event)), ['progress', ':ping', 'done']);
    assert.deepEqual(parseFrames(HEARTBEAT_FRAME), [{ kind: 'comment', text: 'ping' }]);
  });

  test('the buffer lives planner.run.buffer_ttl_s after the run ends; a running run never expires', () => {
    const { reg, advance } = registry();
    const run = reg.start({ plan_id: 'pln_SYN_f', run_id: 'run_SYN_f', kind: 'COMPOSE' });
    advance(3_600_000);
    assert.equal(reg.get('run_SYN_f'), run, 'still running');
    run.emit('done', done);
    advance(599_000);
    assert.equal(reg.get('run_SYN_f'), run);
    advance(1000);
    assert.equal(reg.get('run_SYN_f'), null);
    assert.equal(reg.get('run_SYN_none'), null);
  });

  test('P16: requestCancel resolves the run’s cancel signal once; after the end it does nothing', async () => {
    const { reg } = registry();
    const run = reg.start({ plan_id: 'pln_SYN_g', run_id: 'run_SYN_g', kind: 'COMPOSE' });
    let signalled = false;
    void run.cancelled.then(() => (signalled = true));
    assert.equal(run.requestCancel(), true);
    await Promise.resolve();
    assert.deepEqual([signalled, run.cancelRequested(), run.ended()], [true, true, false], 'the run itself emits its done CANCELLED');
    run.emit('done', done);
    assert.equal(run.requestCancel(), false);
    assert.throws(() => reg.start({ plan_id: 'pln_SYN_g', run_id: 'run_SYN_g', kind: 'COMPOSE' }), /exists/);
  });
});

describe('review N-4 (T-045): P13 drops a plan\'s run buffers at once', () => {
  test('forgetPlan removes every run of that plan (aborted or ended) and no other; nothing is left to replay', () => {
    const { reg } = registry();
    const a1 = reg.start({ plan_id: 'pln_A', run_id: 'run_A1', kind: 'CHAT' });
    const a2 = reg.start({ plan_id: 'pln_A', run_id: 'run_A2', kind: 'COMPOSE' });
    const b = reg.start({ plan_id: 'pln_B', run_id: 'run_B1', kind: 'CHAT' });
    a1.emit('done', { result: 'NO_CHANGE', version: 1, parent_version: null, outcome: null, option_count: null, review_state: null, no_change_reason: 'ANSWERED', model_called: true });
    a2.abort({ code: 'PLAN_NOT_FOUND', retryable: false, retry_after_s: null });
    b.emit('progress', progress);
    assert.equal(reg.forgetPlan('pln_A'), 2);
    assert.deepEqual([reg.get('run_A1'), reg.get('run_A2'), reg.get('run_B1')?.run_id], [null, null, 'run_B1']);
    assert.equal(reg.forgetPlan('pln_A'), 0);
  });
});

describe('T-053 (C-39, review J-1(b)) and T-057 (U-1, U-3): the run signal, the run budget, the watchdog', () => {
  const LIMITS = { budgetS: 60, graceS: 2 };
  /** A registry with clock-driven timeouts (heartbeats as above); runs get their limits at start, as the API passes them. */
  function timed() {
    let now = T0;
    const due = new Map<number, { at: number; fn: () => void }>();
    let next = 1;
    const timers: Timers = {
      setInterval: () => next++,
      clearInterval: () => {},
      setTimeout(fn, ms) {
        due.set(next, { at: now + ms, fn });
        return next++;
      },
      clearTimeout(h) {
        due.delete(h as number);
      },
    };
    const advance = (ms: number) => {
      now += ms;
      for (const [id, t] of [...due.entries()].sort((a, b) => a[1].at - b[1].at || a[0] - b[0])) {
        if (t.at > now) break;
        due.delete(id);
        t.fn();
      }
    };
    const reg = createRunRegistry({ now: () => now, bufferTtlS: 600, heartbeatS: 15, timers });
    let n = 0;
    const start = (kind: 'COMPOSE' | 'CHAT' | 'REGENERATE' = 'COMPOSE') => reg.start({ plan_id: 'pln_SYN_b', run_id: `run_SYN_b${++n}`, kind, limits: LIMITS });
    return { reg, advance, pending: () => due.size, start };
  }

  test('armBudget starts the budget once and moves the watchdog to grace_s after it; budget_s later the signal aborts and budgetSpent is true; a spent budget is not a stop', () => {
    const { advance, pending, start } = timed();
    const run = start('CHAT');
    assert.equal(pending(), 1, 'the watchdog runs from the start');
    advance(30_000);
    run.armBudget();
    advance(30_000);
    run.armBudget(); // a retry does not restart it
    assert.equal(pending(), 2, 'the budget and the watchdog');
    advance(29_999);
    assert.deepEqual([run.signal.aborted, run.budgetSpent()], [false, false]);
    advance(1);
    assert.deepEqual([run.signal.aborted, run.budgetSpent(), run.cancelRequested(), run.stopReason(), pending()], [true, true, false, null, 1], 'only the watchdog is left');
  });

  test('P16 aborts the signal and stops the budget and the watchdog; P13\'s abort too; a stopped run starts no budget', () => {
    const { advance, pending, start } = timed();
    const a = start('CHAT');
    a.armBudget();
    assert.equal(a.requestCancel(), true);
    assert.deepEqual([a.signal.aborted, a.cancelRequested(), a.budgetSpent(), a.stopReason(), pending()], [true, true, false, 'CANCEL', 1], 'only the cancel grace is left');
    a.emit('done', done);
    assert.equal(pending(), 0);
    advance(60_000);
    a.armBudget();
    assert.deepEqual([a.budgetSpent(), pending()], [false, 0]);
    const b = start('REGENERATE');
    b.armBudget();
    b.abort({ code: 'PLAN_NOT_FOUND', retryable: false, retry_after_s: null });
    assert.deepEqual([b.signal.aborted, b.budgetSpent(), b.stopReason(), b.closedBy(), pending()], [true, false, 'ERASURE', 'ERASURE', 0]);
  });

  test('every timer is cleared when the run ends; without limits a run has no timers at all', () => {
    const { advance, pending, start, reg } = timed();
    const run = start();
    run.armBudget();
    run.emit('done', done);
    assert.equal(pending(), 0);
    advance(600_000);
    assert.deepEqual([run.signal.aborted, run.budgetSpent()], [false, false]);
    const free = reg.start({ plan_id: 'pln_SYN_b', run_id: 'run_SYN_free', kind: 'COMPOSE' });
    free.armBudget();
    assert.deepEqual([pending(), free.budgetSpent()], [0, false], 'a run started without limits arms nothing');
  });

  test('review U-1: the watchdog finds a run still open grace_s after its budget: the run is stopped (STALL) and handed to onStuck, which ends it; its late events are dropped quietly', () => {
    const { advance, start } = timed();
    const run = start();
    run.armBudget();
    const seen: string[] = [];
    run.onStuck((why) => {
      seen.push(`${why}:${run.stopReason()}:${run.cancelRequested()}`);
      run.close('error', { code: 'INTERNAL_ERROR', retryable: true, retry_after_s: null });
    });
    advance(61_999);
    assert.deepEqual([seen, run.ended()], [[], false]);
    advance(1);
    assert.deepEqual([seen, run.ended(), run.closedBy(), run.events().map((e) => e.type)], [['STALL:STALL:true'], true, 'SERVER', ['error']]);
    assert.doesNotThrow(() => run.emit('done', done), 'the stuck work\'s late event is dropped, not thrown');
    assert.deepEqual(run.events().map((e) => e.type), ['error']);
  });

  test('review U-1: before its budget starts, the watchdog runs from the run\'s start (a turn hung before its first model call); a handler that leaves the run open still gets it closed with error', () => {
    const { advance, start } = timed();
    const run = start('CHAT');
    run.onStuck(() => {});
    advance(62_000);
    assert.deepEqual([run.ended(), run.events().at(-1)?.data, run.closedBy(), run.stopReason()], [true, { code: 'INTERNAL_ERROR', retryable: true, retry_after_s: null }, 'SERVER', 'STALL']);
  });

  test('review U-1: a run still open grace_s after a P16 goes to onStuck(CANCEL); a run that ends in time does not', () => {
    const { advance, start } = timed();
    const stuck = start('CHAT');
    const quick = start('CHAT');
    const seen: string[] = [];
    for (const r of [stuck, quick]) r.onStuck((why) => { seen.push(`${r.run_id}:${why}`); r.close('done', done); });
    stuck.requestCancel();
    quick.requestCancel();
    quick.emit('done', done);
    advance(1_999);
    assert.deepEqual(seen, []);
    advance(1);
    assert.deepEqual([seen, stuck.closedBy(), quick.closedBy()], [[`${stuck.run_id}:CANCEL`], 'SERVER', null]);
  });

  test('modelCalls counts markModelCall; close on an ended run does nothing', () => {
    const { start } = timed();
    const run = start();
    run.markModelCall();
    run.markModelCall();
    assert.equal(run.modelCalls(), 2);
    run.emit('done', done);
    assert.equal(run.close('error', { code: 'INTERNAL_ERROR', retryable: true, retry_after_s: null }), false);
    assert.equal(run.closedBy(), null);
  });
});
