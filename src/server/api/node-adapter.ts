// A thin node:http adapter for local runs only (WP-16 part 1; C-34; brief T-038). The planner API itself is
// framework-neutral (`handle(Request) → Response`); the Next.js route mount comes with WP-15/WP-17.
//
//   node src/server/api/node-adapter.ts --emergency-number 0000-0000 [--port 8787]
//
// Local runs are offline demos: the in-memory store, the replay transport answering with contracts v1.5's E01
// composition, and E01's candidate set for retrieval (so an E01-like request plans; others end in a coordinator
// hand-off or a notice). Nothing is persistent. It listens on 127.0.0.1 only, allows that origin only, and takes a
// fixed local bot-check token. The device-hash key is made at random per process (nothing is read from a file).
// The only environment read is PLANNER_KILL_SWITCH (on/off; the documented start-up value, not a secret).
// Tests never start it: they call the handler, or drive `nodeListener` with in-memory request/response objects.

import { readdirSync, readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { createChecker } from '../../core/contracts/checker.ts';
import type { CandidateSet } from '../../core/contracts/types/candidate-set.ts';
import { cryptoRandom } from '../../core/ids/ids.ts';
import { compileLexicon, type Lexicon } from '../../core/safety/lexicon.ts';
import type { ValidatorDeps } from '../../core/validator/validator.ts';
import { createPlannerLlm } from '../../llm/client.ts';
import { createReplayTransport, type Recording } from '../../llm/replay.ts';
import { createPlannerApi, type PlannerApi } from './api.ts';
import { DEFAULT_API_CONFIG, type ApiConfig } from './config.ts';
import { createMemoryFlagStore, createMemoryRateCounter } from './limits.ts';
import { createMemoryStore } from './memory-store.ts';

/** The parts of a node:http request the adapter reads (an IncomingMessage, or a test double). */
export type NodeRequest = Pick<IncomingMessage, 'method' | 'url' | 'headers'> & AsyncIterable<Uint8Array | string>;
/** The parts of a node:http response the adapter writes (a ServerResponse, or a test double). */
export type NodeResponse = Pick<ServerResponse, 'setHeader' | 'write' | 'end' | 'on' | 'destroy'> & { statusCode: number; flushHeaders?: () => void };

/** A node:http request as a Web Request (the body streams; GET and HEAD have none). */
export function toWebRequest(req: NodeRequest, origin: string): Request {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (Array.isArray(value)) for (const v of value) headers.append(name, v);
    else if (value !== undefined) headers.set(name, value);
  }
  const method = req.method ?? 'GET';
  const body = method === 'GET' || method === 'HEAD' ? null : (Readable.toWeb(Readable.from(req)) as ReadableStream<Uint8Array>);
  return new Request(new URL(req.url ?? '/', origin), { method, headers, body, duplex: 'half' } as RequestInit);
}

/** Writes a Web Response, streaming its body. A client that goes away cancels only its own stream (API §2.8). */
export async function writeWebResponse(res: Response, out: NodeResponse): Promise<void> {
  out.statusCode = res.status;
  res.headers.forEach((value, name) => out.setHeader(name, value));
  if (res.body === null) {
    out.end();
    return;
  }
  const reader = res.body.getReader();
  out.on('close', () => {
    void reader.cancel();
  });
  out.flushHeaders?.();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    out.write(value);
  }
  out.end();
}

/** The node:http request listener over the planner API. */
export function nodeListener(api: PlannerApi, origin: string): (req: NodeRequest, out: NodeResponse) => void {
  return (req, out) => {
    api
      .handle(toWebRequest(req, origin))
      .then((res) => writeWebResponse(res, out))
      .catch(() => out.destroy());
  };
}

/** The validator's inputs from the frozen contracts copy (what test-support builds for tests). */
export function loadValidatorDeps(contractsDir: string): ValidatorDeps {
  const read = (rel: string): unknown => JSON.parse(readFileSync(join(contractsDir, rel), 'utf8'));
  const schemas = readdirSync(join(contractsDir, 'schemas')).filter((f) => f.endsWith('.json')).sort().map((f) => read(`schemas/${f}`));
  return { checker: createChecker(schemas), lexicon: compileLexicon(read('safety/lexicons.v0.json') as Lexicon), composeSchema: read('schemas/PlanComposition.v1.json'), regenerateSchema: read('schemas/RegenerateItem.v1.json') };
}

/** PLANNER_KILL_SWITCH: unset → off; "on" or "off"; anything else refuses to start (fail closed, docs/configuration.md). */
export function killSwitchFrom(value: string | undefined): boolean {
  if (value === undefined || value === '' || value === 'off') return false;
  if (value === 'on') return true;
  throw new Error('PLANNER_KILL_SWITCH must be "on" or "off"');
}

export const LOCAL_BOT_TOKEN = 'local-bot-check';

/** A recorded compose answer (synthetic, no tokens counted) that local runs replay for every plan. */
function replayOf(composition: unknown): Recording {
  return { route: 'compose', times: 10_000, note: 'local runs: contracts v1.5 PlanComposition.E01', response: { id: 'msg_SYN_local', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [{ type: 'text', text: JSON.stringify(composition) }], stop_reason: 'end_turn', stop_details: null, usage: { input_tokens: 0, output_tokens: 0 } } };
}

/** A local, offline planner server (not listening yet). Throws if the API must not start (H-3: an emergency number is required). */
export function localServer(p: { port: number; emergencyNumber: string | null; killSwitch: boolean }): Server {
  const contracts = join(import.meta.dirname, '..', '..', '..', 'contracts', 'v1.5.2');
  const origin = `http://127.0.0.1:${p.port}`;
  const config: ApiConfig = {
    ...DEFAULT_API_CONFIG,
    c8_text_version: 'c8.en.v1',
    allowed_origins: [origin],
    kill_switch: p.killSwitch,
    // Review K-2: the local demo is offline and never deployed, so it may run on the zero-filled synthetic number.
    allow_synthetic_emergency_number: true,
    pipeline: { ...DEFAULT_API_CONFIG.pipeline, render: { ...DEFAULT_API_CONFIG.pipeline.render, emergency_number: p.emergencyNumber } },
  };
  const e01 = JSON.parse(readFileSync(join(contracts, 'examples', 'CandidateSet.E01.json'), 'utf8')) as CandidateSet;
  const composition = JSON.parse(readFileSync(join(contracts, 'examples', 'PlanComposition.E01.json'), 'utf8'));
  const api = createPlannerApi(
    {
      pipeline: { validator: loadValidatorDeps(contracts), llm: createPlannerLlm(createReplayTransport([replayOf(composition)])), retrieval: { countryConfig: async () => structuredClone(e01), candidates: async () => structuredClone(e01) } },
      store: createMemoryStore(),
      flags: createMemoryFlagStore(config.kill_switch),
      rates: createMemoryRateCounter(),
      now: Date.now,
      random: cryptoRandom,
      deviceKey: cryptoRandom(32),
      botCheck: (token) => token === LOCAL_BOT_TOKEN,
      alert: (a) => console.error(`alert ${JSON.stringify(a)}`),
    },
    config,
  );
  return createServer(nodeListener(api, origin));
}

/** Parses `--port <n> --emergency-number <value>`. */
export function parseArgs(argv: readonly string[]): { port: number; emergencyNumber: string | null } {
  const opt = (name: string): string | undefined => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const port = Number(opt('--port') ?? '8787');
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('--port must be an integer from 1024 to 65535');
  return { port, emergencyNumber: opt('--emergency-number') ?? null };
}

if (import.meta.main) {
  const args = parseArgs(process.argv.slice(2));
  const server = localServer({ ...args, killSwitch: killSwitchFrom(process.env['PLANNER_KILL_SWITCH']) });
  server.listen(args.port, '127.0.0.1', () => console.log(`planner API (offline, in-memory) on http://127.0.0.1:${args.port}/api/v1/plans`));
}
