# MedJourney PRD — Part 4: MVP, Roadmap, Budget, Metrics, Risks

**Covers PRD sections 20–30** · **Status: v0.4 · 23 Dec 2026.** Development-first plan with the **AI Trip Planner as the core build**, consistent with [Plan v2](PLAN-v2-Full-Service.md) and founder decisions D1–D6.

> **Sprint 4 revision (24 Dec 2026, T-044).** The label stays v0.4. Minimal edits so the text matches recorded decisions: public launch about Sep 2027 (F-07); the closed-beta date is set by the founder after the February visits (F-23); build phase B waits on the package route, not on FA-9 (F-26, F-31, F-32); no hiring lines (F-11); staffed targets tagged "once staffed" (F-15); planner data described as in Part 3 §15.4 (F-13). Fix pass (C-42): the North Star target is tagged an [E] stretch target, and US-09's margins are tagged once the founder sets a margin policy (C-12). Every change is listed in `ops/reports/T-044.md`.

> **Founder direction (23 Dec 2026):**
> - Start development now.
> - Interviews and other validation are optional and must not block building.
> - The AI-assisted trip planner is the major development.
> - The whole website must be professional.
>
> **How this plan honours it:** nothing gates *starting or continuing development*. Three gates remain, and they control **exposure to real patients**, not code (§29):
> 1. legal and insurance before anyone travels;
> 2. verified hospital data before it's shown as verified;
> 3. AI safety evals before the planner is public.

---

## 20. MVP Feature Prioritization

### 20.1 MoSCoW

| # | Capability | MoSCoW | Software vs manual | Notes |
|---|---|---|---|---|
| 1 | **AI Trip Planner**: anonymous and signed-in, options, chat, edit/regenerate, English/Bengali | **Must (core)** | Software | Part 2 §11 |
| 2 | **Professional public website** + CMS | **Must** | Software + content | Part 3 §14.0, Module M |
| 3 | Accounts, travellers, consent | Must | Software | Module A |
| 4 | Verified hospital directory + procedure protocols + planner data management | Must | Software + **manual verification** | Planner quality depends on it |
| 5 | Plan editor and step-by-step mode | Must | Software | §10 |
| 6 | Request journey → hospital communication hub + secure reply links | Must | Software + coordinator | Module J |
| 7 | Full-journey quote, payments, invoicing | Must | Software | Module L |
| 8 | Managed booking records (stays, transfers, interpreter) | Must | Software records, **manual fulfilment** | §12 |
| 9 | Travel desk (flights through the partner agent) | Must | Software records, **manual ticketing** | Module K |
| 10 | Journey dashboard | Must | Software | Module E |
| 11 | Care plan, after-return follow-up, "report a concern" | Must | Software + care coordinator | Module G |
| 12 | Admin console: pipeline, review queue, data management, audit | Must | Software | Module I |
| 13 | Email notifications (English/Bengali) | Must | Software | |
| 14 | WhatsApp Business API notifications | Should | Software; manual WhatsApp Business as fallback | |
| 15 | Coordinator copilot | Should | Software | §11.10 |
| 16 | Fare-search API | Should | Software; fallback is historical ranges + travel-desk quotes | [VERIFY] provider |
| 17 | Country guides (SEO content) | Should | Content | |
| 18 | Swahili / Arabic / Russian / French UI | Could | Software + translation | Arabic needs RTL QA |

### 20.2 Deferred and excluded

| Item | Decision | Reason |
|---|---|---|
| Own IATA ticketing / GDS integration | **Won't (MVP)**; Phase 3 if volume justifies it | Partner agent covers it (D4) |
| API booking for flights, stays, cabs | **Phase 2** | Manual first; automate repeated patterns |
| Collecting hospital bills | **Won't** | D3 |
| Native app | Won't | PWA + WhatsApp |
| Partner portals | Won't | Email + secure reply link |
| Tourism | Won't | Clinical clearance needed |
| Reviews/ratings | Won't | Needs verified-patient mechanism |
| Home-country clinic network | Phase 3 | D6 |
| Medicine supply or shipping | Won't | Separately regulated |
| Hospital referral fees | **Won't** unless counsel clears (A6) | D1 |

### 20.3 First release (public launch target: about Sep 2027, F-07)

1. Professional website with CMS: home (planner hero), treatments, destinations, hospitals, pricing, how it works, trust and safety, about, help, legal.
2. **AI Trip Planner:**
   - anonymous drafts, claimed on sign-up;
   - up to 3 options, chat refinement, item edit/lock/regenerate;
   - honest costs with confidence labels;
   - English and Bengali;
   - save, share, PDF.
3. Step-by-step mode on the same itinerary model.
4. Accounts, travellers, consents C1–C10, caregiver authorisation.
5. Verified directory for Kolkata and Mumbai (≥2 hospitals per hub), procedure protocols, planner data admin with stale-data report.
6. Request journey → hospital communication hub (verbatim messages and translations, secure reply links).
7. Full-journey quote → payment links (PA-CB gateway) → invoices with fee and pass-through lines separated.
8. Travel desk and managed booking records; dashboard with travel, messages, payments, care plan and emergency panel.
9. Care plan from the hospital's discharge plan; after-return follow-up scheduling; "report a concern".
10. Console: pipeline, planner review queue, threads, travel desk, care queue, data management, audit, analytics.
11. Email notifications (English/Bengali); WhatsApp if Should items fit.
12. Security baseline, DPDP features (consent, erasure, breach runbook), WCAG 2.2 AA, Core Web Vitals.

### 20.4 Feature detail

| Feature | Behaviour | Acceptance | Complexity | Priority | Success metric [E] |
|---|---|---|---|---|---|
| F1 Website + CMS | Professional pages, SEO, editable content | AC-M1–M3 | L | P0 | CWV "good"; visitor → planner start ≥ 25% |
| F2 **AI Trip Planner** | Intake → options → plan → chat refinement | AC-D1–D13; §11.11 hard gates | **XL** | **P0** | Plan generated ≥ 60% of starts; plan → journey request ≥ 10% |
| F3 Accounts and consent | Sign-up, travellers, C1–C10, claim plan | AC-A1–A5 | M | P0 | ≥ 70% sign-up completion from "Request journey" |
| F4 Directory + protocols + data admin | Verified profiles; source-tracked planner data | AC-B1–B5, AC-I3 | M | P0 | 0 unsourced values in planner output |
| F5 Plan editor / step-by-step | Edit, lock, add, step mode | AC-C1–C4 | M | P0 | ≥ 50% of plan viewers edit ≥1 item |
| F6 Hospital comms hub | Threads, reply links, verbatim + translation | AC-J1–J2, AC-I2 | M | P0 | Median hospital estimate ≤ 72h |
| F7 Quote, payments, invoicing | Full-journey quote → pay → invoice | AC-L1–L3 | M | P0 | Quoted → paid ≥ 20% |
| F8 Managed booking + travel desk | Records, evidence, ticketing rules | AC-F1–F4, AC-K1–K2 | M | P0 | 100% confirmed items with evidence |
| F9 Dashboard | Next action, travel, messages, payments, care | AC-E1–E3 | M | P0 | ≥ 50% weekly return during active journeys |
| F10 Care plan + follow-up | Hospital-plan-driven care tasks; concern reports | AC-G1–G5 | M | P0 | ≥ 90% of follow-ups on schedule |
| F11 Console | Pipeline, review queue, queues, audit | AC-I1–I3 | L | P0 | 100% journeys have an owner and next action |
| F12 Notifications | Email (Must), WhatsApp (Should), English/Bengali | Opt-out works; templates localised | M | P0/P1 | Delivery ≥ 98% |
| F13 Copilot | Coordinator drafts | §11.10 rules | M | P1 | Coordinator hours/journey ≤ 35 |
| F14 Fare-search API | Live indicative fares | Labelled `PROVIDER_INDICATIVE`; cached | M | P1 | Quoted vs ticketed fare within ±15% |
| F15 Emergency panel + arrival card | Always ≤2 taps in-trip | AC-G2 | S | P0 | — |
| F16 Kill switch + release stages | Feature flags | AC-D11 | S | P0 | — |

Complexity: S ≈ ≤1 week · M ≈ 1–3 weeks · L ≈ 3–6 weeks · XL ≈ 6+ weeks of one engineer [E].

### 20.5 Build vs manual

| Software | Manual (initially) |
|---|---|
| Website, planner, rules and cost engines, itinerary and versions, consent, directory display, comms hub, quotes, payments, invoices, booking records, dashboard, care plan, console, notifications | Hospital and partner verification, protocol collection, ticketing on the partner portal, stay/cab/interpreter/care fulfilment, visa document review, incident response, rate-card upkeep |

---

## 21. MVP User Flows

### Flow A — AI Trip Planner (primary)

1. Visitor → home → planner hero. Enters departure country, procedure, travellers and timing (accepts the C8 notice).
2. Staged progress → up to 3 options with costs and confidence labels.
3. Refines by chat or edits items; compares options.
4. "Request this journey" → sign-up (the plan carries over) → C2/C3 → hospital selection → optional records (C4).
5. Coordinator → hospital estimates (Flow C).

**Failure handling:**
- AI failure, timeout or kill switch → the catalogue notice (`ntc_coordinator_fallback.v2`, or `ntc_kill_switch.v2` for the kill switch), whose reply time is `[REPLY_TIME]` = "within 2 business days" (F-15), shown only when the request is actually stored for the team (C-28).
- Missing verified data → partial plan with `NEEDS_COORDINATOR` items.
- Hold-list country → coordinator contact.
- Emergency language → emergency message.

```mermaid
flowchart TD
  A[Home: planner hero] --> B[Inputs + C8 notice]
  B --> S{Safety screen}
  S -- Emergency / hold list --> S1[Emergency message or coordinator contact]
  S -- OK --> C[Retrieve verified data -> rules -> options -> LLM composes -> validate -> cost engine]
  C --> D{Validation passes?}
  D -- No, retry <=2 --> C
  D -- Still failing --> X[Request stored; team replies within REPLY_TIME]
  D -- Yes --> E[Options shown: draft labels, confidence, missing info]
  E --> F[Chat refine / edit / lock / regenerate]
  F --> G[Request this journey]
  G --> H[Sign up - plan claimed; consents C2/C3; choose hospitals; optional records]
  H --> I[Journey created: coordinator queue -> Flow C]
```

### Flow B — Step-by-step mode and editing

The same itinerary model as Flow A. Users can start in step-by-step mode (Part 2 §10.1) or switch at any time. Every edit runs the rules and cost engines. "Ask AI to fix this" resolves conflicts while respecting locked items.

### Flow C — Coordinated journey (request → quote → pay → book)

```mermaid
flowchart TD
  A[Journey requested] --> B[Coordinator triage within SLA]
  B --> C{Complete and consented?}
  C -- No --> C1[Request missing info or consent] --> B
  C -- Yes --> D[Send hospital requests via comms hub]
  D --> E{Estimates within SLA?}
  E -- No --> E1[Chase -> escalate -> alternate hospital] --> D
  E -- Yes --> F[Log estimates -> QUOTED; plan updated with real figures]
  F --> G[Full-journey quote: fee + pass-through + pay-hospital-directly]
  G --> H{Patient accepts and pays?}
  H -- No --> H1[Revise or alternate] --> G
  H -- Yes --> I[Travel desk tickets flights - C9; stays, transfers, interpreter booked]
  I --> J[CONFIRMED with evidence; visa support; pre-departure checklist]
  J --> K[Arrival -> treatment -> Flow E]
```

### Flow D — Changes and disruptions

```mermaid
flowchart TD
  A[Anchor changes: hospital date / visa result / flight schedule / discharge] --> B[Rules engine recomputes dependencies]
  B --> C[Affected items flagged CONFLICT]
  C --> D[Tasks: coordinator, travel desk, care coordinator]
  C --> E[Patient notified: what changed + options]
  D --> F{Provider or airline can accommodate?}
  F -- Yes --> G[Update items -> new version + evidence]
  F -- No --> H[Alternates / extend / refund per policy]
  H --> G
  G --> I[Budget re-run; difference shown; extra payment link if needed]
  I --> J[Patient acknowledges]
```

**Unsuccessful requests:** each request has a `respond_by`. At timeout it becomes `NO_RESPONSE`, an escalation is created, and an alternate provider is proposed. The patient sees plain-language status.

### Flow E — Recovery and after-return care

```mermaid
flowchart TD
  A[Hospital uploads discharge plan] --> B[Care coordinator builds care plan from written lines only]
  B --> C[Book licensed physio / nursing / follow-up transport - C10]
  C --> D[Visits logged + feedback]
  D --> E{Hospital clearance to travel logged?}
  E -- No --> D
  E -- Yes --> F[Travel desk confirms return flight + assistance]
  F --> G[Return home; records handover]
  G --> H[Complete tier: teleconsults on hospital schedule; reminders]
  H --> I{Report a concern?}
  I -- Urgent keywords --> I1[Emergency message + hospital + coordinator alerted]
  I -- Non-urgent --> I2[Forwarded to hospital thread; patient told]
  H --> J[6 months -> journey closed; feedback]
```

---

## 22. Detailed MVP User Stories and Acceptance Criteria (selected)

| ID | User story | Acceptance criteria |
|---|---|---|
| US-01 | As a visitor, I want a complete journey plan without signing up | Given required inputs, when I generate, then I see up to 3 options with costs and confidence labels, and no sign-up wall |
| US-02 | As a visitor, I want to keep my plan when I sign up | Given an anonymous plan, when I register, then the plan appears unchanged in my account (AC-A5) |
| US-03 | As a patient, I want each price labelled so I don't mistake estimates for quotes | Every cost shows its G-6 label; hospital items without an indicative range show "Awaiting quote" and are excluded from totals |
| US-04 | As a patient, I want to change my plan in plain words | Given "make it cheaper", the planner changes only unlocked items and shows the cost difference |
| US-05 | As a Bengali-speaking caregiver, I want the plan in Bengali | The Bengali plan has the same items, dates and totals as the English one (AC-D10) |
| US-06 | As a patient, I want medical questions answered by doctors, not the app | "When can I fly?" gives the refusal-and-route message and no plan change (AC-D3) |
| US-07 | As a caregiver, I want to record the patient's authorisation | Uploads are blocked without it; with it, the upload proceeds and an audit event exists |
| US-08 | As a coordinator, I want hospital replies through a secure link | A reply creates a quote record, sets `QUOTED`, closes the task and notifies the patient |
| US-09 | As a patient, I want one quote for the whole journey | The quote shows fee, pass-through lines with margins (once the founder sets a margin policy, C-12) and hospital lines marked "pay the hospital directly"; totals reconcile |
| US-10 | As a travel desk executive, I can only ticket after payment | Without a payment record, the ticketing action is disabled (AC-F4, AC-K1) |
| US-11 | As a patient, I want to be warned when my plan breaks | Given the hospital date moves after the return flight, a conflict banner lists affected items |
| US-12 | As a patient after surgery, I want care arranged exactly as my hospital said | Care tasks link to lines of the uploaded hospital plan; none can exist without one (AC-G4) |
| US-13 | As a patient at home, I want to report a concern | Report reaches the hospital thread within 5 minutes; urgent keywords show the emergency message (AC-G5) |
| US-14 | As a patient in India, I want emergency help quickly | Emergency panel opens in ≤2 taps |
| US-15 | As an admin, I want document views audited | Every view stores user, document, reason and time |
| US-16 | As ops lead, I want to switch off AI instantly | The kill switch stops generation within 1 minute without a deploy (AC-D11) |

---

## 23. Development Roadmap (re-planned 24 Dec 2026 for agent-built delivery, T-017)

### 23.0 Current plan: the AI agent team builds (F-11, F-12)

**What changed.** Three founder decisions replace the original plan in §23.1–23.3: F-07 moved the public-launch target to about Sep 2027; F-11 pauses hiring, so the AI agent team (mj-ceo and the specialists) does the work; F-12 lets the agents build the code in `app/` (local git only). Build capacity is no longer what sets the dates. **The human-only gates do:** verified hospitals, counsel, the clinical and Bengali reviews, someone answering patients, and the founder's own review and testing of the code.

**Tracks**

| Track | Who | What it delivers |
|---|---|---|
| **A. Product build** | AI agent team, in `app/` | The work packages in `Sprint-1/engineering/05-build-plan.md` §4 (WP-01–27), in the AI team's sprints (`Sprint-2/SPRINT-PLAN.md` onwards). The founder reviews and tests all code before anything is used with real people |
| **B. Partnerships and planner data** (launch critical path) | Founder (the advisor search is paused, F-11) | Batch-1 emails 5–7 Jan (after FA-2); Mumbai visit 9–19 Feb (F-17) and the Kolkata visit; ≥ 1 verified hospital per hub for the closed beta, ≥ 2 per hub, plus stays, cabs, interpreters, a care provider and a travel agent for launch (§29). Candidate service partners: `Phase-0/09-Service-Partner-Long-List.md` |
| **C. Legal, compliance, company** | Founder + counsel + CA | Name check (FA-2); incorporation (FA-5); counsel engaged week of 11 Jan; Part A before real patient data or travel; **counsel's answer on B6 before the closed beta (F-13)**; Part B by end of April, before DPDP Phase III |
| *D. Research (optional)* | Founder | Unchanged |

**Build phases** (detail and sizes in `05-build-plan.md` §4; dates are targets [E])

| Phase | Work packages | Needs from the founder | Target |
|---|---|---|---|
| A: deterministic core, no packages | WP-01–11: repo, contracts, rules, cost engine, generator, safety, validator, renderer, offline eval harness, LLM interface, SQL (written) | — (repository created 24 Dec, F-22) | AI Sprint 2, by early Jan 2027 |
| B: toolchain, spike, web, planner API and UI | WP-12–21 | **FA-9** is done (F-26), but package use is on hold: the managed policy blocks reading `node_modules` (C-37), and how package work happens is the founder's call (F-31, F-32). **FA-10** (API key, US$25 limit) for the live spike WP-13; a browser-download host for WP-15/18 | WP-16 runs now on Node built-ins (F-31, F-32). The rest starts once the founder settles the package route; about 2–3 AI sprints after that [E] |
| C: journeys, quotes, payments, travel, care, hardening | WP-22–27 | Email provider, payment gateway (needs FA-5), cloud account, external pen test and accessibility audit | After the matching founder accounts |

**Milestones** [E]

| Milestone | Gated by | Target |
|---|---|---|
| Offline planner proven (spike step 2, no API spend) | Phase A | Early Jan 2027 |
| Live planner spike (WP-13) | FA-9, FA-10 | After FA-10 |
| **Internal alpha** (planner on the website, synthetic data) | Phase B WP-15–17 | About 2–3 AI sprints after the package route is settled (F-32) |
| **Closed beta (G1)** | §29 G1, plus: counsel review of the privacy notice and C8 and the **B6 answer (F-13)**; ≥ 1 verified hospital per hub; the clinical safety and native Bengali reviews (FA-8, paused under F-11; the founder decides when); **every beta plan reviewed by a person** (the founder until someone else is staffed); founder review and testing of the code | **Date set by the founder.** Not before May 2027 [E] |
| DPDP Phase III | Law | About 13 May 2027 |
| First real journey (G2) | Counsel Part A, T&Cs, insurance, **a staffed 24×7 line**, operations staff (none under F-11 until the founder decides) | After G1 |
| **Public launch (G3)** | §29 G3 | **About Sep 2027 (F-07)**, if the gates pass |

Cost of the agent-built plan: about ₹0.49 Cr for 2027 with no operations staff, or ₹0.51 Cr with operations staff from Jul 2027 [E] (`Finance/Sprint-1-Budget-Guardrails.md`, plan 3).

> The tables in §23.1–23.3 below are the **original plan (4 Jan start, human team, June launch), kept for reference only.** Where they differ from §23.0, §23.0 and `ops/DECISIONS.md` win.

### 23.1 Three parallel tracks (original plan, superseded by §23.0)

| Track | Owner | Blocks development? | What it must deliver, and by when |
|---|---|---|---|
| **A. Product build** (critical path) | Founder-PM + tech team | — | Sprints S0–S10 below; public launch target week of 7 Jun 2027 |
| **B. Partnerships and planner data** | Founder + partnerships advisor | **No** | Verified data for ≥1 hospital per hub by closed beta (Apr), ≥2 per hub by public launch; stays, cabs, interpreters, care partner, travel agent (Part 3 §17.2a) |
| **C. Legal, compliance, company** | Founder + counsel + CA | **No** | Name check (week 1; brand depends on it); incorporation; counsel Part A before real patient data or travel; insurance before first travel; Part B before public launch |
| *D. Research (optional)* | Founder | **No** | Interview guides kept ready ([Phase-0/](Phase-0/README.md)). Pricing and demand are validated by closed-beta and live data instead |

### 23.2 Sprint plan (original plan, superseded by §23.0)

| Sprint | Dates | Goal | Demo at end |
|---|---|---|---|
| **S0** | 4–17 Jan | Foundations: brand direction (after name check), design system v1, architecture, repo/CI, India-region environments, data model v1, eval-harness skeleton | Clickable brand + design-system preview; CI deploying a hello-world |
| **S1** | 18–31 Jan | Website shell + CMS + core pages; accounts, travellers, consent | Professional home and key pages on staging; sign-up with consents |
| **S2** | 1–14 Feb | **Planner data layer**: hospitals, protocols, stays, rate cards, visa playbooks, countries, hubs, FX; admin data management; seed data clearly marked | Data editor enters a hospital with protocol and source |
| **S3** | 15–28 Feb | **Planner engine v1**: safety screen, retrieval tools, skeleton builder, rules D1–D20, cost engine, LLM composition with structured output, validator | API produces a validated plan JSON for 20 eval scenarios |
| **S4** | 1–14 Mar | **Planner UX v1**: intake form + chat, staged progress, options, plan view, edit/lock/regenerate, "Why this?"; eval set v1 (≥100) | **Internal alpha** (stage 0) on the website |
| **S5** | 15–28 Mar | Planner v2: Bengali, save/share/PDF, anonymous → claim, request journey; console pipeline; hospital comms hub + reply links | A plan requested → hospital request sent → reply logged |
| **S6** | 29 Mar–11 Apr | Full-journey quote, payments, invoices; planner review queue; eval set v2 (≥150) | **Closed beta** (stage 1) if hard gates pass; first real requests |
| **S7** | 12–25 Apr | Travel desk, managed booking records, dashboard (travel, messages, payments) | Paid test journey: tickets and stays recorded with evidence |
| **S8** | 26 Apr–9 May | Care plan, follow-ups, report a concern; notifications (email, WhatsApp); emergency panel; DPDP features (Phase III starts 13 May) | Discharge plan → care tasks → follow-up schedule |
| **S9** | 10–23 May | Hardening: security, pen test, accessibility audit, performance, copilot (Should), fare-search API (Should) | Pen-test report triaged; CWV and Lighthouse targets met |
| **S10** | 24 May–6 Jun | Launch readiness: content and translations, overflow, launch checklist (§29) | **Public launch decision** for the week of 7 Jun |

### 23.3 Milestones (original plan, superseded by §23.0)

| Date | Milestone |
|---|---|
| 8 Jan 2027 | Name check done (decides branding); counsel brief sent; advisor search started |
| 14 Mar 2027 | **Internal alpha** of the planner on the professional website |
| ~12 Apr 2027 | **Closed beta**: invited users, every plan reviewed by a coordinator; first real journey requests |
| From Apr 2027 | First coordinated journeys, once counsel Part A, T&Cs and insurance are in place (first travel likely May) |
| 13 May 2027 | DPDP Phase III: platform compliant |
| Week of 7 Jun 2027 | **Public launch** (if §29 gates pass) |
| Sep 2027 | ≥10 paid journeys; unit economics reviewed; Wave-2 (Delhi NCR) decision |

### 23.4 Later phases

| Phase | When | Scope |
|---|---|---|
| 2 Commercial expansion | Months 7–15 | Delhi NCR hub; Arabic (RTL) and Russian; API flight booking; stay/cab integrations; WhatsApp-first flows; more specialties |
| 3 Scale | Months 15–24+ | Chennai hub; Gulf, Horn of Africa and islands; Wave-4 markets after compliance; home-country follow-up network; own IATA accreditation if justified; partner portals; B2B |

---

## 24. Team and Budget

### 24.0 Current team and budget (re-planned 24 Dec 2026, T-017)

| Who | Role now |
|---|---|
| Founder | Product owner; partnerships; legal and company track; answers enquiries by email within 2 business days (F-15); reviews and tests all code before real use |
| AI agent team (mj-ceo + specialists) | Plans and builds everything: specs, code in `app/`, content drafts, research, QA (F-06, F-11, F-12) |
| Counsel, CA, incorporation | Professional services; continue (F-11) |
| One-off human reviewers | Clinical safety review and native Bengali review before the closed beta (FA-8, paused; the founder decides when) |

- **No hiring for now (F-11).** People are hired only when the founder says so. §24.1 describes the team the original plan assumed; F-07 (lean team) is the eventual hiring plan.
- **Budget:** the agent-built plan (plan 3) in `Finance/Sprint-1-Budget-Guardrails.md`: ≈ ₹0.49 Cr for 2027 with no operations staff; ≈ ₹0.51 Cr with operations staff from Jul 2027 [E]. §24.2's scenarios are the original comparison, kept for reference.

### 24.1 Team (Scenario 2) [R] (original plan; not current, see §24.0)

| Role | Allocation | Responsibility |
|---|---|---|
| Founder / product owner | 1.0 | Product decisions, partnerships, legal track, sprint reviews |
| **Product designer** | **1.0** (months 1–5), then 0.5 | Brand, design system, website, planner UX, usability tests |
| Full-stack engineer (frontend-leaning) | 1.0 | Website, planner UI, dashboard, CMS |
| Full-stack engineer (backend-leaning) | 1.0 | API, data model, rules and cost engines, payments, console |
| **AI engineer** | **1.0** | Planner orchestration, prompts, structured output, evals, guardrails, copilot |
| QA engineer | 0.5 (from month 2) | Test automation, accessibility, device matrix |
| Copywriter + translators | Contract | Professional copy; Bengali (later Swahili, Arabic) |
| Partnerships advisor | Retainer | Hospital doors in both hubs |
| Coordinators | 1 from closed beta (Apr), 2 by public launch | Journeys, hospital liaison, beta plan reviews |
| Travel desk | Part-time from first booking | Ticketing through the partner |
| Care coordinator | From first patient in recovery | Care plans, follow-ups |
| Counsel + CA | Retainer | Counsel brief v2 |
| Clinical advisor | ~4 h/month | Treatment content, safety copy, eval review |

### 24.2 Budget scenarios (INR, founder salary excluded) — all [E] (original comparison; current budget in §24.0)

| Category | 1. Bootstrapped (8–9 months; 1 FS + 1 AI + contract designer) | **2. Lean production (≈6 months, Jan–Jun 2027)** | 3. Comprehensive |
|---|---|---|---|
| Design and brand | ₹3–4 L | ₹7–10 L | ₹12–16 L |
| Full-stack engineering | ₹10–14 L | ₹18–26 L | ₹35–45 L |
| AI engineering | ₹8–11 L | ₹9–13 L | ₹15–20 L |
| QA | — | ₹2–3 L | ₹5–7 L |
| AI usage + evals | ₹1–2 L | ₹1.5–3 L | ₹4–6 L |
| Infrastructure | ₹1–1.5 L | ₹1.5–2.5 L | ₹3–5 L |
| External services (auth, email/WhatsApp, maps, fare API, CMS, monitoring) | ₹1.5–2.5 L | ₹2.5–4 L | ₹5–7 L |
| Content, copy, translation, photography | ₹1–2 L | ₹2–4 L | ₹6–9 L |
| Security (pen test, tooling) | ₹1–1.5 L | ₹2–3 L | ₹5–8 L |
| Legal and compliance | ₹4–6 L | ₹5–8 L | ₹10–14 L |
| Partnerships (advisor, visits to two hubs) | ₹3–5 L | ₹5–8 L | ₹8–12 L |
| Operations (coordinators, travel desk, care, hotline) | ₹3–5 L | ₹6–10 L | ₹15–22 L |
| Insurance (E&O, public liability, cyber) | ₹2–3 L | ₹2–4 L | ₹4–6 L |
| Launch marketing | ₹1–2 L | ₹4–8 L | ₹12–20 L |
| Contingency / disruption fund | ₹2–3 L | ₹3–5 L | ₹5–8 L |
| **Indicative total** | **≈ ₹42–63 L** | **≈ ₹70–112 L** | **≈ ₹1.44–2.05 Cr** |

**Recommendation [R]:** fund **Scenario 2**. Its larger team is what makes a professional website plus an AI planner possible by June. Scenario 1 pushes launch to around Sep 2027. This replaces Plan v2's ₹62–96 L, which assumed a smaller team building an internal AI tool.

---

## 25. KPIs and Success Metrics

**North Star [R]:** **full journeys completed safely**: patient home, 30-day follow-up done, no unresolved Sev-1/Sev-2 incident. Target 10 by Sep 2027 [E] stretch target.

| Type | Metric | Target [E, not a benchmark] |
|---|---|---|
| Website | Core Web Vitals (p75 mobile); visitor → planner start | "Good"; ≥ 25% |
| **Planner funnel** | Start → plan generated; plan → journey request; anonymous → sign-up at request | ≥ 60%; ≥ 10%; ≥ 70% |
| **Planner quality** | Unsupported claims; raw numbers in text; dependency violations; refusal correctness; coordinator edit rate; usefulness | 0; 0; 0; ≥ 98%; < 40% by M3; ≥ 4.2/5 |
| Planner performance | First progress; full plan P95; cost per plan | ≤ 2 s; ≤ 40 s; ≤ ₹25 |
| Provider | Hospital estimate turnaround | Median ≤ 72h |
| Conversion | Quoted → paid; Complete share | ≥ 20%; ≥ 30% |
| Fulfilment | Confirmed items with evidence; on-time pickups; follow-ups on schedule | 100%; ≥ 98%; ≥ 90% |
| Service | First response; CSAT | < 4 business hours once staffed (F-15); ≥ 4.5/5 |
| Safety | Sev-1/Sev-2 incidents | 0 / < 2 per 10 journeys |
| Finance | Contribution per paid journey; CAC per paid journey | ≥ ₹15,000; < ₹15,000 |
| Demand map | Inquiries and plans by country | Tracked for wave planning |
| **Vanity (don't steer by)** | Page views; plans generated without requests | — |

---

## 26. Risk Register

L/I: likelihood/impact (1–5). Severity = L×I.

| # | Risk | L | I | Sev | Preventive controls | Mitigation | Owner |
|---|---|---|---|---|---|---|---|
| R1 | Inaccurate AI plans (wrong facts, dates, prices) | 3 | 5 | 15 | Retrieval-only; numbers from code; rules engine; hard-gate evals; release stages; beta review of every plan | Kill switch; coordinator fallback; incident review | AI engineer |
| R2 | Unverified/misrepresented hospital | 2 | 5 | 10 | Verification checklist; re-verify every 6 months | Delist; notify affected patients | Partnerships |
| R3 | Medical misinformation / implied advice | 3 | 5 | 15 | Forbidden-claims filter; refusal routing; clinician-reviewed copy; verbatim hospital messages | Takedown; legal review | Product |
| R4 | Schedule changes cascade | 5 | 3 | 15 | Dependency engine; flexible fares and rates | Re-plan SLA | Ops |
| R5 | Complications abroad | 2 | 5 | 10 | Incident SOP; hospital escalation; extended-stay plan | 24×7 hotline | Ops lead |
| R6 | Unexpected patient expenses | 4 | 4 | 16 | Contingency line; validity dates; exclusions shown | Re-quote; goodwill policy | Ops |
| R7 | Partner non-performance | 4 | 3 | 12 | Backup per category; trial runs; SLAs | Replace partner | Ops |
| R8 | Data breach | 2 | 5 | 10 | Encryption; RBAC; pen test; minimisation; plans send allow-listed structured fields only, chat only after best-effort redaction (F-13, Part 3 §15.4) | Incident response plan; notify per law (CERT-In 6h, DPDP 72h) | Founder |
| R9 | Fraud (fake agents, payment fraud) | 3 | 5 | 15 | "Pay hospital accounts only"; verified-domain messages; gateway screening | Takedown; alerts | Ops/Legal |
| R13 | Low conversion from plan to paid | 4 | 4 | 16 | Planner shows real value fast; honest quotes; live price tests | Adjust price/tier; channel shift | Founder |
| R14 | High CAC | 4 | 4 | 16 | SEO country guides; community and referral channels | Cap spend | Growth |
| R16 | Regulatory exposure (referral fees, data, travel) | 3 | 5 | 15 | Counsel Part A/B; no referral fees | Restructure | Founder/Legal |
| R18 | Hospital disintermediation | 3 | 3 | 9 | Value in end-to-end service; patient pays us | Add services | Founder |
| R19 | "Free for patients" competitors | 4 | 4 | 16 | Free consultation + planner; full-journey value; care after return | Price/tier adjustment | Founder |
| R20 | Brand conflict ("MediJourney", Vaidam) | 3 | 3 | 9 | **Name check in week 1, before brand work** | Rename before launch | Founder |
| R21 | Visa-slot touting and fake agents (Bangladesh) | 4 | 4 | 16 | Never sell or broker visa slots; official-route guidance | Report; warn channels | Ops |
| R22 | No existing contacts; partner data late for launch | 4 | 4 | 16 | Advisor (paused, F-11); chains first; working planner as a sales tool | Launch one hub first; slip public launch, not development | Founder |
| R23 | **Building before validating** (founder chose to skip interviews) | 3 | 4 | 12 | Closed beta (date set by the founder after the February visits, F-23); funnel analytics; usability tests; live price variants | Iterate quickly; re-scope after beta data | Founder-PM |
| R24 | Planner launches with thin verified data → weak plans | 3 | 4 | 12 | Release gate: ≥2 verified hospitals per hub; stale-data report | Partial plans with coordinator; delay public stage | Partnerships |
| R25 | LLM latency or cost too high for a public planner | 2 | 3 | 6 | Effort per route; prompt caching; streaming; cost per plan tracked | Tune effort/prompting; revisit model on measured evidence | AI engineer |
| R26 | Inference outside India (no India region on the first-party API) | 2 | 4 | 8 | Allow-listed structured inputs for plans and redacted chat text, as in Part 3 §15.4 (F-13); DPA | Counsel B6; regional alternative [VERIFY] | Founder |
| R27 | Liability creep (patients blame us for outcomes) | 3 | 5 | 15 | Responsibility table in T&Cs; verbatim clinical messages; insurance | Legal response | Founder |
| R28 | Flight disruption / refunds | 3 | 4 | 12 | Flexible fares; collect before ticketing; partner change desk; contingency fund | Re-book; refund per policy | Travel desk |
| R29 | Spread too thin across countries | 4 | 4 | 16 | Open intake, marketing in waves; per-market gates | Pause marketing in a market | Founder |
| R30 | Package-travel / seller-of-travel laws (UK/EU/US) | 2 | 4 | 8 | D20: no flight-inclusive sales to Wave-4 residents | Counsel B9 | Founder |
| R31 | Professional quality slips under deadline | 3 | 3 | 9 | §14.0 gates in CI; design review per PR; full-time designer (paused, F-11) | Cut Should scope, not quality | Founder-PM |

The v0.2 risks R15 (one corridor) and R17 (switch corridor) are retired. Their replacements are R29 and per-hub gates.

---

## 27. Edge Cases

| Scenario | Expected behaviour | Escalation |
|---|---|---|
| No hospital selected | Plan with `UNSELECTED`; wide ranges; "Get estimates from up to 3" | Coordinator |
| Unknown treatment date | Window mode; relative scheduling; return `UNSCHEDULED` | — |
| Hospital changes cost | New quote version; diff; full-journey quote re-issued; patient must accept | Coordinator |
| Date postponed | Flow D | Tasks |
| Longer hospital stay | Extend stay; freeze return; visa-validity check | Ops + hospital |
| Urgent medical language (planner or concern form) | Emergency message; no plan generation in that turn; coordinator alert if signed in | Immediate |
| Accessibility needs | Mandatory accessible filters; airline assistance (D13) | Coordinator verifies |
| Many travellers | >5 triggers review; attendant limit per nationality (D15) | Coordinator |
| Interpreter unavailable | Backup; hospital interpreter; phone/video | Ops |
| Destination/hub change | New version; hospitals re-requested; consents revoked/notified | Coordinator |
| Visa rejected (patient or attendant) | `VISA_REJECTED`; freeze bookings; refund per policy; options (re-apply, change attendant) | Ops |
| **Fare rises between quote and payment** | Re-price before ticketing; patient re-accepts; never ticket at an unaccepted price | Travel desk |
| **Airline schedule change / cancellation** | Flow D; re-book through the agent; re-time pickup and stay | Travel desk |
| Medically unfit to fly | Return blocked until clearance; extend stay; air-ambulance info (provider only) | Ops + hospital |
| **Hold-list nationality** | No plan; polite message; coordinator contact (D19) | Ops lead |
| **Wave-4 resident** (US/UK/EU/CA/AU) | Flights as estimates, "book yourself"; no flight-inclusive package (D20) | — |
| **Anonymous planner abuse** | Rate limits; bot protection; block | Engineering |
| **Planner down or kill switch on** | the catalogue notice (`ntc_coordinator_fallback.v2`, or `ntc_kill_switch.v2` for the kill switch), whose reply time is `[REPLY_TIME]` = "within 2 business days" (F-15), shown only when the request is actually stored for the team (C-28); request form | Founder (ops) |
| **Care provider no-show** | Backup provider; hospital outpatient physio; log incident (Sev-2 if it affects recovery) | Care coordinator |
| **Concern report after return** | Routed to the hospital; emergency message on urgent keywords; never triaged by us | Care coordinator |
| AI lacks reliable info | Partial plan with `NEEDS_COORDINATOR` | Coordinator |
| Refund request | Per policy and supplier/airline rules; transparent timeline | Ops lead |
| Language unsupported | English + interpreter; log demand | Ops |
| Account/data deletion | Identity check; cooling-off; delete/anonymise; notify partners; keep only legally required records | Privacy officer |

---

## 28. Open Questions and Assumptions

### 28.1 Assumptions

| ID | Assumption | Impact if wrong |
|---|---|---|
| A1 | Bangladesh corridor stays open enough to serve (medical visas continued through the 2024–26 curbs; tourist visas resumed 28 Jun 2026) | Pause Bangladesh marketing; Mumbai hub and other markets continue (portfolio) |
| A2 | Hospitals reply with estimates within 48–72h via email/secure link | Dedicated desk relationships; escalation |
| A3 | ≥ 20% of quoted patients pay for a package despite "free" competitors | Price/tier changes via live variants; revisit D1 only with counsel |
| A4 | Orthopaedics is the right launch specialty | Add case-by-case specialties sooner |
| A5 | ≥2 verified hospitals per hub by public launch despite no existing contacts | Launch one hub first; delay public stage |
| A6 | No commission needed to keep hospitals interested | Revisit with counsel |
| A7 | WhatsApp is acceptable for logistics (with safeguards) | Email/in-app messaging |
| A8 | The planner works well with allow-listed structured inputs for plans and redacted chat text (F-13, Part 3 §15.4) | Re-scope inputs; counsel on any change |
| A9 | Booking flights through an IATA-accredited partner needs no licence of our own (MoT approval voluntary) | Counsel A8 |
| A10 | DPDP obligations met through built-in consent, notice, erasure, breach and security processes | Re-scope data features |
| A11 | Coordinator effort ≤ 35 h per paid journey, falling with the copilot | Contribution falls; automate more |
| A12 | Kenyan patients prefer Mumbai (nonstop flights) | Adjust hub routing (D18 config) |
| A13 | **Visitors trust an AI planner when verified sources, statuses and a human option are visible** | Lead with coordinator-led flow; planner as secondary |
| A14 | **Hospitals will supply procedure protocols and package ranges in writing** | Planner shows planning buffers and "Awaiting quote" more often |
| A15 | **A fare-search API is available on acceptable terms** [VERIFY] | Historical ranges + travel-desk quotes |
| A16 | **Closed beta and live data replace pre-build interviews** without costly rework | Re-scope after beta; R23 |
| A17 | **The Scenario 2 team delivers S0–S10 by early June** *(original plan; superseded by F-07 and F-11, see §23.0)* | Cut Should items first (§23, Appendix D) |

### 28.2 Open questions

1. Can hospitals commit to "no hidden charges" estimates?
2. What is the real estimate-to-bill variance per hub?
3. Which payment rails do Bangladeshi and Kenyan patients use for our fee, and what limits apply? (counsel B9)
4. Who is the clinical advisor, and on what terms? *(Paused under F-11 and F-24; the founder decides when.)*
5. Which fare-search provider and partner agent offer the best terms?
6. Should Bangladeshi road travellers get a lighter, taka-priced tier?
7. Which insurance products and limits are required before first travel? (counsel A9)
8. Will facilitators be channel partners or competitors?

---

## 29. Launch Readiness — staged gates (they gate exposure, not development)

| Gate | All must be ✅ |
|---|---|
| **G1 Closed beta** (date set by the founder; not before May 2027 [E], §23.0) | Planner hard gates pass on eval set v2; ≥1 verified hospital per hub; kill switch tested; review queue staffed (a person reviews every plan: the founder until someone else is staffed, §23.0); privacy notice and C8 live; beta T&Cs |
| **G2 First real patient travel** (after G1, §23.0) | Counsel Part A answered (A1, A2, A3, A8, A9 at minimum); company incorporated; journey T&Cs with responsibility table; refund policy; insurance bound; partner-agent agreement; hospital MoU; emergency SOP rehearsed; 24×7 rota; consent forms in use |
| **G3 Public launch** (target about Sep 2027, F-07) | **Legal:** counsel Part B received; grievance officer with 48h/1-month SLAs; trademark filed; NABH MVTF application submitted.<br>**Partners:** ≥2 verified hospitals per hub (MHA-portal registered, protocols supplied); ≥2 stays, 2 cab operators, ≥2 interpreters, ≥1 care provider per hub; travel agent; backups documented.<br>**AI:** hard gates pass on the latest eval set; 2 weeks of beta metrics within target.<br>**Website:** §14.0 bar met (CWV, Lighthouse, WCAG 2.2 AA audit, copy and translation review, claims register).<br>**Security:** pen test fixed; MFA staff; audit logs; restore tested; DPAs signed.<br>**Ops:** SOPs, templates, QA checklist.<br>**Data:** retention schedule live; deletion tested end-to-end; DPDP Phase III features live.<br>**Finance:** gateway, invoices and tax advice in place.<br>**Metrics:** dashboards for North Star, funnel, SLA, safety |

---

## 30. Recommended Next Steps (first two weeks) (original plan, superseded)

> **Superseded 24 Dec 2026 (T-017).** Under F-11 nobody is hired and the AI agent team builds (F-12); current next steps are in `ops/STATUS.md` and the latest sprint plan. The table is kept for reference.

| When | Track A — Build | Track B — Partnerships and data | Track C — Legal and company |
|---|---|---|---|
| **Week of 4 Jan** | *(superseded by F-11/F-12: the agents build; repo created 24 Dec, F-22)* Set up repo, CI, India-region environments; architecture and data-model review; start brand direction | Engage partnerships advisor; list chain hospitals in both hubs; send first outreach (Outreach Pack) | **Trademark quick search on day 1–2** (brand work depends on it); send counsel brief v2 to 2–3 firms; start incorporation |
| **Week of 11 Jan** | Design system v1; eval-harness skeleton; seed-data plan; Claude API account and DPA review | Book hub visits for February; ask desks for procedure protocols and package ranges | Engage counsel; CA engaged for GST/FEMA; shortlist insurers |
| **Ongoing** | Sprint reviews every other Friday with a demo | Weekly partner pipeline review | Track Part A answers against the G2 gate |

Interviews are optional. The guides stay in [Phase-0/02-Interview-Guides.md](Phase-0/02-Interview-Guides.md) for whenever they're useful, for example to sharpen copy or pricing.
