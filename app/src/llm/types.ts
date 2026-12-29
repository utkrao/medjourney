// Provider-agnostic LLM interface for the planner (WP-10; Engine Spec v1 §11; spike runbook
// §1 S1–S3, S10–S12, S15).
//
// Three routes, one interface: compose (structured PlanComposition), chat (text plus strict
// tool calls) and regenerate (structured RegenerateItem). The pipeline talks to
// `PlannerLlm` only. Underneath, a `LlmTransport` moves one request and returns one raw,
// API-shaped response: the record/replay transport (replay.ts) now, the Anthropic adapter
// (WP-13) after its package (F-36(1)) and FA-10. Nothing here opens a socket, reads a key or reads
// the environment.
//
// T-053 (C-39, review J-1(b)): every call takes the run's AbortSignal (LlmCallOptions), and the transport gets it with
// the request (TransportOptions), so a cancel (P16, P13) or the run budget stops the call itself, not only the run. An
// aborted call rejects with LlmAbortedError, carrying the usage the transport had reported (AbortedCall).
//
// Field names of the raw response follow the Messages API as runbook §1 records them
// (checked 23 Dec 2026): `stop_reason`, `stop_details` {type, category, explanation} on a
// refusal (S10), the answering model in `model` and a `fallback_message` entry in
// `usage.iterations` when server-side fallback answered (S11). WP-13 re-checks them against
// the live API [VERIFY]; only `client.ts` reads them.

/** The three planner routes (Engine Spec §11). */
export type LlmRoute = 'compose' | 'chat' | 'regenerate';

/** `output_config.effort` levels (runbook S3). */
export type Effort = 'low' | 'medium' | 'high' | 'xhigh' | 'max';

/** What a route sends: model, effort and the versions recorded in RenderedPlan.generated_by and ai_traces. */
export type RouteConfig = {
  model: string;
  effort: Effort;
  /** prompt_id inside prompts/*.txt (contracts v1.3). */
  prompt_version: string;
  /** The structured-output schema the route sends, or null (chat: strict tools instead). */
  schema_version: string | null;
};

/**
 * Route defaults: ADR-004 model (F-18: Opus 5.5 for the spike), runbook S3 efforts (always
 * set explicitly; compose medium, chat and regenerate low), prompt IDs of contracts v1.3.
 */
export const DEFAULT_ROUTES: Readonly<Record<LlmRoute, Readonly<RouteConfig>>> = Object.freeze({
  // Each route object is frozen too (review W-3): a stray `DEFAULT_ROUTES.compose.model = …` throws instead of changing every later call.
  compose: Object.freeze({ model: 'claude-opus-5-5', effort: 'medium', prompt_version: 'compose.v1.3', schema_version: 'PlanComposition.v1 (contracts v1.3)' }),
  chat: Object.freeze({ model: 'claude-opus-5-5', effort: 'low', prompt_version: 'chat-refine.v1.2', schema_version: null }),
  regenerate: Object.freeze({ model: 'claude-opus-5-5', effort: 'low', prompt_version: 'regenerate-item.v1.3', schema_version: 'RegenerateItem.v1 (contracts v1.3)' }),
});

/** A content block of a raw response. Only `text` and `tool_use` are read; others (e.g. `fallback`) are kept for the trace. */
export type RawContentBlock =
  | { type: 'text'; text: string }
  | { type: 'tool_use'; id: string; name: string; input: unknown }
  | { type: string; [key: string]: unknown };

/** One entry of `usage.iterations` (S11: a `fallback_message` entry marks a fallback answer). */
export type RawIteration = { type: string; model?: string; [key: string]: unknown };

/** A raw, API-shaped response, as the transport returns it (and as recordings store it). */
export type RawResponse = {
  id?: string;
  type?: string;
  role?: string;
  /** The model that answered (S11: the fallback model when server-side fallback answered). */
  model: string;
  content: RawContentBlock[];
  stop_reason: string;
  /** S10: present on a refusal. */
  stop_details?: { type?: string; category?: string | null; explanation?: string | null } | null;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
    cache_read_input_tokens?: number;
    cache_creation_input_tokens?: number;
    iterations?: RawIteration[];
  };
};

/** What the client hands a transport: one call on one route. Provider-agnostic: the adapter builds the API body from it. */
export type TransportRequest = {
  route: LlmRoute;
  model: string;
  effort: Effort;
  prompt_version: string;
  schema_version: string | null;
  /** 1 for the first call, 2–3 for the compose retries. */
  attempt: number;
  /** Run language (request.language). */
  language: 'en' | 'bn';
  /** The route's data: the compose ModelView, the chat P3 view and turn, or the regenerate context. Projections only (README §4). */
  input: unknown;
  /** Block R for a retry, sent as a mid-conversation system message (S15); null on a first call. */
  retry_message: string | null;
};

/**
 * T-053 (C-39, review J-1(b)): what travels with a request without being part of it. A TransportRequest is data: it is
 * recorded and deep-copied (replay `calls`, recordings), so the abort signal and the usage callback go beside it, as an
 * SDK's per-request options do.
 */
export type TransportOptions = {
  /**
   * Aborts the call. A transport stops the provider request when it fires and rejects at once with LlmAbortedError
   * (never LlmTransportError: an abort is the run's decision, not a provider failure), and it never retries after it.
   */
  signal?: AbortSignal;
  /**
   * The call's usage so far, each time the provider reports it (a stream's `message_start`, then each `message_delta`),
   * so a call aborted in flight is traced with what was known when the abort landed (P1's rule: a paid call is always
   * on record). A report may hold some counts only (a `message_delta` may carry `output_tokens` alone): the client
   * merges reports count by count, keeping the larger value of each (review U-2, T-057), so a later partial report
   * never zeroes an earlier count.
   */
  onUsage?: (usage: NonNullable<RawResponse['usage']>) => void;
};

/** Moves one request to a model provider (or a recording) and returns its raw response. */
export type LlmTransport = {
  send(request: TransportRequest, options?: TransportOptions): Promise<RawResponse>;
};

/** T-053: options of one PlannerLlm call. */
export type LlmCallOptions = {
  /**
   * The run's abort signal (a cancel through P16, P13's erasure, or the run budget `planner.run.budget_s`). Nothing is
   * sent once it has fired; a call in flight ends at once with LlmAbortedError.
   */
  signal?: AbortSignal;
};

export type Usage = { input_tokens: number; output_tokens: number; cache_read_input_tokens: number; cache_creation_input_tokens: number };

/** A tool call from the chat route (strict tools, chat-tools.v1.json). */
export type ToolCall = { id: string; name: string; input: unknown };

/** The normalised result of one call. The pipeline and the validator read only this. */
export type LlmResult = {
  route: LlmRoute;
  attempt: number;
  stop_reason: string;
  /**
   * The structured output as JSON text (compose, regenerate), only when stop_reason is
   * `end_turn`; otherwise null: nothing is read from a refusal or a cut-off answer (S10).
   */
  output: string | null;
  /** Chat: the reply text when stop_reason is `end_turn` or `tool_use`; else null. */
  text: string | null;
  /** Chat: tool calls, only when the answer is not a refusal. */
  tool_calls: ToolCall[];
  /** The model the route asked for. */
  requested_model: string;
  /** The model that answered (RenderedPlan generated_by.answered_by_model). */
  answered_by_model: string;
  /** Set when server-side fallback answered (S11): a `fallback_message` iteration or a `fallback` block. */
  fallback: { from_model: string; to_model: string } | null;
  /** Set on a refusal (S10): the category goes to ai_traces; the explanation is never shown. */
  refusal: { category: string | null; explanation: string | null } | null;
  effort: Effort;
  prompt_version: string;
  schema_version: string | null;
  usage: Usage;
  response_id: string | null;
};

/** The planner's model interface (WP-10). */
export type PlannerLlm = {
  compose(request: ComposeRequest, options?: LlmCallOptions): Promise<LlmResult>;
  chat(request: ChatRequest, options?: LlmCallOptions): Promise<LlmResult>;
  regenerate(request: RegenerateRequest, options?: LlmCallOptions): Promise<LlmResult>;
};

export type ComposeRequest = {
  /** The compose ModelView (P0–P2, placeholders, assumption codes), already checked by WP-06. */
  view: unknown;
  language: 'en' | 'bn';
  /** 1–3. */
  attempt: number;
  /** Block R from the previous attempt's failures, for attempts 2 and 3. */
  retry_message: string | null;
};

export type ChatRequest = {
  /** P3 plan summary (ModelView P3). */
  view: unknown;
  /** The user's turn, redacted and screened by WP-06 (only `text_redacted` is ever sent). */
  text_redacted: string;
  language: 'en' | 'bn';
  /** WP-16 part 2 (T-042a): the history of chatHistory() (PC-8): stored redacted turns, placeholders unresolved. */
  history?: readonly { role: 'user' | 'assistant'; text: string }[];
  /** Block B <placeholders>: the version's allow-list. */
  placeholders?: readonly string[];
  /** This turn's tool rounds so far: the model's tool calls and code's results (IDs, booleans and placeholders only). */
  tool_rounds?: readonly { calls: readonly ToolCall[]; results: readonly { tool_use_id: string; content: unknown }[] }[];
  /** 1 for the first call, 2 for the reply retry (with block R in retry_message). Default 1. */
  attempt?: number;
  retry_message?: string | null;
};

export type RegenerateRequest = {
  /** The regenerate route's data block (option, slot, new top 3, locked items). */
  context: unknown;
  language: 'en' | 'bn';
  /** WP-16 part 2 (T-042b): 1–3; a retry carries block R (API §4 P7: at most 2 retries). Default 1. */
  attempt?: number;
  retry_message?: string | null;
};

/**
 * Why a transport could not answer (review J-9, T-039): traces and logs keep this code, never the message, because a
 * live provider's error text can carry anything. WP-13's adapter maps its failures onto these.
 */
export type TransportErrorCode = 'NO_RECORDING' | 'MALFORMED_RESPONSE' | 'PROVIDER_ERROR' | 'TIMEOUT';

/** A transport could not answer (no recording left, a provider error, a timeout). The pipeline falls back to a coordinator. */
export class LlmTransportError extends Error {
  override name = 'LlmTransportError';
  readonly code: TransportErrorCode;
  constructor(message: string, code: TransportErrorCode = 'PROVIDER_ERROR') {
    super(message);
    this.code = code;
  }
}

/** T-053: what is known of a call that its abort signal stopped, enough for its ai_traces entry. */
export type AbortedCall = {
  route: LlmRoute;
  attempt: number;
  requested_model: string;
  effort: Effort;
  prompt_version: string;
  schema_version: string | null;
  /** false when the signal had fired before the call reached the transport: nothing was sent, nothing is paid. */
  sent: boolean;
  /** The usage the transport had reported when the abort landed (TransportOptions.onUsage), or null if none. */
  usage: Usage | null;
};

/** The AbortedCall of one transport request. */
export function abortedCallOf(request: TransportRequest, sent: boolean, usage: Usage | null): AbortedCall {
  return { route: request.route, attempt: request.attempt, requested_model: request.model, effort: request.effort, prompt_version: request.prompt_version, schema_version: request.schema_version, sent, usage };
}

/**
 * T-053 (C-39, review J-1(b)): the call was stopped by its abort signal: a cancel (P16), P13's erasure, or the run budget
 * (`planner.run.budget_s`). It is never a provider failure: the caller knows why its run aborted and ends the run as its
 * route says (P16: `done` CANCELLED; the budget: the route's coordinator fallback). Its answer, if one ever comes, is
 * never used.
 */
export class LlmAbortedError extends Error {
  override name = 'LlmAbortedError';
  readonly call: AbortedCall;
  constructor(call: AbortedCall) {
    super(`${call.route} attempt ${call.attempt}: aborted ${call.sent ? 'in flight' : 'before it was sent'}`);
    this.call = call;
  }
}
