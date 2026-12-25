> **Deferred: plan for when the founder decides to hire** (F-07 describes the eventual team; F-11 pauses hiring). The agent team's build order is in `05-build-plan.md` §4; agent throughput isn't measured in these story points. No further work on this file.

# 04 · Capacity plan: S0–S10 re-cut for the lean team

**For:** engineers and mj-ceo (input to T-017a and T-017). *T-004, 23 Dec 2026.* All dates are [E].

## 1. Answer

The lean team (F-07) plans **36 points per sprint** against the full team's 60. **Assumed start: Day 1 = Mon 15 Feb 2027.** This is illustrative only: under F-11 no start date is set.

To fit, the plan:
- cuts the first three cut-line items (24 pts);
- moves DPDP-1 before the closed beta;
- moves quotes and payments to just after it.

That gives:
- **closed beta (G1) from the week of 5 Jul 2027**;
- **public launch in the week of 13 Sep 2027**.

**It fits F-07's "~Sep 2027", but only just.** The only margin is a 10% buffer (49 pts), and it holds only if engineers start by **Mon 1 Mar 2027**; that start gives a launch in the week of 27 Sep. Every week of later start moves both dates by a week. A start on 15 Mar puts the launch in October, which does not fit.

Adding the frontend engineer and QA after G1 buys **at most 2 weeks**, and only if they start within 4 weeks of G1. Under the T-012 KPI triggers the realistic start is about 8 weeks after G1, which **doesn't move the launch**. What it buys is +67% capacity after launch, the cut Should items back, and QA coverage.

## 2. Assumptions

| # | Assumption | Basis |
|---|---|---|
| A1 | Two-week sprints. S0 starts on Day 1 = Mon 15 Feb 2027 | Brief ("early-to-mid Feb at the earliest"); F-11 sets no date |
| A2 | 1 pt ≈ half a day. 20 pts per engineer per sprint nominal. Story estimates unchanged | PRD-5 §D |
| A3 | **Planned capacity 36 pts per sprint** = 40 nominal − 4 allowance (2 per engineer). In S0 the allowance covers onboarding and the F-04 day-one steps. From S1 it covers the QA work no one else does: Playwright and visual-regression upkeep, axe and Lighthouse triage, the device-matrix pass, two-person code review, and tech-lead duties. **Don't plan stories into it** | No QA hire (F-07). The full team had QA 0.5 on top of its 60 pts (PRD-4 §24.1) |
| A4 | Design and content aren't pointed (designer 0.5). The founder runs a manual acceptance and device pass each sprint (not pointed) | PRD-5 §D; financial model rows 13–14 |
| A5 | **Buffer:** ≥ 10% of committed points stays unplanned before the launch decision. It covers story growth, leave and public holidays (no separate holiday deduction) | PRD-5 kept 16–21%. 10% is the lean minimum |
| A6 | Everything unpointed is unchanged: G1–G3 criteria (PRD-4 §29), the never-cut list (PRD-5 §D) | — |

## 3. Capacity

| | Full team (PRD-5 §D) | Lean team (F-07) |
|---|---|---|
| Engineers | 2 full-stack + 1 AI | 1 full-stack / tech lead + 1 AI |
| Nominal points per sprint | 60 | 40 |
| Planned points per sprint | 60 (QA 0.5 on top) | **36** (A3) |
| QA work | QA engineer 0.5 | Engineers' 4-pt allowance + founder's device pass + external accessibility audit |

## 4. Sums re-checked (PRD-5 §D as written)

| Sprint | Working | Total |
|---|---|---|
| S0 | 8+8+8+8+8 | 40 |
| S1 | 8+8+8+5+5+8+5+3 | 50 |
| S2 | 8+5+5+8+5+3+8+5+8 | 55 |
| S3 | 8+8+13+8+8+13 | 58 |
| S4 | 13+13+8+8+5+8 | 55 |
| S5 | 8+5+8+5+5+8+8+3 | 50 |
| S6 | 8+8+5+5+5+8+3+8 | 50 |
| S7 | 8+5+8+13+5+5+3 | 47 |
| S8 | 8+8+5+5+5+8+3+8 | 50 |
| S9 | 8+8+5+8+8+5+5 | 47 |
| S10 | 5+8 (plus the ≈30 overflow buffer) | 13 |
| **S0–S10 stories** | | **515** (S1–S10: 475) |

**Inconsistency found in PRD-5:** its capacity check says "Planned S1–S10 ≈ 505". That figure is 475 stories plus S10's 30-pt buffer. So the "16% headroom" counts the buffer twice. For the full team, true story headroom was (600 − 475) / 600 = 21%. Proposed fix: edit E20.

## 5. What moves, and why

| Change | Stories (pts) | Why |
|---|---|---|
| **Cut** (cut line items 1–3, in PRD-5 order) | NOTIF-2 (8), AI-15 (8), FLT-1 (8) = **24** | Needed to fit 15 sprints with a 10% buffer. Fallbacks as in PRD-5: the WhatsApp Business app used by hand; no copilot; historical fare ranges plus travel-desk quotes. Item 5 (country guides) is content with no engineering points; T-011 keeps it |
| **Next cut, agreed in advance** | STEP-1 (8) | Moved after G1 so cutting it is clean. **Trigger:** more than half the buffer (> 25 pts) used by the end of S10 |
| **Moved earlier**, to before G1 | DPDP-1 (8), from PRD S8 | Under lean, G1 (July) falls after DPDP Phase III starts on 13 May 2027 (PRD-3 §19.1). So rights, withdrawal and breach tooling must be live for the first real beta user [R; COUNSEL B2] |
| **Moved after G1** (still before G2) | QUO-1 (8), PAY-1 (8), INV-1 (5), PAY-2 (5) = 26 | G1 doesn't need them (PRD-4 §29). G2, first real travel, does. This brings G1 forward 2 weeks: without the move, G1 software is ready at the end of S10 (18 Jul) |
| **Moved earlier, after G1** | SAFE-1 (3), from PRD S8 | The emergency panel should be live before the first real patient travels (G2) |
| **Split** | DES-2: 2 pts in S0, 6 in S1 | Base components wait for the part-time designer's Figma specs (`02-week-1-plan.md`) |

**Resulting sums** (each re-checked):
- committed = 515 − 24 = **491**;
- G1 set = 358 (PRD S0–S6) − 8 (STEP-1) − 26 (quotes and payments) + 8 (DPDP-1) = **332**;
- then the G2 set, 50 = 8+8+5+5+8+5+8+3;
- then the rest, 57 = 13+5+5+3+8+8+5+5+5;
- then late work, 52 = 8+8+8+5+5+5+5+8.

332 + 50 + 57 + 52 = 491 ✓

## 6. Lean sprint plan (Day 1 = Mon 15 Feb 2027)

Points are planned sprint by sprint, in order, with carry-over shown as "x of y".

| Sprint | Dates | Stories (pts) | Planned | Cumulative | Milestone |
|---|---|---|---|---|---|
| S0 | 15–28 Feb | SET-1 (8) · SET-2 (8) · SET-3 (8) · AI-0 (8) · DES-2 (2 of 8) + 2 pts held for spike re-runs | 34 | 34 | CI hello-world on India staging; spike results |
| S1 | 1–14 Mar | DES-2 (6 of 8) · WEB-1 (8) · WEB-2 (8) · WEB-3 (8) · AUTH-1 (5) · AUTH-2 (1 of 5) | 36 | 70 | Site shell + CMS on staging |
| S2 | 15–28 Mar | AUTH-2 (4 of 5) · AUTH-3 (8) · AUTH-5 (5) · AUD-1 (3) · DATA-1 (8) · DATA-2 (5) · DATA-3 (3 of 5) | 36 | 106 | Sign-up with consents |
| S3 | 29 Mar–11 Apr | DATA-3 (2 of 5) · DATA-4 (8) · DATA-5 (5) · DATA-6 (3) · DISC-1 (8) · DISC-2 (5) · AI-1 (5 of 8) | 36 | 142 | Data editor enters a hospital with protocol and source |
| S4 | 12–25 Apr | AI-1 (3 of 8) · AI-2 (8) · ITIN-1 (8) · ITIN-2 (13) · ITIN-3 (4 of 8) | 36 | 178 | Rules engine D1–D20 |
| S5 | 26 Apr–9 May | ITIN-3 (4 of 8) · AI-3 (8) · AI-4 (13) · AI-5 (11 of 13) | 36 | 214 | Validated plan JSON on eval scenarios |
| S6 | 10–23 May | AI-5 (2 of 13) · AI-6 (13) · AI-7 (8) · AI-8 (8) · AI-9 (5) | 36 | 250 | **Internal alpha** (week of 24 May) |
| S7 | 24 May–6 Jun | AI-10 (8) · AI-11 (5) · AI-12 (8) · AI-13 (5) · OPS-1 (5) · HUB-1 (5 of 8) | 36 | 286 | Bengali; request journey |
| S8 | 7–20 Jun | HUB-1 (3 of 8) · HUB-2 (8) · HUB-3 (3) · OPS-2 (5) · AI-14 (8) · FLAG-1 (3) · DOC-1 (6 of 8) | 36 | 322 | Eval set v2; kill switch; review queue |
| S9 | 21 Jun–4 Jul | DOC-1 (2 of 8) · **DPDP-1 (8)** · QUO-1 (8) · PAY-1 (8) · INV-1 (5) · PAY-2 (5) | 36 | 358 | **G1 software ready** (332 pts done) → **closed beta from the week of 5 Jul** if §29 passes |
| S10 | 5–18 Jul | TRV-1 (8) · TRV-2 (5) · BOOK-1 (8) · SAFE-1 (3) · DASH-1 (12 of 13) | 36 | 394 | **G2 software ready**: first real travel once the legal and insurance items in §29 are done |
| S11 | 19 Jul–1 Aug | DASH-1 (1 of 13) · DASH-2 (5) · DASH-3 (5) · OPS-3 (3) · CARE-1 (8) · CARE-2 (8) · CARE-3 (5) · CARE-4 (1 of 5) | 36 | 430 | Feature-complete for the pen test and accessibility audit (book both by S10) |
| S12 | 2–15 Aug | CARE-4 (4 of 5) · NOTIF-1 (5) · STEP-1 (8, next cut) · SEC-1 (8) · QA-1 (8) · PERF-1 (3 of 5) | 36 | 466 | Pen-test and audit fixes |
| S13 | 16–29 Aug | PERF-1 (2 of 5) · AI-16 (5) · ANA-1 (5) · CONT-1 (5) · LAUNCH-1 (8) + 11 buffer | 25 | 491 | §29 checklist |
| S14 | 30 Aug–12 Sep | Buffer (36) | 0 | 491 | **Public launch decision → week of 13 Sep** |

**Capacity** = 15 × 36 = 540; committed 491; **buffer 49 (10.0%)**. That is 2 pts in S0, 11 in S13 and 36 in S14.

**Per-person check.** The table above pools the two engineers. I also ran a two-lane schedule:
- each engineer at 18 pts per sprint;
- full-stack-only stories go to the full-stack engineer (UI, payments, consent, security ownership);
- AI-only stories go to the AI engineer;
- "either" stories go to whoever is free first.

It gives the same answer: **G1 software ready at the end of S9, all work done in S13** (full-stack lane 249 of 270 pts, AI lane 242 of 270). It holds only because the AI engineer takes general product work:
- before G1: data layer, auth and CMS (≈ 80 of 110 "either" pts);
- after G1: travel desk, booking records, care plan, notifications, analytics (≈ 75–80 of 94 "either" pts).

**From S10 the AI engineer works mostly on non-AI stories, in TypeScript (ADR-001).** The AI engineer role description (Hiring Pack §3.1) should say this when it is next used.

## 7. Check against F-07 (~Sep 2027)

| Sensitivity | Closed beta from | Public launch week | Fits ~Sep? |
|---|---|---|---|
| **Base: Day 1 = 15 Feb 2027, 36 pts per sprint** | **5 Jul** | **13 Sep** | **Yes, with no margin beyond the buffer** |
| Day 1 = 1 Feb | 21 Jun | 30 Aug | Yes |
| Day 1 = 1 Mar | 19 Jul | 27 Sep | Yes (last start that fits) |
| Day 1 = 15 Mar | 2 Aug | 11 Oct | **No** |
| Day 1 = 5 Apr | 23 Aug | 1 Nov | **No** |
| Day 1 = 3 May | 20 Sep | 29 Nov | **No** |
| Capacity 40 (no allowance used) | 21 Jun | 30 Aug | Yes (but QA work then goes undone) |
| Capacity 32 (heavier tech-lead or QA load) | 19 Jul | 11 Oct | **No** |
| Story growth > 49 pts | — | +2 weeks per extra 36 pts (after cutting STEP-1, which saves 8) | At risk |

Dates are G1 = Day 1 + 20 weeks and launch = Day 1 + 30 weeks.

**Said plainly:** the ~Sep 2027 target holds only if engineers start by about 1 Mar 2027 and the planner stories don't grow by more than ≈ 10%. Under F-11 no start date is set, so today the target isn't tied to anything. These dates also assume the non-software gates keep pace. Any one of these could set the launch date instead of software:
- ≥ 2 verified hospitals per hub (A5, R22);
- counsel Part B;
- a coordinator staffing the G1 review queue;
- free slots for the pen test and accessibility audit;
- 2 weeks of beta metrics (a 5 Jul beta allows 10 weeks).

## 8. What the post-beta trigger buys (frontend engineer + QA 0.5)

I read "after the closed beta" as **after G1 passes**.

The T-012 triggers (`Finance/Sprint-1-Budget-Guardrails.md` §4) are:
- **frontend engineer:** G1 passed, plus plan → request ≥ 10% over the last 4 weeks on ≥ 200 plans;
- **QA 0.5:** G1 passed, plus ≥ 2 verified hospitals per hub;
- **both:** a 6-month runway guard. At the ₹1.5 Cr example capital, the frontend engineer alone from August passes it; frontend + QA together from August fails.

With 4 weeks of beta data and hiring lead time on top, **the realistic earliest start is about 8 weeks after G1. That is the last row below.** The earlier rows show what a faster decision would buy.

**Capacity once they join:**
- first sprint: **48** = full-stack 18 (20, minus 2 to onboard the new engineer) + AI 20 + frontend 10 (ramp-up). QA 0.5 takes over the 4-pt allowance;
- from then on: **60** = 20 + 20 + 20.

**Cost: ≈ ₹2.45 L a month** (financial model rows 17–18: ₹1.85 L + 0.5 × ₹1.2 L) [E].

| Frontend + QA start | Same scope (491 pts) | Cut items 1–3 restored (515 pts) |
|---|---|---|
| Lean only (no trigger) | Week of 13 Sep (buffer 49) | — |
| 2 weeks after G1 (S11, 19 Jul) | **Week of 30 Aug, 2 weeks earlier** (buffer 73) | Week of 13 Sep, unchanged (buffer 109) |
| 4 weeks after G1 (S12, 2 Aug) | Week of 30 Aug, 2 weeks earlier (buffer exactly 49, no margin) | Week of 13 Sep (buffer 85) |
| 8 weeks after G1 (S14, 30 Aug) | Week of 13 Sep, **no change** | Week of 27 Sep, 2 weeks later |

**What the founder gets for ₹2.45 L a month:**
- at most 2 weeks off the launch date; or the three cut Should items back at the same launch week, with a thicker buffer;
- **60 instead of 36 pts per sprint after launch (+67%)**;
- a dedicated QA person for the §14.0 quality bar.

The 2-week gain is an upper bound. In the two-lane check, a late-joining engineer idles near the end because few stories are left.

**Launch moves only if capacity arrives before the hardening sprints (S12–S13).** A trigger after G1 mainly buys capacity after launch, plus quality risk reduction. T-012 defines the trigger itself.

## 9. How the never-cut items stay covered without a frontend engineer or QA

| Never-cut item | Stories (lean sprint) | Owner | How it's checked |
|---|---|---|---|
| **Planner hard gates** | AI-2 safety and redaction (S4); ITIN-2 rules D1–D20 (S4); AI-4 validator (S5); AI-8 eval v1 + CI gate (S6); AI-14 eval v2 + red team (S8); FLAG-1 kill switch (S8); OPS-2 review queue (S8) | AI engineer; tech lead reviews | The eval gate blocks merges on planner paths. G1 needs the hard gates to pass on v2. Clinical advisor and Bengali reviewer cover the safety and parity cases (FA-8) |
| **Consent** | AUTH-3 consent centre (S2); AUD-1 audit (S2); DPDP-1 (S9, moved before G1) | Full-stack / tech lead | The PR checklist's "consent check on sensitive reads" item. Counsel drafts from T-010 |
| **Security** | SET-2 (S0); AUTH-5 staff MFA (S2); HUB-2 secure reply links (S8); DOC-1 documents (S8–S9); SEC-1 pen-test fixes + restore drill (S12) | Tech lead | `01` baseline and `03` repository controls from Day 1. A founder + tech lead security check before G1 (from the allowance). External pen test before G3 (₹2.5 L, kept) |
| **Accessibility** | DES-2 axe checks (S0–S1); QA-1 audit fixes (S12) | Full-stack | axe in CI on every UI PR; Lighthouse CI ≥ 95 accessibility; the designer reviews states and contrast; the founder does a keyboard and screen-reader smoke test each sprint; **external WCAG 2.2 AA audit kept (F-07)**. If STEP-1 ships, include it in the auditor's re-test |
| **§14.0 quality bar** | PERF-1 (S12–S13); visual regression and device pass from S1 (allowance) | Full-stack; designer 0.5 | Lighthouse and performance budgets in CI; design review on user-facing PRs (two review slots a week); founder's device pass (low-end Android, iOS Safari); 5-user usability tests per major flow (designer, S6–S8) |

## 10. Proposed edits (not applied) for T-017a and T-017

"Pointer" = the short T-017a note (C-02). "Re-cut" = the full T-017 change. Items marked **founder** change a date or target that only the founder approves (handbook §8).

| # | File · section | Current text (short) | Proposed |
|---|---|---|---|
| E1 | `README.md` line 3 | "…and **development starting 4 Jan 2027**." | "…and development starting on engineers' Day 1 (lean team, F-07; no start date yet, F-11)." |
| E2 | `README.md` Timeline (lines 29–33) | "Build starts 4 Jan 2027. Closed beta around 12 Apr. Public launch target: week of 7 Jun 2027. 10 paid journeys by Sep 2027." | Pointer: "Superseded by F-07: public launch ~Sep 2027." Re-cut: "Counted from engineers' Day 1 [E]: internal alpha Day 1 + 14 weeks; closed beta Day 1 + 20 weeks; public launch Day 1 + 30 weeks (week of 13 Sep 2027 if Day 1 = 15 Feb 2027). See `Sprint-1/engineering/04-capacity-plan.md`." 10 paid journeys: move to ≈ Dec 2027 [E] (**founder**; T-012 to confirm with the launch-delay input) |
| E3 | PRD-4 §20.3 heading | "(public launch target: week of 7 Jun 2027)" | "(public launch target: ~Sep 2027, lean team F-07)" |
| E4 | PRD-4 §20.3 item 11; §20.1 rows 14–16 | "WhatsApp if Should items fit"; Notes columns | "WhatsApp API cut for launch (PRD-5 §D cut line 1–3 applied, F-07); WhatsApp Business app by hand". Add "Cut for launch (F-07)" to rows 14 (WhatsApp API), 15 (copilot) and 16 (fare-search API) |
| E5 | PRD-4 §23 heading | "Development Roadmap — development starts Mon 4 Jan 2027" | "Development Roadmap — starts on engineers' Day 1 (lean team, F-07)" |
| E6 | PRD-4 §23.1 tracks A and B | "public launch target week of 7 Jun 2027"; "by closed beta (Apr)" | "~Sep 2027 (F-07)"; "by closed beta (~Jul [E])" |
| E7 | PRD-4 §23.2 sprint table | S0–S10, 4 Jan – 6 Jun | Pointer: "Dates and team superseded by F-07; lean re-cut in `Sprint-1/engineering/04-capacity-plan.md` §6." Re-cut: replace with the §6 table (S0–S14, relative to Day 1) |
| E8 | PRD-4 §23.3 milestones | 14 Mar alpha; ~12 Apr closed beta; first journeys from Apr; 13 May DPDP compliant; week of 7 Jun launch; Sep 2027 ≥ 10 paid journeys | Alpha Day 1 + 14 weeks; closed beta Day 1 + 20 weeks; first journeys after G2 (Day 1 + 22 weeks at the earliest); "13 May 2027 DPDP Phase III: compliant before the first real beta user (G1 is now after 13 May)"; launch ~Sep 2027 (**founder**, F-07 already approved); ≥ 10 paid journeys ≈ Dec 2027 [E] (**founder**) |
| E9 | PRD-4 §24.1 team table | "Team (Scenario 2)"; designer 1.0; frontend full-stack 1.0; QA 0.5 from month 2 | "Team (lean, F-07)": designer 0.5 to launch, then 0.25 (model rows 13–14); frontend full-stack and QA "added after G1 only if the T-012 trigger is met"; coordinators "1 from closed beta (~Jul [E])" |
| E10 | PRD-4 §24.2 recommendation | "fund **Scenario 2** … possible by June. Scenario 1 pushes launch to around Sep 2027" | "The founder chose lean (F-07): about Scenario 1, keeping the accessibility audit. Public launch ~Sep 2027. Budget per `Finance/Sprint-1-Budget-Guardrails.md` (T-012)." |
| E11 | PRD-4 §25 North Star | "Target 10 by Sep 2027" | "Target 10 by ≈ Dec 2027 [E]" (**founder**) |
| E12 | PRD-4 §28.1 A17 | "The Scenario 2 team delivers S0–S10 by early June" | "The lean team delivers the re-cut S0–S14 at ~36 pts per sprint by ~Sep 2027". Impact column: "Cut STEP-1 next, then slip the launch" |
| E13 | PRD-4 §29 gate targets | G1 "(target ~12 Apr)"; G2 "(target May)"; G3 "(target week of 7 Jun)" | G1 "(target Day 1 + 20 weeks; ~Jul)", and add "DPDP Phase III features (DPDP-1) live" to G1; G2 "(after G2 software is ready, Day 1 + 22 weeks; ~late Jul–Aug)"; G3 "(target ~Sep 2027)" |
| E14 | PRD-4 §30 "Week of 4 Jan" row | "Hire or confirm designer, 2 full-stack engineers, AI engineer; set up repo…" | Replace the Track A cells with a pointer to `Sprint-1/engineering/02-week-1-plan.md`, and note F-07 and F-11 (outside §23–24 but date-bound) |
| E15 | PRD-4 §26 R31 | "full-time designer" | "designer 0.5 with design-review slots; external accessibility audit" |
| E16 | PRD-5 §D heading | "(2-week sprints from 4 Jan 2027; Scenario 2 team)" | "(2-week sprints from engineers' Day 1; lean team, F-07; re-cut in `Sprint-1/engineering/04-capacity-plan.md`)" |
| E17 | PRD-5 §D capacity line | "**Capacity ≈ 60 pts/sprint**: 2 full-stack engineers ≈ 20 each and 1 AI engineer ≈ 20" | "Lean (F-07): ≈ 36 pts per sprint planned (20 + 20 nominal, minus 4 for QA work with no QA hire); ≈ 60 once the frontend engineer and QA join" |
| E18 | PRD-5 §D backlog table | S0–S10 by date | Pointer (as E7). Re-cut: the §6 table, marking the moves in §5 (DPDP-1 earlier; QUO/PAY/INV/PAY-2 after G1; SAFE-1 earlier; STEP-1 later) |
| E19 | PRD-5 §D cut line | Items 1–5, "if the team falls behind" | Add: "Under F-07, items 1–3 are applied from the start. STEP-1 is next (trigger: buffer more than half used by the end of S10). Never-cut list unchanged" |
| E20 | PRD-5 §D capacity check | "Planned S1–S10 ≈ 505 · Capacity 600 · Headroom ≈ 16%" | "Stories S0–S10: 515 (S1–S10: 475; the earlier 505 included S10's 30-pt buffer, so full-team headroom was 21%). Lean: committed 491; capacity 15 × 36 = 540; buffer 49 (10%)" |
| E21 | PRD-5 §E row 9 | "**Development starts 4 Jan 2027**" | "Development starts on engineers' Day 1 (F-07, F-11)" |
| E22 | `Sprint-0/README.md`, last paragraph | "every week the team starts after mid-January moves the June launch by about a week" | "every week Day 1 falls after 15 Feb 2027 moves the ~Sep 2027 launch by about a week (`Sprint-1/engineering/04-capacity-plan.md` §7)". Its "What only you can do now: 1. Hire" and Hiring Pack §1 (Scenario 2 roles and January starts) also predate F-07 and F-11; the CEO decides how to mark them |
