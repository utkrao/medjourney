# Sprint 1 (AI team): plan

**Status: Proposed, awaiting founder approval.** Prepared by mj-ceo, 23 Dec 2026. Briefs are in `ops/briefs/`.

> **Numbering.** This is the AI team's Sprint 1. The S0–S10 sprints in PRD-4 §23 are the engineers' build sprints. They start when engineers join.

## 1. Goal and dates

**Goal:** make the AI Trip Planner build-ready and start the verified-hospital pipeline, so engineers can build the planner from day one and you can send reviewed batch-1 hospital emails from Tue 5 Jan.

**Dates:** Thu 24 Dec 2026 (or the day you approve) to Wed 6 Jan 2027. Sprint review Thu 7 Jan. If approval comes later, every date moves by the same number of days. Agent runs take hours, not days. The calendar is set by your decisions, my reviews and the batch-1 send window.

## 2. What's in, what waits, and why

- **Critical paths.** The launch depends on the planner and on verified hospital data (PRD-4 §23.1, §29). Development depends on hiring, which only you can do (FA-4).
- **What the AI team can usefully do with no engineers and no repo (F-04):**
  - contracts and tests the AI engineer builds against;
  - the planner screens;
  - the hospital outreach and data-capture pack;
  - the counsel drafts needed for gates G1 and G2;
  - the day-one setup.
- **Gap found while planning.** No table or template holds the **package price range a hospital supplies**. The cost engine and the LOWEST_COST option both use it (Engine Spec §6–7), but it's missing from Data Model v1 §3 and from the data templates. T-002 defines it in the planner contracts, and T-008 adds a template to collect it. Both briefs use the same field list.
- **Re-scoped.** T-003 now covers the **planner's** full flow and all its states, because the planner is the core product and the S4 internal alpha needs them. The quote, dashboard and care-plan screens move to Sprint 2 (new T-015).
- **Narrowed.** T-012 no longer has to produce the full-vs-lean recommendation, because §9 below makes it. Finance applies your choice and builds the spend tracker.
- **Deferred to Sprint 2.** These either need Sprint 1 outputs first or aren't needed before February:
  - T-005 API contract;
  - T-006 frontend specs;
  - T-007 G1 test plan;
  - T-009 SOPs;
  - T-011 country guides;
  - T-015 journey screens (new);
  - T-016 service-partner long-list: IATA agent, care providers, stays (new);
  - T-017 update the PRD timeline to your D-1 choice, if it moves the dates (new).

## 3. Tasks

| ID | Task | Owner | Pri | Deliverable | Acceptance (summary; the brief has the full list) | Depends on |
|---|---|---|---|---|---|---|
| T-002 | Planner contracts v1.1 + week-1 spike runbook | mj-ai-engineer | P0 | `Sprint-1/planner/`: schemas, rules D1–D20 with test vectors, prompts v1, safety lexicons v0, spike runbook | Every JSON file parses. Each schema has an example that validates. Scenario E01 is worked end to end, costs checked by hand. Each of the 20 rules has pass and fail test vectors. Hospital package range defined. API claims cite current docs | — |
| T-001 | Planner eval set v1: ≥100 scenarios with frozen fixtures | mj-ai-engineer | P0 | `Sprint-1/planner/evals/` | ≥100 scenarios validate against the scenario schema. ≥3 scenarios per PRD-2 §11.11 dimension. ≥10 nationalities. Every D-rule and every eval-testable AC-D covered. ≥20 safety or adversarial cases. No invented visa facts | T-002 accepted |
| T-003 | Planner UX: complete flow and states | mj-product-designer | P0 | ≤10 artboards on the canvas + `Sprint-1/design/planner-ux-notes.md` (copy deck and state inventory) | Every screen has all its states. Contrast ≥4.5:1, computed. Status always shown by icon or word plus colour. No real hospitals or prices. Notices match Engine Spec §9 | — (C8 wording from T-010 slots in later) |
| T-008 | Batch-1 outreach and verification pack | mj-partnerships-lead | P0 | `Phase-0/outreach-drafts/batch-1/`, `Phase-0/08-Planner-Data-Capture-Checklist.md`, a new `hospital_packages.csv` template | 8 personalised drafts, using only claims allowed by Outreach Pack §3. Every personal hook has a source. A verification sheet flags conflicting records. LinkedIn notes ≤200 characters. CSVs parse | — (sending needs FA-2) |
| T-010 | Drafts for counsel: pilot consent form, privacy notice, planner notice (C8) | mj-legal-compliance-analyst | P1 | `Phase-0/legal/drafts/` (4 files) | Each file carries the counsel-review banner. C1–C10 mapped. Reading grade ≤8, measured. Every legal statement sourced and dated, none presented as settled. Consistent with D1–D6 and ADR-006 | — |
| T-004 | Engineer day-one pack | mj-tech-lead | P1 | `Sprint-1/engineering/` (5 files) | Setup checklist with owner, dependency and cost [E] per item. Week-1 plan covers SET-1/2/3, AI-0 and DES-2. Conditions for lifting F-04. Capacity re-cut for the team you choose, with sums shown | D-1 |
| T-012 | Budget guardrails: apply your team choice; spend tracker | mj-finance-analyst | P1 | Workbook inputs + new "Spend Tracker" sheet; `Finance/Sprint-1-Budget-Guardrails.md` | Only input cells changed, each listed. Recalculated with 0 errors. Two outputs re-derived by hand. Capital sensitivity table. Hiring triggers tied to KPIs | D-1; FA-7 if available |
| T-014 | QA review: outreach and counsel drafts | mj-qa-engineer | P0 | `ops/reviews/T-014-review.md` | A verdict for each deliverable. Findings give severity, location, evidence and fix. ≥10 source spot-checks | T-008, T-010 |
| T-013 | QA review: planner pack | mj-qa-engineer | P0 | `ops/reviews/T-013-review.md` | All JSON validated by script. ≥5 totals recomputed. Coverage claims counted. Screens checked against the plan schema and the rules | T-001, T-002, T-003 |

## 4. Sequence and parallel runs

| When (target) | Runs in parallel | Gate |
|---|---|---|
| **Wave 1:** Thu 24 – Tue 29 Dec | T-002, T-003, T-008, T-010 | I review each one. T-002 must be accepted before T-001 starts |
| **Wave 2:** Tue 29 Dec – Sat 2 Jan | T-001; T-014 (due Thu 31 Dec); T-004 and T-012 once you've decided D-1 | You have the reviewed batch-1 drafts by Thu 31 Dec |
| **Wave 3:** Sat 2 – Tue 5 Jan | T-013; at most one rework pass per task | — |
| **Close:** Wed 6 – Thu 7 Jan | I integrate the work, update STATUS and DECISIONS, report to you and propose Sprint 2 | Sprint review Thu 7 Jan |

## 5. Independent QA review

| Review | Covers | Why |
|---|---|---|
| T-014 | T-008 outreach drafts, T-010 counsel drafts | Text for hospitals, and legal text patients will read |
| T-013 | T-002, T-001 and T-003 together | Spec-level and safety-relevant. It also checks that the contracts, evals and screens agree with each other |
| My review only | T-004, T-012 | Internal and not user-facing. I re-check the sums and sources myself |

QA has no access to the design canvas. So T-003 must put its full copy and state inventory in the design note, and I check the artboards myself.

## 6. Links to your actions and the critical path

| Your action | Sprint 1 link | Needed by |
|---|---|---|
| FA-2 Trademark quick search | Gates **sending** the T-008 emails (Outreach Pack §1.1) and the logo. Drafting doesn't wait | **Mon 4 Jan** |
| FA-6 Advisor search; batch-1 emails | T-008 is the batch-1 material, reviewed by T-014 | Sends Tue 5 – Thu 7 Jan |
| FA-3 Counsel and contractor briefs | Send the T-010 drafts once you've chosen a firm. Counsel then reviews a draft instead of writing one from scratch | Week of 11 Jan |
| FA-4 Post roles | T-004 gives the setup checklist and week-1 plan. Posting doesn't wait for Sprint 1: post now, for the team you choose in D-1 | Now |
| FA-5 Incorporation | T-004 lists the accounts and contracts that need the company to exist | Before anyone starts work |
| FA-7 Real capital figure | Used by T-012 for runway. Also confirms whether D-1 fits your budget | Before T-012 if possible |
| FA-1 Employer check | No agent task. Do it before any outward step in your name | Before 5 Jan sends |
| FA-8 (proposed) Clinical advisor and native Bengali reviewer | Review the T-002 safety lexicons, the refusal templates and the eval safety and parity cases | Mid-Feb |

**Critical path:**
- **Planner (track A):** T-002 → T-001 → engineers' AI-0 spike (S0) → engine (S3) → internal alpha (S4). Eval set v1 is ready before S4, which frees about 8 points of the AI engineer (PRD-5 §D, AI-8).
- **Hospital data (track B):** T-008 → batch-1 sends (5–7 Jan) → desk meetings → February visits, collecting data with the capture checklist → G1 needs ≥1 verified hospital per hub (Apr); G3 needs ≥2 per hub.
- **Legal (track C):** T-010 → counsel review → G1 needs the privacy notice and C8; G2 needs consent forms in use.

## 7. Risks

| Risk | Effect | Mitigation |
|---|---|---|
| Roles not yet posted (FA-4) | The biggest schedule risk. No spec makes up for missing engineers; every week after mid-January moves launch by about a week (Sprint-0 README) | Post now; Sprint 1 doesn't change hiring |
| Name conflict (R20), or FA-2 not done by 4 Jan | Batch-1 sends slip | Hold the sends, not the drafts. The drafts are easy to re-badge |
| The spike changes the schemas | T-001 fixtures need rework | Versioned schemas; fixtures built from the schema; spike runbook is engineers' first task |
| Accreditation claims conflict (Desun vs Apollo JCI; Fortis Anandapur NABH renewal) | Embarrassing outreach | No accreditation claims in the emails; verification sheet; T-014 review |
| Safety content has no clinical review yet | Lexicons and templates may miss cases | Marked UNREVIEWED; FA-8; covered by T-013 |
| Agents invent facts | Wrong data or claims | Sources required in every brief; my review; QA on everything user-facing |
| Token spend grows | Cost | At most one rework per task; heavy tasks capped; I review before QA |
| QA can't see the canvas | Design defects missed | Copy deck and state inventory in the design note; I read the artboards |
| Legal drafts mistaken for final text | Used with real people too early | Banner on every draft; no use before counsel review |
| D-1 lean moves the launch to about Sep 2027 | PRD dates change | Your decision; PRD edits follow as a Sprint 2 task |

## 8. Cost and effort

- **Runs:** 9 specialist runs, up to 3 rework passes, and my own reviews.
  - Heavy: T-002, T-001, T-003 (large outputs or canvas publishing) and T-013.
  - Medium: T-008, T-010, T-004.
  - Lighter: T-012, T-014.
- **Rough cost:** about **US$50–120 in total (≈ ₹4,000–10,000)** at API list rates [E].
  - Rates: Opus 5.5 costs $4 per million input tokens, $20 per million output tokens and $0.20 per million cache-read tokens [F, Anthropic model price table, cached 3 Nov 2026].
  - Run sizes are my estimate [E]: roughly $2–5 for a light run and $6–15 for a heavy one.
  - On a Claude subscription this shows up as usage, not as a bill.
  - For scale: the financial model budgets ₹20,000 a month for Claude API work from February.
- **Your time:** about 3–4 hours in total.
  - Approve this plan and decide D-1: 30 min.
  - Give the capital figure (FA-7): 15 min.
  - Review and send the batch-1 emails: 1–2 h.
  - Read the sprint review: 30 min.

## 9. Decisions needed from the founder

| # | Decision | My recommendation |
|---|---|---|
| **D-1** | **Full team (₹1.57 Cr) or lean team (₹1.11 Cr) for 2027** (base case, including the ₹4 L reserve) | **Lean, with a pre-agreed trigger to add the frontend engineer and QA after the closed beta.** Reasons and conditions below |
| D-2 | Approve the Sprint 1 scope and spend: 9 runs, ≈ US$50–120 | **Approve.** If you want a smaller sprint, cut T-012 first, then move T-004 to Sprint 2 |
| D-3 | Batch-1 send window | **Send Tue 5 – Thu 7 Jan, and only once FA-2 is clear.** If FA-2 slips, slip the sends, not the drafts |
| D-4 | Add FA-8: find a clinical advisor (~4 h a month) and a native Bengali reviewer by mid-February | **Yes.** The clinical advisor is already budgeted in the model (₹25,000 a month from February). Planner safety review needs both people |

**Why lean (D-1):**
1. **Neither team breaks even in 2027.** In the base case, Dec 2027 reaches 6 paid journeys a month (model, Scenarios sheet). Break-even needs 21 a month with the lean team and 31 with the full team. The extra ₹46 L buys speed, not profit.
2. **Lean needs 29% less capital** (₹1.11 Cr vs ₹1.57 Cr) while demand is still unproven. Interviews were skipped (R23), and the closed beta in April is the first real evidence.
3. **Lean lowers the bar for sustainability by a third** (21 vs 31 journeys a month). That number decides whether 2028 can pay for itself.
4. **The delay costs less than the saving.** Lean launches about 3 months later (model note; PRD-4 §24.2). Shifting the base-case volumes 3 months later costs about ₹9 L of 2027 net revenue [E: 15 fewer journeys × ≈ ₹58,000 average net revenue each]. Lean still comes out roughly ₹37 L ahead. The model uses the same volumes for both teams, so T-012 will model this delay properly.
5. **June is already at risk.** Roles aren't posted yet, and ≥2 verified hospitals per hub has to be built from zero contacts (R22, A5). Partnerships may set the launch date whichever team you choose.

**Conditions for going lean:**
- Keep the **accessibility audit (₹0.75 L)**. The model's lean plan drops it, but PRD-5 §D says accessibility is never cut, and gate G3 requires the audit.
- Cut Should items in the order PRD-5 §D sets, never the quality bar.
- The public launch target moves from the week of 7 Jun to about Sep 2027. That's a material date change. After your decision, PRD-4 §23–24 and the README get updated as a Sprint 2 task.
- Check it against your real capital (FA-7). If you can commit less than about ₹1.11 Cr plus a margin, even lean doesn't fit, and we re-scope.

This differs from PRD-4 §24.2, which recommended the full team (Scenario 2) to launch in June. The self-funding numbers now available change that call.

## 10. Once you approve

1. Start wave 1 the same day: T-002, T-003, T-008 and T-010, in parallel.
2. Start T-004 and T-012 as soon as you've decided D-1.
3. Send you the reviewed batch-1 drafts by Thu 31 Dec.
4. Run the reviews and rework, then report on Thu 7 Jan with the Sprint 2 proposal.
