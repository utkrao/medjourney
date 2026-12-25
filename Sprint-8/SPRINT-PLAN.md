# Sprint 8 (AI team): plan: data admin, accounts and consent, website and CMS, first AWS preview

> **DRAFT written 25 Dec 2026 (F-41), before the move.** Needs the founder's approval before it starts; mj-ceo re-checks it against the latest results first.

Prepared by mj-ceo from `MASTER-PLAN.md` §6.7.3 (Sprint 8). Task IDs are provisional (`S8-01` …); mj-ceo assigns real T-numbers when the sprint is approved and writes a full brief per task from the outlines in §3.

> **One line.** Finish build Phase B (data admin, accounts and consent, the website on a CMS) and get the first deployed preview on AWS Mumbai, with synthetic data only.

## 0. Read first (this plan stands alone)

- `MASTER-PLAN.md` §6.7.1, §6.7.3 (Sprint 8), §6.7.4, §6.7.7 (incorporation row), §7 (WP-19 to WP-21), §8.2, §9 (FA-19, FA-20), §10.3 rows 7, 9, 10, 12.
- `ops/DECISIONS.md` F-36(3), F-37(1), F-37(6), F-38(3), F-38(5), F-38(6); C-12, C-46 (K-10), C-47 (X-5).
- `Sprint-1/engineering/05-build-plan.md` WP-19 to WP-21 rows; `Sprint-1/engineering/00-founder-setup-checklist.md` B1, B4, B8; `Sprint-0/03-Data-Model-v1.md` §3, §5; `Phase-0/08-Planner-Data-Capture-Checklist.md`; `Sprint-0/planner-data-templates/`; `Phase-0/legal/drafts/` (consent drafts); `Sprint-0/06-Landing-Page-Copy.md`; `PRD-2-Product-Requirements.md` acceptance rows AC-A, AC-B, AC-I, AC-M and §10.5 (AC-C4).

## 1. Goal

1. **WP-19:** a data-admin tool where nothing becomes VERIFIED without provenance, plus the stale-data report, so the founder can enter real hospital data in production from April (F-38(3)).
2. **WP-20:** accounts, consent C1–C10, staff roles with MFA, and an append-only audit.
3. **WP-21:** the website pages on Payload CMS, with the claims register and no hype words.
4. Step-by-step mode (STEP-1) if capacity allows; the **first AWS preview** deployed from CI, with the internal alpha moved onto it.

## 2. Tasks

| ID | Task | Owner | Depends on | Reviews |
|---|---|---|---|---|
| S8-01 | **WP-19 data admin and stale-data report** (DATA-1…6; size L) | mj-tech-lead | WP-14, WP-15 | Cross-review S8-06; QA S8-08 |
| S8-02 | **WP-20 accounts, consent C1–C10, staff RBAC and MFA, audit** (AUTH-*, AUD-1; size L) | mj-tech-lead | WP-14; counsel drafts | Cross-review S8-06; QA S8-08 |
| S8-03 | **WP-21 website pages and Payload CMS** (WEB-2/3, DISC-1/2; size L) | mj-frontend-engineer | WP-15; landing copy | Design review S8-07; QA S8-08 |
| S8-04 | *Step-by-step mode* (STEP-1; cut-line item 4) | mj-frontend-engineer | WP-17 | Design review S8-07; QA S8-08 |
| S8-05 | *AWS preview environment*, deployed from CI, synthetic data only | mj-tech-lead | **FA-20** (AWS account, after incorporation) | Cross-review S8-06; QA S8-08 |
| S8-06 | Cross-review of WP-19, WP-20 and the preview set-up | mj-ai-engineer | S8-01, S8-02, S8-05 | — |
| S8-07 | Design review of WP-21 and STEP-1 | mj-product-designer | S8-03, S8-04 | — |
| S8-08 | QA gate for the sprint | mj-qa-engineer | S8-06, S8-07, fix passes | — |

## 3. Task outlines

**S8-01 WP-19 data admin and stale-data report**
- *Goal:* the tool the founder uses to enter and verify real hospital data in production from April; agents build it and blank templates and never handle real data (F-38(3)).
- *Inputs:* Data Model v1 §3; `Phase-0/08` capture checklist; `Sprint-0/planner-data-templates/` (`hospitals.csv`, `hospital_packages.csv`); the "no source, no row" rule (`app/db/README.md` §4); X-5 and K-10 (C-46, C-47).
- *Deliverables:* admin editor (sources required on every field the planner uses); verification workflow; import from the Phase-0 templates; stale-data report; tests.
- *Acceptance:* AC-B1 (a profile without a verification record can't be published), AC-B2 (comparison never shows fields that weren't supplied), AC-B5 (every protocol value the planner uses traces to a stored source), AC-I3 (a record without a source and verified date can't be saved as active); nothing VERIFIED without provenance; **X-5:** a bracket in a record name is refused at creation and import; **K-10:** mixed seed/fixture loads refused; synthetic data only in tests and previews.
- *Owner / reviews:* mj-tech-lead; cross-review S8-06, then QA.
- *Rules:* no real hospital names, prices or people anywhere in `app/` (the synthetic-data check); staff access behind WP-20's roles.

**S8-02 WP-20 accounts, consent, RBAC, audit**
- *Goal:* real accounts with versioned consent and staff roles, so plans can be claimed and sensitive reads are checked and audited.
- *Inputs:* Data Model v1 §5; PRD-2 Module A (AC-A1–A5); `Phase-0/legal/drafts/` (T-010 consent drafts; counsel finalises); checklist B8; F-38(5) (auth library chosen by mj-tech-lead with a short ADR the founder can veto).
- *Deliverables:* sign-up and sign-in, consent centre C1–C10 (versioned records), staff RBAC with MFA, append-only audit service, the claim flow completed (AC-D12, AC-A5); email to a local log transport until SES exists (FA-21); an ADR for the auth choice.
- *Acceptance:* AC-A1–A5 (AC-A4's 30-day figure is [E], to confirm with counsel); AC-I1 (every view of a medical document audited); the consent side of AC-B3 (C2 and C3 recorded and checkable; the request itself is WP-22); consent checked on every sensitive read; consent text marked "draft until counsel" (never presented as final).
- *Owner / reviews:* mj-tech-lead; cross-review S8-06, then QA.
- *Rules:* personal data stays in India where the service offers it, otherwise the EU with counsel's agreement (F-38(5)); no real email leaves the system.

**S8-03 WP-21 website pages and Payload CMS**
- *Goal:* the professional public pages (home, how it works, pricing, trust, treatment and destination pages) on a CMS the founder can edit.
- *Inputs:* `Sprint-0/06-Landing-Page-Copy.md`; PRD-3 §14.0; ADR-010; the claims register; T-006 page specs; AC-M1–M3.
- *Deliverables:* pages and Payload models (with its Postgres adapter, §6.7.4); review workflow; trust pages; tests.
- *Acceptance:* AC-M1 (pages meet §14.0 thresholds in CI), AC-M2 (a content editor publishes a country guide without an engineer), AC-M3 (no "best", "No. 1", "guaranteed" or unverifiable figure: a lint rule against the claims register); "Fixed fee, shown on your quote" during price tests (P-01); no margin figure (C-12); claims register respected.
- *Owner / reviews:* mj-frontend-engineer; design review S8-07, then QA.
- *Rules:* `payload` and its Postgres adapter only from §6.7.4; marketing JS ≤ 170 KB.

**S8-04 STEP-1 step-by-step mode**
- *Goal:* a guided step-by-step way to build a journey, alongside the AI plan editor.
- *Inputs:* PRD-5 §D STEP-1; PRD-2 §10.5 (AC-C4: switching between AI and step-by-step keeps every item and its `edited_by`).
- *Deliverables:* step mode screens and state; tests.
- *Acceptance:* AC-C4; every state at 360 px; axe clean.
- *Owner / reviews:* mj-frontend-engineer; design review, then QA. **First to move if the sprint is behind** (cut line item 4).

**S8-05 AWS preview environment**
- *Goal:* the first online preview on AWS Mumbai (F-37(1); F-38(6)), deployed from CI, holding synthetic data only (F-36(3)).
- *Inputs:* checklist B4 (root on a hardware key, human access through SSO with MFA); ADR-006; F-38(5) (infrastructure-as-code and AWS client tooling chosen by mj-tech-lead with a short ADR).
- *Deliverables:* infrastructure as code for a preview stack; a CI deploy job; the internal alpha running on it with the replay transport by default; a short runbook.
- *Acceptance:* a preview deploy from CI holds no real data (a check refuses non-synthetic seed); secrets only in the cloud's secret store or CI secrets the founder sets, never in the repository; tear-down documented; cost tracked against ₹25,000 a month.
- *Owner / reviews:* mj-tech-lead; cross-review S8-06, then QA.
- *Rules:* previews only; **no production resources**; how CI authenticates to AWS is set up by the founder (to be decided); agents create no accounts.

**S8-06 Cross-review:** mj-ai-engineer checks WP-19 (provenance, X-5, K-10, planner reads only verified data), WP-20 (consent checks on sensitive reads, audit) and the preview (no real data, no secrets in files).

**S8-07 Design review:** mj-product-designer checks WP-21 pages and STEP-1 against Design System v1 and PRD-3 §14.0.

**S8-08 QA gate:** per-area verdicts; the named acceptance criteria with a passing and a refused case each; planted breaches (an unsourced field marked VERIFIED; a sensitive read without consent; an audit row updated; a hype word published; real-looking data in a preview seed).

## 4. Order and what runs in parallel

| Wave | Runs | Gate |
|---|---|---|
| A | S8-01 ∥ S8-03 (separate worktrees) | — |
| B | S8-02 ∥ S8-04; S8-05 as soon as FA-20 is done | S8-06; S8-07 |
| C | Fix passes, S8-08, merges | Preview live if AWS is ready |

If AWS isn't ready, the work packages finish locally and the preview moves to Sprint 9 (§6.7.3).

## 5. Founder actions

**Before it starts:** approve Sprint 8; **open the AWS account in Mumbai (FA-20)**, which needs the company (PAN or certificate of incorporation; checklist B4); decide how CI authenticates to AWS for previews (to be decided); the domain after FA-2 (FA-19). The G1 target review after the February visits (§10.3 row 15) should be done.

**During the sprint (MASTER-PLAN §6.7.5, March):** SES sender domain (FA-21, after the AWS account); **Razorpay application** after incorporation (FA-22); first MoUs (≥1 hospital per hub with verified data, needed for G1); agent agreement; T&Cs, refund policy and insurance quotes. Veto window for mj-tech-lead's auth and infrastructure ADRs (F-38(5)).

## 6. Exit criteria

**Common (§6.7.1):** as every build sprint (gate green locally and in CI; `tsc`, ESLint, Prettier; `npm audit`, signatures, licence report; tests; eval hard gates 0; QA PASS or PASS WITH MINORS).

**Sprint-specific (§6.7.3):** the acceptance criteria in scope: **AC-A1–A5, AC-B1, AC-B2, AC-B5, AC-I1, AC-I3, AC-M1–M3** (and AC-C4 if STEP-1 is built); preview deploys from CI hold no real data; QA PASS.

**Note on §6.7.3's list:** it names AC-B1–B5 and AC-I1–I3 for Sprint 8, but **AC-B3** (a request needs C2/C3), **AC-B4** (a quote request creates an ops task and a "Requested" email) and **AC-I2** (a secure-link reply sets QUOTED) need the journey request and secure links of WP-22, so they are proven in Sprint 9, whose exit list already names them. Sprint 8 builds AC-B3's consent side. Raised in `ops/reports/SPRINT-PLANS-5-16-NOTE.md`.

## 7. Gates touched (MASTER-PLAN §8)

- §8.2: real accounts and a deployed environment exist (preview only); the production database is Sprint 12.
- §8.3 G1: "≥1 verified hospital per hub" becomes possible to record (the founder enters data from April, F-38(3)).
- §8.6: counsel sign-off on consent text stays a human-only gate.

## 8. Risks and cut order

| Risk | What we do |
|---|---|
| **Three size-L packages in one sprint** at US$150–230 [E] (Sprint 4's single L-sized package cost ≈ US$135–200) | Re-base after Sprint 5; split across waves; move STEP-1 first |
| Incorporation or AWS late (§6.7.7) | The preview moves to Sprint 9; the build continues locally and in CI |
| Counsel's consent text not final | Placeholders marked as drafts; WP-20 is built so text versions can change |
| Payload CMS dependency tree and licences | Review at install; the licence report gates it |

**Never cut:** consent, security, accessibility. **Cut order:** (1) STEP-1 (PRD-5 §D cut line item 4); (2) the preview moves to Sprint 9 if AWS isn't ready.

## 9. Budget [E]

- **AI agents ≈ US$150–230** (§6.7.3), re-based on Sprint 5's measurement.
- **AWS ≈ ₹25,000 a month** (financial model row 32, per checklist B4), from the preview onward.
- **Claude API:** none planned (preview on the replay transport); live use on the preview needs a founder-approved amount (to be decided).

## 10. Rules for every run (founder's setup)

- **Process (F-36(2)):** branch and push → CI runs `app/scripts/check.sh` → cross-review → QA on a SHA → at most one fix pass → mj-ceo merges after QA.
- **Git:** `git -c core.hooksPath=app/scripts/hooks …` while F-22 stands, the trailer, `git push origin <branch>`; never `--no-verify`, force-push or push `main`.
- **Packages (F-36(1)):** §6.7.4 names, or mj-tech-lead's F-38(5) choices with a short ADR; recorded first; `--ignore-scripts`; lockfile; audit; signatures; licence report.
- **Secrets:** only in the founder's environment, CI secrets or the cloud secret store the founder set up; never in files. **Data:** synthetic only, also on previews.
- **Deploys (F-36(3)):** previews with synthetic data only; **no production deploy**.
- **Outward steps:** drafts only; agents create no accounts; no hiring talk (F-11). If something is refused, stop and report.

## 11. Re-check before starting

1. Incorporation status (by end Feb, F-37(6)) and FA-20: if not ready, plan the preview for Sprint 9 now.
2. The G1 target review after the visits (late Feb): confirm July or move it; it changes Sprints 11–13, not this one.
3. Sprint 7's alpha feedback and the PC-10 decision (F-40(3)).
4. Counsel's progress on consent text (FA-3); which consents can be final.
5. T-050's measured cost: the three L packages may need a larger band or a split; a material change goes to the founder.
6. Dates: 1–19 Mar 2027 are earliest dates [E].
