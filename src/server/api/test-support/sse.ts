// Test support (WP-16): a strict SSE reader for API §2.8 frames. Each frame is either one event
// (`id: <seq>`, `event: <type>`, `data: <one JSON line>`) or one comment line (`: ping`), ended by a blank line.
// Anything else is reported as a problem, so a test sees framing faults, not just parsed events.

import type { PlanEvent } from '../types.ts';

export type Frame = { kind: 'event'; id: number; event: string; data: PlanEvent } | { kind: 'comment'; text: string };

/** Parses complete SSE text into frames; throws on a frame that breaks §2.8. */
export function parseFrames(text: string): Frame[] {
  if (text === '') return [];
  if (!text.endsWith('\n\n')) throw new Error('the stream does not end with a complete frame');
  return text
    .slice(0, -2)
    .split('\n\n')
    .map((block) => {
      const lines = block.split('\n');
      if (lines.length === 1 && lines[0]?.startsWith(': ')) return { kind: 'comment', text: lines[0].slice(2) };
      const [id, event, data, ...rest] = lines;
      if (rest.length > 0 || !id?.startsWith('id: ') || !event?.startsWith('event: ') || !data?.startsWith('data: ')) throw new Error(`malformed frame: ${JSON.stringify(block.slice(0, 80))}`);
      const parsed = JSON.parse(data.slice(6)) as PlanEvent;
      const seq = Number(id.slice(4));
      if (seq !== parsed.seq || event.slice(7) !== parsed.type) throw new Error(`frame id/event disagree with the data at seq ${parsed.seq}`);
      return { kind: 'event', id: seq, event: event.slice(7), data: parsed };
    });
}

/** Reads a stream to its end and returns its frames. */
export async function readFrames(body: ReadableStream<Uint8Array> | null): Promise<Frame[]> {
  if (body === null) throw new Error('no body');
  return parseFrames(await new Response(body).text());
}

/** The events of a stream, read to its end. */
export async function readEvents(body: ReadableStream<Uint8Array> | null): Promise<PlanEvent[]> {
  return (await readFrames(body)).flatMap((f) => (f.kind === 'event' ? [f.data] : []));
}

/** Reads a stream frame by frame until `stop` holds for an event; returns the events read (the reader stays open). */
export async function readUntil(reader: ReadableStreamDefaultReader<Uint8Array>, stop: (e: PlanEvent) => boolean): Promise<PlanEvent[]> {
  const decoder = new TextDecoder();
  const events: PlanEvent[] = [];
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return events;
    buffer += decoder.decode(value, { stream: true });
    let cut = buffer.indexOf('\n\n');
    while (cut >= 0) {
      for (const f of parseFrames(buffer.slice(0, cut + 2))) {
        if (f.kind === 'event') {
          events.push(f.data);
          if (stop(f.data)) return events;
        }
      }
      buffer = buffer.slice(cut + 2);
      cut = buffer.indexOf('\n\n');
    }
  }
}
