# MedJourney app

The MedJourney product code: one TypeScript monolith (ADR-001). **Branches, CI, merge after QA** (F-36(2); F-42(2) applies it in the current environment too): work happens on branches pushed to the founder's private GitHub repository, GitHub Actions runs the gate on every push and pull request (`.github/workflows/check.yml`), and the CEO merges only after QA and a green run. In the founder's setup, previews hold synthetic data only and every production deploy needs the founder's explicit go-ahead (F-36(3)). *Current environment only (F-42): no deploys; specialists don't push; the CEO does.*

The plan of record is `Sprint-1/engineering/05-build-plan.md` in the MedJourney folder (one level up). The specs of record are the Sprint-0 documents and the planner contracts, frozen into `contracts/v1.5.4/` (WP-02; contracts v1.5 since T-041, v1.5.4 since the T-042 fix pass 2), and the planner eval set, frozen into `evals/v1.4.1/` with its README, coverage and rubric (WP-09; T-041, H-8).

**No secrets in this repository, ever.** Configuration names are listed in [docs/configuration.md](docs/configuration.md) and templated, with placeholders only, in [env.example](env.example) (F-21). Real values are set by the founder outside the repository. Synthetic data only.

## Requirements

- **Node 26** (`.nvmrc`). No packages: everything runs on Node built-ins (ADR-011). Node runs `.ts` files directly by stripping types. There is **no type-checker** until WP-12, so the tests and the erasable-syntax check carry that load.
- git with `checkout-index --ignore-skip-worktree-bits` (2.36 or later [VERIFY]; the pre-commit export uses it, T-055 S-1).

## Run the checks

The repository is the whole MedJourney folder (F-34), with this folder as `app/`. Commands run from `app/` unless they say otherwise.

| Command | What it does |
|---|---|
| `sh scripts/check.sh` (or `npm run check`); from the top of the repository, `sh app/scripts/check.sh` | The full local gate, as below. Network-free. The same from `app/`, from the top and from a worktree in `.worktrees/<task>`. |
| `node scripts/run-tests.ts` (or `npm test`) | Unit tests only. Add `--experimental-test-coverage` for a coverage table. |
| `git -c core.hooksPath=app/scripts/hooks commit …` (and `merge`), from any folder of the repository | Runs the hooks for that command (F-22). In a clone of `app/` on its own the flag is `scripts/hooks`; in the whole-folder repository `scripts/hooks` silently runs no hooks. The repository config never sets `core.hooksPath`; see [docs/git-workflow.md](docs/git-workflow.md). |
| `node scripts/check-trailers.ts origin/main..HEAD` | The CI trailer check (C-52) on your own range: every commit must end with the trailer (the commit-msg rule). |
| `node scripts/scan-commits.ts origin/main..HEAD` | The CI commit secret scan (T-055 S-5) on your own range: the gate's path and content rules on every file each commit adds or changes. It names the commit, path and line, never the matched text. |
| GitHub Actions, `.github/workflows/check.yml` (top of the repository) | On every push to a branch and every pull request: the trailer check and the commit secret scan on the commits it adds, then `sh app/scripts/check.sh` (F-36(2); T-049). No stored credentials, read-only token. |
| `git worktree add .worktrees/<task> -b <task> main`, from the top of the repository | A parallel builder's or reviewer's worktree (C-16; T-048): gitignored, never scanned or tested from the main tree. |

`npm` only runs scripts here and installs nothing. Calling `node` or `sh` directly avoids npm altogether.

**Planner API, local run (offline, in-memory, not persistent):** `node src/server/api/node-adapter.ts --emergency-number 0000-0000 [--port 8787]` serves `http://127.0.0.1:<port>/api/v1/plans` from the E01 fixtures and the replay transport (no model call, no network beyond the local port). It refuses to start without a dialable emergency number (H-3, J-3). `0000-0000` is a zero-filled synthetic value, which only tests and this local demo accept (the test-only setting `allow_synthetic_emergency_number`, review K-2). Tests never start it: they call the handler directly and bind no port.

## What the gate checks

`scripts/check.sh` runs every step and fails if any step fails. The pre-commit hook runs it on an export of the index, so it checks exactly what will be committed.

| Step | Script | Rule |
|---|---|---|
| Node 26 or later | `check.sh` | Type stripping on |
| Hooks ready | `scripts/check-hooks.sh` | `scripts/hooks/` hooks exist and are executable, and `.git/config` leaves `core.hooksPath` unset or sets exactly the hooks folder's path from the top of the work tree (`app/scripts/hooks`, or `scripts/hooks` when `app/` is the root) (F-22; skipped in the pre-commit snapshot) |
| Secret scan | `scripts/scan-secrets.ts` | Over the whole repository: the whole work tree listed from its top, or in the pre-commit snapshot every staged file, inside and outside `app/`. No `.env*` files (only a file named exactly `.env.example`; the settings template is `env.example`, F-21), no key or certificate files, no key-like strings (Anthropic, AWS, private-key blocks, GitHub, Slack, Stripe, Razorpay, Google, npm, passwords in URLs, `NAME_KEY=value`). Rules: `scripts/lib/secret-scan.ts` |
| Import boundary and purity | `scripts/check-imports.ts` | `src/core` imports only `node:*` and other `src/core` files. Runtime core code (not tests) uses only non-I/O built-ins and never reads the clock, the environment or the network. `src/server` sends nothing out (review R-2): no `node:http`/`https`/`http2`/`net`/`tls`/`dns`/`dgram`/`child_process` (only `src/server/api/node-adapter.ts` keeps `node:http`, to serve), no packages or mail-named modules, runtime imports only from `src/`, and no `fetch`, `sendBeacon`, `XMLHttpRequest`, `WebSocket` or `EventSource` (tests may put a spy in their place, never call one). Rules: `scripts/lib/import-boundary.ts` |
| Unit tests | `scripts/run-tests.ts` | `node --test` with one explicit glob per code root (`src`, `scripts`, `evals`, `db`, `fixtures`), so `.worktrees/` is never scanned |
| Erasable syntax | `scripts/erasable-syntax.test.ts` | Imports every `.ts` module once; Node rejects `enum`, parameter properties and other non-erasable syntax |
| Gate policy | `scripts/gate-policy.test.ts` | Every step runs in every mode: only the secret scan differs between the pre-commit snapshot and the working tree; no step is removed, made conditional or skipped by an early exit (T-055 S-3). Rules: `scripts/lib/gate-policy.ts` |
| CI workflow policy | `scripts/workflow-policy.test.ts` | `.github/workflows/check.yml` keeps its triggers, read-only token and pinned actions, runs exactly the trailer check, the commit secret scan and the gate, and nothing can switch them off (T-049; T-055 S-2). Skipped in an `app/`-only clone. Rules: `scripts/lib/workflow-policy.ts` |
| Repository policy | `scripts/repo-policy.test.ts` | Zero dependencies, `.npmrc` policy, `.gitignore` entries (and the root `.gitignore` in the whole-folder repository), Node 26, executable hooks and `check-hooks.sh` |
| Contract manifest | `scripts/check-manifest.ts` | `contracts/v1.5.4/` (the five folders plus `README.md` and `spike-runbook.md`, R-5) matches its SHA-256 `MANIFEST.json` byte for byte, and matches `Sprint-1/planner` when that folder is found above the repository (warns and skips that half otherwise). Rules: `scripts/lib/manifest.ts` |
| API contract manifest | `scripts/check-manifest.ts --api` | `contracts/api-v1.2.3/` (`schemas/`, `examples/`, `api-contract-v1.md`; WP-16, T-038; API v1.2.3 since the T-042 fix pass 2) matches its `MANIFEST.json` and `Sprint-2/api` the same way |
| Synthetic data | `scripts/check-synthetic.ts` | Contracts v1.3 README §3 over `contracts/` and `fixtures/`: zero-filled phones and document numbers, fake names only, no common real names; `synthetic: true` where the format has the flag; no real hospital name from `Phase-0/06`, `/07`. Rules: `scripts/lib/synthetic.ts` |
| *Slot (WP-09)* | eval harness | Hard gates on frozen fixtures |

## Layout

```
app/
├─ README.md  package.json  env.example  .gitignore  .npmrc  .nvmrc
├─ docs/                 adr/ (ADR-011+), configuration.md, dependencies.md, git-workflow.md, planner-api.md (WP-16)
├─ contracts/v1.5.4/       frozen copy of Sprint-1/planner + SHA-256 manifest (WP-02, T-032a); never edited here
├─ contracts/api-v1.2.3/ frozen copy of Sprint-2/api (PlanEvent, PlanDiff, PlanView, PlanVersionList, PlanMessageList schemas, examples) + manifest (T-042c)
├─ src/
│  ├─ core/              PURE: Node built-ins only; no I/O, no clock (as_of is an input)
│  │  └─ contracts/ money/ dates/ ids/ rules/ generator/ cost/ safety/ projections/ validator/ render/
│  ├─ llm/               provider-agnostic interface + record/replay transport (WP-10)
│  ├─ server/planner/    the offline pipeline (WP-08) and the user-edit engine the API and the eval harness share (T-042b)
│  ├─ server/api/        the planner API (WP-16: P1–P17, all of API v1.2.3; Web Request → Response, SSE; PlanStore + in-memory store)
│  ├─ app/  ui/          after packages are possible (WP-15, WP-17)
│  └─ i18n/              en master; bn entries marked UNREVIEWED until native review
├─ db/migrations/        plain SQL (WP-11), run after WP-14
├─ fixtures/             synthetic seed only; every record marked synthetic
├─ evals/                eval runner and graders (WP-09)
├─ tests/e2e/            Playwright (WP-18, when its packages arrive)
└─ scripts/              check.sh, hooks/, lib/ (testable gate rules), gate CLIs
```

## Rules for every change

- **Erasable TypeScript only:** no `enum`, no `namespace` with values, no parameter properties. Use `as const` objects and union types. Use `import type` for type-only imports.
- **Modules are import-safe.** A CLI runs its main only under `if (import.meta.main)`, because the erasable-syntax check imports every module.
- **Contracts are frozen copies.** A spec change goes to `Sprint-1/planner/` first, with a version bump, then is copied into a new `contracts/<version>/` folder with `node scripts/check-manifest.ts --copy` (after `CONTRACTS_VERSION` in `scripts/lib/manifest.ts` is bumped). The tool refuses to refresh a folder that already has a manifest.
- **Validate contract data with the checker.** `createChecker(schemas)` in `src/core/contracts/` takes the parsed schema files (the core does no I/O) and returns errors with JSON Pointer paths. It supports exactly the keywords the v1.3 schemas use and throws on any other.
- **Tests ship with the code.** `sh scripts/check.sh` is green before every commit.
- **Commits:** small, with the attribution trailer last. See [docs/git-workflow.md](docs/git-workflow.md). Never `--no-verify`.
- **Dependencies:** none until WP-12. See [docs/dependencies.md](docs/dependencies.md).
- **The founder reviews and tests the code before anything is used with real people.**
