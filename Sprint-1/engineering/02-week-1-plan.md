> **Deferred: plan for when the founder decides to hire** (F-07 describes the eventual team; F-11 pauses hiring). The agent team's plan is `05-build-plan.md`. No further work on this file.
>
> **Correction (Amendment A1):** T-002's `Sprint-1/planner/spike-runbook.md` now exists. AI-0 follows its **steps 1–14 and measurement table M1–M18**, not "Engine Spec §14 steps 1–5". Its spend cap is **US$25**. Its step 2 (the offline E01 check) is done in the agent build as WP-08.

# 02 · Weeks 1–2 (sprint S0) for the lean team

**For:** the full-stack engineer / tech lead (FS), the AI engineer (AI) and the designer, with the founder as product owner. *T-004, 23 Dec 2026.*

**Team** (F-07): FS 1.0 · AI 1.0 · designer 0.5 (about 5 days in these two weeks [E]) · no frontend engineer, no QA.

**Dates.** Day 1 is the day engineers start. F-11 sets no date yet. For illustration only: **Day 1 = Mon 15 Feb 2027**, Day 10 = Fri 26 Feb.

**Capacity** (PRD-5 §D: 1 pt ≈ half a day; 20 pts per engineer per sprint):
- each engineer commits **18 pts**;
- the other 2 pts each cover Day-1 onboarding and the F-04 day-one repository steps;
- S0 commits **36 of 40 pts**. DES-2 is split: 2 pts in S0, the remaining 6 at the start of S1 (see `04-capacity-plan.md`).

## Hard prerequisites (Day 1 can't start without these)
- **F-04 lifted** and recorded by the founder (`03-lifting-F-04.md` §1). Without it, nobody can commit code.
- Accounts ready (`00-founder-setup-checklist.md` §2):
  - rows 1–3 and 5 before Day 1;
  - row 6 (AWS) by Day 3;
  - row 7 (Claude API) by Day 1, with the §3 terms check done;
  - row 8 (Sentry) by Day 4;
  - row 9 (Figma) by the designer's first day.
- `01-security-baseline.md` accepted by each person on Day 1.

## Day by day

| Day | FS (tech lead) | AI engineer | Designer (0.5) | Founder |
|---|---|---|---|---|
| 1 | Orientation (2 h): handbook §3 rules, baseline sign-off, access check. **F-04 day-one repository steps** (03 §2). Start SET-1 | Orientation. Read Engine Spec §11 and §14, the T-002 spike runbook and the schemas. Start AI-0: the wrapper skeleton and loading the synthetic fixtures | Orientation. Figma file set up; variables from Design System v1 §9 tokens | Runs orientation; grants access; records the F-04 lift |
| 2 | SET-1: CI on every PR (install, lint, typecheck, unit tests, build); Dependabot; secret scanning check | AI-0: the compose call on 5 eval scenarios at `medium` effort | — | Confirms the native Bengali reviewer for Day 5 (FA-8) |
| 3 | SET-2: cloud account structure, SSO roles, `dev` and `staging` in `ap-south-1` | AI-0: the same runs at `high` effort; cache-read check on the second call; latency and cost logged | Base component specs (Button, Input, Select, Checkbox/Radio) | — |
| 4 | SET-2: managed Postgres (backups on), secret manager, encryption keys, Sentry with PII scrubbing | AI-0: list which schema keywords structured outputs enforces and which move to the validator; refusal and fallback path | — | — |
| 5 | SET-2: structured logs (no personal data), uptime check, budget alarms, audit logging | AI-0: Bengali output on 2 scenarios goes to the native reviewer; eval-harness skeleton with deterministic graders | Specs: StatusChip, ConfidenceChip, Card, Notice | Reviews the spike's interim numbers (30 min) |
| 6 | SET-2 done. Review the AI-0 PR | AI-0 write-up drafted. Start SET-3: enums and reference tables | — | — |
| 7 | SET-1: preview deploy per PR to India-region staging (synthetic data only), torn down on close | SET-3: partners, hospitals, protocols, rate cards, package prices (with the T-002 package-range table), FX | Map the T-003 planner artboards from the canvas to Figma frames (needed by S4–S5) | — |
| 8 | SET-1 done: hello-world deployed from `main` to staging. Review SET-3 | SET-3: users, consents, plan sessions, itineraries; the §8 checks | — | — |
| 9 | DES-2 (S0 slice): Storybook in CI, token pipeline from the tokens JSON, Button with all its states, axe checks | SET-3: journeys, operations, audit, traces; migrate up/down in CI; synthetic seed | Review the Button in Storybook | — |
| 10 | Sprint review and demo; review SET-3; S1 planning | Buffer for spike re-runs. Present the spike decisions | Brand direction review (logo only after FA-2) | **S0 review:** accept the stories against the definitions of done below |

**S0 demo:**
- CI deploys a hello-world to India-region staging, with monitoring;
- data model v1 migrated on staging with synthetic seed data;
- the spike's measurement table and the decisions it feeds;
- Storybook with tokens and the first component.

## The five S0 stories

| Story (pts) | Owner · days | Depends on | Definition of done |
|---|---|---|---|
| **SET-1** Repo, CI, preview deploys (8) | FS · D1–2, D7–8 | F-04 lifted (03 §1); GitHub org + Secret Protection (00 row 5); cloud for previews (00 row 6) | • Repo created with every 03 §2 step; `main` protected and verified (a direct push is rejected; an unreviewed or red PR can't merge).<br>• CI on every PR: frozen-lockfile install, lint, typecheck, unit tests, build. Third-party actions pinned to a commit SHA; the token is read-only by default.<br>• Cloud deploys use OIDC federation: no static cloud keys in GitHub.<br>• Secret scanning and push protection on. Dependabot alerts and weekly grouped updates on. Dependency audit and licence check in CI (03 §2).<br>• Preview deploy per PR to India-region staging, synthetic data only, removed when the PR closes. Hello-world served from `main`.<br>• README explains local setup without any secret. |
| **SET-2** India-region infra, secrets, monitoring (8) | FS · D3–6 | AWS account (00 row 6; needs FA-5); Sentry (row 8); password manager (row 3) | • `dev` and `staging` in `ap-south-1`, reproducible from scripts kept in the repo. `prod` comes before G1.<br>• Humans use SSO roles only, with MFA; no long-lived personal keys; root locked away.<br>• Secrets only in the secret manager, with a rotation note per secret.<br>• Encryption at rest with managed keys on the database and storage. Managed Postgres with automated backups (RPO ≤ 24 h, PRD-3 §15.6).<br>• Sentry wired with PII scrubbing; no request bodies or health data in events. Structured logs without personal data. Uptime check on staging.<br>• Cloud audit logging on. Budget alarms at 50/80/100%.<br>• An access list (who has what) written in the repo docs. |
| **SET-3** Data model v1 + migrations (8) | AI (FS reviews) · D6–9 | SET-1 CI; SET-2 staging database; Data Model v1; T-002's proposed data-model changes (`Sprint-1/planner/README.md`) | • Migrations in the Data Model v1 §8 order for every v1 table and enum, plus the T-002 hospital package-range table.<br>• Money as `bigint` minor units + `currency` (ADR-007); provenance columns on every verified-data row.<br>• §8 checks in place (AC-G4, AC-K1, AC-L2). Append-only tables (§1) can't be updated or deleted by the app role.<br>• Field-level encryption helper for SH and SP columns, stubbed and tested.<br>• Up and down migrations pass on a fresh database in CI. The synthetic seed (Sprint-0 templates, T-002 fixtures) loads.<br>• Every deviation from Data Model v1 listed in the PR. |
| **AI-0** Claude API wrapper, structured-output spike, eval-harness skeleton (8) | AI · D1–6, write-up D10 | Claude API org with a `dev` workspace, prepaid cap and terms ticked (00 row 7, §3); **T-002 spike runbook** `Sprint-1/planner/spike-runbook.md` and schemas. If T-002 isn't accepted, use Engine Spec §14 directly. Native Bengali reviewer (FA-8) | • A provider-agnostic wrapper with one call path: model `claude-opus-5-5`, effort per route, streaming, timeouts, `stop_reason: "refusal"` handling with server-side fallback, then the coordinator fallback (Engine Spec §11).<br>• Engine Spec §14 steps 1–5 done following the runbook.<br>• The measurement table is filled in: schema pass rate, first-token and total latency, tokens, cost per plan at `medium` and `high`, cache-read tokens on the second call. Each figure is marked pass or fail against the targets (first progress ≤ 2 s, full plan P95 ≤ 40 s, ≤ ₹25 per plan), with the decision it feeds.<br>• Schema keywords split into those enforced by structured outputs and those moved to the validator.<br>• Bengali output on 2 scenarios reviewed by a native speaker, or marked "pending FA-8".<br>• An eval-harness skeleton runs ≥ 5 v0 scenarios in CI with deterministic graders (schema, ID whitelist, no digits in text).<br>• Synthetic fixtures only; no key in the repo; spend within the cap.<br>• Write-up in the repo docs, with any proposed changes to effort, schema and budgets before S3. |
| **DES-2** Storybook + base components (8) | FS · S0 D9 (2 pts); S1 D1–3 (6 pts) | Figma library and component specs (designer); Design System v1 §9 tokens; SET-1 CI | **S0 slice:** Storybook builds in CI and is published with the PR preview; tokens are generated from the tokens JSON (no hard-coded colours); Button with every state; axe checks pass.<br>**Whole story (S1 Day 3):**<br>• Button, Link, Input, Select, Checkbox/Radio, StatusChip, ConfidenceChip, Card and Notice, built on headless primitives (Radix).<br>• Every state: default, hover, focus, disabled, loading, error.<br>• Keyboard and visible focus. Status shown by icon or word plus colour, never colour alone.<br>• axe checks clean in CI; the designer signs off each component. |

## Risks in these two weeks

| Risk | Effect | What to do |
|---|---|---|
| F-04 not lifted on Day 1 | No code at all | Treat it as a hard gate. Move Day 1 rather than start without it |
| FA-5 not done | No AWS business account (00 row 6) | Incorporate first. A counsel-approved interim doesn't fix AWS's identity check |
| T-002 runbook not yet accepted | AI-0 has no step list | Use Engine Spec §14. The steps are the same |
| No Bengali reviewer (FA-8) | AI-0 step 4 stays open | Mark it pending. It must close before AI-10 (S6–S7) |
| Designer at 0.5 | DES-2 has no specs to build from | The specs are scheduled on Days 3, 5 and 9. DES-2 finishes in S1 either way |
