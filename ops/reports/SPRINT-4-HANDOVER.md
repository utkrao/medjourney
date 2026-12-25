# Sprint 4 handover: moving MedJourney to the founder's own setup

For the founder and the first mj-ceo session in the new setup (GitHub, the founder's own Claude account). Written 25 Dec 2026 at the close of Sprint 4 (F-34, F-35).

> **All of the code is AI-written.** The founder must review and test it before it is used with real people (handbook §4; FA-14). Nothing in it has touched real data, a real model, a network service or a real database.

**The plan of record is `MASTER-PLAN.md`.** Its §6.7 holds the sprint roadmap from Sprint 5 to launch, §8 the gates, §9 the founder actions, §10 the open decisions, and §13 the move. **The working rules in the new setup are F-36** (MASTER-PLAN §4.7 (c), §13.2). This file covers only what Sprint 4 leaves behind and how to pick it up.

## 1. Where the code stands

- **Repository:** `app/` (its own local git repository today). In the whole-folder repo on GitHub, its full history comes first and one commit on top moves it under `app/` (MASTER-PLAN §13.1). **The commit hooks must be adapted to that layout first** (they assume `app/` is the repository root); use `-c core.hooksPath=app/scripts/hooks` once they are (F-22, F-40). **`main` at `ee2d808`**: 162 commits, every one ending with the Co-Authored-By trailer. No remote yet.
- **Gate:** `sh scripts/check.sh` (Node 26, no packages) passes all 10 steps: hooks, secret scan, import boundary (`src/core` pure; nothing sent out from `src/server`), unit tests, three manifest checks, synthetic data, offline evals. Tests: **1,805**. Evals: 208 runs, 50 PASS, 158 SKIP (9 partial), 0 FAIL, hard gates 0.
- **Frozen contract copies:** `app/contracts/v1.5.4` (planner contracts), `app/contracts/api-v1.2.3` (API contract), `app/evals/v1.4.1` (eval set). Sources: `Sprint-1/planner/`, `Sprint-2/api/`, `Sprint-1/planner/evals/`. A spec change goes to the source first, with a version bump, then a new frozen copy (never refreshed in place).
- **What exists:** the deterministic planner core (Phase A, WP-01 to WP-11); the offline pipeline on a record/replay model transport; **the whole planner API (WP-16, P1–P17) on Node built-ins** with in-memory storage behind a `PlanStore` interface; SQL migrations written but never run (WP-11).
- **What doesn't exist yet:** type-checking, lint, any npm package, a database runtime, the website, the Claude API adapter. All of these need packages, which the BCG environment blocked (C-37) and F-36(1) allows in the new setup.
- **Leftover to delete:** `app/.worktrees/T-037/` with its `node_modules/` from the blocked install (founder action; it is gitignored and must not be pushed). The branches `T-025`, `T-026`, `T-027`, `T-032a`, `T-032b`, `T-037`, `T-038`, `T-041` and `T-042` are kept (no branch deletion, C-42); all except `T-037` are merged.

## 2. State of every workstream

| Workstream | State | Where | Next step |
|---|---|---|---|
| Planner contracts | v1.5.4, frozen and adopted | `Sprint-1/planner/` | Contracts v1.6 when WP-13, WP-14 or WP-17 need it; the open spec items are in §4 |
| Eval set | v1.4.1, 208 scenarios | `Sprint-1/planner/evals/` | Eval set v2 in Sprint 9 (MASTER-PLAN §6.7.3); LIVE runs after FA-10 |
| API contract | v1.2.3, frozen | `Sprint-2/api/` | Mount as Next.js routes in WP-15 (C-34) |
| Planner API (WP-16) | **Complete on built-ins** (P1–P17), cross-reviewed and QA-passed | `app/src/server/api/` | Postgres `PlanStore` in WP-14; run budget and abort before WP-13 |
| Database (WP-11, WP-14) | SQL written, never run | `app/db/` | WP-14 in Sprint 5, brief `ops/briefs/T-037.md` Part 2 |
| Toolchain (WP-12) | Not started (packages blocked here) | — | Sprint 5, brief `ops/briefs/T-037.md` Part 1 |
| Live AI spike (WP-13) | Not started | `Sprint-1/planner/spike-runbook.md` | Sprint 5, after FA-10 and the run-budget gate (F-37(2), C-39) |
| Web foundation (WP-15) | Not started | — | Sprint 6 (F-29; MASTER-PLAN §6.7.3) |
| Design | Canvas boards 01–10 match catalogue v1.4/v1.5 copy | claude.ai canvas (private); `Sprint-1/design/planner-ux-notes.md` v1.2.1 | Export the boards before losing the account (MASTER-PLAN §9); code-first afterwards (F-38(4)) |
| PRD and documents | PRD v0.4 with a dated Sprint 4 revision; landing copy, Phase-0 calendar, Counsel Brief aligned to the decisions | PRD-1 to PRD-5; `Sprint-0/06`; `Phase-0/` | Next sweep with counsel's answers |
| Outreach | Batch-1 hospital drafts and IATA-agent drafts ready, Kolkata dates applied (F-28) | `Phase-0/outreach-drafts/` | Founder sends (FA-6, FA-17) |
| **Partner updates (Sprint 4 item 4)** | **WAITING for real replies** (none exist; nothing invented) | — | Brief `ops/briefs/T-018.md` once replies arrive (MASTER-PLAN Sprint 5 or 6) |

## 3. Exact next steps, with the brief for each

1. **Push and set up** (main session and founder): FA-18 (repo URL), export the canvas boards; the T-037 leftover is not pushed (the staging repo leaves out `app/.worktrees/`), but delete it anyway. Then the first mj-ceo session reads MASTER-PLAN §13.4, and the first engineering task is adapting the commit hooks to the whole-folder layout (§13.1).
2. **Sprint 5** (MASTER-PLAN §6.7.3): **approved by the founder on 25 Dec (F-40).** mj-ceo writes `Sprint-5/SPRINT-PLAN.md` from §6.7.3 and shares it; work within that scope and budget needs no second approval; a material change in scope, dates or budget goes back to the founder.
   - **WP-12 toolchain:** `ops/briefs/T-037.md` Part 1. Change it before use: drop the BCG-only rules (no scratchpad paths, no sandbox hosts, no T-037 rule); replace `license-checker-rseidelsohn` with a built-in licence report (F-36(1)); `tsc` strict over everything built so far (expect a type-fix pass across about 70 commits of built-in-only code).
   - **WP-14 database:** `ops/briefs/T-037.md` Part 2, plus: a Postgres `PlanStore` passing the same API tests as the in-memory store (including K-3 device-scoped idempotency keys); the loader refuses a bracket in record names (X-5) and a mixed seed/fixture load (K-10); DM-24 (each version stores its working set) and a last-event column on `plan_runs` (C-43).
   - **Run budget and abort signal:** the hard gate before the first live call (C-39; API §12 J-1).
   - **WP-13 live spike:** spike runbook steps 1 and 3–14, at most US$25 (F-37(2)), after FA-10.
3. **T-018 partner updates:** `ops/briefs/T-018.md`, only when replies exist.
4. **Contract follow-ups** (§4) go into the first contract version a sprint needs.

## 4. Open items carried forward (need the new setup or outside input)

| Item | Why it can't be done here | Where it lands |
|---|---|---|
| J-1(b): run budget and abort signal for model calls | Needed before any live call; the transport has no abort today | Sprint 5, before WP-13 |
| J-4: server-side key for the anonymous daily limit | Needs the real deployment and a bot check (F-38(5)) | Before the planner is publicly reachable (MASTER-PLAN §8.2) |
| T05-m7: enquiry route go-live | Built (P17), refuses until: someone staffs replies; counsel's contact-consent text; an approved email channel (SES); a console view | Counsel (FA-3), FA-21, FA-23, WP-20/22 |
| J-10 / DM-17: what an erased trace may keep | Counsel's answer; default drops `retrieved_ids` (`erasure_drop_retrieved_ids`) | FA-3 |
| X-5 and K-10 in the database loader and data-admin tool | WP-14 and WP-19 don't exist yet | Sprint 5 (WP-14); Sprint 8 (WP-19) |
| PC-10 limits (only services removable; only planned items re-addable) | Revisit after user testing | After WP-17 (MASTER-PLAN §10.2 #5) |
| Missing-information list in the compose prompt (Q21); chat history opening with an assistant turn (Q20) | Needs the live spike | Sprint 5 spike (runbook 8f); next compose version |
| Bengali text; lexicon breadth; clinical review | Human reviewers | April 2027 (F-37(8)); G1 gate |
| India's emergency number (112) | Founder verification | FA-13; the server refuses to start without a dialable number |

## 5. Open founder decisions and founder actions

**Open decisions** (MASTER-PLAN §10.2–§10.3): margin policy (C-12); default package (C-05); ADR-004 after the spike; real capital (FA-7) and the optional plan-3 costs; PC-10 limits after user testing (kept for v1, F-40); F-21 and F-22 stay for Sprint 5 (F-40); final package prices; insurance; Claude production workspace and zero data retention; the G1 review in late February. **FA-1 is decided (F-33).** **How package-based work happens is settled for the new setup by F-36(1).**

**Founder actions:** FA-2 (trademark, by Mon 4 Jan), FA-6 (batch-1 sends 5–7 Jan), FA-17 (agent emails 12–21 Jan, business address only), FA-3 (counsel, week of 11 Jan; add the contact-consent text and DM-17), FA-10 (own Claude API organisation, first week), FA-18 (repo URL), FA-19 (domain and business email), FA-13, FA-11 (render check and **export the canvas before losing the account**), FA-14, delete the T-037 leftover, and FA-5, FA-7, FA-8, FA-20 to FA-29 as dated in MASTER-PLAN §9 and `ops/STATUS.md`.

## 6. Standing rules for the new setup

**MedJourney's own rules: they stay** (MASTER-PLAN §4.7 (a)):
- **Synthetic data only** in code, tests and fixtures; the founder enters real hospital data through WP-19 from April (F-38(3)).
- **No live model calls without FA-10 and the founder's spend approval** (WP-13 approved up to US$25, F-37(2)); the run-budget and abort gate first (C-39).
- **Review gates:** the next builder (the other engineering agent) cross-reviews, then a QA gate on a commit SHA; mj-ceo merges after QA (F-36(2)); fix passes as the founder sets (F-39 applied to Sprint 4).
- **No hiring and no hiring talk** unless the founder asks (F-11); the ops roles from July 2027 are the founder's decision (F-37(5)).
- **Drafts only** for anything outward-facing: agents never send, post, contact, share, sign or spend.
- No medical advice; no invented facts; numbers from code; status honesty; certainty labels; plain language and WCAG 2.2 AA (handbook §3).
- Codebase rules: code in `app/`; tests with the code; frozen contracts with manifests; the commit trailer; no secrets (`app/env.example` holds names and placeholders only); package policy in `app/docs/dependencies.md` (exact versions, `--ignore-scripts`, lockfile, `npm audit`, `npm audit signatures`, no GPL/AGPL/LGPL).
- Never disable TLS checks (C-08); no patient data in AI tools during manual pilots (F-14).
- Founder decisions until changed: F-21 and F-22 (kept for Sprint 5 in the new setup, F-40).

**Rules that came only from the BCG environment: they fall away** (MASTER-PLAN §4.7 (b)):
- the `node_modules` read block and the package hold (C-37);
- writes only inside MedJourney and the session scratchpad, and `TMPDIR` set inside the scratchpad (C-36);
- the npm cache in `$TMPDIR` and sandbox host allow-lists (F-26);
- never reading the harness's task-status files; leaving `app/.worktrees/T-037/` alone (C-41);
- the Claude-account-only rule (F-33), which becomes stricter after the move: nothing from the BCG environment at all.

**New rules in the founder's setup (F-36):** packages named in the roadmap pre-approved within policy; agents push branches, GitHub Actions runs `check.sh`, the CEO merges after QA; preview deploys with synthetic data only, production deploys only with the founder's go-ahead; pace as fast as approvals allow.
