// The anonymous device cookie (WP-16 part 1; API contract v1.1 §2.4).
//
// `mj_device`: 256 random bits, base64url, `HttpOnly; Secure; SameSite=Lax; Path=/api; Max-Age` 30 days. The server
// stores only its keyed hash (HMAC-SHA256) in plan_sessions.anon_device_hash. The key is a secret: it is passed in
// by the caller (from the vault in production; a per-process random key for local runs; a synthetic key in tests)
// and never read from a file or the environment here.

import { createHmac, timingSafeEqual } from 'node:crypto';

export const DEVICE_COOKIE = 'mj_device';
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

/** The device token from the `Cookie` header, or null (absent or not a token this server makes). */
export function readDeviceToken(request: Request): string | null {
  const header = request.headers.get('cookie');
  if (header === null) return null;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    if (part.slice(0, eq).trim() !== DEVICE_COOKIE) continue;
    const value = part.slice(eq + 1).trim();
    return TOKEN.test(value) ? value : null;
  }
  return null;
}

/** A new token: 32 random bytes, base64url (43 characters). */
export function newDeviceToken(random: (n: number) => Uint8Array): string {
  const bytes = random(32);
  if (bytes.length !== 32) throw new RangeError('a device token needs 32 random bytes');
  return Buffer.from(bytes).toString('base64url');
}

/** The keyed hash stored for a token (hex). */
export function deviceHash(key: Uint8Array, token: string): string {
  return createHmac('sha256', key).update(token, 'utf8').digest('hex');
}

/** Constant-time comparison of two stored hashes. */
export function sameHash(a: string, b: string): boolean {
  const x = Buffer.from(a, 'utf8');
  const y = Buffer.from(b, 'utf8');
  return x.length === y.length && timingSafeEqual(x, y);
}

/** The `Set-Cookie` value for a new device (API §2.4). */
export function deviceCookie(token: string, maxAgeDays: number): string {
  return `${DEVICE_COOKIE}=${token}; HttpOnly; Secure; SameSite=Lax; Path=/api; Max-Age=${maxAgeDays * 86400}`;
}
