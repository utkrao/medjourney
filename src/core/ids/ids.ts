// Record IDs (WP-02; Data Model v1 §1; contracts README §3).
//
// - Every ID is `<type prefix>_<body>`: a lower-case prefix, an underscore, then
//   letters, digits and underscores (Common.v1 `record_id`).
// - Stored records get a ULID body (Data Model §1: sortable, URL-safe): 48 bits of
//   millisecond time + 80 random bits, Crockford base32, 26 characters. The time and
//   the random source are inputs (src/core never reads the clock); the default random
//   source is node:crypto, and tests inject a fixed one. IDs made in the same
//   millisecond sort randomly, not by creation order (no monotonic counter).
// - Hospital IDs carry the hub code as a scope: `hosp_<hub>_<body>` (Common.v1
//   `hospital_id`), e.g. hosp_ccu_01JH….
// - Plan-local IDs are not ULIDs. The option generator assigns them before
//   composition so placeholders can name them: options `opt_A`…, items
//   `it_<letter>_<item_key>[_<n>]`, milestones `ms_<letter>_<name>` (README §3).

import { randomFillSync } from 'node:crypto';

/**
 * Type prefixes in the Data Model (§1: hosp, pln, jrn, it) and the contracts' ID
 * patterns (iti, trc, cs, os, opt, ms). Fixture-only prefixes (stay_, cab_, fx_, …)
 * follow the same record_id shape; later packages add theirs here.
 */
export const ID_PREFIXES = {
  hospital: 'hosp',
  plan_session: 'pln',
  journey: 'jrn',
  itinerary: 'iti',
  ai_trace: 'trc',
  candidate_set: 'cs',
  option_sets: 'os',
  option: 'opt',
  item: 'it',
  milestone: 'ms',
} as const;

export type IdPrefix = (typeof ID_PREFIXES)[keyof typeof ID_PREFIXES] | (string & {});

/** Returns n random bytes. Inject a fixed source in tests. */
export type RandomSource = (n: number) => Uint8Array;

export const cryptoRandom: RandomSource = (n) => randomFillSync(new Uint8Array(n));

/** Crockford base32 alphabet (no I, L, O, U). */
export const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const MAX_ULID_TIME = 2 ** 48 - 1;

const PREFIX = /^[a-z][a-z0-9]*$/;
const SCOPE = /^[a-z]{3}$/;
const BODY = /^[A-Za-z0-9_]+$/;
/** A scoped body has no underscore: `<prefix>_<scope>_<body>` must stay parseable (Common hospital_id `^hosp_[a-z]{3}_[A-Za-z0-9]+$`; review R-4). */
const SCOPED_BODY = /^[A-Za-z0-9]+$/;
const RECORD_ID = /^[a-z][a-z0-9]*_[A-Za-z0-9_]+$/;
const ULID = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/;

/** A ULID for a millisecond time (0 … 2^48−1) and 10 random bytes from `random`. */
export function ulid(timeMs: number, random: RandomSource = cryptoRandom): string {
  if (!Number.isSafeInteger(timeMs) || timeMs < 0 || timeMs > MAX_ULID_TIME) {
    throw new RangeError(`ULID time must be an integer from 0 to 2^48-1 ms, got ${timeMs}`);
  }
  let time = '';
  let t = timeMs;
  for (let i = 0; i < 10; i++) {
    time = (CROCKFORD[t % 32] as string) + time;
    t = Math.floor(t / 32);
  }
  const bytes = random(10);
  if (bytes.length !== 10) throw new RangeError(`random source returned ${bytes.length} bytes, expected 10`);
  let bits = 0n;
  for (const b of bytes) bits = (bits << 8n) | BigInt(b);
  let rand = '';
  for (let i = 0; i < 16; i++) {
    rand = (CROCKFORD[Number(bits & 31n)] as string) + rand;
    bits >>= 5n;
  }
  return time + rand;
}

/** The millisecond time a ULID encodes. Throws for a string that isn't a ULID. */
export function ulidTime(id: string): number {
  if (!ULID.test(id)) throw new RangeError(`not a ULID: ${JSON.stringify(id)}`);
  let t = 0;
  for (const ch of id.slice(0, 10)) t = t * 32 + CROCKFORD.indexOf(ch);
  return t;
}

/** `<prefix>_[<scope>_]<body>`, after checking each part. */
export function formatId(prefix: IdPrefix, body: string, scope?: string): string {
  if (!PREFIX.test(prefix)) throw new RangeError(`ID prefix must be lower-case letters and digits, starting with a letter: ${JSON.stringify(prefix)}`);
  if (scope !== undefined && !SCOPE.test(scope)) throw new RangeError(`ID scope must be three lower-case letters (a hub code): ${JSON.stringify(scope)}`);
  if (scope !== undefined && !SCOPED_BODY.test(body)) throw new RangeError(`a scoped ID body must be letters and digits only (no underscore): ${JSON.stringify(body)}`);
  if (!BODY.test(body)) throw new RangeError(`ID body must be letters, digits and underscores: ${JSON.stringify(body)}`);
  return scope === undefined ? `${prefix}_${body}` : `${prefix}_${scope}_${body}`;
}

/** True for any type-prefixed record ID (Common.v1 `record_id`). */
export function isRecordId(id: string): boolean {
  return RECORD_ID.test(id);
}

/** The type prefix of a record ID (`hosp` for hosp_ccu_T01). Throws if `id` is not a record ID. */
export function prefixOf(id: string): string {
  if (!isRecordId(id)) throw new RangeError(`not a record ID: ${JSON.stringify(id)}`);
  return id.slice(0, id.indexOf('_'));
}

/** True if `id` is a record ID with this prefix. */
export function hasPrefix(id: string, prefix: IdPrefix): boolean {
  return isRecordId(id) && prefixOf(id) === prefix;
}

export type IdGenerator = {
  /** A new `<prefix>_[<scope>_]<ULID>` at the injected time. */
  next(prefix: IdPrefix, scope?: string): string;
};

/** An ID generator with injected time and randomness: `now()` returns milliseconds since 1970 (UTC). */
export function createIdGenerator(options: { now: () => number; random?: RandomSource }): IdGenerator {
  const random = options.random ?? cryptoRandom;
  return { next: (prefix, scope) => formatId(prefix, ulid(options.now(), random), scope) };
}

/** Option ID for a 0-based position: 0 → opt_A … 25 → opt_Z. */
export function optionId(index: number): string {
  if (!Number.isInteger(index) || index < 0 || index > 25) throw new RangeError(`option index must be 0 to 25, got ${index}`);
  return `opt_${String.fromCharCode(65 + index)}`;
}

/** The option letter of an option ID (opt_B → B). */
export function optionLetter(id: string): string {
  const m = /^opt_([A-Z])$/.exec(id);
  if (m === null) throw new RangeError(`not an option ID: ${JSON.stringify(id)}`);
  return m[1] as string;
}

/** Item ID `it_<letter>_<item_key>[_<n>]` (Common.v1 `item_id`): itemId('opt_A', 'flight_out') → it_A_flight_out. */
export function itemId(option: string, itemKey: string, n?: number): string {
  if (!/^[a-z0-9_]+$/.test(itemKey)) throw new RangeError(`item key must be lower-case letters, digits and underscores: ${JSON.stringify(itemKey)}`);
  if (n !== undefined && (!Number.isInteger(n) || n < 1)) throw new RangeError(`item number must be a positive integer, got ${n}`);
  return `it_${optionLetter(option)}_${itemKey}${n === undefined ? '' : `_${n}`}`;
}

/** Milestone ID `ms_<letter>_<name>` (Common.v1 `milestone_id`): milestoneId('opt_A', 'clearance') → ms_A_clearance. */
export function milestoneId(option: string, name: string): string {
  if (!/^[a-z0-9_]+$/.test(name)) throw new RangeError(`milestone name must be lower-case letters, digits and underscores: ${JSON.stringify(name)}`);
  return `ms_${optionLetter(option)}_${name}`;
}
