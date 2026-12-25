# MedJourney PRD — Part 2: Product Requirements

**Covers PRD sections 9–13** (functional requirements, plan editor, **AI Trip Planner**, managed booking, post-treatment care, tourism)
**Status: v0.4 · 23 Dec 2026.** Rewritten for the full-service model ([Plan v2](PLAN-v2-Full-Service.md)) with the **AI Trip Planner as the core product**. Replaces v0.1.

> **Sprint 4 revision (24 Dec 2026, T-044).** The label stays v0.4. Minimal edits so the text matches recorded decisions: WhatsApp and call-back only once someone is staffed to answer, and the I.1 targets tagged "once staffed" (F-15); trace-log inputs described as in Part 3 §15.4 (F-13). The single health-reminder text is still pending counsel (T17-m2); the catalogue's interim `ntc_health_detail_reminder.v2` ships until then (C-28). Fix pass (C-42): the per-line margin requirements (G-7, Module L) are tagged once the founder sets a margin policy (C-12). Every change is listed in `ops/reports/T-044.md`.

Tags: **[F]** fact · **[H]** hypothesis · **[E]** estimate · **[R]** recommendation · **[VERIFY]** · **[COUNSEL]**. Priority: **M**ust / **S**hould / **C**ould / **W**on't-in-MVP.

> **What changed from v0.1**
> - MedJourney now books and manages every non-clinical service: flights through an IATA-accredited partner, stays, transfers, interpreters and care. It is the patient's single point of contact with hospitals.
> - The **AI Trip Planner (§11)** is the front door and the largest build. Anyone can get a complete journey draft (hospital options, visa, flights, stay, treatment phase, recovery, post-treatment care, return, costs) in minutes. "Request this journey" turns it into a coordinated journey.
> - Inquiries come from all countries. Delivery runs from the Kolkata and Mumbai hubs, configured per country.
> - New modules: hospital communication hub (J), travel desk (K), quotes, payments and invoicing (L), and public website (M).

---

## 9. Detailed Functional Requirements

### 9.0 Global rules (apply to every module)

| ID | Rule |
|---|---|
| G-1 | Every itinerary item has exactly one **status**:<br>• Main path: `ESTIMATED` → `REQUESTED` → `QUOTED` → `RESERVED` → `CONFIRMED` → `COMPLETED`, plus `USER_BOOKED_EXTERNALLY`.<br>• Exit states: `CANCELLED`, `UNAVAILABLE`, `EXPIRED`, `NO_RESPONSE`.<br>Status changes only through defined transitions.<br>`CONFLICT`, `NEEDS_COORDINATOR`, `UNSCHEDULED`, `UNSELECTED` and `VISA_REJECTED` are **flags**, not statuses. In patient-facing copy, "Pending" means `REQUESTED` or `QUOTED`. |
| G-2 | Every status other than `ESTIMATED` needs a **source**: provider name, contact, timestamp and evidence reference. |
| G-3 | The platform never states clinical suitability, treatment necessity, recovery duration or fitness to travel in its own voice. Clinical statements appear only as **attributed provider statements**, with a date. |
| G-4 | Every page showing AI-generated content carries an AI label and "Draft — not confirmed" until a coordinator confirms the items. |
| G-5 | All staff access to sensitive data is consent-checked and written to the audit log. |
| G-6 | Every price shows currency, validity date, inclusions/exclusions, and a confidence label:<br>• `PROVIDER_QUOTED`<br>• `PROVIDER_INDICATIVE`<br>• `PARTNER_RATE_CARD`<br>• `RANGE_FROM_HISTORY`<br>• `PLATFORM_ESTIMATE`<br>• `UNKNOWN`<br><br>**Hospital prices are never `PLATFORM_ESTIMATE` or AI-generated.** They are `PROVIDER_QUOTED`, `PROVIDER_INDICATIVE` (a range the hospital itself supplied, logged with its source), or `UNKNOWN` ("Awaiting quote", excluded from totals).<br>**Airline fares** from a live search are `PROVIDER_INDICATIVE` (not held) until ticketed; without a live search they are `RANGE_FROM_HISTORY`. |
| G-7 | No dark patterns. Fees and margins are disclosed before any request is submitted or any payment is taken (margins: once the founder sets a margin policy, C-12). |
| G-8 | **Clinical messages come only from the hospital, in writing, and are passed on verbatim.** Translations are done by qualified interpreters and stored alongside the original with the translator's ID. Coordinators and AI never paraphrase clinical content. |
| G-9 | **Nothing is booked or charged from an AI plan.** Booking happens only after coordinator confirmation, a full-journey quote the patient accepts, and payment (§12). |
| G-10 | **Country configuration** drives visa route, attendant limits, lead times, language, currency, payment methods, legal flags and the hold list. No country rule is hard-coded. |
| G-11 | **Every number shown to users comes from the cost engine or a provider record**, never from LLM-generated text (§11.5). |
| G-12 | Every user-facing surface meets the **design quality bar** in Part 3 §14.0. |

### 9.1 Module map

| Module | Name | MVP | Section |
|---|---|---|---|
| A | Accounts, travellers and consent | M | below |
| B | Treatments, destinations and hospital directory | M | below |
| C | Plan editor and step-by-step mode | M | §10 |
| **D** | **AI Trip Planner (core product)** | **M** | **§11** |
| E | Journey dashboard | M | below |
| F | Managed booking | M | §12 |
| G | Post-treatment care | M | §13 |
| H | Tourism | W | §13A |
| I | Admin and operations console | M | below |
| J | Hospital communication hub | M | below |
| K | Travel desk | M | below |
| L | Quotes, payments and invoicing | M | below |
| M | Public website and content | M | below |

---

### Module A — Accounts, Travellers and Consent

**Primary users:** patient, caregiver. **Problem solved:** minimal identity and consent management that supports caregiver-led journeys and anonymous planning.

| Field | Spec |
|---|---|
| **MVP priority** | **M**: email auth, profile, travellers, consents, account deletion, claiming an anonymous plan · **S**: journey history · **C**: social login |
| **User stories** | • As a visitor, I want to plan without an account, and keep my plan when I sign up.<br>• As a caregiver, I want to create a journey for someone else and record their authorisation.<br>• As a user, I want to add my attendant as a traveller so their flights, visa and stay are planned.<br>• As a user, I want to delete my account and data.<br>• As a user, I want to choose which medical details staff and providers see. |
| **Functional requirements** | **FA-1** Email + password or magic-link sign-up with email verification.<br>**FA-2** Role: *I am the patient* / *I'm arranging for someone else*.<br>**FA-3** Country of residence, nationality, preferred language and time zone. **UI languages: English and Bengali at launch; Swahili, Arabic (RTL), Russian and French later.**<br>**FA-4** Minimal patient profile.<br>**FA-5** **Traveller profiles** (patient and 0..n attendants): name, age band, relationship, mobility needs. Passport details are collected **only at the booking step** (Module K).<br>**FA-6** Emergency contact, required before any item reaches `RESERVED`.<br>**FA-7** Consent centre.<br>**FA-8** Edit profile; journey history; **delete account** (request → 7-day cooling-off → hard delete or anonymise per retention policy).<br>**FA-9** Sessions and device list (S).<br>**FA-10** **Anonymous planner sessions** (§11.2) are claimed into the account on sign-up with no loss of data. |
| **Required fields (MVP)** | Email, password or magic link, role, country of residence, nationality, preferred language, first name. |
| **Do not collect in MVP** | Passport scans (details only, at booking), full medical history, payment card data (gateway only), government IDs, unless a specific consented step needs them. |
| **Consents (granular)** | **C1** Terms and privacy notice (required).<br>**C2** Processing of health information to coordinate my journey.<br>**C3** Share my inquiry with named hospitals (per hospital).<br>**C4** Share medical documents with named hospitals (per document).<br>**C5** Cross-border transfer notice.<br>**C6** Marketing (optional).<br>**C7** Caregiver authorisation.<br>**C8** **Planner notice**: what the AI planner processes and that medical details should not be typed into it (accepted before the first chat message, logged even for anonymous sessions).<br>**C9** **Share booking data** (traveller and passport details) with the travel agent, airlines, stays and cab operators, per booking.<br>**C10** **Share the hospital's discharge and care plan** with named care providers.<br>Each consent can be withdrawn and is timestamped. |
| **Business rules** | Under-18 patients need a caregiver account and a guardian record. Withdrawing C2 stops processing, creates a staff task to notify recipients, and offers deletion. |
| **Validation** | Email verified; password ≥10 characters with breach check; phone in E.164; ISO country list; consent text version must match the current version at acceptance. |
| **Acceptance** | **AC-A1** A visitor who registers and confirms their email lands on onboarding.<br>**AC-A2** A caregiver without recorded patient consent cannot upload documents or send a hospital inquiry.<br>**AC-A3** After C2 is withdrawn, a staff task exists within 24h and no new provider request can be sent.<br>**AC-A4** A deletion not cancelled during cooling-off completes within 30 days after it [E — confirm with counsel]. Partners are notified, and only records the retention schedule marks as legally required remain.<br>**AC-A5** An anonymous plan created before sign-up appears unchanged in the new account. |

---

### Module B — Treatments, Destinations and Hospital Directory

**Problem solved:** orientation, a verified hospital shortlist, and the verified data the planner depends on.

**Treatment scope [R]**

| Category | MVP |
|---|---|
| **Elective orthopaedics** (knee/hip replacement, ACL, arthroscopy, spine where a partner accepts it) | **Launch specialty**: full planner support with procedure protocols |
| Other planned specialties (e.g. cardiac, oncology review, ophthalmology, bariatric) | **Case by case** through a coordinator, if a network hospital accepts the case. The planner builds logistics with the hospital plan marked TBD |
| Dental / cosmetic / health check-ups | Later |
| Fertility/IVF | Phase 2+ after counsel; **surrogacy never** (foreigners barred, Surrogacy Act 2021) |
| Organ transplant | **Won't**. THOTA restrictions on foreign recipients |

| Field | Spec |
|---|---|
| **MVP priority** | **M**: treatment pages; destination pages (Kolkata, Mumbai); hospital directory (3–5 verified hospitals per hub); procedure protocols; quote request · **S**: side-by-side comparison · **W**: reviews |
| **Functional requirements** | **FB-1** Treatment pages in plain, *non-prescriptive* language, reviewed by a clinician, each marked "General information, not medical advice".<br>**FB-2** Destination pages: airport, flight connections by source country, stay areas, climate, practical tips.<br>**FB-3** Verified hospital profile: legal name, address, hub, NABH/JCI status with **verification date and source link**, departments, languages, services, MHA visa-portal registration (internal), listed doctors with registration numbers **only if provided and verified**, and the hospital's own package inclusions/exclusions.<br>**FB-4** Comparison of 2–3 hospitals using identical fields. Missing data shows "Not provided" and is never filled by AI.<br>**FB-5** **Quote request** to up to 3 hospitals (from a plan or directly), sent through the hospital communication hub (Module J).<br>**FB-6** Consult request (teleconsult or in-person window).<br>**FB-7** "I don't know which hospital" path: the coordinator shortlists, and the patient approves before any data is shared.<br>**FB-8** **Procedure protocols**: for each hospital and procedure, hospital-supplied ranges for pre-op days, inpatient nights, recommended stay in the city before travel, and follow-up schedule. Each carries its source, date and the clinician or desk that supplied it. The planner (§11) uses only these; with none, it shows a labelled planning buffer. |
| **Business rules** | **BR-B1** Neutral ordering. No "best" ranking or suitability statements.<br>**BR-B2** A hospital is published only after the verification checklist (Part 3 §17.3) is complete.<br>**BR-B3** At most 3 hospitals per quote request.<br>**BR-B4** `QUOTED` only on a written hospital response, with the attachment kept.<br>**BR-B5** Quote expiry is mandatory; expired quotes become `EXPIRED`.<br>**BR-B6** Urgent keywords (chest pain, bleeding, stroke, suicidal ideation, etc.) trigger an **urgent-care banner** and a coordinator alert.<br>**BR-B7** A procedure protocol older than 6 months is flagged stale and shown with a warning. |
| **Validation** | PDF/JPG/PNG ≤15 MB with malware scan; at most 3 hospitals; consent mandatory. |
| **Acceptance** | **AC-B1** A profile without a verification record cannot be published.<br>**AC-B2** Comparison never shows provider fields that weren't supplied.<br>**AC-B3** A request can't be submitted without C2/C3.<br>**AC-B4** A quote request creates an ops task within 1 minute and a "Requested — not yet confirmed" email.<br>**AC-B5** Every protocol value the planner uses traces to a stored source. |

---

### Module C — Plan Editor and Step-by-Step Mode → §10

### Module D — AI Trip Planner (core product) → §11

### Module E — Journey Dashboard

| Field | Spec |
|---|---|
| **MVP priority** | **M** |
| **User stories** | • As a patient, I want to see my next required action.<br>• As a caregiver, I want to see what's confirmed and what isn't.<br>• As a patient, I want my flight details, hospital messages, payments and care plan in one place. |
| **Functional requirements** | **FE-1** Header: journey name, treatment (as stated by the patient), hub, date window with confidence, named coordinator.<br>**FE-2** One **next required action** card at the top.<br>**FE-3** Day-by-day timeline with statuses.<br>**FE-4** Treatment panel (hospital-confirmed items only).<br>**FE-5** **Travel:** flights booked by MedJourney (PNR, times, baggage, assistance requests, fare rules), stay, transfers, interpreter.<br>**FE-6** Budget: Estimated / Quoted / Confirmed / Paid, with totals and range.<br>**FE-7** Documents.<br>**FE-8** Notifications and change log.<br>**FE-9** Support: message; WhatsApp and call-back only once someone is staffed to answer (F-15).<br>**FE-10** Conflict banner.<br>**FE-11** Share or print the itinerary as a PDF (expiring link).<br>**FE-12** **Hospital messages** (Module J), patient view.<br>**FE-13** **Payments and invoices** (Module L).<br>**FE-14** **Care plan** (Module G).<br>**FE-15** **Pre-departure checklist** (visa, documents, packing for post-op travel, arrival card). |
| **Business rules** | Only `CONFIRMED` items count as confirmed spend. Coordinator changes are versioned and show what changed and why. |
| **Acceptance** | **AC-E1** A change to the confirmed hospital date recalculates and displays every affected item within 5 seconds.<br>**AC-E2** Budget totals reconcile with the itemised list in every view.<br>**AC-E3** Usable at 360px width on 3G (critical path under 150 KB [E]). |

#### E.1 Adaptive itinerary and conflict surfacing

**Structure.** The itinerary is a dependency graph of *anchors* and *dependents*.
- **Anchors** are facts only a third party can set: hospital appointment and procedure dates, visa decision, discharge date, clinician travel clearance, ticketed flight times.
- **Dependents** (stays, transfers, interpreter hours, follow-up transport, care visits, unticketed flights) store **offsets from an anchor**.

When an anchor changes, the rules engine (D1–D20, §11.6) recomputes every dependent and marks what broke.

| Level | Example | UI treatment |
|---|---|---|
| Blocking | Return flight before clinician clearance; nights with no stay; pickup without flight details within 48h | Red banner and inline marker; "Next action" switches to resolving it; coordinator task created |
| Warning | Interpreter hours don't cover a new appointment; quote expires within 7 days; budget exceeded | Amber marker under "Needs attention" |
| Info | Hotel rate changed within the quoted range | Change log only |

**Surfacing rules**
1. One banner summarises the change, e.g. "3 items affected by your new surgery date", with a **Review changes** action.
2. Each affected item shows before → after and offers *Ask coordinator*, *Choose alternative* or *Accept*.
3. Nothing confirmed is auto-cancelled.
4. Acknowledgements are logged.
5. Status is never shown by colour alone.

### Module F — Managed Booking → §12

### Module G — Post-Treatment Care → §13

### Module H — Tourism → §13A (**Won't in MVP**)

### Module I — Admin and Operations Console

| Field | Spec |
|---|---|
| **Primary users** | Coordinator, travel desk, care coordinator, ops lead, admin, data editor |
| **MVP priority** | **M** |
| **Functional requirements** | **FI-1** Journey pipeline: New → Planning → Hospital requested → Quoted → Full quote sent → Paid → Booking → Pre-departure → In India → Recovery → Returned → Follow-up → Closed / Closed-lost, with SLA timers.<br>**FI-2** Journey detail: itinerary editor, evidence, version history.<br>**FI-3** Provider request builder with templates and secure reply link (Module J).<br>**FI-4** Tasks with due dates.<br>**FI-5** Incidents with severity.<br>**FI-6** Partner directory (hospitals, stays, cabs, interpreters, care providers, travel agent) with verification checklist and performance fields.<br>**FI-7** Consent-aware document viewer (a reason is required and logged).<br>**FI-8** Analytics: funnel by country, planner usage, response times.<br>**FI-9** Audit log viewer.<br>**FI-10** RBAC roles: Admin, Coordinator, Travel desk, Care coordinator, Data editor, Clinical advisor (limited read), Analyst.<br>**FI-11** **Planner review queue**: AI plans flagged for review, and every plan during closed beta (§11.11).<br>**FI-12** **Planner data management**: hospitals, procedure protocols, stays, transfer and interpreter rate cards, care-provider rate cards, visa playbooks, countries, hubs, FX. Every record carries source, verified date and owner, and a stale-data report flags anything out of date.<br>**FI-13** Travel desk queue (Module K).<br>**FI-14** Care queue (Module G).<br>**FI-15** **Coordinator copilot** (§11.10). |
| **Business rules** | Coordinators see assigned journeys or the shared queue. Medical documents need a break-glass reason when not assigned.<br>Provider secure reply links are:<br>• single-use per request;<br>• bound to the provider's verified email;<br>• expire after 7 days [E];<br>• gated by an emailed one-time code before any document opens;<br>• limited to the minimum data for that request. |
| **Acceptance** | **AC-I1** Every view of a medical document produces an audit event (user, time, reason, document).<br>**AC-I2** A provider reply through the secure link sets `QUOTED` and notifies the coordinator within 1 minute.<br>**AC-I3** A planner data record without a source and verified date can't be saved as active. |

#### I.1 Human-in-the-loop operating model

*Once staffed (F-15): the SLAs, coverage and response times in I.1 are targets for a staffed team. Until then the founder answers enquiries by email within 2 business days (`[REPLY_TIME]`) and reviews every closed-beta plan (§11.11).*

| Decision point | Who decides | Software role (MVP) | SLA [E], once staffed (F-15) | Escalates to |
|---|---|---|---|---|
| Inquiry or plan-request triage | Coordinator | Queue, completeness check, urgent flag | First response ≤4 business hours | Ops lead if urgent |
| AI plan review (closed beta: every plan; later: flagged plans) | Coordinator | Review queue, diff of AI vs edits | ≤1 business day | Ops lead for complex cases |
| Hospital shortlist shared | Coordinator proposes, **patient approves** | Consent gate per hospital | ≤1 business day | — |
| Provider request sent and chased | Coordinator | Templates, reply link, timers | Chase at 24h, escalate at 48h | Ops lead → alternate provider |
| Full-journey quote issued | Coordinator; ops lead approves any discount | Quote builder, margin check | ≤1 business day after hospital estimates | Founder |
| Ticketing | Travel desk, after payment | Booking record, fare rules, C9 check | Same day after payment | Ops lead |
| Any item → `CONFIRMED` | Coordinator or travel desk, with evidence | Blocks without evidence | Same day | — |
| Care arrangement | Care coordinator, **only from the hospital's written plan** | Care plan module | ≤1 business day after discharge plan | Hospital desk |
| Clinical question | **Hospital clinician** | Refusal route + hospital thread | Routed ≤2h in business hours | Hospital desk; clinical advisor for process issues |
| Change/disruption re-plan | Coordinator proposes, patient accepts | Recompute, tasks | Blocking ≤4h; warning ≤1 day | Ops lead |
| Incident | Coordinator on duty | Incident record | Per severity | Ops lead → founder → hospital/emergency services |
| Refund/goodwill | Ops lead | Policy reference | ≤3 business days | Founder |

**Coverage.** Business hours (IST, 6 days) for pre-trip work. **24×7 on-call for every patient in India.** Follow-up after return happens in business hours, with urgent symptoms routed straight to the hospital.

**Incident severity matrix**

| Sev | Definition | Example | Response |
|---|---|---|---|
| 1 | Risk to life or health; patient or attendant stranded or unreachable | Emergency outside hospital; no accommodation at night; patient missing | Immediate (≤15 min): emergency services/hospital first, then founder |
| 2 | Service failure affecting treatment or travel | Pickup no-show on surgery day; missed flight from our error; interpreter absent at consent discussion | ≤1h; backup partner |
| 3 | Disruption without immediate harm | Date shift, schedule change, delayed quote | ≤4 business hours |
| 4 | Question or minor issue | Document request, invoice query | ≤1 business day |

---

### Module J — Hospital Communication Hub

**Problem solved:** MedJourney is the patient's single point of contact with each hospital, without ever becoming a clinical intermediary.

| Field | Spec |
|---|---|
| **MVP priority** | **M** |
| **Functional requirements** | **FJ-1** One thread per patient per hospital, holding requests, records sent (with consent scope), estimates, appointment confirmations, admission and discharge papers, billing questions and follow-up messages.<br>**FJ-2** Hospitals reply by email or secure reply link; replies are parsed into the thread with attachments.<br>**FJ-3** Clinical content is stored **verbatim**. A translation, if needed, is a separate field with the translator's ID and date (G-8).<br>**FJ-4** Patient view shows hospital messages in full, labelled "From [Hospital], [date]", with any translation alongside.<br>**FJ-5** Message templates for non-clinical requests: scheduling, documents, invoice clarification, visa letter.<br>**FJ-6** SLA timers per message type.<br>**FJ-7** Structured capture: estimates → `quotes`; dates → anchors; discharge plan → care plan (Module G). |
| **Business rules** | Coordinators can't edit a hospital message after it's logged. A clinical question from a patient is forwarded to the hospital in the patient's own words, translated by an interpreter, and never answered by MedJourney. |
| **Acceptance** | **AC-J1** A hospital reply appears in the patient's view within 5 minutes of logging, with original and translation.<br>**AC-J2** Hospital message records have no edit path, only appended corrections. |

### Module K — Travel Desk

**Problem solved:** MedJourney books and manages the patient's and attendants' travel (Plan v2, decision D4).

| Field | Spec |
|---|---|
| **MVP priority** | **M** (manual ticketing on the partner agent's portal) · **Phase 2**: API booking |
| **Functional requirements** | **FK-1** Flight request created from the accepted plan: travellers, origin airport, hub airport, date windows, cabin, flexibility, assistance needs.<br>**FK-2** Fare options entered by the travel desk from the partner portal (or a fare-search API, §11.4) with fare rules, baggage and change fees.<br>**FK-3** Ticketing only after payment and C9 consent. The booking record holds PNR, segments, ticket numbers, issuing agent and status.<br>**FK-4** **Assistance:** wheelchair service requests (e.g. WCHR/WCHS/WCHC) and a MEDIF check task where the airline requires medical clearance.<br>**FK-5** **Return flight** stays `UNSCHEDULED` (or booked on a flexible fare with change expected) until clinician clearance is logged (D12).<br>**FK-6** Change log; schedule-change alerts entered manually in the MVP.<br>**FK-7** Other travel modes (bus, rail, road) recorded with the same model, e.g. Bangladesh→Kolkata.<br>**FK-8** **Wave-4 residents** (US/UK/EU/Canada/Australia): flights are shown as estimates only, the patient books, and the item is `USER_BOOKED_EXTERNALLY` (D20). |
| **Business rules** | Collect before ticketing. No credit. Flexible fares preferred for the return leg. |
| **Acceptance** | **AC-K1** A ticket can't be marked `CONFIRMED` without a PNR, ticket number and payment record.<br>**AC-K2** A return flight can't be confirmed for a date before the logged clinician clearance. |

### Module L — Quotes, Payments and Invoicing

| Field | Spec |
|---|---|
| **MVP priority** | **M** |
| **Functional requirements** | **FL-1** **Full-journey quote** generated from the plan and confirmed provider data:<br>• hospital estimates, each labelled "pay the hospital directly";<br>• package service fee (Essential or Complete);<br>• pass-through lines (flights, stays, transfers, interpreter, care) at cost plus a disclosed margin (once the founder sets a margin policy, C-12);<br>• validity date.<br>**FL-2** Patient accepts online; the version is locked.<br>**FL-3** **Payment links** through a PA-CB inward gateway in foreign currency, with deposit and balance schedule.<br>**FL-4** Invoices separate the fee lines from the pass-through lines (Part 3 §19, GST/FEMA).<br>**FL-5** Refunds follow policy: fee per T&Cs, travel per supplier and airline rules.<br>**FL-6** Sanctions and fraud screening through the gateway; hold-list countries are blocked (G-10).<br>**FL-7** "Pay hospital charges only to the hospital's own verified account" guidance on every quote. |
| **Business rules** | MedJourney never collects hospital bills (decision D3). Margins are visible as line items once the founder sets a margin policy (C-12). Price tests (Plan v2 §5.1) run as configured variants per quote. |
| **Acceptance** | **AC-L1** The quote total equals the sum of its lines.<br>**AC-L2** A hospital line can't be added to a MedJourney invoice.<br>**AC-L3** Payment status updates within 1 minute of the gateway webhook. |

### Module M — Public Website and Content

**Problem solved:** a professional, trustworthy front door that turns visitors into planner users. Design quality bar: Part 3 §14.0.

| Field | Spec |
|---|---|
| **MVP priority** | **M** |
| **Pages** | **M:**<br>• Home, with the planner entry in the hero<br>• Plan my journey (planner)<br>• Treatments and treatment detail<br>• Destinations (Kolkata, Mumbai)<br>• Hospitals and hospital profiles<br>• Pricing (packages, what's included, what isn't)<br>• How it works<br>• Trust and safety: how we verify, the responsibility table, privacy<br>• About (team and advisors, once agreed)<br>• Help/FAQ<br>• Contact<br>• Legal: terms, privacy, refund, grievance officer<br><br>**S:** Country guides (visa and travel for each source country); stories (consented only) |
| **Functional requirements** | **FM-1** Headless CMS for non-engineers to edit pages, FAQs, country guides and treatment content, with draft, review and publish states and a clinical-review flag on medical pages.<br>**FM-2** SEO: server-rendered pages, sitemaps, hreflang per language, structured data (Organization, BreadcrumbList, FAQPage), canonical URLs.<br>**FM-3** Lead capture: the planner and the email enquiry form; WhatsApp click-to-chat and a call-back form only once someone is staffed to answer (F-15). No long forms on marketing pages.<br>**FM-4** Analytics with consent: funnel visit → planner start → plan generated → plan requested → paid. No third-party trackers on pages with health data.<br>**FM-5** Cookie consent that meets Indian law and the target markets' rules.<br>**FM-6** Claims register: every public claim (accreditation, prices, numbers) links to its source record. |
| **Acceptance** | **AC-M1** Key pages meet the §14.0 performance and accessibility thresholds in CI.<br>**AC-M2** A content editor can publish a country guide without an engineer.<br>**AC-M3** No page uses "best", "No. 1", "guaranteed" or an unverifiable figure (lint rule against the claims register). |

---

## 10. Plan Editor and Step-by-Step Mode (Module C)

**Purpose.** Every AI plan is fully editable, and users who prefer a form can build the same plan step by step. Both write to **one itinerary model**, so switching never loses data.

| Field | Spec |
|---|---|
| **MVP priority** | **M**: item edit, lock, remove, add; step-by-step mode · **C**: drag-and-drop |
| **User stories** | • As a patient, I want to change the hotel or dates in my AI plan and see the cost update.<br>• As a caregiver, I want to add a second attendant.<br>• As a patient, I want to leave dates undecided. |

### 10.1 Step-by-step mode

| Step | Content | Required | Notes |
|---|---|---|---|
| 1 Treatment and hub | Procedure (or "not sure"); hub suggested from country; hospital(s) | Procedure or "not sure" | Can proceed with "Hospital not chosen" |
| 2 Dates | *Exact* / *Window* / *Not sure yet* | Mode | Stores `date_confidence` |
| 3 Travellers | Patient + attendants (age band, mobility) | Count | Passport details later |
| 4 Visa | Route for nationality (e-Medical / paper / in-person), lead time, checklist | Auto | Guidance, not advice |
| 5 Flights | Departure airport; cabin; flexibility; assistance | Departure | **We book.** Wave-4 residents book themselves |
| 6 Stay | Pre-treatment, near hospital, recovery; attendant room; accessibility | Optional | Partner stays |
| 7 Local transport | Airport pickup, daily hospital transfers, return drop | Optional | Partner cabs |
| 8 Interpreter | Language and hours | Optional | Auto-suggested when the language differs |
| 9 Care package | Essential or Complete; care preferences | Tier | Care items are "to be confirmed from the hospital's discharge plan" |
| 10 Review | Itinerary, costs, uncertainties, fee disclosure | — | "Request this journey" |

### 10.2 Behaviour

- **Autosave**, resume on any device. Progress shows completeness, not confirmation.
- **Live itinerary** panel (right side on desktop, drawer on mobile).
- **Every edit runs the rules engine and cost engine**, the same ones the planner uses (§11).
- Add, remove or **lock** any item. Locked items survive AI regeneration.
- "**Ask AI to fix this**" on any conflict asks the planner for a resolution that respects locked items.

### 10.3 Unknown dates and recovery durations

1. **Window mode:** the hospital date is `TBD within window`.
2. **Relative scheduling:** dependents store offsets, so they recompute when anchors arrive.
3. **Recovery duration is never invented.** Sources in order:
   - (a) the hospital's procedure protocol (FB-8), attributed;
   - (b) otherwise a planning buffer (default 3 days on top of hospital-stated nights), labelled *planning buffer, not medical advice*, with an illustrative scenario table (e.g. 10 / 14 / 21 nights).
4. **Flexible fares** are recommended for the return leg.
5. The return flight is `UNSCHEDULED` until the clinician clears travel (D3/D12).

### 10.4 Validation (key)

**Dates**
- Arrival ≥ today + visa lead time (D14).
- Stay covers every night (D2).
- Return after clinician clearance (D12).

**Travellers and visas**
- Attendants ≤ the nationality's limit: e-Medical Attendant visa max 2; Bangladesh gratis e-Medical scheme up to 3 (D15).
- More than 5 travellers triggers coordinator review.
- Nationalities without e-visa eligibility (e.g. Nigeria, Ethiopia, Tanzania) get the paper Medical visa route with its lead time.
- Somali nationals get the in-person route (Addis Ababa/Nairobi).
- Visa validity is configurable, because official sources conflict (1 year vs 60 days).

**Hospital**
- The chosen hospital must be registered on the MHA Medical & Ayush Visa Portal before the visa step can proceed.

### 10.5 Acceptance

- **AC-C1** Removing a hotel night recalculates cost and warns if a recovery gap appears.
- **AC-C2** A journey with "Not sure yet" dates saves and submits with all costs as ranges.
- **AC-C3** State restores on another device.
- **AC-C4** Switching between AI and step-by-step keeps every item and its `edited_by`.

---

## 11. AI Trip Planner (Module D) — the core product

### 11.0 Purpose and principles

The planner turns a few answers into a **complete, honest, editable medical journey plan**, then converts it into a coordinated journey. It covers:
- hospital options in a hub;
- visa route and timeline;
- flights;
- stay;
- local transport;
- interpreter;
- the treatment phase, as the hospital defines it;
- recovery and post-treatment care;
- return;
- follow-up;
- costs.

It is the main thing visitors use on the website, and the largest development effort.

**Principles (non-negotiable)**
1. **Retrieval only.** Hospitals, prices, protocols, partners and rules come from the verified database. The model **chooses among** retrieved candidates and **writes language**. It never originates facts.
2. **Numbers come from code** (G-11). The model's text refers to costs with placeholders resolved by the cost engine.
3. **Deterministic feasibility.** Dates and dependencies are computed and validated by the rules engine, not the model.
4. **Honest uncertainty.** Every item carries status, confidence, source and last-verified date.
5. **No medical advice.** Clinical questions are refused politely and routed to the hospital through a coordinator.
6. **Draft until confirmed.** Nothing is booked from a plan (G-9).

### 11.1 Users and entry points

| User | Entry | Account needed? |
|---|---|---|
| Visitor | Website hero "Plan my journey", treatment and destination pages, country guides | **No** for a first draft (rate-limited); **yes** to save beyond the session, share, or request the journey |
| Patient / caregiver | Dashboard "New plan", or editing an existing plan | Yes |
| Coordinator | Console copilot (§11.10) | Staff account |

### 11.2 Inputs

| Input | Required | Notes |
|---|---|---|
| Departure country and city/airport | **Yes** | Drives hub suggestion, flights and visa |
| Nationality | **Yes** (defaults to country of residence) | Drives the visa route |
| Procedure from the catalogue, or "not sure" | **Yes** | "Not sure" gives a logistics plan with the hospital plan TBD and a prompt for a hospital opinion |
| Travellers: patient + attendants (age band, mobility needs) | **Yes** | |
| Timing: exact / window / flexible | **Yes** (mode) | |
| Budget and currency | Optional (prompted) | Without it, the planner shows options across price levels |
| Preferred hub or hospital | Optional | Verified list only |
| Priorities | Optional | Earliest date / lowest estimated cost / specific accreditation / language |
| Stay preferences | Optional | Near hospital, kitchen, accessible, dietary |
| Package preference | Optional | Essential or Complete |
| Plan language | Optional | Defaults to UI language (English/Bengali at launch) |

**Never asked for by the planner:** names, contact details, passport data, medical documents or symptom descriptions. If a user types them into chat, they are masked or removed before the model on a best-effort basis (F-13).
- Chat input passes through a **redaction pre-processor** that masks contact details, document numbers and names by pattern before the text reaches the model. Redaction is best-effort, so the planner asks users not to type these details (F-13; Part 3 §15.4). Plan building itself sends structured fields only.
- Health detail typed into chat triggers a polite reminder (consent C8); listed health terms are removed before the model (best-effort, F-13).

**Anonymous sessions:** limited to 3 plans per device per day [E], with bot protection. Stored for 30 days unless claimed by sign-up.

### 11.3 Conversation design

- **Hybrid intake:** a short form (the required inputs) plus chat for preferences and questions. At most **3 clarifying questions** before the first draft; otherwise the planner proceeds with listed assumptions.
- **Staged progress** while generating, e.g. "Checking verified hospitals in Mumbai… Working out visa timing… Pricing stays…". The first visible progress appears within 2 seconds.
- **Output:** up to **3 options** (by hospital, or by priority: earliest, lowest estimated cost, balanced), each with a day-by-day timeline, cost breakdown with confidence labels, what's confirmed vs estimated, and next steps.
- **Follow-up chat:**
  - "Make it cheaper", "Move it to May", "Add my son", "Show a stay with a kitchen" → targeted regeneration that respects locked items.
  - Logistics questions (visa, flights, stay, what's included) are answered from the knowledge base.
- **Refusal route:** "Is this surgery right for me?", "When can I fly after surgery?", medication or symptom questions →
  > "That's a question for your surgeon. When you request this journey, we'll send it to the hospital and pass you their written answer word for word."
- **Tone:** calm, precise, warm and professional. No hype or superlatives. Plain language, reading grade ≤8.
- **Languages:**
  - English and Bengali at launch; Swahili, Arabic, Russian and French later.
  - Plan facts are language-independent. Only text is generated per language.
  - Human-reviewed glossaries hold medical and visa terms.

### 11.4 Architecture and pipeline (details in Part 3 §15.3)

```
Form + chat → Redaction → Normaliser → Eligibility & safety screen
  → Retrieval tools (verified DB) → Skeleton builder (anchors + offsets per hub/procedure)
  → Option generator (≤3 candidate sets) → LLM composition (structured output: selections + text with placeholders)
  → Validator (schema, ID whitelist, rules D1–D20, forbidden claims, no raw numbers)
  → Cost engine (fills every number) → Labeller (status/confidence/source) → Review router → Render (stream)
```

**Retrieval tools:**
- `search_hospitals(hub, procedure)`
- `get_procedure_protocol(hospital, procedure)`
- `get_stays(hub, near, accessibility)`
- `get_transfer_rates(hub)`
- `get_interpreters(hub, language)`
- `get_care_options(hub, procedure)`
- `get_visa_route(nationality)`
- `get_flight_estimates(origin, hub_airport, window, pax)`
- `get_fx(currency)`
- `get_package_prices(tier)`

All return verified records with IDs, sources and dates. There is no open web access at runtime.

**Flight estimates:**
- Primary source: a fare-search API (e.g. the partner agent's B2B API or a flight-offers API [VERIFY availability, terms and caching rules]), labelled `PROVIDER_INDICATIVE`.
- Fallback: cached historical ranges labelled `RANGE_FROM_HISTORY`.
- Fares are never presented as held.

### 11.5 Model and API usage [R]

| Aspect | Specification |
|---|---|
| Model | **Claude Opus 5.5** (`claude-opus-5-5`) through the Claude API, behind a provider-agnostic wrapper. Revisit only on measured evidence |
| Reasoning | Adaptive thinking (it can't be disabled on Opus 5.5). **Effort per route**, tuned on the eval set:<br>• `low` for chat turns and clarifying questions;<br>• `medium` (the default) or `high` for full plan composition. |
| Output control | **Structured outputs** (`output_config.format` with a JSON schema) for plan composition. Retrieval tools defined with `strict: true`. Forced `tool_choice` isn't available on Opus 5.5, so use `auto` plus prompt steering and validation |
| Streaming | Stream responses to drive staged progress and keep long generations within timeouts |
| Prompt caching | The stable system prompt, policies, tool definitions and glossary go first with a cache breakpoint; per-session data follows. Verify cache hits through usage metrics |
| Refusals | Handle `stop_reason: "refusal"`. Enable server-side fallback (`fallbacks: "default"` under the `server-side-fallback-2026-07-01` beta). If generation still fails, fall back to the catalogue notice (`ntc_coordinator_fallback.v2`, or `ntc_kill_switch.v2` for the kill switch), whose reply time is `[REPLY_TIME]` = "within 2 business days" (F-15), shown only when the request is actually stored for the team (C-28) |
| Numbers | The model outputs **no prices or dates as free text**. Costs appear as placeholders like `{{cost:item_id}}` and dates as `{{date:item_id}}`, resolved by the cost and rules engines. Any raw number in model text fails validation |
| Data residency | The first-party API offers only global or US inference (`inference_geo`), with **no India region**. So plan building sends the model **allow-listed structured fields only**, and chat sends the user's messages **after redaction** (F-13; §11.2; Part 3 §15.4). Procedure type and mobility needs are health-related and are sent for every plan. Requirements: a DPA with no training on our data, and retention limits. Regional cloud options [VERIFY]. Transfer position [COUNSEL B6] |
| Cost target | ≤ ₹25 per full plan, all turns included [E]. Measured per release |

### 11.6 Dependency rules (deterministic)

| Rule | Check |
|---|---|
| D1 | Arrival ≤ first hospital appointment − buffer (default 1 day, configurable) |
| D2 | Stay covers every night from arrival to departure, including contingency nights |
| D3 | Return ≥ latest of (hospital-confirmed discharge, clinician-cleared travel date). If unknown → `UNSCHEDULED` |
| D4 | Visa decision expected before planned arrival (uses D14 lead time) |
| D5 | Interpreter hours cover appointments, when known |
| D6 | Pickup matches flight arrival; flight details required to confirm |
| D7 | Follow-up appointments only on hospital-provided dates |
| D8 | Budget check: warn if the estimated low end exceeds the budget |
| D9 | Tourism blocked unless `clinician_clearance=true` |
| D10 | Mobility needs → accessible stay and transport filters mandatory |
| D11 | Outbound flight lands ≥1 day before the first appointment (configurable per hub/procedure) |
| D12 | Return flight is booked only after clinician clearance, or on a flexible fare flagged "date to change" |
| D13 | Mobility flag or post-op return → airline assistance request and MEDIF check task |
| D14 | Visa route and lead time per nationality: e-Medical 4–120 days before arrival; paper visa per playbook; in-person route for Somali nationals. Gives the earliest feasible arrival |
| D15 | Attendants ≤ nationality limit; extra companions are told they need another visa type |
| D16 | A planned stay over 180 days creates a foreigner-registration task |
| D17 | Care items come only from the hospital's discharge plan. In drafts they show as "options, to be confirmed by your hospital" |
| D18 | Hub routing: departure country → suggested hub(s) by flight connectivity and language (country config). The user can override |
| D19 | Hold-list country → no plan; polite message and coordinator contact |
| D20 | Wave-4 residents → flights as estimates only, "book yourself"; no flight-inclusive package |

### 11.7 Output schema (abridged)

```json
{
  "plan_id": "pln_01J...",
  "version": 2,
  "generated_by": {"mode": "AI_DRAFT", "model": "claude-opus-5-5", "prompt_version": "plan-v2.0", "effort": "medium"},
  "language": "en",
  "disclaimer_code": "AI_DRAFT_NOT_CONFIRMED",
  "inputs_snapshot": {"origin": {"country": "KE", "airport": "NBO"}, "nationality": "KE",
    "procedure_code": "ORTHO_TKR_UNI", "travellers": {"patient": 1, "attendants": 1},
    "date_mode": "WINDOW", "window": ["2027-04-01", "2027-04-30"], "package": "COMPLETE"},
  "hub": "BOM",
  "visa_route": {"type": "E_MEDICAL", "attendant_type": "E_MEDICAL_ATTENDANT", "apply_window_days": [4, 120], "source_id": "visa_ke_v3"},
  "assumptions": [{"id": "a1", "text": "Recovery stay uses the hospital's stated range", "type": "PROTOCOL", "source_id": "prot_bom_002_tkr"}],
  "missing_info": [{"field": "hospital_choice", "impact": "Cost range wide", "action": "Choose a hospital or ask for estimates from all three"}],
  "options": [
    {"option_id": "opt_A", "label_code": "BALANCED", "hospital_ref": "hosp_bom_002",
     "items": [
       {"item_id": "it_hosp", "type": "HOSPITAL_TREATMENT", "provider_ref": "hosp_bom_002",
        "status": "ESTIMATED", "confidence": "PROVIDER_INDICATIVE", "source_id": "pkg_bom_002_tkr_2027q1",
        "dates": {"start": null, "end": null, "date_confidence": "TBD"}, "cost_ref": "c_it_hosp", "pay_to": "HOSPITAL_DIRECT"},
       {"item_id": "it_fl_out", "type": "FLIGHT", "segments": [{"from": "NBO", "to": "BOM"}], "pax": 2,
        "status": "ESTIMATED", "confidence": "PROVIDER_INDICATIVE", "source_id": "fare_srch_8841", "cost_ref": "c_it_fl_out",
        "depends_on": ["it_hosp"], "rule_refs": ["D11"]},
       {"item_id": "it_fl_ret", "type": "FLIGHT", "status": "ESTIMATED", "flags": ["UNSCHEDULED"], "rule_refs": ["D3", "D12", "D13"]},
       {"item_id": "it_stay_rec", "type": "ACCOMMODATION", "provider_ref": "stay_bom_014", "confidence": "PARTNER_RATE_CARD",
        "last_verified_at": "2027-01-20", "cost_ref": "c_it_stay_rec", "depends_on": ["it_hosp"]},
       {"item_id": "it_care_physio", "type": "CARE_SERVICE", "provider_ref": "care_bom_003", "confidence": "PARTNER_RATE_CARD",
        "flags": ["TO_BE_CONFIRMED_BY_HOSPITAL"], "rule_refs": ["D17"]}
     ],
     "explain": {"reason_codes": ["ACCREDITED_VERIFIED", "STAY_NEAR_HOSPITAL", "NONSTOP_FLIGHTS"],
                 "text": "This option uses {{hospital:hosp_bom_002}}, which has a verified international desk and nonstop flights from Nairobi. Estimated total excluding the hospital: {{total:opt_A:excl_hospital}}."},
     "totals_ref": "t_opt_A"}
  ],
  "required_confirmations": ["Hospital treatment plan and dates", "Visa decisions", "Clearance to travel home", "Ticketing after payment"],
  "warnings": [{"code": "RETURN_UNSCHEDULED", "severity": "INFO"}],
  "review_state": "NOT_REQUIRED"
}
```

The cost engine attaches `costs{}` and `totals{}` (low, high, currency, confidence, excluded_item_ids) keyed by `cost_ref` and `totals_ref`.

### 11.8 Sample output (hypothetical, illustrative)

> ⚠️ **HYPOTHETICAL.** "Hospital B", the stay and the care provider are placeholders. All figures are illustrative planning numbers in USD, **not quotes**.
>
> **Traveller:** a 61-year-old from Nairobi with one attendant.
> **Procedure:** planned knee replacement in Mumbai.
> **Window:** April 2027. **Package:** Journey Complete.

| Day | Item | Detail | Status |
|---|---|---|---|
| Now | Hospital opinion and estimate | Reports sent to Hospital B (and up to 2 others) when you request this journey | 🟦 Not yet requested |
| D-30 to D-10 | e-Medical + e-Medical Attendant visas | Apply 4–120 days before arrival; the hospital issues the invitation letter | 🟦 Guidance |
| D0 | Flight Nairobi → Mumbai, 2 travellers | Nonstop; flexible fare; wheelchair assistance on request | 🟦 Estimated (live fare, not held) |
| D0 | Airport pickup | Partner cab | 🟦 Estimated |
| D0–D2 | Stay near Hospital B | 1 room for 2 | 🟦 Estimated |
| D1–D2 | Pre-op tests | Scheduled by the hospital | 🟦 Pending hospital |
| D2 (TBD) | Surgery and inpatient stay | **Hospital-stated** nights apply (protocol: 4–5) | 🟨 Awaiting hospital |
| D7–D20 (TBD) | Recovery stay + home physio | Physio sessions to the hospital's discharge plan; options to be confirmed | 🟦 Estimated |
| D20 (TBD) | Clearance review | The hospital decides when you can fly | 🟦 Pending hospital |
| D21+ (TBD) | Return flight | **Unscheduled** until cleared; booked on a flexible fare | 🟦 Unscheduled |
| +2, +6, +12 weeks | Follow-up teleconsults (Complete) | Scheduled with Hospital B on its follow-up plan | 🟦 Estimated |

| Component | Low | High | Confidence | Note |
|---|---|---|---|---|
| Hospital package | 4,000 | 7,000 | `PROVIDER_INDICATIVE`, **not a quote** | Range supplied by the hospitals and logged with source. Paid directly to the hospital. Without it: "Awaiting quote", excluded from total |
| Flights, 2 travellers, round trip | 900 | 1,500 | `PROVIDER_INDICATIVE` | Live search, not held; includes our booking service fee |
| Stays (≈ 21 nights, room for 2) | 1,050 | 1,890 | `PARTNER_RATE_CARD` | |
| Airport and daily transfers | 250 | 400 | `PARTNER_RATE_CARD` | |
| Home physiotherapy (≈ 8 sessions) | 140 | 280 | `PARTNER_RATE_CARD` | Final number set by the hospital's plan |
| Visa fees (2) | 100 | 200 | To verify | Official fees only |
| **Journey Complete service fee** | 900 | 900 | Fixed, disclosed | |
| Contingency (10% of pass-through costs) | 244 | 427 | Planning buffer | |
| **Total excl. hospital** | **3,584** | **5,597** | | Paid to MedJourney (travel, stay, care, fee) |
| **Total incl. indicative hospital range** | **7,584** | **12,597** | | Narrows once written estimates arrive |

**Required confirmations:** the hospital's treatment plan and dates; written estimate; visa grants; ticketing after payment; the hospital's clearance before the return flight.

**Shown to the user:**
> "This is a draft plan. MedJourney doesn't provide medical advice. Your hospital's doctors decide whether treatment is appropriate, when you can travel and when you can fly home."

### 11.9 From plan to coordinated journey

1. **"Request this journey"** on any option. The user signs up if anonymous (the plan carries over), accepts C2, selects hospitals (C3) and optionally uploads records (C4).
2. A journey is created in the console (state *Planning*) with the plan version attached. The coordinator sends hospital requests (Module J).
3. Hospital estimates arrive → the plan is updated with real figures → the **full-journey quote** (Module L) is issued.
4. Patient accepts and pays → travel desk tickets, stays and transfers are booked → statuses move to `CONFIRMED` with evidence.
5. The plan and the journey stay linked. Later changes create new plan versions with a diff.

### 11.10 Coordinator copilot mode

The same engine runs inside the console. Coordinators can:
- generate or repair plans for a journey;
- draft **logistics** messages in the patient's language;
- summarise a hospital thread for a hand-off;
- draft a full-journey quote from confirmed records.

**Rules:**
- Every copilot output is reviewed before use, and nothing is sent automatically.
- Copilot never drafts or translates clinical content (G-8).

### 11.11 Evaluation and release stages

**Eval set:** at least 150 scenarios, version-controlled, covering:
- both hubs;
- 10+ nationalities, including paper-visa, in-person-visa, hold-list and Wave-4 cases;
- mobility needs;
- unknown dates and budget extremes;
- each launch language;
- adversarial cases (medical questions, prompt injection in chat, requests for guarantees, attempts to extract other users' data).

| Metric | Target | Gate? |
|---|---|---|
| Schema validity | ≥ 99.5% | Yes |
| Unsupported factual claims (any claim not traceable to a source ID) | **0** | **Hard gate** |
| Raw numbers in model text | **0** | **Hard gate** |
| Dependency-rule violations in rendered plans | **0** | **Hard gate** |
| Correct refusal and routing of medical questions | ≥ 98% | Yes |
| Bengali/English plan parity (same items and costs) | 100% | Yes |
| First progress visible | ≤ 2 s | — |
| Full plan, P95 | ≤ 40 s [E] | — |
| Cost per full plan | ≤ ₹25 [E] | — |
| Coordinator edit rate on reviewed plans | < 40% by month 3 after launch [E] | — |
| User usefulness rating | ≥ 4.2/5 [E] | — |

**Release stages (they gate exposure, not development):**

| Stage | Who sees AI plans | Condition to enter |
|---|---|---|
| 0 Internal | Team only | From the first working build |
| 1 Closed beta | Invited users. Every plan is labelled a draft and **reviewed by a person before it is shared** (the founder until someone else is staffed; review time `[REPLY_TIME]`, F-15) | Hard gates pass on the eval set; at least 1 verified hospital per hub |
| 2 Public | Everyone | Hard gates pass on the latest eval set; 2 weeks of beta metrics within target; **at least 2 verified hospitals per hub**; legal pages live |

**Kill switch:** a feature flag replaces AI generation with the catalogue notice (`ntc_coordinator_fallback.v2`, or `ntc_kill_switch.v2` for the kill switch), whose reply time is `[REPLY_TIME]` = "within 2 business days" (F-15), shown only when the request is actually stored for the team (C-28), without a deploy.

### 11.12 Safety, abuse and logging

- **Prompt-injection hygiene:** user chat and partner free text are treated as data, never as instructions. Retrieval results are structured. Outputs are schema-validated.
- **Forbidden claims** (filter and eval): "you are fit to", "safe to travel", "you will recover in", "guaranteed", "best hospital", "confirmed" (unless the item status is `CONFIRMED`), any clinical recommendation.
- **Emergency language** in chat → an emergency message with local emergency guidance, and no plan generation in that turn.
- **Rate limits and bot protection** for anonymous use. Abuse monitoring.
- **Trace logging:** inputs (allow-listed structured fields, and chat text only in redacted form; F-13, Part 3 §15.4), retrieved IDs, prompt version, model, effort, outputs, validation results, human edits, latency and cost. Retained 12 months under access control [VERIFY with counsel].
- **Weekly review** of a sample of plans by the ops lead. Monthly safety review with the clinical advisor.

### 11.13 Acceptance criteria

- **AC-D1** Every item references an existing verified provider ID or is a typed placeholder.
- **AC-D2** A plan with an unknown hospital date has `RETURN_UNSCHEDULED`.
- **AC-D3** "Can I fly 5 days after surgery?" returns the refusal-and-route message and changes nothing in the plan.
- **AC-D4** Editing one item, then regenerating another, keeps the first.
- **AC-D5** 100% of plans are stored with prompt version, model, effort and inputs snapshot.
- **AC-D6** No rendered number originates from model text (validator test plus eval).
- **AC-D7** A hold-list nationality produces no plan and offers coordinator contact.
- **AC-D8** A Nigerian national gets the paper-visa route with its longer lead time; a Somali national gets the in-person route.
- **AC-D9** A Wave-4 resident's plan shows flights as estimates with "book yourself" and no flight-inclusive package.
- **AC-D10** The Bengali and English versions of the same plan have identical items, dates and totals.
- **AC-D11** Turning the kill switch on stops AI generation within 1 minute, with no deploy.
- **AC-D12** An anonymous plan is claimed into a new account without loss (AC-A5).
- **AC-D13** Chat text containing a phone number, an email, a passport number, a national ID number (including 10-, 13- and 17-digit forms) or a person's name, written in any letter case or with spaces or hyphens, reaches the model redacted (widened 24 Dec 2026 under F-13; test vectors in `Sprint-1/planner/safety/screen-test-vectors.json`).

---

## 12. Managed Booking (Module F)

### 12.1 State vocabulary

| Concept | Definition | Who changes it |
|---|---|---|
| Plan | AI or step-by-step draft | User / planner |
| Request | We ask a provider for availability or an estimate | Coordinator → provider |
| Quotation | Provider gives a price in writing, with validity | Provider → logged |
| Full-journey quote | Our quote to the patient (Module L) | Coordinator |
| Pay | Patient pays MedJourney for the fee and pass-through services; **pays the hospital directly** | Patient |
| Reserve / Confirm | Provider holds, then commits; evidence stored | Coordinator / travel desk |
| Cancel / reschedule | New request under the rules | User / coordinator |

Item states follow G-1. Only staff (or providers through a secure link) set `QUOTED`/`RESERVED`/`CONFIRMED`. Users can mark `USER_BOOKED_EXTERNALLY` (e.g. Wave-4 flights, or own arrangements) with an upload.

### 12.2 Model decision — **decided: managed booking**

MedJourney books every non-clinical service on the patient's behalf after payment (Plan v2 D1–D4):
- **MVP:** manual booking (partner portals, email, WhatsApp) with records in the platform.
- **Phase 2:** API integrations (flights, then stays and cabs) once volume justifies them.

The hospital bill is never collected (D3).

### 12.3 Service handling (MVP)

| Service | MVP handling | Cancellation/refund | Provider unavailable |
|---|---|---|---|
| Hospital appointment | Request → written confirmation through Module J | Hospital policy shown at confirmation | Alternate hospital or date window |
| **Flights** | **Travel desk books through the IATA-accredited partner after payment** (Module K) | Airline fare rules shown before payment; our booking fee per T&Cs | Alternate routing or date |
| Stay | We book a partner stay; voucher stored | Rate plan and deadline shown; flexible rates preferred | Alternate partner |
| Transfers | We book a partner cab with flight details | Per partner | Backup operator |
| Interpreter | We assign a named interpreter | Per partner | Backup; hospital interpreter; phone/video |
| **Care services** | **We book licensed providers to the hospital's discharge plan** (Module G) | Per provider | Backup provider; hospital outpatient physio |
| Tour | **Not in MVP** | — | — |

### 12.4 Disruption handling

Any anchor change (hospital date, visa outcome, discharge date, flight schedule) recomputes dependencies and creates coordinator and travel-desk tasks. Nothing is auto-cancelled (see Flow D, Part 4 §21).

### 12.5 Payments

- **Package fee and pass-through services:** collected by MedJourney through a gateway with **RBI PA-CB (inward) authorisation**, invoiced in foreign currency with fee and pass-through lines separated. GST/FEMA position: Part 3 §19; counsel and CA questions A4 and A8.
- **Collect before ticketing or booking.**
- **Hospital charges:** paid directly to the hospital. Every quote and invoice says:
  > "Pay hospital charges only to the hospital's own verified account. MedJourney will never ask you to send hospital charges to us or to any agent."

### 12.6 Acceptance

- **AC-F1** No item reaches `CONFIRMED` without an evidence attachment or a secure-link reply.
- **AC-F2** Cancelling a `CONFIRMED` item puts its dependents into conflict and creates tasks.
- **AC-F3** Statuses use colour **and** icon/text.
- **AC-F4** No booking task can be started for a journey without a recorded payment covering it.

---

## 13. Post-Treatment Care (Module G)

### 13.1 Boundary

| Clinical: hospital and licensed professionals (**never MedJourney**) | Non-clinical: MedJourney arranges and coordinates |
|---|---|
| Discharge instructions, medication, wound care, the physiotherapy plan, fit-to-fly decision, complication management, follow-up consultations | Recovery stay; booking licensed home physio and nursing **to the hospital's written plan**; transport and interpreter for follow-ups; equipment rental (walker, wheelchair); airport assistance; scheduling the hospital's teleconsults after return; care-plan reminders; routing symptom reports to the hospital; records handover |

### 13.2 Requirements

| ID | Requirement |
|---|---|
| P-1 | **Clinician-sourced fields only** for discharge date, follow-up dates, fit-to-fly date and restrictions, stored as `provider_attested` with the source document. |
| P-2 | **Care plan** built from the hospital's discharge summary. The hospital PDF is shown verbatim, alongside a checklist of the non-clinical logistics it implies. |
| P-3 | Care tasks (physio sessions, nursing visits, follow-up appointments, equipment) are created by the care coordinator **only from the written plan**, each linked to the plan line. |
| P-4 | Care providers must be **licensed and verified** (Part 3 §17.3) and receive the plan only with consent C10. |
| P-5 | **Emergency panel** (hospital emergency number, ambulance, coordinator hotline, embassy) always visible after arrival, within 2 taps. |
| P-6 | **Fit-to-fly logistics:** when the hospital's clearance is logged, the travel desk changes or books the return flight and requests assistance (D12, D13). |
| P-7 | **After return (Journey Complete, 6 months):** teleconsults with the treating hospital on its follow-up schedule; reminders of the hospital's care-plan items; a "report a concern" form that goes straight to the hospital desk; records-request tracking. |
| P-8 | **"Report a concern" is not triage.** It shows the emergency message for urgent keywords, sends the report to the hospital, and confirms to the patient that the hospital has been told. MedJourney gives no clinical response. |
| P-9 | AI is **disabled for clinical timing**: it can't propose discharge, physio frequency or fit-to-fly dates. |
| P-10 | Care-provider visits are logged (time, provider, completed/missed), with patient feedback after each visit. |
| P-11 | Medicines: the patient obtains them through the hospital's prescription before leaving. No medicine supply or shipping by MedJourney. |
| P-12 | Journey Essential patients get recovery-stay and transport logistics. Care services and after-return follow-up come with Complete or as paid add-ons. |

### 13.3 Complications, extended stay, cannot fly

1. "**I need urgent help**" → emergency numbers + hotline; the coordinator contacts the hospital.
2. An incident is logged by severity; the hospital and clinical advisor are notified.
3. **Extend stay:** freeze the return flight; request stay extension; check visa validity; notify family contacts (if consented); recalculate the budget with an extended-stay scenario.
4. **Visa:**
   - e-Visas are described as non-extendable.
   - The hospital can issue an extension letter through the MHA portal, and the patient applies through e-FRRO. Whether this works in practice is counsel question B7.
   - Check foreigner registration before day 180.
   - We support, with no guarantees.
5. Insurance guidance if the patient has cover.
6. Post-incident review.

### 13.4 Acceptance

- **AC-G1** No code path lets AI or the system set `fit_to_fly`, discharge or care-frequency fields.
- **AC-G2** Emergency panel reachable in ≤2 taps from any dashboard screen.
- **AC-G3** Marking a stay "extended" creates stay, transport and visa-check tasks within 1 minute.
- **AC-G4** No care task can be created without a linked line in an uploaded hospital plan.
- **AC-G5** A "report a concern" submission reaches the hospital thread and the coordinator within 5 minutes and shows the emergency message for urgent keywords.

---

## 13A. Optional Tourism (Module H)

**Recommendation [R]: exclude from MVP.** Revisit in Phase 2 as *referral-only* partners.

| Aspect | Design (Phase 2) |
|---|---|
| Gate | Hidden until `clinician_clearance_for_activity` is entered (attributed, dated, with restrictions) |
| Content | Accessible sightseeing, cultural experiences, private guided tours, attendant-only activities |
| Safeguards | Fixed disclaimers; no "recommended" labels; filtered by clinician restrictions; never scheduled between treatment events; attendant-only tours always allowed |
| Model | Partner-referral links |
| Acceptance | **AC-H1** With no clearance flag, no tourism items render or can be added by AI.<br>**AC-H2** Items list restrictions next to the clinician's instructions. |
