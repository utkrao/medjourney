# Sprint 15 (AI team): plan: public launch (G3)

> **DRAFT written 25 Dec 2026 (F-41), before the move.** Needs the founder's approval before it starts; mj-ceo re-checks it against the latest results first.

Prepared by mj-ceo from `MASTER-PLAN.md` §6.7.3 (Sprint 15). Task IDs are provisional (`S15-01` …); mj-ceo assigns real T-numbers when the sprint is approved and writes a full brief per task from the outlines in §3. **Tied to business dates:** G3 about Sep 2027 (F-07, F-37(4)).

> **One line.** Run the G3 checklist across every area, fix what it finds, and, on the founder's decision and go-ahead, release the planner and managed journeys publicly (release stage 2).

## 0. Read first (this plan stands alone)

- `MASTER-PLAN.md` §6.7.1, §6.7.3 (Sprint 15), §8.2 (public stage), §8.5, §8.6, §8.7, §9 (FA-24, FA-28).
- `ops/DECISIONS.md` F-07, F-36(3), F-37(4), F-38(2); C-12.
- `PRD-4-MVP-Plan-and-Operations.md` §25, §29; `PRD-2-Product-Requirements.md` §11.11 (stage 2 conditions); `ops/reviews/G1-readiness.md`, `G2-readiness.md`; Sprint 14's hardening results.

## 1. Goal

Every G3 item in MASTER-PLAN §8.5 ✅, then public launch through a production deploy with the founder's go-ahead.

## 2. Tasks

| ID | Task | Owner | Depends on | Reviews |
|---|---|---|---|---|
| S15-01 | **G3 checklist run** (LAUNCH-1) across every §8.5 area | mj-qa-engineer with every owner | Sprint 14 | mj-ceo, then the founder |
| S15-02 | *Fixes from the checklist,* by area | owners by area (mj-tech-lead, mj-frontend-engineer, mj-ai-engineer, mj-content-writer, mj-operations-lead) | S15-01 findings | Cross-review S15-04; QA S15-04 |
| S15-03 | *Release stage 2 (public):* the production change, only on the founder's go-ahead | mj-tech-lead | S15-01 PASS; the founder's launch decision | mj-ceo checks the change record |
| S15-04 | Cross-review and QA of the fixes | the other engineer; mj-qa-engineer | S15-02 | — |
| S15-05 | *Launch decision pack:* G3 report summary, open risks, beta metrics vs targets | mj-ceo | S15-01 | The founder decides |

## 3. Task outlines

**S15-01 G3 checklist run**
- *Goal:* evidence for every G3 item.
- *Inputs:* MASTER-PLAN §8.5:
  - legal: counsel Part B; a grievance officer with 48-hour and 1-month SLAs; trademark filed; NABH MVTF application;
  - partners: ≥2 verified hospitals per hub (MHA-portal registered, protocols supplied); ≥2 stays, 2 cab operators, ≥2 interpreters and ≥1 care provider per hub; a travel agent; backups documented;
  - AI: hard gates on the latest eval set; 2 weeks of beta metrics within target;
  - website: the §14.0 bar (Core Web Vitals, Lighthouse, WCAG 2.2 AA audit, copy and translation review, claims register);
  - security: pen test fixed; staff MFA; audit logs; restore tested; DPAs signed;
  - ops: SOPs, templates, QA checklist;
  - data: retention schedule live; deletion tested end to end; DPDP Phase III features;
  - finance: gateway, invoices, tax advice;
  - metrics: dashboards for North Star, funnel, SLA and safety.
  Plus §8.7's hub gates.
- *Deliverables:* `ops/reviews/G3-readiness.md`: each item, evidence, PASS or OPEN, owner.
- *Acceptance:* every item evidenced; human-only items marked as the founder's or counsel's.
- *Owner / reviews:* mj-qa-engineer with every owner; mj-ceo, then the founder.

**S15-02 Fixes:** each OPEN item that agents can fix, through the normal gate; items that need the founder, counsel or partners listed with owners.

**S15-03 Release stage 2:** the flag and deploy change for public access, with a rollback plan and the kill switch ready. **Only on the founder's explicit go-ahead** (FA-24, second go-ahead; F-36(3)). One hub first is allowed only as `PRD-1` §4.5 describes; public launch still needs ≥2 verified hospitals per hub (F-38(2)).

**S15-04 Cross-review and QA:** per fix; QA re-checks the G3 items the fixes touch.

**S15-05 Launch decision pack:** a short note for the founder: what passed, what's open, the beta metrics against targets, risks (PRD-4 §26), and mj-ceo's recommendation.

## 4. Order and what runs in parallel

| Wave | Runs | Gate |
|---|---|---|
| A | S15-01 | — |
| B | S15-02 fixes ∥ S15-05 drafting | S15-04 |
| C | S15-01 re-check; S15-05 final | The founder's launch decision |
| D | S15-03 on the founder's go-ahead | — |

## 5. Founder actions

**Before it starts:** approve Sprint 15; the G3 legal items (FA-28: trademark filed after the A7 clearance opinion, NABH MVTF application, grievance officer named).

**At its end:** **the public-launch decision and the production go-ahead** (FA-24).

## 6. Exit criteria

**Common (§6.7.1)** for every code change.

**Sprint-specific (§6.7.3):** every G3 item ✅; public launch.

## 7. Gates touched (MASTER-PLAN §8)

- **§8.5 G3:** all items.
- §8.2 public stage: hard gates on the latest eval set; 2 weeks of beta metrics within target; ≥2 verified hospitals per hub; legal pages live.
- §8.7 hub gates.

## 8. Risks and cut order

| Risk | What we do |
|---|---|
| Fewer than 2 verified hospitals in a hub | Launch slips or opens one hub first (R22: "slip public launch, not development"; `PRD-1` §4.5) |
| Counsel Part B items open | G3 waits |
| Beta metrics outside target | Fix and extend the beta; G3 waits |
| Opus 5.5 retirement (not sooner than 22 Sep 2027) close to launch | If ADR-004 still uses Opus 5.5, plan the move now (Sprint 16) |

**Never cut:** any G3 item. **Cut order:** none; G3 moves instead.

## 9. Budget [E]

- **AI agents ≈ US$80–150** (§6.7.3).
- Planner runtime API within the cap the founder set before G1 (F-38(8)); ops staff as Sprint 13.

## 10. Rules for every run (founder's setup)

- **Process (F-36(2)):** branch and push → CI → cross-review → QA → at most one fix pass → mj-ceo merges after QA.
- **Git:** `git -c core.hooksPath=app/scripts/hooks …` while F-22 stands, the trailer, `git push origin <branch>`.
- **Deploys (F-36(3)):** every production deploy needs the founder's explicit go-ahead; the public release is the founder's decision.
- **Real data:** agents never read real personal or patient data.
- **Outward steps:** drafts only (launch announcements, if any, are the founder's); no hiring talk beyond F-37(5). If something is refused, stop and report.

## 11. Re-check before starting

1. G2 outcome and Sprint 14's hardening results.
2. Verified hospitals per hub; partner set per hub.
3. Counsel Part B; trademark; NABH MVTF; grievance officer.
4. Two weeks of beta metrics within target.
5. ADR-004's model and its retirement date.
6. Dates: late Aug – Sep 2027 (G3 about Sep 2027, F-07, F-37(4)).
