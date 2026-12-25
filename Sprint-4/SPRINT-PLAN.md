# Sprint 4 (AI team): plan

**Status: closed Fri 25 Dec 2026** (F-32, F-35, F-39). `main` ee2d808. Report: `ops/reports/SPRINT-4-REPORT.md`; handover: `ops/reports/SPRINT-4-HANDOVER.md`. As run, T-042 grew into T-042a, T-047, T-042b, T-042c and three fix passes (C-43 to C-49). Prepared by mj-ceo. Briefs: `ops/briefs/`. Reports: `ops/reports/`. Reviews: `ops/reviews/`. Decisions: C-41 onward.

> **One line.** Finish the planner API (WP-16 part 2) on Node built-ins, on contracts v1.5, and bring the PRD, landing copy and Phase-0 calendar in line with the decisions so far. No packages (C-37).

## 1. Tasks

| ID | Task | Owner | Needs | Review gate |
|---|---|---|---|---|
| **T-041** | Contracts v1.5 + eval set v1.4 in `Sprint-1/planner/`: the C-34 list, the K-1 bracket pattern plus a validator rule, J-11 if its enum lives in the contracts. Freeze and adopt in `app/` | mj-ai-engineer | — | Cross-review in T-042a; QA T-043 |
| **T-044** | Documents sweep: PRD rev. (v0.4, Sprint 4 sweep), landing copy (margins, six-month claim, T-017 Minors), Phase-0 README calendar | mj-content-writer | — | QA T-043 |
| **T-043** | QA re-check: contracts v1.5 and eval set v1.4; the documents sweep | mj-qa-engineer | T-041 merged, T-044 done | — |
| **T-042a** | Cross-review T-041. **API contract v1.2**: PlanVersionList schema, H-2 (EMERGENCY text pinned), dialable synthetic emergency number in the examples, J-11 if the enum lives in the API, part-2 refinements from v1.5. WP-16 part 2, first half: P5 chat, P6, P7 regenerate, P8 lock; K-2, K-3, K-8 | mj-tech-lead | T-041 merged | Cross-review T-045; QA T-046 |
| **T-042b** | WP-16 part 2, second half: P9 edits (incl. PC-10), P10, P11, P12, P13 (erasure designed for J-10, not finalised: FA-3), P14, the enquiry route; the Nits K-4 to K-7, K-9, K-10 | mj-tech-lead | T-042a | Cross-review T-045; QA T-046 |
| **T-045** | Cross-review of WP-16 part 2 | mj-ai-engineer | T-042b | — |
| **T-046** | QA gate for WP-16 part 2 and API v1.2 | mj-qa-engineer | T-045 + one fix pass | — |
| Item 4 | Partner long-list and `hospitals.csv` updates | mj-partnerships-lead | **Replies**, which need FA-6 and FA-17 (mid-January) | Recorded as waiting if there are none; nothing is invented |

**Why the API-side items from scope item 1 sit in T-042a.** The PlanVersionList schema, the dialable emergency number in the examples and H-2 all live in `Sprint-2/api/` (mj-tech-lead's contract). T-041 owns `Sprint-1/planner/`, so the work is split by file owner. It is the same content in the same sprint, and the T-046 QA gate checks it.

## 2. Sequence

| Wave | Runs | Gate |
|---|---|---|
| **A** | T-041 (worktree `T-041`) ∥ T-044 (documents) | I review T-041 and merge it |
| **B** | T-042a (worktree `T-042`) ∥ T-043 | T-043 findings on v1.5 go to one T-041 fix pass; T-042a adapts if needed |
| **C** | T-042b (same branch) | — |
| **D** | T-045, then one fix pass, then T-046, then my merge | — |

## 3. Rules for every run

- **No packages:** no installs, no package use, no `node_modules` probes, no vendored or renamed package code (C-37).
- **No calls:** no model or API calls (FA-10 not in place). Synthetic data only.
- **Code and git:**
  - code only in `app/`; local git only;
  - every commit and merge uses `git -c core.hooksPath=scripts/hooks …` and ends with the trailer;
  - never write `.git/config` or `.git/hooks/`.
- **Where to write and read:**
  - writes only inside MedJourney and the session scratchpad, with `TMPDIR` inside the scratchpad (C-36);
  - never list or read other folders, including the harness's own task-status or output files; to use a background command's result, run it in the foreground or write its output into the scratchpad.
- **Leave `app/.worktrees/T-037/` alone:** no command in it or on it, read-only included.
- **Never:** a sandbox override, `allowed_domains`, hiring talk (F-11), or an outward step.

## 4. Spend

| Run | Each [E] |
|---|---|
| T-041 (heavy) | US$14–20 |
| T-044 (medium) | US$6–10 |
| T-043 (medium–heavy) | US$9–14 |
| T-042a (heavy) | US$12–18 |
| T-042b (heavy) | US$12–18 |
| T-045 (medium) | US$6–10 |
| T-046 (heavy) | US$10–15 |
| Fix passes (≤ 1 per task) | US$6–12 in all |
| CEO orchestration | US$12–20 |
| **Total** | **≈ US$87–137** |

Budget about US$110–170 (F-32). I'll message main before any run that would take the total past US$170. Cut order: item 4, then T-044.
