// Review X-5 (T-045; contracts v1.5.2 §5.2 rule 4, CandidateSet.v1): the record-text screen at the planner's entry.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CandidateSet } from '../contracts/types/candidate-set.ts';
import { clone, readContract } from '../test-support/contracts.ts';
import { badRecordText, screenRecordText } from './record-text.ts';

const CS = readContract('examples/CandidateSet.E01.json') as CandidateSet;

describe('review X-5: record strings the plan shows hold no bracket character', () => {
  it('a clean candidate set passes unchanged (the same object)', () => {
    const r = screenRecordText(CS);
    assert.deepEqual([r.candidateSet === CS, r.dropped, r.blocking], [true, [], []]);
  });

  it('an ASCII bracket, a look-alike or an NFKC compatibility form in a name, a hub city or an in-person location is caught', () => {
    for (const s of ['Test Stay [T01]', 'Test Stay 【T01】', 'Test Stay ［T01］', 'Test {Stay}', 'Kol﹛kata']) assert.equal(badRecordText(s), true, s);
    for (const s of ['Test Stay T01 (synthetic)', 'Kolkata', null, undefined]) assert.equal(badRecordText(s), false, String(s));
  });

  it('optional records and a visa rule with a bad location are left out; a bad hub city or travel agent blocks (the coordinator hand-off)', () => {
    const cs = clone(CS);
    (cs.stays.find((s) => s.id === 'stay_ccu_T01') as { display_name: string }).display_name = 'Test Stay [T01] (synthetic)';
    (cs.transfer_operators[0] as { display_name: string }).display_name = 'Cabs 【T01】';
    (cs.hospitals.find((h) => h.id === 'hosp_ccu_T03') as { display_name: string }).display_name = 'Test {Hospital} T03';
    (cs.visa_rule as { in_person_location: string | null }).in_person_location = 'Embassy ［Dhaka］';
    const r = screenRecordText(cs);
    assert.deepEqual(r.dropped.map((d) => `${d.kind}:${d.id}`), [`hospitals:hosp_ccu_T03`, 'stays:stay_ccu_T01', `transfer_operators:${cs.transfer_operators[0]?.id}`, `visa_rule:${cs.visa_rule?.id}`]);
    assert.equal(r.candidateSet.stays.some((s) => s.id === 'stay_ccu_T01'), false);
    assert.equal(r.candidateSet.hospitals.some((h) => h.id === 'hosp_ccu_T03'), false);
    assert.equal(r.candidateSet.visa_rule, null, 'the route reads as not known (a coordinator)');
    assert.equal(cs.stays.some((s) => s.id === 'stay_ccu_T01'), true, 'the input is not changed');
    assert.deepEqual(r.blocking, []);
    const hub = clone(CS);
    (hub.hub as { city: string }).city = 'Kol【kata】';
    (hub.travel_agents[0] as { display_name: string }).display_name = 'Agent [T01]';
    assert.deepEqual(screenRecordText(hub).blocking.map((b) => `${b.kind}:${b.id}`), [`travel_agents:${hub.travel_agents[0]?.id}`, 'hub:CCU']);
  });
});
