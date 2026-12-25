# MedJourney PRD — Appendices A–G

**Status: v0.4 · 23 Dec 2026.** Consistent with [Plan v2](PLAN-v2-Full-Service.md), decisions D1–D6, and the development-first, AI-planner-centred plan (Part 4). All figures are **[E]** illustrative assumptions. No partner, price or integration is claimed to exist.

> **Sprint 4 revision (24 Dec 2026, T-044).** The label stays v0.4. Minimal edits so the text matches recorded decisions: development started 23 Dec 2026 with the AI agent team (F-11, F-12); no advisor hire, and the confirmed hub-visit dates (F-11, F-17, F-28); planner inputs described as in Part 3 §15.4 (F-13). Every change is listed in `ops/reports/T-044.md`.

---

## A. MVP Feature Matrix

| Feature | User value | Business value | Priority | Complexity | Dependencies | Release |
|---|---|---|---|---|---|---|
| **AI Trip Planner** (anonymous + signed-in, options, chat, edit, English/Bengali) | A complete honest plan in minutes | **Core product**, acquisition engine | **Must** | XL | Verified data, rules/cost engines, Claude API | MVP |
| Professional website + CMS | Trust, clarity | Conversion, SEO | Must | L | Brand, content | MVP |
| Accounts, travellers, consent C1–C10 | Safe start; family travel | Legal baseline | Must | M | Auth, legal copy | MVP |
| Verified directory + procedure protocols + data admin | Trustworthy choices | Planner quality, moat | Must | M | Partnerships track | MVP |
| Plan editor + step-by-step mode | Control | Conversion | Must | M | Itinerary model | MVP |
| Hospital communication hub | One point of contact | Ops efficiency, data | Must | M | Hospitals | MVP |
| Full-journey quote + payments + invoicing | One clear price | **Revenue** | Must | M | PA-CB gateway, counsel/CA | MVP |
| Travel desk (flights through the partner agent) | Flights handled | Margin, retention | Must | M | Partner agent | MVP |
| Managed booking records (stays, transfers, interpreter) | Everything arranged | Margin | Must | M | Partners | MVP |
| Journey dashboard | Visibility | Retention | Must | M | Itinerary | MVP |
| Care plan + after-return follow-up + report a concern | Recovery support | Complete-tier revenue, safety | Must | M | Hospital plans, care partners | MVP |
| Admin console (pipeline, review queue, queues, audit) | — | Ops efficiency | Must | L | RBAC | MVP |
| Emergency panel + arrival card | Safety | Risk reduction | Must | S | Hospital contacts | MVP |
| Kill switch + release stages | Safety | Risk control | Must | S | Feature flags | MVP |
| Email notifications (English/Bengali) | Timely updates | Engagement | Must | S | Provider | MVP |
| WhatsApp Business API | Familiar channel | Engagement | Should | M | Provider | MVP if capacity allows |
| Coordinator copilot | Faster responses | Lower ops cost | Should | M | Planner engine | MVP if capacity allows |
| Fare-search API | Live fares | Accuracy | Should | M | Provider [VERIFY] | MVP if capacity allows |
| Country guides (SEO) | Visa/travel clarity | Acquisition | Should | S (content) | CMS | MVP+ |
| Swahili / Arabic / Russian / French UI | Accessibility | New markets | Could | M | Translation, RTL QA | Phase 2 |
| API booking (flights, stays, cabs) | Speed | Scale | Won't (MVP) | L | Volume | Phase 2 |
| Delhi NCR hub | — | Wave 2 markets | Won't (MVP) | — | Partnerships | Phase 2 |
| Provider/partner portals | — | Efficiency | Won't | L | — | Phase 3 |
| Own IATA ticketing / GDS | — | Margin at scale | Won't | L | Volume, accreditation | Phase 3 |
| Tourism referrals | Experience | Margin | Won't | M | Clinician flag | Phase 2 |
| Native app | — | — | Won't | L | Retention data | Phase 3 |
| Verified-patient reviews | Trust | Moat | Won't | M | Verification | Phase 2 |

---

## B. MVP Screen Inventory (62 screens)

### Public
| # | Screen | Purpose | Main components |
|---|---|---|---|
| 1 | Home | Trust + start planning | Hero with planner start, how it works, responsibility promise, hubs, pricing summary, verification, FAQ |
| 2 | Planner — intake | Capture inputs | Short form, chat panel, C8 notice, staged progress |
| 3 | Planner — options | Compare ≤3 options | Option cards, totals, confidence chips, missing info |
| 4 | Planner — plan view | Inspect and edit | Timeline, item drawer (status, source, "Why this?"), chat, request CTA |
| 5 | Treatments list | Orientation | Specialty cards, procedures |
| 6 | Treatment detail | Info + plan | Clinician-reviewed text, disclaimer, "Plan this treatment" |
| 7 | Destination (Kolkata, Mumbai) | Hub info | Airports, flights by country, stay areas, practical tips |
| 8 | Hospital list | Shortlist | Filters, cards, compare |
| 9 | Hospital profile | Verified detail | Badges with dates, services, languages, package inclusions, "Plan with this hospital" |
| 10 | Compare | Side by side | 2–3 hospitals, identical fields |
| 11 | Pricing | Transparency | Free / Essential / Complete, inclusions, margins policy |
| 12 | How it works | Explain | Steps from plan to follow-up |
| 13 | Trust & safety | Credibility | How we verify, responsibility table, privacy, grievance officer |
| 14 | Country guide | SEO + help | Visa route, flights, documents, FAQs per country |
| 15 | About | Credibility | Team, advisors (once agreed), mission |
| 16 | Help/FAQ | Support | Articles, contact |
| 17 | Contact | Human help | Email enquiry form (WhatsApp and call-back only once someone is staffed to answer, F-15) |
| 18 | Legal pages | Compliance | Terms, privacy, refund, cookie policy (versioned) |

### Account
| # | Screen | Purpose | Components |
|---|---|---|---|
| 19 | Sign up / sign in | Auth | Role, email/magic link, plan carry-over |
| 20 | Onboarding | Profile + consent | Country, nationality, language, consent centre |
| 21 | Caregiver authorisation | Delegated consent | Patient identity, confirmation |
| 22 | My plans | Saved plans | List, versions, share |
| 23 | Step-by-step mode | Build by form | 10 steps, live itinerary |
| 24 | Request journey | Convert | Hospital selection, consents C2/C3 |
| 25 | Records upload | Medical documents | Upload, C4 per document, privacy summary |
| 26 | Full-journey quote | Review price | Fee / pass-through / pay-hospital-directly lines, validity |
| 27 | Checkout | Pay | Payment link, schedule, refund terms |
| 28 | Dashboard | Run the journey | Next action, timeline, statuses |
| 29 | Hospital messages | Single point of contact | Threads, original + translation, ask a question |
| 30 | Travel & bookings | Flights, stay, transfers | PNRs, vouchers, assistance, fare rules |
| 31 | Payments & invoices | Money | Paid, due, invoices, refunds |
| 32 | Care plan | Recovery | Hospital plan PDF, care tasks, follow-ups |
| 33 | Report a concern | After return | Form, emergency message on urgent keywords |
| 34 | Documents | Manage uploads | List, consent scope, delete |
| 35 | Notifications & changes | Updates | Change log |
| 36 | Support | Help | Message (call-back and WhatsApp only once staffed, F-15) |
| 37 | Emergency panel | Safety | Hotline, hospital, ambulance, embassy |
| 38 | Arrival card | In-trip | Driver, address, contacts (printable) |
| 39 | Pre-departure checklist | Readiness | Visa, documents, packing, assistance |
| 40 | Profile & consents | Control | Edit, withdraw consents, travellers |
| 41 | Delete account | Rights | Confirmation, cooling-off |
| 42 | Feedback | Learning | Short survey |

### Admin
| # | Screen | Purpose | Components |
|---|---|---|---|
| 43 | Pipeline | Triage | Journey stages, SLA timers, filters |
| 44 | Journey detail | Manage | Itinerary editor, notes, tasks, history |
| 45 | Planner review queue | AI oversight | Plan, flags, edit, publish reviewed version |
| 46 | Hospital threads | Comms | Messages, templates, translation entry |
| 47 | Provider request builder | Send requests | Template, consent check, reply link |
| 48 | Quote builder | Price | Lines, margins, variants, approval |
| 49 | Travel desk queue | Flights | Requests, fare options, ticketing, changes |
| 50 | Booking records | Evidence | Vouchers, confirmations |
| 51 | Care queue | Recovery | Plans, tasks, provider scheduling |
| 52 | Planner data — hospitals & protocols | Verified data | Profiles, verification, protocols with sources |
| 53 | Planner data — partners & rate cards | Verified data | Stays, cabs, interpreters, care, agent |
| 54 | Planner data — countries, visa, hubs, FX | Config | Visa rules, waves, hold list, languages |
| 55 | Stale-data report | Data quality | Expired verifications and rates |
| 56 | Incidents | Safety | Severity, assignee, timeline |
| 57 | Document viewer | Sensitive view | Reason prompt, audit |
| 58 | Analytics | Monitor | Funnel by country, planner metrics, SLA |
| 59 | Audit log | Compliance | Filters, export |
| 60 | Users/roles | Access | RBAC |
| 61 | Feature flags & release stages | Control | Kill switch, stages, price variants |
| 62 | CMS (Payload admin) | Content | Pages, guides, FAQs, review states |

---

## C. Sample Patient Journey (hypothetical)

> **HYPOTHETICAL.** Names, hospitals and numbers are fictional planning examples (USD), set after public launch. "Hospital B" is a placeholder.

**Joseph (61, Nairobi)** needs a planned knee replacement. His daughter **Wanjiru** organises the journey; his wife **Grace** travels as attendant. They choose **Journey Complete**.

| When | Event | Status / note |
|---|---|---|
| Jul 2 | Wanjiru uses the planner on the website without an account: Nairobi → knee replacement → 2 travellers → August. Three options appear in about 30 seconds | AI draft; costs labelled |
| Jul 2 | She asks "a stay with a kitchen" and "keep Hospital B"; the plan updates. She signs up (plan carried over), records Joseph's authorisation, and requests the journey with Hospitals B and C | C1, C2, C3, C7, C8 |
| Jul 3 | Coordinator triage; estimate requests sent through the hospital communication hub | 🟨 Requested |
| Jul 5 | Hospital B replies by secure link: package US$5,600, valid 30 days, inclusions listed. Hospital C replies Jul 6: US$6,100 | 🟧 Quoted |
| Jul 7 | Full-journey quote: Complete fee + flights (live fare) + stays + transfers + physio estimate, hospital lines marked "pay directly". Wanjiru accepts and pays the first instalment | Payment recorded |
| Jul 8–15 | Hospital B issues the invitation letter; e-Medical + e-Medical Attendant visas applied for and granted | Visa granted |
| Jul 16 | Travel desk tickets Nairobi → Mumbai nonstop (C9), with a flexible return and wheelchair assistance. Stay and cab booked with vouchers | 🟩 Confirmed |
| Aug 2 | Arrival; driver meets them; arrival card | |
| Aug 3 | Pre-op tests. **Event:** the hospital moves surgery from Aug 4 to Aug 5 | Flow D: stay +1 night, cab re-timed |
| Aug 5 | Surgery | Hospital-led |
| Aug 9 | Discharge. The hospital's written plan: physio 3×/week for 2 weeks, review Aug 20. The care coordinator books a licensed physio for 6 home sessions (C10) | Care plan created |
| Aug 20 | Review. The hospital clears travel from Aug 22. The travel desk changes the return to Aug 23 (change fee US$60) | 🟩 Confirmed |
| Aug 23 | Return home with wheelchair assistance; records pack handed over | |
| Sep 6, Oct 4, Nov 15 | Teleconsults with Hospital B on its follow-up schedule (Complete) | Scheduled |
| Sep 10 | Joseph reports mild swelling through "Report a concern" → forwarded to Hospital B → the hospital's written reply passed on verbatim | No clinical response from MedJourney |
| Feb 2028 | 6-month follow-up window closes; journey closed; feedback collected | |

**Illustrative cost summary:**

| Component | Planner estimate | Quoted | Final (illustrative) | Paid to |
|---|---|---|---|---|
| Hospital package | 4,000–7,000 (indicative) | 5,600 | 5,600 | **Hospital directly** |
| Flights, 2 travellers, round trip | 900–1,500 | 1,180 | 1,240 (incl. US$60 change fee) | MedJourney (pass-through) |
| Stays (≈ 22 nights) | 1,050–1,890 | — | 1,320 | MedJourney (pass-through) |
| Transfers | 250–400 | — | 310 | MedJourney (pass-through) |
| Home physio (6 sessions) | 140–280 | — | 150 | MedJourney (pass-through) |
| Visa fees (2) | 100–200 | — | 160 | Official portal (family) |
| Journey Complete fee | 900 | 900 | 900 | MedJourney |
| Contingency (planning only) | 244–427 | — | — | — |
| **Total** | **7,584–12,597** | | **≈ 9,680** | |

---

## D. Engineering Backlog (stories and points; original sprint plan superseded, see note)

> **Re-planned 24 Dec 2026 (T-017).** The stories, points and the never-cut list below still define the MVP scope. **The sprint assignments (S0–S10), dates, team and capacity check are superseded:** under F-11 no engineers are hired, and the AI agent team builds the code (F-12) in the work-package order of `Sprint-1/engineering/05-build-plan.md` §4 (WP-01–27, mapped to these story IDs). Agent throughput isn't measured in these points. Current roadmap: PRD-4 §23.0. The cut line keeps its order if scope must shrink.

Estimates in story points [E] (1 pt ≈ half a day). **Capacity ≈ 60 pts/sprint**: 2 full-stack engineers ≈ 20 each and 1 AI engineer ≈ 20. Design and content work is not pointed.

| Sprint | Stories (pts) | Total |
|---|---|---|
| **S0** 4–17 Jan | SET-1 repo, CI, preview deploys (8) · SET-2 India-region infra, secrets, monitoring (8) · SET-3 data model v1 + migrations (8) · AI-0 Claude API wrapper, structured-output spike, eval-harness skeleton (8) · DES-2 Storybook + base components (8). *Design: brand direction and tokens (after name check)* | 40 |
| **S1** 18–31 Jan | WEB-1 site shell, layouts, i18n (English/Bengali) (8) · WEB-2 Payload CMS + page models + review workflow (8) · WEB-3 Home, How it works, Pricing, Trust pages (8) · AUTH-1 sign-up/magic link (5) · AUTH-2 role, profile, travellers (5) · AUTH-3 consent centre C1–C10, versioned (8) · AUTH-5 staff RBAC + MFA (5) · AUD-1 audit service (3) | 50 |
| **S2** 1–14 Feb | DATA-1 hospitals + verification + admin (8) · DATA-2 procedure protocols with sources (5) · DATA-3 partners + rate cards (5) · DATA-4 countries, visa rules, hubs, hold list (8) · DATA-5 FX, package prices, historical flight ranges (5) · DATA-6 source enforcement + stale-data report (3) · DISC-1 treatment/destination/hospital pages (SSR) (8) · DISC-2 compare (5) · AI-1 retrieval tools, strict schemas (8) | 55 |
| **S3** 15–28 Feb | AI-2 safety screen + redaction (8) · ITIN-1 itinerary/version/option/item model + status machine (8) · ITIN-2 rules engine D1–D20 (13) · ITIN-3 cost engine, labels, FX, placeholder resolution (8) · AI-3 skeleton builder + option generator (8) · AI-4 LLM composition (structured output) + validator + retries (13) | 58 |
| **S4** 1–14 Mar | AI-5 intake UI: form + chat + streamed progress (13) · AI-6 options + plan view + "Why this?" + confidence chips (13) · AI-7 edit/lock/regenerate + chat refinement (8) · AI-8 eval set v1 (≥100) + CI gate (8) · AI-9 trace logging, cost/latency metrics (5) · STEP-1 step-by-step mode (8) → **internal alpha** | 55 |
| **S5** 15–28 Mar | AI-10 Bengali output + glossary + parity test (8) · AI-11 save/share/PDF (5) · AI-12 anonymous sessions, rate limits, claim (8) · AI-13 request-journey flow (5) · OPS-1 pipeline + SLA timers (5) · HUB-1 hospital threads + templates (8) · HUB-2 secure reply link → quote (8) · HUB-3 verbatim + translation fields (3) | 50 |
| **S6** 29 Mar–11 Apr | QUO-1 full-journey quote builder (8) · PAY-1 PA-CB payment links + webhook (8) · INV-1 invoices (fee vs pass-through) (5) · PAY-2 refunds + price variants (5) · OPS-2 planner review queue (5) · AI-14 eval set v2 (≥150) + red-team cases (8) · FLAG-1 kill switch + release stages (3) · DOC-1 secure document upload (8) → **closed beta** | 50 |
| **S7** 12–25 Apr | TRV-1 flight requests + booking records + assistance (8) · TRV-2 ticketing guard (payment + C9) + change log (5) · BOOK-1 stay/transfer/interpreter records with evidence (8) · DASH-1 dashboard: next action, timeline, travel, budget (13) · DASH-2 messages + payments panels (5) · DASH-3 conflict banner + change log (5) · OPS-3 document viewer with reason (3) | 47 |
| **S8** 26 Apr–9 May | CARE-1 care plan from discharge document (8) · CARE-2 care tasks, visits, feedback (8) · CARE-3 follow-ups + teleconsult scheduling (5) · CARE-4 report a concern (5) · NOTIF-1 email templates, English/Bengali (5) · NOTIF-2 WhatsApp API (8, Should) · SAFE-1 emergency panel + arrival card (3) · DPDP-1 withdrawal, erasure, export, breach tooling (8) | 50 |
| **S9** 10–23 May | SEC-1 pen-test fixes + restore drill (8) · QA-1 WCAG audit fixes (8) · PERF-1 Core Web Vitals / Lighthouse tuning (5) · AI-15 coordinator copilot (8, Should) · FLT-1 fare-search API (8, Should) · AI-16 beta metrics dashboard (5) · ANA-1 funnel analytics (5) | 47 |
| **S10** 24 May–6 Jun | CONT-1 content + translation integration (5) · LAUNCH-1 §29 checklist fixes (8) · **overflow buffer** (≈30) → **public launch decision** | 43 + buffer |

### Capacity check

| | Points |
|---|---|
| Planned S1–S10 | ≈ 505 |
| Capacity S1–S10 (10 × 60) | ≈ 600 |
| Headroom | ≈ 16%, absorbed by S10's overflow buffer |

The planner stories (AI-*, ITIN-*) are the likeliest to grow. **Cut line, in order, if the team falls behind:**
1. NOTIF-2 WhatsApp API (coordinators use WhatsApp Business manually);
2. AI-15 copilot;
3. FLT-1 fare-search API (historical ranges + travel-desk quotes);
4. STEP-1 step-by-step mode (the plan editor remains);
5. country guides.

**Never cut:** planner hard gates, consent, security, accessibility, or the §14.0 quality bar.

---

## E. Product Decisions (all decided as of 23 Dec 2026)

| # | Decision | Outcome |
|---|---|---|
| 1 | Operating model | **Full-service medical travel company.** We book and manage every non-clinical service and are the single point of contact with hospitals (Plan v2) |
| 2 | Core product | **AI Trip Planner, patient-facing**, retrieval-only with hard-gate evals and release stages (Part 2 §11) |
| 3 | Revenue (D1) | Free consultation + Essential/Complete packages + disclosed pass-through margins. **No hospital referral fees** unless counsel clears them |
| 4 | Launch hubs (D2) | **Kolkata + Mumbai**; open intake from all countries; markets added in waves |
| 5 | Hospital bills (D3) | **Patient pays the hospital directly** |
| 6 | Flights (D4) | **Through an IATA-accredited partner agent**; own accreditation later if justified |
| 7 | High-income markets (D5) | **Wave 4** after compliance; until then inquiries are accepted without flight-inclusive packages |
| 8 | Post-return care (D6) | Hospital teleconsult scheduling, care-plan tracking and escalation to the hospital; home-country network in Phase 3 |
| 9 | Delivery approach | **Development started 23 Dec 2026**, built by the AI agent team (F-11, F-12); interviews optional; three gates control exposure to patients (Part 4 §29) |
| 10 | Website standard | **Professional quality bar** (Part 3 §14.0) as a release requirement |

---

## F. Research Kit (optional; does not block development)

Per the founder's direction, pre-build interviews are **not required**. Evidence comes from the product and from operations instead:

| Question | How it's answered now |
|---|---|
| Do people want this? | Planner funnel (starts → plans → requests), closed-beta behaviour, demand map by country |
| Will they pay, and how much? | Live price variants on full-journey quotes (Essential US$400/550/700; Complete +US$300/+500) |
| Is the UX clear? | Usability tests (5 users per major flow) inside development QA |
| Will hospitals respond fast? | Quote-speed results from the partnerships track |
| Is the Bangladesh visa route workable? | Monitoring plus coordinator experience from real requests |

**Kept ready for optional use:** [Phase-0/02-Interview-Guides.md](Phase-0/02-Interview-Guides.md) (patients, hospital desks, facilitators, service partners, clinical advisors) and [Phase-0/01-Hospital-Outreach-Pack.md](Phase-0/01-Hospital-Outreach-Pack.md) (still needed for partnerships).

**Desk research still open:**
- accreditation of each target hospital, checked at the source during onboarding;
- current Bangladesh visa-centre status;
- competitor commission percentages;
- e-Medical validity and extension rules (counsel B7);
- fare-search API options and terms.

---

## G. Recommended MVP Scope (opinionated)

**Build first.**
- A professional website whose hero is the **AI Trip Planner**: anonymous drafts, up to 3 options, chat refinement, honest costs with confidence labels, English/Bengali.
- The verified data layer behind it: hospitals, protocols, rates, visa rules, countries.
- Request journey → hospital communication hub → full-journey quote → payment.
- Travel desk and managed booking records; dashboard; care plan and after-return follow-up.
- A lean console with planner review queue and audit.

**Leave out.** Own ticketing/GDS, API bookings, collecting hospital bills, native app, tourism, partner portals, reviews, Delhi NCR (wave 2), transplant/surrogacy/ART, any referral commission, medicine shipping.

**Handle manually.** Hospital and partner verification; protocol collection; ticketing on the partner portal; stay/cab/interpreter/care fulfilment; visa document review; incident response; rate-card upkeep. Log every manual task and its time to define Phase-2 automation.

**AI implementation.**
- **Design:** retrieval-only; Claude Opus 5.5 with structured outputs and strict tools; numbers only from the cost engine; deterministic rules D1–D20; forbidden-claims filter; allow-listed structured inputs for plans and redacted chat text (F-13, Part 3 §15.4); refusal-and-route for clinical questions.
- **Release:** hard-gate evals in CI; staged release (internal → closed beta with every plan reviewed → public); kill switch.

**Initial customers.**
- Bangladeshi patients and caregivers (Kolkata) and Kenyan/East African patients (Mumbai) seeking elective orthopaedics.
- Open intake from other countries, served case by case from both hubs.

**Acquire the first 10 paid journeys.**
1. The planner as the acquisition engine: SEO country guides and treatment pages, with a shareable plan PDF that patients send to family.
2. Community admins and referring doctors in Bangladesh and Kenya, sharing the planner link (no payments to doctors).
3. Honest facilitators as referral partners, with no medical-fee splitting.
4. Hospital desks themselves: a working planner and complete inquiries make us useful to them.

**Build the network in parallel.** The founder leads (the partnerships-advisor hire is paused, F-11), with chains first and visits to both hubs: Kolkata 27 Jan – 6 Feb (F-28), then Mumbai 9–19 Feb (F-17). Verified hospital data is on the **launch** critical path, not the development critical path.
