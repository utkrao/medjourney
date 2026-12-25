// WP-16 part 2 (T-042b): P9 `POST /api/v1/plans/{plan_id}/edits` (API v1.2 §4 P9; contracts v1.5.1 §7.1, §7.2, §7.4).
// Parity: every step of E172–E175 and E189–E192 through the API gives the eval harness's version (or its refusal as the
// §2.6 error). Then the API's own checks and errors. Every view against PlanView.v1 (its diff against PlanDiff.v1).

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { EvalScenario, EvalScenarioActionStep } from '../../core/contracts/types/eval-scenario.ts';
import type { RenderedPlan } from '../../core/contracts/types/rendered-plan.ts';
import { EVALS_SKIP } from '../../core/test-support/planner-evals.ts';
import { endTurn } from '../../llm/test-support/recordings.ts';
import { loadContext } from '../../../evals/lib/context.ts';
import { openEvalSet } from '../../../evals/lib/evalset.ts';
import { executeRun } from '../../../evals/lib/execute.ts';
import { apiChecker } from './test-support/api-contracts.ts';
import { apiHarness, bodyE01, compE01, cookieOf, E01_IDS, ORIGIN } from './test-support/harness.ts';
import { readEvents } from './test-support/sse.ts';
import type { PlanView } from './types.ts';

const PLAN = 'pln_E01_example';

async function planned() {
  const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }], ids: E01_IDS });
  const res = await h.create();
  const cookie = cookieOf(res);
  await readEvents(res.body);
  const edit = (base: number, e: Record<string, unknown>, headers: Record<string, string> = {}) => h.post(`/api/v1/plans/${PLAN}/edits`, { base_version: base, edit: e }, { cookie, ...headers });
  return { h, cookie, edit };
}

async function viewOf(res: Response): Promise<PlanView> {
  assert.equal(res.status, 200, res.status === 200 ? '' : await res.clone().text());
  const view = (await res.json()) as PlanView;
  assert.deepEqual(apiChecker.check('PlanView.v1.json', view), []);
  return view;
}

async function errorOf(res: Response): Promise<[number, string, Record<string, unknown>]> {
  const body = (await res.json()) as { error: Record<string, unknown> };
  return [res.status, String(body.error['code']), body.error];
}

/** What the two versions must share: the plan as shown and as stored, without clocks, IDs and the validation block. */
function comparable(p: RenderedPlan): unknown {
  const c = structuredClone(p) as RenderedPlan & Record<string, unknown>;
  for (const k of ['plan_id', 'itinerary_id', 'option_sets_id', 'created_at', 'ai_trace_id', 'validation']) delete c[k];
  for (const o of c.options) (o.totals as { computed_at: string | null }).computed_at = null;
  return c;
}

describe('P9 agrees with the eval harness (E172–E175 MOVE_ITEM_DATE; E189–E192 REMOVE_ITEM and ADD_ITEM)', () => {
  test('every step: the same version, or the harness refusal as its §2.6 error', { skip: EVALS_SKIP }, async () => {
    const ctx = loadContext();
    const set = openEvalSet();
    let compared = 0;
    let refusals = 0;
    for (const id of ['E172', 'E173', 'E174', 'E175', 'E189', 'E190', 'E191', 'E192']) {
      const s = set.read(`scenarios/${id}.json`) as EvalScenario;
      const run = await executeRun(s, set, ctx, 'en', 0);
      const step0 = run.steps[0] as NonNullable<(typeof run.steps)[number]>;
      const cs = run.candidate_set as NonNullable<typeof run.candidate_set>;
      const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(step0.composition) }], candidates: cs, countryConfig: cs });
      h.advance(Date.parse(cs.retrieved_at ?? `${cs.as_of}T00:00:00Z`) - h.now()); // the harness's clock
      const res = await h.create(bodyE01({ request: run.request }));
      const cookie = cookieOf(res);
      await readEvents(res.body);
      const plan = 'pln_SYN_1';
      const versionAt = async (n: number) => (await h.store.getVersion('iti_SYN_2', n))?.plan as RenderedPlan;
      assert.deepEqual(comparable(await versionAt(1)), comparable(step0.plan as RenderedPlan), `${id}: version 1 = the harness's step 0`);
      let n = 1;
      for (const [k, st] of (s.steps ?? []).entries()) {
        const a = st as EvalScenarioActionStep;
        const current = await versionAt(n);
        const option = current.options.find((o) => o.option_id === a.option || o.label_code === a.option) as RenderedPlan['options'][number];
        const letter = option.option_id.slice(4);
        const byKey = (items: readonly { item_id: string; item_key: string }[]) => items.filter((it) => it.item_key === a.item_key).map((it) => it.item_id).sort()[0];
        const origin = (await h.store.getVersion('iti_SYN_2', 1))?.working_set?.optionSets.option_sets.find((o) => o.option_set_id === option.option_id)?.items ?? [];
        const itemId = (a.action === 'ADD_ITEM' ? byKey(origin) : byKey(option.items)) ?? `it_${letter}_${String(a.item_key)}`;
        const e: Record<string, unknown> = { kind: a.action, item_id: itemId };
        if (a.action === 'MOVE_ITEM_DATE') Object.assign(e, { date_field: a.date_field }, a.new_date !== undefined ? { new_date: a.new_date } : { offset_days: a.offset_days });
        if (a.action === 'ADD_ITEM' && a.candidate_id !== undefined) e['candidate_id'] = a.candidate_id;
        const r = await h.post(`/api/v1/plans/${plan}/edits`, { base_version: n, edit: e }, { cookie });
        const want = run.steps[k + 1] as NonNullable<(typeof run.steps)[number]>;
        if (want.refusal !== null) {
          const [status, code, err] = await errorOf(r);
          const expected = want.refusal === 'ITEM_NOT_IN_VERSION' ? [404, 'ITEM_NOT_FOUND', undefined] : want.refusal === 'ITEM_LOCKED' || want.refusal === 'EDIT_BLOCKED' ? [409, want.refusal, undefined] : [422, 'EDIT_NOT_ALLOWED', want.refusal];
          assert.deepEqual([status, code, err['reason']], expected, `${id} step ${k + 1}: ${want.refusal}`);
          refusals++;
          continue;
        }
        const view = await viewOf(r);
        n++;
        assert.equal(view.plan?.version, n);
        assert.deepEqual(comparable(await versionAt(n)), comparable(want.plan as RenderedPlan), `${id} step ${k + 1}: the harness's version`);
        // The harness's change list (provider_ref, cost, dates) is part of the API diff (PC-9, v1.2 P9).
        const diff = view.diff_from_parent?.changes ?? [];
        for (const c of want.changes) assert.ok(diff.some((d) => d.item_id === c.item_id && d.field === c.field && JSON.stringify(d.after) === JSON.stringify(c.after)), `${id} step ${k + 1}: ${c.item_id} ${c.field} in the diff`);
        compared++;
      }
    }
    // Versions: E172–E175 (4 moves), E189 (1), E190 (remove, add: 2), E192 (care_physio: 1) = 8. Refusals: E191's 8 steps
    // (visa, hospital_treatment, stay_pre, contingency, care_physio not planned, transfer present, equipment absent,
    // backwards range) and E192's interpreter = 9.
    assert.deepEqual([compared, refusals], [8, 9]);
  });
});

describe('P9 success and the API checks', () => {
  test('MOVE_ITEM_DATE flight_out +1: the contract diff (DIRECT, ANCHOR), Undo available; a lock survives the edit', async () => {
    const { h, cookie, edit } = await planned();
    const lock = await h.api.handle(new Request(`${ORIGIN}/api/v1/plans/${PLAN}/items/it_A_stay_recovery/lock`, { method: 'PUT', headers: { 'content-type': 'application/json', origin: ORIGIN, 'idempotency-key': h.newKey(), cookie }, body: JSON.stringify({ base_version: 1, locked: true }) }));
    assert.equal(lock.status, 200);
    const view = await viewOf(await edit(2, { kind: 'MOVE_ITEM_DATE', item_id: 'it_A_flight_out', date_field: 'start', offset_days: 1 }));
    const changes = view.diff_from_parent?.changes ?? [];
    assert.deepEqual(changes.filter((c) => c.field === 'dates').map((c) => `${c.item_id}:${c.moved_by}`), ['it_A_flight_out:DIRECT', 'it_A_stay_pre:ANCHOR', 'it_A_transfer:ANCHOR']);
    assert.deepEqual(view.diff_from_parent?.cause, { action: 'MOVE_ITEM_DATE', via: 'UI', option_id: 'opt_A', item_id: 'it_A_flight_out', date_field: 'start', new_date: null, offset_days: 1 });
    assert.deepEqual([view.plan?.options[0]?.label_code, view.plan_session.undo], ['CUSTOM', { available: true, restores_version: 2 }]);
    assert.equal(view.plan?.options[0]?.items.find((it) => it.item_id === 'it_A_stay_recovery')?.locked, true, 'the lock is carried over');
    assert.equal(view.plan?.options[0]?.items.find((it) => it.item_id === 'it_A_flight_out')?.edited_by, 'USER');
  });

  test('REMOVE then ADD the transfer: item, provider_ref and cost to and from null; totals come back', async () => {
    const { edit } = await planned();
    const removed = await viewOf(await edit(1, { kind: 'REMOVE_ITEM', item_id: 'it_A_transfer' }));
    assert.deepEqual(removed.diff_from_parent?.changes.filter((c) => c.item_id === 'it_A_transfer').map((c) => `${c.field}:${c.after === null}`), ['item:true', 'provider_ref:true', 'cost:true']);
    const added = await viewOf(await edit(2, { kind: 'ADD_ITEM', item_id: 'it_A_transfer', candidate_id: null }));
    assert.deepEqual(added.diff_from_parent?.cause, { action: 'ADD_ITEM', via: 'UI', option_id: 'opt_A', item_id: 'it_A_transfer', candidate_id: null });
    assert.equal(added.plan?.options[0]?.totals.excl_hospital.low_minor, 162000);
  });

  test('API checks: 409 ITEM_LOCKED, 422 not movable (with reason), 422 IN_THE_PAST, 422 INVALID_RANGE, 404, 400 bodies, 409 VERSION_CONFLICT, replay', async () => {
    const { h, cookie, edit } = await planned();
    for (const [item, reason] of [['it_A_hospital_consult', 'HOSPITAL_DECIDES'], ['it_A_flight_return', 'SET_BY_CLEARANCE'], ['it_A_visa', 'SET_BY_RULES'], ['it_A_contingency', 'NO_DATES']] as const) {
      const [s, c, e] = await errorOf(await edit(1, { kind: 'MOVE_ITEM_DATE', item_id: item, date_field: 'start', offset_days: 1 }));
      assert.deepEqual([s, c, e['reason']], [422, 'EDIT_NOT_ALLOWED', reason], item);
    }
    const [s1, c1, e1] = await errorOf(await edit(1, { kind: 'MOVE_ITEM_DATE', item_id: 'it_A_flight_out', date_field: 'start', new_date: '2027-06-01' }));
    assert.deepEqual([s1, c1, e1['reason']], [422, 'EDIT_NOT_ALLOWED', 'IN_THE_PAST']);
    const [s2, c2, e2] = await errorOf(await edit(1, { kind: 'MOVE_ITEM_DATE', item_id: 'it_A_stay_pre', date_field: 'end', offset_days: -5 }));
    assert.deepEqual([s2, c2, e2['reason']], [422, 'EDIT_NOT_ALLOWED', 'INVALID_RANGE']);
    assert.deepEqual((await errorOf(await edit(1, { kind: 'REMOVE_ITEM', item_id: 'it_A_equipment' }))).slice(0, 2), [404, 'ITEM_NOT_FOUND']);
    for (const [e, path] of [[{ kind: 'MOVE_ITEM_DATE', item_id: 'it_A_flight_out', date_field: 'start' }, '/edit'], [{ kind: 'MOVE_ITEM_DATE', item_id: 'it_A_flight_out', date_field: 'start', offset_days: 61 }, '/edit/offset_days'], [{ kind: 'SWAP', item_id: 'it_A_transfer' }, '/edit/kind'], [{ kind: 'REMOVE_ITEM', item_id: 'transfer' }, '/edit/item_id'], [{ kind: 'REMOVE_ITEM', item_id: 'it_A_transfer', date_field: 'start' }, '/edit']] as const) {
      const [s, c, er] = await errorOf(await edit(1, e));
      assert.deepEqual([s, c, (er['fields'] as { path: string }[]).some((f) => f.path === path)], [400, 'VALIDATION_FAILED', true], JSON.stringify(e));
    }
    assert.deepEqual((await errorOf(await edit(2, { kind: 'REMOVE_ITEM', item_id: 'it_A_transfer' }))).slice(0, 2), [409, 'VERSION_CONFLICT']);
    const key = '01JFZ8Q4W5T7RS9ABCDEF12330';
    const a = await viewOf(await edit(1, { kind: 'REMOVE_ITEM', item_id: 'it_A_transfer' }, { 'idempotency-key': key }));
    const b = await viewOf(await edit(1, { kind: 'REMOVE_ITEM', item_id: 'it_A_transfer' }, { 'idempotency-key': key }));
    assert.deepEqual(b, a);
    const lock = await h.api.handle(new Request(`${ORIGIN}/api/v1/plans/${PLAN}/items/it_A_flight_out/lock`, { method: 'PUT', headers: { 'content-type': 'application/json', origin: ORIGIN, 'idempotency-key': h.newKey(), cookie }, body: JSON.stringify({ base_version: 2, locked: true }) }));
    assert.equal(lock.status, 200);
    assert.deepEqual((await errorOf(await edit(3, { kind: 'MOVE_ITEM_DATE', item_id: 'it_A_flight_out', date_field: 'start', offset_days: 1 }))).slice(0, 2), [409, 'ITEM_LOCKED']);
  });
});

describe('review N-3 (T-045): IN_THE_PAST is judged on the hub\'s date, before the rules', () => {
  test('at 20:00 UTC on 1 Jul it is already 2 Jul in Kolkata: a flight moved to 1 Jul is 422 IN_THE_PAST, and no version is written', async () => {
    const { h, edit } = await planned();
    h.advance(Date.UTC(2027, 6, 1, 20, 0, 0) - h.now());
    const res = await edit(1, { kind: 'MOVE_ITEM_DATE', item_id: 'it_A_flight_out', date_field: 'start', new_date: '2027-07-01' });
    const body = (await res.json()) as { error: { code: string; reason: string } };
    assert.deepEqual([res.status, body.error.code, body.error.reason], [422, 'EDIT_NOT_ALLOWED', 'IN_THE_PAST']);
    assert.equal(await h.store.getVersion('iti_E01_example', 2), null);
    const ok = await edit(1, { kind: 'MOVE_ITEM_DATE', item_id: 'it_A_flight_out', date_field: 'start', new_date: '2027-07-02' });
    assert.equal(ok.status, 200, 'today in Kolkata is not in the past');
  });
});
