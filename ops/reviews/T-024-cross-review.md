# Cross-review of WP-11 (SQL migrations and synthetic seed, written, not run)

**Reviewer:** mj-ai-engineer (T-027; per 05 build plan, WP-11 review gate) · **For:** mj-ceo, WP-14 builder, QA · **Date:** 24 Dec 2026
**Under review:** `db/` and `scripts/seed/` at `main` a12c817 (T-024 head ddb8a24, merged as e223123), read in `app/.worktrees/T-027`. Read-only: I changed no WP-11 file. Baseline: `db/` 35/35 and `scripts/seed/` tests pass inside the green `check.sh`. `node scripts/seed/seed.ts --check` reports up to date.

## Verdict: ACCEPT WITH FIXES

The migrations match Data Model v1 and the DM register:
- **§8 order and minimum indexes.** The 8 steps follow §8 order; 0002, the guard functions, is placed before the first append-only table, with the reason given. All five §8 minimum indexes are present, the option/item index led by `version_id` (decision 5).
- **§8 checks.** All three are there: AC-G4 (not null and not blank), AC-K1 (TICKETED or CONFIRMED needs a payment, PNR and ticket numbers, as PRD-2 AC-K1 words it), AC-L2 (a composite foreign key on the item's real type).
- **Append-only.** All six tables have a row trigger and a TRUNCATE trigger. DELETE works only after the per-transaction opt-in, and the DM-17 erasure is the one UPDATE allowed on `ai_traces`.
- **C-12.** Both places a margin can live (`itinerary_items.cost.margin_minor`, `invoice_lines.margin_minor`) must be null.
- **Enums.** The SQL enums equal Common.v1's, value for value, for all 12 shared names (checked by script).
- **Seed converter.** It refuses rows marked verified without a source or a `verified_at`, converts major to minor units exactly (never rounds), and never lets a real hospital name through.

- **Two Minor findings** (D-1, D-2), both cheap to fix before WP-14 runs the SQL.
- **Three Info items.**
- I agree with T-024's decisions 1–12. Open question 1 (freeze stored options and items) should be accepted.

| # | Severity | Where | Finding | Owner |
|---|---|---|---|---|
| D-1 | Minor | `db/migrations/0007_journeys_operations.up.sql:206–211` | AC-L2 can be bypassed: an invoice line with **no item link and no `supplier_ref`** passes every check, so a hospital pass-through line typed by hand is not refused | mj-tech-lead (WP-11/14) |
| D-2 | Minor | `scripts/seed/convert.ts:654–667` | "No source, no row" accepts **any non-empty text** as the source. A VERIFIED hospital whose `source_notes` is `Priority A` converts and gets `source_ref doc_SYN_…`. Templates README rule 1 asks for a document, URL or email | mj-tech-lead |
| D-3 | Info | `scripts/seed/convert.ts:309` | The seed's placeholder IDs (`hosp_ccu_T01`…, 18 in CCU and BOM) are the same IDs the contracts and eval fixtures use for *different* synthetic hospitals (`CandidateSet.E01`, `cs_ccu_tkr_bd_base`). Loading both into one database would merge two records | mj-tech-lead (WP-14) |
| D-4 | Info | `0007…up.sql:269–270`; `:29` | `pnr = ''` satisfies AC-K1's not-null test. `journeys.option_id` is format-checked only, not tied to an option of the referenced version | WP-14/WP-22 |
| D-5 | Info | `0002_append_only_guard.up.sql` | The purge order needed for the anonymous 30-day purge and P13 erasure is enforced by foreign keys and triggers but written only in the README. Worth one WP-14 test (see probe W5) | WP-14 |

## Findings

### D-1 (Minor) AC-L2 has a gap: an unclassified line
- **Evidence:** `invoice_lines_item_complete` allows all three item columns to be null. `invoice_lines_no_hospital_item` then has nothing to check, and `invoice_lines_no_hospital_supplier` passes a null `supplier_ref`. A row `(kind 'PASS_THROUGH', supplier_ref null, item_* null)` breaks no constraint, whatever the amount stands for.
- **Why it matters:** AC-L2 ("a hospital line can't be added to a MedJourney invoice") and D3 are founder decisions. As written, the check stops only a line that tells the database it is a hospital line.
- **Fix:** make every pass-through line classifiable: `check (kind <> 'PASS_THROUGH' or supplier_ref is not null or item_id is not null)`. The two existing checks then refuse a hospital either way. Add the case to the WP-14 constraint tests.

### D-2 (Minor) The source test checks presence, not substance
- **Evidence (W1):** row `hosp_ccu_903,…,VERIFIED,2027-01-01,,Priority A` → ACCEPTED, as `hosp_ccu_T01` VERIFIED with `source_ref doc_SYN_hosp_ccu_T01`. The same row without a source, or without `verified_at`, is refused (correct).
- **Why it matters:** the seed is synthetic today (all 23 hospitals are CANDIDATE), but the converter is also the import path WP-19 builds on. A VERIFIED row resting on a priority note would reach the planner as verified (G-6, handbook §3.2). The placeholder `doc_SYN_<id>` also hides what the source text was.
- **Fix:** accept a source only if it is a URL, an email address, a file name with an extension, or a `doc_…` record ID, and refuse anything else with the rule-1 message. Test with `Priority A`, `quote.pdf`, an `https://` URL and an address at `example.invalid`.

### D-3 (Info) Placeholder ID collision with the eval fixtures
The seed numbers template hospitals `T01…T12` per hub. The contracts and the eval set use the same pattern for their own invented hospitals, which have different data. Nothing loads both today. If WP-14 or the WP-16 tests load the seed and an eval fixture into one database, one ID names two hospitals. Recommendation: give seed placeholders their own scope (for example `hosp_ccu_S01`), or record in `db/README.md` §6 that the two sets are never loaded together.

### D-4 (Info) Two loose checks
- `flight_bookings_ticketed_needs_payment` tests `pnr is not null`, so `''` passes. Use `length(btrim(pnr)) > 0`, as AC-G4 does.
- `journeys.option_id` can name an option the referenced version doesn't have. A composite foreign key needs the version ID; resolve it in WP-22 with the service-layer check, or add `plan_version_id`.

### D-5 (Info) Purge order
Deleting an anonymous `plan_sessions` row cascades into `itineraries` → `itinerary_versions` and into `plan_messages` (both append-only, so this needs `mj.retention_delete`). It is blocked by `ai_traces.plan_session_id` and `ai_traces.run_id` (no ON DELETE) until the DM-17 erasure has nulled them. That ordering is correct and intended (T-024 decision 2), but only the README states it. WP-14 should test the full purge: erase traces, set the flag, delete the session. Also test that the same delete without the flag fails.

## T-024's decisions 1–12

| # | Decision | My reading |
|---|---|---|
| 1 | DM-16…DM-23 all adopted; DM-20 partial unique index | Agree. `plan_runs_one_running_uq … where state = 'RUNNING'` enforces API §2.5 |
| 2 | DM-17 erasure is the only exception; `refusal` and `run_id` added to the erasable list | Agree. The refusal may hold model text, and `run_id` must be nulled or the session delete is blocked by `plan_runs` (D-5). [COUNSEL] stays as T-005 OQ3 |
| 3 | DELETE only after `SET LOCAL mj.retention_delete = 'on'`; UPDATE and TRUNCATE never | Agree. It guards against accidents, not privilege abuse, and the README says so. Grants come in WP-14/20 |
| 4 | Evidence tables without foreign keys | Agree (Data Model §1 Deletion) |
| 5 | Options and items keyed by `(version_id, id)` | Agree. Contract IDs (`opt_A`, `it_A_flight_out`) repeat per version. W6: every ID in `RenderedPlan.E01` fits the SQL formats |
| 6 | Columns beyond Data Model v1 | Agree. Each serves CandidateSet.v1 or provenance and is listed in the commit |
| 7 | Only §2 enums are enum types; other lists are named checks | Agree. The lists (label codes, slots, item keys, `edited_by`) equal Common.v1's |
| 8 | Seed identities are placeholders | Agree. W3: 0 of 23 real names in the output. D-3 is about the ID scope |
| 9 | What counts as "marked verified"; partners can't be verified (no source column) | Agree, with D-2 |
| 10 | Example rows skipped; other `[bracketed]` cells are errors | Agree |
| 11 | A changed template is a test diagnostic, not a failure | Agree: partnerships edits must not block engineering commits. A hand-edited seed file still fails |
| 12 | `scripts/lib/repo.ts` skips `.git` as a file | Agree. It was needed for every C-16 worktree, and it is on `main` |

**Open questions:**
- OQ1 (freeze stored options and items): **recommend yes** in WP-14. Otherwise a version's content can change under its append-only row.
- OQ2 (TELECONSULT is a hospital item): agree (D6; the patient pays the hospital).
- OQ3 (template columns): agree.

## Checks against the brief

| Item | Result | Evidence |
|---|---|---|
| Migrations vs Data Model v1 §8 | Met | Order checked by group in `db/migrations.test.ts`; the five indexes and three checks read in the SQL |
| DM-1 … DM-23 | Met | Spot checks: DM-3 `first_appointment_lead_days` (0004:95), DM-6 UNKNOWN in `visa_route`, DM-13 `planner_config` (0004:249), DM-14 `price_variant ~ '^([A-C]\|-)$'`, DM-20 (0006:63), DM-21 `(n = 1) = (diff is null)`, DM-22 `journeys_plan_version_fk` → `itinerary_versions (itinerary_id, n)`. The test cross-checks all 24 IDs |
| Append-only protections | Met | The trigger bodies: row UPDATE raises; DELETE needs the flag; statement TRUNCATE raises. The ai_traces variant allows the erasure only, comparing every other column by `to_jsonb(new) - erasable = to_jsonb(old) - erasable`. It reads OLD/NEW only inside the matching `tg_op` branch, so the TRUNCATE trigger is safe. Behaviour is unverified until WP-14 (README §3) |
| C-12 | Met | `itinerary_items_margin_null_c12` (jsonb `margin_minor` absent or null) and `invoice_lines_margin_null_c12`. `itinerary_options.totals` has no margin field (Data Model §6.2) |
| Seed: synthetic placeholders | Met | W3; package suppliers become `Synthetic Desk Lead T01` (W4b) |
| Seed: major → minor | Met | W2: `400` → 40000, `400.5` → 40050, `400.05` → 40005; `400.005` USD and `1500.5` UGX refused (too many decimals); `-5`, `4e2` and `1,000` refused; KWD refused (no exponent in `src/core/money`) |
| Seed: VERIFIED without source refused | Met, with D-2 | W1: no source → refused; no `verified_at` → refused. W4: a package with `verified_at` and no `source_document` → refused |

## Probes (mine; script in the scratchpad `T-027/probes-wp11.ts`)

| # | Input | Result |
|---|---|---|
| W1 | hospitals.csv VERIFIED rows: no source / no `verified_at` / source `Priority A` | refused / refused / **accepted** (D-2) |
| W2 | package fees `400`, `400.5`, `400.05`, `400.005`, `-5`, `4e2`, `1,000`; `1500`, `1500.5` UGX; KWD | as in the table above |
| W3 | real templates, converted | 0 of 23 real hospital names in the output; every row `synthetic: true`; 0 errors |
| W4 | hospital_packages: `verified_at` without `source_document` | refused |
| W4b | hospital_packages: source, no `verified_at` | accepted as VERIFY; supplier name replaced by a placeholder |
| W5 | cascade map: ON DELETE CASCADE children that are append-only | `plan_messages` (from `plan_sessions`) and `itinerary_versions` (from `itineraries`, itself cascading from `plan_sessions`); blockers `ai_traces.plan_session_id`, `ai_traces.run_id` (D-5) |
| W6 | `RenderedPlan.E01` vs SQL formats and C-12 | `pln_`, `iti_`, `trc_`, `opt_[A-Z]`, `it_[A-Z]_…` all fit; 30 items, every `margin_minor` null |
| W7 | SQL enums vs Common.v1 enums | identical for all 12 shared names; `severity` differs on purpose (incident SEV1–4 vs warning INFO/WARN/BLOCK, commented in 0001) |
| W8 | `node scripts/seed/seed.ts --check` | up to date (hubs 4, countries 26, visa_rules 8, package_prices 7, hospitals 23) |
| W9 | invoice line with no item and no supplier (static read of the checks) | passes every constraint (D-1) |
