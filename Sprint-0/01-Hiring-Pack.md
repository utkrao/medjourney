# Hiring Pack — the first product team

Sprint 0 · 23 Dec 2026. **This is now the critical path.** Every week without the team pushes the June launch back a week. Roles match PRD Part 4 §24.1 (Scenario 2).

---

## 1. Hiring plan

| Order | Role | Why this order | Target start |
|---|---|---|---|
| 1 | **AI engineer** (senior) | The planner is the core product and the riskiest build | Mid-Jan 2027 |
| 1 | **Product designer** (senior) | Brand and website quality bar; the design work feeds everyone else | Mid-Jan 2027 |
| 2 | **Founding full-stack engineer, backend-leaning** (tech lead) | Owns architecture, data model, security, payments, code review | Late Jan 2027 |
| 3 | **Full-stack engineer, frontend-leaning** | Website, planner UI, dashboard, CMS | Early Feb 2027 |
| 4 | QA engineer (0.5) | Test automation, accessibility, device matrix | Mar 2027 |

**The notice-period problem.** Employed engineers in India often have 30–90 day notice periods [H]. An offer made in January can mean a start in March–April, which breaks the June target. Mitigations:
- **contract or contract-to-hire** for the first 3 months (freelancers and people between jobs can start in 1–2 weeks);
- consider people serving short notice, or those who can buy out their notice;
- full-time conversion after the closed beta (April).

**You can run the technical interviews yourself.** You have an engineering background. For the AI engineer, bring a second technical reviewer you trust.

---

## 2. Before anyone starts (do these first)

| Item | Why |
|---|---|
| **Incorporate the company** (or at least sign contracts in a way counsel approves) | Contracts, IP assignment and payments need a legal entity |
| **IP assignment + confidentiality agreement** in every contract | All code, designs and content must belong to MedJourney from day one |
| **Contractor agreement** reviewed by counsel | Scope, payment, termination, data protection, no subcontracting without consent |
| Security baseline | Company accounts only; MFA everywhere; password manager; no patient data on personal devices; least-privilege access |
| Data-protection briefing | Health data rules (SPDI now, DPDP from 13 May 2027); synthetic data only until consent and hosting are in place |

---

## 3. Role descriptions

### 3.1 AI Engineer (senior) — owns the AI Trip Planner

**Mission:** build the planner that turns a few answers into an honest, complete medical journey plan, safely.

**First 90 days:**
- **Week 1:** the structured-output spike (Engine Spec §14).
- **S3:** engine v1.
- **S4:** internal alpha with eval set v1.
- **S6:** closed beta with hard gates passing.

| Must have | Nice to have |
|---|---|
| Shipped at least one LLM feature to production users | Health, fintech or other regulated-domain AI |
| Structured outputs / tool use, schema validation, retries | Claude API experience (structured outputs, prompt caching, effort tuning) |
| **Builds evals** and treats them as tests; understands hallucination failure modes | Bengali, Swahili or Arabic |
| TypeScript or Python in production; solid SQL | Streaming UIs (SSE) |
| Thinks about cost and latency per request | Prompt-injection defences |

**Red flags:** "the model will figure it out"; no evals; lets the model generate prices or dates.

**Paid take-home (≤ 4 h):** given a JSON CandidateSet (3 hospitals, 4 stays) and the `PlanComposition` schema, build a small script that:
- asks a model to pick options;
- validates IDs and blocks digits in text;
- runs 5 provided test cases, including one medical question that must be refused.

Deliverable: code + a short README of results and trade-offs.

### 3.2 Product Designer (senior) — owns brand, design system and website

**Mission:** make MedJourney look and feel like the most trustworthy name in medical travel.

**First 90 days:**
- **S0–S1:** brand direction → logo (after the name check) → Figma library from Design System v1 → website and planner UX.
- **S4–S6:** 5-user usability tests per major flow.

| Must have | Nice to have |
|---|---|
| Portfolio with **both** brand and product (web app) work | Healthcare, insurance, travel or fintech |
| Strong typography and layout; accessibility (WCAG 2.2 AA) in practice | Bengali typography; RTL experience |
| Design systems in Figma (tokens, variants, states) | Illustration; motion |
| Can write clear UX copy | Has run remote usability tests |

**Red flags:** only Dribbble-style shots; no states or edge cases; ignores accessibility.

**Paid take-home (≤ 4 h):** redesign the planner's **option card** and the **cost breakdown** for a non-technical caregiver on a phone, using Design System v1 tokens. Show default, loading and "Awaiting quote" states, and explain the choices in a short note.

### 3.3 Founding Full-Stack Engineer (backend-leaning, tech lead)

**Mission:** own the platform's architecture, data, security and money flows.

**First 90 days:**
- **Week 1:** repo, CI, India-region environments.
- **S0–S3:** data model v1 migrations; rules and cost engines; status machine.
- **S5–S7:** comms hub, quotes, payments, travel desk.

| Must have | Nice to have |
|---|---|
| 5+ years TypeScript/Node in production; PostgreSQL design | Payments or marketplaces; gateway webhooks |
| State machines, audit logs, role-based access | Health data; DPDP/GDPR-aware design |
| Security basics: secrets, MFA, encryption, OWASP | AWS/GCP India regions |
| Has led code review and made architecture decisions | Startup founding-team experience |

**Paid take-home (≤ 4 h):** implement the item status machine (Data Model §4) with transitions, a 409 on invalid moves and an audit event per change, plus tests.

### 3.4 Full-Stack Engineer (frontend-leaning)

**Mission:** a fast, accessible, professional website and planner UI.

**First 90 days:**
- **S1:** site shell + CMS.
- **S4:** planner intake, options and plan view.
- **S7:** dashboard.
- Throughout: Core Web Vitals and accessibility targets.

| Must have | Nice to have |
|---|---|
| Next.js (App Router) + React + TypeScript in production | Payload or another headless CMS |
| Performance (Core Web Vitals) and accessibility in practice | i18n with non-Latin scripts; RTL |
| Component libraries / Storybook; Playwright | SSE/streaming UIs |

**Paid take-home (≤ 4 h):** build the planner progress → options screen from a static JSON response: accessible, responsive at 360 px, with chips that use icon + text.

### 3.5 QA Engineer (0.5, from March)

Playwright end-to-end tests, visual regression, axe accessibility checks, device matrix (low-end Android, iOS Safari), and the payment and booking test plans.

---

## 4. Interview loop (all roles)

| Stage | Length | Who | Looks for |
|---|---|---|---|
| Screen | 30 min | Founder | Motivation, communication, availability and notice, rate |
| Deep-dive on past work | 60 min | Founder (+ reviewer for AI) | What *they* built, trade-offs, failures |
| Paid take-home | ≤ 4 h, paid ₹5,000–10,000 [E] | Candidate | Quality, judgement, README honesty |
| Take-home review | 45 min | Founder + reviewer | Can they explain and extend it? |
| References | 2 calls | Founder | Reliability, ownership |

**Scorecard (1–4 each):** craft · judgement on safety and quality · ownership · communication · speed. Hire only with ≥ 3 on safety and judgement.

## 5. Compensation (indicative, monthly, contract) [E — check the market]

| Role | Range | PRD budget assumption | Gap |
|---|---|---|---|
| AI engineer (senior) | ₹2.0–4.0 L | ₹1.5–2.2 L | **Likely short by ₹3–10 L over 6 months.** Close the gap with equity or more budget |
| Product designer (senior) | ₹1.5–2.5 L | ₹1.3–1.8 L | Small gap |
| Founding full-stack (senior) | ₹2.0–3.0 L + equity | ₹1.5–2.2 L | Equity expected for a founding role |
| Full-stack (mid-senior) | ₹1.5–2.2 L | ₹1.5–2.2 L | In range |
| QA (0.5) | ₹0.5–0.7 L | ₹0.4–0.6 L | In range |

**Sourcing:** referrals first. Then LinkedIn, Wellfound, Instahyre and Cutshort for engineers; Behance and Dribbble plus design communities for designers. Freelance marketplaces cost more but are fast.

## 6. Ready-to-post short version (edit before posting)

> **MedJourney (pre-launch) is hiring a founding team in India: AI engineer, product designer, full-stack engineers.**
> We're building a full-service medical travel company. An AI trip planner shows international patients their whole journey to treatment in India (hospital options, visa, flights, stay, recovery) with honest costs, and our team then runs it end to end. Safety and honesty come first: our AI never gives medical advice or invents prices.
> Contract to start in January–February 2027, with a path to a full-time and equity role. Remote-first, India time zone.
> Send your portfolio or GitHub and two sentences on the hardest thing you've shipped to [EMAIL].
