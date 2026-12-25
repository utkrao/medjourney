# Sprint 3 (AI team): plan

**Status: closed 24 Dec 2026.** No-registry work done and accepted; packages approved (F-27) but unusable under the organisation's managed policy (C-37); the founder chose re-plan option A (F-31) and WP-16 part 1 was built on Node built-ins and merged (8a85af3, C-40). WP-15 moved to Sprint 4 (F-29). Report: `ops/reports/SPRINT-3-REPORT.md`. Prepared by mj-ceo. Briefs: `ops/briefs/`. Reports: `ops/reports/`. Reviews: `ops/reviews/`. Decisions: C-31 onward.

> **One line.** Close every open Sprint 2 finding in one coherent pass (contracts v1.4, eval set v1.3, the T-005 fixes, the Phase A Minors), redraw the two planner states, and draft the IATA-agent outreach and February visit sheet. The package work (WP-12, WP-14, WP-16 part 1, WP-15) starts only when a plain sandboxed command reaches `registry.npmjs.org`.

## 1. Registry state (FA-9)

- **24 Dec 04:43 (main session) and 04:45 (CEO):** `npm view typescript version`, sandboxed, with no `allowed_domains` and no override, got 403 "not in this command's allowed_domains". FA-9 is **not in effect**. Main has been told.
- **Rule:** no `allowed_domains`, no `dangerouslyDisableSandbox`, and no other route to any registry or host, for me or any specialist. A denial goes to main.
- **Next check:** the same command, before WP-12 starts. If it is still denied, I write the report for the work done and stop.

## 2. Tasks

| ID | Task | Owner | Needs | Review gate |
|---|---|---|---|---|
| **T-032a** | Contracts v1.4 + eval set v1.3 in `Sprint-1/planner/`; freeze them in `app/`; adopt v1.4 in the app; Minors in the mj-ai-engineer packages (G-1, G-2, N-4, B-1 to B-5) | mj-ai-engineer | — | Cross-review in T-032b; QA T-035 |
| **T-032b** | Cross-review T-032a; API contract v1.1 (T05-M1 to M4 and the T-005 Minors); Minors in the mj-tech-lead packages (W-1 to W-3, D-1, D-2, B-8, B-10, B-11) | mj-tech-lead | T-032a merged | QA T-035 |
| **T-033** | Design pass: board 05 (CUSTOM, PC-6), state 06-N5b (an error with no promise), the v1.4 copy, and T-003b's Minors T3b-m2 to m7, n1 | mj-product-designer | T-032a merged | QA T-036 |
| **T-034** | IATA-agent outreach drafts (the 3 shortlisted agents and the reserves) and the February visit sheet. **Drafts only** | mj-partnerships-lead | — | QA T-036 |
| **T-035** | QA re-check: T-032a and T-032b (every finding ID; contracts v1.4 and eval set v1.3; the T-005 Majors) | mj-qa-engineer | T-032b merged | — |
| **T-036** | QA: T-033 copy and boards (read only); T-034 drafts | mj-qa-engineer | T-033, T-034 | — |
| WP-12 · WP-14 · WP-16 part 1 · WP-15 | As in the Sprint 2 report's proposal | mj-tech-lead; mj-frontend-engineer | **The registry check passes**, then founder go-ahead on the package list (via main); WP-15 also a browser-download host decision | Cross-review + QA |

**Not approved:** WP-13 (live spike) and any API spend; any model or API call (F-25).

## 3. Sequence

| Wave | Runs | Gate to the next wave |
|---|---|---|
| **A** | T-032a (worktree `T-032a`) ∥ T-034 | I review T-032a and merge it (C-26) |
| **B** | T-032b (worktree `T-032b`) ∥ T-033 | I review T-032b and merge it |
| **C** | T-035 ∥ T-036 | Findings: at most one fix pass per task |
| **D** | Fix passes, if any; registry check | Registry open: dependency list to main, then WP-12. Still denied: report and stop |

**Why T-032 is sequenced, not run in parallel.** The manifest check compares the frozen copy in `app/contracts/` with `Sprint-1/planner/` on disk. Once T-032a edits the spec, any other branch still on v1.3 fails its pre-commit gate. So T-032a goes first and alone on the engineering side; T-032b starts on the merged v1.4 (C-31).

## 4. Rules applied

- Codebase rules F-12, F-21, F-22 and handbook §4 are unchanged: `app/` only; local git; `git -c core.hooksPath=scripts/hooks` on every commit and merge; never write `.git/config` or `.git/hooks/`; the trailer; no secrets; synthetic data; tests with the code; `scripts/check.sh` green on `main`; no model or API calls; only I merge (`--no-ff`).
- Drafts only for anything outward-facing (T-034). Nobody is contacted.
- No hiring (F-11).

## 5. Spend

| Run | Size [E] | Each [E] |
|---|---|---|
| T-032a | Heavy | US$12–18 |
| T-032b | Heavy | US$9–14 |
| T-033 | Medium–heavy | US$7–12 |
| T-034 | Medium | US$4–7 |
| T-035 | Heavy | US$9–14 |
| T-036 | Medium | US$4–7 |
| Fix passes (≤ 1 per task) | Small | US$3–8 in all |
| CEO orchestration and reviews | — | US$15–25 |
| **No-registry work** | | **≈ US$63–105** |
| If the registry opens: WP-12, WP-14, WP-16 part 1, WP-15, with reviews | | ≈ US$55–90 more |

Budget US$150–220 (F-25). Before any run that would take the total past US$220, I message main and wait. Cut order: T-034, then WP-15.
