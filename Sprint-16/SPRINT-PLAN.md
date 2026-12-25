# Sprint 16 (AI team): plan: hypercare after launch

> **DRAFT written 25 Dec 2026 (F-41), before the move.** Needs the founder's approval before it starts; mj-ceo re-checks it against the latest results first.

Prepared by mj-ceo from `MASTER-PLAN.md` §6.7.3 (Sprint 16). Task IDs are provisional (`S16-01` …); mj-ceo assigns real T-numbers when the sprint is approved and writes a full brief per task from the outlines in §3. **Tied to business dates:** the 2–4 weeks after launch.

> **One line.** Keep the launched service safe and stable, review the launch against its KPIs, and propose Phase 2.

## 0. Read first (this plan stands alone)

- `MASTER-PLAN.md` §6.7.3 (Sprint 16), §6.7.5 (Sep–Oct rows), §14.2a (Opus 5.5 retirement).
- `ops/DECISIONS.md` F-18, F-36(3), F-37(5), F-38(8).
- `PRD-2-Product-Requirements.md` I.1 (incident severity matrix) and §11.12 (safety, abuse and logging); `PRD-4-MVP-Plan-and-Operations.md` §23.4 (later phases), §25 (KPIs); `Sprint-1/planner/spike-runbook.md` §4 (cost levers); `ops/reviews/G3-readiness.md`.

## 1. Goal

No open Sev-1 or Sev-2; launch metrics reviewed; a Phase 2 proposal sent to the founder.

## 2. Tasks

| ID | Task | Owner | Depends on | Reviews |
|---|---|---|---|---|
| S16-01 | *Daily triage and incident response* by the severity matrix | mj-ceo (triage) with owners by area; ops staff handle patients | The launch | Fixes: cross-review, then QA |
| S16-02 | *Monitoring:* errors, uptime, planner quality, cost per plan (target ≤ ₹25), P95 time; kill switch on standby | mj-tech-lead, mj-ai-engineer | Production monitoring | mj-ceo |
| S16-03 | *Review packs:* the weekly plan-sample review (ops lead) and the monthly safety review (PRD-2 §11.12) | mj-ai-engineer, mj-operations-lead | Aggregated, anonymised samples | mj-ceo |
| S16-04 | *Post-launch and KPI review* (PRD-4 §25) | mj-ceo with mj-finance-analyst | 2–4 weeks of data | The founder |
| S16-05 | *Phase 2 proposal* (PRD-4 §23.4) | mj-ceo | S16-04 | The founder decides scope |
| S16-06 | *Model move plan,* only if ADR-004 still uses Opus 5.5 | mj-ai-engineer | ADR-004 status | Cross-review by mj-tech-lead; QA |

## 3. Task outlines

**S16-01 Daily triage and incident response**
- *Goal:* fast, safe handling of whatever breaks.
- *Inputs:* PRD-2 I.1 (severity matrix; escalation ops lead → founder → hospital or emergency services); SOPs; the kill switch.
- *Deliverables:* a daily triage note (aggregates only); fixes through the normal gate; incident records kept by ops.
- *Acceptance:* every Sev-1 and Sev-2 has an owner and a timeline; production fixes deploy only with the founder's go-ahead.
- *Owner / reviews:* mj-ceo with owners; cross-review, then QA per fix.

**S16-02 Monitoring**
- *Goal:* see problems before users report them.
- *Inputs:* monitoring from Sprint 12; the metrics dashboard (Sprint 11); the AI cap (F-38(8)).
- *Deliverables:* a weekly health note: errors, uptime, planner quality metrics, cost per plan vs ₹25, P95 time; alerts tuned.
- *Acceptance:* each metric has a threshold and an owner; the kill switch drill re-run once.

**S16-03 Review packs**
- *Goal:* the human reviews PRD-2 §11.12 describes, prepared by agents.
- *Inputs:* anonymised plan samples and aggregates the ops lead shares; the eval set.
- *Deliverables:* a weekly sample pack for the ops lead; a monthly safety pack. Who reviews monthly on the clinical side is **to be decided by the founder** (the reviewer engaged under F-37(8) or another arrangement; no new hiring is raised here, F-11).
- *Acceptance:* no real personal data in any pack agents build.

**S16-04 Post-launch and KPI review:** the PRD-4 §25 KPIs against targets (North Star: full journeys completed safely; the "10 paid journeys by Sep 2027" stretch target [E], C-42), with spend from the Spend Tracker (`Finance/Sprint-1-Budget-Guardrails.md` §8) and lessons; for the founder.

**S16-05 Phase 2 proposal:** from PRD-4 §23.4 (Delhi NCR hub; Arabic and Russian; API flight booking; stay and cab integrations; WhatsApp-first; more specialties), with costs [E], dependencies and the founder decisions needed. A proposal, not a plan.

**S16-06 Model move plan:** if ADR-004 still uses Opus 5.5, which retires not sooner than 22 Sep 2027 (runbook S1), a plan to move: candidate model, live eval runs on the latest eval set (needs a founder-approved API amount), cost per plan, rollout behind a flag. The founder decides (F-18).

## 4. Order and what runs in parallel

| Wave | Runs | Gate |
|---|---|---|
| Daily | S16-01, S16-02 | — |
| Weekly | S16-03 | — |
| End | S16-04, then S16-05; S16-06 whenever needed | The founder |

## 5. Founder actions

**Before it starts:** approve Sprint 16. **During:** go-ahead for each production fix (F-36(3)); decide who carries the monthly clinical safety review. **At its end:** decide Phase 2 scope.

## 6. Exit criteria

**Common (§6.7.1)** for every code change.

**Sprint-specific (§6.7.3):** no open Sev-1 or Sev-2; launch metrics reviewed; Phase 2 proposal sent.

## 7. Gates touched

None new. The G3 conditions must stay true (§8.5); a breach is an incident.

## 8. Risks and cut order

| Risk | What we do |
|---|---|
| Opus 5.5 retires near launch (not sooner than 22 Sep 2027) | S16-06 plans the move early |
| Cost per plan above ₹25 | Runbook §4 levers; the cap hands over to a coordinator (F-38(8)) |
| Incident load | Kill switch; the founder decides on pausing |

**Never cut:** incident response, monitoring, safety reviews. **Cut order [R]:** the Phase 2 proposal's depth (a short version first).

## 9. Budget [E]

- **AI agents ≈ US$60–120** (§6.7.3).
- Planner runtime API within the cap the founder set (F-38(8)); a model move's live eval runs need a founder-approved amount (to be decided).

## 10. Rules for every run (founder's setup)

- **Process (F-36(2)):** branch and push → CI → cross-review → QA → at most one fix pass → mj-ceo merges after QA.
- **Git:** `git -c core.hooksPath=app/scripts/hooks …` while F-22 stands, the trailer, `git push origin <branch>`.
- **Deploys (F-36(3)):** every production deploy needs the founder's explicit go-ahead.
- **Real data:** agents never read real personal or patient data; aggregates and anonymised samples only.
- **Outward steps:** drafts only; agents never contact patients or partners; no hiring talk beyond F-37(5). If something is refused, stop and report.

## 11. Re-check before starting

1. Launch date and scope (one hub or two).
2. Incident and metric baselines from the beta.
3. ADR-004's model and its retirement date.
4. Spend against the financial model (FA-7's real capital, if set).
5. Dates: Sep – Oct 2027 [E], 2–4 weeks after launch.
