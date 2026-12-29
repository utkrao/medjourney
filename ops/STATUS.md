# Status Board

Maintained by **mj-ceo**. Updated 29 Dec 2026: **Sprint 5 part A done 29 Dec (F-42, F-43): T-048 hooks, T-049 GitHub Actions, T-053 run-budget gate merged; report `ops/reports/SPRINT-5-PART-A-REPORT.md`; GitHub (`utkrao/medjourney`) is the record.** Earlier: **Sprint 2 closed 24 Dec (F-23); Sprint 3 closed 24 Dec (F-25, F-31); **Sprint 4 closed 25 Dec (F-32, F-35, F-39; report `ops/reports/SPRINT-4-REPORT.md`, handover `ops/reports/SPRINT-4-HANDOVER.md`)**; FA-9 done (F-26); first package set approved (F-27); Kolkata window 27 Jan – 6 Feb (F-28); WP-15 moved to Sprint 4 (F-29)**; Sprint 1 closed 23 Dec. No hiring (F-11); the AI agent team builds everything, including the code in `app/` (F-12). Repository created 24 Dec (F-22); settings template `app/env.example` (F-21).

## Founder actions (only the founder can do these)

| # | Action | Materials | State |
|---|---|---|---|
| FA-1 | Check employer position (outside activity, IP, use of employer tools) | Contractor Brief Q10 | **Decided by the founder 24 Dec (F-33):** use only the Claude account, nothing else from the BCG environment |
| FA-2 | Trademark quick search for "MedJourney" | Counsel Brief §8 | Open. **Needed by Mon 4 Jan**: batch-1 sends wait for it (F-09) |
| FA-3 | Send counsel brief (v2.1) and the T-010 drafts to 2–3 firms | `Phase-0/03-Counsel-Brief.md`, `Phase-0/legal/drafts/`, `Phase-0/05` | Open. Engage counsel in the week of 11 Jan |
| FA-4 | Post roles; send take-home kits | `Sprint-0/01`, `Sprint-0/take-home-kits/` | **Paused (F-11).** Kept for when you decide to hire |
| FA-5 | Incorporation | MASTER-PLAN §9 | Open; **date decided (F-37(6))**. **When:** Start once counsel is engaged; **done by end Feb 2027** |
| FA-6 | Send batch-1 hospital emails yourself | `Phase-0/outreach-drafts/batch-1/` (README pre-send checklist) | Open. Tue 5 – Thu 7 Jan, only once FA-2 is clear (F-09). QA re-check passed; do the README pre-send steps. Mumbai window 9–19 Feb confirmed (F-17). Advisor search paused (F-11) |
| FA-7 | Replace the example capital in the financial model with the real figure | `Finance/MedJourney-Financial-Model.xlsx` (Assumptions!B8) | Open. All runway figures use the ₹1.5 Cr example until then. Decide the ~₹8.9 L of optional plan-3 costs at the same time (F-16) |
| FA-8 | Engage a clinical advisor (reviewer) and a native Bengali reviewer | MASTER-PLAN §9 | **Date decided (F-37(8); sets F-24's date)**. **When:** **April 2027**; their review stays a hard gate before G1 |
| FA-9 | Allow `registry.npmjs.org` in `/sandbox` | `Sprint-1/engineering/05-build-plan.md` §6 | **Done 24 Dec (F-26).** Registry reachable from the sandbox. npm needs `npm_config_cache` set to a sandbox-writable folder (e.g. `$TMPDIR/npm-cache`); never `sudo`/`chown` |
| FA-15 | Go-ahead on the first package list (12 packages) | `app/docs/dependencies.md` (c98f302) | **Done 24 Dec (F-27).** But the organisation's managed policy denies reading `node_modules`, so package work is **on hold** (C-37); see FA-1 and Sprint 3 report decisions 2–3 |
| FA-16 | Choose the Kolkata visit window | `Phase-0/10-February-Visit-Sheet.md` §1.2 | **Done 24 Dec (F-28): Wed 27 Jan – Sat 6 Feb 2027**, then Mumbai 9–19 Feb. The team updates the batch-1 drafts before 5 Jan |
| FA-17 | Send the IATA-agent emails | `Phase-0/outreach-drafts/agents/README.md` | **New.** 12–21 Jan, after FA-1 and FA-2, from a business address. QA T-036 passed (fixes done) |
| FA-18 | Give the GitHub repo URL and confirm the contents before the push (F-34 (3)); keep GitHub Actions on for agent pushes (F-36(2)) | MASTER-PLAN §9 | **Done 25 Dec 2026:** repo `https://github.com/utkrao/medjourney` (private), `main` pushed at 423925d (163 commits; `app/` history ends at ee2d808); the F-41 planning pack followed as ea63265. Keep GitHub Actions on for agent pushes (F-36(2); Sprint 5). |
| FA-19 | Domain and business email (Counsel Brief §8 step 3; checklist B1, B2) | MASTER-PLAN §9 | Planned [E]. **When:** Right after FA-2 clears; by 11 Jan for FA-17 (F-30) |
| FA-20 | AWS account in Mumbai (`ap-south-1`): root user on a hardware key; human access through SSO with MFA (checklist B4). It needs the company PAN or certificate of incorporation | MASTER-PLAN §9 | Hosting decided (F-37(1)); date [E]. **When:** After incorporation, Mar 2027 [E]; before Sprint 8's preview |
| FA-21 | SES sender domain with SPF, DKIM and DMARC (checklist B7) | MASTER-PLAN §9 | Decided (F-37(1)); date [E]. **When:** With FA-20; before Sprint 9 [E] |
| FA-22 | Razorpay application with KYC; counsel confirms the RBI cross-border inward (PA-CB) position | MASTER-PLAN §9 | Decided (F-37(7)); date [E]. **When:** After incorporation, Mar 2027 [E]; live before G2 |
| FA-23 | Hire the ops staff: a coordinator, a travel desk (0.5) and a care coordinator (0.5); set up the 24×7 line | MASTER-PLAN §9 | Decided (F-37(5)). **When:** Role descriptions in Sprint 9 (Apr [E]); hiring May–Jun [E]; **start July 2027** |
| FA-24 | Production deploy go-aheads: first for G1, then for G3 | MASTER-PLAN §9 | Rule decided (F-36(3)). **When:** Jun 2027 [E]; Sep 2027 [E] |
| FA-25 | Claude production workspace and the zero-data-retention decision, with counsel's B6 answer (checklist B6) | MASTER-PLAN §9 | To be decided. **When:** Before G1 (Jun 2027 [E]) |
| FA-26 | Book the external pen test and accessibility audit, about 6 weeks ahead (checklist B11) | MASTER-PLAN §9 | Planned [E]. **When:** Book by Jun 2027 [E] for Jul–Aug |
| FA-27 | Bind insurance (E&O, public liability, cyber) | MASTER-PLAN §9 | Planned [E]. **When:** Before first travel (G2); Jul 2027 [E] |
| FA-28 | G3 legal items: file the trademark (after the A7 clearance opinion), submit the NABH MVTF application, name the grievance officer | MASTER-PLAN §9 | Planned [E]. **When:** Trademark Feb–Mar 2027 [E]; the rest before G3 |
| FA-29 | G2 agreements: partner-agent agreement; hospital MoU | MASTER-PLAN §9 | Planned [E]. **When:** Mar–Jul 2027 [E] |
| — | Delete `app/.worktrees/T-037/node_modules/` from outside the sandbox (BCG environment) | MASTER-PLAN §9 | Open. **When:** Before the move |
| — | Export the canvas boards (PNG, PDF, and SVG or HTML for editable layers) into `design/exports/` | MASTER-PLAN §9 | Open (F-34 (4); `design/README.md`). **When:** **Before losing access to the claude.ai account** (`design/exports/` is empty on 24 Dec) |
| FA-13 | Verify India's emergency number (112) for the "already in India" sentence | MASTER-PLAN §9 | Open. **When:** Before G1 (planner README Q18; Sprint 12, Jun 2027 [E]). The planner server refuses to start without a dialable number (C-34); until then only a zero-filled synthetic value is used (`app/README.md`) |
| FA-14 | Review and test the agent-written code | MASTER-PLAN §9 | Open. **When:** Before G1 (Sprint 12, Jun 2027 [E]) |
| FA-10 | Claude API organisation **in the founder's own account** (terms checked, US$25 Console limit), API key set outside the repo (checklist A4) | MASTER-PLAN §9 | Open; **date decided (F-37(2))**. **When:** **First week of the new setup**, before Sprint 5's WP-13 |
| FA-11 | Look over the canvas boards (render check): boards 05 (all), 02-E, 06 (notice 5 and the call button), 09-P3, headlines on 03 and 08 | MASTER-PLAN §9 | Open. **When:** Before losing canvas access |
| FA-12 | Create `app/.git` and choose how hooks run; name the settings template | — | **Done 24 Dec** (F-21, F-22) |

## Pending for the main session

- ~~Recalculate the financial model~~ **Done 23 Dec** (main session, founder-approved run outside the sandbox): 1,155 formulas, 0 errors; 12/12 expected values match (`ops/reports/T-012.md`).
- T-001 v1.1 and QA re-check 1 done 23 Dec (main session ran them after the CEO's run ended). Sprint 1 closed.

## Decisions awaiting the founder

**Sprint 5 part A (29 Dec, F-43):** decisions for the founder in `ops/reports/SPRINT-5-PART-A-REPORT.md` §8: F-21/F-22 revisit now that CI runs (recommendation: keep both until the founder's setup runs); V-3's severity (recommendation: Minor, a hard item before the first live call); optional branch protection on `main`. Actions: delete `ci-probe-T-049`; check for orphaned `node --test` processes; FA-10 before T-054 part 2.

**Decided 29 Dec (F-42):** the package-free part of Sprint 5 (T-048 hooks, T-049 GitHub Actions, T-053 run-budget gate, with reviews) runs in the current environment in a clone of `utkrao/medjourney`; GitHub is the record from now on. Packages, the database, the Claude adapter and the live AI test wait for the founder's setup.

**As of the Sprint 4 close (25 Dec):** FA-1 is decided (F-33); how packages are used is settled for the founder's own setup by F-36(1). **Decided 25 Dec (F-40):** Sprint 5 approved as in MASTER-PLAN §6.7.3 (with the Sprint 4 changes), to run in the founder's own setup after the move; F-21 and F-22 stay for Sprint 5; the PC-10 limits stay for v1. Still open (MASTER-PLAN §10.2–§10.3): margin policy (C-12); default package (C-05); ADR-004 after the spike; real capital (FA-7); PC-10 revisited after user testing.

Move to the founder's personal GitHub decided 24 Dec (F-34): one repo for the whole folder; Sprint 4 is completed here first (F-35), then wrap-up; the main session pushes once the founder confirms the URL and contents.

FA-1 decided 24 Dec (F-33): Claude account only, nothing else from the BCG environment. The founder is reviewing the package list to decide how package work moves forward.

Sprint 4 approved 24 Dec (F-32): the package-free plan, about US$110–170. Still open: how package-based work happens (BCG managed policy blocks `node_modules`), and FA-1.

Re-plan decided 24 Dec (F-31): option A, then close Sprint 3. Still open: how package-based work happens (BCG managed policy blocks `node_modules`), and FA-1.

Sprint 3 report decisions 1–5 decided 24 Dec (F-27 to F-30).

Sprint 2 report decisions 1, 3 and 4 decided 24 Dec (F-23, F-24, F-25).
- Closed-beta (G1) target: the founder decides after the February hub visits (CEO suggests Jul 2027 [E]).
- WP-13 live spike and its ≤ US$25 API spend: needs FA-10 and a separate approval.
- Any further sandbox host (e.g. the WP-15 browser download host): founder decision when asked.
Still open from before: margin policy (C-12); default package (C-05).

## Done

Sprint 0 (spec-first): hiring pack, design system v1, design canvas, data model v1, planner engine spec, eval set v0, landing copy, data templates, take-home kits. Also: Phase-0 briefs and lists; financial model.

## Sprint 5 (AI team): part A done 29 Dec (F-42, F-43); the rest waits for the founder's setup

Plan: `Sprint-5/SPRINT-PLAN.md` (approved F-40; part A changed by F-42). Report: `ops/reports/SPRINT-5-PART-A-REPORT.md`. Decisions C-52 to C-55, F-43.
- **T-048** (hooks, gate, policy tests in the whole-folder repository): merged 5e4a4a4. **T-049** (GitHub Actions: trailer check, commit secret scan, `check.sh`; `app/` docs): merged 768dbf2. QA **T-055 PASS WITH MINORS**, one fix pass. CI green.
- **T-053** (run budget and abort signal; MASTER-PLAN §8.1 row 1; API v1.2.4): merged f719a03. Cross-review **T-057 Part A ACCEPT WITH FIXES**, one fix pass; QA **T-058 area (a) PASS WITH MINORS**. CI green on 622eb67. V-1 and V-3 must be fixed before the first live call; V-2 with T-052 (C-55).
- Tests 1,805 → 1,995; `check.sh` 10/10; evals unchanged (208 runs, 0 FAIL, hard gates 0). Spend ≈ US$59–95 [E].
- **T-061** (safety fix for QA T-058's V-3, V-1 and V-2's in-memory part; F-44): merged 3c6ac3a with QA **T-062 PASS WITH MINORS** and one fix pass; CI green on 9c67c3f. Tests 2,015. W-2 and W-5 (contract wording) go to the next API commit (v1.2.5) with V-5 and V-7, before T-054 part 2 (C-57). Spend ≈ US$20–28 [E] (the founder accepted up to ≈ US$28).
- **T-063** (API contract v1.2.5 and the W-5/V-7 fail-safe changes; F-45, F-46): merged 714f174 with QA **T-064 PASS WITH MINORS** (3 Nits, routed to the next API commit); CI green on b569858. Tests 2,028. Spend ≈ US$11–15 [E] (C-59).
- **Waits for the founder's setup (F-42(3)):** T-050 (handbook, role files, the 17 F-42 labels in `app/`, first-week cost), T-051 (WP-12 with the type-fix pass), T-052 (WP-14 and the Postgres `PlanStore`, with U-1 (4), V-2), T-054 (adapter, then the live spike after V-1, V-3 and FA-10), and the rest of T-056 to T-060; T-018 if partner replies exist.

## Sprint 4 (AI team): closed 25 Dec (approved F-32; F-33, F-35, F-39)

Plan: `Sprint-4/SPRINT-PLAN.md`. Report: `ops/reports/SPRINT-4-REPORT.md`. **Handover for the move: `ops/reports/SPRINT-4-HANDOVER.md`.** Plan of record: `MASTER-PLAN.md`. Decisions C-41 to C-50.

**`main` at ee2d808:** 162 commits, all with the trailer; **1,805 tests**; `check.sh` 10/10; evals 208 runs (50 PASS, 158 SKIP of which 9 partial, 0 FAIL, hard gates 0). Contracts v1.5.4, eval set v1.4.1, API contract v1.2.3. No remote; no packages. The founder must review and test the code before any real use (FA-14).

| ID | Task | Owner | State | Deliverables |
|---|---|---|---|---|
| T-041 | Contracts v1.5 + eval set v1.4; K-1 validator rule | mj-ai-engineer | **Accepted, merged** (126b418; C-42); QA T-043 PASS WITH MINORS | `Sprint-1/planner/`; `app/` |
| T-044 | Documents sweep (PRD v0.4 Sprint 4 revision, landing copy, Phase-0 calendar, Counsel Brief) | mj-content-writer | **Accepted**; QA T-043 PASS WITH MINORS; fix pass verified by T-046 | PRD-1 to 5; `Sprint-0/06`; `Phase-0/` |
| T-043 | QA re-check of T-041 and T-044 | mj-qa-engineer | **Done** | `ops/reviews/T-043-review.md` |
| T-042a, T-047, T-042b, T-042c | WP-16 part 2 (P5–P14, P17), contracts v1.5.1, API v1.2/v1.2.1 | mj-tech-lead; mj-ai-engineer (T-047) | **Accepted, merged** (ee2d808; C-50) | `app/src/server/`; `Sprint-2/api/` |
| T-045 | Cross-review of WP-16 part 2; contracts v1.5.2 | mj-ai-engineer | **Done:** ACCEPT WITH FIXES (X-1 Major fixed) | `ops/reviews/T-042-cross-review.md` |
| Fix passes 1–3 | X-1 to X-7, N-1 to N-7, Q27; R-1 to R-8; R-9 | mj-tech-lead | **Done** (contracts v1.5.3/v1.5.4, API v1.2.2/v1.2.3) | `ops/reports/T-042c.md` |
| T-046 | QA gate + re-check + confirmation | mj-qa-engineer | **Final verdict PASS** at 07c5666, 0 open findings | `ops/reviews/T-046-review.md` |
| Item 4 (T-018) | Partner long-list and `hospitals.csv` updates | mj-partnerships-lead | **Waiting for replies** (after FA-6, FA-17); nothing invented | `ops/briefs/T-018.md` |

**Routed to the founder's setup:** J-1(b) run budget and abort before WP-13; J-4; T05-m7 go-live (staffing, counsel's consent text, email channel, console view); counsel's J-10/DM-17 answer; X-5 and K-10 loader rules (WP-14, WP-19); PC-10 limits after user testing.

**Spend [E]:** about US$135–200 against US$110–170, over by F-39 (quality first; main was told). US$0 API.

**Next:** the move (F-34; MASTER-PLAN §13), then Sprint 5, **approved 25 Dec (F-40)**, as in MASTER-PLAN §6.7.3 with the Sprint 4 changes listed in the report. It starts once the move and FA-10 are done.

- **Planning pack (F-41, C-51):** draft plans `Sprint-5/` to `Sprint-16/SPRINT-PLAN.md` (Sprint 5 approved under F-40; Sprints 6–16 need approval), Sprint 5 briefs `ops/briefs/T-048.md` to `T-060.md` (T-048, the hooks fix, goes first), note `ops/reports/SPRINT-PLANS-5-16-NOTE.md`.

## Sprint 3 (AI team): closed 24 Dec (approved F-25; re-planned F-31)

Plan: `Sprint-3/SPRINT-PLAN.md`; re-plan `Sprint-3/REPLAN-no-packages.md`. Decisions C-31 to C-40. Report: `ops/reports/SPRINT-3-REPORT.md`. `main` at 8a85af3 (96 commits; 1,563 tests; check.sh 10/10; no remote). FA-9 in effect (F-26); packages approved (F-27) but **unusable under the organisation's managed policy (no reads of `node_modules`), so package work is on hold (C-36, C-37)**. Nothing installed or committed. Kolkata window applied to all drafts (F-28).

| ID | Task | Owner | State | Deliverables |
|---|---|---|---|---|
| T-032a | Contracts v1.4 + eval set v1.3; adopted in `app/`; G-1, G-2, N-4, B-1 to B-5, G-3 | mj-ai-engineer | **Accepted, merged** (3e199fc; C-32); cross-review T-032b ACCEPT WITH FIXES; QA T-035 PASS WITH MINORS | `Sprint-1/planner/`, `app/` |
| T-032b | Cross-review; API contract v1.1 (T05-M1 to M4 closed); W-1 to W-3, D-1, D-2, B-8, B-10, B-11 | mj-tech-lead | **Accepted, merged** (26db580; C-33); QA T-035 PASS WITH MINORS | `Sprint-2/api/`, `app/` |
| T-033 | Design pass: board 05, 06-N5b, v1.4 copy; note v1.2.1 | mj-product-designer | **Accepted.** QA T-036 PASS WITH FIXES; fix pass closed T33-M1 ("In India: call [EMERGENCY NUMBER]") and all Minors and Nits except T33-m5 (catalogue v1.5). Canvas version 1798098395-2582 | Canvas; `Sprint-1/design/planner-ux-notes.md` |
| T-034 | IATA-agent outreach drafts + February visit sheet (drafts only) | mj-partnerships-lead | **Accepted.** QA T-036 PASS WITH FIXES (Minors); fix pass closed all 8. F-28 Kolkata dates applied to these and the batch-1 drafts (CEO diff-checked, C-37). Ready for the founder after FA-1 and FA-2 | `Phase-0/outreach-drafts/agents/`, `Phase-0/10-February-Visit-Sheet.md` |
| T-035 | QA re-check of T-032 | mj-qa-engineer | **Done:** 0 Blockers, 0 Majors, 3 Minors (H-1 to H-3), 6 Nits; routed in C-34 | `ops/reviews/T-035-review.md` |
| T-036 | QA of T-033 and T-034 | mj-qa-engineer | **Done:** 1 Major (T33-M1), 11 Minors, 6 Nits | `ops/reviews/T-036-review.md` |
| T-037 (WP-12 + WP-14) | Toolchain; database runtime | mj-tech-lead | **On hold** (C-36, C-37): packages approved (F-27), but the organisation's managed policy denies reading `node_modules`. No package work until the founder decides. Re-plan for the rest of the sprint: `Sprint-3/REPLAN-no-packages.md` | `ops/reports/T-037.md` |
| T-038 (WP-16 pt 1) | Planner create and read endpoints with streaming (P1–P4, P15, P16), on Node built-ins (F-31) | mj-tech-lead | **Accepted, merged** (8a85af3; C-40). Cross-review T-039 ACCEPT WITH FIXES; QA T-040 PASS WITH MINORS (K-1 to K-3 routed) | `app/src/server/api/`; `ops/reports/T-038.md` |
| T-039 | Cross-review of T-038 | mj-ai-engineer | **Done** | `ops/reviews/T-038-cross-review.md` |
| T-040 | QA gate for WP-16 part 1 | mj-qa-engineer | **Done:** PASS WITH MINORS | `ops/reviews/T-040-review.md` |
| WP-15 | Web foundation | mj-frontend-engineer | Needs a second package batch and a browser-host decision; next in the cut order | — |

**Spend [E]:** 10 specialist runs plus 4 small follow-ups, about US$110–170 including orchestration, of US$150–220. US$0 API. **Next:** the founder's approval of the Sprint 4 proposal (report); open founder decisions: how package-based work happens, and FA-1.

## Sprint 2 (AI team): closed 24 Dec (F-23; approved 23 Dec, F-20)

Plan: `Sprint-2/SPRINT-PLAN.md` (re-sequenced C-29). Report: `ops/reports/SPRINT-2-REPORT.md`. Decisions C-16 to C-30. Sprint review Thu 7 Jan 2027.

**Phase A is built and merged on `main` in `app/`:** 44 commits, all with the trailer; 1,346/1,346 tests; `scripts/check.sh` passes all 9 steps, including the OFFLINE evals. No remote; `core.hooksPath` unset (F-22). The founder must review and test all of it before any use with real people.

| ID | Task | Owner | State | Deliverables |
|---|---|---|---|---|
| T-019 | Contracts v1.3 | mj-ai-engineer | **Accepted** (C-24); QA T-029 PASS WITH MINORS | `Sprint-1/planner/` |
| T-020 | Eval set v1.2 (198 scenarios) | mj-ai-engineer | **Accepted**; QA T-029 PASS | `Sprint-1/planner/evals/` |
| T-021 | WP-01 bootstrap; WP-02 contracts copy, checker, primitives; commits (F-21/F-22) | mj-tech-lead | **Accepted with Minors** (cross-review T-023; QA T-029) | `app/` |
| T-022 | WP-03 rules (76/76) + WP-04 cost (E01 exact) | mj-tech-lead | **Accepted with Minors** (cross-review T-025; QA T-029; X-6/X-1/A-2 fixed in T-026) | `app/src/core/{rules,cost}` |
| T-023 | WP-06 safety/projections + WP-07 validator | mj-ai-engineer | **Accepted with Minors** (cross-review T-026; QA T-030) | `app/src/core/{safety,projections,validator}` |
| T-024 | WP-11 SQL + seed (written, not run) | mj-tech-lead | **Accepted with Minors** (cross-review T-027; QA T-030) | `app/db/`, `app/scripts/seed/` |
| T-025 | WP-05 generator (OptionSets.E01 exact) | mj-ai-engineer | **Accepted with Minors** (cross-review T-026; QA T-030) | `app/src/core/generator` |
| T-026 | Review fixes; WP-10 LLM interface + replay; WP-08 renderer + pipeline (E01 deep-equal) | mj-tech-lead | **Accepted with Minors** (cross-review T-027; QA T-030) | `app/src/{core/render,server/planner,llm}` |
| T-027 | WP-09 eval harness (51 PASS, 147 SKIP with reasons, 0 FAIL; hard gates 0) | mj-ai-engineer | **Accepted with Minors** (QA T-030) | `app/evals/` |
| T-005 | API contract v1 (X-M9 closed) | mj-tech-lead | **Done; QA PASS WITH FIXES.** T05-M1 to M4 are fixed with contracts v1.4 in Sprint 3, before WP-16 (C-28) | `Sprint-2/api/` |
| T-003b | Planner copy pass | mj-product-designer | **Done; QA PASS WITH FIXES.** T3b-M1 fixed in the note by the CEO; canvas state 06-N5b and board 05 (CUSTOM) go to the Sprint 3 design pass | Canvas; `Sprint-1/design/planner-ux-notes.md` v1.1 |
| T-016 | Service-partner long-list (33 candidates) | mj-partnerships-lead | **Accepted** | `Phase-0/09-Service-Partner-Long-List.md`, `Phase-0/partners-longlist.csv` |
| T-017 | Re-plan + wording, plus QA fix pass | mj-ceo | **Done** (QA T-031 Majors fixed; three Minors left for the PRD v0.5 sweep) | `ops/reports/T-017.md` |
| T-029 / T-030 / T-031 | QA gates | mj-qa-engineer | **Done.** 0 Blockers; Majors only in T-005/T-017/T-003b (handled as above) | `ops/reviews/` |
| T-028 | — | — | Dropped (C-29) | — |

**Open Minors (C-30), the first Sprint 3 task:** G-1, G-2, N-4, W-1 to W-3, D-1, D-2, B-1 to B-5, B-8, B-10, B-11.

**Spend [E]:** 17 specialist runs, about US$185–195 including orchestration, against US$100–200 (F-20). No more runs unless the founder chooses fix-pass option (a) or (b).

## Sprint 1 (AI team): closed 23 Dec

Started Wed 23 Dec 2026; review Thu 7 Jan 2027. Plan: `Sprint-1/SPRINT-PLAN.md`. Briefs: `ops/briefs/`. Reports: `ops/reports/`. QA reviews: `ops/reviews/`.

| ID | Task | Owner | State | Deliverables |
|---|---|---|---|---|
| T-002 | Planner contracts + spike runbook | mj-ai-engineer | **v1.2 accepted by CEO** (all T-013 T-002 findings fixed; 74 rule vectors; output probes 17/17). QA re-check pending, together with T-001 v1.1 | `Sprint-1/planner/` · report `ops/reports/T-002.md` |
| T-001 | Planner eval set v1 (139 scenarios, 59 fixtures) | mj-ai-engineer | **v1.1 done** (186 scenarios, 77 fixtures). QA re-check 1: PASS WITH MINORS | `Sprint-1/planner/evals/` · `ops/reports/T-001.md` |
| T-003 | Planner UX: 10 canvas boards + design note | mj-product-designer | **Done**, with known copy fixes moved to Sprint 2 as T-003b (C-15). Don't copy its privacy line or reply-time promises | Canvas (slug ad133a37…), `Sprint-1/design/planner-ux-notes.md` · `ops/reports/T-003.md` |
| T-008 | Batch-1 outreach pack | mj-partnerships-lead | **Done.** QA re-check: PASS, ready to send once FA-2 is clear (F-09) | `Phase-0/outreach-drafts/batch-1/`, `Phase-0/08-Planner-Data-Capture-Checklist.md`, `Sprint-0/planner-data-templates/hospital_packages.csv` · `ops/reports/T-008.md` |
| T-010 | Counsel drafts: pilot consent, privacy notice, C8 | mj-legal-compliance-analyst | **Done.** QA re-check: PASS, ready for counsel (week of 11 Jan). Counsel Brief v2.1 | `Phase-0/legal/drafts/` · `ops/reports/T-010.md` |
| T-004 | Engineering pack → **agent build plan** (A1, F-11/F-12) | mj-tech-lead | **Done** (CEO review) | `Sprint-1/engineering/00`–`05` · `ops/reports/T-004.md` |
| T-012 | Budget guardrails → **plan 3, agent-built** (A1, F-11) | mj-finance-analyst | **Done** (CEO review). Recalculated 23 Dec: 0 errors, expected values match | Workbook, `Finance/Sprint-1-Budget-Guardrails.md` · `ops/reports/T-012.md` |
| T-014 | QA: T-008 and T-010 | mj-qa-engineer | **Done** (review + re-check 1: both PASS) | `ops/reviews/T-014-review.md` |
| T-013 | QA: T-002, T-001, T-003 | mj-qa-engineer | **Re-check 1 done**: T-002 and T-001 both PASS WITH MINORS; open Majors T02-M4 (partial), X-M9 and T-003b carried into Sprint 2 | `ops/reviews/T-013-review.md` |
| T-017a | Timeline and team pointer notes (C-02) | mj-ceo | **Done** | README, PRD-4 §23–24, PRD-5 §D |

## Backlog

| ID | Task | Suggested owner | Priority | Note |
|---|---|---|---|---|
| WP-12 | Toolchain on: `tsc` strict over Phase A, ESLint, Prettier, ajv vs the checker, licence report | mj-tech-lead | P0 | Needs FA-9 |
| WP-14 | Database runtime (pg + PGlite), `version_reviews` (B-9), constraint tests (B-12) | mj-tech-lead | P1 | Needs FA-9 |
| WP-15 | Web foundation (tokens, components, Storybook, axe) | mj-frontend-engineer | P1 | Needs FA-9 and a browser-download host |
| WP-16 | Planner API + streaming, split in two (T-005 Q4) | mj-tech-lead | P1 | After T-032 |
| WP-13 | Live spike (≤ US$25 API spend) | mj-ai-engineer | P1 | Only with FA-10 and founder-approved spend |
| T-009 | SOPs, written for whoever answers (F-11) | mj-operations-lead | P2 | Before G1 |
| T-015 | Request-journey, quote, dashboard and care-plan screens | mj-product-designer | P2 | — |
| T-018 | Target-list and `hospitals.csv` updates; template gaps (T-024) | mj-partnerships-lead | P2 | — |
| T-007 | G1 acceptance test plan | mj-qa-engineer | P2 | Partly covered by WP-09/WP-18 |
| T-011 | Country guides | mj-content-writer | P3 | Cut line |
