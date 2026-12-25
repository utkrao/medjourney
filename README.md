# MedJourney — Plan and Product Requirements

Status: **v0.4 — 2026-12-23; Sprint 4 revision 2026-12-24.** The detailed PRD (Parts 1–5) has been rewritten for the full-service model, with the **AI Trip Planner as the core product**. **Development started 23 Dec 2026**, built by the AI agent team (F-11, F-12). Where documents differ, the PRD v0.4 wins over Plan v2.

**Start here: [MASTER-PLAN.md](MASTER-PLAN.md)** is the single record of the whole plan, from Phase 0 to production launch: phases, sprints, work packages, gates, founder actions, every decision, and how to resume in a new setup. **New laptop or new Claude account? Open [START-HERE-NEW-SETUP.md](START-HERE-NEW-SETUP.md) first**: the day-one checklist and the first message to paste into Claude Code.

| File | Contents |
|---|---|
| [PRD-1-Strategy-and-Context.md](PRD-1-Strategy-and-Context.md) | 1 Executive summary · 2 Vision · 3 Problem · 4 Market, hubs & competition · 5 Personas · 7 Scope · 8 Customer journey |
| [PRD-2-Product-Requirements.md](PRD-2-Product-Requirements.md) | 9 Functional requirements (modules A–M) · 10 Plan editor · **11 AI Trip Planner (core)** · 12 Managed booking · 13 Post-treatment care · 13A Tourism |
| [PRD-3-UX-Tech-Data-Partners-Legal.md](PRD-3-UX-Tech-Data-Partners-Legal.md) | **14 UX incl. 14.0 professional-website quality bar** · 15 Architecture · 16 Data model · 17 Partners · 18 Business model · 19 Legal/security |
| [PRD-4-MVP-Plan-and-Operations.md](PRD-4-MVP-Plan-and-Operations.md) | 20 MVP scope · 21 Flows · 22 Stories · **23 Development roadmap (§23.0 current plan; original sprints S0–S10 kept for reference)** · 24 Team/budget · 25 KPIs · 26 Risks · 27 Edge cases · 28 Assumptions · 29 Staged launch gates · 30 Next steps |
| [PRD-5-Appendices.md](PRD-5-Appendices.md) | A Feature matrix · B Screen inventory (62) · C Sample journey · **D Engineering backlog (stories and points; original sprint plan superseded)** · E Decisions · F Optional research kit · G MVP scope |
| [PLAN-v2-Full-Service.md](PLAN-v2-Full-Service.md) | Business plan: founder's model, gap check, responsibility split, markets and waves, packages and unit economics, decisions D1–D6 (confirmed) |
| [Phase-0/](Phase-0/README.md) | Parallel tracks that don't block development: hospital outreach, counsel brief, optional interview guides |
| [Finance/](Finance/MedJourney-Financial-Model.xlsx) | Self-funded financial model (2027): budget, runway, break-even, full vs lean team, low/base/high volume |
| [ops/](ops/AGENT-HANDBOOK.md) | **AI agent team:** handbook, status board, decision log. Agents live in `.claude/agents/` (mj-ceo + 10 specialists) |
| [Sprint-4/](Sprint-4/SPRINT-PLAN.md) | **Sprint 4 (AI team, started 24 Dec 2026, F-32):** contracts v1.5, WP-16 part 2 on Node built-ins, and the documents sweep. No packages (C-37) |
| [Sprint-3/](Sprint-3/SPRINT-PLAN.md) | **Sprint 3 (AI team, closed 24 Dec 2026):** contracts v1.4, design pass, IATA-agent outreach drafts and February visit sheet, WP-16 part 1 on Node built-ins, and the no-package re-plan |
| [Sprint-2/](Sprint-2/SPRINT-PLAN.md) | **Sprint 2 (AI team, closed 24 Dec 2026):** the planner's deterministic core (WP-01 to WP-11) in `app/`, and the API contract in `Sprint-2/api/` |
| [Sprint-1/](Sprint-1/SPRINT-PLAN.md) | **Sprint 1 (AI team, closed 23 Dec 2026):** planner contracts and eval set, planner UX, engineering build plan, plus outreach and counsel drafts in `Phase-0/` |
| [Sprint-0/](Sprint-0/README.md) | **Sprint 0 (spec-first, 23 Dec 2026):** hiring pack, design system v1, [design preview canvas](https://claude.ai/artifact/NNaaptwS7khQq1qgK4ZJhU), data model v1, planner engine spec, eval set v0, planner data templates |

**Headline.** MedJourney is a full-service medical travel company that takes care of everything except the medicine:
- flights;
- visa coordination;
- stay, transfers and interpreters;
- all communication with hospitals;
- post-treatment care, with 6 months of follow-up.

The **AI Trip Planner** on a professional website is the front door: a complete, honest plan with real costs in minutes, converted into a managed journey by our team. Hospitals carry full clinical responsibility.

Intake is open to all countries, delivered from Kolkata and Mumbai. Revenue comes from the free planner and consultation, then Essential or Complete packages, with travel and care passed through at disclosed rates. Patients pay hospitals directly, and there are no hospital commissions.

**Timeline:**

*Re-planned 24 Dec 2026 (T-017; details in PRD-4 §23.0).* The AI agent team builds (F-11, F-12); the human-only gates set the dates.

- Build started 23 Dec 2026 in `app/`. AI Sprints 2–3 built the planner's deterministic core and the first planner API handlers on Node built-ins; Sprint 4 continues without packages (F-32). The website (WP-15) needs packages, which are on hold: the managed policy blocks reading `node_modules` (C-37), and how package work happens is the founder's call (F-31, F-32). The live spike needs an API key (FA-10).
- Closed beta: date set by the founder, not before May 2027 [E]. It needs verified hospitals, counsel's B6 answer (F-13), the clinical and Bengali reviews, and a person reviewing every plan.
- Public launch target: about Sep 2027 (F-07), if the launch gates pass.
- Paid journeys need operations staff, hired only when the founder decides (F-11).

**Founder decisions:**
- **2026-11-07:** hybrid revenue (since replaced); Kenya fallback (since replaced); no existing contacts.
- **2026-12-23:** full-service model; all big countries; flights and post-treatment care in scope; D1–D6 confirmed as recommended; development starts now with interviews optional; the AI trip planner is the core build; the whole website must be professional.
