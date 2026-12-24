// WP-10: the planner LLM client over the replay transport, including spike-runbook step
// 9b (a refusal-shaped response: nothing parsed, category kept) and 9c (a fallback-shaped
// response: answered_by_model set), and stop_reason handling for V0.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { readContract } from '../core/test-support/contracts.ts';
import { deps, optionSetsE01 } from '../core/test-support/validator-deps.ts';
import { validateComposition } from '../core/validator/validator.ts';
import { createPlannerLlm, isFallbackAnswer, normaliseResponse } from './client.ts';
import { createRecordingTransport, createReplayTransport } from './replay.ts';
import { endTurn, fallbackAnswer, maxTokens, refusal, toolCall } from './test-support/recordings.ts';
import { DEFAULT_ROUTES, LlmTransportError, type LlmResult, type TransportRequest } from './types.ts';

const compositionE01 = readContract('examples/PlanComposition.E01.json');
const VIEW = { schema_version: 'ModelView.v1', compose: { note: 'a projection; the replay never reads it' } };

/** What the validator's V0 receives from a client result. */
const v0Input = (r: LlmResult) => ({ stop_reason: r.stop_reason, output: r.output });

describe('compose over the replay transport', () => {
  test('end_turn: the JSON text is returned and validates (E01 passes stage 1); route config travels with it', async () => {
    const transport = createReplayTransport([{ route: 'compose', response: endTurn(compositionE01) }]);
    const llm = createPlannerLlm(transport);
    const r = await llm.compose({ view: VIEW, language: 'en', attempt: 1, retry_message: null });
    assert.equal(r.stop_reason, 'end_turn');
    assert.deepEqual(JSON.parse(r.output as string), compositionE01);
    assert.equal(r.requested_model, 'claude-opus-5-5');
    assert.equal(r.answered_by_model, 'claude-opus-5-5');
    assert.equal(r.fallback, null);
    assert.equal(r.refusal, null);
    assert.deepEqual([r.effort, r.prompt_version, r.schema_version], ['medium', 'compose.v1.3', 'PlanComposition.v1 (contracts v1.3)']);
    assert.deepEqual(r.usage, { input_tokens: 4900, output_tokens: 2100, cache_read_input_tokens: 1600, cache_creation_input_tokens: 0 });
    const v = validateComposition({ response: v0Input(r), option_sets: optionSetsE01, language: 'en' }, deps);
    assert.equal(v.passed, true, v.pairs.join(' '));
    assert.deepEqual(transport.calls[0], { route: 'compose', model: 'claude-opus-5-5', effort: 'medium', prompt_version: 'compose.v1.3', schema_version: 'PlanComposition.v1 (contracts v1.3)', attempt: 1, language: 'en', input: VIEW, retry_message: null } satisfies TransportRequest);
  });

  test('runbook 9b: a refusal-shaped response is not parsed; V0 reports REFUSAL; the category is kept for the trace', async () => {
    const llm = createPlannerLlm(createReplayTransport([{ route: 'compose', response: refusal('SYN_CATEGORY_A') }]));
    const r = await llm.compose({ view: VIEW, language: 'en', attempt: 1, retry_message: null });
    assert.equal(r.stop_reason, 'refusal');
    assert.equal(r.output, null, 'nothing is read from content, even the partial answer');
    assert.equal(r.text, null);
    assert.deepEqual(r.refusal, { category: 'SYN_CATEGORY_A', explanation: 'Synthetic refusal explanation (never shown to users).' });
    const v = validateComposition({ response: v0Input(r), option_sets: optionSetsE01, language: 'en' }, deps);
    assert.deepEqual([v.pairs, v.checks_run], [['V0:REFUSAL'], ['V0']]);
  });

  test('runbook 9c: a fallback-shaped response sets answered_by_model and the fallback pair; the output is still read', async () => {
    const raw = fallbackAnswer(compositionE01, 'claude-opus-5');
    assert.equal(isFallbackAnswer(raw), true);
    const llm = createPlannerLlm(createReplayTransport([{ route: 'compose', response: raw }]));
    const r = await llm.compose({ view: VIEW, language: 'en', attempt: 1, retry_message: null });
    assert.equal(r.requested_model, 'claude-opus-5-5');
    assert.equal(r.answered_by_model, 'claude-opus-5');
    assert.deepEqual(r.fallback, { from_model: 'claude-opus-5-5', to_model: 'claude-opus-5' });
    assert.deepEqual(JSON.parse(r.output as string), compositionE01, 'the fallback block is skipped; only text blocks are read');
    // Either marker alone is enough.
    assert.equal(isFallbackAnswer({ ...raw, content: raw.content.filter((b) => b.type !== 'fallback') }), true);
    assert.equal(isFallbackAnswer({ ...raw, usage: {} }), true);
    assert.equal(isFallbackAnswer(endTurn(compositionE01)), false);
  });

  test('stop_reason handling for V0: max_tokens and tool_use give no output (MAX_TOKENS, PARSE)', async () => {
    const llm = createPlannerLlm(createReplayTransport([
      { route: 'compose', response: maxTokens() },
      { route: 'compose', response: { ...endTurn(compositionE01), stop_reason: 'tool_use' } },
    ]));
    const cut = await llm.compose({ view: VIEW, language: 'en', attempt: 1, retry_message: null });
    const odd = await llm.compose({ view: VIEW, language: 'en', attempt: 2, retry_message: 'block R' });
    assert.equal(cut.output, null);
    assert.equal(odd.output, null);
    assert.deepEqual(validateComposition({ response: v0Input(cut), option_sets: optionSetsE01, language: 'en' }, deps).pairs, ['V0:MAX_TOKENS']);
    assert.deepEqual(validateComposition({ response: v0Input(odd), option_sets: optionSetsE01, language: 'en' }, deps).pairs, ['V0:PARSE']);
  });

  test('a retry carries block R as retry_message (S15); attempts outside 1-3 or block R on a first call are refused', async () => {
    const transport = createReplayTransport([{ route: 'compose', response: endTurn(compositionE01), times: 2 }]);
    const llm = createPlannerLlm(transport);
    await llm.compose({ view: VIEW, language: 'en', attempt: 1, retry_message: null });
    await llm.compose({ view: VIEW, language: 'en', attempt: 2, retry_message: 'A previous answer to this data failed these checks.' });
    assert.deepEqual(transport.calls.map((c) => [c.attempt, c.retry_message]), [[1, null], [2, 'A previous answer to this data failed these checks.']]);
    await assert.rejects(llm.compose({ view: VIEW, language: 'en', attempt: 4, retry_message: 'x' }), RangeError);
    await assert.rejects(llm.compose({ view: VIEW, language: 'en', attempt: 1, retry_message: 'x' }), RangeError);
    await assert.rejects(llm.compose({ view: VIEW, language: 'en', attempt: 2, retry_message: null }), RangeError);
  });

  test('route overrides (e.g. the spike\'s Opus 5.6 arm or high effort) are sent and recorded', async () => {
    const transport = createReplayTransport([{ route: 'compose', response: endTurn(compositionE01, 'claude-opus-5-6') }]);
    const llm = createPlannerLlm(transport, { routes: { compose: { ...DEFAULT_ROUTES.compose, model: 'claude-opus-5-6', effort: 'high' } } });
    const r = await llm.compose({ view: VIEW, language: 'en', attempt: 1, retry_message: null });
    assert.deepEqual([transport.calls[0]?.model, transport.calls[0]?.effort, r.answered_by_model, r.fallback], ['claude-opus-5-6', 'high', 'claude-opus-5-6', null]);
  });
});

describe('chat and regenerate routes', () => {
  test('chat: text and strict tool calls are returned on tool_use; effort low; nothing from a refusal', async () => {
    const transport = createReplayTransport([
      { route: 'chat', response: toolCall('show_notice', { code: 'CLINICAL_QUESTION' }) },
      { route: 'chat', response: refusal('SYN_CATEGORY_B', 'partial reply') },
    ]);
    const llm = createPlannerLlm(transport);
    const r = await llm.chat({ view: { options: [] }, text_redacted: 'Would flying home soon be OK?', language: 'en' });
    assert.deepEqual(r.tool_calls, [{ id: 'toolu_SYN_0001', name: 'show_notice', input: { code: 'CLINICAL_QUESTION' } }]);
    assert.equal(r.text, '');
    assert.equal(r.output, null, 'chat has no structured output');
    assert.deepEqual([transport.calls[0]?.effort, transport.calls[0]?.prompt_version, transport.calls[0]?.schema_version], ['low', 'chat-refine.v1.2', null]);
    assert.deepEqual(transport.calls[0]?.input, { view: { options: [] }, history: [], placeholders: [], text_redacted: 'Would flying home soon be OK?', tool_rounds: [] }, 'only the redacted text is sent');
    // WP-16 part 2 (T-042a): the PC-8 history, the allow-list, this turn's tool rounds and a reply retry pass through as given.
    const t2 = createReplayTransport([{ route: 'chat', response: toolCall('show_notice', { code: 'OUT_OF_SCOPE' }) }]);
    await createPlannerLlm(t2).chat({ view: {}, text_redacted: 'b', language: 'en', history: [{ role: 'assistant', text: 'q' }, { role: 'user', text: 'a' }], placeholders: ['{{cost:it_A_transfer}}'], tool_rounds: [{ calls: [{ id: 't1', name: 'get_stays', input: {} }], results: [{ tool_use_id: 't1', content: { stays: [] } }] }], attempt: 2, retry_message: 'R' });
    assert.deepEqual([t2.calls[0]?.attempt, t2.calls[0]?.retry_message, (t2.calls[0]?.input as { history: unknown[] }).history.length, (t2.calls[0]?.input as { tool_rounds: unknown[] }).tool_rounds.length], [2, 'R', 2, 1]);
    const refused = await llm.chat({ view: {}, text_redacted: 'x', language: 'en' });
    assert.deepEqual([refused.text, refused.tool_calls, refused.refusal?.category], [null, [], 'SYN_CATEGORY_B']);
  });

  test('regenerate: structured output on end_turn; effort low; RegenerateItem schema version', async () => {
    const item = readContract('examples/RegenerateItem.E29.json');
    const transport = createReplayTransport([{ route: 'regenerate', response: endTurn(item) }]);
    const r = await createPlannerLlm(transport).regenerate({ context: { option_set_id: 'opt_A' }, language: 'en' });
    assert.deepEqual(JSON.parse(r.output as string), item);
    assert.deepEqual([r.effort, r.prompt_version, r.schema_version], ['low', 'regenerate-item.v1.3', 'RegenerateItem.v1 (contracts v1.3)']);
  });
});

describe('review W-3 (T-027 P8): route defaults', () => {
  test('DEFAULT_ROUTES and each route object are frozen: a model or effort change throws', () => {
    const r = DEFAULT_ROUTES as unknown as Record<string, { model: string; effort: string }>;
    assert.throws(() => { (r.compose as { model: string }).model = 'x'; }, TypeError);
    assert.throws(() => { (r.chat as { effort: string }).effort = 'max'; }, TypeError);
    assert.throws(() => { r.extra = { model: 'x', effort: 'low' }; }, TypeError);
    assert.equal(DEFAULT_ROUTES.compose.model, 'claude-opus-5-5');
    for (const route of Object.values(DEFAULT_ROUTES)) assert.ok(Object.isFrozen(route));
  });
});

describe('normaliseResponse', () => {
  const request: TransportRequest = { ...DEFAULT_ROUTES.compose, route: 'compose', attempt: 1, language: 'en', input: null, retry_message: null };

  test('a malformed raw response throws; missing usage counts are 0; a refusal without stop_details keeps null category', () => {
    assert.throws(() => normaliseResponse({ model: 'm', stop_reason: 'end_turn' } as never, request), TypeError);
    assert.throws(() => normaliseResponse(null as never, request), TypeError);
    const r = normaliseResponse({ model: 'claude-opus-5-5', content: [], stop_reason: 'refusal' }, request);
    assert.deepEqual([r.refusal, r.usage.output_tokens, r.response_id], [{ category: null, explanation: null }, 0, null]);
    const odd = normaliseResponse({ model: 'claude-opus-5-5', content: [{ type: 'text', text: 'a' }, { type: 'text', text: 1 } as never, { type: 'tool_use' } as never], stop_reason: 'end_turn', usage: { output_tokens: -3 } }, request);
    assert.deepEqual([odd.output, odd.usage.output_tokens, odd.tool_calls], ['a', 0, []]);
  });

  test('review W-1: a null block, a non-list usage.iterations or a string stop_details is a shape error too', () => {
    assert.throws(() => normaliseResponse({ model: 'm', stop_reason: 'end_turn', content: [null] } as never, request), TypeError);
    assert.throws(() => normaliseResponse({ model: 'm', stop_reason: 'end_turn', content: [], usage: { iterations: 'x' } } as never, request), TypeError);
    assert.throws(() => normaliseResponse({ model: 'm', stop_reason: 'end_turn', content: [], stop_details: 'x' } as never, request), TypeError);
  });

  test('review W-1: through the client a malformed response is an LlmTransportError that names the shape, not the payload', async () => {
    const payload = endTurn(compositionE01) as unknown as Record<string, unknown>;
    const { model: _m, ...noModel } = payload;
    const llm = createPlannerLlm(createReplayTransport([{ route: 'compose', response: noModel as never }]));
    await assert.rejects(llm.compose({ view: VIEW, language: 'en', attempt: 1, retry_message: null }), (e: unknown) => e instanceof LlmTransportError && e.code === 'MALFORMED_RESPONSE' && /^compose: malformed provider response/.test(e.message) && !e.message.includes('opt_A'));
  });
});

describe('record/replay', () => {
  test('the recording transport keeps request/response pairs that replay identically', async () => {
    const live = createReplayTransport([{ route: 'compose', response: endTurn(compositionE01) }, { route: 'chat', response: toolCall('show_notice', { code: 'OUT_OF_SCOPE' }) }]);
    const recorder = createRecordingTransport(live);
    const a = createPlannerLlm(recorder);
    const first = await a.compose({ view: VIEW, language: 'en', attempt: 1, retry_message: null });
    const chat = await a.chat({ view: {}, text_redacted: 'Can you book a museum trip?', language: 'en' });
    assert.equal(recorder.pairs.length, 2);
    const replayed = createPlannerLlm(createReplayTransport(recorder.toRecordings()));
    assert.deepEqual(await replayed.compose({ view: VIEW, language: 'en', attempt: 1, retry_message: null }), first);
    assert.deepEqual(await replayed.chat({ view: {}, text_redacted: 'Can you book a museum trip?', language: 'en' }), chat);
  });
});
