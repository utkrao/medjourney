-- 0007 journeys and operations: down. Reverse creation order. The foreign keys this
-- file added to tables of earlier files are dropped before the tables they point at.

drop table notifications;
drop table incidents;
drop table concern_reports;
drop table followups;
drop table care_tasks;
drop table care_plans;
drop table booking_records;
drop table flight_bookings;
drop table screening_results;
drop table refunds;
drop table payment_records;
drop table invoice_lines;
drop table invoices;
drop table full_journey_quotes;
drop table hospital_messages;
drop table hospital_threads;
drop table quotes;
drop table provider_requests;
alter table hospital_packages drop constraint hospital_packages_source_doc_fk;
alter table procedure_protocols drop constraint procedure_protocols_source_doc_fk;
drop table documents;
drop table treatment_inquiries;
alter table itineraries drop constraint itineraries_journey_fk;
alter table journeys drop constraint journeys_patient_traveller_fk;
drop table travellers;
drop table journeys;
