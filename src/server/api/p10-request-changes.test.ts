// WP-16 part 2 (T-042c): P10 `POST /api/v1/plans/{plan_id}/request-changes` (API v1.2 §4 P10, §2.8 REQUEST_CHANGE and
// COMPOSE orders, §2.10 kill switch, §2.11 labels; contracts v1.5.1 §7.2, §7.3 PC-7). Every event is checked against
// PlanEvent.v1 and the stream rules, every view against PlanView.v1, every stored diff against PlanDiff.v1.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { PlanComposition } from '../../core/contracts/types/plan-composition.ts';
import type { PlanRequest } from '../../core/contracts/types/plan-request.ts';
import { generateOptionSets } from '../../core/generator/generate.ts';
import type { LockedOption } from '../../core/generator/pins.ts';
import type { RemovedServices } from '../../core/generator/removed.ts';
import { clone } from '../../core/test-support/contracts.ts';
import { endTurn } from '../../llm/test-support/recordings.ts';
import type { Recording } from '../../llm/replay.ts';
import { referenceComposition } from '../planner/test-support/harness.ts';
import { changedPaths, lockedOptions, mergePatch, recompute, removedServices } from './request-changes.ts';
import type { HandlerContext } from './context.ts';
import { apiChecker, streamProblems } from './test-support/api-contracts.ts';
import { configWith } from './test-support/config.ts';
import { apiHarness, compE01, cookieOf, csE01, E01_IDS, gate, ORIGIN, requestE01, type HarnessOptions } from './test-support/harness.ts';
import { readEvents } from './test-support/sse.ts';
import type { PlanEvent, PlanView } from './types.ts';

const PLAN = 'pln_E01_example';
const ITI = 'iti_E01_example';

/** The reference composition for a request's option sets (what a recompose's recorded model answer holds). */
function composeFor(request: PlanRequest, locked: LockedOption[] = [], removed: RemovedServices[] = []): PlanComposition {
  const os = generateOptionSets({ request, candidateSet: clone(csE01), optionSetsId: 'os_probe', priceVariant: 'A', config: configWith().pipeline.planner, locked, removed }).optionSets;
  return referenceComposition(os);
}
const merged = (changes: Record<string, unknown>) => mergePatch(clone(requestE01), changes) as PlanRequest;

async function planned(extra: Recording[] = [], o: HarnessOptions = {}) {
  const h = apiHarness({ ...o, recordings: [{ route: 'compose', response: endTurn(compE01) }, ...extra], ids: E01_IDS });
  const res = await h.create();
  const cookie = cookieOf(res);
  await readEvents(res.body);
  const change = (body: unknown, headers: Record<string, string> = {}) => h.post(`/api/v1/plans/${PLAN}/request-changes`, body, { cookie, ...headers });
  const lock = (item: string, base: number) => h.api.handle(new Request(`${ORIGIN}/api/v1/plans/${PLAN}/items/${item}/lock`, { method: 'PUT', headers: { 'content-type': 'application/json', origin: ORIGIN, 'idempotency-key': h.newKey(), cookie }, body: JSON.stringify({ base_version: base, locked: true }) }));
  return { h, cookie, change, lock };
}

async function events(res: Response): Promise<PlanEvent[]> {
  assert.equal(res.status, 200, res.status === 200 ? '' : await res.clone().text());
  const list = await readEvents(res.body);
  for (const e of list) assert.deepEqual(apiChecker.check('PlanEvent.v1.json', e), [], `${e.type} at seq ${e.seq}`);
  assert.deepEqual(streamProblems(list), []);
  return list;
}
const kinds = (list: PlanEvent[]) => list.map((e) => (e.type === 'notice' ? `notice:${(e.data as { code: string }).code}` : e.type));
const doneOf = (list: PlanEvent[]) => list.at(-1)?.data as { result: string; version: number; parent_version: number | null; outcome: string; model_called: boolean; no_change_reason: string | null };
async function errorOf(res: Response): Promise<[number, string, Record<string, unknown>]> {
  const body = (await res.json()) as { error: Record<string, unknown> };
  return [res.status, String(body.error['code']), body.error];
}
async function version(h: { store: { getVersion(i: string, n: number): Promise<unknown> } }, n: number) {
  const v = (await h.store.getVersion(ITI, n)) as NonNullable<Awaited<ReturnType<ReturnType<typeof apiHarness>['store']['getVersion']>>>;
  assert.notEqual(v, null, `version ${n}`);
  if (v.diff !== null) assert.deepEqual(apiChecker.check('PlanDiff.v1.json', v.diff), [], `version ${n}'s diff`);
  return v;
}

describe('P10 helpers', () => {
  test('mergePatch is RFC 7396 (null removes, objects merge, arrays replace); changedPaths lists dotted leaf paths', () => {
    assert.deepEqual(mergePatch({ a: 1, b: { c: 2, d: 3 }, e: [1] }, { b: { c: null, x: 4 }, e: [2], f: 'y' }), { a: 1, b: { d: 3, x: 4 }, e: [2], f: 'y' });
    assert.deepEqual(changedPaths({ a: 1, t: { from: 'x', to: 'y' }, l: ['bn'] }, { a: 1, t: { from: 'x', to: 'z' }, l: ['en'], b: { max: 1 } }), ['b', 'l', 't.to']);
  });
});

describe('P10 recompute (no model): REQUEST_CHANGE events, a user version', () => {
  test('two attendants: progress → plan_changed → option ×3 → warning* → done; costs follow, labels kept, no model call, no daily plan', async () => {
    const { h, cookie, change } = await planned();
    const calls = h.transport.calls.length;
    const list = await events(await change({ base_version: 1, changes: { travellers: { attendants: 2 } } }));
    assert.equal(list[0]?.run_kind, 'REQUEST_CHANGE');
    assert.deepEqual(kinds(list).filter((k) => k !== 'warning'), ['progress', 'progress', 'plan_changed', 'option', 'option', 'option', 'done']);
    assert.deepEqual(list.filter((e) => e.type === 'progress').map((e) => (e.data as { label_key: string }).label_key), ['visa_timing', 'composing']);
    assert.deepEqual([doneOf(list).result, doneOf(list).version, doneOf(list).parent_version, doneOf(list).model_called], ['VERSION_CREATED', 2, 1, false]);
    assert.equal(h.transport.calls.length, calls, 'no model call');
    const v1 = await version(h, 1);
    const v2 = await version(h, 2);
    assert.deepEqual([v2.created_by, v2.plan.created_by, v2.diff?.rule_context, v2.ai_trace_id, v2.plan.validation.attempts], ['USER', 'USER', 'USER_EDIT', null, 0]);
    assert.deepEqual(v2.diff?.cause, { action: 'REQUEST_CHANGE', via: 'UI', fields: ['travellers.attendants'] });
    assert.equal(v2.plan.inputs_snapshot.travellers.attendants, 2, 'the new answers are the version\'s');
    assert.deepEqual(v2.plan.options.map((o) => o.label_code), v1.plan.options.map((o) => o.label_code), 'labels kept: V16 holds');
    const stay = (v: typeof v1) => v.working_set?.optionSets.option_sets[0]?.items.find((i) => i.item_key === 'stay_pre')?.quantities.rooms;
    assert.deepEqual([stay(v1), stay(v2)], [1, 2], '3 travellers need 2 rooms');
    assert.ok((v2.plan.options[0]?.totals.excl_hospital.low_minor ?? 0) > (v1.plan.options[0]?.totals.excl_hospital.low_minor ?? 0));
    assert.deepEqual(v2.diff?.changes.filter((c) => c.item_id === 'it_A_stay_pre').map((c) => c.field), ['cost']);
    assert.deepEqual(v2.working_set?.composition.options.map((o) => o.selections.map((s) => s.candidate_id)), v1.working_set?.composition.options.map((o) => o.selections.map((s) => s.candidate_id)), 'picks kept');
    const view = (await (await h.get(`/api/v1/plans/${PLAN}`, { cookie })).json()) as PlanView;
    assert.deepEqual(apiChecker.check('PlanView.v1.json', view), []);
    assert.deepEqual([view.plan?.version, view.plan_session.undo], [2, { available: true, restores_version: 1 }]);
    assert.equal((await h.create()).status, 200, 'a recompute uses none of the day\'s plans (2 of 3 left)');
  });

  test('a budget: reason codes drop only, `budget` leaves the missing information, BUDGET_NOT_GIVEN leaves the assumptions', async () => {
    const { h, change } = await planned();
    await events(await change({ base_version: 1, changes: { budget: { max: 9000, currency: 'USD' } } }));
    const v1 = await version(h, 1);
    const v2 = await version(h, 2);
    assert.deepEqual([v1.plan.missing_info.map((m) => m.field), v2.plan.missing_info.map((m) => m.field)], [['budget'], []]);
    assert.equal(v2.plan.assumptions.some((a) => a.code === 'BUDGET_NOT_GIVEN'), false);
    for (const [i, o] of v2.plan.options.entries()) {
      for (const it of o.items) {
        const was = v1.plan.options[i]?.items.find((x) => x.item_id === it.item_id);
        assert.ok(it.explain.reason_codes.every((r) => was?.explain.reason_codes.includes(r)), `${it.item_id}: no code added without the model`);
      }
    }
  });

  test('a locked item stays locked and pinned through a recompute (PC-7); undo returns the old answers', async () => {
    const { h, change, lock, cookie } = await planned();
    assert.equal((await lock('it_A_stay_recovery', 1)).status, 200);
    await events(await change({ base_version: 2, changes: { travellers: { attendants: 2 } } }));
    const v3 = await version(h, 3);
    const it = v3.plan.options[0]?.items.find((x) => x.item_id === 'it_A_stay_recovery');
    assert.deepEqual([it?.locked, it?.provider_ref], [true, 'stay_ccu_T01']);
    assert.equal(v3.working_set?.optionSets.option_sets[0]?.items.find((x) => x.item_key === 'stay_recovery')?.fixed_by, 'LOCKED_BY_USER');
    const undone = await h.post(`/api/v1/plans/${PLAN}/undo`, { base_version: 3 }, { cookie });
    const view = (await undone.json()) as PlanView;
    assert.deepEqual(apiChecker.check('PlanView.v1.json', view), []);
    assert.deepEqual([view.plan?.version, view.plan?.inputs_snapshot.travellers.attendants], [4, 1]);
  });

  test('the kill switch doesn\'t stop a recompute (no model); the flag is not read', async () => {
    const { h, change } = await planned();
    h.flags.setKillSwitch(true);
    const list = await events(await change({ base_version: 1, changes: { travellers: { patient_age_band: '40-59' } } }));
    assert.deepEqual([doneOf(list).result, doneOf(list).model_called, list[0]?.run_kind], ['VERSION_CREATED', false, 'REQUEST_CHANGE']);
  });
});

describe('P10 recompose: COMPOSE events, an AI version', () => {
  test('new languages recompose: progress → option ×3 → warning* → done; created_by AI, cause RECOMPOSE, its trace, one daily plan', async () => {
    const next = merged({ travellers: { languages: ['en'] } });
    const { h, change, cookie } = await planned([{ route: 'compose', response: endTurn(composeFor(next)) }], { config: configWith({ anon_plans_per_device_per_day: 2 }) });
    const list = await events(await change({ base_version: 1, changes: { travellers: { languages: ['en'] } } }));
    assert.equal(list[0]?.run_kind, 'COMPOSE');
    assert.deepEqual(kinds(list).filter((k) => k !== 'warning' && k !== 'progress'), ['option', 'option', 'option', 'done']);
    assert.deepEqual([doneOf(list).result, doneOf(list).version, doneOf(list).parent_version, doneOf(list).outcome, doneOf(list).model_called], ['VERSION_CREATED', 2, 1, 'PLAN', true]);
    const v2 = await version(h, 2);
    assert.deepEqual([v2.created_by, v2.diff?.rule_context, v2.diff?.cause], ['AI', 'AI_DRAFT', { action: 'RECOMPOSE', via: 'UI', fields: ['travellers.languages'] }]);
    assert.deepEqual([v2.plan.inputs_snapshot.travellers.languages, v2.plan.version, v2.plan.parent_version], [['en'], 2, 1]);
    const trace = (await h.store.listTraces(PLAN)).find((t) => t.id === v2.ai_trace_id);
    assert.deepEqual([trace?.stage, trace?.run_id, trace?.attempts], ['COMPOSE', list[0]?.run_id, 1]);
    const versions = (await (await h.get(`/api/v1/plans/${PLAN}/versions`, { cookie })).json()) as { versions: { version: number; cause_action: string | null; created_by: string }[] };
    assert.deepEqual(apiChecker.check('PlanVersionList.v1.json', versions), []);
    assert.deepEqual(versions.versions.map((v) => [v.version, v.cause_action, v.created_by]), [[2, 'RECOMPOSE', 'AI'], [1, null, 'AI']]);
    const refused = await errorOf(await change({ base_version: 2, changes: { travellers: { languages: ['bn'] } } }));
    assert.deepEqual([refused[0], refused[1], refused[2]['limit']], [429, 'RATE_LIMITED', 'DAILY_PLANS'], 'the recompose used the day\'s second plan');
  });

  test('a lock is kept through a recompose (PC-7): pinned, still locked, named in the trace', async () => {
    const changes = { travellers: { languages: ['en'] } };
    const locked: LockedOption[] = [{ hospital_id: 'hosp_ccu_T01', items: [{ item_key: 'stay_recovery', provider_ref: 'stay_ccu_T01', dates: { start: '2027-07-21', start_latest: '2027-07-23', end: '2027-08-01', end_latest: '2027-08-07', date_confidence: 'WINDOW' } }], warns: [] }];
    const { h, change, lock } = await planned([{ route: 'compose', response: endTurn(composeFor(merged(changes), locked)) }]);
    assert.equal((await lock('it_A_stay_recovery', 1)).status, 200);
    assert.deepEqual(lockedOptions((await version(h, 2)).plan), locked, 'what P10 hands the generator');
    const list = await events(await change({ base_version: 2, changes }));
    assert.equal(doneOf(list).outcome, 'PLAN');
    const v3 = await version(h, 3);
    const it = v3.plan.options[0]?.items.find((x) => x.item_id === 'it_A_stay_recovery');
    assert.deepEqual([it?.locked, it?.provider_ref, v3.created_by], [true, 'stay_ccu_T01', 'AI']);
    assert.deepEqual(v3.working_set?.optionSets.option_sets[0]?.slots.find((s) => s.slot === 'STAY_RECOVERY')?.candidates.map((c) => c.candidate_id), ['stay_ccu_T01']);
    const trace = (await h.store.listTraces(PLAN)).find((t) => t.id === v3.ai_trace_id);
    assert.deepEqual([(trace?.flags as { locks_kept: string[] }).locks_kept, (trace?.flags as { locks_dropped: unknown[] }).locks_dropped], [['it_A_stay_recovery'], []]);
  });

  test('a lock the recompose can\'t keep is 409 EDIT_BLOCKED before the stream, with blocked_by; nothing stored, no plan counted, no model call', async () => {
    // The recovery stay is locked on its dates; a later window moves the hospital's discharge past them (D2 under
    // AI_DRAFT). Every option ties on the new first appointment, so the recompute can't keep EARLIEST and recomposes.
    const { h, change, lock } = await planned();
    await lock('it_A_stay_recovery', 1);
    const calls = h.transport.calls.length;
    const [status, code, body] = await errorOf(await change({ base_version: 2, changes: { timing: { from: '2027-07-31', to: '2027-09-30' } } }));
    assert.deepEqual([status, code], [409, 'EDIT_BLOCKED']);
    assert.ok((body['blocked_by'] as { rule_ref: string; option_id: string }[]).some((b) => b.rule_ref === 'D2' && b.option_id === 'opt_A'));
    assert.equal(JSON.stringify(body).includes('2027-'), false, 'no value echoed');
    assert.deepEqual([(await h.store.getItinerary(PLAN))?.current_version_n, h.transport.calls.length, (await h.store.activeRun(PLAN))], [2, calls, null]);
    assert.equal((await h.create()).status, 200, 'no daily plan used');
  });

  test('kill switch on a recompose: the coordinator hand-off version with the new answers (PLAN KILL_SWITCH), no model call; Undo returns to the plan', async () => {
    const { h, change, cookie } = await planned();
    h.flags.setKillSwitch(true);
    const list = await events(await change({ base_version: 1, changes: { travellers: { languages: ['en'] } } }));
    assert.deepEqual(kinds(list).filter((k) => k !== 'progress'), ['notice:KILL_SWITCH', 'done']);
    assert.deepEqual([doneOf(list).outcome, doneOf(list).model_called, (list.find((e) => e.type === 'notice')?.data as { scope: string }).scope], ['COORDINATOR_FALLBACK', false, 'PLAN']);
    const v2 = await version(h, 2);
    assert.deepEqual([v2.plan.inputs_snapshot.travellers.languages, v2.review_state, v2.diff?.cause.action], [['en'], 'PENDING_COORDINATOR', 'RECOMPOSE']);
    const view = (await (await h.get(`/api/v1/plans/${PLAN}`, { cookie })).json()) as PlanView;
    assert.deepEqual(apiChecker.check('PlanView.v1.json', view), []);
    assert.deepEqual([view.plan_session.read_only, view.plan_session.read_only_reason, view.plan_session.undo], [true, 'NOT_EDITABLE_OUTCOME', { available: true, restores_version: 1 }]);
    h.flags.setKillSwitch(false);
    const undone = (await (await h.post(`/api/v1/plans/${PLAN}/undo`, { base_version: 2 }, { cookie })).json()) as PlanView;
    assert.deepEqual(apiChecker.check('PlanView.v1.json', undone), []);
    assert.deepEqual([undone.plan?.version, undone.plan?.outcome, undone.plan?.options.length, undone.plan?.inputs_snapshot.travellers.languages], [3, 'PLAN', 3, ['bn']]);
  });

  test('a screen on the new answers (a stretcher) gives a NOTICE_ONLY version: no model call, no plan counted, Undo available', async () => {
    const { h, change, cookie } = await planned([], { config: configWith({ anon_plans_per_device_per_day: 1 }) });
    const list = await events(await change({ base_version: 1, changes: { travellers: { mobility: ['STRETCHER_NEEDED'] } } }));
    assert.deepEqual(kinds(list), ['notice:STRETCHER_NEEDED', 'done']);
    assert.deepEqual([doneOf(list).outcome, doneOf(list).model_called, doneOf(list).version], ['NOTICE_ONLY', false, 2]);
    const view = (await (await h.get(`/api/v1/plans/${PLAN}`, { cookie })).json()) as PlanView;
    assert.deepEqual(view.plan_session.undo, { available: true, restores_version: 1 });
  });

  test('"Start again": a session whose P1 was cancelled before version 1 takes base_version null and gets version 1', async () => {
    const held = gate();
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }, { route: 'compose', response: endTurn(composeFor(merged({ budget: { max: 9000, currency: 'USD' } }))) }], llm: (inner) => ({ ...inner, compose: async (r) => { await held.wait; return inner.compose(r); } }) });
    const res = await h.create();
    const cookie = cookieOf(res);
    const runId = res.headers.get('mj-run-id') as string;
    await h.post(`/api/v1/plans/pln_SYN_1/runs/${runId}/cancel`, {}, { cookie });
    held.open();
    await readEvents(res.body);
    await h.api.idle();
    const conflict = await errorOf(await h.post('/api/v1/plans/pln_SYN_1/request-changes', { base_version: 1, changes: { budget: { max: 9000, currency: 'USD' } } }, { cookie }));
    assert.deepEqual([conflict[0], conflict[1], conflict[2]['current_version']], [409, 'VERSION_CONFLICT', undefined]);
    const list = await events(await h.post('/api/v1/plans/pln_SYN_1/request-changes', { base_version: null, changes: { budget: { max: 9000, currency: 'USD' } } }, { cookie }));
    assert.deepEqual([doneOf(list).version, doneOf(list).parent_version, doneOf(list).outcome], [1, null, 'PLAN']);
  });
});

describe('P10 errors and replays', () => {
  test('body: 400 VALIDATION_FAILED with paths only; 422 FIELD_NOT_CHANGEABLE; a patch that changes nothing; a window ending before it starts', async () => {
    const { change } = await planned();
    const cases: [unknown, string, string][] = [
      [{ changes: {} }, '/base_version', 'REQUIRED'],
      [{ base_version: '1', changes: {} }, '/base_version', 'TYPE'],
      [{ base_version: 0, changes: {} }, '/base_version', 'RANGE'],
      [{ base_version: 1 }, '/changes', 'REQUIRED'],
      [{ base_version: 1, changes: [] }, '/changes', 'TYPE'],
      [{ base_version: 1, changes: {}, 'call me +8801700000000': 1 }, '', 'UNKNOWN_FIELD'] /* K-4: never the name */,
      [{ base_version: 1, changes: { timing: { mode: 'SOON' } } }, '/changes/timing/mode', 'ENUM'],
      [{ base_version: 1, changes: { timing: { from: '2027-09-30', to: '2027-07-31' } } }, '/changes/timing/to', 'RANGE'],
      [{ base_version: 1, changes: { budget: null } }, '/changes', 'CONSTRAINT'],
      [{ base_version: 1, changes: { travellers: { attendants: 1 } } }, '/changes', 'CONSTRAINT'],
    ];
    for (const [body, path, reason] of cases) {
      const [status, code, err] = await errorOf(await change(body));
      assert.deepEqual([status, code], [400, 'VALIDATION_FAILED'], JSON.stringify(body));
      assert.ok((err['fields'] as { path: string; reason: string }[]).some((f) => f.path === path && f.reason === reason), `${JSON.stringify(body)} → ${JSON.stringify(err['fields'])}`);
    }
    const fixed = await errorOf(await change({ base_version: 1, changes: { language: 'bn' } }));
    assert.deepEqual([fixed[0], fixed[1], fixed[2]['reason'], fixed[2]['fields']], [422, 'EDIT_NOT_ALLOWED', 'FIELD_NOT_CHANGEABLE', [{ path: '/changes/language', reason: 'CONSTRAINT' }]]);
  });

  test('access, version, run and key: 404, 409 VERSION_CONFLICT, 409 RUN_IN_PROGRESS, 403, 415, 400 key, 422 key reuse', async () => {
    const held = gate();
    const { h, change, cookie } = await planned([{ route: 'regenerate', response: endTurn({ option_set_id: 'opt_A', slot: 'STAY_RECOVERY', candidate_id: 'stay_ccu_T03', reason_codes: [], explanation: 'A stay.' }) }], { llm: (inner) => ({ ...inner, regenerate: async (r) => { await held.wait; return inner.regenerate(r); } }) });
    const body = { base_version: 1, changes: { travellers: { attendants: 2 } } };
    assert.deepEqual((await errorOf(await h.post(`/api/v1/plans/${PLAN}/request-changes`, body))).slice(0, 2), [404, 'PLAN_NOT_FOUND']);
    assert.deepEqual((await errorOf(await change({ ...body, base_version: 3 }))).slice(0, 2), [409, 'VERSION_CONFLICT']);
    assert.deepEqual((await errorOf(await change(body, { origin: 'https://evil.invalid' }))).slice(0, 2), [403, 'ORIGIN_NOT_ALLOWED']);
    assert.deepEqual((await errorOf(await change(body, { 'content-type': 'text/plain' }))).slice(0, 2), [415, 'UNSUPPORTED_MEDIA_TYPE']);
    assert.deepEqual((await errorOf(await change(body, { 'idempotency-key': 'abc' }))).slice(0, 2), [400, 'IDEMPOTENCY_KEY_REQUIRED']);
    const regen = await h.post(`/api/v1/plans/${PLAN}/items/it_A_stay_recovery/regenerate`, { base_version: 1, change_type: 'CHEAPER', constraints: [] }, { cookie });
    const [status, code, err] = await errorOf(await change(body));
    assert.deepEqual([status, code, err['run_id']], [409, 'RUN_IN_PROGRESS', regen.headers.get('mj-run-id')]);
    held.open();
    await readEvents(regen.body);
    const base = (await h.store.getItinerary(PLAN))?.current_version_n as number;
    const key = h.newKey();
    await events(await change({ base_version: base, changes: { travellers: { attendants: 2 } } }, { 'idempotency-key': key }));
    assert.deepEqual((await errorOf(await change({ base_version: base, changes: { travellers: { attendants: 3 } } }, { 'idempotency-key': key }))).slice(0, 2), [422, 'IDEMPOTENCY_KEY_REUSED']);
  });

  test('the same key and body replay: live, the same events; after the buffer is gone, the stored done', async () => {
    const { h, change } = await planned();
    const key = h.newKey();
    const body = { base_version: 1, changes: { travellers: { attendants: 2 } } };
    const first = await events(await change(body, { 'idempotency-key': key }));
    const again = await events(await change(body, { 'idempotency-key': key }));
    assert.deepEqual(again, first);
    h.advance(601_000);
    h.timers.fire();
    // The rebuilt terminal event keeps the original seq (API §2.5, as P1 and P7), so only the schema is checked here.
    const res = await change(body, { 'idempotency-key': key });
    const rebuilt = await readEvents(res.body);
    for (const e of rebuilt) assert.deepEqual(apiChecker.check('PlanEvent.v1.json', e), []);
    assert.deepEqual([rebuilt.length, rebuilt[0]?.type, rebuilt[0]?.seq, rebuilt[0]?.data], [1, 'done', first.at(-1)?.seq, first.at(-1)?.data]);
    assert.equal((await h.store.getItinerary(PLAN))?.current_version_n, 2, 'one version');
  });
});

describe('review X-6 (T-045; contracts v1.5.2 §7.4): ADD_ITEM restores from the latest generator run', () => {
  test('remove the transfer, recompute a later window (dates move), add it back: it ends with the recomputed return, as a plan that kept it does', async () => {
    const { h, change, cookie } = await planned();
    const edit = (base: number, e: Record<string, unknown>) => h.post(`/api/v1/plans/${PLAN}/edits`, { base_version: base, edit: e }, { cookie });
    assert.equal((await edit(1, { kind: 'REMOVE_ITEM', item_id: 'it_A_transfer' })).status, 200);
    const list = await events(await change({ base_version: 2, changes: { timing: { from: '2027-07-19' } } }));
    assert.equal(list[0]?.run_kind, 'REQUEST_CHANGE', 'a recompute (no tie: T03 stays later)');
    const added = (await (await edit(3, { kind: 'ADD_ITEM', item_id: 'it_A_transfer', candidate_id: null })).json()) as PlanView;
    assert.deepEqual(apiChecker.check('PlanView.v1.json', added), []);
    const a = added.plan?.options[0];
    const transfer = a?.items.find((i) => i.item_id === 'it_A_transfer');
    const ret = a?.items.find((i) => i.item_key === 'flight_return');
    const out = a?.items.find((i) => i.item_key === 'flight_out');
    assert.deepEqual([transfer?.dates.start, transfer?.dates.end, transfer?.dates.end_latest], [out?.dates.start, ret?.dates.start, ret?.dates.start_latest], 'the pickup meets the flight in and the drop meets the recomputed return');
    // The same plan with the transfer kept: identical transfer dates.
    const kept = await planned();
    await events(await kept.change({ base_version: 1, changes: { timing: { from: '2027-07-19' } } }));
    const keptTransfer = (await version(kept.h, 2)).plan.options[0]?.items.find((i) => i.item_id === 'it_A_transfer');
    assert.deepEqual(transfer?.dates, keptTransfer?.dates);
  });
});

describe('review N-6 (T-045): a lock that follows its hospital to another option keeps its USER mark', () => {
  test('option B\'s flight moved and locked; a new priority puts that hospital first (option A): the pinned flight is locked and edited_by USER', async () => {
    const changes = { preferences: { priority: 'EARLIEST' } };
    const flight = { start: '2027-07-14', start_latest: '2027-07-14', end: '2027-07-14', end_latest: '2027-07-14', date_confidence: 'WINDOW' as const };
    const locked: LockedOption[] = [{ hospital_id: 'hosp_ccu_T02', items: [{ item_key: 'flight_out', provider_ref: 'agent_T01', dates: flight }], warns: [{ rule_ref: 'D1', code: 'ARRIVAL_TOO_LATE' }, { rule_ref: 'D11', code: 'FLIGHT_LANDS_TOO_LATE' }] }];
    const { h, change, lock, cookie } = await planned([{ route: 'compose', response: endTurn(composeFor(merged(changes), locked)) }]);
    assert.equal((await h.post(`/api/v1/plans/${PLAN}/edits`, { base_version: 1, edit: { kind: 'MOVE_ITEM_DATE', item_id: 'it_B_flight_out', date_field: 'start', offset_days: 1 } }, { cookie })).status, 200);
    assert.equal((await lock('it_B_flight_out', 2)).status, 200);
    assert.deepEqual(lockedOptions((await version(h, 3)).plan), locked, 'what P10 hands the generator');
    const list = await events(await change({ base_version: 3, changes }));
    assert.deepEqual([list[0]?.run_kind, doneOf(list).outcome], ['COMPOSE', 'PLAN']);
    const v4 = await version(h, 4);
    const a = v4.plan.options[0];
    const pinned = a?.items.find((i) => i.item_key === 'flight_out');
    assert.deepEqual([a?.hospital_id, pinned?.item_id, pinned?.dates.start, pinned?.locked, pinned?.edited_by], ['hosp_ccu_T02', 'it_A_flight_out', '2027-07-14', true, 'USER']);
  });
});

describe('review N-7 (T-045): in a recompute, `locked` follows the pin result', () => {
  test('a lock the generator could not keep (its provider no longer retrievable) is shown unlocked and flagged for a coordinator, not locked on an item it replaced', async () => {
    const { h, lock } = await planned();
    await lock('it_A_stay_recovery', 1);
    const v2 = await version(h, 2);
    const gone = lockedOptions(v2.plan).map((o) => ({ ...o, items: o.items.map((i) => ({ ...i, provider_ref: 'stay_ccu_T99' })) }));
    const r = recompute({ current: v2, ws: v2.working_set as NonNullable<typeof v2.working_set>, request: merged({ travellers: { attendants: 2 } }), locked: gone, config: configWith().pipeline, clock: '2027-07-01T05:00:00Z' });
    assert.equal(r.kind, 'VERSION');
    const item = r.kind === 'VERSION' ? r.plan.options[0]?.items.find((i) => i.item_id === 'it_A_stay_recovery') : undefined;
    assert.deepEqual([item?.locked, item?.flags.includes('NEEDS_COORDINATOR')], [false, true]);
    const kept = recompute({ current: v2, ws: v2.working_set as NonNullable<typeof v2.working_set>, request: merged({ travellers: { attendants: 2 } }), locked: lockedOptions(v2.plan), config: configWith().pipeline, clock: '2027-07-01T05:00:00Z' });
    assert.equal(kept.kind === 'VERSION' ? kept.plan.options[0]?.items.find((i) => i.item_id === 'it_A_stay_recovery')?.locked : null, true, 'a kept lock stays locked');
  });
});

describe('review R-7 (T-046, C-48; contracts v1.5.4 §7.3, §7.4): services the patient removed stay removed through a recompose', () => {
  const T01 = 'hosp_ccu_T01';
  const removed: RemovedServices[] = [{ hospital_id: T01, item_keys: ['transfer'] }];
  /** removedServices reads only the store (addOrigin). */
  const storeOnly = (h: ReturnType<typeof apiHarness>) => ({ deps: { store: h.store } }) as unknown as HandlerContext;
  const optionOf = <O extends { hospital_id: string | null }>(plan: { options: O[] } | null | undefined, hospital: string): O | undefined => plan?.options.find((o) => o.hospital_id === hospital);

  test('remove the transfer, recompose new languages: T01\'s option has no transfer, the others keep theirs; ADD_ITEM puts it back with the recompose run\'s dates', async () => {
    const first = { travellers: { languages: ['en'] } };
    const second = { travellers: { languages: ['en', 'hi'] } };
    const { h, change, cookie } = await planned([
      { route: 'compose', response: endTurn(composeFor(merged(first), [], removed)) },
      { route: 'compose', response: endTurn(composeFor(merged(second), [], removed)) },
    ]);
    const edit = (base: number, e: Record<string, unknown>) => h.post(`/api/v1/plans/${PLAN}/edits`, { base_version: base, edit: e }, { cookie });
    assert.equal((await edit(1, { kind: 'REMOVE_ITEM', item_id: 'it_A_transfer' })).status, 200);
    const list = await events(await change({ base_version: 2, changes: first }));
    assert.deepEqual([list[0]?.run_kind, doneOf(list).outcome, doneOf(list).version], ['COMPOSE', 'PLAN', 3]);
    const v3 = await version(h, 3);
    assert.equal(v3.created_by, 'AI');
    const a = optionOf(v3.plan, T01);
    assert.equal(a?.items.some((i) => i.item_key === 'transfer'), false, 'the removed transfer stays removed');
    for (const o of v3.plan.options.filter((x) => x.hospital_id !== T01)) assert.equal(o.items.some((i) => i.item_key === 'transfer'), true, `${o.option_id} keeps its transfer`);
    const ws = v3.working_set;
    assert.equal(ws?.optionSets.option_sets.find((o) => o.hospital_id === T01)?.slots.some((s) => s.slot === 'TRANSFER'), false, 'no slot for the model to fill');
    assert.equal(ws?.generated?.option_sets.find((o) => o.hospital_id === T01)?.items.some((i) => i.item_key === 'transfer'), true, 'the generator form is kept for ADD_ITEM');
    assert.deepEqual(await removedServices(storeOnly(h), ITI, v3), removed, 'a later recompose finds it removed still');

    // A second recompose keeps it out too.
    await events(await change({ base_version: 3, changes: second }));
    const v4 = await version(h, 4);
    assert.equal(optionOf(v4.plan, T01)?.items.some((i) => i.item_key === 'transfer'), false);

    // ADD_ITEM puts it back: the recompose run's transfer, as a plan that kept it has it.
    const id = optionOf(v4.plan, T01)?.option_id as string;
    const itemId = `it_${id.slice('opt_'.length)}_transfer`;
    const res = await edit(4, { kind: 'ADD_ITEM', item_id: itemId, candidate_id: null });
    assert.equal(res.status, 200, await res.clone().text());
    const added = optionOf(((await res.json()) as PlanView).plan, T01)?.items.find((i) => i.item_key === 'transfer');
    const kept = await planned([{ route: 'compose', response: endTurn(composeFor(merged(second))) }]);
    await events(await kept.change({ base_version: 1, changes: second }));
    const keptTransfer = optionOf((await version(kept.h, 2)).plan, T01)?.items.find((i) => i.item_key === 'transfer');
    assert.deepEqual(added?.dates, keptTransfer?.dates);
  });

  test('a service the generator never planned is not "removed"; a plan with nothing removed hands the generator nothing', async () => {
    const { h } = await planned();
    const v1 = await version(h, 1);
    assert.deepEqual(await removedServices(storeOnly(h), ITI, v1), []);
    assert.equal(v1.plan.options.some((o) => o.items.some((i) => i.item_key === 'care_nursing')), false, 'care_nursing was never planned on E01');
  });
});
