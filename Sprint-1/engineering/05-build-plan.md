# 05 · Build plan for the agent team (F-11, F-12)

**For:** mj-ceo (sequencing and briefs), the engineering agents (what to build and how it's checked), and the founder (§6, §7). *T-004 Amendment A1, 23 Dec 2026.*

**Status:** plan only. Nothing exists in `app/` yet, and the CEO decides when `git init` happens. The specs of record are Sprint-0 (ADR-001…010, Data Model v1, Engine Spec v1) and T-002's `Sprint-1/planner/` (contracts v1.1).

> **Sprint 2 amendments (mj-ceo, 23 Dec 2026; C-17).** The build uses **contracts v1.3** and **eval set v1.2** (v1.2/v1.1 plus the QA re-check 1 fixes), copied to `app/contracts/v1.3/`. Read "v1.1" below as v1.3, and:
> - **WP-03:** 76/76 vectors (not 68; C-24).
> - **WP-07:** invalid E27 fails on exactly the set stated in contracts v1.3 README §5. (Under v1.2 it was V3, V4, V6, V7, V8, V10, V11, V13, V14; v1.3 changes the composition shape, C-18.) V5 and V16 are pure checks over injected rule outcomes and costed totals; WP-08 wires them.
> - **WP-08:** deep-equals `RenderedPlan.E01` v1.3.
> - **Order and review gates:** `Sprint-2/SPRINT-PLAN.md` (C-16).

## 0. Answer

- **Start with the deterministic core.** Build it first, inside `app/src/core/`, in plain TypeScript on Node built-ins only:
  - contracts and primitives;
  - rules D1–D20;
  - the cost engine;
  - the option generator;
  - safety, projections and the validator;
  - the renderer;
  - an eval harness on frozen fixtures.
- **Tested on this machine** (Node v26.9.0, §5): `node:test`, `node:assert`, JSON import attributes and TypeScript type stripping all work with **no packages**. Four rules ported as a probe passed all 12 of their T-002 vectors.
- **What doesn't work without the registry:** type-checking (no `typescript`), linting, the full JSON Schema library, React/Next.js, the Anthropic SDK and a Postgres driver. `npx tsc` currently fails with a 403 from the sandbox.
- **So:** work packages WP-01 to WP-11 can run now. WP-12 onwards waits for the founder to allow `registry.npmjs.org`. The live planner spike also needs an API key and an allowed `api.anthropic.com` host. Real patients wait for the human-only gates in §7.

## 1. `app/` structure (one TypeScript monolith, ADR-001)

```
app/                         local git only (F-12); one package
├─ README.md                 how to run the checks; no secrets
├─ package.json              zero dependencies until the registry is allowed; "type": "module"; engines node ≥ 26
├─ .gitignore  .env.example  .npmrc  .nvmrc
├─ docs/
│  ├─ adr/                   ADR-011+ (ADR-001…010 stay in Sprint-0/README.md and are linked)
│  └─ dependencies.md        one review entry per dependency (§2)
├─ contracts/v1.1/           frozen copies of Sprint-1/planner/{schemas,examples,rules,safety,prompts} + SHA-256 manifest
├─ src/
│  ├─ core/                  PURE: Node built-ins only; no I/O, no clock (as_of is an input), no framework imports
│  │  ├─ contracts/          TS types for every v1.1 schema + closed-list contract checker (§5)
│  │  ├─ money/  dates/  ids/ ADR-007 minor units, outward rounding, FX; date-only arithmetic; ULID-style IDs
│  │  ├─ rules/              D1–D20 pure functions
│  │  ├─ generator/          skeleton builder, option generator, eligible reason codes, assumption codes
│  │  ├─ cost/               cost engine and confidence labeller
│  │  ├─ safety/             screen and redaction (lexicons)
│  │  ├─ projections/        P0–P3 allow-lists
│  │  ├─ validator/          V0–V15 and the retry error list
│  │  └─ render/             placeholder resolver → RenderedPlan
│  ├─ llm/                   provider-agnostic interface + record/replay transport (now); Anthropic adapter (after registry)
│  ├─ server/                services: plans, journeys, consent, audit; DB access (after registry)
│  ├─ app/                   Next.js App Router: (site), plan, account, console, api/ route handlers (after registry)
│  ├─ ui/                    design-system components + stories (after registry; ADR-009 tokens)
│  └─ i18n/                  en master; bn entries marked UNREVIEWED until native review
├─ db/migrations/            plain SQL in Data Model v1 §8 order + T-002 DM-1…DM-14 (written now, run after registry)
├─ fixtures/                 synthetic seed only (Sprint-0 templates, T-002 examples); every record marked synthetic
├─ evals/                    runner, deterministic graders, reports; scenarios from contracts/v1.1 and T-001
├─ tests/e2e/                Playwright (after registry)
└─ scripts/                  check.sh (local gate), hooks/ (pre-commit, commit-msg), import-boundary and fixture checks
```

| Rule | Why |
|---|---|
| `src/core` imports only `node:*` and other `src/core` files. A script enforces this now; a lint rule enforces it later | Keeps the core testable without the registry and reusable by the website, console, evals and the plan editor (Data Model ADR-008) |
| **Erasable TypeScript only:** no `enum`, no `namespace` with values, no parameter properties. Use `as const` objects and union types | Node's type stripping rejects these (tested, §5). Later, `tsc` with `erasableSyntaxOnly` keeps it that way [VERIFY flag name at install] |
| Contracts are copied into `app/contracts/v1.1/`, **not edited there**. A spec change goes into `Sprint-1/planner/` first, with a version bump, then gets re-copied. The manifest check fails on drift | One source of truth (T-002 README §3 versioning) |
| No real hospital names, prices or people anywhere in `app/` | Handbook §4; synthetic IDs like `hosp_ccu_T01` |

**Proposed ADRs** (the CEO records them):
- **ADR-011:** a deterministic core on Node built-ins, erasable syntax only.
- **ADR-012:** plain SQL migrations with `pg`, and PGlite for local and test databases; no ORM for now.
- **ADR-013:** the JSON Schemas are the contract of record. TypeScript types are hand-written and checked against them; ajv is the test oracle after the registry opens.

## 2. Tooling and dependencies

Licences are the projects' published licences as known on 23 Dec 2026 [E]. **They are re-verified by the licence check at install** (WP-12): I couldn't read registry metadata while the registry is blocked. Maintenance notes are [E].

**Now: Node built-ins only (no install)**

| Tool | Used for | Tested (§5) |
|---|---|---|
| `node:test`, `node:assert/strict`, `--experimental-test-coverage` | Unit tests, vector tests, coverage | ✅ |
| TypeScript type stripping (default in Node 26: `process.features.typescript = "strip"`) | Run `.ts` directly | ✅ erasable syntax; ❌ `enum`, parameter properties |
| JSON import attributes (`with { type: "json" }`) | Load vectors, fixtures, lexicons | ✅ |
| `Intl` with full ICU | Bengali digits, Indian digit grouping in the renderer | ✅ |
| Unicode regex (`\p{Nd}` with the `u` flag) | V7 digit check, Bengali digits included | ✅ |
| `node:crypto` | ULID-style IDs, SHA-256 fixture manifest | ✅ |
| git hooks (shell) | Network-free pre-commit and commit-msg gates | ✅ (§5) |
| `Temporal` | Date arithmetic | ❌ not available in Node 26.9 here. Use UTC day numbers in `src/core/dates` |

**After the founder allows `registry.npmjs.org`**

| Package | Reason | Licence [E, VERIFY] | Maintenance [E] | Needs install scripts? |
|---|---|---|---|---|
| `typescript` | Type-check (`tsc --noEmit`, strict) | Apache-2.0 | Microsoft; regular releases | No |
| `@types/node` | Node types | MIT | DefinitelyTyped | No |
| `eslint`, `typescript-eslint`, `eslint-plugin-jsx-a11y` | Lint, import boundaries, accessibility lint | MIT | Active, widely used | No |
| `prettier` | Formatting, so agents produce small diffs | MIT | Active | No |
| `ajv` (+ `ajv-formats`) | JSON Schema 2020-12 oracle in tests (the schemas declare draft 2020-12) | MIT | Active, widely used | No |
| `secretlint` (+ recommended rules) | Secret scan beyond the grep hook | MIT | Active, small team | No |
| `license-checker-rseidelsohn` | Licence report; fail on GPL/AGPL | BSD-3-Clause | Community fork; check activity at install | No |
| `@anthropic-ai/sdk` | Claude API adapter (ADR-004). The official SDK; no raw-HTTP fallback | MIT | Anthropic; frequent releases | No |
| `pg` | Postgres driver (ADR-002) | MIT | Long-lived, active | No (pure JS by default) |
| `@electric-sql/pglite` | Real Postgres in WASM for local and test databases, so no Docker image is needed | Apache-2.0 (+ PostgreSQL licence) | Company-backed, young project | No |
| `next`, `react`, `react-dom` | Website, planner UI, API route handlers (ADR-001) | MIT | Vercel and Meta; frequent releases | Platform binaries come as optional packages, not scripts [VERIFY] |
| `tailwindcss` | Styling from Design System v1 tokens | MIT | Active | No |
| `@radix-ui/react-*` (only the primitives used) | Accessible headless components (PRD-3 §14.0) | MIT | Active | No |
| `next-intl` | English and Bengali; RTL-ready later | MIT | Active, small team | No |
| `lucide-react` | Icons (ADR-009) | ISC | Active | No |
| `@fontsource/inter`, `@fontsource/noto-sans-bengali` | Self-hosted, subset fonts (ADR-009) | Fonts OFL-1.1; package MIT | Active | No |
| `storybook` (+ the Next.js framework package) | Component states, design review (DES-2) | MIT | Active; large dependency tree | Review at install |
| `@playwright/test` | End-to-end and visual regression | Apache-2.0 | Microsoft | **Browsers download from Playwright's CDN, not npm.** Needs a separate sandbox allowance |
| `@axe-core/playwright` / `axe-core` | Automated WCAG checks | **MPL-2.0 (file-level copyleft): flag.** Fine to use unmodified as a dev tool | Deque; active | No |
| `@lhci/cli` | Lighthouse budgets (PRD-3 §14.0) | Apache-2.0 | Google; slower releases | Needs Chrome (via Playwright's download) |
| `payload` (+ Postgres adapter) | CMS (ADR-010); website phase only | MIT | Company-backed | Review at install |
| `bullmq` + `ioredis` | Job queue (PRD-3 §15.1); only when plan generation moves to jobs | MIT | Active | No; needs Redis at runtime |

**Later, at deploy time and after founder accounts:** `@sentry/nextjs` (MIT) once the Sentry account exists; analytics after the founder decides.

**Avoided:** Prisma (its engine download depends on install scripts and conflicts with `--ignore-scripts`); `zod` (a second schema system next to the JSON Schemas); ORMs in general for now (ADR-012).

**Licence flags.** Nothing planned is GPL or AGPL. Two items need a note:
- MPL-2.0 for `axe-core`;
- `sharp`, which Next.js may pull in for image optimisation: its prebuilt libvips binaries are **LGPL-3.0** [VERIFY at install]. If it is pulled in, record it for founder approval (Contractor Brief Q8 rule), or configure images so it isn't used.

**Lockfile and install policy (written into `app/.npmrc` and `docs/dependencies.md` in WP-12):**
1. `package-lock.json` is committed. Use `npm ci` for installs. Add packages only with `npm install --save-exact <pkg>`, one dependency per commit, with its `docs/dependencies.md` entry.
2. `.npmrc`: `ignore-scripts=true`, `save-exact=true`, `engine-strict=true`. If a package truly needs a script, it is listed with the reason and run explicitly (`npm rebuild <pkg>`) after CEO review. Playwright browsers are a separate explicit step.
3. Registry: `registry.npmjs.org` only. No git, URL or tarball dependencies. Run `npm audit signatures` after each install.
4. **Review checklist per dependency:**
   - licence: no GPL or AGPL; LGPL and MPL are noted;
   - maintenance: a release in the last 12 months, and backed by an organisation or several maintainers;
   - size: install size, and impact on the ≤ 170 KB JS budget for marketing pages;
   - install scripts;
   - number of transitive packages;
   - whether a built-in would do.
5. Never run `npx <pkg>` in a way that downloads. Use `npx --no-install`.

## 3. Quality gates

| Gate | Now: local, no network (`scripts/check.sh`, also the pre-commit hook) | After the registry (still local) | CI, once the founder approves a remote |
|---|---|---|---|
| Unit tests | `node --test` (rules 68/68 vectors, cost E01, validator, projections, safety) | Same, plus coverage thresholds | Same |
| Planner evals on frozen fixtures | `evals/` runner with deterministic graders against recorded outputs. Hard gates: 0 raw numbers, 0 rule BLOCKs in rendered plans, 0 unknown IDs or ineligible reason codes, schema valid | Same, plus ajv as the schema oracle | Every PR touching prompts, schemas, rules or the cost engine (PRD-3 §15.1); nightly full set. Live-model evals only with founder-approved spend |
| Contract drift | SHA-256 manifest of `contracts/v1.1` against `Sprint-1/planner` | Same | Same |
| Syntax and erasable-only | Every `.ts` module is imported in the test run (type stripping fails on non-erasable syntax) | — | — |
| Type-check | **Not possible**: no `typescript` (tested) | `tsc --noEmit` strict | Same |
| Lint and format | Import-boundary script only | ESLint (incl. jsx-a11y), Prettier check | Same |
| Secret scan | Grep hook on staged changes; blocks `.env*` and key files (tested) | + `secretlint` over the whole tree | + the host's secret scanning with push protection |
| Dependency and licence scan | n/a (no dependencies) | `npm audit` (fail on high/critical), licence check (fail on GPL/AGPL), `npm audit signatures` | + Dependabot alerts |
| Synthetic-data check | Fixture records carry `synthetic: true` and placeholder IDs. Provider names checked against the real hospital names in `Phase-0/06`, `/07` | Same | Same |
| Accessibility | n/a | axe in Storybook and Playwright; Lighthouse ≥ 95 accessibility | Same, per PR |
| Performance | n/a | Lighthouse CI budgets: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1, perf ≥ 90, marketing JS ≤ 170 KB (PRD-3 §14.0) | Same, per PR, on preview builds once a cloud account exists |
| Commit convention | commit-msg hook requires the trailer (tested) | Same | Same |

**Definition of done for every package:**
- `scripts/check.sh` is green;
- tests ship with the code;
- the PRD acceptance criteria named in the package are met;
- deviations from the specs are listed in the commit body.

## 4. Build order: work packages

**Sizes** (agent runs) [E]:
- **S** = one run;
- **M** = one run plus one review and rework pass;
- **L** = 2–3 runs, split by the CEO.

**Review gate wording:**
- "cross-review" = a second engineering agent reviews before the CEO accepts;
- "QA" = mj-qa-engineer verifies against the spec.

Every package is synthetic-data only. **The founder reviews and tests before anything is used with real people** (handbook §4).

### Phase A: dependency-free, can start once the CEO decides `git init`

| WP | Package | Owner | Inputs | Definition of done | Review gate | Size |
|---|---|---|---|---|---|---|
| **01** | Repository bootstrap | mj-tech-lead | `03-lifting-F-04.md` §2; handbook §4 | • `git init` in `app/`; `.gitignore`, `.env.example` (names only), `README`, zero-dependency `package.json`.<br>• `scripts/check.sh` and hooks installed through `core.hooksPath`.<br>• The §1 tree with empty folders; ADR-011…013 drafted.<br>• The first commit passes the hooks.<br>• The hook tests from §5 are re-run inside `app/` | CEO reviews the tree and the hooks | S |
| **02** | Contracts, primitives, contract checker | mj-tech-lead | `Sprint-1/planner/schemas/*` (v1.1), README §3; Data Model v1 §1, §2, §6 | • `contracts/v1.1` copy plus manifest check.<br>• TypeScript types for all 10 schemas.<br>• A **closed-list contract checker** covering exactly the keywords the schemas use: type, `$ref` (cross-file), `$defs`, properties, required, `additionalProperties`, items, enum, const, `anyOf`, `allOf`, if/then, pattern, min/max, `minItems`/`maxItems`, `minLength`/`maxLength`, `uniqueItems`, contains, format. Any other keyword fails loudly.<br>• Every file in `examples/` passes; every file in `examples/invalid/` fails.<br>• Money (minor units, outward rounding), UTC day-number dates, IDs | Cross-review (mj-ai-engineer, spec author) | M |
| **03** | Rules engine D1–D20 | mj-tech-lead | `rules/dependency-rules.md`; `rules/rule-test-vectors.json` (68); `config_defaults` | • 20 pure functions `facts → {outcome, codes}`, with AI_DRAFT and USER_EDIT contexts.<br>• No clock, no I/O.<br>• **68/68 vectors pass**, read from the contracts copy (never re-typed) | Cross-review (mj-ai-engineer) + QA counts the vectors | M |
| **04** | Cost engine + confidence labeller | mj-tech-lead | Engine Spec §7; `examples/E01-worked-example.md` §7; README §8 deviations 10–13; `OptionSets.E01`, `RenderedPlan.E01` | • Item ranges, outward rounding to 10 units, contingency (deviation 11), three totals, confidence roll-up (deviation 12), pay-to split, local display with an FX rate ID.<br>• **E01 reproduces exactly:** option A US$1,620–2,490 excl. hospital, US$5,420–7,690 incl.<br>• An UNKNOWN hospital price stays UNKNOWN ("Awaiting quote"), never estimated (G-6) | Cross-review (mj-ai-engineer) + QA recomputes E01 by hand | M |
| **05** | Skeleton builder + option generator | mj-ai-engineer | Engine Spec §5–6; README §6 (labels, top 3, reason codes, assumption codes); `PlanRequest.E01`, `CandidateSet.E01`, `OptionSets.E01` | • Builds **`OptionSets.E01` exactly** from the E01 request and candidate set.<br>• D3, D4, D10, D11, D14, D15 and D18 are applied while building.<br>• LOWEST_COST skips UNKNOWN prices; fewer than 1 verified hospital → LOGISTICS_ONLY.<br>• Mandatory assumption codes are raised | Cross-review (mj-tech-lead) | L |
| **06** | Safety screen, redaction, projections P0–P3 | mj-ai-engineer | `safety/lexicons.v0.json`, `notice-templates.md`; README §4; `EvalScenario.E23`, `E28`; `invalid/PlanRequest.has-passport-field` | • The screen routes E23 and E28 as expected; redaction strips contact and document numbers.<br>• Projections are built from allow-lists only. A test proves **no digit, price, date, name or URL** in P0–P2 for E01.<br>• Lexicons stay marked UNREVIEWED (FA-8) | Cross-review (mj-tech-lead) + QA | M |
| **07** | Validator V0–V15 + retry error list | mj-ai-engineer | README §5; `PlanComposition.v1.validator.json`; lexicons; `invalid/PlanComposition.E27-injection` | • All 16 checks.<br>• `PlanComposition.E01` passes.<br>• **E27-injection fails on exactly V1/V10, V3, V4, V6, V7, V11, V13 and V14**, after V0 fixes the case.<br>• V7 uses `\p{Nd}` with the `u` flag, plus number words.<br>• The block-R retry message is built without any LLM | Cross-review (mj-tech-lead) + QA | M |
| **08** | Renderer + offline pipeline | mj-tech-lead | Engine Spec §4; README §2, §7; `RenderedPlan.v1`; `RenderedPlan.E01`, `E19` | • The pipeline runs request → screen → candidate fixture → option sets → recorded composition → validator → cost → render.<br>• It **deep-equals `RenderedPlan.E01.json`** (ignoring timestamps), and E19 renders the hold notice.<br>• This is **spike-runbook step 2, done with no API spend** | Cross-review (mj-ai-engineer) + QA | M |
| **09** | Eval harness on frozen fixtures | mj-ai-engineer | Engine Spec §13; `EvalScenario.v1`; examples E01, E23, E28; T-001 `evals/` once accepted | • Loads scenarios and checks fixture hashes.<br>• Runs the deterministic graders (schema, IDs, placeholders, digits, rules, forbidden claims, refusal and emergency expected, hold and Wave-4, parity) on recorded outputs.<br>• JSON report; non-zero exit on any hard-gate failure; wired into `check.sh` | QA (mj-qa-engineer) | M |
| **10** | LLM interface + record/replay transport | mj-ai-engineer | Engine Spec §11; spike runbook §0–§1 (S10–S12, S15) | • A provider-agnostic interface: compose, chat, regenerate.<br>• A recorded-response transport covering refusal-shaped and fallback-shaped responses (runbook step 9b–c as unit tests).<br>• No SDK and no network | Cross-review (mj-tech-lead) | S |
| **11** | SQL migrations + synthetic seed (written, not run) | mj-tech-lead | Data Model v1 §1–§8; T-002 README §9 (DM-1…DM-14); `Sprint-0/planner-data-templates/` | • Plain SQL in the §8 order with the §8 checks; append-only tables protected.<br>• CSV → seed JSON converter with synthetic flags, tested with `node:test`.<br>• **Execution waits for WP-14** | Cross-review (mj-ai-engineer) | M |

### Phase B: after the founder allows `registry.npmjs.org`

| WP | Package | Owner | Inputs | Definition of done | Review gate | Size |
|---|---|---|---|---|---|---|
| **12** | Toolchain on | mj-tech-lead | §2 policy | • Each package added per the policy.<br>• `tsc --noEmit` strict, with **0 errors across Phase A**.<br>• ESLint and Prettier clean.<br>• ajv agrees with the WP-02 checker on every example.<br>• Licence report has no GPL/AGPL; `npm audit` has no high or critical findings | CEO reviews `docs/dependencies.md` | M |
| **13** | Anthropic adapter + spike | mj-ai-engineer | `Sprint-1/planner/spike-runbook.md` **steps 1 and 3–14** (step 2 is WP-08); prompts v1; `chat-tools.v1.json` | • Runbook §3 measurement table M1–M18 filled in; §5 decisions proposed.<br>• Stop conditions (§6) respected; **spend ≤ US$25**.<br>• The key is read from the environment only | **Founder** approves the spend; CEO reviews the results | M |
| **14** | Database runtime | mj-tech-lead | WP-11; ADR-012 | • `pg` + PGlite; migrations up and down; seed loads.<br>• The §8 constraint tests (AC-G4, AC-K1, AC-L2) pass | Cross-review | M |
| **15** | Web foundation | mj-frontend-engineer | Design System v1 (§9 tokens); PRD-3 §14.0; ADR-009 | • Next.js shell; tokens → Tailwind; base components with every state; Storybook.<br>• **axe clean**; keyboard and focus visible; status never by colour alone.<br>• en/bn message catalogues; self-hosted fonts | mj-product-designer design review + QA | L |
| **16** | Planner API + streaming | mj-tech-lead | Engine Spec §1 (events); T-005 API contract (Sprint 2) | • Route handlers stream progress, option and done events from the WP-08 pipeline (replay transport in tests).<br>• Kill-switch flag (FLAG-1).<br>• `ai_traces` written | Cross-review | M |
| **17** | Planner UI | mj-frontend-engineer | T-003 (`Sprint-1/design/planner-ux-notes.md`, canvas); notice templates | • Intake + C8, staged progress, options, plan view, chips, "Why this?", notices, lock and regenerate, chat.<br>• Every state in the T-003 inventory; 360 px.<br>• Bengali stays sample-only until native review | Designer review + QA (e2e with replay) | L |
| **18** | Quality suite | mj-qa-engineer | PRD-3 §14.0; PRD-4 §29; T-001 evals | • Playwright end-to-end, visual regression, axe, Lighthouse budgets, mobile emulation (low-end Android, iOS Safari profile).<br>• The suite runs from `check.sh` | CEO | M |
| **19** | Data admin + stale-data report (DATA-1…6) | mj-tech-lead | Data Model §3; T-008 capture checklist and `hospital_packages.csv` | • Admin editor with sources required; nothing becomes VERIFIED without provenance; stale-data report.<br>• Synthetic data only | Cross-review + QA | L |
| **20** | Accounts, consent C1–C10, staff RBAC, audit (AUTH-*, AUD-1) | mj-tech-lead | Data Model §5; T-010 counsel drafts; PRD-2 Module A | • Versioned consent records; consent check on every sensitive read; append-only audit.<br>• Email goes to a local log transport until the founder sets up an email provider | Cross-review + QA; **counsel text is final only after counsel** | L |
| **21** | Website pages + CMS (WEB-2/3, DISC-1/2; Payload, ADR-010) | mj-frontend-engineer | Landing copy (Sprint-0/06); trust pages (PRD-3 §14.0) | • Pages meet the §3 performance and accessibility budgets.<br>• Claims register respected; no hype words | Designer review + QA | L |

### Phase C: the rest of the MVP, needing the founder's accounts and gates

| WP | Package (PRD-5 §D stories) | Owner | Blocked until |
|---|---|---|---|
| 22 | Journey request, hospital hub, secure reply links (AI-13, OPS-1, HUB-1…3) | mj-tech-lead | Email provider (founder account) for real messages |
| 23 | Review queue, eval set v2, closed-beta mechanics (OPS-2, AI-14, FLAG-1 live) | mj-ai-engineer | T-001 v1 accepted; clinical and native reviews for the safety and parity cases |
| 24 | Quotes, payments, invoices (QUO-1, PAY-1, INV-1, PAY-2) | mj-tech-lead | Payment-gateway account (needs FA-5 + KYC) |
| 25 | Travel desk, bookings, dashboard, safety panel (TRV-*, BOOK-1, DASH-*, SAFE-1) | mj-frontend-engineer + mj-tech-lead | — (build); real use needs the G2 legal items |
| 26 | Care plan, notifications, DPDP tooling (CARE-*, NOTIF-1, DPDP-1) | mj-tech-lead | Email provider; counsel B2 for DPDP wording |
| 27 | Hardening (SEC-1, QA-1, PERF-1, ANA-1, LAUNCH-1) | mj-qa-engineer + mj-tech-lead | Cloud account (deploy), external pen test and accessibility audit booked by the founder |

**Count:** Phase A has 11 packages (2 S, 8 M, 1 L); Phase B has 10 (5 M, 5 L).

## 5. What works with no packages: tested on this machine, 23 Dec 2026

Throwaway probe in `/private/tmp/claude-501/s/959422295605/scratchpad/T-004/depfree/` (not `app/`): a TypeScript port of D1, D9, D19 and D20 run against the real `rule-test-vectors.json`, plus built-in checks. The commands and full output are in the T-004 report (Amendment A1).

| Capability | Result |
|---|---|
| `node --test` finds `*.test.ts` with no glob; type stripping on (`process.features.typescript: strip`) | ✅ 18/18 passed, including all 12 vectors for the four ported rules |
| JSON import attributes for the vectors file | ✅ 68 vectors loaded |
| Erasable syntax (types, interfaces, `as const`, `satisfies`, `import type`) | ✅ |
| `enum`, parameter properties | ❌ `ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX` ("not supported in strip-only mode") |
| Type-checking | ❌ None: `const n: number = "…"` runs. `tsc` isn't installed; `npx --no-install tsc` hits the registry → 403 (sandbox deny) |
| Coverage (`--experimental-test-coverage`) | ✅ line, branch and function report |
| `\p{Nd}`, `Intl` bn-BD and en-IN | ✅ "১২,৩৪,৫৬৭" and "12,34,567" |
| `Temporal` | ❌ undefined |
| Network-free git hooks (throwaway repo in the scratchpad) | ✅ blocked: a missing trailer, a staged `.env`, a dummy `sk-ant-…` string, a failing test. Allowed: a clean commit |
| JSON Schema validation | ❌ No built-in validator. WP-02 builds a closed-list checker (feasible: the schemas use about 23 keywords) |
| Postgres | ❌ Not installed. The Docker CLI is present, but an image pull needs Docker Hub; that is not proposed. Use PGlite from npm after the registry opens |

## 6. Founder prerequisites (agents create no accounts and change no settings)

| # | Prerequisite | Needed by | Why |
|---|---|---|---|
| 1 | CEO decision to run `git init` in `app/` | WP-01 (now) | Starts Phase A |
| 2 | **Allow `registry.npmjs.org` in `/sandbox`** | WP-12. Ideally by the end of Phase A, so type-checking catches errors before the core grows | The handbook says stop and report when blocked; this is that report |
| 3 | Allow the Playwright browser download host (exact host names [VERIFY] at the time) | WP-15 (Storybook axe in a browser), WP-18 | Browsers don't come from npm |
| 4 | **Claude API organisation, terms ticked, Console spend limit US$25, key set outside the repo** (in the founder's environment, never in a file), and **`api.anthropic.com` allowed** in `/sandbox` | WP-13 (live spike) | Runbook §0; `00-founder-setup-checklist.md` §2 |
| 5 | A code-hosting remote, only if you want one | Any time; enables CI | `03-lifting-F-04.md` §3 conditions |
| 6 | Domain and business email (after FA-2) | Before anything outward-facing: the published website, real email (WP-20, WP-22, WP-26) | 00 §3 |
| 7 | Cloud account, AWS India (needs FA-5) | At deploy time (WP-27; preview builds) | 00 §3 |
| 8 | Payment gateway (FA-5 + KYC) | WP-24 | 00 §3 |

## 7. Human-only gates before real patients (listed only)

These don't stop the build. They stop **exposure**: the closed beta (G1) and real travel (G2).

| Gate | Blocks |
|---|---|
| **Founder review and testing** of the code and the planner's behaviour (handbook §4) | Any use with real people (G1) |
| **Counsel sign-off:** privacy notice, C8 planner notice, consent forms, beta and journey T&Cs (T-010 drafts; counsel Part A and B) | G1 (privacy notice, C8); G2 (Part A); final consent text in WP-20 |
| **Clinical safety review** of lexicons, refusal templates and safety eval cases (FA-8, F-10) | G1 (hard gates must include reviewed safety cases); WP-23 |
| **Native Bengali review** of planner output, glossary and UI strings (runbook step 10, M17) | Bengali leaving "eval-only" and sample status (WP-17, WP-23) |
| **Someone answering the 24×7 line, and coordinator review of every beta plan** (PRD-4 §29) | G1 (review queue staffed), G2 (24×7 rota, emergency SOP rehearsed) |
| Verified hospital data (partnerships, T-008) | G1 (≥ 1 verified hospital per hub); G3 (≥ 2) |
| External pen test and accessibility audit | G3 (public launch) |
