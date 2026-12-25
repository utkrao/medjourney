// Rate counters and the feature-flag store (WP-16 part 1; API contract v1.1 §2.7, §2.10).
//
// Both are interfaces with in-memory implementations. In production the counters live in the job store (Redis,
// keyed by device hash or user ID, kept 24 h) and the kill switch in the flag store (cached at most 30 s, so it acts
// within a minute without a deploy, AC-D11). The in-memory flag store has no cache: every read is live.

/** A fixed-window counter per key. */
export type RateCounter = {
  /** Counts one hit if the key is under `limit` in its window; otherwise refuses with the seconds until the window ends. */
  take(key: string, limit: number, windowMs: number, nowMs: number): Promise<{ allowed: boolean; count: number; retry_after_s: number }>;
  /** Hits so far in the key's current window, and the seconds until it ends. Counts nothing. */
  peek(key: string, windowMs: number, nowMs: number): Promise<{ count: number; retry_after_s: number }>;
  /** Gives back one hit taken at `takenAtMs`, if that hit is still in the key's current window (review J-5). */
  refund(key: string, takenAtMs: number, windowMs: number): Promise<void>;
};

export function createMemoryRateCounter(): RateCounter {
  const windows = new Map<string, { start: number; count: number }>();
  const current = (key: string, windowMs: number, nowMs: number) => {
    const w = windows.get(key);
    return w === undefined || nowMs >= w.start + windowMs ? { start: nowMs, count: 0 } : w;
  };
  const left = (start: number, windowMs: number, nowMs: number) => Math.max(1, Math.ceil((start + windowMs - nowMs) / 1000));
  return {
    async take(key, limit, windowMs, nowMs) {
      const w = current(key, windowMs, nowMs);
      const retry_after_s = left(w.start, windowMs, nowMs);
      if (w.count >= limit) return { allowed: false, count: w.count, retry_after_s };
      windows.set(key, { start: w.start, count: w.count + 1 });
      return { allowed: true, count: w.count + 1, retry_after_s };
    },
    async peek(key, windowMs, nowMs) {
      const w = current(key, windowMs, nowMs);
      return { count: w.count, retry_after_s: left(w.start, windowMs, nowMs) };
    },
    async refund(key, takenAtMs, windowMs) {
      const w = windows.get(key);
      // A hit from an earlier window is gone already: refunding it would wrongly free one of today's.
      if (w !== undefined && takenAtMs >= w.start && takenAtMs < w.start + windowMs && w.count > 0) windows.set(key, { start: w.start, count: w.count - 1 });
    },
  };
}

/**
 * FLAG-1 and later flags. The planner reads the kill switch before every model call (API §2.10). On P1 that read
 * comes after the screens, retrieval and the generator, so a run a screen stops never reads it and a kill-switch
 * fallback keeps the visa block (T-038 decision 3; review J-8). There is no separate read at the start of a run.
 */
export type FlagStore = { killSwitch(): Promise<boolean> };

/** A flag store in this process, starting from the configured value (`planner.kill_switch`, PLANNER_KILL_SWITCH). */
export function createMemoryFlagStore(killSwitch: boolean): FlagStore & { setKillSwitch(on: boolean): void } {
  let on = killSwitch;
  return {
    async killSwitch() {
      return on;
    },
    setKillSwitch(value: boolean) {
      on = value;
    },
  };
}
