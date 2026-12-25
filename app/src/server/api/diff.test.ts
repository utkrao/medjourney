// WP-16 part 2 (T-042b): the diff engine (API v1.2 §6). It reproduces the contract's worked diffs from their two
// versions, and every diff it makes validates against PlanDiff.v1.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { RenderedPlan } from '../../core/contracts/types/rendered-plan.ts';
import { clone, readContract } from '../../core/test-support/contracts.ts';
import { planDiff } from './diff.ts';
import { apiChecker, readApiContract } from './test-support/api-contracts.ts';
import type { PlanDiff } from './types.ts';

const v1 = readContract('examples/RenderedPlan.E01.json') as RenderedPlan;

describe('planDiff (API §6)', () => {
  test('MOVE_ITEM_DATE: reproduces PlanDiff.E01-move-flight-out.json from version 1 and the v2 example, byte for byte', () => {
    const v2 = readApiContract('examples/RenderedPlan.E01-v2-move-flight-out.client.json') as RenderedPlan;
    const want = readApiContract('examples/PlanDiff.E01-move-flight-out.json') as PlanDiff;
    const got = planDiff({ parent: v1, child: v2, cause: want.cause, created_at: want.created_at, undoable: true, moved: new Map([['it_A_flight_out', 'DIRECT'], ['it_A_stay_pre', 'ANCHOR'], ['it_A_transfer', 'ANCHOR']]) });
    assert.deepEqual(got, want);
    assert.deepEqual(apiChecker.check('PlanDiff.v1.json', got), []);
  });

  test('a removed item gives item, provider_ref and cost to null; an added one the reverse; a changed lock and flags carry their words', () => {
    const child = clone(v1);
    Object.assign(child, { version: 2, parent_version: 1, created_by: 'USER' });
    const a = child.options[0] as RenderedPlan['options'][number];
    const ra = child.rendered.options[0] as RenderedPlan['rendered']['options'][number];
    a.items = a.items.filter((it) => it.item_id !== 'it_A_transfer');
    ra.items = ra.items.filter((it) => it.item_id !== 'it_A_transfer');
    (a.items.find((it) => it.item_id === 'it_A_stay_pre') as RenderedPlan['options'][number]['items'][number]).flags = ['CONFLICT', 'STALE_DATA'];
    const d = planDiff({ parent: v1, child, cause: { action: 'REMOVE_ITEM', via: 'UI', option_id: 'opt_A', item_id: 'it_A_transfer' }, created_at: '2027-07-01T05:00:00Z', undoable: true });
    assert.deepEqual(d.changes.map((c) => `${c.item_id}:${c.field}:${c.after === null ? 'null' : 'v'}`), ['it_A_stay_pre:flags:v', 'it_A_transfer:item:null', 'it_A_transfer:provider_ref:null', 'it_A_transfer:cost:null']);
    assert.equal(d.changes[0]?.after_text, 'Needs attention · Needs re-checking');
    assert.equal(d.changes[1]?.before_text, (v1.rendered.options[0]?.items.find((r) => r.item_id === 'it_A_transfer'))?.title);
    assert.equal((d.changes[1]?.before as { explain: { text_template: unknown } }).explain.text_template, null, 'the client projection (C-20)');
    assert.deepEqual(apiChecker.check('PlanDiff.v1.json', d), []);
    const back = planDiff({ parent: child, child: { ...clone(v1), version: 3, parent_version: 2, created_by: 'USER' }, cause: { action: 'ADD_ITEM', via: 'UI', option_id: 'opt_A', item_id: 'it_A_transfer', candidate_id: null }, created_at: '2027-07-01T05:01:00Z', undoable: true });
    assert.deepEqual(back.changes.filter((c) => c.item_id === 'it_A_transfer').map((c) => `${c.field}:${c.before === null ? 'null' : 'v'}`), ['item:null', 'provider_ref:null', 'cost:null']);
    assert.deepEqual(apiChecker.check('PlanDiff.v1.json', back), []);
  });
});
