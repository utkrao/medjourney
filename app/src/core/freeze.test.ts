// deepFreeze (review W-3): frozen all the way down, cycles and already-frozen parents included.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { deepFreeze, isDeepFrozen } from './freeze.ts';

describe('deepFreeze', () => {
  test('freezes nested objects and arrays, also under an already shallow-frozen parent; returns the same value', () => {
    const inner = { list: ['a'], n: { k: 1 } };
    const outer = Object.freeze({ inner, arr: [{ x: 1 }] });
    assert.equal(isDeepFrozen(outer), false, 'a shallow freeze leaves the children open');
    assert.equal(deepFreeze(outer), outer);
    assert.equal(isDeepFrozen(outer), true);
    assert.throws(() => { (inner.list as string[]).push('b'); }, TypeError);
    assert.throws(() => { (inner.n as { k: number }).k = 2; }, TypeError);
  });

  test('handles cycles and primitives', () => {
    const a: Record<string, unknown> = { name: 'a' };
    a.self = a;
    deepFreeze(a);
    assert.equal(isDeepFrozen(a), true);
    assert.equal(deepFreeze(3), 3);
    assert.equal(deepFreeze(null), null);
  });
});
