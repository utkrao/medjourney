-- 0007 journeys and operations (Data Model v1 §5; §8 step 6). WP-11, T-024. Written,
-- not run (WP-14).
--
-- Encrypted columns (Data Model §1 "(enc)" markers in §5) are bytea: application-level
-- ciphertext, never plaintext. Keys live outside the database (vault; WP-20).
-- Row-level security on journey-scoped tables (Data Model §1) is deferred to WP-20: its
-- policies depend on the auth provider and the database roles.
-- Data Model §8 checks here: care_tasks.plan_line_ref not null (AC-G4); a TICKETED or
-- CONFIRMED flight booking needs a payment record, PNR and ticket numbers (AC-K1); no
-- invoice line refers to a hospital item (AC-L2; D3).

create table journeys (
  id text primary key,
  owner_user_id text not null references users (id),
  patient_traveller_id text,
  procedure_code text references treatments (code),
  hub_code text references hubs (code),
  state journey_state not null default 'NEW',
  package_tier package_tier,
  price_variant text,
  assigned_coordinator_id text references users (id),
  itinerary_id text references itineraries (id),
  plan_session_id text references plan_sessions (id),
  plan_version_n integer,
  option_id text,
  created_at timestamptz not null default now(),
  constraint journeys_id_format check (id ~ '^jrn_[A-Za-z0-9_]+$'),
  constraint journeys_price_variant check (price_variant is null or price_variant ~ '^([A-C]|-)$'),
  constraint journeys_option_id_format check (option_id is null or option_id ~ '^opt_[A-Z]$'),
  -- DM-22: the plan version and option the patient requested (P12).
  constraint journeys_plan_version_fk foreign key (itinerary_id, plan_version_n)
    references itinerary_versions (itinerary_id, n),
  constraint journeys_requested_option_complete check (
    (plan_version_n is null and option_id is null) or (plan_version_n is not null and option_id is not null))
);
-- Data Model §8: journeys (state, assigned_coordinator_id).
create index journeys_state_coordinator_idx on journeys (state, assigned_coordinator_id);
comment on table journeys is 'PD. Managed journeys (Data Model v1 section 5). plan_session_id, plan_version_n and option_id are DM-22 (P12). A plan with a journey cannot be erased (P13: the plan_session_id foreign key blocks it).';

create table travellers (
  id text primary key,
  journey_id text not null references journeys (id),
  role text not null,
  first_name text not null,
  last_name text,
  age_band text,
  relationship text,
  mobility jsonb not null default '{}',
  passport bytea,
  constraint travellers_role check (role in ('PATIENT', 'ATTENDANT')),
  constraint travellers_mobility_object check (jsonb_typeof(mobility) = 'object')
);
create index travellers_journey_idx on travellers (journey_id);
comment on table travellers is 'PD/SP. Travellers of a journey (Data Model v1 section 5). passport is SP ciphertext, set at booking only, kept 90 days after the return flight (section 7).';
comment on column travellers.passport is 'Encrypted at the application level (ciphertext of the passport JSON). Never plaintext.';

-- journeys and travellers refer to each other; the patient link is added once both exist.
alter table journeys
  add constraint journeys_patient_traveller_fk foreign key (patient_traveller_id) references travellers (id);

alter table itineraries
  add constraint itineraries_journey_fk foreign key (journey_id) references journeys (id);

create table treatment_inquiries (
  id text primary key,
  journey_id text not null references journeys (id),
  summary_text bytea,
  urgent_flag boolean not null default false,
  consent_ids text[] not null default '{}'
);
comment on table treatment_inquiries is 'SH. Treatment inquiries (Data Model v1 section 5). Contents per Outreach Pack section 8.1 (C-07).';
comment on column treatment_inquiries.summary_text is 'Encrypted at the application level. Never plaintext.';

create table documents (
  id text primary key,
  journey_id text references journeys (id),
  kind text not null,
  storage_key text not null,
  scan_status text not null default 'PENDING',
  consent_scope jsonb not null default '{}',
  retention_until date,
  created_at timestamptz not null default now(),
  constraint documents_consent_scope_object check (jsonb_typeof(consent_scope) = 'object')
);
create index documents_journey_idx on documents (journey_id);
comment on table documents is 'SH. Stored documents (Data Model v1 section 5): medical documents per journey, and hospital written statements (journey_id null) behind protocols and package ranges. storage_key points at a private bucket; signed URLs at most 15 minutes.';

-- Written sources for hospital statements (0004), now that documents exists.
alter table procedure_protocols
  add constraint procedure_protocols_source_doc_fk foreign key (source_doc_id) references documents (id);
alter table hospital_packages
  add constraint hospital_packages_source_doc_fk foreign key (source_doc_id) references documents (id);

create table provider_requests (
  id text primary key,
  journey_id text not null references journeys (id),
  provider_id text not null,
  type text not null,
  status text not null,
  respond_by timestamptz,
  reply_token_hash text,
  sent_at timestamptz
);
create index provider_requests_journey_idx on provider_requests (journey_id);
comment on table provider_requests is 'SH. Requests to hospitals and partners with secure reply links (Data Model v1 section 5; Module J). provider_id is a hospital or partner ID (no foreign key: two target tables). Only the reply token hash is stored.';

create table quotes (
  id text primary key,
  request_id text not null references provider_requests (id),
  currency char(3) not null,
  lines jsonb not null default '[]',
  inclusions text[] not null default '{}',
  exclusions text[] not null default '{}',
  valid_until date,
  attachment_id text references documents (id),
  constraint quotes_currency_format check (currency ~ '^[A-Z]{3}$'),
  constraint quotes_lines_array check (jsonb_typeof(lines) = 'array')
);
comment on table quotes is 'SH. Provider quotes, with the written quote attached (Data Model v1 section 5). Amounts in lines are integer minor units.';

create table hospital_threads (
  id text primary key,
  journey_id text not null references journeys (id),
  hospital_id text not null references hospitals (id)
);
create index hospital_threads_journey_idx on hospital_threads (journey_id);
comment on table hospital_threads is 'SH. One message thread per journey and hospital (Data Model v1 section 5).';

create table hospital_messages (
  id text primary key,
  thread_id text not null references hospital_threads (id),
  direction text not null,
  body_original bytea,
  translation bytea,
  translator_id text,
  attachments text[] not null default '{}',
  logged_by text references users (id),
  logged_at timestamptz not null default now(),
  constraint hospital_messages_direction check (direction in ('INBOUND', 'OUTBOUND'))
);
create index hospital_messages_thread_idx on hospital_messages (thread_id, logged_at);
comment on table hospital_messages is 'SH, append-only. Clinical messages with hospitals, passed on verbatim (G-3, G-8; Data Model v1 section 5). A correction is a new message, never an edit (trigger hospital_messages_append_only). Kept 12 months after journey close (section 7).';
comment on column hospital_messages.body_original is 'Encrypted at the application level. Never plaintext.';
comment on column hospital_messages.translation is 'Encrypted at the application level. Never plaintext.';

create trigger hospital_messages_append_only
  before update or delete on hospital_messages
  for each row execute function mj_append_only();
create trigger hospital_messages_no_truncate
  before truncate on hospital_messages
  for each statement execute function mj_append_only();

create table full_journey_quotes (
  id text primary key,
  journey_id text not null references journeys (id),
  version integer not null,
  currency char(3) not null,
  lines jsonb not null default '[]',
  totals jsonb not null default '{}',
  valid_until date,
  price_variant text,
  accepted_at timestamptz,
  accepted_by text references users (id),
  constraint full_journey_quotes_journey_version_uq unique (journey_id, version),
  constraint full_journey_quotes_version_positive check (version >= 1),
  constraint full_journey_quotes_currency_format check (currency ~ '^[A-Z]{3}$'),
  constraint full_journey_quotes_lines_array check (jsonb_typeof(lines) = 'array'),
  constraint full_journey_quotes_totals_object check (jsonb_typeof(totals) = 'object'),
  constraint full_journey_quotes_price_variant check (price_variant is null or price_variant ~ '^([A-C]|-)$'),
  constraint full_journey_quotes_accepted_together check ((accepted_at is null) = (accepted_by is null))
);
comment on table full_journey_quotes is 'SP. The full-journey quote the patient accepts (Data Model v1 section 5). Fee lines separate from pass-through lines; hospital bills never included (D3).';

create table invoices (
  id text primary key,
  quote_id text not null references full_journey_quotes (id),
  number text not null,
  currency char(3) not null,
  issued_at timestamptz,
  constraint invoices_number_uq unique (number),
  constraint invoices_currency_format check (currency ~ '^[A-Z]{3}$')
);
comment on table invoices is 'SP. MedJourney invoices (Data Model v1 section 5). Kept as tax law requires (section 7).';

create table invoice_lines (
  id text primary key,
  invoice_id text not null references invoices (id),
  kind text not null,
  supplier_ref text,
  supplier_type partner_type,
  amount_minor bigint not null,
  margin_minor bigint,
  item_version_id text,
  item_id text,
  item_type item_type,
  item_pay_to pay_to,
  constraint invoice_lines_kind check (kind in ('FEE', 'PASS_THROUGH', 'REFUND')),
  constraint invoice_lines_amount_non_negative check (amount_minor >= 0),
  -- C-12: no margin figure until the founder sets a margin policy. A later migration
  -- drops this constraint when the policy exists.
  constraint invoice_lines_margin_null_c12 check (margin_minor is null),
  -- AC-L2 (Data Model §8): a hospital line can't be added to a MedJourney invoice (D3).
  -- The item's type and payee are copied here and tied to the item by the composite
  -- foreign key below (MATCH FULL: all four set or none), so the CHECKs see the item's
  -- real type and pay_to (B-10, T-030): only an item the patient pays to MedJourney can be
  -- invoiced, so a non-hospital item marked HOSPITAL_DIRECT (or OFFICIAL_PORTAL,
  -- USER_ARRANGED) is refused too. The supplier is typed the same way: a partner_orgs row
  -- and its type, never a HOSPITAL partner. [VERIFY in WP-14]
  constraint invoice_lines_item_fk foreign key (item_version_id, item_id, item_type, item_pay_to)
    references itinerary_items (version_id, id, type, pay_to) match full,
  constraint invoice_lines_item_complete check (
    (item_version_id is null and item_id is null and item_type is null and item_pay_to is null)
    or (item_version_id is not null and item_id is not null and item_type is not null and item_pay_to is not null)),
  constraint invoice_lines_no_hospital_item check (
    item_type is null or item_type not in ('HOSPITAL_CONSULT', 'HOSPITAL_TREATMENT', 'FOLLOWUP_VISIT', 'TELECONSULT')),
  constraint invoice_lines_item_paid_to_medjourney check (item_pay_to is null or item_pay_to = 'MEDJOURNEY'),
  constraint invoice_lines_supplier_fk foreign key (supplier_ref, supplier_type)
    references partner_orgs (id, type) match full,
  constraint invoice_lines_supplier_not_hospital check (supplier_type is null or supplier_type <> 'HOSPITAL'),
  constraint invoice_lines_no_hospital_supplier check (supplier_ref is null or supplier_ref !~* '^hosp_'),
  -- D-1 (T-027): a pass-through line must say whose money it is, through its supplier or
  -- its item, so the two checks above can refuse a hospital either way. An unclassified
  -- PASS_THROUGH line (no supplier, no item) is refused. [VERIFY in WP-14]
  constraint invoice_lines_pass_through_classified check (kind <> 'PASS_THROUGH' or supplier_ref is not null or item_id is not null)
);
create index invoice_lines_invoice_idx on invoice_lines (invoice_id);
comment on table invoice_lines is 'SP. Invoice lines (Data Model v1 section 5): FEE, PASS_THROUGH or REFUND. Amounts in the invoice currency. margin_minor null (C-12). No hospital item or supplier (AC-L2, D3): supplier_ref is a partner_orgs ID typed by supplier_type, item_type and item_pay_to are copied from the item (B-10).';

create table payment_records (
  id text primary key,
  journey_id text not null references journeys (id),
  purpose text not null,
  gateway_ref text,
  amount_minor bigint not null,
  currency char(3) not null,
  status text not null,
  webhook_at timestamptz,
  constraint payment_records_amount_non_negative check (amount_minor >= 0),
  constraint payment_records_currency_format check (currency ~ '^[A-Z]{3}$'),
  -- B-10: target of flight_bookings (payment_id, journey_id): a ticket's payment is this journey's.
  constraint payment_records_id_journey_uq unique (id, journey_id)
);
create index payment_records_journey_idx on payment_records (journey_id);
comment on table payment_records is 'SP. Payments collected by MedJourney through the PA-CB gateway (Data Model v1 section 5). Never hospital bills (D3).';

create table refunds (
  id text primary key,
  journey_id text not null references journeys (id),
  payment_id text not null references payment_records (id),
  purpose text not null,
  gateway_ref text,
  amount_minor bigint not null,
  currency char(3) not null,
  status text not null,
  webhook_at timestamptz,
  constraint refunds_amount_non_negative check (amount_minor >= 0),
  constraint refunds_currency_format check (currency ~ '^[A-Z]{3}$')
);
comment on table refunds is 'SP. Refunds against a payment (Data Model v1 section 5).';

create table screening_results (
  id text primary key,
  payer_ref text not null,
  provider text not null,
  result text not null,
  checked_at timestamptz not null
);
comment on table screening_results is 'SP. Payer screening results (Data Model v1 section 5).';

create table flight_bookings (
  id text primary key,
  journey_id text not null references journeys (id),
  pnr text,
  segments jsonb not null default '[]',
  ticket_numbers bytea,
  fare_rules_doc_id text references documents (id),
  assistance text[] not null default '{}',
  agent_partner_id text references partner_orgs (id),
  payment_id text,
  status text not null,
  constraint flight_bookings_segments_array check (jsonb_typeof(segments) = 'array'),
  -- B-10 (T-030): a closed status list, so 'Confirmed' or 'ticketed' can't slip past AC-K1.
  -- item_status values (Data Model §2) plus TICKETED (§8). [VERIFY in WP-25: the travel desk's states]
  constraint flight_bookings_status check (status in ('REQUESTED', 'QUOTED', 'RESERVED', 'TICKETED', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'EXPIRED')),
  -- B-10: the payment must be this journey's (composite foreign key; payment_records_id_journey_uq).
  -- Whether that payment was captured when the ticket was issued is the ticketing service's
  -- check (WP-24/WP-25, audited): SQL can't read another row's current status without a trigger.
  constraint flight_bookings_payment_fk foreign key (payment_id, journey_id) references payment_records (id, journey_id),
  -- AC-K1 (Data Model §8): TICKETED requires payment_id; PRD-2 AC-K1 also needs a PNR and
  -- ticket numbers before a ticket is CONFIRMED. Collect before ticketing. A blank PNR is no
  -- PNR (B-10; T-027 D-4's first point). [VERIFY in WP-14]
  constraint flight_bookings_ticketed_needs_payment check (
    status not in ('TICKETED', 'CONFIRMED') or (payment_id is not null and pnr is not null and btrim(pnr) <> '' and ticket_numbers is not null))
);
create index flight_bookings_journey_idx on flight_bookings (journey_id);
comment on table flight_bookings is 'SP. Flights booked through the IATA-accredited partner agent (D4; Data Model v1 section 5). Needs payment and C9.';
comment on column flight_bookings.ticket_numbers is 'Encrypted at the application level. Never plaintext.';

create table booking_records (
  id text primary key,
  item_version_id text not null,
  item_id text not null,
  external_ref text,
  evidence_doc_id text references documents (id),
  -- B-10: the item status enum (Data Model §2), not free text, so 'Confirmed' can't skip the evidence check.
  state item_status not null,
  constraint booking_records_item_fk foreign key (item_version_id, item_id) references itinerary_items (version_id, id),
  -- Evidence required for CONFIRMED (Data Model §4 transitions).
  constraint booking_records_confirmed_needs_evidence check (state <> 'CONFIRMED' or evidence_doc_id is not null)
);
comment on table booking_records is 'B. Booking evidence per item (Data Model v1 section 5). CONFIRMED only with an evidence document.';

create table care_plans (
  id text primary key,
  journey_id text not null references journeys (id),
  hospital_id text not null references hospitals (id),
  source_doc_id text not null references documents (id),
  lines jsonb not null default '[]',
  constraint care_plans_lines_array check (jsonb_typeof(lines) = 'array')
);
comment on table care_plans is 'SH. The hospital''s written care plan, lines verbatim (Data Model v1 section 5; D6; G-3).';

create table care_tasks (
  id text primary key,
  care_plan_id text not null references care_plans (id),
  plan_line_ref text not null,
  provider_id text references partner_orgs (id),
  scheduled_at timestamptz,
  status text not null,
  feedback text,
  -- AC-G4 (Data Model §8): no care task without a linked line of an uploaded hospital plan.
  constraint care_tasks_plan_line_ref_present check (length(btrim(plan_line_ref)) > 0)
);
create index care_tasks_care_plan_idx on care_tasks (care_plan_id);
comment on table care_tasks is 'SH. Care tasks, each linked to a line of the hospital''s care plan (Data Model v1 section 5; AC-G4).';

create table followups (
  id text primary key,
  journey_id text not null references journeys (id),
  hospital_id text not null references hospitals (id),
  type text not null,
  scheduled_at timestamptz,
  status text not null
);
comment on table followups is 'SH. Follow-up teleconsults and visits scheduled with the hospital (Data Model v1 section 5; D6).';

create table concern_reports (
  id text primary key,
  journey_id text not null references journeys (id),
  text bytea,
  urgent_flag boolean not null default false,
  forwarded_at timestamptz,
  hospital_ack_at timestamptz
);
comment on table concern_reports is 'SH. Patient concerns forwarded to the hospital (Data Model v1 section 5; D6 escalation).';
comment on column concern_reports.text is 'Encrypted at the application level. Never plaintext.';

create table incidents (
  id text primary key,
  journey_id text references journeys (id),
  severity severity not null,
  timeline jsonb not null default '[]',
  owner_id text references users (id),
  closed_at timestamptz,
  constraint incidents_timeline_array check (jsonb_typeof(timeline) = 'array')
);
comment on table incidents is 'SH. Incidents with severity (Data Model v1 section 5; FI-5). Breach runbook clocks: CERT-In 6 hours, DPDP 72 hours.';

create table notifications (
  id text primary key,
  user_id text not null references users (id),
  channel text not null,
  template text not null,
  language text not null,
  status text not null,
  constraint notifications_language check (language in ('en', 'bn'))
);
create index notifications_user_idx on notifications (user_id);
comment on table notifications is 'PD. Notifications sent to users (Data Model v1 section 5). Template IDs only, no message bodies.';
