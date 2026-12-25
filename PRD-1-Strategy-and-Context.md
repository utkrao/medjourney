# MedJourney PRD — Part 1: Strategy and Context

> **v0.4 (23 Dec 2026):** updated to the full-service model, the AI Trip Planner as core product, multi-country intake from Kolkata and Mumbai, and development-first delivery. Consistent with [Plan v2](PLAN-v2-Full-Service.md).
>
> **Sprint 4 revision (24 Dec 2026, T-044).** The label stays v0.4. Minimal edits so the text matches recorded decisions: development started 23 Dec 2026 and the AI agent team builds, with no hiring until the founder says so (F-11, F-12); public launch about Sep 2027 (F-07); staffed service tagged "once staffed" and the fixed one-business-day promise replaced (F-15). Fix pass (C-42): the 10-journey target is tagged an [E] stretch target. Every change is listed in `ops/reports/T-044.md`.

**Covers PRD sections 1–8** · Status: **v0.4** · Date: 2026-12-23 (first drafted 2026-11-06)

> **How to read this document.** Every claim is tagged:
> **[F]** verified fact from a stable, well-known source (still re-check before external use) · **[H]** hypothesis to test · **[E]** estimate/assumption stated by us · **[R]** recommendation.
> Web research was run on 2026-11-07; market, visa and competitor facts in §4 carry source links. Anything still marked **[VERIFY]** is open (Appendix F). No partnerships or integrations are claimed to exist; planning numbers are assumptions unless sourced.

---

## 1. Executive Summary

**What MedJourney is.** A **full-service medical travel company** for international patients coming to India for planned treatment. MedJourney takes care of everything except the medicine:
- the patient's single point of contact with hospitals;
- visa coordination;
- flights for the patient and attendants;
- stay, transfers and interpreters;
- post-treatment care, including 6 months of follow-up after the patient returns home.

Hospitals carry full clinical responsibility. At the centre of the product is an **AI Trip Planner**: anyone can get a complete, honest, editable journey plan with real costs in minutes, then turn it into a coordinated journey.

**The core insight.** Patients don't lack hospital listings. They lack **one accountable company and one honest plan with a total cost and a clear status for every piece**. The wedge is *end-to-end responsibility with trust labelling*, delivered through a planner that shows the whole journey before anyone commits.

**Decisions (founder, 7 Nov and 23 Dec 2026) [decided].**

| Decision | Outcome |
|---|---|
| Model | **Full-service operator.** We book and manage every non-clinical service after payment. Flights go through an IATA-accredited partner agent (D4). We never collect hospital bills (D3) |
| Core product | **AI Trip Planner (patient-facing)**: retrieval-only from verified data; numbers from code; deterministic rules; clinical questions routed to hospitals; staged release with hard-gate evals (Part 2 §11) |
| Website | **Professional quality bar** as a release requirement (Part 3 §14.0) |
| First specialty | **Elective orthopaedics**; other planned specialties case by case |
| Markets | **Open intake from all countries.** Launch hubs **Kolkata** (Bangladesh) and **Mumbai** (Kenya/East Africa, long-haul) (D2). Delhi NCR in wave 2; high-income markets in wave 4 after compliance (D5) |
| Revenue | **Free consultation + Journey Essential (US$400–700) / Journey Complete (US$700–1,200)**, plus travel and care at cost with disclosed margins. **No hospital referral fees** (D1) |
| Delivery | **Development started 23 Dec 2026:** the AI agent team builds (F-11, F-12). Interviews optional. Partnerships and legal run in parallel and gate only exposure to real patients (Part 4 §23, §29) |
| Team | The founder and the AI agent team (mj-ceo and the specialists). Nobody is hired until the founder says so (F-11); counsel and CA continue as professional services (Part 4 §24.0) |
| Goal | Public launch **about Sep 2027** (F-07); **10 paid journeys by Sep 2027** [E] stretch target, with contribution ≥ ₹15k each |

**What success looks like.** Not plans generated, but **full journeys completed safely**: patient home, follow-up done, no unresolved serious incident. Paid packages bought by people who first used the planner.

**Biggest risks.**
1. Liability creep: patients blaming us for clinical outcomes.
2. AI plans that state something wrong.
3. Leading competitors are "free for patients".
4. **Partner data late for launch**, because the founder starts without contacts.
5. **Building before validating**: interviews were skipped by choice, so closed beta and live data must compensate.
6. Bangladesh visa fragility.
7. Spreading too thin across countries.

**Compliance timing:** DPDP's main obligations start 13 May 2027, before public launch.

---

## 2. Product Vision and Positioning

**Vision.** Make medical travel to India safe, transparent and effortless: one plan, one price view, one accountable team, from the first question to the last follow-up.

**Positioning statement.** *For international patients and their families planning treatment in India, MedJourney is the full-service medical travel company that takes care of everything except the medicine. Its AI Trip Planner shows the whole journey and its real cost up front, and its team runs it end to end. Unlike hospital desks (one hospital, one stage), opaque facilitators (sales-led, hospital-paid) or travel sites (no medical context).*

**Brand principles [R].**
1. **Everything except the medicine.** We own the journey; the hospital owns the treatment.
2. **Status honesty.** Every item is labelled Estimated / Requested / Quoted / Confirmed.
3. **Not a doctor.** Clinical messages come from the hospital, word for word.
4. **Patient-first economics.** Fees and margins disclosed up front; no hospital commissions.
5. **Human backstop.** A named coordinator is always reachable.
6. **Professional and calm.** The website and every message look and sound like a trustworthy healthcare company.

**Critical design principle (hard requirement).** AI-generated plans are *proposals*. The platform never invents availability, quotes or medical clearance. Clinical decisions, treatment scheduling, fitness to travel, post-treatment restrictions and discharge timing require confirmation by qualified clinicians.

---

## 3. Problem Statement

### 3.1 Problem analysis (18 problems, triaged)

Legend — **Importance** (to patient outcome/trust), **Digital fit** (can software alone solve), **Needs partners** (operational dependency). Ratings are **[H]** based on domain reasoning; validate in Phase 0 interviews.

| # | Problem | Importance | Digital fit | Needs partners | MVP stance |
|---|---|---|---|---|---|
| 1 | Hard to identify trustworthy hospitals/doctors | **Critical** | Medium (verification data + display) | Yes (hospitals, accreditors) | Curated, manually verified directory |
| 2 | Opaque treatment pricing | **Critical** | Medium (structure/compare quotes) | Yes (provider quotes) | Standardised quote request + labelled ranges |
| 3 | Hard to compare hospitals across cities | High | High | Low | Side-by-side from verified fields |
| 4 | Coordinating appointments/consults | **Critical** | Low–Med | Yes | Coordinator-run, tracked in software |
| 5 | Documentation / medical visa uncertainty | **Critical** | Medium (checklists) | Yes (hospital invitation letter, govt) | Guidance + checklist built on current portal rules (§4.1); **no immigration advice claims** |
| 6 | Language/culture barriers | High | Low–Med | Yes (interpreters) | Interpreter request service; bilingual coordinator |
| 7 | International flights | High | High (fare search) | Yes (IATA partner agent) | **We book** through the partner after payment; flexible returns (D4) |
| 8 | Recovery-friendly accommodation | High | Medium | Yes | 3–5 vetted partner stays |
| 9 | Local transport/mobility | High | Medium | Yes | Partner cab/airport pickup via request |
| 10 | No help for accompanying family | High | Medium | Yes | Companion fields + stay/logistics |
| 11 | Post-op recovery uncertainty | **Critical** | Low | Yes (clinicians, licensed home-care) | Care arranged from the hospital's written plan; 6-month follow-up (Complete) |
| 12 | Fragmented services | **Critical** | **High** (this is the product) | Yes | Core value proposition |
| 13 | Date changes cascade | High | **High** (dependency engine) | Yes | Core differentiator |
| 14 | Unexpected costs/coordination failures | **Critical** | Medium | Yes | Total-cost view + contingency buffer |
| 15 | No structured communication | High | **High** | Low | Timeline, notifications, chat/ticket |
| 16 | Hard to get follow-up after returning | High | Medium | Yes | Teleconsult scheduling with the treating hospital; concerns routed to it |
| 17 | No total-journey cost visibility | **Critical** | **High** | Medium | Budget with confidence labels |
| 18 | Trust, fraud, safety concerns | **Critical** | Medium | Yes | Verification badges, status honesty, named humans |

**Most important (top 5):** #1, #2, #12/#17 (fragmentation + total cost), #4, #18.
**Easiest to address digitally:** #3, #7, #12, #13, #15, #17.
**Require operational partnerships:** #1, #2, #4, #5, #6, #8–#11, #16.
**Implication [R]:** MedJourney is a *software-led operations business*. The AI Trip Planner and platform handle structure, visibility, dependencies and costs; our team and partners deliver everything physical; hospitals deliver everything clinical.

### 3.2 Why medical travel is not leisure travel

| Dimension | Leisure travel | Medical travel |
|---|---|---|
| Dates | Fixed by traveller | Driven by clinician/hospital schedule; shifts after tests |
| Duration | Known | Uncertain (recovery, complications, extended stay) |
| Stakes | Inconvenience | Health outcomes, possible emergency |
| Cancellation | Fee/refund | May be medically forced; cascading dependencies |
| Mobility | Normal | Reduced, post-surgical restrictions, wheelchair, fatigue |
| Companions | Optional | Often essential caregiver; also needs a visa/stay |
| Data | Low sensitivity | Health data — high sensitivity, cross-border |
| Trust | Reviews suffice | Needs verified credentials, accreditation |
| Regulation | Travel/consumer law | + healthcare, visa (medical/attendant), data protection, advertising limits |
| Post-trip | None | Follow-up, records, complications |

### 3.3 Problem statement (concise)

> *International patients considering treatment in India must stitch together hospitals, doctors, visas, flights, stays, interpreters, transport and recovery across many unconnected parties, with unclear prices, shifting dates and few ways to tell trustworthy providers from risky ones. The result is avoidable cost, anxiety, delay and — at worst — unsafe care transitions. MedJourney replaces this patchwork with one verified, editable, cost-transparent journey plan backed by human coordinators.*

---

## 4. Market Research and Opportunity

> **Research status (updated 2026-11-07).** Web research ran on 2026-11-07 (sources linked inline). Where an official page could not be opened, figures come from parliamentary replies quoted in reputable press; those are marked *(press-quoted)*. Re-check before investor use.

### 4.1 Market facts

| Topic | What we found | Status |
|---|---|---|
| India as medical-travel destination | Government "Heal in India" initiative (announced 2022; FY2025-26 Budget committed to visa easing and promotion with the private sector — [PIB](https://www.pib.gov.in/FactsheetDetails.aspx?Id=149116)); FY2026-27 Budget proposed 5 regional medical hubs with facilitation centres ([Outlook](https://www.outlookindia.com/healthcare-spotlight/indias-medical-tourism-market-may-nearly-double-by-2030-says-government)). The planned one-stop medical-travel portal was "under development" per KPMG in Jul 2025 ([KPMG](https://assets.kpmg.com/content/dam/kpmgsites/in/pdf/2025/07/heal-in-india-catalysing-medical-and-wellness-tourism-for-a-healthier-global-future.pdf)); no evidence it has launched | **[F]**; portal launch not verified |
| Inbound patient volume (foreign tourist arrivals for medical purpose) | **2023: 659,356 · 2024: 644,387 · 2025: 507,244** (~5.5% of 9.15M foreign arrivals) — Ministry of Tourism data via Rajya Sabha reply (Aug 2025) and Govt statement (May 2026) *(press-quoted)* ([Outlook](https://www.outlookindia.com/healthcare-spotlight/indias-medical-tourism-market-may-nearly-double-by-2030-says-government), [NextIAS](https://www.nextias.com/ca/current-affairs/04-05-2026/medical-tourism-india)). e-Medical visa users: 35,175 in 2024 ([Rajya Sabha](https://rsdebate.nic.in/bitstream/123456789/758050/1/PQ_267_06022025_U403_p298_p308.pdf)) — most Bangladeshis use regular medical visas, not e-visas | **[F]** high confidence |
| Key origin countries (2025) | **1 Bangladesh 325,127 (~64%)** · 2 Iraq 30,989 · 3 Uzbekistan 13,699 · 4 Somalia 11,506 · 5 Turkmenistan 10,231 · 6 Oman 9,738 · 7 Kenya 9,357. In 2024 Bangladesh was 482,336 (~75%). Sri Lanka, Nepal and Nigeria are **not** in the 2025 top 7 *(press-quoted, same sources)* | **[F]** |
| Bangladesh corridor shock | After Aug 2024 India limited Bangladeshis to medical/emergency visas at ~1,000–1,500/day (vs 5,000–8,000 before) and closed 11 of 16 visa centres; Bangladeshi medical arrivals fell ~33% in 2025. Tourist visas **resumed 28 Jun 2026**; Kolkata hospitals reported footfall recovering to ~50–80% of pre-crisis by mid-2026. Visa-slot touting (~₹8,000 per slot) and two centre-closure episodes (Aug 2024, Dec 2025) show fragility. Patients diverted to Thailand, Malaysia and China ([Daily Star](https://www.thedailystar.net/news/bangladesh/news/india-resumes-tourist-visas-bangladeshis-after-nearly-two-years-4208051), [Prothom Alo](https://en.prothomalo.com/bangladesh/1t4bjnpk7r), [Medical Buyer](https://medicalbuyer.co.in/after-thaw-in-relations-bangladeshi-patients-start-returning-to-kolkata-hospitals/), [Business Today](https://www.businesstoday.in/india/story/indias-medical-tourism-takes-a-hit-as-patient-arrivals-from-bangladesh-plunge-amid-visa-restrictions-466418-2025-03-02)) | **[F]** to Jul 2026; Aug–Nov 2026 status **not verified** |
| Market size & growth | Estimates diverge widely: Govt (May 2026) **$8.7bn (2025) → $16.2bn (2030)**; other reports range from $7.7bn (2024) to $18.2bn (2025) ([Outlook](https://www.outlookindia.com/healthcare-spotlight/indias-medical-tourism-market-may-nearly-double-by-2030-says-government), [IANS](https://ianslive.in/indian-medical-tourism-market-to-surge-from-182-bn-in-2025-to-582-bn-by-2035-report--20250717150603)). ~507k arrivals × typical package values does not reach these totals, so they likely include wellness and wider spend | Use the **government figure** and arrival counts; treat others as low-confidence |
| Popular treatments | Orthopedics (joint replacement), cardiac (bypass/valve/interventions), oncology, organ transplant (restricted for foreigners — see Legal), fertility/IVF, dental/cosmetic, ophthalmology, bariatric | **[F]** general; **[VERIFY]** shares |
| Hub cities | Delhi NCR, Mumbai, Chennai, Bengaluru, Hyderabad, Kolkata, Kochi/Kerala, Ahmedabad | **[F]** |
| Accreditation | NABH (national), JCI (international), NABL for labs; used as trust signals but not a guarantee of any specific doctor/procedure quality | **[F]**; **[VERIFY]** each hospital's *current* status directly with accreditor |
| Cost competitiveness | Total knee replacement for international patients is commonly marketed at **~$4,000–8,000** per knee in India vs >$30,000 in US/UK ([Medical Tourism Association guide, Apr 2026](https://www.better.medicaltourism.com/article/knee-replacement-cost-in-india-full-price-guide); aggregator average ~$5,750, [PlacidWay](https://www.placidway.com/search-medical-pricings/Knee-Replacement-Total-or-Partial+Orthopedic-Knee-Surgery/India/1)). Knee implants are under an NPPA price cap, extended to 15 Nov 2026 ([Medical Dialogues](https://medicaldialogues.in/news/industry/medical-devices/nppa-continues-price-cap-on-orthopedic-knee-replacement-implants-for-another-year-till-november-15-2026-158881)) — check renewal. No Kolkata chain publishes USD package prices | Marketing sources only; get written quotes |
| Facilitators | Hospitals paying facilitators a commission is openly acknowledged by Bookimed, Vaidam, Lyfboat and Healthtrip (§4.6). Reported percentages (15–35%) come from consultancies without primary data — **not verified**. Malpractice has been reported (e.g., translators taking 30–40%, [The Wire 2017](https://science.thewire.in/health/medical-tourism-india-scams/); Kenya deporting patient recruiters, [Business Daily](https://www.businessdailyafrica.com/news/Kenya-throws-out-2-Indian--doctors-/539546-3978000-p055riz/index.html)) | **[F]** model; percentages unverified |
| Visa mechanics | **e-Medical visa**: portal now states one year from arrival, multiple entries (its FAQ still says 60 days — contradictory); max **2 e-Medical Attendant** visas per patient; apply ≥4 and ≤120 days before arrival; needs a hospital letter. Bangladesh, Sri Lanka, Kenya eligible; **Nigeria, Ethiopia, Tanzania not e-visa eligible** (paper Medical visa via mission/VFS) ([Indian Visa portal](https://indianvisaonline.gov.in/evisa/tvoa.html), [Legit.ng](https://www.legit.ng/world/1719643-india-releases-full-list-32-african-countries-eligible-e-visa-2026/)). e-Visas are "non-extendable" per the portal. Since Jul 2024 Bangladeshis can get gratis e-Medical visas for 1 patient + up to 3 attendants (air travel) ([IATO](https://iato.in/circulars/view/1750)), but most still apply through visa centres. **Hospitals must be registered on the MHA Medical & Ayush Visa Portal to issue invitation and extension letters** ([FRRO](https://indianfrro.gov.in/frro/medicalvaluetravel)) | **[F]** high on attendants/eligibility; medium on validity |

### 4.2 Current patient discovery and booking patterns [H]

1. Word of mouth/diaspora/WhatsApp groups and Facebook communities.
2. Facilitators/agents (local-country and India-side) — often the primary channel in South Asia and Africa.
3. Hospital international-patient department websites; direct enquiry by email/WhatsApp.
4. Directories/marketplaces (lead-generation style).
5. Doctor referral from home-country physician.

Booking is typically: enquiry → send reports → remote opinion + quote (days) → invitation letter → visa → travel → hospital-arranged pickup. Pain: each step is a separate chat thread.

### 4.3 International patient trust barriers [H]
Hidden charges after arrival; quote ≠ final bill; unverified doctors; facilitators who disappear; unclear complication handling; payment safety (advance deposits); language; fear of being alone abroad; negative stories travelling by word of mouth.

### 4.4 Segment evaluation

Scoring: 1 (poor) – 5 (strong). **All scores are [H] team judgement to be replaced by Phase-0 evidence.** Weighting equal for transparency; founder may reweight.

| Criterion | Bangladesh | Nepal | Sri Lanka | Middle East (Gulf/Iraq) | East/West Africa | SE Asia (e.g., Myanmar, Maldives*) |
|---|---|---|---|---|---|---|
| Addressable demand (2025 arrivals, §4.1) | 5 (325k) | 3 | 2 (not in top 7) | 4 (Iraq 31k, Oman 10k) | 4 (Somalia 12k, Kenya 9k) | 2 |
| Ease of acquisition (communities, language, channels) | 4 | 4 | 3 | 2 | 2 | 2 |
| Language fit (needs interpreter) | 4 (Bengali coordinator; Kolkata shares language) | 4 (Hindi/Nepali overlap) | 3 (English/Tamil/Sinhala) | 2 (Arabic needed) | 3 (English-speaking mostly) | 2 |
| Travel connectivity | 5 (short flight/road/rail) | 5 (flight/road) | 4 (short flights to Chennai/Delhi) | 4 | 3 (fewer direct flights) | 3 |
| Coordination complexity (higher = more value for MedJourney, but harder to serve) | 3 | 2 (low need) | 3 | 4 | 5 | 3 |
| Willingness to pay for coordination | 3 | 2 | 3 | 4 | 4 | 3 |
| Partnership feasibility | 4 | 4 | 4 | 3 | 3 | 2 |
| Regulatory/geopolitical constraint (5 = few constraints) | **2** (visa curbs Aug 2024–Jun 2026; centre closures; slot touting) | 5 (open border, no visa for Nepali citizens [F]) | 4 (e-visa eligible) | 3 | 3 (Kenya e-visa eligible; Nigeria/Ethiopia paper visa only; payments, fraud) | 3 |
| **Total (/40)** | **30** | 29 | **26** | 26 | **27** | 20 |

*Maldives is South Asia; shown with SE Asia only for brevity.

> Nepal scores high on feasibility but **low on need for coordination and willingness to pay** (patients can self-arrange, no visa). Treat as a later volume segment.

**Launch markets and hubs [decided 23 Dec 2026].** The segment scores above remain useful context. The founder's direction is to **target all the big source countries**, so the plan moves from "one corridor plus fallback" to a portfolio:

1. **Bangladesh → Kolkata (wave 1).** Still about 64% of India's medical arrivals, with language and connectivity fit. Risk: visa fragility. Monitored, not gated, because other markets carry the business if Bangladesh slows.
2. **Kenya and East Africa → Mumbai (wave 1).** #7 source country in 2025 (9,357); e-visa eligible; English; nonstop Nairobi–Mumbai flights. Best fit for a full-service package with flights. Tanzania and Ethiopia need paper visas.
3. **Open intake from every other country** from day one, served from the two hubs. Exceptions are hold-list countries and Wave-4 residents, who get no flight-inclusive packages.
4. **Wave 2 (Delhi NCR):** Iraq, Uzbekistan/Turkmenistan, Nigeria.
5. **Wave 3:** Gulf, Somalia/Ethiopia, Maldives, Sri Lanka.
6. **Wave 4:** US, UK, EU, Canada, Australia (after compliance).

Somali nationals apply in person at Addis Ababa or Nairobi ([Embassy of India, Addis Ababa](https://eoiaddisababa.gov.in/wp-content/uploads/2025/10/Revised-Guidelines-on-Issue-of-Medical-Visa-to-Somali-Nationals-07-October-2024.pdf)). Sri Lanka has low proven volume. The full market table is in Plan v2 §4.3.

### 4.5 Hubs and launch gates

| Choice | Decision | Evidence level |
|---|---|---|
| Launch hubs | **Kolkata + Mumbai** (D2). Chains present in both (Apollo and Fortis) are approached first. Narayana's Mumbai unit appears to be paediatric [VERIFY] | **[F]** demand and flights (§4.1); **[H]** hub fit |
| Kolkata hospital candidates | Apollo Multispeciality, Desun, Narayana RN Tagore, Manipal (ex-AMRI) / Medica, Peerless, and others (Outreach Pack §2). Accreditation re-verified at source | **[F]** presence; verify each |
| Mumbai hospital candidates | List to be built (Outreach Pack §11): chain units first, then single-city hospitals with joint-replacement programmes | To build |
| Specialty | **Elective orthopaedics** first | **[R]** |
| Gate (exposure, not development) | Public launch needs **≥2 verified, MHA-portal-registered hospitals per hub** with procedure protocols. If one hub is late, launch with the other (Part 4 §29) | **[R]** |

### 4.6 Competitive landscape

> Researched 2026-11-07. Scale and funding figures are **company claims** unless stated. Several pages loaded only as search snippets; re-check before external use.

**Named direct competitors**

| Competitor | Offer & coverage | Who pays | Scale / funding (claimed) | AI | MedJourney differentiation |
|---|---|---|---|---|---|
| **Healthtrip** (Delhi, 2019) | Visa invitation, hotel, pickup, translators, free second opinion; India + 5 other countries ([site](https://www.healthtrip.com/)) | "No extra cost" to patients; earns from hospitals, airlines, hotels ([YourStory](https://yourstory.com/ys-gulf/delhi-health-travel-startup-healthtrip-middle-east)) | 110k+ patients, 1,585+ hospitals; ~$3.5–5M raised | AI chat widget | Neutral comparison; visible total cost and statuses |
| **Vaidam Health** (2016) | Free opinion + estimate in 48h, visa, interpreters, free transfers, stay, nursing ([site](https://www.vaidam.com/)) | Free; hospitals pay under MoUs; ~90% of patients pay nothing ([MTT](https://medicaltraveltoday.com/?p=23287)) | 100k+ patients; acquired "MediJourney" (Jun 2025) ([YourStory](https://yourstory.com/2025/06/vaidam-health-acquires-medijourney-to-boost-global)) — **name clash, see note** | Planned | As above |
| **MediGence** (2016) | Teleconsults, second opinions, travel, post-care; 20+ countries | Not stated | 500+ hospitals | Markets itself as "first AI-powered medical travel platform" ([about](https://medigence.com/about-us)) | AI is not a differentiator |
| **Lyfboat** (2015) | Marketplace, 24/7 help, cost calculator | Commission per hospital transaction; "free to use" ([YourStory](https://yourstory.com/2019/09/healthcare-startup-lyfboat-medical-tourism-expedia)) | ~70 hospitals (2019); NABH-accredited facilitator | — | — |
| **Bookimed** (Kyiv, 2014) | Global clinic marketplace, 32 countries | Clinic commission; optional $200 deposit; paid placements labelled ([policy](https://us-uk.bookimed.com/page/finance-policy/)) | 1,500–2,400 clinics (claims vary) | "Sofia" AI coordinator, 14 languages, hands off to humans | Closest UX benchmark for AI + human hand-off |
| **PlacidWay** (US, 2007) | Global marketplace, packages, quotes | Not stated | 2,000+ clinics claimed | AI assistant | Lists unproven stem-cell therapies in India — a trust contrast |
| **CureMeAbroad** (Pune, 2025) | AI cost estimator, clinical matching, multilingual; planning overseas experience centres | Not disclosed | $600k pre-seed (Apr 2026) ([ISN](https://indianstartupnews.com/funding/ai-powered-medical-tourism-discovery-platform-curemeabroad-raises-600000-to-boost-growth-11753899)) | Core | **Closest analogue** — watch closely |
| Others | Forerunners, IndiCure ("free", hospital-negotiated), Credihealth (mainly domestic), WhatClinic (lead sales to clinics, from €10/lead) | Mostly provider-paid | — | — | — |

**Competitor types**

| Type | Business model | Strengths | Weaknesses | MedJourney differentiation |
|---|---|---|---|---|
| **Hospital international patient desks** (Apollo, Fortis, Max, Narayana, Manipal) | Free to patient; sells own treatment | Free pickup, visa invitation letters, interpreters, partner hotel rates, cost estimates after specialist review ([Fortis](https://www.fortishealthcare.com/international-patients), [Narayana](https://www.narayanahealth.org/hospitals-clinics/bangalore/narayana-health-city-international-wing)) | Single-hospital; no neutral comparison; limited recovery/companion logistics | Neutral multi-hospital view; recovery + companion coordination; **partner rather than replace** |
| **Independent facilitators/agents** | Hospital commission and/or patient mark-up | Personal trust, local language, on-ground help | Opaque, variable quality, fraud reports | Accountability, records; **possible channel partners** |
| **Travel platforms** (MakeMyTrip, Booking.com, Skyscanner) | Commission/ads | Inventory, price, UX | No medical context or date flexibility | Medical-aware sequencing; we book on the patient's behalf through an IATA partner |
| **General AI assistants/planners** | Free/subscription | Great UX | No verified inventory; hallucination risk; no accountability | Verified data + rules + human confirmation |

**What the research changes [R]:**
1. **"Free for patients" is the market norm** — the main Indian facilitators are paid by hospitals. A patient-paid fee must answer "why pay when Vaidam is free?" The answer has to be *neutrality* (no hospital pays us to steer you), *total-journey cost visibility* and *recovery/companion coordination*. **Decision (23 Dec 2026): full-service packages.** The planner, consultation and estimates are free (matching the market); patients pay for the managed journey (Essential/Complete) and get travel and care at disclosed rates (Part 3 §18.2). No hospital fees (D1).
2. **Hospitals already give pickup, visa letters and interpreters free.** Don't sell those; coordinate them.
3. **AI assistants are becoming standard** (Bookimed's Sofia, MediGence, CureMeAbroad). AI is table stakes, not a moat.
4. **NABH MVTF empanelment** is voluntary and cheap (₹5k application + ₹20k/yr + GST) — get it as a trust signal.
5. **Name clash:** Vaidam acquired a company called "MediJourney" in Jun 2025. Check trademark/brand conflict with "MedJourney" before launch.

### 4.7 Competitive moat (not AI alone)

AI itinerary generation on its own is **commodity** and not defensible. The AI Trip Planner is the product's face, but its quality comes from the moats below, above all the verified data it retrieves from. Candidate moats, in order of durability **[H]**:

1. **Verified, structured provider/partner data with real quote and response-time history** (hard to copy; compounds with each journey).
2. **Operational playbooks and partner network in a narrow corridor** (e.g., Dhaka↔Kolkata orthopedics) — corridor density beats breadth.
3. **Journey dependency graph + outcome data** (what changed, what failed, what each package really cost) → better estimates and fewer failures.
4. **Trust asset**: verified patient reviews, status-honest records, low complaint rate.
5. **Channel relationships** with diaspora communities, referring doctors, honest facilitators.
6. **Switching cost**: documents, history, companion profiles, and follow-up records live in MedJourney.

---

## 5. Target Users and Personas

> Personas are **[H] composite hypotheses**, not real individuals. Replace with interview-derived versions after Phase 0.

### Persona 1 — Rahim, elective-treatment patient (Patient)
| Field | Detail |
|---|---|
| Background | 54, Dhaka; knee osteoarthritis; small-business owner; has local ortho opinion recommending replacement; quotes at home are long-wait or expensive |
| Goals | Replace knee safely, affordably, without long wait; return to work |
| Motivations | Cost, shorter waiting time, a Bengali-speaking environment |
| Pain points | Doesn't know which Kolkata hospitals are credible; WhatsApp from many agents with different prices; unsure about visa/attendant |
| Trust concerns | Advance payments; hidden charges; agent disappearing; will the surgeon be the one who meets him |
| Digital literacy | Medium: WhatsApp/Facebook fluent; mobile-first; limited patience for long forms |
| Budget sensitivity | **High**; budget fixed; wants a total with buffer |
| Expected behaviour | Phone-first, may start on mobile, wants to speak to a human early; shares reports on WhatsApp |
| Typical journey | Sees Facebook post → lands on page → submits short inquiry → receives coordinator call → gets 2–3 hospital quotes → picks → visa → trip → surgery → recovery → return |
| Success criteria | No surprise bills; clear day-by-day plan; family accompanied; safe return; would recommend |

### Persona 2 — Mrs. Okello, complex/high-value planned treatment (Patient)
| Field | Detail |
|---|---|
| Background | 47, Nairobi; planned cardiac valve/oncology follow-on; local specialist suggested overseas options |
| Goals | Best clinical team; continuity of care; second opinion |
| Pain points | Medical reports spread across systems; time zones; unclear who is clinical lead; must coordinate multiple specialists; longer, uncertain stay |
| Trust concerns | Clinical competence, accreditation, complication handling, payment security |
| Digital literacy | High |
| Budget sensitivity | Medium; values quality, needs financing certainty |
| Expected behaviour | Reads detail; wants doc upload with consent control; video consult early |
| Journey | Inquiry → secure records upload → hospital opinion(s) → tele-consult → plan → multiple staged dates |
| Success | Clinician-confirmed plan; contingency plan; extended-stay plan |
> **MVP note [R]:** in scope through the **Mumbai hub**. Complex, multi-stage cases (cardiac, oncology) are handled case by case through a coordinator; the planner builds logistics with the hospital plan marked TBD.

### Persona 3 — Farhana, caregiver/organiser (Caregiver)
| Field | Detail |
|---|---|
| Background | 31, Chittagong; arranging treatment for her father; manages family finances |
| Goals | Make decisions for patient, keep family informed, avoid mistakes |
| Motivations | Reduce risk, make a defensible choice for family |
| Pain points | Patient not tech-savvy; must collect documents; she will travel as attendant — needs her own visa/stay; lacks authority to consent to medical data sharing |
| Trust concerns | Who sees father's data; legal consent when she acts for him |
| Digital literacy | High |
| Budget sensitivity | High; also asks for companion costs |
| Behaviour | Primary account holder; invites patient; heavy use of itinerary sharing, cost view |
| Success | Patient consent properly recorded; attendant logistics solved; one place for all updates |
> **Product requirement:** caregiver-as-account-owner with explicit *patient authorisation* record and granular medical-data permissions.

### Persona 4 — Dr. Anita Sen, hospital international-patient coordinator (Provider)
| Field | Detail |
|---|---|
| Background | IPD coordinator at a Kolkata private hospital; handles 30–80 inquiries a week by email/WhatsApp |
| Goals | Qualified leads, complete case info, fewer repetitive questions, on-time pickup coordination |
| Motivations | Fill appointments, reduce no-shows, protect hospital reputation |
| Pain points | Incomplete inquiries; agents' misrepresentation; shifting dates; unclear who pays |
| Trust concerns | Will MedJourney represent the hospital accurately; commission expectations; data privacy |
| Digital literacy | Medium; email/Excel/WhatsApp; will not adopt a complex portal |
| Behaviour | **Wants requests by email/WhatsApp with a structured form and a one-click reply link**; not logging into a portal (MVP) |
| Success | Structured inquiry in standard format; fast turnaround; no misquoted promises |

### Persona 5 — Priya, MedJourney patient-support/operations executive (Internal)
| Field | Detail |
|---|---|
| Background | 27, Kolkata ops coordinator, speaks Bengali/English/Hindi; handles 8–10 live journeys |
| Goals | Never lose track of a patient; get partner confirmations quickly; resolve changes |
| Pain points | Chasing partners; re-planning when dates move; uncertainty over what the patient has agreed to; escalation criteria |
| Trust concerns | Handling sensitive data correctly; knowing when to escalate to clinician/hospital |
| Digital literacy | High |
| Behaviour | Lives in admin dashboard + WhatsApp Business; needs task queues, SLA timers, templates, audit trail |
| Success | All journeys have a next action; <24h first response; no unconfirmed item at departure minus 5 days |

### Persona 6 — Joseph, long-haul elective patient (Patient) [H]
| Field | Detail |
|---|---|
| Background | 61, Nairobi; knee osteoarthritis; retired civil servant; long local wait for surgery |
| Organiser | Daughter Wanjiru (34), digitally fluent; wife Grace travels as attendant |
| Goals | Safe surgery at a known total cost; someone responsible for flights, stay and recovery |
| Pain points | Doesn't know which Indian city or hospital; 8-hour flight after surgery; agents with different prices |
| Trust concerns | Hidden charges; being stranded; who to call after returning home |
| Behaviour | Wanjiru tries the AI planner on her phone, shares the plan PDF with family, then requests the journey |
| Success | One quote, flights handled with wheelchair assistance, physio at the stay, teleconsults after return |

### Persona distinctions

| | Patient | Caregiver | Provider (hospital/partner) | Internal ops |
|---|---|---|---|---|
| Account | Owner or subject | Owner on behalf, needs authorisation | Contact via email link (MVP); portal later | Staff RBAC |
| Medical data access | Owns | Only if patient grants | Only for the specific inquiry | Consent-aware, logged |
| Primary surface | Dashboard/itinerary | Same + sharing | Email quote form | Admin console |

---

## 6. Competitive Analysis (consolidated pointer)
See §4.6 (table) and §4.7 (moat). Competitor facts require verification before use.

---

## 7. Product Scope and Value Proposition

### 7.1 Scope tiers

| Tier | Scope |
|---|---|
| **Long-term vision** | Multi-hub India coverage (Kolkata, Mumbai, Delhi NCR, Chennai and more); all major source markets; API bookings; partner portals; home-country follow-up network; multilingual planner and website |
| **MVP (public launch, about Sep 2027, F-07)** | Professional website + **AI Trip Planner** (English/Bengali) → request journey → hospital communication hub → full-journey quote → payment → managed bookings (flights through the partner agent; stays, transfers, interpreters) → dashboard → post-treatment care and 6-month follow-up (Complete) → coordinator console. Hubs: Kolkata + Mumbai; open intake from all countries |
| **Explicitly out of MVP** | Own IATA ticketing/GDS, API bookings, collecting hospital bills, tourism, native app, partner portals, reviews, Delhi NCR hub, transplant/surrogacy/ART, medicine shipping, air ambulance (referral only) |

### 7.2 Value proposition by user

| User | Value |
|---|---|
| Patient | A complete plan and real total cost in minutes; one company responsible for everything except the medicine; no surprises; care after going home |
| Caregiver | Control, consent and shared visibility; attendant travel handled too |
| Hospital desk | Complete, consented inquiries in one format; patients arrive with visa, stay and transfers arranged; one accountable coordinator; no commission asked |
| Partners (stays, cabs, interpreters, care providers, travel agent) | Predictable demand tied to hospital schedules |
| MedJourney | Data on provider performance, real costs and journey failures → better plans → a compounding moat |

### 7.3 What makes it credible and safe

1. Verified provider data only, with sources and dates.
2. Status and confidence labels everywhere.
3. Clinical content only from hospitals, verbatim.
4. Named coordinator and 24×7 line in India, once staffed (F-15).
5. Auditable AI with hard-gate evals, staged release and a kill switch.
6. A professional, transparent website (pricing, responsibility table, how we verify).

---

## 8. End-to-End Customer Journey

### 8.1 Stage map

Key: **U** = user action · **P** = pain point · **M** = MedJourney capability · **D** = third-party dependency · **F** = failure scenario and handling.

| Stage | U | P | M | D | F → handling |
|---|---|---|---|---|---|
| **1 Discovery** | Finds MedJourney via search, country guide, community or referral | Doubt about trust and scams | Professional website; responsibility table; pricing; how we verify; WhatsApp (once staffed, F-15) | SEO, community partners | Distrust → human chat (once staffed, F-15); transparent pages |
| **2 Planning (AI)** | Uses the **AI Trip Planner** without an account; compares options; refines by chat | Unknown dates, budget naivety, visa confusion | Complete plan with costs and confidence labels; visa route by nationality; flights and stay estimates; post-care options | Verified data, fare search | Thin data → `NEEDS_COORDINATOR`; AI down → the catalogue notice; our team prepares the plan `[REPLY_TIME]` (F-15), only when the request is stored (C-28) |
| **3 Request and medical review** | Requests the journey; signs up; consents; uploads records | Fear of sharing records | Consent per hospital; secure upload; hospital comms hub | Hospital clinicians | Records missing → coordinator asks; refusal to upload → text-only estimate flagged |
| **4 Estimates and quote** | Receives hospital estimates and one full-journey quote | Slow replies; inconsistent quotes | SLA tracking; quote comparison; fee, pass-through and pay-hospital lines | Hospital desks | No reply → escalate, alternate hospital |
| **5 Payment and booking** | Accepts and pays; we book flights, stay, transfers, interpreter | Payment safety; fare changes | PA-CB gateway; collect before ticketing; travel desk; vouchers and PNRs | Partner agent, airlines, stays, cabs | Fare rises → re-price before ticketing; supplier unavailable → alternate |
| **6 Visa and pre-departure** | Applies for visas with our help; follows the checklist | Visa confusion; attendant visas | Hospital letter; nationality-specific checklist; pre-departure checklist | Visa portal, embassies | Delay or rejection → Flow D; refund per policy |
| **7 Arrival and treatment** | Lands; pickup; hospital admission; surgery | Lost; language; attendant alone | Arrival card; hospital liaison; interpreter; 24×7 line | Hospital, cab | No-show → hotline, backup; postponement → re-plan |
| **8 Recovery in India** | Recovers; physio; follow-up visits | When can I fly? Who helps at the stay? | Care plan from the hospital's written plan; licensed physio/nursing; **clinician-confirmed** fit-to-fly; return booked to clearance | Hospital, care providers | Complication → hospital; extended-stay re-plan; AI blocked from clinical dates |
| **9 Return** | Flies home with assistance | Mobility, documents | Assistance requests; records pack | Airline | Unfit to fly → extend stay |
| **10 Follow-up at home (Complete, 6 months)** | Teleconsults; reports concerns | Follow-up uncertainty | Scheduling with the treating hospital; reminders; "report a concern" routed to the hospital | Hospital | Urgent keywords → emergency message; never triaged by us |
| *Optional tourism* | — | — | Hidden until clinician clearance (Phase 2) | — | — |

### 8.2 Safety-critical gates (cannot be bypassed by AI or user)

1. **Treatment plan confirmation** by a hospital clinician.
2. **Fitness to travel (outbound)**: hospital or home-doctor statement where applicable.
3. **Discharge and fitness to fly (return)**: treating clinician. The travel desk can't confirm a return flight before it.
4. **Care plan**: care is arranged only from the hospital's written plan.
5. **Tourism clearance**: treating clinician.
