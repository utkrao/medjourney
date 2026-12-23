// What the WP-11 migrations must contain (T-024): the Data Model v1 tables in §8 order,
// the append-only tables, and the DM-1…DM-23 register with machine-checkable evidence.
// Read by db/migrations.test.ts; db/README.md carries the same register for people, and
// the test keeps the two in step.

/** Data Model v1 §8 migration order. Index = group; tables must be created in non-decreasing group order. */
export const SECTION_8_GROUPS: readonly { group: string; tables: readonly string[] }[] = [
  { group: 'enums', tables: [] },
  { group: 'reference (hubs, countries, visa_rules, treatments)', tables: ['hubs', 'countries', 'visa_rules', 'visa_fees', 'treatments'] },
  {
    group: 'partners, hospitals, protocols, rate cards, packages, FX',
    tables: ['partner_orgs', 'hospitals', 'hospital_procedures', 'procedure_protocols', 'rate_cards', 'hospital_packages', 'package_prices', 'fx_rates', 'flight_estimates', 'planner_config'],
  },
  { group: 'users, consents', tables: ['users', 'consent_records'] },
  {
    group: 'plan sessions and itineraries',
    tables: ['plan_sessions', 'plan_runs', 'idempotency_keys', 'plan_messages', 'itineraries', 'itinerary_versions', 'itinerary_options', 'itinerary_items'],
  },
  {
    group: 'journeys and operations',
    tables: [
      'journeys', 'travellers', 'treatment_inquiries', 'documents', 'provider_requests', 'quotes', 'hospital_threads', 'hospital_messages',
      'full_journey_quotes', 'invoices', 'invoice_lines', 'payment_records', 'refunds', 'screening_results', 'flight_bookings', 'booking_records',
      'care_plans', 'care_tasks', 'followups', 'concern_reports', 'incidents', 'notifications',
    ],
  },
  { group: 'audit and traces', tables: ['ai_traces', 'audit_events'] },
];

/** Every table named in Data Model v1 §3–§5 (the doc names `partner_orgs and rate_cards` and slash pairs like `invoices` / `invoice_lines`). */
export const DATA_MODEL_TABLES: readonly string[] = [
  // §3
  'hubs', 'countries', 'visa_rules', 'hospitals', 'procedure_protocols', 'treatments', 'partner_orgs', 'rate_cards', 'package_prices', 'flight_estimates', 'fx_rates',
  // §4
  'plan_sessions', 'itineraries', 'itinerary_versions', 'itinerary_options', 'itinerary_items',
  // §5
  'users', 'travellers', 'consent_records', 'journeys', 'treatment_inquiries', 'documents', 'provider_requests', 'quotes', 'hospital_threads', 'hospital_messages',
  'full_journey_quotes', 'invoices', 'invoice_lines', 'payment_records', 'refunds', 'screening_results', 'flight_bookings', 'booking_records', 'care_plans', 'care_tasks',
  'followups', 'concern_reports', 'incidents', 'notifications', 'ai_traces', 'audit_events',
];

/** Tables a DM proposal adds. */
export const DM_TABLES: readonly string[] = ['hospital_packages', 'visa_fees', 'hospital_procedures', 'planner_config', 'plan_messages', 'idempotency_keys', 'plan_runs'];

/** Data Model tables not created yet, with the reason (none: every table is created). */
export const DEFERRED_TABLES: Readonly<Record<string, string>> = {};

/** Data Model §1 append-only tables, plus plan_messages (DM-15). */
export const APPEND_ONLY_TABLES: readonly string[] = ['hospital_messages', 'audit_events', 'consent_records', 'itinerary_versions', 'ai_traces', 'plan_messages'];

/** Data Model §1 sensitivity classes; a table comment starts with one or two of them ("P/B. …"). */
export const SENSITIVITY_CLASSES: readonly string[] = ['P', 'B', 'PD', 'SH', 'SP', 'SEC'];

/** Tables with *_minor columns whose currency is held elsewhere, and where. */
export const CURRENCY_ELSEWHERE: Readonly<Record<string, string>> = {
  invoice_lines: 'the parent invoice (invoices.currency)',
  itinerary_options: 'inside the totals jsonb',
};

export type Evidence =
  | { table: string }
  | { table: string; column: string }
  | { type: string; value: string }
  | { table: string; checkContains: string }
  | { table: string; commentContains: string }
  | { columnComment: string; contains: string };

export type DmEntry = { id: string; status: 'Adopted' | 'Deferred'; summary: string; evidence: readonly Evidence[] };

/**
 * DM-1…DM-15 and DM-15r (contracts README §9, T-002) and DM-16…DM-23 (API contract v1
 * §10, T-005). Every entry is adopted: each is needed by WP-16 or by the planner data the
 * pipeline reads, and each fits Data Model v1 (DM-17's erasure update is the one narrow
 * exception to "append-only", see 0002).
 */
export const DM_REGISTER: readonly DmEntry[] = [
  { id: 'DM-1', status: 'Adopted', summary: 'table hospital_packages', evidence: [{ table: 'hospital_packages' }, { table: 'hospital_packages', column: 'valid_until' }] },
  { id: 'DM-2', status: 'Adopted', summary: 'table visa_fees', evidence: [{ table: 'visa_fees' }] },
  { id: 'DM-3', status: 'Adopted', summary: 'procedure_protocols.first_appointment_lead_days', evidence: [{ table: 'procedure_protocols', column: 'first_appointment_lead_days' }] },
  { id: 'DM-4', status: 'Adopted', summary: 'treatments.is_surgical', evidence: [{ table: 'treatments', column: 'is_surgical' }] },
  { id: 'DM-5', status: 'Adopted', summary: 'hospital_procedures; price_basis derived at retrieval', evidence: [{ table: 'hospital_procedures' }, { table: 'hospital_procedures', column: 'quote_only' }] },
  { id: 'DM-6', status: 'Adopted', summary: 'visa_route adds UNKNOWN', evidence: [{ type: 'visa_route', value: 'UNKNOWN' }] },
  {
    id: 'DM-7',
    status: 'Adopted',
    summary: 'label_code adds ACCREDITATION, PATIENT_CHOICE, LOGISTICS_ONLY; option flags, explain, milestones',
    evidence: [
      { table: 'itinerary_options', checkContains: "'patient_choice'" },
      { table: 'itinerary_options', column: 'flags' },
      { table: 'itinerary_options', column: 'explain' },
      { table: 'itinerary_options', column: 'milestones' },
    ],
  },
  { id: 'DM-8', status: 'Adopted', summary: 'itinerary_items.item_key, slot', evidence: [{ table: 'itinerary_items', column: 'item_key' }, { table: 'itinerary_items', column: 'slot' }] },
  { id: 'DM-9', status: 'Adopted', summary: 'dates jsonb adds start_latest, end_latest (shape, not a column)', evidence: [{ table: 'itinerary_items', commentContains: 'DM-9 start_latest, end_latest' }] },
  { id: 'DM-10', status: 'Adopted', summary: 'cost and totals jsonb additions (shape); margin_minor null', evidence: [{ table: 'itinerary_items', commentContains: 'DM-10' }, { table: 'itinerary_options', commentContains: 'DM-10' }] },
  { id: 'DM-11', status: 'Adopted', summary: 'itinerary_versions.plan_meta, rendered', evidence: [{ table: 'itinerary_versions', column: 'plan_meta' }, { table: 'itinerary_versions', column: 'rendered' }] },
  {
    id: 'DM-12',
    status: 'Adopted',
    summary: 'ai_traces adds answered_by_model, refusal, schema_version, engine_versions, flags, cache_creation_tokens, attempts',
    evidence: ['answered_by_model', 'refusal', 'schema_version', 'engine_versions', 'flags', 'cache_creation_tokens', 'attempts'].map((column) => ({ table: 'ai_traces', column })),
  },
  { id: 'DM-13', status: 'Adopted', summary: 'table planner_config', evidence: [{ table: 'planner_config' }] },
  { id: 'DM-14', status: 'Adopted', summary: 'plan_sessions.price_variant', evidence: [{ table: 'plan_sessions', column: 'price_variant' }] },
  { id: 'DM-15', status: 'Adopted', summary: 'table plan_messages, append-only, redacted text only', evidence: [{ table: 'plan_messages' }, { table: 'plan_messages', column: 'text_redacted' }] },
  { id: 'DM-15r', status: 'Adopted', summary: 'retention row for chat messages (table comment and README)', evidence: [{ table: 'plan_messages', commentContains: 'Retention (DM-15r)' }] },
  {
    id: 'DM-16',
    status: 'Adopted',
    summary: 'plan_sessions.claimed_at, last_activity_at; anon_device_hash binds access',
    evidence: [{ table: 'plan_sessions', column: 'claimed_at' }, { table: 'plan_sessions', column: 'last_activity_at' }, { columnComment: 'plan_sessions.anon_device_hash', contains: 'DM-16' }],
  },
  {
    id: 'DM-17',
    status: 'Adopted',
    summary: 'ai_traces stage CHAT, plan_session_id, run_id, erased_at (erasure update allowed)',
    evidence: [{ table: 'ai_traces', checkContains: "'chat'" }, { table: 'ai_traces', column: 'plan_session_id' }, { table: 'ai_traces', column: 'run_id' }, { table: 'ai_traces', column: 'erased_at' }],
  },
  {
    id: 'DM-18',
    status: 'Adopted',
    summary: 'plan_messages.run_id, based_on_version_n, text_shown',
    evidence: [{ table: 'plan_messages', column: 'run_id' }, { table: 'plan_messages', column: 'based_on_version_n' }, { table: 'plan_messages', column: 'text_shown' }],
  },
  { id: 'DM-19', status: 'Adopted', summary: 'table idempotency_keys', evidence: [{ table: 'idempotency_keys' }, { table: 'idempotency_keys', column: 'expires_at' }] },
  { id: 'DM-20', status: 'Adopted', summary: 'table plan_runs', evidence: [{ table: 'plan_runs' }] },
  { id: 'DM-21', status: 'Adopted', summary: 'itinerary_versions.diff holds PlanDiff.v1 (no new column)', evidence: [{ table: 'itinerary_versions', column: 'diff' }, { table: 'itinerary_versions', commentContains: 'PlanDiff.v1 (DM-21' }] },
  {
    id: 'DM-22',
    status: 'Adopted',
    summary: 'journeys.plan_session_id, plan_version_n, option_id',
    evidence: [{ table: 'journeys', column: 'plan_session_id' }, { table: 'journeys', column: 'plan_version_n' }, { table: 'journeys', column: 'option_id' }],
  },
  { id: 'DM-23', status: 'Adopted', summary: 'retention rows: idempotency keys 24 h (table comment); run buffers and rate-limit counters are Redis (README)', evidence: [{ table: 'idempotency_keys', commentContains: '24 hours (DM-23)' }] },
];
