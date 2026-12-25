# Sprint 14 (AI team): plan: first real journey (G2) and hardening

> **DRAFT written 25 Dec 2026 (F-41), before the move.** Needs the founder's approval before it starts; mj-ceo re-checks it against the latest results first.

Prepared by mj-ceo from `MASTER-PLAN.md` §6.7.3 (Sprint 14). Task IDs are provisional (`S14-01` …); mj-ceo assigns real T-numbers when the sprint is approved and writes a full brief per task from the outlines in §3. **Tied to business dates:** G2 after G1; the external pen test and accessibility audit the founder books.

> **One line.** Support the first real journey when the G2 checklist passes, and harden the product for launch: fix the pen-test and accessibility-audit findings and tune performance.

## 0. Read first (this plan stands alone)

- `MASTER-PLAN.md` §6.7.1, §6.7.3 (Sprint 14), §6.7.7 (pen test row), §8.4, §8.5, §9 (FA-26, FA-28), §10.3 row 14.
- `ops/DECISIONS.md` D4, F-36(3), F-37(5); C-18.
- `Sprint-1/engineering/05-build-plan.md` WP-27 row and §3 (performance budgets); `Sprint-1/engineering/00-founder-setup-checklist.md` B11; `PRD-3-UX-Tech-Data-Partners-Legal.md` §14.0; `PRD-5-Appendices.md` §D (SEC-1, QA-1, PERF-1, CONT-1, NOTIF-2, AI-15, FLT-1); the pen-test and audit reports (from the founder).

## 1. Goal

1. **G2, first real patient travel,** when MASTER-PLAN §8.4 passes and the founder decides; the travel desk tickets manually through the partner agent (D4).
2. **WP-27 part 2:** pen-test findings fixed (SEC-1); accessibility-audit findings fixed (QA-1); Core Web Vitals and Lighthouse tuning (PERF-1).
3. Content and human-translation integration (CONT-1) and the country guides (T-011, a Should item, cut-line item 5).
4. Only if ahead: WhatsApp API (NOTIF-2), coordinator copilot (AI-15), fare-search API (FLT-1); they are cut first if behind.

## 2. Tasks

| ID | Task | Owner | Depends on | Reviews |
|---|---|---|---|---|
| S14-01 | *G2 evidence pack and first-journey support:* the §8.4 checklist with evidence; the journey followed on the dashboard (aggregates only) | mj-ceo with mj-operations-lead | Sprint 13; G2 items | The founder decides G2 |
| S14-02 | **WP-27 part 2:** SEC-1, QA-1, PERF-1 | mj-qa-engineer, mj-tech-lead (with mj-frontend-engineer for UI fixes) | The pen-test and audit reports | Cross-review S14-05; QA S14-06 |
| S14-03 | *CONT-1 content and human-translation integration; T-011 country guides* | mj-content-writer (with mj-frontend-engineer for CMS wiring) | WP-21 CMS; reviewed Bengali | QA copy review S14-06 |
| S14-04 | *Only if ahead:* NOTIF-2, AI-15, FLT-1 | mj-tech-lead, mj-ai-engineer | Spare capacity; FLT-1 needs a provider (to be decided) | Cross-review S14-05; QA S14-06 |
| S14-05 | Cross-review of the fixes (and S14-04 if built) | the engineer who didn't build each part | S14-02, S14-04 | — |
| S14-06 | QA gate for the sprint | mj-qa-engineer | S14-05, fix passes | — |

## 3. Task outlines

**S14-01 G2 evidence pack and first-journey support**
- *Goal:* a clear, evidenced G2 decision for the founder, and a safe first journey.
- *Inputs:* MASTER-PLAN §8.4 (counsel Part A; incorporated company; journey T&Cs with the responsibility table; refund policy; insurance bound; partner-agent agreement; hospital MoU; emergency SOP rehearsed; 24×7 rota; consent forms in use; Razorpay live, margin policy and final prices for paid journeys); S13-04's checklist.
- *Deliverables:* `ops/reviews/G2-readiness.md` with each item's evidence and owner; a first-journey watch list for ops.
- *Acceptance:* every §8.4 item evidenced or marked OPEN with an owner; nothing booked from an AI plan (G-9).
- *Owner / reviews:* mj-ceo with mj-operations-lead; the founder decides. Agents never contact the patient, hospital or agent.

**S14-02 WP-27 part 2: hardening**
- *Goal:* the security and accessibility bars G3 needs (§8.5 "Security", "Website").
- *Inputs:* the external pen-test report and accessibility-audit report (firms the founder booked, checklist B11); PRD-3 §14.0; build plan §3 budgets (LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1, performance ≥ 90, accessibility ≥ 95, marketing JS ≤ 170 KB).
- *Deliverables:* a fix per finding with a test; a findings-to-fixes table; performance tuning with before-and-after numbers.
- *Acceptance:* every pen-test finding fixed or accepted in writing by the founder; every audit finding fixed (WCAG 2.2 AA); Core Web Vitals and Lighthouse targets met.
- *Owner / reviews:* mj-qa-engineer and mj-tech-lead; cross-review, then QA.
- *Rules:* reports may contain sensitive detail: keep them out of public places; no secrets in fix notes.

**S14-03 CONT-1 and T-011 country guides**
- *Goal:* reviewed content and translations in the CMS; country guides for the first-wave markets.
- *Inputs:* PRD-5 §D CONT-1; the content plan; reviewed Bengali entries (Sprint 11); AC-M2, AC-M3; the claims register.
- *Deliverables:* content and translations loaded through the CMS workflow; country guides with sourced facts ([F] with URLs and dates; [VERIFY] where unsettled).
- *Acceptance:* no hype words (AC-M3); every factual claim sourced; Bengali only from reviewed text or human translation; plain language (grade ≤ 8).
- *Owner / reviews:* mj-content-writer; QA copy review. **Cut-line item 5**: first content cut if behind.

**S14-04 Should items, only if ahead:** NOTIF-2 (WhatsApp API; coordinators use WhatsApp Business manually otherwise), AI-15 (coordinator copilot), FLT-1 (fare-search API; the provider is to be decided, §10.3 row 14). Each needs a short ADR, its packages under F-36(1) or a founder approval, and a cross-review and QA gate. Cut first (PRD-5 §D cut line items 1–3).

**S14-05 Cross-review:** the engineer who didn't build each fix reviews it (security fixes reviewed line by line).

**S14-06 QA gate:** per-area verdicts; re-test of each pen-test and audit finding; performance numbers re-measured; copy review of CONT-1 and the guides.

## 4. Order and what runs in parallel

| Wave | Runs | Gate |
|---|---|---|
| A | S14-01 ∥ S14-03; S14-02 as soon as the reports arrive | — |
| B | S14-02 fixes; S14-04 only if ahead | S14-05 |
| C | Fix passes, S14-06, merges; production deploys on the founder's go-ahead | — |

## 5. Founder actions

**Before it starts:** approve Sprint 14; **G2 go** when §8.4 passes; the pen-test and accessibility-audit firms engaged and run (FA-26, booked in June; ≈ ₹2.5 L and ≈ ₹0.75 L, checklist B11).

**During the sprint (MASTER-PLAN §6.7.5, August):** first real journey (G2) once its checklist passes [E]; NABH MVTF application and grievance officer in place for G3 [E] (FA-28); go-ahead for each production deploy (F-36(3)).

## 6. Exit criteria

**Common (§6.7.1)** for every code change.

**Sprint-specific (§6.7.3):** pen-test findings fixed; accessibility-audit findings fixed; Core Web Vitals and Lighthouse targets met; the first journey under way when a patient is ready [E]; QA PASS.

## 7. Gates touched (MASTER-PLAN §8)

- §8.4 G2: decided by the founder on S14-01's evidence.
- §8.5 G3: "Security: pen test fixed" and "Website: §14.0 bar met (… WCAG 2.2 AA audit …)" progressed.
- §8.6: the external pen test and accessibility audit are human-only gates.

## 8. Risks and cut order

| Risk | What we do |
|---|---|
| Pen test or audit booked late | G3 moves (§6.7.7); G1 and G2 don't |
| Many findings | Fix by severity; the founder accepts any residual risk in writing |
| No patient ready for G2 | G2 waits for a real patient; never simulated |

**Never cut:** security fixes, accessibility fixes, G2 safety items. **Cut order (PRD-5 §D):** NOTIF-2, AI-15, FLT-1 first (they only run if ahead), then the country guides (cut-line item 5).

## 9. Budget [E]

- **AI agents ≈ US$120–200** (§6.7.3).
- **Pen test ≈ ₹2.5 L and accessibility audit ≈ ₹0.75 L, one-off** (checklist B11; financial model rows 48–49).
- Planner runtime API within ₹20,000 a month (F-38(8)); ops staff as Sprint 13.

## 10. Rules for every run (founder's setup)

- **Process (F-36(2)):** branch and push → CI → cross-review → QA → at most one fix pass → mj-ceo merges after QA.
- **Git:** `git -c core.hooksPath=app/scripts/hooks …` while F-22 stands, the trailer, `git push origin <branch>`.
- **Packages (F-36(1)):** §6.7.4 names or mj-tech-lead's F-38(5) choices; anything else (for example a WhatsApp or fare-search client) needs the founder.
- **Deploys (F-36(3)):** every production deploy needs the founder's explicit go-ahead.
- **Real data:** agents never read real personal or patient data; they use aggregates and anonymised summaries.
- **Outward steps:** drafts only; no hiring talk beyond F-37(5). If something is refused, stop and report.

## 11. Re-check before starting

1. Sprint 13's beta metrics and incidents; G1 status.
2. G2 checklist status (S13-04); insurance; agreements signed; Razorpay live.
3. Pen-test and audit dates and report delivery.
4. Spare capacity for the Should items (if any).
5. Dates: August 2027 [E], tied to G1 and the firms' dates.
