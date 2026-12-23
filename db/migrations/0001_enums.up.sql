-- 0001 enums (Data Model v1 §2; §8 migration order step 1). WP-11, T-024.
-- Written, not run: execution waits for WP-14 (ADR-012). See db/README.md.
--
-- Only the §2 enums are Postgres enum types. Other closed lists (statuses,
-- label codes, slots, item keys, roles) are text columns with named CHECK
-- constraints, which a later migration can change inside a transaction.
-- DM-6: visa_route includes UNKNOWN (never guess a route; countries.csv uses it).

create type item_status as enum (
  'ESTIMATED', 'REQUESTED', 'QUOTED', 'RESERVED', 'CONFIRMED', 'COMPLETED',
  'USER_BOOKED_EXTERNALLY', 'CANCELLED', 'UNAVAILABLE', 'EXPIRED', 'NO_RESPONSE'
);

create type item_flag as enum (
  'CONFLICT', 'NEEDS_COORDINATOR', 'UNSCHEDULED', 'UNSELECTED', 'VISA_REJECTED',
  'TO_BE_CONFIRMED_BY_HOSPITAL', 'STALE_DATA'
);

create type confidence as enum (
  'PROVIDER_QUOTED', 'PROVIDER_INDICATIVE', 'PARTNER_RATE_CARD', 'RANGE_FROM_HISTORY',
  'PLATFORM_ESTIMATE', 'UNKNOWN'
);

create type item_type as enum (
  'HOSPITAL_CONSULT', 'HOSPITAL_TREATMENT', 'FOLLOWUP_VISIT', 'TELECONSULT', 'FLIGHT',
  'GROUND_TRAVEL', 'ACCOMMODATION', 'TRANSFER', 'INTERPRETER', 'CARE_SERVICE', 'EQUIPMENT',
  'VISA', 'PACKAGE_FEE', 'CONTINGENCY'
);

create type date_confidence as enum ('EXACT', 'WINDOW', 'TBD');

create type pay_to as enum ('MEDJOURNEY', 'HOSPITAL_DIRECT', 'OFFICIAL_PORTAL', 'USER_ARRANGED');

create type journey_state as enum (
  'NEW', 'PLANNING', 'HOSPITAL_REQUESTED', 'QUOTED', 'FULL_QUOTE_SENT', 'PAID', 'BOOKING',
  'PRE_DEPARTURE', 'IN_INDIA', 'RECOVERY', 'RETURNED', 'FOLLOW_UP', 'CLOSED', 'CLOSED_LOST'
);

create type visa_route as enum (
  'E_MEDICAL', 'PAPER_MEDICAL', 'IN_PERSON_MEDICAL', 'NONE_REQUIRED', 'NOT_SUPPORTED', 'UNKNOWN'
);

create type package_tier as enum ('FREE', 'ESSENTIAL', 'COMPLETE');

create type market_wave as enum ('W1', 'W2', 'W3', 'W4', 'HOLD');

create type consent_type as enum ('C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9', 'C10');

create type partner_type as enum ('HOSPITAL', 'STAY', 'CAB', 'INTERPRETER', 'CARE', 'TRAVEL_AGENT');

create type review_state as enum ('NOT_REQUIRED', 'PENDING_COORDINATOR', 'REVIEWED', 'REJECTED');

create type plan_origin as enum ('AI_PLANNER', 'STEP_BY_STEP', 'COORDINATOR');

-- Incident severity (Data Model §2 `severity`). Not the contracts' INFO/WARN/BLOCK
-- warning severity, which lives inside itinerary_versions.plan_meta.
create type severity as enum ('SEV1', 'SEV2', 'SEV3', 'SEV4');
