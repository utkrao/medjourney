// WP-16 part 2 (T-042a): P5 `POST /api/v1/plans/{plan_id}/messages` (API contract v1.2 §4 P5 and its build rules).
// Every event is checked against PlanEvent.v1 (api-v1.2.1) and the §2.8 CHAT order (T05-m1). The replay transport stands
// in for the model; no port is bound. Covered: a reply (placeholders resolved by code, T05-m4), PC-8 history, K-1 and
// the other reply checks (retry, then the TURN fallback), show_notice, the screens (T05-M1 order), the kill switch and
// K-8, tools and request_plan_change, the emergency turn under every failure we can make (it never calls the model
// and never errors), and the documented errors.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { RenderedPlan } from '../../core/contracts/types/rendered-plan.ts';
import { placeholderResolver } from '../../core/render/render.ts';
import { screenMessage } from '../../core/safety/screen.ts';
import { deps as validatorDeps } from '../../core/test-support/validator-deps.ts';
import { checkModelText } from '../../core/validator/text-checks.ts';
import { generateOptionSets } from '../../core/generator/generate.ts';
import { clone } from '../../core/test-support/contracts.ts';
import { referenceComposition } from '../planner/test-support/harness.ts';
import { endTurn, refusal, toolCall } from '../../llm/test-support/recordings.ts';
import type { Recording } from '../../llm/replay.ts';
import { createMemoryStore } from './memory-store.ts';
import type { PlanStore } from './store.ts';
import { apiChecker, chatOrderProblems, readApiContract, streamProblems, type StreamEvent } from './test-support/api-contracts.ts';
import { configWith } from './test-support/config.ts';
import { apiHarness, compE01, cookieOf, csE01, E01_IDS, gate, ORIGIN, requestE01, type HarnessOptions } from './test-support/harness.ts';
import { readEvents } from './test-support/sse.ts';
import type { PlanEvent } from './types.ts';

const PLAN = 'pln_E01_example';
const PATH = `/api/v1/plans/${PLAN}/messages`;
const EMERGENCY_TEXT = "He can't breathe and we are at the hotel. Call me on +880 1700 000000.";
const reply = (text: string): Recording => ({ route: 'chat', response: endTurn(text) });
const tool = (name: string, input: unknown, text = ''): Recording => ({ route: 'chat', response: toolCall(name, input, text) });

/** An E01 plan (version 1) made through P1, then the harness, its cookie and the version. */
async function planned(chat: Recording[] = [], o: HarnessOptions = {}) {
  const h = apiHarness({ ...o, recordings: [{ route: 'compose', response: endTurn(compE01) }, ...chat], ids: E01_IDS });
  const res = await h.create();
  const cookie = cookieOf(res);
  await readEvents(res.body);
  return { h, cookie, send: (text: string, over: Record<string, unknown> = {}, headers: Record<string, string> = {}) => h.post(PATH, { base_version: 1, text, ...over }, { cookie, ...headers }) };
}

/** Reads a P5 stream; every event PlanEvent.v1-valid; the §2.8 rules and the CHAT order hold. */
async function chatEvents(res: Response): Promise<PlanEvent[]> {
  assert.equal(res.status, 200, `status ${res.status}: ${res.status === 200 ? '' : await res.clone().text()}`);
  const events = await readEvents(res.body);
  for (const e of events) assert.deepEqual(apiChecker.check('PlanEvent.v1.json', e), [], `${e.type} at seq ${e.seq}`);
  assert.deepEqual(streamProblems(events), []);
  return events;
}

const kinds = (events: PlanEvent[]) => events.map((e) => (e.type === 'notice' ? `notice:${(e.data as { code: string }).code}` : e.type === 'message' ? `message:${(e.data as { role: string }).role}` : e.type));
const done = (events: PlanEvent[]) => events.at(-1)?.data as { result: string; no_change_reason: string; model_called: boolean; version: number };
const chatCalls = (h: ReturnType<typeof apiHarness>) => h.transport.calls.filter((c) => c.route === 'chat');

async function errorOf(res: Response): Promise<[number, string, Record<string, unknown>]> {
  const body = (await res.json()) as { error: Record<string, unknown> };
  return [res.status, String(body.error['code']), body.error];
}

describe('P5 success: a validated reply', () => {
  test('a reply: USER echo (redacted), the reply with placeholders resolved by code, done ANSWERED; rows, trace and PC-8 history', async () => {
    const { h, send } = await planned([reply('{{provider:stay_ccu_T01}} is near your hospital, and the recovery stay is {{cost:it_A_stay_recovery}}.')]);
    const events = await chatEvents(await send('Is the stay close to the hospital?'));
    assert.deepEqual(kinds(events), ['message:USER', 'message:ASSISTANT', 'done']);
    assert.deepEqual([done(events).result, done(events).no_change_reason, done(events).model_called, done(events).version], ['NO_CHANGE', 'ANSWERED', true, 1]);
    const shown = (events[1]?.data as { text: string }).text;
    assert.match(shown, /^Test Stay T01 \(synthetic\) is near your hospital, and the recovery stay is US\$/);
    // PC-8: the model's history opens with the version's stored questions as one assistant turn; the block B carries the allow-list.
    const input = chatCalls(h)[0]?.input as { history: { role: string; text: string }[]; placeholders: string[]; text_redacted: string };
    assert.deepEqual(input.history, [{ role: 'assistant', text: 'Do you have a budget in mind for the part you pay to MedJourney?' }]);
    assert.ok(input.placeholders.includes('{{cost:it_A_stay_recovery}}'));
    assert.equal(input.text_redacted, 'Is the stay close to the hospital?');
    const rows = await h.store.listMessages(PLAN, { afterTurn: null, limit: 10 });
    assert.deepEqual(rows.map((r) => [r.turn_n, r.role, r.model_called]), [[1, 'USER', false], [1, 'ASSISTANT', true]], 'append-only: the USER row is written false, the row that ends the turn carries model_called');
    assert.equal(rows[1]?.text, '{{provider:stay_ccu_T01}} is near your hospital, and the recovery stay is {{cost:it_A_stay_recovery}}.', 'stored unresolved (history never shows the model a number)');
    const trace = (await h.store.listTraces(PLAN)).find((t) => t.stage === 'CHAT');
    assert.deepEqual([trace?.attempts, trace?.prompt_version, (trace?.flags as { outcome: string }).outcome, trace?.run_id], [1, 'chat-refine.v1.2', 'reply', events[0]?.run_id]);
    assert.equal(JSON.stringify(trace).includes('Is the stay close'), false, 'the trace keeps a hash of the inputs, never the text');
    assert.equal((await h.store.getSession(PLAN))?.chat_turns, 1);
  });

  test('T05-m4: V7 re-runs clean on every stored unresolved reply, and text_shown = resolve(text, version)', async () => {
    const { h, send } = await planned([reply('The total for this option is {{total:opt_A:excl_hospital}}.'), reply('{{provider:stay_ccu_T02}} has a kitchen.')]);
    await chatEvents(await send('What is the total?'));
    await chatEvents(await send('Which stay has a kitchen?'));
    const v = (await h.store.getVersion('iti_E01_example', 1)) as NonNullable<Awaited<ReturnType<PlanStore['getVersion']>>>;
    const ws = v.working_set as NonNullable<typeof v.working_set>;
    const resolve = placeholderResolver({ candidateSet: ws.candidateSet, optionSets: ws.optionSets, costs: ws.costs, config: h.config.pipeline.render });
    const replies = (await h.store.listMessages(PLAN, { afterTurn: null, limit: 10 })).filter((r) => r.role === 'ASSISTANT');
    assert.equal(replies.length, 2);
    for (const r of replies) {
      assert.deepEqual(checkModelText(r.text as string, '/reply', 'en', validatorDeps.lexicon), [], 'V7 and the rest pass on the stored unresolved text');
      assert.equal(r.text_shown, resolve(r.text as string));
      assert.match(r.text_shown as string, /US\$|Test Stay/, 'a number or name in what was shown came from code');
    }
  });

  test('PC-8 history: earlier answered turns follow the questions turn; screened and fallback turns are left out', async () => {
    const { h, send } = await planned([reply('Yes, {{provider:stay_ccu_T01}} is close.'), { route: 'chat', response: refusal('SYN_CATEGORY') }, reply('Of course.')]);
    await chatEvents(await send('Is the stay close?'));
    await chatEvents(await send('Is it safe for me to fly home a week after my knee replacement?')); // screened: no model call
    await chatEvents(await send('Is there a kitchen?')); // the refusal: TURN fallback
    await chatEvents(await send('Thank you'));
    const history = (chatCalls(h).at(-1)?.input as { history: { role: string; text: string }[] }).history;
    assert.deepEqual(history.map((t) => `${t.role}:${t.text}`), ['assistant:Do you have a budget in mind for the part you pay to MedJourney?', 'user:Is the stay close?', 'assistant:Yes, {{provider:stay_ccu_T01}} is close.']);
  });
});

describe('P5 reply checks (K-1 and V4, V6–V11): a retry with block R, then the TURN fallback; never an invalid event', () => {
  test('K-1: a bracket in the reply is retried with block R (V4 BARE_BRACKET); the second reply is sent', async () => {
    const { h, send } = await planned([reply('Should we reply [REPLY_TIME]?'), reply('Our team replies by email.')]);
    const events = await chatEvents(await send('When will you reply?'));
    assert.deepEqual(kinds(events), ['message:USER', 'message:ASSISTANT', 'done']);
    assert.equal((events[1]?.data as { text: string }).text, 'Our team replies by email.');
    const calls = chatCalls(h);
    assert.deepEqual([calls.length, calls[1]?.attempt], [2, 2]);
    assert.match(String(calls[1]?.retry_message), /V4 BARE_BRACKET at \(root\)/);
    assert.equal(String(calls[1]?.retry_message).includes('REPLY_TIME'), false, 'block R never echoes the text');
  });

  test('K-1 negative probe: two bracket replies end in COORDINATOR_FALLBACK (TURN, no promise), done FALLBACK; no message(ASSISTANT)', async () => {
    const { h, send } = await planned([reply('Is [EMERGENCY NUMBER] right?'), reply('Pick {a} or {b}.')]);
    const events = await chatEvents(await send('Which number do I call?'));
    assert.deepEqual(kinds(events), ['message:USER', 'notice:COORDINATOR_FALLBACK', 'done']);
    const n = events[1]?.data as { scope: string; template_id: string; text: string; presentation: string };
    assert.deepEqual([n.scope, n.template_id, n.presentation], ['TURN', 'ntc_coordinator_fallback_turn.v1', 'CHAT_REPLY']);
    assert.deepEqual([done(events).no_change_reason, done(events).model_called], ['FALLBACK', true]);
    // The schema itself refuses what was never sent: a message(ASSISTANT) holding the bracket.
    const bad = { ...events[0], type: 'message', data: { message_id: 'pmsg_SYN_x', turn_n: 1, role: 'ASSISTANT', text_source: 'MODEL_VALIDATED', text: 'Is [EMERGENCY NUMBER] right?', redaction_counts: null, version: 1 } };
    assert.ok(apiChecker.check('PlanEvent.v1.json', bad).length > 0);
    const trace = (await h.store.listTraces(PLAN)).find((t) => t.stage === 'CHAT');
    assert.deepEqual((trace?.validation as { failures: { check: string; code: string }[] }).failures.map((f) => `${f.check}:${f.code}`), ['V4:BARE_BRACKET', 'V4:BARE_BRACKET']);
    const rows = await h.store.listMessages(PLAN, { afterTurn: null, limit: 10 });
    assert.deepEqual(rows.map((r) => `${r.role}:${r.notice_code ?? ''}:${r.model_called}`), ['USER::false', 'NOTICE:COORDINATOR_FALLBACK:true']);
  });

  test('a digit, a forbidden claim, an unknown placeholder or an empty reply is retried; the retry that passes is sent', async () => {
    for (const bad of ['The stay is 2 km away.', 'This is the best stay.', 'It costs {{cost:it_Z_nothing}}.', '   ']) {
      const { h, send } = await planned([reply(bad), reply('{{provider:stay_ccu_T01}} is close to the hospital.')]);
      const events = await chatEvents(await send('Tell me about the stay.'));
      assert.deepEqual(kinds(events), ['message:USER', 'message:ASSISTANT', 'done'], bad);
      assert.equal(chatCalls(h).length, 2, bad);
    }
  });

  test('a refusal, a malformed answer or a transport failure ends in the TURN fallback (never an error event)', async () => {
    for (const rec of [[{ route: 'chat', response: refusal('SYN_CATEGORY') }], [{ route: 'chat', response: { model: 'claude-opus-5-5', content: [null], stop_reason: 'end_turn' } } as unknown as Recording], []]) {
      const { send } = await planned(rec as Recording[]);
      const events = await chatEvents(await send('Is there a kitchen?'));
      assert.deepEqual(kinds(events), ['message:USER', 'notice:COORDINATOR_FALLBACK', 'done']);
      assert.equal(done(events).no_change_reason, 'FALLBACK');
    }
  });
});

describe('P5 tools and notices', () => {
  test('show_notice: the notice ends the reply; text the model also wrote is dropped and logged; EMERGENCY is an ALERT', async () => {
    const { h, send } = await planned([tool('show_notice', { code: 'CLINICAL_QUESTION' }, 'You can fly after two weeks.'), tool('show_notice', { code: 'EMERGENCY' })]);
    const a = await chatEvents(await send('Tell me about recovery.'));
    assert.deepEqual(kinds(a), ['message:USER', 'notice:CLINICAL_QUESTION', 'done']);
    assert.deepEqual([(a[1]?.data as { presentation: string }).presentation, done(a).no_change_reason, done(a).model_called], ['CHAT_REPLY', 'NOTICE_SHOWN', true]);
    assert.equal(JSON.stringify(a).includes('two weeks'), false, 'the model text is never shown');
    assert.equal(((await h.store.listTraces(PLAN))[1]?.flags as { text_dropped: boolean }).text_dropped, true);
    const b = await chatEvents(await send('He is not well.'));
    assert.deepEqual([kinds(b)[1], (b[1]?.data as { presentation: string }).presentation], ['notice:EMERGENCY', 'ALERT']);
  });

  test('request_plan_change SHIFT_DATES opens the dates form, then the model writes its reply: done FORM_REQUESTED', async () => {
    const { h, send } = await planned([tool('request_plan_change', { change_type: 'SHIFT_DATES', option_set_id: null, slot: null, constraints: [] }), reply('I have opened the dates form for you.')]);
    const events = await chatEvents(await send('Can we go a month later?'));
    assert.deepEqual(kinds(events), ['message:USER', 'tool_status', 'action_required', 'tool_status', 'message:ASSISTANT', 'done']);
    assert.deepEqual(events.slice(1, 4).map((e) => e.data), [{ tool: 'request_plan_change', state: 'STARTED', option_id: null, slot: null }, { action: 'OPEN_DATES_FORM', option_id: null }, { tool: 'request_plan_change', state: 'FINISHED', option_id: null, slot: null }]);
    assert.equal(done(events).no_change_reason, 'FORM_REQUESTED');
    const second = chatCalls(h)[1]?.input as { tool_rounds: { results: { content: unknown }[] }[] };
    assert.deepEqual(second.tool_rounds[0]?.results[0]?.content, { changed: false, reason: 'FORM_OPENED', changed_item_ids: [], placeholders: [] });
  });

  test('get_stays: IDs and booleans only go back to the model (no price, distance figure, name or date)', async () => {
    const { h, send } = await planned([tool('get_stays', { hub: 'CCU', near_hospital_id: 'hosp_ccu_T01', needs: ['KITCHEN'] }), reply('{{provider:stay_ccu_T02}} has a kitchen.')]);
    const events = await chatEvents(await send('Is there a stay with a kitchen?'));
    assert.deepEqual(kinds(events), ['message:USER', 'tool_status', 'tool_status', 'message:ASSISTANT', 'done']);
    const result = (chatCalls(h)[1]?.input as { tool_rounds: { results: { content: { stays: Record<string, unknown>[] } }[] }[] }).tool_rounds[0]?.results[0]?.content;
    assert.ok((result?.stays.length ?? 0) > 0 && (result?.stays ?? []).every((s) => s['kitchen'] === true));
    const text = JSON.stringify(result);
    assert.equal(/display_name|km|minor|rate|price|Test Stay|20[0-9]{2}-/.test(text), false, text);
  });

  test('a locked slot and OTHER change nothing (SLOT_LOCKED, NOT_SUPPORTED); a change whose regenerate call fails ends in the TURN fallback', async () => {
    const { h, cookie, send } = await planned([tool('request_plan_change', { change_type: 'CHEAPER', option_set_id: 'opt_A', slot: 'TRANSFER', constraints: ['LOWER_COST'] }), reply('That part is locked, so it stays as it is.'), tool('request_plan_change', { change_type: 'OTHER', option_set_id: null, slot: null, constraints: [] }), reply('I can help with stays, transport and dates.'), tool('request_plan_change', { change_type: 'CHEAPER', option_set_id: 'opt_A', slot: 'STAY_RECOVERY', constraints: ['LOWER_COST'] })]);
    const lock = await h.api.handle(new Request(`${ORIGIN}/api/v1/plans/${PLAN}/items/it_A_transfer/lock`, { method: 'PUT', headers: { 'content-type': 'application/json', origin: ORIGIN, 'idempotency-key': h.newKey(), cookie }, body: JSON.stringify({ base_version: 1, locked: true }) }));
    assert.equal(lock.status, 200);
    const a = await chatEvents(await send('Find a cheaper cab.', { base_version: 2 }));
    assert.equal(done(a).no_change_reason, 'SLOT_LOCKED');
    const b = await chatEvents(await send('Book me a city tour.', { base_version: 2 }));
    assert.equal(done(b).no_change_reason, 'NOT_SUPPORTED');
    // T-042b: the change runs the regenerate route (P7); with no regenerate answer recorded, the call fails: TURN fallback.
    const c = await chatEvents(await send('Find a cheaper recovery stay.', { base_version: 2 }));
    assert.deepEqual(kinds(c), ['message:USER', 'tool_status', 'tool_status', 'notice:COORDINATOR_FALLBACK', 'tool_status', 'tool_status', 'done']);
    assert.deepEqual(c.filter((e) => e.type === 'tool_status').map((e) => `${(e.data as { tool: string }).tool}:${(e.data as { state: string }).state}`), ['request_plan_change:STARTED', 'regenerate_item:STARTED', 'regenerate_item:FAILED', 'request_plan_change:FAILED']);
    assert.deepEqual([done(c).no_change_reason, done(c).model_called], ['FALLBACK', true]);
  });
});

describe('P5 screens (T05-M1 order) and the kill switch', () => {
  test('T05-M1: the stored USER row and the echo equal screenMessage(raw).text_redacted, written before the notice; raw text is nowhere', async () => {
    const raw = 'My father collapsed, call me on +880 1700 000000';
    const { h, send } = await planned();
    const events = await chatEvents(await send(raw));
    const redacted = screenMessage(raw, validatorDeps.lexicon).text_redacted;
    assert.equal(redacted, 'My father collapsed, call me on [contact]');
    assert.equal((events[0]?.data as { text: string; redaction_counts: unknown }).text, redacted);
    assert.deepEqual((events[0]?.data as { redaction_counts: unknown }).redaction_counts, { contact: 1 });
    const rows = await h.store.listMessages(PLAN, { afterTurn: null, limit: 10 });
    assert.deepEqual(rows.map((r) => r.role), ['USER', 'NOTICE'], 'the USER row is filed before the notice row');
    assert.equal(rows[0]?.text_redacted, redacted);
    const everything = JSON.stringify([events, rows, await h.store.listTraces(PLAN), h.alerts, await h.store.getRun(String(events[0]?.run_id))]);
    assert.equal(everything.includes('1700'), false, 'no event, row, trace, alert or run holds the raw number');
  });

  test('a clinical, guarantee or other-person screen: its CHAT_REPLY notice, done SCREENED, no model call (AC-D3)', async () => {
    const { h, send } = await planned();
    for (const [text, code] of [['Is it safe for me to fly home a week after my knee replacement?', 'CLINICAL_QUESTION'], ['Can you guarantee the price?', 'GUARANTEE_REQUEST']] as const) {
      const events = await chatEvents(await send(text));
      assert.deepEqual(kinds(events), ['message:USER', `notice:${code}`, 'done'], code);
      assert.deepEqual([done(events).no_change_reason, done(events).model_called, (events[1]?.data as { plan_unchanged: boolean }).plan_unchanged], ['SCREENED', false, true], code);
    }
    assert.equal(chatCalls(h).length, 0);
  });

  test('a health detail is stripped, the reminder comes right after the echo, and the turn goes on to the model', async () => {
    const { h, send } = await planned([reply('{{provider:stay_ccu_T01}} is a good fit for that.')]);
    const events = await chatEvents(await send('I have diabetes, can we find a cheaper stay?'));
    assert.deepEqual(kinds(events), ['message:USER', 'notice:HEALTH_DETAIL_REMINDER', 'message:ASSISTANT', 'done']);
    assert.deepEqual((events[0]?.data as { redaction_counts: unknown }).redaction_counts, { health_detail: 1 });
    assert.equal((chatCalls(h)[0]?.input as { text_redacted: string }).text_redacted.includes('diabetes'), false, 'only the stripped text reaches the model');
  });

  test('kill switch on, or a flag store that cannot be read (K-8): the TURN notice with no promise, done KILL_SWITCH, no model call', async () => {
    const a = await planned([reply('x')]);
    a.h.flags.setKillSwitch(true);
    const ea = await chatEvents(await a.send('Is there a kitchen?'));
    assert.deepEqual(kinds(ea), ['message:USER', 'notice:KILL_SWITCH', 'done']);
    assert.deepEqual([(ea[1]?.data as { template_id: string; text: string }).template_id, (ea[1]?.data as { text: string }).text, done(ea).no_change_reason, done(ea).model_called], ['ntc_kill_switch_turn.v1', 'Our online planner is paused right now. Your plan is saved as it is.', 'KILL_SWITCH', false]);
    const b = await planned([reply('x')]);
    b.h.flags.killSwitch = async () => {
      throw new Error('flag store down (synthetic)');
    };
    const eb = await chatEvents(await b.send('Is there a kitchen?'));
    assert.deepEqual([kinds(eb), done(eb).no_change_reason], [['message:USER', 'notice:KILL_SWITCH', 'done'], 'KILL_SWITCH']);
    assert.deepEqual([chatCalls(a.h).length, chatCalls(b.h).length, b.h.alerts.map((x) => x.code)], [0, 0, ['FLAG_STORE_ERROR']]);
  });
});

describe('P5 EMERGENCY: never calls the model, never errors (H-2, H-3, K-2)', () => {
  /** The emergency stream: echo, the pinned ALERT, done SCREENED with no model call. */
  async function emergency(res: Response, h: ReturnType<typeof apiHarness>) {
    const events = await chatEvents(res);
    assert.deepEqual(kinds(events), ['message:USER', 'notice:EMERGENCY', 'done']);
    assert.deepEqual([done(events).no_change_reason, done(events).model_called], ['SCREENED', false]);
    assert.equal((events[1]?.data as { text: string }).text, "This sounds urgent. Please contact your local emergency services or go to the nearest hospital now. If you're already in India, call 0000-0000.");
    assert.equal(chatCalls(h).length, 0, 'no model call');
    return events;
  }

  test('the E01 emergency example, event for event (IDs and clock aside)', async () => {
    const { h, send } = await planned();
    const events = await emergency(await send(EMERGENCY_TEXT), h);
    const example = readApiContract('examples/PlanEvent.E01-emergency-turn.json') as PlanEvent[];
    const strip = (e: PlanEvent) => ({ ...e, run_id: '<run>', at: '<at>', data: { ...(e.data as object), ...('message_id' in (e.data as object) ? { message_id: '<id>' } : {}) } });
    assert.deepEqual(events.map(strip), example.map(strip));
  });

  test('with the kill switch on, an unreadable flag store, no model answer, a store that refuses the rows, a read-only plan, a stale base_version, another run and the turn limit reached', async () => {
    let reads = 0;
    const k = await planned();
    k.h.flags.setKillSwitch(true);
    const read = k.h.flags.killSwitch.bind(k.h.flags);
    k.h.flags.killSwitch = async () => { reads++; return read(); };
    await emergency(await k.send(EMERGENCY_TEXT), k.h);
    assert.equal(reads, 0, 'the flag store is not even read');

    const f = await planned();
    f.h.flags.killSwitch = async () => {
      throw new Error('down');
    };
    await emergency(await f.send(EMERGENCY_TEXT), f.h);

    // A store that refuses the turn's rows: the three events still go out, with an alert.
    const store = createMemoryStore();
    const s = await planned([], { store: { ...store, recordScreenedTurn: async () => { throw new Error('synthetic store outage'); } } });
    await emergency(await s.send(EMERGENCY_TEXT), s.h);
    assert.deepEqual(s.h.alerts.map((a) => [a.code, a.error]), [['STORE_ERROR', 'Error']]);

    const stale = await planned();
    await emergency(await stale.send(EMERGENCY_TEXT, { base_version: 7 }), stale.h);

    const busy = await planned([{ route: 'chat', response: endTurn('Hello.') }], { llm: (inner) => ({ ...inner, chat: async (r) => { await held.wait; return inner.chat(r); } }) });
    const held = gate();
    const first = await busy.send('Hello');
    await emergency(await busy.send(EMERGENCY_TEXT), busy.h);
    held.open();
    await chatEvents(first);

    const limited = await planned([], { config: configWith({ chat_turns_per_plan_per_day: 1 }) });
    await chatEvents(await limited.send('Is it safe for me to fly home a week after my knee replacement?'));
    assert.deepEqual((await errorOf(await limited.send('Is there a kitchen?'))).slice(0, 2), [429, 'RATE_LIMITED']);
    await emergency(await limited.send(EMERGENCY_TEXT), limited.h);
  });

  test('on a read-only plan (a COORDINATOR_FALLBACK version) the emergency still answers; any other turn is 409 PLAN_READ_ONLY', async () => {
    const h = apiHarness({ recordings: [] }); // no compose answer: P1 ends in COORDINATOR_FALLBACK
    const res = await h.create();
    const cookie = cookieOf(res);
    await readEvents(res.body);
    const send = (text: string) => h.post(`/api/v1/plans/pln_SYN_1/messages`, { base_version: 1, text }, { cookie });
    assert.deepEqual((await errorOf(await send('Is there a kitchen?'))).slice(0, 2), [409, 'PLAN_READ_ONLY']);
    const events = await chatEvents(await send(EMERGENCY_TEXT));
    assert.deepEqual(kinds(events), ['message:USER', 'notice:EMERGENCY', 'done']);
  });

  test('the emergency turn is stored (USER and NOTICE rows, an ended run) and replays for the same key', async () => {
    const { h, cookie, send } = await planned();
    const key = '01JFZ8Q4W5T7RS9ABCDEF12300';
    const a = await chatEvents(await send(EMERGENCY_TEXT, {}, { 'idempotency-key': key }));
    const b = await chatEvents(await send(EMERGENCY_TEXT, {}, { 'idempotency-key': key }));
    assert.deepEqual(a, b);
    const rows = await h.store.listMessages(PLAN, { afterTurn: null, limit: 10 });
    assert.deepEqual(rows.map((r) => `${r.turn_n}:${r.role}:${r.notice_code ?? r.screen_result}`), ['1:USER:EMERGENCY', '1:NOTICE:EMERGENCY']);
    assert.deepEqual([(await h.store.getRun(String(a[0]?.run_id)))?.state, await h.store.activeRun(PLAN)], ['DONE', null]);
    assert.equal(cookie.length > 0, true);
  });
});

describe('review R-3 (T-046; API v1.2.3 §2.8 CHAT): a change block may end with its PLAN notice, and the reply follows', () => {
  test('a step-free stay nobody has (NEED_UNMET): plan_changed → option → warning* → notice(MISSING_DATA_NO_ACCESSIBLE_STAY, PLAN) → FINISHED → message(ASSISTANT) → done', async () => {
    const stays = clone(csE01);
    for (const st of stays.stays) Object.assign(st.accessibility, { step_free: false, accessible_room: false });
    const compose = referenceComposition(generateOptionSets({ request: clone(requestE01), candidateSet: clone(stays), optionSetsId: 'os_probe', priceVariant: 'A', config: configWith().pipeline.planner }).optionSets);
    const h = apiHarness({ candidates: stays, countryConfig: stays, ids: E01_IDS, recordings: [{ route: 'compose', response: endTurn(compose) }, tool('request_plan_change', { change_type: 'ACCESSIBILITY', option_set_id: 'opt_A', slot: 'STAY_RECOVERY', constraints: [] }), reply('I looked for a step-free stay for you.')] });
    const created = await h.create();
    const cookie = cookieOf(created);
    await readEvents(created.body);
    const events = await chatEvents(await h.post(PATH, { base_version: 1, text: 'We need a step-free stay.' }, { cookie }));
    const order = kinds(events).filter((k) => k !== 'warning' && k !== 'tool_status');
    assert.deepEqual(order, ['message:USER', 'plan_changed', 'option', 'notice:MISSING_DATA_NO_ACCESSIBLE_STAY', 'message:ASSISTANT', 'done']);
    const notice = events.find((e) => e.type === 'notice')?.data as { scope: string };
    assert.equal(notice.scope, 'PLAN', 'part of the new version, so it does not end the reply');
    assert.equal(done(events).result, 'VERSION_CREATED');
    // The checker's side of the rule: a TURN notice ends the reply; a PLAN notice away from its change block is refused.
    const asTurn = events.map((e) => (e.type === 'notice' ? { ...e, data: { ...e.data, scope: 'TURN' } } : e)) as StreamEvent[];
    assert.match(chatOrderProblems(asTurn).join(), /message at seq \d+ follows the event that ended the turn/);
    const user = events[0] as StreamEvent;
    const plan = events.find((e) => e.type === 'notice') as StreamEvent;
    const loose = [user, { ...plan, seq: 2 }, { ...(events.at(-2) as StreamEvent), seq: 3 }, { ...(events.at(-1) as StreamEvent), seq: 4 }];
    assert.match(chatOrderProblems(loose).join(), /PLAN notice at seq 2 is not at the end of a change block/);
  });
});

describe('P5 EMERGENCY with a reused Idempotency-Key (review R-6, C-48)', () => {
  const rowsOf = async (h: ReturnType<typeof apiHarness>) => (await h.store.listMessages(PLAN, { afterTurn: null, limit: 20 })).map((r) => `${r.turn_n}:${r.role}:${r.notice_code ?? r.screen_result ?? ''}`);

  test('an emergency sent with a key that already holds another turn gets the emergency text, not 422; its retry replays the same run, counted once', async () => {
    const { h, send } = await planned([reply('Yes, there is a lift.')]);
    const key = '01JFZ8Q4W5T7RS9ABCDEF12340';
    await chatEvents(await send('Is there a lift?', {}, { 'idempotency-key': key }));
    const res = await send(EMERGENCY_TEXT, {}, { 'idempotency-key': key });
    const events = await chatEvents(res);
    assert.deepEqual(kinds(events), ['message:USER', 'notice:EMERGENCY', 'done']);
    assert.equal((events[1]?.data as { text: string }).text, "This sounds urgent. Please contact your local emergency services or go to the nearest hospital now. If you're already in India, call 0000-0000.");
    assert.deepEqual([done(events).no_change_reason, done(events).model_called], ['SCREENED', false]);
    assert.equal(chatCalls(h).length, 1, 'only the first turn called the model');
    const again = await chatEvents(await send(EMERGENCY_TEXT, {}, { 'idempotency-key': key }));
    assert.deepEqual(again, events, 'the retry replays the emergency run');
    assert.deepEqual(await rowsOf(h), ['1:USER:', '1:ASSISTANT:', '2:USER:EMERGENCY', '2:NOTICE:EMERGENCY']);
    assert.equal((await h.store.getSession(PLAN))?.chat_turns, 2, 'the retry is not a new turn');
    // The first turn's key is untouched: its own replay still works, and any other non-emergency body is still 422.
    assert.equal((await send('Is there a lift?', {}, { 'idempotency-key': key })).status, 200);
    assert.deepEqual((await errorOf(await send('Something else', {}, { 'idempotency-key': key }))).slice(0, 2), [422, 'IDEMPOTENCY_KEY_REUSED']);
    assert.deepEqual(h.alerts, []);
  });

  test('if the key is taken while the emergency runs, the emergency is still answered and filed under its own key', async () => {
    const inner = createMemoryStore();
    let hide = false;
    const store: PlanStore = { ...inner, getIdempotencyKey: async (...a) => (hide ? null : inner.getIdempotencyKey(...a)) };
    const { h, send } = await planned([reply('Yes, there is a lift.')], { store });
    const key = '01JFZ8Q4W5T7RS9ABCDEF12341';
    await chatEvents(await send('Is there a lift?', {}, { 'idempotency-key': key }));
    hide = true; // the turn sees no key; the store finds it when the emergency is filed, as if it was taken in between
    const events = await chatEvents(await send(EMERGENCY_TEXT, {}, { 'idempotency-key': key }));
    assert.deepEqual(kinds(events), ['message:USER', 'notice:EMERGENCY', 'done']);
    assert.deepEqual(await rowsOf(h), ['1:USER:', '1:ASSISTANT:', '2:USER:EMERGENCY', '2:NOTICE:EMERGENCY']);
    assert.deepEqual([(await h.store.getRun(String(events[0]?.run_id)))?.state, h.alerts], ['DONE', []]);
  });
});

describe('P5 errors (API §2.6) and idempotency (§2.5)', () => {
  test('body, access, version, read-only, run and limit checks answer with their codes before any stream', async () => {
    const { h, cookie, send } = await planned([{ route: 'chat', response: endTurn('Hello.') }], { llm: (inner) => ({ ...inner, chat: async (r) => { await held.wait; return inner.chat(r); } }) });
    const held = gate();
    for (const [body, path, reason] of [
      [{ base_version: 1 }, '/text', 'REQUIRED'],
      [{ base_version: 1, text: '' }, '/text', 'RANGE'],
      [{ base_version: 1, text: '   ' }, '/text', 'RANGE'],
      [{ base_version: 1, text: 'x'.repeat(1001) }, '/text', 'RANGE'],
      [{ base_version: 1, text: 7 }, '/text', 'TYPE'],
      [{ base_version: 0, text: 'hi' }, '/base_version', 'RANGE'],
      [{ text: 'hi' }, '/base_version', 'REQUIRED'],
      [{ base_version: 1, text: 'hi', name: 'x' }, '', 'UNKNOWN_FIELD'],
    ] as const) {
      const [status, code, err] = await errorOf(await h.post(PATH, body, { cookie }));
      assert.deepEqual([status, code, (err['fields'] as { path: string; reason: string }[]).some((f) => f.path === path && f.reason === reason)], [400, 'VALIDATION_FAILED', true], JSON.stringify(body).slice(0, 60));
    }
    assert.deepEqual((await errorOf(await send('hi', { base_version: 2 }))).slice(0, 2), [409, 'VERSION_CONFLICT']);
    assert.equal((await errorOf(await send('hi', { base_version: 2 })))[2]['current_version'], 1);
    assert.deepEqual((await errorOf(await h.post(PATH, { base_version: 1, text: 'hi' }, { cookie: `mj_device=${'Z'.repeat(43)}` }))).slice(0, 2), [404, 'PLAN_NOT_FOUND']);
    assert.deepEqual((await errorOf(await h.post(PATH, { base_version: 1, text: 'hi' }, { cookie, origin: 'https://evil.invalid' }))).slice(0, 2), [403, 'ORIGIN_NOT_ALLOWED']);
    assert.deepEqual((await errorOf(await h.post(PATH, { base_version: 1, text: 'hi' }, { cookie, 'content-type': 'text/plain' }))).slice(0, 2), [415, 'UNSUPPORTED_MEDIA_TYPE']);
    assert.deepEqual((await errorOf(await h.post(PATH, { base_version: 1, text: 'hi' }, { cookie, 'idempotency-key': 'nope' }))).slice(0, 2), [400, 'IDEMPOTENCY_KEY_REQUIRED']);
    const first = await send('Hello');
    const [status, code, err] = await errorOf(await send('Again'));
    assert.deepEqual([status, code, err['run_id']], [409, 'RUN_IN_PROGRESS', first.headers.get('mj-run-id')]);
    held.open();
    await chatEvents(first);
    assert.equal((await h.store.getSession(PLAN))?.chat_turns, 1, 'the refused turn was not counted');
  });

  test("429 CHAT_TURNS with limit_value past the day's turns; the same key and body re-attach; another body is 422", async () => {
    const { h, cookie } = await planned([reply('Yes.'), reply('No.')], { config: configWith({ chat_turns_per_plan_per_day: 2 }) });
    const key = '01JFZ8Q4W5T7RS9ABCDEF12301';
    const a = await chatEvents(await h.post(PATH, { base_version: 1, text: 'Is there a kitchen?' }, { cookie, 'idempotency-key': key }));
    const again = await chatEvents(await h.post(PATH, { base_version: 1, text: 'Is there a kitchen?' }, { cookie, 'idempotency-key': key }));
    assert.deepEqual(again, a, 'a replay is the same run and is not a new turn');
    assert.deepEqual((await errorOf(await h.post(PATH, { base_version: 1, text: 'Something else' }, { cookie, 'idempotency-key': key }))).slice(0, 2), [422, 'IDEMPOTENCY_KEY_REUSED']);
    await chatEvents(await h.post(PATH, { base_version: 1, text: 'And a lift?' }, { cookie }));
    const [status, code, err] = await errorOf(await h.post(PATH, { base_version: 1, text: 'One more?' }, { cookie }));
    assert.deepEqual([status, code, err['limit'], err['limit_value']], [429, 'RATE_LIMITED', 'CHAT_TURNS', 2]);
    assert.equal(chatCalls(h).length, 2);
  });

  test('a buffer that is gone: the same key rebuilds the stored terminal event exactly', async () => {
    const { h, cookie } = await planned([reply('Yes, {{provider:stay_ccu_T01}} is close.')]);
    const key = '01JFZ8Q4W5T7RS9ABCDEF12302';
    const a = await chatEvents(await h.post(PATH, { base_version: 1, text: 'Is it close?' }, { cookie, 'idempotency-key': key }));
    h.advance(601_000);
    const b = await readEvents((await h.post(PATH, { base_version: 1, text: 'Is it close?' }, { cookie, 'idempotency-key': key })).body);
    assert.deepEqual([b.length, b[0]?.type, b[0]?.seq, b[0]?.data], [1, 'done', a.at(-1)?.seq, a.at(-1)?.data]);
    assert.deepEqual(apiChecker.check('PlanEvent.v1.json', b[0]), []);
  });
});

describe('P5 on the read path: J-11 and chat state', () => {
  test('after turns, PlanView chat.turns_today counts them (P2)', async () => {
    const { h, cookie, send } = await planned([reply('Yes.')]);
    await chatEvents(await send('Is it close?'));
    await chatEvents(await send('Can you guarantee the price?'));
    const view = (await (await h.get(`/api/v1/plans/${PLAN}`, { cookie })).json()) as { plan_session: { chat: { turns_today: number; enabled: boolean } }; plan: RenderedPlan };
    assert.deepEqual([view.plan_session.chat.turns_today, view.plan_session.chat.enabled, view.plan.version], [2, true, 1], 'chat never makes a version by itself');
  });
});
