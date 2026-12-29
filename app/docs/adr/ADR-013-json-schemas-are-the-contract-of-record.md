# ADR-013: JSON Schemas are the contract of record

**Status:** Accepted (C-25, 23 Dec 2026; proposed in WP-01). Implemented in WP-02: `contracts/v1.3/`, `src/core/contracts/`. Source: `Sprint-1/engineering/05-build-plan.md` §1, §2, WP-02, WP-12; T-002 planner README §3 (versioning).

*29 Dec 2026 (T-049): the closed-registry context below is superseded for the founder's setup by F-36 (roadmap packages pre-approved within the policy, F-36(1)); current environment only (F-42): still no packages.*

## Context

- The planner contracts are JSON Schemas (draft 2020-12) in `Sprint-1/planner/schemas/`, with examples and invalid examples. Contracts v1.3 is the version the build copies (C-17).
- No JSON Schema library can be installed until FA-9, and there is no type-checker until WP-12.
- The model, the rules engine, the cost engine, the validator, the renderer and the evals must all agree on the same shapes.

## Decision

1. **The JSON Schemas are the contract of record.** They are copied, unedited, into `contracts/v1.3/` with a SHA-256 manifest (WP-02). A change goes to `Sprint-1/planner/` first, with a version bump, then is re-copied. The manifest check fails on drift.
2. **TypeScript types are hand-written** in `src/core/contracts/`, one per schema, erasable syntax only (ADR-011). They follow the schemas, never the other way round.
3. A **closed-list contract checker** in `src/core/contracts/` validates data against the schemas now. It implements exactly the keywords the v1.3 schemas use (the final list is in its module header) and fails loudly on any other keyword, so a schema change can't be silently ignored. It supports cross-file `$ref` and `$defs`, and reports errors with a JSON path.
4. **After FA-9, `ajv` (+ `ajv-formats`) is the test oracle:** WP-12 shows that ajv and the checker agree on every example and invalid example. ajv stays a test dependency; the checker stays the runtime validator unless WP-12 shows a reason to switch.

## Consequences

- Validation works today, with no packages, and every example and invalid example is a test.
- Hand-written types can drift from the schemas until `tsc` runs (WP-12); the checker's tests on the examples, and later ajv, catch shape errors at run time.
- The checker is deliberately small; supporting a new keyword is an explicit, reviewed change.

## Alternatives considered

- **Generate types from the schemas:** needs a package (registry closed); revisit in WP-12.
- **`zod` or another schema-in-code library as the source:** a second schema system next to the JSON Schemas the specs already use.
- **ajv at run time from the start:** not installable until FA-9.
