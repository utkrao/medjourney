// Review X-5 (T-045, pre-existing; contracts v1.5.2 §5.2 rule 4): a bracket in a record's shown text never ends a create
// run in a stream error. The record is refused at the planner's entry: left out (a stay), or the coordinator hand-off
// when the run can't do without it (the hub city). Every event valid; an alert of codes; the trace names the record.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { CandidateSet } from '../../core/contracts/types/candidate-set.ts';
import type { OptionSets } from '../../core/contracts/types/option-sets.ts';
import { clone } from '../../core/test-support/contracts.ts';
import { endTurn } from '../../llm/test-support/recordings.ts';
import { runPlanPipeline } from '../planner/pipeline.ts';
import { harness as pipelineHarness, referenceComposition } from '../planner/test-support/harness.ts';
import { apiChecker, streamProblems } from './test-support/api-contracts.ts';
import { configWith } from './test-support/config.ts';
import { apiHarness, csE01, requestE01 } from './test-support/harness.ts';
import { readEvents } from './test-support/sse.ts';

/** P1 on a candidate set, the model answering with the reference composition of that set's own option sets. */
async function create(cs: CandidateSet) {
  const probe = pipelineHarness({ recordings: [{ route: 'compose', response: endTurn({}) }], countryConfig: cs, candidates: cs });
  const os = (await runPlanPipeline(clone(requestE01), probe.deps, configWith().pipeline)).optionSets as OptionSets | null;
  const h = apiHarness({ countryConfig: cs, candidates: cs, recordings: [{ route: 'compose', response: endTurn(os === null ? {} : referenceComposition(os)) }] });
  const res = await h.create();
  const list = await readEvents(res.body);
  await h.api.idle();
  for (const e of list) assert.deepEqual(apiChecker.check('PlanEvent.v1.json', e), [], `${e.type} at seq ${e.seq}`);
  assert.deepEqual(streamProblems(list), []);
  return { h, list, plan: list[0]?.plan_id as string };
}

describe('review X-5: record text at the planner\'s entry', () => {
  test('a stay named "Test Stay [T01] (synthetic)": the plan is made without it (no stream error); an alert; the trace names it', async () => {
    const cs = clone(csE01);
    (cs.stays.find((s) => s.id === 'stay_ccu_T01') as { display_name: string }).display_name = 'Test Stay [T01] (synthetic)';
    const { h, list, plan } = await create(cs);
    const done = list.at(-1);
    assert.deepEqual([done?.type, (done?.data as { outcome: string }).outcome], ['done', 'PLAN'], 'never a stream error');
    const v1 = await h.store.getVersion((await h.store.getItinerary(plan))?.id as string, 1);
    assert.equal(JSON.stringify(v1?.plan).includes('[T01]'), false);
    assert.equal(v1?.plan.options.some((o) => o.items.some((i) => i.provider_ref === 'stay_ccu_T01')), false, 'the stay is left out');
    assert.deepEqual(h.alerts.map((a) => [a.code, a.error]), [['RECORD_TEXT', 'RecordTextError']]);
    const trace = (await h.store.listTraces(plan))[0];
    assert.deepEqual((trace?.flags as { records_refused: unknown }).records_refused, [{ kind: 'stays', id: 'stay_ccu_T01' }]);
  });

  test('a hub city with 【 can\'t be left out: the coordinator hand-off (a COORDINATOR_FALLBACK version, no model call), never a stream error', async () => {
    const cs = clone(csE01);
    (cs.hub as { city: string }).city = 'Kol【kata】';
    const { h, list } = await create(cs);
    const done = list.at(-1)?.data as { outcome: string; model_called: boolean };
    assert.deepEqual([list.at(-1)?.type, done.outcome, done.model_called], ['done', 'COORDINATOR_FALLBACK', false]);
    assert.ok(list.some((e) => e.type === 'notice' && (e.data as { code: string }).code === 'COORDINATOR_FALLBACK'));
    assert.deepEqual(h.alerts.map((a) => a.code).sort(), ['PROJECTION_ERROR', 'RECORD_TEXT']);
  });
});
