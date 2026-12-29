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

describe('T-053 (C-39, review J-1(b)): the run signal and the run budget', () => {
  /** A registry with a budget and clock-driven timeouts (heartbeats as above). */
  function budgeted(budgetS = 60) {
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
      for (const [id, t] of [...due.entries()].sort((a, b) => a[1].at - b[1].at)) {
        if (t.at > now) break;
        due.delete(id);
        t.fn();
      }
    };
    return { reg: createRunRegistry({ now: () => now, bufferTtlS: 600, heartbeatS: 15, timers, budgetS }), advance, pending: () => due.size };
  }

  test('the budget starts at the first model call (armBudget), once, and fires budget_s later: the signal aborts and budgetSpent is true', () => {
    const { reg, advance, pending } = budgeted(60);
    const run = reg.start({ plan_id: 'pln_SYN_b', run_id: 'run_SYN_b1', kind: 'COMPOSE' });
    advance(120_000);
    assert.deepEqual([pending(), run.signal.aborted, run.budgetSpent()], [0, false, false], 'no budget before the first model call');
    run.armBudget();
    advance(30_000);
    run.armBudget(); // a retry does not restart it
    assert.equal(pending(), 1);
    advance(29_999);
    assert.deepEqual([run.signal.aborted, run.budgetSpent()], [false, false]);
    advance(1);
    assert.deepEqual([run.signal.aborted, run.budgetSpent(), run.cancelRequested(), pending()], [true, true, false, 0], 'a spent budget is not a cancel');
  });

  test('P16 (and P13\'s abort) aborts the signal and stops the budget; a cancel is not a spent budget', () => {
    const { reg, advance, pending } = budgeted(60);
    const a = reg.start({ plan_id: 'pln_SYN_b', run_id: 'run_SYN_b2', kind: 'CHAT' });
    a.armBudget();
    assert.equal(a.requestCancel(), true);
    assert.deepEqual([a.signal.aborted, a.cancelRequested(), a.budgetSpent(), pending()], [true, true, false, 0]);
    advance(60_000);
    assert.equal(a.budgetSpent(), false);
    a.armBudget();
    assert.equal(pending(), 0, 'a cancelled run starts no budget');
    const b = reg.start({ plan_id: 'pln_SYN_b', run_id: 'run_SYN_b3', kind: 'REGENERATE' });
    b.armBudget();
    b.abort({ code: 'PLAN_NOT_FOUND', retryable: false, retry_after_s: null });
    assert.deepEqual([b.signal.aborted, b.budgetSpent(), pending()], [true, false, 0]);
  });

  test('the budget is cleared when the run ends; armBudget after the end, or without a budget, does nothing', () => {
    const { reg, advance, pending } = budgeted(60);
    const run = reg.start({ plan_id: 'pln_SYN_b', run_id: 'run_SYN_b4', kind: 'COMPOSE' });
    run.armBudget();
    run.emit('done', done);
    assert.equal(pending(), 0);
    advance(60_000);
    run.armBudget();
    assert.deepEqual([run.signal.aborted, run.budgetSpent(), pending()], [false, false, 0]);
    const { reg: plain } = registry();
    const free = plain.start({ plan_id: 'pln_SYN_b', run_id: 'run_SYN_b5', kind: 'COMPOSE' });
    free.armBudget();
    assert.equal(free.budgetSpent(), false, 'a registry without budgetS arms nothing');
  });
});
