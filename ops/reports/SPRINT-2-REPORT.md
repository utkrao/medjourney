# Sprint 2 report

Sprint 2 was the AI team's first build sprint (approved F-20). It ran 23–24 Dec 2026, and the build part is complete. Sprint review: Thu 7 Jan 2027. Plan: `Sprint-2/SPRINT-PLAN.md`. Decisions: C-16 to C-30 in `ops/DECISIONS.md`.

> **Reminder: all of this code was written by AI agents.** You need to review and test it before it is used with real people (handbook §4). Nothing in it has touched real data, a real model, a network or a database.

## Headline

- **Phase A of the build plan is done.** WP-01 to WP-11 are built, reviewed and merged on `main` in `app/`.
  - 44 local commits, each ending with the Co-Authored-By line.
  - 1,346 tests, all passing. `scripts/check.sh` passes all 9 steps.
  - No remote, no packages, no network, no API calls.
- **The planner works end to end offline.** A request goes through the safety screen, the candidates, the option generator, a recorded model answer, the validator, the cost engine and the renderer. The result matches the contract's E01 plan exactly, and that is the spike's step 2 with no API spend.
- **Your three QA gates pass** (T-030):
  - the rules: 76/76 test vectors;
  - E01 end to end: 421/421 checks against QA's hand calculation;
  - the eval runner: 198 scenarios, 0 failures. QA planted 5 required breaches of its own, and all were caught.
- **The two Sprint 1 Majors that blocked the build are closed:**
  - **T02-M4:** the model no longer writes any headline, assumption or missing-information sentence. These now come from fixed, reviewed templates.
  - **X-M9:** the streaming events and the plan-change payload now have a contract.
- **Spend:** about US$185–195 [E] across 17 specialist runs, against US$100–200.

## What each task delivered

| Task | Delivered | Where |
|---|---|---|
| T-019 Contracts v1.3 | All QA re-check 1 contract fixes in one pass. Test data zero-filled, plus a rule to keep it synthetic. Headlines and assumption sentences come from templates (C-18). Passport and name redaction gaps closed; logistics text no longer rejected. T-001 gaps filled (in-person visa line, "flights you book" total, move-one-date action, "model was called" check). Tie rule (C-19). E01 numbers unchanged | `Sprint-1/planner/` |
| T-020 Eval set v1.2 | 198 scenarios: 12 new, 17 re-baselined for the tie rule, and all 36 mocks moved to the v1.3 shape | `Sprint-1/planner/evals/` |
| T-021 WP-01, WP-02 | Repository, hooks and local gate. Contracts frozen with a SHA-256 manifest. A closed-list schema checker (29 keywords). Money, dates and IDs. Synthetic-data check. `env.example` (F-21). Per-command hooks (F-22) | `app/` |
| T-022 WP-03, WP-04 | Rules D1–D20 as pure functions (76/76 vectors). Cost engine reproduces all 18 E01 totals and 27 items | `app/src/core/rules`, `cost` |
| T-023 WP-06, WP-07 | Safety screen before redaction; redaction; projections from allow-lists only. Validator V0–V16 with the written precedence. 124/124 screen vectors; the E27 injection fails on exactly the 11 expected codes | `app/src/core/safety`, `projections`, `validator` |
| T-025 WP-05 | Skeleton builder and option generator. Builds `OptionSets.E01` exactly; 194 scenario assertions pass | `app/src/core/generator` |
| T-026 WP-08, WP-10, fixes | Renderer and offline pipeline: E01 and E19 match exactly, and the plan falls back to the coordinator after 3 failed attempts. LLM interface with a record/replay transport (no SDK, no network). Six review findings fixed, each with a regression test | `app/src/core/render`, `src/server/planner`, `src/llm` |
| T-027 WP-09 | Offline eval harness: eval set frozen in `app/evals/v1.2`. 51 PASS, 147 SKIP (each says why: live model, chat route or Bengali text), 0 FAIL. Hard gates all 0. Wired into `check.sh` | `app/evals/` |
| T-024 WP-11 | 49 tables in plain SQL, up and down; append-only triggers; DM-1 to DM-23. Seed converter (synthetic placeholders). **Written, not run** | `app/db/`, `app/scripts/seed/` |
| T-005 API contract v1 | 16 planner endpoints, one schema for every streaming event, the plan-change payload, 11 examples. Closes X-M9 | `Sprint-2/api/` |
| T-003b Copy pass | All 10 planner boards and design note v1.1: catalogue copy word for word, the honest privacy line (F-13), "within 2 business days" (F-15), no hotline, call-back or WhatsApp buttons, and every missing state drawn | Canvas; `Sprint-1/design/planner-ux-notes.md` |
| T-016 Partner long-list | 33 candidates, all CANDIDATE: 6 IATA agents per hub, 5 care providers per hub, 5–6 stays per hub. Shortlist for the January calls: FCM, Thomas Cook, Balmer Lawrie | `Phase-0/09-Service-Partner-Long-List.md`, `Phase-0/partners-longlist.csv` |
| T-017 Re-plan and wording | New PRD-4 §23.0 and §24.0, PRD-5 §D note and README timeline for agent-built delivery. Chat-privacy text matches F-13, and AC-D13 widened. Every reply promise aligned with F-15. Counsel Brief beta date fixed. C8 now says "try to" | `ops/reports/T-017.md` |

## What QA found and what was fixed

- **Review gates.** Every package was reviewed by the other engineering agent, which then built on it (C-16), and passed a QA gate. Cross-review verdicts: all ACCEPT WITH FIXES, with no rework.
- **T-029 (specs, WP-02–04): no Blockers or Majors.** T02-M4 is closed for the build. QA found the cost engine would price an expired hospital package (A-2); this is now fixed.
- **T-030 (WP-05–11): no Blockers or Majors.** 12 Minors.
- **T-031 (documents): X-M9 closed.** Majors found and how they were handled:
  - **T-005, four Majors:**
    - screened chat stored before redaction;
    - the read path can leak the hidden explanation;
    - the emergency number slot;
    - a kill-switch promise with no record behind it.

    These are fixed together with contracts v1.4, before WP-16 (C-28).
  - **T-017, six Majors** (stale dates, reply promises, a hiring line, absolute privacy claims): fixed by me.
  - **T-003b, one Major** (an error state promised a reply when nothing was stored): fixed in the note. The canvas state still needs redrawing.
- **Fixed during the sprint:**
  - X-6 and X-1: the interpreter rule (D5) read the wrong facts;
  - A-2: expired packages were priced;
  - R-3 and R-4: rounding lost the FX rate ID, and an ID formatter could produce invalid IDs;
  - R-1: the gate failed inside git worktrees.

## What isn't finished (exact next steps)

1. **22 Minor findings** (C-30). They go in one focused fix pass as Sprint 3's first task:
   - G-1, G-2: stale and expired data not flagged;
   - N-4: lock-check ordering;
   - W-1 to W-3: a malformed provider response throws; Bengali requests fail late; config is only shallow-frozen;
   - D-1, D-2, B-10, B-11: SQL check bypasses;
   - B-1 to B-5: eval-grader weaknesses;
   - B-8: message expiry on an append-only table.
2. **Contracts v1.4 and eval set v1.3** (mj-ai-engineer, before WP-16/17). The list is in C-27 and C-28: PC-1 to PC-10, the emergency-number slot, the A-1 `if/then`, decision-table vectors, the KD-1/KD-2 wording fixes, and the CONFLICT item. T-005's T05-M1 to M4 go in the same pass.
3. **Canvas:** redraw state 06-N5b (an error with no promise) and board 05 (an edited option becomes "Changed by you"). Also your 15-minute render check of boards 03, 04, 06 and 08 (FA-11): the sandbox blocked rendering, so they were resized by estimate.
4. **Not yet possible:**
   - the SQL hasn't been executed (WP-14 needs FA-9);
   - no live model evals or refusal checks (FA-10);
   - Bengali text isn't in the catalogue yet;
   - the safety lexicon is UNREVIEWED. It has 13 known paraphrase misses, plus a few more families QA found. This is a G1 item with clinical review (FA-8).
5. **PRD v0.5 sweep, Minor:** the single health-reminder text (after counsel), the remaining "pseudonymised inputs" phrases, and tagging future staffed response targets "once staffed".

## Decisions needed from you

| # | Decision | My recommendation |
|---|---|---|
| 1 | **Fix-pass timing and spend.** (a) Two fix passes now, ≈ +US$10–16, probably over US$200. (b) One pass on the 6 that matter most, ≈ +US$5–8. (c) Close Sprint 2 now; the Minors go first in Sprint 3 | **(c).** None of them blocks Phase B. They overlap with contracts v1.4 and the T-005 fixes, which must land before WP-16 anyway, so one pass is cheaper |
| 2 | **Closed-beta (G1) target date.** The documents now say "not before May 2027 [E], date set by you" | Decide after the February hub visits. **Target Jul 2027 [E]**, which fits a Sep launch (F-07). The gates are verified hospitals, counsel's B6 answer, the clinical and Bengali reviews, and a person reviewing every plan |
| 3 | **F-10 vs F-11.** F-10 says the clinical advisor and Bengali reviewer are needed "by mid-Feb 2027"; F-11 paused that | Confirm F-10's date is paused. The reviews stay a hard gate before G1, booked as one-off hourly work when you choose |
| 4 | **Approve Sprint 3** (proposal below) | Approve once FA-9 is done |

Confirmed by me under your decisions; tell me if you want otherwise:
- the planner's hold form asks for email only (F-15);
- one shared IATA agent across both hubs (PRD-4 §29);
- India's emergency number in the "already in India" sentence (C-28).

## Founder actions

| # | Action | When |
|---|---|---|
| FA-2 | Trademark quick search | **By Mon 4 Jan** (batch-1 sends wait for it) |
| FA-6 | Send batch-1 hospital emails | Tue 5 – Thu 7 Jan, after FA-2 |
| FA-3 | Engage counsel. The Counsel Brief has been updated (timeline, l.58 data wording). Please add these questions: the DM-17 metrics-only AI trace rows after erasure; home-care agency registration in WB and MH (T-016); the single health-reminder text and renaming "Talk to a person" to "Ask our team" (C8 v0.3) | Week of 11 Jan |
| **FA-9** | **Allow `registry.npmjs.org` in /sandbox.** The next unlock: Phase B can't start without it | Before Sprint 3 |
| FA-13 | Verify India's emergency number (112) | Before WP-16 |
| FA-11 | Canvas render check (boards 03, 04, 06, 08) | 15–20 min, any time |
| FA-14 | Review and test the agent-written code (`app/README.md` explains how to run the checks) | Before any real use |
| FA-10 | Claude API org with a US$25 limit, key outside the repo, `api.anthropic.com` allowed | Only for the live spike |
| — | Contact the 3 shortlisted IATA agents for their codes in writing (T-016) | 11–24 Jan |

## Spend

- **Runs:** 17 specialist runs:
  - spec fixes: T-019, T-020;
  - builders: T-021 (3 stages), T-022, T-023, T-024, T-025, T-026, T-027;
  - side tasks: T-005, T-003b, T-016;
  - QA gates: T-029, T-030, T-031.

  T-017 and the document fixes were done by me.
- **Cost:** about **US$185–195 [E]** including orchestration, against the approved US$100–200. I can't see per-run cost, so this is a band from run sizes.
- **How it was kept down:**
  - batched work packages;
  - the next builder reviewing the previous package;
  - T-028 dropped;
  - QA fixes moved to Sprint 3 (C-28, C-29, C-30).
- **No other spend:** no API spend (US$0), no packages and no accounts.

## Sprint 3 proposal (needs your approval and FA-9)

**Goal:** turn the offline core into a typed, tested planner API and the start of the website, and close all remaining Sprint 2 findings. Real patients still wait for the human-only gates.

| # | Task | Owner | Needs |
|---|---|---|---|
| 1 | **T-032:** Phase A Minors fix pass + contracts v1.4 + eval set v1.3 + T-005 fixes | mj-ai-engineer, mj-tech-lead; QA re-check | — |
| 2 | **WP-12:** toolchain on: `tsc` strict with 0 errors across Phase A, ESLint, Prettier, ajv agreeing with the checker, licence report (no GPL/AGPL), lockfile, `--ignore-scripts` | mj-tech-lead; CEO reviews `docs/dependencies.md` | **FA-9** |
| 3 | **WP-14:** database runtime (pg + PGlite), the migrations run up and down, `version_reviews` (B-9), constraint tests | mj-tech-lead | FA-9 |
| 4 | **WP-16 part 1:** planner create and read endpoints with streaming, on the replay transport | mj-tech-lead | Items 1–3 |
| 5 | **WP-15:** web foundation (tokens, base components, Storybook, axe) | mj-frontend-engineer; designer review | FA-9 + a browser-download host |
| 6 | Design pass (board 05, state 06-N5b, v1.4 copy) | mj-product-designer | Item 1 |
| 7 | Agent outreach drafts and February visit sheet | mj-partnerships-lead | — |
| 8 | Optional: **WP-13 live spike** (≤ US$25 API spend) | mj-ai-engineer | **FA-10** and your spend approval |

- **Budget:** about **US$150–220 [E]** of AI usage, plus up to US$25 of API spend only if you approve the spike.
- **Cut order if needed:** item 8, then 7, then 5.
- No hiring (F-11). Codebase rules unchanged (F-12, F-21, F-22).
