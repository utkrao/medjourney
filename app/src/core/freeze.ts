// Deep freeze for configuration defaults (review W-3, T-027).
//
// `Object.freeze` is shallow: a nested object or array of a frozen default stays mutable, so a
// stray caller or test could change every later run in the process (e.g. add a fallback model
// that has not passed the eval hard gates, or show the hidden explanation, C-20). Defaults are
// frozen all the way down; callers that need another value build a new object.
// Pure: no I/O.

type Walkable = Record<PropertyKey, unknown>;

/** Freezes `value` and every object and array reachable from it (already-frozen ones are walked too), then returns it. */
export function deepFreeze<T>(value: T, seen: Set<unknown> = new Set()): T {
  if (value === null || typeof value !== 'object' || seen.has(value)) return value;
  seen.add(value);
  for (const key of Reflect.ownKeys(value)) deepFreeze((value as Walkable)[key], seen);
  return Object.freeze(value);
}

/** True when `value` and everything reachable from it is frozen (primitives count as frozen). */
export function isDeepFrozen(value: unknown, seen: Set<unknown> = new Set()): boolean {
  if (value === null || typeof value !== 'object' || seen.has(value)) return true;
  seen.add(value);
  return Object.isFrozen(value) && Reflect.ownKeys(value).every((key) => isDeepFrozen((value as Walkable)[key], seen));
}
