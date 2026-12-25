-- 0006 plan sessions and itineraries: down. Reverse creation order; triggers, indexes
-- and constraints go with their tables.

drop table itinerary_items;
drop table itinerary_options;
drop table itinerary_versions;
drop table itineraries;
drop table plan_messages;
drop table idempotency_keys;
drop table plan_runs;
drop table plan_sessions;
