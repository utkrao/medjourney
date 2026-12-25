# Sprint 4 report (final)

Sprint 4 was approved on 24 Dec 2026 (F-32) and ran on 24–25 Dec. Partway through, the founder set three further rules: use only the Claude account (F-33), complete the sprint here before the move (F-35), and put quality first, even over budget (F-39). Plan: `Sprint-4/SPRINT-PLAN.md`. Decisions: C-41 to C-50 in `ops/DECISIONS.md`. Handover: `ops/reports/SPRINT-4-HANDOVER.md`. Plan of record: `MASTER-PLAN.md`.

> **Reminder: all of this code was written by AI agents.** You need to review and test it before it is used with real people (handbook §4; FA-14). Nothing in it has touched real data, a real model, a network service or a real database.

## Headline

- **The planner API is complete, on Node built-ins.** Every endpoint in the API contract works offline on recorded model replies:
  - create (P1), the reads (P2, P3, P4), chat (P5), message history (P6), regenerate (P7), lock (P8), edits (P9), request changes (P10), undo (P11), request journey (P12), delete (P13), claim (P14), resume (P15), cancel (P16);
  - an enquiry route (P17).

  Storage is in memory, behind an interface a database can plug into. It passed a cross-review, three fix passes and a QA gate with two re-checks: **PASS WITH MINORS**. Every Minor in scope was fixed before the merge (F-39).
- **Contracts moved from v1.4 to v1.5.4**, with eval set v1.4.1 (208 scenarios) and API contract v1.2.3, each frozen in the app with a manifest.
- **The documents now say what you decided.** That covers PRD-1 to PRD-5 (label v0.4 with a dated Sprint 4 revision), the landing copy, the Phase-0 calendar and the Counsel Brief. It means no per-line margin promise, no six-month re-check claim, no stale dates and no hiring lines.
- **Partner-list updates (item 4) are waiting:** there are no replies yet, and nothing was invented.
- **Code:** `main` in `app/` is at **ee2d808**.
  - 162 local commits, every one with the Co-Authored-By line.
  - **1,805 tests** passing; `scripts/check.sh` **10/10**.
  - Evals: 208 runs, 50 PASS, 158 SKIP (9 partial), 0 FAIL, hard gates 0.
  - No remote, no packages.
- **Spend:** about **US$135–200 [E]**, against the approved US$110–170. The overrun follows F-39 (quality first, every in-scope Minor fixed now). US$0 on API calls.

## What each task delivered

| Task | Delivered | Where |
|---|---|---|
| **T-041** Contracts v1.5 + eval set v1.4 (mj-ai-engineer) | **Contracts:** <br>• clarifying questions in chat history (PC-8); <br>• remove and add-back edits (PC-10, with limits); <br>• a missing-information allow-list (Q13); <br>• a notice when a chosen hospital can't be placed (Q17); <br>• "of the options we suggested" in "Why this?" lines; <br>• a simpler lowest-cost headline; <br>• "In India: call [EMERGENCY NUMBER]"; <br>• the always-shown list; <br>• model text with a bracket gets a retry (K-1). <br>**Eval set:** 207 scenarios | `Sprint-1/planner/`; merged 126b418 |
| **T-044** Documents sweep (mj-content-writer) | 67 edits, then 8 more after QA. Highlights: <br>• margin requirements tagged "once the founder sets a margin policy (C-12)"; <br>• `c8.not_advice` on the landing page; <br>• "Tell us" and "who to contact"; <br>• Counsel Brief aligned with F-13; <br>• Phase-0 file map | PRD-1 to PRD-5; `Sprint-0/06`; `Phase-0/README.md`, `03-Counsel-Brief.md` |
| **T-043** QA re-check (mj-qa-engineer) | T-041 and T-044 PASS WITH MINORS; 20 planted breaches, all caught | `ops/reviews/T-043-review.md` |
| **T-042a** API v1.2 + chat (mj-tech-lead) | Cross-review of T-041 (ACCEPT). API v1.2 (PlanVersionList, the pinned emergency text, NO_VERSION, a dialable synthetic number). **P5 chat:** raw text screened in memory, then redacted before anything is stored; **an emergency message never calls the model and never errors**, even with a stale version, a read-only plan, the turn limit reached or the kill switch on. P6, P8 | branch `T-042` |
| **T-047** Contracts v1.5.1 (mj-ai-engineer) | The re-rank rule for "Change" (§7.5) as a pure function; refusals for absent items and backwards ranges; 30 look-alike brackets refused; an unverified chosen hospital treated as unplaced | branch `T-042` |
| **T-042b, T-042c** Part 2 (mj-tech-lead) | P7 regenerate on the re-rank; one shared user-edit engine for the API and the eval harness; one diff engine; P9 edits (matching the harness step by step); P11 undo; PC-7 (locked items kept on recompose); P10; P12; P13 (erasure, with the J-10 rule behind one setting, pending counsel); P14; **P17 enquiry route** (email only, stored, never sent; refuses until counsel's consent text exists); API v1.2.1 | branch `T-042` |
| **T-045** Cross-review (mj-ai-engineer) + contracts v1.5.2 | 25 probes, 150 checks. **Found a Major (X-1): an emergency notice could be dropped** after a chat change in the same turn. Wrote contracts v1.5.2 for the spec gaps | `ops/reviews/T-042-cross-review.md` |
| **Fix passes 1–3** (mj-tech-lead) | Pass 1: X-1 and 13 more (contracts v1.5.3, API v1.2.2). Pass 2: R-1 to R-8 (cancel now stops chat and regenerate runs; a gate rule that nothing in `src/server` can send data out; removed services stay removed after a recompose; contracts v1.5.4, API v1.2.3). Pass 3: R-9 (a cancel just before a model call now stops it) | `ops/reports/T-042c.md` |
| **T-046** QA gate + 2 re-checks (mj-qa-engineer) | PASS WITH MINORS: <br>• 208 scenarios through the endpoints; <br>• 2,447 events, 605 views, 48 diffs and 556 lists valid; <br>• the emergency route checked in 17 situations; <br>• planted breaches caught; <br>• the T-044 fix pass verified. <br>Confirmation at 07c5666: **PASS, 0 open findings**; the authors' tests now catch the cancel plants they missed earlier | `ops/reviews/T-046-review.md` |
| **Item 4** Partner updates | **Waiting for replies** (after FA-6 and FA-17). Brief ready: `ops/briefs/T-018.md` | — |

## QA results and what was fixed

- **Reviews:** 2 cross-reviews (T-041 by mj-tech-lead; WP-16 part 2 by mj-ai-engineer), 2 QA gates (T-043, T-046) and 2 QA re-checks.
- **The one Major:** X-1, a dropped emergency notice, found by the cross-review and fixed with a test.
- **Every Minor and Nit in scope was fixed before the merge (F-39).** That covers L-1 to L-6, X-1 to X-7, N-1 to N-7, R-1 to R-9 and the T-047 Nits.
- **Planted breaches:** QA planted 53 deliberate faults across the sprint, on copies, never in the repository. The authors' tests missed three of them along the way: the enquiry route sending an address, and two cancel regressions. Each gap now has a test, confirmed at 07c5666.
- **Routed, because it needs your setup or outside input** (listed in the handover §4):
  - the run budget and abort before the first live call (J-1);
  - the server-side daily-limit key (J-4);
  - the enquiry route's go-live: staffing, counsel's consent text, an email channel and a console view;
  - counsel's answer on erased traces (J-10, DM-17);
  - the database loader rules (X-5, K-10);
  - the PC-10 limits after user testing.

**Process notes (honest record):**
- **The flaky test:** one gate run failed once on the T-041 branch. I didn't keep the failing name, which was my error. About 140 later runs found nothing, so it is closed as not reproduced.
- **My own slips:**
  - I ran `git worktree list` once at the sprint start; it touches the T-037 path.
  - In Sprint 3, I read two of the harness's own task-output files.
  - I'm recording both here.
- **Agent slips, all minor and reported by the agents:**
  - one `git worktree list` (T-043);
  - one listing of `.worktrees` (T-046);
  - one `git status` in the main tree (T-042a);
  - one harness-saved output file left unopened (T-043, T-045).
- **Refusals:**
  - the permission system refused several `rm -rf` cleanups in the scratchpad; nobody retried them;
  - the auto-mode classifier refused one QA plant re-run (T-046), and QA stopped there.
- **What was not used:** no BCG connector, skill (other than the account's safeguards), data or system (F-33); no package; no model call; no sandbox override.

## Spend

- **Runs:** 9 specialist runs, plus 6 follow-ups resumed in the same agents, plus my orchestration.
  - Runs: T-041, T-044, T-043, T-042a, T-042c, T-045 and T-046 as fresh runs; T-047 and T-042b resumed.
  - Follow-ups: the T-044 fix pass, fix passes 1–3, the QA re-check and the QA confirmation.
- **Cost:** about **US$135–200 [E]** against the approved US$110–170. Main was told when the forecast neared US$170 and when it passed (F-39). I can't see per-run cost; this band comes from run sizes, the same method as earlier sprints.
- **No other spend:** US$0 API, no accounts, no packages.

## Decisions for you

FA-1 is decided (F-33). How packages are used is settled for your own setup by F-36(1). Still open (MASTER-PLAN §10.2–§10.3):

| # | Decision | My recommendation |
|---|---|---|
| 1 | **Do F-21 (`env.example` name) and F-22 (per-command hooks flag) stay in the new setup?** | Keep both for Sprint 5. They're built into the gate and the secret scan; revisit once GitHub Actions runs `check.sh` |
| 2 | **PC-10 limits** (only services removable; only planned items re-addable) | Keep for v1; revisit after WP-17 user testing |
| 3 | Margin policy (C-12), default package (C-05), ADR-004 after the spike, real capital (FA-7) | As MASTER-PLAN §10.2 |
| 4 | **Approve Sprint 5** as in MASTER-PLAN §6.7.3 | Approve, with the Sprint 4 changes below |

**What Sprint 4 changes in MASTER-PLAN's Sprint 5** (§6.7.3; I haven't edited MASTER-PLAN):
- **Versions:** contracts are v1.5.4 and the API v1.2.3, not v1.5 and v1.2. WP-16 is complete (P1–P17), not only part 1.
- **WP-14's Postgres `PlanStore`** must pass the whole API test suite (about 1,800 tests, not about 1,560). It also needs:
  - DM-24 (each version stores its working set) and a last-event column on `plan_runs`;
  - a loader that refuses a bracket in record names (X-5) and a mixed seed/fixture load (K-10).
- **WP-12's type-fix pass** covers the larger codebase built on built-ins.
- **The run budget and abort gate** builds on the new cancel checkpoints (`src/server/api/cancel.ts`): an abort signal into the transport is what is left (J-1(b)).
- **T-018** starts when replies arrive (brief ready).

## Founder actions

As in `ops/STATUS.md` and MASTER-PLAN §9. Coming up:
- FA-2 trademark search, by Mon 4 Jan;
- FA-6 hospital emails, Tue 5 – Thu 7 Jan;
- FA-3 counsel, week of 11 Jan. Add the enquiry contact-consent text and DM-17;
- FA-17 agent emails, 12–21 Jan, from a business address only;
- FA-10, your own Claude API organisation, in the first week of the new setup;
- FA-18, the repo URL;
- FA-19, domain and business email;
- FA-13, verify 112: the server won't start without a dialable number;
- FA-11, the render check, and **export the canvas before losing the account**;
- FA-14, review and test the code;
- delete the `app/.worktrees/T-037/` leftover before the push.

## Sprint 5 proposal

**Sprint 5 follows MASTER-PLAN §6.7.3:**
- the new home and CI;
- WP-12 toolchain;
- WP-14 database runtime with a Postgres `PlanStore`;
- the run-budget and abort gate;
- WP-13 live spike (≤ US$25, after FA-10).

Sprint 4's changes to it are listed under "Decisions for you". The briefs to start from are `ops/briefs/T-037.md` (adapt it per the handover §3) and `ops/briefs/T-018.md`.

## What changes if packages become possible

They become possible in your own setup under F-36(1).
- **WP-12** turns on TypeScript, ESLint, Prettier and ajv over everything built on built-ins. Expect one type-fix pass.
- **WP-14** puts a real Postgres behind the existing `PlanStore` interface.
- **WP-13** adds the Claude SDK for the live spike.
- **Sprint 6:** WP-15 (Next.js, Storybook, axe, Playwright) mounts the WP-16 handlers as routes.

None of the WP-16 behaviour should change; the same tests run against the Postgres store.
