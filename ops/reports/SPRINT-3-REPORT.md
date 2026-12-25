# Sprint 3 report (final)

Sprint 3 was approved on 24 Dec 2026 (F-25), re-planned the same day after the package block (F-31), and closed on 24 Dec. Plan: `Sprint-3/SPRINT-PLAN.md`. Re-plan: `Sprint-3/REPLAN-no-packages.md`. Decisions: C-31 to C-40 in `ops/DECISIONS.md`. Status: `ops/STATUS.md`.

> **Reminder: all of this code was written by AI agents.** You need to review and test it before it is used with real people (handbook §4; FA-14). Nothing in it has touched real data, a real model, a network service or a real database.

## Headline

- **Every open Sprint 2 finding in scope is closed, and independent QA confirms it** (T-035: 0 Blockers, 0 Majors). That covers contracts v1.4, eval set v1.3, API contract v1.1 (T-005's four Majors closed) and all the Phase A Minors.
- **The planner API's first half works end to end offline, with no npm packages** (WP-16 part 1).
  - You can create a plan and watch it stream, read it and its versions back, resume a dropped stream and cancel a run.
  - It runs on the recorded model replies only.
  - It passed a cross-review and a QA gate (PASS WITH MINORS). QA ran all 200 test scenarios through it: 1,799 streamed events and 364 views, all valid against the contract.
- **The planner screens match v1.4.** The emergency button now reads "In India: call [EMERGENCY NUMBER]".
- **The January agent emails and February visit sheet are drafted and QA-checked.** Your Kolkata window (F-28) is in every hospital and agent draft. Drafts only; nobody was contacted.
- **Packages can't be used here.** The organisation's managed policy denies reading `node_modules`. You approved 12 packages (F-27), but the first install showed they can't be loaded. Package work is on hold (C-37); nothing was installed or committed, and nobody tried a workaround.
- **Code:** `main` in `app/` is at **8a85af3**.
  - 96 local commits, every one with the Co-Authored-By line.
  - **1,563 tests** passing; `scripts/check.sh` **10/10**; no remote.
- **Spend:** about **US$110–170 [E]** of US$150–220. US$0 on API calls.

## What each task delivered

| Task | Delivered | Where |
|---|---|---|
| **T-032a** Contracts v1.4 + eval set v1.3 (mj-ai-engineer) | **Contracts:** <br>• one emergency number, India's; <br>• no "we'll prepare your plan" promise in chat or regenerate; <br>• edited superlative options become "Changed by you"; <br>• stored chip and notice text; <br>• progress and error texts; <br>• the hidden explanation enforced by schema; <br>• 85 rule vectors. <br>**Eval set:** 200 scenarios, 638 assertions offline. <br>**App:** adopted, and 9 Minors fixed with failing-before tests. E01's numbers are unchanged | `Sprint-1/planner/`; `app/` |
| **T-032b** Cross-review + API v1.1 + Minors (mj-tech-lead) | **API v1.1:** <br>• chat text is redacted before it is stored (T05-M1); <br>• `PlanView` schema for the browser (T05-M2); <br>• one `emergency_number` (T05-M3); <br>• no-promise chat texts (T05-M4). <br>**Minors fixed:** the provider-response fallback, early Bengali stop, deep-frozen safety settings, SQL bypasses, "no source, no row" | `Sprint-2/api/`; `app/` |
| **T-033** Design pass (mj-product-designer) | Board 05 shows "Changed by you"; no-promise error states; all copy catalogue v1.4 word for word; the emergency button reads "In India: call …"; banner buttons reach 3:1 contrast. Note v1.2.1 | Canvas 1798098395-2582 (private); design note |
| **T-034** Agent outreach + visit sheet (mj-partnerships-lead) | Drafts for FCM, Thomas Cook, Balmer Lawrie and the reserves (honest pre-launch line, F-30); send plan 12–21 Jan; visit sheet. F-28 dates applied to all batch-1 and agent drafts; I diff-checked every file. **IATA status is unconfirmed for every agent** | `Phase-0/outreach-drafts/`; `Phase-0/10-February-Visit-Sheet.md` |
| **T-037** WP-12 + WP-14 (mj-tech-lead) | **Blocked by the managed policy.** Nothing committed. Also found: `license-checker-rseidelsohn` fails the audit bar (1 high, via `tar`; my proposal missed the audit check), and `npm audit signatures` needs another host. Both are on hold | `ops/reports/T-037.md` |
| **T-038** WP-16 part 1 on Node built-ins (mj-tech-lead) | **Endpoints:** P1 (create, streamed), P2, P3, P4 (reads), P15 (resume) and P16 (cancel). They are Web-standard handlers with streaming, plus a thin local `node:http` adapter. <br>**Storage:** an in-memory store behind an interface, so a database can slot in later. <br>**Safety and records:** <br>• the kill switch, read before every model call; <br>• an AI trace on every run (codes and hashes only), including a chosen hospital that couldn't be placed (H-1); <br>• **the server refuses to start without a real, dialable emergency number** (H-3, J-3). <br>**Concurrency:** the concurrency cap holds under simultaneous requests; duplicate requests make one run. <br>**E01 through P1 matches the contract example.** API contract v1.1.1 (docs only) | `app/src/server/api/`; `ops/reports/T-038.md` |
| **QA and reviews** | **T-035** (T-032), **T-036** (design, drafts), **T-039** (cross-review of T-038: ACCEPT WITH FIXES, 18 probes), **T-040** (QA gate on T-038: PASS WITH MINORS; 19 planted breaches, 16 caught by the authors' tests and 18 by QA's own probes) | `ops/reviews/` |

## What QA found and what was fixed

- **T-035:** 0 Blockers, 0 Majors. H-1 and H-3 were fixed in T-038. H-2 goes to WP-16 part 2.
- **T-036:** 1 Major (the emergency button) and 11 Minors. All fixed, except one headline wording, which goes to contracts v1.5.
- **T-039 → T-038 fix pass:** these are fixed:
  - **J-1:** the concurrency slot was taken too late, so three simultaneous requests all got through with a cap of 1;
  - **J-2:** no trace after a code fault;
  - **J-3:** "112 [VERIFY]" or "TBD" could start the server;
  - **J-5 to J-9:** smaller items.

  Two items are routed:
  - **The run budget and abort signal (J-1b) are a hard gate before the first live model call (WP-13).**
  - **The cookie-dropping daily-limit gap (J-4) is a go-live condition before the planner is public** (C-39).
- **T-040, three Minors left, routed in C-40 (one fix pass per task was already used):**
  - **K-1:** bare brackets in a model question can pass the validator. It will refuse them, before WP-16 part 2 or WP-13.
  - **K-2:** an all-zero emergency number like "0000-0000" passes start-up. It will be refused outside tests, before part 2.
  - **K-3:** three regressions the authors' own tests miss. Three tests come with the next API commit.
  - **K-8 decided by me:** if the feature-flag store can't be read, the run counts as "kill switch on", so the answers go to a coordinator, not an error.
- **Still open from earlier, a go-live condition:** some hold notices promise contact, but no enquiry route exists yet (API §12). These plans stay internal until part 2 builds the route.
- **Process notes (honest record):**
  - **T-032b:** one test write outside MedJourney was refused at the start, and not retried.
  - **The designer:** listed file names in a scratch folder outside MedJourney and read none of them.
  - **T-037:** the permission system refused its `ls` and `rm -rf` of `node_modules`. Neither was retried. The leftover `app/.worktrees/T-037/node_modules/` is with you.
  - **T-038:** one read-only `git log` in the T-037 worktree.
  - **T-039:** one sandbox refusal (`/dev/fd` in a `diff`), not worked around.
  - **T-040:** read two status files the harness wrote for its own background commands, outside MedJourney; it wrote nothing there.
  - **`$TMPDIR` writes before C-36:** the npm cache, the gate's eval report and test temp folders. Since C-36, every run sets `TMPDIR` inside the scratchpad.
  - **My own slip:** before FA-9, I made one `node_modules` probe in the scratchpad. It won't be repeated.
  - Nobody used a sandbox override or `allowed_domains`.

## What isn't finished (exact next steps)

1. **Package work (WP-12, WP-14, WP-15, WP-17, WP-13) waits for your decision on how packages can be used** (decision 1). `ops/briefs/T-037.md` is ready.
   - When packages become possible: drop the licence checker in favour of a built-in licence report, decide the sigstore host, then type-check everything built so far.
2. **WP-16 part 2** (chat, regenerate, edits, lock, undo, journey request, delete, claim, enquiry route) needs **contracts v1.5** first. Both can be built on Node built-ins (Sprint 4 proposal).
3. **Hard gates before any live model call (WP-13):**
   - the run budget and abort signal (C-39);
   - K-1;
   - FA-10;
   - your spend approval.
4. **Go-live conditions before the planner is public:**
   - the enquiry route;
   - the cookie-dropping daily limit (J-4);
   - a real database;
   - plus every G1 gate: lexicon breadth, the clinical and Bengali reviews (paused, F-24), counsel's B6 answer, verified hospitals, and 100% coordinator review.
5. **Documents:**
   - landing copy (per-line margins, the six-month re-check claim);
   - T-017 Minors;
   - the Phase-0 README calendar;
   - partner long-list facts from T-034 (T-018).

## Decisions needed from you

| # | Decision | My recommendation |
|---|---|---|
| 1 | **How package-based work happens at all** (still open). Options: <br>(a) ask the policy owner for a scoped exception; <br>(b) build those parts in an environment you control; <br>(c) stay dependency-free longer (a plain server-rendered website would change ADR-001) | **Your call; I'm not pushing it.** Sprint 4 below works either way |
| 2 | **FA-1 (employer position, including the use of employer tools)** (still open) | **Your call.** It is relevant because the managed policy shows this work runs on employer-managed tooling |
| 3 | **Approve Sprint 4** (below) | Approve the package-free plan. Swap in the package items if decision 1 opens a route |

## Founder actions

| # | Action | When |
|---|---|---|
| FA-1 | Employer position (decision 2) | Before any outward step; your call on timing for build spend |
| FA-2 | Trademark quick search | **By Mon 4 Jan** |
| FA-6 | Send batch-1 hospital emails (Kolkata 27 Jan – 6 Feb now in them) | Tue 5 – Thu 7 Jan, after FA-2 |
| FA-17 | Send the agent emails from a business address only (F-30) | 12–21 Jan, after FA-1 and FA-2; hold if no business address by 11 Jan |
| FA-3 | Engage counsel. Add DM-17 trace erasure and its record IDs (J-10) | Week of 11 Jan |
| FA-13 | Verify India's emergency number (112) | **The planner server won't start without a real dialable number** (C-34, J-3) |
| — | Delete `app/.worktrees/T-037/node_modules/` from outside the sandbox; I'll then remove the worktree | Any time |
| FA-11 | Canvas render check: boards 05 (all), 02-E, 06 (notice 5 and the call button), 09-P3, and the headlines on 03 and 08 | 15–20 min |
| FA-14 | Review and test the agent-written code (`app/README.md`, `app/docs/planner-api.md`) | Before any real use |
| FA-10 | Claude API org (only for the live spike) | Later |

## Spend

- **Runs:** 10 specialist runs:
  - T-032a and T-032b;
  - T-033;
  - T-034;
  - T-035 and T-036;
  - T-037 (stopped early);
  - T-038;
  - T-039;
  - T-040.

  Plus 4 small follow-ups resumed in the same agents (the T-033 and T-034 fix passes, the F-28 date edits, the T-038 fix pass), plus my orchestration and reviews.
- **Cost:** about **US$110–170 [E]** of the approved US$150–220. I can't see per-run cost, so this is a band from run sizes, the same method as Sprint 2.
- **No other spend:** US$0 API, no accounts. One package was downloaded by the blocked install attempt; it is unusable and uncommitted.

## Sprint 4 proposal

**Goal:** finish the planner API (part 2) and close its gates on Node built-ins, so that when there is a route for packages, only the toolchain, database and website remain. Real patients still wait for the G1 gates.

### Under the package constraint (what I propose now)

| # | Task | Owner | Needs |
|---|---|---|---|
| 1 | **Contracts v1.5 + eval set v1.4.** The C-34 list (PC-8, PC-10, Q13, Q17, Y-3, the QA nits, a simpler `hdl_lowest_cost`, `ui_emergency_call_india.v1`, the always-shown list), plus: <br>• the K-1 bracket pattern; <br>• a NO_VERSION chat reason (J-11); <br>• a `PlanVersionList` schema; <br>• a dialable synthetic emergency number in the examples; <br>• QA re-check | mj-ai-engineer; QA | — |
| 2 | **WP-16 part 2 on built-ins:** <br>• P5–P14 (chat with the T05-M1 order; regenerate; edits; lock; undo; journey request; delete; claim); <br>• the enquiry route; <br>• H-2; <br>• K-1 to K-3, K-8 and the Nits; <br>• the J-10 erasure rule (pending counsel). <br>Storage stays in memory (optionally a local file store behind the same interface). Cross-review, then QA | mj-tech-lead; mj-ai-engineer; QA | Item 1 |
| 3 | PRD v0.5 and landing-copy sweep (margins, six-month claim, T-017 Minors, Phase-0 calendar), plus QA | mj-ceo / mj-content-writer; QA | — |
| 4 | Partner long-list and `hospitals.csv` updates from batch-1 and agent replies (T-018) | mj-partnerships-lead | Replies (mid-Jan) |

- **Budget:** about **US$110–170 [E]**.
- **Cut order:** item 4, then 3.
- No hiring (F-11). Codebase rules unchanged; no packages (C-37).

### What changes if packages become possible (decision 1)

- **First: WP-12 and WP-14** (`ops/briefs/T-037.md`):
  - a built-in licence report instead of `license-checker-rseidelsohn`;
  - your call on the sigstore host;
  - then type-checking over everything built on built-ins. Expect one type-fix pass.
- **Then a Postgres store behind the existing `PlanStore` interface,** with the constraint tests, `version_reviews`, and the device-scoped idempotency rule (K-3).
- **WP-15 web foundation** (its package batch and the browser-host decision, F-29), then **WP-17 planner UI**.
- **WP-13 live spike** only with FA-10, your spend approval, and the run budget and abort gate built first.
- **Cost:** this adds about US$60–100. WP-15 and WP-17 would likely move to Sprint 5 to stay inside one sprint's budget.
