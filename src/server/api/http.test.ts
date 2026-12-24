// WP-16 part 1: HTTP conventions (API §2.1, §2.6), the device cookie (§2.4), rate counters and the flag store.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { MJ_CONTRACT } from './config.ts';
import { deviceCookie, deviceHash, newDeviceToken, readDeviceToken, sameHash } from './device.ts';
import { ApiError, BODY_LIMIT_BYTES, canonicalJson, ERROR_CODES, errorResponse, fieldsOf, isJson, isoAt, parseObject, readBody, reasonOf, sha256Text, unknownFields } from './http.ts';
import { createMemoryFlagStore, createMemoryRateCounter } from './limits.ts';

const ctx = { requestId: '01JFZ8Q4W5T7RS9ABCDEF12345', contract: MJ_CONTRACT, setCookie: null };
const post = (body: BodyInit | null, headers: Record<string, string> = {}) => new Request('https://app.medjourney.invalid/api/v1/plans', { method: 'POST', body, headers, duplex: 'half' } as RequestInit);

describe('errors (API §2.6)', () => {
  test('the error body: code, retryable, request_id and the code’s members; no-store, contract and request ID headers', async () => {
    const res = errorResponse(new ApiError('RATE_LIMITED', { limit: 'DAILY_PLANS', limit_value: 3, retry_after_s: 3600 }), ctx);
    assert.equal(res.status, 429);
    assert.deepEqual(await res.json(), { error: { code: 'RATE_LIMITED', retryable: true, request_id: ctx.requestId, limit: 'DAILY_PLANS', limit_value: 3, retry_after_s: 3600 } });
    assert.deepEqual([res.headers.get('retry-after'), res.headers.get('cache-control'), res.headers.get('mj-contract'), res.headers.get('x-request-id'), res.headers.get('content-type')], ['3600', 'no-store', MJ_CONTRACT, ctx.requestId, 'application/json; charset=utf-8']);
  });

  test('the code table matches §2.6 (status and retry), 28 codes', () => {
    assert.equal(Object.keys(ERROR_CODES).length, 28);
    const pick = (c: keyof typeof ERROR_CODES) => [ERROR_CODES[c].status, ERROR_CODES[c].retryable];
    assert.deepEqual([pick('VALIDATION_FAILED'), pick('PLAN_EXPIRED'), pick('LANGUAGE_NOT_AVAILABLE'), pick('PAYLOAD_TOO_LARGE'), pick('RUN_IN_PROGRESS'), pick('INTERNAL_ERROR'), pick('SERVICE_UNAVAILABLE')], [[400, false], [410, false], [422, false], [413, false], [409, true], [500, true], [503, true]]);
  });

  test('checker keywords map to §2.6 reasons; fields carry paths and reasons only', () => {
    assert.deepEqual(['required', 'type', 'enum', 'pattern', 'maxLength', 'additionalProperties', 'const', 'format', 'anyOf'].map(reasonOf), ['REQUIRED', 'TYPE', 'ENUM', 'PATTERN', 'RANGE', 'UNKNOWN_FIELD', 'CONST', 'FORMAT', 'CONSTRAINT']);
    const fields = fieldsOf([{ path: '/origin/country', keyword: 'pattern', message: 'value "Bangla" fails', schemaPath: 'x' }, { path: '/origin/country', keyword: 'pattern', message: 'again', schemaPath: 'x' }], '/request');
    assert.deepEqual(fields, [{ path: '/request/origin/country', reason: 'PATTERN' }]);
  });
});

describe('bodies (API §2.1)', () => {
  test('JSON only; at most 16 KB (by header or by bytes read); malformed UTF-8 or JSON is a 400; not an object is a 400', async () => {
    assert.equal(isJson(post('{}', { 'content-type': 'application/json; charset=utf-8' })), true);
    assert.equal(isJson(post('{}', { 'content-type': 'text/plain' })), false);
    assert.equal(isJson(post('{}', { 'content-type': 'application/jsonx' })), false);
    assert.equal(await readBody(post('{"a":1}')), '{"a":1}');
    await assert.rejects(readBody(post('x'.repeat(BODY_LIMIT_BYTES + 1))), (e: unknown) => (e as ApiError).code === 'PAYLOAD_TOO_LARGE');
    await assert.rejects(readBody(post('{}', { 'content-length': String(BODY_LIMIT_BYTES + 1) })), (e: unknown) => (e as ApiError).code === 'PAYLOAD_TOO_LARGE');
    assert.equal((await readBody(post('y'.repeat(BODY_LIMIT_BYTES)))).length, BODY_LIMIT_BYTES);
    await assert.rejects(readBody(post(new Uint8Array([0xff, 0xfe]))), (e: unknown) => (e as ApiError).code === 'VALIDATION_FAILED');
    assert.throws(() => parseObject('{'), (e: unknown) => (e as ApiError).extra.fields?.[0]?.reason === 'FORMAT');
    assert.throws(() => parseObject('[1]'), (e: unknown) => (e as ApiError).extra.fields?.[0]?.reason === 'TYPE');
    assert.deepEqual(parseObject('', {}), {});
    assert.throws(() => parseObject(''), ApiError);
  });

  test('closed objects, review K-4: unknown members are reported once, at the object\'s path, never by name (a name is submitted content too)', () => {
    assert.deepEqual(unknownFields({ request: 1, note: 2, 'a/b': 3 }, ['request'], '/x'), [{ path: '/x', reason: 'UNKNOWN_FIELD' }]);
    assert.deepEqual(unknownFields({ 'call me on +8801700000000': 1 }, []), [{ path: '', reason: 'UNKNOWN_FIELD' }]);
    assert.deepEqual(unknownFields({ request: 1 }, ['request'], '/x'), []);
    assert.deepEqual(fieldsOf([{ path: '/travellers/call me on +8801700000000', keyword: 'additionalProperties', message: 'm', schemaPath: 's' }, { path: '/a', keyword: 'additionalProperties', message: 'm', schemaPath: 's' }], '/request'), [{ path: '/request/travellers', reason: 'UNKNOWN_FIELD' }, { path: '/request', reason: 'UNKNOWN_FIELD' }]);
  });

  test('timestamps have whole seconds; canonical JSON sorts keys at every level; hashes are sha256:<hex>', () => {
    assert.equal(isoAt(Date.UTC(2027, 6, 1, 4, 30, 5, 999)), '2027-07-01T04:30:05Z');
    assert.equal(canonicalJson({ b: [{ d: 1, c: 2 }], a: null }), '{"a":null,"b":[{"c":2,"d":1}]}');
    assert.equal(sha256Text(canonicalJson({ x: 1, y: 2 })), sha256Text(canonicalJson({ y: 2, x: 1 })));
    assert.match(sha256Text(''), /^sha256:[0-9a-f]{64}$/);
  });
});

describe('device cookie (API §2.4)', () => {
  const key = new Uint8Array(32).fill(7); // synthetic
  const token = newDeviceToken((n) => new Uint8Array(n).fill(1));

  test('256 random bits, base64url; the cookie is HttpOnly, Secure, SameSite=Lax, Path=/api, 30 days', () => {
    assert.match(token, /^[A-Za-z0-9_-]{43}$/);
    assert.equal(deviceCookie(token, 30), `mj_device=${token}; HttpOnly; Secure; SameSite=Lax; Path=/api; Max-Age=2592000`);
    assert.throws(() => newDeviceToken(() => new Uint8Array(16)), RangeError);
  });

  test('only a well-formed mj_device token is read; the stored value is a keyed hash, compared in constant time', () => {
    const req = (cookie: string) => new Request('https://app.medjourney.invalid/api/v1/plans', { headers: { cookie } });
    assert.equal(readDeviceToken(req(`theme=dark; mj_device=${token}`)), token);
    assert.equal(readDeviceToken(req('mj_device=short')), null);
    assert.equal(readDeviceToken(req('other=1')), null);
    const h = deviceHash(key, token);
    assert.match(h, /^[0-9a-f]{64}$/);
    assert.notEqual(h, deviceHash(new Uint8Array(32).fill(8), token), 'another key, another hash');
    assert.equal(h.includes(token), false);
    assert.equal(sameHash(h, deviceHash(key, token)), true);
    assert.equal(sameHash(h, h.slice(1)), false);
  });
});

describe('rate counter and flag store (API §2.7, §2.10)', () => {
  test('a fixed window per key: the 4th of 3 is refused with the seconds left; a new window starts afresh', async () => {
    const c = createMemoryRateCounter();
    const day = 86_400_000;
    for (let i = 1; i <= 3; i++) assert.equal((await c.take('dev', 3, day, 1000 * i)).allowed, true);
    assert.deepEqual(await c.take('dev', 3, day, 3600_000), { allowed: false, count: 3, retry_after_s: 82_801 });
    assert.deepEqual(await c.peek('dev', day, 3600_000), { count: 3, retry_after_s: 82_801 });
    assert.deepEqual(await c.peek('none', day, 3600_000), { count: 0, retry_after_s: 86_400 }, 'peek counts nothing');
    assert.equal((await c.take('none', 3, day, 3600_000)).count, 1);
    assert.equal((await c.take('other', 3, day, 3600_000)).allowed, true);
    assert.equal((await c.take('dev', 3, day, day + 1000)).count, 1);
  });

  test('review J-5: refund gives back one hit of the current window, never one of a later window, never below 0', async () => {
    const c = createMemoryRateCounter();
    const day = 86_400_000;
    await c.take('dev', 3, day, 1000);
    await c.take('dev', 3, day, 2000);
    await c.refund('dev', 2000, day);
    assert.equal((await c.peek('dev', day, 3000)).count, 1);
    await c.refund('dev', 1000, day);
    await c.refund('dev', 1000, day);
    assert.equal((await c.peek('dev', day, 3000)).count, 0, 'never below 0');
    await c.take('dev', 3, day, day + 5000); // a new window
    await c.refund('dev', 2000, day); // a hit of the old window
    assert.equal((await c.peek('dev', day, day + 6000)).count, 1);
    await c.refund('none', 1000, day);
  });

  test('the flag store starts from the configured kill switch and changes at run time', async () => {
    const f = createMemoryFlagStore(false);
    assert.equal(await f.killSwitch(), false);
    f.setKillSwitch(true);
    assert.equal(await f.killSwitch(), true);
  });
});
