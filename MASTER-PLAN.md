# MedJourney Master Plan

**What this is:** the single record of the MedJourney plan, from Phase 0 to production launch. It is written so that the founder, or a new AI agent team or engineer who has never seen this project, can continue exactly as planned without the original chat history.

**Written:** 24 Dec 2026, from the files in this folder only. Sprint 4 was running when this was first written; updated 25 Dec 2026 after Sprint 4 closed (C-50). Facts carry their source in brackets (file path, and F- or C- decision ID). Anything that came only from the planning chat is marked "(founder, in chat; not found in files)".

---

## Contents

- [Where we are now (24 Dec 2026)](#where-we-are-now-24-dec-2026)
- [1. How to use this file](#1-how-to-use-this-file)
- [2. MedJourney in one page](#2-medjourney-in-one-page)
- [3. The AI Trip Planner](#3-the-ai-trip-planner)
- [4. How the work runs](#4-how-the-work-runs)
- [5. Timeline: Phase 0 to production launch](#5-timeline-phase-0-to-production-launch)
- [6. Phases and sprints in detail](#6-phases-and-sprints-in-detail)
- [7. Work-package map (WP-01 to WP-27)](#7-work-package-map-wp-01-to-wp-27)
- [8. Gates and launch conditions](#8-gates-and-launch-conditions)
- [9. Founder actions (FA-n)](#9-founder-actions-fa-n)
- [10. Open founder decisions](#10-open-founder-decisions)
- [11. Decision register](#11-decision-register)
- [12. Packages and tools](#12-packages-and-tools)
- [13. Moving to the new setup](#13-moving-to-the-new-setup)
- [14. Risks and assumptions still open](#14-risks-and-assumptions-still-open)
- [Appendix A. Where things live](#appendix-a-where-things-live)

---

## Where we are now (25 Dec 2026, Sprint 4 closed)

1. MedJourney is a self-funded, full-service medical travel company; its core product is the AI Trip Planner. The founder works with an AI agent team led by mj-ceo. Nobody is hired yet; ops staff join in July 2027 (F-02, F-05, F-11, F-37(5)).
2. Code: the planner's deterministic core (Phase A) and **the whole planner API (WP-16, P1–P17)** are built in `app/` on Node built-ins, with in-memory storage behind a `PlanStore` interface, and merged: `main` **ee2d808**, 162 commits, 1,805 tests, `check.sh` 10/10, evals 208 runs (50 PASS, 158 SKIP, 0 FAIL, hard gates 0). Contracts v1.5.4, eval set v1.4.1, API contract v1.2.3 (C-50).
3. **Sprint 4 closed on 25 Dec 2026** (F-32, F-35, F-39; C-50). Items 1–3 are done and QA-passed; item 4 (partner updates) waits for real replies. Spend ≈ US$135–200 [E] against US$110–170, over because of F-39 (quality first). Report `ops/reports/SPRINT-4-REPORT.md`; handover `ops/reports/SPRINT-4-HANDOVER.md`; close-out in section 6.6.
4. npm packages can't be used in the BCG environment (C-37). In the founder's own setup they can: roadmap packages are pre-approved within policy, agents push to GitHub with CI, and agents may deploy previews with synthetic data (F-36).
5. **Next:** the whole folder is on the founder's private GitHub repo `utkrao/medjourney` (pushed 25 Dec, section 13.1). **Start with `START-HERE-NEW-SETUP.md`.** Draft plans for every sprint from 5 to 16, with full briefs for Sprint 5 (T-048 to T-060), are in `Sprint-5/` … `Sprint-16/` and `ops/reports/SPRINT-PLANS-5-16-NOTE.md` (F-41, C-51); the note lists the founder decisions each sprint needs and proposed corrections to section 6.7. Then Sprint 5 (section 6.7.3), **approved 25 Dec 2026 (F-40)**; it starts once the move and FA-10 are done. F-21 and F-22 stay for Sprint 5; the PC-10 limits stay for v1 (F-40).
6. Roadmap decided (F-37): AWS Mumbai with SES; live AI spike in Sprint 5 (≤ US$25) after FA-10 in the first week; incorporation by end Feb; Razorpay; reviewers in April; ops staff and **closed beta (G1) in July 2027**; public launch about Sep 2027. Sprints 5–16 are planned in §6.7. Details (F-38): a closed beta of 20–30 invited users, which may open with one ready hub; the founder enters real hospital data from April; code-first design; tech choices by mj-tech-lead with a founder veto; planner AI cap of ₹20,000 a month.
7. Founder's next steps: trademark search by Mon 4 Jan (FA-2); hospital emails Tue 5 – Thu 7 Jan (FA-6); counsel in the week of 11 Jan (FA-3); agent emails 12–21 Jan (FA-17); hub visits 27 Jan – 19 Feb (F-28, F-17).
8. Nothing has touched real patients, real data, a live AI model, a database or a network service (Sprint 4 report).

---

## 1. How to use this file

### 1.1 What it is, and what it is not

- It is a **map and a record**. It summarises every phase and sprint, every work package, every gate and every decision, and says where the full text lives.
- It is **not the source of truth** for decisions or specs. When this file and a source disagree, the source wins (see 1.2), and this file should be corrected.

### 1.2 Sources of truth, in order

| Question | Source | Rule |
|---|---|---|
| What has been decided? | `ops/DECISIONS.md` | Every F-row is a founder decision. Every C-row is a CEO-agent decision within the founder's authority. **The newest decision wins** over older decisions and over any document. Only the founder changes an F-row (DECISIONS header). |
| What is happening now? | `ops/STATUS.md` | Maintained by mj-ceo. It can lag behind DECISIONS during a run (see section 14). |
| Product and plan | `PRD-1` to `PRD-5` (v0.4, with a dated "Sprint 4 revision" note) | **The PRD wins over `PLAN-v2-Full-Service.md`** where they differ (README; Plan v2 header). Inside PRD-4, §23.0 and DECISIONS win over the original sprint tables in §23.1–23.3. |
| Planner engine | `Sprint-1/planner/` (contracts v1.5) | Extends `Sprint-0/04-Planner-Engine-Spec-v1.md`. Where they differ, the contracts folder wins (planner README intro). |
| Build order | `Sprint-1/engineering/05-build-plan.md` §4 | The work packages WP-01 to WP-27. |
| How agents work | `ops/AGENT-HANDBOOK.md` and `.claude/agents/*.md` | Every agent reads the handbook first. |

### 1.3 How to keep this file current

- At the end of each sprint, mj-ceo (or whoever runs the sprint) updates: "Where we are now", the timeline row (section 5), the sprint's section (section 6), the work-package map (section 7), the founder actions (section 9), open decisions (section 10) and the decision register (section 11).
- Copy facts from DECISIONS, STATUS and the sprint report. Don't add a fact without a source.
- Keep the labels below. Mark estimates [E].

### 1.4 Labels and status words

- **Certainty labels** (handbook §3): **[F]** fact with source · **[H]** hypothesis · **[E]** estimate · **[R]** recommendation · **[VERIFY]** check before relying on it · **[COUNSEL]** needs a lawyer.
- **Status words used here:** **Done** · **In progress** · **Decided** (a founder decision exists; the action may still be ahead) · **Proposed** (written down, awaiting the founder) · **Open** (no decision yet) · **On hold** · **Paused** (stopped by a founder decision) · **Not planned yet**.

### 1.5 ID glossary (read this first: several prefixes mean two things)

| ID | Meaning | Where defined |
|---|---|---|
| **F-01 … F-41** | Founder decisions | `ops/DECISIONS.md` |
| **C-01 … C-51** | CEO-agent decisions (team level, marked "(CEO)") | `ops/DECISIONS.md` |
| **D1 … D6** | The six founder **business** decisions confirmed 23 Dec 2026 (referral fees, hubs, hospital bills, flights, high-income markets, care after return) | `PLAN-v2-Full-Service.md` §12; DECISIONS |
| **D1 … D20** | The planner's 20 deterministic **dependency rules** (dates, stays, visas, flights…). Same letters as above, different meaning | `PRD-2` §11.6; `Sprint-1/planner/rules/` |
| **D-1 … D-4** | Decisions asked in the Sprint 1 plan (became F-07 to F-10) | `Sprint-1/SPRINT-PLAN.md` §9 |
| **N1 … N3** | Founder directions of 23 Dec 2026: build now, interviews optional (N1); the AI Trip Planner is the core product (N2); the whole website must be professional (N3) | DECISIONS |
| **P-01** | The package decision (Free / Essential / Complete) | DECISIONS |
| **ADR-001 … ADR-013** | Architecture decision records. 001–010 in `Sprint-0/README.md`; 011–013 in `app/docs/adr/` (accepted in C-25) | — |
| **FA-1 … FA-29** | **Founder actions**: things only the founder can do. FA-1 to FA-17 come from STATUS; FA-18 to FA-29 are numbered in this file (section 9) | `ops/STATUS.md`; section 9 |
| FA-1 … FA-10 (in PRD-2 Module A) | Functional requirements for accounts. **Not** founder actions | `PRD-2` Module A |
| **T-001 …** | Tasks given to agents. Brief: `ops/briefs/T-nnn.md`; report: `ops/reports/T-nnn.md`; QA review: `ops/reviews/T-nnn-review.md` | — |
| **WP-01 … WP-27** | Work packages of the build plan | `Sprint-1/engineering/05-build-plan.md` §4 |
| **G1, G2, G3** | Launch gates: closed beta, first real patient travel, public launch | `PRD-4` §29 |
| G-1 … G-12 | Global product rules (status, sources, no clinical claims, numbers from code…) | `PRD-2` §9.0 |
| G-1, G-2, B-1, D-1, W-1, H-1, J-1, K-1, PC-1, T05-M1, X-M9, Q1 … | Review findings and open questions raised by QA, cross-reviews and contract authors. "M" in the middle means Major, "m" Minor | `ops/reviews/`, `Sprint-1/planner/README.md` |
| **C1 … C10** | User consents (C8 is the planner notice) | `PRD-2` Module A |
| A1 … A17 | PRD assumptions | `PRD-4` §28.1 |
| A1 … A10, B1 … B10 | Counsel questions, Part A and Part B | `Phase-0/03-Counsel-Brief.md`; `PRD-3` §19.3 |
| R1 … R31; N1 … N10 (Plan v2) | Risks | `PRD-4` §26; `PLAN-v2` §9 |
| S0 … S10 | The **original** two-week sprints of a human team (superseded) | `PRD-4` §23.2 |
| P1 … P16 | Planner API endpoints | `Sprint-2/api/api-contract-v1.md` |
| P0 … P3 | What the model is allowed to see (projections) | `Sprint-1/planner/README.md` §4 |
| V0 … V16 | Validator checks on the model's output | `Sprint-1/planner/README.md` §5.1 |
| E01 … E192 | Eval scenarios (E01 is the worked example) | `Sprint-1/planner/evals/` |
| M1 … M18 | Measurements in the live spike | `Sprint-1/planner/spike-runbook.md` |

**"The main session"** in the files means the founder's own Claude Code session. It passes messages between the founder and mj-ceo, and it runs the few founder-approved commands outside the sandbox (for example the repository creation, F-22, and the financial-model recalculation, STATUS).

---

## 2. MedJourney in one page

### 2.1 The problem

International patients coming to India must stitch together hospitals, doctors, visas, flights, stays, interpreters, transport and recovery across many unconnected parties, with unclear prices and shifting dates (`PRD-1` §3.3). They don't lack hospital listings; they lack one accountable company and one honest plan with a total cost and a clear status for every piece (`PRD-1` §1).

### 2.2 The offer

**"MedJourney takes care of everything except the medicine"** (`PLAN-v2` §2.1; F-02). MedJourney:
- is the patient's single point of contact with hospitals (records, estimates, scheduling, admission, billing questions, discharge papers);
- coordinates visas;
- books round-trip flights and other travel, through an IATA-accredited partner agent (D4);
- books stays, transfers and interpreters;
- arranges post-treatment care from the hospital's written plan, with 6 months of follow-up after return (Complete tier).

**No medical responsibility.** The hospital is fully responsible for diagnosis, treatment, medicines, complications and fitness to fly. Every clinical message comes from the hospital in writing and is passed on word for word (`PLAN-v2` §2.2; `PRD-2` G-3, G-8). The responsibility table in `PLAN-v2` §2.2 is the reference.

**Launch specialty:** elective orthopaedics; other planned specialties case by case (`PRD-1` §1; handbook §1).

### 2.3 Packages (decision P-01; prices are test ranges [E])

| Tier | What's included | Price |
|---|---|---|
| **Free consultation** | The AI Trip Planner; records sent to up to 3 hospitals; written estimates; full-journey quote | ₹0 |
| **Journey Essential** | Single point of contact; visa coordination; flight booking for patient and attendants; airport pickup and drop; daily transfers; stay; interpreter; 24×7 line while in India (once staffed, F-15); re-planning | Service fee **US$400–700** + pass-through costs |
| **Journey Complete** | Essential plus recovery-stay management, licensed home physio and nursing to the hospital's plan, follow-up visits, fit-to-fly logistics, **6 months of follow-up coordination after return** | Service fee **US$700–1,200** + pass-through costs |

- Live price tests: Essential US$400 / 550 / 700; Complete upgrade +US$300 / +500, run as feature-flag variants on quotes (`PRD-3` §18.2 rule 7). No pre-launch interviews are needed for pricing.
- The public page shows "Fixed fee, shown on your quote" during price tests (P-01).
- Default package when none is chosen: ESSENTIAL, **provisional** (C-05; open, section 10).

### 2.4 How money flows

| Money | Rule | Source |
|---|---|---|
| Hospital bill | **Patients pay hospitals directly.** MedJourney never collects hospital bills | D3 |
| Hospital commissions | **None.** No referral fees in the MVP; revisit only after counsel answers A6, with full disclosure | D1 |
| MedJourney's fee | Collected through a payment gateway with RBI PA-CB (inward) authorisation, in foreign currency | `PRD-2` §12.5 |
| Flights | Booked through an IATA-accredited partner agent; net fares plus a disclosed booking fee; one agent shared across both hubs | D4; `PRD-3` §17.1; F-23 |
| Travel, stay, transfers, care | Passed through at cost plus a disclosed margin; collected **before** ticketing or booking; no credit | `PRD-3` §18.2 |
| Margin shown to users | **No margin figure is shown** until the founder sets a margin policy; screens say "at cost plus our margin" | C-12; F-30; C-42 |

**Unit economics [E]** (`PRD-3` §18.3): Essential contribution ≈ ₹13,000–31,000 per paid journey; Complete adds ≈ ₹16,000–23,000. The financial model uses ₹44,119 contribution per journey (`Finance/Sprint-1-Budget-Guardrails.md` §9). Numbers to prove after launch: quoted → paid ≥ 20%; coordinator hours ≤ 35 per journey; Complete share ≥ 30%; CAC below ≈ ₹15,000.

**Company budget for 2027 [E]** (`Finance/Sprint-1-Budget-Guardrails.md`, "plan 3": agent-built, no hires): ≈ ₹0.49 Cr with no operations staff (no paid journeys possible); ≈ ₹0.51 Cr with operations staff from Jul 2027 (10 paid journeys). **The "ops from Jul 2027" version now applies:** the founder decided ops staff from July 2027 (F-37(5)); the workbook input still needs setting (FA-7). All runway figures use an **example capital of ₹1.5 Cr** until the founder enters the real figure (FA-7). For comparison: lean team ₹1.18 Cr, full team ₹1.63 Cr (launch delay 3 months). Break-even with ops staff on: 8 paid journeys a month. The workbook is `Finance/MedJourney-Financial-Model.xlsx` (recalculated 23 Dec: 1,155 formulas, 0 errors; STATUS).

### 2.5 Hubs and target markets

**Principle:** accept enquiries from every country from day one, deliver from a few Indian hub cities, and market actively in waves (`PLAN-v2` §4.1; F-03).

| Wave | Hub | Markets | Why |
|---|---|---|---|
| **1** | **Kolkata** | Bangladesh | About 64% of India's medical arrivals in 2025 [F]; shared language (`PRD-1` §4.1, §4.4) |
| **1** | **Mumbai** | Kenya and East Africa; long-haul | Nonstop Nairobi flights; English (`PRD-1` §4.4) |
| 1 (open intake) | Both | Every other country, case by case | Except hold-list countries |
| 2 | Delhi NCR | Iraq, Uzbekistan, Turkmenistan, Nigeria | Phase 2 |
| 3 | Chennai (or Bengaluru/Hyderabad) | Gulf, Somalia, Ethiopia, Maldives, Sri Lanka | Phase 3 |
| 4 | Any hub | US, UK, EU, Canada, Australia | **No flight-inclusive packages until counsel clears it** (D5; planner rule D20) |
| Hold | — | Afghanistan, Yemen, Sudan, Russia, Iran [VERIFY] | No plan; polite message and coordinator contact (rule D19) |

Launch hubs: Kolkata + Mumbai (D2). Chains with adult hospitals in both cities (Apollo, Fortis) are approached first (`PRD-1` §4.5). Each hub launches only with ≥2 verified hospitals; if one hub is late, launch with the other (`PRD-1` §4.5; `PRD-4` R22).

### 2.6 What MedJourney explicitly does not do

From `PRD-1` §7.1, `PRD-4` §20.2, `PRD-2` §13, `PLAN-v2` §3 and §6.3:
- No medical advice or clinical decisions; AI never proposes discharge, physio frequency or fit-to-fly dates (`PRD-2` P-9).
- No collecting hospital bills (D3). No hospital referral fees (D1). No pay-to-rank. No payments to doctors.
- No own IATA ticketing or GDS in the MVP (Phase 3 if justified). No API bookings for flights, stays or cabs in the MVP (Phase 2).
- No tourism in the MVP. No native app. No partner portals. No reviews or ratings.
- No medicine supply or shipping. Air ambulance by referral only.
- No transplants (THOTA restrictions), no surrogacy ever (foreigners barred), no ART in the MVP.
- No home-country clinic network in the MVP (Phase 3, D6). No Delhi NCR hub in the MVP.
- Never sells or brokers visa slots (`PRD-4` R21).

### 2.7 How the model reached its current shape

| Date | What the founder said | What it means in the files |
|---|---|---|
| 7 Nov 2026 | Early answers: "1. Hybrid; 2. East Africa; 3. No contacts yet, will build them" (founder, in chat; the quote itself is not in the files, but its content is) | **1. Hybrid** = the v0.2 revenue model "free planning + optional paid tier" (`PRD-3` §18.1 row "Hybrid … (v0.2)"; README: "hybrid revenue (since replaced)"). **2. East Africa** = the fallback corridor if Bangladesh → Kolkata failed: Kenya → Mumbai (`PLAN-v2` §1 row Y7; README: "Kenya fallback (since replaced)"). **3.** = F-01: no existing contacts; the network is built from scratch |
| 23 Dec 2026 | Full-service model; all big countries; flights and post-treatment care in scope; D1–D6 confirmed as recommended; build now with interviews optional; the AI Trip Planner is the core build; the whole website must be professional | F-02, F-03, D1–D6, N1–N3 (README; `PLAN-v2` update 2). Hybrid revenue was replaced by full-service packages; the single corridor plus fallback was replaced by two wave-1 hubs and open intake |

---

## 3. The AI Trip Planner

### 3.1 What it does

The planner turns a few answers into a **complete, honest, editable journey plan with real costs in minutes**, then converts it into a managed journey ("Request this journey") (`PRD-2` §11.0). It covers hospital options in a hub, visa route and timeline, flights, stay, local transport, interpreter, the treatment phase as the hospital defines it, recovery and care, return, follow-up and costs.

- **Inputs** (`PRD-2` §11.2): departure country and airport, nationality, procedure (or "not sure"), travellers (patient and attendants, age band, mobility), timing mode; optional budget, hub or hospital, priorities, stay preferences, package, language.
- **Never asked for:** names, contact details, passport data, medical documents or symptoms.
- **Output:** up to 3 options with a day-by-day timeline, cost breakdown with confidence labels, what is confirmed vs estimated, and next steps. Chat refinement ("make it cheaper"), lock, regenerate one item, and edits (move one date; remove or add an item, v1.5).
- **Languages:** English and Bengali at launch; Bengali stays sample-only until a native review (`05-build-plan.md` WP-17).
- Anonymous use without sign-up (rate-limited); the plan is claimed on sign-up.

### 3.2 How a plan is built (pipeline)

From `Sprint-1/planner/README.md` §2 and `PRD-2` §11.4:

1. **Safety screen** on the raw chat text in memory: emergency → clinical, guarantee or other-person questions → notice and stop. The form is screened for hold-list countries, Wave-4 residents, unsupported procedures, stretcher needs and more than 5 travellers.
2. **Redaction:** chat text is redacted and health terms are stripped; only redacted text is stored, logged or sent (F-13).
3. **Retrieval** of verified records only (hospitals, protocols, stays, rates, visa rules, fares, FX). No open web at runtime.
4. **Skeleton and option generator** (code): dates and dependencies via rules D1–D20; up to 3 options with labels (EARLIEST, LOWEST_COST, BALANCED, ACCREDITATION, PATIENT_CHOICE).
5. **Projection:** the model sees only allow-listed fields (P0–P3). No prices, dates, counts, names or URLs reach it.
6. **Model composition:** the model picks candidates and codes and writes clarifying questions. It writes no numbers, headlines or assumption sentences (C-18).
7. **Validator V0–V16:** up to 2 retries, then a coordinator fallback.
8. **Cost engine** fills every number; **renderer** builds the text from the message catalogue; the plan streams to the user and an AI trace is stored.

### 3.3 How it is built to be safe

| Safeguard | What it does | Source |
|---|---|---|
| Retrieval only | The model chooses among verified records and writes language. It never originates facts | `PRD-2` §11.0; ADR-005 |
| Numbers from code | Every number comes from the cost engine or a provider record. The model writes placeholders like `{{cost:item_id}}`; any digit in model text fails validation (V7) | G-11; ADR-003 |
| Hospital prices | Never estimated by MedJourney or AI: provider-quoted, provider-indicative, or "Awaiting quote" (excluded from totals). Expired or non-active packages are never priced | G-6; C-28 |
| Deterministic rules D1–D20 | Dates, stays, visas and flights are computed and checked by code | `PRD-2` §11.6; section 3.4 |
| Validator | V0–V16: schema, IDs, placeholders and bare brackets (V4, K-1), rule blocks (V5), forbidden claims (V6), digits (V7), clinical recommendations (V8), language (V9), personal-data echo (V11), hold list and Wave-4 (V12), reason codes (V13), assumption and missing-information allow-lists (V14), regenerate rules (V15), label check after costing (V16) | `Sprint-1/planner/README.md` §5.1 |
| Templates, not model text | Headlines, assumption sentences and missing-information lines come from one reviewed message catalogue keyed by template ID. The only free model text users see is clarifying questions and chat replies. The model's own explanation stays hidden | C-10; C-18; C-20 |
| Kill switch | A feature flag replaces AI generation with a catalogue notice within 1 minute, with no deploy. If the flag store can't be read, the run counts as "kill switch on" | `PRD-2` §11.11, AC-D11; C-40 (K-8) |
| AI trace | Every run writes `ai_traces` (codes and hashes only), including a chosen hospital that couldn't be placed | C-34 (H-1); C-40 |
| Coordinator review | In the closed beta, **every plan is reviewed by a person before it is shared** (the founder until someone else is staffed) | `PRD-2` §11.11; `PRD-4` §29 |
| Emergency number | Emergency language gets an emergency message and no plan in that turn. The "already in India" sentence uses India's number (112 [VERIFY], FA-13), never the home country's. **The planner server refuses to start without a real, dialable number** | C-28; C-34 (H-3); C-39 (J-3); C-40 (K-2) |
| Refusal route | Clinical questions get "That's a question for your surgeon…" and are routed to the hospital | `PRD-2` §11.3 |
| No booking from a plan | Nothing is booked or charged from an AI plan | G-9 |
| Data minimisation | Plan building sends only allow-listed structured fields. Chat sends the user's text after best-effort redaction. Uploaded documents never reach the model. Inference runs outside India (no India region), so counsel's answer on **B6** is needed before the closed beta | F-13; `PRD-3` §15.4 |
| Abuse | Rate limits and bot protection for anonymous use | `PRD-2` §11.12 |

### 3.4 The dependency rules D1–D20 (`PRD-2` §11.6)

| Rule | Check | Rule | Check |
|---|---|---|---|
| D1 | Arrival ≤ first appointment − buffer | D11 | Outbound flight lands ≥1 day before first appointment |
| D2 | Stay covers every night | D12 | Return flight only after clinician clearance, or a flexible fare flagged "date to change" |
| D3 | Return ≥ later of discharge and clinician-cleared date; unknown → UNSCHEDULED | D13 | Mobility or post-op return → airline assistance and MEDIF check |
| D4 | Visa decision expected before arrival | D14 | Visa route and lead time per nationality (e-Medical 4–120 days; paper visa; in-person for Somali nationals) |
| D5 | Interpreter hours cover appointments | D15 | Attendants ≤ nationality limit |
| D6 | Pickup matches flight arrival | D16 | Stay over 180 days → foreigner-registration task |
| D7 | Follow-ups only on hospital dates | D17 | Care items only from the hospital's discharge plan |
| D8 | Budget warning | D18 | Hub routing by country (user can override) |
| D9 | Tourism blocked without clinician clearance | D19 | Hold-list country → no plan |
| D10 | Mobility → accessible stay and transport | D20 | Wave-4 residents → flights as estimates only, no flight-inclusive package |

Rule test vectors grew from 68 (v1.1) to 74, 76, 85 and now **90** (v1.5) (`Sprint-1/planner/README.md` §1). Planning buffers (e.g. 3–5 hospital nights; 45 days for an unknown visa route) are accepted defaults until the clinical review checks them before G1 (F-19).

### 3.5 Model choice

- **ADR-004: Claude Opus 5.5** (`claude-opus-5-5`), behind a provider-agnostic wrapper; structured outputs for composition; effort per route (`low` for chat, `medium` or `high` for full plans); streaming; prompt caching; refusal handling (`PRD-2` §11.5; `Sprint-0/04-Planner-Engine-Spec-v1.md` §11).
- **F-18:** ADR-004 stands for the live spike. The spike adds an **Opus 5.6 arm** (runbook arm 13b), and the model choice is decided on measured results. Opus 5.5 is listed as legacy and retires "not sooner than September 22, 2027" (`Sprint-1/planner/spike-runbook.md` S1; planner README Q1).
- The server-side refusal fallback may be used **in the spike only**; beta use is decided on spike evidence (C-05; this overrides `PRD-2` §11.5's "enable server-side fallback").
- Targets [E]: first progress ≤ 2 s; full plan P95 ≤ 40 s; cost ≤ ₹25 per plan (`PRD-2` §11.11).
- **Live spike (WP-13):** spike runbook steps 1 and 3–14, measurement table M1–M20, **spend cap US$25**. Step 2 (the offline check) is already done as WP-08 (`05-build-plan.md` WP-13). **Decided for Sprint 5** in the founder's own setup, with at most US$25, after FA-10 and the run-budget and abort gate (F-37(2)). The spike result settles ADR-004 and a production AI spend cap (section 6.7.3).

### 3.6 Eval set and release stages

**Eval set history** (`Sprint-1/planner/evals/README.md`; sprint reports):

| Version | Scenarios | When |
|---|---|---|
| v0 | 30 | Sprint 0 |
| v1 → v1.1 | 139 → 186 (77 fixtures) | Sprint 1 (T-001) |
| v1.2 | 198 | Sprint 2 (T-020) |
| v1.3 | 200 (638 assertions) | Sprint 3 (T-032a) |
| v1.4 | 207 | Sprint 4 (T-041), merged 126b418 (C-42) |
| **v1.4.1** | **208** | Sprint 4 (T-047), merged ee2d808 (C-44, C-50) |

Current offline result: 50 PASS, 158 SKIP (each with a reason: live model, chat route or Bengali text; 9 partial), 0 FAIL; hard gates 0 (C-50). Live-model evals need FA-10 and founder-approved spend.

**Targets** (`PRD-2` §11.11): unsupported factual claims **0** (hard gate); raw numbers in model text **0** (hard gate); dependency-rule violations **0** (hard gate); schema validity ≥ 99.5%; correct medical refusal ≥ 98%; Bengali/English parity 100%. PRD-4 §29 calls the G1 eval set "eval set v2" (≥150 scenarios, with red-team cases; WP-23).

**Release stages** (they gate exposure, not development):

| Stage | Who sees AI plans | Condition |
|---|---|---|
| 0 Internal | Team only | From the first working build |
| 1 Closed beta (G1) | Invited users; every plan reviewed by a person | Hard gates pass; ≥1 verified hospital per hub; the other G1 items (section 8.3) |
| 2 Public | Everyone | Hard gates on the latest eval set; 2 weeks of beta metrics within target; ≥2 verified hospitals per hub; legal pages live |

### 3.7 Contract versions

| Contract | Current | Where | Notes |
|---|---|---|---|
| Planner contracts | **v1.5.4** (Sprint 4: v1.5 in T-041, then T-047, T-045 and fix passes 1–2) | `Sprint-1/planner/`; frozen copy `app/contracts/v1.5.4/` | Changelog in the README §0. Schema file names stay `*.v1.json` until data is persisted (WP-14) or an outside client exists; then every change bumps the file version (C-41) |
| API contract | **v1.2.3** (Sprint 4: v1.2 in T-042a, then fix passes) | `Sprint-2/api/`; frozen copy `app/contracts/api-v1.2.3/` | 17 endpoints P1–P17 (P17 = enquiry route), event, diff and view schemas |
| Rules engine, generator, cost engine | `rules-1.2.0`, `optgen-1.5.0`, `cost-1.2.0` | planner README §3 | — |
| Safety lexicon | 0.3.0, marked UNREVIEWED until the clinical review | planner README §3 | 13 known paraphrase misses (C-18) |

---

## 4. How the work runs

### 4.1 Who does the work

| Who | Role now | Source |
|---|---|---|
| **Founder** | Product owner; partnerships; legal and company track; answers enquiries by email within 2 business days; reviews and tests all code before any real use; the only person who approves outward steps, spending and decisions | `PRD-4` §24.0; F-15 |
| **AI agent team** | mj-ceo plans, briefs, reviews and integrates; 10 specialists do the work, including the code in `app/` | F-06, F-11, F-12 |
| Counsel, CA, incorporation | Professional services; continue (not hiring) | F-11 |
| One-off human reviewers | Clinical safety review and native Bengali review before G1; **engaged in April 2027** | F-24; F-37(8); FA-8 |
| Operations staff (from July 2027) | A coordinator, a travel desk (0.5) and a care coordinator (0.5), plus the 24×7 line, starting with the closed beta | F-37(5) |

- **No hiring for now (F-11).** Engineers, designer, QA, partnerships advisor, clinical advisor, Bengali reviewer and coordinators are hired only when the founder says so. Agents must not raise hiring as a next step unless asked.
- **Exception decided 24 Dec 2026 (F-37(5)):** operations staff from July 2027 (a coordinator, a travel desk at 0.5, a care coordinator at 0.5, plus the 24×7 line). F-37 calls this "the founder bringing up hiring under F-11, for these roles only". Earlier sprints prepare role descriptions, SOPs and training. The reviewers are engaged in April 2027 (F-37(8)).
- **F-07 (lean team)** now describes the eventual hiring plan: one full-stack engineer (tech lead), an AI engineer, a part-time designer, no QA at first; add a frontend engineer and QA after the closed beta if the pre-agreed trigger is met; keep the accessibility audit. Hiring triggers: `Finance/Sprint-1-Budget-Guardrails.md` §7. The hiring pack and take-home kits are kept in `Sprint-0/` (F-11).
- Without operations staff there can be no paid journeys (`Finance/Sprint-1-Budget-Guardrails.md` §2).

### 4.2 Agent roles (`.claude/agents/`)

| Agent | One-line role |
|---|---|
| **mj-ceo** | Orchestrator: plans sprints, writes briefs, delegates, reviews, merges code, keeps STATUS and DECISIONS current, reports to the founder |
| mj-ai-engineer | Owns the AI Trip Planner: engine, prompts, schemas, rules and cost logic, eval sets, guardrails, model choices |
| mj-tech-lead | Founding engineer: architecture, data model, API contracts, security and privacy engineering, payments design, technical reviews |
| mj-frontend-engineer | Website and planner UI: components, accessibility, performance budgets, English/Bengali, CMS models |
| mj-product-designer | Brand, design system, UX flows and screens on the design canvas |
| mj-qa-engineer | Independent reviewer: test plans, acceptance checks, eval reviews, QA gates on every deliverable |
| mj-partnerships-lead | Hospital and partner research, target lists, verification data, outreach drafts. Never contacts anyone |
| mj-operations-lead | Coordinator, travel-desk and care SOPs, human-in-the-loop workflows, incident playbooks |
| mj-legal-compliance-analyst | Regulatory research and counsel briefs; drafts marked for counsel review. Not a lawyer |
| mj-content-writer | Website copy, country guides, message templates, microcopy |
| mj-finance-analyst | Financial model, budget and runway, spend tracking, pricing and unit economics |

Specialists run as general-purpose agents told to read their role file and then the brief (`Sprint-2/SPRINT-PLAN.md` §2).

### 4.3 How a sprint runs

1. **Plan.** mj-ceo writes `Sprint-n/SPRINT-PLAN.md`: goal, tasks (T-nnn) with owner, deliverable, dependency and review gate; waves; spend forecast; cut order; founder items.
2. **Founder approval.** The founder approves scope and spend; recorded as an F-row (e.g. F-08, F-20, F-25, F-32).
3. **Brief.** One brief per task in the handbook §6 format, saved as `ops/briefs/T-nnn.md`. The brief is the agent's only context and restates the standing rules.
4. **Build.** One builder at a time on `main`; parallel builders work on branches in `app/.worktrees/<task>` (C-16). Every commit passes the hooks and ends with the trailer.
5. **CEO review and merge.** mj-ceo reads the report, tests and gate, then merges with `--no-ff` (only the CEO merges) (C-16, C-26). **In the founder's own setup the order changes:** agents push branches, GitHub Actions runs `check.sh` on every push, and the CEO merges **after** cross-review and QA (F-36(2)).
6. **Cross-review.** The *other* engineering agent, usually the next one to build on the package, reviews it before building (C-16). Reviews go to `ops/reviews/T-nnn-cross-review.md`.
7. **QA gate.** mj-qa-engineer checks a commit SHA against the spec and writes `ops/reviews/T-nnn-review.md`. Verdicts used so far: PASS, PASS WITH MINORS, PASS WITH FIXES (cross-reviews: ACCEPT WITH FIXES).
8. **One fix pass** per task at most; if it still falls short, the CEO fixes it or flags it (`Sprint-2/SPRINT-PLAN.md` §4). A package counts as accepted only when both the cross-review and the QA gate have passed (C-26).
9. **Report.** mj-ceo updates STATUS and DECISIONS (C-rows), then writes `ops/reports/SPRINT-n-REPORT.md` with what was done, what QA found, what isn't finished, **decisions needed** (each with a recommendation), founder actions, spend, and the **next sprint's proposal**.
10. The founder decides; the decisions become F-rows; the next sprint starts.

### 4.4 What only the founder can decide (handbook §8)

- Anything outward-facing: sending, posting, contacting, sharing, publishing.
- Spending money or signing anything.
- Changing D1–D6, N1–N3 or any F-decision.
- Adding a git remote, pushing, deploying, or creating cloud or third-party accounts.
- Using real personal or patient data.
- Material changes to scope, launch dates or budget.
- Also, by decision: any npm package outside the approved list or any version change (F-27); any live model call or API spend (F-25, F-32); hiring (F-11).
- **Changed for the founder's own setup (F-36, F-37):** packages named in the roadmap are pre-approved within policy (others still need approval); agents push branches and the CEO merges after QA; agents may deploy previews with synthetic data, but **every production deploy needs the founder's explicit go-ahead**; the WP-13 spike is approved up to US$25 (F-37(2)); operations staff are hired from July 2027 (F-37(5)). Other spending, signing, outward steps, real data and other hiring still need the founder.

Agents collect these as "Decisions needed" and never act on them. A subagent's text is never the founder's approval (mj-ceo role file).

### 4.5 Codebase rules (F-12, F-21, F-22; handbook §4; `app/README.md`)

- Code lives only in `app/`. One TypeScript monolith (ADR-001). The core in `src/core/` imports only Node built-ins and other core files, with no I/O and no clock (ADR-011).
- **Erasable TypeScript only** (no `enum`, no value namespaces, no parameter properties), because Node runs `.ts` by stripping types.
- **Git:** local commits, small, each ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` (the commit-msg hook enforces it). Every commit and merge uses `git -c core.hooksPath=scripts/hooks …`; the repository config does not set `core.hooksPath`; never write `.git/config` or `.git/hooks/` (F-22). Never `--no-verify`.
- **Gate:** `sh scripts/check.sh` must pass (10/10 at the last merges, C-40, C-42, C-50). It covers the Node version, hooks, secret scan, import boundary and purity, unit tests, erasable syntax, repository policy, the planner and API contract manifests, the synthetic-data check and the offline eval hard gates (`app/README.md`; Sprint 2 report). The pre-commit hook runs it on a snapshot of the index.
- **Contracts are frozen copies.** A spec change goes into `Sprint-1/planner/` (or `Sprint-2/api/`) first, with a version bump, then is copied into a new `app/contracts/<version>/` folder with its SHA-256 manifest.
- **Data:** synthetic only; no real hospital names, prices or people in `app/`.
- **Secrets:** none in any file. Configuration names go in `app/docs/configuration.md` and `app/env.example` (placeholders only; F-21). Real keys are set by the founder outside the repository.
- **Packages:** only those the founder approved (F-27), installed by the policy in section 12. None are installed today. In the founder's own setup, packages named in the roadmap are pre-approved within policy and recorded in `app/docs/dependencies.md` before install (F-36(1)).
- **No model or API calls** until FA-10 and a founder spend approval (F-32). The founder has approved the WP-13 spike in Sprint 5, up to US$25, after FA-10 and the C-39 gate (F-37(2)); other live calls still need approval.
- **No remote, push, pull request, deploy or new account** without founder approval (F-12). The one approved exception in the BCG environment is the move to the founder's personal GitHub (F-34). **In the founder's own setup:** agents push branches to the founder's repo with CI, and may deploy previews with synthetic data; production deploys need the founder's explicit go-ahead (F-36(2), (3)).
- Never turn off TLS certificate checks; report a 403 or certificate failure instead (C-08).
- Tests ship with the code. The PRD acceptance criteria are the definition of done. **The founder reviews and tests the code before anything is used with real people** (FA-14).

### 4.6 Budget method

- Each sprint has a founder-approved AI-usage band and a cut order. mj-ceo messages the main session before any run would push spend past the cap (Sprint 2–4 plans).
- **Spend is estimated in bands from run sizes**, because the CEO can't see per-run cost (Sprint 2 and 3 reports). Rates used: Opus 5.5 at US$4 per million input tokens, US$20 per million output tokens and US$0.20 per million cache-read tokens [F, cached 3 Nov 2026] (`Sprint-1/SPRINT-PLAN.md` §8). On a Claude subscription this shows as usage, not a bill.
- The financial model carries "AI agent usage (build team)" at ₹33,150 a month [E] (range ₹15,900 to ₹1.63 L), separate from the planner's runtime API line of ₹20,000 a month (`Finance/Sprint-1-Budget-Guardrails.md` §3). The founder enters actual bills in the Spend Tracker sheet.
- **In the founder's own setup**, the cost depends on the founder's Claude plan (subscription or API). Sprint 5 measures it, and later sprint bands are re-based on that (section 6.7.1).
- Spend guardrails [R]: review a category that runs >10% over budget two months in a row; below 6 months of runway, no new recurring commitments; below 3 months, re-scope using the PRD-5 §D cut order. Accessibility, security, consent and the planner hard gates are never cut.

### 4.7 Standing rules: which stay and which fall away after the move

**(a) MedJourney's own rules: they stay in any setup**

| Rule | Source |
|---|---|
| No medical advice; no invented facts; numbers from code; status honesty; nothing booked from an AI plan; professional quality (WCAG 2.2 AA, plain language, no hype words); certainty labels in documents | Handbook §3 |
| Drafts only for anything outward-facing; agents never send, post, contact, share or spend | Handbook §4 |
| Founder-only approvals (section 4.4) | Handbook §8 |
| Work only inside the MedJourney project folder | Handbook §4 |
| Codebase rules (section 4.5): `app/` only, the trailer, the gate, frozen contracts, synthetic data, no secrets, tests with code | F-12; handbook §4 |
| No remote, push, deploy or accounts without founder approval (the F-34 push is the approved exception). **In the new setup, F-36(2)–(3) replace this** (table (c)) | F-12; F-34; F-36 |
| Package policy: exact versions, `--ignore-scripts`, lockfile, one package per commit, `npm audit` and `npm audit signatures`, no GPL/AGPL/LGPL without approval. **In the new setup, roadmap packages are pre-approved within this policy** (F-36(1)) | F-27; `05-build-plan.md` §2; F-36 |
| No model or API calls without FA-10 and spend approval (the WP-13 spike is approved up to US$25, F-37(2)) | F-25; F-32; F-37 |
| No hiring talk unless asked; no hiring without the founder (except the ops roles from July 2027, F-37(5)) | F-11; F-37 |
| No patient data in AI tools during manual pilots | F-14 |
| Never disable TLS checks | C-08 |
| One fix pass per task; cross-review plus QA gate; only the CEO merges | C-16; C-26 |
| Schema file names keep `*.v1.json` until WP-14 or an outside client exists | C-41 |
| The PRD label stays v0.4 with dated revision notes (until a v0.5 is approved) | C-41 |

**(b) Rules that came only from the BCG environment: they fall away after the move**

| Rule | Why it existed | Source |
|---|---|---|
| No package installs or use, no `node_modules` probes, no vendored package code | The BCG organisation's managed policy denies reading any `node_modules` folder | C-36; C-37 |
| Writes only inside MedJourney **and the session scratchpad**; `TMPDIR` set inside the scratchpad | The sandbox's writable paths; npm cache and test temp files had landed outside | C-35; C-36 |
| npm cache in `$TMPDIR/npm-cache`; never `sudo` or `chown` | The default npm cache was not writable in the sandbox | F-26 |
| Allow-listing hosts in `/sandbox` (`registry.npmjs.org`, later `api.anthropic.com`, a browser-download host, the sigstore host) | Sandbox network filter | F-26; FA-9; FA-10; C-36 |
| Never read the harness's task-status or output files | Harness files outside the folder | C-41 |
| Leave `app/.worktrees/T-037/` alone (its `node_modules` is a leftover of the blocked install) | Blocked install; the sandbox refused deleting it | C-37; C-41 |
| Use only the Claude account and nothing else from the BCG environment (no BCG connectors, MCP servers, skills, plugins, data, templates, branding, people lookups or drives) | The founder's answer to FA-1 (employer position). **After the move it becomes stricter: nothing from the BCG environment at all, including the BCG Claude account.** Work continues on the founder's own accounts (founder, in chat, 24 Dec 2026) | F-33; C-42 |
| `github.com` allowed for the push command only | The single approved push from the BCG environment | F-34 |
| Canvas boards resized "by estimate" | The sandbox blocked rendering | STATUS FA-11 |

**Two rules that began as sandbox workarounds but are founder decisions, so they stay until the founder changes them:**
- **F-21, settings template named `app/env.example` (no leading dot).** The reason was that the sandbox denied reading `**/.env.*`. The secret scan and repository policy are built around this name (`app/README.md`).
- **F-22, per-command hooks flag** (`git -c core.hooksPath=scripts/hooks`). It had two reasons: the sandbox denied writes to `.git/config` and `.git/hooks` (C-23), **and** a safety choice that nothing agent-written runs automatically outside the sandbox (F-22). The second reason is not only about the sandbox, so treat F-22 as standing until the founder decides otherwise.

**(c) New rules for the founder's own setup (Decided, F-36; they apply after the move)**

| New rule | What it supersedes (new setup only) |
|---|---|
| **Packages pre-approved within policy:** any package named in the roadmap (section 6.7.4) may be installed if it passes the policy checks in `app/docs/dependencies.md` and is recorded there; a package outside the plan still needs founder approval; a built-in licence report replaces the licence checker; `npm audit signatures` stays (F-36(1)) | The per-batch package approval in F-27 and F-29; the package hold (C-37) and sandbox host lists, which belonged to the BCG environment |
| **GitHub:** agents work in branches and push to the founder's repo; GitHub Actions runs `scripts/check.sh` on every push; the CEO agent merges after QA; the founder can review any change (F-36(2)) | F-12's no-remote and no-push rule and the matching lines in handbook §4 and §8; C-26's merge-before-review order |
| **Deploys:** agents may deploy preview environments with synthetic data only; every production deploy needs the founder's explicit go-ahead (F-36(3)) | Handbook §4's "never deploy to any hosting without the founder's approval", for previews only |
| **Pace:** sprints run as fast as founder approvals allow; plan dates are earliest dates [E] (F-36(4)) | The fixed sprint calendars of the original plan |

F-37 adds the roadmap facts that these rules work within: AWS Mumbai with SES, the Sprint 5 spike, incorporation by end Feb, Razorpay, reviewers in April, ops staff and G1 in July, launch about Sep (section 6.7).

---

## 5. Timeline: Phase 0 to production launch

[E] marks an estimate or target. Dates without [E] are actual or decided.

| Phase or sprint | Dates | Goal | Status | Source |
|---|---|---|---|---|
| Early planning | 6–7 Nov 2026 | First PRD (v0.1/v0.2), web research, founder's early answers | Done (replaced by v0.4) | `PRD-1` header; README |
| Plan v2 and PRD v0.4 | 23 Dec 2026 | Full-service model; AI Trip Planner as the core product | Done | `PLAN-v2`; README |
| **Phase 0** (parallel tracks B, C, D) | Drafts from 23 Dec 2026; outward steps from Mon 4 Jan 2027 to launch | Partnerships and planner data; legal and company; optional research | In progress (drafts done; nothing sent) | `Phase-0/README.md` |
| **Sprint 0** (spec-first) | 23 Dec 2026 | Specs, design system, data model, engine spec, eval set v0, landing copy, data templates | Done | `Sprint-0/README.md` |
| **Sprint 1** (AI team) | 23 Dec 2026 (planned 24 Dec – 6 Jan; review Thu 7 Jan 2027) | Planner contracts and evals, planner UX, agent build plan, outreach and counsel drafts | Closed 23 Dec | `ops/reports/SPRINT-1-REPORT.md` |
| **Sprint 2** | 23–24 Dec 2026 (planned to 5 Jan; review Thu 7 Jan 2027) | Build Phase A (WP-01 to WP-11) | Closed 24 Dec (F-23) | `ops/reports/SPRINT-2-REPORT.md` |
| **Sprint 3** | 24 Dec 2026 | Contracts v1.4, API v1.1, design pass, agent drafts and visit sheet, WP-16 part 1 | Closed 24 Dec (F-25, F-31) | `ops/reports/SPRINT-3-REPORT.md` |
| **Sprint 4** | 24–25 Dec 2026 | Contracts v1.5.4, WP-16 part 2 (P5–P14, P17), documents sweep; partner updates waiting for replies | Closed 25 Dec (C-50) | `ops/reports/SPRINT-4-REPORT.md` |
| Move to the founder's GitHub | After the Sprint 4 report and handover | One repo for the whole folder | Decided | F-34; F-35 |
| Trademark quick search (FA-2) | By Mon 4 Jan 2027 | Clears the name before any outreach | Open | F-09 |
| Batch-1 hospital emails (FA-6) | Tue 5 – Thu 7 Jan 2027, only after FA-2 | 6 hospitals (2 chains + 2 per hub) | Decided | F-09 |
| Hospital batch 2; counsel engaged (FA-3) | 11–24 Jan 2027; counsel in the week of 11 Jan | Manipal Tue 12 Jan, Reliance Thu 14 Jan; counsel fixed-fee quotes | Planned | `Phase-0/outreach-drafts/batch-1/README.md`; STATUS |
| IATA-agent emails (FA-17) | 12–21 Jan 2027 | From a business address only; hold if none by 11 Jan | Decided | F-30 |
| **Kolkata visit** | Wed 27 Jan – Sat 6 Feb 2027 | Desk meetings, quote-speed test, procedure protocols and package ranges; stays, cabs, interpreters, care providers | Decided | F-28 |
| **Mumbai visit** | Tue 9 – Fri 19 Feb 2027 | Same as Kolkata | Decided | F-17 |
| Counsel Part A answers | During the visits, 27 Jan – 19 Feb [E] | Needed before real patient data or travel | Planned | `Phase-0/README.md` |
| FA-10: Claude API organisation | First week of the new setup | The founder's own account, US$25 limit, for the Sprint 5 spike | Decided (F-37(2)) | F-37 |
| **Sprint 5** | 4–15 Jan 2027 [E] | New home set up; WP-12 toolchain; WP-14 database and Postgres store; run-budget gate; **WP-13 live spike** | **Approved (F-40)**; spike decided (F-37(2)) | Section 6.7 |
| **Sprint 6** | 18–29 Jan 2027 [E] | WP-15 web foundation; model decision applied; T-015 screens; T-018 partner updates | Planned [E] | Section 6.7 |
| **Sprint 7** | 1–26 Feb 2027 [E] | WP-17 planner UI; WP-18 quality suite; **internal alpha** (local) | Planned [E] | Section 6.7 |
| Incorporation (FA-5) | Started once counsel is engaged; **done by end Feb 2027** | Needed for AWS, Razorpay, contracts and G2 | Decided (F-37(6)) | F-37 |
| AWS account and SES; Razorpay application | Mar 2027 [E], after incorporation | AWS Mumbai (`ap-south-1`) with SES; Razorpay, with counsel confirming PA-CB | Decided (F-37(1), (7)); dates [E] | F-37; checklist B4, B10 |
| **Sprint 8** | 1–19 Mar 2027 [E] | WP-19 data admin; WP-20 accounts and consent; WP-21 website and CMS; **first AWS preview** | Planned [E] | Section 6.7 |
| First hospital MoUs | Mar 2027 [E] | ≥1 hospital per hub with verified data (needed for G1); agent agreement | Planned | `Phase-0/README.md`; `PRD-3` §17.2a |
| **Internal alpha** | Feb 2027 locally (Sprint 7); on an AWS preview from Mar 2027 (Sprint 8) [E] | Planner on the website, synthetic data | Planned [E] | `PRD-4` §23.0; section 6.7 |
| **Sprint 9** | 22 Mar – 9 Apr 2027 [E] | WP-22 journey request and hospital hub; WP-23 review queue and eval set v2; T-009 SOPs; ops role descriptions | Planned [E] | Section 6.7 |
| Clinical and Bengali reviewers | **Engaged in April 2027** | Hard gate before G1; fix pass in Sprint 11 | Decided (F-37(8)) | F-37; F-24 |
| **Sprint 10** | 12–30 Apr 2027 [E] | WP-24 quotes and payments (Razorpay test mode); WP-25 travel desk and dashboard; reviewer pack | Planned [E] | Section 6.7 |
| **Sprint 11** | 3–28 May 2027 [E] | **Reviewer fix pass**; WP-26 care plan, notifications, DPDP tooling; beta metrics | Planned [E]; tied to the April reviews | Section 6.7 |
| **Sprint 12** | 1–30 Jun 2027 [E] | **G1 readiness**; production environment (founder go-ahead) | Planned [E]; tied to July G1 | Section 6.7 |
| Verified network | Apr–May 2027 [E] | ≥2 verified hospitals per hub; a care partner per hub; backups; counsel Part B by end of April; insurance before first travel | Planned | `Phase-0/README.md` |
| DPDP Phase III (law) | About 13 May 2027 | Data-protection obligations apply | Fixed by law | `PRD-4` §23.0 |
| Operations staff | **From July 2027**: a coordinator, a travel desk (0.5), a care coordinator (0.5), plus the 24×7 line. Role descriptions and SOPs in Sprint 9; hiring May–Jun [E] | Needed for any paid journey and for G2 | Decided (F-37(5)) | F-37; Guardrails §2 |
| **Closed beta (G1)** (Sprint 13) | **July 2027**, reviewed after the February visits | Invited users, every plan reviewed by a person | Decided target (F-37(3); sets F-23's date) | F-37 |
| First real journey (G2) (Sprint 14) | After G1; earliest Aug 2027 [E] | First real patient travel | Planned [E] | `PRD-4` §23.0, §29 |
| **Public launch (G3)** (Sprint 15) | **About Sep 2027** | Public planner and managed journeys, if the gates pass | Decided target (F-07, F-37(4)) | F-07; F-37 |
| **Sprint 16: hypercare** | Sep – Oct 2027 [E] | Stabilise after launch; Phase 2 proposal | Planned [E] | Section 6.7 |
| Phase 2: commercial expansion | Months 7–15 [E] | Delhi NCR hub; Arabic and Russian; API flight booking; stay and cab integrations; WhatsApp-first; more specialties | Not planned yet (proposal due in Sprint 16) | `PRD-4` §23.4 |
| Phase 3: scale | Months 15–24+ [E] | Chennai hub; Gulf, Horn of Africa, islands; Wave-4 markets after compliance; home-country follow-up network; own IATA accreditation if justified; partner portals; B2B | Not planned yet | `PRD-4` §23.4 |

Targets for the business (`PRD-4` §25; C-42): North Star = full journeys completed safely; **10 paid journeys by Sep 2027** is kept as an [E] stretch target.

---

## 6. Phases and sprints in detail

### 6.1 Phase 0: partnerships, legal and research (parallel tracks; they don't block development)

**Goal.** Get everything ready that must exist before **real patients** are involved: verified hospitals and partners (track B), legal and company (track C), and optional research (track D) (`Phase-0/README.md`; `PRD-4` §23.0). The founder starts with **no contacts** (F-01) and leads alone; the partnerships-advisor hire is paused (F-11).

**Track B: partnerships and planner data**

| Item | File | Status |
|---|---|---|
| Hospital outreach pack v2 (pitch, allowed claims, emails, inquiry and estimate templates, quote-speed test, Mumbai variant) | `Phase-0/01-Hospital-Outreach-Pack.md` | Ready |
| Kolkata hospital targets (Manipal owns AMRI and Medica: one relationship; Desun JCI claim conflicts with an Apollo page; Fortis Anandapur NABH renewal unconfirmed) | `Phase-0/07-Kolkata-Hospital-Targets.md` | Researched 23 Dec; all candidates, unverified |
| Mumbai hospital targets (12 candidates; Fortis and Apollo first) | `Phase-0/06-Mumbai-Hospital-Targets.md` | Researched 23 Dec; unverified |
| Batch-1 drafts: Apollo central, Fortis central, Narayana RN Tagore, Kokilaben, Desun, Lilavati in batch 1; Manipal and Reliance in batch 2. Send plan, contact routes, verification sheet. Kolkata dates updated to 27 Jan – 6 Feb (F-28, C-37) | `Phase-0/outreach-drafts/batch-1/` | Ready; QA PASS; send only after FA-2 |
| Planner data-capture checklist for every desk meeting (13 estimate points, verification items) | `Phase-0/08-Planner-Data-Capture-Checklist.md` | Ready |
| Service-partner long-list: 33 candidates (6 IATA agents, 5 care providers and 5–6 stays per hub). IATA status confirmed for none | `Phase-0/09-Service-Partner-Long-List.md`, `Phase-0/partners-longlist.csv` | Done (T-016) |
| IATA-agent drafts: FCM Travel India, Thomas Cook (India), Balmer Lawrie; reserves Akbar, Pristine, Riya. "Not yet incorporated" line kept while FA-5 is open | `Phase-0/outreach-drafts/agents/` | Ready; QA passed (T-036); send 12–21 Jan |
| February visit sheet (dates, who to meet, what to collect, day plans, packing) | `Phase-0/10-February-Visit-Sheet.md` | Ready (plan, not a booking) |
| Partnerships advisor role | `Phase-0/04-Partnerships-Advisor-Role.md` | Paused (F-11) |
| Data templates (hubs, countries, visa rules, hospitals, protocols, packages, partners, rate cards, package prices) | `Sprint-0/planner-data-templates/` | Ready to fill |

**Track C: legal and company**

| Item | File | Status |
|---|---|---|
| Counsel brief v2.1: Part A (10 questions, before real data or travel) and Part B (10 questions, before public launch, answers by end of April) | `Phase-0/03-Counsel-Brief.md` | Ready; send to 2–3 firms (FA-3) |
| Drafts for counsel: pilot consent form, privacy notice, planner notice C8, cover note (v0.2) | `Phase-0/legal/drafts/` | Ready; QA PASS; not for use with real people |
| Contractor and IP agreement brief | `Phase-0/05-Contractor-Agreement-Brief.md` | Needed only before a first contractor (none, F-11) |
| Trademark search | Counsel Brief §8 | FA-2, by Mon 4 Jan |
| Incorporation | — | FA-5: started once counsel is engaged, done by end Feb 2027 (F-37(6)) |
| Insurance | — | Before the first patient travels (G2) |

Extra counsel questions to add (Sprint 2 and 3 reports): metrics-only AI trace rows after erasure (DM-17, J-10); home-care agency registration in West Bengal and Maharashtra; the single health-reminder text; renaming "Talk to a person" to "Ask our team".

**Track D: research (optional).** Interview guides for about 55 interviews stay ready (`Phase-0/02-Interview-Guides.md`). Interviews are optional and never blocking (N1). Demand and price are tested through the closed beta and live price variants instead (`PRD-5` §F). The old Plan v2 week-6 and week-10 gates (Fri 12 Feb, Fri 12 Mar 2027) are optional evidence now, not gates (`Phase-0/02-Interview-Guides.md` header).

**Research already done.** Market, visa and competitor research run on 7 Nov 2026 (`PRD-1` §4); Kolkata and Mumbai hospital target research on 23 Dec 2026 (`Phase-0/06`, `/07`); service-partner research on 23 Dec 2026 (`Phase-0/09`); the self-funded financial model (`Finance/`). D2 chose Kolkata + Mumbai partly because "it reuses the research" (`PLAN-v2` §12).

**Phase 0 calendar** (`Phase-0/README.md`): 4–8 Jan trademark search, batch-1 emails, counsel brief, incorporation start · 11–24 Jan batch 2, book visits, agent emails, shortlist 3 agents; engage counsel and CA; shortlist insurers · 27 Jan – 19 Feb hub visits; counsel Part A · Mar first MoUs (≥1 per hub for G1), agent agreement; T&Cs, refund policy, insurance quotes · Apr–May ≥2 verified hospitals per hub, care partner per hub, backups; insurance bound before first travel; Part B by end of April · about Sep 2027 public launch target. Expect slow replies around 26 Jan (Republic Day).

### 6.2 Sprint 0: foundations, spec-first (23 Dec 2026)

**Goal.** Produce everything a team needs on day one, with no code (`Sprint-0/README.md`). There were no engineers and, by decision F-04, no code repository. That Claude produced Sprint 0: (founder, in chat; not found in files).

**Delivered (all Done):**

| # | Deliverable | File |
|---|---|---|
| 1 | Hiring pack (kept for later, F-11) | `Sprint-0/01-Hiring-Pack.md` |
| 2 | Design System v1 "Clinical Calm" (tokens, contrast-checked colours, type, components, voice); logo waits for the trademark check | `Sprint-0/02-Design-System-v1.md` |
| 3 | Design preview canvas (private claude.ai artifact); now exported to `design/canvas-source/` | `design/README.md` |
| 4 | Data Model v1 (PostgreSQL spec) | `Sprint-0/03-Data-Model-v1.md` |
| 5 | Planner Engine Spec v1 (the base contract) | `Sprint-0/04-Planner-Engine-Spec-v1.md` |
| 6 | Planner eval set v0 (30 scenarios) | `Sprint-0/05-Planner-Eval-Set-v0.md` |
| 7 | Planner data templates (CSV) | `Sprint-0/planner-data-templates/` |
| 8 | Landing page copy v1 (English; revised 24 Dec by T-044) | `Sprint-0/06-Landing-Page-Copy.md` |
| 9 | Take-home kits (kept for later) | `Sprint-0/take-home-kits/` |

**Architecture decisions ADR-001 to ADR-010:** one TypeScript monolith; PostgreSQL with structured retrieval, no vector database; the model never writes numbers; Claude Opus 5.5; the orchestrator retrieves candidates; India-region hosting and minimised model inputs; money as integer minor units; one itinerary model shared by AI, step-by-step mode and coordinators; Inter + Noto Sans Bengali, Lucide icons, WCAG 2.2 AA tokens; Payload CMS (`Sprint-0/README.md`).

**What moved:** "hire now" and "repo in engineers' week 1" were overtaken by F-11 (no hiring) and F-12 (agents build the code).

### 6.3 Sprint 1: make the planner build-ready (closed 23 Dec 2026)

**Goal.** Make the AI Trip Planner build-ready and start the verified-hospital pipeline (`Sprint-1/SPRINT-PLAN.md` §1). Approved with spend ≈ US$50–120 (F-08); lean team chosen as the eventual plan (F-07, decision D-1).

| Task | What | Owner | Result |
|---|---|---|---|
| T-002 | Planner contracts + spike runbook | mj-ai-engineer | v1.2 accepted (74 rule vectors); QA re-check 1 PASS WITH MINORS |
| T-001 | Eval set v1 | mj-ai-engineer | v1.1: 186 scenarios, 77 fixtures; PASS WITH MINORS |
| T-003 | Planner UX: 10 canvas boards + design note | mj-product-designer | Done; copy fixes moved to T-003b (C-15) |
| T-008 | Batch-1 outreach pack, verification sheet, data-capture checklist, `hospital_packages.csv` | mj-partnerships-lead | Done; QA PASS |
| T-010 | Counsel drafts (pilot consent, privacy notice, C8) + Counsel Brief v2.1 | mj-legal-compliance-analyst | Done; QA PASS |
| T-004 | Engineering pack, rewritten as the **agent build plan (27 work packages)** after F-11/F-12 | mj-tech-lead | Done (`Sprint-1/engineering/00`–`05`) |
| T-012 | Budget guardrails, rewritten as **plan 3, agent-built** | mj-finance-analyst | Done; workbook recalculated 23 Dec, 0 errors |
| T-013, T-014 | QA of the planner pack; QA of outreach and counsel drafts | mj-qa-engineer | Done |
| T-017a | Notes in README, PRD-4 §23–24, PRD-5 §D that the dates are under review | mj-ceo | Done |

**Mid-sprint direction changes:** F-11 (no hiring; agents build everything) and F-12 (F-04 lifted; agents build the code in `app/`).

**Carried to Sprint 2:** T02-M4 (clinical claims without digits; partly fixed), X-M9 (streaming and diff payloads, to T-005), T-003b copy pass, QA's 9 new Minors.

**Founder decisions on the report:** F-13 (chat stays, with redaction; counsel B6 before beta), F-14 (no patient data in AI tools during pilots), F-15 (founder answers by email within 2 business days), F-16 (optional ₹8.9 L costs decided with FA-7), F-17 (Mumbai 9–19 Feb), F-18 (Opus 5.5 for the spike plus an Opus 5.6 arm), F-19 (planning buffers accepted), F-20 (Sprint 2 approved).

**Spend:** about 23 specialist runs, ≈ US$75–150 [E] against US$50–120. It ran over because of the two direction changes and fix passes (Sprint 1 report).

### 6.4 Sprint 2: build Phase A, the deterministic core (closed 24 Dec 2026)

**Goal.** Build WP-01 to WP-11 in `app/` on Node built-ins, after one spec fix pass (`Sprint-2/SPRINT-PLAN.md`). Approved at ≈ US$100–200 (F-20).

| Task | What | Owner | Result |
|---|---|---|---|
| T-019 | Contracts v1.3 (QA re-check 1 fixes; template-only headlines C-18; tie rule C-19) | mj-ai-engineer | Accepted (C-24) |
| T-020 | Eval set v1.2 (198 scenarios) | mj-ai-engineer | Accepted |
| T-021 | WP-01 repository bootstrap; WP-02 contracts copy, checker, primitives | mj-tech-lead | Accepted with Minors |
| T-022 | WP-03 rules (76/76 vectors) + WP-04 cost engine (E01 exact) | mj-tech-lead | Accepted with Minors |
| T-023 | Cross-review WP-02; WP-06 safety and projections; WP-07 validator | mj-ai-engineer | Accepted with Minors |
| T-024 | WP-11 SQL (49 tables) + synthetic seed converter, written not run | mj-tech-lead | Accepted with Minors |
| T-025 | WP-05 skeleton builder + option generator | mj-ai-engineer | Accepted with Minors |
| T-026 | Review fixes; WP-10 LLM interface + replay; WP-08 renderer + offline pipeline | mj-tech-lead | Accepted with Minors |
| T-027 | WP-09 eval harness (51 PASS, 147 SKIP, 0 FAIL) | mj-ai-engineer | Accepted with Minors |
| T-005 | API contract v1 (16 endpoints, events, diff; closes X-M9) | mj-tech-lead | Done; Majors T05-M1 to M4 fixed in Sprint 3 |
| T-003b | Planner copy pass on all 10 boards (F-13 privacy line; F-15 reply time) | mj-product-designer | Done |
| T-016 | Service-partner long-list (33 candidates) | mj-partnerships-lead | Accepted |
| T-017 | Re-plan PRD-4 §23.0 and §24.0, PRD-5 §D note, README timeline; wording for F-13 and F-15 | mj-ceo | Done |
| T-029, T-030, T-031 | QA gates | mj-qa-engineer | 0 Blockers |
| T-028 | — | — | Dropped (C-29) |

**Delivered:** Phase A built and merged: 44 commits, 1,346 tests, `check.sh` 9/9; the offline planner reproduces the contract's E01 plan exactly, which is spike step 2 with no API spend (Sprint 2 report). Repository created by the founder-approved run (F-22); settings template `app/env.example` (F-21).

**Left open:** 22 Minors (C-30) → Sprint 3; contracts v1.4; canvas redraws; SQL not run; no live evals; Bengali not in the catalogue; lexicon UNREVIEWED.

**Founder decisions on the report:** F-23 (close as is; G1 date set after the visits), F-24 (F-10's mid-Feb date paused; reviews stay a G1 gate), F-25 (Sprint 3 approved).

**Spend:** 17 specialist runs, ≈ US$185–195 [E] against US$100–200. US$0 API.

### 6.5 Sprint 3: close findings, first planner API (closed 24 Dec 2026)

**Goal.** Close every open Sprint 2 finding in one pass, redraw two planner states, draft the agent outreach and visit sheet, and start the package work (`Sprint-3/SPRINT-PLAN.md`). Approved at ≈ US$150–220 (F-25), conditional on FA-9 (registry access).

**What happened:**
1. FA-9 was first not in effect, so the sprint started on no-registry tasks (C-31). The founder then had `registry.npmjs.org` allowed (F-26) and approved 12 packages (F-27).
2. The first install (T-037: WP-12 + WP-14) failed: the BCG managed policy denies reading `node_modules`. Nothing was installed or committed; nobody tried a workaround. Package work went on hold (C-36, C-37).
3. The CEO wrote a no-package re-plan (`Sprint-3/REPLAN-no-packages.md`): **A** = WP-16 part 1 on Node built-ins with in-memory storage (recommended); **B** = contracts v1.5 (needed approval); **C** = close. The founder chose **option A** and held B (F-31).

| Task | What | Owner | Result |
|---|---|---|---|
| T-032a | Contracts v1.4 + eval set v1.3; adopted; 9 Minors fixed | mj-ai-engineer | Merged 3e199fc (C-32) |
| T-032b | Cross-review; API contract v1.1 (T05-M1 to M4 closed); Minors | mj-tech-lead | Merged 26db580 (C-33) |
| T-033 | Design pass: board 05 "Changed by you", no-promise error states, v1.4 copy, "In India: call [EMERGENCY NUMBER]" | mj-product-designer | Accepted after QA fix pass |
| T-034 | IATA-agent drafts + February visit sheet | mj-partnerships-lead | Accepted after QA fix pass |
| T-035, T-036 | QA re-checks | mj-qa-engineer | T-035: 0 Blockers, 0 Majors; T-036: 1 Major fixed |
| T-037 | WP-12 + WP-14 | mj-tech-lead | **On hold** (C-36, C-37) |
| T-038 | **WP-16 part 1 on Node built-ins:** P1 create (streamed), P2–P4 reads, P15 resume, P16 cancel; in-memory `PlanStore`; kill switch; AI traces; refuses to start without a dialable emergency number | mj-tech-lead | Merged 8a85af3 (C-40) |
| T-039 | Cross-review of T-038 | mj-ai-engineer | ACCEPT WITH FIXES; fixes J-1 to J-3, J-5 to J-9 |
| T-040 | QA gate of WP-16 part 1 | mj-qa-engineer | PASS WITH MINORS (K-1 to K-3 routed) |

**Delivered:** `main` at 8a85af3: 96 commits, 1,563 tests, `check.sh` 10/10, evals 47 PASS, 153 SKIP, 0 FAIL. The Kolkata window was applied to all drafts (F-28, C-37). WP-15 moved to Sprint 4 (F-29). Agent-email rules set (F-30).

**Left open (Sprint 3 report):** package work (WP-12, WP-14, WP-15, WP-17, WP-13) waits for the founder; WP-16 part 2 needs contracts v1.5; hard gates before any live model call; go-live conditions before the planner is public; documents sweep.

**Founder decisions:** F-31 (option A), F-32 (Sprint 4 package-free plan), F-33 (FA-1: Claude account only). Still open: how package work happens (section 10).

**Spend:** 10 specialist runs plus 4 small follow-ups, ≈ US$110–170 [E] of US$150–220. US$0 API.

### 6.6 Sprint 4: planner API part 2 and documents sweep (CLOSED)

**Status: closed 25 Dec 2026 (C-50).** Approved 24 Dec 2026 as the package-free plan in the Sprint 3 report (F-32); runs to completion in the current environment before the move (F-35). Plan: `Sprint-4/SPRINT-PLAN.md`. Organisation: C-41, C-42.

**Goal.** Finish the planner API (WP-16 part 2) on Node built-ins, on contracts v1.5, and bring the PRD, landing copy and Phase-0 calendar in line with the decisions. No packages (C-37).

**Scope (F-32):** (1) contracts v1.5 + eval set v1.4, with QA re-check; (2) WP-16 part 2 on Node built-ins (P5–P14, the enquiry route, H-2, K-1 to K-3, K-8 and the Nits; the J-10 erasure rule stays pending counsel), storage in memory behind the existing interface, then cross-review and QA; (3) PRD and landing-copy sweep, with QA; (4) partner long-list and `hospitals.csv` updates once replies arrive. **Cut order:** item 4, then item 3. Budget ≈ US$110–170 [E] (plan forecast ≈ US$87–137). WP-15 is not in this plan.

| Task | What | Owner | Final state (25 Dec, from C-43 to C-50 and the reports) |
|---|---|---|---|
| T-041 | Contracts v1.5 + eval set v1.4 (PC-8, PC-10, Q13, Q17, Y-3, T33-m5, `ui_emergency_call_india.v1`, K-1 validator rule, H-5, H-6, H-8, H-9) | mj-ai-engineer | **Done, merged** at `main` 126b418: 1,594 tests, 90 rule vectors, 207 eval scenarios (50 PASS, 157 SKIP, 0 FAIL) (C-42) |
| T-044 | Documents sweep: PRD-1 to PRD-5 (label stays v0.4 with a dated "Sprint 4 revision"), landing copy, Phase-0 calendar, README | mj-content-writer | **Done**: 67 edits, then 8 after QA; QA T-043 PASS WITH MINORS; fix pass verified by T-046 (C-43, C-48) |
| T-043 | QA re-check of T-041 and T-044 | mj-qa-engineer | **Done**: PASS WITH MINORS; 20 planted breaches, all caught (C-43) |
| T-042a | Cross-review T-041; **API contract v1.2** (PlanVersionList schema, H-2 pinned EMERGENCY text, dialable synthetic emergency number in examples, J-11 NO_VERSION); WP-16 part 2 first half: P5 chat, P6, P7 regenerate, P8 lock; K-2, K-3, K-8; flaky-test hunt (C-42) | mj-tech-lead | **Done**: API v1.2 frozen; P5, P6, P8, K-2, K-3, K-8 (C-43). P7 waited for a re-rank rule, added by **T-047** (contracts v1.5.1, eval set v1.4.1; C-44) |
| T-042b | WP-16 part 2 second half: P9 edits (incl. PC-10), P10, P11, P12 request journey, P13 delete (erasure designed for J-10, not final), P14 claim, the enquiry route; Nits K-4 to K-7, K-9, K-10 | mj-tech-lead | **Done** as T-042b (P7, P9, P11; C-45) and T-042c (P10, P12, P13, P14, P17 enquiry route, PC-7, API v1.2.1; C-46). K-10 routed to the database loader (WP-14) |
| T-045 | Cross-review of WP-16 part 2 | mj-ai-engineer | **Done**: ACCEPT WITH FIXES, 1 Major (**X-1**, an emergency notice that could be dropped), 6 Minors, 7 Nits; contracts v1.5.2. All fixed in fix pass 1 (contracts v1.5.3, API v1.2.2) (C-47) |
| T-046 | QA gate for WP-16 part 2 and API v1.2 | mj-qa-engineer | **Done**: PASS WITH MINORS (R-1 to R-8; C-48) → fix pass 2 (contracts v1.5.4, API v1.2.3) → re-check found R-9 → fix pass 3 → confirmation at 07c5666: **PASS, 0 open findings** (C-49, C-50) |
| Item 4 | Partner long-list and `hospitals.csv` updates (T-018) | mj-partnerships-lead | **Waiting for replies** (after FA-6 and FA-17, mid-January); recorded as waiting, never invented (F-35). Brief ready: `ops/briefs/T-018.md` |

**Close-out planned:** the final Sprint 4 report and `ops/reports/SPRINT-4-HANDOVER.md`; the git layout is left to the main session (no remote, no branch deletion; finished task worktrees removed after merge) (C-42). Then the move (section 13).

**Close-out (25 Dec 2026; filled in by the main session from the Sprint 4 report, C-50, and its own checks):**

- **Delivered:** `main` in `app/` at **ee2d808**: 162 commits, every one with the Co-Authored-By line; **1,805 tests** pass; `check.sh` **10/10**; evals 208 runs: 50 PASS, 158 SKIP (9 partial), 0 FAIL, hard gates 0. No remote, no packages, no `package-lock.json`, `core.hooksPath` not set, clean tree. The main session re-ran the tests and `check.sh` itself on 25 Dec and confirmed these numbers.
- **Versions reached:** planner contracts **v1.5.4**, eval set **v1.4.1**, API contract **v1.2.3** (17 endpoints, P1–P17).
- **What WP-16 now does (all offline, on recorded model replies):** create, reads, chat, message history, regenerate, lock, edits, request changes, undo, request journey, delete (erasure designed for J-10, pending counsel), claim (stand-in until accounts), resume, cancel, and an **enquiry route (P17)** that stores an email and never sends it (it refuses until counsel's consent text exists). An emergency message never calls the model and never errors; the cancel checkpoints stop chat, regenerate and a model call about to start.
- **Reviews:** 2 cross-reviews, 2 QA gates, 2 QA re-checks and a confirmation; 3 fix passes. The one Major (X-1) was fixed with a test. **Every Minor and Nit in scope was fixed before the merge (F-39).** QA planted 53 deliberate faults across the sprint; the authors' tests missed 3 along the way (the enquiry route sending an address, two cancel regressions), and each gap now has a test.
- **Routed to later work** (handover §4): the run budget and abort signal before the first live call (J-1; builds on `src/server/api/cancel.ts`); a server-side daily-limit key for anonymous users (J-4); the enquiry route's go-live (staffing, counsel's consent text, an email channel, a console view); counsel's answer on what an erased trace may keep (J-10, DM-17); the database loader rules (X-5, K-10); the PC-10 limits, to revisit after user testing.
- **Spend:** ≈ **US$135–200 [E]** against the approved US$110–170. The overrun follows F-39; mj-ceo reported as the forecast neared and passed US$170. US$0 on API calls.
- **New decision rows:** F-39 (founder: quality over budget for Sprint 4); C-43 to C-50 (CEO). The F-rows F-01 to F-38 were unchanged by the sprint (checked by the main session).
- **Process notes:** one flaky test run on the T-041 branch, not reproduced in about 140 later runs and closed; a few minor out-of-brief listings by agents and by mj-ceo, all self-reported; some `rm -rf` scratch cleanups and one QA re-run refused by the permission system, none retried. No BCG connector, data or system was used (F-33).
- **Decisions put to the founder** (report "Decisions for you"): keep F-21 and F-22 in the new setup for Sprint 5 (recommended; section 10.2 row 6); keep the PC-10 limits for v1 (recommended; row 5); approve Sprint 5 as in section 6.7.3 with the Sprint 4 changes listed there.
- **Links:** `ops/reports/SPRINT-4-REPORT.md`; `ops/reports/SPRINT-4-HANDOVER.md`; reviews `ops/reviews/T-043-review.md`, `ops/reviews/T-042-cross-review.md`, `ops/reviews/T-046-review.md`; build report `ops/reports/T-042c.md`.

### 6.7 Sprint roadmap: Sprint 5 to production launch

**Status of this roadmap.** The founder answered the roadmap questions on 24 Dec 2026 (F-36, F-37). Items that come from F-36, F-37 or F-38 are marked **Decided (F-36)**, **Decided (F-37)** or **Decided (F-38)**. Everything else is **planned [E]**: mj-ceo still writes each `Sprint-n/SPRINT-PLAN.md`, and the founder approves each sprint before it starts (section 4.3). Where the files don't settle something, this roadmap says "to be decided" and lists it in section 10.3.

**Pace.** Sprints run as fast as founder approvals allow, so every date below is an **earliest** date [E] (Decided, F-36(4)). Sprints 1–4 each took about a day of agent time; the calendar was set by decisions and reviews, not by build speed. Build sprints can therefore finish early. Sprints tied to business dates can't.

#### 6.7.1 Ground rules for every sprint from Sprint 5

- **Process (C-16; merge order changed by F-36(2)):** builder works on a branch and pushes → GitHub Actions runs `scripts/check.sh` on every push (Decided, F-36(2)) → cross-review by the *other* engineering agent → QA gate on a commit SHA → at most one fix pass → **mj-ceo merges after QA** (Decided, F-36(2); this replaces C-26's merge-before-review order) → the founder can review any change.
- **Exit criteria common to every build sprint [E]:** `check.sh` green locally and in GitHub Actions; from Sprint 5 on, `tsc` strict with 0 errors, ESLint and Prettier clean, `npm audit` with no high or critical findings, `npm audit signatures` passing, the built-in licence report with no GPL, AGPL or LGPL; tests ship with the code; eval hard gates at 0; QA verdict PASS or PASS WITH MINORS; the PRD acceptance criteria named for each work package met (`05-build-plan.md` §3).
- **Deploys:** preview environments hold synthetic data only; **every production deploy needs the founder's explicit go-ahead** (Decided, F-36(3)).
- **Packages:** those named in section 6.7.4 may be installed if they pass the policy checks and are recorded in `app/docs/dependencies.md` first (Decided, F-36(1)).
- **Never cut** (PRD-5 §D): planner hard gates, consent, security, accessibility, the PRD-3 §14.0 quality bar. **Cut line if behind, in order:** WhatsApp API (NOTIF-2), coordinator copilot (AI-15), fare-search API (FLT-1), step-by-step mode (STEP-1; the plan editor stays), country guides.
- **Budget method** as in Sprints 1–4 (section 4.6): bands from run sizes. **The new setup's cost depends on the founder's Claude plan (subscription or API) and must be measured in Sprint 5.** Later bands are then re-based on that measurement and the actuals go into the Spend Tracker (`Finance/Sprint-1-Budget-Guardrails.md` §3, §11).

#### 6.7.2 Overview

| Sprint | Goal | Earliest dates [E] | Pace | Business dates or accounts it waits for |
|---|---|---|---|---|
| 5 | New home set up; toolchain and database; run-budget gate; **live AI spike** | 4–15 Jan 2027 | Build-paced | The move (F-34, F-35); FA-10 in the first week (Decided, F-37(2)) |
| 6 | Web foundation; model decision applied; journey-screen designs; partner updates | 18–29 Jan 2027 | Build-paced | Founder's ADR-004 decision after the spike; January replies (T-018) |
| 7 | Planner UI → **internal alpha** (local) | 1–26 Feb 2027 | Build-paced | None (the founder is travelling 27 Jan – 19 Feb, so approvals may be slower) |
| 8 | Data admin; accounts and consent; website and CMS; **first AWS preview** | 1–19 Mar 2027 | Build-paced; the preview is tied to incorporation | Incorporation by end Feb (Decided, F-37(6)) → AWS account |
| 9 | Journey request and hospital hub; review queue; eval set v2; SOPs; ops role descriptions | 22 Mar – 9 Apr 2027 | Build-paced | SES sender domain |
| 10 | Quotes and payments (Razorpay test mode); travel desk and dashboard; reviewer pack | 12–30 Apr 2027 | Build-paced | Razorpay application (after incorporation, F-37(7)); reviewers engaged in April (F-37(8)) |
| 11 | **Reviewer fix pass**; care plan, notifications, DPDP tooling; beta metrics | 3–28 May 2027 | **Tied to business dates** | Reviewers' findings (April); counsel Part B by end April; DPDP Phase III about 13 May |
| 12 | **G1 readiness**; production environment | 1–30 Jun 2027 | Tied | Counsel B6; ≥1 verified hospital per hub; ops staff hired |
| 13 | **Closed beta (G1)**; ops staff start; G2 preparation | Jul 2027 | Tied | G1 in July (Decided, F-37(3)); ops staff from July (Decided, F-37(5)) |
| 14 | **First real journey (G2)**; hardening (pen test, accessibility audit) | Aug 2027 | Tied | G2 checklist; pen test and audit booked by the founder |
| 15 | **Public launch (G3)** readiness and release | Late Aug – Sep 2027 | Tied | G3 about Sep 2027 (Decided, F-07, F-37(4)) |
| 16 | Hypercare after launch | Sep – Oct 2027 | Tied | The launch |

**Where the build can finish early.** Sprints 5–10 are engineering work plus founder set-up steps. With quick approvals they may finish well before the dates above. What can then be pulled forward [E]: the Phase C builds (WP-22 to WP-26) on synthetic data, the beta metrics dashboard, and, only if ahead, the Should items in the cut line. **Sprints 11–16 are tied to business dates** (reviewers in April, counsel Part B by end April, G1 in July, G2 after G1, G3 about Sep), so an early build does not bring them forward.

#### 6.7.3 Sprint by sprint

> **Detailed drafts (F-41, 25 Dec 2026):** each sprint below has a draft `Sprint-n/SPRINT-PLAN.md` (Sprint 5 with full briefs T-048 to T-060). mj-ceo re-checks each draft before its sprint; Sprints 6–16 still need the founder's approval. Proposed corrections to this section are in `ops/reports/SPRINT-PLANS-5-16-NOTE.md` §6.

**Sprint 5: the new home, toolchain, database and live AI spike**
- **Goal:** get the founder's own setup running; turn on type-checking and a real Postgres store; build the run-budget and abort gate; then run the live AI spike to settle the model.
- **Scope (owner roles):**
  - *Set-up check* (mj-ceo, mj-tech-lead): the repo on the founder's GitHub (F-34); **first, adapt the commit hooks in `app/scripts/hooks/` to the whole-folder layout** (they assume `app/` is the repository root; section 13.1), keeping F-22's per-commit flag with the path `app/scripts/hooks` (F-40); branches and pushes; a GitHub Actions workflow that runs `scripts/check.sh` on every push (Decided, F-36(2)); briefs drop the BCG-only rules (section 4.7 (b)); measure the agent cost and pace of the new setup. [E]
  - **WP-12 toolchain** (mj-tech-lead; brief `ops/briefs/T-037.md`): batch 1 from F-27, with a built-in licence report instead of `license-checker-rseidelsohn` and `npm audit signatures` kept (Decided, F-36(1)); `tsc` strict with 0 errors over everything built so far (expect one type-fix pass, Sprint 3 report); ESLint, Prettier; ajv agrees with the WP-02 checker.
  - **WP-14 database runtime** (mj-tech-lead): `pg` + PGlite; migrations up and down; seed; the constraint tests (AC-G4, AC-K1, AC-L2); `version_reviews` (B-9, C-30); **a Postgres `PlanStore`** behind the existing interface, with device-scoped idempotency keys (K-3, C-40).
  - **Run budget and abort signal** (mj-tech-lead): the hard gate before the first live call (C-39; API contract §12).
  - **WP-13 Anthropic adapter and live spike** (mj-ai-engineer): `@anthropic-ai/sdk`; spike runbook steps 1 and 3–14 and measurement table M1–M20; the Opus 5.6 arm 13b (F-18); step 8 (f), the chat-history check (Q20); **at most US$25** (Decided, F-37(2)); the key is read from the environment only.
  - *T-018* (Sprint 4 item 4; mj-partnerships-lead) starts here if replies to the January emails arrive by mid-January, otherwise in Sprint 6.
- **Depends on:** Sprint 4 closed and the move done (F-35, F-34); FA-10 done in the first week (Decided, F-37(2)). No AWS account is needed.
- **Changes from the Sprint 4 report (C-50):** contracts are v1.5.4 and the API v1.2.3; WP-16 is complete (P1–P17), not only part 1. WP-14's Postgres `PlanStore` must pass the whole API test suite (about 1,800 tests), store each version's working set (DM-24), add a last-event column on `plan_runs` (C-43), and use a loader that refuses a bracket in record names (X-5) and a mixed seed/fixture load (K-10). WP-12's type-fix pass covers the larger built-ins codebase. The run-budget gate builds on the cancel checkpoints in `src/server/api/cancel.ts`; what is left is an abort signal into the transport (J-1(b)). Adapt `ops/briefs/T-037.md` as the handover §3 says before using it.
- **Approved 25 Dec 2026 (F-40)**, with this scope and budget; mj-ceo writes `Sprint-5/SPRINT-PLAN.md` from this section in the new setup and shares it; a material change in scope, dates or budget comes back to the founder. **F-21 and F-22 stay for Sprint 5** (Decided, F-40).
- **Founder before it starts:** give the repo URL (FA-18) and confirm the push; complete FA-10 (own Claude API organisation, US$25 limit, key in the environment).
- **Exit criteria:** the common criteria (6.7.1) met for the first time with the toolchain on; migrations up and down on PGlite; the Postgres store passes the same API tests as the in-memory store, including K-3; run-budget and abort tests pass; spike table M1–M20 filled, runbook §5 decisions proposed, spend ≤ US$25. **Closes:** every hard gate in section 8.1. **Then the founder decides** ADR-004 (model) and a production AI spend cap (to be decided).
- **Reviews:** WP-12: CEO reviews `docs/dependencies.md`, then QA; WP-14 and the gate: cross-review by mj-ai-engineer, then QA; WP-13: CEO reviews the results, the founder decides.
- **Earliest dates [E]:** 4–15 Jan 2027. It can start as soon as the move and FA-10 are done.
- **Budget [E]:** AI agents ≈ US$120–200; Claude API ≤ US$25 (Decided, F-37(2)).

**Sprint 6: web foundation, model decision applied, journey-screen designs**
- **Goal:** the web foundation that the planner UI and the website build on; apply the model decision; design the journey screens.
- **Scope:**
  - **WP-15 web foundation** (mj-frontend-engineer; mj-product-designer reviews): Next.js shell; Design System v1 tokens → Tailwind; base components with every state; Storybook; axe clean; keyboard and focus visible; status never by colour alone; English and Bengali message catalogues; self-hosted fonts; mount the WP-16 handlers as Next.js routes (C-34).
  - *T-006 frontend specs* (mj-frontend-engineer): component and page specs for WP-17 and WP-21 (deferred since Sprint 1).
  - **WP-18 quality suite, part 1** (mj-qa-engineer): Playwright, axe and Lighthouse CI wired into `check.sh` and CI.
  - *T-015 journey screens* (mj-product-designer): request journey, full-journey quote, dashboard, care plan, for WP-22 to WP-26. Designed code-first in Storybook on the design system; Figma only for the founder's review (Decided, F-38(4)).
  - *Model follow-up* (mj-ai-engineer): apply the founder's ADR-004 decision; the next compose prompt version names the missing-information allow-list (planner README Q21).
  - *T-018 partner long-list and `hospitals.csv` updates* (mj-partnerships-lead) from the January replies; never invented (F-35).
- **Depends on:** Sprint 5 (WP-12); the founder's ADR-004 decision.
- **Founder before it starts:** approve; decide ADR-004; confirm or change the interim production AI spend cap of ₹20,000 a month from the spike results (Decided interim cap, F-38(8)). Design is code-first (Decided, F-38(4)).
- **Exit criteria:** axe clean on every Storybook state; Lighthouse budgets met on the shell; common criteria; QA PASS.
- **Reviews:** WP-15: designer review, then QA (`05-build-plan.md` WP-15); T-015: QA copy review; T-018: CEO source spot-checks.
- **Earliest dates [E]:** 18–29 Jan 2027.
- **Budget [E]:** ≈ US$100–180.

**Sprint 7: planner UI and internal alpha**
- **Goal:** the planner on the website, end to end on synthetic data: the **internal alpha** (release stage 0), first on the founder's machine.
- **Scope:**
  - **WP-17 planner UI** (mj-frontend-engineer): intake with the C8 notice, staged progress, options, plan view, confidence chips, "Why this?", notices, lock and regenerate, chat, remove and add (PC-10), every state in the T-003 inventory, 360 px; Bengali stays sample-only until the native review.
  - *Save, share and PDF* (AI-11) and *anonymous sessions and claim* (AI-12) (PRD-5 §D; mj-frontend-engineer, mj-tech-lead). [E]
  - **WP-18 completed** (mj-qa-engineer): end-to-end tests on the replay transport, visual regression, mobile emulation.
  - *T-007 G1 acceptance test plan* (mj-qa-engineer).
- **Depends on:** Sprint 6 (WP-15, WP-18 part 1); WP-16 part 2 (Sprint 4); contracts v1.5; the design note.
- **Founder before it starts:** approve. **After it:** look at the internal alpha.
- **Exit criteria:** end-to-end tests on replay pass; every state at 360 px; axe and Lighthouse budgets met; eval hard gates 0; QA PASS; **internal alpha demonstrated** (PRD-4 §23.0 milestone; locally until an AWS preview exists).
- **Reviews:** designer review, then QA with end-to-end tests on replay (`05-build-plan.md` WP-17).
- **Earliest dates [E]:** 1–26 Feb 2027.
- **Budget [E]:** ≈ US$120–200.

**Sprint 8: data admin, accounts and consent, website and CMS, first AWS preview**
- **Goal:** finish build Phase B and get the first deployed preview.
- **Scope:**
  - **WP-19 data admin and stale-data report** (DATA-1…6; mj-tech-lead): sources required; nothing becomes VERIFIED without provenance; import from the Phase-0 templates.
  - **WP-20 accounts, consent C1–C10, staff RBAC and MFA, audit** (AUTH-*, AUD-1; mj-tech-lead): consent text final only after counsel; email goes to a local log until SES exists.
  - **WP-21 website pages and Payload CMS** (WEB-2/3, DISC-1/2; mj-frontend-engineer): landing copy, trust pages, claims register, no hype words.
  - *Step-by-step mode* (STEP-1; a Must in PRD-4 §20.1 but cut-line item 4; mj-frontend-engineer). [E]
  - *AWS preview environment* (mj-tech-lead): AWS Mumbai (Decided, F-37(1)); synthetic data only; deployed from CI (Decided, F-36(3)); the internal alpha moves onto it. [E]
- **Depends on:** Sprints 5–7; **an AWS account, which needs the company (PAN or certificate of incorporation)** (`Sprint-1/engineering/00-founder-setup-checklist.md` B4), so after incorporation (by end Feb, F-37(6)); the domain after FA-2.
- **Founder before it starts:** approve; open the AWS account (FA-20).
- **Exit criteria:** the acceptance criteria in scope (AC-A1–A5, AC-B1–B5, AC-I1–I3, AC-M1–M3); preview deploys from CI hold no real data; common criteria; QA PASS.
- **Reviews:** WP-19, WP-20: cross-review, then QA; WP-21: designer review, then QA.
- **Earliest dates [E]:** 1–19 Mar 2027. If AWS isn't ready, the work packages still finish locally and the preview moves to Sprint 9.
- **Budget [E]:** ≈ US$150–230; AWS budgeted at ₹25,000 a month (financial model row 32, per checklist B4).

**Sprint 9: from a plan to a journey; review queue; eval set v2; operations preparation**
- **Goal:** start build Phase C, build what closed beta needs to review plans, and prepare operations.
- **Scope:**
  - **WP-22 journey request, hospital communication hub, secure reply links** (AI-13, OPS-1, HUB-1…3; mj-tech-lead); *secure document upload* (DOC-1, consent C4) and *document viewer with a reason* (OPS-3). [E]
  - **WP-23, part 1** (mj-ai-engineer): planner review queue (OPS-2); kill switch and release stages live (FLAG-1); **eval set v2** (≥150 scenarios with red-team cases, AI-14) built from v1.4, with the safety and parity cases marked for the April reviewers.
  - *Transactional email through SES* (mj-tech-lead): sender domain with SPF, DKIM and DMARC (checklist B7); real messages only after the founder's go-ahead.
  - **T-009 SOPs** (mj-operations-lead): coordinator, travel desk, care coordinator, incident and emergency playbooks, plan-review procedure (needed before G1).
  - *Ops-staff role descriptions* (mj-operations-lead with mj-finance-analyst): coordinator, travel desk (0.5), care coordinator (0.5), 24×7 line (Decided roles, F-37(5)).
- **Depends on:** Sprint 8; the SES sender domain (FA-21); counsel drafts.
- **Founder before it starts:** approve; SES domain; read the role descriptions.
- **Exit criteria:** AC-J1, AC-J2, AC-B3, AC-B4, AC-I2; kill switch tested on the preview (AC-D11: within 1 minute, no deploy); eval set v2 runs offline with hard gates at 0; SOPs reviewed by the CEO and QA; QA PASS.
- **Reviews:** WP-22: cross-review by mj-ai-engineer, then QA; WP-23: cross-review by mj-tech-lead, then QA; SOPs and role descriptions: CEO, then QA.
- **Earliest dates [E]:** 22 Mar – 9 Apr 2027.
- **Budget [E]:** ≈ US$150–230.

**Sprint 10: quotes, payments, travel desk, dashboard; reviewer pack**
- **Goal:** the money and travel side of a journey, and a review pack for the April reviewers.
- **Scope:**
  - **WP-24 quotes, payments, invoices** (QUO-1, PAY-1, INV-1, PAY-2; mj-tech-lead): Razorpay in test mode (Decided gateway, F-37(7)); fee and pass-through lines separated; hospital lines never invoiced (AC-L2); no margin figure until the margin policy is set (C-12).
  - **WP-25 travel desk, booking records, dashboard, emergency panel and arrival card** (TRV-*, BOOK-1, DASH-*, SAFE-1; mj-frontend-engineer and mj-tech-lead).
  - *Reviewer pack* (mj-ai-engineer, mj-content-writer): lexicons, refusal templates, notices, eval safety and parity cases, the Bengali glossary and catalogue entries (spike runbook step 10, M17), the planning buffers (F-19).
  - *Production environment design* (mj-tech-lead): AWS Mumbai production, a Claude production workspace, feature flags, error monitoring. Nothing goes to production without the founder's go-ahead (F-36(3)). [E]
- **Depends on:** Sprint 9; the Razorpay application (after incorporation, F-37(7); KYC takes weeks [E], checklist B10); reviewers engaged in April (Decided, F-37(8)).
- **Founder before it starts:** approve; Razorpay application (FA-22); engage the reviewers (FA-8); margin policy before any real quote (still open).
- **Exit criteria:** AC-L1–L3, AC-K1, AC-K2, AC-F1–F4, AC-E1–E3, AC-G2 (emergency panel in ≤2 taps); reviewer pack delivered; QA PASS.
- **Reviews:** WP-24: cross-review by mj-ai-engineer, then QA; WP-25: cross-review by the other engineer, designer review, then QA; reviewer pack: CEO.
- **Earliest dates [E]:** 12–30 Apr 2027.
- **Budget [E]:** ≈ US$150–230.

**Sprint 11: reviewer fix pass; care plan, notifications, DPDP tooling**
- **Goal:** fix what the reviewers found so the G1 safety gate can pass; finish the care and data-protection features.
- **Scope:**
  - **Reviewer fix pass** (mj-ai-engineer, mj-content-writer): broaden the lexicon (QA's 13 known misses and their families; the B-6, N-1 and A-6 gaps in planner README §12); apply clinical findings to refusal templates and notices; reviewed Bengali entries (Bengali leaves sample status); planning buffers confirmed or changed (F-19); `planner_config` values set (Q9); always-shown assumption codes confirmed (Q19); a new contracts version and eval set v2 adopted in `app/`.
  - **WP-26 care plan, notifications (English and Bengali email through SES), DPDP tooling** (withdrawal, erasure, export, breach runbook) (CARE-*, NOTIF-1, DPDP-1; mj-tech-lead), with counsel's B2 wording; the J-10 erasure rule finalised after counsel (DM-17).
  - *Beta metrics dashboard* (AI-16) and *funnel analytics* (ANA-1), brought forward from WP-27 so that G1 produces the metrics G3 needs. [E]
- **Depends on:** the reviewers' findings (April, F-37(8)); counsel Part B answers by end April, including B2 and B6; Sprints 9–10.
- **Founder before it starts:** approve; pass on counsel's answers.
- **Exit criteria:** eval set v2 hard gates pass **including the reviewed safety cases**; Bengali/English parity 100%; AC-G1–G5; DPDP features tested; QA re-check PASS. **Closes** these G1 items: clinical safety and Bengali reviews, broader lexicon, planning buffers checked.
- **Reviews:** fix pass: QA re-check; WP-26: cross-review, then QA.
- **Earliest dates [E]:** 3–28 May 2027. DPDP Phase III applies from about 13 May.
- **Budget [E]:** ≈ US$150–230.

**Sprint 12: G1 readiness**
- **Goal:** make every G1 condition true by the end of June.
- **Scope:**
  - *Production environment* on AWS Mumbai (mj-tech-lead), deployed only with the founder's explicit go-ahead (F-36(3)): a real database, the Claude production workspace, feature flags, monitoring.
  - *Go-live conditions* (section 8.2): the enquiry route staffed (the founder answers within 2 business days, F-15, until staff start); a server-side key for the anonymous daily limit (J-4; the CEO decides the design, API §12); kill switch tested in production.
  - *Legal pages for beta* (mj-legal-compliance-analyst drafts; counsel finalises): privacy notice and C8 live after counsel review; beta T&Cs.
  - **WP-27, part 1** (mj-tech-lead): security baseline, staff MFA, restore drill.
  - *Training material* for the ops staff, from the SOPs (mj-operations-lead).
  - *G1 acceptance run* of the T-007 plan and a G1 readiness report (mj-qa-engineer).
  - *Verified-data check* (mj-partnerships-lead): ≥1 verified hospital per hub; no stale records.
- **Depends on:** Sprint 11; counsel's B6 answer and review of the privacy notice and C8 (F-13); ≥1 verified hospital per hub (MoUs from March); ops staff hired to start in July (F-37(5)).
- **Founder before it starts:** approve; production go-ahead (FA-24); FA-13; FA-14 (review and test the code); Claude production workspace and zero-data-retention decision (FA-25; to be decided); beta invitees (to be decided); book the pen test and accessibility audit about 6 weeks ahead (FA-26).
- **Exit criteria:** every item in section 8.3 checked with evidence; every go-live condition met; QA's G1 readiness report PASS; the founder's G1 go.
- **Reviews:** production set-up: cross-review, then QA; G1 readiness: QA, then CEO, then founder.
- **Earliest dates [E]:** 1–30 Jun 2027.
- **Budget [E]:** ≈ US$100–180.

**Sprint 13: closed beta (G1), ops staff start**
- **Goal:** run the closed beta safely and prepare the first real journey.
- **Scope:**
  - **G1 starts in July 2027** (Decided, F-37(3)), on the founder's go.
  - **Ops staff start in July with the 24×7 line** (Decided, F-37(5)); onboarding from the SOPs; every plan reviewed by a person.
  - *Beta monitoring and fixes* (all roles): planner quality metrics (PRD-4 §25), coordinator edit rate, incidents, cost per plan; one fix pass per batch of findings.
  - *G2 preparation:* journey T&Cs with the responsibility table, and the refund policy (counsel A2); partner-agent agreement; hospital MoU; emergency SOP rehearsal; 24×7 rota; consent forms in use; Razorpay live; prices for the first paid journeys (to be decided).
- **Depends on:** Sprint 12; the founder's G1 go; staff in post.
- **Founder before it starts:** G1 go; bind insurance before first travel (FA-27); sign the G2 agreements (FA-29).
- **Exit criteria:** G1 running with 100% plan review; at least 2 weeks of beta metrics recorded; no unresolved Sev-1 or Sev-2 incident; the G2 checklist complete or dated.
- **Reviews:** beta fixes: cross-review, then QA, then CEO merge, as usual.
- **Dates:** July 2027 (month decided, F-37(3)).
- **Budget [E]:** AI agents ≈ US$80–150; planner runtime API within the model's ₹20,000 a month line; ops staff ≈ ₹97,500 a month from July (Guardrails §2).

**Sprint 14: first real journey (G2) and hardening**
- **Goal:** the first real journey, and hardening for launch.
- **Scope:**
  - **G2, first real patient travel,** when section 8.4 passes (the founder decides); the travel desk tickets manually through the partner agent.
  - **WP-27, part 2** (mj-qa-engineer, mj-tech-lead): fix the external pen-test findings (SEC-1); fix the accessibility-audit findings (QA-1); Core Web Vitals and Lighthouse tuning (PERF-1).
  - *Content and human-translation integration* (CONT-1) and *T-011 country guides* (a Should item; cut-line item 5) (mj-content-writer).
  - **Only if ahead:** the Should items WhatsApp API (NOTIF-2), coordinator copilot (AI-15), fare-search API (FLT-1). They are cut first if behind.
- **Depends on:** G1 running; the G2 checklist; the pen test and audit done by firms the founder booked (checklist B11).
- **Founder before it starts:** G2 go; pen-test and audit firms engaged.
- **Exit criteria:** pen-test findings fixed; accessibility-audit findings fixed; Core Web Vitals and Lighthouse targets met; the first journey under way when a patient is ready [E]; QA PASS.
- **Reviews:** fixes: cross-review, then QA.
- **Earliest dates [E]:** August 2027.
- **Budget [E]:** AI agents ≈ US$120–200; pen test ≈ ₹2.5 L and accessibility audit ≈ ₹0.75 L, one-off (checklist B11).

**Sprint 15: public launch (G3)**
- **Goal:** pass G3 and launch publicly.
- **Scope:** the G3 checklist run (LAUNCH-1; mj-qa-engineer with every owner), covering every item in section 8.5: legal (counsel Part B, grievance officer, trademark filed, NABH MVTF application), partners (≥2 verified hospitals per hub and the partner set), AI (hard gates on the latest eval set; 2 weeks of beta metrics within target), website (§14.0 bar), security, operations, data (retention schedule, deletion end to end, DPDP features), finance (gateway, invoices, tax advice) and metrics dashboards. Then release stage 2 (public) through a production deploy with the founder's go-ahead.
- **Depends on:** Sprint 14; every G3 item.
- **Founder before it starts:** approve. **At its end:** the public-launch decision and the production go-ahead.
- **Exit criteria:** every G3 item ✅; public launch.
- **Reviews:** QA's G3 report, then CEO, then founder.
- **Dates:** late Aug – Sep 2027 (G3 about Sep 2027, Decided, F-07, F-37(4)).
- **Budget [E]:** ≈ US$80–150.

**Sprint 16: hypercare**
- **Goal:** keep the launched service safe and stable, and learn from it.
- **Scope:** daily triage; incident response by the severity matrix (PRD-2 I.1); monitoring of errors, uptime, planner quality, cost per plan (target ≤ ₹25) and P95 time; kill switch on standby; weekly plan-sample review by the ops lead and monthly safety review with the clinical advisor (PRD-2 §11.12); a post-launch and KPI review (PRD-4 §25); a Phase 2 proposal (PRD-4 §23.4). If ADR-004 still uses Opus 5.5, plan the move before its retirement (not sooner than 22 Sep 2027).
- **Depends on:** the launch.
- **Founder:** approve; decide Phase 2 scope.
- **Exit criteria:** no open Sev-1 or Sev-2; launch metrics reviewed; Phase 2 proposal sent.
- **Earliest dates [E]:** Sep – Oct 2027, 2–4 weeks after launch.
- **Budget [E]:** ≈ US$60–120.

**Total for Sprints 5–16 [E]:** AI agents ≈ US$1,380–2,300 (the sum of the bands above), plus the spike's ≤ US$25 and the planner's runtime API. For comparison, the financial model's central "AI agent usage" line is ₹33,150 a month (Guardrails §3).

#### 6.7.4 Packages this roadmap names (F-36(1))

Under F-36(1), a package named here may be installed once it passes the policy checks (exact version, permissive licence, no install scripts unless listed and reviewed, maintained, `npm audit` with no high or critical findings) and has its entry in `app/docs/dependencies.md`. The names come only from the F-27 list and `05-build-plan.md` §2:
- **Sprint 5:** the F-27 batch 1 (section 12.2), except `license-checker-rseidelsohn`, which the built-in licence report replaces; `@anthropic-ai/sdk`.
- **Sprints 6–8:** `next`, `react`, `react-dom`, `tailwindcss`, `@radix-ui/react-*` (only the primitives used), `next-intl`, `lucide-react`, `@fontsource/inter`, `@fontsource/noto-sans-bengali`, `storybook` and its Next.js framework package, `eslint-plugin-jsx-a11y`, `@playwright/test`, `@axe-core/playwright` / `axe-core` (MPL-2.0, noted), `@lhci/cli`, `payload` and its Postgres adapter.
- **Later, only when needed:** `bullmq` + `ioredis` (when plan generation moves to jobs), `secretlint` (at CI time), `@sentry/nextjs` (after a Sentry account).
- **Watch:** `sharp` (LGPL-3.0 libvips) if Next.js pulls it in: record it for the founder or configure images so it isn't used (`05-build-plan.md` §2).
- **Not named in the files: chosen by mj-tech-lead within F-36(1)** (Decided, F-38(5)): a Razorpay client library, AWS client or infrastructure-as-code tooling, a feature-flag or analytics tool, an auth library, a bot check and error monitoring. Each is recorded as a short ADR the founder can veto. Personal data stays in India where the service offers it, otherwise the EU with counsel's agreement. Any other package outside the roadmap still needs founder approval.

#### 6.7.5 Founder and business track, month by month (Jan – Oct 2027)

| Month | Founder and business track | Sprints [E] | Gates and fixed dates |
|---|---|---|---|
| **Jan** | FA-2 trademark search by Mon 4 Jan; then domain and business email (Counsel Brief §8 step 3), needed by 11 Jan for the agent emails (F-30) (FA-19); FA-10 in the first week of the new setup (Decided, F-37(2)); FA-6 hospital emails Tue 5 – Thu 7 Jan; FA-3 counsel engaged in the week of 11 Jan; incorporation started once counsel is engaged (Decided, F-37(6)); hospital batch 2 (Tue 12, Thu 14 Jan); FA-17 agent emails 12–21 Jan; replies from mid-January (T-018); travel on Tue 26 Jan; Kolkata visit from Wed 27 Jan | 5, 6 | Republic Day 26 Jan (slow replies) |
| **Feb** | Kolkata visit to Sat 6 Feb; Mumbai visit Tue 9 – Fri 19 Feb; counsel Part A answers; **review of the July G1 target after the visits** (Decided, F-37(3)); **incorporation done by end Feb** (Decided, F-37(6)); trademark clearance opinion (A7), then filing [E] | 7 | — |
| **Mar** | AWS account in Mumbai (FA-20) and SES sender domain (FA-21), after incorporation [E]; **Razorpay application** after incorporation (Decided, F-37(7); FA-22); first MoUs (≥1 hospital per hub with verified data); agent agreement; T&Cs, refund policy, insurance quotes | 8, 9 | ≥1 verified hospital per hub (needed for G1) [E] |
| **Apr** | **Clinical and Bengali reviewers engaged** (Decided, F-37(8)); verified network building (≥2 hospitals per hub, a care partner per hub, backups); **counsel Part B by end April**; ops-staff role descriptions ready (Sprint 9) and posted [E] | 9, 10 | Counsel Part B, including B6 |
| **May** | ≥2 verified hospitals per hub (Apr–May); ops-staff hiring [E]; Razorpay KYC completes [E] | 11 | **DPDP Phase III, about 13 May** |
| **Jun** | Ops staff hired [E]; production go-ahead (FA-24); FA-13; FA-14; Claude production workspace and retention decision (FA-25); book the pen test and accessibility audit about 6 weeks ahead (FA-26); insurance quotes final | 12 | G1 readiness review |
| **Jul** | **Ops staff start, with the 24×7 line** (Decided, F-37(5)); **closed beta (G1)** (Decided, F-37(3)); insurance bound before first travel (FA-27); partner-agent agreement and hospital MoU signed for G2 (FA-29) | 13 | **G1, July 2027** |
| **Aug** | Pen test and accessibility audit run; **first real journey (G2)** once its checklist passes [E]; NABH MVTF application and grievance officer in place for G3 [E] (FA-28) | 14 | **G2 [E]** |
| **Sep** | Public-launch decision; launch | 15, then 16 | **G3 about Sep 2027** (Decided, F-07, F-37(4)); Opus 5.5 retires not sooner than 22 Sep 2027 |
| **Oct** | Hypercare; post-launch review; Phase 2 proposal | 16 | — |

#### 6.7.6 Critical path to G1 (July 2027)

Four chains set the G1 date. The build chain has slack.
1. **Hospitals:** FA-2 (by 4 Jan) → hospital outreach (5–7 Jan) → hub visits (27 Jan – 19 Feb) → MoUs and ≥1 verified hospital per hub (Mar) → data entered and checked (by Jun).
2. **Legal and company:** counsel engaged (week of 11 Jan) → incorporation (by end Feb) → AWS and SES (Mar) → production environment (Jun); counsel Part B with B6 and the review of the privacy notice and C8 (by end Apr) → legal pages live (Jun).
3. **Safety:** reviewer pack (Sprint 10, Apr) → reviewers (Apr) → fix pass and eval set v2 hard gates with reviewed cases (Sprint 11, May) → G1 acceptance run (Sprint 12, Jun).
4. **People:** role descriptions (Sprint 9) → hiring (May–Jun) → start (Jul). Until staff start, the founder reviews every plan (PRD-4 §29).
5. **Build (slack):** Sprints 5 → 10 can all finish before May at the earliest dates.

#### 6.7.7 Contingencies: what moves if something slips

| If this slips | What moves | What does not move |
|---|---|---|
| Trademark search fails (R20) | A new name; then outreach, visits, MoUs and the business email move; G1 and G3 move with the hospital data | The build (Sprints 5–10) |
| **Verified hospitals** (≥1 per hub by March; ≥2 by May) | G1 needs ≥1 per hub, so G1 moves. G3 needs ≥2 per hub, so launch moves or opens one hub first (`PRD-1` §4.5; R22: "slip public launch, not development"). **G1 may open with the ready hub; the other joins once it has a verified hospital** (Decided, F-38(2)) | Build sprints; the DPDP date |
| **Counsel** (Part A in Feb; Part B with B6 by end April) | B6 and the review of the privacy notice and C8 gate G1 (F-13); Part A gates G2; Part B gates G3. Incorporation starts once counsel is engaged (F-37(6)), so a late engagement also delays AWS, SES and Razorpay | The code; drafts stay drafts |
| **Incorporation** (by end Feb) | AWS account (checklist B4), so previews and production; SES; Razorpay (F-37(7)); contracts with the pen-test and audit firms (B11); G2 ("company incorporated"). Sprint 8's preview moves; the build continues locally and in CI | Sprints 5–7; local and CI work |
| **Reviewers** (April) | The fix pass (Sprint 11) and G1 move one for one; the review is a hard gate (F-24, F-37(8)) | Phase C build on synthetic data |
| **Ops hiring** (start July) | G1 can still start with the founder reviewing every plan, at low volume (PRD-4 §29); G2 can't start without the 24×7 rota and operations staff (PRD-4 §23.0), so G2 and then G3 move | G1 at small scale; the build |
| **Razorpay** KYC or the PA-CB position | Real payments, so paid journeys (G2) move; quotes are built and tested in test mode | G1 (PRD-4 §29 sets no payment condition for G1) |
| **Spike results** poor (cost, latency or quality) | A model or prompt change (founder decides ADR-004; R25 controls); live evals re-run | The UI and API, which run on the replay transport |
| **Pen test or audit** booked late | G3 moves (both are G3 items) | G1, G2 |

### 6.8 Build phases and milestones after Sprint 4

**Build phases** (`PRD-4` §23.0; `05-build-plan.md` §4):

| Phase | Work packages | Needs from the founder | Status |
|---|---|---|---|
| A: deterministic core, no packages | WP-01 to WP-11 | — | **Done** (Sprint 2) |
| B: toolchain, spike, web, planner API and UI | WP-12 to WP-21 | In the new setup, roadmap packages are pre-approved within policy (F-36(1)); FA-10 in the first week and the spike up to US$25 (F-37(2)); an AWS account for previews (after incorporation) | WP-16 part 1 done, part 2 in Sprint 4; the rest planned for Sprints 5–8 [E] |
| C: journeys, quotes, payments, travel, care, hardening | WP-22 to WP-27 | SES on AWS Mumbai (F-37(1)); Razorpay after incorporation (F-37(6), (7)); reviewers in April (F-37(8)); external pen test and accessibility audit | Planned for Sprints 9–15 [E] |

**Milestones** (`PRD-4` §23.0):

| Milestone | Gated by | Target | Status |
|---|---|---|---|
| Offline planner proven (spike step 2, no API spend) | Phase A | Early Jan 2027 | **Done 24 Dec 2026** (Sprint 2: E01 matches exactly) |
| Live planner spike (WP-13) | FA-10; run budget and abort gate (C-39) | Sprint 5, Jan 2027 [E] (Sprint 5 decided, F-37(2)) | Planned |
| Internal alpha (planner on the website, synthetic data) | Phase B WP-15 to WP-17 | Feb 2027 locally (Sprint 7); on an AWS preview from Mar 2027 (Sprint 8) [E] | Planned |
| DPDP Phase III | Law | About 13 May 2027 | — |
| Closed beta (G1) | Section 8.3 | **July 2027** (F-37(3)) | Decided target |
| First real journey (G2) | Section 8.4 | After G1; earliest Aug 2027 [E] | Planned |
| Public launch (G3) | Section 8.5 | About Sep 2027 (F-07, F-37(4)) | Decided target |

**Original human-team plan (for reference only).** PRD-4 §23.1–23.3 and PRD-5 §D describe sprints S0–S10 from 4 Jan 2027, a June 2027 launch and a 60-points-a-sprint team. They are superseded by F-07, F-11 and F-12. The stories, points and the "never cut" list in PRD-5 §D still define MVP scope; the cut line, in order, is: WhatsApp API, coordinator copilot, fare-search API, step-by-step mode, country guides. **Never cut:** planner hard gates, consent, security, accessibility, the §14.0 quality bar.

---

## 7. Work-package map (WP-01 to WP-27)

From `Sprint-1/engineering/05-build-plan.md` §4, with status from STATUS, DECISIONS and the sprint reports, and the planned sprint from section 6.7 [E]. "Packages" means npm packages; in the founder's own setup the packages named in section 6.7.4 are pre-approved within policy (F-36(1)). "Founder / accounts" lists what the founder must provide.

| WP | What it is | Owner | Sprint | Status | Builds on | Packages? | Founder / accounts |
|---|---|---|---|---|---|---|---|
| 01 | Repository bootstrap: git, hooks, gate, ignore files, settings template | mj-tech-lead | 2 (T-021) | **Done** (F-21, F-22) | — | No | Founder ran `git init` (F-22) |
| 02 | Contracts copy + manifest, TypeScript types, closed-list schema checker, money, dates, IDs | mj-tech-lead | 2 (T-021) | **Done** | WP-01; contracts | No | — |
| 03 | Rules engine D1–D20 | mj-tech-lead | 2 (T-022) | **Done** (now 90/90 vectors) | WP-02 | No | — |
| 04 | Cost engine + confidence labeller (E01 exact) | mj-tech-lead | 2 (T-022) | **Done** | WP-02 | No | — |
| 05 | Skeleton builder + option generator | mj-ai-engineer | 2 (T-025) | **Done** (Q13, Q17 added in Sprint 4) | WP-03, WP-04 | No | — |
| 06 | Safety screen, redaction, projections P0–P3 | mj-ai-engineer | 2 (T-023) | **Done**; lexicon UNREVIEWED until Sprint 11 | WP-02 | No | Reviewers in April (F-37(8)) |
| 07 | Validator V0–V16 + retry list | mj-ai-engineer | 2 (T-023) | **Done** (K-1 added in Sprint 4) | WP-02 | No | — |
| 08 | Renderer + offline pipeline (spike step 2) | mj-tech-lead | 2 (T-026) | **Done** | WP-05, 06, 07 | No | — |
| 09 | Eval harness on frozen fixtures | mj-ai-engineer | 2 (T-027) | **Done** | WP-08; eval set | No | Live evals after FA-10 |
| 10 | LLM interface + record/replay transport (no SDK, no network) | mj-ai-engineer (built in T-026, C-29) | 2 | **Done** | — | No | — |
| 11 | SQL migrations + synthetic seed (written, not run) | mj-tech-lead | 2 (T-024) | **Done as written**; runs in WP-14 | WP-02 | No | — |
| 12 | Toolchain on: `tsc` strict, ESLint, Prettier, ajv vs checker, built-in licence report, `npm audit` and `npm audit signatures` | mj-tech-lead | Planned 3 (T-037, on hold, C-37) → **Sprint 5** [E] | Planned | Phase A | Yes (F-27 batch 1, F-36(1)) | — |
| 13 | Anthropic adapter + live spike (≤ US$25) | mj-ai-engineer | **Sprint 5** (Decided, F-37(2)) | Planned | WP-10, WP-12, run-budget gate (C-39) | Yes (`@anthropic-ai/sdk`, named in 6.7.4) | **FA-10** in the first week (F-37(2)); spend ≤ US$25 decided |
| 14 | Database runtime (`pg` + PGlite), migrations up/down, constraint tests, `version_reviews`; **Postgres `PlanStore`** | mj-tech-lead | Planned 3 (T-037, on hold) → **Sprint 5** [E] | Planned | WP-11, WP-12 | Yes (F-27 batch 1) | — |
| 15 | Web foundation: Next.js shell, tokens → Tailwind, base components, Storybook, axe, en/bn catalogues, fonts | mj-frontend-engineer | Moved 3 → 4 (F-29) → **Sprint 6** [E] | Planned | Design System v1; WP-12 | Yes (website batch, 6.7.4) | — |
| 16 | Planner API + streaming, kill switch, AI traces | mj-tech-lead | 3 (part 1), 4 (part 2); Postgres store in Sprint 5 [E] | **Done on built-ins** (P1–P17; part 1 at 8a85af3, part 2 merged at ee2d808, C-50); the Postgres store comes with WP-14 | WP-08; API contract; contracts v1.5 | No (built-ins); the Postgres store uses WP-14 | — |
| 17 | Planner UI (intake + C8, progress, options, plan view, chips, "Why this?", notices, lock, regenerate, chat, remove/add; 360 px) | mj-frontend-engineer | **Sprint 7** [E] | Planned | WP-15, WP-16, design note | Yes | Bengali sample-only until reviewed (Sprint 11) |
| 18 | Quality suite: Playwright e2e, visual regression, axe, Lighthouse, mobile emulation | mj-qa-engineer | **Sprints 6–7** [E] | Planned | WP-15 | Yes | — |
| 19 | Data admin + stale-data report (sources required) | mj-tech-lead | **Sprint 8** [E] | Planned | WP-14, WP-15 | Yes | The founder enters and verifies real hospital data in production from April 2027; agents never handle real data (Decided, F-38(3)) |
| 20 | Accounts, consent C1–C10, staff RBAC and MFA, audit | mj-tech-lead | **Sprint 8** [E] | Planned | WP-14; counsel drafts | Yes | Consent text final only after counsel; real email needs SES |
| 21 | Website pages + CMS (Payload) | mj-frontend-engineer | **Sprint 8** [E] | Planned | WP-15; landing copy | Yes | — |
| 22 | Journey request, hospital hub, secure reply links | mj-tech-lead | **Sprint 9** [E] | Planned | Phase B | Yes | SES sender domain (F-37(1); FA-21) |
| 23 | Review queue, eval set v2, closed-beta mechanics | mj-ai-engineer | **Sprint 9** (part 1), **11** (reviewed eval set v2), **12** (beta mechanics) [E] | Planned | Phase B; eval set | Yes | Reviewers in April (F-37(8)) |
| 24 | Quotes, payments, invoices | mj-tech-lead | **Sprint 10** (test mode); live in **Sprint 13** [E] | Planned | Phase B | Yes; payment client library chosen by mj-tech-lead (F-38(5)) | Razorpay after incorporation (F-37(6), (7)); margin policy (open) |
| 25 | Travel desk, bookings, dashboard, safety panel | mj-frontend-engineer + mj-tech-lead | **Sprint 10** [E] | Planned | Phase B | Yes | Real use needs the G2 items |
| 26 | Care plan, notifications, DPDP tooling | mj-tech-lead | **Sprint 11** [E] | Planned | Phase B | Yes | SES; counsel B2 |
| 27 | Hardening: security, accessibility, performance, analytics, launch checklist | mj-qa-engineer + mj-tech-lead | **Sprints 11** (AI-16, ANA-1), **12** (part 1), **14** (part 2), **15** (LAUNCH-1) [E] | Planned | All | Yes | AWS production (founder go-ahead, F-36(3)); external pen test and accessibility audit booked by the founder (FA-26) |

**Proposed tasks outside the work packages [E]** (PRD-5 §D stories that no work package names, and the STATUS backlog): AWS preview environment (Sprint 8) and production environment (Sprint 12), from story SET-2; save, share and PDF (AI-11) and anonymous sessions and claim (AI-12) in Sprint 7; step-by-step mode (STEP-1) in Sprint 8; secure document upload (DOC-1) and document viewer (OPS-3) in Sprint 9; Bengali output and parity (AI-10) through Sprints 7 and 11; beta metrics dashboard (AI-16) and funnel analytics (ANA-1) in Sprint 11; content and translation (CONT-1) in Sprint 14; Should items NOTIF-2, AI-15, FLT-1 only if ahead (Sprint 14). Backlog: T-006 (Sprint 6), T-007 (plan in Sprint 7, run in Sprint 12), T-009 (Sprint 9), T-011 (Sprint 14), T-015 (Sprint 6), T-018 (Sprint 5 or 6).

---

## 8. Gates and launch conditions

The gates control **exposure to real patients**, not development (`PRD-4` header; §29).

### 8.1 Hard gates before the first live model call (WP-13; Sprint 5, F-37(2))

| Gate | Status | Source |
|---|---|---|
| Run budget (`planner.run.budget_s`, ending in a coordinator fallback) and an abort signal through the transport, so a hung call frees its slot | Not built; planned first in Sprint 5 | C-39; API §12 |
| K-1: the validator refuses bare brackets and braces in model text | **Done** (T-041, C-42) | C-40 |
| FA-10: Claude API organisation in the founder's own account, terms checked, US$25 spend limit, key outside the repo | Open; **first week of the new setup** (F-37(2)) | STATUS; F-37 |
| Founder approval of the spike and its ≤ US$25 API spend | **Given** for Sprint 5 (F-37(2)) | F-37 |
| `@anthropic-ai/sdk` approved as a package | **Covered** in the new setup: named in the roadmap, so pre-approved within policy (F-36(1)) | F-36; section 6.7.4 |

### 8.2 Go-live conditions before the planner is publicly reachable (planned for Sprint 12, Jun 2027 [E])

| Condition | Source |
|---|---|
| The enquiry route exists and is staffed. Until then, plans whose notices promise contact stay internal tests | API §12 (T05-m7); C-33 |
| A server-side key for the anonymous daily plan limit (a client that drops the cookie can bypass it today) | C-39 (J-4) |
| A real database (today storage is in memory) | Sprint 3 report |
| Every G1 gate below | Sprint 3 report |
| For the public stage: hard gates on the latest eval set; 2 weeks of beta metrics within target; ≥2 verified hospitals per hub; legal pages live | `PRD-2` §11.11 stage 2 |

### 8.3 G1: closed beta (**targeted for July 2027**, reviewed after the February visits, F-37(3); readiness in Sprint 12)

All must be true (`PRD-4` §29 and §23.0, plus the decisions named):

- Planner hard gates pass on the eval set (PRD-4 names "eval set v2").
- ≥1 verified hospital per hub.
- Kill switch tested.
- Review queue staffed: **a person reviews every plan** (the founder until someone else is staffed; ops staff start in July 2027, F-37(5)).
- Privacy notice and C8 planner notice live, after counsel review.
- Beta T&Cs.
- **Counsel's answer on B6** (cross-border transfer of planner data to the AI) (F-13).
- **Clinical safety review and native Bengali review** (FA-8; reviewers engaged in April 2027, F-37(8); fix pass in Sprint 11) (F-24).
- Real personal data in G1 falls after DPDP Phase III (about 13 May 2027), so the platform must meet DPDP by then; PRD-3 §19.1 says to build to DPDP from day one (WP-26 in Sprint 11) [E].
- Broader safety lexicon (QA's 13 known paraphrase misses and their families) and 100% coordinator review in beta (C-18).
- Clinical review checks the planning buffers (F-19); `planner_config` values marked [E] set before G1 (planner README Q9).
- India's emergency number verified (FA-13; planner README Q18).
- SOPs written for whoever answers (T-009, "before G1", STATUS backlog).
- **Founder review and testing of the code** (FA-14).

### 8.4 G2: first real patient travel (after G1; earliest Aug 2027 [E], Sprint 14)

`PRD-4` §29: counsel Part A answered (A1, A2, A3, A8, A9 at minimum); company incorporated (FA-5, by end Feb 2027, F-37(6)); journey T&Cs with the responsibility table; refund policy; insurance bound (FA-27); partner-agent agreement; hospital MoU (FA-29); emergency SOP rehearsed; 24×7 rota; consent forms in use. Plus (`PRD-4` §23.0): a staffed 24×7 line and operations staff, now decided from July 2027 (F-37(5)). For paid journeys: Razorpay live (F-37(7); FA-22), the margin policy and final prices (section 10).

### 8.5 G3: public launch (target about Sep 2027, F-07, F-37(4); Sprint 15)

`PRD-4` §29:
- **Legal:** counsel Part B received; grievance officer with 48-hour and 1-month SLAs; trademark filed; NABH MVTF application submitted.
- **Partners:** ≥2 verified hospitals per hub (MHA-portal registered, protocols supplied); ≥2 stays, 2 cab operators, ≥2 interpreters and ≥1 care provider per hub; a travel agent; backups documented.
- **AI:** hard gates pass on the latest eval set; 2 weeks of beta metrics within target.
- **Website:** PRD-3 §14.0 bar met (Core Web Vitals, Lighthouse, WCAG 2.2 AA audit, copy and translation review, claims register).
- **Security:** pen test fixed; staff MFA; audit logs; restore tested; DPAs signed.
- **Ops:** SOPs, templates, QA checklist.
- **Data:** retention schedule live; deletion tested end to end; DPDP Phase III features live.
- **Finance:** gateway, invoices and tax advice in place.
- **Metrics:** dashboards for North Star, funnel, SLA and safety.

### 8.6 Human-only gates (`05-build-plan.md` §7)

Founder review and testing (G1) · counsel sign-off on privacy notice, C8, consent forms, beta and journey T&Cs (G1, G2) · clinical safety review (G1) · native Bengali review (Bengali leaving sample status) · someone answering the 24×7 line and coordinator review of every beta plan (G1, G2) · verified hospital data (G1: ≥1 per hub; G3: ≥2) · external pen test and accessibility audit (G3).

### 8.7 Hub and market gates (`PLAN-v2` §4.4)

- **A hub launches** with ≥2 MHA-portal-registered hospitals committed in writing to estimates within 48 hours, a licensed home-care or physio partner, 2 stays, 2 cab operators and interpreters.
- **A market gets active marketing** with a visa playbook, a compliant payment route, a home-country legal check, a coordinator who speaks the language, and ≥3 completed journeys from open intake.

---

## 9. Founder actions (FA-n)

Only the founder can do these. FA-1 to FA-17 are from `ops/STATUS.md`. **FA-18 to FA-29 are numbered in this file for the roadmap; add them to STATUS when it is next updated.**

| # | Action | Date or trigger | Status |
|---|---|---|---|
| FA-1 | Check employer position (outside activity, IP, use of employer tools) | — | **Decided 24 Dec (F-33):** only the Claude account, nothing else from the BCG environment. It governs work until the move |
| FA-2 | Trademark quick search for "MedJourney" (Vaidam owns a company called "MediJourney") | **By Mon 4 Jan 2027**; batch-1 sends wait for it | Open |
| FA-3 | Send Counsel Brief v2.1 and the T-010 drafts to 2–3 firms; engage one; add the extra questions in section 6.1 | Engage in the week of 11 Jan 2027; Part A answers in Feb; Part B, with B6, by end April | Open |
| FA-4 | Post tech roles; send take-home kits | — | **Paused (F-11).** Ops roles are decided separately (FA-23) |
| FA-5 | Incorporation | Start once counsel is engaged; **done by end Feb 2027** | Open; **date decided (F-37(6))** |
| FA-6 | Send batch-1 hospital emails yourself (do the README pre-send steps) | Tue 5 – Thu 7 Jan 2027, only once FA-2 is clear (F-09) | Open |
| FA-7 | Replace the example capital (₹1.5 Cr) in `Finance/MedJourney-Financial-Model.xlsx` (Assumptions!B8); decide the ~₹8.9 L optional plan-3 costs (F-16); set the model to the "ops from Jul 2027" version (F-37(5)) | — | Open |
| FA-8 | Engage a clinical advisor (reviewer) and a native Bengali reviewer | **April 2027**; their review stays a hard gate before G1 | **Date decided (F-37(8); sets F-24's date)** |
| FA-9 | Allow `registry.npmjs.org` in `/sandbox` | — | Done 24 Dec (F-26); BCG sandbox only |
| FA-10 | Claude API organisation **in the founder's own account** (terms checked, US$25 Console limit), API key set outside the repo (checklist A4) | **First week of the new setup**, before Sprint 5's WP-13 | Open; **date decided (F-37(2))** |
| FA-11 | Look over the canvas boards (render check): boards 05 (all), 02-E, 06 (notice 5 and the call button), 09-P3, headlines on 03 and 08 | Before losing canvas access | Open |
| FA-12 | Create `app/.git`, choose how hooks run, name the settings template | — | Done 24 Dec (F-21, F-22) |
| FA-13 | Verify India's emergency number (112) for the "already in India" sentence | Before G1 (planner README Q18; Sprint 12, Jun 2027 [E]). The planner server refuses to start without a dialable number (C-34); until then only a zero-filled synthetic value is used (`app/README.md`) | Open |
| FA-14 | Review and test the agent-written code | Before G1 (Sprint 12, Jun 2027 [E]) | Open |
| FA-15 | Go-ahead on the first package list (12 packages) | — | Done 24 Dec (F-27); in the new setup F-36(1) covers packages |
| FA-16 | Choose the Kolkata visit window | — | Done 24 Dec (F-28): Wed 27 Jan – Sat 6 Feb 2027 |
| FA-17 | Send the IATA-agent emails | 12–21 Jan 2027, after FA-1 and FA-2, from a business address only; hold if none by 11 Jan (F-30) | Open |
| **FA-18** | Give the GitHub repo URL and confirm the contents before the push (F-34 (3)); keep GitHub Actions on for agent pushes (F-36(2)) | At the move | Decided (F-34, F-36) |
| **FA-19** | Domain and business email (Counsel Brief §8 step 3; checklist B1, B2) | Right after FA-2 clears; by 11 Jan for FA-17 (F-30) | Planned [E] |
| **FA-20** | AWS account in Mumbai (`ap-south-1`): root user on a hardware key; human access through SSO with MFA (checklist B4). It needs the company PAN or certificate of incorporation | After incorporation, Mar 2027 [E]; before Sprint 8's preview | Hosting decided (F-37(1)); date [E] |
| **FA-21** | SES sender domain with SPF, DKIM and DMARC (checklist B7) | With FA-20; before Sprint 9 [E] | Decided (F-37(1)); date [E] |
| **FA-22** | Razorpay application with KYC; counsel confirms the RBI cross-border inward (PA-CB) position | After incorporation, Mar 2027 [E]; live before G2 | Decided (F-37(7)); date [E] |
| **FA-23** | Hire the ops staff: a coordinator, a travel desk (0.5) and a care coordinator (0.5); set up the 24×7 line | Role descriptions in Sprint 9 (Apr [E]); hiring May–Jun [E]; **start July 2027** | Decided (F-37(5)) |
| **FA-24** | Production deploy go-aheads: first for G1, then for G3 | Jun 2027 [E]; Sep 2027 [E] | Rule decided (F-36(3)) |
| **FA-25** | Claude production workspace and the zero-data-retention decision, with counsel's B6 answer (checklist B6) | Before G1 (Jun 2027 [E]) | To be decided |
| **FA-26** | Book the external pen test and accessibility audit, about 6 weeks ahead (checklist B11) | Book by Jun 2027 [E] for Jul–Aug | Planned [E] |
| **FA-27** | Bind insurance (E&O, public liability, cyber) | Before first travel (G2); Jul 2027 [E] | Planned [E] |
| **FA-28** | G3 legal items: file the trademark (after the A7 clearance opinion), submit the NABH MVTF application, name the grievance officer | Trademark Feb–Mar 2027 [E]; the rest before G3 | Planned [E] |
| **FA-29** | G2 agreements: partner-agent agreement; hospital MoU | Mar–Jul 2027 [E] | Planned [E] |
| — | Delete `app/.worktrees/T-037/node_modules/` from outside the sandbox (BCG environment) | Before the move | Open |
| — | Export the canvas boards (PNG, PDF, and SVG or HTML for editable layers) into `design/exports/` | **Before losing access to the claude.ai account** (`design/exports/` is empty on 24 Dec) | Open (F-34 (4); `design/README.md`) |

---

## 10. Open founder decisions

### 10.1 Resolved by F-36 and F-37 (24 Dec 2026)

| Former open decision | Resolution |
|---|---|
| How package-based work happens | **F-36(1):** in the founder's own setup, packages named in the roadmap are pre-approved within policy (section 6.7.4); others still need approval. The BCG hold (C-37) lasts until the move |
| Website package batch and the browser-download host | **F-36(1):** the website batch is covered; there is no sandbox host list in the new setup |
| Drop `license-checker-rseidelsohn` | **F-36(1):** a built-in licence report replaces it |
| Sigstore host for `npm audit signatures` | **F-36(1):** `npm audit signatures` stays |
| WP-13 live spike, its spend and the SDK | **F-37(2):** Sprint 5, at most US$25, after FA-10 (first week) and the run-budget and abort gate (C-39); `@anthropic-ai/sdk` is named in the roadmap (F-36(1)) |
| Closed-beta (G1) date | **F-37(3):** July 2027, reviewed after the February visits (sets F-23's date) |
| When to engage the clinical and Bengali reviewers | **F-37(8):** April 2027 (sets F-24's date); still a hard gate before G1 |
| Hiring operations staff | **F-37(5):** a coordinator, a travel desk (0.5), a care coordinator (0.5) and the 24×7 line from July 2027. Other hiring stays under F-11 |
| Pushes, CI and deploys after the move | **F-36(2), (3):** agents push branches; GitHub Actions runs `check.sh`; the CEO merges after QA; previews with synthetic data only; production only with the founder's go-ahead |
| Hosting and email | **F-37(1):** AWS Mumbai (`ap-south-1`), email through SES |
| Payment gateway | **F-37(7):** Razorpay, with counsel confirming the PA-CB position |
| Incorporation timing | **F-37(6):** by end Feb 2027, started once counsel is engaged |

### 10.2 Still open

| # | Decision | Options recorded | Recommendation in the files | Needed by [E] | Source |
|---|---|---|---|---|---|
| 1 | Margin policy | Set a policy / keep `margin_minor` null and show no figure | Keep null until set | Before real quotes (Sprint 10) and G2 | C-12; planner README Q3 |
| 2 | Default package when none is chosen | ESSENTIAL (provisional) / other | ESSENTIAL, provisional | Before G1 | C-05; Q4 |
| 3 | Planner model (ADR-004) after the spike | Opus 5.5 / Opus 5.6 / other, on measured results | Decide on the results | After Sprint 5 | F-18; Q1 |
| 4 | Real capital (FA-7) and the ~₹8.9 L optional plan-3 costs | Keep / set to 0 | Decide together with FA-7. F-37 now sets two of the related items: reviewers in April and the 24×7 line from July | Before Sprint 5 commitments | F-16; F-37 |
| 5 | PC-10 limits (no stay or flight removal; no adding unplanned items) | Keep for v1 / widen | **Decided (F-40): keep for v1**; revisit after WP-17 user testing | After Sprint 7 | C-42; Q22; F-40 |
| 6 | F-21 (`env.example` name) and F-22 (per-command hooks flag) in the new setup | Keep / change | **Decided (F-40): keep both for Sprint 5**; revisit once GitHub Actions runs `check.sh` | Sprint 5 start | F-21; F-22; F-40 |
| 7 | Any other hiring (tech team, advisors) | Hire when the founder says so | Triggers in Guardrails §7 (reference only) | — | F-11 |

Decided by the CEO under founder decisions, but the founder may change them: email-only hold form (F-15); one shared IATA agent across both hubs; India's emergency number in the "already in India" sentence (F-23).

### 10.3 Items the roadmap raised (most decided on 24 Dec 2026, F-38)

| # | To be decided | Needed by [E] | Notes and source | Status |
|---|---|---|---|---|
| 1 | **Production AI spend cap** (planner runtime) after the spike | After Sprint 5, before G1 | The financial model carries ₹20,000 a month for the planner's runtime API (Guardrails §2) | **Decided (F-38(8)):** interim cap ₹20,000 a month; reviewed after the spike, set before G1 |
| 2 | **Final package prices** for the first paid journeys, and which price variants run | Before G2 | P-01 test ranges; live variants (`PRD-3` §18.2 rule 7) | Open: needs beta and market data |
| 3 | **Insurance** products and limits (E&O, public liability, cyber) | Before first travel (G2) | Counsel A9; `PRD-4` §28.2 question 7 | Open: with counsel and a broker |
| 4 | Claude production workspace and **zero data retention** | Before G1 | Checklist B6; counsel B6 | Open: with counsel's B6 answer |
| 5 | **Beta invitees:** who, how many, which hubs and markets | Before G1 | `PRD-2` §11.11 says "invited users" only | **Decided (F-38(1)):** 20–30 invited users from first-wave markets |
| 6 | Whether **G1 may start with one hub** if the other has no verified hospital | If hospitals slip | G1 needs ≥1 per hub (`PRD-4` §29); one-hub-first is written for public launch (`PRD-1` §4.5) | **Decided (F-38(2)):** yes; the other hub joins once verified |
| 7 | **Who enters verified hospital data** into production, and when production first opens for data entry | Apr 2027 | The handbook keeps real data out of agent work; production deploys need the founder (F-36(3)) | **Decided (F-38(3)):** the founder, via WP-19, from April 2027 |
| 8 | **Design tool** in the new setup for new screens (T-015, website polish) | Before Sprint 6 | The canvas lives in the old claude.ai account; `design/README.md` describes a Figma import | **Decided (F-38(4)):** code-first in Storybook; Figma for review |
| 9 | **Packages not named in the files:** Razorpay client library, AWS client or infrastructure tooling, feature flags and analytics, auth-provider library | When the sprint needs them | Founder approval under F-36(1) | **Decided (F-38(5)):** mj-tech-lead chooses within F-36(1); ADR each, founder can veto |
| 10 | **Auth provider** (managed or self-built) and **bot-check provider** | Before Sprint 8; bot check before public | Checklist B8; API §12 | **Decided (F-38(5)):** mj-tech-lead chooses; ADR, founder can veto |
| 11 | **Error-monitoring region** (Sentry, US or EU, fixed at creation) | Before Sprint 12 | Checklist B5: EU unless counsel says otherwise | **Decided (F-38(5)):** mj-tech-lead chooses (EU unless counsel says otherwise); ADR, founder can veto |
| 12 | **Previews before the AWS account exists** (it needs the company): wait (the plan's default) or another host | Sprint 8 | Checklist B4 | **Decided (F-38(6)):** wait; alpha local, first preview on AWS in Sprint 8 |
| 13 | **24×7 line** set-up (telephony provider, rota) | Before July | Model line ₹64,000 (Guardrails §2); `PRD-4` §29 G2 | **Decided (F-38(7)):** cloud number to the on-duty ops person, rota from July; provider and rota proposed in Sprint 9 |
| 14 | **Fare-search provider** | Only if FLT-1 is built | A15; `PRD-4` §28.2 question 5 | Open: only if FLT-1 is built |
| 15 | **G1 target review** after the February visits: confirm July or move it | Late Feb 2027 | F-37(3) | Open: scheduled for late Feb 2027 |

---

## 11. Decision register

### 11.1 Founder decisions and other founder-level rows (all from `ops/DECISIONS.md`)

| ID | Date | One-line summary |
|---|---|---|
| F-01 | 2026-11-07 | No existing contacts; the network is built from scratch |
| F-02 | 2026-12-23 | Full-service model: travel, commute, all hospital interaction, round trip, post-treatment care; no medical responsibility |
| F-03 | 2026-12-23 | Target all big source countries: open intake, delivered from hubs, marketed in waves |
| D1 | 2026-12-23 | No hospital referral fees in the MVP; patient-paid packages |
| D2 | 2026-12-23 | Launch hubs Kolkata + Mumbai |
| D3 | 2026-12-23 | Patients pay hospitals directly; we never collect hospital bills |
| D4 | 2026-12-23 | Flights through an IATA-accredited partner agent |
| D5 | 2026-12-23 | High-income markets in wave 4; no flight-inclusive packages for them until counsel clears it |
| D6 | 2026-12-23 | Care after return = teleconsult scheduling + care-plan tracking + escalation to the hospital |
| N1 | 2026-12-23 | Development starts now; interviews optional and never blocking |
| N2 | 2026-12-23 | The patient-facing AI Trip Planner is the core product |
| N3 | 2026-12-23 | The whole website must be professional (PRD-3 §14.0) |
| F-04 | 2026-12-23 | No code repository until engineers work on it (**lifted by F-12**) |
| F-05 | 2026-12-23 | Self-funded |
| F-06 | 2026-12-23 | An AI agent team (CEO + specialists) works until human hires join |
| ADR-001…010 | 2026-12-23 | Architecture decisions (monolith, Postgres, numbers from code, Opus 5.5, etc.) |
| P-01 | 2026-12-23 | Packages Free / Essential (US$400–700 test) / Complete (US$700–1,200 test); "Fixed fee, shown on your quote" during tests |
| F-07 | 2026-12-23 | Lean team (eventual plan); public launch moves from the week of 7 Jun to about Sep 2027; keep the accessibility audit |
| F-08 | 2026-12-23 | Sprint 1 approved (≈ US$50–120) |
| F-09 | 2026-12-23 | Batch-1 hospital emails Tue 5 – Thu 7 Jan 2027, only after FA-2 is clear |
| F-10 | 2026-12-23 | FA-8 added: clinical advisor and Bengali reviewer by mid-Feb 2027 (**date paused by F-24**) |
| F-11 | 2026-12-23 | No hiring for now; the agents build everything; people are hired only when the founder says so; professional services continue (**ops roles from July 2027 decided in F-37(5)**) |
| F-12 | 2026-12-23 | F-04 lifted: agents build the code in `app/`; local git only; no remote, push, deploy or accounts without approval; standard registries; no sandbox bypass; no secrets; synthetic data (**no-remote/no-push superseded in the new setup by F-36(2)**) |
| F-13 | 2026-12-23 | Planner chat stays; chat text goes to the AI only after redaction; counsel's B6 answer before the closed beta |
| F-14 | 2026-12-23 | No patient data in AI tools during manual pilots |
| F-15 | 2026-12-23 | Enquiries answered by the founder, by email, "within 2 business days" (`[REPLY_TIME]`); no 24-hour line until staffed |
| F-16 | 2026-12-23 | Optional plan-3 costs (~₹8.9 L) decided together with FA-7 |
| F-17 | 2026-12-23 | Mumbai visit Tue 9 – Fri 19 Feb 2027 |
| F-18 | 2026-12-23 | ADR-004 (Opus 5.5) stands for the spike; add an Opus 5.6 arm; decide on measured results |
| F-19 | 2026-12-23 | Planning buffers in contracts v1.2 accepted as defaults; clinical review checks them before G1 |
| F-20 | 2026-12-23 | Sprint 2 approved: WP-01 to WP-11 + T-017, T-003b, T-005, T-016; ≈ US$100–200 |
| F-21 | 2026-12-24 | Settings template is `app/env.example` (no leading dot) |
| F-22 | 2026-12-24 | Repository created by the founder-approved run; `core.hooksPath` not set; agents pass `-c core.hooksPath=scripts/hooks` per commit and merge |
| F-23 | 2026-12-24 | Sprint 2 closed as is; Minors to Sprint 3; G1 date set by the founder after the February visits (CEO suggests Jul 2027 [E]; **date now set by F-37(3)**); CEO's three calls stand |
| F-24 | 2026-12-24 | F-10's date paused under F-11; clinical and Bengali reviews stay a hard gate before G1 (**date now set by F-37(8): April 2027**) |
| F-25 | 2026-12-24 | Sprint 3 approved (≈ US$150–220), starting after FA-9; WP-13 not approved; started on no-registry tasks |
| F-26 | 2026-12-24 | FA-9 done: `registry.npmjs.org` allowed; npm cache in a sandbox-writable folder; never `sudo`/`chown` |
| F-27 | 2026-12-24 | First package set approved: 12 packages at exact versions; anything else needs a new approval (**in the new setup, F-36(1) pre-approves roadmap packages within policy**) |
| F-28 | 2026-12-24 | Kolkata visit Wed 27 Jan – Sat 6 Feb 2027, then Mumbai, as one trip; drafts updated before 5 Jan |
| F-29 | 2026-12-24 | WP-15 moves to Sprint 4 with its second package batch and the browser-host decision (**per-batch approval superseded in the new setup by F-36(1); WP-15 now planned for Sprint 6**) |
| F-30 | 2026-12-24 | IATA-agent emails: keep "not yet incorporated" while FA-5 is open; business address only, hold if none by 11 Jan; "at cost plus our margin", no figure |
| F-31 | 2026-12-24 | Rest of Sprint 3: option A (WP-16 part 1 on built-ins); option B held; package route and FA-1 still open (later settled by F-33 and F-36) |
| F-32 | 2026-12-24 | Sprint 4 approved: package-free plan, ≈ US$110–170 |
| F-33 | 2026-12-24 | FA-1 answered: use only the Claude account, nothing else from the BCG environment |
| F-34 | 2026-12-24 | Move MedJourney to the founder's personal GitHub: one repo for the whole folder; the main session pushes after the founder confirms URL and contents; design boards exported for Figma |
| F-35 | 2026-12-24 | Timing changed: complete all of Sprint 4 here first, then the final report and handover, then the move |
| F-36 | 2026-12-24 | Rules for the founder's own setup (after the move): roadmap packages pre-approved within policy, built-in licence report, `npm audit signatures` kept; agents push branches, GitHub Actions runs `check.sh`, the CEO merges after QA; preview deploys with synthetic data only, production only with the founder's go-ahead; pace as fast as approvals allow. Supersedes, for the new setup only, F-12's no-remote/no-push rule and the per-batch approval in F-27 and F-29 |
| F-37 | 2026-12-24 | Roadmap to launch: AWS Mumbai (`ap-south-1`) with SES; FA-10 in the first week and the WP-13 spike in Sprint 5 (≤ US$25, after the C-39 gate); **G1 July 2027** (sets F-23's date; reviewed after the February visits); G3 about Sep 2027; ops staff (coordinator, travel desk 0.5, care coordinator 0.5, 24×7 line) from July 2027; incorporation by end Feb 2027; Razorpay (counsel confirms PA-CB); clinical and Bengali reviewers in April 2027 (sets F-24's date) |
| F-38 | 2026-12-24 | Roadmap details: closed beta of **20–30 invited users**; **G1 may open with the ready hub**; the **founder enters real hospital data** from April 2027 via WP-19; **code-first design** (Storybook; Figma for review); remaining tech choices made by **mj-tech-lead within F-36(1)** as ADRs the founder can veto (India region where offered, else EU with counsel); **no hosted previews before AWS** (alpha local; first preview Sprint 8); **24×7 line** = cloud number ringing the on-duty ops person on a rota from July (provider and rota proposed in Sprint 9); **planner AI cap ₹20,000 a month** until the spike measures cost per plan |
| F-39 | 2026-12-24 | Sprint 4: quality over budget. The US$170 stop is lifted with no cuts; Minors that fit the sprint's scope are fixed now, with extra fix passes (overriding one-fix-pass for Sprint 4 only); no new features; mj-ceo tells the main session when spend passes US$170, without waiting |
| F-40 | 2026-12-25 | Sprint 5 approved as in §6.7.3 (with the Sprint 4 changes), to run in the founder's own setup after the move, ≈ US$120–200 [E] agents plus ≤ US$25 API; no second approval within that scope and budget. F-21 and F-22 stay for Sprint 5; the PC-10 limits stay for v1 |
| F-41 | 2026-12-25 | Planning pack before leaving: `START-HERE-NEW-SETUP.md` (day-one checklist and first message) and draft plans for Sprints 5–16 with full Sprint 5 briefs, documents only, ≈ US$40–90 [E]; Sprints 6–16 still need approval each |

Earlier founder answers that predate the F-numbering (7 Nov 2026: hybrid revenue, Kenya fallback, no contacts) are explained in section 2.7. Only "no contacts" survives, as F-01.

### 11.2 CEO decisions (C-rows) that still bind future work

| ID | What still binds |
|---|---|
| C-05 | ESSENTIAL is the default package (provisional); server-side refusal fallback only in the spike; the spike tests an Opus 5.6 arm; ADR-004 changes stay with the founder |
| C-06 | A missing visa fee is UNKNOWN, excluded from totals, with an assumption shown; Wave-4 flights are user-arranged and excluded; LOWEST_COST is skipped rather than given to a dearer hospital; "not sure" gets PROCEDURE_NOT_DECIDED |
| C-07 (+F-14) | A hospital inquiry contains what Outreach Pack §8.1 lists; the patient's name goes to a hospital only at the invitation-letter stage [COUNSEL] |
| C-08 | Never turn off TLS certificate checks; report a 403 or certificate failure |
| C-10 | One notice and message catalogue keyed by template ID (`Sprint-1/planner/safety/notice-templates.md`), owned by mj-ai-engineer; design copy comes from it |
| C-11 | "Clearance to fly home" is a milestone row with no price, labelled "Hospital decides" |
| C-12 (+C-30) | No margin figure in the planner UI or full-journey quotes until the founder sets a margin policy; `margin_minor` stays null |
| C-13 | Reply-time promises and the 24-hour-line button come from configuration and stay hidden until someone answers |
| C-16 + C-26 | Build organisation: consumer cross-review by the other engineering agent; worktrees for parallel builders; only the CEO merges (`--no-ff`) after own review; accepted only after cross-review and QA. **In the new setup, F-36(2) moves the merge to after QA** |
| C-18 | The model chooses codes, never the text of headlines, assumptions or missing-information lines; only clarifying questions and chat replies are free model text; before G1: broader lexicon, clinical review, 100% coordinator review |
| C-19 | Tie rule: skip a superlative label when every candidate ties on its metric |
| C-20 | The skip rule covers EARLIEST and ACCREDITATION; the explanation is hidden by default; `attendant_limit_default` = 2 [VERIFY]; no "24-hour" in the emergency notice; hotline sentence only when a line is configured |
| C-21 | Chosen-hospital placement: append PATIENT_CHOICE when fewer than 3 options, else replace the last option whose hospital is not preferred |
| C-22 | VISA_ATTENDANT_LIMIT fires whenever the default limit is applied or more attendants are requested than allowed |
| C-25 | ADR-011 (core on Node built-ins, erasable syntax), ADR-012 (plain SQL, `pg` + PGlite, no ORM), ADR-013 (JSON Schemas are the contract of record; ajv as oracle) accepted |
| C-27, C-28 | Rules of record: NO_CANDIDATE as a cost exclusion; no GROUND_TRAVEL or EQUIPMENT item until defined; an expired or non-active hospital package is never priced; India's emergency number only; interim health reminder `ntc_health_detail_reminder.v2` until counsel settles the text; DM-17 to counsel |
| C-30 | Coordinator review decisions go in a separate append-only `version_reviews` table (WP-14); `plan_messages` expiry derived from `plan_sessions` |
| C-32, C-41 | WP-16 split (part 1 = P1–P4, P15, P16; part 2 = P5–P14); schema file names keep `*.v1.json` until WP-14 or an outside client, then every change bumps the file version |
| C-33 | Only items paid to MedJourney go on an invoice; a blank PNR is refused; "payment captured at ticketing" is a service-layer check with an audit event; the enquiry route comes with WP-16 part 2 / WP-17, and until then contact-promising plans stay internal |
| C-34 | The planner server refuses to start without an emergency number (fail closed); TURN-scope notices follow the API's presentation; WP-16 builds framework-neutral handlers, with the Next.js mount coming with WP-15/WP-17 |
| C-39 | Run budget and abort signal are a hard gate before WP-13; the cookie-bypass gap in the anonymous limit (J-4) is a go-live condition; J-10 goes to part 2 and counsel |
| C-40 | K-2: an all-zero emergency number is refused unless a test-only setting allows it; K-3: three regression tests and device-scoped idempotency keys in any database store; K-8: an unreadable flag store counts as kill switch on |
| C-41 | PRD label stays v0.4 with a dated "Sprint 4 revision"; standing rules restated in every brief; item 4 waits for replies and is never invented |
| C-42 | F-33 applies to every brief from T-042 on; Sprint 4 ends with a final report and `ops/reports/SPRINT-4-HANDOVER.md`; git layout left to the main session; T-041 merged (126b418); PC-10 limits for v1; flaky-test hunt in T-042a; T-044 fix-pass calls (10 paid journeys by Sep 2027 kept as an [E] stretch; per-line margin requirements tagged "once the founder sets a margin policy") |
| C-43 to C-50 | Sprint 4 run under F-39: T-043, T-042a, T-047, T-042b, T-042c, T-045 and T-046 accepted with their fixes (P7's re-rank rule in contracts §7.5; one shared user-edit engine and one diff engine; the enquiry route stores and never sends; X-1 fixed first); every in-scope Minor fixed before the merge; WP-16 part 2 merged at ee2d808 and Sprint 4 closed (C-50) |
| C-35, C-36, C-37 | Environment rules (scratchpad writes, `TMPDIR`, package hold). They fall away after the move (section 4.7 (b)) |

**Historical C-rows** (done or superseded; read only for history): C-01 to C-04, C-09, C-14, C-15, C-17, C-23 (building without a repository, superseded by F-22), C-24, C-29, C-31, C-38.

### 11.3 Cross-check of the decisions made in chat

| Decision made in chat | Found in the files? | Citation |
|---|---|---|
| Early answers "1. Hybrid; 2. East Africa; 3. No contacts yet, will build them" | Content found; the exact quote is (founder, in chat; not found in files) | README l.43 (7 Nov 2026); F-01; `PRD-3` §18.1; `PLAN-v2` §1 Y7. See section 2.7 |
| Full-service model (travel, local commute, all patient–hospital interaction, round trip, post-treatment care); no medical responsibility; target all big source countries | Yes | F-02; F-03; `PLAN-v2` §0 Y1–Y7 |
| Interviews removed from the critical path (optional) | Yes | N1; `PRD-5` §F |
| The AI Trip Planner is the main part of the product | Yes | N2 |
| The whole website must look professional | Yes | N3; `PRD-3` §14.0 |
| No engineers; Sprint 0 done with no code repository | Yes | `Sprint-0/README.md`; F-04 |
| …Sprint 0 done **by Claude** | (founder, in chat; not found in files) | The files say only "no engineers yet and, by decision, no code repository" |
| Repository rule later lifted; agents build the codebase in `app/` | Yes | F-12 |
| Self-funded; financial model and Kolkata research done | Yes | F-05; `Finance/`; `Phase-0/07-Kolkata-Hospital-Targets.md`; `PRD-1` §4 |
| AI agent team led by mj-ceo; no hiring until the founder says so | Yes | F-06; F-11; `.claude/agents/mj-ceo.md` |
| …the trigger phrase "bring this up" | Now found in substance: F-37(5) calls the ops-staff decision "the founder bringing up hiring under F-11, for these roles only". The exact phrase "bring this up" is (founder, in chat; not found in files) | F-11 ("only when the founder says so"); F-37(5) |
| Sprint 1 approved with a lean team | Yes | F-07; F-08 |
| Sprint 2 closed | Yes | F-23 |
| Sprint 3 re-planned as option A | Yes | F-31 |
| Sprint 4 approved | Yes | F-32 |
| Use only the Claude account, nothing else from BCG | Yes | F-33; C-42 |
| Move to the founder's personal GitHub, one repo for the whole folder | Yes | F-34 |
| Complete Sprint 4 first, then wrap up | Yes | F-35 |
| Sprint 4: quality over budget, no cuts, fix the Minors now | Yes | F-39; C-46 |
| Approve Sprint 5; keep F-21 and F-22; keep the PC-10 limits for v1 | Yes | F-40 |
| BCG-managed settings blocked reading `node_modules`, so package work was held | Yes | C-36; C-37 |
| First batch of 12 packages approved | Yes | F-27 |
| Website packages (batch 2) not yet listed | Yes | `app/docs/dependencies.md` ("a separate batch for WP-15"); F-29 |
| `@anthropic-ai/sdk` is for WP-13 and not approved | Yes | `app/docs/dependencies.md` |
| In the founder's own setup the `node_modules` block falls away | Now found in substance: F-36 sets package rules for the founder's own setup ("the BCG-environment rules hold until then") | C-37 (the block is the BCG managed policy); F-36 |
| The founder will decide how packages are taken forward | Yes, and now decided | F-33; STATUS; **F-36(1)** |
| Roadmap answers: AWS Mumbai, Sprint 5 spike, G1 July, launch about Sep, ops staff July, incorporation end Feb, Razorpay, reviewers April | Yes | F-37 |

---

## 12. Packages and tools

### 12.1 What runs today with no packages

Node 26 built-ins only: `node:test`, type stripping for `.ts`, JSON import attributes, `Intl` with Bengali digits, Unicode regex, `node:crypto`, Web-standard `Request`/`Response`/`ReadableStream`, `node:http`, and git hooks in shell. On top: a closed-list JSON Schema checker (29 keywords, WP-02) and the record/replay model transport (WP-10) (`05-build-plan.md` §2, §5; `Sprint-3/REPLAN-no-packages.md` §2). **Missing without packages:** type-checking, linting, formatting, the ajv oracle, any Postgres, React/Next.js, the Claude SDK.

**In the founder's own setup (F-36(1)):** any package named in the roadmap (section 6.7.4) may be installed once it passes the policy checks below and is recorded in `app/docs/dependencies.md`; a package outside the plan still needs founder approval. Until the move, the BCG hold (C-37) applies.

### 12.2 Batch 1: the 12 approved packages (F-27; none installed; planned for Sprint 5)

| Package | Exact version | Licence | Purpose |
|---|---|---|---|
| `typescript` | 6.0.3 | Apache-2.0 | `tsc --noEmit` strict over all code (WP-12). Not 7.x: `typescript-eslint` 8.77.0 supports TypeScript < 6.1.0 |
| `@types/node` | 26.6.12 | MIT | Types for Node 26 built-ins |
| `eslint` | 10.17.0 | MIT | Lint, including the core import boundary |
| `@eslint/js` | 10.0.1 | MIT | ESLint recommended rules |
| `typescript-eslint` | 8.77.0 | MIT | TypeScript-aware lint rules |
| `prettier` | 3.10.3 | MIT | One format, small diffs |
| `ajv` | 8.20.0 | MIT | JSON Schema 2020-12 oracle in tests (ADR-013) |
| `ajv-formats` | 3.0.1 | MIT | Date and other formats for ajv |
| `license-checker-rseidelsohn` | 5.0.1 | BSD-3-Clause | Licence report. **Replaced by a built-in licence report (F-36(1)); not installed** |
| `pg` | 8.23.1 | MIT | Postgres driver (WP-14); `pg-native` not installed |
| `@types/pg` | 8.23.1 | MIT | Types for `pg` |
| `@electric-sql/pglite` | 0.6.4 | Apache-2.0 | Real Postgres in WebAssembly for tests and local runs (WP-14) |

Whole resolved tree: 256 packages; no GPL, AGPL or LGPL; no install scripts (`app/docs/dependencies.md`).

**Install rules** (F-27; `app/docs/dependencies.md`): `npm install --save-exact --ignore-scripts <pkg>@<version>`, one package per commit with its `docs/dependencies.md` entry; `package-lock.json` committed; `npm ci` afterwards; `npm audit` (no high or critical) and `npm audit signatures` after each install; registry `registry.npmjs.org` only; no git, URL or tarball dependencies; never `npx` that downloads. **Any other package, any version change, anything with an install script, or any GPL/AGPL/LGPL licence needs a new founder approval** (F-27).

### 12.3 Batch 2 (website, WP-15 onward): named in the roadmap, versions not yet listed

Covered by F-36(1) once each package passes the policy checks and has its entry in `app/docs/dependencies.md` (Sprints 6–8). By name only, from `05-build-plan.md` §2: `next`, `react`, `react-dom`, `tailwindcss`, `@radix-ui/react-*` (only the primitives used), `next-intl`, `lucide-react`, `@fontsource/inter`, `@fontsource/noto-sans-bengali`, `storybook` (+ Next.js framework package), `@playwright/test` (browsers download from Playwright's CDN, so a separate host permission), `@axe-core/playwright` / `axe-core` (MPL-2.0: flag), `@lhci/cli`, `eslint-plugin-jsx-a11y`. Later: `payload` (+ Postgres adapter) for WP-21; `bullmq` + `ioredis` only when plan generation moves to jobs; `secretlint` (revisit at CI time); `@sentry/nextjs` after a Sentry account. Watch for `sharp` (LGPL-3.0 libvips) if Next.js pulls it in. **Avoided:** Prisma, `zod`, ORMs.

### 12.4 The Claude SDK and the licence-checker replacement

- **`@anthropic-ai/sdk`:** the official SDK for the Claude adapter in WP-13 (ADR-004; no raw-HTTP fallback, `05-build-plan.md` §2). Left out of batch 1 on purpose (`app/docs/dependencies.md`). **Now named in Sprint 5 of the roadmap, so pre-approved within policy in the new setup (F-36(1)).**
- **Licence checker:** `license-checker-rseidelsohn` 5.0.1 brings 1 high and 13 moderate advisories through `tar`; without it the tree is 120 packages with 0 findings (C-36). **Decided: a built-in licence report replaces it (F-36(1)).**
- **Sigstore:** `npm audit signatures` needed `tuf-repo-cdn.sigstore.dev` in the BCG sandbox (C-36). **Decided: `npm audit signatures` stays (F-36(1));** the new setup has no sandbox host list.
- **Not named in the files** (so still a founder approval): a Razorpay client library, AWS client or infrastructure tooling, a feature-flag or analytics tool, an auth-provider library (section 10.3).

### 12.5 Other tools in use

Claude Code with the agent role files; Claude Opus 5.5 for the agents; the private claude.ai design canvas (now exported to `design/canvas-source/`); the Excel financial model. Under F-33, no BCG connectors, MCP servers, skills or plugins are used, except the account's own safeguards.

---

## 13. Moving to the new setup

### 13.1 What moves (F-34, F-35)

> **Done 25 Dec 2026.** Pushed to `https://github.com/utkrao/medjourney` (private), branch `main`: **423925d** (163 commits) moved `app/` in; **ea63265** added the F-41 planning pack. Any later commits outside `app/` are documents. The founder ran `gh auth login` as `utkrao`; the main session pushed after checking the active account. Next: clone it in the new setup (section 13.4), FA-10, then Sprint 5.

- **One repo for the whole MedJourney folder:** the code in `app/` with its full git history, the PRDs and plan, `ops/` (handbook, STATUS, DECISIONS, briefs, reports, reviews), the agent role files in `.claude/agents/`, the finance model, the Sprint folders, `Phase-0/`, and `design/` (canvas source files plus the PNG/PDF exports).
- **How:** the main session pushes from the current environment to the repo URL the founder gives; `github.com` is allowed for the push command only; the founder confirms the URL and contents before it goes (F-34 (3); FA-18).
- **When:** after Sprint 4 completes and the final Sprint 4 report and `ops/reports/SPRINT-4-HANDOVER.md` are written (F-35; C-42).
- **Git layout (chosen by the main session, 25 Dec 2026):** the whole-folder repo's history starts with `app/`'s full history (`main` at ee2d808, 162 commits); one commit on top moves those files under `app/` and adds the rest of the folder, with a root `.gitignore` (leaves out `app/.worktrees/`, `node_modules/` and agent harness state). It is built in a staging copy, so the local `app/.git` stays as it is; after the push, work continues from a clone of the GitHub repo. A secret scan of the staged repo found no keys or tokens, and `app/scripts/check.sh` passes 10/10 in this layout.
- **Known gap in this layout:** the commit hooks in `app/scripts/hooks/` assume the repository root is `app/` (they run `node scripts/...` from the top of the work tree), so a commit with `-c core.hooksPath=app/scripts/hooks` is blocked in the whole-folder repo (tested 25 Dec). Fixing them is the first task of Sprint 5's set-up check (section 6.7.3); F-22's per-commit flag stays (F-40), with the path `app/scripts/hooks`.
- **Check before the push:** no secrets in any file (handbook §4); `app/.worktrees/` is gitignored; the leftover `app/.worktrees/T-037/node_modules/` stays out (C-37). **Founder's choice (25 Dec 2026, in chat):** the local folder paths in `ops/` files and the mentions of the BCG environment's rules stay as they are; the repo is private.
- **Before losing the Claude account:** export the canvas boards into `design/exports/` (PNG and PDF; SVG or HTML for editable layers), because the canvas has no Figma export and `design/exports/` is empty today (`design/README.md`; FA-11).

### 13.2 Rules in the new setup (Decided, F-36)

They apply after the move; the BCG-environment rules hold until then.
1. **Packages pre-approved within policy:** any package named in the roadmap (section 6.7.4) may be installed if it passes the policy checks in `app/docs/dependencies.md` (exact version, permissive licence, no install scripts unless listed and reviewed, maintained, `npm audit` with no high or critical findings) and is recorded there. A package outside the plan still needs founder approval. A built-in licence report replaces the licence checker; `npm audit signatures` stays.
2. **GitHub:** agents work in branches and push to the founder's repo; GitHub Actions runs `scripts/check.sh` on every push; the CEO agent merges after QA; the founder can review any change.
3. **Deploys:** agents may deploy preview environments with synthetic data only; every production deploy needs the founder's explicit go-ahead.
4. **Pace:** sprints run as fast as founder approvals allow; dates in the plan are earliest dates [E].

**What F-36 supersedes, for the new setup only:** the no-remote and no-push rule in F-12 (and the matching lines in handbook §4 and §8); the per-batch package approval in F-27 and F-29; C-26's merge-before-review order (now merge after QA). The BCG-only rules in section 4.7 (b), including the package hold (C-37) and F-33, have nothing left to apply to after the move. Everything in section 4.7 (a) stays.

### 13.3 What to set up in the first week

| Item | What to do | Source |
|---|---|---|
| Repo and CI | The founder gives the URL; the main session pushes; Sprint 5 adds the GitHub Actions workflow that runs `scripts/check.sh` on every push | F-34; F-36(2); FA-18 |
| Claude Code and the agent team | Use the role files in `.claude/agents/` (mj-ceo + 10). Every agent reads `ops/AGENT-HANDBOOK.md` first. Briefs drop the BCG-only rules | Handbook; section 4.7 |
| Node and git | Node 26 (`app/.nvmrc`) and git. In `app/`, run `sh scripts/check.sh` and expect all steps green. Keep the per-commit hooks flag (F-22, kept by F-40); in the whole-folder repo it is `git -c core.hooksPath=app/scripts/hooks …`, once T-048 has adapted the hooks (section 13.1) | `app/README.md` |
| Claude API (FA-10) | A Claude API organisation in the founder's own account, terms checked, US$25 spend limit, key in the environment outside the repo. **First week** | F-37(2); checklist A4 |
| Packages | Sprint 5 installs batch 1 and `@anthropic-ai/sdk` under F-36(1), with entries in `app/docs/dependencies.md` | F-36(1); section 6.7.4 |
| AWS, SES, Razorpay | Not in the first week: they follow incorporation (end Feb) | F-37(1), (6), (7); checklist B4 |
| Figma | Import per `design/README.md`: PNGs as reference images; SVG per board for editable layers; or HTML through an HTML-to-Figma plugin | `design/README.md` |
| Paths and environment rules | Don't carry over scratchpad paths or sandbox host lists | Section 4.7 (b) |

### 13.4 First steps to resume

0. **Get the code:** clone the founder's GitHub repo (`git clone <repo URL>`); the whole folder, `app/` included, comes with it.
1. **Read, in order:** this file → `ops/AGENT-HANDBOOK.md` → `ops/STATUS.md` → `ops/DECISIONS.md` (newest rows first) → `ops/reports/SPRINT-4-REPORT.md` and `ops/reports/SPRINT-4-HANDOVER.md` (once written).
2. **Check the code:** run the gate in `app/` (`sh scripts/check.sh`); confirm that `app/`'s history ends at ee2d808 (the handover's `main`) followed by the one whole-folder commit (section 13.1).
3. **If Sprint 4 is not finished** (it should be, per F-35): continue from the handover in the Sprint 4 order (T-042a → T-042b → T-045 → one fix pass → T-046 → CEO merge), within F-32's budget and rules.
4. **Then Sprint 5:** mj-ceo writes `Sprint-5/SPRINT-PLAN.md` from section 6.7.3 and the Sprint 4 report, and shares it with the founder. **Sprint 5 is already approved (F-40)**: work within section 6.7.3's scope and budget needs no second approval; a material change in scope, dates or budget goes back to the founder. FA-10 happens in the same first week.
5. **Founder's calendar meanwhile:** section 6.7.5.

---

## 14. Risks and assumptions still open

### 14.1 Business risks (`PRD-4` §26; highest severity first)

| Risk | Severity (L×I) | Main controls |
|---|---|---|
| R6 Unexpected patient expenses; R13 low plan-to-paid conversion; R14 high CAC; R19 "free for patients" competitors; R21 visa-slot touting and fake agents; R22 no contacts, partner data late; R29 spread too thin | 16 each | Contingency lines; live price tests; SEO country guides; full-journey value; never broker visa slots; chains first, one hub first if needed; marketing in waves |
| R1 Inaccurate AI plans; R3 medical misinformation; R4 schedule cascades; R9 fraud; R16 regulatory exposure; R27 liability creep | 15 each | Retrieval-only, numbers from code, rules engine, hard-gate evals, kill switch, review of every beta plan; forbidden-claims filter; counsel Part A/B; responsibility table and insurance |
| R23 Building before validating (interviews skipped); R24 thin verified data | 12 each | Closed beta (July 2027, F-37(3)); funnel analytics; ≥2 verified hospitals per hub before public |
| R20 Brand conflict ("MediJourney", owned by Vaidam) | 9 | Trademark search before brand work (FA-2) |
| R26 Inference outside India | 8 | Minimised inputs (F-13); counsel B6 |
| R25 LLM latency or cost too high | 6 | Effort per route; caching; streaming; revisit model on evidence |

### 14.2 Build and delivery risks (sprint reports)

- **All code is agent-written and not yet reviewed by the founder** (FA-14). Nothing has touched real data, a live model or a database.
- **No type-checking, linting or real database yet** (packages blocked, C-37). WP-12 will likely need a type-fix pass (planned for Sprint 5).
- **Storage is in memory**; the SQL (49 tables) has never been run.
- **No live-model evals**; 157 of 207 eval scenarios are skipped offline (live model, chat route or Bengali text).
- **Safety lexicon is UNREVIEWED**, with 13 known paraphrase misses and other known gaps (bare relative dates, suitability wording, third-person "not breathing") left for the G1 lexicon pass with clinical review (planner README §12).
- **Bengali** text is not in the catalogue yet; Bengali stays sample-only until a native review.
- **Opus 5.5 is legacy** (retires not before 22 Sep 2027); the spike's Opus 5.6 arm decides (F-18).
- **AI agent usage cost** is the least certain budget line (₹0.47–0.65 Cr plan-3 range for 2027) (Guardrails §6).
- **No operations staff means no paid journeys** (Guardrails §2), and the founder is the only reviewer and enquiry answerer until someone is staffed (F-15). Ops staff are now decided from July 2027 (F-37(5)).
- **Real capital unknown** (FA-7); all runway figures use the ₹1.5 Cr example.
- **Partner facts unverified:** no IATA agent's status is confirmed; accreditation claims conflict (Desun vs Apollo JCI; Fortis Anandapur NABH renewal); no care provider publishes staff registration numbers (`Phase-0/07`, `/09`).
- A flaky unit test was seen once during the T-041 gate (C-42). Not reproduced in about 140 later runs; closed as not reproduced, and its name was not kept (Sprint 4 report).

### 14.2a Schedule risks to G1 in July and launch in September (from the roadmap in section 6.7)

The July G1 and the September launch are reachable at the earliest dates, but with little slack on the business side. The build has slack. [E]
- **Verified hospitals from zero contacts** (R22, A5): G1 needs ≥1 verified hospital per hub, which depends on March MoUs after the February visits. G3 needs ≥2 per hub by Apr–May. This is the biggest risk to both dates.
- **Counsel timing:** B6 and the review of the privacy notice and C8 gate G1 (F-13). Part B is due by end April, leaving May–June to put legal pages live. Incorporation also waits for counsel's engagement (F-37(6)).
- **Incorporation → AWS → production:** an AWS India business account needs the company (checklist B4). If incorporation slips past February, previews and the production environment for G1 slip with it.
- **Reviewers in April → fix pass in May → G1 in July:** about one month of slack. A late review or a large set of findings moves G1 one for one.
- **Hiring by July:** G1 can run on the founder's review alone at small scale, but G2 and then G3 need ops staff and a 24×7 rota.
- **Pen test and audit:** about 6 weeks' booking lead time (checklist B11), and findings must be fixed before G3. Booking by June is needed for a September launch.
- **Opus 5.5 retires not sooner than 22 Sep 2027**, close to launch. If the spike keeps ADR-004 on Opus 5.5, a model move would land in hypercare.
- **DPDP Phase III (about 13 May 2027)** comes before G1, so the data-protection tooling (Sprint 11) must be ready before real users. MeitY proposed shortening the timeline (`PRD-3` §19.1).
- **Agent pace and cost in the new setup are unknown** until Sprint 5 measures them.
- **Trademark (FA-2):** a blocking mark means a rename before any outreach, which would push back everything partner-related.

### 14.3 Assumptions still unproven (`PRD-4` §28.1)

A1 Bangladesh corridor stays open enough (visa status after Jul 2026 not verified, `PRD-1` §4.1) · A2 hospitals reply with estimates within 48–72 h · A3 ≥20% of quoted patients pay despite "free" competitors · A4 orthopaedics is the right launch specialty · A5 ≥2 verified hospitals per hub by launch despite no contacts · A6 no commission needed to keep hospitals interested · A7 WhatsApp acceptable for logistics · A8 the planner works with allow-listed inputs and redacted chat · A9 booking flights through an IATA partner needs no licence of our own · A10 DPDP met through built-in features · A11 coordinator effort ≤35 h per journey · A12 Kenyan patients prefer Mumbai · A13 visitors trust an AI planner when sources, statuses and a human option are visible · A14 hospitals supply protocols and package ranges in writing · A15 a fare-search API is available on acceptable terms [VERIFY] · A16 closed beta and live data replace pre-build interviews. (A17, the original team delivering S0–S10 by June, is superseded.)

### 14.4 Open questions (`PRD-4` §28.2)

Can hospitals commit to "no hidden charges" estimates? Real estimate-to-bill variance per hub? Payment rails and limits for Bangladeshi and Kenyan patients (counsel B9)? Who is the clinical advisor (paused under F-11, F-24)? Which fare-search provider and partner agent? A lighter taka-priced tier for Bangladeshi road travellers? Which insurance products before first travel (counsel A9)? Facilitators as channel partners or competitors?

### 14.5 Conflicts found between sources (the newest decision wins)

| Topic | Older text | Newer text that wins |
|---|---|---|
| Public launch date | Week of 7 Jun 2027 (`PRD-4` §23.2–23.3; `PLAN-v2` update 2; `Phase-0/04` intro; `Sprint-0/01` and Sprint-0 README) | About Sep 2027 (F-07) |
| Development start | 4 Jan 2027 (`PLAN-v2` update 2 and §10; `Phase-0/02` header) | Started 23 Dec 2026 by the agent team (F-11, F-12; README) |
| Code repository | "No code repository" (`Sprint-0/README.md`; F-04) | Agents build in `app/` (F-12) |
| Closed-beta date | ~12 Apr 2027 (`PRD-4` §23.3); "around mid-July 2027" invite-only launch (`PLAN-v2` §10); "set by the founder after the February visits", not before May 2027 [E] (F-23; `PRD-4` §23.0, §29) | **July 2027**, reviewed after the February visits (F-37(3)) |
| Reviewer timing | "By mid-Feb 2027" (F-10), then paused with no date (F-24) | Engaged in April 2027 (F-37(8)) |
| Hiring | No hiring until the founder says so (F-11); ops-staff toggle at 0 in the workbook (Guardrails §2) | Ops staff from July 2027 (F-37(5)); the workbook input still says 0 until FA-7 is done |
| Remote, pushes, package approvals | No remote or push (F-12); per-batch package approval (F-27, F-29); package hold (C-37) | In the founder's own setup: F-36 (pushes with CI, roadmap packages pre-approved within policy, preview deploys) |
| Merge order | The CEO merges before cross-review and QA, with fixes as follow-ups (C-26) | In the new setup the CEO merges after QA (F-36(2)) |
| STATUS and PRD after F-36, F-37 | STATUS, the README timeline and PRD-4 §23.0 don't yet show F-36 or F-37 (G1 "date set by the founder", "not before May 2027") | F-36 and F-37 win; those files need the update when the CEO next edits them |
| PRD-3 §19.1 DPDP row | "Our MVP launch (~May 2027) coincides with Phase III" | Public launch about Sep 2027 (F-07) |
| Kolkata visit dates | 18 Jan – 7 Feb in the first batch-1 drafts; weeks 3–5 (18 Jan – 7 Feb) in `PLAN-v2` §10 | Wed 27 Jan – Sat 6 Feb 2027 (F-28; applied per C-37) |
| Clinical and Bengali reviewers | "By mid-Feb 2027" (F-10; Sprint 1 plan); then paused (F-24) | Engaged in April 2027; still a G1 gate (F-37(8)) |
| Margins shown per line | "Every pass-through line shows its margin" (`PRD-3` §18.2 rule 2; `PLAN-v2` §5.1; PRD-2 Module L) | No margin figure until the founder sets a margin policy; "at cost plus our margin" (C-12, F-30); PRD lines to be tagged "once the founder sets a margin policy" in T-044's fix pass (C-42) |
| Server-side refusal fallback | "Enable server-side fallback" (`PRD-2` §11.5) | Spike only; beta use decided on spike evidence (C-05) |
| Model explanation text | `PRD-2` §11.7 shows a model-written `explain.text` | Hidden by default; headlines and assumptions from templates (C-18, C-20); the contracts folder wins over the PRD on engine detail |
| First response promise | "Coordinator call within 24h" (`PLAN-v2` §3); call-back "within [4] business hours" (old landing copy) | Founder replies by email within 2 business days (F-15) |
| Model inputs | "Pseudonymised inputs" (`PLAN-v2` §6.2) | Allow-listed structured fields for plans; chat text after best-effort redaction (F-13; `PRD-3` §15.4) |
| Interviews and week-6/week-10 gates | ~55 interviews and gates (`PLAN-v2` §10) | Optional, never blocking (N1) |
| Team and budget | Scenario 2 human team ≈ ₹70–112 L (`PRD-4` §24.2); `PLAN-v2` §7.2 ₹62–96 L | Agent-built plan 3 ≈ ₹0.49–0.51 Cr for 2027 [E] (`PRD-4` §24.0; Guardrails) |
| Lean vs full capital figures | ₹1.11 Cr vs ₹1.57 Cr (`Sprint-1/SPRINT-PLAN.md` D-1) | ₹1.18 Cr vs ₹1.63 Cr with a 3-month launch delay (Guardrails §1; Sprint 1 report). Both are in the Guardrails table; the difference is the delay setting |
| Phase 2 timing | Months 9–15 (`PLAN-v2` §4.2, §10) | Months 7–15 (`PRD-4` §23.4; the PRD wins over Plan v2) |
| Build plan versions | Contracts v1.1, 68 rule vectors (`05-build-plan.md` body) | Contracts v1.5, 90 vectors (planner README; C-42); the build plan's own header records the v1.3 amendment |
| `app/README.md` | Says contracts v1.4 are frozen | Resolved: `app/README.md` now names `contracts/v1.5.4/` and `evals/v1.4.1/` (C-50) |
| FA-1 | "Still open" (F-31, F-32; Sprint 3 report; older STATUS paragraphs) | Decided by F-33 (and C-42) |
| F-34 timing | Stop Sprint 4 after T-041 and continue it in the founder's setup (F-34 (2)) | Complete all of Sprint 4 here first, then move (F-35) |
| Sprint 4 task states | STATUS shows T-041 and T-044 "Running" | Resolved: STATUS updated at the Sprint 4 close; every Sprint 4 task done (C-50) |
| STATUS backlog | WP-12, WP-14, WP-15 "Need FA-9" | FA-9 is done (F-26); the real blocker is the package hold (C-37) |
| FA-5 and remotes | Incorporation "needed before … any remote or cloud account" (STATUS FA-5) | The founder approved a push to the founder's personal GitHub before incorporation (F-34) |
| Phase-0 hospital goal | ≥2 hospitals per hub signed by week 10, Fri 12 Mar 2027 (`Phase-0/01` header) | ≥1 per hub with verified data in March for G1; ≥2 per hub in Apr–May for launch (`Phase-0/README.md`; `PRD-3` §17.2a) |
| Handbook §5 | "current: `Sprint-1/` once planned" | Sprints 1–4 closed (C-50) |

---

## Appendix A. Where things live

| What | Where |
|---|---|
| File map and headline | `README.md` |
| Business plan (Plan v2) | `PLAN-v2-Full-Service.md` |
| Strategy, markets, personas, journey | `PRD-1-Strategy-and-Context.md` |
| Requirements and the AI Trip Planner (§11) | `PRD-2-Product-Requirements.md` |
| UX quality bar, architecture, data model, partners, business model, legal | `PRD-3-UX-Tech-Data-Partners-Legal.md` |
| MVP scope, roadmap (§23.0), team and budget, KPIs, risks, gates (§29) | `PRD-4-MVP-Plan-and-Operations.md` |
| Feature matrix, 62 screens, sample journey, backlog, decisions | `PRD-5-Appendices.md` |
| Agent handbook, status board, decision log | `ops/AGENT-HANDBOOK.md`, `ops/STATUS.md`, `ops/DECISIONS.md` |
| Task briefs, reports, QA reviews, sprint reports | `ops/briefs/`, `ops/reports/`, `ops/reviews/` |
| Agent role files | `.claude/agents/` |
| Phase 0 (partnerships, legal, research) | `Phase-0/` |
| Sprint 0 specs | `Sprint-0/` |
| Planner contracts v1.5 and eval set v1.4 | `Sprint-1/planner/`, `Sprint-1/planner/evals/` |
| Live spike runbook | `Sprint-1/planner/spike-runbook.md` |
| Planner UX note | `Sprint-1/design/planner-ux-notes.md` |
| Agent build plan (WP-01 to WP-27) and founder set-up checklist | `Sprint-1/engineering/05-build-plan.md`, `00-founder-setup-checklist.md` |
| API contract | `Sprint-2/api/` |
| Sprint plans | `Sprint-1/` to `Sprint-4/SPRINT-PLAN.md`; `Sprint-3/REPLAN-no-packages.md` |
| Code | `app/` (`app/README.md`; `app/docs/`) |
| Package list and policy | `app/docs/dependencies.md` |
| Planner API notes | `app/docs/planner-api.md` |
| Financial model and budget guardrails | `Finance/MedJourney-Financial-Model.xlsx`, `Finance/Sprint-1-Budget-Guardrails.md` |
| Design boards (canvas export) and Figma import routes | `design/README.md`, `design/canvas-source/`, `design/exports/` |
