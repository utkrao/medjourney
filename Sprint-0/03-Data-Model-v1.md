# MedJourney Data Model v1

Sprint 0 · 23 Dec 2026 · Refines PRD Part 3 §16 into an implementable specification for PostgreSQL. Engineers turn this into migrations in their first week. This is a spec, not code.

---

## 1. Conventions

| Topic | Rule |
|---|---|
| IDs | ULID strings with a type prefix (`hosp_…`, `pln_…`, `jrn_…`, `it_…`). Sortable, safe in URLs |
| Time | `timestamptz`, stored in UTC; shown in the viewer's zone; dates without time as `date` |
| Money | `amount_minor bigint` + `currency char(3)`; ranges as `low_minor`, `high_minor`. **Never floats** |
| FX | Every converted amount stores `fx_rate_id` |
| Provenance | Every verified-data row has `source_ref`, `verified_at`, `verified_by`, `valid_until` (nullable). Planner tools only return rows with `status = 'ACTIVE'` and `valid_until` null or in the future |
| Sensitivity | Each table is classed **P** (public/reference), **B** (business), **PD** (personal), **SH** (sensitive health), **SP** (sensitive: passport/financial), **SEC** (security). SH and SP columns are encrypted at the application level; access is consent-checked and audited |
| Append-only | `hospital_messages`, `audit_events`, `consent_records`, `itinerary_versions`, `ai_traces` never update in place: corrections are new rows |
| Deletion | Personal data deleted or anonymised per the retention schedule (§7); audit rows keep IDs only |
| Multitenancy | Single tenant (MedJourney). Row-level security on journey-scoped tables keyed by assignment and role |

## 2. Enums

| Enum | Values |
|---|---|
| `item_status` | ESTIMATED, REQUESTED, QUOTED, RESERVED, CONFIRMED, COMPLETED, USER_BOOKED_EXTERNALLY, CANCELLED, UNAVAILABLE, EXPIRED, NO_RESPONSE |
| `item_flag` | CONFLICT, NEEDS_COORDINATOR, UNSCHEDULED, UNSELECTED, VISA_REJECTED, TO_BE_CONFIRMED_BY_HOSPITAL, STALE_DATA |
| `confidence` | PROVIDER_QUOTED, PROVIDER_INDICATIVE, PARTNER_RATE_CARD, RANGE_FROM_HISTORY, PLATFORM_ESTIMATE, UNKNOWN |
| `item_type` | HOSPITAL_CONSULT, HOSPITAL_TREATMENT, FOLLOWUP_VISIT, TELECONSULT, FLIGHT, GROUND_TRAVEL, ACCOMMODATION, TRANSFER, INTERPRETER, CARE_SERVICE, EQUIPMENT, VISA, PACKAGE_FEE, CONTINGENCY |
| `date_confidence` | EXACT, WINDOW, TBD |
| `pay_to` | MEDJOURNEY, HOSPITAL_DIRECT, OFFICIAL_PORTAL, USER_ARRANGED |
| `journey_state` | NEW, PLANNING, HOSPITAL_REQUESTED, QUOTED, FULL_QUOTE_SENT, PAID, BOOKING, PRE_DEPARTURE, IN_INDIA, RECOVERY, RETURNED, FOLLOW_UP, CLOSED, CLOSED_LOST |
| `visa_route` | E_MEDICAL, PAPER_MEDICAL, IN_PERSON_MEDICAL, NONE_REQUIRED, NOT_SUPPORTED |
| `package_tier` | FREE, ESSENTIAL, COMPLETE |
| `market_wave` | W1, W2, W3, W4, HOLD |
| `consent_type` | C1 … C10 (Part 2 Module A) |
| `partner_type` | HOSPITAL, STAY, CAB, INTERPRETER, CARE, TRAVEL_AGENT |
| `review_state` | NOT_REQUIRED, PENDING_COORDINATOR, REVIEWED, REJECTED |
| `plan_origin` | AI_PLANNER, STEP_BY_STEP, COORDINATOR |
| `severity` | SEV1, SEV2, SEV3, SEV4 |

## 3. Reference and verified planner data (what the planner retrieves)

### `hubs` — P
| Column | Type | Notes |
|---|---|---|
| code | text PK | `CCU` (Kolkata), `BOM` (Mumbai); later `DEL`, `MAA` |
| city, state | text | |
| airports | text[] | IATA codes |
| languages | text[] | BCP-47 (`bn`, `en`, `hi`, `sw`) |
| status | text | ACTIVE / PLANNED |

### `countries` — P
| Column | Type | Notes |
|---|---|---|
| iso2 | char(2) PK | |
| name_en, name_local | text | |
| wave | market_wave | `HOLD` → planner rule D19 |
| wave4_no_flight_packages | bool | Planner rule D20 |
| default_hubs | text[] → hubs | Planner rule D18 ordering |
| languages | text[] | |
| currency | char(3) | |
| payment_methods | text[] | e.g. `CARD`, `BANK_TRANSFER`, `MOBILE_MONEY` [VERIFY per market] |
| legal_flags | jsonb | e.g. `{"data_law":"KE-DPA-2019","checked":false}` |
| source_ref, verified_at | text, date | |

### `visa_rules` — P
| Column | Type | Notes |
|---|---|---|
| id | text PK | `visa_<iso2>_v<n>` |
| nationality_iso2 | char(2) → countries | |
| route | visa_route | |
| apply_min_days, apply_max_days | int | e-Medical 4 / 120 [F] |
| processing_buffer_days | int | Configurable planning buffer |
| attendant_limit | int | 2 (e-Medical Attendant); Bangladesh gratis air scheme 3 [F] |
| validity_note | text | Official sources conflict (1 year vs 60 days) → configurable |
| extension_note | text | "Non-extendable" per portal; counsel B7 |
| in_person_location | text | e.g. Somalia: Addis Ababa / Nairobi [F] |
| source_ref, verified_at, status | text, date, text | |

### `hospitals` — P (profile) / B (contacts)
| Column | Type | Notes |
|---|---|---|
| id | text PK | `hosp_<hub>_<nnn>` |
| hub_code | → hubs | |
| legal_name, display_name, address | text | |
| accreditations | jsonb[] | `{body:"JCI", status:"ACCREDITED", source_url, checked_at}` |
| mha_portal_registered_at | date | Required before the visa step (§10.4) |
| languages, services | text[] | Services: PICKUP, INTERPRETER, ATTENDANT_STAY… |
| intl_desk_contact | jsonb | **B**: name, email, WhatsApp; never shown publicly |
| verification_status | text | CANDIDATE → IN_REVIEW → VERIFIED → SUSPENDED |
| verified_at, next_review_at | date | Re-verify every 6 months |
| publishable | bool | Generated: VERIFIED and all checklist items present |

### `procedure_protocols` — B (attributed hospital statements)
| Column | Type | Notes |
|---|---|---|
| id | text PK | `prot_<hosp>_<proc>` |
| hospital_id, procedure_code | → hospitals, treatments | Unique pair (current version) |
| preop_days_low/high | int | |
| inpatient_nights_low/high | int | |
| stay_before_travel_days_low/high | int | Hospital's view of time in the city after discharge |
| followup_schedule | jsonb | `[{"at":"+2w","type":"TELECONSULT"},…]` |
| supplied_by | text | Desk or clinician name and role |
| source_doc_id | → documents | Written source required |
| verified_at, valid_until | date | Stale after 6 months → STALE_DATA flag |

### `treatments` — P
`code` PK (e.g. `ORTHO_TKR_UNI`, `ORTHO_TKR_BIL`, `ORTHO_THR`, `ORTHO_ACL`), `specialty`, `name_en`, `name_bn`, `summary_md`, `clinician_reviewed_at`, `planner_supported bool` (orthopaedics true at launch; others false = case by case).

### `partner_orgs` and `rate_cards` — B
| Table | Columns |
|---|---|
| `partner_orgs` | id, type (partner_type), hub_code, name, licence_ref, accessibility (jsonb: step_free, grab_rails, wheelchair_vehicle…), languages, verification_status, verified_at, performance (jsonb), contact (B) |
| `rate_cards` | id, partner_id, service (e.g. `ROOM_DOUBLE_NIGHT`, `AIRPORT_TRANSFER`, `DAILY_CAB`, `INTERPRETER_HOUR`, `PHYSIO_HOME_SESSION`), unit, low_minor, high_minor, currency, valid_from, valid_until, source_ref |

### `package_prices` — B
`tier`, `variant` (price-test arm: `A`/`B`/`C`), `fee_minor`, `currency`, `effective_from`, `effective_to`, `active bool`.

### `flight_estimates` — P (cache)
`origin_iata`, `dest_iata`, `window_start`, `window_end`, `pax`, `cabin`, `low_minor`, `high_minor`, `currency`, `source` (FARE_API / HISTORY), `fetched_at`, `ttl_seconds`, `offer_ref`. Estimates only; never treated as held fares.

### `fx_rates` — P
`id`, `base` (USD), `quote`, `rate numeric(18,8)`, `as_of date`, `source`.

## 4. Planner and itinerary

### `plan_sessions` — PD (pseudonymised)
| Column | Type | Notes |
|---|---|---|
| id | text PK | `pln_…` |
| user_id | → users, nullable | Null while anonymous; set on claim |
| anon_device_hash | text | Salted hash; rate limiting |
| language | text | `en` / `bn` |
| inputs | jsonb | **PlanRequest** (Planner spec §2); no names, contacts, passports or symptoms |
| consent_c8_at | timestamptz | Required before the first chat message |
| chat_turns | int | |
| expires_at | timestamptz | created + 30 days unless claimed |

### `itineraries`, `itinerary_versions`, `itinerary_options`, `itinerary_items` — PD
| Table | Columns |
|---|---|
| `itineraries` | id, plan_session_id?, journey_id?, origin (plan_origin), current_version_n |
| `itinerary_versions` | id, itinerary_id, n, created_by (AI / USER / COORDINATOR), parent_n, diff (jsonb), ai_trace_id?, review_state, created_at (append-only) |
| `itinerary_options` | id, version_id, label_code (BALANCED / EARLIEST / LOWEST_COST / CUSTOM), hospital_id?, totals (jsonb, §6.2), rank |
| `itinerary_items` | id, option_id, type (item_type), provider_ref, status, flags (item_flag[]), confidence, source_ref, last_verified_at, dates (jsonb, §6.1), cost (jsonb, §6.2), pay_to, depends_on (text[]), rule_refs (text[]), locked bool, edited_by (AI / USER / COORDINATOR), explain (jsonb: reason_codes[], text_template) |

### Item status transitions

| From | Allowed to | Who | Requires |
|---|---|---|---|
| ESTIMATED | REQUESTED, CANCELLED, USER_BOOKED_EXTERNALLY | Staff (user for external) | Request record / upload |
| REQUESTED | QUOTED, NO_RESPONSE, UNAVAILABLE, CANCELLED | Staff or provider link | Written reply |
| QUOTED | RESERVED, CONFIRMED, EXPIRED, CANCELLED | Staff | Quote attachment; payment for bookings |
| RESERVED | CONFIRMED, EXPIRED, CANCELLED | Staff | Evidence |
| CONFIRMED | COMPLETED, CANCELLED | Staff | Evidence; cancellation creates conflicts on dependents |
| NO_RESPONSE / UNAVAILABLE / EXPIRED | REQUESTED (re-request) | Staff | New request |

Any other transition returns **409**. Every transition writes an audit event.

## 5. Journey operations (compact)

| Table | Key columns | Class |
|---|---|---|
| `users` | id, email, role, country_iso2, nationality_iso2, language, mfa (staff) | PD |
| `travellers` | id, journey_id, role (PATIENT/ATTENDANT), first_name, last_name?, age_band, relationship, mobility (jsonb), passport (encrypted jsonb, set at booking only) | PD / SP |
| `consent_records` | id, subject_user_id / plan_session_id, type, text_version_hash, scope (jsonb: hospital_id, doc_id, partner_id), granted_at, withdrawn_at | PD (append-only) |
| `journeys` | id, owner_user_id, patient_traveller_id, procedure_code, hub_code, state, package_tier, price_variant, assigned_coordinator_id, itinerary_id | PD |
| `treatment_inquiries` | id, journey_id, summary_text (enc), urgent_flag, consent_ids | SH |
| `documents` | id, journey_id, kind, storage_key, scan_status, consent_scope, retention_until | SH |
| `provider_requests` | id, journey_id, provider_id, type, status, respond_by, reply_token_hash, sent_at | SH |
| `quotes` | id, request_id, currency, lines (jsonb), inclusions, exclusions, valid_until, attachment_id | SH |
| `hospital_threads` / `hospital_messages` | thread: id, journey_id, hospital_id · message: id, thread_id, direction, body_original (enc), translation (enc), translator_id, attachments, logged_by, logged_at | SH (append-only) |
| `full_journey_quotes` | id, journey_id, version, lines (jsonb), totals, valid_until, price_variant, accepted_at, accepted_by | SP |
| `invoices` / `invoice_lines` | invoice: id, quote_id, number, currency, issued_at · line: id, kind (FEE / PASS_THROUGH / REFUND), supplier_ref, amount_minor, margin_minor | SP |
| `payment_records` / `refunds` | id, journey_id, purpose, gateway_ref, amount_minor, currency, status, webhook_at | SP |
| `screening_results` | id, payer_ref, provider, result, checked_at | SP |
| `flight_bookings` | id, journey_id, pnr, segments (jsonb), ticket_numbers (enc), fare_rules_doc_id, assistance (text[]), agent_partner_id, payment_id, status | SP |
| `booking_records` | id, item_id, external_ref, evidence_doc_id, state | B |
| `care_plans` / `care_tasks` | plan: id, journey_id, hospital_id, source_doc_id, lines (jsonb, verbatim) · task: id, care_plan_id, plan_line_ref (required), provider_id, scheduled_at, status, feedback | SH |
| `followups` | id, journey_id, hospital_id, type, scheduled_at, status | SH |
| `concern_reports` | id, journey_id, text (enc), urgent_flag, forwarded_at, hospital_ack_at | SH |
| `incidents` | id, journey_id, severity, timeline (jsonb), owner_id, closed_at | SH |
| `notifications` | id, user_id, channel, template, language, status | PD |
| `ai_traces` | id, stage (INTAKE / COMPOSE / REGENERATE / COPILOT), prompt_version, model, effort, inputs_hash, retrieved_ids, output (jsonb), validation (jsonb), latency_ms, input_tokens, output_tokens, cache_read_tokens, cost_minor, reviewer_id | B (append-only) |
| `audit_events` | id, actor_id, action, object_type, object_id, reason, ip_hash, at | SEC (append-only) |

## 6. JSONB shapes

### 6.1 `itinerary_items.dates`
```json
{"start": "2027-08-02", "end": "2027-08-04", "date_confidence": "WINDOW",
 "anchor": {"item_id": "it_hosp", "field": "start", "offset_days": -1}, "tz": "Asia/Kolkata"}
```

### 6.2 `itinerary_items.cost` and `itinerary_options.totals`
```json
{"currency": "USD", "low_minor": 105000, "high_minor": 189000, "confidence": "PARTNER_RATE_CARD",
 "basis": "21 nights x room_double", "fx_rate_id": null, "margin_minor": 9450, "source_ref": "rc_stay_bom_014_2027q1"}
```
```json
{"currency": "USD",
 "excl_hospital": {"low_minor": 358400, "high_minor": 559700},
 "incl_indicative_hospital": {"low_minor": 758400, "high_minor": 1259700},
 "excluded_item_ids": [], "pay_to_hospital_direct": {"low_minor": 400000, "high_minor": 700000},
 "computed_at": "2027-07-02T10:15:00Z", "engine_version": "cost-1.0.0"}
```

## 7. Retention (draft) [VERIFY with counsel]

| Data | Keep |
|---|---|
| Anonymous plan sessions | 30 days unless claimed |
| Passport details | 90 days after the return flight |
| Medical documents, hospital messages, care data | 12 months after journey close, unless the patient asks otherwise or law requires longer |
| Invoices and payments | As tax law requires (commonly 8 years in India [VERIFY]) |
| AI traces | 12 months |
| Audit events | 3 years [VERIFY] |

## 8. Indexes and constraints (minimum)

- `procedure_protocols (hospital_id, procedure_code)` unique where current.
- `itinerary_items (option_id)`, `(status)`.
- `journeys (state, assigned_coordinator_id)`.
- `rate_cards (partner_id, service, valid_until)`.
- `flight_estimates (origin_iata, dest_iata, window_start)`.
- Check: `care_tasks.plan_line_ref` not null (AC-G4).
- Check: `flight_bookings.status = 'TICKETED'` requires `payment_id` (AC-K1).
- Check: no `invoice_lines` row refers to a hospital item (AC-L2).

**Migration order:** enums → reference (hubs, countries, visa_rules, treatments) → partners, hospitals, protocols, rate cards, packages, FX → users, consents → plan sessions and itineraries → journeys and operations → audit and traces.
