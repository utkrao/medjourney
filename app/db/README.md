# Database: migrations and seed (WP-11)

**For:** the WP-14 builder (database runtime), reviewers, the founder. *T-024, 24 Dec 2026.* Sources: `Sprint-0/03-Data-Model-v1.md` §1–§8, contracts v1.3 README §7 and §9 (DM-1…DM-15r), `Sprint-2/api/api-contract-v1.md` §10 (DM-16…DM-23), ADR-012, decisions C-12, F-21, F-22.

> **Status: written, not run.** None of this SQL has been executed. There is no Postgres, no PGlite and no driver on this machine until the registry opens (FA-9) and WP-14 adds `pg` and PGlite. Everything below was checked statically only (`db/migrations.test.ts`).
>
> *29 Dec 2026 (T-049): the registry reason above is superseded for the founder's setup by F-36; T-052 rewrites this status when the database runs.*

## 1. Files and order

Plain SQL, one `up` and one `down` per step, in Data Model v1 §8 order (enums → reference → partners, hospitals, protocols, rate cards, packages, FX → users, consents → plan sessions and itineraries → journeys and operations → audit and traces).

| File | Creates | Data Model |
|---|---|---|
| `0001_enums` | The 15 §2 enum types (`visa_route` with UNKNOWN, DM-6) | §2 |
| `0002_append_only_guard` | `mj_append_only()`, `mj_ai_traces_append_only()` | §1 Append-only |
| `0003_reference` | `hubs`, `countries`, `visa_rules`, `visa_fees` (DM-2), `treatments` | §3 |
| `0004_partners_hospitals` | `partner_orgs`, `hospitals`, `hospital_procedures` (DM-5), `procedure_protocols`, `rate_cards`, `hospital_packages` (DM-1), `package_prices`, `fx_rates`, `flight_estimates`, `planner_config` (DM-13) | §3 |
| `0005_users_consents` | `users`, `consent_records` | §5 |
| `0006_plan_sessions_itineraries` | `plan_sessions`, `plan_runs` (DM-20), `idempotency_keys` (DM-19), `plan_messages` (DM-15), `itineraries`, `itinerary_versions`, `itinerary_options`, `itinerary_items` | §4 |
| `0007_journeys_operations` | `journeys`, `travellers`, `treatment_inquiries`, `documents`, `provider_requests`, `quotes`, `hospital_threads`, `hospital_messages`, `full_journey_quotes`, `invoices`, `invoice_lines`, `payment_records`, `refunds`, `screening_results`, `flight_bookings`, `booking_records`, `care_plans`, `care_tasks`, `followups`, `concern_reports`, `incidents`, `notifications`; adds the foreign keys that close cycles (`journeys` ↔ `travellers`, `itineraries.journey_id`, `source_doc_id` → `documents`) | §5 |
| `0008_audit_traces` | `ai_traces`, `audit_events` | §5 |

49 tables: all 42 tables of Data Model v1 §3–§5 and 7 DM tables. Nothing is deferred. Every table has a comment that starts with its §1 sensitivity class (P, B, PD, SH, SP, SEC).

## 2. How WP-14 runs them

1. Add `pg` and `@electric-sql/pglite` through the WP-12 dependency review (ADR-012).
2. A small runner in `src/server/db/`: apply `NNNN_*.up.sql` in number order, **each file in its own transaction**, and record the applied numbers in a `schema_migrations` table that the runner owns (it is not in these files). `down` files run in reverse order, also one transaction each. The files contain no `BEGIN`/`COMMIT`.
3. Test on PGlite: all ups, all downs, all ups again; then load `fixtures/seed/*.json` (§6) and run the constraint tests the §8 checks need: AC-G4 (`care_tasks.plan_line_ref`), AC-K1 (`flight_bookings` TICKETED/CONFIRMED), AC-L2 (`invoice_lines` hospital item), the append-only triggers (UPDATE fails, DELETE fails without `mj.retention_delete`, the DM-17 erasure update passes and any other ai_traces update fails), C-12 (`margin_minor` null), and "no source, no row" (ACTIVE or VERIFIED rows without a source fail).
4. Managed Postgres in the India region later runs the same files unchanged (ADR-006).

## 3. Not yet verified (no execution)

- **Nothing here has run on a database.** The static test parses every statement with a closed-list reader (`db/test-support/sql.ts`): it checks object order, foreign keys, duplicate names, up/down symmetry and drop dependencies, but not SQL syntax in full, types of expressions, or the behaviour of checks and triggers.
- **PL/pgSQL bodies** (0002) are not parsed at all. In particular: that `to_jsonb(new) - text[]` compares rows as intended, that `current_setting('mj.retention_delete', true)` returns null when unset, and that ON DELETE CASCADE from `plan_sessions` fires the row triggers of `itinerary_versions` and `plan_messages` (it should: that is why erasure sets the flag) [VERIFY in WP-14].
- **Generated column** `hospitals.publishable` and the partial unique indexes are assumed to be accepted by PGlite as by Postgres [VERIFY].
- **CHECK constraints** are written against the PRD acceptance criteria but are untested until WP-14.
- **Seed rows** are checked against column names and NOT NULL columns only, not against types, enum values or CHECKs.

## 4. Conventions

- **IDs:** text with a type prefix (Data Model §1). Plan-local IDs (`opt_A`, `it_A_flight_out`) repeat in every version, so options and items are keyed by `(version_id, id)`.
- **Money:** `bigint` minor units with a `currency` (ADR-007); no float type anywhere (tested). FX rates are `numeric(18,8)`. Invoice lines take the invoice's currency; option totals carry theirs inside `totals`.
- **No source, no row** (templates README rule 1; T-030 B-11): every row the planner can use needs a source and a verified date, by a named check [VERIFY in WP-14]:
  - status ACTIVE or VERIFIED: `countries`, `visa_rules`, `visa_fees`, `partner_orgs`, `hospitals`, `procedure_protocols`, `rate_cards`, `hospital_packages` (`*_active_needs_source`, `*_verified_needs_source`), and `hubs` (`hubs_active_needs_source`; an ACTIVE hub cites MedJourney's decision of record, D2, as its source);
  - `package_prices` when `active` (`package_prices_active_needs_source`; never active by default; the founder's pricing decision, P-01, is the source);
  - `treatments` when `planner_supported` (`treatments_supported_needs_source`);
  - `hospital_procedures` always (`hospital_procedures_needs_source`: no status column, and the planner retrieves hospitals by it);
  - `planner_config` is configuration, not verified third-party data: `planner_config_needs_source` requires `source_ref` only (the decision or document that set the value, e.g. F-19, F-15), no verified date.
  Template rows are seeded as VERIFY, never ACTIVE. The seed's hubs and package fees cite their decision of record (D2, P-01) and its date (`OWN_RECORD_PROVENANCE` in `scripts/seed/convert.ts`).
- **C-12:** `itinerary_items.cost.margin_minor` and `invoice_lines.margin_minor` must be null (named checks `*_margin_null_c12`). A later migration drops them when the founder sets a margin policy.
- **Encryption:** the Data Model's "(enc)" columns are `bytea` ciphertext (application-level, keys in a vault, WP-20).
- **Append-only** (Data Model §1 + DM-15): `hospital_messages`, `audit_events`, `consent_records`, `itinerary_versions`, `ai_traces`, `plan_messages`. Each has a BEFORE UPDATE OR DELETE row trigger and a BEFORE TRUNCATE trigger. UPDATE and TRUNCATE always fail. DELETE works only in a transaction that ran `SET LOCAL mj.retention_delete = 'on'` (retention purge, P13 erasure). This prevents accidents; it is not a privilege boundary: the app role gets no UPDATE/DELETE grant on these tables (WP-14/WP-20). The single exception is the **DM-17 erasure** of `ai_traces`: set `erased_at` once and null `output`, `inputs_hash`, `refusal`, `plan_session_id`, `run_id`, nothing else.
- **Evidence outlives its subject:** `consent_records` and `audit_events` hold IDs without foreign keys, so erasure keeps "IDs and times only" (Data Model §1 Deletion). `ai_traces.plan_session_id` has a foreign key with no ON DELETE action, so a plan session can't be deleted until its traces are erased.

## 5. DM-1…DM-23 register

All adopted: each is needed by WP-16 or by the planner data the pipeline reads, and each fits Data Model v1. `db/migrations.test.ts` checks this table against `db/test-support/schema-spec.ts` and checks each adopted item's evidence in the SQL.

| DM | Status | Where |
|---|---|---|
| DM-1 | Adopted | `hospital_packages` (0004); `valid_until` required |
| DM-2 | Adopted | `visa_fees` (0003); a missing fee is a missing row (C-06 C1) |
| DM-3 | Adopted | `procedure_protocols.first_appointment_lead_days` |
| DM-4 | Adopted | `treatments.is_surgical` |
| DM-5 | Adopted | `hospital_procedures`; `price_basis` derived at retrieval for the plan's `as_of` (not stored) |
| DM-6 | Adopted | `visa_route` enum includes UNKNOWN |
| DM-7 | Adopted | `itinerary_options.label_code` check adds ACCREDITATION, PATIENT_CHOICE, LOGISTICS_ONLY; `flags`, `explain`, `milestones` |
| DM-8 | Adopted | `itinerary_items.item_key`, `slot` (closed lists from Common.v1) |
| DM-9 | Adopted | `dates` jsonb shape (`start_latest`, `end_latest`); documented, validated by the contract checker |
| DM-10 | Adopted | `cost` and `totals` jsonb shapes; `margin_minor` null by check (C-12) |
| DM-11 | Adopted | `itinerary_versions.plan_meta`, `rendered` |
| DM-12 | Adopted | `ai_traces` adds `answered_by_model`, `refusal`, `schema_version`, `engine_versions`, `flags`, `cache_creation_tokens`, `attempts` |
| DM-13 | Adopted | `planner_config` (null hub or procedure = all) |
| DM-14 | Adopted | `plan_sessions.price_variant` |
| DM-15 | Adopted | `plan_messages`, append-only, redacted text only |
| DM-15r | Adopted | Retention row in the `plan_messages` table comment and §7 below |
| DM-16 | Adopted | `plan_sessions.claimed_at`, `last_activity_at`; `anon_device_hash` column comment records the access binding |
| DM-17 | Adopted | `ai_traces` stage CHAT, `plan_session_id`, `run_id`, `erased_at`; the erasure update (0002) |
| DM-18 | Adopted | `plan_messages.run_id`, `based_on_version_n`, `text_shown` (ASSISTANT replies; and NOTICE texts as shown, API v1.1 T05-m6) |
| DM-19 | Adopted | `idempotency_keys` (IDs and hashes only, never a response body) |
| DM-20 | Adopted | `plan_runs`; a partial unique index enforces one running run per plan (API §2.5) |
| DM-21 | Adopted | `itinerary_versions.diff` holds PlanDiff.v1; null exactly for version 1 |
| DM-22 | Adopted | `journeys.plan_session_id`, `plan_version_n`, `option_id`; `(itinerary_id, plan_version_n)` references the version |
| DM-23 | Adopted | Retention rows in §7 below; idempotency keys also in the table comment. Run buffers and rate-limit counters live in Redis, not here |

## 6. Seed (`fixtures/seed/`)

Generated by `node scripts/seed/seed.ts` from `Sprint-0/planner-data-templates/*.csv` (found by walking up from the repository); `--check` compares without writing. One JSON file per table:

- `rows` use the database column names; each row carries `synthetic: true`, a fixture marker the WP-14 loader **drops before INSERT**. Load order = `TABLE_SPECS` order in `scripts/seed/convert.ts` (hubs, countries, visa_rules, package_prices, hospitals, procedure_protocols, hospital_packages, partner_orgs, rate_cards). JSON arrays go to `text[]` columns, except the `jsonb` ones (`accreditations`, `followup_schedule`, `accessibility`): the loader reads the column types rather than guessing.
- Major units become minor units with `decimalToMinor` (WP-02); nothing is rounded.
- Hospitals and partners are placeholders in their own scope (`hosp_ccu_S01`, "Test Hospital S01 (synthetic)"; review D-3: the contracts and eval fixtures use `T01`… for different synthetic records, so the two sets never share an ID): the templates hold real hospital names, contacts and accreditation claims, which are dropped (`dropped_columns` lists each with its reason). Reference rows (hubs, countries, visa rules, package fees) keep their values and provenance with status VERIFY, as contracts CandidateSet.E01 does.
- Rows marked verified without a source are refused; format-example rows (`EXAMPLE_DELETE_ME`) are skipped and listed in `skipped_rows`.
- Today: hubs 4, countries 26, visa_rules 8, package_prices 7, hospitals 23 (all CANDIDATE); protocols, packages, partners and rate cards 0 (the templates hold only example rows or headers).
- Not seeded (no template): `treatments`, `hospital_procedures`, `planner_config`, `fx_rates`, `flight_estimates`. A protocol or package row would need a `treatments` row first (foreign key).

## 7. Retention (Data Model §7, DM-15r, DM-23) [VERIFY with counsel]

| Data | Keep | Where enforced |
|---|---|---|
| Anonymous plan sessions (and their versions, messages, runs) | 30 days unless claimed | `plan_sessions.expires_at`; purge job (WP-16) |
| Chat messages, redacted (DM-15r) | Anonymous: 30 days unless claimed. Claimed: as plan sessions, at most 12 months after the last activity | Derived from the session, never stored per message (B-8): `plan_sessions.expires_at` (anonymous; the session purge cascades to its messages under `mj.retention_delete`) and `plan_sessions.last_activity_at` (claimed; purge job, WP-16). A claim (API P14) updates `plan_sessions` only, so the append-only `plan_messages` is never updated [VERIFY in WP-14] |
| Passport details | 90 days after the return flight | `travellers.passport` (WP-25) |
| Medical documents, hospital messages, care data | 12 months after journey close | `documents.retention_until`; purge job |
| Invoices and payments | As tax law requires (commonly 8 years in India [VERIFY]) | — |
| AI traces | 12 months; erased plan sessions keep metrics only (DM-17) | `ai_traces.created_at`, `erased_at` |
| Audit events | 3 years [VERIFY] | `audit_events.at` |
| Idempotency keys (DM-23) | 24 hours | `idempotency_keys.expires_at` |
| Run event buffers, rate-limit counters (DM-23) | 10 minutes; 24 hours | Redis, not the database |

## 8. Not enforced in SQL (by design or deferred)

| Item | Why, and where it is handled |
|---|---|
| Row-level security on journey tables (Data Model §1) | Policies depend on the auth provider and database roles: WP-20 |
| Item status transitions (§4 table, 409 on others) | Service layer with an audit event (WP-22/WP-25); evidence for CONFIRMED is checked on `booking_records` |
| `countries.default_hubs` elements → `hubs` | No array foreign keys in Postgres; the seed test checks them |
| `care_tasks.plan_line_ref` names a real line of `care_plans.lines` | Needs the lines shape (WP-26); SQL checks presence only |
| `hospitals.publishable` covers the full PRD-3 §17.3 checklist | Most checklist items have no column yet (T-008 gaps); WP-19 |
| Options and items of a stored version are frozen | Data Model lists only `itinerary_versions` as append-only; see the T-024 report (open question) |
| CandidateSet.v1 fields with no column: record `id` for countries, hubs, treatments; `confidence`; `procedure_codes`; `price_basis`; `rate_card_ids`; partner `display_name` | Derived at retrieval (WP-16) from natural keys, `hospital_procedures`, `rate_cards` and `partner_orgs.name`; partner type facts (stay features, distances, wheelchair vehicle, care services, IATA accreditation) sit in `partner_orgs.attributes` |
