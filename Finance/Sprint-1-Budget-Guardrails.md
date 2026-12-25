# Sprint 1 budget guardrails: agent-built plan (F-11), with full and lean for comparison

Prepared by mj-finance-analyst for the founder · 23 Dec 2026 · Task T-012 (with amendment A1) · Workbook: `Finance/MedJourney-Financial-Model.xlsx`

> **Example capital.** Every runway, surplus and "runs out" figure uses the **example capital of ₹1.5 Cr** in Assumptions!B8. Your real figure (FA-7) is still open. Type it into B8 and the model, including the Spend Tracker, updates.
>
> **Recalculation pending.** LibreOffice could not run inside the agent sandbox, so the saved workbook has not yet been recalculated. The figures here come from hand working (§9) and an independent script.
> - The script evaluated all 1,155 formulas with 0 errors.
> - It reproduces the original full-plan results and the first-pass lean results exactly.
> - The CEO session will run the recalculation and confirm (§10).

**Question:** with no hires (F-11), what does 2027 cost, how long does the money last, and how does that compare with the full and lean teams?

**Answer in one line:** building with the AI agent team and no hires, 2027 needs about **₹0.49 Cr including the ₹4 L reserve**. There are no paid journeys and no revenue, because a journey needs operations staff. With operations staff from Jul 2027 [E], the need is ₹0.51 Cr base (₹0.46–0.53 Cr) with 10 paid journeys. At the ₹1.5 Cr example, about ₹1.0 Cr would be left at the end of 2027.

## 1. The three plans compared (2027 capital need incl. reserve, base volume)

| Plan (Assumptions!B6) | Launch delay 0 | **Launch delay 3 (as set)** | Paid journeys 2027 (delay 3) | Break-even, paid journeys a month |
|---|---|---|---|---|
| 1. Full team | ₹1.57 Cr | ₹1.63 Cr | 10 | 31 |
| 2. Lean team (F-07) | ₹1.11 Cr | ₹1.18 Cr | 10 | 21 |
| **3. Agent-built, no hires; ops staff off (current setting)** | **₹0.49 Cr** | **₹0.49 Cr** | **0** | none possible: no journeys without ops staff |
| 3. Agent-built, ops staff from Jul 2027 [E] | ₹0.45 Cr | ₹0.51 Cr | 10 | 8 |

- **Exact figures (delay 3):**
  - plan 1: ₹1,63,47,307;
  - plan 2: ₹1,17,92,307;
  - plan 3 with ops off: ₹49,16,300;
  - plan 3 with ops from Jul: ₹50,60,107 (low ₹52,80,704; high ₹46,18,914).
  - At delay 0, plan 1 is ₹1,56,85,518 and plan 2 is ₹1,11,30,518.
- **No plan breaks even in 2027.**
- **Plan 3 with ops off: the model's break-even row shows 6.** Scenarios row 14 reports 6 paid journeys a month at the December cost base without ops staff. That figure cannot be reached, because a journey needs a coordinator.
- **Plan 3 with ops on: 8 paid journeys a month.**
- **Scope.** The model does not judge whether the agent team can reach the public-launch quality bar (G3) by about Sep 2027. The launch delay is held at 3 months for every plan.

## 2. What plan 3 contains

- **Zero:**
  - the designer, AI engineer, both full-stack engineers and QA;
  - take-home test fees (₹60,000).
- **Kept:**
  - counsel retainer and CA;
  - all legal one-offs, trademark and incorporation;
  - insurance (₹3 L), pen test (₹2.5 L), accessibility audit (₹0.75 L), NABH (₹29,500);
  - hub visits (₹1.5 L; the founder travels);
  - cloud, external services and tools, at lean levels;
  - the planner-runtime Claude API line (₹20,000 a month, row 31).
- **New: "AI agent usage (build team)",** ₹33,150 a month from January [E] (§3). This line is separate from the planner-runtime API line.
- **Operations staff toggle** (Assumptions!B78, **currently 0**; start month B79 = 7 [E]).
  - It switches coordinator 1, the travel desk (0.5) and the care coordinator (0.5) on and off: **₹97,500 a month** when on.
  - **While it is 0, paid journeys are 0.** A paid journey needs a coordinator (PRD-4 §24.1), so the model has no journeys, no revenue and no variable costs.
  - When it is 1, journeys and staff start in the start month. Plans 1 and 2 keep their original staff schedules; the toggle applies to plan 3 only.
- **Kept at lean values, but your call (F-11).** F-11 names advisors and a Bengali reviewer among the people engaged only on your say-so. I kept these four costs to stay cautious on cash; set the matching column H cells to 0 if you are not engaging them:
  - partnerships advisor: ₹4.05 L (H23–H24);
  - clinical advisor: ₹2.75 L (H25);
  - content and human translation: ₹1.5 L (H35);
  - the 24×7 hotline: ₹64,000 (H37). It is telephony, not staff, so the toggle does not cover it.
- **2027 totals, ops off: ₹45,16,300.**
  - team (advisors, counsel, CA): ₹12.20 L;
  - recurring: ₹18.42 L, of which AI agent usage is ₹3.98 L;
  - one-off: ₹14.55 L.

## 3. AI agent usage (build team): two views [E]

| View | Monthly | 2027 | How |
|---|---|---|---|
| Claude subscription | ₹17,000 | ₹2.04 L | 1 seat × US$200 × ₹85 [E, VERIFY current Max price] |
| **API rates (model uses this, B81 = 2)** | **₹33,150** | **₹3.98 L** | 2 build sprints a month × 25 runs × 2.0M tokens × 1.5 (CEO overhead) = 150M tokens × US$2.60 per million × ₹85 |

- **Inputs** (blue, Assumptions!B82–B88; all [E] except the list rates):
  - **2 build sprints a month:** 2-week sprints (PRD-4 §23.2).
  - **25 runs per sprint:** Sprint 1 had 9 specialist runs, up to 3 reworks and CEO reviews. Build sprints add coding, test and fix runs.
  - **2.0M tokens per run:** Sprint 1 wave 1 used 2.30M tokens over 6 runs, about 0.38M a run. That count is harness-reported and its mix is unknown. Build runs re-read code and test output, so I assume about 5×.
  - **50% overhead:** the CEO's own tokens are not in the subagent totals.
  - **US$2.60 per million tokens:** an assumed mix of 70% cache read at $0.20, 22% input at $4 and 8% output at $20. The list rates are [F], Opus 5.5, cached 3 Nov 2026 (SPRINT-PLAN §8).
- **Cross-check against Sprint 1.** At $2.60 per million, wave 1's 2.30M tokens cost about US$6 (US$3–15 depending on the mix). That is inside the approved US$50–120 for the whole sprint. The build-month estimate is about 20× a spec sprint's tokens.
- **Range.**
  - Low: the central volume at $1.25 per million (mostly cache reads) gives ₹15,900 a month.
  - High: twice the volume at $6.40 per million (no caching) gives ₹1.63 L a month.
  - That is ₹1.9–19.6 L a year, and moves plan 3's need to ₹0.47–0.65 Cr (ops off).
- **Subscription vs API.** The subscription is cheaper if one seat's usage limits cover a build pace. I can't confirm that, so the model uses the API view.

## 4. Capital table, plan 3 (delay 3, base)

"Runs out" means the first month usable capital (capital − ₹4 L reserve) goes below zero.
- After Dec 2027, December's net cash out is held flat [E]: ₹2.45 L a month with ops off, ₹2.10 L with ops on.
- That assumes no hires, no growth and flat costs, so treat dates years out as illustration only.
- I added ₹0.5 Cr and ₹0.75 Cr rows, because plan 3's need is about ₹0.5 Cr.

| Capital | Ops off: surplus / (gap) | Ops off: runs out | Ops from Jul 2027: surplus / (gap) | Ops from Jul: runs out |
|---|---|---|---|---|
| ₹0.50 Cr | ₹0.8 L | Jan 2028 [E] | (₹0.6 L) | **Dec 2027** |
| ₹0.75 Cr | ₹25.8 L | ~Nov 2028 [E] | ₹24.4 L | ~Dec 2028 [E] |
| ₹1.00 Cr | ₹50.8 L | ~Sep 2029 [E] | ₹49.4 L | ~Dec 2029 [E] |
| ₹1.25 Cr | ₹75.8 L | ~31 months after Dec 2027 [E] | ₹74.4 L | ~35 months after [E] |
| **₹1.50 Cr (example in B8)** | **₹100.8 L** | ~41 months after [E] | ₹99.4 L | ~47 months after [E] |
| ₹1.75 Cr | ₹125.8 L | ~51 months after [E] | ₹124.4 L | ~59 months after [E] |
| ₹2.00 Cr | ₹150.8 L | ~62 months after [E] | ₹149.4 L | ~71 months after [E] |
| Your real figure | FA-7 open | — | — | — |

- **Minimum to cover 2027 in plan 3:** about ₹0.49 Cr with ops off, or ₹0.51 Cr with ops from Jul (₹0.53 Cr in the low case).
- **For comparison, at ₹1.5 Cr:** lean (plan 2, delay 3) leaves ₹32 L at the end of 2027 and runs out about May 2028. Full (plan 1) has a ₹13 L gap.

## 5. Launch delay (how volumes are shifted)

- **Method.** Assumptions!B10 "Launch delay (months)" = 3. Each month reads the volume defined for 3 months earlier: `IF(month > B10, INDEX(Assumptions!$B$72:$M$74, scenario, month − B10), 0)`.
  - In plan 3 the result is also multiplied by the ops-staff row (Monthly row 48).
  - The volume definitions (Assumptions rows 72–74) are unchanged. Set B10 to 0 for the original timing.
- **Base effect.** Journeys start in Aug, not May. The Oct–Dec definitions (15 journeys) fall into 2028, so 2027 has 10 journeys instead of 25. That raises the lean and full capital need by ₹6.62 L (15 × ₹44,119 contribution).
- **Limit.** Plan 2's launch-linked costs still start on the June calendar; this waits for T-017. In plan 3, the ops start month controls those staff costs instead.

## 6. The two levers that move plan 3 most

1. **AI agent usage pace and price.**
   - Central ₹33,150 a month; the range is ₹15,900 to ₹1.63 L.
   - That moves 2027 need between ₹0.47 Cr and ₹0.65 Cr. It is the least certain line in plan 3.
   - Replacing B82–B88 with the first build sprint's real usage will narrow it most.
2. **Whether and when operations staff start.**
   - This is the on-switch for all revenue, at ₹97,500 a month.
   - With delay 3 and ops from Jul: +₹5.85 L staff cost against +₹4.41 L contribution from 10 journeys in 2027.
   - After that, break-even needs 8 paid journeys a month (₹3,42,400 ÷ ₹44,119).

## 7. Reference only: what each role would cost, if and when you choose to hire (F-11)

This is reference only, not a recommendation. Under F-11, people are engaged only when you say so. The conditions are the KPI checks agreed in the first pass.

| Role | Monthly cost | KPI conditions agreed in the first pass |
|---|---|---|
| Operations staff (toggle B78): coordinator 1, travel desk 0.5, care coordinator 0.5 | ₹97,500 | Needed for any paid journey (PRD-4 §24.1). G1 needs 1 coordinator on the review queue |
| Lean tech team (plan 2): designer 0.5, AI engineer, full-stack tech lead | ₹6,50,000 (₹6,00,000 once the designer drops to 0.25) | F-07 describes it as the eventual plan |
| Frontend engineer | ₹1,85,000 (B17; Hiring Pack §5: ₹1.5–2.2 L) | G1 passed; plan → journey request ≥ 10% over 4 weeks, on ≥ 200 plans [E] |
| QA engineer, 0.5 FTE | ₹60,000 (B18 × 0.5) | G1 passed; ≥ 2 verified hospitals per hub |
| Coordinator 2 (English/Swahili) | ₹50,000 (B20) | Quoted → paid ≥ 20% over 8 weeks, on ≥ 10 quotes [E]; ≥ 4 journeys in India at once, or coordinator 1 above 140 h a month [E] |

**Reference guardrail [E]:** with the cost added to the model (its plan FTE in column D or H, start month in column E), the Spend Tracker should still show ≥ 6 months of runway at the end of the start month.

## 8. Spend Tracker and spend guardrails

- **Layout.** One row per month of 2027. The categories match Monthly: Team, Recurring non-team (now including AI agent usage), One-off, Variable costs, Total spend and Net revenue.
- **Columns for each category:**
  - **Budget:** green, linked to Monthly.
  - **Actual:** blue text on pale blue, the only cells you type in.
  - **Variance:** actual − budget.
- **Cash and runway columns.** These use the actual where entered, and the budget otherwise:
  - net cash out;
  - cumulative net spend;
  - usable capital left;
  - % of capital used;
  - **months of runway left** (usable capital ÷ average net cash out of this month and the next two).
- **Summary cell.** B8 shows the first month usable capital runs out.
- **Revenue.** Only MedJourney fees and disclosed margins count. Hospital bills (D3) and pass-through money are never entered.
- **Agent usage.** Enter the subscription or API bills in the Recurring actual each month. They replace the [E] estimate.

**Spend guardrails [R]:**
- If a category runs > 10% over budget two months in a row, review it before new commitments.
- Below 6 months of runway, make no new recurring commitments.
- Below 3 months, re-scope using the PRD-5 §D cut order. Accessibility, security, consent and the planner hard gates are never cut.

## 9. Hand checks

1. **AI agent usage = ₹33,150 a month.** 2 × 25 × 2.0M × 1.5 = 150M tokens. 150 × US$2.60 = US$390. US$390 × ₹85 = ₹33,150. Over 12 months, ₹3,97,800, which matches Monthly N31.
2. **Plan 3 need, ops off = ₹49,16,300.**
   - Team ₹12,20,000: partnerships advisor 3 × ₹90,000 + 3 × ₹45,000; clinical advisor 11 × ₹25,000; counsel 9 × ₹40,000; CA 12 × ₹15,000.
   - Recurring ₹18,41,800: Claude API ₹2,20,000; cloud ₹2,75,000; external services 10 × ₹30,000; tools 12 × ₹11,250; content 5 × ₹30,000; marketing 8 × ₹37,500; hotline 8 × ₹8,000; AI agent ₹3,97,800.
   - One-off ₹14,54,500: ₹15,14,500 less ₹60,000 take-home fees.
   - Total ₹45,16,300. There are no journeys, so every month is negative and the peak is December. Add the ₹4,00,000 reserve: **₹49,16,300**.
3. **Plan 3 break-even with ops on = 8.**
   - December fixed cost is ₹3,42,400: the ops-off December cost of ₹2,44,900, plus ₹97,500 of ops staff.
   - The ₹2,44,900 is clinical advisor ₹25,000 + counsel ₹40,000 + CA ₹15,000 + API ₹20,000 + cloud ₹25,000 + external ₹30,000 + tools ₹11,250 + marketing ₹37,500 + hotline ₹8,000 + AI ₹33,150.
   - ₹3,42,400 ÷ ₹44,119 = 7.8, rounded up to **8**.
4. **Contribution per journey = ₹44,119.**
   - Net revenue ₹57,975 = fee ₹40,000 + 30% × ₹25,000 − 5% refunds + ₹11,500 margin + 30% × ₹4,500.
   - Less variable cost ₹13,856 = 2% of ₹3,03,500 + ₹4,000 + ₹2,000 + ₹1,786 AI.
5. **Plan 3 need, ops from Jul (base) = ₹50,60,107.** ₹45,16,300 + 6 × ₹97,500 = ₹51,01,300. Less 10 × ₹44,119 (₹4,41,193), plus the ₹4,00,000 reserve.

## 10. Recalculation pending: expected values

Until recalculation runs, the formulas have no cached values (Excel recalculates on open). The outputs not yet confirmed in the file are every formula result, in particular:
- Scenarios rows 5–21;
- Unit Economics D24–D25;
- Monthly rows 6–72;
- Assumptions B38 and B89–B91;
- the Spend Tracker.

Expected (plan 3, ops off, delay 3, base, ₹1.5 Cr example):

| Cell | Expected |
|---|---|
| Assumptions B89 / B90 / B91 / B38 | 17,000 / 33,150 / 33,150 / 33,150 |
| Scenarios B5:D5 / B10:D10 / C12 / C13 / C14 / C15 | 0 / 49,16,300 each / 1,00,83,700 / "Not in 2027" / 6 / 0 |
| Monthly N21 / N31 / N32 / N45 / N47 / N50 / M58 | 12,20,000 / 3,97,800 / 18,41,800 / 14,54,500 / 45,16,300 / 0 / 1,00,83,700 |
| Unit Economics D24 / D25 | 2,44,900 / 6 |
| Spend Tracker B8 / W23 / Y23 / B26 / B27 | "Not in 2027" / 1,00,83,700 / 41.2 / 0 / 0 |

## 11. Recommendation [R] (your decisions)

1. **Give FA-7.** Plan 3 needs about ₹0.5 Cr for 2027. Any capital above that runs into 2028 or later at a low monthly burn.
2. **Confirm the plan-3 items I kept at lean values,** or set them to 0 in column H:
   - partnerships advisor ₹4.05 L;
   - clinical advisor ₹2.75 L;
   - content and translation ₹1.5 L;
   - hotline ₹0.64 L.
3. **Verify the subscription price** (B83). After the first build sprint, replace B84–B88 with real usage.
4. **Enter actuals monthly in the Spend Tracker,** including the agent usage bills.

## 12. Assumptions

- **Model inputs.** All cost, pay, price and unit-economics inputs are unchanged (all [E]; sources in Assumptions column G).
- **Plan-3 rule:** plan 3 = lean, minus the engineer, designer and QA roles and take-home fees, plus the AI agent build line. Ops staff are gated by the toggle (A1).
- **New estimates [E]:**
  - AI agent usage inputs B82–B88 (§3);
  - ops start month Jul 2027, from closed beta around Apr + 3 months, with G1 needing 1 coordinator;
  - launch delay of 3 months for all plans (A1).
- **Runway after Dec 2027** holds December's net cash out flat [E].
- **Revenue** is MedJourney fees and disclosed margins only; hospital bills are never included (D3). GST and tax are not modelled.
- **Not in the model:** partnerships-advisor milestone fees (₹25,000–50,000 per verified hospital, up to 6; Phase-0/04 §8).
