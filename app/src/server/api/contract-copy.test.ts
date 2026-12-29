// WP-16 (T-038): the frozen API contract copy is what the API tests check against. Every example validates with the
// app's own WP-02 checker, and every example stream follows the §2.8 rules, including T-035's H-4 rule
// (envelope IDs constant per run), which the T-032b check had missed.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { API_CONTRACTS_DIR, apiChecker, apiContractFiles, byRun, readApiContract, streamProblems, type StreamEvent } from './test-support/api-contracts.ts';

describe('contracts/api-v1.2.5 (API contract v1.2.5 on contracts v1.5.4; T-063)', () => {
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

  test('v1.2.3 (QA T-046, C-48): §2.1 names the adopted versions; §2.8 CHAT lists the PLAN notice of a change block (R-3); §2.5 and P5 answer an emergency with a reused key (R-6); P10 keeps removed services out (R-7); P16 stops P5 and P7 (R-1)', () => {
    const text = readFileSync(join(API_CONTRACTS_DIR, 'api-contract-v1.md'), 'utf8');
    const section = (from: string, to: string) => text.slice(text.indexOf(from), text.indexOf(to, text.indexOf(from)));
    // The title and §2.1 name the current version: checked in the v1.2.4 test below (T-053 repointed them).
    assert.match(text, /`MJ-Contract: api-v1\.2\.3; contracts-v1\.5\.4`\. One schema change/, 'v1.2.3: its changelog line stays');
    const chat = section('| CHAT (P5) |', '| REGENERATE (P7) |');
    assert.match(chat, /change blocks \(`plan_changed` → `option`\+ → `warning`\* → `notice`\(MISSING_DATA_…, PLAN\)\?\)/);
    assert.match(chat, /Only a TURN notice \(a screen, the kill switch, `show_notice`, COORDINATOR_FALLBACK, NO_ALTERNATIVE, CHANGE_FAILED\) ends the reply/);
    assert.match(section('### 2.5 Idempotency', '### 2.6'), /except an EMERGENCY chat turn \(P5\), which is never refused/);
    assert.match(section('**P5 build rules', '### P6'), /a key that holds another request doesn't refuse an emergency \(no 422\)/);
    assert.match(section('**P10 build rules', '### P11'), /\*\*v1\.2\.3 \(R-7, contracts v1\.5\.4 §7\.3, §7\.4\):\*\* the services the patient removed stay removed/);
    assert.match(section('### P16', '### P17'), /\*\*v1\.2\.3 \(R-1\):\*\* P5 and P7 too/);
    const log = section('### v1.2.3 changelog', '### v1.2.2 changelog');
    for (const id of ['R-1', 'R-2', 'R-3', 'R-4', 'R-5', 'R-6', 'R-7']) assert.ok(log.includes(id), id);
  });

  test('v1.2.4 (T-053; C-39, review J-1(b)): its changelog line stays; §2.7 the run budget and the abort signal; the kill switch wins; P5 states which rule wins for an EMERGENCY notice that arrived just before a cancel; P16 aborts the call; §12 shows J-1 closed and J-4 open', () => {
    const text = readFileSync(join(API_CONTRACTS_DIR, 'api-contract-v1.md'), 'utf8');
    const section = (from: string, to: string) => text.slice(text.indexOf(from), text.indexOf(to, text.indexOf(from)));
    // The title, §2.1 and the schemas' $comment name the current version: checked in the v1.2.5 test below (T-063 repointed them).
    assert.match(text, /`MJ-Contract: api-v1\.2\.4; contracts-v1\.5\.4`\. No schema rule changes/, 'v1.2.4: its changelog line stays');
    const budget = section('| `planner.run.budget_s` |', '| `planner.run.buffer_ttl_s` |');
    for (const re of [/v1\.2\.4 \(T-053; C-39, J-1\(b\)\): the run budget/, /One deadline per run covering every model call and retry in it/, /aborted through the transport's abort signal/, /a stored COORDINATOR_FALLBACK version/, /the TURN notice COORDINATOR_FALLBACK/, /an answer that arrives after the abort is never used or stored/, /The kill switch, read before every model call, wins over the budget/]) assert.match(budget, re);
    assert.match(section('| `planner.max_concurrent_generations` |', '| `planner.run.budget_s` |'), /gives it back once, when its pipeline settles\. \*\*v1\.2\.4 \(T-053, J-1\(b\)\):\*\* a cancel, an erasure or the run budget aborts a hung model call/);
    assert.match(section('### 2.10 Kill switch', '### 2.11'), /\*\*v1\.2\.4 \(T-053\):\*\* the run budget \(§2\.7\) is read after the kill switch, before every model call: when both apply, the kill switch wins/);
    const p5 = section('**P5 build rules', '### P6');
    assert.match(p5, /\*\*v1\.2\.4 \(T-053\): an EMERGENCY notice that arrived just before a cancel wins\.\*\*/);
    assert.match(p5, /\*\*except an EMERGENCY `show_notice`\*\*: it is shown \(ALERT, India's number\) and stored/);
    assert.match(p5, /An answer that arrived before the deadline is used: a `show_notice` is still shown, EMERGENCY as an ALERT \(X-1\)/);
    assert.match(section('### P16', '### P17'), /\*\*v1\.2\.4 \(T-053, J-1\(b\) closed\):\*\* the cancel aborts a model call in flight through the transport's abort signal/);
    const gaps = text.slice(text.indexOf('## 12. Gaps'));
    assert.match(gaps, /Hard gate before WP-13, the first live model call \(v1\.1\.1, J-1; C-39\):.*\*\*Closed in v1\.2\.4 \(T-053\):\*\*/);
    assert.match(gaps, /Go-live condition \(v1\.1\.1, J-4; C-39\):.*\*\*Still open in v1\.2\.4\*\*/);
    const log = section('### v1.2.4 changelog', '### v1.2.3 changelog');
    for (const id of ['J-1(b)', 'R-1', 'X-1', 'C-39']) assert.ok(log.includes(id), id);
    for (const file of apiContractFiles('schemas')) assert.match(String((readApiContract(`schemas/${file}`) as { $comment: string }).$comment), /; v1\.2\.4: no schema rule changes; the run budget and the abort signal are behaviour, J-1\(b\);/, file);
  });

  test('v1.2.4 with the T-057 fix pass: where the budget starts (decision (b)); what is bounded (U-1); the two new settings; P16\'s "too late" for any outcome (U-6); CHAT stopped-call entries numbered (U-8); P13 keeps validation (SG-7)', () => {
    const text = readFileSync(join(API_CONTRACTS_DIR, 'api-contract-v1.md'), 'utf8');
    const section = (from: string, to: string) => text.slice(text.indexOf(from), text.indexOf(to, text.indexOf(from)));
    const budget = section('| `planner.run.budget_s` |', '| `planner.run.buffer_ttl_s` |');
    assert.match(budget, /^\| `planner\.run\.budget_s` \| 60 \(1–600\) \|/);
    assert.match(budget, /\*\*Where it starts \(T-057, decision \(b\)\):\*\* a compose run \(P1's compose attempts, the P10 recompose\) from the run's start; a P5 turn .* from their first model call, because their FALLBACK `done` requires `model_called` true/);
    assert.match(budget, /also when the budget was spent before the first call \(then `model_called` false, as the kill switch's hand-off\)/);
    assert.match(budget, /\*\*What is bounded \(T-057, U-1\):\*\* the budget bounds model calls; the run itself is bounded by its watchdog/);
    assert.match(budget, /the server ends it with `error` INTERNAL_ERROR \(retryable; any open `tool_status` closes FAILED first\), its slot back/);
    assert.match(budget, /statement timeout with the Postgres store \(T-052\)/);
    assert.match(section('| `planner.run.grace_s` |', '| `planner.run.buffer_ttl_s` |'), /^\| `planner\.run\.grace_s` \| 2 \(1–60\) \|[^\n]*\n\| `planner\.kill_switch\.read_timeout_s` \| 2 \(1–30\) \|/);
    assert.match(section('### 2.10 Kill switch', '### 2.11'), /a flag read with no answer within `planner\.kill_switch\.read_timeout_s` counts as unreadable: on, alerted/);
    const p16 = section('### P16', '### P17');
    assert.match(p16, /\*\*"Too late" \(T-057, U-6\):\*\* a cancel that lands while a run's closing rows or its version are being stored is too late for \*\*any\*\* outcome/);
    assert.match(p16, /So after "Stop", the UI accepts whatever `done` the run sends/);
    assert.doesNotMatch(p16, /is discarded when it returns and traced then/, 'U-6 (b): a transport that ignores its signal is ended by the client at the abort');
    assert.match(section('| P5 | USER row every turn', '| P7 |'), /`\{call, attempt, cause\}`/);
    assert.match(section('| P13 | Deleted', '| P14 |'), /`validation\.aborted` and `validation\.attempts\[\]\.aborted`, codes and counts only, is kept/);
    const log = section('### v1.2.4 changelog', '### v1.2.3 changelog');
    for (const id of ['U-1', 'U-2', 'U-3', 'U-4', 'U-6', 'U-8', 'decision (b)']) assert.ok(log.includes(id), id);
  });

  test('v1.2.5 (T-063; F-45, F-46, C-57, C-58): the title, §2.1 and the schemas name v1.2.5; W-2 in P5 and P16; W-5 in §2.7, §2.8, P5 and P7; V-5 in §2.8; V-7 in §2.10; the changelog cites each', () => {
    const text = readFileSync(join(API_CONTRACTS_DIR, 'api-contract-v1.md'), 'utf8');
    const section = (from: string, to: string) => text.slice(text.indexOf(from), text.indexOf(to, text.indexOf(from)));
    assert.ok(text.startsWith('# MedJourney API contract v1.2.5: planner first\n'));
    assert.match(section('### 2.1 Transport', '### 2.2'), /`MJ-Contract: api-v1\.2\.5; contracts-v1\.5\.4` \(v1\.2\.5\)/);
    for (const file of apiContractFiles('schemas')) assert.match(String((readApiContract(`schemas/${file}`) as { $comment: string }).$comment), /^api-v1\.2\.5 \(T-063, 30 Dec 2026\) on planner contracts v1\.5\.4 \(v1\.2\.5: no schema rule changes;/, file);
    const budget = section('| `planner.run.budget_s` |', '| `planner.run.grace_s` |');
    assert.match(budget, /an answer that arrives after the abort is never used or stored, .*\*\*v1\.2\.5 \(W-5; F-46 \(1\), C-57\): one exception\.\*\* A P5 chat call's late answer that carries an EMERGENCY `show_notice` still shows its ALERT before the route's fallback/);
    assert.match(budget, /P7 and a P5 change's regenerate calls read structured output only, so their answers carry no notice/);
    const chat = section('| CHAT (P5) |', '| REGENERATE (P7) |');
    assert.match(chat, /\*\*v1\.2\.5 \(V-5\):\*\* a turn stopped before its USER row is stored sends only its terminal event: `error` \(the watchdog\) or `done` CANCELLED \(P16 plus the cancel grace\)/);
    assert.match(chat, /\*\*v1\.2\.5 \(W-5\):\*\* the ALERT of an EMERGENCY `show_notice` in an answer the budget discarded ends the model phase, and the TURN COORDINATOR_FALLBACK notice follows it at once, once, before `done`/);
    assert.match(section('### 2.10 Kill switch', '### 2.11'), /\*\*v1\.2\.5 \(V-7; F-46 \(2\), C-58\):\*\* so does an answer that is not a boolean .*: the kill switch is on, with a FLAG_STORE_ERROR alert \(codes only; the value is never logged\)\. `true` means on and `false` means off\./);
    const p5 = section('**P5 build rules', '### P6');
    assert.match(p5, /\*\*v1\.2\.5 \(W-2; C-57, C-58\): the ALERT first, then its row\.\*\* .*its NOTICE row is then stored while the run is still open\. If the server has already ended the run .*, or the write fails, the row is refused, a STORE_ERROR alert is raised \(never thrown\), and P6 .* may lack it/);
    assert.match(p5, /Only EMERGENCY goes out before its row: every other notice and the reply are sent once their rows are stored\. This is the model route's counterpart of the screened route's rule above/);
    assert.match(p5, /\*\*v1\.2\.5 \(W-5; F-46 \(1\), C-57, C-58\): an EMERGENCY in an answer the budget discarded is still shown\.\*\*/);
    assert.match(p5, /Nothing else in that answer is used: no reply, no other notice, no change, no tool round\. The call stays a stopped call \(`aborted` BUDGET, its usage\)/);
    assert.match(p5, /\*\*the ALERT → `notice` COORDINATOR_FALLBACK \(TURN\) → `done` NO_CHANGE FALLBACK\*\* \(`model_called` true\), with both NOTICE rows; after a stored change, \*\*the ALERT → `done` VERSION_CREATED\*\*/);
    assert.match(p5, /\*\*With a cancel, C-54 gives the ending \(above\):\*\* .*a P16 that lands after a discarded EMERGENCY answer came back is too late for it/);
    assert.match(section('### P7', '### P8'), /\*\*v1\.2\.5 \(W-5\):\*\* the regenerate route reads structured output \(RegenerateItem\.v1\) and offers the model no tools, so no P7 answer, nor the answer of a P5 change's regenerate call, carries a `show_notice`/);
    assert.match(section('### P16', '### P17'), /\*\*v1\.2\.5 \(W-2\):\*\* it is sent as an ALERT first and its NOTICE row stored while the run is still open; .*Only EMERGENCY goes out before its row/);
    const log = section('### v1.2.5 changelog', '### v1.2.4 changelog');
    assert.match(log, /`MJ-Contract: api-v1\.2\.5; contracts-v1\.5\.4`\. No schema rule changes/);
    const rows = log.split('\n').filter((l) => /^\| \d \|/.test(l));
    assert.deepEqual(rows.map((l) => (l.match(/\*\*(W-2|W-5|V-5|V-7)\*\*/) ?? [])[1]), ['W-2', 'W-5', 'V-5', 'V-7'], 'one line per change, each citing its finding');
    for (const l of rows) assert.match(l, /C-5[78]/, 'each line cites C-57 or C-58');
  });

  test('v1.2.5 stream checker (V-5, W-5): a CHAT turn stopped before its USER row sends only `error` or `done` CANCELLED; a discarded answer\'s EMERGENCY ALERT may be followed by the TURN fallback notice; near-misses refused', () => {
    const ev = (seq: number, type: string, data: Record<string, unknown>): StreamEvent => ({ plan_id: 'pln_SYN_v5', run_id: 'run_SYN_v5', run_kind: 'CHAT', seq, type, data });
    const stream = (...list: [string, Record<string, unknown>][]) => list.map(([type, data], i) => ev(i + 1, type, data));
    const error = ['error', { code: 'INTERNAL_ERROR', retryable: true, retry_after_s: null }] as [string, Record<string, unknown>];
    const cancelled = ['done', { result: 'CANCELLED', no_change_reason: null, model_called: false }] as [string, Record<string, unknown>];
    const user = ['message', { role: 'USER' }] as [string, Record<string, unknown>];
    const notice = (code: string, scope = 'TURN') => ['notice', { code, scope }] as [string, Record<string, unknown>];
    const fallbackDone = ['done', { result: 'NO_CHANGE', no_change_reason: 'FALLBACK', model_called: true }] as [string, Record<string, unknown>];
    // V-5: the two accepted terminal-only streams.
    assert.deepEqual(streamProblems(stream(error)), [], 'the watchdog: error alone');
    assert.deepEqual(streamProblems(stream(cancelled)), [], 'P16 + the cancel grace: done CANCELLED alone');
    // V-5 near-misses: still refused.
    assert.match(streamProblems(stream(['done', { result: 'NO_CHANGE', no_change_reason: 'ANSWERED', model_called: true }])).join(), /a CHAT run starts with message\(USER\)/, 'a lone done that is not CANCELLED');
    assert.match(streamProblems(stream(notice('HEALTH_DETAIL_REMINDER'), cancelled)).join(), /a CHAT run starts with message\(USER\)/, 'done CANCELLED after anything but message(USER)');
    // W-5: the ALERT, then the TURN fallback notice, then done.
    assert.deepEqual(streamProblems(stream(user, notice('EMERGENCY'), notice('COORDINATOR_FALLBACK'), fallbackDone)), []);
    // W-5 near-misses: still refused.
    assert.match(streamProblems(stream(user, notice('EMERGENCY'), notice('CLINICAL_QUESTION'), fallbackDone)).join(), /notice at seq 3 follows the event that ended the turn/, 'another notice after the ALERT');
    assert.match(streamProblems(stream(user, notice('COORDINATOR_FALLBACK'), notice('EMERGENCY'), fallbackDone)).join(), /notice at seq 3 follows the event that ended the turn/, 'the ALERT after the fallback');
    assert.match(streamProblems(stream(user, notice('EMERGENCY'), notice('COORDINATOR_FALLBACK'), notice('COORDINATOR_FALLBACK'), fallbackDone)).join(), /notice at seq 4 follows the event that ended the turn/, 'a second fallback notice');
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
