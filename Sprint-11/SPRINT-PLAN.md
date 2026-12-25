# Sprint 11 (AI team): plan: reviewer fix pass; care plan, notifications, DPDP tooling

> **DRAFT written 25 Dec 2026 (F-41), before the move.** Needs the founder's approval before it starts; mj-ceo re-checks it against the latest results first.

Prepared by mj-ceo from `MASTER-PLAN.md` §6.7.3 (Sprint 11). Task IDs are provisional (`S11-01` …); mj-ceo assigns real T-numbers when the sprint is approved and writes a full brief per task from the outlines in §3. **This sprint is tied to business dates** (the reviewers' findings, counsel Part B, DPDP Phase III about 13 May 2027).

> **One line.** Fix what the clinical and Bengali reviewers found so the G1 safety gate can pass, and finish the care-plan, notification and data-protection features before DPDP Phase III.

## 0. Read first (this plan stands alone)

- `MASTER-PLAN.md` §6.7.1, §6.7.3 (Sprint 11), §6.7.6, §6.7.7 (reviewers and counsel rows), §7 (WP-23, WP-26, WP-27), §8.3, §14.2a.
- `ops/DECISIONS.md` F-13, F-19, F-24, F-37(8), F-38(5); C-10, C-18, C-27, C-28 (DM-17), C-46 (J-10 setting).
- `Sprint-1/planner/README.md` §12 (known gaps, including the 13 paraphrase misses and the B-6, N-1, A-6 gaps) and Q9, Q19; `Sprint-1/planner/safety/`; the reviewers' findings (from the founder); counsel's Part B answers including B2 and B6 (from the founder); `PRD-2-Product-Requirements.md` §13.4 (AC-G1–G5) and the DPDP rows; `PRD-3-UX-Tech-Data-Partners-Legal.md` §19.1; `Sprint-1/engineering/05-build-plan.md` WP-26 row.

## 1. Goal

1. **Reviewer fix pass:** a broader safety lexicon, clinical findings applied to refusal templates and notices, reviewed Bengali entries (Bengali leaves sample status), planning buffers confirmed or changed (F-19), `planner_config` values set (Q9), the always-shown assumption codes confirmed (Q19); a new contracts version and eval set v2 adopted in `app/`.
2. **WP-26:** care plan, notifications (English and Bengali email through SES), DPDP tooling (withdrawal, erasure, export, breach runbook), with counsel's B2 wording; the J-10 erasure rule finalised after counsel (DM-17).
3. The beta metrics dashboard (AI-16) and funnel analytics (ANA-1), brought forward from WP-27 so G1 produces the metrics G3 needs.

## 2. Tasks

| ID | Task | Owner | Depends on | Reviews |
|---|---|---|---|---|
| S11-01 | **Reviewer fix pass** and the new contracts version, eval set v2 adopted | mj-ai-engineer, mj-content-writer | The reviewers' findings (April) | QA re-check S11-05 |
| S11-02 | **WP-26 care plan, notifications, DPDP tooling** (CARE-*, NOTIF-1, DPDP-1) | mj-tech-lead | Counsel B2; SES (Sprint 9); Sprints 9–10 | Cross-review S11-04; QA S11-06 |
| S11-03 | *Beta metrics dashboard (AI-16) and funnel analytics (ANA-1)* | mj-tech-lead (with mj-qa-engineer for the metric definitions) | WP-23's traces; F-38(5) analytics choice | Cross-review S11-04; QA S11-06 |
| S11-04 | Cross-review of WP-26 and the metrics | mj-ai-engineer | S11-02, S11-03 | — |
| S11-05 | QA re-check of the reviewer fix pass | mj-qa-engineer | S11-01 | — |
| S11-06 | QA gate: WP-26 and the metrics | mj-qa-engineer | S11-04, fix passes | — |

## 3. Task outlines

**S11-01 Reviewer fix pass**
- *Goal:* the planner's safety and Bengali content as the human reviewers require, so G1's safety items can close.
- *Inputs:* the reviewers' written findings (from the founder); planner README §12 (QA's 13 known paraphrase misses and their families; the B-6, N-1, A-6 gaps); `Sprint-1/planner/safety/`; the notice catalogue (C-10); F-19 (planning buffers); Q9 (`planner_config` [E] values); Q19 (always-shown codes; the clinical review may add PROTOCOL_DURATIONS).
- *Deliverables:* the next contracts version in `Sprint-1/planner/` (lexicon, refusal templates, notices, Bengali entries, buffers, config); eval set v2 updated with the reviewed safety and parity cases; both frozen with the copy tool and adopted in `app/`; a findings-to-changes table.
- *Acceptance:* every reviewer finding closed or answered in writing; eval set v2 hard gates pass **including the reviewed safety cases**; Bengali/English parity 100% (AC-D10); Bengali marked reviewed only where the reviewer approved it.
- *Owner / reviews:* mj-ai-engineer and mj-content-writer; QA re-check S11-05.
- *Rules:* no medical advice is added; clinical wording comes only from the reviewers' written findings, passed on verbatim (G-3, G-8); live eval runs need a founder-approved API amount (to be decided).

**S11-02 WP-26 care plan, notifications, DPDP tooling**
- *Goal:* care after return driven by the hospital's plan, email notifications in English and Bengali, and the data-protection features DPDP Phase III needs.
- *Inputs:* PRD-2 Module G (AC-G1–G5); D6; PRD-3 §19.1; counsel's B2 wording; C-28/DM-17 and counsel's answer on what an erased trace may keep (J-10; the `erasure_drop_retrieved_ids` setting, C-46); SES (Sprint 9).
- *Deliverables:* care plan from the discharge document; care tasks, visits, feedback; follow-ups and teleconsult scheduling; report a concern; email templates in English and Bengali; withdrawal, erasure, export and a breach runbook; tests.
- *Acceptance:* **AC-G1** (no code path lets AI or the system set `fit_to_fly`, discharge or care-frequency fields), **AC-G2**, **AC-G3** (an extended stay creates stay, transport and visa-check tasks within 1 minute), **AC-G4** (no care task without a linked line in an uploaded hospital plan), **AC-G5** (a concern reaches the hospital thread and coordinator within 5 minutes; urgent keywords show the emergency message); DPDP features tested end to end; the J-10 rule set as counsel answered (or kept at the safe default with a note).
- *Owner / reviews:* mj-tech-lead; cross-review S11-04, then QA.
- *Rules:* no real email without the founder's go-ahead; Bengali templates only from reviewed entries; synthetic data only.

**S11-03 Beta metrics and funnel analytics**
- *Goal:* the closed beta produces the metrics G3 needs (two weeks within target; PRD-4 §25).
- *Inputs:* PRD-4 §25 (KPIs, North Star); PRD-2 §11.11 (stage-2 conditions); AI traces (cost per plan, P95 time, coordinator edit rate); F-38(5) (analytics tool chosen by mj-tech-lead with a short ADR; personal data stays in India where the service offers it, otherwise the EU with counsel's agreement).
- *Deliverables:* a metrics dashboard in the console; funnel events; definitions written down.
- *Acceptance:* every G3 metric has a definition and a data source; no personal data in analytics beyond what counsel allows; cost per plan visible against the ₹25 target.
- *Owner / reviews:* mj-tech-lead; cross-review, then QA.

**S11-04 Cross-review:** mj-ai-engineer checks WP-26 (AC-G1's "no system path" rule, erasure across traces and messages) and the metrics (trace fields used correctly).

**S11-05 QA re-check of the fix pass:** mj-qa-engineer checks each reviewer finding against the change, re-runs eval set v2 including the reviewed cases, and re-plants the known paraphrase misses.

**S11-06 QA gate:** per-area verdicts; AC-G1–G5 with passing and refused cases; erasure and export end to end; planted breaches (a care task without a hospital-plan line; AI setting `fit_to_fly`; an erased plan's chat still readable; analytics holding an email address).

## 4. Order and what runs in parallel

| Wave | Runs | Gate |
|---|---|---|
| A | S11-02 ∥ S11-03 (start at once; they don't wait for reviewers) | — |
| B | S11-01 as soon as the reviewers' findings arrive | S11-04; S11-05 |
| C | Fix passes, S11-06, merges | DPDP features live in the build before about 13 May |

## 5. Founder actions

**Before it starts:** approve Sprint 11; pass on the reviewers' findings and counsel's Part B answers (including B2 and B6).

**During the sprint (MASTER-PLAN §6.7.5, May):** ≥2 verified hospitals per hub (Apr–May); ops-staff hiring [E] (FA-23); Razorpay KYC completes [E]; **DPDP Phase III about 13 May 2027**.

## 6. Exit criteria

**Common (§6.7.1):** as every build sprint.

**Sprint-specific (§6.7.3):** eval set v2 hard gates pass **including the reviewed safety cases**; Bengali/English parity 100%; **AC-G1–G5**; DPDP features tested; QA re-check PASS. **Closes** these G1 items: clinical safety and Bengali reviews, broader lexicon, planning buffers checked.

## 7. Gates touched (MASTER-PLAN §8)

- §8.3 G1 closed here: clinical safety review and native Bengali review (F-24, F-37(8)); broader safety lexicon (C-18); planning buffers checked (F-19); `planner_config` values set (Q9).
- §8.3 G1 progressed: DPDP readiness before real personal data.

## 8. Risks and cut order

| Risk | What we do |
|---|---|
| Reviewers' findings late or large | G1 moves one for one (§6.7.7); WP-26 and metrics proceed |
| Counsel's B2 or J-10 answer late | WP-26 built with the wording as a configurable text; the J-10 setting stays at the safe default (drop `retrieved_ids`) |
| DPDP timeline shortened (MeitY proposal, PRD-3 §19.1) | DPDP features first in WP-26 |

**Never cut:** the reviewer fix pass, consent, DPDP features, accessibility, security. **Cut order [R]:** (1) funnel analytics (ANA-1) to Sprint 12 (the beta metrics dashboard stays); (2) teleconsult scheduling detail to Sprint 12.

## 9. Budget [E]

- **AI agents ≈ US$150–230** (§6.7.3), re-based on measured cost.
- **Claude API:** live runs of eval set v2 on the chosen model to confirm the hard gates before G1 need a founder-approved amount (to be decided).

## 10. Rules for every run (founder's setup)

- **Process (F-36(2)):** branch and push → CI runs `app/scripts/check.sh` → cross-review → QA on a SHA → at most one fix pass → mj-ceo merges after QA.
- **Git:** `git -c core.hooksPath=app/scripts/hooks …` while F-22 stands, the trailer, `git push origin <branch>`; never `--no-verify`, force-push or push `main`.
- **Packages (F-36(1)):** §6.7.4 names or mj-tech-lead's F-38(5) choices (analytics) with a short ADR; recorded first; the install policy and checks.
- **Secrets** only in the environment, CI secrets or the cloud secret store. **Data:** synthetic only; reviewers' findings are documents, not patient data.
- **Deploys (F-36(3)):** previews only.
- **Outward steps:** drafts only; no hiring talk beyond F-37(5). If something is refused, stop and report.

## 11. Re-check before starting

1. The reviewers' findings: arrived, size, and whether they change the eval set's hard gates.
2. Counsel Part B answers (B2, B6) and the J-10/DM-17 answer.
3. The G1 date (July, F-37(3)): still on, given the review timing?
4. Sprint 10's results; Razorpay status.
5. DPDP Phase III date (about 13 May 2027) still as stated.
6. Dates: 3–28 May 2027 [E], tied to the reviewers and counsel.
