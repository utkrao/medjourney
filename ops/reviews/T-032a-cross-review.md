# Cross-review of T-032a (contracts v1.4 adoption) in mj-tech-lead's packages

**Reviewer:** mj-tech-lead (T-032b; I build WP-16 on this) · **For:** mj-ceo, QA T-035 · **Date:** 24 Dec 2026
**Under review:** `main` at **3e199fc** (T-032a range 7d4014f..3e199fc), read in `app/.worktrees/T-032b` before any of my changes. Read-only on mj-ai-engineer's files: I edited no `Sprint-1/planner/`, `evals/` or generator file. Baseline: `sh scripts/check.sh` 9/9 green at 3e199fc (1,393 tests).
**Scope:** every row of T-032a's "Changes to mj-tech-lead's packages" table (render, catalogue, pipeline config, manifest and synthetic scripts, contract types, repointed tests), plus the contracts v1.4 items the API contract depends on (README §0 hand-off, §7, §7.2, §7.3; catalogue §1, §1a, §2, §6; `RenderedPlan.v1.json`).

## Verdict: ACCEPT WITH FIXES

T-032a's changes to my packages do what contracts v1.4 says, and my 15 probes agree with the code on everything that matters for safety: TURN-scope notices make no promise, the emergency number is one value and refused when unset, `rendered.warnings` mirrors `warnings[]` one to one with the D32 and proposal-2 rules applied by the renderer, the fallback version keeps the PLAN-scope promise its stored record backs, and the harness's MOVE_ITEM_DATE produces the CUSTOM relabel the API mirrors.

- **Fixed in my packages (this branch):** two Nits, Y-1 and Y-2, one commit each with a test. T-032a's new nested config key was also open to mutation; W-3's deep freeze (Part 2) covers it.
- **For mj-ai-engineer (not edited):** one Minor spec finding, Y-3, for contracts v1.5 before WP-16 part 2, and one Info, Y-4.
- **Resolved in API contract v1.1:** Y-5, Y-6 and Y-7 (Info).
- **Info for WP-16:** Y-8.

| ID | Sev | Where (at 3e199fc) | Finding | Owner · status |
|---|---|---|---|---|
| Y-1 | Nit | `src/core/render/render.ts:84` | `stalePeriod` always says "months": a configured `stale_after_months` of 1 renders "more than 1 months ago" (notice, assumption, chip) | mj-tech-lead · **fixed** fbfb883 |
| Y-2 | Nit | `src/core/render/catalogue.test.ts:18–21` | The C-10 test was loosened to "any row that carries the ID and has the text as a cell". Twelve IDs are cited in a second row (slot table, §10 changelog), so a stale text kept in a citing row could pass | mj-tech-lead · **fixed** 719265f |
| — | (W-3) | `src/server/planner/pipeline.ts:79` | The new `render.stale_after_months` is mutable at run time like the other nested defaults (probe P0-10) | Covered by W-3 · **fixed** f446829 |
| Y-3 | Minor | `Sprint-1/planner/safety/notice-templates.md:205–206` vs `:187–188` | The "Why this?" superlative lines still say "of these options" (`why_earliest_available.v1`, `why_lowest_range_hospital.v1`), while v1.4's headlines say "of the options we suggested" because a CUSTOM option is now shown next to them and left out of V16 (README §7.2). After a user change that leaves a CUSTOM option cheaper (or, in principle, earlier) than the LOWEST_COST (EARLIEST) option, the line "It has the lowest estimated total of these options: …" is false on the screen that shows both | mj-ai-engineer · contracts v1.5, before WP-16 part 2 (the first part that writes user versions) |
| Y-4 | Info | `Sprint-1/planner/README.md:569` (§9 DM-15) | DM-15 still lists `plan_messages.expires_at`; C-30/B-8 dropped it (expiry derives from `plan_sessions`) | mj-ai-engineer · v1.5 wording |
| Y-5 | Info | `generator/generate.ts:319`, `render/render.ts` `planSignals` | `RenderedPlan.notices` is stored in Common enum order; catalogue §1's priority is a display order, and README §7 does not say which order is stored. API v1.0 said P1 sends notices "in catalogue priority order" | Resolved in API v1.1 (P1 sorts the events; the stored order stays) · README §7 could say so (v1.5) |
| Y-6 | Info | catalogue §1a `:77` (`err_daily_limit.v1`) | The text needs `[PLAN_LIMIT]` digits, but the 429 body carried no value, and the UI has no server configuration | Resolved in API v1.1 (`limit_value`) |
| Y-7 | Info | `src/core/safety/screen.ts` (`redaction_counts`) | WP-06 returns upper-case classes (CONTACT, DOCUMENT_NUMBER, NAME; `health_terms_removed`); PlanEvent's `message.redaction_counts` has lower-case keys | Resolved in API v1.1 (§3: WP-16 maps them) |
| Y-8 | Info | `pipeline.ts:79`; `generator/config.ts:51` | One policy in two places: `planner.stale_after_months` (generator) and `render.stale_after_months` (renderer). Both come from `DEFAULT_PLANNER_CONFIG` today; a caller that set only one would flag stale picks by one period and print another | WP-16 builds both from the one `planner_config` key |

## Findings in detail

### Y-1 (Nit, fixed) "1 months"
- **Evidence (P0-03b):** `noticeText('STALE_DATA', {…, stale_after_months: 1})` → "Some details were last checked more than 1 months ago." The catalogue slot is "formatted "[n] months"", so the renderer followed the letter. The default (6) is fine.
- **Fix:** fbfb883, `stalePeriod` says "month" for 1. Test "T-032b review Y-1" (notice, chip; fails on the old renderer). E01/E19 still deep-equal.

### Y-2 (Nit, fixed) The C-10 string test accepted a citing row
- **Evidence (my scan):** `ntc_emergency.v2`, `ntc_hold_country.v2`, both `_turn` templates, `ntc_health_detail_reminder.v2`, `ntc_stale_data.v2`, `asm_stale_data_present.v3`, `hdl_earliest.v2`, `hdl_lowest_cost.v2`, `vis_in_person_location.v1`, `chip_visa_lead_not_met.v2` and `chip_stale_data.v2` each appear in two table rows. The loosened check passes if *any* of them holds the text as a cell.
- **Fix:** 719265f. The test uses the one row that defines the ID (first cell, or the label row's "Headline template ID" cell); zero or two defining rows fail. All 108 strings still match. Test "T-032b review Y-2" covers a citing row, a headline row and ambiguity. Test-only change.

### Y-3 (Minor, spec) "Why this?" superlatives vs CUSTOM
- **Evidence:** catalogue `:205` "It has the earliest planned first appointment of these options: …"; `:206` "It has the lowest estimated total of these options: …". `:182` and README §7.2: "A CUSTOM option is not one we suggested, so it is left out of the superlatives' comparison (V16 after a user version)". So the rules allow a plan in which a CUSTOM option beats the LOWEST_COST option's total while the LOWEST_COST option's "Why this?" line says it is the lowest "of these options". In E01 the gap is too large to reach (A after E29 is US$5,360–7,620 against C's 4,530–6,410). It is reachable when two hospitals' packages are close and the user picks a cheaper stay or a shorter stay on the other option. **Verdict: PLAUSIBLE** (the state is allowed by the v1.4 rules; I did not build a fixture).
- **Why Minor:** a code-rendered factual claim that can be false on screen (handbook §3 rule 2 spirit), but only after a user version, which WP-16 part 1 does not write.
- **Fix (v1.5):** `why_earliest_available.v2` and `why_lowest_range_hospital.v2` say "of the options we suggested", as `hdl_*.v2` do. The API needs no change.

### Y-4 to Y-8 (Info)
As in the table. Y-5, Y-6 and Y-7 are written into API contract v1.1 (changelog lines 20, 16 and §3). Y-8 is a WP-16 build note.

## What I checked and found right

| T-032a change (my package) | Result | Evidence |
|---|---|---|
| `render.ts` notice scope (PC-5) | Right | P0-01: TURN KILL_SWITCH and COORDINATOR_FALLBACK equal catalogue `:42`, `:40`, with no "prepare" or reply time; PLAN keeps "Our team will prepare … within 2 business days". P0-01b: exactly those two codes have a TURN template. P0-06: a stored COORDINATOR_FALLBACK version uses `ntc_coordinator_fallback.v2` |
| `[EMERGENCY NUMBER]` (T05-M3) | Right | P0-02: one key `emergency_number`; RenderError when unset; "If you're already in India, call 000-TEST." with no hotline sentence |
| Slot filling, KD-1 | Right (plus Y-1) | P0-03: 25 codes × 2 scopes render with no `[ ] { }` |
| `renderedWarnings` (PC-2, D32, proposal 2) | Right | P0-04: D1 hidden only where D11 is on the same option; D14 shown with D4's text only without D4; never-shown and notice-only hidden with `text` null; `[LIMIT]`, `[STALE_PERIOD]` filled. P0-05: on E01, `rendered.warnings` mirrors `warnings[]` one to one (order, code, option, item) and the plan is schema-valid |
| G-2 final picks (STALE_DATA flag, warning, notice, assumption) | Right | T-032a's two render tests read correctly; the renderer's stale warnings use the generator's severity (WARN, `generate.ts:309`) and flag order (`inOrder(ITEM_FLAGS)`) |
| "Fee not known yet" (proposal 3) | Right | P0-08: E01 with no visa fee, through the pipeline: `cost_text` "Fee not known yet", price label "Not in totals" |
| CUSTOM in the harness (PC-6, G-21) | Right | P0-07: MOVE flight_out +1 through `evals/lib/edit.ts`: option A CUSTOM with `hdl_custom.v1`, D1 chip `shown` false, D11 shown, totals US$1,560–2,430. The API v1.1 examples now come from this output |
| `catalogue.ts` strings and maps | Right (plus Y-2) | 25 notice codes, 2 TURN templates, 27 chip templates, 19 chip texts; my stricter row match finds all 108 strings in their defining rows |
| `pipeline.ts` config key | Right (W-3 aside) | `render.stale_after_months` from `DEFAULT_PLANNER_CONFIG` (see Y-8) |
| `scripts/lib/manifest.ts`, `check-manifest.ts` (R-5) | Right | P0-11: on a copy, README drift and a missing `spike-runbook.md` are both reported; an unlisted root file is not read |
| `scripts/lib/synthetic.ts` (C-2) | Right | P0-09: `RECORD_ID_PREFIXES` equals README §3's list (30 = 30); the alternation can't match inside a longer word (`\b`) |
| Contract types, repointed tests | Right | Types match the v1.4 schemas (types test green); every path points at `contracts/v1.4` and `evals/v1.3` |

**v1.4 items the API depends on** (all checked by the T-032b check or the app's checker):

| Item | Result |
|---|---|
| `RenderedPlan.$defs/rendered_option` (PC-1) with the no-slot pattern | PlanEvent v1.1 refs it; probes Q26–Q28 (slot remnants in headline, totals, why-line) are now refused |
| `$defs/rendered_warning` `{code, option_id, item_id, text, shown}` with the shown/text if-then | Matches PlanEvent's `warning` fields; v1.1 events carry the same values |
| `notice_code` 25 values; catalogue §1 templates by scope | Used to pin every notice's template, severity and (TURN) text |
| `prg_*.v1` (PC-3) | Equal to API v1.0 §5.1's texts word for word |
| §1a error states | Each maps to an API code; `[PLAN_LIMIT]` needed `limit_value` (Y-6) |
| README §7.2 labels after a user change, with the PC-6 extension | API v1.1 §2.11 mirrors it; the MOVE example equals the harness output |
| README §7.3 compose with locked items (PC-7) | Consistent with API P10 (recompose keeps locked items) |
| A-1 `allOf` (explanation null when the flag is false) | Holds; PlanView v1.1 also pins `explanation_shown` false |

## Probes (mine; `scratchpad/T-032b/probes-p0.ts`, `p0-12.ts`; code at 3e199fc)

| # | Probe | Result |
|---|---|---|
| P0-01 | TURN vs PLAN texts for KILL_SWITCH and COORDINATOR_FALLBACK | As catalogue; TURN makes no promise |
| P0-01b | Which codes have a TURN template | Exactly KILL_SWITCH, COORDINATOR_FALLBACK |
| P0-02 | EMERGENCY with and without `emergency_number` | Refused unset; one value; no hotline sentence |
| P0-03 | 25 codes × 2 scopes | No slot remnant |
| P0-03b | `stale_after_months` = 1 | **"1 months"** (Y-1) |
| P0-04 | D32, proposal 2, never-shown, slots | As catalogue §2 |
| P0-05 | E01 pipeline: `rendered.warnings` vs `warnings[]` | One to one; schema-valid |
| P0-06 | No recording → fallback version | PLAN template with the promise |
| P0-07 | Harness MOVE (PC-6, G-21, D32) | CUSTOM, chip rules, totals right |
| P0-08 | No visa fee | "Fee not known yet" / "Not in totals" |
| P0-09 | Record-ID prefixes vs README §3 | Equal |
| P0-10 | Mutate `render.stale_after_months` | **Succeeds** (W-3 scope) |
| P0-11 | Manifest: README drift, missing runbook | Both reported |
| P0-12 | IDs cited in two rows; defining rows | 12 cited twice (Y-2); every defining row holds its text |
| P0-13 | "Why this?" superlatives vs `hdl_*.v2` | **"of these options"** (Y-3) |

## Limits
- Static and offline only: no network, packages, model or API calls; synthetic data only.
- Y-3 is shown from the rules, not from a fixture where a CUSTOM option is cheaper (PLAUSIBLE).
- I reviewed T-032a's changes to my packages and the API-facing spec items, not the whole of contracts v1.4 or eval set v1.3 (QA T-035 does).
