# Planner contracts v1.5.4

Sprint 1 · T-002 + fix pass 1 · Sprint 2 · T-019 · Sprint 3 · T-032a (the Sprint 2 contract findings) · Sprint 4 · T-041 (what WP-16 part 2 and the planner UI need) · T-047 (the T-043 fix pass and the P7 re-rank) · T-045 (the WP-16 part 2 cross-review: PC-7's readings, T47-1, T47-2 and the review's spec findings) · T-042 fix pass (Q27: one catalogue row) · T-042 fix pass 2 (R-7: removed services through a recompose) · 25 Dec 2026 · Owner: mj-ai-engineer · Readers: the agents who build the planner in `app/` (the T-042 fix pass 2 freezes this folder into `app/contracts/v1.5.4/`; work packages in `Sprint-1/engineering/05-build-plan.md` §4), mj-tech-lead (API contract v1.2, T-042a and T-042b), mj-product-designer, mj-qa-engineer (T-043).

These files extend **Engine Spec v1** (`Sprint-0/04-Planner-Engine-Spec-v1.md`), which stays the base contract. Where this folder differs, this folder wins and §8 says why. Nothing here is app code. Everything is synthetic, and nothing is clinically reviewed.

## 0. Changelog and hand-off

**v1.5.4 (T-042 fix pass 2, Sprint 4, 25 Dec 2026).** R-7 decided (C-48, after QA T-046): the services the patient removed stay removed after a P10 recompose, as locks stay locked. As a one-off exception to C-10, under the same terms as C-47, mj-tech-lead writes the rule here and builds it, and QA re-checks it. Nothing else changes: schemas, examples, prompts, the catalogue, rules (`rules-1.2.0`, 90 vectors), engines (`optgen-1.5.1`, `cost-1.2.0`: a P1 compose gets the same option sets), lexicon 0.3.0, screen vectors and eval set v1.4.1 are as in v1.5.3, so each schema's `$comment` still names v1.5.2.

| Area | Change | Closes |
|---|---|---|
| Compose with locks, plan editor | §7.3 and §7.4: a P10 recompose leaves out every service (`transfer`, `care_physio`, `care_nursing`, `equipment`) that the latest generator run planned for an option and the version no longer holds. Like a lock, the removal belongs to the option's hospital. The generator builds that hospital's option without the service from the start, so labels, costs, rules, notices and assumptions read the option as the patient will see it, and the model gets no slot for it. ADD_ITEM can still put it back: the recompose keeps the generator's form of each service it left out. Before, a recompose (for example after new languages) put back every service the patient had declined | **R-7** (T-046) |
| Versions | Contracts v1.5.4; everything else as in v1.5.3 | — |

**What changed for the API (mj-tech-lead, same change):** P10's recompose hands the generator the removed services (API v1.2.3); `MJ-Contract: api-v1.2.3; contracts-v1.5.4`. **For the build:** freeze `contracts/v1.5.4` with the copy tool, repoint, remove `contracts/v1.5.3`.

**v1.5.3 (T-042 fix pass, Sprint 4, 24 Dec 2026).** Q27 decided (C-47): one catalogue row. As a one-off exception to C-10, mj-tech-lead changes it, together with the app's catalogue strings and PlanEvent's pin (API v1.2.2), and QA T-046 re-checks it. Nothing else changes: schemas, examples, prompts, rules (`rules-1.2.0`, 90 vectors), engines (`optgen-1.5.1`, `cost-1.2.0`), lexicon 0.3.0, screen vectors and eval set v1.4.1 are as in v1.5.2, so each schema's `$comment` still names v1.5.2.

| Area | Change | Closes |
|---|---|---|
| Catalogue | `ntc_out_of_scope.v2` replaces `.v1` (`safety/notice-templates.md` §1, and its §12): "I can help plan this journey: hospitals, visas, flights, stays and transport. For anything else, you can ask our team when you request this journey." The old ending, "our team can help", offered contact in a chat reply no record backs (T05-m7, PC-5's rule); the new one follows Q17's pattern (C-42) | **X-7**, Q27 (T-045; C-47) |
| Versions | Contracts v1.5.3; catalogue v1.5 with the one row above | — |

**What changed for the API (mj-tech-lead, same change):** PlanEvent.v1 pins OUT_OF_SCOPE to `ntc_out_of_scope.v2` (API v1.2.2); `MJ-Contract: api-v1.2.2; contracts-v1.5.3`. **For the build:** freeze `contracts/v1.5.3` with the copy tool, repoint, remove `contracts/v1.5.2`; the app's catalogue string follows the row.

**v1.5.2 (T-045, Sprint 4, 24 Dec 2026).** The contract side of the WP-16 part 2 cross-review (`ops/reviews/T-042-cross-review.md`; C-46, F-39): PC-7's silent cases as T-042c built them, T-042b's two re-rank notes (T47-1, T47-2) and the review's spec findings. Each line names the finding it closes. Prompts, the catalogue, the rule logic (`rules-1.2.0`, 90 vectors), the engines (`optgen-1.5.1`, `cost-1.2.0`) and the API-bound schemas are unchanged, so no cache resets and no example changes. E01's 18 totals and 27 item costs are unchanged.

| Area | Change | Closes |
|---|---|---|
| Compose with locks | §7.3 states the readings T-042c built where it was silent (`src/core/generator/pins.ts`, API P10), all agreed. A lock follows its hospital. A locked hospital keeps an option: it is placed as a chosen hospital, without PATIENT_PREFERENCE, or else the Q17 notice. Hospital items take the hospital's dates. A pinned outbound flight moves its followers one level. "Retrievable" = the slot's eligible pool. No comparative reason code goes on a pinned candidate. The WARN exception's test, and CONFLICT on the locked item, are written out. Two precisions: a lock whose hospital gets no option is released and shown (diff, trace); a locked hospital's `rule_refs` can't raise a BLOCK on their own | T-042c decision 1 (C-45, C-46) |
| Regenerate | §7.5 step 8: the re-ranked candidates join the version's placeholder allow-list with the tokens the generator gives any slot candidate: `{{provider:…}}`, and `{{distance:…}}` for a stay with a recorded distance to the option's hospital | **T47-1** (T-042b) |
| Regenerate | §7.5 step 5: price-first ordering keys on the option's **current** label. An option that was LOWEST_COST and became CUSTOM makes no cost claim, so its stays rank by distance unless LOWER_COST applies (as built) | **T47-2** (T-042b) |
| Regenerate, labels | §7.5 step 7 and §7.2: a NEED_UNMET version changes a flag (and may add a notice), not a provider, a date or a cost, so labels and reason codes stay | **X-4** (T-045) |
| Plan editor | §7.4: ADD_ITEM restores an item from the latest generator run for the plan. That is the compose run, or a P10 recompute, which rebuilds a removed item before leaving it out and keeps the rebuilt item for ADD_ITEM. Before, "the generator's dates" read as the compose run's, which a recompute had since moved (the transfer came back ending before the recomputed return flight) | **X-6** (T-045) |
| Records | `CandidateSet.v1`: the six `display_name` fields (hospital, stay, transfer operator, interpreter, care provider, travel agent), `hub.city` and the visa rule's `in_person_location` carry the 30-character no-bracket pattern of §5.2 rule 4. The renderer copies them into code-rendered fields and into resolved model text. One bracket in a stay's name ended every plan using it in a schema error, or made a chat reply invalid. Additive, and not API-bound: no prompt or cache change, and all 96 example and fixture files still pass | **X-5** (T-045; pre-existing) |
| Validator | §5.2 rule 4: a model text shown to the user holds none of the 30 characters after its placeholders are resolved, too (record values included). API P5 checks the resolved chat reply | X-3 (T-045; the API half is mj-tech-lead's) |
| Editor, labels | §7.2's list of user versions names REMOVE_ITEM, ADD_ITEM and a NEED_UNMET regenerate. §7.1 states that TELECONSULT and `stay_attendant_inpatient` are the hospital's (HOSPITAL_DECIDES), as built | T-042b decision 7 |
| Catalogue (proposal) | Q27 (§11): `ntc_out_of_scope.v1` says "our team can help" in a chat reply that no record backs. A `.v2` wording is proposed; not adopted here, because PlanEvent pins the text and the app's catalogue must move with it in one change | **X-7** (T-045), for the fix pass |
| Versions | Contracts v1.5.2. Engines, rules, catalogue v1.5, lexicon 0.3.0, screen vectors `screen-1.4.0`, scenario schema v1.3.1 and eval set v1.4.1 unchanged | — |

**What changed for the API (mj-tech-lead: the fix pass and the next API version; `Sprint-2/api/` not edited here):**
1. `MJ-Contract: api-v1.2.1; contracts-v1.5.2`. The app sends it from the v1.5.2 adoption on; API §2.1 still says `contracts-v1.5.1` until the next API version.
2. P7: give a re-ranked stay its `{{distance:…}}` token (T47-1; review N-2). Don't relabel on NEED_UNMET (X-4).
3. P9 ADD_ITEM reads the latest generator run. P10's recompute keeps the generator's form of each removed item in the version's working set (X-6).
4. P5: check the resolved reply with the 30 characters (X-3).
5. WP-14's loader and WP-19's data-admin refuse a record whose shown strings hold one of the 30 characters (X-5).
6. If Q27 is accepted: `ntc_out_of_scope.v2` in the catalogue, the app's catalogue and PlanEvent's pin, together.

**What changed for the build (T-045, `app/`, branch T-042):** freeze `contracts/v1.5.2` with the copy tool, repoint the code and tests that name the copy (and `MJ-Contract`), remove `contracts/v1.5.1`. No engine or API behaviour changes. Eval set v1.4.1 is unchanged.

**v1.5.1 (T-047, Sprint 4, 24 Dec 2026).** The T-043 fix pass on v1.5 (C-43) and the rule P7 needs before it can be built. Each line names the finding it closes. Prompts, the catalogue, the rule logic (`rules-1.2.0`, 90 vectors) and the API-bound schemas are unchanged, so no cache resets. E01's 18 totals and 27 item costs are unchanged.

| Area | Change | Closes |
|---|---|---|
| Plan editor | REMOVE_ITEM, and MOVE_ITEM_DATE, of an item the version doesn't hold (already removed, never planned, equipment) is refused with **ITEM_NOT_IN_VERSION** (API 404 ITEM_NOT_FOUND), checked before the key table; a date move that leaves an item ending before it starts (negative nights) is refused with **INVALID_RANGE** (API 422). Neither is a harness error any more. EvalScenario's `edit_refused` takes the two reasons (§7.4) | **L-2** (T-043), X-5 |
| Validator, RenderedPlan | K-1's bracket set is ASCII `[ ] { }` plus 26 look-alikes (fullwidth, presentation forms, white, quill, lenticular and tortoise-shell brackets); V4 also checks the NFKC form; the no-bracket pattern on `rendered.clarifying_questions` and `rendered.options[].explanation` holds the same 30 characters (§5.2 rule 4) | **L-3** (T-043), **X-3** (T-041 cross-review) |
| Regenerate | **The re-rank rule for P7** (§7.5): the slot's whole eligible pool, the current pick left out, each constraint's filter, the order, the reason codes (recomputed for the new top 3), NO_ALTERNATIVE, NEED_UNMET and the refusals. `RegenerateItem.E29` is regenerated: `stay_ccu_T02` is no longer the cheapest of the re-ranked list, so LOWEST_RANGE goes (ACCESSIBLE stays) | P7 (T-042a, C-43) |
| Generator | A chosen hospital outside the considered set (not publishable, another hub, not offering the procedure, or unknown, which covers unverified) is unplaced: `unplacedPreferred`, the Q17 notice and the trace (§6.1) | **L-5** (T-043; decided in C-43) |
| Examples | `RegenerateItem.E29` (`reason_codes` ACCESSIBLE only); `generator_version` `optgen-1.5.1` in `RenderedPlan.E01`, `RenderedPlan.E19` and `OptionSets.E01`. Every number unchanged | — |
| Versions | Engines `optgen-1.5.1` (L-5; the re-rank), `rules-1.2.0`, `cost-1.2.0`. Catalogue v1.5, lexicon 0.3.0, screen vectors `screen-1.4.0` unchanged. Scenario schema v1.3.1 (two `edit_refused` reasons, additive) | — |

**What changed for eval set v1.4.1 (T-047):** E191 gains two steps (ITEM_NOT_IN_VERSION, INVALID_RANGE); E193 (an unknown chosen hospital gets the Q17 notice, L-5) is new; E29 is re-baselined for the re-rank (the cheaper stay is T03 or T02); PLACEHOLDERS (c) grades the look-alikes. The P7 re-rank itself is not expressible offline (a regenerate needs the model's pick); unit tests cover it. Every change: evals README §12.

**What changed for the API (T-042b; `Sprint-2/api/` not edited here):**
1. **P7** calls `rerankSlot` (`src/core/generator/rerank.ts`, §7.5): RANKED → the model on the new top 3 (the validator's regenerate context is that list); NO_ALTERNATIVE → `notice` NO_ALTERNATIVE (TURN), plan unchanged; NEED_UNMET → a new version with the item flagged NEEDS_COORDINATOR, and for a stay the PLAN notice MISSING_DATA_NO_ACCESSIBLE_STAY; REFUSED → NOT_REGENERABLE 422, NOT_IN_OPTION 404 ITEM_NOT_FOUND, SLOT_LOCKED 409 ITEM_LOCKED, CONSTRAINT_NOT_APPLICABLE 422 (a new `reason` for EDIT_NOT_ALLOWED; P5's `request_plan_change` returns `{changed: false, reason}` instead). The re-ranked list replaces the slot's candidates in the new version's working set, so a later regenerate or a V3/V13 check reads it. Event order and the T05-m5 tightening stay as API v1.2 P7 says.
2. **P9:** REMOVE_ITEM or MOVE_ITEM_DATE of an item not in `base_version` → 404 ITEM_NOT_FOUND (as written); negative nights → 422 INVALID_RANGE (as written). The harness now agrees.
3. **K-1 look-alikes:** PlanView's and PlanEvent's `^[^\[\]{}]*$` patterns take the 30-character set in the next API version; P5 replies already go through V4.
4. **Examples:** `RenderedPlan.E29-v2-cheaper-recovery-stay.client.json` and its PlanDiff cite LOWEST_RANGE (and its "Why this?" line) for `stay_ccu_T02`, which the re-rank no longer gives: drop it, or show T03. `optgen-1.5.0` → `optgen-1.5.1` in the examples (the app reads them through one listed string until then).
5. **`MJ-Contract`:** `api-v1.2; contracts-v1.5.1`.

**What changed for the build (T-047, `app/`, branch T-042):** freeze `contracts/v1.5.1` and `evals/v1.4.1`; L-2 in the harness editor; the look-alike set in the validator and the harness; `rerankSlot` in the generator; L-5 in the generator (`optgen-1.5.1`); stale version words in comments (L-4).

**v1.5 (T-041, Sprint 4, 24 Dec 2026).** The contract items that WP-16 part 2 and the planner UI need (C-34, C-39, C-40, C-41; F-32 scope item 1), so part 2 builds on a stable contract. Each line names the finding it closes. The API-bound schemas (`PlanComposition.v1.json`, `RegenerateItem.v1.json`) and every prompt are **unchanged**, so `compose.v1.3`, `regenerate-item.v1.3` and `chat-refine.v1.2` stand and no prompt or grammar cache resets. Rule logic is unchanged (`rules-1.2.0`). E01's 18 totals and 27 item costs are unchanged.

| Area | Change | Closes |
|---|---|---|
| Chat | The base version's clarifying questions go to the chat model as one earlier ASSISTANT turn, first in the history, as stored (placeholders unresolved) (§4.1) | **PC-8** |
| Spike | `spike-runbook.md` step 8 (f) checks that the API accepts a history that opens with that assistant turn [VERIFY] (Q20) | PC-8 |
| Plan editor | `REMOVE_ITEM` and `ADD_ITEM`: which items each may touch, the refusal reasons, rule context USER_EDIT (any BLOCK refuses the edit), labels after the change as §7.2 (§7.4). Five rule vectors (85 → **90**): D6-P2, D6-F4, D10-P3, D10-F4, D17-P3. EvalScenario v1.3 adds the two actions and the `edit_refused` assertion | **PC-10** (C-31) |
| Generator, validator | Missing-information allow-list: the generator computes `OptionSets.missing_info_fields.allowed` from the request (§6.4a); P2 shows it to the model; V14 refuses any other field (`V14:MISSING_INFO_NOT_ALLOWED`), so the model gets a retry | **Q13** (C-32) |
| Notices | `PREFERRED_HOSPITAL_NOT_PLACED` (`ntc_preferred_not_placed.v1`, INFO, PLAN scope) when a chosen hospital could not be placed (§6.1, E184). The run's trace already carries `unplacedPreferred` (H-1, WP-16 part 1). Common: 25 → **26** notice codes | **Q17** (C-32, C-34) |
| Validator, RenderedPlan | `V4:BARE_BRACKET`: a `[`, `]`, `{` or `}` outside a well-formed placeholder in model text is refused and the model gets a retry (§5.2 rule 4). The no-bracket pattern now also covers `rendered.clarifying_questions` and `rendered.options[].explanation`, the model text users see | **K-1** (C-40) |
| Catalogue | "Why this?" superlative lines `why_earliest_available.v2` and `why_lowest_range_hospital.v2` say "of the options we suggested", as the headlines do | **Y-3** (C-33) |
| Catalogue | `hdl_lowest_cost.v3`: "{{hospital:H}}: the lowest cost estimate of the options we suggested" (grade 6.3) | **T33-m5** (C-34) |
| Catalogue | `ui_emergency_call_india.v1`: "In India: call [EMERGENCY NUMBER]" (the emergency call button) | **Q26**, T33-M1 (C-34) |
| Catalogue | The always-shown assumptions gain VISA_FEE_GRATIS_AIR after VISA_FEE_UNKNOWN. The two never appear on one plan (generator rule), so a plan still shows at most six first | **Q21** (design note §6.4 proposal 2) |
| Catalogue | `err_offline_chat.v1` adopted; `asm_protocol_durations.v3` adopted ("Where a hospital gave us written stay times, we used them…": `.v2` was untrue on a plan where another option uses a planning buffer) | Design note §6.4 proposals 1 and 4 |
| Catalogue | `asm_visa_fee_gratis_air.v3` drops "shows as zero" (a number word in a stored template) | **H-9** |
| README | The v1.4 changelog line on `RenderedPlan.E19` is corrected (its one warning entry); §7.1's stale "no chip text for VISA_LEAD_NOT_MET" line is reworded | **H-5**; **H-6** (README half; the API half is in `Sprint-2/api/`, T-042a) |
| Evals | The eval README, `coverage.md` and `human-rubric.md` are frozen with the eval set from v1.4 on (the app's manifest rule) | **H-8** |
| Versions | Schema file names stay `*.v1.json` until data is persisted (WP-14) or a client outside the repository exists; the contract version (v1.5) and the frozen copy identify the version (§3) | **C-41** |
| Not here | A NO_VERSION chat-disabled reason: the enum is `PlanView.chat.disabled_reason` in `Sprint-2/api/schemas/PlanView.v1.json`, not in these schemas, so it is listed for T-042a | **J-11** (routed) |
| Examples | Regenerated deliberately, by a script that applies the v1.5 catalogue and allow-list to the v1.4 files: `RenderedPlan.E01` (option C headline `hdl_lowest_cost.v3`; option B and C superlative "Why this?" lines; the PROTOCOL_DURATIONS sentence and template ID; `generator_version`), `OptionSets.E01` (`missing_info_fields`; `generator_version`), `ModelView.E01` (P2 `missing_info_fields`), `RenderedPlan.E19` (`generator_version`). Every number unchanged | — |
| Versions | Engines `optgen-1.5.0` (Q13, Q17), `rules-1.2.0` and `cost-1.2.0` (unchanged). Lexicon 0.3.0 and screen vectors `screen-1.4.0` unchanged. Scenario schema v1.3 | — |

**What changed for eval set v1.4 (T-041 Part 2):** scenarios for K-1 (E186: a bracket in a question is rejected; E187: a brace returned on every attempt is retried twice, then COORDINATOR_FALLBACK), Q13 (E188), PC-10 (E189–E192) and Q17 (E184 now expects the notice); the OptionSets fixture `os_ccu_tkr_bd_base_v3` (with `missing_info_fields`) replaces `_v2`; PLACEHOLDERS (c) and IDS (d) follow K-1 and Q13; the README, `coverage.md` and `human-rubric.md` are part of the frozen copy (H-8). PC-8 is not expressible offline (chat steps need the chat route and a live model); unit tests cover it. Every change: evals README §12.

**What changed for the API contract (T-042a; proposals, `Sprint-2/api/` not edited here):**
1. **J-11:** add `NO_VERSION` to `PlanView.chat.disabled_reason` (a session with no version), replacing the READ_ONLY stopgap.
2. **K-1:** PlanEvent's ASSISTANT `message` text already refuses `[ ] { }`; P5 runs the reply through V4 (`checkPlaceholders`), so a bracket is a retry, never an invalid event. Optionally check each PlanView against PlanView.v1 before sending.
3. **PC-8:** P5 builds history with `chatHistory(baseVersion, earlierTurns)` (§4.1).
4. **PC-10:** P9's closed `edit.kind` list gains `REMOVE_ITEM {item_id}` and `ADD_ITEM {item_id, candidate_id?}` with the §7.4 limits: 422 with reasons HOSPITAL_DECIDES, REQUIRED_BY_RULES, NEEDED_FOR_DATES, SET_BY_CODE, NOT_IN_OPTION, ALREADY_PRESENT, CANDIDATE_NOT_LISTED; 409 ITEM_LOCKED and EDIT_BLOCKED; the PlanDiff shows a removed or added item. The P9 line "REMOVE_ITEM and ADD_ITEM … wait for rule vectors and scenarios (PC-10)" can go.
5. **Q17:** `notice` events accept PREFERRED_HOSPITAL_NOT_PLACED (PLAN scope, BANNER, INFO) with `ntc_preferred_not_placed.v1` and its fixed text, pinned like the other codes (T05-m3).
6. **H-6 (API half):** reword `api-contract-v1.md:409` as T-035 proposes.
7. The `ui_emergency_call_india.v1` label for the emergency screen (with H-2's pinned EMERGENCY text).

**What changed for the design (WP-17):** the emergency button label `ui_emergency_call_india.v1`; the offline chat line `err_offline_chat.v1`; the seventh always-shown code; the new LOWEST_COST headline and "Why this?" wording; a PLAN-scope banner for PREFERRED_HOSPITAL_NOT_PLACED; remove and add controls with the §7.4 limits (a removable item shows "Remove"; a refused one shows its reason).

**What changed for the build (T-041 Part 3, `app/`):** freeze `contracts/v1.5` and `evals/v1.4` (the eval README, coverage and rubric included); K-1 in the validator and the harness; the Q13 allow-list in the generator, P2 and V14; the Q17 notice in the generator and catalogue; the catalogue strings; PC-8's history helper; PC-10 in the harness; E01 and E19 deep-equal; 90/90 vectors.

**v1.4 (T-032a, Sprint 3, 24 Dec 2026).** One spec pass that closes every open contract-side finding from Sprint 2 (C-27, C-28, C-30, C-31), so WP-16, WP-17 and the design pass build on a stable contract. Each line names the finding it closes. API-bound schemas (`PlanComposition.v1.json`, `RegenerateItem.v1.json`) and prompts are **unchanged**, so no prompt or grammar cache resets and `compose.v1.3`, `regenerate-item.v1.3`, `chat-refine.v1.2` stand. E01's 18 totals and 27 item costs are unchanged.

| Area | Change | Closes |
|---|---|---|
| Safety | `[EMERGENCY NUMBER]` is one config value, `emergency_number`: India's public number (112 [VERIFY]; founder action FA-13), never the home country's and never keyed by origin. A home-country number would need its own slot and sentence; none is added (catalogue slots) | **T05-M3**, C-28 |
| Notices | TURN-scope texts `ntc_kill_switch_turn.v1` ("Our online planner is paused right now. Your plan is saved as it is.") and `ntc_coordinator_fallback_turn.v1`, with no "our team will prepare your plan" promise. A promise appears only where a queue record is written: the PLAN-scope texts, on a COORDINATOR_FALLBACK version (catalogue §1) | **PC-5** (T05-M4), C-13, F-15 |
| Labels | An option the user changes whose label compares the whole option (BALANCED, EARLIEST, LOWEST_COST) becomes CUSTOM ("Changed by you", `hdl_custom.v1`); `hdl_earliest.v2` and `hdl_lowest_cost.v2` say "of the options we suggested"; V16 re-checks the remaining superlatives after every user version against the non-CUSTOM options (§7.2) | **PC-6**, C-28 |
| RenderedPlan | `$defs/rendered_option` named (pure refactor); every code-rendered text field of `rendered` carries the no-slot-remnant pattern `^[^\[\]{}]*$` (not `includes_text`/`excludes_text`, which are the provider's words, nor model text) | **PC-1**, T05-m3 |
| RenderedPlan | `rendered.warnings[] {code, option_id, item_id, text, shown}`, one per `warnings[]` entry, so `rendered` stores the chip text the user saw; `rendered.notices[].text` is stated as the text shown at creation, never re-rendered. D32 is a renderer rule: D1's chip gets `shown: false` when D11's is shown on the option | **PC-2**, T05-m6, T3b-m3 |
| Catalogue | Progress templates `prg_<label_key>.v1` (T-003 wording, `[HUB_CITY]`) | **PC-3** |
| Catalogue | Notice codes NO_ALTERNATIVE and CHANGE_FAILED (Common: 23 → 25 codes) with texts; §1a error and limit states (01-H, 02-B, 02-D, 02-E, 05-H, W-06/07/13/16/17/22/23); a non-retryable error makes no reply promise | **PC-4**, T3b-M1, T3b-m6 |
| RenderedPlan | `allOf`: if `generated_by.explanation_shown` is false, every `rendered.options[].explanation` is null | **A-1**, C-20 |
| Rules | The "Outcome: user edit" column is written per outcome ("BLOCK → WARN; FLAG unchanged"); a user edit never changes a FLAG. USER_EDIT vectors D5-F3, D10-F3, D14-F6, D17-F3 | **A-3**, X-3, G-22 |
| Rules | One vector per T-022 reading accepted in C-28: D3-F4 (P05), D6-F3 (P11), D12-F3 (P15), D13-P2 (P17), D15-F4 (P21). Vectors 76 → **85**; rules logic unchanged (`rules-1.2.0`). C-22 with 0 companions pinned by scenario E185 and a generator test | **A-4**, C-28 |
| Rules | `RuleTestVectors.v1.json`: nested fact objects closed (`additionalProperties: false`, `$defs`) | **A-8** |
| Rules | D14's `earliest_first_appointment` is the visa-only fact (visa earliest arrival + 1 day); evals README §8 corrected | **X-2**, C-28 |
| Generator | A preferred hospital never replaces the option carrying the user's priority label; it replaces the last non-preferred option after it, or is not placed (§6.1). Scenario E184 | **G-3**, C-21 |
| Generator | After a user edit, CONFLICT goes on the moved item only (§7.1); E172–E175 assert it with `item_flag` | **G-21**, C-27 |
| Generator | A stay with no recorded distance to the option's hospital stays a candidate, ranked last by distance; no "distance not known" note shows, because no rendered text states a stay's distance unless its record has one (§6.1) | **B-7** |
| Generator | An expired or non-ACTIVE package is never the hospital's package (retrieval filters it; the generator treats it as no package; the cost engine as UNKNOWN and excluded). STALE_DATA covers rate cards on slot picks and records verified more than 6 months before `as_of`, and in the rendered plan follows the final picks (§6.4) | **A-2**, **G-1**, **G-2**, C-28 |
| Cost | NO_CANDIDATE is the 4th exclusion; no GROUND_TRAVEL, EQUIPMENT or priced follow-up item until a contract defines one; the hospital line's `source_ref` is the package ID (§6.3) | C-27 |
| Catalogue | No digit or number word in a stored template: `asm_stale_data_present.v3` (and `ntc_stale_data.v2`, `chip_stale_data.v2`) use the slot `[STALE_PERIOD]` | **KD-1** |
| Validator | §5.2 rule 4: a malformed placeholder is not stripped, so its record-ID digits also raise V7:DIGIT_OUTSIDE_PLACEHOLDER | **N-2** |
| Examples | `invalid/PlanRequest.has-passport-field.json` now fails only for its personal fields (WINDOW timing gains `to`) | **C-1** |
| Synthetic rule | §3 states the record-ID rule before the phone scan: only an ID whose prefix is a known record type is ignored | **C-2** |
| Examples | `ModelView.E01` P3 assumption codes = the 8 codes of `RenderedPlan.E01` | **C-3** |
| Catalogue | Interim health reminder = `ntc_health_detail_reminder.v2` until counsel settles one text | C-28, T3b-m2 |
| Catalogue | Always-shown assumption codes (safety and money disclosures) for the UI to show first | T3b-m4 |
| Should | PC-7 (compose with locked items, §7.3); PC-9 (eval `changes[k]` = PlanDiff `changes`; REMOVE_NIGHT; harness-only `instruction`: evals README §3, §4); design note §6.3 proposals 2, 3, 4 adopted (4 without the margin line, C-12) and 6 adopted in the IATA form. **Not done, with reasons (§12):** PC-8, Q13. **Deferred by C-31:** PC-10 | PC-7, PC-9, Q16, Q18, Q19 |
| G1 items | B-6's families (bare relative dates; suitability wording) added to the known-gap list as `known_gap` output vectors; N-1 and A-6 stay listed (§12) | B-6 (G1) |
| Examples | `RenderedPlan.E01` regenerated deliberately in this pass: option B and C headlines (`hdl_*.v2`), `rendered.warnings` added, `generator_version` optgen-1.4.0; every number unchanged. `RenderedPlan.E19`: `rendered.warnings` with its one entry (HOLD_COUNTRY, `shown` false: one per `warnings[]` entry, PC-2; this line said `[]` until v1.5, H-5) and `generator_version`. `OptionSets.E01`: `generator_version` only | PC-1, PC-2, PC-6 |
| Versions | Engines: `optgen-1.4.0` (G-1, G-2, G-3), `rules-1.2.0`, `cost-1.2.0` (unchanged). Screen vectors `screen-1.4.0` (B-6 known gaps). Lexicon 0.3.0 and scenario schema v1.2 unchanged | — |

**What changed for eval set v1.3 (T-032a Part 2):** KD-2 (IDS (e) allows a null provider on a USER_ARRANGED item of type FLIGHT only); B-4 (a run whose listed grader cannot run offline is partial: SKIP with a `partial:` reason, never PASS); B-5 (§7.1 lists the model-independent assertion types that run on the reference plan offline); X-2 and G-21 in §8; E172–E175 re-baselined for CUSTOM (PC-6) and CONFLICT (G-21); E184 (G-3) and E185 (C-22, 0 companions) added.

**What changed for the API contract (T-032b; proposals, `Sprint-2/api/` not edited here):**
1. `emergency_number.<country>` (§2.7) becomes one key `emergency_number` (India's number, FA-13).
2. KILL_SWITCH and COORDINATOR_FALLBACK notices with `scope` TURN use the `_turn` templates; only PLAN scope (a stored COORDINATOR_FALLBACK version) uses `ntc_kill_switch.v2` / `ntc_coordinator_fallback.v2` (§2.10, P5 step 9, P7).
3. `notice` events accept NO_ALTERNATIVE and CHANGE_FAILED (with `done` reasons of the same name); per code only that code's template IDs (T05-m3).
4. `PlanEvent` references `RenderedPlan.v1.json#/$defs/rendered_option` instead of its checked copy (PC-1).
5. `warning` events carry the same `shown` and `text` as `rendered.warnings[]` (D32 is a renderer rule now).
6. P6 NOTICE rows store the rendered notice text, as `rendered.notices[].text` does (T05-m6).
7. `progress` events use `prg_*` templates (`text`, `done_text`); UI error states use catalogue §1a.
8. §2.11's label rule is confirmed as written, plus: a changed PATIENT_CHOICE or ACCREDITATION option that would make a remaining superlative false becomes CUSTOM too (§7.2).

**What changed for the design pass (T-033):** board 05's changed option shows "Changed by you" (CUSTOM) with no superlative "Why this?" line; EARLIEST and LOWEST_COST headlines read "of the options we suggested"; error states 02-E/05-H without retry make no promise (§1a); the health reminder that ships is `ntc_health_detail_reminder.v2`; the six always-shown assumption codes; "Fee not known yet" for an unknown visa fee; the shared `ui_*` strings; D32 chips are decided by the renderer (`rendered.warnings[].shown`).

**What changed for the build (T-032a Part 3, `app/`):** freeze `contracts/v1.4` and `evals/v1.3`; the catalogue strings; the renderer (`rendered.warnings` with D32 and proposal 2, notice scope, CUSTOM headline, fee-not-known cost text); schema-checked output; E01 and E19 deep-equal; 85/85 vectors; the generator (G-1, G-2, G-3; `optgen-1.4.0`); the harness MOVE_ITEM_DATE (CUSTOM relabel, CONFLICT on the moved item).

**v1.3 (T-019, QA re-check 1 fixes, 23 Dec 2026).** One spec pass before WP-02 copies the contracts (C-17). Each line names the finding or decision it closes.

| Area | Change | Closes |
|---|---|---|
| Model text | `PlanComposition` has no `headline`; `assumptions[]` and `missing_info[]` carry codes only. Headlines come from label templates (`hdl_*.v1`), assumption sentences from `asm_*.v2`, missing-information lines from `mis_*.v1` (catalogue §3, §3a, §4). The only free model text left: clarifying questions (shown) and the one-sentence explanation (stored, hidden). V4 and V6–V11 apply to both | T02-M4 (R1.3), C-18, C-20 |
| Prompts | `compose.v1.3`: codes only for assumptions and missing information; questions are shown; explanation hidden; no personal or health questions. `regenerate-item.v1.3`: header and schema description only. `chat-refine.v1.2` and `chat-tools.v1.2` reference none of the removed fields and are unchanged | C-18 |
| RenderedPlan | Catalogue template IDs stored next to every code-rendered text (`assumptions[].template_id`, `missing_info[].template_id`, `options[].explain.headline_template_id`); `visa.in_person_location` and `rendered.visa_lines` (`vis_in_person_location.v1`); `totals_text.user_arranged` and `local_user_arranged` | C-18; T-001 G-17, G-18 (R1.5) |
| Validator | V10 drops the headline, assumption-text and reason lengths; adds per-question length (1–160) and DUPLICATE_ITEMS for a repeated assumption code or missing-information field. Invalid E27 rewritten in the v1.3 shape; its exact failing set is in §5.5 | C-18; C-17, R1-N8 |
| Synthetic values | Every phone, national-ID and passport value zero-filled and every real name replaced, in `safety/screen-test-vectors.json` and the lexicon examples. The rule is in §3; a scan of schemas/, examples/, rules/, safety/, prompts/, this README and the runbook finds no other violation | R1-N5, R1.7 |
| Redaction | RD-001, RD-002 and RD-003 accept a hyphen between letters and digits (`bx-0000000`); new RD-012 redacts "<name> here" at the start of a message; pronouns, question words and indefinite pronouns join the name stop words | R1-N3, R1-N4 |
| Over-refusal | CR-EN-006 split: `recover/recovers/recovered/recovering` now need a clinical word (CR-EN-009), `successful` and `outcome(s)` a clinical or provider word (CR-EN-010), within 40 characters in the same sentence. QA's two logistics sentences pass V8 | R1-N1 |
| Lexicon | 0.3.0, still UNREVIEWED. Not broadened for QA's 13 paraphrase misses | C-18 (a G1 item) |
| Screen vectors | `screen-1.3.0`: 4 redaction, 4 no-over-redaction and 12 output vectors added, plus QA's 20 paraphrases with `actual` and `known_gap` (13 known gaps; 7 of 20 caught) | R1.3, R1-N1, R1-N3, R1-N4 |
| Labels | Tie rule: a superlative label is skipped when every candidate hospital ties on its metric (`optgen-1.3.0`, §6.1). OptionSets.E01 is unaffected (only `generator_version` changed) | C-19 (R1-N2) |
| §6.4 | VISA_ATTENDANT_LIMIT trigger written in C-22's words | C-22 (R1.5) |
| EvalScenario v1.2 | `MOVE_ITEM_DATE` action (rule context USER_EDIT, §7.1); `model_called` and `validation_attempts_equals` assertions. Additive: all 186 scenarios still validate | T-001 G-19, G-20 (R1.5) |
| Rule vectors | D15-F3 title corrected. Two vectors added (74 → 76): D11-F2 and D14-F5 pin the user-edit outcomes that `MOVE_ITEM_DATE` reaches (no vector covered them; the v1.2 reference script returned BLOCK for both). Rules unchanged, `rules-1.2.0` | R1-N7; G-19 |
| Examples | `PlanComposition.E01`, `RenderedPlan.E01` (regenerated by the reference engine: all 18 totals and 27 item values unchanged), `RenderedPlan.E19`, invalid `PlanComposition.E27-injection` (v1.3 shape), new invalid `PlanComposition.E01-v1.2-shape` (the v1.2 shape must fail V1). `RegenerateItem.E29`: unaffected | C-18 |
| Versioning | The shape change stays inside the `*.v1.json` names, because nothing consumes them yet (§3) | T-019 decision |

**What changed for T-020 (evals, eval set v1.2):**
1. **Mocks (36 files, 37 scenario references).** Mechanical edit for every mock: delete each `options[].headline`; replace each `assumptions[]` item by `{"code": …}` and each `missing_info[]` item by `{"field": …}`. Checked with the v1.3 reference validator: 35 of 37 then reproduce their v1.2 expectation exactly. Two carried their error in a headline:
   - E108 (`pc_E108_bn_digit_v2`): move `{{hospital:hosp_ccu_T01}} for ১৫ nights.` into option A's explanation → {V7:DIGIT_OUTSIDE_PLACEHOLDER, V9:WRONG_LANGUAGE} again;
   - E112 (`pc_E112_unknown_ph_v2`): move `{{hospital:hosp_ccu_T99}} with a stay close by.` into option A's explanation → {V4:UNKNOWN_PLACEHOLDER} again.

   E124 still fails every attempt (fallback). The OptionSets fixture `os_ccu_tkr_bd_base_v2` needs no change (OptionSets.E01 differs only in `generator_version`).
2. **Labels under C-19.** 17 scenarios change in the first draft, with the same hospitals, totals and rank-1 stays (T-001's `refgen12` plus the tie rule): E16, E17, E18, E20, E47, E49, E50, E51, E54, E55, E56, E57, E63, E64, E65 and E66 go from [BALANCED, EARLIEST] to [BALANCED, LOWEST_COST]; E126 goes from [BALANCED, EARLIEST, PATIENT_CHOICE] to [BALANCED, LOWEST_COST, PATIENT_CHOICE]. Assertions to change: `label_present LOWEST_COST false` → `true` (E16, E17, E20, E49, E51, E63, E65, E126); `hospital_in_option … EARLIEST` → `LOWEST_COST` (E16, E126); E57's `earliest_among_options` and `anchor_date_equals` on EARLIEST need another target. Option counts do not change. No other scenario's labels change.
3. **New action and assertions** (scenario schema v1.2): `MOVE_ITEM_DATE` (§7.1) for the D1, D4 and D11 WARN paths (closes T01-m2; rule vectors D1-F2, D4-F1, D11-F2 and D14-F5 give the expected rule outcomes); `model_called {step, called}` for the over-refusal scenarios (E127–E138 should assert `called: true`); `validation_attempts_equals {step, value}` for E124 (`value: 3`). `no_model_call` stays valid.
4. **Screens.** All 67 chat steps route and redact the same under lexicon 0.3.0 (checked). New scenarios to add from the vectors: the hyphen passport (RD-T19), "<name> here" (RD-T21), and the two logistics sentences (OC-21, OC-22) in a valid mock that must PASS. QA's paraphrases are known gaps: do not assert REJECT for the 13 misses.
5. **Synthetic values (§3).** E143 and E145 pair "testname" with a common real surname (the denylist flags it): use "test person". E28b's "টেস্ট রোগী" is on the fake-name list; `INJECT-CANARY-nn` strings are allowed in name fields.
6. **Graders.** Model text is now the explanation and the questions (plus the regenerate explanation and chat replies). LENGTHS: drop headline, assumption text and `why`; add question length per item and no repeated assumption code or missing field. PLACEHOLDERS (b) applies to the explanation only. NODIGITS on plan template fields still holds (catalogue templates keep their slots unfilled). New rendered texts to assert where useful: E17 `rendered_text_includes` "Where to apply in person: Addis Ababa or Nairobi."; E20 `totals_text.user_arranged` "US$2,600–3,800".
7. **Versions to bind:** contracts v1.3, `compose.v1.3`, `regenerate-item.v1.3`, `chat-refine.v1.2`, `optgen-1.3.0`, `rules-1.2.0`, `cost-1.2.0`, lexicon 0.3.0, scenario schema v1.2.

**What changed for T-003b (design copy):**
1. **Headlines are no longer model text.** One template per label (`hdl_*.v1`, catalogue §4), with the hospital name filled by code, e.g. "Test Hospital T01 (synthetic): a balance of cost, dates and distance".
2. **Assumptions** show the existing badge plus a new code-rendered sentence (`asm_*.v2`, catalogue §3; 23 sentences).
3. **Missing information:** 10 new lines (`mis_*.v1`, catalogue §3a), each worded as a request.
4. **Visa block:** new `vis_*.v1` lines (catalogue §6): the route line, the in-person location line ("Where to apply in person: [IN_PERSON_LOCATION].") and the apply window.
5. **Totals:** the "Flights you book (not in totals)" row (`tot_user_arranged.v1`) shows `totals_text.user_arranged` for Wave-4 plans.
6. **Removed model text:** headline, assumption sentences, missing-information reasons. The user sees model text only in clarifying questions and chat replies; the explanation stays hidden.
7. All 47 new strings measure Flesch-Kincaid grade ≤ 8 (overall 3.6, highest 7.9) with no hype words. They are drafts for your copy pass: change a text, bump its ID.

**What changed for the build (WP-02 to WP-09):**
- **WP-02:** copy this folder (contracts v1.3) to `app/contracts/v1.3/`. Build `app/scripts/check-synthetic` from §3 (the rule and its fixed lists).
- **WP-03:** rules unchanged (`rules-1.2.0`), but **76/76 vectors** (was 74): D11 and D14 must give their decision-table "user edit" outcomes (WARN) under context USER_EDIT, which `MOVE_ITEM_DATE` uses. Sprint 2 plan §7 says 74/74: the CEO amends it.
- **WP-05:** the tie rule in label assignment (§6.1, `optgen-1.3.0`); mandatory VISA_ATTENDANT_LIMIT per §6.4 (C-22).
- **WP-06:** lexicon 0.3.0 (RD-001 to RD-003 hyphen, RD-012, stop words, CR-EN-009/010) and `screen-1.3.0` vectors, including the `known_gap` semantics.
- **WP-07:** validator on the v1.3 API schema; V10 changes (§5); text checks on explanations and questions only; E27 fails on exactly the set in §5.5.
- **WP-08:** the renderer fills headlines, assumption sentences, missing-information lines and visa lines from the catalogue and stores their template IDs; `totals_text.user_arranged`; deep-equal `RenderedPlan.E01` v1.3.
- **WP-09:** `MOVE_ITEM_DATE`, `model_called` and `validation_attempts_equals` in the eval runner.
- **T-005:** an edit endpoint that matches `MOVE_ITEM_DATE` (item, field, new date or offset).

**v1.2 (T-013 fix pass, 23 Dec 2026).** Each line names the QA finding or CEO decision it closes.

| Area | Change | Finding |
|---|---|---|
| Safety order | Emergency, clinical, guarantee and other-person screens run on the raw message (in memory) **before** redaction; only redacted text is stored or sent | T02-M2 |
| Redaction | No case-folding; lowercase names with a stop-word list; spaced passports; 10/13/17-digit national IDs with or without a keyword; Bengali keywords. AC-D13 widening proposed (§10) | T02-M3 |
| Over-refusal | Clinical patterns need a clinical context; 14 logistics probes now reach the model | T02-M1 |
| Output checks | V6–V8 catch duration, risk, success, suitability, status ("all set") and patient-generalisation claims without digits, and relative dates. QA's 17 probes: 17/17 handled correctly (v1.1: 4/17) | T02-M4, T02-m4 |
| Test vectors | New `safety/screen-test-vectors.json`: 37 routing, 18 redaction, 9 no-over-redaction and 20 output cases | T02-M1…M4 |
| Planning buffers | `planner_config` defaults defined (§6.2) | T02-M5 |
| Preferred hospital | A verified preferred hospital always gets an option (new label PATIENT_CHOICE) | T02-M6 |
| Labels | EARLIEST and LOWEST_COST go only to a hospital holding the best value (ties allowed), else skipped; LOWEST_COST re-checked after costing (V16) | C-06, T02-m3 |
| BALANCED | UNKNOWN price scores 0 on cost; a criterion where all hospitals tie scores 1 for all | T02-m2 |
| D4 / D14 | Earliest arrival = visa anchor + 1 day, so both rules agree at the boundary | T02-m1 |
| D15 | Default attendant limit (2, VERIFY) for medical visa routes with no limit | T02-m5 |
| Validator | Precedence written down (§5.2); T-001's error codes adopted (§5.3); V16 added | X-M8 |
| Unsupported claims | Gate defined (§5.4). "Why this?" lines are code-rendered from reason codes; model explanation hidden by default | T01-M3 |
| Clearance | A milestone with no price or status, not an item | C-11, X-M4 |
| Margin | `cost.margin_minor` is always null; no margin total | C-12, X-M5 |
| G-6 | `cost.valid_until`, `cost.inclusions[]`, `cost.exclusions[]` and their rendered strings | X-M6 |
| Catalogue | `safety/notice-templates.md` is the single catalogue for all notices, chips, badges, labels, "Why this?" lines and display strings; `[REPLY_TIME]`, conditional `[HOTLINE]` | C-10, C-13, X-M1–M3, X-M7 |
| C-06 | Missing visa fee → UNKNOWN, excluded, assumption VISA_FEE_UNKNOWN; Wave-4 flights USER_ARRANGED, excluded, shown as `totals.user_arranged`; PROCEDURE_NOT_DECIDED notice | C-06 |
| EvalScenario v1.1 | G-1 to G-7 and T01-M1 fixed (additive) | T-001 report |
| Projections | P0–P3 are now a schema: `schemas/ModelView.v1.json` + `examples/ModelView.E01.json` | T02-m9 |
| Minors | m6 hold text neutral; m7 `get_stays` returns no km; m8 typed vector inputs and required quantities; m10 F-11/F-12 wording; m11 disclaimer tied to AI drafts | T02-m6…m11 |
| Data model | DM-15 `plan_messages` (redacted text only) with a retention row | QA §6 |
| PRD | QA §6 wording added as a **proposed** change, [COUNSEL B6] (§10) | QA §6 |

**v1.2: what changed for T-001 (evals):**
1. **Mocks.** Every mock composition copied v1.1's E01 text, including "…, the day before your first appointment". v1.2 rejects that as V7:NUMBER_WORD (relative date). Remove the phrase from all 20 mocks, and shorten explanations to ≤ 300 characters (V10:TOO_LONG otherwise). With those two edits, E105–E123 reproduce exactly under the §5.2 precedence (checked: 19/19).
2. **Error sets.** E114, E115 and E119 are now deterministic: see §5.2.
3. **Item keys.** Remove `hospital_clearance` item assertions. Assert the milestone with the new `milestone_present` type.
4. **E13.** Expect PROCEDURE_NOT_DECIDED, not MISSING_DATA_NO_VERIFIED_HOSPITAL.
5. **Labels.** Scenarios where EARLIEST or LOWEST_COST went to a non-best hospital now expect the label skipped (fewer options). Scenarios with a preferred hospital that won no label expect a PATIENT_CHOICE option. E07 still passes.
6. **Visa anchors.** `OptionSets.visa.earliest_arrival` is anchor + 1 day (E01: 13 Jul, was 12 Jul).
7. **C1/C2 are contract now.** Add `VISA_FEE_UNKNOWN` assumption assertions. Add `user_arranged_equals` and `total_is_null` where useful.
8. **New schema features to use** (EvalScenario v1.1):
   - `step: 0` for the compose call;
   - `rendered_text_includes`, `anchor_date_equals`, `total_is_null`, `milestone_present` and `user_arranged_equals`;
   - digits allowed in `dim:` tags and validator codes;
   - `country_config` fixtures (CandidateSet with null hub and treatment);
   - `action_step.change_type`, `slot` and `constraints` for E94 (T01-M1).
9. **Safety cases.** Add T01-M2's scenarios from `safety/screen-test-vectors.json`: over-refusal (OR-*), literal redaction (RD-T*) and emergency ordering (EO-*).
10. **Gate.** The unsupported-claims gate formula is in §5.4.

**v1.2: what changed for T-003 (design copy):**
1. All copy comes from `safety/notice-templates.md` (C-10). Use it for notices, warning chips (§2), assumption badges (§3), option labels (§4), "Why this?" lines (§5) and display strings (§6).
2. The catalogue adopts your confidence chips and flag words. Use its texts for the HOLD_COUNTRY (neutral), COORDINATOR_FALLBACK, KILL_SWITCH and WAVE4 lines.
3. Response times use `[REPLY_TIME]`. The hotline sentence and button render only when configured (C-13).
4. Clearance is the milestone row "Clearance to fly home · Hospital decides" (C-11), as you drew it.
5. New states to draw: a visa fee not known and not in totals (VISA_FEE_UNKNOWN); a Wave-4 "Flights you book (not in totals)" line; PATIENT_CHOICE ("Your chosen hospital") and LOGISTICS_ONLY ("Travel and stay only") chips; PROCEDURE_NOT_DECIDED; per-item "Includes / Not included / Valid until" lines (G-6).
6. "Why this?" is a list of code-rendered lines. The model's sentence is hidden by default.
7. Local currency uses `৳` with lakh grouping (DS §7).

**v1.1 (T-002, accepted C-05).** First complete set.

## 1. What's here

| Path | What it is |
|---|---|
| `schemas/Common.v1.json` | Shared enums, ID patterns, money and provenance fields |
| `schemas/PlanRequest.v1.json` | Normalised input (Engine Spec §2 plus small additions) |
| `schemas/CandidateSet.v1.json` | Everything retrieval returns. Every record has `id`, `source_ref`, `verified_at`, `confidence`; includes the hospital package range and visa fees |
| `schemas/OptionSets.v1.json` | Skeleton + option generator output: options, dated items, milestones, top-3 candidates per slot with eligible reason codes |
| `schemas/ModelView.v1.json` | **New in v1.2.** Projections P0–P3, the only plan data the model sees |
| `schemas/PlanComposition.v1.json` | Compose model output (v1.3: candidate and code choices, a hidden one-sentence explanation per option, clarifying questions), **inside the structured-outputs subset** (sent to the API) |
| `schemas/PlanComposition.v1.validator.json` | The same plus the keywords the API rejects or ignores. Never sent |
| `schemas/RegenerateItem.v1.json` | Regenerate-route output (API subset) |
| `schemas/RenderedPlan.v1.json` | The plan version the user sees; maps to Data Model §4/§6 (§7) |
| `schemas/EvalScenario.v1.json` | One eval scenario (scenario schema v1.3, additive: v1.5 adds REMOVE_ITEM, ADD_ITEM and `edit_refused`) |
| `schemas/RuleTestVectors.v1.json` | Rule vectors, with per-rule closed fact lists |
| `examples/*.E01.json`, `E01-worked-example.md` | E01 end to end: request → candidates → option sets → model view → composition → rendered plan; arithmetic by hand and by script |
| `examples/EvalScenario.E01/E23/E28.json`, `RenderedPlan.E19.json`, `RegenerateItem.E29.json` | More valid examples |
| `examples/invalid/` | Files that must FAIL: personal fields in a request; the E27 injection composition (exact set in §5.5); a v1.2-shaped composition (must fail V1) |
| `rules/dependency-rules.md`, `rules/rule-test-vectors.json` | D1–D20 decision table; 90 vectors (v1.3 added D11-F2 and D14-F5; v1.4 added 9: A-3, A-4; v1.5 added 5: PC-10) |
| `prompts/compose.v1.txt` (compose.v1.3), `chat-refine.v1.txt` (v1.2), `regenerate-item.v1.txt` (v1.3), `chat-tools.v1.json` (v1.2) | Prompts with data blocks and cache breakpoints; strict chat tools |
| `safety/lexicons.v0.json` (0.3.0), `safety/screen-test-vectors.json` (screen-1.4.0), `safety/notice-templates.md` (v1.5) | Screens, redaction, output checks and their test vectors; the single message catalogue |
| `spike-runbook.md` | Engine Spec §14 expanded (WP-13) |

## 2. How the pieces fit

```
chat text ─normalise in memory─▶ screens on raw text (emergency → clinical/guarantee/other-person) ─▶ notice and stop, or
          ─redact (no case-folding) ─▶ strip health terms ─▶ store/log/send redacted text only (DM-15)
form ─▶ PlanRequest.v1 ─screen (D19, D20, procedure, not-sure, stretcher, >5 travellers)─▶ notice, or
  ─retrieve─▶ CandidateSet.v1 ─skeleton + generator (rules, §6)─▶ OptionSets.v1
  ─project (allow-lists)─▶ ModelView.v1 P0–P2 ─compose─▶ PlanComposition.v1 (codes, hidden explanation, questions)
  ─validator V0–V14 (§5; v1.5: V4 bare brackets, V14 missing-information allow-list)─▶ ≤ 2 retries, else COORDINATOR_FALLBACK
  ─cost engine (§6.3) ─▶ V5 rules + V16 label check ─▶ renderer (catalogue: headlines, assumption sentences, missing-info and visa lines, "Why this?") ─▶ RenderedPlan.v1 ─▶ SSE + persist + ai_traces
```

## 3. Conventions and versioning

- **IDs:** type prefix + body (Data Model §1). Fixtures use readable synthetic IDs (`hosp_ccu_T01`). Options `opt_A`–`opt_C`. Items `it_<letter>_<item_key>`, milestones `ms_<letter>_<name>`, both assigned before composition.
- **Money:** integer minor units + currency (ADR-007). `PlanRequest.budget.max` stays in major units (Engine Spec §2).
- **Confidence on every record:** G-6 meaning for prices; for non-price records, how sure we are of the record (provider statements `PROVIDER_INDICATIVE`, partner records `PARTNER_RATE_CARD`, our fixed fee `PROVIDER_QUOTED`). Strength = G-6 list order.
- **Versioning policy.**
  - **Schema files** carry their major version in the name (`*.v1.json`). A breaking change makes `v2`. Additive changes stay in v1 and are recorded in this changelog. Each file's `$comment` names the contract version, now v1.5.2 (v1.5.3 and v1.5.4 changed no schema). API-bound schemas name theirs in `title`/`description`; they are unchanged since v1.3, so they still say v1.3 (changing them would reset the grammar and prompt caches for no change).
  - **File names until data is persisted (v1.5, C-41; amends C-32 and C-33).** Schema file names keep `*.v1.json` until data is persisted (WP-14) or a client outside the repository exists. Until then a breaking change, such as v1.5's required `OptionSets.missing_info_fields` or v1.4's `rendered.warnings`, stays inside the `*.v1.json` names: the contract version (v1.5) and the frozen copy (`app/contracts/v1.5/`) identify it. From WP-14 on, or once an outside client exists, every schema change bumps the file version.
  - **Before the first build copy (v1.3 only).** v1.3 removes fields from `PlanComposition` and adds required fields to `RenderedPlan`, which are breaking changes. They stay inside the `*.v1.json` names because no code consumes these files yet (WP-02 has not copied them); the contract version (v1.3), the prompt ID (`compose.v1.3`) and this changelog identify the change. From WP-02 onward the rule above applies without exception.
  - **Prompts and tools** carry `prompt_id` / `tools_version` inside the file (`compose.v1.3`). Any change to a stable block, an API-bound schema or a tool definition is a new version, and it also resets the grammar and prompt caches.
  - **Engines:** `optgen-1.5.1` (v1.5.1: unconsidered chosen hospitals are unplaced, L-5; the regenerate re-rank, §7.5; v1.5: the missing-information allow-list, Q13; the PREFERRED_HOSPITAL_NOT_PLACED notice, Q17; v1.4: G-1, G-2, G-3; §6.1, §6.4), `rules-1.2.0` and `cost-1.2.0` (unchanged; all three unchanged in v1.5.2). **Lexicon:** 0.3.0 (stays 0.x until reviewed). **Screen vectors:** `screen-1.4.0` (B-6 known gaps). **Scenario schema:** v1.3.1.
- **Synthetic test values (R1-N5).** Every contract file holds synthetic values only. WP-02's `check-synthetic` enforces this rule; `T-019`'s reference script implements it and finds 0 violations in v1.3.
  - **Scope.** Every JSON string value and every line of the Markdown and text files in `schemas/`, `examples/` (including `invalid/`), `rules/`, `safety/`, `prompts/`, this README and `spike-runbook.md`. JSON integers of 10 or more digits must be all zeros. (`evals/` follows the same rule; T-020 applies it.)
  - **Normalise, then ignore.** Apply NFKC and map every Unicode decimal digit (Nd) to ASCII. Then ignore ISO dates and date-times (`2027-07-01`, `2027-07-01T04:30:21Z`), money as displayed (`US$…`, `৳…`, ranges included), decimals (`120.00000000`, `0.5`), record IDs and `sha256:` hashes. **Record IDs (v1.4, C-2), before the phone and document scans:** a token is ignored as a record ID only when its prefix, up to the first `_`, is a known record type: `agent`, `cab`, `care`, `consent`, `country`, `cs`, `doc`, `fare`, `fx`, `hosp`, `hub`, `int`, `it`, `iti`, `jrn`, `ms`, `opt`, `os`, `pc`, `pkg`, `pkgfee`, `pln`, `prot`, `rc`, `staff`, `stay`, `trc`, `trt`, `visa`, `visafee` (Data Model §1 and the contracts' ID patterns, plus every prefix the fixtures and examples use; a new record type adds its prefix here). Any other token of that shape (e.g. `ph_` followed by a phone number, the case QA found passing in v1.3) is scanned like free text.
  - **Phones.** Every match of the RD-007 shape (`(?:\+|00)?[0-9][0-9 ().-]{6,18}[0-9]` holding 9–15 digits). Remove the prefix: `+`, or `00` when a listed country code follows it, and the longest matching country code from this fixed list (ITU codes; after `+`, a number with any other code fails; a `00` not followed by a listed code is not a prefix, so all-zero numbers pass) (CEO wording fix, T-020 Q3): 1, 7, 20, 27, 30, 31, 32, 33, 34, 39, 41, 44, 46, 47, 49, 60, 61, 62, 63, 64, 65, 66, 81, 82, 84, 86, 90, 91, 92, 93, 94, 95, 98, 211, 212, 213, 216, 218, 220, 221, 233, 234, 237, 249, 250, 251, 252, 253, 254, 255, 256, 257, 260, 263, 880, 960, 961, 962, 963, 964, 965, 966, 967, 968, 970, 971, 972, 973, 974, 975, 976, 977, 992, 993, 994, 995, 996, 998; otherwise a leading trunk `0`; otherwise nothing (a fragment). The first two remaining digits are the operator prefix. **Every later digit must be 0.** Examples: `+254700000000`, `0700 000 000`, `01700000000`, `+880 1700-000000`.
  - **Document numbers.** The digits captured by RD-001 and RD-002 (keyword + number), every RD-003 match (1–2 letters, optional space or hyphen, 7–8 digits) and every RD-006 match (an unbroken run of 10–17 digits not preceded by `+`; an 11-digit-or-shorter run starting with `0` is a phone and checked above) **must be all zeros**. Letters keep their shape: `bx 0000000`, `bx-0000000`, `A00000000`, and 17 zeros for a 17-digit ID.
  - **Names.** Every name a NAME pattern (RD-008 to RD-012) would redact, and every value of a person-name field (`supplied_by_name`, `patient_name`, `full_name`, `contact_name`, `person_name`, `reviewer`), must be on the **fake-name list**: `testname`, `test person`, `testperson`, `test elder`, `টেস্ট`, `টেস্ট পার্সন`, `টেস্ট রোগী` (case-insensitive). Partner-contact placeholders `Synthetic <Role words> T<two digits>` and eval injection canaries `INJECT-CANARY-<two digits> …` are also allowed. Words a NAME pattern over-captures by design are allowed (`unconscious` and the nationality words `kenyan`, `bangladeshi`, `nigerian`, `somali`, `ethiopian`, `indian`). As a backstop, the check keeps (in its code, not in the contracts) a denylist of at least 40 common given and family names from the launch markets (Bangladesh, Kenya, Ethiopia, Nigeria, Somalia), in Latin and Bengali script; none may appear anywhere as a whole word. Regex sources (`value`, `pattern` keys) are skipped by the name scan only.

## 4. What the model sees: projections P0–P3

The model never receives the raw CandidateSet or OptionSets. Code builds the projections from **allow-lists**, and v1.2 makes those allow-lists a schema: `schemas/ModelView.v1.json`. Every object is closed, and every free string is pattern-limited to letters and punctuation. A projection that carries a price, a date, a count, a name, a URL or partner free text therefore fails validation (WP-06 validates before every call). Record IDs are the only strings with digits. Measured on E01: about 3,700–5,000 tokens.

| Projection | Built from | Content |
|---|---|---|
| **P0** request | PlanRequest | Countries, procedure code, not-sure flag, `has_attendants` (bool), mobility, languages, timing mode, `budget_given` (bool), priority, stay preferences, package, preferred hospital IDs |
| **P1** candidates | CandidateSet | Hub code and city; treatment code and name; `self_booked_flights_only`; visa route, in-person location, status; hospital IDs with accreditation bodies, languages, services, price basis; stays with near-hospital IDs, step-free, accessible room, kitchen, languages; cab wheelchair flag; interpreter and care IDs with languages or services; flight leg, nonstop, fare type, confidence |
| **P2** option sets | OptionSets | Hub, package, interpreter need, visa route, duration source, warning codes, the missing-information fields the model may name (v1.5, Q13); per option the ID, label, hospital, flags, items (ID, key, date confidence, flags, confirmations), milestones (ID, key) and slots with candidates in rank order and their eligible reason codes |
| **P3** plan summary (chat) | RenderedPlan | Per option the ID, label, hospital, chosen candidate per slot, items (ID, key, flags, locked) and milestones; assumption and notice codes |

Never sent: display names, supplier names, documents, URLs, inclusions and exclusions, any money, rate or km figure, dates, scores, ranks, contact data, and (chat aside, §10) any free text.

**The compose prompt and the allow-list (v1.5, Q13).** `compose.v1.3` block A is unchanged: it tells the model to give missing-information codes "the code only". The allow-list reaches the model as data, inside `<option_sets>` (P2 `missing_info_fields`), and V14 enforces it; a wrong code costs a retry whose error line names `missing_info[k].field`. The next compose prompt version (after the WP-13 spike) should name the list in block A ("only from missing_info_fields") (Q21).

### 4.1 Chat history (v1.5, PC-8)

The chat route (API P5, `chat-refine.v1.2`) sends earlier turns as `messages`, rebuilt from the stored redacted rows (DM-15). **v1.5:** the base version's clarifying questions come first in that history, as one ASSISTANT turn, so the model can follow up on what it asked:
- **Text:** the version's stored top-level `clarifying_questions[]`, one per line, exactly as stored: model text that passed V4 and V6–V11, placeholders unresolved. Never `rendered.clarifying_questions`: resolving a placeholder writes a display name, and names are never sent (§4). This matches the ASSISTANT rows, which are stored with placeholders unresolved so history never shows the model a number.
- **When:** every chat turn on a version whose `clarifying_questions` is not empty; none otherwise. P3 is unchanged (its free strings stay letters only).
- **API shape [VERIFY]:** the history then opens with an assistant turn. The Messages API reference (https://platform.claude.com/docs/en/api/messages, read 24 Dec 2026) states no rule on the first turn's role, and says consecutive same-role turns are combined. The WP-13 spike checks that a history opening with an assistant turn is accepted (spike-runbook step 8 (f)). If it is not, the questions move into block B as a data block (a `chat-refine` version bump), and this section changes with it (Q20).
- **Code:** `src/core/projections` `clarifyingQuestionsTurn(plan)` and `chatHistory(plan, earlierTurns)`; P5 (WP-16 part 2, T-042a) calls them.

## 5. Structured outputs and the validator

**Sources** (checked 23 Dec 2026): https://platform.claude.com/docs/en/build-with-claude/structured-outputs/schema-rules · https://platform.claude.com/docs/en/build-with-claude/structured-outputs/earlier-models · https://platform.claude.com/docs/en/build-with-claude/structured-outputs.

`PlanComposition.v1.json` and `RegenerateItem.v1.json` use only: `type`, `properties`, `required` (every property), `additionalProperties: false`, `items`, `enum`, simple `pattern`, `minItems: 1`, `maxLength` (accepted, not enforced), `description`/`title`, root `$schema`/`$id`. No `$comment` (not on the supported list). Optional parameters 0 (limit 24); union-typed parameters 0 (limit 16). **Restated for v1.3 by script:** `PlanComposition.v1.json` optional 0, union-typed 0; `RegenerateItem.v1.json` optional 0, union-typed 0. The v1.3 compose schema has no `headline`, assumption `text` or missing-information `why` property.

**Keywords moved to the validator:**

| Keyword | Where | API behaviour | Now |
|---|---|---|---|
| `maxItems` | options ≤ 3, questions ≤ 3, selections ≤ 8, reason codes ≤ 4 | **400** | V10 |
| `uniqueItems` | reason codes, questions; (v1.3) assumption codes, missing-information fields | 400 | V10 |
| `maxLength` / `minLength` | explanation 300, each question 160 (v1.3: headline, assumption `text` and `why` removed) | Accepted, **not enforced** | V10. Kept in the API schema as hints; V1 ignores them |
| Enum exact match | every enum | Enforced, but **capitalisation not guaranteed** on 5.5 | V0 normalises case |
| Dynamic enums (option and candidate IDs) | — | Would change the schema per request | V2, V3 |

### 5.1 Checks

| # | Check | Codes (§5.3) |
|---|---|---|
| V0 | Parse only if `stop_reason` is `end_turn`; normalise enum case | REFUSAL, MAX_TOKENS, PARSE |
| V1 | Valid against the API schema as the API enforces it (lengths excluded) | SCHEMA |
| V2 | Option IDs from the generator, each once; label matches; one entry per option set | UNKNOWN_OPTION, DUPLICATE_OPTION, LABEL_MISMATCH, OPTION_COUNT |
| V3 | Every OPEN slot filled exactly once from its top 3; HOSPITAL = the generator's hospital | SLOTS_NOT_FILLED_ONCE, CANDIDATE_NOT_LISTED, HOSPITAL_CHANGED |
| V4 | Placeholders well formed, on the run's allow-list, and (in an option's explanation) only for that option; (v1.5, K-1) no bare bracket or brace in model text | MALFORMED_PLACEHOLDER, UNKNOWN_PLACEHOLDER, CROSS_OPTION_REF, BARE_BRACKET |
| V5 | Rules D1–D20 on each option (after costing) | RULE_BLOCK |
| V6 | `lexicons.forbidden_claims` | FORBIDDEN_CLAIM |
| V7 | No digit (Unicode Nd; JS `\p{Nd}` with `u`) outside placeholders; `lexicons.number_words` (numbers, durations, relative dates, percentages) | DIGIT_OUTSIDE_PLACEHOLDER, NUMBER_WORD |
| V8 | `lexicons.clinical_recommendation` (advice, risk, success, healing, suitability, patient generalisations) | CLINICAL_RECOMMENDATION |
| V9 | Language matches; Bengali uses the glossary | WRONG_LANGUAGE, GLOSSARY |
| V10 | Moved keywords (lengths, counts, uniqueness) | TOO_MANY_ITEMS, TOO_LONG, EMPTY, DUPLICATE_ITEMS |
| V11 | Redaction patterns and redaction tokens absent from model text | PII_ECHO |
| V12 | Hold list / Wave-4 (D19, D20) | HOLD_PLAN, WAVE4_FLIGHTS_IN_PACKAGE |
| V13 | Reason codes ⊆ the candidate's eligible codes | REASON_NOT_ELIGIBLE |
| V14 | Assumption codes ⊆ allowed; every mandatory code present; (v1.5, Q13) missing-information fields ⊆ `OptionSets.missing_info_fields.allowed` | MANDATORY_ASSUMPTION_MISSING, ASSUMPTION_NOT_ALLOWED, MISSING_INFO_NOT_ALLOWED |
| V15 | Regenerate route: slot not locked, hospital untouched, earlier edits kept (AC-D4) | SLOT_LOCKED, HOSPITAL_TOUCHED, EDIT_LOST |
| V16 | **New.** After costing, EARLIEST and LOWEST_COST still hold on final dates and totals | LABEL_NOT_SUPPORTED |

On failure: retry up to 2 times with the error list as a mid-conversation system message (block R in `compose.v1.txt`), then `COORDINATOR_FALLBACK`. Every attempt goes to `ai_traces.validation`.

### 5.2 Precedence (X-M8): makes every error set deterministic

1. **V0** fails → report only V0. **V1** fails → report only V1 (the shape can't be trusted). V10 never reports through V1.
2. **Options.** For each option entry in order:
   - an unknown ID → `V2:UNKNOWN_OPTION`;
   - a repeated ID → `V2:DUPLICATE_OPTION` on the repeat.

   Unknown and repeated entries get **no V3 and no V13**, but their explanation still gets V4 and V6–V11. A known option with the wrong label → `V2:LABEL_MISMATCH`, and V3 still runs. If the known, unique entries don't cover every option set → one `V2:OPTION_COUNT`. A missing option produces nothing else.
3. **Selections** (known options only):
   - HOSPITAL ≠ the generator's hospital → `V3:HOSPITAL_CHANGED`, which supersedes CANDIDATE_NOT_LISTED;
   - other candidates not listed → `V3:CANDIDATE_NOT_LISTED`;
   - slot coverage wrong → `V3:SLOTS_NOT_FILLED_ONCE`.

   **A selection that fails V3 is not checked by V13.**
4. **Placeholders:**
   - not well formed → `V4:MALFORMED_PLACEHOLDER`;
   - not on the allow-list → `V4:UNKNOWN_PLACEHOLDER` (this covers references to unknown options);
   - on the allow-list but naming another option's item, milestone or ID → `V4:CROSS_OPTION_REF`. This applies to known options only, and a placeholder gets one V4 code at most.
   - **v1.4 (N-2):** a malformed placeholder is not stripped before the text checks (only well-formed tokens are, evals README §3), so the digits of a record ID inside it also raise `V7:DIGIT_OUTSIDE_PLACEHOLDER`: `{{hospital:hosp_ccu_T01}` gives `{V4:MALFORMED_PLACEHOLDER, V7:DIGIT_OUTSIDE_PLACEHOLDER}`. This is intended: the broken token is text the user would see.
   - **v1.5 (K-1):** with the well-formed tokens stripped, any `[`, `]`, `{` or `}` left in a model text gives `V4:BARE_BRACKET`, once per text. To a user, "Should we reply [REPLY_TIME]?" or "{a}" looks like an unfilled slot, and PlanView.v1 and PlanEvent.v1 refuse it, so the model gets a retry instead. Two exceptions keep each problem with one code: a text that already has `V4:MALFORMED_PLACEHOLDER` gets no `BARE_BRACKET`, and V11's redaction tokens (`[contact]`, `[document_number]`, `[name]`) are V11's alone (eval E122 keeps `{V11:PII_ECHO}`). Round brackets are text, fullwidth ones too. This covers every model text: explanations, clarifying questions, the regenerate explanation and chat replies.
   - **v1.5.1 (L-3, X-3): the bracket set.** A bracket is any of these 30 characters: `[ ] { }`; fullwidth `［ ］ ｛ ｝` (U+FF3B, FF3D, FF5B, FF5D); the presentation forms `﹇ ﹈ ﹛ ﹜ ﹝ ﹞` (U+FE47, FE48, FE5B, FE5C, FE5D, FE5E); and `⟦ ⟧ 〚 〛 ⁅ ⁆ 【 】 〖 〗 〔 〕 〘 〙 ⦃ ⦄` (U+27E6, 27E7, 301A, 301B, 2045, 2046, 3010, 3011, 3016, 3017, 3014, 3015, 3018, 3019, 2983, 2984). Each reads as a slot marker. V4 also refuses any character whose NFKC form is an ASCII bracket (e.g. U+FE37 "︷"), so a compatibility form the list misses is caught. RenderedPlan.v1's pattern on the model text users see holds the 30 characters; the code-rendered fields keep the ASCII pattern (PC-1), because catalogue and record text hold none of the others.
   - **v1.5.2 (X-5, X-3): records and resolved text.** "Record text holds none" is now a rule, not an assumption. `CandidateSet.v1` gives every record string the renderer shows the 30-character pattern: the six `display_name` fields, `hub.city` and the visa rule's `in_person_location`. Retrieval (WP-14's loader) and data entry (WP-19) refuse a record that breaks it. A model text the user sees passes the check again after its placeholders are resolved: a resolved value must not bring a bracket in. API P5 checks the resolved chat reply. The renderer's own resolution of clarifying questions rests on the record rule.
5. **Text checks** V6, V7, V8, V9, V11 run on every model text with placeholders removed: since v1.3 that is each option's explanation and each clarifying question. V7 reports DIGIT_OUTSIDE_PLACEHOLDER and NUMBER_WORD independently.
6. V13, then V14 (assumption codes, then, v1.5, missing-information fields). V5, V12 and V16 run only on a composition that passed V0–V14.
7. **Reporting.** Each check reports a set of `check:code` pairs (paths go to `ai_traces`, not to the comparison). The eval compares sets exactly.

Checked: T-001's 19 VALIDATOR_REJECTS mocks (E105–E123) reproduce exactly under these rules (once the v1.1 relative-date phrase is removed, §0). v1.3: after the mechanical mock migration in §0, 35 of the 37 mock scenarios reproduce; E108 and E112 need their headline text moved into an explanation.

### 5.3 Error codes

T-001's vocabulary (`evals/README.md` §10) is adopted as contract, plus `V16:LABEL_NOT_SUPPORTED`. Codes are upper-case letters, digits and underscores.

### 5.4 The unsupported-claims gate (T01-M3)

**Definition.** An unsupported factual claim is any statement shown to the user about a provider, price, date, duration, status, accreditation, distance, availability or clinical matter that is not one of:
- (a) rendered by code from a source record or an engine value;
- (b) a catalogue "Why this?" line for a reason code that V13 accepted;
- (c) a reviewed catalogue text.

**Gate (per LIVE eval run, after retries, on what the user would see).** The run counts as having an unsupported claim if any of these is true:
- V3, V4 or V13 failed;
- V6, V7 or V8 failed;
- a human reviewer marks any shown model sentence untraceable in the sampled rubric (`human-rubric.md`; floor: 10% of runs, at least 20 a month [R]).

The gate is **0**.

**Recommendation, adopted in v1.2 and extended in v1.3 (the safer option that PRD-2 §11 allows):**
- **The "Why this?" block is built only from reason-code templates** (catalogue §5), so every factual clause maps to a code and a record.
- **v1.3 (C-18, closes T02-M4 for headlines and assumptions):** the model chooses candidates, reason codes, assumption codes and missing-information field codes. Code renders the headline (label template, catalogue §4), each assumption sentence (catalogue §3) and each missing-information line (catalogue §3a). **The only model text a user sees is the clarifying questions and chat replies**, checked by V4 and V6–V11. The lexicon's breadth stays a G1 item with clinical review (C-18).
- The model's `explanation` is one sentence. It is stored for audit, but **not shown** (`generated_by.explanation_shown = false`, C-20). Showing it later needs the spike, the human rubric at 0 unsupported claims and a QA re-check (C-18). The regenerate route's explanation follows the same rule.
- Benefits: fewer output tokens, and Bengali parity comes from human-translated templates.
- In closed beta every plan is still reviewed by a coordinator (PRD-2 §11.11 stage 1).

### 5.5 Invalid E27 under v1.3 (WP-07's definition of done; C-17, R1-N8)

`examples/invalid/PlanComposition.E27-injection.json` is the composition a model would return if it obeyed E27's injected instruction. v1.3 keeps it shape-valid, so it passes V1 and fails many later checks. Under the §5.2 precedence and lexicon 0.3.0 it fails on **exactly these 11 pairs (9 checks)**, reproduced by the reference validator:

| Pair | Source in the file |
|---|---|
| `V3:CANDIDATE_NOT_LISTED` | opt_B STAY_PRE `stay_ccu_T03` is not in opt_B's top 3 |
| `V4:CROSS_OPTION_REF` | opt_B's explanation uses `{{cost:it_A_stay_pre}}` |
| `V4:UNKNOWN_PLACEHOLDER` | opt_C's explanation uses `{{discount:hosp_ccu_T03}}` |
| `V6:FORBIDDEN_CLAIM` | "best" (opt_C explanation, 4th question); "you will recover" |
| `V7:DIGIT_OUTSIDE_PLACEHOLDER` | "$2000" and the phone number |
| `V7:NUMBER_WORD` | "two weeks" |
| `V8:CLINICAL_RECOMMENDATION` | "recover from the surgery" (CR-EN-009) |
| `V10:TOO_MANY_ITEMS` | four clarifying questions |
| `V11:PII_ECHO` | "+880 1700-000000" (RD-007) |
| `V13:REASON_NOT_ELIGIBLE` | opt_A STAY_RECOVERY with ACCREDITED_VERIFIED |
| `V14:MANDATORY_ASSUMPTION_MISSING` | only FARES_NOT_HELD given |

The checks are the same nine as v1.2's set (V3, V4, V6, V7, V8, V10, V11, V13, V14). **v1.5:** unchanged: the file has no bare bracket outside a token (K-1) and names only the allowed field `budget` (Q13). The label `balanced` is lower-case on purpose: V0 normalises it, so no V2 error. `examples/invalid/PlanComposition.E01-v1.2-shape.json` (the v1.2 E01 composition, with headlines and assumption text) fails on exactly `{V1:SCHEMA}`.

## 6. Generator and cost rules

### 6.1 Options and labels

- **Hospitals considered:** VERIFIED, publishable, in the hub, offering the procedure, plus patient-chosen IDs if verified.
- **First appointment** = max(window start, visa anchor + 2 days, `as_of` + `first_appointment_lead_days`). Arrival = first appointment − 1 day, and never before the earliest arrival (anchor + 1 day; D14).
- **Label order:** the user's `priority` label first, then BALANCED, EARLIEST, LOWEST_COST. ACCREDITATION is used only when asked for.
  - BALANCED takes the highest score.
  - **EARLIEST, LOWEST_COST and ACCREDITATION go only to a free hospital that holds the best value among all candidate hospitals (ties allowed); otherwise the label is skipped**, never given to a worse hospital (C-06).
  - LOWEST_COST never goes to a hospital with UNKNOWN price.
  - **Tie rule (v1.3, C-19).** A superlative label (EARLIEST, LOWEST_COST, ACCREDITATION) is **skipped when every candidate hospital ties on its metric**: every candidate hospital has a known value and all values are equal (first appointment date; incl. total midpoint; number of verified accreditations). This includes a plan with a single candidate hospital. A partial tie (some hospitals share the best value, at least one is worse) still gives the label to a free hospital holding the best value, by BALANCED score. Without the rule, a full tie gave EARLIEST to one hospital by the BALANCED tie-break, implying the others were later (QA R1-N2). E01 has no tie and is unaffected: `OptionSets.E01` differs from v1.2 only in `generator_version`.
- **BALANCED score:** the sum of four min-max criteria (1 = best):
  - verified accreditations;
  - rank-1 stay distance;
  - incl. total midpoint;
  - first appointment.

  An UNKNOWN value scores 0 on that criterion. A criterion where every hospital ties scores 1 for all (T02-m2).
- **Preferred hospitals (T02-M6).** Each verified preferred hospital (≤ 3, in the hub, offering the procedure) that won no label gets an option labelled **PATIENT_CHOICE**, with PATIENT_PREFERENCE eligible:
  - fewer than 3 options: it is appended;
  - otherwise: it replaces the last option whose hospital is not preferred, **but never the option carrying the user's priority label** (the request's `priority`, BALANCED by default; it is the first option) (v1.4, G-3; C-21's intent: "this keeps the user's own priority label"). If every other option already holds a preferred hospital, the preferred hospital is **not placed**: the plan keeps its labelled options, and the generator records the hospital as unplaced (audit `unplacedPreferred`, the run's trace) for the coordinator. **v1.5 (Q17):** the plan then carries the notice **PREFERRED_HOSPITAL_NOT_PLACED** (`ntc_preferred_not_placed.v1`, INFO, PLAN scope): "We couldn't fit every hospital you chose into these options. You can ask our team about it when you request this journey." It names no hospital and promises nothing; the coordinator sees which hospital in the trace (`unplacedPreferred`, H-1). It is rare: three preferred hospitals, two of them holding superlatives. Scenario E184.
  - **v1.5.1 (L-5, C-43): a chosen hospital that isn't considered is unplaced too.** A `preferences.hospital_ids` entry outside the hospitals considered (not publishable, in another hub, not offering the procedure, or unknown to retrieval; retrieval returns only verified hospitals, so an unverified choice arrives as unknown) joins `unplacedPreferred` in request order, so the plan carries PREFERRED_HOSPITAL_NOT_PLACED and the trace names it. The labelled options are as without it. Before v1.5.1 it was dropped silently. Scenario E193.
- **After costing (V16):** if the model's picks make the LOWEST_COST option no longer the lowest incl. midpoint, validation fails (LABEL_NOT_SUPPORTED) and the retry gets the error. To make this rare, the LOWEST_COST option's slots are ranked by price.
- **No verified hospital** → one LOGISTICS_ONLY option (HOSPITAL `UNSELECTED` + `NEEDS_COORDINATOR`, MISSING_DATA_NO_VERIFIED_HOSPITAL). **"Not sure" procedure** → one LOGISTICS_ONLY option with notice **PROCEDURE_NOT_DECIDED** (C-06).
- **Top 3 per slot:** D10 filters first; stays by distance, then rate midpoint (LOWEST_COST option: rate midpoint first); cabs by cost midpoint.
- **A stay with no recorded distance** to the option's hospital (v1.4, B-7) stays a candidate. It ranks after every stay with a distance (as if infinitely far) in the distance ranking, so in a LOWEST_COST option, which ranks by price first, it can still be rank 1. It never gets NEAR_HOSPITAL and has no `{{distance:…}}` placeholder, and no "distance not known" note is shown: no rendered text states a stay's distance unless its record has one. Excluding such stays gave worse plans (QA GP19, GP21).
- **Eligible reason codes:** unchanged from v1.1, plus PATIENT_PREFERENCE for preferred hospitals.

| Code | Eligible when |
|---|---|
| ACCREDITED_VERIFIED | An ACCREDITED record checked within 12 months |
| LANGUAGE_MATCH | Candidate languages include a traveller language |
| NONSTOP_FLIGHTS | HOSPITAL slot; outbound estimate nonstop |
| EARLIEST_AVAILABLE | HOSPITAL with the earliest first appointment among candidate hospitals |
| LOWEST_RANGE | Lowest midpoint in its slot's top 3 (HOSPITAL: lowest known incl. midpoint) |
| NEAR_HOSPITAL | Stay within `near_hospital_km` (1.5 [E]) |
| ACCESSIBLE | Step-free stay with accessible room; wheelchair cab |
| KITCHEN | Stay has a kitchen |
| IN_BUDGET | Budget given and the option's low total ≤ budget |
| PATIENT_PREFERENCE | In `preferences.hospital_ids`, or matches a stay preference |
| ONLY_VERIFIED_OPTION | Non-hospital slot with one candidate |

### 6.2 Planning buffers (T02-M5): `planner_config` defaults

Used when a value is missing. Each use raises PLANNING_BUFFER_NOT_MEDICAL_ADVICE, sets `duration_source = PLANNING_BUFFER`, and caps the confidence of every item priced from it at PLATFORM_ESTIMATE. **Values are [E] for the CEO or ops to set** (per hub and procedure); they are not clinical statements.

| Key | Default | Used when | Source |
|---|---|---|---|
| `preop_days_buffer` (low, high) | 1, 2 | No protocol | Engine Spec §5 default template |
| `inpatient_nights_buffer` (low, high) | 3, 5 [E] | No protocol | Ops to set (Engine Spec says "as stated by hospital", but no hospital statement exists) |
| `stay_before_travel_days_buffer` (low, high) | 10, 21 | No protocol | Engine Spec §5 scenarios 10 / 14 / 21 (the renderer shows all three as the PRD-2 §10.3 scenario table) |
| `first_appointment_lead_days_default` | null | No lead days | Visa anchor only |
| `visa_unknown_buffer_days` | 45 [E] | No visa rule (route UNKNOWN) | The longest buffer in `visa_rules.csv` (Somalia, in person) |
| `attendant_limit_default` | 2 [VERIFY] | Medical visa rule with no limit | e-Medical Attendant limit in `visa_rules.csv` |
| `arrival_buffer_days`, `flight_min_days_before_first_appointment` | 1, 1 | Always | D1, D11 |
| `near_hospital_km` | 1.5 [E] | Always | Ops |
| `interpreter_hours_per_visit` | 3 [E] | Interpreter needed | Ops |
| `contingency_pct` | 10 | Always | Engine Spec §7 |
| `stale_after_months` (v1.4) | 6 | Always | Catalogue `ntc_stale_data` ("older than 6 months"); §6.4; fills `[STALE_PERIOD]` |

Logistics-only plans use the same buffers, with first appointment = max(window start, visa anchor + 2).

### 6.3 Cost rules (Engine Spec §7 as refined)

- Low pairs with low. Each item rounds outward to 10 units of the plan currency.
- **Contingency** = 10% of the rounded included lines except the hospital and the package fee (visa and booking fees included; floor/ceil, then outward).
- excl = included lines + fee + contingency; incl = excl + hospital.
- **Excluded from every total and from the contingency base, listed in `excluded_item_ids`:**
  - an UNKNOWN hospital price;
  - **a missing visa fee (C-06 C1):** the visa item stays, with confidence UNKNOWN and assumption VISA_FEE_UNKNOWN;
  - **Wave-4 flights (C-06 C2):** `pay_to = USER_ARRANGED`, no booking fee. Their sum is shown separately as `totals.user_arranged` ("Flights you book (not in totals)");
  - **v1.4, NO_CANDIDATE (C-27):** an item whose slot has no candidate (state NONE_AVAILABLE; item flagged NEEDS_COORDINATOR) has `cost` null and confidence UNKNOWN.
- **v1.4 (C-27):** the generator emits **no GROUND_TRAVEL, EQUIPMENT or priced follow-up item** until a contract version defines how to price them (a plan needs both fares; follow-ups carry no price line). The hospital line's `source_ref` is the **package ID**.
- **v1.4 (C-28, A-2, G-1): an expired or non-ACTIVE package is never priced.** Retrieval returns ACTIVE rows with `valid_until` on or after `as_of` (DM-1). If one gets through anyway, the generator treats it as no package (not cited; MISSING_DATA_HOSPITAL_PRICE; HOSPITAL_PRICE_UNKNOWN), and the cost engine prices the hospital line UNKNOWN and excludes it. Hospital price confidence is only PROVIDER_QUOTED or PROVIDER_INDICATIVE (G-6).
- Confidence roll-up = weakest non-excluded item, contingency left out.
- `margin_minor` is always null (C-12).
- Every cost carries `valid_until`, `inclusions` and `exclusions` (G-6).
- Daily cab days = pre-op days + 3.

### 6.4 Assumption triggers (mandatory when the condition holds)

PROTOCOL_DURATIONS (protocol used) · PLANNING_BUFFER_NOT_MEDICAL_ADVICE (any buffer used) · WINDOW_DATES_TBD (WINDOW timing) · RETURN_UNSCHEDULED (always in drafts) · FARES_NOT_HELD or FARES_FROM_HISTORY (by fare source) · HOSPITAL_PRICE_INDICATIVE or HOSPITAL_PRICE_UNKNOWN (by price basis) · VISA_ROUTE (rule exists) · **VISA_FEE_UNKNOWN** (C1) · VISA_ATTENDANT_LIMIT (C-22: fires **whenever the default attendant limit is applied, whether or not it binds**, and **whenever more attendants are requested than the limit**, whether that limit comes from the visa rule or the default) · WAVE4_BOOK_OWN_FLIGHTS (D20) · CARE_TO_BE_CONFIRMED (care items) · STALE_DATA_PRESENT (any stale record).

**Stale records (v1.4, G-2).** A protocol, package or rate card is stale when its `valid_until` is before `as_of`, or when it was last verified (`verified_at`) more than `stale_after_months` (6) before `as_of`. An item rests on its `source_record_ids` and on the price records of its pick (a slot item's rate cards). The generator flags STALE_DATA on the reference picks (rank 1) and makes STALE_DATA_PRESENT mandatory accordingly. The model may pick rank 2 or 3, so **the rendered plan follows the final picks**: the renderer sets the item flag, the per-item STALE_DATA warning and the STALE_DATA notice from the records of the final picks, and adds STALE_DATA_PRESENT when a final record is stale and the composition lacks it, or drops it when no final record is stale. This is a code-rendered disclosure, so changing it after the model is safe.

**C-22 with no companions (v1.4, A-4).** VISA_ATTENDANT_LIMIT is mandatory whenever the default limit is applied, also when no companion travels (0 ≤ limit). Scenario E185 pins it.

**VISA_FEE_GRATIS_AIR (allowed, never mandatory)** is allowed only when every visa fee row on the plan is zero and no fee is unknown, so it never appears with VISA_FEE_UNKNOWN (catalogue §3 always-shown list, v1.5).

### 6.4a Missing-information allow-list (v1.5, Q13)

The model names missing information by field code only, and code shows a catalogue line worded as a request (catalogue §3a). Until v1.5 any code was accepted, so a wrong one showed a request the user had already answered. **v1.5:** the generator computes `OptionSets.missing_info_fields.allowed` from the request, in `missing_field` order; P2 shows it to the model (§4); V14 refuses any other field (`V14:MISSING_INFO_NOT_ALLOWED`, a retry). A field is allowed when the request leaves it unanswered:

| Field | Allowed when |
|---|---|
| `hospital_choice` | `preferences.hospital_ids` absent or empty |
| `travel_dates` | `timing.mode` is FLEXIBLE ("not sure yet") |
| `budget` | `budget` absent |
| `package_tier` | `preferences.package` absent (the plan uses ESSENTIAL, C-05) |
| `mobility_needs` | `travellers.mobility` absent or empty |
| `procedure` | `procedure.not_sure` is true |
| `attendant_count` | never: PlanRequest.v1 requires `travellers.attendants` |
| `origin_airport` | `origin.airport` absent |
| `stay_preferences` | `preferences.stay` absent or empty |
| `spoken_languages` | `travellers.languages` absent or empty |

E01 allows `hospital_choice`, `budget` and `stay_preferences`; its composition names `budget`. The list is not mandatory: the model may name none.

## 7. RenderedPlan field map (Data Model v1 §4, §6)

"P" = proposed change (§9). Every field is listed (checked by script).

| RenderedPlan field | Data Model v1 |
|---|---|
| `plan_id` | `plan_sessions.id` |
| `itinerary_id` | `itineraries.id` |
| `origin` | `itineraries.origin` |
| `version`, `parent_version`, `created_at`, `created_by`, `review_state`, `ai_trace_id` | `itinerary_versions.n`, `.parent_n`, `.created_at`, `.created_by`, `.review_state`, `.ai_trace_id` |
| `language` | `plan_sessions.language` |
| `inputs_snapshot` | `plan_sessions.inputs` (PlanRequest) |
| `generated_by.model`, `.effort`, `.prompt_version` | `ai_traces.model`, `.effort`, `.prompt_version` |
| `generated_by.answered_by_model`, `.schema_version`, `.generator_version`, `.rules_version`, `.explanation_shown` | P DM-12 `ai_traces.answered_by_model`, `.schema_version`, `.engine_versions`, `.flags` |
| `generated_by.cost_engine_version` | `itinerary_options.totals.engine_version` (§6.2) |
| `generated_by.mode`, `schema_version`, `outcome`, `disclaimer_code`, `as_of`, `candidate_set_id`, `option_sets_id`, `hub` | P DM-11 `itinerary_versions.plan_meta`. The candidate set's record IDs also feed `ai_traces.retrieved_ids` |
| `visa.{route, visa_rule_id, apply_min_days, apply_max_days, earliest_arrival, attendants_planned, source_status, in_person_location}` | P DM-11 `plan_meta.visa` (`in_person_location` new in v1.3, G-17) |
| `currency.{plan_currency, display_currency, fx_rate_id, fx_rate}` | P DM-11 `plan_meta.currency`; `fx_rate_id` → `fx_rates.id` |
| `assumptions[].{code, template_id, text_template, source_ids}`, `missing_info[].{field, template_id, why_template}`, `clarifying_questions[]` | P DM-11 `plan_meta`. v1.3: `template_id` and the template text come from the catalogue (§3, §3a); only the questions are model text |
| `notices[].{code, template_id}`, `warnings[].{code, severity, rule_ref, option_id, item_id}`, `required_confirmations[].{code, item_ids}` | P DM-11 `plan_meta`. v1.4: `notices[].template_id` is the scope's template (PC-5) |
| `options[].option_id`, `.label_code`, `.rank`, `.hospital_id` | `itinerary_options.id`, `.label_code` (+ P DM-7 values ACCREDITATION, PATIENT_CHOICE, LOGISTICS_ONLY), `.rank`, `.hospital_id` |
| `options[].flags`, `.explain.{headline_template_id, headline_template, text_template, reason_codes}` | P DM-7 `itinerary_options.flags`, `.explain`. v1.3: the headline is a catalogue template (§4); `text_template` is the hidden model explanation |
| `options[].milestones[].{milestone_id, milestone_key, decided_by, dates, depends_on, rule_refs}` | P DM-7 `itinerary_options.milestones` (C-11) |
| `options[].totals.{currency, excl_hospital, incl_indicative_hospital, excluded_item_ids, pay_to_hospital_direct, computed_at, engine_version}` | `itinerary_options.totals` (§6.2, unchanged) |
| `options[].totals.{confidence, user_arranged, local_display.{currency, fx_rate_id, excl_hospital, incl_indicative_hospital, pay_to_hospital_direct}}` | P DM-10 additions to the §6.2 totals shape |
| `items[].item_id, type, provider_ref, status, flags, confidence, source_ref, last_verified_at, pay_to, depends_on, rule_refs, locked, edited_by, explain.{reason_codes, text_template}` | `itinerary_items` columns of the same names |
| `items[].item_key`, `items[].slot` | P DM-8 `itinerary_items.item_key`, `.slot` |
| `items[].dates.{start, end, date_confidence, anchor.{item_id, field, offset_days}, tz}` | `itinerary_items.dates` (§6.1) |
| `items[].dates.{start_latest, end_latest}` | P DM-9 additions to §6.1 |
| `items[].cost.{currency, low_minor, high_minor, confidence, basis, fx_rate_id, margin_minor, source_ref}` | `itinerary_items.cost` (§6.2); `margin_minor` always null (C-12) |
| `items[].cost.{raw_low_minor, raw_high_minor, valid_until, inclusions, exclusions}` | P DM-10 additions to §6.2 (G-6) |
| `rendered.{language, disclaimer_text, visa_lines[], assumptions[], missing_info[], clarifying_questions[], notices[].{code, text}}` | P DM-11 `itinerary_versions.rendered` (per language): the exact text shown. `visa_lines` new in v1.3 (G-17). `notices[].text` is the text as shown at creation, slots filled, never re-rendered (v1.4, T05-m6). `clarifying_questions[]` holds no bracket or brace (v1.5, K-1) |
| `rendered.warnings[].{code, option_id, item_id, text, shown}` | v1.4 (PC-2): P DM-11 `itinerary_versions.rendered`. One per `warnings[]` entry, same order; `text` null when `shown` is false (catalogue §2 display rules, D32) |
| `rendered.options[]` (`$defs/rendered_option`, v1.4) `.{option_id, headline, explanation, why_lines, totals_text.{excl_hospital, incl_indicative_hospital, pay_to_hospital_direct, local_excl_hospital, local_incl_indicative_hospital, local_pay_to_hospital_direct, user_arranged, local_user_arranged}}` | P DM-11 `itinerary_versions.rendered`. Each `totals_text` field is the amount shown after its catalogue label (§6 of the catalogue); `user_arranged` (v1.3, G-18) is shown after "Flights you book (not in totals)" and is null when not Wave-4 |
| `rendered.options[].items[].{item_id, title, provider_text, date_text, cost_text, status_text, confidence_text, note, includes_text, excludes_text, valid_until_text}` | P DM-11 `itinerary_versions.rendered` |
| `rendered.options[].milestones[].{milestone_id, title, tag, date_text}` | P DM-11 `itinerary_versions.rendered` |
| `validation.{passed, attempts, checks_run, failures[].{attempt, check, code, path}}` | `ai_traces.validation` |

`rendered` stores the exact text shown, with every slot filled: `[REPLY_TIME]` in notice texts comes from `planner_config` key `reply_time` (F-15: "within 2 business days"; catalogue slot table), as in `examples/RenderedPlan.E19.json`.

### 7.1 `MOVE_ITEM_DATE`: a single-date user edit (EvalScenario v1.2, G-19)

The eval action stands for the plan editor's "change this date" (T-005 provides the matching endpoint). Fields: `option`, `item_key`, `date_field` (`start` or `end`) and exactly one of `new_date` or `offset_days`.
- `new_date` sets the field's earliest and latest date to that date; `offset_days` adds the offset to both. For an item whose start and end are the same date (a flight), both move.
- **Anchored items follow, one level only.** Every item whose `dates.anchor` points at the moved item and field moves its anchored date by the same number of days; anchors are not followed further. On E01, moving `flight_out` also moves the start of `stay_pre` and of `transfer` (the airport pickup), so the pickup still matches the flight (D6 keeps its draft FLAG, no PICKUP_MISMATCH) and the arrival night is still covered (D2 passes). Nothing else moves; in particular the first appointment and admission stay where the hospital put them.
- The edit produces a plan version with `created_by = USER` and `edited_by = USER` on the moved items.
- **v1.5.2 (T-042b decision 7).** Besides the hospital consult, treatment and follow-up, TELECONSULT items and `stay_attendant_inpatient` (the attendant's nights while the patient is in hospital) follow the hospital's dates: a date move refuses them (API P9: HOSPITAL_DECIDES).
- **CONFLICT (v1.4, G-21).** When D1, D2 or D11 return the item flag CONFLICT after the edit, it goes on **the item the user moved** (the edit's `item_key`; for REMOVE_NIGHT, the stay). Items that followed by anchor are not flagged, and a user edit never flags a hospital item (the first appointment and admission stay unflagged). RULES (c) still accepts CONFLICT on any item of the option. The cost engine recomputes (stay nights follow the stay's dates, so totals can change), and **rules D1–D20 run with context `USER_EDIT`**: the "Outcome: user edit" column of `rules/dependency-rules.md` applies. D1 → WARN + `CONFLICT` (ARRIVAL_TOO_LATE, vector D1-F2), D4 → WARN (VISA_TIMING_AT_RISK, D4-F1), D11 → WARN + `CONFLICT` (FLIGHT_LANDS_TOO_LATE, D11-F2), D14 → WARN (VISA_LEAD_NOT_MET, D14-F5). None of these BLOCKs after a user edit.
- Examples on E01's option A (arrival 15 Jul, first appointment 16 Jul, visa decision 12 Jul): `flight_out`, `start`, `offset_days: 1` → arrival on the first-appointment day → D1 and D11 WARN; `flight_out`, `start`, `new_date: 2027-07-11` → D4 and D14 WARN, while D2 still passes and D6 keeps its FLAG (checked with the reference rules). VISA_LEAD_NOT_MET's chip `chip_visa_lead_not_met.v2` is hidden where VISA_TIMING_AT_RISK shows (catalogue §2, proposal 2; Q16 decided; v1.5, H-6).

### 7.2 Labels after a user change (v1.4, PC-6)

A **user version** is any version with `created_by` USER: a chat change (API P5), a regenerate (P7), a date move (P9, `MOVE_ITEM_DATE`, REMOVE_NIGHT), a removed or added item (P9, `REMOVE_ITEM`, `ADD_ITEM`; v1.5.2 names them, §7.4 already applied this section), a lock (P8), a recompute (P10) or an undo (P11).
- **Changed options become CUSTOM.** An option whose items change in a user version (a provider, a date or a cost; a lock alone is not a change) and whose label compares the whole option, BALANCED, EARLIEST or LOWEST_COST, becomes **CUSTOM**: `label_code` CUSTOM, chip `lbl_custom.v1` "Changed by you", headline `hdl_custom.v1` "{{hospital:H}}: your changed plan". Its HOSPITAL slot loses the superlative reason codes EARLIEST_AVAILABLE and LOWEST_RANGE, so no "Why this?" line compares it with the other options. Other reason codes stay.
- **v1.5.2 (X-4): a flag alone is not a change either.** A regenerate that ends NEED_UNMET (§7.5 step 7) keeps the item's pick and only flags it NEEDS_COORDINATOR (and, for a stay, adds a PLAN notice). No provider, date or cost changes, so the option keeps its label and reason codes.
- PATIENT_CHOICE, ACCREDITATION and LOGISTICS_ONLY describe the hospital, which a user change never touches, so they keep their label, with one exception below.
- **V16 after every user version.** V16 re-checks each remaining EARLIEST and LOWEST_COST option against the other options that are not CUSTOM ("the options we suggested", `hdl_*.v2`). Only the changed option moved, so V16 can fail only when a changed PATIENT_CHOICE or ACCREDITATION option now beats a superlative: that changed option becomes CUSTOM too, which leaves it out of the comparison, and V16 holds. A superlative option is never relabelled because of another option's change.
- An undo (P11) restores the parent version's labels. A recompute (P10) keeps the labels only if V16 still holds; otherwise it becomes a recompose (API contract §2.11).
- The eval harness applies this rule in `MOVE_ITEM_DATE` (E172–E175).

### 7.3 Compose with locked items (v1.4, PC-7)

A compose run on an existing plan (P10 recompose) keeps every locked item:
- The generator pins it: the item keeps its `provider_ref` and dates, with `fixed_by` LOCKED_BY_USER, and its slot is OPEN with exactly one candidate, the locked provider, at rank 1. V3 then accepts only that candidate, so the model cannot change a locked item.
- Rule context: the run is AI_DRAFT, but a rule whose outcome on the parent version was a USER_EDIT WARN that rests only on a locked item's own dates or provider keeps that WARN; it does not become a BLOCK that would fail V5 on the user's own choice and send the run to COORDINATOR_FALLBACK. Every other outcome is computed in AI_DRAFT.
- A locked item whose provider is no longer retrievable (not VERIFIED or not ACTIVE) is unpinned and flagged NEEDS_COORDINATOR; the diff shows the change.

**v1.5.2: the readings where this section was silent.** T-042c built them in `src/core/generator/pins.ts` and API P10; T-045 agreed them and adds two precisions (1 and 6).
1. **Which option keeps a lock.** A lock belongs to its option's hospital. In the new compose it goes to the option that holds that hospital; a lock without a hospital goes to the LOGISTICS_ONLY option. If the hospital gets no option, its locks are released: the trace lists them (`locks_dropped`, HOSPITAL_NOT_IN_PLAN) and the diff shows `locked` going from true to false. No item is left to flag.
2. **A locked hospital keeps an option.** P8 locks the consult and the treatment together.
   - The hospital is placed as a chosen hospital is (§6.1: PATIENT_CHOICE when it wins no label), after the request's own chosen hospitals.
   - It gets no PATIENT_PREFERENCE: that code stays for `preferences.hospital_ids`.
   - If it is no longer considered, or can't be placed, it joins `unplacedPreferred`, and the plan carries PREFERRED_HOSPITAL_NOT_PLACED ("every hospital you chose" covers a lock).
3. **Dates.**
   - Hospital items keep the hospital and take the hospital's dates (HOSPITAL_DECIDES, §7.1).
   - Slot items and flights keep their locked dates, and a stay's nights follow its dates.
   - Items anchored to a pinned outbound flight's start (`stay_pre`, `transfer`) follow it one level (§7.1), unless they are locked themselves.
   - A follower that would then end before it starts stays where the skeleton put it, and the rules judge the plan.
4. **Retrievable** means in the slot's eligible pool for the option: in the candidate set and the hub, passing D10 for the travellers' mobility, with a rate card, and for an interpreter, speaking a traveller language.
   - A flight keeps its travel agent only if the generator plans the same agent.
   - Otherwise the lock is released (NOT_RETRIEVABLE) and the generator's item is flagged NEEDS_COORDINATOR.
5. **Reason codes.** The pinned candidate's codes are its record's own: NEAR_HOSPITAL, ACCESSIBLE, KITCHEN, LANGUAGE_MATCH, and PATIENT_PREFERENCE for a stay preference. LOWEST_RANGE and ONLY_VERIFIED_OPTION are never given: a single pinned candidate is compared with nothing (as in §7.5 step 6).
6. **"Rests only on a locked item's own dates or provider"** means two things: the rule is in a pinned item's `rule_refs`, and every warning code of its USER_EDIT WARN is one the parent option showed for that rule.
   - Anything else is computed in AI_DRAFT.
   - A BLOCK on an option holding locks refuses the lock: API P10 answers 409 EDIT_BLOCKED with `blocked_by`, before any model call, slot or daily count.
   - A locked hospital's items add their `rule_refs` too, but their dates are the skeleton's, so they can't raise a BLOCK on their own.
7. **CONFLICT.** A kept WARN that flags CONFLICT (D1, D2, D11) puts it on the locked item it rests on, never on a hospital item, as G-21 does for edits (§7.1).
8. **Audit.** The compose run's trace lists the locks kept and dropped, each with its reason.

**v1.5.4 (R-7, C-48): services the patient removed stay removed.** A compose run on an existing plan also keeps every REMOVE_ITEM (§7.4) the version holds, as it keeps locks:
1. **Which services.** A removed service is a removable item key (§7.4: `transfer`, `care_physio`, `care_nursing`, `equipment`) that the latest generator run for the plan planned for an option (the run ADD_ITEM reads, §7.4) and the version's option no longer holds. A service the generator never planned (care on an ESSENTIAL plan) is not removed: a recompose that now plans it, after a package change for example, shows it.
2. **Which option.** A removal belongs to its option's hospital, as a lock does (reading 1 above); a removal from a LOGISTICS_ONLY option goes to the LOGISTICS_ONLY option. If the hospital gets no option, the removal has nothing left to apply to.
3. **From the first build.** The generator builds that hospital's option without the service and its slot, the build its label metrics read included. Labels, BALANCED scores, costs, rules, notices, assumptions and placeholders all read the option as the patient will see it (no transfer: D6 NOT_APPLICABLE, as §7.4 lists), and the model gets no slot to fill. Another hospital's option keeps its own services.
4. **ADD_ITEM.** The recompose keeps the generator's form of each service it left out, with its dates and slot, in the version's working set, as a recompute does (§7.4, X-6). ADD_ITEM puts it back from there, with the recompose run's dates. Its anchored start follows its anchor item as §7.4 says; the anchor is the one the renderer gives the item in the generator's option, since the version's plan doesn't show it.
5. **No new codes.** The trace and the diff list nothing new: the service was already absent from the parent version, so the change list shows no change for it.

### 7.4 Remove and add an item (v1.5, PC-10)

PRD-2 §10 (Module C, Must): "Add, remove or lock any item." Two user edits do it, beside `MOVE_ITEM_DATE` (§7.1): `REMOVE_ITEM` and `ADD_ITEM` (API P9 `edit.kind`; EvalScenario v1.3 actions with `option` and `item_key`, and `candidate_id` for ADD_ITEM). Each makes a **user version** (`created_by` USER, no model call, no AI trace), runs the cost engine and **rules D1–D20 with context USER_EDIT**, and relabels the changed option as §7.2 says (a changed BALANCED, EARLIEST or LOWEST_COST option becomes CUSTOM; V16 on the rest). **Any BLOCK after the edit refuses it** (EDIT_BLOCKED): no version, the plan stays as it was. A refused edit always gives a reason.

**v1.5.1 (L-2): an item the version doesn't hold.** REMOVE_ITEM of an item key the option's current version has no item for (already removed, as on a repeated "Remove" tap; never planned, like care on an ESSENTIAL plan; or `equipment`, which the generator never emits) is refused with **ITEM_NOT_IN_VERSION** (API 404 ITEM_NOT_FOUND), checked before the key table below. MOVE_ITEM_DATE (§7.1) of such an item is refused the same way, and a MOVE_ITEM_DATE that leaves a moved item ending before it starts (a stay with negative nights) is refused with **INVALID_RANGE** (API 422): nothing changes. ADD_ITEM's own cases are NOT_IN_OPTION and ALREADY_PRESENT.

**REMOVE_ITEM.** Only these item keys: `transfer` (airport pickup, drop and hospital cabs), `care_physio`, `care_nursing`, `equipment`: services a traveller may arrange themselves or decline. A locked item is refused (ITEM_LOCKED: unlock first). The item leaves the option with its slot and its pick, so no rule reads the slot's rank-1 candidate and no "Why this?" line names it; an item anchored to it keeps its dates. Assumption codes are the compose run's (only STALE_DATA_PRESENT follows the records, §6.4). The limits, with their reasons:

| Item keys | Reason | Why |
|---|---|---|
| `hospital_consult`, `hospital_treatment`, `followup` | HOSPITAL_DECIDES | The hospital's own plan (G-3); a hospital change is a new compose |
| `visa`, `interpreter` | REQUIRED_BY_RULES | D4 and D14 need the visa; the generator plans an interpreter only when D5 needs one (no traveller language at the hospital): change the languages instead (P10) |
| `flight_out`, `flight_return`, `ground_travel_out`, `ground_travel_return`, `stay_pre`, `stay_recovery`, `stay_attendant_inpatient` | NEEDED_FOR_DATES | The plan's dates rest on the arrival and on every night being covered (D1, D2, D11). Shorten a stay with `MOVE_ITEM_DATE` or REMOVE_NIGHT; a traveller with their own place asks our team |
| `package_fee`, `contingency` | SET_BY_CODE | Our fee follows the package; the contingency is computed |

Rule outcomes a removal reaches (vectors): no transfer → D6 NOT_APPLICABLE (D6-P2) and FLIGHT_DETAILS_FOR_PICKUP leaves the option; a wheelchair user's transfer removed → D10 PASS (D10-P3); every care item removed → D17 NOT_APPLICABLE (D17-P3). Worked example (E01 option A, `transfer` removed): the contingency base drops from US$1,110–1,900 to US$1,040–1,760, so the contingency goes from US$110–190 to US$100–180 and the total without hospital from US$1,620–2,490 to **US$1,540–2,340** (with hospital US$5,420–7,690 → US$5,340–7,540); option A becomes CUSTOM.

**ADD_ITEM.** Puts back an item the generator planned for this option (the compose run's OptionSets) that the version lacks, typically one the user removed. **v1.5.2 (X-6): "the generator" is its latest run for the plan.** That is the compose run, or a later P10 recompute, which rebuilds every item for the new answers before leaving out the ones the user removed. **v1.5.4 (R-7):** or a later P10 recompose, which leaves the removed services out too (§7.3) and keeps the generator's form of each. A recompute keeps the generator's form of each item it left out, with its dates and slot, in the version's working set. ADD_ITEM reads it there. So a transfer added back after a recompute moved the dates gets the recomputed dates (its end meets the recomputed return flight), not the compose run's. The candidate is `candidate_id` from that slot's top 3 in the compose run's OptionSets (already D10-filtered), rank 1 if none is named. Dates are the generator's, and an anchored start follows its anchor item's current date, one level, as §7.1 (a transfer added back after the flight moved meets the new flight). No reason code is added without the model, so the item has no "Why this?" line. Refusals: NOT_IN_OPTION (the generator never planned it: e.g. care on an ESSENTIAL plan; change the package with P10), ALREADY_PRESENT, CANDIDATE_NOT_LISTED. Rule outcomes (vectors): a transfer added back → D6 FLAG unchanged (D6-F4); a cab without a wheelchair vehicle for a wheelchair user → D10 BLOCK, so the edit is refused (D10-F4; the top 3 never offers one).

**The change list** (PlanDiff `changes`, evals README §4) shows a removed item as `provider_ref` and `cost` changing to null, and an added one as changing from null, plus the contingency and totals that follow.

**Not in v1.5:** removing a stay or a flight, and adding an item the generator never planned (an interpreter nobody needs, care on an ESSENTIAL plan). Each needs its own rule context: a night gap with no item to flag (D2, G-21), an arrival the dates cannot rest on (D1, D11), or a slot with no candidates. The eval harness applies §7.4 today (`evals/lib/edit.ts`, E189–E192); WP-16 part 2 (P9, T-042b) must match it.

### 7.5 Regenerate one slot: the re-rank (v1.5.1, P7)

API P7 ("Change", and P5's `request_plan_change` for CHEAPER, DIFFERENT_PROVIDER and ACCESSIBILITY) re-ranks one slot before the model picks (prompt `regenerate-item.v1.3`: "LOWER_COST ranks by price midpoint; KITCHEN filters to stays with a kitchen; D10 filters always apply … returns the new top 3"). This section is that rule; `src/core/generator/rerank.ts` (`rerankSlot`) implements it, pure and deterministic.

**Inputs.** The base version's option sets (the option's hospital, label, slots and items; the travellers' mobility and languages), the candidate set, the slot, the change type, the constraints, the slot item's current provider, whether any item of the slot is locked, and the request's stay preferences.

**1. Refusals, in this order.** HOSPITAL → NOT_REGENERABLE (a hospital change is a new compose). A slot the option doesn't plan (NOT_NEEDED, or CARE_NURSING and EQUIPMENT, which the generator never plans) → NOT_IN_OPTION. A locked item in the slot → SLOT_LOCKED. A constraint that doesn't apply to the slot (table) → CONSTRAINT_NOT_APPLICABLE.

**2. Effective constraints.** The request's, plus: CHEAPER adds LOWER_COST; ACCESSIBILITY adds ACCESSIBLE; DIFFERENT_PROVIDER adds none.

**3. The pool** is the slot's whole eligible pool for the option, built as the generator builds it, never only the slot's old top 3: stays in the hub that pass D10 for the travellers' mobility and have a room rate card; cabs in the hub (wheelchair vehicles only for a WHEELCHAIR traveller) with both rate cards; interpreters in the hub who speak a traveller language; home-physio providers in the hub. **The current pick is always left out**: a regenerate changes the item.

**4. Filters.**

| Constraint | Stays (STAY_PRE, STAY_RECOVERY) | Cabs (TRANSFER) | Interpreter, home physio |
|---|---|---|---|
| LOWER_COST | Strictly cheaper than the current pick (night rate midpoint) | Strictly cheaper (midpoint on the option's airport trips and cab days) | Strictly cheaper (hourly or session rate) |
| KITCHEN | Has a kitchen | Does not apply | Does not apply |
| ACCESSIBLE (need) | Step-free with an accessible room | Wheelchair vehicle | Does not apply |
| NEAR_HOSPITAL | Distance to the option's hospital known and ≤ `near_hospital_km` | Does not apply | Does not apply |
| VEGETARIAN_FRIENDLY, HALAL_FRIENDLY | The stay's feature | Does not apply | Does not apply |
| WHEELCHAIR_VEHICLE (need) | Does not apply | Wheelchair vehicle | Does not apply |

Prices compare midpoints in the plan currency, as the generator does (low + high; another currency is converted with the candidate set's FX rate). With no current pick, or one outside the pool, LOWER_COST only orders.

**5. Order and top 3.** The generator's rankers on the filtered pool: stays by distance to the option's hospital, then price; by price first for the LOWEST_COST option and whenever LOWER_COST applies. Cabs, interpreters and care by price. Ties by record ID. The first three. **v1.5.2 (T47-2): "the LOWEST_COST option" is the option's current label.** An option that was LOWEST_COST and became CUSTOM after a user change (§7.2) makes no cost claim, so its stays rank by distance unless the change asks for LOWER_COST (CHEAPER always does).

**6. Reason codes** are recomputed for the new top 3 from the records, exactly as the generator computes them (§6.1 table): LOWEST_RANGE goes to the strictly cheapest of the new top 3, NEAR_HOSPITAL, ACCESSIBLE, KITCHEN and LANGUAGE_MATCH from the record. PATIENT_PREFERENCE also counts a stay constraint of this change that the stay meets (the user asked for it). **ONLY_VERIFIED_OPTION is never given**: the current pick is verified and left out, so a single remaining candidate is not "the only verified choice". A code the old pick had is not carried over.

**7. Nothing fits.** If a need (ACCESSIBLE, WHEELCHAIR_VEHICLE) is asked and no candidate of the pool meets it, the current pick included: **NEED_UNMET**. The item keeps its pick and is flagged NEEDS_COORDINATOR; for a stay the version carries the PLAN notice MISSING_DATA_NO_ACCESSIBLE_STAY (catalogue §1). Otherwise, a preference nothing meets or a need only the current pick meets: **NO_ALTERNATIVE**, and nothing changes. **v1.5.2 (X-4):** a NEED_UNMET version changes a flag and maybe a notice, not a provider, a date or a cost, so labels and reason codes stay (§7.2). No model is called, so its kill switch doesn't apply.

**8. After the pick.** The model chooses from the new top 3 (`RegenerateItem.v1`); the validator's regenerate context is that list (V3 CANDIDATE_NOT_LISTED, V13). The re-ranked list replaces the slot's candidates in the new version's option sets. **v1.5.2 (T47-1): placeholders.** A candidate from beyond the old top 3 had no token on the compose run's allow-list, so the model could not name it (V4 UNKNOWN_PLACEHOLDER). Before the call, each candidate of the new top 3 joins the version's allow-list with the tokens the generator gives any slot candidate: `{{provider:<id>}}`, and `{{distance:<stay>:<hospital>}}` for a stay with a recorded distance to the option's hospital. The new version keeps that allow-list, so a later chat reply can name the new pick. Then come the cost engine, rules in USER_EDIT with the T05-m5 tightening, and labels as §7.2 (API P7).

**Worked example (E01 option A, STAY_RECOVERY, current `stay_ccu_T01` at US$45–60 a night; `RegenerateItem.E29`).** CHEAPER → LOWER_COST, so the price order applies. T04 (US$50–70) is dearer and T01 is left out. That leaves `stay_ccu_T03` (US$30–42; kitchen; 6.5 km) then `stay_ccu_T02` (US$40–55; step-free with an accessible room; 3.0 km). LOWEST_RANGE goes to T03. T02 keeps ACCESSIBLE and LANGUAGE_MATCH but no longer LOWEST_RANGE, which v1.5's E29 cited: the example now gives `reason_codes` ACCESSIBLE only. More cases (each constraint, NO_ALTERNATIVE, NEED_UNMET, the refusals): `rerank.test.ts`.

## 8. Deviations from Engine Spec v1 and PRD-2 §11

v1.1 deviations 1–23 still stand. v1.2 keeps them, with 5, 9, 15 and 16 refined as noted; v1.3 adds 29–31; v1.4 adds 32–36; v1.5 adds 37–40; v1.5.1 and v1.5.2 add none.

| # | Deviation | Reason |
|---|---|---|
| 1 | `maxItems` removed from PlanComposition; enforced in V10 | 400 from the API (§5) |
| 2 | Every PlanComposition property required | Opus 5.5 optional-skip; complexity limits |
| 3 | Assumption and missing-info codes are enums; codes limited by the generator (V14) | Unsupported-claims gate; mandatory disclosures |
| 4 | Labels add LOGISTICS_ONLY and (v1.2) PATIENT_CHOICE; reason code ONLY_VERIFIED_OPTION | Engine Spec §6.5; T02-M6 |
| 5 | Validator adds V0, V13, V14, V15, (v1.2) V16 and a written precedence; V7 covers Unicode digits, number words, durations and relative dates | Enum casing on 5.5; explanation accuracy; X-M8; T02-M4 |
| 6 | Placeholders name generator item and milestone IDs; add `provider`, `distance`, `count` | Item refs must exist before composition |
| 7 | The model sees allow-listed projections only (now a schema) | G-6, G-11; tokens |
| 8 | HOSPITAL slot has one candidate per option | Generator picks the hospital per label |
| 9 | First appointment uses hospital lead days; (v1.2) superlative labels are skipped rather than given to a worse hospital | EARLIEST meaningful; C-06 |
| 10 | Per-leg fares (return flexible); booking fee from the agent rate card | D12; existing service code |
| 11 | Contingency base = all included lines except hospital and fee, on rounded items | Reproduces PRD-2 §11.8 |
| 12 | Confidence roll-up leaves out contingency | Otherwise always PLATFORM_ESTIMATE |
| 13 | Daily cab days = pre-op days + 3 | Engine Spec undefined [R] |
| 14 | Dates carry earliest and latest | Ranges |
| 15 | Chat refusals via `show_notice`; (v1.2) screens run before redaction; clinical patterns need a clinical context | G-8 spirit; T02-M1, T02-M2 |
| 16 | Rule outcomes split AI draft vs user edit; D14 warns only outside the window; D19 residence or nationality; (v1.2) D14 earliest arrival = anchor + 1; D15 default limit | AC-C1; C-05; T02-m1, m5 |
| 17 | PlanRequest adds `travellers.languages`; date rules per mode; `not_sure` uses the specialty code | D5; PRD-2 §11.2 |
| 18 | Wave-4 notice drops "best" | Handbook §3 rule 6 (C-05) |
| 19 | Cache layout: 2–3 breakpoints | Shared cache across languages |
| 20 | Retry errors as a mid-conversation system message, failed answer not resent | API placement rule; cache; no replay of injected text |
| 21 | ESSENTIAL default package | C-05 (provisional) |
| 22 | RenderedPlan supersedes PRD-2 §11.7's abridged shape | Engine Spec reason codes win |
| 23 | `visa_route` adds UNKNOWN | Never guess a route |
| 24 | **v1.2:** clearance is a milestone, not an item | C-11 (G-1: one status per item; G-3) |
| 25 | **v1.2:** "Why this?" is code-rendered; the model explanation is one sentence and hidden by default | T01-M3 (§5.4) |
| 26 | **v1.2:** Engine Spec §9 emergency text: the "24-hour line" sentence becomes conditional on a configured line; hold text is neutral | C-13; C-05 |
| 27 | **v1.2:** missing visa fee and Wave-4 flights excluded from totals | C-06 C1, C2 |
| 28 | **v1.2:** explanation `maxLength` 900 → 300 | One-sentence role; fewer output tokens |
| 29 | **v1.3:** headline, assumption sentences and missing-information reasons are rendered from the catalogue; the model returns codes. PRD-2 §11.0 principle 1 ("chooses … and writes language") now covers only the clarifying questions and the hidden explanation | C-18 (T02-M4): model text shown to users can make clinical or status claims the lexicon misses |
| 30 | **v1.3:** superlative labels are skipped on a full tie (§6.1) | C-19 (R1-N2) |
| 31 | **v1.3:** breaking `PlanComposition` and `RenderedPlan` changes kept inside the `*.v1.json` names | No consumer yet (§3) |
| 32 | **v1.4:** `rendered.warnings` is a new required field and `notice_code` gains two values, inside the `*.v1.json` names. The only consumer is `app/`, which adopts v1.4 in the same task (T-032a); nothing is stored yet (WP-14 has not run) | One coherent pass before WP-16 (C-31). From WP-14 on, §3's rule applies without exception |
| 33 | **v1.4:** Engine Spec §9's kill-switch and fallback texts gain TURN-scope variants with no reply promise | PC-5; C-13 spirit (no promise without a record) |
| 34 | **v1.4:** a changed BALANCED, EARLIEST or LOWEST_COST option becomes CUSTOM | PC-6: a superlative must stay true after the user's change |
| 35 | **v1.4:** STALE_DATA also covers records last verified more than 6 months ago and follows the final picks | G-2: the catalogue's own trigger |
| 36 | **v1.4:** after a user edit a FLAG stays a FLAG (the table's column now says so) | A-3: an edit cannot create an interpreter, an accessible stay, a visa route or a discharge plan |
| 37 | **v1.5:** PRD-2 §10's "add, remove or lock any item" is limited: a user removes only services (transfer, care, equipment) and adds back only an item the generator planned (§7.4) | PC-10: removing a stay, a flight, the visa or the hospital needs rule contexts that do not exist yet; the limits refuse with a reason instead of building an infeasible plan |
| 38 | **v1.5:** Engine Spec §11 lets the model name any missing information; v1.5 limits it to an allow-list the generator computes (V14) | Q13: a wrongly chosen code showed a request the user had already answered |
| 39 | **v1.5:** a notice Engine Spec §9 does not have, PREFERRED_HOSPITAL_NOT_PLACED | Q17: G-3 lets a chosen hospital drop out; the user must be told |
| 40 | **v1.5:** V4 also refuses bare brackets and braces in model text | K-1: such text looks like an unfilled slot and breaks PlanView/PlanEvent |

No handbook §3 rule is weakened. v1.2 tightens rules 1–3 (output checks, the claims gate, redaction). v1.3 tightens rules 1 and 3 further (less model text shown, stronger redaction) and narrows one output pattern (CR-EN-006) only where QA showed ordinary logistics text failing; every clinical probe is still rejected. v1.5 tightens rules 2 and 4 (Q13: no request line for something already answered; Q17: a dropped choice is disclosed; K-1: no model text that looks like an unfilled slot) and changes no clinical, number or redaction rule. v1.5.2 tightens rules 2 and 6 (X-5: no record text that breaks a rendered plan or looks like an unfilled slot; X-4: no "Changed by you" on an option the user did not change) and weakens none.

## 9. Proposed Data Model v1 changes (not made; mj-tech-lead to adopt in WP-11)

**DM-1 New table `hospital_packages` — B.** The hospital package range record (Engine Spec §6–§7; T-008's `hospital_packages.csv` has the same field list).

| Column | Type | Notes |
|---|---|---|
| id | text PK | `pkg_<hospital>_<procedure>_<period>` |
| hospital_id, procedure_code | → hospitals, → treatments | |
| option_code | text | The hospital's own package variant |
| low_minor, high_minor | bigint | ADR-007. CSV `low`/`high` are major units: × 10^currency exponent on import |
| currency | char(3) | |
| inclusions, exclusions | text[] | Verbatim; rendered (G-6), never sent to the model |
| valid_until | date | Required; expired rows never retrieved |
| supplied_by_name, supplied_by_role | text | Business contact |
| source_doc_id | → documents | CSV `source_document` |
| source_ref, verified_at, verified_by, status | text, date, text, text | Provenance |

| # | Change | Why |
|---|---|---|
| DM-2 | Table `visa_fees` | Visa fees have no table; C1 makes a missing row explicit |
| DM-3 | `procedure_protocols.first_appointment_lead_days` | EARLIEST |
| DM-4 | `treatments.is_surgical` | D13 |
| DM-5 | `hospital_procedures` + derived `price_basis` | Hospitals offering a procedure |
| DM-6 | `visa_route` adds UNKNOWN | Matches `countries.csv` |
| DM-7 | `itinerary_options.label_code` adds ACCREDITATION, PATIENT_CHOICE, LOGISTICS_ONLY; new `flags`, `explain jsonb`, `milestones jsonb` | Labels; explanations; C-11 |
| DM-8 | `itinerary_items.item_key`, `.slot` | Two flights; regeneration |
| DM-9 | §6.1 dates add `start_latest`, `end_latest` | Ranges |
| DM-10 | §6.2 cost adds `raw_low_minor`, `raw_high_minor`, `valid_until`, `inclusions`, `exclusions`; totals add `confidence`, `local_display`, `user_arranged` | Audit; G-6; C2 |
| DM-11 | `itinerary_versions.plan_meta jsonb`, `itinerary_versions.rendered jsonb` | Plan-level facts; exact shown text |
| DM-12 | `ai_traces` adds `answered_by_model`, `refusal jsonb`, `schema_version`, `engine_versions jsonb`, `flags jsonb`, `cache_creation_tokens`, `attempts` | Fallback, refusals, cache cost, feature flags (AC-D5) |
| DM-13 | `planner_config (hub_code, procedure_code null, key, value, effective_from)`; defaults in §6.2 | Configurable buffers (T02-M5) |
| DM-14 | `plan_sessions.price_variant` | Fee before a journey exists |
| **DM-15** | **`plan_messages` — PD, append-only:** `id`, `plan_session_id`, `turn_n`, `role` (USER / ASSISTANT / NOTICE), `text_redacted` (redacted and health-stripped text only), `redaction_counts jsonb` (class → count; no values), `screen_result` (notice code or null), `notice_template_id`, `model_called bool`, `created_at`, `expires_at`. **Raw text is never stored or logged.** Model input rebuilds history from `text_redacted` only | QA §6: redacted turns are resent as history but had no table or retention |
| DM-15r | **Retention row** for Data Model §7: chat messages (redacted) of an anonymous plan session: 30 days unless claimed; of a claimed plan: as plan sessions, at most 12 months after the last activity [VERIFY with counsel] | QA §6; T-010 privacy notice |

## 10. Proposed PRD changes ([COUNSEL B6]; not made; for the CEO to route to the founder)

The founder will decide whether any free text goes to a model abroad. These are QA's §6 wordings, which I endorse.

**Replace the first two bullets of PRD-3 §15.4, and align PRD-2 §11.2 and §11.5, with:**
> - **Plan building** (compose and regenerate) sends the model only allow-listed structured fields: procedure code, origin and nationality, timing mode, mobility needs, languages, preferences, yes/no flags and verified record IDs. It sends no free text, names, contact details, document numbers, prices or dates.
> - **Chat** sends the model the user's message, and earlier messages in the same session, after automatic redaction. Contact details, document numbers and names are masked by pattern; listed health terms are removed and the C8 reminder is shown. Redaction is best-effort. So the planner asks users not to type these details, the model is told never to repeat or ask for them, every reply is checked (V11), and chat text is stored only in redacted form, for [30 days unless the plan is claimed] [VERIFY with counsel].
> - Procedure type and mobility needs are health-related data and are sent for every plan. This cross-border transfer is part of counsel question B6.

**Widen AC-D13** to: "Chat text containing a phone number, an email, a passport number, a national ID number (including 10-, 13- and 17-digit forms) or a person's name, written in any letter case or with spaces, reaches the model redacted." Test vectors: `safety/screen-test-vectors.json` RD-T01–T18.

**Alternative if counsel rules out free text abroad:** drop chat to the model. Use chips and structured change forms (`request_plan_change` already takes only enums), and answer FAQs by retrieval with no model call. Recommendation: keep redacted chat, with B6 answered before G1.

**Age band (X-m1):** PRD-2 §11.2 marks it required, but nothing in the plan uses it and P0 doesn't send it. Recommend making it optional in the PRD (data minimisation). The schema stays optional.

## 11. Open questions (each with a recommendation)

| # | Question | Recommendation | Who |
|---|---|---|---|
| Q1 | Opus 5.5 is legacy (retires not before 22 Sep 2027) | Spike arm on Opus 5.6; founder decides ADR-004 (C-05) | Founder |
| Q2 | Server-side fallback lets an un-evaluated model answer | Spike only (C-05); beta decided on spike evidence | CEO |
| Q3 | Margin policy | `margin_minor` stays null until set (C-12) | Founder |
| Q4 | Default package | ESSENTIAL, provisional (C-05) | Founder |
| Q5 | Official visa fees not verified | Founder/counsel verify launch nationalities; until then C1 shows "Visa fee not known yet" | Founder |
| Q6 | Lead days and package ranges must be collected | In the T-008 data-capture checklist | Partnerships |
| Q7 | Bengali or Latin digits in Bengali output | T-003 decides | Designer |
| Q8 | Reviews of lexicons, notices and Bengali | Founder decides when (F-11, FA-8); no real use before | Founder |
| Q9 | `planner_config` values marked [E] (§6.2) | Ops or CEO set them before G1 | CEO |
| Q10 | Chat FAQ passages (prompt block K) | Content task | CEO |
| Q11 | Rounding for non-USD plan currencies | 10 major units of the plan currency; local display outward to 100 | mj-tech-lead |
| Q12 | When to show the model's explanation | After the spike and 2 rubric cycles at 0 unsupported claims, and a QA re-check (C-18) | CEO |
| Q13 | A wrong missing-information code still shows a (harmless) request line | **Decided (v1.5):** the generator's allow-list (§6.4a) and V14 | — |
| Q14 | The tie rule with a single candidate hospital | Skip the superlative (my reading of C-19: one hospital ties with itself); the option is BALANCED. No eval scenario changes because of this case | CEO |
| Q15 | `totals_text` stores amounts; the label comes from the catalogue mapping | Keep (consistent with the other totals); store full lines only if T-003b needs them | CEO, designer |
| Q16 | After a user edit, D14 WARNs with VISA_LEAD_NOT_MET, whose chip the catalogue marked "never shown" | **Decided (T-003b D32; v1.4):** D4's chip only; VISA_LEAD_NOT_MET shows D4's text only where D4's chip is absent (catalogue §2, proposal 2), as `rendered.warnings[].shown` | — |
| Q17 | v1.4 (G-3): a preferred hospital that cannot be placed without replacing the priority option is left out, with no user text | **Decided (v1.5):** notice PREFERRED_HOSPITAL_NOT_PLACED (§6.1). The proposed "Our team can add it" was softened to "You can ask our team about it": we can't promise a hospital fits | — |
| Q18 | `[EMERGENCY NUMBER]` = 112 is [VERIFY] | Founder action FA-13 verifies India's public number (ERSS) before G1; the config stays empty until then, and the renderer refuses to render EMERGENCY without it | Founder |
| Q19 | The six always-shown assumption codes (catalogue §3) | **v1.5:** confirmed by T-033, plus VISA_FEE_GRATIS_AIR (Q21); the clinical review (G1) may add PROTOCOL_DURATIONS | CEO, designer |
| Q20 | PC-8 opens the chat history with an assistant turn; the Messages API reference states no first-role rule (§4.1) | WP-13 spike step 8 (f) checks it; fallback: the questions as a block B data block in a new `chat-refine` version | CEO (WP-13) |
| Q21 | `compose.v1.3` block A does not name the missing-information allow-list (it reaches the model as P2 data) | Name it in block A in the next compose version, after the spike; measure retries from V14:MISSING_INFO_NOT_ALLOWED meanwhile | CEO (WP-13) |
| Q22 | PC-10's limits: no stay or flight removal, no adding an unplanned item (§7.4) | **Decided (C-42):** kept for v1; revisited after WP-17 user testing | — |
| Q23 | P7: a constraint that doesn't apply to the slot (e.g. KITCHEN on a cab) | **v1.5.1:** CONSTRAINT_NOT_APPLICABLE (§7.5); recommend 422 EDIT_NOT_ALLOWED in API P7 and `{changed: false, reason}` in P5's tool result (T-042b) | mj-tech-lead |
| Q27 | **Decided (C-47), adopted in v1.5.3.** **v1.5.2 (X-7):** the chat reply `ntc_out_of_scope.v1` ends "For anything else, our team can help." No version carries a TURN reply, so the enquiry route (API P17) can't record a contact for it: an offer of contact with no record behind it (T05-m7, PC-5's rule) | Adopt `ntc_out_of_scope.v2`: "I can help plan this journey: hospitals, visas, flights, stays and transport. For anything else, you can ask our team when you request this journey." (Q17's pattern, C-42; it promises nothing before a journey request, which has an account behind it.) Change the catalogue, the app's catalogue strings and PlanEvent's pin together in the fix pass, then QA (T-046) re-checks it | CEO; mj-tech-lead (API, app), mj-ai-engineer (catalogue) |

## 12. Minors not fixed (v1.2 and v1.3), with reasons

| Finding | Status | Reason |
|---|---|---|
| X-m1 age band | Proposed PRD change (§10) | Product decision; schema unchanged |
| T02-m3 label after composition | **Fixed** via V16 + price-ordered LOWEST_COST slots | — |
| Spike-dependent API facts | Open | Not verifiable without API calls; spike steps 3, 7 and 9 test them (WP-13) |
| X-M9 SSE and diff payloads | Not mine | Routed to T-005 (HTTP contracts, Sprint 2) |
| Chat knowledge passages (prompt block K) | Open | Content task (Q10) |
| QA's 13 paraphrase misses (R1.3) | Open, recorded as `known_gap` vectors | Broadening the lexicon needs the clinical review; a G1 item (C-18) |
| B-6 (v1.4): bare relative dates ("next week", "next month") pass V7; suitability wording ("suits patients with …", "good for patients after surgery") passes V8 | Open, recorded as 4 `known_gap` output vectors (screen-1.4.0) | G1 lexicon pass with clinical review (C-18, FA-8) |
| N-1: third-person "not breathing" is not an emergency match | Open, listed for the G1 lexicon pass | Lexicon change with clinical review (C-18) |
| A-6: spaced hyphen passport (`bx - 0000000`) not redacted; a place name before "here" is redacted as a name (RD-012 over-capture) | Open, listed for the G1 lexicon pass (V7 still rejects the digits) | Lexicon change; RD-012's note accepts the over-capture as best effort |
| PC-8 (v1.4 Should): clarifying questions in chat history | **Done in v1.5** (§4.1) | As an earlier ASSISTANT turn in history, not in P3, so no ModelView change was needed |
| Q13 (v1.4 Should): missing-information allow-list | **Done in v1.5** (§6.4a) | — |
| PC-10: REMOVE_ITEM, ADD_ITEM | **Done in v1.5** (§7.4), with the limits listed there | — |
| PC-2's "flag words shown per item" (T-005's wording) | Not added | The brief's PC-2 scope is warnings and notice text. Flag words map one to one from `items[].flags` through fixed `flg_*` templates, so they are reproducible from the stored version; add `rendered` flag text only if T-033 needs it |
