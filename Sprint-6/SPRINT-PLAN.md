# Sprint 6 (AI team): plan: web foundation, model decision applied, journey-screen designs

> **DRAFT written 25 Dec 2026 (F-41), before the move.** Needs the founder's approval before it starts; mj-ceo re-checks it against the latest results first.

Prepared by mj-ceo from `MASTER-PLAN.md` §6.7.3 (Sprint 6). Task IDs are provisional (`S6-01` …); mj-ceo assigns real T-numbers when the sprint is approved and writes a full brief per task from the outlines in §3.

> **One line.** Build the web foundation the planner UI and the website stand on, apply the founder's model decision from the spike, and design the journey screens in code.

## 0. Read first (this plan stands alone)

- `MASTER-PLAN.md` §6.7.1, §6.7.3 (Sprint 6), §6.7.4, §7 (WP-15, WP-18), §8, §10.2 row 3, §10.3 rows 1 and 8.
- `ops/DECISIONS.md` F-18, F-29, F-36, F-38(4), F-38(8); C-10, C-34.
- `Sprint-1/engineering/05-build-plan.md` §2 (website packages), §3 (quality gates), WP-15 and WP-18 rows; `Sprint-0/02-Design-System-v1.md`; `PRD-3-UX-Tech-Data-Partners-Legal.md` §14.0; `Sprint-1/design/planner-ux-notes.md`.
- Sprint 5's results: `ops/reports/SPRINT-5-REPORT.md` (when written), `Sprint-5/spike/spike-results.md`, `ops/reports/T-050.md` (cost and pace).

## 1. Goal

1. A Next.js shell on Design System v1 tokens, with base components in every state, Storybook, axe clean and the WP-16 handlers mounted as Next.js routes (C-34).
2. Playwright, axe and Lighthouse checks wired into `check.sh` and CI.
3. The founder's ADR-004 decision applied, with the next compose prompt version that names the missing-information allow-list (planner README Q21).
4. Journey screens (request, quote, dashboard, care plan) designed in code in Storybook (F-38(4)); partner updates from the January replies.

## 2. Tasks

| ID | Task | Owner | Depends on | Reviews |
|---|---|---|---|---|
| S6-01 | **WP-15 web foundation** (size L: split into 2–3 runs) | mj-frontend-engineer | Sprint 5 (WP-12) | Design review S6-07; QA S6-09 |
| S6-02 | *T-006 frontend specs* for WP-17 and WP-21 | mj-frontend-engineer | The design note; S6-01's component list | mj-ceo; spot-checked in S6-09 |
| S6-03 | **WP-18 quality suite, part 1:** Playwright, axe, Lighthouse CI in `check.sh` and CI | mj-qa-engineer | S6-01's shell | mj-ceo (build plan WP-18 gate) |
| S6-04 | *T-015 journey screens*, code-first in Storybook | mj-product-designer | S6-01's Storybook and tokens | QA copy review in S6-09 |
| S6-05 | *Model follow-up:* apply ADR-004; next contracts version with the compose prompt naming the allow-list (Q21) and the spike's adopted decisions | mj-ai-engineer | The founder's ADR-004 decision; Sprint 5 spike results | Cross-review S6-08; QA S6-09 |
| S6-06 | *T-018 partner long-list and `hospitals.csv` updates* (existing brief `ops/briefs/T-018.md`), if not done in Sprint 5 | mj-partnerships-lead | Real replies to FA-6 and FA-17 | mj-ceo source spot-checks |
| S6-07 | Design review of WP-15 | mj-product-designer | S6-01 | — |
| S6-08 | Cross-review of S6-05 | mj-tech-lead | S6-05 | — |
| S6-09 | QA gate: WP-15, WP-18 part 1, the contracts adoption, T-015 copy | mj-qa-engineer | S6-07, S6-08, fix passes | — |

## 3. Task outlines (mj-ceo turns each into a full brief)

**S6-01 WP-15 web foundation**
- *Goal:* the shared web base: a Next.js shell, Design System v1 tokens in Tailwind, base components with every state, Storybook, English and Bengali message catalogues, self-hosted fonts; the WP-16 handlers mounted as Next.js routes.
- *Inputs:* `Sprint-0/02-Design-System-v1.md` §9 tokens; ADR-009; PRD-3 §14.0; build plan WP-15 row and §2; C-34 (framework-neutral handlers, Next.js mount with WP-15); `app/docs/planner-api.md`; `design/exports/` for reference.
- *Deliverables:* `src/app/` shell; `src/ui/` components with stories; Tailwind config from tokens; `src/i18n/` catalogues (Bengali entries marked UNREVIEWED); the API routes as a thin mount; ADRs for any choice the files don't settle.
- *Acceptance:* axe clean on every Storybook state; keyboard use and visible focus; status never by colour alone (AC-F3's rule); Lighthouse budgets on the shell (LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1, performance ≥ 90, accessibility ≥ 95, marketing JS ≤ 170 KB; build plan §3); the whole API test suite passes through the Next.js mount; `src/core` stays free of framework imports (ADR-011).
- *Owner / reviews:* mj-frontend-engineer; design review S6-07, then QA S6-09.
- *Rules:* packages only from §6.7.4's Sprints 6–8 list, each recorded first; **watch `sharp`** (LGPL-3.0 libvips): if Next.js pulls it in, configure images so it isn't used or record it for the founder; `axe-core` is MPL-2.0 (note it); Playwright's browsers are a separate explicit step.

**S6-02 T-006 frontend specs**
- *Goal:* component and page specs that WP-17 (planner UI) and WP-21 (website) build from (deferred since Sprint 1).
- *Inputs:* `Sprint-1/design/planner-ux-notes.md` (the T-003 state inventory); `Sprint-0/06-Landing-Page-Copy.md`; PRD-3 §14.0; notice catalogue (C-10); S6-01's components.
- *Deliverables:* `Sprint-6/frontend/` specs: per screen, its states, data from the API (P1–P17 fields), copy keys, accessibility notes, 360 px layout.
- *Acceptance:* every T-003 state mapped to a component and a catalogue key; no copy outside the catalogue (C-10); no margin figure (C-12).
- *Owner / reviews:* mj-frontend-engineer; mj-ceo, then a QA spot-check in S6-09.
- *Rules:* plain language (grade ≤ 8), no hype words, WCAG 2.2 AA.

**S6-03 WP-18 quality suite, part 1**
- *Goal:* the browser checks run on every push: Playwright, axe and Lighthouse CI.
- *Inputs:* build plan §3 and WP-18 row; PRD-3 §14.0; PRD-4 §29; S6-01's shell and stories.
- *Deliverables:* `tests/e2e/` set-up; axe over every Storybook state; Lighthouse CI budgets; steps added to `check.sh` (or a browser stage it calls) and to the CI workflow.
- *Acceptance:* a planted contrast failure, a missing label and a budget breach each turn the gate red; CI time reported.
- *Owner / reviews:* mj-qa-engineer; mj-ceo reviews.
- *Rules:* `@playwright/test`, `@axe-core/playwright`/`axe-core`, `@lhci/cli` only (§6.7.4); browser downloads as a separate explicit step; no secrets in CI.

**S6-04 T-015 journey screens (code-first)**
- *Goal:* designs for the request-journey, full-journey quote, dashboard and care-plan screens that WP-22 to WP-26 build.
- *Inputs:* PRD-5 screens list; PRD-2 Modules (quotes, dashboard, care); `Sprint-1/design/planner-ux-notes.md`; S6-01's components and tokens; F-38(4).
- *Deliverables:* Storybook stories for each screen and state, on the design system; a design note in `Sprint-6/design/`.
- *Acceptance:* every state listed (empty, loading, error, each status word); status words Estimated / Requested / Quoted / Confirmed shown with icon or word plus colour; emergency panel reachable in ≤ 2 taps (AC-G2's rule); no margin figure (C-12); copy from the catalogue or marked as new keys.
- *Owner / reviews:* mj-product-designer; QA copy review in S6-09.
- *Rules:* code-first; Figma for the founder's review only (F-38(4)); synthetic examples only.

**S6-05 Model follow-up**
- *Goal:* the planner runs on the model the founder chose, with the spike's adopted decisions in the next contracts version.
- *Inputs:* the founder's ADR-004 decision; `Sprint-5/spike/spike-results.md` (effort per route, validator keyword list, cache layout, `fallbacks`, Q20, Q21 retries); `Sprint-1/planner/README.md` Q12, Q20, Q21; `app/docs/configuration.md` (`PLANNER_MODEL`).
- *Deliverables:* the next contracts version in `Sprint-1/planner/` (v1.6, per the Sprint 4 handover): compose prompt naming the missing-information allow-list in block A (Q21); PC-8's chat history per Q20's answer; any schema or prompt change the spike justified; frozen with the copy tool and adopted in `app/`; ADR-004 updated as the founder decided.
- *Acceptance:* eval hard gates 0 offline on the new version; changed recordings regenerated or listed; `check.sh` green.
- *Owner / reviews:* mj-ai-engineer; cross-review S6-08 (mj-tech-lead), then QA S6-09.
- *Rules:* model IDs only as the founder decided; **any live re-check needs a founder-approved API amount (to be decided)**.

**S6-06 T-018 partner updates:** as `ops/briefs/T-018.md` (start condition: real replies exist; never invented; no personal data beyond published business roles; drafts only). mj-ceo spot-checks sources.

**S6-07 Design review of WP-15:** mj-product-designer checks tokens, components and states against Design System v1 and PRD-3 §14.0, in Storybook; findings to `ops/reviews/`.

**S6-08 Cross-review of S6-05:** mj-tech-lead checks the new contracts version against the API contract and the adapter: placeholders, schemas, the manifest and frozen copy, the request-body allow-list (F-13).

**S6-09 QA gate:** mj-qa-engineer checks WP-15 (axe, keyboard, focus, colour-only status, the API mount), WP-18 part 1 (planted failures), the contracts adoption (eval hard gates, the 208-scenario sweep) and T-015's copy (plain language, catalogue keys, no hype words); planted breaches on copies; per-area verdicts.

## 4. Order and what runs in parallel

| Wave | Runs | Gate |
|---|---|---|
| A | S6-01 first run (shell, tokens, Storybook) ∥ S6-05 (once ADR-004 is decided) ∥ S6-06 (if replies exist) | — |
| B | S6-01 second run (components, catalogues, API mount) ∥ S6-03 ∥ S6-04 ∥ S6-02 | S6-07; S6-08 |
| C | Fix passes, then S6-09; mj-ceo merges each branch after its area passes | — |

## 5. Founder actions

**Before it starts:** approve Sprint 6; **decide ADR-004** (the model) from the spike (F-18; MASTER-PLAN §10.2 row 3); confirm or change the interim production AI cap of ₹20,000 a month from the spike's cost per plan (F-38(8)); decide whether S6-05 may run a live re-check of the new prompt version and with what API amount (to be decided). If your Claude Code sandbox needs it, allow Playwright's browser download host (`START-HERE-NEW-SETUP.md` A4; checklist A3).

**During the sprint (MASTER-PLAN §6.7.5, January):** FA-17 IATA-agent emails 12–21 Jan; replies from mid-January (T-018); counsel engaged in the week of 11 Jan (FA-3) and incorporation started (FA-5, by end Feb); Republic Day 26 Jan (slow replies); travel on Tue 26 Jan, Kolkata visit from Wed 27 Jan (approvals may be slower).

## 6. Exit criteria

**Common (MASTER-PLAN §6.7.1):** `check.sh` green locally and in CI; `tsc` strict 0 errors; ESLint and Prettier clean; `npm audit` no high or critical; `npm audit signatures` passing; licence report with no GPL, AGPL or LGPL; tests with the code; eval hard gates 0; QA PASS or PASS WITH MINORS.

**Sprint-specific (§6.7.3):** axe clean on every Storybook state; Lighthouse budgets met on the shell; the API suite passes through the Next.js mount; the next contracts version adopted with eval hard gates 0; T-015 screens in Storybook with every state; T-018 facts each traced to a reply or a public source; QA PASS.

## 7. Gates touched (MASTER-PLAN §8)

- §8.3 G1: none closed. WP-15 lays the WCAG 2.2 AA and Bengali-catalogue foundation; Bengali stays sample-only until the native review (F-37(8)).
- §8.5 G3 website bar: foundation only; the audit comes in Sprint 14.

## 8. Risks and cut order

| Risk | What we do |
|---|---|
| `sharp` (LGPL) or another copyleft package arrives with Next.js | The licence report fails; configure images or record it for the founder (build plan §2) |
| Storybook's large dependency tree; `npm audit` findings | Review at install (build plan §2); no high or critical findings allowed |
| ADR-004 decided late | S6-05 waits; the other tasks run on the replay transport |
| SSE streaming through the Next.js mount behaves differently [VERIFY] | The API suite must pass through the mount; differences are findings |
| Founder travelling from 26 Jan | Batch decisions before 26 Jan |

**Never cut:** accessibility checks, the planner hard gates, security. **Cut order [R]:** (1) T-018 to Sprint 7 if no replies; (2) T-006's WP-21 page specs to Sprint 7 (WP-21 is Sprint 8); (3) T-015's care-plan screen to Sprint 7 (WP-26 is Sprint 11).

## 9. Budget [E]

- **AI agents ≈ US$100–180** (MASTER-PLAN §6.7.3), to be re-based on Sprint 5's measurement (T-050).
- **Claude API:** none planned; any live re-check in S6-05 only with a founder-approved amount (to be decided).

## 10. Rules for every run (founder's setup)

- **Process (F-36(2)):** branch and push → GitHub Actions runs `app/scripts/check.sh` → cross-review → QA on a commit SHA → at most one fix pass → mj-ceo merges after QA.
- **Git:** `git -c core.hooksPath=app/scripts/hooks …` while F-22 stands, the trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, `git push origin <branch>`; never `--no-verify`, force-push or push `main`.
- **Packages (F-36(1)):** only those named in MASTER-PLAN §6.7.4, or chosen by mj-tech-lead under F-38(5) with a short ADR the founder can veto; each recorded in `app/docs/dependencies.md` first; `--ignore-scripts`; lockfile; `npm audit`; `npm audit signatures`; built-in licence report (no GPL, AGPL or LGPL).
- **Secrets** only in the founder's environment; `app/env.example` holds names only (F-21). **Data:** synthetic only.
- **Deploys (F-36(3)):** none this sprint (no AWS account yet, F-38(6)).
- **Outward steps:** drafts only; no accounts or spending; no hiring talk (F-11). If a command, permission or network request is refused, stop and report.

## 11. Re-check before starting

1. **Spike results:** the founder's ADR-004 decision; Q20 (assistant-first history) and Q21 (allow-list retries); M14 cost per plan and the cap decision. If the spike failed a hard gate, S6-05 grows and may need its own fix sprint.
2. **Sprint 5 close:** WP-12, WP-14 and the gate merged; T-050's re-based band and pace; actual Sprint 5 spend.
3. **F-22:** kept or changed after CI (F-40(2)); update the git rule in the briefs.
4. **Packages:** the website batch's current versions, licences and audit; whether `next` pulls in `sharp`.
5. **CI time:** adding browsers and Lighthouse may slow every push; decide whether the browser stage runs on every push or only on pull requests (F-36(2) asks for `check.sh` on every push).
6. **Replies:** whether January replies exist (T-018).
7. **Dates:** 18–29 Jan 2027 are earliest dates [E].
