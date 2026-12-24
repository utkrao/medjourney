// WP-16 part 2 (T-042b): P11 `POST /api/v1/plans/{plan_id}/undo` (API v1.2 §4 P11, §3 undo.available, §2.11).

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { RenderedPlan } from '../../core/contracts/types/rendered-plan.ts';
import { endTurn } from '../../llm/test-support/recordings.ts';
import { apiChecker } from './test-support/api-contracts.ts';
import { apiHarness, compE01, cookieOf, E01_IDS, ORIGIN } from './test-support/harness.ts';
import { readEvents } from './test-support/sse.ts';
import type { PlanView } from './types.ts';

const PLAN = 'pln_E01_example';

async function planned() {
  const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }], ids: E01_IDS });
  const res = await h.create();
  const cookie = cookieOf(res);
  await readEvents(res.body);
  return {
    h,
    cookie,
    edit: (base: number, e: Record<string, unknown>) => h.post(`/api/v1/plans/${PLAN}/edits`, { base_version: base, edit: e }, { cookie }),
    undo: (base: number, headers: Record<string, string> = {}) => h.post(`/api/v1/plans/${PLAN}/undo`, { base_version: base }, { cookie, ...headers }),
    lock: (base: number, item: string, locked: boolean) => h.api.handle(new Request(`${ORIGIN}/api/v1/plans/${PLAN}/items/${item}/lock`, { method: 'PUT', headers: { 'content-type': 'application/json', origin: ORIGIN, 'idempotency-key': h.newKey(), cookie }, body: JSON.stringify({ base_version: base, locked }) })),
  };
}

async function viewOf(res: Response): Promise<PlanView> {
  assert.equal(res.status, 200, res.status === 200 ? '' : await res.clone().text());
  const view = (await res.json()) as PlanView;
  assert.deepEqual(apiChecker.check('PlanView.v1.json', view), []);
  return view;
}

const content = (p: RenderedPlan | null) => p?.options.map((o) => ({ label: o.label_code, totals: { ...o.totals, computed_at: null }, items: o.items.map((it) => [it.item_id, it.provider_ref, it.dates, it.cost, it.locked, it.edited_by]) }));

describe('P11 · undo', () => {
  test('after a move: version 3 restores version 1\'s content and labels; cause UNDO; not undoable; Undo off until the next change', async () => {
    const { h, edit, undo } = await planned();
    await viewOf(await edit(1, { kind: 'MOVE_ITEM_DATE', item_id: 'it_A_flight_out', date_field: 'start', offset_days: 1 }));
    const v3 = await viewOf(await undo(2));
    const v1 = (await h.store.getVersion('iti_E01_example', 1))?.plan as RenderedPlan;
    assert.deepEqual(content(v3.plan), content(v1));
    assert.equal(v3.plan?.options[0]?.label_code, 'BALANCED', 'the parent\'s label comes back (§2.11)');
    assert.deepEqual(v3.diff_from_parent?.cause, { action: 'UNDO', via: 'UI', undoes_version: 2, restores_version: 1 });
    assert.deepEqual([v3.diff_from_parent?.undoable, v3.plan_session.undo], [false, { available: false, restores_version: null }]);
    assert.deepEqual(v3.diff_from_parent?.changes.filter((c) => c.field === 'dates').map((c) => c.item_id), ['it_A_flight_out', 'it_A_stay_pre', 'it_A_transfer']);
    assert.deepEqual((await h.store.getVersion('iti_E01_example', 3))?.working_set, (await h.store.getVersion('iti_E01_example', 1))?.working_set, 'the parent\'s working set');
    const after = await viewOf(await edit(3, { kind: 'REMOVE_ITEM', item_id: 'it_A_transfer' }));
    assert.deepEqual(after.plan_session.undo, { available: true, restores_version: 3 });
  });

  test('a lock is undone too (the restored version\'s own marks); a remove is undone with item, provider_ref and cost back', async () => {
    const { lock, edit, undo } = await planned();
    await viewOf(await lock(1, 'it_A_transfer', true));
    const unlocked = await viewOf(await undo(2));
    assert.equal(unlocked.plan?.options[0]?.items.find((it) => it.item_id === 'it_A_transfer')?.locked, false);
    await viewOf(await edit(3, { kind: 'REMOVE_ITEM', item_id: 'it_A_transfer' }));
    const back = await viewOf(await undo(4));
    assert.deepEqual(back.diff_from_parent?.changes.filter((c) => c.item_id === 'it_A_transfer').map((c) => `${c.field}:${c.before === null}`), ['item:true', 'provider_ref:true', 'cost:true']);
  });

  test('409 UNDO_NOT_AVAILABLE on version 1 and after an undo; 409 VERSION_CONFLICT; 400 body; the same key replays', async () => {
    const { edit, undo } = await planned();
    const code = async (r: Response) => [r.status, ((await r.json()) as { error: { code: string } }).error.code];
    assert.deepEqual(await code(await undo(1)), [409, 'UNDO_NOT_AVAILABLE']);
    await viewOf(await edit(1, { kind: 'REMOVE_ITEM', item_id: 'it_A_transfer' }));
    assert.deepEqual(await code(await undo(1)), [409, 'VERSION_CONFLICT']);
    const key = '01JFZ8Q4W5T7RS9ABCDEF12340';
    const a = await viewOf(await undo(2, { 'idempotency-key': key }));
    assert.deepEqual(await viewOf(await undo(2, { 'idempotency-key': key })), a);
    assert.deepEqual(await code(await undo(3)), [409, 'UNDO_NOT_AVAILABLE']);
  });
});
