# T-045 cross-review: WP-16 part 2 (T-042a, T-042b, T-042c incl. PC-7) at `f26422c`

Reviewer: mj-ai-engineer (owner of the planner contracts, the eval harness and the P7 re-rank) · 24 Dec 2026 · Readers: mj-ceo, then mj-tech-lead for the fix pass.
Scope: branch `T-042` at **f26422c**, reviewed in a detached worktree (`app/.worktrees/review-T-042`, removed at the end). T-047 (my own) is out of scope. Findings were formed from the code and probes first; the T-042a/b/c reports were read afterwards.

## Verdict: **ACCEPT WITH FIXES**

- **1 Major, 6 Minors (1 pre-existing), 7 Nits.** No Blocker.
- The safety core holds:
  - the emergency turn passed 17 of 17 probe checks, and an emergency never calls the model or errors;
  - T05-M1 storage order holds;
  - every TURN notice is free of promises;
  - P13 erases at once, with J-10 behind one setting;
  - the enquiry route is email-only, stores before it notifies and fails closed;
  - every event and view a probe saw is valid against API v1.2.1. The one exception is the PR-03c event, reported as X-3.
- **The Major is X-1:** a model's `show_notice` that follows a stored chat change is dropped, EMERGENCY included. It is a small code fix.
- Three of the Minors are spec-side (X-4, X-5, X-6). Contracts v1.5.2 settles them; the code halves go to the fix pass.

**Baseline:** `sh scripts/check.sh` in the review worktree passed 10/10 (evals 50 PASS, 158 SKIP, 0 FAIL).

## Probes (25 probes, 150 checks; scripts and outputs in `/private/tmp/claude-501/s/959422295605/scratchpad/T-045/`)

Every probe goes through `api.handle(new Request(…))` on the in-memory store and the replay transport. No port, network or model call is used.

**Contract tally across all probes:**
- 837 events against PlanEvent.v1, in 102 streams checked with the §2.8 order rules (CHAT, COMPOSE, REQUEST_CHANGE);
- 30 views against PlanView.v1 and their diffs against PlanDiff.v1;
- P4 against PlanVersionList.v1 and P6 against PlanMessageList.v1.

All were valid, except PR-03c's single `message` event (X-3).

| Probe | Covers | Result |
|---|---|---|
| PR-01 | T05-M1: health term, email and phone in one turn | PASS (5). Order message(USER) → HEALTH_DETAIL_REMINDER → reply. Rows appended USER → NOTICE → ASSISTANT. No raw phone, email or health term in rows, traces, alerts or model input |
| PR-02 | Emergency always wins | PASS (17). Cases: stale `base_version` 7; read-only after a journey; past the turn limit (normal turn 429); kill switch on; flag store throwing (never read); during another run (normal turn 409); store refusing the rows (events sent, alert); session with no version. Each gives an ALERT notice, `done` SCREENED, `model_called` false, no `error`. Observation: a malformed `base_version` or a text over 1,000 characters is a 400 first, as the P5 build rules say |
| PR-03 | K-1 brackets and look-alikes | 6/7. ASCII bracket → one retry with block R; 【 ［ ﹛ ⦃ ︷ twice → COORDINATOR_FALLBACK TURN, no reply. **Fail (c):** a record name holding 【 resolves into an invalid `message` event (X-3) |
| PR-03d | Bracketed record names on P1 | 1/2. **Fail:** a stay named "Test Stay [T01] (synthetic)" ends every P1 in a stream error, PipelineSchemaError (X-5, pre-existing) |
| PR-04 | PC-8 history | PASS (2). Second call's history = the questions turn, then the one answered turn; the screened clinical turn is left out; replies are unresolved. P6 keeps the screened rows |
| PR-05 | TURN kill switch and fallback | PASS (3). `ntc_kill_switch_turn.v1` and `ntc_coordinator_fallback_turn.v1`, no promise words. NOTICE row stores the text as shown |
| PR-06 | `show_notice` after a chat change | **FAIL (0/2):** EMERGENCY and CLINICAL_QUESTION are both dropped; no notice event, no NOTICE row (X-1) |
| PR-07 | Several `request_plan_change` calls in one turn | **FAIL (1/2):** three calls make three versions in one turn, with `chat_max_slots_per_change` set to 1 (X-2) |
| PR-08 | P7 RANKED (E01 CHEAPER recovery stay) | PASS (5). Order STARTED → plan_changed → option → FINISHED (T05-n1). Pick T03, `edited_by` AI, option CUSTOM, HOSPITAL codes lose the superlatives. Working set re-ranked to [T03, T02]; T02 has no LOWEST_RANGE (§7.5 worked example) |
| PR-09 | P7 NO_ALTERNATIVE (cheaper cab) | PASS (1). TURN banner, no model call, no version |
| PR-10 | P7 NEED_UNMET (stay; cab) | 2/4. Flag, same pick, PLAN notice for the stay, none for the cab, no model call. **Fail:** both options turn BALANCED → CUSTOM although only a flag changed (X-4) |
| PR-11 | P7 refusals | PASS (6): HOSPITAL 422 NOT_REGENERABLE; KITCHEN on a cab 422 CONSTRAINT_NOT_APPLICABLE; absent item 404; stale base 409; locked slot 409 ITEM_LOCKED; repeated constraint 400 |
| PR-12 | T05-m5 | PASS (5). A parent's USER_EDIT D1/D11 WARNs (flight +1) survive a later regenerate (VERSION_CREATED). `t05m5Blocks`: a new AI_DRAFT BLOCK blocks; one the parent had does not |
| PR-13 | P9 vs the harness and the scenarios | PASS (18). E172–E175 and E189–E193 run through P1 + P9. API plans and refusals equal the harness's at every step, and all 134 hand-written assertions give the same status on the API's plans (133 PASS, 1 SKIP on both). E191's eight refusals map one to one (404 for ITEM_NOT_IN_VERSION) |
| PR-14 | L-2, INVALID_RANGE, worked examples | PASS (10). Transfer removed → US$1,540–2,340 / 5,340–7,540 (§7.4). Flight +1 → US$1,560–2,430 / 5,360–7,630 (API P9), CONFLICT on the flight only, followers `moved_by` ANCHOR. Repeat remove 404; move of the removed item 404; negative nights 422 INVALID_RANGE; CANDIDATE_NOT_LISTED; ADD_ITEM back; IN_THE_PAST 422 |
| PR-15 | P10 recompute vs recompose; PC-7 | PASS (10). Window from 19 Jul: REQUEST_CHANGE run, no model call, labels kept, `moved_by` RECOMPUTE. Stay preference: COMPOSE run, created_by AI, cause RECOMPOSE. A locked recovery stay is kept with provider, dates, `locked` and `fixed_by`; the trace lists it. The rule-context exception keeps a locked flight's parent D1/D11 WARNs; without the parent WARNs, LockedItemBlockError (409). A locked non-step-free stay for a traveller now in a wheelchair is unpinned NOT_RETRIEVABLE and flagged |
| PR-16 | P10 screens | PASS (3). Attendants 5 → NOTICE_ONLY TOO_MANY_TRAVELLERS, no model call, read-only; Undo returns to the plan |
| PR-17 | ADD_ITEM after a recompute | **FAIL (1/2):** the transfer comes back ending 1–7 Aug while the recomputed return flight is 4–10 Aug (X-6) |
| PR-18 | P11 undo restores the working set | PASS (5). Version 3's option sets and composition equal version 1's (the re-rank is undone). Options and totals are equal. Undo can't be undone (409) |
| PR-19 | P14 claim, P12 journey, C-12 | PASS (10). P12 anonymous 401. Claim gives CLAIMED with `expires_at` null; the cookie alone then 404; another account 409. P12 201 returns exactly five keys and no money. Journey row has no money field; `margin_minor` null throughout. View read-only JOURNEY_REQUESTED, chat READ_ONLY, no Undo; P13 409 PLAN_HAS_JOURNEY; P9 409 |
| PR-20 | P13 erasure, J-10 both ways | PASS (8+8). 204 with no body. Every trace of the session keeps metrics only (CHAT, REGENERATE, COMPOSE). `retrieved_ids` dropped when true, kept when false. Session, itinerary, messages and enquiries gone; every read 404. Same key replays 204. Audit row holds IDs only |
| PR-20b | P13 during a chat run | PASS (2). The run ends with `error` PLAN_NOT_FOUND (not retryable); nothing is stored after; no trace stays linked |
| PR-21 | Enquiry route | 10/11. C1 text unset → 403, nothing stored. 201 response holds no text or address. Address stored with its C1 consent in one transaction; transport log has IDs and code only. Phone member → 400, not echoed; phone as address → 400. Notice not on the version → 400; notice that promises nothing → 400. Failed store → 500, transport not told. `fetch` never called. **Fail:** OUT_OF_SCOPE's chat text promises team help with no record behind it (X-7) |
| PR-22 | P3, P4, P6 schemas | PASS (2) |

## Findings

| ID | Sev | Owner | Where | Evidence | Fix |
|---|---|---|---|---|---|
| **X-1** | **Major** | mj-tech-lead | `src/server/api/chat.ts:366` (`outcome.kind === 'notice'` with `created !== null` → `end([], [], …)`) | PR-06: `request_plan_change` (stored v2), then `show_notice(EMERGENCY)` → stream ends `done` VERSION_CREATED with no notice and no NOTICE row; same for CLINICAL_QUESTION. API §2.8 CHAT lets a turn end with one notice after change blocks; §4 P5 step 8 drops only the *fallback* notice. The model's EMERGENCY is the second line behind a lexicon with known paraphrase gaps (C-18), so this suppresses the emergency text on its one model path | When a change is stored and the model calls `show_notice`, still emit the notice (EMERGENCY as ALERT) and append its NOTICE row (`model_called` true), then `done` VERSION_CREATED. Test: change + `show_notice(EMERGENCY)` → notice ALERT after the change block |
| X-2 | Minor | mj-tech-lead | `chat.ts:293–323`; `config.ts:33, 78` (`chat_max_slots_per_change` never read) | PR-07: three `request_plan_change` calls in one round give three versions in one turn with the cap set to 1; Undo steps back only the last. API §4 P5 says one version, up to `max_slots_per_change`; C-45's "one slot per request" holds per call only | Count regenerates per turn; past the cap return `{changed: false, reason: 'LIMIT_REACHED'}` (or a new SLOT_LIMIT reason) to the model. Test with the probe's case |
| X-3 | Minor | mj-tech-lead | `chat.ts:50` (`NO_BRACKET` ASCII only), `:344` | PR-03c: stay name "Test Stay 【T01】 (synthetic)" → `message`(ASSISTANT) fails PlanEvent.v1's 30-character pattern. API §4 P5 says the resolved text "must pass PlanEvent's message rule" | Check the resolved text with the validator's bracket set (the 30 characters plus NFKC; `core/validator`), or with PlanEvent.v1 itself, before sending |
| X-4 | Minor (spec + code) | mj-ai-engineer (v1.5.2 §7.5); mj-tech-lead | `regenerate.ts:139` (`relabelAfterUserChange` on every outcome) | PR-10: NEED_UNMET (stay and cab) turns BALANCED into CUSTOM ("Changed by you") although only a NEEDS_COORDINATOR flag changed; §7.2 counts "a provider, a date or a cost". §7.5 is silent | v1.5.2: a NEED_UNMET version keeps labels and reason codes. Code: skip the relabel when `rr.outcome === 'NEED_UNMET'` |
| X-5 | Minor, **pre-existing** (spec) | mj-ai-engineer (v1.5.2 CandidateSet.v1); mj-tech-lead (WP-14 loader, WP-19) | `CandidateSet.v1.json` `display_name` (maxLength only); `render.ts:142` copies it into code-rendered fields that carry the no-bracket pattern (PC-1) | PR-03d: one `[` in a stay name ends every P1 that uses the stay in a stream error (PipelineSchemaError); a look-alike passes P1 but breaks chat replies (X-3). §5.2 rule 4 assumes "record text holds none of the others", and nothing enforces it | v1.5.2: the 30-character no-bracket pattern on every record string the renderer shows (display names, hub city, in-person location). WP-14's loader and WP-19's data-admin refuse such a record |
| X-6 | Minor (spec + code) | mj-ai-engineer (v1.5.2 §7.4); mj-tech-lead | `edits.ts:185–191` (`originVersion` = latest AI version); `user-edit.ts:407–421` (only an anchored start follows) | PR-17: REMOVE transfer → P10 window from 19 Jul (recompute moves dates +3 days) → ADD transfer: end 1–7 Aug (compose run) vs return flight 4–10 Aug; a plan that kept its transfer has 4–10 Aug. The airport drop is no longer covered. §7.4 says "the generator's dates", which is ambiguous after a recompute | v1.5.2: ADD_ITEM restores the item from the latest generator run for the plan (the compose run or a P10 recompute). A recompute keeps the generator's form of each removed item in the working set for it. Code to match |
| X-7 | Minor (catalogue) | mj-ai-engineer (catalogue proposal); mj-tech-lead (API pin, app catalogue) | `Sprint-1/planner/safety/notice-templates.md:50` `ntc_out_of_scope.v1`; `enquiries.ts:27–38` | PR-21: "For anything else, our team can help." is a TURN chat reply; no version carries it, so P17 can't take an enquiry for it. That is a contact offer with no record behind it (T05-m7, PC-5's rule). Every other contact-promising notice is in CONTACT_NOTICES | Reword as `ntc_out_of_scope.v2`, following the Q17 pattern (C-42): "I can help plan this journey: hospitals, visas, flights, stays and transport. For anything else, you can ask our team when you request this journey." It needs the API pin and the app catalogue, so it goes to the fix pass (proposal Q27 in v1.5.2 §11) |
| N-1 | Nit | mj-tech-lead | `chat.ts:102–123` | The daily turn count (429) is taken before the run lock (409); the P5 build rules list the run lock first. A turn during a run is taken then refunded | Swap, or state the order in the API |
| N-2 | Nit | mj-tech-lead | `regenerate.ts:110` | Re-ranked candidates get `{{provider:…}}` but not the `{{distance:<stay>:<hospital>}}` token the generator gives a stay candidate (`generate.ts:505`); a reply naming it fails V4 and retries (fails safe) | Add the distance token for a stay with a recorded distance (T47-1, as v1.5.2 §7.5 states) |
| N-3 | Nit | mj-tech-lead | `edits.ts:239–244` | IN_THE_PAST is checked after EDIT_BLOCKED and on the UTC date (`clock.slice(0, 10)`), though the comment says the hub's date (IST is +5:30) | Check it before the rules, on the hub's date |
| N-4 | Nit | mj-tech-lead | `lifecycle.ts:51`; `runs.ts` (no removal) | After P13 the plan's run buffers (redacted chat echo, option events) stay in memory until `buffer_ttl_s` (10 min). They can't be reached (every route 404), but P13 says "at once" | Drop the session's run buffers in P13 (and the Redis buffers in WP-14) |
| N-5 | Nit | mj-ai-engineer | `evals/lib/execute.ts:193–194` | The harness carries the pre-relabel composition into the next MOVE step (T-042b decision 6). The API stores the relabelled one, which is right. Latent: no scenario chains two moves | Carry the relabelled composition (my next harness change) |
| N-6 | Nit | mj-tech-lead | `api.ts:475–478` | In a recompose a lock that follows its hospital to another option ID loses its `edited_by` USER (matched by option and item ID). Cosmetic | Match the parent item by hospital and item key, as PC-7 reading 1 does |
| N-7 | Nit | mj-tech-lead | `diff.ts:136` used by `request-changes.ts:162` | `carryUserMarks` copies `locked` from the parent whatever PC-7 did. In a recompute an unpinned lock can't happen today (those paths recompose), but if it did, `locked` would show true on an item the generator replaced | In the recompute, take `locked` from the pin result (`fixed_by`) |

**Observation (no change asked):** an emergency text sent with a malformed `base_version`, or longer than 1,000 characters, gets a 400 before the screen. This follows the documented order (body shape first), and the UI caps chat text at 1,000 characters.

## View on T-042b's decisions

| # | Decision | View |
|---|---|---|
| 1 | The whole harness editor moved to `src` | **Agree.** PR-13 is the independent check: the API's plans satisfy all 134 hand-written assertions of E172–E175 and E189–E193 and equal the harness's step by step |
| 2 | One slot per chat request | **Agree**, with X-2: the cap must hold across several calls in one turn |
| 3 | Kill switch inside a chat regenerate ends CHANGE_FAILED | **Agree** (C-45; PlanEvent needs `model_called` false for KILL_SWITCH) |
| 4 | `model_called` true on CHANGE_FAILED and FALLBACK | **Agree.** X-4's fix (no relabel on NEED_UNMET) makes the noted edge rarer still |
| 5 | Re-renders carry locks and USER marks (`carryUserMarks`) | **Agree**; N-7 for the recompute |
| 6 | P9 stores the relabelled composition | **Agree**: the API is right and the harness is wrong (N-5, mine) |
| 7 | TELECONSULT and `stay_attendant_inpatient` are not movable | **Agree**; v1.5.2 §7.1 records it |

**T-042c's PC-7 readings** (pins.ts, API §4 P10) are agreed and recorded in contracts v1.5.2 §7.3, with two precisions:
- a lock whose hospital gets no option is released, and the diff and trace show it;
- a locked hospital's items add their `rule_refs` without being able to raise a BLOCK alone, because their dates are the skeleton's.

**T-042c's recompute reading:**
- "Slots keep the version's candidates" was checked. The four recompute paths (timing, attendants, age band, budget) can't change a stay, cab, interpreter or physio candidate's eligibility.
- IN_BUDGET is a HOSPITAL code, and the recompute regenerates it (`generate.ts:245`).
- I agree with the reading.

## Spec-side items for contracts v1.5.2 (Part 2)

- PC-7's silent cases (above).
- T47-1: the re-ranked candidates' placeholders.
- T47-2: price-first follows the option's current label, so a CUSTOM option ranks by distance unless LOWER_COST applies. This is the code's behaviour; agreed.
- X-4: NEED_UNMET keeps labels.
- X-5: the no-bracket pattern on record strings.
- X-6: ADD_ITEM's source after a recompute.
- §7.2's user-version list (REMOVE_ITEM, ADD_ITEM).
- §7.1's not-movable keys.
- X-7 as proposal Q27.

**Part 2 outcome:** contracts v1.5.2 is committed on branch `T-042` (9f13870 freeze and adopt; **1cd32c4** removes the v1.5.1 copy). check.sh 10/10; tests 1,746 (one new); evals unchanged. The code halves of X-1 to X-7 and N-1 to N-7 are left for the fix pass.

## Standing rules

- Writes only in MedJourney (this file; Part 2 files) and the scratchpad, with `TMPDIR` set to `tmp-T-045`.
- No command in or on `app/.worktrees/T-037/`; no `git worktree list`; no `git status` in the main `app/` tree.
- The review worktree was created detached at f26422c, and nothing was edited or committed in it.
- No packages, network, model calls or ports; no `allowed_domains` or sandbox override; synthetic data only. F-33: no connectors or MCP servers.
- The account's safeguards skill was consulted at the start, as F-33 allows.
- **One note:** early in the run, one search output was larger than the tool's display limit, so the tool saved it to a file under `~/.claude/projects/…`. I did not open that file; I re-ran the search into the scratchpad.
