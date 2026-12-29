// WP-16 part 1: the in-memory PlanStore keeps the WP-11 table rules (db/migrations 0005, 0006, 0008), so a write
// the Postgres store would refuse is refused here too, and rows can't be changed through the values handed out.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { PlanRequest } from '../../core/contracts/types/plan-request.ts';
import type { RenderedPlan } from '../../core/contracts/types/rendered-plan.ts';
import { clone, readContract } from '../../core/test-support/contracts.ts';
import { createMemoryStore } from './memory-store.ts';
import { StoreConstraintError, type AiTraceRecord, type BeginComposeInput, type PlanMessageRecord, type VersionRecord } from './store.ts';

const T0 = '2027-07-01T04:30:05Z';
const request = readContract('examples/PlanRequest.E01.json') as PlanRequest;
const planE01 = readContract('examples/RenderedPlan.E01.json') as RenderedPlan;

function begin(over: { key?: string; session?: string; run?: string } = {}): BeginComposeInput {
  const session = over.session ?? 'pln_SYN_one';
  const run = over.run ?? 'run_SYN_one';
  return {
    session: { id: session, user_id: null, anon_device_hash: 'dh_SYN', language: 'en', inputs: clone(request), consent_c8_at: T0, chat_turns: 0, price_variant: 'A', created_at: T0, expires_at: '2027-07-31T04:30:05Z', claimed_at: null, last_activity_at: T0 },
    itinerary: { id: `iti_${session.slice(4)}`, plan_session_id: session, journey_id: null, origin: 'AI_PLANNER', current_version_n: null, created_at: T0 },
    consent: { id: `cns_${session.slice(4)}`, subject_user_id: null, plan_session_id: session, type: 'C8', text_version_hash: 'sha256:SYN', scope: {}, granted_at: T0, withdrawn_at: null, recorded_at: T0 },
    run: { id: run, plan_session_id: session, kind: 'COMPOSE', state: 'RUNNING', started_at: T0, ended_at: null, last_seq: 0, result: null },
    idempotency: { scope_hash: 'dh_SYN', route: 'POST /api/v1/plans', key: over.key ?? '01JFZ8Q4W5T7RS9ABCDEF12345', request_hash: 'sha256:body', response_status: null, response_ref: null, run_id: run, created_at: T0, expires_at: '2027-07-02T04:30:05Z' },
  };
}

const version = (over: Partial<VersionRecord> = {}): VersionRecord => ({ id: 'ver_SYN_1', itinerary_id: 'iti_SYN_one', n: 1, parent_n: null, created_by: 'AI', diff: null, ai_trace_id: 'trc_E01_example', review_state: 'PENDING_COORDINATOR', plan: clone(planE01), created_at: T0, ...over });

const trace = (over: Partial<AiTraceRecord> = {}): AiTraceRecord => ({
  id: 'trc_SYN_one', stage: 'COMPOSE', plan_session_id: 'pln_SYN_one', run_id: 'run_SYN_one', prompt_version: null, model: null, answered_by_model: null, effort: null, schema_version: null,
  engine_versions: {}, flags: {}, inputs_hash: null, retrieved_ids: [], output: null, refusal: null, validation: {}, attempts: 0, latency_ms: 1, input_tokens: 0, output_tokens: 0,
  cache_read_tokens: 0, cache_creation_tokens: 0, cost_minor: null, cost_currency: 'USD', reviewer_id: null, created_at: T0, erased_at: null, ...over,
});

describe('in-memory PlanStore (WP-11 table rules)', () => {
  test('beginCompose writes the session, itinerary, C8 record, run and key at once; the same key returns the first record and writes nothing', async () => {
    const store = createMemoryStore();
    assert.deepEqual(await store.beginCompose(begin()), { created: true });
    assert.equal((await store.getSession('pln_SYN_one'))?.anon_device_hash, 'dh_SYN');
    assert.equal((await store.getItinerary('pln_SYN_one'))?.id, 'iti_SYN_one');
    assert.deepEqual((await store.listConsents('pln_SYN_one')).map((c) => c.type), ['C8']);
    assert.equal((await store.activeRun('pln_SYN_one'))?.id, 'run_SYN_one');
    const again = await store.beginCompose(begin({ session: 'pln_SYN_two', run: 'run_SYN_two' }));
    assert.equal(again.created, false);
    assert.equal(again.created === false && again.existing.run_id, 'run_SYN_one');
    assert.equal(await store.getSession('pln_SYN_two'), null, 'nothing written for a known key');
    assert.equal((await store.getIdempotencyKey('dh_SYN', 'POST /api/v1/plans', '01JFZ8Q4W5T7RS9ABCDEF12345', '2027-07-02T04:30:06Z')), null, 'a key lives 24 h');
  });

  test('a row the tables would refuse writes nothing (one transaction)', async () => {
    const store = createMemoryStore();
    const bad = begin();
    bad.session.expires_at = null; // anonymous needs expires_at
    await assert.rejects(store.beginCompose(bad), (e: unknown) => e instanceof StoreConstraintError && /plan_sessions_anonymous_expires/.test((e as Error).message));
    assert.equal(await store.getSession('pln_SYN_one'), null);
    for (const [mutate, rule] of [
      [(b: BeginComposeInput) => { b.session.id = 'plan-1'; }, /plan_sessions_id_format/],
      [(b: BeginComposeInput) => { b.run.id = 'r1'; }, /plan_runs_id_format/],
      [(b: BeginComposeInput) => { b.run.ended_at = T0; }, /plan_runs_ended_when_not_running/],
      [(b: BeginComposeInput) => { b.consent.plan_session_id = null; }, /consent_records_has_subject/],
      [(b: BeginComposeInput) => { b.idempotency.expires_at = T0; }, /idempotency_keys_expiry/],
      [(b: BeginComposeInput) => { b.idempotency.run_id = 'run_SYN_other'; }, /names its run/],
    ] as const) {
      const b = begin();
      mutate(b);
      await assert.rejects(store.beginCompose(b), rule);
    }
  });

  test('versions: n = current + 1, parent n − 1, a diff exactly from version 2, the plan filed as its version; the itinerary follows', async () => {
    const store = createMemoryStore();
    await store.beginCompose(begin());
    await assert.rejects(store.appendVersion(version({ n: 2, parent_n: 1 })), /itinerary_versions_itinerary_n_uq|diff_after_first|filed/);
    await store.appendVersion(version());
    assert.equal((await store.getItinerary('pln_SYN_one'))?.current_version_n, 1);
    await assert.rejects(store.appendVersion(version({ id: 'ver_SYN_dup' })), /itinerary_n_uq/);
    await assert.rejects(store.appendVersion(version({ id: 'ver_SYN_x', itinerary_id: 'iti_SYN_none' })), /itinerary_id_fkey/);
    const two = clone(planE01);
    Object.assign(two, { version: 2, parent_version: 1, created_by: 'USER' });
    await assert.rejects(store.appendVersion(version({ id: 'ver_SYN_2', n: 2, parent_n: 1, created_by: 'USER', plan: two })), /diff_after_first/);
    const diff = { schema_version: 'PlanDiff.v1', from_version: 1, to_version: 2, cause: { action: 'MOVE_ITEM_DATE' }, undoable: true, changes: [], totals: [] } as const;
    await store.appendVersion(version({ id: 'ver_SYN_2', n: 2, parent_n: 1, created_by: 'USER', plan: two, diff }));
    assert.deepEqual((await store.listVersions('iti_SYN_one', { before: null, limit: 50 })).map((v) => v.n), [2, 1]);
    assert.deepEqual((await store.listVersions('iti_SYN_one', { before: 2, limit: 50 })).map((v) => v.n), [1]);
  });

  test('C-12: a version whose item carries a margin figure is refused (itinerary_items_margin_null_c12)', async () => {
    const store = createMemoryStore();
    await store.beginCompose(begin());
    const plan = clone(planE01);
    const item = plan.options[0]?.items.find((it) => it.cost !== null);
    (item?.cost as unknown as { margin_minor: number }).margin_minor = 5000;
    await assert.rejects(store.appendVersion(version({ plan })), /C-12/);
  });

  test('a stored row cannot be changed through a value the store handed out', async () => {
    const store = createMemoryStore();
    await store.beginCompose(begin());
    await store.appendVersion(version());
    const v = await store.getVersion('iti_SYN_one', 1);
    (v as VersionRecord).plan.outcome = 'NOTICE_ONLY';
    assert.equal((await store.getVersion('iti_SYN_one', 1))?.plan.outcome, 'PLAN');
  });

  test('a run ends once; traces need their session and run, a stage, 0–3 attempts and no content once erased', async () => {
    const store = createMemoryStore();
    await store.beginCompose(begin());
    await store.finishRun('run_SYN_one', { state: 'DONE', ended_at: T0, last_seq: 11, result: 'VERSION_CREATED' });
    assert.equal(await store.activeRun('pln_SYN_one'), null);
    await assert.rejects(store.finishRun('run_SYN_one', { state: 'CANCELLED', ended_at: T0, last_seq: 2, result: 'CANCELLED' }), /a run ends once/);
    await store.insertTrace(trace());
    assert.equal((await store.listTraces('pln_SYN_one')).length, 1);
    for (const [over, rule] of [
      [{ id: 'trc_SYN_one' }, /ai_traces_pkey/],
      [{ id: 'trace-2' }, /ai_traces_id_format/],
      [{ id: 'trc_SYN_3', run_id: 'run_SYN_none' }, /run_id_fkey/],
      [{ id: 'trc_SYN_4', attempts: 4 }, /attempts_range/],
      [{ id: 'trc_SYN_5', stage: 'PLAN' as never }, /ai_traces_stage/],
      [{ id: 'trc_SYN_6', erased_at: T0 }, /erased_has_no_content/],
      [{ id: 'trc_SYN_7', input_tokens: -1 }, /counts_non_negative/],
    ] as const) {
      await assert.rejects(store.insertTrace(trace(over as Partial<AiTraceRecord>)), rule);
    }
  });

  test('commitCompose writes version 1, its trace and the run end together, or nothing', async () => {
    const store = createMemoryStore();
    await store.beginCompose(begin());
    const t = trace({ id: 'trc_E01_example' });
    await assert.rejects(store.commitCompose({ version: version({ ai_trace_id: 'trc_SYN_other' }), trace: t, run: { id: 'run_SYN_one', ended_at: T0, last_seq: 11 } }), /names its trace/);
    await assert.rejects(store.commitCompose({ version: version(), trace: { ...t, attempts: 9 }, run: { id: 'run_SYN_one', ended_at: T0, last_seq: 11 } }), /attempts_range/);
    assert.deepEqual([await store.getVersion('iti_SYN_one', 1), await store.getTrace('trc_E01_example'), (await store.getRun('run_SYN_one'))?.state], [null, null, 'RUNNING'], 'nothing written');
    await store.commitCompose({ version: version(), trace: t, run: { id: 'run_SYN_one', ended_at: T0, last_seq: 11 } });
    assert.deepEqual([(await store.getVersion('iti_SYN_one', 1))?.n, (await store.getTrace('trc_E01_example'))?.run_id, (await store.getRun('run_SYN_one'))?.last_seq, (await store.getItinerary('pln_SYN_one'))?.current_version_n], [1, 'run_SYN_one', 11, 1]);
    await assert.rejects(store.commitCompose({ version: version({ id: 'ver_SYN_b' }), trace: { ...t, id: 'trc_SYN_b' }, run: { id: 'run_SYN_one', ended_at: T0, last_seq: 11 } }), /a run ends once/);
  });

  test('claimIdempotencyKey stores a JSON response once', async () => {
    const store = createMemoryStore();
    const rec = { scope_hash: 'dh_SYN', route: 'POST /x', key: 'k', request_hash: 'h', response_status: 202, response_ref: { run_id: 'run_SYN_one' }, run_id: null, created_at: T0, expires_at: '2027-07-02T04:30:05Z' };
    assert.deepEqual(await store.claimIdempotencyKey(rec), { created: true });
    const second = await store.claimIdempotencyKey({ ...rec, request_hash: 'other' });
    assert.equal(second.created === false && second.existing.request_hash, 'h');
  });
});

describe('in-memory PlanStore: WP-16 part 2 tables (plan_messages, runs of P5 and P7, versions with keys)', () => {
  const key = (k: string, run: string | null) => ({ scope_hash: 'dh_SYN', route: 'POST /api/v1/plans/pln_SYN_one/messages', key: k, request_hash: 'sha256:r', response_status: 200, response_ref: null, run_id: run, created_at: T0, expires_at: '2027-07-02T04:30:05Z' });
  const chatRun = (id: string, state: 'RUNNING' | 'DONE' = 'RUNNING') => ({ id, plan_session_id: 'pln_SYN_one', kind: 'CHAT' as const, state, started_at: T0, ended_at: state === 'DONE' ? T0 : null, last_seq: state === 'DONE' ? 3 : 0, result: state === 'DONE' ? 'NO_CHANGE' : null, terminal: null });
  const row = (over: Partial<PlanMessageRecord>): PlanMessageRecord => ({ id: 'pmsg_SYN_1', plan_session_id: 'pln_SYN_one', run_id: null, turn_n: 1, role: 'USER', text_redacted: 'hi [contact]', redaction_counts: { contact: 1 }, screen_result: null, text: null, text_shown: null, notice_code: null, notice_template_id: null, model_called: false, based_on_version_n: 1, created_at: T0, ...over });

  async function ready() {
    const store = createMemoryStore();
    await store.beginCompose(begin());
    await store.finishRun('run_SYN_one', { state: 'DONE', ended_at: T0, last_seq: 1, result: 'VERSION_CREATED' });
    return store;
  }

  test('beginRun: one RUNNING run per session (busy), the key replays, chat turns count; recordScreenedTurn is never refused by a running run', async () => {
    const store = await ready();
    assert.deepEqual(await store.beginRun({ run: chatRun('run_SYN_c1'), idempotency: key('01JFZ8Q4W5T7RS9ABCDEF00001', 'run_SYN_c1'), chatTurn: true }), { created: true, turn_n: 1 });
    const busy = await store.beginRun({ run: chatRun('run_SYN_c2'), idempotency: key('01JFZ8Q4W5T7RS9ABCDEF00002', 'run_SYN_c2'), chatTurn: true });
    assert.deepEqual([busy.created, 'busy' in busy && busy.busy.id], [false, 'run_SYN_c1']);
    const replay = await store.beginRun({ run: chatRun('run_SYN_c3'), idempotency: key('01JFZ8Q4W5T7RS9ABCDEF00001', 'run_SYN_c3'), chatTurn: true });
    assert.deepEqual([replay.created, 'existing' in replay && replay.existing.run_id], [false, 'run_SYN_c1']);
    const { turn_n: _t, ...user } = row({ run_id: 'run_SYN_e1', screen_result: 'EMERGENCY' });
    const filed = await store.recordScreenedTurn({ run: chatRun('run_SYN_e1', 'DONE'), idempotency: key('01JFZ8Q4W5T7RS9ABCDEF00004', 'run_SYN_e1'), messages: [user] });
    assert.deepEqual(filed, { created: true, turn_n: 2 }, 'filed while run_SYN_c1 runs, under the next turn number');
    assert.equal((await store.getSession('pln_SYN_one'))?.chat_turns, 2);
    assert.equal((await store.activeRun('pln_SYN_one'))?.id, 'run_SYN_c1');
  });

  test('plan_messages: append-only rows with their role columns; a USER row is written with model_called false; pages by turn', async () => {
    const store = await ready();
    await store.appendMessages([row({}), row({ id: 'pmsg_SYN_2', role: 'ASSISTANT', text_redacted: null, redaction_counts: null, text: 'Is {{provider:stay_ccu_T01}} fine?', text_shown: 'Is Test Stay T01 (synthetic) fine?', model_called: true })]);
    await assert.rejects(store.appendMessages([row({ id: 'pmsg_SYN_3', model_called: true })]), StoreConstraintError);
    await assert.rejects(store.appendMessages([row({ id: 'pmsg_SYN_4', role: 'NOTICE', text_redacted: null, notice_code: 'EMERGENCY', notice_template_id: 'ntc_emergency.v2', text_shown: null })]), StoreConstraintError, 'a NOTICE row keeps the text as shown');
    await assert.rejects(store.appendMessages([row({})]), StoreConstraintError, 'pkey');
    await store.appendMessages([row({ id: 'pmsg_SYN_5', turn_n: 2 })]);
    assert.deepEqual((await store.listMessages('pln_SYN_one', { afterTurn: 1, limit: 10 })).map((m) => m.id), ['pmsg_SYN_5']);
    const out = await store.listMessages('pln_SYN_one', { afterTurn: null, limit: 10 });
    (out[0] as PlanMessageRecord).text_redacted = 'changed';
    assert.equal((await store.listMessages('pln_SYN_one', { afterTurn: null, limit: 1 }))[0]?.text_redacted, 'hi [contact]');
  });

  test('commitVersion writes the version and its key at once; a stale parent or a used key writes nothing; finishRunWithTrace ends a run once', async () => {
    const store2 = createMemoryStore();
    await store2.beginCompose(begin());
    await store2.commitCompose({ version: version({ ai_trace_id: 'trc_SYN_one' }), trace: trace(), run: { id: 'run_SYN_one', ended_at: T0, last_seq: 1 } });
    const v2 = version({ id: 'ver_SYN_2', n: 2, parent_n: 1, created_by: 'USER', ai_trace_id: null, diff: { schema_version: 'PlanDiff.v1', from_version: 1, to_version: 2, cause: { action: 'SET_LOCK' }, undoable: true, changes: [], totals: [] }, plan: { ...clone(planE01), version: 2, parent_version: 1, created_by: 'USER' } });
    const jsonKey = { ...key('01JFZ8Q4W5T7RS9ABCDEF00010', null), route: 'PUT /lock' };
    assert.deepEqual(await store2.commitVersion({ version: v2, idempotency: jsonKey }), { created: true });
    assert.equal((await store2.getItinerary('pln_SYN_one'))?.current_version_n, 2);
    assert.deepEqual(await store2.commitVersion({ version: { ...v2, id: 'ver_SYN_x' }, idempotency: { ...jsonKey, key: '01JFZ8Q4W5T7RS9ABCDEF00011' } }), { created: false, current_version: 2 });
    assert.equal((await store2.commitVersion({ version: { ...v2, id: 'ver_SYN_y', n: 3, parent_n: 2, plan: { ...v2.plan, version: 3, parent_version: 2 } }, idempotency: jsonKey })).created, false, 'the key exists: nothing written');
    assert.equal((await store2.getItinerary('pln_SYN_one'))?.current_version_n, 2);
    await store2.beginRun({ run: chatRun('run_SYN_c9'), idempotency: key('01JFZ8Q4W5T7RS9ABCDEF00012', 'run_SYN_c9'), chatTurn: false });
    await store2.finishRunWithTrace('run_SYN_c9', { state: 'DONE', ended_at: T0, last_seq: 3, result: 'NO_CHANGE', terminal: { result: 'NO_CHANGE' } }, trace({ id: 'trc_SYN_c9', stage: 'CHAT', run_id: 'run_SYN_c9', attempts: 1 }));
    assert.deepEqual([(await store2.getRun('run_SYN_c9'))?.terminal, (await store2.getTrace('trc_SYN_c9'))?.stage], [{ result: 'NO_CHANGE' }, 'CHAT']);
    await assert.rejects(store2.finishRunWithTrace('run_SYN_c9', { state: 'DONE', ended_at: T0, last_seq: 3, result: 'NO_CHANGE', terminal: null }, null), StoreConstraintError);
  });

  test('review V-2 (T-058, T-061): a run that is no longer RUNNING takes no chat row and no version, in the same step; its trace insert stays allowed', { timeout: 10_000 }, async () => {
    const v2 = (id: string) => version({ id, n: 2, parent_n: 1, created_by: 'USER', ai_trace_id: null, diff: { schema_version: 'PlanDiff.v1', from_version: 1, to_version: 2, cause: { action: 'SET_LOCK' }, undoable: true, changes: [], totals: [] }, plan: { ...clone(planE01), version: 2, parent_version: 1, created_by: 'USER' } });
    for (const state of ['DONE', 'CANCELLED', 'FAILED'] as const) {
      const store = createMemoryStore();
      await store.beginCompose(begin());
      await store.commitCompose({ version: version({ ai_trace_id: 'trc_SYN_one' }), trace: trace(), run: { id: 'run_SYN_one', ended_at: T0, last_seq: 1 } });
      await store.beginRun({ run: chatRun('run_SYN_v2'), idempotency: key('01JFZ8Q4W5T7RS9ABCDEF00020', 'run_SYN_v2'), chatTurn: true });
      await store.appendMessages([row({ id: 'pmsg_SYN_v2a', run_id: 'run_SYN_v2' })]); // RUNNING: accepted
      await store.finishRun('run_SYN_v2', { state, ended_at: T0, last_seq: 2, result: state === 'DONE' ? 'NO_CHANGE' : state === 'CANCELLED' ? 'CANCELLED' : 'INTERNAL_ERROR' });
      await assert.rejects(store.appendMessages([row({ id: 'pmsg_SYN_v2b', run_id: 'run_SYN_v2', role: 'ASSISTANT', text_redacted: null, redaction_counts: null, text: 'x', text_shown: 'x', model_called: true })]), StoreConstraintError, `${state}: no row`);
      await assert.rejects(store.appendRunVersion({ version: v2('ver_SYN_v2'), trace: null, run_id: 'run_SYN_v2' }), StoreConstraintError, `${state}: no version`);
      assert.deepEqual([(await store.listMessages('pln_SYN_one', { afterTurn: null, limit: 9 })).map((m) => m.id), (await store.getItinerary('pln_SYN_one'))?.current_version_n], [['pmsg_SYN_v2a'], 1], state);
      await store.insertTrace(trace({ id: 'trc_SYN_v2', stage: 'CHAT', run_id: 'run_SYN_v2', attempts: 1 }));
      assert.equal((await store.getTrace('trc_SYN_v2'))?.run_id, 'run_SYN_v2', `${state}: the paid call's trace is still written`);
    }
    // A RUNNING run's version is accepted (the P7 path).
    const store = createMemoryStore();
    await store.beginCompose(begin());
    await store.commitCompose({ version: version({ ai_trace_id: 'trc_SYN_one' }), trace: trace(), run: { id: 'run_SYN_one', ended_at: T0, last_seq: 1 } });
    await store.beginRun({ run: { ...chatRun('run_SYN_r7'), kind: 'REGENERATE' as const }, idempotency: key('01JFZ8Q4W5T7RS9ABCDEF00021', 'run_SYN_r7'), chatTurn: false });
    assert.deepEqual(await store.appendRunVersion({ version: v2('ver_SYN_r7'), trace: null, run_id: 'run_SYN_r7' }), { created: true });
  });
});
