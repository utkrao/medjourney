# Architecture decision records

ADR-001 to ADR-010 stay where they were decided: `Sprint-0/README.md` in the MedJourney folder (one level above `app/`). They cover the monolith, PostgreSQL, numbers from code, the planner model, retrieval, India hosting, money as minor units, the shared itinerary model and the design tokens.

ADR-011 onwards live here. A new ADR starts as **Proposed**; the CEO records it in `ops/DECISIONS.md` when accepted, and the status line here is updated in the same commit.

| ADR | Title | Status |
|---|---|---|
| [ADR-011](ADR-011-deterministic-core-on-node-built-ins.md) | Deterministic core on Node built-ins, erasable TypeScript only | Accepted (C-25) |
| [ADR-012](ADR-012-plain-sql-migrations.md) | Plain SQL migrations; `pg` and PGlite after FA-9; no ORM | Accepted for written migrations (C-25); packages via WP-12 review. *29 Dec 2026 (T-049): the FA-9 wait is superseded for the founder's setup by F-36.* |
| [ADR-013](ADR-013-json-schemas-are-the-contract-of-record.md) | JSON Schemas are the contract of record | Accepted (C-25) |
