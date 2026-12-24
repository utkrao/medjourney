# Planner API (WP-16 part 1)

**For:** engineering agents (WP-16 part 2, WP-13, WP-17), QA and the founder. *T-038, 24 Dec 2026.* The contract of record is `Sprint-2/api/api-contract-v1.md`, frozen in [`contracts/api-v1.1.1/`](../contracts/api-v1.1.1/). This page records how part 1 applies it, and what it does not do yet.

## What is built

`src/server/api/`: P1 `POST /api/v1/plans` (streamed), P2 and P3 (PlanView), P4 (version list), P15 (resume a run's events), P16 (cancel a run). The handlers are framework-neutral (Web `Request` → `Response`, SSE over `ReadableStream`). Storage is behind `PlanStore`, with an in-memory implementation; the Postgres one comes with WP-14. The model is the WP-10 replay transport: there is no live model call. P5 to P14 are part 2.

## Generation slots (`planner.max_concurrent_generations`, API §2.7)

- A P1 takes its slot in the same synchronous step as the cap check, before anything is awaited, so simultaneous requests can't all get past the cap (review J-1). Above the cap: 503 with `Retry-After`, and the 503 doesn't use up a daily plan.
- A request that took a slot and then stops (a 429, a store error, a replay of an existing key) gives the slot back at once. A run gives it back when its pipeline settles.
- **Hard gate before WP-13, the first live model call (API §12, v1.1.1; C-39):** part 1 has no run budget and no abort. Two things must exist before any live call:
  - **`planner.run.budget_s`** (60 s [E]) as a pipeline deadline that ends in COORDINATOR_FALLBACK;
  - **an abort signal** carried by the transport request, so that P16 and the budget stop an in-flight call.
  
  Without them, a hung live call keeps its slot for good. P16 still ends the stream at once with `done` CANCELLED, but the slot is never released. Once the cap is reached, every later P1 from any device gets a 503. WP-13 tests that a cancel and the budget each free the slot.
