// T-053 (C-39, review J-1(b)) with R-1 and R-9: untilCancelled, the one gate every P5 and P7 model call passes. It reads
// the cancel, then the run budget, before the call (nothing is sent after either), starts the budget with the first
// call, passes the run's signal to the call, and sorts an aborted call into a cancel (RunCancelled, traced after the
// run ends) or a spent budget (RunBudgetSpent). Tested here on a stand-in run handle, so every branch is reached.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { DEFAULT_ROUTES, LlmAbortedError, LlmTransportError, abortedCallOf, type AbortedCall, type LlmResult, type TransportRequest } from '../../llm/types.ts';
import { RunBudgetSpent, RunCancelled, untilCancelled } from './cancel.ts';
import type { RunHandle } from './runs.ts';

const request: TransportRequest = { ...DEFAULT_ROUTES.chat, route: 'chat', attempt: 1, language: 'en', input: {}, retry_message: null };
const USAGE = { input_tokens: 812, output_tokens: 0, cache_read_input_tokens: 600, cache_creation_input_tokens: 0 };
/** A chat answer as the client returns it (T-061: untilCancelled handles model results). */
const answer = (text: string): LlmResult => ({ route: 'chat', attempt: 1, stop_reason: 'end_turn', output: null, text, tool_calls: [], requested_model: 'claude-opus-5-5', answered_by_model: 'claude-opus-5-5', fallback: null, refusal: null, effort: 'low', prompt_version: 'chat-refine.v1.2', schema_version: null, usage: { ...USAGE, output_tokens: 40 }, response_id: null });

/** A stand-in run: the state a test sets, and a record of armBudget calls and of the signal handed out. */
function runLike(state: { cancelled?: boolean; spent?: boolean } = {}) {
  const ctl = new AbortController();
  let armed = 0;
  let calls = 0;
  const run = {
    cancelRequested: () => state.cancelled === true,
    budgetSpent: () => state.spent === true,
    armBudget: () => { armed++; },
    markModelCall: () => { calls++; },
    modelCalls: () => calls,
    signal: ctl.signal,
    cancelled: new Promise<void>(() => {}), // never resolves here: each test drives the branch it names
  } as unknown as RunHandle;
  return { run, ctl, state, armed: () => armed, calls: () => calls };
}

describe('T-053: untilCancelled', () => {
  test('before the call: a cancel (R-9) or a spent budget sends nothing; otherwise the budget starts and the call gets the run signal', { timeout: 10_000 }, async () => {
    let starts = 0;
    const start = async () => { starts++; return answer('answer'); };
    await assert.rejects(untilCancelled(runLike({ cancelled: true }).run, start, async () => {}), RunCancelled);
    await assert.rejects(untilCancelled(runLike({ spent: true }).run, start, async () => {}), (e: unknown) => e instanceof RunBudgetSpent && e.call === null);
    assert.equal(starts, 0);
    const r = runLike();
    let given: AbortSignal | null = null;
    assert.equal((await untilCancelled(r.run, async (signal) => { given = signal; return answer('answer'); }, async () => {})).text, 'answer');
    assert.deepEqual([given === r.ctl.signal, r.armed(), r.calls()], [true, 1, 1], 'T-057: the call is counted (RunHandle.modelCalls)');
  });

  test('a call stopped by the budget → RunBudgetSpent with what is known of it (null when it was never sent)', { timeout: 10_000 }, async () => {
    const sent = new LlmAbortedError(abortedCallOf(request, true, USAGE));
    await assert.rejects(untilCancelled(runLike().run, () => Promise.reject(sent), async () => {}), (e: unknown) => e instanceof RunBudgetSpent && e.call?.usage?.input_tokens === 812);
    const unsent = new LlmAbortedError(abortedCallOf(request, false, null));
    await assert.rejects(untilCancelled(runLike().run, () => Promise.reject(unsent), async () => {}), (e: unknown) => e instanceof RunBudgetSpent && e.call === null);
  });

  test('a call stopped while the run is cancelled → RunCancelled, even if the abort reached the call first; its after-work hands the stopped call to onLate', { timeout: 10_000 }, async () => {
    const r = runLike();
    const late: [unknown, AbortedCall | null][] = [];
    const call = new LlmAbortedError(abortedCallOf(request, true, USAGE));
    const p = untilCancelled(r.run, () => { r.state.cancelled = true; return Promise.reject(call); }, async (value, aborted) => { late.push([value, aborted]); });
    const e = await p.then(() => null, (x: unknown) => x);
    assert.ok(e instanceof RunCancelled);
    assert.equal(e.modelCalled, true);
    for (const f of e.after) await f();
    assert.deepEqual(late, [[null, call.call]]);
  });

  test('review V-1 (T-058, T-061): an answer that comes back after the budget fired (a model that ignores its signal) is a stopped call: RunBudgetSpent with its usage; never returned', { timeout: 10_000 }, async () => {
    const r = runLike();
    const late = answer('A reply that came too late.');
    await assert.rejects(untilCancelled(r.run, async () => { r.state.spent = true; return late; }, async () => {}), (e: unknown) => {
      assert.ok(e instanceof RunBudgetSpent);
      assert.deepEqual(e.call, { route: 'chat', attempt: 1, requested_model: 'claude-opus-5-5', effort: 'low', prompt_version: 'chat-refine.v1.2', schema_version: null, sent: true, usage: late.usage });
      return true;
    });
    const s = runLike();
    await assert.rejects(untilCancelled(s.run, async () => { s.ctl.abort(); return late; }, async () => {}), RunBudgetSpent, 'the run signal fired (not a cancel): the same');
  });

  test('an answer that arrives with a cancel is discarded but handed to onLate; a provider failure passes through unchanged', { timeout: 10_000 }, async () => {
    const r = runLike();
    const late: unknown[] = [];
    const e = await untilCancelled(r.run, async () => { r.state.cancelled = true; return answer('late answer'); }, async (value) => { late.push(value?.text); }).then(() => null, (x: unknown) => x);
    assert.ok(e instanceof RunCancelled);
    for (const f of e.after) await f();
    assert.deepEqual(late, ['late answer']);
    await assert.rejects(untilCancelled(runLike().run, () => Promise.reject(new LlmTransportError('x', 'TIMEOUT')), async () => {}), (x: unknown) => x instanceof LlmTransportError && x.code === 'TIMEOUT');
  });
});
