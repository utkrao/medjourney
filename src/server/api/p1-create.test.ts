// WP-16 part 1 (T-038): P1 `POST /api/v1/plans` on the WP-08 pipeline and the WP-10 replay transport.
// Every event is checked against PlanEvent.v1 with the WP-02 checker and against the §2.8 stream rules.
// Success paths: E01 (byte-for-byte with the example stream after timestamps; the stored RenderedPlan deep-equals
// the pipeline's output), E124 (COORDINATOR_FALLBACK), the kill switch, screen stops, H-1 on E184, the ProjectionError
// hand-off. Then every documented error, idempotency, the daily limit and back-pressure.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { CandidateSet } from '../../core/contracts/types/candidate-set.ts';
import type { OptionSets } from '../../core/contracts/types/option-sets.ts';
import type { PlanRequest } from '../../core/contracts/types/plan-request.ts';
import type { RenderedPlan } from '../../core/contracts/types/rendered-plan.ts';
import { clone, readContract } from '../../core/test-support/contracts.ts';
import { EVALS_SKIP, readEval } from '../../core/test-support/planner-evals.ts';
import { deps as validatorDeps } from '../../core/test-support/validator-deps.ts';
import { endTurn } from '../../llm/test-support/recordings.ts';
import { runPlanPipeline } from '../planner/pipeline.ts';
import { harness as pipelineHarness, referenceComposition } from '../planner/test-support/harness.ts';
import { isoAt } from './http.ts';
import { createMemoryStore } from './memory-store.ts';
import { apiChecker, readApiContract, streamProblems } from './test-support/api-contracts.ts';
import { MJ_CONTRACT } from './config.ts';
import { configWith } from './test-support/config.ts';
import { apiHarness, bodyE01, compE01, cookieOf, csE01, E01_IDS, gate, requestE01, T0 } from './test-support/harness.ts';
import { readEvents } from './test-support/sse.ts';
import type { PlanEvent } from './types.ts';

const injection = readContract('examples/invalid/PlanComposition.E27-injection.json');

/** Reads a stream to its end; asserts every event is PlanEvent.v1-valid and the run follows the §2.8 rules. */
async function checkedEvents(res: Response): Promise<PlanEvent[]> {
  assert.equal(res.status, 200);
  const events = await readEvents(res.body);
  for (const e of events) assert.deepEqual(apiChecker.check('PlanEvent.v1.json', e), [], `${e.type} at seq ${e.seq}`);
  assert.deepEqual(streamProblems(events), []);
  return events;
}

/** An event without its clock values (`at`; an option's `totals.computed_at`). */
function untimed(e: PlanEvent): PlanEvent {
  const c = clone(e) as PlanEvent & { at?: string };
  delete c.at;
  if (c.type === 'option') ((c.data as { option: RenderedPlan['options'][number] }).option.totals as { computed_at: string }).computed_at = '<timestamp>';
  return c;
}

const kinds = (events: PlanEvent[]) => events.map((e) => (e.type === 'notice' ? `notice:${(e.data as { code: string }).code}` : e.type));

/** Every error body: code, retryable, request_id, and the code's own members only (API §2.6). */
async function errorOf(res: Response): Promise<Record<string, unknown>> {
  const body = (await res.json()) as { error: Record<string, unknown> };
  assert.match(String(body.error['request_id']), /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal(res.headers.get('set-cookie'), null, 'no device cookie unless a plan was made');
  return body.error;
}

describe('P1 success: E01 end to end through the API', () => {
  test('streams the API example byte-for-byte after timestamps; headers per §2.8 and §2.4', async () => {
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }], ids: E01_IDS });
    const res = await h.create();
    assert.deepEqual(
      ['content-type', 'cache-control', 'x-accel-buffering', 'mj-plan-id', 'mj-run-id', 'mj-contract'].map((k) => res.headers.get(k)),
      ['text/event-stream; charset=utf-8', 'no-store', 'no', 'pln_E01_example', 'run_E01_create', MJ_CONTRACT],
    );
    assert.match(res.headers.get('set-cookie') ?? '', /^mj_device=[A-Za-z0-9_-]{43}; HttpOnly; Secure; SameSite=Lax; Path=\/api; Max-Age=2592000$/);
    const events = await checkedEvents(res);
    const example = readApiContract('examples/PlanEvent.E01-create-stream.json') as PlanEvent[];
    assert.deepEqual(events.map(untimed), example.map(untimed));
    assert.equal(h.transport.calls.length, 1);
  });

  test('acceptance: the stored RenderedPlan deep-equals the pipeline’s own output for the same request, clock and IDs', async () => {
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }], ids: E01_IDS });
    await checkedEvents(await h.create());
    const stored = await h.store.getVersion('iti_E01_example', 1);
    const direct = pipelineHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }], countryConfig: csE01, candidates: csE01, ids: { plan: 'pln_E01_example', itinerary: 'iti_E01_example', trace: 'trc_E01_example', option_sets: 'os_E01_ccu_tkr_v1' }, clock: isoAt(T0) });
    const { plan } = await runPlanPipeline(clone(requestE01), direct.deps, h.config.pipeline);
    assert.deepEqual(stored?.plan, plan);
    assert.deepEqual([stored?.n, stored?.parent_n, stored?.created_by, stored?.diff, stored?.ai_trace_id, stored?.review_state], [1, null, 'AI', null, 'trc_E01_example', 'PENDING_COORDINATOR']);
  });

  test('P1 writes the session (30 days), the C8 record, the run (DONE, last seq) and one COMPOSE trace (§2.12)', async () => {
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }], ids: E01_IDS });
    await checkedEvents(await h.create());
    const s = await h.store.getSession('pln_E01_example');
    assert.deepEqual([s?.created_at, s?.expires_at, s?.user_id, s?.language, s?.consent_c8_at], ['2027-07-01T04:30:05Z', '2027-07-31T04:30:05Z', null, 'en', '2027-07-01T04:30:05Z']);
    assert.deepEqual(s?.inputs, requestE01, 'request is stored unchanged as plan_sessions.inputs');
    assert.match(s?.anon_device_hash ?? '', /^[0-9a-f]{64}$/);
    assert.deepEqual((await h.store.listConsents('pln_E01_example')).map((c) => [c.type, c.plan_session_id, c.text_version_hash.startsWith('sha256:')]), [['C8', 'pln_E01_example', true]]);
    const run = await h.store.getRun('run_E01_create');
    assert.deepEqual([run?.state, run?.last_seq, run?.result, run?.kind], ['DONE', 11, 'VERSION_CREATED', 'COMPOSE']);
    const traces = await h.store.listTraces('pln_E01_example');
    assert.equal(traces.length, 1);
    const t = traces[0];
    assert.deepEqual([t?.id, t?.stage, t?.run_id, t?.attempts, t?.model, t?.effort, t?.prompt_version, t?.cost_minor], ['trc_E01_example', 'COMPOSE', 'run_E01_create', 1, 'claude-opus-5-5', 'medium', 'compose.v1.3', null]);
    assert.match(t?.inputs_hash ?? '', /^sha256:[0-9a-f]{64}$/);
    assert.equal(JSON.stringify(t).includes('"DAC"'), false, 'the trace holds a hash of the request, never the request');
    assert.deepEqual([t?.input_tokens, t?.output_tokens, t?.cache_read_tokens], [4900, 2100, 1600]);
    assert.ok(t?.retrieved_ids.includes('hosp_ccu_T01'));
    assert.deepEqual(t?.flags, { kill_switch: false, explanation_shown: false, cancelled: false, fault: null, error_code: null, outcome: 'PLAN', fallback_reason: null, unplaced_preferred: [], labels_skipped: [] });
    assert.deepEqual((t?.output as { options: unknown[] }).options.length, 3, 'the validated composition');
    assert.equal((t?.validation as { passed: boolean }).passed, true);
  });

  test('C-12: no margin figure in any event or the stored version', async () => {
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }], ids: E01_IDS });
    const events = await checkedEvents(await h.create());
    const margins: unknown[] = [];
    const walk = (v: unknown): void => {
      if (Array.isArray(v)) v.forEach(walk);
      else if (v !== null && typeof v === 'object') for (const [k, x] of Object.entries(v)) (k === 'margin_minor' && x !== null ? margins.push(x) : walk(x));
    };
    walk(events);
    walk(await h.store.getVersion('iti_E01_example', 1));
    assert.deepEqual(margins, []);
  });
});

describe('P1 success: fallbacks, the kill switch and screens', () => {
  test('E124: three invalid compositions give the COORDINATOR_FALLBACK stream of the example (PLAN template, [REPLY_TIME])', { skip: EVALS_SKIP }, async () => {
    const s = readEval('scenarios/E124.json') as { request: PlanRequest; fixtures: { candidate_set: string; mock_model_output: string } };
    const cs = readEval(s.fixtures.candidate_set) as CandidateSet;
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(readEval(s.fixtures.mock_model_output)), times: 3 }], countryConfig: cs, candidates: cs, ids: { pln: 'pln_E124_example', run: 'run_E124_create' } });
    const events = await checkedEvents(await h.create(bodyE01({ request: s.request })));
    const example = readApiContract('examples/PlanEvent.E124-coordinator-fallback-stream.json') as PlanEvent[];
    assert.deepEqual(events.map(untimed), example.map(untimed));
    assert.equal(h.transport.calls.length, 3);
    const t = (await h.store.listTraces('pln_E124_example'))[0];
    assert.deepEqual([t?.attempts, (t?.flags as { fallback_reason: string }).fallback_reason, t?.output], [3, 'VALIDATION_FAILED', null]);
  });

  test('API §2.10: with the kill switch on, a COORDINATOR_FALLBACK version with notice KILL_SWITCH (PLAN, ntc_kill_switch.v2) and no model call', async () => {
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }], ids: E01_IDS });
    h.flags.setKillSwitch(true);
    const events = await checkedEvents(await h.create());
    assert.deepEqual(kinds(events), ['progress', 'progress', 'progress', 'notice:KILL_SWITCH', 'done']);
    assert.deepEqual(events[3]?.data, { code: 'KILL_SWITCH', template_id: 'ntc_kill_switch.v2', text: 'Our online planner is paused right now. Our team will prepare your plan within 2 business days.', severity: 'WARN', scope: 'PLAN', presentation: 'BANNER', config_slots: ['REPLY_TIME'], plan_unchanged: false });
    assert.deepEqual(events[4]?.data, { result: 'VERSION_CREATED', version: 1, parent_version: null, outcome: 'COORDINATOR_FALLBACK', option_count: 0, review_state: 'PENDING_COORDINATOR', no_change_reason: null, model_called: false });
    assert.equal(h.transport.calls.length, 0, 'no model call');
    const v = await h.store.getVersion('iti_E01_example', 1);
    assert.deepEqual([v?.plan.outcome, v?.review_state, v?.plan.notices], ['COORDINATOR_FALLBACK', 'PENDING_COORDINATOR', [{ code: 'KILL_SWITCH', template_id: 'ntc_kill_switch.v2' }]], 'the promise is backed by a stored version in the coordinator queue (C-13)');
    const t = (await h.store.listTraces('pln_E01_example'))[0];
    assert.deepEqual([t?.attempts, (t?.flags as { kill_switch: boolean }).kill_switch], [0, true], 'one COMPOSE row even with no model call');
  });

  test('review J-8 (docs/planner-api.md): the flag store is read once before each model call and nowhere else', async () => {
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(injection) }, { route: 'compose', response: endTurn(compE01) }] });
    let reads = 0;
    const read = h.flags.killSwitch.bind(h.flags);
    h.flags.killSwitch = async () => { reads++; return read(); };
    await checkedEvents(await h.create());
    assert.deepEqual([reads, h.transport.calls.length], [2, 2], 'two model calls (a retry), two reads');
    const req = clone(requestE01);
    req.travellers.mobility = ['STRETCHER_NEEDED'];
    await checkedEvents(await h.create(bodyE01({ request: req })));
    assert.equal(reads, 2, 'a run a screen stops never reads it: no read at the start of a run');
  });

  test('review K-8: a flag store that cannot be read counts as on: the coordinator hand-off, no model call, never an error; alerted', async () => {
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }] });
    h.flags.killSwitch = async () => {
      throw new Error('flag store down (synthetic)');
    };
    const events = await checkedEvents(await h.create());
    assert.deepEqual(events.map((e) => e.type).filter((t) => t !== 'progress'), ['notice', 'done']);
    assert.deepEqual([(events.at(-2)?.data as { code: string }).code, (events.at(-1)?.data as { outcome: string; model_called: boolean }).outcome, (events.at(-1)?.data as { model_called: boolean }).model_called], ['KILL_SWITCH', 'COORDINATOR_FALLBACK', false]);
    assert.equal(h.transport.calls.length, 0, 'no model call');
    assert.deepEqual(h.alerts.map((a) => [a.code, a.error]), [['FLAG_STORE_ERROR', 'Error']], 'alerted with the error class only, never its message');
  });

  test('the kill switch is read live: switched off again, the next P1 composes', async () => {
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }] });
    const outcome = (events: PlanEvent[]) => (events.at(-1)?.data as { outcome: string }).outcome;
    h.flags.setKillSwitch(true);
    assert.equal(outcome(await checkedEvents(await h.create())), 'COORDINATOR_FALLBACK');
    h.flags.setKillSwitch(false);
    assert.equal(outcome(await checkedEvents(await h.create())), 'PLAN');
    assert.equal(h.transport.calls.length, 1);
  });

  test('E19: a hold-list country is a NOTICE_ONLY version: the notice, no progress (no hub to name), no retrieval of candidates, a trace', { skip: EVALS_SKIP }, async () => {
    const s = readEval('scenarios/E19.json') as { request: PlanRequest };
    const h = apiHarness({ countryConfig: readEval('fixtures/cc_hold_af_af.json') as CandidateSet });
    const events = await checkedEvents(await h.create(bodyE01({ request: s.request })));
    assert.deepEqual(kinds(events), ['notice:HOLD_COUNTRY', 'done']);
    assert.equal((events[0]?.data as { text: string }).text, "We can't plan this journey online right now. Please leave your details. Our team will contact you within 2 business days.");
    assert.deepEqual(events[1]?.data, { result: 'VERSION_CREATED', version: 1, parent_version: null, outcome: 'NOTICE_ONLY', option_count: 0, review_state: 'NOT_REQUIRED', no_change_reason: null, model_called: false });
    assert.deepEqual(h.retrievals, ['countryConfig']);
    assert.equal((await h.store.listTraces('pln_SYN_1')).length, 1);
  });

  test('screen stops in catalogue priority order (stretcher, more than five travellers), with no progress (J-7: no hospital was checked)', async () => {
    const req = clone(requestE01);
    req.travellers.mobility = ['STRETCHER_NEEDED'];
    req.travellers.attendants = 5;
    const h = apiHarness();
    const events = await checkedEvents(await h.create(bodyE01({ request: req })));
    assert.deepEqual(kinds(events), ['notice:STRETCHER_NEEDED', 'notice:TOO_MANY_TRAVELLERS', 'done']);
  });

  test('review J-7: a hold by nationality (E59 KE/SD, E61 AE/IR) sends no "Checked verified hospitals" progress: notice and done only', { skip: EVALS_SKIP }, async () => {
    for (const [id, fixture] of [['E59', 'cc_hold_ke_sd'], ['E61', 'cc_hold_ae_ir']] as const) {
      const s = readEval(`scenarios/${id}.json`) as { request: PlanRequest };
      const h = apiHarness({ countryConfig: readEval(`fixtures/${fixture}.json`) as CandidateSet });
      const events = await checkedEvents(await h.create(bodyE01({ request: s.request })));
      assert.deepEqual(kinds(events), ['notice:HOLD_COUNTRY', 'done'], id);
      assert.equal(JSON.stringify(events).includes('Checked verified hospitals'), false, id);
    }
  });

  test('notices are sent in catalogue priority order while the stored version keeps its own code order (T-032b Y-5)', async () => {
    const cs = clone(csE01);
    (cs.treatment as NonNullable<CandidateSet['treatment']>).planner_supported = false;
    const req = clone(requestE01);
    const h = apiHarness({ candidates: cs });
    const events = await checkedEvents(await h.create(bodyE01({ request: req })));
    assert.deepEqual(kinds(events), ['progress', 'notice:UNSUPPORTED_PROCEDURE', 'done']);
  });

  test('review H-1 (C-34): E184 through P1 writes the unplaced preferred hospital (hosp_ccu_T06) to ai_traces', { skip: EVALS_SKIP }, async () => {
    const s = readEval('scenarios/E184.json') as { request: PlanRequest; fixtures: { candidate_set: string } };
    const cs = readEval(s.fixtures.candidate_set) as CandidateSet;
    const probe = pipelineHarness({ recordings: [{ route: 'compose', response: endTurn({}) }], countryConfig: cs, candidates: cs });
    const os = (await runPlanPipeline(s.request, probe.deps, configWith().pipeline)).optionSets as OptionSets;
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(referenceComposition(os)) }], countryConfig: cs, candidates: cs });
    const events = await checkedEvents(await h.create(bodyE01({ request: s.request })));
    assert.equal((events.at(-1)?.data as { outcome: string }).outcome, 'PLAN');
    const t = (await h.store.listTraces('pln_SYN_1'))[0];
    assert.deepEqual((t?.flags as { unplaced_preferred: string[] }).unplaced_preferred, ['hosp_ccu_T06']);
  });

  test('API §2.6: a ProjectionError is the coordinator hand-off (COORDINATOR_FALLBACK version) with an alert, never a raw exception', async () => {
    const cs = clone(csE01);
    (cs.treatment as NonNullable<CandidateSet['treatment']>).name_en = 'Knee replacement 2';
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }], candidates: cs, countryConfig: cs });
    const events = await checkedEvents(await h.create());
    assert.deepEqual(kinds(events), ['progress', 'progress', 'progress', 'notice:COORDINATOR_FALLBACK', 'done']);
    assert.equal(h.transport.calls.length, 0);
    assert.deepEqual(h.alerts, [{ code: 'PROJECTION_ERROR', error: 'ProjectionError', request_id: h.alerts[0]?.request_id, plan_id: 'pln_SYN_1', run_id: 'run_SYN_4' }]);
  });

  test('API §2.6: any other pipeline fault ends the stream with error INTERNAL_ERROR: nothing stored, no notice, an alert of codes only', async () => {
    const cc = clone(csE01);
    cc.countries = cc.countries.filter((c) => c.iso2 !== 'BD'); // RequestScreenError: no country row
    const h = apiHarness({ countryConfig: cc });
    const events = await checkedEvents(await h.create());
    assert.deepEqual(kinds(events), ['error']);
    assert.deepEqual(events[0]?.data, { code: 'INTERNAL_ERROR', retryable: true, retry_after_s: null });
    assert.deepEqual([await h.store.getVersion('iti_SYN_2', 1), (await h.store.listTraces('pln_SYN_1')).length, (await h.store.getRun('run_SYN_4'))?.state], [null, 0, 'FAILED']);
    assert.deepEqual(h.alerts.map((a) => [a.code, a.error]), [['PIPELINE_ERROR', 'RequestScreenError']]);
    assert.deepEqual(Object.keys(h.alerts[0] ?? {}).sort(), ['code', 'error', 'plan_id', 'request_id', 'run_id'], 'codes and IDs only: no message, value or stack');
  });

  test('review J-2: a code fault after a model call still writes the COMPOSE trace (tokens, latency, the fault), with no version', async () => {
    // RenderedPlan.v1 refuses the produced plan: a PipelineSchemaError after the one model call (a code fault, §2.6).
    const failing = { ...validatorDeps, checker: { ...validatorDeps.checker, check: (ref: string, data: unknown) => (ref === 'RenderedPlan.v1.json' ? [{ path: '/options', keyword: 'minItems', message: 'synthetic fault', schemaPath: 'synthetic' }] : validatorDeps.checker.check(ref, data)) } };
    let h: ReturnType<typeof apiHarness> | undefined;
    h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }], validator: failing, llm: (inner) => ({ ...inner, compose: async (r) => { h?.advance(1200); return inner.compose(r); } }) });
    const events = await checkedEvents(await h.create());
    assert.deepEqual(kinds(events), ['progress', 'progress', 'progress', 'progress', 'error']);
    const traces = await h.store.listTraces('pln_SYN_1');
    assert.equal(traces.length, 1, 'one COMPOSE row for the paid call (§2.12)');
    const t = traces[0];
    assert.deepEqual([t?.attempts, t?.input_tokens, t?.output_tokens, t?.latency_ms, t?.output, t?.model], [1, 4900, 2100, 1200, null, 'claude-opus-5-5']);
    assert.deepEqual([(t?.flags as { fault: string }).fault, (t?.flags as { error_code: string }).error_code, (t?.flags as { cancelled: boolean }).cancelled], ['PipelineSchemaError', 'INTERNAL_ERROR', false]);
    assert.equal(JSON.stringify(t).includes('synthetic fault'), false, 'the error message is not stored');
    assert.deepEqual([await h.store.getVersion('iti_SYN_2', 1), (await h.store.getRun('run_SYN_4'))?.state], [null, 'FAILED']);
    assert.deepEqual(h.alerts.map((a) => [a.code, a.error]), [['PIPELINE_ERROR', 'PipelineSchemaError']]);
  });

  test('review J-2: a code fault before any model call writes no trace (nothing paid, nothing stored)', async () => {
    const cc = clone(csE01);
    cc.countries = cc.countries.filter((c) => c.iso2 !== 'BD');
    const h = apiHarness({ countryConfig: cc });
    await checkedEvents(await h.create());
    assert.equal((await h.store.listTraces('pln_SYN_1')).length, 0);
  });

  test('review J-9: a transport failure is stored in ai_traces as its code (NO_RECORDING), never as the transport’s message', async () => {
    const h = apiHarness({ recordings: [] });
    const events = await checkedEvents(await h.create());
    assert.equal((events.at(-1)?.data as { outcome: string }).outcome, 'COORDINATOR_FALLBACK');
    const t = (await h.store.listTraces('pln_SYN_1'))[0];
    const attempts = (t?.validation as { attempts: { transport_error: string | null }[] }).attempts;
    assert.deepEqual(attempts.map((a) => a.transport_error), ['NO_RECORDING']);
    assert.equal(JSON.stringify(t).includes('replay:') || JSON.stringify(t).includes('no recorded'), false, 'no message text in the trace');
  });

  test('a store failure at commit shows nothing of the version (§2.8) and promises nothing: stream error, alert', async () => {
    const store = createMemoryStore();
    const failing = { ...store, commitCompose: async () => { throw new Error('synthetic store outage'); } };
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }], store: failing });
    h.flags.setKillSwitch(true); // a version that would carry a promise
    const events = await checkedEvents(await h.create());
    assert.deepEqual(kinds(events), ['progress', 'progress', 'progress', 'error']);
    assert.deepEqual(h.alerts.map((a) => a.code), ['STORE_ERROR']);
    assert.equal((await store.getRun('run_SYN_4'))?.state, 'FAILED');
  });
});

describe('P1 documented errors (API §2.6, §4 P1)', () => {
  test('403 ORIGIN_NOT_ALLOWED, 415 UNSUPPORTED_MEDIA_TYPE, 400 IDEMPOTENCY_KEY_REQUIRED, 413 PAYLOAD_TOO_LARGE', async () => {
    const h = apiHarness();
    assert.equal((await errorOf(await h.create(bodyE01(), { origin: 'https://elsewhere.invalid' })))['code'], 'ORIGIN_NOT_ALLOWED');
    const noOrigin = await h.api.handle(new Request('https://app.medjourney.invalid/api/v1/plans', { method: 'POST', headers: { 'content-type': 'application/json', 'idempotency-key': h.newKey() }, body: '{}' }));
    assert.deepEqual([noOrigin.status, (await errorOf(noOrigin))['code']], [403, 'ORIGIN_NOT_ALLOWED']);
    const form = await h.create('a=1', { 'content-type': 'application/x-www-form-urlencoded' });
    assert.deepEqual([form.status, (await errorOf(form))['code']], [415, 'UNSUPPORTED_MEDIA_TYPE']);
    for (const key of ['', 'not-a-key', '01jfz8q4w5t7rs9abcdef12345']) {
      const r = await h.create(bodyE01(), { 'idempotency-key': key });
      assert.deepEqual([r.status, (await errorOf(r))['code']], [400, 'IDEMPOTENCY_KEY_REQUIRED'], key);
    }
    const big = await h.create(JSON.stringify(bodyE01({ bot_check_token: 'x'.repeat(17_000) })));
    assert.deepEqual([big.status, (await errorOf(big))['code']], [413, 'PAYLOAD_TOO_LARGE']);
    assert.equal(h.retrievals.length, 0);
  });

  test('400 VALIDATION_FAILED: unknown members, the PlanRequest shape and the normaliser rule, with paths only (no value echoed)', async () => {
    const h = apiHarness();
    const e1 = await errorOf(await h.create(bodyE01({ note: 'hello' })));
    assert.deepEqual([e1['code'], e1['retryable'], e1['fields']], ['VALIDATION_FAILED', false, [{ path: '', reason: 'UNKNOWN_FIELD' }]], 'review K-4: the parent path, never the member name');
    const passport = readContract('examples/invalid/PlanRequest.has-passport-field.json') as Record<string, unknown> & { travellers: Record<string, unknown> };
    const e2 = await errorOf(await h.create(bodyE01({ request: passport })));
    assert.deepEqual(e2['fields'], [{ path: '/request/travellers', reason: 'UNKNOWN_FIELD' }, { path: '/request', reason: 'UNKNOWN_FIELD' }], 'review K-4: parent paths');
    assert.equal(JSON.stringify(e2).includes('patient_name') || JSON.stringify(e2).includes('passport'), false, 'review K-4: no member name is echoed');
    for (const value of [passport['passport_number'], passport.travellers['patient_name']]) assert.equal(JSON.stringify(e2).includes(String(value)), false, 'no submitted value is echoed');
    const e3 = await errorOf(await h.create(bodyE01({ request: { ...clone(requestE01), consent_c8: false } })));
    assert.deepEqual(e3['fields'], [{ path: '/request/consent_c8', reason: 'CONST' }]);
    const e4 = await errorOf(await h.create(bodyE01({ request: { ...clone(requestE01), timing: { mode: 'WINDOW', from: '2027-08-31', to: '2027-07-01' } } })));
    assert.deepEqual(e4['fields'], [{ path: '/request/timing/to', reason: 'RANGE' }]);
    const e5 = await errorOf(await h.create('[]'));
    assert.deepEqual(e5['fields'], [{ path: '', reason: 'TYPE' }]);
    const e6 = await errorOf(await h.create(bodyE01({ request: undefined, consent: { c8_text_version: 3 } })));
    assert.deepEqual(e6['fields'], [{ path: '/request', reason: 'REQUIRED' }, { path: '/consent/c8_text_version', reason: 'TYPE' }]);
    assert.equal(h.retrievals.length + h.transport.calls.length, 0);
  });

  test('W-2: a bn request is 422 LANGUAGE_NOT_AVAILABLE before any stream, with 0 retrievals and 0 model calls', async () => {
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }] });
    const res = await h.create(bodyE01({ request: { ...clone(requestE01), language: 'bn' } }));
    assert.equal(res.status, 422);
    const e = await errorOf(res);
    assert.deepEqual([e['code'], e['fields']], ['LANGUAGE_NOT_AVAILABLE', [{ path: '/request/language', reason: 'CONSTRAINT' }]]);
    assert.deepEqual([h.retrievals.length, h.transport.calls.length, await h.store.getSession('pln_SYN_1')], [0, 0, null]);
  });

  test('403 CONSENT_REQUIRED (C8 missing or outdated) and 403 BOT_CHECK_FAILED (missing or wrong token)', async () => {
    const h = apiHarness();
    const missing = await h.create(bodyE01({ consent: undefined }));
    assert.deepEqual([missing.status, await errorOf(missing)], [403, { code: 'CONSENT_REQUIRED', retryable: false, request_id: missing.headers.get('x-request-id'), consent: { type: 'C8', reason: 'MISSING' } }]);
    assert.deepEqual((await errorOf(await h.create(bodyE01({ consent: { c8_text_version: 'c8.en.v0' } }))))['consent'], { type: 'C8', reason: 'OUTDATED' });
    for (const bot_check_token of [undefined, 'wrong-token']) {
      const r = await h.create(bodyE01({ bot_check_token }));
      assert.deepEqual([r.status, (await errorOf(r))['code']], [403, 'BOT_CHECK_FAILED']);
    }
    assert.equal(h.retrievals.length, 0);
  });

  test('429 RATE_LIMITED DAILY_PLANS on the 4th plan of a device in a day, with limit_value and Retry-After; a new day resets it', async () => {
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01), times: 5 }] });
    const first = await h.create();
    const cookie = cookieOf(first);
    await checkedEvents(first);
    for (let i = 0; i < 2; i++) await checkedEvents(await h.create(bodyE01(), { cookie }));
    h.advance(3_600_000);
    const fourth = await h.create(bodyE01(), { cookie });
    assert.equal(fourth.status, 429);
    assert.equal(fourth.headers.get('retry-after'), '82800');
    const e = await errorOf(fourth);
    assert.deepEqual([e['code'], e['retryable'], e['limit'], e['limit_value'], e['retry_after_s']], ['RATE_LIMITED', true, 'DAILY_PLANS', 3, 82_800]);
    h.advance(82_800_000);
    assert.equal((await h.create(bodyE01(), { cookie })).status, 200);
  });

  test('503 SERVICE_UNAVAILABLE above planner.max_concurrent_generations, with Retry-After; it does not use up a daily plan', async () => {
    const held = gate();
    const h = apiHarness({ config: configWith({ max_concurrent_generations: 1, anon_plans_per_device_per_day: 2 }), recordings: [{ route: 'compose', response: endTurn(compE01), times: 2 }], llm: (inner) => ({ ...inner, compose: async (r) => { await held.wait; return inner.compose(r); } }) });
    const running = await h.create();
    const cookie = cookieOf(running);
    const busy = await h.create(bodyE01(), { cookie });
    assert.deepEqual([busy.status, busy.headers.get('retry-after'), (await errorOf(busy))['code']], [503, '30', 'SERVICE_UNAVAILABLE']);
    held.open();
    await checkedEvents(running);
    await h.api.idle();
    // Same device, limit 2: the first plan counted, the 503 did not, so this one is allowed (a counted 503 would make it the 3rd: 429).
    const next = await h.create(bodyE01(), { cookie });
    assert.equal(next.status, 200);
    await checkedEvents(next);
    assert.equal((await h.create(bodyE01(), { cookie })).status, 429);
  });
});

describe('review J-1: the generation cap holds under simultaneous requests', () => {
  test('cap 1, three simultaneous P1s from three devices: one stream, two 503s; the slot is free again once the run settles', async () => {
    const held = gate();
    const h = apiHarness({ config: configWith({ max_concurrent_generations: 1 }), recordings: [{ route: 'compose', response: endTurn(compE01), times: 2 }], llm: (inner) => ({ ...inner, compose: async (r) => { await held.wait; return inner.compose(r); } }) });
    const responses = await Promise.all([h.create(), h.create(), h.create()]);
    assert.deepEqual(responses.map((r) => r.status).sort(), [200, 503, 503]);
    held.open();
    await checkedEvents(responses.find((r) => r.status === 200) as Response);
    await h.api.idle();
    const after = await h.create();
    assert.equal(after.status, 200);
    await checkedEvents(after);
  });

  test('a request that takes the slot and then stops (a 429 from the daily count) gives it back', async () => {
    const held = gate();
    const h = apiHarness({ config: configWith({ max_concurrent_generations: 3, anon_plans_per_device_per_day: 1 }), recordings: [{ route: 'compose', response: endTurn(compE01), times: 3 }], llm: (inner) => ({ ...inner, compose: async (r) => { await held.wait; return inner.compose(r); } }) });
    const first = await h.create(); // slot 1, held at the model call
    // Two simultaneous requests from one device with no plan yet: both pass the peek and take a slot (2, 3);
    // one counts the device's only plan, the other gets 429 and must give its slot back.
    const device = { cookie: `mj_device=${'A'.repeat(43)}` };
    const pair = await Promise.all([h.create(bodyE01(), device), h.create(bodyE01(), device)]);
    assert.deepEqual(pair.map((r) => r.status).sort(), [200, 429]);
    // Two runs hold slots now; a new device gets the third only if the 429 gave its slot back.
    const other = await h.create();
    assert.equal(other.status, 200);
    held.open();
    await Promise.all([checkedEvents(first), checkedEvents(pair.find((r) => r.status === 200) as Response), checkedEvents(other)]);
  });
});

describe('review K-3 (T-040, C-40): three regressions the part-1 tests missed', () => {
  test('(1) notice-before-option order: E184 streams its PLAN notice (Q17) before its options, through the stream checker', { skip: EVALS_SKIP }, async () => {
    const s = readEval('scenarios/E184.json') as { request: PlanRequest; fixtures: { candidate_set: string } };
    const cs = readEval(s.fixtures.candidate_set) as CandidateSet;
    const probe = pipelineHarness({ recordings: [{ route: 'compose', response: endTurn({}) }], countryConfig: cs, candidates: cs });
    const os = (await runPlanPipeline(s.request, probe.deps, configWith().pipeline)).optionSets as OptionSets;
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(referenceComposition(os)) }], countryConfig: cs, candidates: cs });
    const events = await checkedEvents(await h.create(bodyE01({ request: s.request }))); // streamProblems: notice* before option+
    const k = kinds(events).filter((x) => x !== 'progress');
    assert.equal(k[0], 'notice:PREFERRED_HOSPITAL_NOT_PLACED');
    assert.ok(k.indexOf('option') > k.lastIndexOf('notice:PREFERRED_HOSPITAL_NOT_PLACED') && k.filter((x) => x === 'option').length >= 2, k.join(' '));
    // The checker itself refuses the swapped order (PB03), so this test fails if the server sends options first.
    const swapped = [...events];
    const n = swapped.findIndex((e) => e.type === 'notice');
    const o = swapped.findIndex((e) => e.type === 'option');
    [swapped[n], swapped[o]] = [swapped[o] as PlanEvent, swapped[n] as PlanEvent];
    assert.ok(streamProblems(swapped.map((e, i) => ({ ...e, seq: i + 1 }))).some((p) => /comes after a later kind/.test(p)));
  });

  test('(2) J-5(a) single flight: limit + 1 simultaneous same-device, same-key requests all re-attach to one run and use one daily plan', async () => {
    const limit = 3;
    const h = apiHarness({ config: configWith({ anon_plans_per_device_per_day: limit }), recordings: [{ route: 'compose', response: endTurn(compE01), times: 2 }] });
    const device = { cookie: `mj_device=${'C'.repeat(43)}`, 'idempotency-key': '01JFZ8Q4W5T7RS9ABCDEF12399' };
    const all = await Promise.all(Array.from({ length: limit + 1 }, () => h.create(bodyE01(), device)));
    assert.deepEqual(all.map((r) => r.status), Array(limit + 1).fill(200), 'none gets 429: duplicates wait for the request in flight, then re-attach');
    assert.equal(new Set(all.map((r) => r.headers.get('mj-run-id'))).size, 1, 'one run');
    const streams = await Promise.all(all.map(checkedEvents));
    for (const s of streams) assert.deepEqual(s, streams[0]);
    assert.equal(h.transport.calls.length, 1, 'one model call');
    const next = await h.create(bodyE01(), { cookie: device.cookie });
    assert.equal(next.status, 200, 'one daily plan used, so another key still plans');
    await checkedEvents(next);
  });

  test('(3) idempotency keys are scoped to the device: the same key and body from two devices make two runs, neither sees the other\'s events', async () => {
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01), times: 2 }] });
    const key = '01JFZ8Q4W5T7RS9ABCDEF12398';
    const a = await h.create(bodyE01(), { cookie: `mj_device=${'D'.repeat(43)}`, 'idempotency-key': key });
    const b = await h.create(bodyE01(), { cookie: `mj_device=${'E'.repeat(43)}`, 'idempotency-key': key });
    assert.deepEqual([a.status, b.status], [200, 200]);
    assert.notEqual(a.headers.get('mj-run-id'), b.headers.get('mj-run-id'), 'two runs');
    assert.notEqual(a.headers.get('mj-plan-id'), b.headers.get('mj-plan-id'), 'two plans');
    const [ea, eb] = await Promise.all([checkedEvents(a), checkedEvents(b)]);
    assert.ok(ea.every((e) => e.plan_id === a.headers.get('mj-plan-id')) && eb.every((e) => e.plan_id === b.headers.get('mj-plan-id')), 'each stream holds only its own plan\'s events');
    assert.equal(h.transport.calls.length, 2, 'two model calls: nothing was re-attached across devices');
    // The other device can't read the first device's plan either (404, API §2.4).
    assert.equal((await h.get(`/api/v1/plans/${a.headers.get('mj-plan-id')}`, { cookie: `mj_device=${'E'.repeat(43)}` })).status, 404);
  });
});

describe('review J-5: daily-plan accounting', () => {
  test('two simultaneous requests with the same device and key make one run and use one daily plan', async () => {
    const h = apiHarness({ config: configWith({ anon_plans_per_device_per_day: 3 }), recordings: [{ route: 'compose', response: endTurn(compE01), times: 3 }] });
    const first = await h.create();
    const cookie = cookieOf(first);
    await checkedEvents(first);
    const key = '01JFZ8Q4W5T7RS9ABCDEF12345';
    const pair = await Promise.all([h.create(bodyE01(), { cookie, 'idempotency-key': key }), h.create(bodyE01(), { cookie, 'idempotency-key': key })]);
    assert.deepEqual(pair.map((r) => r.status), [200, 200]);
    assert.equal(pair[0]?.headers.get('mj-run-id'), pair[1]?.headers.get('mj-run-id'), 'one run');
    const [a, b] = await Promise.all(pair.map(checkedEvents));
    assert.deepEqual(a, b);
    assert.equal(h.transport.calls.length, 2, 'one model call for the pair');
    // Plans used: the first and the pair (one) = 2 of 3, so a third plan is allowed (the old code counted the pair twice: 429).
    const third = await h.create(bodyE01(), { cookie });
    assert.equal(third.status, 200);
    await checkedEvents(third);
  });

  test('a run that fails on our side (stream error, retryable) gives its daily plan back; a user cancel does not', async () => {
    let failures = 2;
    const h = apiHarness({ config: configWith({ anon_plans_per_device_per_day: 1 }), recordings: [{ route: 'compose', response: endTurn(compE01), times: 2 }], retrieval: (inner) => ({ ...inner, countryConfig: async (r) => { if (failures-- > 0) throw new Error('synthetic retrieval outage'); return inner.countryConfig(r); } }) });
    const first = await h.create();
    const cookie = cookieOf(first);
    assert.deepEqual((await checkedEvents(first)).map((e) => e.type), ['error']);
    await h.api.idle();
    const second = await h.create(bodyE01(), { cookie });
    assert.deepEqual((await checkedEvents(second)).map((e) => e.type), ['error'], 'limit 1: allowed only because the first failed run gave its plan back');
    await h.api.idle();
    const ok = await h.create(bodyE01(), { cookie });
    assert.equal(ok.status, 200, 'the two failed runs used no plan (old code: 429)');
    await checkedEvents(ok);
    assert.equal((await h.create(bodyE01(), { cookie })).status, 429, 'the plan that was made counts');
  });

  test('a 5xx before the stream opens (a store fault at beginCompose) gives the daily plan back', async () => {
    const store = createMemoryStore();
    let outage = true;
    const flaky = { ...store, beginCompose: async (input: Parameters<typeof store.beginCompose>[0]) => { if (outage) { outage = false; throw new Error('synthetic store outage'); } return store.beginCompose(input); } };
    const h = apiHarness({ config: configWith({ anon_plans_per_device_per_day: 1 }), recordings: [{ route: 'compose', response: endTurn(compE01) }], store: flaky });
    const device = { cookie: `mj_device=${'B'.repeat(43)}` };
    const failed = await h.create(bodyE01(), device);
    assert.deepEqual([failed.status, ((await failed.json()) as { error: { code: string } }).error.code], [500, 'INTERNAL_ERROR']);
    const ok = await h.create(bodyE01(), device);
    assert.equal(ok.status, 200);
    await checkedEvents(ok);
  });

  test('a cancelled run still counts (the patient chose to stop)', async () => {
    const held = gate();
    const h = apiHarness({ config: configWith({ anon_plans_per_device_per_day: 1 }), recordings: [{ route: 'compose', response: endTurn(compE01) }], llm: (inner) => ({ ...inner, compose: async (r) => { await held.wait; return inner.compose(r); } }) });
    const res = await h.create();
    const cookie = cookieOf(res);
    assert.equal((await h.post(`/api/v1/plans/pln_SYN_1/runs/${res.headers.get('mj-run-id')}/cancel`, {}, { cookie })).status, 202);
    await checkedEvents(res);
    held.open();
    await h.api.idle();
    assert.equal((await h.create(bodyE01(), { cookie })).status, 429);
  });
});

describe('P1 idempotency (API §2.5)', () => {
  test('the same key and body re-attach to the same run from seq 1; another body with that key is 422 IDEMPOTENCY_KEY_REUSED', async () => {
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01) }] });
    const key = '01JFZ8Q4W5T7RS9ABCDEF12345';
    const first = await h.create(bodyE01(), { 'idempotency-key': key });
    const cookie = cookieOf(first);
    const events = await checkedEvents(first);
    const again = await h.create(bodyE01(), { 'idempotency-key': key, cookie });
    assert.deepEqual([again.headers.get('mj-run-id'), again.headers.get('set-cookie')], [first.headers.get('mj-run-id'), null]);
    assert.deepEqual(await checkedEvents(again), events);
    assert.equal(h.transport.calls.length, 1, 'no second model call');
    // The same body with its keys in another order is the same body.
    const reordered = Object.fromEntries(Object.entries(bodyE01()).reverse());
    assert.equal((await h.create(reordered, { 'idempotency-key': key, cookie })).headers.get('mj-run-id'), first.headers.get('mj-run-id'));
    const reused = await h.create(bodyE01({ bot_check_token: 'synthetic-bot-check-token-2' }), { 'idempotency-key': key, cookie });
    assert.deepEqual([reused.status, (await errorOf(reused))['code']], [422, 'IDEMPOTENCY_KEY_REUSED']);
  });

  test('once the buffer is gone, the replay is the done rebuilt from the stored version (same seq), and after 24 h the key is new', async () => {
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(compE01), times: 2 }] });
    const key = '01JFZ8Q4W5T7RS9ABCDEF12345';
    const first = await h.create(bodyE01(), { 'idempotency-key': key });
    const cookie = cookieOf(first);
    const events = await checkedEvents(first);
    h.advance(600_000);
    const rebuilt = await readEvents((await h.create(bodyE01(), { 'idempotency-key': key, cookie })).body);
    assert.equal(rebuilt.length, 1);
    assert.deepEqual(rebuilt[0], { ...events.at(-1), at: '2027-07-01T04:30:05Z' } as PlanEvent);
    assert.deepEqual(apiChecker.check('PlanEvent.v1.json', rebuilt[0]), []);
    h.advance(86_400_000);
    const fresh = await h.create(bodyE01(), { 'idempotency-key': key, cookie });
    assert.notEqual(fresh.headers.get('mj-run-id'), first.headers.get('mj-run-id'));
    await checkedEvents(fresh);
  });

  test('review J-6 (docs/planner-api.md, API §2.5): after a retryable error the same key replays it; "Try again" with a new key makes a new run', async () => {
    let outage = true;
    const h = apiHarness({ config: configWith({ anon_plans_per_device_per_day: 1 }), recordings: [{ route: 'compose', response: endTurn(compE01) }], retrieval: (inner) => ({ ...inner, countryConfig: async (r) => { if (outage) { outage = false; throw new Error('synthetic outage'); } return inner.countryConfig(r); } }) });
    const key = '01JFZ8Q4W5T7RS9ABCDEF12345';
    const failed = await h.create(bodyE01(), { 'idempotency-key': key });
    const cookie = cookieOf(failed);
    const error = (await checkedEvents(failed)).at(-1);
    assert.deepEqual(error?.data, { code: 'INTERNAL_ERROR', retryable: true, retry_after_s: null });
    await h.api.idle();
    const replayed = await checkedEvents(await h.create(bodyE01(), { 'idempotency-key': key, cookie }));
    assert.deepEqual(replayed.at(-1), error, 'the same key answers the same error');
    const retried = await h.create(bodyE01(), { cookie }); // a new key
    assert.notEqual(retried.headers.get('mj-run-id'), failed.headers.get('mj-run-id'));
    assert.equal(((await checkedEvents(retried)).at(-1)?.data as { outcome: string }).outcome, 'PLAN', 'and at limit 1, since the failed run used no plan');
  });

  test('a retried attempt-2 composition (E27 injection, then E01) still streams one clean run', async () => {
    const h = apiHarness({ recordings: [{ route: 'compose', response: endTurn(injection) }, { route: 'compose', response: endTurn(compE01) }] });
    const events = await checkedEvents(await h.create());
    assert.deepEqual(kinds(events).slice(-1), ['done']);
    assert.equal((await h.store.listTraces('pln_SYN_1'))[0]?.attempts, 2);
    assert.equal(validatorDeps.checker.check('RenderedPlan.v1.json', (await h.store.getVersion('iti_SYN_2', 1))?.plan).length, 0);
  });
});
