# MedJourney — Plan v2: Full-Service Medical Travel Company

**Status:** v0.4 · 23 Dec 2026 (update 2).

> **Update 2 (23 Dec 2026):** the founder confirmed D1–D6 as recommended and gave three further directions:
> 1. **Start development now.** Interviews are optional and must not block building.
> 2. The **AI-assisted trip planner is the core product** and the major development (§6.2).
> 3. The **whole website must be professional.**
>
> The detailed PRD (Parts 1–5) has been rewritten to match and is now the detailed source of truth:
> - Roadmap and sprints: Part 4 §23 (development starts 4 Jan 2027; public launch target week of 7 Jun 2027).
> - Team and budget: Part 4 §24 (Scenario 2 ≈ ₹70–112 L, replacing §7.2's figures).
> - Planner specification: Part 2 §11.
> - Website quality bar: Part 3 §14.0.
>
> Where this plan and the PRD differ, **the PRD (v0.4) wins**.
**Labels:** [F] fact with source in the PRD · [H] hypothesis · [E] estimate · [R] recommendation · [VERIFY] check before relying on it · [COUNSEL] needs a lawyer · [CA] needs a chartered accountant.

---

## 0. Your model, as requirements

| # | Your requirement (23 Dec 2026) |
|---|---|
| Y1 | MedJourney is a **medical tourism company**. It takes responsibility for the patient's travel and local commute. |
| Y2 | MedJourney handles **all of the patient's interaction with hospitals**. |
| Y3 | MedJourney arranges the **round trip from the patient's country** (flights or other travel). |
| Y4 | MedJourney makes **post-treatment care** available. |
| Y5 | MedJourney has **nothing to do with medical treatment**. The hospital is fully responsible for it. |
| Y6 | MedJourney is a **bridge** that gets patients **affordable, high-quality treatment**. |
| Y7 | Target **all the big source countries**, not one corridor. |

"Best medication" is read here as *best treatment*. Supplying or shipping medicines across borders is a separately regulated activity and stays out of scope (§6.3).

---

## 1. Plan check: where v0.2 differs from your model

| Req | What v0.2 said | Where | Verdict | Change in v2 |
|---|---|---|---|---|
| Y1 | A platform that is "concierge-first, aggregation/referral", with no integrated booking. Patients plan for themselves; paying for coordination is optional | PRD-1 §1, §7.1; PRD-2 §12.2; PRD-5 E#4 | ❌ **Conflicts** | MedJourney becomes a **full-service operator**. We book and manage every non-clinical service, and the platform becomes the patient's window onto a managed journey |
| Y2 | Coordinators send hospital inquiries, but patients also deal with hospitals directly | PRD-2 Module F, §12 | ⚠️ Partly | **Single point of contact.** We handle records, opinions, estimates, scheduling, admission, billing questions, discharge papers and follow-ups. Clinical messages come only from the hospital and are passed on word for word (§2.2) |
| Y3 | "No flight ticketing; deep links only; the user books." Flights were *Won't* until Phase 3 | PRD-1 §3 row 7, §7.1; PRD-4 §20.2; PRD-5 A | ❌ **Conflicts** | **We book flights** for the patient and attendants through an IATA-accredited partner agent, and manage changes. Other travel modes (bus, rail, road) are booked too |
| Y4 | Post-treatment care was a *Should*, handled by request form. Home-care "not offered until verified" | PRD-4 §20.1 #11; PRD-3 §17.1 | ⚠️ Too weak | **Care is part of the product.** Recovery stay, licensed home physio and nursing, follow-up visits, fit-to-fly logistics, and 6 months of follow-up coordination after the patient goes home |
| Y5 | No medical advice; clinicians decide | PRD-1 §2, §8.2 | ✅ **Matches** | Kept and made stricter (§2.2) |
| Y6 | Neutral comparison and visible total cost | PRD-1 §2, §4.6 | ✅ Matches | Kept. "Best" becomes **verified and transparent**, because unverifiable "best" claims are a legal risk |
| Y7 | One corridor (Bangladesh→Kolkata), with Kenya→Mumbai as fallback | PRD-1 §1, §4.4–4.5; PRD-4 §28 A1 | ❌ **Conflicts** | **Open intake from all countries from day one.** Two launch hubs, and countries added in waves (§4) |
| — | AI planner patient-facing and central, with a self-serve manual builder | PRD-2 Modules C, D, §10–11 | ✅ **Kept, on the founder's direction (update 2)** | The AI Trip Planner stays **patient-facing and is the core product**, extended to flights, post-treatment care and multiple countries. The same engine also powers a coordinator copilot (§6.2) |
| — | Revenue: free planning plus an optional Coordinated Journey tier at US$150–300 | PRD-3 §18.2 | ⚠️ Underpriced for the new scope | Free consultation, then a **Journey package** in two tiers. Travel and care costs are passed through at disclosed rates (§5) |

---

## 2. The new model on one page

### 2.1 Positioning [R]

> **MedJourney takes care of everything except the medicine.** We bring international patients to verified Indian hospitals at transparent prices. We arrange the travel, the stay, the hospital and the recovery, and we stay with the patient until well after they are home.

Why this beats the "free" competitors (Vaidam, Healthtrip, hospital desks, PRD-1 §4.6):
- **One accountable company** for the whole journey, not a chain of hand-offs.
- A **written full-journey quote**: our package plus travel plus the hospital's estimate, before the patient commits.
- **Post-treatment care that actually happens**, including after the patient goes home.
- **Neutral hospital choice.** Patients see the written estimates side by side.

### 2.2 Who is responsible for what

| Area | MedJourney | Hospital | Patient | Partners |
|---|---|---|---|---|
| Diagnosis, treatment plan, surgery, medicines, complications care, clinical follow-up | **Never** | **Responsible** | Consents directly with clinicians | — |
| Clearance to travel and fly | Arranges and records it | **Decides** (clinician, in writing) | — | Airline accepts it (MEDIF form if needed) |
| All hospital interaction: records, opinions, estimates, scheduling, admission, billing questions, discharge papers | **Responsible** (single point of contact) | Provides | Approves every decision | — |
| Interpretation | **Responsible** (qualified medical interpreters) | Source of all clinical content | — | Interpreter |
| Visa | Coordinates: hospital letter, checklist, appointment help | Issues the invitation letter (MHA Medical & Ayush Visa Portal) | Applies, truthfully | Embassy decides |
| International and other travel | **Books and manages** (through an IATA-accredited partner) | — | Pays; holds valid documents | Airline, agent |
| Local transport and stay | **Books, checks, manages** | — | Pays | Cab, hotel |
| Care in India after discharge | **Arranges licensed providers** following the hospital's discharge plan | **Writes** the discharge and care plan | Follows the plan | Licensed home-care and physio |
| Care after returning home | **Schedules** hospital teleconsults, tracks the plan, escalates to the hospital | Clinical follow-up | Reports symptoms to clinicians | Home-country doctor (network later) |
| Hospital bill | **Never collects it** [R] | Bills the patient directly | Pays the hospital | — |
| Emergency | Routes to the hospital or ambulance **immediately**; handles logistics | Clinical response | — | Ambulance |

**The communication rule (non-negotiable).** Every clinical message comes from the hospital in writing. We pass it on word for word, translated by a qualified interpreter, and record who translated it. Coordinators never paraphrase clinical content, interpret reports or add advice. This rule is what lets MedJourney take responsibility for "all interaction" without taking on clinical liability. [COUNSEL to confirm wording in T&Cs]

---

## 3. The service, end to end

| Stage | What MedJourney does | Software (MVP) or ops |
|---|---|---|
| 1. Inquiry, any country | Short form or WhatsApp. Coordinator call within 24h in the patient's language where possible | Software + ops |
| 2. Records and opinions | Collect consented records. Send to **up to 3** hospitals the patient chooses (or we shortlist neutrally). Chase replies | Hospital communication hub + ops |
| 3. Full-journey quote | One document: hospital estimates (each "pay the hospital directly"), our package fee, and flights, stay, transfers and care at disclosed rates, with confirmed and estimated items labelled | Software (quote builder) + ops |
| 4. Decision and payment | Patient picks a hospital and a tier, then pays our fee and travel deposit through a PA-CB gateway | Payment links |
| 5. Visa | Hospital invitation letter, document checklist, appointment help for patient and attendants | Ops (country playbooks) |
| 6. Travel booking | Flights through the partner agent (flexible fares preferred, wheelchair assistance requested, MEDIF if needed); stay near the hospital; airport pickup | Travel desk (ops) + booking records |
| 7. Arrival and treatment | Meet at the airport, daily transfers, interpreter, hospital liaison on admission, surgery and discharge days, 24×7 phone line | Ops + dashboard |
| 8. Recovery in India | Recovery stay; licensed home physio and nursing per the discharge plan; follow-up visits; fit-to-fly clearance logistics | Care plan module + ops |
| 9. Return | Return flight booked to the clinician-cleared date; airport assistance; records handover pack | Travel desk |
| 10. Care after return (6 months, Complete tier) | Hospital teleconsults on schedule; care-plan reminders; symptom reports routed to the hospital; help if the patient must come back | Care plan module + ops |

Out of scope for the MVP: air ambulance and medical escorts (referral to licensed providers only), tourism, medicine shipping, and a home-country clinic network (Phase 3).

---

## 4. Markets: "all big countries", done safely

### 4.1 The principle [R]

**Accept inquiries from every country from day one. Deliver in a small number of Indian hub cities. Market actively in waves.**

Hospitals, stays, cabs and on-ground staff sit in the **hub city**. What changes by source country is visa route, language, payments, flights and law. So the real limit is the number of hubs, not the number of countries. A first-wave hub can serve patients from anywhere when:
1. a network hospital can treat the case;
2. the visa route is workable;
3. payment passes sanctions screening;
4. the language can be handled (our coordinators or a hospital interpreter).

Running several countries also removes the single-corridor risk in the old plan: one country's visa curbs no longer stop the business.

### 4.2 Hubs

| Wave | Hub | Why | When |
|---|---|---|---|
| **1** | **Kolkata** | Bangladesh is about 64% of India's medical arrivals [F]; shared language; existing outreach pack | Phase 0 → launch |
| **1** | **Mumbai** | Nonstop flights to Nairobi [F] and the Gulf; strong hospital supply; English-speaking markets | Phase 0 → launch |
| 2 | **Delhi NCR** | Largest international hospital cluster and flight hub; serves Iraq, Central Asia, Nigeria [H] | Months 9–15 |
| 3 | **Chennai** (or Bengaluru/Hyderabad) | Gulf, Africa, Maldives, Sri Lanka [H] | Months 15–24 |

**Chains first [R]:** Apollo and Fortis operate adult hospitals in both Kolkata and Mumbai. Narayana's Mumbai unit appears to be paediatric [VERIFY]. One central international-business relationship can open both hubs, which halves the network-building work.

### 4.3 Market portfolio

2025 arrival figures are from PRD-1 §4.1 [F]. Hub fit and timing are [H] until interviews confirm them.

| Market | 2025 medical arrivals | Hub | Active marketing | Language | Visa notes |
|---|---|---|---|---|---|
| Bangladesh | 325,127 | Kolkata | **Wave 1** | Bengali | Visa centres fragile since 2024; gratis e-Medical for air travel [F] |
| Kenya (+ Uganda, Tanzania) | 9,357 (Kenya) | Mumbai | **Wave 1** | English, Swahili | Kenya e-visa eligible; **Tanzania paper visa only** [F] |
| Oman and the Gulf | 9,738 (Oman) | Mumbai | Open intake W1; marketing **W3** | Arabic | [VERIFY] per country |
| Iraq | 30,989 | Delhi NCR | **Wave 2** | Arabic | [VERIFY] e-visa status |
| Uzbekistan, Turkmenistan | 13,699; 10,231 | Delhi NCR | **Wave 2** | Russian, Uzbek, Turkmen | [VERIFY] |
| Nigeria | not in top 7 | Delhi NCR / Mumbai | **Wave 2** | English | **Paper visa only** [F]; foreign-exchange limits; fraud screening |
| Somalia, Ethiopia | 11,506 (Somalia) | Mumbai / Delhi NCR | **Wave 3** | Somali, Amharic | Somalia: **in person at Addis Ababa/Nairobi** [F]; Ethiopia paper visa [F] |
| Maldives, Sri Lanka, Nepal | not in top 7 | Chennai / Kerala | **Wave 3** | Dhivehi, Sinhala/Tamil, Nepali | Nepal: no visa, low need for coordination [F] |
| USA, UK, Canada, Australia, EU (incl. diaspora) | small | Any hub | **Wave 4** | English | Package-travel, seller-of-travel and data laws apply (§8). **Until counsel clears, sell without flights** (patient books their own) |
| Afghanistan, Yemen, Sudan, Russia, Iran | — | — | **Hold** | — | Visa restrictions, conflict or sanctions/payment barriers [VERIFY]. Case by case only, after screening |

### 4.4 Wave gates

Each hub launches when it has: 2 or more MHA-portal-registered hospitals committed in writing to estimates within 48 hours, a licensed home-care/physio partner, 2 stays, 2 cab operators and interpreters. Each **market** gets active marketing when it has: a visa playbook, a compliant payment route, a home-country legal check, a coordinator who speaks the language, and 3 or more completed journeys from open intake.

---

## 5. Revenue and pricing

### 5.1 Packages (prices are [E], to test in Phase 0)

| Tier | What's included | Price |
|---|---|---|
| **Free consultation** | Inquiry; records sent to up to **3** hospitals; written estimates; outline plan and full-journey quote | ₹0 |
| **Journey Essential** | Everything from inquiry to return: single point of contact with the hospital; visa coordination; **flight booking for patient and attendants**; airport pickup and drop; daily transfers; stay booking; interpreter; 24×7 line while in India; re-planning when things change | Service fee **US$400–700** + travel, stay and transfers at cost plus a disclosed margin |
| **Journey Complete** | Essential plus **post-treatment care**: recovery-stay management; licensed home physio and nursing; follow-up visits; fit-to-fly logistics; airport assistance; **6 months of follow-up coordination after return** | Service fee **US$700–1,200** + care services at cost plus a disclosed margin |

**Rules**
1. The **hospital bill is paid by the patient directly to the hospital** [R]. Collecting it would put clinical payments, escrow and refund liability on us.
2. Every pass-through cost (flights, stay, transfers, physio) appears as a line item with its margin disclosed.
3. Our fee is collected through a PA-CB inward gateway in foreign currency. Travel costs are collected **before** ticketing; we never extend credit.
4. Refund policy is set with counsel. Our fee is refundable if the trip is cancelled for visa or medical reasons before ticketing; after ticketing, airline rules apply.
5. **No pay-to-rank.** **Hospital referral fees** are founder decision **D1** (§12).
6. **Price test in Phase 0:** Essential at US$400 / 550 / 700, and the Complete upgrade at +US$300 / +500.

### 5.2 Unit economics per paid journey [E]

These assume a long-haul Essential journey (patient plus one attendant, 3–4 weeks in India) and no hospital fees.

| Line | Essential | Complete (adds) |
|---|---|---|
| Service fee | ₹40,000 | +₹25,000 |
| Margin on flights (service fee), stay, transfers, interpreter | ₹8,000–15,000 | +₹3,000–6,000 (care services) |
| Coordinator, travel-desk and hospital-liaison time (25–35 h) | −₹12,500–17,500 | −₹8,000–12,000 (care coordination) |
| On-ground hub staff (airport, hospital visits) | −₹3,000–5,000 | — |
| Cost of free consultations that don't convert (at 20–25% conversion) | −₹4,000–6,000 | — |
| 24×7 line, tools, insurance, gateway fees | −₹4,000–6,000 | — |
| **Contribution** | **≈ ₹13,000–31,000** | **≈ +₹16,000–23,000** |

**The key numbers to prove** are free-to-paid conversion among quoted patients (≥20%), coordinator hours per journey (≤35), and the share of patients choosing Complete (target ≥30% [H]). Bangladeshi patients who travel by road with lower budgets may need a lighter tier priced in taka. Test this.

---

## 6. Product changes

### 6.1 Module by module

| Module (PRD-2) | v2 decision |
|---|---|
| A Accounts and consent (incl. caregiver) | **Keep**, and add: nationality-specific fields; traveller profiles (patient and attendants) with passport details collected **only at the booking step**; consent per hospital and per partner |
| B Treatment discovery and directory | **Keep**. Orthopaedics first; other planned specialties accepted **case by case** if a network hospital accepts them. Transplant, surrogacy and ART stay excluded |
| C Manual journey builder | **Change (update 2):** plan editor + step-by-step mode for patients, on the same itinerary model as the AI planner (PRD-2 §10) |
| D AI planner | **Core product (update 2):** patient-facing AI Trip Planner covering flights, care and multiple countries; the same engine powers the coordinator copilot (PRD-2 §11) |
| E Dashboard | **Keep and extend**: hospital thread, bookings (flight PNRs, stay, cabs), payments, care plan, documents, emergency panel |
| F Service coordination | **Change** from "request" to **managed booking**: we book; statuses stay the same (ESTIMATED → … → CONFIRMED) with confirmation evidence |
| G Post-treatment | **Expand** into a **care plan module**: discharge plan (hospital PDF, verbatim), care tasks, follow-up schedule, teleconsult bookings, symptom report routed to the hospital (not triaged by us) |
| H Tourism | **Still Won't** |
| I Admin and ops console | **Keep and add**: country configuration (visa rules, languages, currency, payment methods, legal flags, hold list); travel desk queue; care queue |
| **New: Hospital communication hub** | One thread per patient per hospital: messages, records, estimates, admission and discharge papers. Clinical content stored verbatim alongside a translation with the translator's ID. Hospitals reply by email or secure link |
| **New: Travel desk** | Flight requests and bookings (PNR, passengers, fare rules, ticket numbers, change log, wheelchair/MEDIF flags), booked manually on the partner agent's portal in the MVP |
| **New: Full-journey quote and invoicing** | Fee lines vs pass-through lines; hospital estimate shown separately; payment links; refunds |

### 6.2 AI — **updated 23 Dec 2026: the AI Trip Planner is the patient-facing core product**

This reverses the earlier "internal copilot only" recommendation, on the founder's direction. The planner is the website's front door and the largest development effort. Anyone can get a complete journey plan with costs in minutes, and "Request this journey" converts it into a managed journey.

The safety design is unchanged and is now specified in full in **PRD Part 2 §11**:
- retrieval-only from verified data;
- every number comes from the cost engine;
- deterministic rules D1–D20;
- clinical questions refused and routed to hospitals;
- pseudonymised inputs;
- hard-gate evals;
- staged release (internal → closed beta with every plan reviewed → public);
- a kill switch.

The same engine also powers the coordinator copilot.

### 6.3 Revised MVP scope

| Must (software) | Must (manual ops) | Should | Won't (MVP) |
|---|---|---|---|
| **AI Trip Planner (patient-facing, core)**; professional website + CMS; onboarding and consent; inquiry (any country); hospital directory (Kolkata + Mumbai); hospital communication hub; plan editor; full-journey quote; payment links; managed booking records (flights, stay, cabs, interpreter); care plan module; dashboard with emergency panel; admin console with country configuration; WhatsApp and email notifications (English and Bengali templates) | Hospital and partner verification; flight ticketing on the partner portal; visa playbooks; airport meet-and-greet; 24×7 line; care-partner scheduling; incident response | AI coordinator copilot; multi-currency display; Swahili and Arabic templates; document OCR | Own IATA ticketing or GDS integration; collecting hospital bills; native app; tourism; partner portals; home-country clinic network; medicine shipping; air ambulance (referral only) |

### 6.4 New data entities (add to PRD-3 §16)

`countries`, `visa_rules`, `travellers`, `flight_bookings` (PNR, segments, fare rules, tickets, status), `suppliers` (agent, care partners), `hospital_threads`, `hospital_messages` (verbatim, attachments, translation, translator_id), `care_plans`, `care_tasks`, `followups`, `invoices` and `invoice_lines` (fee or pass-through), `payments`, `refunds`, `screening_results` (sanctions).

---

## 7. Operations, team and budget

### 7.1 Team to launch [E]

| Role | Phase 0 | Phase 1 (build + first journeys) |
|---|---|---|
| Founder (partnerships, sales, ops lead at first) | Full-time | Full-time |
| Partnerships advisor(s), at least one with chain-level contacts | Retainer | Retainer |
| Coordinators (Bengali/English; English/Swahili) | — | 2 from first paid journey |
| Travel desk executive (ticketing through the partner) | — | Part-time → full-time |
| Hub liaison (airport, hospital visits), one per hub | — | Part-time |
| Care coordinator (non-clinical; nursing background a plus; gives no advice) | — | From first patient in recovery |
| Clinical advisor | Retainer | Retainer |
| Tech: full-stack developer, designer, AI developer | — | 1 / 0.5 / 0.25 |
| Counsel (India) + CA; home-country counsel per market | Part A | Part B + Wave 1 markets |

### 7.2 Budget [E] (INR, founder salary excluded)

| Phase | v0.2 | **v2** | Why it changed |
|---|---|---|---|
| Phase 0 (10 weeks) | ₹4–7 L | **₹7–11 L** | Two hubs, more legal questions (travel, packages, several countries), more interviews |
| Phase 1 (build + early ops, ~7 months) | ₹31–52 L | **₹55–85 L** | Second hub, travel desk, care coordination, insurance (E&O, public liability), home-country legal checks, marketing in 2 markets. The smaller AI scope offsets part of this |
| **Total to the first 10–20 paid journeys** | ₹35–59 L | **₹62–96 L** | |

Working capital: none for flights if rule 5.1(3) is enforced. Keep a contingency fund for disruption costs, for example **₹3–5 L** [E].

---

## 8. Legal and compliance: what's new

These are added to the existing map in PRD-3 §19. All are [COUNSEL] unless marked.

| Area | Why it matters now | Action |
|---|---|---|
| **Flight bookings** | We sell tickets through an IATA-accredited partner. Ministry of Tourism approval is voluntary and IATA is needed only to issue tickets yourself [F, PRD-3 §19.1] | Partner agreement; pass-through money handling (FEMA); GST on air-travel-agent services, CGST r.32(3), and export treatment [CA]; disruption and refund terms |
| **Package organiser liability (India)** | Bundling travel, stay, transfers and care makes us responsible for services we sell (Consumer Protection Act 2019) | T&Cs, supplier indemnities, E&O and public-liability insurance **before the first patient travels** |
| **Package-travel and seller-of-travel laws abroad** | Selling combined travel services to UK/EU residents can create a "package" (UK Package Travel Regulations and ATOL for flights; EU Directive 2015/2302). Some US states (e.g. California, Florida, Washington, Hawaii) register sellers of travel | **Wave 4 sells no flights or packages to these residents** until counsel clears it |
| **Post-treatment care** | We arrange licensed home-care and physio; we must not practise medicine. Teleconsults with patients abroad are hospital-run (Telemedicine Guidelines exclude cross-border consults [F]) | Licensed partners only; work only to the hospital's discharge plan; written escalation route |
| **Home-country data laws** | Marketing to and processing data of residents of target countries, e.g. Kenya Data Protection Act 2019, Nigeria Data Protection Act 2023, EU/UK GDPR, Saudi PDPL, UAE PDPL | Legal check per market before active marketing (wave gate §4.4) |
| **Home-country facilitator rules** | Some countries restrict recruiting patients or license facilitators. Kenya has deported patient recruiters before [F, PRD-1 §4.1] | Check per market; no payments to doctors anywhere |
| **Sanctions and AML** | Payments from many countries | Gateway screening; hold list (§4.3); KYC above set thresholds |
| **Hospital referral fees** | More relevant in a full-service model (D1) | Existing counsel question A6, now covering both hubs |

---

## 9. Risks: new and changed

| # | Risk | L×I | Mitigation |
|---|---|---|---|
| N1 | **Liability creep:** patients blame us for clinical outcomes | 3×5 | §2.2 responsibility table in the T&Cs; verbatim clinical messages; written consent; insurance |
| N2 | Flight disruption, refunds, cash exposure | 3×4 | Flexible fares; collect before ticketing; partner's change desk; contingency fund |
| N3 | **Spread too thin** across countries and hubs | 4×4 | Open intake, but marketing in waves; hub gates; stop intake from a market when SLAs slip |
| N4 | Package-travel laws in UK/EU/US | 2×4 | No flight-inclusive sales to those residents until cleared |
| N5 | Sanctions or payment fraud | 2×4 | Screening; hold list; no cash |
| N6 | Translation errors on clinical content | 2×5 | Qualified interpreters; written hospital messages; translator logged |
| N7 | 24×7 support across time zones burns out a small team | 3×4 | Rota, escalation matrix (PRD-2 §I.1), cap on journeys in India at once |
| N8 | Poor quality from care partners | 2×4 | Licensed only; hospital-directed; patient feedback after each visit |
| N9 | "Why pay when others are free?" | 4×3 | Full-journey quote; one accountable company; care after return; decide D1 |
| N10 | Home-country regulators (patient recruiting) | 2×4 | Legal check per market; local partners where required |

The v0.2 risks R15 ("limit to one corridor") and R17 ("switch corridor") are replaced by N3 and the portfolio approach.

---

## 10. Roadmap and Phase 0 — **superseded by PRD Part 4 §23 (update 2)**

> Development now starts on 4 Jan 2027 and is not gated by Phase 0. Partnerships and legal run as parallel tracks that gate only exposure to real patients. The table below is kept for the partnerships track's timing.

No Phase 0 results are recorded in the folder, so Phase 0 restarts after the holidays. If you have done some of it already, tell me and it will be credited.

| When | Phase 0 actions |
|---|---|
| Weeks 1–2 (4–17 Jan) | Name check; send the **updated** counsel brief; engage partnerships advisor(s); shortlist 3 IATA-accredited partner agents; hospital outreach in **Kolkata and Mumbai** (chains first); community outreach in Bangladesh and Kenya |
| Weeks 3–5 (18 Jan–7 Feb) | Visit Kolkata and Mumbai (note Republic Day, 26 Jan): 6+ desk meetings per hub; quote-speed test in both hubs; meet stays, cab operators, interpreters and **licensed home-care/physio** providers; interviews |
| Week 6 gate (**Fri 12 Feb**) | Demand and willingness to pay in both launch markets; Bangladesh visa access; counsel Part A answered |
| Weeks 7–10 (15 Feb–14 Mar) | Hospital MoUs; partner-agent agreement; care partner per hub; T&Cs and insurance; **first concierge journeys run by hand** (no patient travels before T&Cs, insurance and liability sign-off) |
| Week 10 gate (**Fri 12 Mar**) | Per hub: 2+ hospitals committed; agent signed; care partner signed; **5 or more refundable pre-commitments in total** |

**Interviews (about 55):**
- Bangladesh: 15
- East Africa: 10
- Other big markets: 8 short "scan" interviews with agents and diaspora (Iraq, Nigeria, Uzbekistan, Oman)
- Hospital desks: 12 (6 per hub)
- Service partners: 6 (incl. care providers)
- Facilitators: 2 (down from 5, since the scan interviews also reach agents)
- Clinical advisors: 2

**After Phase 0:**
- **Phase 1 build:** Sprints 0–1 start in week 7 (15 Feb) if the week-6 gate passes; Sprint 2 onward waits for the week-10 gate. About 20 weeks, so **invite-only platform launch around mid-July 2027**. DPDP Phase III applies from 13 May 2027, so pilots and the platform must be DPDP-compliant by then.
- **First 10 paid journeys** run through manual concierge operations from March 2027, before the platform exists. Target: **10 paid journeys by Sep 2027**.
- **Phase 2 (months 9–15):** Delhi NCR hub; Arabic and Russian coordinators; Iraq, Central Asia and Nigeria.
- **Phase 3 (months 15–24):** Chennai, the Gulf, the Horn of Africa and the islands; Wave 4 high-income and diaspora markets after compliance; a home-country follow-up network; own IATA accreditation if ticket volume justifies it.

If one hub fails its gate, the other continues. There is no longer an all-or-nothing corridor switch.

---

## 11. KPIs

| Metric | Target [E] |
|---|---|
| **North Star:** full journeys completed safely (home, 30-day follow-up done, zero Sev-1 incidents) | 10 by Sep 2027 |
| Inquiries by country (demand map for wave planning) | Tracked |
| Inquiry → written estimates | Median ≤ 72h |
| Quoted → paid conversion | ≥ 20% |
| Share choosing Complete | ≥ 30% |
| On-time airport pickups | ≥ 98% |
| Flight changes handled | ≤ 4h from the hospital's new date |
| Post-treatment follow-ups completed on schedule | ≥ 90% |
| Coordinator hours per journey | ≤ 35 |
| Contribution per paid journey | ≥ ₹15,000 |
| Sev-1 safety incidents | 0 |

---

## 12. Decisions — **confirmed 23 Dec 2026: all recommendations adopted**

| # | Decision | Options | Recommendation |
|---|---|---|---|
| **D1** | Hospital referral fees | (a) Patient-paid only (b) Hospital-paid commission, disclosed (c) Both | **(a) for now.** Revisit (c) only after counsel answers A6 and with full disclosure to patients. Commissions would make the service "free" like competitors but weaken the neutral-choice promise |
| **D2** | Launch hubs | (a) Kolkata + Mumbai (b) Delhi NCR only (c) Kolkata only | **(a).** It reuses the research and serves the biggest market plus long-haul markets; chain hospitals in both cities cut the work |
| **D3** | Hospital bills | (a) Patient pays the hospital directly (b) We collect and pass on | **(a).** Option (b) adds clinical payments, escrow and refund liability |
| **D4** | Flights | (a) Book through an IATA-accredited partner (b) Own IATA accreditation | **(a)** now; consider (b) at scale |
| **D5** | High-income markets (US/UK/EU/Canada/Australia) | (a) Wave 4 after compliance (b) Now | **(a).** Accept inquiries now, without flight-inclusive packages |
| **D6** | Care after the patient returns home | (a) Teleconsult scheduling, care-plan tracking and escalation to the hospital (b) Also a home-country clinic network | **(a)** for the MVP; (b) in Phase 3 |

**Confirmed by the founder on 23 Dec 2026:** the recommended option for each of D1–D6.

---

## 13. What this plan overrode in the older files

> **Historical (update 2):** the sections below have since been rewritten in PRD v0.4, so the PRD files no longer carry override banners.

| File | Sections overridden by this plan |
|---|---|
| PRD-1 | §1 decision table (model, source market, destination, revenue); §3 rows 7 and 11; §4.4 top-3 and §4.5 (single corridor); §7.1 scope tiers; §8 stages 5 and 8 |
| PRD-2 | Modules C, D, F, G; §10 (now coordinator-facing); §11 (internal copilot); §12.2–12.5 (managed booking, flights, payments); §13 (expanded care) |
| PRD-3 | §14.4 homepage and AI planner screen; §15.3 (AI internal); §16 (new entities, §6.4 here); §17.1–17.2 (travel agent, care partners now required); §18 (packages, §5 here); §19 (additions, §8 here) |
| PRD-4 | §20 MVP scope; §23 roadmap and dates; §24 team and budget; §25 North Star; §26 R15/R17; §28 A1, A5, A9, A12; §30 next steps |
| PRD-5 | A feature matrix (flights, booking, payments); C sample journey (flights self-booked); D backlog (to be re-planned); E decisions #1 and #4; F interview plan; G MVP scope |

What stays valid: the status machine and confidence labels; the safety gates (PRD-1 §8.2); the human-in-the-loop and incident-severity model; the verified-data rules; the existing compliance map; the personas (add a long-haul persona after interviews); edge cases.

**Next:** once you confirm D1–D6, the detailed PRD sections (requirements, data model, backlog, sample journey) will be rewritten to match.
