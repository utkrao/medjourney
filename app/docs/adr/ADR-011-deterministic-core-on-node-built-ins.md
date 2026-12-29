# ADR-011: Deterministic core on Node built-ins, erasable TypeScript only

**Status:** Accepted (C-25, 23 Dec 2026; proposed in WP-01). Source: `Sprint-1/engineering/05-build-plan.md` §0, §1, §5.

*29 Dec 2026 (T-049): the closed-registry context below is superseded for the founder's setup by F-36 (roadmap packages pre-approved within the policy, F-36(1)); current environment only (F-42): still no packages.*

## Context

- The planner's numbers, rules and validation must come from code, never from model text (ADR-003; PRD-2 G-11). That code has to be exact and testable.
- The package registry is closed to the agents until the founder allows it (FA-9), and Sprint 2 builds with no npm packages (F-20).
- On this machine, Node v26.9.0 runs TypeScript directly by stripping types, and has `node:test`, `node:assert`, JSON import attributes, `node:crypto`, full ICU `Intl` and Unicode regex. It has no `Temporal` and no type-checker (tested, 05 §5).
- The core will be reused by the website, the coordinator console, the evals and the plan editor (Data Model ADR-008).

## Decision

1. `src/core/` holds the deterministic core: contracts and primitives, rules D1–D20, the cost engine, the option generator, safety, projections, the validator and the renderer.
2. **`src/core` imports only `node:*` and other `src/core` files.** Runtime core code (not tests) imports only built-ins that do no I/O (`node:crypto`, `node:util`, `node:buffer`, `node:assert`). It never reads the clock, the environment or the network: the plan date (`as_of`), configuration and data are inputs. Randomness is injected, so tests are deterministic.
3. **Erasable TypeScript only:** no `enum`, no `namespace` with values, no parameter properties, no `import x = require()`. Use `as const` objects, union types and `import type`.
4. Dates use UTC day numbers in `src/core/dates` until `Temporal` is available.

## How it is enforced now

- `scripts/check-imports.ts` (rules in `scripts/lib/import-boundary.ts`) checks rule 2 on every file in `src/core`.
- `scripts/erasable-syntax.test.ts` imports every `.ts` module in the test run; type stripping rejects non-erasable syntax at import.
- Both run in `scripts/check.sh` and the pre-commit hook.

## Consequences

- The core is built and tested now, with no packages and no network.
- **No type-checking until WP-12.** A wrong type runs. Tests on every module are the defence until `tsc --noEmit` (strict, with the erasable-syntax option [VERIFY flag name at install]) runs over all of Phase A in WP-12.
- I/O lives at the edges (`src/server`, `src/llm`, `scripts/`, tests). Tests in `src/core` may use any `node:*` module, for example to read the contracts copy.
- The import check is regex-based and fails closed; an import-like phrase in a code line is checked even inside a string.

## Alternatives considered

- **Wait for the registry and use `tsc`, `zod` or a framework from the start:** blocks Sprint 2; `zod` would be a second schema system next to the JSON Schemas (ADR-013).
- **Plain JavaScript with JSDoc types:** loses the later move to strict `tsc` with no rewrite.
- **`Date`-based date arithmetic:** time zones and the clock leak into pure code.
