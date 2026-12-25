# Sprint 10 (AI team): plan: quotes, payments, travel desk, dashboard; reviewer pack

> **DRAFT written 25 Dec 2026 (F-41), before the move.** Needs the founder's approval before it starts; mj-ceo re-checks it against the latest results first.

Prepared by mj-ceo from `MASTER-PLAN.md` §6.7.3 (Sprint 10). Task IDs are provisional (`S10-01` …); mj-ceo assigns real T-numbers when the sprint is approved and writes a full brief per task from the outlines in §3.

> **One line.** Build the money and travel side of a journey (quotes, Razorpay in test mode, invoices, travel desk, dashboard, emergency panel) and hand the April reviewers a complete review pack.

## 0. Read first (this plan stands alone)

- `MASTER-PLAN.md` §6.7.1, §6.7.3 (Sprint 10), §6.7.6 (critical path, "Safety"), §7 (WP-24, WP-25), §8.3, §8.4, §9 (FA-8, FA-22), §10.2 row 1.
- `ops/DECISIONS.md` D1, D3, D4, P-01, F-19, F-24, F-36(3), F-37(7), F-37(8), F-38(5); C-11, C-12, C-30, C-33.
- `Sprint-1/engineering/05-build-plan.md` Phase C (WP-24, WP-25); `Sprint-1/engineering/00-founder-setup-checklist.md` B5, B6, B10, B12; `PRD-2-Product-Requirements.md` acceptance rows AC-E, AC-F, AC-G2, AC-K, AC-L; `PRD-3-UX-Tech-Data-Partners-Legal.md` §18.2; `Sprint-1/planner/spike-runbook.md` step 10 and M17; `Sprint-1/planner/safety/` (lexicons, notice templates).

## 1. Goal

1. **WP-24:** a full-journey quote, payment links through Razorpay in **test mode** (F-37(7)), invoices with fee and pass-through lines separated; hospital lines never invoiced (AC-L2, D3); no margin figure until the founder sets a margin policy (C-12).
2. **WP-25:** travel desk and booking records with evidence, the patient dashboard, the emergency panel (≤ 2 taps) and the arrival card.
3. **Reviewer pack** for the clinical and Bengali reviewers engaged in April (F-37(8)).
4. **Production environment design** (AWS Mumbai production, Claude production workspace, feature flags, error monitoring), designed only.

## 2. Tasks

| ID | Task | Owner | Depends on | Reviews |
|---|---|---|---|---|
| S10-01 | **WP-24 quotes, payments, invoices** (QUO-1, PAY-1, INV-1, PAY-2) | mj-tech-lead | Sprint 9 (journey request) | Cross-review S10-05; QA S10-07 |
| S10-02 | **WP-25 travel desk, booking records, dashboard, emergency panel, arrival card** (TRV-*, BOOK-1, DASH-*, SAFE-1) | mj-frontend-engineer and mj-tech-lead | Sprint 9 | Cross-review S10-06; design review in S10-06; QA S10-07 |
| S10-03 | *Reviewer pack* | mj-ai-engineer, mj-content-writer | Eval set v2 (Sprint 9); the catalogue | mj-ceo |
| S10-04 | *Production environment design* (ADRs, no production resources) | mj-tech-lead | The preview (Sprint 8) | mj-ceo; the founder can veto the ADRs (F-38(5)) |
| S10-05 | Cross-review of WP-24 | mj-ai-engineer | S10-01 | — |
| S10-06 | Cross-review of WP-25 (the engineer who didn't build each part) and design review (mj-product-designer) | mj-tech-lead / mj-frontend-engineer; mj-product-designer | S10-02 | — |
| S10-07 | QA gate for the sprint | mj-qa-engineer | S10-05, S10-06, fix passes | — |

## 3. Task outlines

**S10-01 WP-24 quotes, payments, invoices**
- *Goal:* a patient can receive a full-journey quote and pay MedJourney's fee and pass-through items in test mode, with correct invoices.
- *Inputs:* PRD-2 Module L (AC-L1–L3); PRD-3 §18.2 (pricing rules; per-line margins only "once the founder sets a margin policy", C-42); P-01 (packages and test ranges); D1, D3; C-12, C-33 (only items paid to MedJourney go on an invoice); checklist B10; F-38(5) (the Razorpay client library chosen by mj-tech-lead with a short ADR).
- *Deliverables:* quote builder; Razorpay payment links and webhook in test mode; invoices (fee vs pass-through); refunds and price variants (PAY-2); tests.
- *Acceptance:* **AC-L1** (quote total = sum of lines), **AC-L2** (a hospital line can't be added to a MedJourney invoice), **AC-L3** (payment status within 1 minute of the webhook); `margin_minor` stays null and no margin figure shows (C-12); test-mode keys only, from the environment.
- *Owner / reviews:* mj-tech-lead; cross-review S10-05, then QA.
- *Rules:* no live payments; no real card or bank data; the founder holds the Razorpay account (FA-22).

**S10-02 WP-25 travel desk, bookings, dashboard, safety panel**
- *Goal:* the ops and patient views for a journey in progress.
- *Inputs:* PRD-2 Modules E, F, K and the safety panel (AC-E1–E3, AC-F1–F4, AC-K1–K2, AC-G2); D4 (flights through an IATA-accredited partner agent); C-11 ("Clearance to fly home" is a milestone row labelled "Hospital decides"); T-015 screens (Sprint 6).
- *Deliverables:* travel desk with booking records and evidence; ticketing guard; dashboard (next action, timeline, travel, budget, messages, payments); conflict banner and change log; emergency panel and arrival card; tests and stories.
- *Acceptance:* **AC-E1** (a hospital-date change recalculates affected items within 5 seconds), **AC-E2**, **AC-E3** (360 px on 3G; critical path under 150 KB [E]); **AC-F1–F4** (no CONFIRMED without evidence; cancelling puts dependents into conflict; status by colour and icon or text; no booking task without a recorded payment); **AC-K1** (no CONFIRMED ticket without PNR, ticket number and payment record), **AC-K2** (no return flight before the logged clinician clearance); **AC-G2** (emergency panel in ≤ 2 taps).
- *Owner / reviews:* mj-frontend-engineer and mj-tech-lead; cross-review by the other engineer and a design review (S10-06), then QA.
- *Rules:* no booking happens from an AI plan (G-9); the system never sets clinical fields (AC-G1's rule).

**S10-03 Reviewer pack**
- *Goal:* everything the clinical and Bengali reviewers need, in one pack, so their review can finish in April and the fix pass runs in May.
- *Inputs:* `Sprint-1/planner/safety/` lexicons and notice templates; refusal templates; eval set v2's marked safety and parity cases; the Bengali glossary and catalogue entries (runbook step 10, M17); the planning buffers (F-19); planner README §12 (known gaps).
- *Deliverables:* `Sprint-10/reviewer-pack/`: a reader's guide, the items to review, how to record findings, and what is out of scope (no medical advice is asked of the planner; reviewers check its refusals and wording).
- *Acceptance:* every item the G1 safety gate needs is in the pack (MASTER-PLAN §8.3); plain language; no real patient data.
- *Owner / reviews:* mj-ai-engineer and mj-content-writer; mj-ceo. The founder sends it to the reviewers (outward step).

**S10-04 Production environment design**
- *Goal:* a reviewed design for production so Sprint 12 can build it quickly once the founder gives the go-ahead.
- *Inputs:* ADR-006; checklist B4, B5 (error monitoring region fixed at creation: EU unless counsel says otherwise), B6 (Claude production workspace and zero data retention, with counsel's B6), B12 (feature flags); F-36(3); F-38(5).
- *Deliverables:* ADRs for production hosting layout, secrets, backups and restore, monitoring, feature flags; a cost note [E]; the list of founder steps.
- *Acceptance:* every choice has a short ADR the founder can veto; personal data stays in India where the service offers it, otherwise the EU with counsel's agreement; **nothing is created in production**.
- *Owner / reviews:* mj-tech-lead; mj-ceo.

**S10-05 Cross-review of WP-24:** mj-ai-engineer checks the quote against the cost engine's totals and labels, invoice separation, the webhook's idempotency, and C-12.

**S10-06 Cross-review and design review of WP-25:** the engineer who didn't build each part reviews it; mj-product-designer checks the screens against T-015 and the design system.

**S10-07 QA gate:** per-area verdicts; every named AC with passing and refused cases; planted breaches (a hospital line on an invoice; a margin figure shown; a ticket confirmed without payment; a return flight before clearance; the emergency panel 3 taps away).

## 4. Order and what runs in parallel

| Wave | Runs | Gate |
|---|---|---|
| A | S10-01 ∥ S10-02 (separate worktrees) ∥ S10-03 (**first**: the reviewers start in April) ∥ S10-04 | — |
| B | S10-05; S10-06 | Fix passes |
| C | S10-07; merges | The founder sends the reviewer pack |

## 5. Founder actions

**Before it starts:** approve Sprint 10; **Razorpay application with KYC** (FA-22; KYC takes weeks [E], checklist B10; counsel confirms the PA-CB position, F-37(7)); **engage the reviewers** (FA-8, April 2027, F-37(8)); the **margin policy before any real quote** (MASTER-PLAN §10.2 row 1, still open).

**During the sprint (MASTER-PLAN §6.7.5, April):** counsel Part B by end April (including B6); verified network building; role descriptions posted [E]; send the reviewer pack to the reviewers.

## 6. Exit criteria

**Common (§6.7.1):** as every build sprint.

**Sprint-specific (§6.7.3):** **AC-L1–L3, AC-K1, AC-K2, AC-F1–F4, AC-E1–E3, AC-G2** (emergency panel in ≤ 2 taps); reviewer pack delivered; QA PASS.

## 7. Gates touched (MASTER-PLAN §8)

- §8.3 G1: the reviewer pack starts the "clinical safety review and native Bengali review" chain (§6.7.6 chain 3).
- §8.4 G2: payments built in test mode; "Razorpay live" comes in Sprint 13.

## 8. Risks and cut order

| Risk | What we do |
|---|---|
| Reviewers engaged late | The fix pass and G1 move one for one (§6.7.7); deliver the pack first in the sprint |
| Razorpay KYC or the PA-CB position slow | Quotes and payments built and tested in test mode; live payments move (§6.7.7) |
| Margin policy still open | `margin_minor` stays null; quotes show "at cost plus our margin" with no figure (C-12, F-30) |

**Never cut:** security, consent, accessibility, the planner hard gates, the reviewer pack. **Cut order [R]:** (1) the arrival card to Sprint 11; (2) refunds and price variants (PAY-2) to Sprint 11 (needed before paid journeys, G2).

## 9. Budget [E]

- **AI agents ≈ US$150–230** (§6.7.3), re-based on measured cost.
- **Claude API:** none planned. Razorpay test mode costs nothing [E]; AWS preview within ₹25,000 a month.

## 10. Rules for every run (founder's setup)

- **Process (F-36(2)):** branch and push → CI runs `app/scripts/check.sh` → cross-review → QA on a SHA → at most one fix pass → mj-ceo merges after QA.
- **Git:** `git -c core.hooksPath=app/scripts/hooks …` while F-22 stands, the trailer, `git push origin <branch>`; never `--no-verify`, force-push or push `main`.
- **Packages (F-36(1)):** §6.7.4 names or mj-tech-lead's F-38(5) choices (the Razorpay client) with a short ADR; recorded first; the install policy and checks.
- **Secrets** (including Razorpay test keys) only in the environment, CI secrets or the cloud secret store; never in files. **Data:** synthetic only.
- **Deploys (F-36(3)):** previews only; **no production resources** (design only).
- **Outward steps:** drafts only (the founder sends the reviewer pack); no hiring talk beyond F-37(5). If something is refused, stop and report.

## 11. Re-check before starting

1. Sprint 9's results: journey request and hub accepted; eval set v2 adopted.
2. Reviewer engagement date and what the reviewers asked for.
3. Razorpay application status; counsel's PA-CB answer.
4. The margin policy: set or still open.
5. Counsel's B6 answer timing (it shapes S10-04's Claude production workspace design).
6. Dates: 12–30 Apr 2027 are earliest dates [E].
