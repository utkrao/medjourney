// Test support (WP-10): synthetic, API-shaped recorded responses (runbook §0: the refusal
// path is tested with recorded or mocked responses, never by provoking a real refusal).
// Shapes follow runbook §1 S10 (refusal) and S11 (server-side fallback) [VERIFY at WP-13].
// IDs and token counts are synthetic.

import type { RawResponse } from '../types.ts';

const USAGE = { input_tokens: 4900, output_tokens: 2100, cache_read_input_tokens: 1600, cache_creation_input_tokens: 0 };

/** A normal structured answer: stop_reason end_turn, the JSON in one text block. */
export function endTurn(output: unknown, model = 'claude-opus-5-5', id = 'msg_SYN_end_turn'): RawResponse {
  return {
    id,
    type: 'message',
    role: 'assistant',
    model,
    content: [{ type: 'text', text: typeof output === 'string' ? output : JSON.stringify(output) }],
    stop_reason: 'end_turn',
    stop_details: null,
    usage: { ...USAGE },
  };
}

/** S10: HTTP 200 with stop_reason refusal and stop_details; a partial answer may sit in content and must not be read. */
export function refusal(category = 'SYN_POLICY_CATEGORY', partial = '{"options": [{"option_set_id": "opt_A"'): RawResponse {
  return {
    id: 'msg_SYN_refusal',
    type: 'message',
    role: 'assistant',
    model: 'claude-opus-5-5',
    content: [{ type: 'text', text: partial }],
    stop_reason: 'refusal',
    stop_details: { type: 'refusal', category, explanation: 'Synthetic refusal explanation (never shown to users).' },
    usage: { ...USAGE, output_tokens: 40 },
  };
}

/** S11: server-side fallback answered: the fallback model in `model`, a `fallback` block and a `fallback_message` iteration. */
export function fallbackAnswer(output: unknown, fallbackModel = 'claude-opus-5', requested = 'claude-opus-5-5'): RawResponse {
  return {
    id: 'msg_SYN_fallback',
    type: 'message',
    role: 'assistant',
    model: fallbackModel,
    content: [
      { type: 'fallback', from_model: requested, to_model: fallbackModel },
      { type: 'text', text: JSON.stringify(output) },
    ],
    stop_reason: 'end_turn',
    stop_details: null,
    usage: {
      ...USAGE,
      iterations: [
        { type: 'message', model: requested, stop_reason: 'refusal' },
        { type: 'fallback_message', model: fallbackModel },
      ],
    },
  };
}

/** An answer cut off at the token limit. */
export function maxTokens(partial = '{"options": ['): RawResponse {
  return { id: 'msg_SYN_max_tokens', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [{ type: 'text', text: partial }], stop_reason: 'max_tokens', usage: { ...USAGE } };
}

/** A chat answer with one strict tool call (chat-tools.v1.json `show_notice`). */
export function toolCall(name: string, input: unknown, text = ''): RawResponse {
  return {
    id: 'msg_SYN_tool_use',
    type: 'message',
    role: 'assistant',
    model: 'claude-opus-5-5',
    content: [...(text === '' ? [] : [{ type: 'text', text }]), { type: 'tool_use', id: 'toolu_SYN_0001', name, input }],
    stop_reason: 'tool_use',
    usage: { ...USAGE },
  };
}
