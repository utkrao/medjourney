# Planner Data-Capture Checklist (one page, for every hospital meeting)

Partnerships track · T-008 · 23 Dec 2026 · For the founder. Take this to every desk meeting. Every answer must come **in writing**, from a named person, and goes into one of three templates in `Sprint-0/planner-data-templates/`: **H** = `hospitals.csv`, **P** = `procedure_protocols.csv`, **K** = `hospital_packages.csv` (new). Rows stay `CANDIDATE` or unverified until the PRD-3 §17.3 checklist is complete. Never estimate a price or a stay yourself (G-6; templates README rules 3–4). **GAP** = no template column today; keep the document and note it in `H.source_notes` until engineering adds a column (proposed in the T-008 report).

## A. The 13 estimate points (Outreach Pack §8.2)

| # | Point | Template column(s) | Gap |
|---|---|---|---|
| 1 | Procedure(s) and option(s) priced | K `procedure_code` (e.g. `ORTHO_TKR_UNI`, `ORTHO_TKR_BIL`, `ORTHO_THR`), K `option_code` (e.g. `SAME_SITTING`, `STAGED`, implant option) | — |
| 2 | Package price, currency and inclusions (surgeon, anaesthesia, theatre, implant options and price difference, room category and nights, medicines, consumables, in-hospital physio, pre-op tests) | K `low`, `high`, `currency`, `inclusions` (`\|`-separated). **One K row per implant option**, so the price difference shows as two rows | **GAP (partial):** room category and implant brand are free text only |
| 3 | Exclusions and extra-charge rates (extra nights, ICU, blood, complications, extra tests) | K `exclusions` | **GAP:** no numeric columns for extra rates, so the planner can't price them. Keep them in the source document |
| 4 | Expected hospital stay; how long to stay in the city before flying home | P `inpatient_nights_low/high`, P `stay_before_travel_days_low/high` | — |
| 5 | Pre-admission tests; whether recent home reports are accepted | P `preop_days_low/high` (days only) | **GAP:** test list and "home reports accepted" |
| 6 | Proposed surgeon and registration number (optional) | — | **GAP** (also §17.3 item 4) |
| 7 | Earliest admission dates | — | **GAP by design:** this belongs to each quote, not the template. Record it in the tracker or the quote |
| 8 | Deposit, payment methods, refund policy | — | **GAP** |
| 9 | Estimate validity | K `valid_until` (P `valid_until` for the protocol) | — |
| 10 | MHA portal confirmation; invitation-letter turnaround | H `mha_portal_registered_at` | **GAP:** letter turnaround |
| 11 | Attendant facilities (stay in room, meals) | H `services` (e.g. `ATTENDANT_STAY`, Data Model §3) | **GAP (partial):** meals and room details |
| 12 | Follow-up after return home (teleconsults and cost) | P `followup_schedule` | **GAP:** teleconsult cost. Option: a K row with `option_code` `FOLLOWUP_TELECONSULT` (needs an engineering decision) |
| 13 | Name and role of the sender | K `supplied_by_name`, `supplied_by_role`, `source_document` (P has the same three) | — |

## B. Verification checklist items 1–10 (PRD-3 §17.3)

| Item | Requirement | Template column(s) | Gap |
|---|---|---|---|
| 1 | Legal entity and clinical-establishment registration [COUNSEL] | H `legal_name`, `address` | **GAP:** licence or registration number, issuing authority, expiry |
| 1a | MHA Medical & Ayush Visa Portal registration, confirmed in writing | H `mha_portal_registered_at` | **GAP (partial):** no column for the confirming document. Cite it in `source_notes` |
| 2 | Accreditation checked at source; screenshot, date and URL stored | H `accreditations` (one text cell; Data Model §3 wants `{body, status, source_url, checked_at}`) | **GAP (partial):** no separate URL, date or screenshot columns. Write `JCI\|ACCREDITED\|<url>\|<YYYY-MM-DD>` in the cell and keep the screenshot |
| 3 | Department and procedure availability confirmed by the desk in writing | Shown indirectly by P and K rows with `source_document` | **GAP:** no "procedures offered" column in H |
| 4 | Named doctors' council registration looked up, with date (optional listing) | — | **GAP** |
| 5 | Price transparency: written package with inclusions and exclusions | K (all columns) | — |
| 6 | Complaint and complication-handling policy documented | — | **GAP.** The one-page brief's escalation contact (ask 4) also has no column |
| 7 | Reference checks (≥2 international patients or facilitators) | — | **GAP** |
| 8 | Re-verification every 6 months | H `verified_at`, `next_review_at`; P and K `verified_at`, `valid_until` | — |
| 9 | Procedure protocols in writing, with supplier name, role and date | P (all columns) | — |
| 10 | Non-hospital partners: care-provider licences, travel agent IATA | Not in these three templates: `partners.csv` `licence_ref`, `verification_status`, `verified_at` | N/A at hospital meetings (T-016) |

Also capture the **named desk contact** in H `intl_desk_name`, `intl_desk_email`, `intl_desk_whatsapp`. These are private business data, never published (templates README rule 6).

**Gaps in total:** 16 of the 24 rows (13 estimate points plus §17.3 items 1, 1a and 2–10) have no column or only a partial one. That's 9 in §8.2 (2, 3, 5, 6, 7, 8, 10, 11, 12) and 7 in §17.3 (1, 1a, 2, 3, 4, 6, 7), counting partial gaps. Until columns exist, the documents themselves are the record. Keep every email and PDF, and name it in `source_document` or `source_notes`.
