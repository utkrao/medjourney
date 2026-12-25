# Counsel Brief — MedJourney

**Confidential.** v2.1 · 23 Dec 2026 (replaces the 12 Nov 2026 version; v2.1 applies the T-010 edits authorised by DECISIONS C-09). Prepared for Indian counsel covering healthcare regulation, data protection, travel, and consumer and commercial law. Based on [Plan v2](../PLAN-v2-Full-Service.md) and PRD Part 3 §19.

How to use it: send the cover email with this brief to 2–3 firms. Ask each for a conflicts check and a fixed fee for Part A and Part B. Engage one firm in week 2 (by 17 Jan 2027).

---

## Cover email

**Subject:** Request for advice and a fixed-fee quote: full-service medical travel start-up (healthcare, travel, data protection)

> Dear [Name],
>
> I'm founding MedJourney, a full-service medical travel company for international patients coming to India for planned treatment.
>
> We arrange everything except the medical care itself: flights, visa coordination, stays, local transport, interpreters, all communication with the hospital, and post-treatment care, including follow-up after the patient returns home. The hospital is fully responsible for diagnosis and treatment.
>
> We will launch from Kolkata (patients from Bangladesh) and Mumbai (patients from Kenya and East Africa), and accept inquiries from other countries. Patients pay the hospital directly. They pay us a disclosed package fee, plus travel and care services at disclosed rates. We don't take hospital commissions.
>
> I'd like advice in two parts:
>
> - **Part A:** ten questions we need answered within about three weeks of engagement. These come before pilot journeys handle real medical documents or book travel, and before we sign anything with patients, hospitals or suppliers.
> - **Part B:** ten questions to settle before our public platform launch, targeted for about September 2027 (under review).
>
> The attached brief sets out the model, the data and money flows, our working understanding from desk research (for you to confirm or correct; we are not relying on it) and the documents we'd like drafted.
>
> Could you let me know whether you can help, whether you have any conflicts, and your fixed fee and timeline for each part?
>
> Kind regards,
> [Name]
> Founder, MedJourney
> [Phone] · [email]

---

## 1. What we're asking for

- Written advice on **Part A within 3 weeks** of engagement.
- Written advice on **Part B by the end of April 2027**, before DPDP Phase III (about 12–13 May 2027; exact date to confirm) and ahead of launch: public launch target about Sep 2027, under review (DECISIONS F-07, F-11, F-12). A closed beta with invited users is planned for no earlier than May 2027 [E]; the founder will confirm the date. The first real journeys follow once Part A is answered.
- The draft documents listed in §7.
- A **fixed fee for each part**, and a conflicts check. For context, competitors include Healthtrip, Vaidam Health, Lyfboat and MediGence.
- Where a question belongs with another adviser (a chartered accountant, an immigration practitioner, home-country counsel or a trademark agent), please say so.

## 2. The business

**MedJourney** (a proposed name; see §8) will be an Indian company that runs complete medical journeys for international patients.

**What we do**

| Area | Our role |
|---|---|
| Hospital interaction | We are the single point of contact. We collect records with consent, obtain opinions and estimates from up to 3 hospitals the patient chooses, and handle scheduling, admission, billing questions, discharge papers and follow-ups. **Clinical messages come only from the hospital, in writing, and are passed on word for word**, translated by qualified interpreters |
| Travel | We book flights (or bus/rail) for the patient and attendants **through an IATA-accredited partner agent**, and manage changes. We book stays near the hospital, airport pickup and drop, and daily transfers |
| Visa | We coordinate the hospital invitation letter, document checklist and appointment help. The patient applies |
| In India | Interpreter, hospital liaison, and a 24×7 phone line |
| Post-treatment care | Recovery stay; **licensed** home physiotherapy and nursing providers following the hospital's written discharge plan; follow-up visits; logistics for the clinician's fit-to-fly clearance; for 6 months after return, scheduling the hospital's teleconsults, tracking the care plan, and routing symptom reports to the hospital |
| Platform | A public website with an **AI Trip Planner**: anyone can generate a draft journey plan (hospital options, visa route, flights, stay, recovery, costs) from our verified data, then request it. To build a plan, the planner sends the AI model only allow-listed structured fields (procedure code, countries, timing, mobility needs, languages, preferences, yes/no flags, record IDs; no names, contact details, documents, prices or dates). Chat messages go to the model after automatic redaction, which is best-effort (see the data table and B6). It never gives medical advice; routes clinical questions to hospitals; and labels every item a draft until our team confirms it. A portal shows the journey, documents, bookings, payments and care plan |

**What we don't do**
- No diagnosis, treatment, medical advice or interpretation of reports.
- We never collect hospital bills; patients pay hospitals directly.
- No hospital commissions or referral fees (a decision pending your advice, A6).
- No medicine supply or shipping. No air ambulance (referral only).
- No transplant, surrogacy, assisted-reproduction or fertility cases.

**Markets**
- Launch hubs: **Kolkata** (Bangladesh) and **Mumbai** (Kenya and East Africa, plus long-haul markets).
- **Open intake** from other countries, subject to sanctions screening and a hold list.
- Later hubs and markets: Delhi NCR (Iraq, Central Asia, Nigeria), then the Gulf, the Horn of Africa and the islands.
- High-income markets (US, UK, EU, Canada, Australia) only after advice on package-travel and data laws (B9).

**Revenue**

| Tier | Price | What it covers |
|---|---|---|
| Free consultation | ₹0 | Estimates from up to 3 hospitals, an outline plan and a full-journey quote |
| **Essential** | Service fee, illustratively US$400–700 | Journey management and travel booking |
| **Complete** | Service fee, illustratively US$700–1,200 | Essential plus post-treatment care |

Flights, stays, transfers, interpreters and care services are charged at cost plus a disclosed margin. We collect travel costs before ticketing.

**Timeline**
- **From 23 Dec 2026:** platform build by our AI agent team, in parallel with partnerships.
- **No earlier than May 2027 [E]:** closed beta; the founder will confirm the date.
- **First real journeys:** once Part A is answered. No patient travels before T&Cs, insurance and your liability sign-off.
- **Public launch target:** about Sep 2027, under review (DECISIONS F-07, F-11, F-12).

## 3. Data flows

| Data | From | Why we need it | Shared with | Where it's held |
|---|---|---|---|---|
| Identity and contact details | Patient or caregiver | Account, coordination | Hospitals the patient chooses; suppliers as needed | India-region cloud |
| Passport and travel details for patient and attendants | Patient | Visa letter, flights, stay, transfers | Hospital (letter); partner agent and airline (tickets); stay (foreign-guest reporting); cab operator | India-region cloud; agent and airline systems |
| Health data (diagnosis, reports, imaging, medicines) | Patient | Opinions and estimates; care arrangements | Only the hospitals the patient chooses (consent per hospital); care providers receive the hospital's discharge plan (consent per provider); interpreters | Encrypted storage, India region |
| Hospital messages and translations | Hospital, interpreters | Single point of contact | Patient; translator ID logged | Encrypted storage, India region |
| Care-plan updates and symptom reports after return | Patient | Follow-up coordination | Treating hospital | India-region cloud |
| Planner form answers as allow-listed structured fields (procedure type and mobility needs are health-related; no names, contact details or document numbers), plus chat text after automatic redaction (names, contact details and document numbers removed; the filters are heuristic and can miss things). No documents | Planner users; derived by us | AI Trip Planner drafts; coordinator AI drafts | LLM vendor; inference outside India (the first-party API offers global or US inference only; ADR-006) | Vendor (retention per DPA, to be reviewed) |
| AI traces (inputs hash, outputs, validation results; no names) | Derived by us | Safety review and audit | Internal only | India-region cloud; 12 months |
| Consent records (type, scope, text version, time) | Patient, caregiver, planner user | Proof of consent | Internal only | India-region cloud; period to be set |
| Website analytics (only with the visitor's permission) | Visitors | Improve the website | Analytics provider (to be chosen) | Vendor |
| Messages | Patients, partners | Coordination | WhatsApp Business (Meta); email provider | Vendor |
| Payment data | Patient | Fee and travel collection | PA-CB gateway; sanctions screening | Gateway; we keep references |

**Pilots (from about March 2027):** the same flows, handled manually in an access-controlled workspace with a WhatsApp Business account. No personal phones or accounts. Real medical documents are collected only once the A1 consent form is in place. No patient data goes into AI tools in pilots (confirmed by the founder).

## 4. Money flows

| Payment | From | To | Route | Notes |
|---|---|---|---|---|
| Hospital treatment | Patient | Hospital | The hospital's own channels | **We never handle it** |
| Package service fee (Essential/Complete) | Patient (abroad) | MedJourney | PA-CB inward gateway, in foreign currency | Refund terms per A2 |
| Flights | Patient | MedJourney, which pays the partner agent | Gateway; collected **before** ticketing | Our service fee disclosed; airline fare rules apply |
| Stays, transfers, interpreters, care services | Patient | MedJourney, which pays the supplier | Gateway | Cost plus disclosed margin, as line items |
| Hospital to MedJourney | — | — | — | **None**, pending A6 |

## 5. Our working understanding (please confirm or correct)

This comes from desk research on 7 Nov 2026, mostly law-firm summaries and official portals. We are not relying on it.

1. **DPDP Act 2023** applies (s.3). The s.17(1)(d) exemption probably doesn't help us.
2. **SPDI Rules 2011** apply until DPDP Phase III (about 12–13 May 2027; exact date to confirm). Health data is sensitive personal data, so we need written consent, a privacy policy, a grievance officer and reasonable security practices.
3. **Incident reporting:** CERT-In's 6-hour rule applies now. DPDP Rule 7 (affected people without delay; a detailed report to the Board within 72 hours) applies from Phase III. CERT-In's directions (28 Apr 2022) also require ICT logs kept for a rolling 180 days within Indian jurisdiction, and a designated Point of Contact; CERT-In's FAQs (May 2022, Q35) say logs may also be stored outside India if they can be produced to CERT-In in reasonable time.
4. **Doctors' conduct:** IMC Regulations 2002, cl. 6.4.1, 6.1.1 and 7.19, bind registered doctors, not hospitals or facilitators. The 2023 NMC regulations are in abeyance. We found no national rule on hospitals paying facilitators.
5. **Facilitator licensing:** no mandatory national licence. NABH MVTF empanelment is voluntary.
6. **Travel:** Ministry of Tourism travel-agent approval is voluntary. IATA accreditation is needed only to issue tickets yourself, so we would book through an IATA-accredited partner.
7. **E-commerce:** the Consumer Protection (E-Commerce) Rules 2020 likely apply once we sell online. That means an Indian company, a resident nodal officer, a grievance officer, and complaints acknowledged within 48 hours and resolved within 1 month.
8. **Payments:** fees collected through an authorised PA-CB (inward) gateway (RBI Payment Aggregator Directions 2025). FEMA requires export proceeds to be realised within 9 months.
9. **GST:**
   - IGST s.13(8)(b) was omitted from 30 Mar 2026, so our own service fee paid in foreign exchange may be a zero-rated export under an LUT.
   - In-India services that need physical presence may be taxed where they are performed (s.13(3)(b)), and arranging accommodation may fall under s.13(4).
   - Air-ticket booking services may fall under CGST Rule 32(3).
   - A hospital commission would be a taxable domestic supply at 18%.
10. **Visas:**
    - An e-Medical visa allows up to 2 attendants. Bangladeshi nationals can get gratis e-Medical visas for 1 patient and up to 3 attendants (air travel).
    - Only hospitals on the MHA Medical & Ayush Visa Portal can issue invitation and extension letters.
    - e-Visas are described as non-extendable.
    - Some nationalities (e.g. Nigeria, Ethiopia, Tanzania) can't get e-visas, and Somali nationals must apply in person.
11. **Immigration and Foreigners Act 2025** and its rules: registration is required before day 180 of a stay. Hospitals and stays report foreign nationals.
12. **Telemedicine Practice Guidelines 2020** exclude consultations outside India, so follow-up teleconsults with patients abroad are run by the hospital, not by us.
13. **Restricted procedures:** THOTA and the Surrogacy Act 2021 (foreigners barred). These are out of our scope.

## 6. Questions

### Part A: needed within 3 weeks

These come before pilots handle real medical documents or book travel, and before we sign anything.

**A1. Pilot consent and privacy notice (SPDI now, DPDP from about 12–13 May 2027).**
- Please confirm when DPDP s.44(2) (omission of IT Act s.43A) commences, and that the SPDI Rules apply until then.
- What must the consent form and privacy notice contain to cover sharing records with up to 3 hospitals, care providers, interpreters, the travel agent and airlines?
- Should we incorporate before collecting any medical documents?
- Is WhatsApp Business acceptable for coordination messages, and should medical documents be kept off it?

**A2. Pre-commitments and refunds.**
- Can patients sign a non-binding, refundable pre-commitment now, with no money collected?
- When can we collect money?
- What refund and cancellation terms work for the service fee, given that travel costs follow airline and supplier rules?

**A3. Entity and registrations.**
- Please confirm the entity type (we assume a private limited company).
- What registrations do we need before we invoice the first foreign patient and before we book travel?

**A4. Fees, GST and payments** (jointly with a CA):
- Can the service fee be zero-rated as an export?
- How should we treat in-India services (s.13(3)(b)), accommodation (s.13(4)) and air-ticket booking (Rule 32(3))?
- How should invoices be structured to separate the fee from pass-through costs?
- How should we handle money collected for third-party suppliers under FEMA?

**A5. Hospital MoU/NDA.**
- Please draft a short MoU and NDA covering: our role as single point of contact; written clinical messages passed on verbatim; estimates within 48 hours; data sharing (we assume each party is an independent data fiduciary); confidentiality; escalation contacts; **no commission**.
- Can we show patients written estimates from different hospitals side by side?
- What must we avoid so that we never put a doctor in breach of the IMC 2002 rules on touting or solicitation?

**A6. Payments from hospitals.**
- Could accepting any payment from a hospital ever be lawful, and how would it have to be disclosed?
- This covers national law, the **West Bengal Clinical Establishments (Registration, Regulation and Transparency) Act 2017** (our understanding is that it regulates package rates and complaints; please confirm), and the regime in **Maharashtra**. Both cities are launch hubs.
- Can foreign patients use the West Bengal regulatory commission's complaint route?

**A7. Name clearance.**
- Is "MedJourney" registrable and safe to use in classes 35, 39, 42 and 44 (and 9 if we ship an app)?
- Vaidam Health acquired a company called **"MediJourney"** in June 2025.

**A8. Flight bookings through an IATA-accredited partner.**
- What does the partner agreement need to cover?
- Do we need any registration to sell tickets on a partner's stock?
- What is our liability for schedule changes, cancellations and refunds, and how should the T&Cs allocate it between us, the agent and the airline?

**A9. Liability as organiser of a bundled journey.**
- Under the Consumer Protection Act 2019, what responsibility do we carry for the services we bundle and sell (travel, stay, transfers, interpreters, care)?
- How should T&Cs and supplier contracts allocate it?
- What insurance do we need before the first patient travels (professional indemnity/E&O, public liability, cyber), and how much cover?

**A10. Post-treatment care.**
- What licences or registrations must home-care, nursing and physiotherapy providers hold in West Bengal and Maharashtra, and how do we verify them?
- How do we make sure that arranging care to the hospital's written plan, and routing symptom reports to the hospital, never amounts to practising medicine or giving medical advice?
- Please confirm that follow-up teleconsults with patients abroad must be run by the hospital.

### Part B: before launch (advice by end of April 2027)

**B1.** Could the DPDP s.17(1)(d) exemption ever apply to us?

**B2.** DPDP Phase III:
- What consent and notice wording do we need?
- Do consent managers (Phase II, from 13 Nov 2026) affect us?
- What is the status of the proposed 12-month compression?
- Please review our breach runbook against both the CERT-In and the DPDP clocks.
- DPDP Rule 8(3) requires keeping personal data, associated traffic data and logs for at least one year (Seventh Schedule purposes). How does this fit our shorter periods (30-day anonymous planner sessions, 90-day passport deletion, 30-day account deletion)?

**B3.** Liability allocation, final patient T&Cs, indemnities, and insurance limits as volumes grow.

**B4. E-commerce:** what do the E-Commerce Rules require toward consumers outside India? Apply the CCPA dark-patterns guidelines to our checkout and to the upgrade from free to paid.

**B5. Caregivers:** when can a caregiver act for an adult who cannot consent? Is a patient authorisation captured online valid? How does DPDP Rule 11 apply?

**B6. LLM vendor:** what transfer and residency limits apply under DPDP Rule 15? Is the data we send (allow-listed structured fields, including health-related procedure type and mobility needs, and chat text after best-effort redaction) still personal data? How do the CERT-In log rules (180 days, Indian jurisdiction; FAQ Q35) apply to vendor logs held outside India?

**B7. Visa extensions:** can an e-Medical visa holder's stay be extended in practice? An immigration practitioner may be the right adviser.

**B8. Marketing:** review the claims register, the rules on testimonials, and the ASCI/consumer-law position on comparing hospitals. How do we say "high-quality" or "best" without making unverifiable claims?

**B9. Home-country law, prioritised by wave.**
- **Wave 1 (Bangladesh, Kenya):** data protection (e.g. the Kenya Data Protection Act 2019 and any registration duty), rules on marketing medical travel or recruiting patients, and collecting foreign-currency fees.
- **Wave 4 (US, UK, EU):** UK Package Travel Regulations and ATOL, EU Directive 2015/2302, US state seller-of-travel laws, and GDPR/UK GDPR. Until you advise otherwise, we won't sell flights or packages to residents of these markets.
- If home-country counsel is needed, please recommend the type of firm.

**B10. Sanctions and AML:** what screening, KYC thresholds and record-keeping apply to payments from many countries? Please review our hold list (currently Afghanistan, Yemen, Sudan, Russia and Iran, case by case only).

## 7. Documents to draft or review

| Part | Document |
|---|---|
| A | Pilot consent form and privacy notice (SPDI, ready for DPDP) |
| A | Refundable pre-commitment form |
| A | Hospital MoU and NDA |
| A | Partner-agent (flight booking) agreement: review the agent's terms |
| A | Short supplier terms for stays, cab operators, interpreters and care providers |
| A | Journey T&Cs for pilots, including travel terms and the responsibility split |
| A | Contractor, advisor, NDA, take-home and founder IP documents: see the separate [Contractor Agreement Brief](05-Contractor-Agreement-Brief.md) |
| B | Final patient T&Cs; refund policy; grievance policy |
| B | DPDP privacy notice and consent texts |
| B | Full partner agreements |
| B | Review of the marketing claims register |

## 8. Name check (the founder does this first)

1. Search "MedJourney", "Med Journey" and "MediJourney" on the IP India public trademark search, in classes 35, 39, 42 and 44 (and 9 for an app).
2. If a similar mark exists for medical-travel or healthcare services, stop. Choose a new name and repeat the search before buying a domain or contacting hospitals.
3. If nothing blocks it, buy the domain and set up a business email address and a WhatsApp Business number. Then ask for a clearance opinion (A7) and file.
4. Before marketing in each market, check that market's trademark office, e.g. Bangladesh (Department of Patents, Designs and Trademarks) and Kenya (Kenya Industrial Property Institute).

## 9. Send with this brief

- Plan v2, §2 (responsibility split), §3 (service) and §8 (new legal areas), exported to PDF.
- PRD Part 3 §19, the compliance map with sources.
- Drafts for review, once the founder approves sending: `Phase-0/legal/drafts/` (pilot consent form, privacy notice, planner notice C8 and the counsel cover note).
