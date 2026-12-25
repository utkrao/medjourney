# MedJourney PRD — Part 3: UX, Architecture, Data, Partners, Business Model, Legal

> **v0.4 (23 Dec 2026):** updated to the full-service model, the AI Trip Planner as core product, and the professional-website quality bar (§14.0). Consistent with [Plan v2](PLAN-v2-Full-Service.md).
>
> **Sprint 4 revision (24 Dec 2026, T-044).** The label stays v0.4. Minimal edits so the text matches recorded decisions: "Talk to a person" is the email form, with WhatsApp and call-back only once staffed (F-15); planner-session data described as in §15.4 (F-13); the network track has no advisor hire (F-11) and uses the confirmed visit dates (F-17, F-28). Fix pass (C-42): the margin requirements in §14 and §18.2 are tagged once the founder sets a margin policy (C-12). Every change is listed in `ops/reports/T-044.md`.

**Covers PRD sections 14–19** · Status: **v0.4 · 23 Dec 2026**
Tags: **[F]** fact · **[H]** hypothesis · **[E]** estimate · **[R]** recommendation · **[VERIFY]** needs official-source or counsel confirmation.

---

## 14. UX/UI Requirements

### 14.0 Design quality bar — "the whole website should be professional" (founder direction, 23 Dec 2026)

The website is the company's first impression in a category known for fraud. It has to look and behave like a trustworthy, premium healthcare-travel company. These are **release requirements**, checked in CI and design review.

| Area | Requirement |
|---|---|
| **Brand identity** | Name (after the trademark check), logo, colour palette, type scale, iconography, illustration and photography direction, and motion principles, delivered by the product designer in Sprint 0–1.<br>Tone: calm, clinical-grade trust with warmth.<br>No stock clichés (fake doctors, staged handshakes). Real hub-city and partner photography only with written permission. |
| **Design system** | Tokens: colour, type, spacing, radius, elevation, motion.<br>Accessible components built on headless primitives (e.g. Radix), documented in Storybook, with every state designed: empty, loading, error, partial, offline, permission, consent.<br>RTL-ready (Arabic later). Light theme at launch. |
| **Voice and content** | Plain language (reading grade ≤8), precise, human.<br>No hype or superlatives: no "best", "No. 1", "world-class" or "guaranteed".<br>Every factual claim is tied to the claims register (FM-6).<br>Professional copywriter with healthcare experience. **Human** translation for Bengali (and later languages), with a reviewed glossary. |
| **Performance** | Core Web Vitals "good" at p75 on mobile: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1.<br>Lighthouse ≥ 90 performance and ≥ 95 accessibility, best practices and SEO on key templates.<br>JS ≤ 170 KB gzipped on marketing pages [E]; AVIF/WebP images; subset self-hosted fonts.<br>Usable on 3G and low-end Android. |
| **Accessibility** | WCAG 2.2 AA: contrast, keyboard navigation, focus states, labels, status never shown by colour alone, screen-reader timeline, 200% text resize, `prefers-reduced-motion` respected. Automated axe checks in CI plus a manual audit before launch. |
| **Trust architecture** | Required pages: "How we verify"; the responsibility table (Plan v2 §2.2); transparent pricing; team and advisors (real people, once agreed); grievance officer; privacy summary at every upload; verification dates on every hospital.<br>No fake reviews or urgency. Testimonials only when consented and verified. |
| **Planner experience** | The planner is the hero of the site:<br>• the first input is visible above the fold on mobile;<br>• staged progress appears within 2 seconds;<br>• options are shown as clear comparison cards;<br>• costs show confidence chips;<br>• "Talk to a person" (the email enquiry form; WhatsApp and call-back only once someone is staffed to answer, F-15) is always one tap away. |
| **Quality process** | Design review on every user-facing PR.<br>Visual-regression tests (Playwright).<br>Device and browser matrix: Chrome on low-end Android, Safari on iOS, desktop Chrome/Edge/Safari/Firefox.<br>**Usability tests**: 5 users per major flow, remote, including Bangladeshi and Kenyan users. These are part of development QA, not market research, and don't block.<br>Pre-launch QA checklist (Part 4 §29). |

### 14.1 Platform decision [R]

**Responsive web-first (PWA-capable). No native app in MVP.** Reasons: faster to ship, no app-store friction for international users, shareable links, one codebase. WhatsApp is the real "mobile app" for many patients, so treat it as a first-class *notification and support* channel (WhatsApp Business API, with consent).

### 14.2 Information architecture

```
Public:  Home (planner hero) · Plan my journey · Treatments · Destinations (Kolkata, Mumbai) · Hospitals ·
         Pricing · How it works · Trust & safety · Country guides · About · Help · Contact · Sign in
Account: Dashboard · My plans · Journey (itinerary · bookings · hospital messages · payments ·
         care plan · documents) · Support · Profile & consents
Admin:   Pipeline · Journeys · Planner review queue · Hospital threads · Travel desk · Care queue ·
         Quotes & invoices · Partners & planner data · Incidents · Audit · Analytics · Content (CMS)
```

### 14.3 Cross-cutting UX requirements

| Area | Requirement |
|---|---|
| International audience | Plain English, no idioms; local currency display plus USD; unambiguous dates (`12 Feb 2027`); phone input with country picker; RTL-ready CSS |
| Language | **English and Bengali at launch** across the planner, key pages and transactional messages. Swahili, Arabic, Russian and French later. All strings in i18n files from day one |
| Low bandwidth | Server-rendered pages; image budget under 150 KB above the fold; no autoplay video; resumable uploads; lite mode |
| Limited tech familiarity | One primary action per screen; touch targets ≥44px; "Talk to a person" on every screen; "Call me back" only once staffed (F-15) |
| Accessibility | See §14.0 |
| Trust indicators | Verification badges with date and "how we verify"; named coordinator; fee disclosure, and margin disclosure once the founder sets a margin policy (C-12); privacy summary at upload; status labels; no fake urgency |
| Loading | Skeletons; planner shows staged progress with cancel |
| Errors | Plain language, say what to do next, always offer human help |

### 14.4 Screens and flows (summary; full inventory in Appendix B)

| # | Screen | Purpose | Key UI sections | Primary actions | Loading / error | Trust & accessibility |
|---|---|---|---|---|---|---|
| 1 | **Homepage** | Explain, build trust, start planning | Hero with **planner start** (departure country, procedure, travellers, timing); how it works; responsibility promise; hubs; pricing summary; verification; FAQ | Plan my journey; WhatsApp (once staffed, F-15) | Static; works without JS | No unverifiable claims |
| 2 | **Planner — intake** | Capture inputs | Short form + chat panel; C8 notice | Generate | Staged progress within 2 s | AI label |
| 3 | **Planner — options** | Compare ≤3 options | Option cards: hospital, dates, total excluding hospital, hospital range, confidence chips | View option; adjust | Partial results stream in | "Draft — not confirmed" |
| 4 | **Planner — plan view** | Inspect and edit | Timeline; per-item status, confidence and source; "Why this?"; warnings; missing info; chat | Edit, lock, regenerate item, request journey, save/share | Conflict banner | Icon + text status |
| 5 | **Request journey** | Convert | Sign-up (if anonymous), consents C2/C3, hospital selection, optional records upload | Request | Upload fallback | Privacy summary |
| 6 | **Full-journey quote and checkout** | Accept and pay | Quote lines (fee vs pass-through vs pay-hospital-directly), validity, refund terms | Accept, pay | Gateway errors with retry | Margins visible once the founder sets a margin policy (C-12) |
| 7 | **Dashboard** | Run the journey | Next action, timeline, travel, hospital messages, payments, care plan, documents | Respond, upload, contact | Stale-data timestamp | Emergency panel ≤2 taps |
| 8 | **Hospital messages** | Single point of contact | Thread per hospital; original + translation | Ask a question (forwarded) | — | "From [Hospital], [date]" |
| 9 | **Care plan** | Recovery and follow-up | Hospital plan PDF; care tasks; follow-up schedule; "Report a concern" | Confirm visits; report | — | Emergency message on urgent keywords |
| 10 | **Treatments / destinations / hospitals** | Orientation and SEO | Clinician-reviewed content; verified profiles; compare | Plan with this hospital | No-match state | Verified-on dates |
| 11 | **Pricing / How it works / Trust & safety** | Transparency | Packages, inclusions, responsibility table, verification method | Plan my journey | — | — |
| 12 | **Admin console** | Operate | Pipeline, review queue, threads, travel desk, care queue, data management, audit | Update, send, confirm | Error toast + retry | Confidential-data banner, session timeouts |

### 14.5 Screen-level state requirements (applies to all)

Empty, loading, error, partial-data, offline, session-expired, permission-denied and "consent needed" states must be designed for each screen. Maintain a state matrix in the design file.

---

## 15. Technical Architecture

### 15.1 Stack recommendation [R]: mature, cheap, small-team friendly

| Layer | Recommendation | Notes |
|---|---|---|
| Frontend | **Next.js (App Router, TypeScript)** + Tailwind + accessible headless primitives (e.g. Radix); next-intl; Storybook | SSR/SSG for SEO and low bandwidth |
| Backend | **TypeScript monolith** (Next.js route handlers + tRPC, or NestJS) | One language; no microservices |
| Database | **PostgreSQL** (managed, India region) + JSONB for item payloads | Planner retrieval is structured SQL, so no vector database is needed at MVP |
| Jobs | Managed Redis + BullMQ (or a cloud queue) | Plan generation, notifications, reminders |
| CMS | **Payload CMS** (self-hosted, TypeScript, Postgres-backed) [R]; alternative: Sanity [VERIFY residency] | Marketing pages, country guides, FAQs, treatment content |
| Auth | Managed auth with magic link, plus MFA for staff | **[VERIFY]** data residency and pricing |
| File storage | Private S3-compatible storage, India region; server-side encryption, short-lived signed URLs, malware scanning, separate bucket for medical documents | |
| **AI** | **Claude Opus 5.5 (`claude-opus-5-5`)** through the Claude API with the official TypeScript SDK, behind a provider-agnostic wrapper. Structured outputs, strict tools, streaming, prompt caching. Eval harness in CI | Part 2 §11.5; data rules §15.4 |
| Flight data | Partner agent's B2B API or a flight-offers API **[VERIFY availability, terms, caching]**; cached historical ranges as fallback | Estimates only; ticketing by the travel desk |
| FX | Daily reference rates feed **[VERIFY source]** | Stored with date on every quote |
| Maps | Google Maps or Mapbox for distance/ETA; static map images | Cached |
| Notifications | Email (SES/Postmark), WhatsApp Business API provider, SMS fallback | Consent-gated; English and Bengali templates |
| Payments | Gateway with **RBI PA-CB inward authorisation** (Razorpay/Stripe-class) **[VERIFY]**; fee + pass-through only | Never hospital bills |
| Feature flags | e.g. Unleash or PostHog flags | Planner kill switch, release stages, price variants |
| Hosting | **AWS or GCP India region (Mumbai/Hyderabad) for production from day one**; preview environments hold synthetic data only | |
| Monitoring | Sentry, OpenTelemetry traces, structured logs, uptime checks; product analytics (PostHog self-hosted or IN/EU region, PII-minimised) | No third-party analytics on pages with health data |
| CI/CD | GitHub Actions: tests, Playwright e2e and visual regression, axe, Lighthouse CI, **planner eval suite** on PRs touching the planner | Preview deploys per PR |

### 15.2 Architecture diagram

```mermaid
flowchart LR
  subgraph Client
    W[Website + planner<br/>Next.js PWA]
    A[Admin console]
  end
  subgraph Backend[Backend monolith - TypeScript]
    API[API / BFF]
    AUTHZ[AuthZ + consent guard]
    PLAN[AI planner orchestrator]
    RED[Redaction + safety screen]
    RULES[Rules engine D1-D20]
    COST[Cost engine]
    ITIN[Itinerary service<br/>versions + status machine]
    HUB[Hospital comms hub]
    TRV[Travel desk]
    CARE[Care plan service]
    QUO[Quotes + invoicing]
    NOTIF[Notifications]
    AUD[Audit logger]
  end
  subgraph Data
    PG[(PostgreSQL<br/>verified planner data)]
    OBJ[(Encrypted object store)]
    Q[(Job queue)]
    CMS[(Payload CMS)]
  end
  subgraph External
    LLM[Claude API]
    FLT[Fare search API]
    FX[FX rates]
    PAY[PA-CB gateway]
    EMAIL[Email]
    WA[WhatsApp API]
    PARTNERS[Hospitals / partners<br/>email + secure link]
    AGENT[IATA partner agent<br/>portal - manual]
  end
  W --> API
  A --> API
  API --> AUTHZ --> ITIN
  API --> RED --> PLAN
  PLAN -->|retrieval tools| PG
  PLAN --> FLT
  PLAN --> FX
  PLAN --> LLM
  PLAN --> RULES
  PLAN --> COST
  ITIN --> RULES
  ITIN --> COST
  ITIN --> PG
  HUB --> PARTNERS
  PARTNERS -->|reply link| API
  TRV -.-> AGENT
  QUO --> PAY
  PAY -->|webhook| API
  API --> OBJ
  API --> AUD --> PG
  API --> Q --> NOTIF
  NOTIF --> EMAIL
  NOTIF --> WA
  W --> CMS
```

### 15.3 AI architecture

**Components (and who is authoritative):**

| Component | Role | Authoritative for |
|---|---|---|
| Structured inputs | Normalised user inputs (after redaction) | User intent |
| Verified partner DB | Hospitals, stays, cabs, interpreters, care providers, rate cards, verification dates | **Inventory and static facts** |
| Procedure protocols | Hospital-supplied ranges for stay and follow-up | **Treatment-phase durations** (attributed) |
| Visa playbooks / country config | Route, lead time, attendant limits, hold list | **Visa feasibility** |
| Quote and fare records | Written provider responses; live fare search (not held) | **Prices and availability** |
| Rules engine | D1–D20 | **Feasibility** |
| Cost engine | Arithmetic, FX, ranges, confidence | **Every number** |
| LLM | Intake conversation, selecting among retrieved candidates, composing options and explanations with placeholders | **Language and selection only** |
| Human reviewer | Reviews flagged drafts (all drafts in closed beta), confirms with providers | **Confirmations and clinical routing** |

**Why the LLM must not be authoritative:** it can fabricate hospitals and prices, can't know real-time availability, has no accountability, may produce unsafe medical statements, and is non-deterministic. All of that is unacceptable for health-adjacent commitments.

**Pipeline (pseudocode):**
```
inputs     = normalize(redact(form, chat))
screen     = safety.check(inputs)                  # emergency, excluded procedure, hold list, wave-4
if screen.block: return screen.message
cands      = retrieve(inputs)                      # SQL tools over verified data + fare search + FX
skeleton   = rules.build_timeline(inputs, cands)   # anchors + offsets per hub/procedure
option_sets= options.generate(skeleton, cands, k<=3)
draft      = llm.compose(option_sets, cands, schema, effort=route.effort)   # structured output; placeholders only
errors     = validate(draft, schema, whitelist_ids, rules, forbidden_claims, no_raw_numbers)
if errors: retry(max=2, with=errors) or fallback_to_coordinator()
draft.costs= cost_engine.compute(draft)            # fills every {{cost:}} / {{total:}}
draft      = labeler.apply(draft)                  # status / confidence / source / last_verified
route      = review_router(draft, stage)           # closed beta: always; public: flagged only
persist(version=n+1, trace=full)
stream(render(draft, language))
```

**Model configuration:** see Part 2 §11.5. The eval harness runs the Part 2 §11.11 suite on every planner change and nightly.

### 15.4 AI data-protection decisions [R]

*Updated 24 Dec 2026 (T-017) for founder decision F-13; counsel's answer on B6 is required before the closed beta.*

- **Plan building** (compose and regenerate) sends the model only allow-listed structured fields: procedure code, origin and nationality, timing mode, mobility needs, languages, preferences, yes/no flags and verified record IDs. It sends no free text, names, contact details, document numbers, prices or dates.
- **Chat** sends the model the user's message, and earlier messages in the same session, after automatic redaction. Contact details, document numbers and names are masked by pattern; listed health terms are removed and the C8 reminder is shown. Redaction is best-effort. So the planner asks users not to type these details, the model is told never to repeat or ask for them, every reply is checked (V11), and chat text is stored only in redacted form, for [30 days unless the plan is claimed] [VERIFY with counsel].
- Procedure type and mobility needs are health-related data and are sent for every plan. This cross-border transfer is part of counsel question B6.
- The model never receives uploaded documents.
- **Residency:** the first-party Claude API's `inference_geo` offers global or US only, with no India region. Minimisation is therefore the primary control. Requirements: a DPA with no training on our data, limited retention, and a vendor review. Regional cloud alternatives **[VERIFY]**. Cross-border position: counsel question B6.
- Prompts and outputs are retained for audit under access control for 12 months **[VERIFY]**, then deleted.

### 15.5 Example internal API contracts (MVP-critical)

```http
POST /api/v1/plans:generate            # anonymous or signed-in; rate-limited
{ "origin":{"country":"KE","airport":"NBO"}, "nationality":"KE", "procedure_code":"ORTHO_TKR_UNI",
  "travellers":{"patient":1,"attendants":1,"mobility":["WALKING_AID"]},
  "date_mode":"WINDOW","window":{"from":"2027-04-01","to":"2027-04-30"},
  "budget":{"currency":"USD","max":9000}, "package":"COMPLETE", "language":"en", "consent_c8":true }
→ 202 { "plan_id":"pln_...", "events":"/api/v1/plans/pln_.../events" }   # SSE: progress, options, done
POST /api/v1/plans/{id}/messages       # chat turn → SSE
POST /api/v1/plans/{id}/items/{item_id}:regenerate   { "instruction":"cheaper stay with kitchen" }
POST /api/v1/plans/{id}:claim          # after sign-up
POST /api/v1/plans/{id}/options/{option_id}:request-journey
{ "hospital_ids":["hosp_bom_002","hosp_bom_005"], "consents":["C2","C3"] }
→ 201 { "journey_id":"jrn_...", "state":"PLANNING" }
```
```http
POST /api/v1/journeys/{id}/provider-requests        # coordinator
{ "type":"HOSPITAL_ESTIMATE","provider_id":"hosp_bom_002","payload_ref":"inq_...",
  "consents":["C2","C3"],"respond_by":"2027-03-10T12:00:00Z" }
→ 201 { "request_id":"req_...","status":"REQUESTED","reply_link_expires":"..." }
POST /api/v1/provider-replies/{token}               # hospital via secure link (no login)
{ "estimate":{"currency":"USD","lines":[...],"inclusions":[...],"exclusions":[...],"valid_until":"2027-04-10"},
  "attachment_id":"att_...","message_original":"..." }
→ 200 { "status":"QUOTED" }
```
```http
POST /api/v1/journeys/{id}/quotes                   # full-journey quote (coordinator)
→ 201 { "quote_id":"fjq_...","lines":[...],"totals":{...},"valid_until":"..." }
POST /api/v1/quotes/{id}:accept                     # patient → payment link
→ 200 { "payment_link":"https://...","amount":{"currency":"USD","value":...} }
POST /api/v1/payments/webhook                        # gateway (signed)
POST /api/v1/journeys/{id}/flight-bookings          # travel desk; requires payment + C9
{ "pnr":"ABC123","segments":[...],"ticket_numbers":[...],"assistance":["WCHR"],"fare_rules_ref":"att_..." }
POST /api/v1/journeys/{id}/care-plans               # care coordinator; requires source document
{ "source_document_id":"doc_...","lines":[{"ref":"L1","text_original":"...","type":"PHYSIO"}] }
PATCH /api/v1/itinerary-items/{id}/status
{ "to":"CONFIRMED","evidence_attachment_id":"att_...","reason":"Voucher received" }
→ 409 if transition invalid or evidence missing
```

### 15.6 Non-functional requirements

| Area | Target [E] |
|---|---|
| Availability | 99.5% |
| Backups | RPO ≤ 24h; RTO ≤ 8h |
| Website | Core Web Vitals and Lighthouse as in §14.0 |
| Planner | First progress ≤ 2 s; full plan P95 ≤ 40 s; cost ≤ ₹25 per plan |
| Security | Encryption in transit and at rest; encrypted backups; pen test before public launch; dependency scanning; SSO/MFA for staff; secrets in a vault |
| Load | 50 concurrent plan generations without degradation at launch; queue-based back-pressure beyond that |

---

## 16. Data Model

### 16.1 Entities

| Entity | Key fields (abridged) | Sensitivity |
|---|---|---|
| `users` | id, email, role, country, nationality, language, status | Personal |
| `patient_profiles` | id, user_id?, first_name, age_band, nationality, mobility_flags | Personal/Sensitive |
| `caregiver_profiles` | id, user_id, relationship, authorisation_id | Personal |
| `consent_records` | id, subject_id/session_id, type (C1–C10), text_version_hash, granted_at, withdrawn_at, scope | Legal evidence |
| `travellers` (replaces `companions`) | id, journey_id, role (PATIENT/ATTENDANT), name, age_band, relationship, mobility_flags, passport_ref (encrypted; collected at booking only) | Personal/**Sensitive (passport)** |
| `emergency_contacts` | id, patient_id, name, relationship, phone, consent_to_contact | Personal |
| `countries` | iso, wave, hold_list, languages, currency, payment_methods, legal_flags, default_hubs | Reference |
| `visa_rules` | nationality, route (E_MEDICAL/PAPER/IN_PERSON), lead_days_min/max, attendant_limit, validity_config, source, verified_at | Reference |
| `hubs` | code, city, airports, languages | Reference |
| `treatments` | code, name, description, clinician_reviewed_at | Public |
| `hospitals` | id, name, hub, accreditations[], verification_record_id, mha_portal_verified_at, languages, services | Public/verified |
| `procedure_protocols` | id, hospital_id, procedure_code, preop_days, inpatient_nights_range, stay_before_travel_range, followup_schedule, source_doc_id, supplied_by, verified_at | Verified |
| `provider_profiles` (doctors) | id, hospital_id, name, registration_no, verified_at | Public/verified |
| `partner_orgs` | id, type (STAY/CAB/INTERPRETER/CARE/TRAVEL_AGENT), name, hub, licence/verification, performance fields | Business |
| `rate_cards` | id, partner_id, service, unit, low, high, currency, valid_until, source | Business |
| `package_prices` | tier, fee, currency, effective_from, variant | Business |
| `flight_estimates` | origin, dest, window, pax, low, high, source (API/HISTORY), fetched_at | Reference (cache) |
| `fx_rates` | currency, rate, date, source | Reference |
| `plan_sessions` | id, user_id?, anon_device_hash, language, inputs JSONB (allow-listed structured fields, §15.4), consent_c8_at, expires_at | Personal (low) |
| `journeys` | id, owner_user_id, patient_id, procedure_code, hub, state, date_mode, window, package_tier | Personal |
| `treatment_inquiries` | id, journey_id, procedure_code, summary_text, age_band, urgent_flag, consent_ids[] | **Sensitive health** |
| `itineraries` | id, journey_id?, plan_session_id?, origin (AI_PLANNER/STEP_BY_STEP/COORDINATOR), current_version | Personal |
| `itinerary_versions` | id, itinerary_id, n, created_by (AI/user/coordinator), diff, ai_trace_id | Personal |
| `itinerary_options` | id, version_id, label_code, hospital_ref, totals JSONB | Personal |
| `itinerary_items` | id, option_id, type, provider_ref, status, flags[], confidence, source_id, dates JSONB, cost JSONB, depends_on[], rule_refs[], locked, edited_by | Personal |
| `provider_requests` | id, journey_id, provider_id, type, status, payload_ref, sent_at, due_at | Sensitive |
| `quotes` (provider) | id, request_id, currency, lines JSONB, inclusions, exclusions, valid_until, attachment_id | Sensitive |
| `hospital_threads` | id, journey_id, hospital_id, status | Sensitive |
| `hospital_messages` | id, thread_id, direction, body_original, attachments[], translation, translator_id, logged_by, logged_at (append-only) | **Sensitive health** |
| `full_journey_quotes` | id, journey_id, version, lines JSONB, totals, valid_until, price_variant, accepted_at | Financial |
| `invoices` / `invoice_lines` | id, quote_id, currency; line type (FEE/PASS_THROUGH/REFUND), amount, supplier_ref | Financial |
| `payment_records` / `refunds` | id, journey_id, purpose (FEE/PASS_THROUGH), gateway_ref, amount, status | Financial (no card data) |
| `screening_results` | id, payer_ref, provider, result, at | Compliance |
| `booking_records` | id, item_id, external_ref, evidence_attachment, state | Business |
| `flight_bookings` | id, journey_id, pnr, segments JSONB, ticket_numbers[], fare_rules_ref, assistance[], issuing_agent_id, payment_id, status | Personal/Business |
| `care_plans` | id, journey_id, hospital_id, source_document_id, lines JSONB (verbatim) | **Sensitive health** |
| `care_tasks` | id, care_plan_id, plan_line_ref, provider_id, scheduled_at, status, feedback | Sensitive |
| `followups` | id, journey_id, hospital_id, type, scheduled_at, status | Sensitive |
| `concern_reports` | id, journey_id, text, urgent_flag, forwarded_at | **Sensitive health** |
| `notifications` | id, user_id, channel, template, language, sent_at, status | Operational |
| `support_tickets` / `incidents` | id, journey_id, severity, state, assignee, notes | Sensitive |
| `documents` (metadata) | id, journey_id, uploader, type, storage_key, scan_status, consent_scope, retention_until | **Sensitive health** |
| `ai_traces` | id, stage, prompt_version, model, effort, inputs_hash, retrieved_ids, output, validation, latency_ms, cost, reviewer_id | Operational |
| `audit_events` | id, actor, action, object, reason, ip, at | Security |

### 16.2 ER diagram

```mermaid
erDiagram
  USERS ||--o{ JOURNEYS : owns
  USERS ||--o{ CONSENT_RECORDS : grants
  USERS ||--o{ PLAN_SESSIONS : claims
  PLAN_SESSIONS ||--o| ITINERARIES : produces
  JOURNEYS ||--|| ITINERARIES : has
  ITINERARIES ||--o{ ITINERARY_VERSIONS : versions
  ITINERARY_VERSIONS ||--o{ ITINERARY_OPTIONS : offers
  ITINERARY_OPTIONS ||--o{ ITINERARY_ITEMS : contains
  ITINERARY_ITEMS }o--o| PARTNER_ORGS : "provided by"
  ITINERARY_VERSIONS }o--o| AI_TRACES : generated_by
  JOURNEYS ||--o{ TRAVELLERS : includes
  JOURNEYS ||--o{ TREATMENT_INQUIRIES : captures
  JOURNEYS ||--o{ PROVIDER_REQUESTS : sends
  PROVIDER_REQUESTS ||--o| QUOTES : receives
  JOURNEYS ||--o{ HOSPITAL_THREADS : has
  HOSPITAL_THREADS ||--o{ HOSPITAL_MESSAGES : contains
  JOURNEYS ||--o{ FULL_JOURNEY_QUOTES : priced_by
  FULL_JOURNEY_QUOTES ||--o{ INVOICES : billed_as
  INVOICES ||--o{ INVOICE_LINES : lists
  JOURNEYS ||--o{ PAYMENT_RECORDS : has
  JOURNEYS ||--o{ FLIGHT_BOOKINGS : books
  JOURNEYS ||--o| CARE_PLANS : follows
  CARE_PLANS ||--o{ CARE_TASKS : schedules
  JOURNEYS ||--o{ FOLLOWUPS : has
  JOURNEYS ||--o{ DOCUMENTS : stores
  JOURNEYS ||--o{ INCIDENTS : raises
  HOSPITALS ||--o{ PROCEDURE_PROTOCOLS : publishes
  HOSPITALS ||--o{ PROVIDER_PROFILES : employs
  PARTNER_ORGS ||--o{ RATE_CARDS : prices
  COUNTRIES ||--o{ VISA_RULES : defines
  USERS ||--o{ AUDIT_EVENTS : acts
```

### 16.3 Minimisation rules [R]

- **Collect only when a step needs it.**
  - Passport details: only at the booking step (C9), encrypted, deleted 90 days after the return flight unless the law requires longer **[VERIFY]**.
  - Never collected: government ID images, full diagnosis histories, payment cards, biometrics, religion/caste.
  - HIV or mental-health detail only as far as the provider needs it.
- Store medical documents separately, with access by purpose. They auto-expire 12 months after journey close unless the patient asks otherwise **[VERIFY]**.
- **Planner sessions** hold allow-listed structured inputs, and chat text only in redacted form (best-effort; §15.4, F-13). Anonymous sessions are deleted after 30 days if not claimed.
- Partners receive only what that request needs.
- Staff see metadata by default. Viewing a document requires a reason and is audited.

---

## 17. Partner Ecosystem

### 17.1 Partner categories

| Partner | Value | Info required | Onboarding & verification | Integration (MVP→later) | Commercials (to validate) | Quality monitoring | Cancel/complaint handling |
|---|---|---|---|---|---|---|---|
| **Hospitals / IPDs** | Clinical care, quotes, invitation letters | Departments, procedures, packages, accreditation, IPD contact, response SLA, languages | Registration/licence check, **accreditation verified directly with NABH/JCI listings** [VERIFY], doctors' registration with state medical council/NMC register [VERIFY], reference call, signed partnership/NDA | Email + reply link → API | Possibly none for MVP (patient-paid fee only); referral fees **only after legal review** | Quote turnaround, quote-vs-final-bill variance, patient feedback | Escalate to IPD head; log; suspend on repeat failure |
| **Licensed clinicians** (via hospital) | Clinical decisions | Registration | Via hospital | n/a | n/a | n/a | Hospital grievance route |
| **Hotels / serviced apartments** | Recovery stay | Rooms, accessibility, kitchen, distance to hospital, rates, cancellation | Site visit/photos, licence/GST, accessibility checklist, trial stay | Email/WhatsApp → API/channel manager | Disclosed commission or net rate + markup | No-show/complaint rate, cleanliness | Voucher + fallback property |
| **IATA-accredited partner agent (flights)** | Ticketing, reissues, change desk | IATA accreditation, B2B portal/API, service fees, change-desk hours | Verify accreditation [VERIFY], references, agreement [COUNSEL A8] | Portal (manual) → API | Net fares + our disclosed booking fee | Ticketing time, error rate, change turnaround | Per fare rules; agent change desk; backup agent |
| **Airport transfer / cab operators** | Pickup, daily transfers | Vehicles, wheelchair access, drivers, rates | KYC of operator, driver verification, insurance, trial ride | Email/WhatsApp → API | Net rate + disclosed fee | On-time rate, incidents | Backup operator |
| **Medical interpreters** | Language support | Languages, medical experience, availability | Interview/trial, confidentiality agreement | Scheduling via coordinator | Hourly net + fee | Patient/hospital rating | Backup interpreter / phone interpreter |
| **Licensed home-care / physio / nursing** | Post-treatment care to the hospital's plan (Complete tier) | Licence, staff credentials, services, languages, rates | Verify licence & credentials [COUNSEL A10]; trial visit; **required ≥1 per hub** | Request via care queue | Net rate + disclosed margin | Visit completion, patient feedback, incidents | Backup provider; hospital outpatient physio |
| **Tour operators** | Optional tourism | Licence | Verify | Links | Affiliate | — | — |
| **Insurance/assistance** | Coverage for complications | Policy terms | Commercial agreement | Referral | Referral | Claim ratio | — |

### 17.2 Launch network per hub [R]

| Category | Per hub (Kolkata, Mumbai) at public launch [E] |
|---|---|
| Hospitals | ≥2 signed and verified, 3 targeted (ortho-capable, MHA-portal registered), with procedure protocols supplied |
| Stays | 2–3 vetted (at least 1 accessible) |
| Cab operators | 2 (primary + backup), at least 1 with a wheelchair-friendly vehicle |
| Interpreters | 2–3 (Bengali–English/Hindi in Kolkata; Swahili where needed in Mumbai) |
| Licensed home-care / physio | **≥1 required** (Complete tier); hospital outpatient physio as backup |
| Travel | **1 IATA-accredited partner agent** (shared across hubs) with a change desk |

Partners are managed in the admin directory and through WhatsApp/email, with replies logged in the console. API integrations wait until volume justifies them (flights first).

#### 17.2a Building the network from zero: parallel track, does not block development

The founder starts with no contacts. This track runs **alongside development** (the AI agent team has built since 23 Dec 2026, F-12) and must deliver the verified data the planner needs **before public launch** (Part 2 §11.11, stage 2). Materials: [Phase-0/01-Hospital-Outreach-Pack.md](Phase-0/01-Hospital-Outreach-Pack.md).

| When | Hospitals (Kolkata + Mumbai) | Service, care and travel partners |
|---|---|---|
| Jan 2027 | The founder leads; the partnerships-advisor hire is paused (F-11). Chains present in both hubs first (Apollo and Fortis; Narayana's Mumbai unit appears to be paediatric [VERIFY]; Mumbai candidates in Phase-0/06), then single-city hospitals. One-page brief: complete consented inquiries, single point of contact, **no commission** | Shortlist 3 IATA-accredited agents; ask hospital desks which stays, cabs, interpreters and home-care providers they trust |
| 27 Jan – 19 Feb 2027 | Visits to both hubs, Kolkata 27 Jan – 6 Feb (F-28) then Mumbai 9–19 Feb (F-17): 6+ desk meetings each; quote-speed test; collect **procedure protocols** and package ranges for the planner | Site visits, trial rides, interpreter trials, care-provider licence checks |
| Mar 2027 | MoU/NDA with the first hospitals (≥1 per hub with verified data for closed beta) | Agent agreement; 1 care partner per hub |
| Apr–May 2027 | ≥2 per hub signed and verified (public-launch gate) | Backups confirmed |

Credibility levers: Indian incorporation, counsel-reviewed terms, NABH MVTF application, Heal in India portal registration, a professional website and live planner (a working product helps outreach), and the no-commission pitch.

### 17.3 Hospital verification checklist (platform publication gate)
1. Legal entity & clinical establishment registration/licence **[COUNSEL: applicable state law]**.
1a. **Registered on the MHA Medical & Ayush Visa Portal** (needed to issue visa invitation and extension letters) — confirm in writing.
2. Accreditation status checked **directly at source**; screenshot + date + URL stored.
3. Department/procedure availability confirmed by IPD in writing.
4. Named doctors: council registration number looked up; date stored (optional listing).
5. Price transparency commitment (written package with inclusions/exclusions).
6. Complaint and complication-handling policy documented.
7. Reference checks (≥2 international patients or facilitators) where feasible.
8. Re-verification every 6 months **[R]**.
9. **Procedure protocols** (stay and follow-up ranges used by the planner) supplied in writing by the hospital, with the name of the desk or clinician and the date.
10. Non-hospital partners: care providers' licences verified [COUNSEL A10]; the travel agent's IATA accreditation verified.

---

## 18. Business Model

### 18.1 Options compared

| Model | Revenue potential | Transparency | Patient trust | Ops complexity | Regulatory | Scalability | Incentive conflict |
|---|---|---|---|---|---|---|---|
| **Full-service journey packages (free consultation + Essential/Complete fee + disclosed pass-through margins) — CHOSEN (Plan v2, 23 Dec 2026)** | Medium–High | **High** | **High** | High | Medium (travel, consumer, GST/FEMA) | Medium–High | **Low** |
| Hybrid: free planning + optional paid tier (v0.2) | Medium | High | High | Medium | Low | High | Low |
| Hospital referral/coordination fees (the market norm, §4.6) | **High** | Low–Med | Risk of distrust | Medium | NMC rules bind doctors, not hospitals; no national rule found; 18% GST; state rules [COUNSEL A6] | High | **High** (steers patients) |
| Hotel/transport affiliate commission | Low per unit | Medium (must disclose) | Medium | Low | Low | High | Low–Med |
| B2B hospital software | Medium (SaaS) | High | Neutral | High build | Low | High | Low |

**Decision D1 (23 Dec 2026): no hospital referral fees** in the MVP. Revisit only after counsel answers A6, with full disclosure to patients.

### 18.2 Packages

| Tier | Price [E, to test] | Includes | Excludes |
|---|---|---|---|
| **Free consultation** | ₹0 | AI Trip Planner (unlimited plans when signed in); records sent to up to **3** hospitals; written estimates; full-journey quote | Bookings, named coordinator, in-India support |
| **Journey Essential** | Service fee **US$400–700** + pass-through at cost + disclosed margin (once the founder sets a margin policy, C-12) | Single point of contact with the hospital; visa coordination; **flight booking** for patient and attendants; airport pickup and drop; daily transfers; stay booking; interpreter; 24×7 line while in India; re-planning | Hospital charges (paid directly); care services; follow-up after return |
| **Journey Complete** | Service fee **US$700–1,200** + pass-through | Essential plus recovery-stay management, **licensed home physio and nursing** to the hospital's plan, follow-up visits, fit-to-fly logistics, airport assistance, **6 months of follow-up coordination after return** | Hospital charges; clinical services |

**Rules**
1. The hospital bill is paid directly to the hospital (D3).
2. Every pass-through line shows its margin, once the founder sets a margin policy (C-12).
3. Collect before ticketing or booking. No credit.
4. Refunds:
   - the fee is refundable if the trip is cancelled for visa or medical reasons before ticketing;
   - after ticketing, airline and supplier rules apply;
   - final policy per counsel A2.
5. No pay-to-rank.
6. Anonymous planner use is rate-limited. Hospital estimates need a verified email and phone, and at most 2 open journeys per account.
7. **Pricing is validated live:** price variants run through feature flags on full-journey quotes (Essential US$400 / 550 / 700; Complete +US$300 / +500), measured on quoted → paid conversion. No pre-launch interviews are required.

### 18.3 Unit economics per paid journey [E]

Long-haul Essential journey, patient + 1 attendant, 3–4 weeks in India, no hospital fees.

| Line | Essential | Complete (adds) |
|---|---|---|
| Service fee | ₹40,000 | +₹25,000 |
| Margin on flights (booking fee), stay, transfers, interpreter | ₹8,000–15,000 | +₹3,000–6,000 (care) |
| Coordinator, travel desk and hospital-liaison time (25–35 h) | −₹12,500–17,500 | −₹8,000–12,000 |
| On-ground hub staff | −₹3,000–5,000 | — |
| Cost of free consultations that don't convert (20–25% conversion) | −₹4,000–6,000 | — |
| 24×7 line, tools, insurance, gateway fees, AI usage | −₹4,000–6,000 | — |
| **Contribution** | **≈ ₹13,000–31,000** | **≈ +₹16,000–23,000** |

Key numbers to prove after launch:
- quoted → paid conversion ≥ 20%;
- coordinator hours ≤ 35 per journey (the planner and copilot should push this down);
- Complete share ≥ 30%;
- CAC below ≈ ₹15,000 per paid journey [E].

Bangladeshi road travellers may need a lighter tier priced in taka.

---

## 19. Legal, Security, and Compliance

> ⚠️ **This is not legal advice.** Positions below were researched on 2026-11-07, mostly from law-firm summaries and official pages (some official PDFs could not be opened). Each row is classed as **Mandatory**, **Recommended** or **Model-dependent**. Remaining **[COUNSEL]** items need qualified Indian counsel before launch.

### 19.1 Compliance map

| Area | What applies (with source) | Class | Action |
|---|---|---|---|
| **DPDP Act 2023 — applicability** | Applies to processing of digital personal data **within India** (s.3), with no nationality limit, so it covers foreign patients' data we process. The s.17(1)(d) exemption (non-residents' data processed under a contract with a foreign party) targets outsourcing and **likely does not cover us**: patients are in India and their data goes to Indian hospitals; s.8(1) and s.8(5) apply even when it does ([India Code](https://www.indiacode.nic.in/bitstream/123456789/22037/2/a2023-22.pdf), [dpdpa.com](https://www.dpdpa.com/dpdpa2023/chapter-4/section17.html)) | **Mandatory** | Plan for full compliance. [COUNSEL] confirm s.17(1)(d) position |
| **DPDP Rules 2025 — timeline** | Notified **13 Nov 2025** (G.S.R. 846(E)). Phase I immediate (Board set-up); Phase II **13 Nov 2026** (consent managers); **Phase III 13 May 2027**: notice, consent, security, breach reporting, children's data, rights, cross-border (Rules 3, 5–16, 22–23; Act ss.3–17). MeitY proposed shortening to 12 months (Jan 2026); no amendment found as of Sep 2026 ([SCC Online](https://www.scconline.com/blog/post/2025/11/14/meity-notified-digital-personal-data-protection-rules-2025/), [AZB](https://www.azbpartners.com/bank/update-indias-digital-personal-data-protection-framework-comes-into-effect/), [Business Standard](https://www.business-standard.com/technology/tech-news/meity-may-cut-compliance-timeline-for-key-dpdp-rules-to-12-months-126012201293_1.html)) | **Mandatory from Phase III** | **Our MVP launch (~May 2027) coincides with Phase III — build to DPDP from day one.** Watch for the 12-month compression |
| **Breach notification** | DPDP Rule 7: inform affected people and the Board "without delay"; detailed report to Board within **72 hours**. Separately, **CERT-In: report cyber incidents within 6 hours** (in force now) (AZB, SCC above) | **Mandatory** | Incident runbook with both clocks |
| **Children / guardians** | Rule 10: verifiable parental consent (identity/age details, or virtual token e.g. DigiLocker); Rule 11: lawful guardians of persons with disabilities | **Mandatory (Phase III)** | Caregiver/guardian flow (Module A) must capture verifiable consent |
| **Health data until May 2027 — SPDI Rules 2011** | DPDP s.44(2) omits IT Act s.43A (the SPDI Rules' basis) only from Phase III. **Until then SPDI Rules apply**: health data is sensitive personal data → written consent, privacy policy, grievance officer, reasonable security practices ([Acuity Law](https://acuitylaw.co.in/notification-of-digital-personal-data-protection-law-in-india-certain-key-timelines/)) | **Mandatory now** | Pilot and MVP must meet SPDI now and DPDP from May 2027 |
| **Foreign-law exposure** | Patients' home-country privacy laws (e.g., GDPR for EU/UK residents, others) may apply to marketing/profiling of residents | Depends on markets | Counsel; avoid EU/UK at MVP |
| **Cross-border transfers** | DPDP s.16 is a negative list; **no restricted countries notified** as of research date. Rule 15 subjects transfers to any Government order on making data available to a foreign State (AZB above). Sending data to home-country clinicians is patient-directed | Mandatory (Phase III) | Transfer notice; patient-directed sharing records; LLM/vendor region review |
| **Consent & retention** | Purpose-bound consent, withdrawal, deletion on purpose fulfilment; some records may need retention for legal/hospital purposes | Mandatory/Recommended | Retention schedule per data class; DPO/grievance officer contact |
| **Healthcare provider verification** | State and central rules on clinical establishments (e.g., Clinical Establishments (Registration and Regulation) Act in adopting states), NMC registration of doctors **[VERIFY]** | Recommended control (we verify before listing) | Checklist §17.3 |
| **Hospital accreditation** | NABH/JCI are voluntary quality signals, not a legal licence; claim only what's verified | Marketing accuracy | Display verified date and source |
| **Medical visa process** | e-Medical / e-Medical Attendant visas: max 2 attendants; apply 4–120 days ahead; hospital letter required; portal says one-year multiple-entry validity but its FAQ still says 60 days; e-Visas "non-extendable" ([Indian Visa portal](https://indianvisaonline.gov.in/evisa/tvoa.html)). **Invitation and extension letters can only be issued by hospitals registered on the MHA Medical & Ayush Visa Portal** ([FRRO](https://indianfrro.gov.in/frro/medicalvaluetravel)) | Mandatory for patients/hospitals; we only guide | Links + checklists; no assurance of outcomes; verify partner hospitals' portal registration |
| **Immigration and Foreigners Act 2025** | Rules in force 1 Sep 2025; hospitals report foreign patients via Form III portal; June 2026 amendment: registration required before day 180 of stay ([ThePrint](https://theprint.in/india/govt-notifies-changes-in-immigration-and-foreigners-rules-2025/2947883/), [Outlook](https://www.outlookindia.com/national/india-revises-foreigner-registration-rules-registration-required-before-180-day-limit)) | Mandatory (hospitals, hosts, patients) | Extended-stay flow (§13.3) must trigger a registration check; stays must handle foreigner reporting |
| **NMC fee-splitting & solicitation** | The 2023 NMC conduct regulations were **held in abeyance (Aug 2023)**; the IMC 2002 Regulations operate. Cl. 6.4.1 bars doctors from giving/receiving commission for referrals and from fee-splitting; cl. 7.19 bars using touts/agents to procure patients; cl. 6.1.1 bars direct/indirect solicitation. These bind **registered doctors**, not hospitals or facilitators directly; no national rule on hospital payments to facilitators was found ([Medical Dialogues](https://medicaldialogues.in/health-news/nmc/breaking-news-nmc-puts-its-controversial-registered-medical-practitioner-professional-conduct-regulations-2023-put-on-hold-116314), [IMC 2002 text](https://bnblegal.com/bareact/the-indian-medical-council-professional-conduct-etiquette-and-ethics-regulations-2002/)) | Mandatory for doctors; **risk** for any hospital-paid model | Never pay or accept money from doctors; any hospital-paid model needs [COUNSEL] incl. state Clinical Establishments rules |
| **MVT facilitator registration** | **No mandatory licence.** NABH MVTF empanelment is voluntary (2nd-edition standards from Jan 2025; ₹5k application + ₹20k/yr + GST) ([NABH](https://nabh.co/programmes/medical-value-travel-facilitator-mvtf-empanelment-programme/)). Heal in India portal (SEPC) offers facilitator registration, which "does not constitute accreditation" ([portal](https://www.indiahealthcaretourism.com/about-us)) | Recommended | Apply for NABH MVTF in Phase 1; register on the Heal in India portal |
| **Telemedicine** | Telemedicine Practice Guidelines 2020 remain operative; they **exclude consultations outside India's jurisdiction**, so pre-travel teleconsults with patients abroad fall outside them. Platform duties if we list/connect practitioners: verify NMC/State registration, display name/qualification/registration no., grievance mechanism; AI may not counsel or prescribe ([Khaitan](https://khaitanco.com/thought-leaderships/Telemedicine-Practice-Guidelines), [CAM blog](https://corporate.cyrilamarchandblogs.com/2020/04/dial-a-doctor-a-look-at-the-telemedicine-practice-guidelines-2020/)) | Mandatory for practitioners/platforms | We only schedule hospital-run consults; apply platform duties if doctors are ever listed |
| **Transplants / surrogacy / ART** | **THOTA**: foreign recipient + Indian donor not allowed unless near relatives; Authorisation Committee approval and embassy relationship certificate (Form 21) required. **Surrogacy Act 2021**: altruistic only, Indian couples — **foreigners barred**. **ART Act 2021**: no express nationality bar found; gamete/embryo sale and transfer barred (s.29) ([Khaitan](https://compass.khaitanco.com/surrogacy-regulation-act-2021-a-step-forward-or-a-step-back-part-i), [Delhi forms](https://www.aangdaan.delhi.gov.in/site/download-forms)) | Mandatory | **Excluded from MVP**; surrogacy permanently out of scope |
| **Travel bookings** | Ministry of Tourism travel-agent approval is **voluntary** (Lok Sabha USQ 1500, 9 Feb 2026); IATA accreditation is only needed to issue tickets ([MoT](https://tourism.gov.in/sites/default/files/2026-02/usq.1500%20for%2009.02.2026.pdf)) | Model-dependent | **Updated (D4):** we book through an IATA-accredited partner; see the "Flight bookings" row below |
| **Payments (fee from foreign patients)** | Use an **authorised PA-CB (inward) or AD bank** — RBI Payment Aggregator Directions 2025 (15 Sep 2025), ₹25 lakh per-unit cap; no own licence needed. FEMA Export/Import Regulations 2026: service export proceeds must be realised within **9 months** of invoice (from 1 Oct 2026) ([AZB](https://www.azbpartners.com/bank/rbi-issues-consolidated-reserve-bank-of-india-regulation-of-payment-aggregators-directions-2025/), [KS&K](https://ksandk.com/newsletter/rbi-amends-fema-export-and-import-regulations-2026-export-proceeds-realisation-period-reduced-to-nine-months/)) | Mandatory if collecting | Gateway with PA-CB inward authorisation; merchant KYC |
| **GST on our fee** | Finance Act 2026 **omitted IGST s.13(8)(b) from 30 Mar 2026**, so intermediary services now default to recipient location; a fee for **our own** coordination service (not on behalf of hospitals) may qualify as a **zero-rated export** under LUT if paid in foreign exchange. Risks: in-India services needing physical presence (interpreter, escort) may be taxed where performed (s.13(3)(b)); accommodation arranging possibly s.13(4); **any hospital commission is a taxable domestic supply (18%)** ([Grant Thornton](https://www.grantthornton.in/insights/articles/gst-on-intermediary-services/), [CBIC Circular 159](https://gstcouncil.gov.in/sites/default/files/2024-06/circular_20no._20159_14_2021_gst.pdf)) | Mandatory | [COUNSEL]/CA: structure the fee as our own service, invoice in foreign currency, split in-India services |
| **Third-party providers** | Contracts, DPAs, indemnities, insurance | Recommended | Standard partner agreement |
| **Liability boundaries** | Clinical negligence sits with provider; we may face claims for negligent referral/misrepresentation/coordination failures | Risk | T&Cs clearly define role; professional indemnity/E&O; clear no-medical-advice disclaimers |
| **Consumer protection** | Selling our fee online likely makes us an "e-commerce entity" under the Consumer Protection (E-Commerce) Rules 2020 (r.3(1)(b)). Obligations: Indian-incorporated company, nodal officer resident in India, grievance officer displayed, acknowledge complaints within **48h** and resolve within **1 month**; nothing limits protection by consumer nationality ([Trilegal](https://trilegal.com/knowledge_repository/consumer-protection-e-commerce-rules-2020/)) | **Likely mandatory** | Incorporate in India; grievance officer + SLAs in support flow; [COUNSEL] on dark-patterns guidelines |
| **Marketing claims** | No guarantees of outcomes; testimonials with consent and disclaimers; avoid unverifiable "No.1" | Mandatory (ASCI/consumer law) / Recommended | Claims register approved by counsel |
| **AI-generated content** | No India-wide AI statute assumed; MeitY advisories may apply **[VERIFY]**; plus our own safety rules | Recommended | AI labelling, human review, audit trail |
| **Emergency responsibilities** | We are not an emergency service; but duty-of-care expectations; need emergency protocol | Recommended | Emergency panel, hotline, SOP, escalation to hospital/ambulance |
| **Flight bookings (decided D4)** | We sell tickets through an IATA-accredited partner; Ministry of Tourism approval is voluntary; IATA accreditation is needed only to issue tickets yourself (rows above). Pass-through money handling (FEMA); GST on air-travel-agent services, CGST r.32(3) [CA] | Mandatory once booking | Partner agreement; collect before ticketing; fare rules shown before payment [COUNSEL A8] |
| **Bundled-journey organiser liability** | Selling travel + stay + transfers + care makes us responsible for the services we sell (Consumer Protection Act 2019) | **Mandatory** | T&Cs with the responsibility table; supplier indemnities; E&O, public-liability and cyber insurance **before the first patient travels** [COUNSEL A9] |
| **Package-travel / seller-of-travel laws abroad** | Selling combined travel services to UK/EU residents can create a "package" (UK Package Travel Regulations; ATOL for flights; EU Directive 2015/2302). Some US states (e.g. California, Florida, Washington, Hawaii) register sellers of travel | Model-dependent | Wave-4 residents: **no flights or packages** until counsel clears (planner rule D20) [COUNSEL B9] |
| **Post-treatment care** | We arrange licensed providers to the hospital's written plan; we must not practise medicine. Cross-border teleconsults are hospital-run (Telemedicine Guidelines exclude them, row above) | Mandatory | Licensed partners only; care tasks only from the hospital plan (Part 2 P-3) [COUNSEL A10] |
| **AI Trip Planner (patient-facing)** | Health-adjacent AI output shown to the public; inference outside India (Claude API offers global/US only) | Recommended + Mandatory (data) | Retrieval-only design, eval hard gates, release stages, AI labels, kill switch (Part 2 §11); allow-listed structured inputs for plans and redacted chat text (§15.4, F-13); DPA [COUNSEL B6] |
| **Home-country data and facilitator laws** | e.g. Kenya Data Protection Act 2019, Nigeria Data Protection Act 2023, EU/UK GDPR, Saudi PDPL, UAE PDPL; patient-recruitment rules (Kenya has deported recruiters before, PRD-1 §4.1) | Depends on market | Legal check per market before active marketing (Plan v2 §4.4) [COUNSEL B9] |
| **Sanctions and AML** | Payments from many countries | Mandatory | Gateway screening; hold list; KYC thresholds [COUNSEL B10] |

### 19.2 Security controls (recommended baseline)
TLS everywhere; field-level encryption for medical docs; private buckets; signed URLs ≤15 min; RBAC + MFA for staff; least-privilege and consent-aware access; audit log immutability; secure SDLC; vendor DPAs; annual penetration test; incident response runbook with both breach clocks (CERT-In 6h now; DPDP Board 72h detailed report from May 2027); device policy for coordinators (no local copies, no personal WhatsApp for medical documents — use business account with retention rules); DLP checks on exports; anonymised analytics.
Consider ISO 27001-aligned practices from the start; certification later.

### 19.3 Questions still requiring counsel

The full, current list is in **[Phase-0/03-Counsel-Brief.md](Phase-0/03-Counsel-Brief.md) (v2, 23 Dec 2026)**.

**Part A (needed before pilots handle real data or book travel):**
- A1 Pilot consent and privacy notice
- A2 Pre-commitments and refunds
- A3 Entity and registrations
- A4 GST/FEMA
- A5 Hospital MoU/NDA
- A6 Payments from hospitals (West Bengal and Maharashtra)
- A7 Name clearance
- A8 Flight bookings through an IATA-accredited partner
- A9 Liability as organiser of a bundled journey, and insurance
- A10 Post-treatment care

**Part B (before public launch):**
- B1 DPDP s.17(1)(d)
- B2 DPDP Phase III wording and breach runbook
- B3 Liability and T&Cs
- B4 E-commerce duties and dark patterns
- B5 Caregiver authority
- B6 **LLM vendor transfer and residency**. This applies directly to the AI planner: inference runs outside India
- B7 e-Medical extensions
- B8 Marketing claims
- B9 Home-country law by wave (incl. UK/EU package travel and US seller-of-travel)
- B10 Sanctions and AML

None of these block **development**. A1, A2, A8 and A9 block **handling real patients' data or travel**. Part B items block **public launch** (Part 4 §29).
