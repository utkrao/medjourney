// The planner's LLM client (WP-10): one `PlannerLlm` over any `LlmTransport`.
//
// It builds the provider-agnostic request for each route (model, effort and versions from
// the route config) and turns the raw response into an `LlmResult`:
// - S10: `stop_reason` is read first. Only `end_turn` lets the client read the structured
//   output (compose, regenerate); chat also reads text and tool calls on `tool_use`. A
//   refusal returns nothing from `content`, even if a partial answer is there, and keeps
//   `stop_details.category` for the trace. `max_tokens` and any other reason return no
//   output, so V0 reports MAX_TOKENS or PARSE.
// - S11: the answering model is `model`. A `fallback_message` entry in `usage.iterations`,
//   or a `fallback` content block, marks a server-side fallback answer. Whether a fallback
//   answer may serve users is the pipeline's call (runbook step 9: not until that model
//   passes the eval hard gates).
// - T-053 (C-39, review J-1(b)): a call takes the run's AbortSignal. Nothing is sent once it has fired. In flight, the
//   transport gets the signal and stops the provider request; and whether or not it does, the call ends here at once
//   with LlmAbortedError, carrying the usage the transport had reported (sendUntilAborted). An answer that arrives
//   after the abort is never returned.
// No network, no SDK, no key, no environment read.

import {
  abortedCallOf,
  DEFAULT_ROUTES,
  LlmAbortedError,
  LlmTransportError,
  type ChatRequest,
  type ComposeRequest,
  type LlmCallOptions,
  type LlmResult,
  type LlmRoute,
  type LlmTransport,
  type PlannerLlm,
  type RawResponse,
  type RegenerateRequest,
  type RouteConfig,
  type ToolCall,
  type TransportRequest,
  type Usage,
} from './types.ts';

function count(v: unknown): number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 ? v : 0;
}

/** Usage counts from a raw `usage` object (missing or odd counts are 0). */
export function usageFrom(u: RawResponse['usage'] | null | undefined): Usage {
  const v: Record<string, unknown> = u !== null && typeof u === 'object' ? u : {};
  return {
    input_tokens: count(v['input_tokens']),
    output_tokens: count(v['output_tokens']),
    cache_read_input_tokens: count(v['cache_read_input_tokens']),
    cache_creation_input_tokens: count(v['cache_creation_input_tokens']),
  };
}

function usageOf(raw: RawResponse): Usage {
  return usageFrom(raw.usage);
}

/** Review U-2 (T-057): two usage reports merged count by count; counts only grow during a call, so the larger one stands. */
export function mergeUsage(a: Usage | null, b: Usage): Usage {
  if (a === null) return b;
  return {
    input_tokens: Math.max(a.input_tokens, b.input_tokens),
    output_tokens: Math.max(a.output_tokens, b.output_tokens),
    cache_read_input_tokens: Math.max(a.cache_read_input_tokens, b.cache_read_input_tokens),
    cache_creation_input_tokens: Math.max(a.cache_creation_input_tokens, b.cache_creation_input_tokens),
  };
}

/**
 * T-053: sends one request with the run's signal. The transport is asked to stop on the abort (TransportOptions.signal).
 * Whether or not it does, the call ends here as soon as the signal fires, with LlmAbortedError and the usage the
 * transport had reported by then, so a transport that ignores its signal can't hold a run or its generation slot. An
 * answer that comes after the abort is dropped.
 */
function sendUntilAborted(transport: LlmTransport, request: TransportRequest, signal: AbortSignal): Promise<RawResponse> {
  return new Promise<RawResponse>((resolve, reject) => {
    let reported: Usage | null = null;
    let settled = false;
    const onAbort = (): void => {
      if (settled) return;
      settled = true;
      reject(new LlmAbortedError(abortedCallOf(request, true, reported)));
    };
    /** True for the first outcome only; the abort listener goes either way. */
    const first = (): boolean => {
      signal.removeEventListener('abort', onAbort);
      if (settled) return false;
      settled = true;
      return true;
    };
    signal.addEventListener('abort', onAbort, { once: true });
    let sent: Promise<RawResponse>;
    try {
      sent = transport.send(request, {
        signal,
        onUsage: (u) => {
          if (!settled) reported = mergeUsage(reported, usageFrom(u));
        },
      });
    } catch (e) {
      if (first()) reject(e);
      return;
    }
    sent.then(
      (raw) => {
        if (first()) resolve(raw);
      },
      (e: unknown) => {
        if (first()) reject(e);
      },
    );
  });
}

function textOf(raw: RawResponse): string {
  return raw.content
    .filter((b): b is { type: 'text'; text: string } => b.type === 'text' && typeof (b as { text?: unknown }).text === 'string')
    .map((b) => b.text)
    .join('');
}

function toolCallsOf(raw: RawResponse): ToolCall[] {
  return raw.content
    .filter((b) => b.type === 'tool_use')
    .map((b) => {
      const t = b as { id?: unknown; name?: unknown; input?: unknown };
      return { id: typeof t.id === 'string' ? t.id : '', name: typeof t.name === 'string' ? t.name : '', input: t.input };
    });
}

/** True when server-side fallback answered (S11). */
export function isFallbackAnswer(raw: RawResponse): boolean {
  const iterations = raw.usage?.iterations ?? [];
  return iterations.some((i) => i.type === 'fallback_message') || raw.content.some((b) => b.type === 'fallback');
}

const isObject = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Normalises one raw response for the route that asked for it. Pure. Throws TypeError on a malformed shape (W-1: `call` maps it to LlmTransportError). */
export function normaliseResponse(raw: RawResponse, request: TransportRequest): LlmResult {
  if (raw === null || typeof raw !== 'object' || !Array.isArray(raw.content) || typeof raw.stop_reason !== 'string' || typeof raw.model !== 'string') {
    throw new TypeError('LLM response: expected an object with model, content[] and stop_reason');
  }
  // Every block must be an object with a string type, and usage (if any) an object whose iterations (if any) are objects:
  // otherwise the readers below would throw a bare TypeError of their own (T-027 W-1).
  if (!raw.content.every((b) => isObject(b) && typeof b.type === 'string')) throw new TypeError('LLM response: every content block needs a string type');
  const usage: unknown = raw.usage;
  if (usage !== undefined && usage !== null && !isObject(usage)) throw new TypeError('LLM response: usage must be an object');
  const iterations: unknown = isObject(usage) ? usage.iterations : undefined;
  if (iterations !== undefined && !(Array.isArray(iterations) && iterations.every(isObject))) throw new TypeError('LLM response: usage.iterations must be a list of objects');
  if (raw.stop_details !== undefined && raw.stop_details !== null && !isObject(raw.stop_details)) throw new TypeError('LLM response: stop_details must be an object');
  const stop = raw.stop_reason;
  const refused = stop === 'refusal';
  const structured = request.route !== 'chat';
  const fallback = isFallbackAnswer(raw) ? { from_model: request.model, to_model: raw.model } : null;
  return {
    route: request.route,
    attempt: request.attempt,
    stop_reason: stop,
    output: structured && stop === 'end_turn' ? textOf(raw) : null,
    text: !structured && (stop === 'end_turn' || stop === 'tool_use') ? textOf(raw) : null,
    tool_calls: !structured && !refused ? toolCallsOf(raw) : [],
    requested_model: request.model,
    answered_by_model: raw.model,
    fallback,
    refusal: refused ? { category: raw.stop_details?.category ?? null, explanation: raw.stop_details?.explanation ?? null } : null,
    effort: request.effort,
    prompt_version: request.prompt_version,
    schema_version: request.schema_version,
    usage: usageOf(raw),
    response_id: typeof raw.id === 'string' ? raw.id : null,
  };
}

export type PlannerLlmOptions = { routes?: Partial<Record<LlmRoute, RouteConfig>> };

/** The planner's model interface over a transport (replay now; the Anthropic adapter in WP-13). */
export function createPlannerLlm(transport: LlmTransport, options: PlannerLlmOptions = {}): PlannerLlm {
  const routes: Record<LlmRoute, RouteConfig> = { ...DEFAULT_ROUTES, ...options.routes };
  const call = async (route: LlmRoute, attempt: number, language: 'en' | 'bn', input: unknown, retry: string | null, options: LlmCallOptions | undefined): Promise<LlmResult> => {
    if (!Number.isSafeInteger(attempt) || attempt < 1 || attempt > 3) throw new RangeError(`attempt must be 1-3 (one call and at most two retries), got ${attempt}`);
    if ((attempt === 1) !== (retry === null)) throw new RangeError('a retry (attempt 2-3) carries block R; a first call carries none');
    const c = routes[route];
    const request: TransportRequest = { route, model: c.model, effort: c.effort, prompt_version: c.prompt_version, schema_version: c.schema_version, attempt, language, input, retry_message: retry };
    const signal = options?.signal;
    // T-053: nothing is sent once the run has aborted (a cancel, P13 or the budget).
    if (signal?.aborted === true) throw new LlmAbortedError(abortedCallOf(request, false, null));
    const raw = signal === undefined ? await transport.send(request) : await sendUntilAborted(transport, request, signal);
    try {
      return normaliseResponse(raw, request);
    } catch (e) {
      // W-1 (T-027): a malformed provider response is a provider error, so the pipeline ends in COORDINATOR_FALLBACK
      // (TRANSPORT_ERROR) instead of a 500. The message names the shape problem only, never the payload.
      if (e instanceof TypeError) throw new LlmTransportError(`${route}: malformed provider response (${e.message})`, 'MALFORMED_RESPONSE');
      throw e;
    }
  };
  return {
    compose: (r: ComposeRequest, o?: LlmCallOptions) => call('compose', r.attempt, r.language, r.view, r.retry_message, o),
    // WP-16 part 2: history (PC-8), the allow-list and this turn's tool rounds travel with the turn; a reply retry is attempt 2 with block R.
    chat: (r: ChatRequest, o?: LlmCallOptions) => call('chat', r.attempt ?? 1, r.language, { view: r.view, history: r.history ?? [], placeholders: r.placeholders ?? [], text_redacted: r.text_redacted, tool_rounds: r.tool_rounds ?? [] }, r.retry_message ?? null, o),
    regenerate: (r: RegenerateRequest, o?: LlmCallOptions) => call('regenerate', r.attempt ?? 1, r.language, r.context, r.retry_message ?? null, o),
  };
}
