# Sprint 7 (AI team): plan: planner UI and internal alpha

> **DRAFT written 25 Dec 2026 (F-41), before the move.** Needs the founder's approval before it starts; mj-ceo re-checks it against the latest results first.

Prepared by mj-ceo from `MASTER-PLAN.md` §6.7.3 (Sprint 7). Task IDs are provisional (`S7-01` …); mj-ceo assigns real T-numbers when the sprint is approved and writes a full brief per task from the outlines in §3.

> **One line.** Put the planner on the website, end to end on synthetic data, and demonstrate the **internal alpha** (release stage 0) on the founder's machine.

## 0. Read first (this plan stands alone)

- `MASTER-PLAN.md` §6.7.1, §6.7.3 (Sprint 7), §7 (WP-17, WP-18), §8.3, §10.2 row 5.
- `ops/DECISIONS.md` F-13, F-36, F-38(4), F-38(6), F-40(3); C-10, C-12, C-18, C-20, C-42 (PC-10 limits).
- `Sprint-1/engineering/05-build-plan.md` WP-17 and WP-18 rows; `Sprint-1/design/planner-ux-notes.md` (T-003 state inventory); `Sprint-6/frontend/` (T-006 specs); `Sprint-2/api/` (current version); `PRD-2-Product-Requirements.md` §10.5 (AC-C1–C4) and §11.13 (AC-D1–D13); `PRD-5-Appendices.md` §D (AI-11, AI-12).
- Sprint 6's results: its report, the WP-15 components and the S6-09 QA review.

## 1. Goal

1. The planner UI (WP-17): intake with the C8 notice, staged progress, options, plan view, confidence chips, "Why this?", notices, lock and regenerate, chat, remove and add (PC-10), every state in the T-003 inventory, at 360 px.
2. Save, share and PDF (AI-11); anonymous sessions and claim (AI-12) as far as possible before accounts exist (WP-20 is Sprint 8).
3. WP-18 complete: end-to-end tests on the replay transport, visual regression, mobile emulation; the G1 acceptance test plan (T-007).
4. The internal alpha demonstrated locally (PRD-4 §23.0 milestone; no hosted preview before the AWS account, F-38(6)).

## 2. Tasks

| ID | Task | Owner | Depends on | Reviews |
|---|---|---|---|---|
| S7-01 | **WP-17 planner UI** (size L: 2–3 runs) | mj-frontend-engineer | WP-15, WP-18 part 1 (Sprint 6); WP-16; contracts; T-006 specs | Design review S7-05; QA S7-07 |
| S7-02 | *AI-11 save, share and PDF; AI-12 anonymous sessions and claim* | mj-frontend-engineer (UI), mj-tech-lead (server) | S7-01's plan view; WP-16 P14 | Cross-review S7-06; QA S7-07 |
| S7-03 | **WP-18 completed:** end-to-end tests on replay, visual regression, mobile emulation | mj-qa-engineer | S7-01 screens | mj-ceo; part of S7-07 |
| S7-04 | *T-007 G1 acceptance test plan* | mj-qa-engineer | MASTER-PLAN §8.3; PRD-4 §29 | mj-ceo |
| S7-05 | Design review of WP-17 and S7-02 screens | mj-product-designer | S7-01, S7-02 | — |
| S7-06 | Cross-review of S7-02's server part | mj-ai-engineer | S7-02 | — |
| S7-07 | QA gate: WP-17, AI-11, AI-12 and WP-18 (end-to-end on replay) | mj-qa-engineer | S7-05, S7-06, fix passes | — |
| S7-08 | *Internal alpha demonstration:* a local run script and a demo checklist for the founder | mj-ceo | S7-07 passed | Founder looks |

## 3. Task outlines

**S7-01 WP-17 planner UI**
- *Goal:* a patient can go from intake to a full plan and refine it, on synthetic data and the replay transport.
- *Inputs:* T-003 state inventory (`Sprint-1/design/planner-ux-notes.md`); T-006 specs; notice and message catalogue (C-10); `Sprint-2/api/` events and views; design exports; PC-10 limits (C-42, F-40(3)).
- *Deliverables:* `src/app/` planner routes and `src/ui/` components with stories for every state; streaming progress from SSE; chat; lock, regenerate, remove and add.
- *Acceptance:* every T-003 state rendered at 360 px with axe clean; numbers only from code (G-11; AC-D6); the refusal-and-route message for a clinical question changes nothing (AC-D3); editing one item, then regenerating another, keeps the first (AC-D4); the kill-switch notice shows when FLAG-1 is on (AC-D11's UI side); status words with icon or word plus colour; Bengali stays sample-only and marked (no Bengali shown as reviewed).
- *Owner / reviews:* mj-frontend-engineer; design review S7-05, then QA S7-07.
- *Rules:* copy only from the catalogue (C-10); no margin figure (C-12); no reply-time promise or hotline unless configured (C-13, F-15); synthetic data; replay transport only.

**S7-02 AI-11 and AI-12**
- *Goal:* a plan can be saved, shared and printed; an anonymous plan survives and can be claimed (P14 is a stand-in until WP-20's accounts).
- *Inputs:* PRD-5 §D AI-11, AI-12; API P2–P4, P14, P15 and §2.4; AC-C3 (state restores on another device); AC-D12 and AC-A5 (claim without loss; final with WP-20).
- *Deliverables:* share link and PDF with the same items, dates and totals as the screen; anonymous session handling and claim flow; tests.
- *Acceptance:* PDF and share view match the plan view; nothing personal in a share link; expiry per `planner.anon.session_days`; the claim keeps the plan unchanged.
- *Owner / reviews:* mj-frontend-engineer and mj-tech-lead; cross-review S7-06, then QA.
- *Rules:* any PDF package must be named in §6.7.4 or chosen by mj-tech-lead under F-38(5) with a short ADR; otherwise use the browser's print.

**S7-03 WP-18 completed**
- *Goal:* the browser suite proves the planner works end to end on every push.
- *Inputs:* build plan WP-18 row; PRD-3 §14.0; the eval scenarios with recorded outputs.
- *Deliverables:* end-to-end tests on the replay transport for the main paths and error states; visual regression; mobile emulation (low-end Android, iOS Safari profile); all in `check.sh` and CI.
- *Acceptance:* planted UI regressions turn the gate red; CI time reported.
- *Owner / reviews:* mj-qa-engineer; mj-ceo.

**S7-04 T-007 G1 acceptance test plan**
- *Goal:* the test plan Sprint 12 runs to prove every G1 condition.
- *Inputs:* MASTER-PLAN §8.2, §8.3; PRD-4 §29; PRD-2 §11.11 (release stages); the eval set.
- *Deliverables:* `Sprint-7/qa/G1-acceptance-plan.md`: each G1 item, the evidence needed, who gives it (agent, founder, counsel, reviewer), and the test steps.
- *Acceptance:* every §8.3 bullet mapped; human-only gates marked as such (§8.6).
- *Owner / reviews:* mj-qa-engineer; mj-ceo.

**S7-05 Design review:** mj-product-designer checks WP-17 and S7-02 screens against the design note, Design System v1 and PRD-3 §14.0 in Storybook and in the running app.

**S7-06 Cross-review of S7-02:** mj-ai-engineer checks the session and claim server code against API §2.4 and the planner's session rules.

**S7-07 QA gate:** mj-qa-engineer runs the end-to-end suite on replay, the 208 scenarios through the UI where a screen exists, accessibility and 360 px checks, and planted breaches (a raw number in model text reaching the screen; a status shown by colour only; a lost lock after regenerate; a share link with personal data).

**S7-08 Internal alpha:** mj-ceo writes how to run the alpha locally (synthetic data, replay transport by default) and a short checklist for the founder's look.

## 4. Order and what runs in parallel

| Wave | Runs | Gate |
|---|---|---|
| A | S7-01 first run ∥ S7-04 | — |
| B | S7-01 second run ∥ S7-02 ∥ S7-03 | S7-05; S7-06 |
| C | Fix passes, S7-07, merges; then S7-08 | The founder looks at the alpha |

## 5. Founder actions

**Before it starts:** approve Sprint 7. **After it:** look at the internal alpha; decide whether the PC-10 limits change after this first user testing (F-40(3); MASTER-PLAN §10.2 row 5).

**During the sprint (MASTER-PLAN §6.7.5, February):** you are travelling 27 Jan – 19 Feb (Kolkata to Sat 6 Feb; Mumbai Tue 9 – Fri 19 Feb), so approvals may be slower; counsel Part A answers; **review of the July G1 target after the visits** (F-37(3); §10.3 row 15, late Feb); **incorporation done by end Feb** (F-37(6)); trademark clearance opinion (A7), then filing (FA-28).

## 6. Exit criteria

**Common (§6.7.1):** `check.sh` green locally and in CI; `tsc` 0 errors; ESLint and Prettier clean; `npm audit` no high or critical; `npm audit signatures`; licence report clean; tests with the code; eval hard gates 0; QA PASS or PASS WITH MINORS.

**Sprint-specific (§6.7.3):** end-to-end tests on replay pass; every state at 360 px; axe and Lighthouse budgets met; QA PASS; **internal alpha demonstrated** (locally). PRD criteria the UI touches: AC-D3, AC-D4, AC-D6, AC-C1, AC-C3 (AC-D12 and AC-A5 complete with WP-20 in Sprint 8).

## 7. Gates touched (MASTER-PLAN §8)

- Milestone: **internal alpha** (PRD-4 §23.0).
- §8.3 G1: none closed; T-007 defines how each will be proven.

## 8. Risks and cut order

| Risk | What we do |
|---|---|
| WP-17 is the largest UI package | Split into runs; one builder at a time on the branch |
| Streaming UI flakiness in end-to-end tests | Replay transport and fixed timings; flaky tests are findings with logs kept |
| Founder's slower approvals in February | Batch decisions; the build continues within the approved scope |
| PC-10 limits frustrate testers | Recorded for the founder's decision after the alpha (F-40(3)) |

**Never cut:** accessibility, the planner hard gates. **Cut order [R]:** (1) visual regression to Sprint 8; (2) PDF in AI-11 (share and save stay).

## 9. Budget [E]

- **AI agents ≈ US$120–200** (§6.7.3), re-based on Sprint 5's measurement.
- **Claude API:** none planned (replay transport). A live run of the alpha needs a founder-approved amount (to be decided).

## 10. Rules for every run (founder's setup)

- **Process (F-36(2)):** branch and push → GitHub Actions runs `app/scripts/check.sh` → cross-review → QA on a commit SHA → at most one fix pass → mj-ceo merges after QA.
- **Git:** `git -c core.hooksPath=app/scripts/hooks …` while F-22 stands, the trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, `git push origin <branch>`; never `--no-verify`, force-push or push `main`.
- **Packages (F-36(1)):** only those named in MASTER-PLAN §6.7.4, or chosen by mj-tech-lead under F-38(5) with a short ADR; recorded first; `--ignore-scripts`; lockfile; `npm audit`; `npm audit signatures`; licence report (no GPL, AGPL or LGPL).
- **Secrets** only in the founder's environment; `app/env.example` names only (F-21). **Data:** synthetic only.
- **Deploys:** none (no AWS account yet, F-38(6)); the alpha runs locally.
- **Outward steps:** drafts only; no hiring talk (F-11). If a command, permission or network request is refused, stop and report.

## 11. Re-check before starting

1. Sprint 6's results: WP-15 components and the API mount accepted; the contracts version in use; the model the founder chose.
2. The G1 target review after the February visits may move dates (F-37(3)); Sprint 7 itself is build-paced.
3. Whether AI-12's claim waits fully for WP-20 or ships as the P14 stand-in.
4. T-050's measured pace and cost: is US$120–200 realistic for WP-17's size?
5. Dates: 1–26 Feb 2027 are earliest dates [E].
