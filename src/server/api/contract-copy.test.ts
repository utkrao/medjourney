// WP-16 (T-038): the frozen API contract copy is what the API tests check against. Every example validates with the
// app's own WP-02 checker, and every example stream follows the §2.8 rules, including T-035's H-4 rule
// (envelope IDs constant per run), which the T-032b check had missed.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { API_CONTRACTS_DIR, apiChecker, apiContractFiles, byRun, readApiContract, streamProblems, type StreamEvent } from './test-support/api-contracts.ts';

describe('contracts/api-v1.2.2 (API contract v1.2.2 on contracts v1.5.3; T-042 fix pass)', () => {
  test('the checker loads PlanEvent, PlanDiff and PlanView next to contracts v1.5', () => {
    for (const id of ['PlanEvent.v1.json', 'PlanDiff.v1.json', 'PlanView.v1.json', 'PlanVersionList.v1.json', 'PlanMessageList.v1.json', 'RenderedPlan.v1.json']) assert.ok(apiChecker.ids.includes(id), id);
  });

  test('every example validates against its schema (each event of a stream file)', () => {
    let instances = 0;
    for (const file of apiContractFiles('examples')) {
      const schema = `${file.split('.')[0]}.v1.json`;
      const data = readApiContract(`examples/${file}`);
      for (const [i, item] of (Array.isArray(data) ? data : [data]).entries()) {
        assert.deepEqual(apiChecker.check(schema, item), [], `${file}[${i}]`);
        instances++;
      }
    }
    assert.equal(instances, 60, '53 events, 2 diffs, 3 versions, 2 views (T-035 §4)');
  });

  test('every example run follows the stream rules; H-4: run_E78_create now names one plan', () => {
    let runs = 0;
    for (const file of apiContractFiles('examples').filter((f) => f.startsWith('PlanEvent.'))) {
      for (const run of byRun(readApiContract(`examples/${file}`) as StreamEvent[])) {
        assert.deepEqual(streamProblems(run), [], `${file} ${run[0]?.run_id}`);
        runs++;
      }
    }
    assert.equal(runs, 11, 'T-035 §4: 11 streams');
    const e78 = (readApiContract('examples/PlanEvent.misc-events.json') as StreamEvent[]).filter((e) => e.run_id === 'run_E78_create');
    assert.deepEqual(e78.map((e) => e.plan_id), ['pln_E78_example', 'pln_E78_example']);
  });

  test('v1.1.1 (T-039 J-1, J-4, J-6): the contract carries the retry rule (§2.5) and the two gates (§12)', () => {
    const text = readFileSync(join(API_CONTRACTS_DIR, 'api-contract-v1.md'), 'utf8');
    const section = (from: string, to: string) => text.slice(text.indexOf(from), text.indexOf(to, text.indexOf(from)));
    assert.match(section('### 2.5 Idempotency', '### 2.6'), /A retry after a failure uses a new key \(v1\.1\.1, J-6\)/);
    const gaps = text.slice(text.indexOf('## 12. Gaps'));
    assert.match(gaps, /Hard gate before WP-13, the first live model call \(v1\.1\.1, J-1; C-39\):\*\* `planner\.run\.budget_s`.*abort signal/);
    assert.match(gaps, /Go-live condition \(v1\.1\.1, J-4; C-39\):\*\* the anonymous daily limit/);
    assert.match(text, /MJ-Contract` stays `api-v1\.1; contracts-v1\.4`/, 'documentation only: the wire version is unchanged');
  });

  test('v1.2.1 (T-047 hand-off 4): every no-bracket pattern refuses the 26 look-alike brackets too (contracts §5.2 rule 4)', () => {
    const turn = readApiContract('examples/PlanEvent.E29-chat-cheaper-stay-turn.json') as StreamEvent[];
    const reply = turn.find((e) => e.type === 'message' && e.data['role'] === 'ASSISTANT') as StreamEvent;
    assert.deepEqual(apiChecker.check('PlanEvent.v1.json', reply), []);
    const view = readApiContract('examples/PlanView.E01-v2-move-flight-out.json') as { plan: { rendered: { clarifying_questions: string[] } } };
    for (const bracket of ['[', '}', '\uFF3B', '\u3010', '\u27E6', '\u2983', '\uFE5D']) {
      const ch = JSON.parse(`"${bracket}"`) as string;
      assert.notDeepEqual(apiChecker.check('PlanEvent.v1.json', { ...reply, data: { ...reply.data, text: `A stay ${ch}x is near.` } }), [], `PlanEvent message with ${bracket}`);
      const v = structuredClone(view);
      v.plan.rendered.clarifying_questions = [`Which dates ${ch}suit you?`];
      assert.notDeepEqual(apiChecker.check('PlanView.v1.json', v), [], `PlanView question with ${bracket}`);
    }
    const text = readFileSync(join(API_CONTRACTS_DIR, 'api-contract-v1.md'), 'utf8');
    assert.match(text, /`MJ-Contract: api-v1\.2\.2; contracts-v1\.5\.3`/, 'v1.2.2: §2.1 catches up with the adopted contracts');
  });

  test('the stream checker catches the H-4 defect and the order rules', () => {
    const run = readApiContract('examples/PlanEvent.E124-coordinator-fallback-stream.json') as StreamEvent[];
    const h4 = run.map((e, i) => (i === 0 ? { ...e, plan_id: 'pln_E77_example' } : e));
    assert.match(streamProblems(h4).join(), /plan_id differs at seq 2 \(H-4/);
    const swapped = [run[0], run[4], run[1], run[2], run[3], run[5]].map((e, i) => ({ ...(e as StreamEvent), seq: i + 1 }));
    assert.match(streamProblems(swapped).join(), /progress at seq 3 comes after a later kind/);
    assert.match(streamProblems(run.slice(0, 5)).join(), /exactly one terminal event, last/);
    assert.match(streamProblems([...run.slice(0, 4), run[0] as StreamEvent, run[5] as StreamEvent].map((e, i) => ({ ...e, seq: i + 1 }))).join(), /repeats or goes back/);
  });
});
