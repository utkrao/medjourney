# Planner API (WP-16 part 1)

**For:** engineering agents (WP-16 part 2, WP-13, WP-17), QA and the founder. *T-038, 24 Dec 2026.* The contract of record is `Sprint-2/api/api-contract-v1.md`, frozen in [`contracts/api-v1.2/`](../contracts/api-v1.2/) (API v1.2 since T-042a). This page records how part 1 applies it, and what it does not do yet.

## What is built

`src/server/api/`: P1 `POST /api/v1/plans` (streamed), P2 and P3 (PlanView), P4 (version list), P15 (resume a run's events), P16 (cancel a run). The handlers are framework-neutral (Web `Request` → `Response`, SSE over `ReadableStream`). Storage is behind `PlanStore`, with an in-memory implementation; the Postgres one comes with WP-14. The model is the WP-10 replay transport: there is no live model call. P5 to P14 are part 2.

## Kill switch (FLAG-1, API §2.10; review J-8)

The flag store is read **before every model call**, and nowhere else. On P1 that read comes after the screens, retrieval and the generator. A run a screen stops never reads it: an emergency or a hold always gets its own notice. A switched-on run ends in a COORDINATOR_FALLBACK version with the KILL_SWITCH notice, which keeps the visa block for the team. A switch turned on between a failed attempt and its retry stops the retry. The start-up value comes from `PLANNER_KILL_SWITCH` (docs/configuration.md). The in-memory flag store has no cache; a production store caches the flag for at most 30 s (AC-D11). **Review K-8 (C-40; API v1.2 §2.10):** a flag store that can't be read counts as **on**: the run takes the kill-switch path (on P1 the coordinator hand-off), never a stream `error`, and the failed read is alerted as `FLAG_STORE_ERROR` (codes and IDs only).

## Progress events (API §5.1; review J-7)

Each label goes out at most once per run, in order. `checking_hospitals` ("Checked verified hospitals in [HUB_CITY]") goes out only once the run has passed the screen and retrieval starts. It names its first stage, `screening`, as the API examples do. A run a screen stops sends its notice with no progress at all: a hold-list country by residence or by nationality, a stretcher, more than five travellers. No step is ever shown as done when it didn't happen.

## Generation slots (`planner.max_concurrent_generations`, API §2.7)

- A P1 takes its slot in the same synchronous step as the cap check, before anything is awaited, so simultaneous requests can't all get past the cap (review J-1). Above the cap: 503 with `Retry-After`, and the 503 doesn't use up a daily plan.
- A request that took a slot and then stops (a 429, a store error, a replay of an existing key) gives the slot back at once. A run gives it back when its pipeline settles.
- **Hard gate before WP-13, the first live model call (API §12, v1.1.1; C-39):** part 1 has no run budget and no abort. Two things must exist before any live call:
  - **`planner.run.budget_s`** (60 s [E]) as a pipeline deadline that ends in COORDINATOR_FALLBACK;
  - **an abort signal** carried by the transport request, so that P16 and the budget stop an in-flight call.
  
  Without them, a hung live call keeps its slot for good. P16 still ends the stream at once with `done` CANCELLED, but the slot is never released. Once the cap is reached, every later P1 from any device gets a 503. WP-13 tests that a cancel and the budget each free the slot.

## Retrying after a failure (`Idempotency-Key`, API §2.5, v1.1.1; review J-6)

- A key keeps its first answer for 24 hours. The same key and body re-attach to the same run, or rebuild its terminal event once the run's buffer is gone. A run that ended in `error` (`INTERNAL_ERROR`, `retryable: true`) therefore answers `error` again for that key.
- **"Try again" sends the same body with a new `Idempotency-Key`.** That starts a new run. WP-17's stream client mints the new key when the patient retries, never on a quiet reconnect (a dropped stream resumes with P15 and `Last-Event-ID`).
- A run that failed on our side doesn't use up a daily plan (review J-5), so retries don't run into the 429. A run the patient cancelled does count.
- A key reused with another body is 422 `IDEMPOTENCY_KEY_REUSED`.
