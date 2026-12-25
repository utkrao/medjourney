# Planner Data Templates

These spreadsheets hold the **verified data the AI Trip Planner retrieves from** (Data Model v1 §3). The partnerships track fills them now, in Excel or Google Sheets, and engineers import them into the database later. A clean sheet at hand-over saves engineering time.

| File | Who fills it | Status |
|---|---|---|
| `hubs.csv` | Done | Kolkata and Mumbai active; Delhi NCR and Chennai planned |
| `countries.csv` | Founder, with counsel | **Seeded** from the Nov 2026 research. Every row is `VERIFY`, and many visa routes are `UNKNOWN` |
| `visa_rules.csv` | Founder | **Seeded** for 8 nationalities with sources. Confirm on the official portal before launch |
| `hospitals.csv` | Founder (or a partnerships advisor, if engaged later) | Kolkata (11) and Mumbai (12) **candidates**, all `CANDIDATE` (unverified) |
| `procedure_protocols.csv` | Hospital desks (in writing) | One `EXAMPLE_DELETE_ME` row shows the format |
| `hospital_packages.csv` | Hospital desks (in writing) | One `EXAMPLE_DELETE_ME` row shows the format. Package price ranges per procedure and option, as the hospital writes them (Engine Spec §7); never estimated (G-6). Every row is a hospital-supplied range, which the planner labels `PROVIDER_INDICATIVE`. A written quote for one patient doesn't go here. Capture guide: `Phase-0/08-Planner-Data-Capture-Checklist.md` |
| `partners.csv` | Partnerships | Stays, cab operators, interpreters, care providers, travel agent |
| `rate_cards.csv` | Partnerships | One row per partner service and price range |
| `package_prices.csv` | Founder | **Seeded** with the price-test arms [E] |

## Rules

1. **No source, no row.** Every verified value needs a source (`source_ref`, or `source_document` in the hospital files: a document, URL or email) and `verified_at`. The planner ignores rows without them.
2. **Hospitals stay `CANDIDATE`** until the verification checklist (PRD Part 3 §17.3) is complete. Only `VERIFIED` hospitals are shown or used by the planner.
3. **Procedure protocols come from the hospital in writing.** Use stay ranges, never your own estimates. Record who supplied them (name and role) and keep the email or PDF.
4. **Prices are ranges** (`low`, `high`) with currency and a `valid_until` date. No single "about" figures.
5. **Accreditation is checked on the accreditor's own website.** Save the URL and the date checked.
6. **Contacts are private.** Desk emails and phone numbers are never published. Share these files only with the team.
7. Lists inside a cell use `|` (e.g. `bn|en`). Dates use `YYYY-MM-DD`.

## Service codes for `rate_cards.service`

`ROOM_SINGLE_NIGHT`, `ROOM_DOUBLE_NIGHT`, `ROOM_ACCESSIBLE_NIGHT`, `AIRPORT_TRANSFER`, `DAILY_CAB`, `WHEELCHAIR_CAB_TRIP`, `INTERPRETER_HOUR`, `PHYSIO_HOME_SESSION`, `NURSING_VISIT`, `WALKER_RENTAL_WEEK`, `WHEELCHAIR_RENTAL_WEEK`, `FLIGHT_BOOKING_FEE`.
