// WP-16 part 2 (T-042b): P7 `POST /api/v1/plans/{plan_id}/items/{item_id}/regenerate` (API v1.2 §4 P7, §2.8 REGENERATE
// order with T05-n1, §2.11 with T05-m5; contracts v1.5.1 §7.5 re-rank; C-44), and a P5 chat change that runs it.
// Every event is checked against PlanEvent.v1 and the stream rules; every view against PlanView.v1.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { CandidateSet } from '../../core/contracts/types/candidate-set.ts';
import type { OptionSets } from '../../core/contracts/types/option-sets.ts';
import { clone, readContract } from '../../core/test-support/contracts.ts';
import { endTurn, refusal, toolCall } from '../../llm/test-support/recordings.ts';
import type { Recording } from '../../llm/replay.ts';
import { runPlanPipeline } from '../planner/pipeline.ts';
import { harness as pipelineHarness, referenceComposition } from '../planner/test-support/harness.ts';
import { t05m5Blocks } from './regenerate.ts';
import { resolvedReplyProblems } from './chat.ts';
import { createMemoryStore } from './memory-store.ts';
import type { PlanStore } from './store.ts';
import { K1_BRACKETS } from '../../core/validator/text-checks.ts';
import { apiChecker, readApiContract, streamProblems } from './test-support/api-contracts.ts';
import { clientPlan } from './views.ts';
import { configWith } from './test-support/config.ts';
import { apiHarness, compE01, cookieOf, csE01, E01_IDS, gate, ORIGIN, requestE01, type HarnessOptions } from './test-support/harness.ts';
import { readEvents } from './test-support/sse.ts';
import type { PlanEvent, PlanView } from './types.ts';

const PLAN = 'pln_E01_example';
const regen = (pick: Record<string, unknown>): Recording => ({ route: 'regenerate', response: endTurn(pick) });
const T03 = { option_set_id: 'opt_A', slot: 'STAY_RECOVERY', candidate_id: 'stay_ccu_T03', reason_codes: ['LOWEST_RANGE'], explanation: '{{provider:stay_ccu_T03}} is a lower cost stay for your recovery.' };

async function planned(extra: Recording[] = [], o: HarnessOptions & { compose?: unknown } = {}) {
  const h = apiHarness({ ...o, recordings: [{ route: 'compose', response: endTurn(o.compose ?? compE01) }, ...extra], ids: E01_IDS });
  const res = await h.create();
  const cookie = cookieOf(res);
  await readEvents(res.body);
  const regenerate = (item: string, body: Record<string, unknown>, headers: Record<string, string> = {}) => h.post(`/api/v1/plans/${PLAN}/items/${item}/regenerate`, body, { cookie, ...headers });
  return { h, cookie, regenerate };
}

async function events(res: Response): Promise<PlanEvent[]> {
  assert.equal(res.status, 200, res.status === 200 ? '' : await res.clone().text());
  const list = await readEvents(res.body);
  for (const e of list) assert.deepEqual(apiChecker.check('PlanEvent.v1.json', e), [], `${e.type} at seq ${e.seq}`);
  assert.deepEqual(streamProblems(list), []);
  return list;
}

const kinds = (list: PlanEvent[]) => list.map((e) => (e.type === 'notice' ? `notice:${(e.data as { code: string }).code}` : e.type === 'tool_status' ? `tool:${(e.data as { state: string }).state}` : e.type));
const done = (list: PlanEvent[]) => list.at(-1)?.data as { result: string; no_change_reason: string | null; model_called: boolean; version: number };
async function errorOf(res: Response): Promise<[number, string, Record<string, unknown>]> {
  const body = (await res.json()) as { error: Record<string, unknown> };
  return [res.status, String(body.error['code']), body.error];
}

/** A plan composed from a changed candidate set (the reference composition of its own option sets). */
async function plannedOn(cs: CandidateSet, extra: Recording[] = []) {
  const probe = pipelineHarness({ recordings: [{ route: 'compose', response: endTurn({}) }], countryConfig: cs, candidates: cs });
  const os = (await runPlanPipeline(clone(requestE01), probe.deps, configWith().pipeline)).optionSets as OptionSets;
  return planned(extra, { candidates: cs, countryConfig: cs, compose: referenceComposition(os) });
}

describe('P7 success: a regenerated item', () => {
  test('CHEAPER recovery stay: STARTED → plan_changed → option → warning* → FINISHED → done; version 2 with the pick, AI-edited, CUSTOM, working set re-ranked', async () => {
    const { h, cookie, regenerate } = await planned([regen(T03)]);
    const list = await events(await regenerate('it_A_stay_recovery', { base_version: 1, change_type: 'CHEAPER', constraints: ['LOWER_COST'] }));
    assert.deepEqual(kinds(list).filter((k) => k !== 'warning'), ['tool:STARTED', 'plan_changed', 'option', 'tool:FINISHED', 'done'], 'T05-n1: FINISHED after the change block');
    assert.deepEqual([done(list).result, done(list).version, done(list).model_called], ['VERSION_CREATED', 2, true]);
    assert.deepEqual([(list[2]?.data as { index: number; count: number }).index, (list[2]?.data as { count: number }).count], [1, 1], 'only the touched option');
    const v2 = (await h.store.getVersion('iti_E01_example', 2)) as NonNullable<Awaited<ReturnType<typeof h.store.getVersion>>>;
    const item = v2.plan.options[0]?.items.find((it) => it.item_id === 'it_A_stay_recovery');
    assert.deepEqual([item?.provider_ref, item?.edited_by, v2.plan.options[0]?.label_code, v2.created_by, v2.plan.created_by], ['stay_ccu_T03', 'AI', 'CUSTOM', 'USER', 'USER']);
    assert.ok((v2.plan.options[0]?.totals.excl_hospital.low_minor ?? 0) < 162000, 'cheaper');
    const slot = v2.working_set?.optionSets.option_sets[0]?.slots.find((s) => s.slot === 'STAY_RECOVERY');
    assert.deepEqual(slot?.candidates.map((c) => c.candidate_id), ['stay_ccu_T03', 'stay_ccu_T02'], 'the re-ranked list replaces the slot\'s candidates (contracts §7.5)');
    assert.deepEqual(v2.diff?.cause, { action: 'REGENERATE_ITEM', via: 'UI', option_id: 'opt_A', item_id: 'it_A_stay_recovery', slot: 'STAY_RECOVERY', change_type: 'CHEAPER', constraints: ['LOWER_COST'] });
    const trace = (await h.store.listTraces(PLAN)).find((t) => t.stage === 'REGENERATE');
    assert.deepEqual([trace?.id, trace?.attempts, v2.ai_trace_id], [v2.ai_trace_id, 1, trace?.id]);
    const view = (await (await h.get(`/api/v1/plans/${PLAN}`, { cookie })).json()) as PlanView;
    assert.deepEqual(apiChecker.check('PlanView.v1.json', view), []);
    assert.deepEqual([view.plan?.version, view.plan_session.undo], [2, { available: true, restores_version: 1 }]);
    assert.equal(JSON.stringify(view).includes('lower cost stay for your recovery'), false, 'the explanation stays hidden (C-20)');
  });

  test('a pick the validator refuses is retried with block R; the retry that passes is applied', async () => {
    const { h, regenerate } = await planned([regen({ ...T03, candidate_id: 'stay_ccu_T04' }), regen(T03)]);
    const list = await events(await regenerate('it_A_stay_recovery', { base_version: 1, change_type: 'CHEAPER', constraints: [] }));
    assert.equal(done(list).result, 'VERSION_CREATED');
    const calls = h.transport.calls.filter((c) => c.route === 'regenerate');
    assert.deepEqual([calls.length, calls[1]?.attempt], [2, 2]);
    assert.match(String(calls[1]?.retry_message), /V3 CANDIDATE_NOT_LISTED/);
  });

  test('locks survive a regenerate: a locked transfer stays locked in the new version', async () => {
    const { h, cookie, regenerate } = await planned([regen(T03)]);
    const lock = await h.api.handle(new Request(`${ORIGIN}/api/v1/plans/${PLAN}/items/it_A_transfer/lock`, { method: 'PUT', headers: { 'content-type': 'application/json', origin: ORIGIN, 'idempotency-key': h.newKey(), cookie }, body: JSON.stringify({ base_version: 1, locked: true }) }));
    assert.equal(lock.status, 200);
    await events(await regenerate('it_A_stay_recovery', { base_version: 2, change_type: 'CHEAPER', constraints: [] }));
    const v3 = await h.store.getVersion('iti_E01_example', 3);
    assert.equal(v3?.plan.options[0]?.items.find((it) => it.item_id === 'it_A_transfer')?.locked, true);
  });
});

describe('P7 without a change: NO_ALTERNATIVE, CHANGE_FAILED, the fallback and the kill switch', () => {
  test('NO_ALTERNATIVE (a cheaper cab): STARTED → notice NO_ALTERNATIVE (TURN, BANNER) → FINISHED → done; no model call, no version', async () => {
    const { h, regenerate } = await planned();
    const list = await events(await regenerate('it_A_transfer', { base_version: 1, change_type: 'CHEAPER', constraints: [] }));
    assert.deepEqual(kinds(list), ['tool:STARTED', 'notice:NO_ALTERNATIVE', 'tool:FINISHED', 'done']);
    assert.deepEqual([(list[1]?.data as { presentation: string; scope: string }).presentation, (list[1]?.data as { scope: string }).scope, done(list).no_change_reason, done(list).model_called], ['BANNER', 'TURN', 'NO_ALTERNATIVE', false]);
    assert.deepEqual([h.transport.calls.filter((c) => c.route === 'regenerate').length, (await h.store.getItinerary(PLAN))?.current_version_n], [0, 1]);
  });

  test('three refused picks: CHANGE_FAILED (TURN, BANNER) → FAILED → done CHANGE_FAILED; a refusal: COORDINATOR_FALLBACK → FAILED → done FALLBACK; no version, a trace each', async () => {
    const bad = regen({ ...T03, candidate_id: 'stay_ccu_T04' });
    const a = await planned([{ ...bad, times: 3 }]);
    const la = await events(await a.regenerate('it_A_stay_recovery', { base_version: 1, change_type: 'CHEAPER', constraints: [] }));
    assert.deepEqual(kinds(la), ['tool:STARTED', 'notice:CHANGE_FAILED', 'tool:FAILED', 'done']);
    assert.deepEqual([done(la).no_change_reason, done(la).model_called, (await a.h.store.getItinerary(PLAN))?.current_version_n], ['CHANGE_FAILED', true, 1]);
    assert.equal((await a.h.store.listTraces(PLAN)).find((t) => t.stage === 'REGENERATE')?.attempts, 3);
    const b = await planned([{ route: 'regenerate', response: refusal('SYN_CATEGORY') }]);
    const lb = await events(await b.regenerate('it_A_stay_recovery', { base_version: 1, change_type: 'CHEAPER', constraints: [] }));
    assert.deepEqual(kinds(lb), ['tool:STARTED', 'notice:COORDINATOR_FALLBACK', 'tool:FAILED', 'done']);
    assert.deepEqual([(lb[1]?.data as { template_id: string }).template_id, done(lb).no_change_reason], ['ntc_coordinator_fallback_turn.v1', 'FALLBACK']);
  });

  test('kill switch on, or unreadable (K-8): notice KILL_SWITCH (TURN, BANNER) and done, no tool_status, no model call', async () => {
    for (const mode of ['on', 'unreadable'] as const) {
      const { h, regenerate } = await planned([regen(T03)]);
      if (mode === 'on') h.flags.setKillSwitch(true);
      else h.flags.killSwitch = async () => { throw new Error('down'); };
      const list = await events(await regenerate('it_A_stay_recovery', { base_version: 1, change_type: 'CHEAPER', constraints: [] }));
      assert.deepEqual(kinds(list), ['notice:KILL_SWITCH', 'done'], mode);
      assert.deepEqual([(list[0]?.data as { template_id: string; presentation: string }).template_id, (list[0]?.data as { presentation: string }).presentation, done(list).no_change_reason, done(list).model_called], ['ntc_kill_switch_turn.v1', 'BANNER', 'KILL_SWITCH', false]);
      assert.equal(h.transport.calls.filter((c) => c.route === 'regenerate').length, 0);
    }
  });

  test('NEED_UNMET: a wheelchair cab nobody has flags the transfer NEEDS_COORDINATOR (a new version, no model call); a step-free stay nobody has adds the PLAN notice', async () => {
    const cabs = clone(csE01);
    for (const t of cabs.transfer_operators) t.wheelchair_vehicle = false;
    const a = await plannedOn(cabs);
    const la = await events(await a.regenerate('it_A_transfer', { base_version: 1, change_type: 'ACCESSIBILITY', constraints: ['WHEELCHAIR_VEHICLE'] }));
    assert.deepEqual(kinds(la).filter((k) => k !== 'warning'), ['tool:STARTED', 'plan_changed', 'option', 'tool:FINISHED', 'done']);
    assert.deepEqual([(await a.h.store.getVersion('iti_E01_example', 2))?.plan.options[0]?.items.find((it) => it.item_id === 'it_A_transfer')?.flags, done(la).model_called], [['NEEDS_COORDINATOR'], false]);
    const stays = clone(csE01);
    for (const s of stays.stays) Object.assign(s.accessibility, { step_free: false, accessible_room: false });
    const b = await plannedOn(stays);
    const lb = await events(await b.regenerate('it_A_stay_recovery', { base_version: 1, change_type: 'ACCESSIBILITY', constraints: [] }));
    assert.ok(kinds(lb).includes('notice:MISSING_DATA_NO_ACCESSIBLE_STAY'), kinds(lb).join(' '));
    const notice = lb.find((e) => e.type === 'notice')?.data as { scope: string };
    assert.equal(notice.scope, 'PLAN', 'part of the new version');
    assert.ok((await b.h.store.getVersion('iti_E01_example', 2))?.plan.notices.some((n) => n.code === 'MISSING_DATA_NO_ACCESSIBLE_STAY'));
  });
});

describe('P7 errors (API §2.6) and T05-m5', () => {
  test('400 bodies; 404 item; 422 NOT_REGENERABLE and CONSTRAINT_NOT_APPLICABLE (C-44); 409 ITEM_LOCKED, VERSION_CONFLICT, RUN_IN_PROGRESS; 429 REGENERATIONS; replay and 422 key reuse', async () => {
    const held = gate();
    const { h, cookie, regenerate } = await planned([regen(T03), regen(T03)], { config: configWith({ regenerate_per_plan_per_hour: 2 }), llm: (inner) => ({ ...inner, regenerate: async (r) => { await held.wait; return inner.regenerate(r); } }) });
    for (const [body, path, reason] of [[{ base_version: 1, change_type: 'NICER', constraints: [] }, '/change_type', 'ENUM'], [{ base_version: 1, change_type: 'CHEAPER' }, '/constraints', 'REQUIRED'], [{ base_version: 1, change_type: 'CHEAPER', constraints: 'x' }, '/constraints', 'TYPE'], [{ base_version: 1, change_type: 'CHEAPER', constraints: ['SEA_VIEW'] }, '/constraints/0', 'ENUM'], [{ base_version: 1, change_type: 'CHEAPER', constraints: ['KITCHEN', 'KITCHEN'] }, '/constraints/1', 'CONSTRAINT'], [{ change_type: 'CHEAPER', constraints: [] }, '/base_version', 'REQUIRED'], [{ base_version: 1, change_type: 'CHEAPER', constraints: [], note: 'x' }, '', 'UNKNOWN_FIELD']] as const) {
      const [s, c, e] = await errorOf(await regenerate('it_A_stay_recovery', body as Record<string, unknown>));
      assert.deepEqual([s, c, (e['fields'] as { path: string; reason: string }[]).some((f) => f.path === path && f.reason === reason)], [400, 'VALIDATION_FAILED', true], JSON.stringify(body));
    }
    const body = { base_version: 1, change_type: 'CHEAPER', constraints: [] };
    assert.deepEqual((await errorOf(await regenerate('it_Z_nothing', body))).slice(0, 2), [404, 'ITEM_NOT_FOUND']);
    for (const id of ['it_A_hospital_treatment', 'it_A_visa', 'it_A_flight_out']) {
      const [s, c, e] = await errorOf(await regenerate(id, body));
      assert.deepEqual([s, c, e['reason']], [422, 'EDIT_NOT_ALLOWED', 'NOT_REGENERABLE'], id);
    }
    const [s1, c1, e1] = await errorOf(await regenerate('it_A_transfer', { ...body, constraints: ['KITCHEN'] }));
    assert.deepEqual([s1, c1, e1['reason']], [422, 'EDIT_NOT_ALLOWED', 'CONSTRAINT_NOT_APPLICABLE']);
    assert.deepEqual((await errorOf(await regenerate('it_A_stay_recovery', { ...body, base_version: 4 }))).slice(0, 2), [409, 'VERSION_CONFLICT']);
    const key = '01JFZ8Q4W5T7RS9ABCDEF12320';
    const first = await regenerate('it_A_stay_recovery', body, { 'idempotency-key': key });
    assert.deepEqual((await errorOf(await regenerate('it_A_stay_pre', body))).slice(0, 2), [409, 'RUN_IN_PROGRESS']);
    const replay = await regenerate('it_A_stay_recovery', body, { 'idempotency-key': key });
    assert.equal(replay.headers.get('mj-run-id'), first.headers.get('mj-run-id'), 'the same key re-attaches');
    assert.deepEqual((await errorOf(await regenerate('it_A_stay_recovery', { ...body, constraints: ['KITCHEN'] }, { 'idempotency-key': key }))).slice(0, 2), [422, 'IDEMPOTENCY_KEY_REUSED']);
    held.open();
    await events(first);
    await readEvents(replay.body);
    // Locked slot: 409 ITEM_LOCKED.
    const lock = await h.api.handle(new Request(`${ORIGIN}/api/v1/plans/${PLAN}/items/it_A_stay_pre/lock`, { method: 'PUT', headers: { 'content-type': 'application/json', origin: ORIGIN, 'idempotency-key': h.newKey(), cookie }, body: JSON.stringify({ base_version: 2, locked: true }) }));
    assert.equal(lock.status, 200);
    assert.deepEqual((await errorOf(await regenerate('it_A_stay_pre', { ...body, base_version: 3 }))).slice(0, 2), [409, 'ITEM_LOCKED']);
    // The hour's limit (2): the first regenerate counted; one more is allowed, then 429.
    await events(await regenerate('it_A_stay_recovery', { ...body, base_version: 3 }));
    const [s2, c2, e2] = await errorOf(await regenerate('it_A_stay_recovery', { ...body, base_version: 3 }));
    assert.deepEqual([s2, c2, e2['limit'], e2['limit_value']], [429, 'RATE_LIMITED', 'REGENERATIONS', 2]);
  });

  test('409 PLAN_READ_ONLY on a COORDINATOR_FALLBACK version', async () => {
    const h = apiHarness({ recordings: [] });
    const r = await h.create();
    const cookie = cookieOf(r);
    await readEvents(r.body);
    const [s, c, e] = await errorOf(await h.post('/api/v1/plans/pln_SYN_1/items/it_A_stay_recovery/regenerate', { base_version: 1, change_type: 'CHEAPER', constraints: [] }, { cookie }));
    assert.deepEqual([s, c, e['reason']], [409, 'PLAN_READ_ONLY', 'NOT_EDITABLE_OUTCOME']);
  });

  test('T05-m5: an outcome that would BLOCK under AI_DRAFT and was not in the parent blocks; one the parent had does not; any USER_EDIT BLOCK blocks', () => {
    const run = (results: { rule: string; outcome: string; codes: string[] }[], blocked: unknown[] = []) => ({ results, blocked });
    const pass = run([{ rule: 'D5', outcome: 'WARN', codes: ['INTERPRETER_HOURS_SHORT'] }]);
    const draftBlock = run([{ rule: 'D5', outcome: 'BLOCK', codes: ['INTERPRETER_HOURS_SHORT'] }]);
    assert.deepEqual(t05m5Blocks([pass], [draftBlock], [run([])]), ['D5:0'], 'new under AI_DRAFT: BLOCK (the model chose the replacement)');
    assert.deepEqual(t05m5Blocks([pass], [draftBlock], [draftBlock]), [], 'the parent already had it: stays the user-edit WARN');
    assert.deepEqual(t05m5Blocks([run([], ['x'])], [run([])], [run([])]), ['USER_EDIT:0']);
  });
});

describe('P5 chat change through P7 (API §4 P5 request_plan_change; the E29 order)', () => {
  test('"a cheaper recovery stay": request_plan_change → regenerate_item → plan_changed → option → warning* → FINISHED ×2 → the reply (resolved on version 2) → done VERSION_CREATED', async () => {
    const { h, cookie } = await planned([
      { route: 'chat', response: toolCall('request_plan_change', { change_type: 'CHEAPER', option_set_id: 'opt_A', slot: 'STAY_RECOVERY', constraints: ['LOWER_COST'] }) },
      regen(T03),
      { route: 'chat', response: endTurn('I changed your recovery stay to {{provider:stay_ccu_T03}}. It is {{cost:it_A_stay_recovery}}.') },
    ]);
    const list = await events(await h.post(`/api/v1/plans/${PLAN}/messages`, { base_version: 1, text: 'Can you find a cheaper stay?' }, { cookie }));
    const k = list.map((e) => (e.type === 'tool_status' ? `${(e.data as { tool: string }).tool}:${(e.data as { state: string }).state}` : e.type === 'message' ? `message:${(e.data as { role: string }).role}` : e.type)).filter((x) => x !== 'warning');
    assert.deepEqual(k, ['message:USER', 'request_plan_change:STARTED', 'regenerate_item:STARTED', 'plan_changed', 'option', 'regenerate_item:FINISHED', 'request_plan_change:FINISHED', 'message:ASSISTANT', 'done']);
    const reply = list.find((e) => e.type === 'message' && (e.data as { role: string }).role === 'ASSISTANT')?.data as { text: string; version: number };
    assert.match(reply.text, /^I changed your recovery stay to Test Stay T03 \(synthetic\)\. It is US\$/);
    assert.deepEqual([reply.version, done(list).result, done(list).version, done(list).model_called], [2, 'VERSION_CREATED', 2, true]);
    const diff = (list.find((e) => e.type === 'plan_changed')?.data as { diff: { cause: { via: string } } }).diff;
    assert.equal(diff.cause.via, 'CHAT');
    const result = (h.transport.calls.filter((c) => c.route === 'chat')[1]?.input as { tool_rounds: { results: { content: { changed: boolean; changed_item_ids: string[] } }[] }[] }).tool_rounds[0]?.results[0]?.content;
    assert.deepEqual([result?.changed, result?.changed_item_ids.includes('it_A_stay_recovery')], [true, true]);
    assert.deepEqual((await h.store.listTraces(PLAN)).map((t) => t.stage).sort(), ['CHAT', 'COMPOSE', 'REGENERATE']);
    const rows = await h.store.listMessages(PLAN, { afterTurn: null, limit: 9 });
    assert.deepEqual(rows.map((r) => `${r.role}:${r.based_on_version_n}`), ['USER:1', 'ASSISTANT:2']);
  });

  test('API v1.2.1 (T-047 hand-off 3): the E29 examples equal the app\'s own output for the same chat change (clocks, minted IDs and the reply wording aside)', async () => {
    // RegenerateItem.E29 (contracts v1.5.1): the model picks T02 with ACCESSIBLE only (T03 is cheaper under §7.5).
    const pick = readContract('examples/RegenerateItem.E29.json');
    const { h, cookie } = await planned([
      { route: 'chat', response: toolCall('request_plan_change', { change_type: 'CHEAPER', option_set_id: 'opt_A', slot: 'STAY_RECOVERY', constraints: ['LOWER_COST'] }) },
      { route: 'regenerate', response: endTurn(pick) },
      { route: 'chat', response: endTurn('I changed your recovery stay to {{provider:stay_ccu_T02}}.') },
    ]);
    const list = await events(await h.post(`/api/v1/plans/${PLAN}/messages`, { base_version: 1, text: 'Can you find a cheaper stay?' }, { cookie }));
    const v2 = (await h.store.getVersion('iti_E01_example', 2)) as NonNullable<Awaited<ReturnType<typeof h.store.getVersion>>>;
    const MINTED = new Set(['at', 'created_at', 'computed_at', 'ai_trace_id', 'run_id', 'message_id']);
    const norm = (x: unknown): unknown => (Array.isArray(x) ? x.map(norm) : x !== null && typeof x === 'object' ? Object.fromEntries(Object.entries(x).filter(([k]) => !MINTED.has(k)).map(([k, v]) => [k, norm(v)])) : x);
    const reply = (evs: PlanEvent[]) => evs.map((e) => (e.type === 'message' && (e.data as { role: string }).role === 'ASSISTANT' ? { ...e, data: { ...e.data, text: '(reply)' } } : e));
    assert.deepEqual(norm(clientPlan(v2.plan)), norm(readApiContract('examples/RenderedPlan.E29-v2-cheaper-recovery-stay.client.json')));
    assert.deepEqual(norm(v2.diff), norm(readApiContract('examples/PlanDiff.E29-cheaper-recovery-stay.json')));
    assert.deepEqual(norm(reply(list)), norm(reply(readApiContract('examples/PlanEvent.E29-chat-cheaper-stay-turn.json') as PlanEvent[])));
  });

  test('a chat change with nothing better ends in NO_ALTERNATIVE (no reply); a constraint that does not apply is a tool result, never an error (C-44)', async () => {
    const { h, cookie } = await planned([
      { route: 'chat', response: toolCall('request_plan_change', { change_type: 'CHEAPER', option_set_id: 'opt_A', slot: 'TRANSFER', constraints: [] }) },
      { route: 'chat', response: toolCall('request_plan_change', { change_type: 'CHEAPER', option_set_id: 'opt_A', slot: 'TRANSFER', constraints: ['KITCHEN'] }) },
      { route: 'chat', response: endTurn('A kitchen does not apply to a cab.') },
    ]);
    const a = await events(await h.post(`/api/v1/plans/${PLAN}/messages`, { base_version: 1, text: 'A cheaper cab please.' }, { cookie }));
    assert.deepEqual([kinds(a).includes('notice:NO_ALTERNATIVE'), done(a).no_change_reason, done(a).model_called], [true, 'NO_ALTERNATIVE', true]);
    const b = await events(await h.post(`/api/v1/plans/${PLAN}/messages`, { base_version: 1, text: 'A cab with a kitchen.' }, { cookie }));
    assert.equal(done(b).no_change_reason, 'ANSWERED');
    const result = (h.transport.calls.filter((c) => c.route === 'chat').at(-1)?.input as { tool_rounds: { results: { content: { reason: string } }[] }[] }).tool_rounds[0]?.results[0]?.content;
    assert.equal(result?.reason, 'CONSTRAINT_NOT_APPLICABLE');
  });
});


describe('review X-1 (T-045, Major): a show_notice after a stored chat change is never dropped', () => {
  for (const code of ['EMERGENCY', 'CLINICAL_QUESTION'] as const) {
    test(`${code}: request_plan_change stores version 2, then show_notice(${code}) → the notice after the change block, its NOTICE row, done VERSION_CREATED`, async () => {
      const { h, cookie } = await planned([
        { route: 'chat', response: toolCall('request_plan_change', { change_type: 'CHEAPER', option_set_id: 'opt_A', slot: 'STAY_RECOVERY', constraints: ['LOWER_COST'] }) },
        regen(T03),
        { route: 'chat', response: toolCall('show_notice', { code }) },
      ]);
      const list = await events(await h.post(`/api/v1/plans/${PLAN}/messages`, { base_version: 1, text: 'Can you find a cheaper stay?' }, { cookie }));
      const k = kinds(list).filter((x) => x !== 'warning');
      assert.deepEqual(k, ['message', 'tool:STARTED', 'tool:STARTED', 'plan_changed', 'option', 'tool:FINISHED', 'tool:FINISHED', `notice:${code}`, 'done'], 'the notice ends the model phase after the change block (§2.8 CHAT)');
      const notice = list.find((e) => e.type === 'notice')?.data as { code: string; presentation: string; scope: string; text: string };
      assert.deepEqual([notice.scope, notice.presentation], ['TURN', code === 'EMERGENCY' ? 'ALERT' : 'CHAT_REPLY']);
      if (code === 'EMERGENCY') assert.match(notice.text, /call 0000-0000\./, "India's number reaches the person");
      assert.deepEqual([done(list).result, done(list).version, done(list).model_called], ['VERSION_CREATED', 2, true], 'the change stands');
      const rows = await h.store.listMessages(PLAN, { afterTurn: null, limit: 9 });
      assert.deepEqual(rows.map((r) => [r.role, r.notice_code, r.model_called, r.based_on_version_n]), [['USER', null, false, 1], ['NOTICE', code, true, 2]]);
      assert.equal(rows[1]?.text_shown, notice.text, 'the NOTICE row keeps the text as shown (T05-m6)');
    });
  }
});

describe('review X-2 (T-045): planner.chat.max_slots_per_change holds across every call in one turn', () => {
  test('three request_plan_change calls in one round with the cap at 1: one regenerate, one version; the other two get {changed: false, reason: SLOT_LIMIT}', async () => {
    const change = (option: string, slot: string, n: number) => ({ type: 'tool_use', id: `toolu_SYN_000${n}`, name: 'request_plan_change', input: { change_type: 'CHEAPER', option_set_id: option, slot, constraints: ['LOWER_COST'] } });
    const three: Recording = { route: 'chat', response: { ...toolCall('request_plan_change', {}), content: [change('opt_A', 'STAY_RECOVERY', 1), change('opt_A', 'STAY_PRE', 2), change('opt_B', 'STAY_RECOVERY', 3)] } };
    const pick = (option: string, slot: string, code: string) => regen({ option_set_id: option, slot, candidate_id: 'stay_ccu_T03', reason_codes: [code], explanation: 'A lower cost stay.' });
    const { h, cookie } = await planned([three, pick('opt_A', 'STAY_RECOVERY', 'LOWEST_RANGE'), pick('opt_A', 'STAY_PRE', 'LOWEST_RANGE'), pick('opt_B', 'STAY_RECOVERY', 'KITCHEN'), { route: 'chat', response: endTurn('I changed one stay.') }], { config: configWith({ chat_max_slots_per_change: 1 }) });
    const list = await events(await h.post(`/api/v1/plans/${PLAN}/messages`, { base_version: 1, text: 'Cheaper stays everywhere please.' }, { cookie }));
    assert.deepEqual([done(list).result, done(list).version], ['VERSION_CREATED', 2]);
    assert.equal(list.filter((e) => e.type === 'plan_changed').length, 1, 'one change block');
    assert.equal((await h.store.getItinerary(PLAN))?.current_version_n, 2, 'one version in the turn');
    assert.equal(h.transport.calls.filter((c) => c.route === 'regenerate').length, 1, 'one regenerate call');
    const results = (h.transport.calls.filter((c) => c.route === 'chat')[1]?.input as { tool_rounds: { results: { content: { changed: boolean; reason: string } }[] }[] }).tool_rounds[0]?.results.map((r) => [r.content.changed, r.content.reason]);
    assert.deepEqual(results, [[true, 'CHANGED'], [false, 'SLOT_LIMIT'], [false, 'SLOT_LIMIT']]);
  });
});

describe('review X-3 (T-045): the resolved chat reply is checked with the 30-character bracket set', () => {
  test('every character of K1_BRACKETS in a resolved reply is a V4 retry, exactly where PlanEvent.v1 refuses the message', () => {
    for (const ch of [...K1_BRACKETS]) {
      assert.deepEqual(resolvedReplyProblems(`Your stay is Test Stay ${ch}T01 (synthetic).`).map((f) => `${f.check}:${f.code}`), ['V4:BARE_BRACKET'], `U+${ch.codePointAt(0)?.toString(16)}`);
    }
    assert.deepEqual(resolvedReplyProblems('Your stay is Test Stay T01 (synthetic).'), []);
    assert.deepEqual(resolvedReplyProblems('a'.repeat(601)).map((f) => f.code), ['TOO_LONG']);
  });

  test('a stored record whose name holds 【 never reaches a message event: the reply that names it is retried, then the TURN fallback; every event valid', async () => {
    // The compose projection refuses such a name (ProjectionError), so it can only sit in a version's working set if it
    // entered before the record guard (X-5): the store double returns the version with that name.
    const inner = createMemoryStore();
    const store: PlanStore = {
      ...inner,
      async getVersion(itineraryId, n) {
        const v = await inner.getVersion(itineraryId, n);
        const stay = v?.working_set?.candidateSet.stays.find((x) => x.id === 'stay_ccu_T01');
        if (stay !== undefined) stay.display_name = 'Test Stay 【T01】 (synthetic)';
        return v;
      },
    };
    const naming = { route: 'chat' as const, response: endTurn('Your recovery stay is {{provider:stay_ccu_T01}}.') };
    const { h, cookie } = await planned([naming, naming], { store });
    const list = await events(await h.post(`/api/v1/plans/${PLAN}/messages`, { base_version: 1, text: 'Which stay has a kitchen?' }, { cookie }));
    assert.equal(list.some((e) => e.type === 'message' && (e.data as { role: string }).role === 'ASSISTANT'), false, 'no reply carries the bracket');
    assert.deepEqual([done(list).no_change_reason, done(list).model_called, kinds(list).includes('notice:COORDINATOR_FALLBACK')], ['FALLBACK', true, true]);
    assert.equal(h.transport.calls.filter((c) => c.route === 'chat').length, 2, 'one retry with block R');
  });
});

describe('review X-4 (T-045; contracts v1.5.2 §7.2, §7.5 step 7): a NEED_UNMET version keeps labels and reason codes', () => {
  test('a wheelchair cab nobody has, and a step-free stay nobody has: only the flag (and the stay notice) change; the option keeps its label, headline and every reason code', async () => {
    const cabs = clone(csE01);
    for (const t of cabs.transfer_operators) t.wheelchair_vehicle = false;
    const stays = clone(csE01);
    for (const s of stays.stays) Object.assign(s.accessibility, { step_free: false, accessible_room: false });
    for (const [cs, item, body] of [
      [cabs, 'it_A_transfer', { base_version: 1, change_type: 'ACCESSIBILITY', constraints: ['WHEELCHAIR_VEHICLE'] }],
      [stays, 'it_A_stay_recovery', { base_version: 1, change_type: 'ACCESSIBILITY', constraints: [] }],
    ] as const) {
      const { h, regenerate } = await plannedOn(cs);
      await events(await regenerate(item, body));
      const [v1, v2] = [await h.store.getVersion('iti_E01_example', 1), await h.store.getVersion('iti_E01_example', 2)];
      const a1 = v1?.plan.options[0];
      const a2 = v2?.plan.options[0];
      assert.deepEqual([a2?.label_code, a2?.explain.reason_codes, v2?.plan.rendered.options[0]?.headline], [a1?.label_code, a1?.explain.reason_codes, v1?.plan.rendered.options[0]?.headline], `${item}: no "Changed by you"`);
      for (const it of a2?.items ?? []) assert.deepEqual(it.explain.reason_codes, a1?.items.find((x) => x.item_id === it.item_id)?.explain.reason_codes, `${item}: ${it.item_id} keeps its reason codes`);
      assert.ok(a2?.items.find((x) => x.item_id === item)?.flags.includes('NEEDS_COORDINATOR'));
      assert.equal(a1?.label_code, 'BALANCED');
    }
  });
});

describe('review N-1 (T-045): P5 checks the run lock before the daily turn count (API §4 P5 build rules order)', () => {
  test('with the day\'s turns used up and a run active, a turn answers 409 RUN_IN_PROGRESS, not 429', async () => {
    const held = gate();
    const { h, cookie } = await planned([{ route: 'chat', response: endTurn('Your plan has three options.') }, regen(T03)], {
      config: configWith({ chat_turns_per_plan_per_day: 1 }),
      llm: (inner) => ({ ...inner, regenerate: async (r) => { await held.wait; return inner.regenerate(r); } }),
    });
    await events(await h.post(`/api/v1/plans/${PLAN}/messages`, { base_version: 1, text: 'What are my options?' }, { cookie }));
    const regen7 = await h.post(`/api/v1/plans/${PLAN}/items/it_A_stay_recovery/regenerate`, { base_version: 1, change_type: 'CHEAPER', constraints: [] }, { cookie });
    const [status, code, err] = await errorOf(await h.post(`/api/v1/plans/${PLAN}/messages`, { base_version: 1, text: 'And a cheaper cab?' }, { cookie }));
    assert.deepEqual([status, code, err['run_id']], [409, 'RUN_IN_PROGRESS', regen7.headers.get('mj-run-id')]);
    held.open();
    await readEvents(regen7.body);
    assert.deepEqual((await errorOf(await h.post(`/api/v1/plans/${PLAN}/messages`, { base_version: 2, text: 'And a cheaper cab?' }, { cookie }))).slice(0, 2), [429, 'RATE_LIMITED'], 'with no run, the limit answers');
  });
});

describe('review N-2 (T-045; T47-1, contracts v1.5.2 §7.5 step 8): re-ranked stays join the allow-list with their distance token', () => {
  test('a CHEAPER recovery stay on option A: T03 and T02 get {{provider:…}} and {{distance:…:hosp_ccu_T01}}', async () => {
    const { h, regenerate } = await planned([regen(T03)]);
    await events(await regenerate('it_A_stay_recovery', { base_version: 1, change_type: 'CHEAPER', constraints: ['LOWER_COST'] }));
    const allow = (await h.store.getVersion('iti_E01_example', 2))?.working_set?.optionSets.placeholders ?? [];
    for (const stay of ['stay_ccu_T03', 'stay_ccu_T02']) {
      assert.ok(allow.includes(`{{provider:${stay}}}`), stay);
      assert.ok(allow.includes(`{{distance:${stay}:hosp_ccu_T01}}`), `${stay}: its distance to option A's hospital`);
    }
  });
});

describe('review X-7 (T-045; Q27 decided in C-47; contracts v1.5.3): OUT_OF_SCOPE offers no contact without a record', () => {
  test('show_notice(OUT_OF_SCOPE): ntc_out_of_scope.v2, "…you can ask our team when you request this journey."; no "our team can help"; PlanEvent refuses the old template', async () => {
    const { h, cookie } = await planned([{ route: 'chat', response: toolCall('show_notice', { code: 'OUT_OF_SCOPE' }) }]);
    const list = await events(await h.post(`/api/v1/plans/${PLAN}/messages`, { base_version: 1, text: 'Can you book me a cricket match?' }, { cookie }));
    const notice = list.find((e) => e.type === 'notice');
    const data = notice?.data as { code: string; template_id: string; text: string; presentation: string };
    assert.deepEqual([data.code, data.template_id, data.presentation], ['OUT_OF_SCOPE', 'ntc_out_of_scope.v2', 'CHAT_REPLY']);
    assert.equal(data.text, 'I can help plan this journey: hospitals, visas, flights, stays and transport. For anything else, you can ask our team when you request this journey.');
    assert.equal(data.text.includes('our team can help'), false);
    const rows = await h.store.listMessages(PLAN, { afterTurn: null, limit: 9 });
    assert.equal(rows.find((r) => r.role === 'NOTICE')?.notice_template_id, 'ntc_out_of_scope.v2');
    assert.notDeepEqual(apiChecker.check('PlanEvent.v1.json', { ...notice, data: { ...data, template_id: 'ntc_out_of_scope.v1' } }), [], 'the old template is refused');
  });

  test('review R-5 (T-046; API v1.2.3): PlanEvent pins the text by pattern too: the v2 template with the old text, or any other text, is refused', async () => {
    const { h, cookie } = await planned([{ route: 'chat', response: toolCall('show_notice', { code: 'OUT_OF_SCOPE' }) }]);
    const list = await events(await h.post(`/api/v1/plans/${PLAN}/messages`, { base_version: 1, text: 'Can you book me a cricket match?' }, { cookie }));
    const notice = list.find((e) => e.type === 'notice') as PlanEvent;
    const data = notice.data as { text: string };
    assert.deepEqual(apiChecker.check('PlanEvent.v1.json', notice), [], 'the v2 text passes');
    const old = 'I can help plan this journey: hospitals, visas, flights, stays and transport. For anything else, our team can help.';
    for (const text of [old, `${data.text} Our team can help.`, data.text.replace('when you request this journey', 'any time')]) {
      assert.deepEqual(apiChecker.check('PlanEvent.v1.json', { ...notice, data: { ...data, text } }).map((e) => [e.path, e.keyword]), [['/data/text', 'pattern']], text);
    }
  });
});
