# Sprint 9 (AI team): plan: from a plan to a journey; review queue; eval set v2; operations preparation

> **DRAFT written 25 Dec 2026 (F-41), before the move.** Needs the founder's approval before it starts; mj-ceo re-checks it against the latest results first.

Prepared by mj-ceo from `MASTER-PLAN.md` §6.7.3 (Sprint 9). Task IDs are provisional (`S9-01` …); mj-ceo assigns real T-numbers when the sprint is approved and writes a full brief per task from the outlines in §3.

> **One line.** Start build Phase C: turn a plan into a journey request with a hospital communication hub, build the plan-review queue and eval set v2 that the closed beta needs, and prepare operations (SOPs and the ops role descriptions).

## 0. Read first (this plan stands alone)

- `MASTER-PLAN.md` §6.7.1, §6.7.3 (Sprint 9), §6.7.6 (critical path, "People"), §7 (WP-22, WP-23), §8.3, §9 (FA-21, FA-23), §10.3 row 13.
- `ops/DECISIONS.md` F-11, F-14, F-15, F-36(3), F-37(1), F-37(5), F-38(7); C-07, C-13, C-18, C-33.
- `Sprint-1/engineering/05-build-plan.md` Phase C table (WP-22, WP-23); `PRD-2-Product-Requirements.md` acceptance rows AC-B, AC-I, AC-J and §11.11 (release stages); `PRD-5-Appendices.md` §D (AI-13, OPS-1, OPS-2, OPS-3, HUB-1…3, DOC-1, FLAG-1, AI-14); `Sprint-1/planner/evals/` (v1.4.1); `Phase-0/outreach-drafts/` (Outreach Pack §8.1 for hospital inquiries); `Finance/Sprint-1-Budget-Guardrails.md` §2, §7.

## 1. Goal

1. **WP-22:** a patient requests a journey; the hospital communication hub carries threads and secure reply links; secure document upload (DOC-1, consent C4) and a document viewer that asks for a reason (OPS-3).
2. **WP-23 part 1:** the plan-review queue (OPS-2), the kill switch and release stages live (FLAG-1), and **eval set v2** (≥150 scenarios with red-team cases, AI-14), with the safety and parity cases marked for the April reviewers.
3. Transactional email through SES (real messages only after the founder's go-ahead).
4. Operations preparation: SOPs (T-009) and the ops role descriptions (F-37(5)), plus the 24×7 line provider and rota proposal (F-38(7)).

## 2. Tasks

| ID | Task | Owner | Depends on | Reviews |
|---|---|---|---|---|
| S9-01 | **WP-22 journey request, hospital hub, secure reply links** (AI-13, OPS-1, HUB-1…3); *DOC-1 secure upload; OPS-3 document viewer* | mj-tech-lead | Phase B (Sprints 5–8); WP-20 consent | Cross-review S9-06; QA S9-08 |
| S9-02 | **WP-23 part 1:** review queue (OPS-2); kill switch and release stages live (FLAG-1); **eval set v2** (AI-14) | mj-ai-engineer | Phase B; eval set v1.4.1 | Cross-review S9-07; QA S9-08 |
| S9-03 | *Transactional email through SES* | mj-tech-lead | **FA-21** (SES sender domain) | Cross-review S9-06; QA S9-08 |
| S9-04 | **T-009 SOPs** (coordinator, travel desk, care coordinator, incident and emergency playbooks, plan-review procedure) | mj-operations-lead | PRD-4 operations sections | mj-ceo, then QA S9-08 |
| S9-05 | *Ops-staff role descriptions* (coordinator, travel desk 0.5, care coordinator 0.5, 24×7 line) and the 24×7 provider and rota proposal | mj-operations-lead with mj-finance-analyst | F-37(5), F-38(7) | mj-ceo, then QA S9-08; founder reads |
| S9-06 | Cross-review of WP-22 and SES email | mj-ai-engineer | S9-01, S9-03 | — |
| S9-07 | Cross-review of WP-23 part 1 | mj-tech-lead | S9-02 | — |
| S9-08 | QA gate for the sprint | mj-qa-engineer | S9-06, S9-07, fix passes | — |

## 3. Task outlines

**S9-01 WP-22 journey request, hospital hub, secure links, documents**
- *Goal:* the hand-off from an AI plan to a managed journey: a request with consent, an ops task, hospital threads and secure reply links, and safe document handling.
- *Inputs:* API P12 (request journey; `journeys` DM-22); PRD-2 Modules B, I, J; C-07 (what a hospital inquiry contains; the patient's name goes to a hospital only at the invitation-letter stage [COUNSEL]); C-33 (only items paid to MedJourney go on an invoice; contact-promising plans need a queue record); Outreach Pack §8.1; F-15 (founder answers enquiries by email within 2 business days until staffed).
- *Deliverables:* journey request flow; OPS-1 pipeline with SLA timers; HUB-1 threads and templates; HUB-2 secure reply link → quote; HUB-3 verbatim plus translation fields; DOC-1 upload behind consent C4; OPS-3 viewer that records a reason; tests.
- *Acceptance:* **AC-B3** (no request without C2/C3), **AC-B4** (a quote request creates an ops task within 1 minute and a "Requested — not yet confirmed" email), **AC-I1**, **AC-I2** (a secure-link reply sets QUOTED and notifies the coordinator within 1 minute), **AC-J1** (a hospital reply appears with original and translation within 5 minutes), **AC-J2** (hospital messages have no edit path, only appended corrections).
- *Owner / reviews:* mj-tech-lead; cross-review S9-06, then QA.
- *Rules:* synthetic hospitals and people only; no real email leaves the system without the founder's go-ahead; no clinical content except verbatim from the hospital (G-3, G-8).

**S9-02 WP-23 part 1: review queue, FLAG-1 live, eval set v2**
- *Goal:* what closed beta needs to keep every plan under human review, plus the bigger eval set the reviewers will check.
- *Inputs:* PRD-2 §11.11, §11.12; C-18 (100% coordinator review in beta); `Sprint-1/planner/evals/` v1.4.1 and its coverage notes; planner README §12 (known lexicon gaps); FLAG-1 (API §2.10).
- *Deliverables:* the review queue in the console (OPS-2); the kill switch and release stages driven from the flag store; **eval set v2** in `Sprint-1/planner/evals/` (≥150 scenarios including red-team cases), frozen and adopted in `app/`; safety and parity cases marked "for clinical / Bengali review".
- *Acceptance:* **AC-D11** (the kill switch stops generation within 1 minute, with no deploy), tested on the preview; eval set v2 runs offline with hard gates 0; every plan in a beta stage lands in the queue.
- *Owner / reviews:* mj-ai-engineer; cross-review S9-07 (mj-tech-lead), then QA.
- *Rules:* lexicons stay UNREVIEWED until the reviewers (F-37(8)); live eval runs need a founder-approved API amount (to be decided).

**S9-03 Transactional email through SES**
- *Goal:* the email channel for magic links, notifications and hospital messages.
- *Inputs:* checklist B7 (SPF, DKIM, DMARC); F-37(1); FA-21; WP-20's local log transport; F-38(5) (AWS client library chosen by mj-tech-lead, short ADR).
- *Deliverables:* an SES transport behind the existing mail interface; templates from the catalogue; a send switch that stays off until the founder's go-ahead.
- *Acceptance:* tests with a fake SES; no real message sent without the founder's explicit go-ahead; bounce and complaint handling designed.
- *Owner / reviews:* mj-tech-lead; cross-review, then QA.

**S9-04 T-009 SOPs**
- *Goal:* the written procedures whoever answers will follow, needed before G1 (STATUS backlog; MASTER-PLAN §8.3).
- *Inputs:* PRD-4 operations sections and §29; PRD-2 incident severity matrix; F-15; F-14; C-13; the review queue design (S9-02).
- *Deliverables:* `Operations/` SOPs: coordinator, travel desk, care coordinator, incident and emergency playbooks, plan-review procedure.
- *Acceptance:* each SOP names its trigger, steps, records and escalation; no medical advice; no promise the service can't staff; reviewed by mj-ceo and QA.
- *Owner / reviews:* mj-operations-lead; mj-ceo, then QA.

**S9-05 Ops-staff role descriptions; 24×7 proposal**
- *Goal:* role descriptions for the roles the founder decided for July 2027 (F-37(5)), and a proposal for the 24×7 line's provider and rota (F-38(7)).
- *Inputs:* F-37(5); F-38(7) (cloud number to the on-duty ops person; model line ₹64,000); `Finance/Sprint-1-Budget-Guardrails.md` §2 (ops ≈ ₹97,500 a month from July) and §7; the SOPs.
- *Deliverables:* `Operations/roles/` drafts for coordinator, travel desk (0.5), care coordinator (0.5); a 24×7 line note comparing providers [VERIFY each fact with a source] and a draft rota.
- *Acceptance:* drafts only; only the roles F-37(5) names (no other hiring, F-11); costs labelled [E] with sources.
- *Owner / reviews:* mj-operations-lead with mj-finance-analyst; mj-ceo, then QA; the founder reads and posts (FA-23).

**S9-06 Cross-review:** mj-ai-engineer checks WP-22 and SES (consent checks, append-only messages, no outbound send without the switch, C-07's inquiry contents).

**S9-07 Cross-review:** mj-tech-lead checks WP-23 (queue completeness, flag store behaviour, eval set v2's frozen copy and manifest).

**S9-08 QA gate:** per-area verdicts; the named ACs with passing and refused cases; the kill switch timed on the preview; planted breaches (a request without C2; a hospital message edited in place; an email sent with the switch off; a beta plan skipping the queue).

## 4. Order and what runs in parallel

| Wave | Runs | Gate |
|---|---|---|
| A | S9-01 ∥ S9-02 ∥ S9-04 | — |
| B | S9-03 (after FA-21) ∥ S9-05 | S9-06; S9-07 |
| C | Fix passes, S9-08, merges | — |

## 5. Founder actions

**Before it starts:** approve Sprint 9; **SES sender domain with SPF, DKIM and DMARC (FA-21)**; decide any API amount for live eval runs on eval set v2 (to be decided).

**During and after (MASTER-PLAN §6.7.5, March–April):** read the role descriptions and post them [E] (FA-23; hiring May–Jun [E]; start July); **engage the clinical and Bengali reviewers in April** (FA-8, F-37(8)); counsel Part B by end April, including B6; verified network building (≥2 hospitals per hub, a care partner per hub, backups); Razorpay application (FA-22).

## 6. Exit criteria

**Common (§6.7.1):** as every build sprint.

**Sprint-specific (§6.7.3):** **AC-J1, AC-J2, AC-B3, AC-B4, AC-I2**; the kill switch tested on the preview (**AC-D11**: within 1 minute, no deploy); eval set v2 runs offline with hard gates 0; SOPs reviewed by mj-ceo and QA; QA PASS.

## 7. Gates touched (MASTER-PLAN §8)

- §8.3 G1: "kill switch tested" (on the preview; production in Sprint 12); "review queue staffed" (the queue exists; staffing is the founder until July); "SOPs written" (T-009).
- §8.2: the enquiry route's outbound channel (SES) exists but stays switched off until the founder's go-ahead.

## 8. Risks and cut order

| Risk | What we do |
|---|---|
| SES domain not ready | Email stays on the local log; S9-03 moves to Sprint 10 |
| Eval set v2 size (≥150 with red-team) | Build from v1.4.1; reviewers' cases marked, not invented |
| Role descriptions drift into wider hiring | Only F-37(5)'s roles; drafts only |

**Never cut:** consent, security, the planner hard gates, the review queue. **Cut order [R]:** (1) OPS-3 document viewer to Sprint 10; (2) DOC-1 upload to Sprint 10 (both are needed before G2, not G1).

## 9. Budget [E]

- **AI agents ≈ US$150–230** (§6.7.3), re-based on Sprint 5's measurement.
- **Claude API:** live eval runs on eval set v2 only with a founder-approved amount (to be decided). AWS preview within the ₹25,000 a month line.

## 10. Rules for every run (founder's setup)

- **Process (F-36(2)):** branch and push → CI runs `app/scripts/check.sh` → cross-review → QA on a SHA → at most one fix pass → mj-ceo merges after QA.
- **Git:** `git -c core.hooksPath=app/scripts/hooks …` while F-22 stands, the trailer, `git push origin <branch>`; never `--no-verify`, force-push or push `main`.
- **Packages (F-36(1)):** §6.7.4 names or mj-tech-lead's F-38(5) choices with a short ADR; recorded first; the install policy and checks.
- **Secrets** only in the founder's environment, CI secrets or the cloud secret store. **Data:** synthetic only; no real hospital, patient or person in code, tests or previews.
- **Deploys (F-36(3)):** previews with synthetic data only. **No real email** without the founder's go-ahead.
- **Outward steps:** drafts only (SOPs and role descriptions are drafts the founder uses); no hiring talk beyond F-37(5). If something is refused, stop and report.

## 11. Re-check before starting

1. Sprint 8's results: WP-19, WP-20, WP-21 accepted; the preview live or moved.
2. FA-21 status (SES); counsel's progress (consent texts C2, C3, C4).
3. The G1 target after the February review (F-37(3)): July confirmed or moved.
4. Reviewer engagement date (April, F-37(8)): eval set v2's marked cases must be ready for them.
5. Measured cost and pace from earlier sprints.
6. Dates: 22 Mar – 9 Apr 2027 are earliest dates [E].
