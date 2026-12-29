# ADR-012: Plain SQL migrations; `pg` and PGlite after FA-9; no ORM

**Status:** Accepted for the written migrations (C-25, 23 Dec 2026; proposed in WP-01). `pg` and PGlite still go through the WP-12 dependency review after FA-9. Source: `Sprint-1/engineering/05-build-plan.md` §1, §2; ADR-002 (PostgreSQL).

*29 Dec 2026 (T-049): the closed-registry context below is superseded for the founder's setup by F-36 (roadmap packages pre-approved within the policy, F-36(1)); current environment only (F-42): still no packages.*

## Context

- The data model (`Sprint-0/03-Data-Model-v1.md`) depends on database constraints: append-only clinical messages and audit logs, state checks, money as integer minor units with currency (ADR-007), and the §8 constraint tests (AC-G4, AC-K1, AC-L2).
- No Postgres is installed. A Docker image pull needs Docker Hub, which isn't proposed. The registry is closed until FA-9.
- WP-11 writes migrations and a synthetic seed now; WP-14 runs them after the registry opens.

## Decision

1. Migrations are **plain SQL files** in `db/migrations/`, numbered in Data Model v1 §8 order plus T-002's DM-1…DM-14. Each has an up and a down part. Constraints, triggers and checks live in SQL, where the database enforces them.
2. After FA-9: **`pg`** as the Postgres driver in the app, and **`@electric-sql/pglite`** (Postgres in WASM) for local and test databases, so no Docker image is needed. Both are reviewed per `docs/dependencies.md`.
3. **No ORM for now.** Queries are explicit SQL with parameters, inside `src/server`.

## Consequences

- Migrations are readable by the founder and reviewers, and run unchanged on PGlite and on managed Postgres in the India region (ADR-006).
- Until WP-14 the SQL is written but not executed; WP-11's tests check the seed converter, not the schema.
- Hand-written SQL needs discipline: parameterised queries only (no string-built SQL), and typed row mappers tested against the migrations once WP-14 can run them.
- PGlite is a young project [E]: if it falls short, the fallback is a local Postgres the founder installs.

## Alternatives considered

- **Prisma:** its engine download depends on install scripts, which conflicts with `ignore-scripts=true`.
- **Other ORMs or query builders:** a second model of the schema to keep in step, and more dependencies; revisit if hand-written SQL becomes a bottleneck.
- **Docker Postgres for tests:** needs a Docker Hub pull and a running daemon.
