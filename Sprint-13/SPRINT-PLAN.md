# Sprint 13 (AI team): plan: closed beta (G1), ops staff start, G2 preparation

> **DRAFT written 25 Dec 2026 (F-41), before the move.** Needs the founder's approval before it starts; mj-ceo re-checks it against the latest results first.

Prepared by mj-ceo from `MASTER-PLAN.md` §6.7.3 (Sprint 13). Task IDs are provisional (`S13-01` …); mj-ceo assigns real T-numbers when the sprint is approved and writes a full brief per task from the outlines in §3. **Tied to business dates:** G1 and the ops staff in July 2027 (F-37(3), F-37(5)).

> **One line.** Run the closed beta safely, with a person reviewing every plan, as the ops staff start; and prepare everything the first real journey (G2) needs.

## 0. Read first (this plan stands alone)

- `MASTER-PLAN.md` §6.7.1, §6.7.3 (Sprint 13), §6.7.7, §8.3, §8.4, §9 (FA-22, FA-27, FA-29), §10.2 row 1, §10.3 rows 2 and 3.
- `ops/DECISIONS.md` F-11, F-14, F-15, F-36(3), F-37(3), F-37(5), F-37(7), F-38(1), F-38(2), F-38(7), F-38(8); C-12, C-18.
- `ops/reviews/G1-readiness.md` (Sprint 12); `Operations/` SOPs and training material; `PRD-4-MVP-Plan-and-Operations.md` §25 (KPIs) and §29 (gates); `PRD-2-Product-Requirements.md` I.1 (incident severity matrix).

## 1. Goal

1. G1 runs from July 2027 on the founder's go: 20–30 invited users from first-wave markets (F-38(1)); one hub first if only one has a verified hospital (F-38(2)); every plan reviewed by a person (C-18).
2. Ops staff start with the 24×7 line on a written rota (F-37(5), F-38(7)).
3. Beta monitoring and fixes; at least 2 weeks of beta metrics recorded.
4. The G2 checklist (MASTER-PLAN §8.4) complete or dated.

## 2. Tasks

| ID | Task | Owner | Depends on | Reviews |
|---|---|---|---|---|
| S13-01 | *Open G1:* release stage 1 through the flag store, only on the founder's G1 go (a production change) | mj-tech-lead | Sprint 12; **the founder's G1 go**; FA-24 | mj-ceo checks the change record |
| S13-02 | *Ops onboarding:* SOP walk-through, plan-review practice, the 24×7 rota in use | mj-operations-lead | Staff in post (FA-23) | mj-ceo |
| S13-03 | *Beta monitoring and fixes* (all roles): quality metrics, coordinator edit rate, incidents, cost per plan; one fix pass per batch of findings | mj-ceo (triage); owners by area | S13-01 | Cross-review, then QA, then mj-ceo merges (per fix) |
| S13-04 | *G2 preparation, drafts:* journey T&Cs with the responsibility table, refund policy (counsel A2), partner-agent agreement and hospital MoU drafts for counsel, emergency SOP rehearsal plan, consent forms in use | mj-legal-compliance-analyst, mj-operations-lead, mj-partnerships-lead | Counsel Part A | mj-ceo; counsel |
| S13-05 | *WP-24 live:* Razorpay live mode for paid journeys, only with the founder's go-ahead | mj-tech-lead | FA-22 approved; margin policy and prices set | Cross-review S13-06; QA S13-06 |
| S13-06 | Cross-review and QA of S13-05 and each beta fix batch | mj-ai-engineer (cross-review); mj-qa-engineer (QA) | S13-03, S13-05 | — |

## 3. Task outlines

**S13-01 Open G1**
- *Goal:* the closed beta switched on safely.
- *Inputs:* QA's G1 readiness report; FLAG-1 release stages (PRD-2 §11.11); F-38(1), F-38(2).
- *Deliverables:* the stage-1 flag change, invite handling for 20–30 users, a change record.
- *Acceptance:* only invited users reach the planner; every plan lands in the review queue; kill switch on standby; the AI cap enforced (F-38(8)).
- *Owner / reviews:* mj-tech-lead; mj-ceo. **Production change only on the founder's explicit go** (F-36(3)).

**S13-02 Ops onboarding**
- *Goal:* the coordinator, travel desk (0.5) and care coordinator (0.5) work from the SOPs from day one (F-37(5)).
- *Inputs:* SOPs (Sprint 9), training material (Sprint 12), the 24×7 rota (F-38(7)).
- *Deliverables:* an onboarding checklist and a first-two-weeks plan; an incident drill on synthetic data.
- *Acceptance:* each person has run a synthetic plan review and an incident drill; the rota is written down.
- *Owner / reviews:* mj-operations-lead; mj-ceo. (Agents prepare material; people are managed by the founder.)

**S13-03 Beta monitoring and fixes**
- *Goal:* keep the beta safe and learn from it.
- *Inputs:* the metrics dashboard (Sprint 11); PRD-4 §25; PRD-2 I.1 severity matrix; incident records.
- *Deliverables:* a weekly beta note (aggregates only); fix batches through the normal gate.
- *Acceptance:* 100% plan review; at least 2 weeks of metrics recorded; no unresolved Sev-1 or Sev-2; cost per plan tracked against ₹25.
- *Owner / reviews:* mj-ceo triages; owners fix; cross-review, then QA, then mj-ceo merges; production deploys need the founder's go-ahead.
- *Rules:* **agents work from aggregates and anonymised incident summaries the founder or ops share; they never read real personal or patient data.**

**S13-04 G2 preparation (drafts)**
- *Goal:* every G2 item ready or dated.
- *Inputs:* MASTER-PLAN §8.4; PRD-4 §29; counsel Part A (A1, A2, A3, A8, A9 at minimum); the responsibility split (`PLAN-v2-Full-Service.md`); D4 (the IATA partner agent).
- *Deliverables:* drafts marked for counsel: journey T&Cs with the responsibility table, refund policy, partner-agent agreement, hospital MoU; an emergency SOP rehearsal plan; consent forms; a G2 checklist with owners and dates.
- *Acceptance:* nothing presented as legal advice (drafts for counsel; the analyst is not a lawyer); every G2 item has an owner and a date.
- *Owner / reviews:* mj-legal-compliance-analyst, mj-operations-lead, mj-partnerships-lead; mj-ceo; counsel finalises; the founder signs (FA-29).

**S13-05 WP-24 live payments**
- *Goal:* real payments for the first paid journeys.
- *Inputs:* WP-24 (test mode, Sprint 10); FA-22 (Razorpay approved; counsel's PA-CB position); the margin policy (MASTER-PLAN §10.2 row 1) and final prices (§10.3 row 2).
- *Deliverables:* live configuration behind a flag; reconciliation checks; a runbook.
- *Acceptance:* hospital lines never invoiced (AC-L2); payment status within 1 minute of the webhook (AC-L3); live keys only in the secret store; **switched on only with the founder's go-ahead**.
- *Owner / reviews:* mj-tech-lead; cross-review and QA (S13-06).

**S13-06 Cross-review and QA:** mj-ai-engineer cross-reviews each fix batch and S13-05; mj-qa-engineer gates each before merge.

## 4. Order and what runs in parallel

| Wave | Runs | Gate |
|---|---|---|
| A | S13-01 on the founder's go ∥ S13-02 as staff start ∥ S13-04 | — |
| B | S13-03 weekly; S13-05 once FA-22, the margin policy and prices exist | S13-06 per batch |

## 5. Founder actions

**Before it starts:** approve Sprint 13; **the G1 go**; **bind insurance before first travel** (FA-27; products and limits with counsel and a broker, §10.3 row 3); **sign the G2 agreements** (partner-agent agreement, hospital MoU; FA-29); **set the margin policy and the prices for the first paid journeys** (§10.2 row 1, §10.3 row 2).

**During the sprint (MASTER-PLAN §6.7.5, July):** ops staff start with the 24×7 line (F-37(5)); every plan reviewed (by you until staff are in post); go-ahead for each production deploy (F-36(3)).

## 6. Exit criteria

**Common (§6.7.1)** for every code change.

**Sprint-specific (§6.7.3):** G1 running with 100% plan review; at least 2 weeks of beta metrics recorded; no unresolved Sev-1 or Sev-2 incident; the G2 checklist complete or dated.

## 7. Gates touched (MASTER-PLAN §8)

- **G1 runs** (§8.3).
- §8.4 G2 prepared: T&Cs, refund policy, insurance, agreements, emergency SOP rehearsal, 24×7 rota, consent forms, Razorpay live, margin policy and prices.

## 8. Risks and cut order

| Risk | What we do |
|---|---|
| Ops staff start late | G1 continues at low volume with the founder reviewing every plan; G2 waits (§6.7.7) |
| A Sev-1 incident | Kill switch; incident SOP; fixes through the gate; the founder decides on resuming |
| Planner cost per plan above target | The cap hands over to a coordinator (F-38(8)); cost levers from the spike (runbook §4) |

**Never cut:** plan review, incident response, security, consent. **Cut order [R]:** S13-05 (live payments) moves to Sprint 14 if FA-22 or the prices aren't ready; G2 waits for it.

## 9. Budget [E]

- **AI agents ≈ US$80–150** (§6.7.3).
- **Planner runtime API** within the financial model's ₹20,000 a month line (F-38(8)).
- **Ops staff ≈ ₹97,500 a month from July** (`Finance/Sprint-1-Budget-Guardrails.md` §2); 24×7 line ₹64,000 in the model (F-38(7)).

## 10. Rules for every run (founder's setup)

- **Process (F-36(2)):** branch and push → CI → cross-review → QA → at most one fix pass → mj-ceo merges after QA.
- **Git:** `git -c core.hooksPath=app/scripts/hooks …` while F-22 stands, the trailer, `git push origin <branch>`.
- **Deploys (F-36(3)):** **every production change needs the founder's explicit go-ahead.**
- **Real data:** agents never read real personal or patient data; no patient data in AI tools outside the product's own approved path (F-13, F-14).
- **Outward steps:** drafts only; agents never contact patients, hospitals or partners; no hiring talk beyond F-37(5). If something is refused, stop and report.

## 11. Re-check before starting

1. QA's G1 readiness report and any OPEN items.
2. The founder's G1 go and the invitee list.
3. Ops staff hired and their start dates.
4. Counsel Part A status (gates G2); insurance; Razorpay approval.
5. Whether G1 opens with one hub or two (F-38(2)).
6. Dates: July 2027 (month decided, F-37(3)).
