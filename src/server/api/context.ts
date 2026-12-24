// What the WP-16 part-2 handlers (chat.ts: P5, P6; edits.ts: P8) share with api.ts (T-042a). createPlannerApi builds
// one HandlerContext; the handlers stay framework-neutral (Web Request → Response) like part 1.

import type { ApiAlert, IdPrefix, PlannerApiDeps } from './api.ts';
import type { ApiConfig } from './config.ts';
import type { ResponseContext } from './http.ts';
import type { RunRegistry } from './runs.ts';
import type { PlanSessionRecord, VersionRecord, ItineraryRecord } from './store.ts';
import type { PlanSessionView } from './types.ts';

export type HandlerContext = {
  deps: PlannerApiDeps;
  config: ApiConfig;
  runs: RunRegistry;
  newId(prefix: IdPrefix): string;
  nowIso(): string;
  /** Raises a console alert (codes and IDs only); never throws. */
  alert(a: Omit<ApiAlert, 'error'> & { error: unknown }): void;
  /** The caller's own anonymous plan, or 404; 410 once expired (API §2.4). */
  ownedSession(planId: string, device: string | null): Promise<PlanSessionRecord>;
  /** Origin (403), JSON (415) and Idempotency-Key (400) checks of a write; returns the key. */
  writeChecks(request: Request): string;
  sseResponse(body: ReadableStream<Uint8Array>, ctx: ResponseContext, planId: string, runId: string): Response;
  /** Keeps a run's background work until it settles (PlannerApi.idle). */
  track(work: Promise<void>): void;
  /** FLAG-1 before a model call; an unreadable flag store counts as on (K-8). */
  killSwitchOn(where: { request_id: string; plan_id: string; run_id: string }): Promise<boolean>;
  /** The session's itinerary, current version and `plan_session` block. */
  viewOf(session: PlanSessionRecord): Promise<{ itinerary: ItineraryRecord | null; current: VersionRecord | null; sessionView: PlanSessionView }>;
};
