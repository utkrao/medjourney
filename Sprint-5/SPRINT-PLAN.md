# Sprint 5 (AI team): plan: the new home, toolchain, database and live AI spike

> **DRAFT written 25 Dec 2026 (F-41), before the move.** Approved (F-40); mj-ceo re-checks this draft in the new setup before starting; no second founder approval within F-40's scope and budget.

Prepared by mj-ceo from `MASTER-PLAN.md` §6.7.3 (Sprint 5) with the Sprint 4 changes (C-50; `ops/reports/SPRINT-4-REPORT.md`, "What Sprint 4 changes in MASTER-PLAN's Sprint 5"). Briefs: `ops/briefs/T-048.md` to `ops/briefs/T-060.md`. Reports: `ops/reports/`. Reviews: `ops/reviews/`. Decisions: C-51 onward.

> **One line.** Make the founder's own setup work (commit hooks, GitHub Actions), turn on type-checking and a real Postgres store, build the run-budget and abort gate, then run the live AI spike (at most US$25) so the founder can settle the planner model.

## 0. Read first (this plan stands alone)

- `MASTER-PLAN.md`: "Where we are now", §4.5 (codebase rules), §4.7 (which rules stay), §6.7.1 (ground rules), §6.7.3 (Sprint 5), §8.1 (hard gates before the first live call), §13 (the move).
- `ops/DECISIONS.md`: F-18, F-21, F-22, F-27, F-36, F-37, F-38, F-40, F-41; C-05, C-25, C-30, C-39, C-40, C-43, C-50.
- `ops/reports/SPRINT-4-HANDOVER.md` §3–§4; `Sprint-1/engineering/05-build-plan.md` §2, §3 and the WP-12, WP-13, WP-14 rows; `Sprint-1/planner/spike-runbook.md`.

## 1. Goal

By the end of Sprint 5:
1. agents commit, push branches and get a green GitHub Actions run in the whole-folder repository, with F-22's per-command hooks flag (`-c core.hooksPath=app/scripts/hooks`);
2. the code type-checks (`tsc` strict, 0 errors), lints and formats cleanly, and the dependency checks run (licence report, `npm audit`, `npm audit signatures`);
3. the 49-table schema runs on PGlite, and a Postgres `PlanStore` passes the same API tests as the in-memory store;
4. every hard gate in MASTER-PLAN §8.1 is closed, then the live spike fills the runbook's measurement table within US$25, so the founder can decide ADR-004 (the model) and review the production AI spend cap.

## 2. Tasks

Real task IDs from T-048 (T-047 was the last one used). Owner roles as in §6.7.3.

| ID | Task | Owner | Depends on | Reviews |
|---|---|---|---|---|
| **T-048** | **Set-up check part 1 (first task):** commit hooks, `check.sh` and the repository-policy tests work in the whole-folder repo (and still when `app/` is cloned alone); worktree location; secret scan covers staged files outside `app/` | mj-tech-lead | A clone of `utkrao/medjourney`; `check.sh` green in it | QA T-055 |
| **T-049** | **Set-up check part 2a:** GitHub Actions workflow running `app/scripts/check.sh` on every push and pull request; old-environment rules (MASTER-PLAN §4.7 (b)) removed from the `app/` docs | mj-tech-lead | T-048 (may run in the same session) | QA T-055 |
| **T-050** | **Set-up check part 2b:** old-environment rules removed from `ops/AGENT-HANDBOOK.md` and `.claude/agents/*.md`; the new setup's agent cost and pace measured over the first week | mj-ceo | T-048 (final git commands) | QA T-055 (documents); the founder reads the cost note |
| **T-051** | **WP-12 toolchain:** F-27 batch 1 (without `license-checker-rseidelsohn`); built-in licence report; `tsc` strict 0 errors over everything built so far (one type-fix pass expected); ESLint; Prettier; ajv agrees with the WP-02 checker | mj-tech-lead | T-048, T-049 merged | mj-ceo reviews `app/docs/dependencies.md`; QA T-056 |
| **T-052** | **WP-14 database runtime:** `pg` + PGlite; migrations up and down; seed; constraint tests (AC-G4, AC-K1, AC-L2); `version_reviews` (C-30); **Postgres `PlanStore`** passing the whole API test suite including K-3; DM-24; a last-event column on `plan_runs` (C-43); loader refuses brackets in record names (X-5) and mixed seed/fixture loads (K-10) | mj-tech-lead | T-051 merged | Cross-review T-057 (mj-ai-engineer); QA T-058 |
| **T-053** | **Run budget and abort signal** (C-39; J-1(b); API contract §12): `planner.run.budget_s` ends in COORDINATOR_FALLBACK; an abort signal through the transport frees the generation slot; builds on `app/src/server/api/cancel.ts` | mj-tech-lead | T-051 merged | Cross-review T-057; QA T-058 |
| **T-054** | **WP-13 Anthropic adapter and live spike:** part 1 adapter and harness, no API spend; part 2 runbook steps 3–14 with the Opus 5.6 arm (F-18), at most US$25 | mj-ai-engineer | Part 1: T-051 merged, T-053 built. Part 2: T-053 merged, T-059 passed, FA-10 done | Cross-review T-059 (before any live call); QA T-060; mj-ceo reviews the results; the founder decides ADR-004 |
| **T-055** | QA gate: set-up check (T-048, T-049, T-050) | mj-qa-engineer | T-048, T-049, T-050 | — |
| **T-056** | QA gate: WP-12 | mj-qa-engineer | T-051 and mj-ceo's dependency review | — |
| **T-057** | Cross-review: WP-14 and the run-budget gate | mj-ai-engineer | T-052, T-053 | — |
| **T-058** | QA gate: WP-14 and the run-budget gate (a verdict per area, so T-053 can merge first) | mj-qa-engineer | T-057 and at most one fix pass per task | — |
| **T-059** | Cross-review: WP-13 adapter and harness, before any live call | mj-tech-lead | T-054 part 1 | — |
| **T-060** | QA gate: WP-13 code and the spike write-up | mj-qa-engineer | T-054 part 2 | — |
| T-018 | Partner long-list and `hospitals.csv` updates, **only if replies exist** (existing brief `ops/briefs/T-018.md`) | mj-partnerships-lead | Replies to FA-6 and FA-17 (expected mid-January) | mj-ceo source spot-checks |

**Why these review choices.** §6.7.3 names the reviews for WP-12, WP-14, the gate and WP-13. The set-up check (T-048 to T-050) changes tooling and documents, not product behaviour, so it gets a QA gate without a cross-review (mj-ceo's call). WP-13 gets a cross-review before any live call because the adapter is the code that sends data to the model.

## 3. Order and what runs in parallel

| Wave | Runs | Gate before the next wave |
|---|---|---|
| **A** | T-048, then T-049 (one mj-tech-lead session is fine) ∥ T-050 (mj-ceo; the handbook's git text waits for T-048's report). T-050's cost log starts on day one | T-055, then mj-ceo merges T-048, T-049 and T-050 after QA and pushes `main` |
| **B** | T-051 (worktree `.worktrees/T-051`) | mj-ceo reviews `app/docs/dependencies.md`; T-056; merge |
| **C** | T-053 ∥ T-052 (separate worktrees from `main`). T-054 part 1 starts on a branch from T-053's head as soon as T-053 is built | T-057 (both), one fix pass per task, T-058 with a verdict per area; **T-053 merges first**, then T-052 |
| **D** | T-059 on T-054 part 1 (may overlap wave C), one fix pass; then **T-054 part 2 (live calls) only when every §8.1 gate is closed** (T-053 merged, FA-10 done, mj-ceo's written go in the run) | T-060, then mj-ceo merges T-054 and reviews the results |
| Any time | T-018 once replies exist | mj-ceo spot-checks sources |

**Merging in the new setup (F-36(2)):** builders push branches; GitHub Actions runs on every push; mj-ceo merges locally with `git -c core.hooksPath=app/scripts/hooks merge --no-ff <branch>` only after the cross-review and QA have passed and the branch's latest CI run is green, then pushes `main` and checks that `main`'s CI run is green. Pull requests are optional: the founder can review any branch or commit on GitHub, and may ask for pull requests.

## 4. Founder actions

**Before it starts**
- FA-18: repository given and pushed (done 25 Dec 2026, `main` 423925d). Clone it and run the checks as `START-HERE-NEW-SETUP.md` Part A says; keep GitHub Actions allowed (F-36(2)).
- **FA-10, first week of the new setup** (F-37(2)): your own Claude API organisation, terms checked, **Console spend limit US$25**, key in your environment only (never in a file or a chat). Tell the session "FA-10 is done". Needed before T-054 part 2, not before the rest of the sprint.
- [R] Optional repository settings (yours to change): require the CI check before `main` can move; turn on secret scanning with push protection and Dependabot alerts if your GitHub plan offers them for a private repository [VERIFY].
- **FA-7, still open:** the real capital figure and the ~₹8.9 L optional plan-3 costs. MASTER-PLAN §10.2 row 4 says "before Sprint 5 commitments"; Sprint 5's own spend is already approved (F-40), so it doesn't block the sprint, but every runway figure uses the ₹1.5 Cr example until you set it.

**During the sprint (your January business track, MASTER-PLAN §6.7.5)**
- FA-2 trademark quick search by **Mon 4 Jan**; then FA-19 domain and business email, by 11 Jan for FA-17 (F-30).
- FA-6 batch-1 hospital emails **Tue 5 – Thu 7 Jan**, only once FA-2 is clear (F-09).
- FA-3 counsel engaged in **the week of 11 Jan** (add the enquiry contact-consent text and DM-17); incorporation (FA-5) starts once counsel is engaged, done by end Feb (F-37(6)).
- Hospital batch 2 (Tue 12 and Thu 14 Jan); FA-17 IATA-agent emails **12–21 Jan**, from a business address only (F-30). Replies from mid-January feed T-018.

**At the end of the sprint (decisions)**
- **ADR-004, the planner model,** on the spike's measured results (F-18; MASTER-PLAN §10.2 row 3).
- **Production AI spend cap:** the interim ₹20,000 a month stays until reviewed after the spike and set before G1 (F-38(8)).
- **F-21 and F-22:** revisit once GitHub Actions runs `check.sh` (F-40(2)).
- The re-based agent budget bands for Sprints 6–16 from T-050's measurement; approval of Sprint 6.

## 5. Exit criteria

**Common criteria (MASTER-PLAN §6.7.1), met for the first time with the toolchain on:**
- `check.sh` green locally and in GitHub Actions;
- `tsc` strict with 0 errors; ESLint and Prettier clean;
- `npm audit` with no high or critical findings; `npm audit signatures` passing; the built-in licence report with no GPL, AGPL or LGPL;
- tests ship with the code; eval hard gates at 0;
- QA verdict PASS or PASS WITH MINORS for every task;
- the acceptance criteria named for each work package met (`05-build-plan.md` §3, §4).

**Sprint-specific:**
- A commit with `git -c core.hooksPath=app/scripts/hooks …` passes in the whole-folder repo and the hooks still work in an `app/`-only clone, both proven by tests (T-048).
- GitHub Actions runs `app/scripts/check.sh` on every push and pull request with no secrets; `main`'s latest run is green (T-049).
- No document states an old-environment rule (§4.7 (b)) as a current rule; every change is listed (T-049, T-050).
- The first week's agent cost and pace are measured and a re-based band is proposed (T-050).
- Migrations run up, down and up again on PGlite; the seed loads; the constraint tests **AC-G4, AC-K1, AC-L2** and every [VERIFY in WP-14] constraint pass with a passing and a refused case (T-052).
- The Postgres store passes the same API tests as the in-memory store, including **K-3** (device-scoped idempotency keys); DM-24, the last-event column, X-5, K-10 and `version_reviews` are tested (T-052).
- Run-budget and abort tests pass: a hung call ends in the route's COORDINATOR_FALLBACK at `planner.run.budget_s` and a compose run frees its generation slot; a cancel aborts a call in flight on every route that calls a model (T-053).
- The spike's measurement table M1–M20 is filled from logged calls, the runbook §5 decisions are proposed, and **spend is at most US$25** (T-054).
- **Closes:** every hard gate in MASTER-PLAN §8.1.

## 6. Gates touched (MASTER-PLAN §8)

- **§8.1, hard gates before the first live model call:** all closed in this sprint. Run budget and abort (T-053); K-1 (done, C-42); FA-10 (founder); spike approval up to US$25 (given, F-37(2)); `@anthropic-ai/sdk` (named in §6.7.4, so covered by F-36(1)).
- **§8.2, "a real database":** the runtime exists after T-052; the production database comes in Sprint 12.
- **§8.3, G1:** the spike gives the first live evidence for the planner hard gates; it doesn't pass G1. FA-14 (the founder reviews and tests the code) stays open.

## 7. Risks and cut order

| Risk | What we do |
|---|---|
| The type-fix pass is bigger than expected (the code grew on built-ins through Sprint 4) | Expected (Sprint 3 report); one fix-only commit series in T-051, behaviour unchanged, tests and evals identical |
| The pre-commit snapshot can't find `node_modules` once tools are installed | T-051 must make `check.sh` pass inside the snapshot; the reviewers test it |
| PGlite and PL/pgSQL triggers behave differently from the [VERIFY] notes in `app/db/README.md` §3 | T-052 runs every trigger with a passing and a refused case; differences are findings, not silent fixes |
| The Postgres store makes the test run slow | Measure it; the two-store run may be a separate gate step, but it runs in CI on every push |
| FA-10 is late | Only T-054 part 2 waits; everything else continues (MASTER-PLAN §6.7.7) |
| Spike spend | Hard stop at US$25 (runbook §6); a running total from `usage` × prices; the Console limit is the backstop |
| Poor spike results (cost, latency, quality) | A model or prompt change for the founder (ADR-004; R25); the UI and API run on the replay transport, so nothing else stops |
| Unknown agent cost in the new setup | T-050 measures it in week 1; mj-ceo tells the founder before spend passes US$200 |

**Never cut:** the §8.1 gates, the cross-reviews and QA gates, security and the planner hard gates.

**Cut order if behind or over budget:** (1) T-018 moves to Sprint 6 if no replies exist; (2) the spike's optional arm 13a (schema variant B). Arm 13b (Opus 5.6) stays: F-18 asks for it. Anything beyond that, such as moving WP-14 to Sprint 6, is a material scope change and goes to the founder (F-40).

## 8. Budget [E]

Approved: **AI agents ≈ US$120–200** (F-40), re-based once T-050 has measured the new setup; **Claude API ≤ US$25** for the spike (F-37(2)), kept separate. Rates and method: MASTER-PLAN §4.6 (bands from run sizes).

| Run | Each [E] |
|---|---|
| T-048 hooks (medium) | US$6–10 |
| T-049 CI and `app/` docs (small) | US$4–8 |
| T-050 rules clean-up and cost log (mj-ceo) | US$3–6 |
| T-051 WP-12 with the type-fix pass (heavy) | US$14–22 |
| T-052 WP-14 and the Postgres store (heavy) | US$16–25 |
| T-053 run budget and abort (medium) | US$6–10 |
| T-054 WP-13 adapter and spike (heavy; agent cost only) | US$14–20 |
| T-055 QA set-up (small) | US$4–6 |
| T-056 QA WP-12 (medium) | US$6–10 |
| T-057 cross-review WP-14 and gate (medium) | US$6–10 |
| T-058 QA WP-14 and gate (heavy) | US$10–15 |
| T-059 cross-review WP-13 (small) | US$4–8 |
| T-060 QA WP-13 and write-up (small–medium) | US$5–8 |
| Fix passes (at most one per task) | US$8–15 in all |
| mj-ceo orchestration | US$12–20 |
| **Total without T-018** | **≈ US$118–193** |
| T-018, only if replies exist | +US$6–10 |
| **Claude API (spike)** | **≤ US$25** (hard stop) |

mj-ceo tells the founder (through the main session) before any run would take agent spend past US$200, and reports the measured band at the close.

## 9. Rules for every run (founder's setup)

- **Process (F-36(2)):** branch and push → GitHub Actions runs `app/scripts/check.sh` → cross-review → QA on a commit SHA → at most one fix pass → mj-ceo merges after QA → the founder can review any change.
- **Git (F-22, F-40):** every commit and merge uses `git -c core.hooksPath=app/scripts/hooks …` and ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Push with `git push origin <branch>` (no `-u`, which writes `.git/config`). Never `--no-verify`, never write `.git/config` or `.git/hooks/`, never force-push, never push `main` (mj-ceo only, after QA).
- **Packages (F-36(1)):** only those named in MASTER-PLAN §6.7.4, each recorded in `app/docs/dependencies.md` before install, installed with `npm install --save-exact --ignore-scripts` under `app/.npmrc`, one per commit with `package-lock.json`; `npm audit` (no high or critical) and `npm audit signatures` after each install; the built-in licence report (no GPL, AGPL or LGPL).
- **Secrets:** only in the founder's environment, never in a file, commit, log, report or chat; `app/env.example` holds names and placeholders only (F-21).
- **Data:** synthetic only. **Live model calls:** only T-054 part 2, after FA-10 and the §8.1 gates, at most US$25.
- **Outward steps:** drafts only; no accounts, no spending, no settings changes, no deploys. No hiring talk (F-11).
- If a command, permission or network request is refused, stop that part and report it.

## 10. Re-check before starting

mj-ceo checks these in the new setup and adjusts this draft before T-048 starts. A change in scope, dates or budget beyond F-40 goes to the founder.
1. **The clone:** `main` at ea63265 or later (423925d moved `app/` in; ea63265 added this planning pack), `app/`'s history ending at ee2d808; `cd app && sh scripts/check.sh` passes 10/10; 1,805 tests; evals 208 runs, 0 FAIL, hard gates 0.
2. **The hooks gap still reproduces** (a commit with `-c core.hooksPath=app/scripts/hooks` is blocked). If the main session or founder already changed the hooks, T-048 shrinks.
3. **FA-10:** done or dated; the Console limit set to US$25.
4. **The founder's Claude plan** (subscription or API) and the model the agents run on: they set T-050's method and the rates in §8.
5. **Packages:** F-27's versions still install, pass `npm audit` and `npm audit signatures` (new advisories may have appeared since 24 Dec 2026), and `typescript-eslint` 8.77.0 still supports TypeScript 6.0.3. F-36(1) allows another exact version of a roadmap package if it passes the policy; record the reason.
6. **Runbook facts** S1–S17 were checked on 23 Dec 2026: model IDs, prices, Opus 5.5's retirement date and the fallback beta header are re-verified against the official docs before the first live call (T-054).
7. **GitHub Actions:** enabled on the repository; Node 26 available to `actions/setup-node` [VERIFY]; Actions minutes on a private repository under the founder's plan [VERIFY].
8. **New decisions:** any F-row after F-41 (for example on F-22), and whether partner replies exist (T-018).
9. **Dates:** 4–15 Jan 2027 are earliest dates [E] (F-36(4)); the founder travels from 26 Jan, so Sprint 5's decisions should land before then.
10. **After T-048:** if T-048 chose a worktree folder other than `.worktrees/<task>` at the repository root, update the paths in T-051 to T-060 before briefing them; fill in the SHAs in the review briefs (T-055 to T-060).
