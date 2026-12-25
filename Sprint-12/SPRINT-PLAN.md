# Sprint 12 (AI team): plan: G1 readiness

> **DRAFT written 25 Dec 2026 (F-41), before the move.** Needs the founder's approval before it starts; mj-ceo re-checks it against the latest results first.

Prepared by mj-ceo from `MASTER-PLAN.md` §6.7.3 (Sprint 12). Task IDs are provisional (`S12-01` …); mj-ceo assigns real T-numbers when the sprint is approved and writes a full brief per task from the outlines in §3. **Tied to business dates:** G1 in July 2027 (F-37(3)).

> **One line.** Make every closed-beta (G1) condition true by the end of June: production on AWS Mumbai (only with the founder's go-ahead), the go-live conditions, legal pages, security baseline, ops training, and a G1 acceptance run.

## 0. Read first (this plan stands alone)

- `MASTER-PLAN.md` §6.7.1, §6.7.3 (Sprint 12), §6.7.6, §8.2, §8.3, §8.6, §9 (FA-13, FA-14, FA-24 to FA-26), §10.3 rows 4, 5, 10, 11.
- `ops/DECISIONS.md` F-13, F-15, F-24, F-36(3), F-37(3), F-37(5), F-38(1)–(3), F-38(5), F-38(8); C-33, C-34, C-39 (J-4), C-44 (enquiry route).
- `Sprint-2/api/api-contract-v1.md` §12 (go-live conditions T05-m7, J-4); `Sprint-7/qa/G1-acceptance-plan.md` (T-007); `Sprint-10/` production design ADRs; `Phase-0/legal/drafts/`; `Operations/` SOPs (Sprint 9); `Sprint-1/engineering/00-founder-setup-checklist.md` B5, B6, B11, B12.

## 1. Goal

Every item in MASTER-PLAN §8.3 checked with evidence, every go-live condition in §8.2 met, QA's G1 readiness report PASS, and the founder's G1 go.

## 2. Tasks

| ID | Task | Owner | Depends on | Reviews |
|---|---|---|---|---|
| S12-01 | *Production environment* on AWS Mumbai: real database, Claude production workspace, feature flags, monitoring; deployed only with the founder's go-ahead | mj-tech-lead | Sprint 10 design; **FA-24**; FA-25 | Cross-review S12-08; QA S12-09 |
| S12-02 | *Go-live conditions* (§8.2): enquiry route staffed and switched on; J-4 server-side key for the anonymous daily limit (design decided by mj-ceo, API §12); bot check; kill switch tested in production | mj-tech-lead | S12-01; counsel's C1 text | Cross-review S12-08; QA S12-09 |
| S12-03 | *Legal pages for beta:* privacy notice and C8 live after counsel review; beta T&Cs | mj-legal-compliance-analyst drafts; counsel finalises | Counsel's B6 answer and review (F-13) | QA S12-09 (copy and placement) |
| S12-04 | **WP-27 part 1:** security baseline, staff MFA, restore drill | mj-tech-lead | S12-01 | Cross-review S12-08; QA S12-09 |
| S12-05 | *Training material* for the ops staff, from the SOPs | mj-operations-lead | SOPs (Sprint 9) | mj-ceo |
| S12-06 | *G1 acceptance run* of the T-007 plan and a **G1 readiness report** | mj-qa-engineer | S12-01 to S12-05, S12-07 | mj-ceo, then the founder |
| S12-07 | *Verified-data check:* ≥1 verified hospital per hub; no stale records | mj-partnerships-lead (checklist) with the founder (data) | WP-19 in production; the founder's data entry (F-38(3)) | mj-ceo |
| S12-08 | Cross-review of the production set-up, go-live code and WP-27 part 1 | mj-ai-engineer | S12-01, S12-02, S12-04 | — |
| S12-09 | QA gate: production set-up and go-live conditions | mj-qa-engineer | S12-08, fix passes | — |

## 3. Task outlines

**S12-01 Production environment**
- *Goal:* the environment the closed beta runs on.
- *Inputs:* Sprint 10's ADRs; ADR-006; checklist B4–B6, B12; F-36(3); F-38(5) (error monitoring region: EU unless counsel says otherwise); FA-25 (Claude production workspace and zero data retention, with counsel's B6).
- *Deliverables:* production infrastructure as code; database with backups; secrets in the cloud secret store; monitoring and alerting; the production AI spend cap enforced (interim ₹20,000 a month until set, F-38(8); at the cap the planner hands over to "a coordinator will help you"); a runbook.
- *Acceptance:* **no production deploy without the founder's explicit go-ahead** (FA-24), recorded; restore tested (with S12-04); the cap's hand-over tested.
- *Owner / reviews:* mj-tech-lead; cross-review, then QA.
- *Rules:* agents create no accounts; real personal data only after the go-ahead and only in production; agents never read real user data.

**S12-02 Go-live conditions**
- *Goal:* the §8.2 conditions before the planner is publicly reachable.
- *Inputs:* API §12 (T05-m7: (a) someone answers enquiries, the founder by email within 2 business days until staff start, F-15; (b) counsel's contact-consent C1 text; (c) an outbound channel through SES approved by the founder; (d) the console view of enquiries); C-39 (J-4: a server-side key for the anonymous daily limit; the design is mj-ceo's decision); F-38(5) (bot check chosen by mj-tech-lead with a short ADR); FLAG-1.
- *Deliverables:* the enquiry route switched on with C1 set and the console view; the J-4 key; the bot check; a production kill-switch test record.
- *Acceptance:* every T05-m7 part true; a cookie-dropping client can't bypass the daily limit; **AC-D11** in production (within 1 minute, no deploy).
- *Owner / reviews:* mj-tech-lead; cross-review, then QA.

**S12-03 Legal pages for beta**
- *Goal:* the privacy notice, the C8 planner notice and beta T&Cs live, as counsel approved them.
- *Inputs:* `Phase-0/legal/drafts/` (T-010); counsel's B6 answer and review (F-13); PRD-3 §15.4.
- *Deliverables:* final pages from counsel's text; version records matching the consent records.
- *Acceptance:* only counsel-approved text is published; versions match `c8_text_version` and the consent records.
- *Owner / reviews:* mj-legal-compliance-analyst drafts (marked for counsel; not a lawyer); counsel finalises; QA checks placement and copy.

**S12-04 WP-27 part 1**
- *Goal:* the security baseline for real users.
- *Inputs:* `Sprint-1/engineering/01-security-baseline.md`; PRD-4 §29; checklist B4.
- *Deliverables:* staff MFA enforced; audit logs; secrets rotation notes; a restore drill with its record.
- *Acceptance:* restore drill passed and timed; staff MFA can't be skipped; audit logs append-only.
- *Owner / reviews:* mj-tech-lead; cross-review, then QA.

**S12-05 Training material:** from the SOPs, a short course and checklists for the coordinator, travel desk and care coordinator starting in July (F-37(5)); plan-review practice on synthetic plans; mj-ceo reviews.

**S12-06 G1 acceptance run and readiness report**
- *Goal:* evidence for every §8.3 item.
- *Inputs:* T-007's plan; MASTER-PLAN §8.3; the human-only gates (§8.6).
- *Deliverables:* `ops/reviews/G1-readiness.md`: each G1 item, its evidence, PASS or OPEN, and who must act.
- *Acceptance:* every item has evidence or a named owner; human-only items (founder review and testing FA-14, counsel sign-off, reviewers, 112 verified FA-13, staffed review queue) marked as the founder's or counsel's.
- *Owner / reviews:* mj-qa-engineer; mj-ceo, then the founder.

**S12-07 Verified-data check**
- *Goal:* confirm ≥1 verified hospital per hub (one-hub start allowed, F-38(2)) and no stale records.
- *Inputs:* WP-19's stale-data report; F-38(3) (the founder enters and verifies real data; agents never handle real data).
- *Deliverables:* a checklist (mj-partnerships-lead) the founder runs in production; the founder shares only counts per hub and the stale-data report's totals.
- *Acceptance:* the counts meet §8.3; no agent reads real hospital records. **How this check is done is to be decided** (MASTER-PLAN §6.7.3 names mj-partnerships-lead; F-38(3) keeps real data away from agents).
- *Owner / reviews:* mj-partnerships-lead and the founder; mj-ceo.

**S12-08 Cross-review:** mj-ai-engineer checks production configuration (no test-only settings such as `allow_synthetic_emergency_number`; the emergency number set after FA-13; the cap), go-live code and WP-27 part 1.

**S12-09 QA gate:** per-area verdicts; planted breaches on copies (a test-only setting in production config; the enquiry route on without C1; the daily limit bypassed without a cookie; MFA skippable).

## 4. Order and what runs in parallel

| Wave | Runs | Gate |
|---|---|---|
| A | S12-01 (built, deployed only after FA-24) ∥ S12-03 ∥ S12-05 ∥ S12-07 checklist | — |
| B | S12-02 ∥ S12-04 | S12-08 |
| C | Fix passes, S12-09 | — |
| D | S12-06 G1 acceptance run and report | mj-ceo, then the founder's G1 go |

## 5. Founder actions

**Before it starts:** approve Sprint 12; the **default package** when none is chosen (ESSENTIAL is provisional; MASTER-PLAN §10.2 row 2, needed before G1); **production go-ahead (FA-24)**; **FA-13** verify India's emergency number (112); **FA-14** review and test the code; **FA-25** Claude production workspace and the zero-data-retention decision, with counsel's B6 answer (to be decided); **beta invitees**: 20–30 invited users from the first-wave markets (F-38(1)); who they are is to be decided; **book the pen test and accessibility audit about 6 weeks ahead** (FA-26, for Jul–Aug); ops staff hired to start in July (FA-23); insurance quotes final.

**During the sprint:** enter and verify real hospital data in production through WP-19 (F-38(3)); answer enquiries by email within 2 business days until staff start (F-15); approve SES sending for the enquiry route.

**At the end:** the **G1 go** (or not) on QA's readiness report.

## 6. Exit criteria

**Common (§6.7.1):** as every build sprint.

**Sprint-specific (§6.7.3):** every item in MASTER-PLAN §8.3 checked with evidence; every go-live condition (§8.2) met; QA's G1 readiness report PASS; the founder's G1 go.

## 7. Gates touched (MASTER-PLAN §8)

- §8.2: all go-live conditions (enquiry route staffed, J-4 key, real database, every G1 gate).
- §8.3 G1: kill switch tested in production; privacy notice and C8 live after counsel; beta T&Cs; counsel's B6; India's emergency number verified; founder review and testing; ≥1 verified hospital per hub; review queue staffed.

## 8. Risks and cut order

| Risk | What we do |
|---|---|
| Counsel's B6 or the review of the privacy notice and C8 late | G1 waits (F-13); nothing goes live without it |
| Incorporation, AWS or production late | G1 moves (§6.7.7) |
| No verified hospital in one hub | G1 opens with the ready hub (F-38(2)) |
| Ops staff not hired by July | G1 starts at low volume with the founder reviewing every plan (PRD-4 §29) |

**Never cut:** every G1 item, security, consent, accessibility. **Cut order [R]:** only training polish (S12-05 detail) may move into Sprint 13's onboarding.

## 9. Budget [E]

- **AI agents ≈ US$100–180** (§6.7.3), re-based on measured cost.
- **Production:** AWS within the financial model's line (₹25,000 a month was the preview figure; production cost from S10-04's estimate [E]); **planner runtime API from G1 within the ₹20,000 a month cap** (F-38(8)).
- **Claude API for live G1 acceptance runs:** a founder-approved amount (to be decided).

## 10. Rules for every run (founder's setup)

- **Process (F-36(2)):** branch and push → CI runs `app/scripts/check.sh` → cross-review → QA on a SHA → at most one fix pass → mj-ceo merges after QA.
- **Git:** `git -c core.hooksPath=app/scripts/hooks …` while F-22 stands, the trailer, `git push origin <branch>`; never `--no-verify`, force-push or push `main`.
- **Packages (F-36(1)):** §6.7.4 names or mj-tech-lead's F-38(5) choices with a short ADR; the install policy and checks.
- **Secrets:** only in the cloud secret store, CI secrets or the founder's environment.
- **Deploys (F-36(3)):** **every production deploy needs the founder's explicit go-ahead.** Previews stay synthetic.
- **Real data:** agents never read real personal, patient or hospital records; they work from aggregates and counts the founder shares.
- **Outward steps:** drafts only; counsel finalises legal text; no hiring talk beyond F-37(5). If something is refused, stop and report.

## 11. Re-check before starting

1. Sprint 11's results: reviewer fix pass accepted; eval set v2 hard gates with reviewed cases; DPDP features.
2. Counsel: B6 answer, privacy notice and C8 review, beta T&Cs, C1 contact-consent text.
3. G1 date (July, F-37(3)) and one-hub start (F-38(2)).
4. FA-13, FA-14, FA-24, FA-25 status; beta invitee list.
5. The production AI cap: still ₹20,000 a month, or set from the spike and beta forecasts (F-38(8)).
6. Dates: 1–30 Jun 2027 [E], tied to G1.
