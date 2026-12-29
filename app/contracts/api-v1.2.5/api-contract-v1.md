# MedJourney API contract v1.2.5: planner first

Sprint 2 · T-005 · 24 Dec 2026 · **v1.1: Sprint 3 · T-032b · 24 Dec 2026** · **v1.1.1: T-038 fix pass, 24 Dec 2026 (documentation only)** · **v1.2: Sprint 4 · T-042a · 24 Dec 2026** · **v1.2.1: Sprint 4 · T-042c · 24 Dec 2026** · **v1.2.2: T-042 fix pass (T-045 review) · 24 Dec 2026** · **v1.2.3: T-042 fix pass 2 (QA T-046) · 25 Dec 2026** · **v1.2.4: Sprint 5 · T-053 · 29 Dec 2026** · **v1.2.5: T-063 · 30 Dec 2026** · Owner: mj-tech-lead · Readers: the WP-16 (planner API) and WP-17 (planner UI) builders, the WP-13 adapter builder (T-054), mj-ai-engineer (T-045), mj-qa-engineer (T-046, T-058, T-062, T-064).
**Status: v1.2.5, for QA T-064** (F-45, F-46: the wording QA T-058 and QA T-062 routed here, V-5 and W-2, and two fail-safe changes, W-5 and V-7; C-55, C-57, C-58). v1.2.4 with the T-057 fix pass (QA T-058) added the run budget and the abort signal (the hard gate before WP-13's first live model call, C-39; review J-1(b) closed in §12, J-4 still open; the cross-review T-057's findings U-1 to U-6 and U-8 fixed, C-54). v1.2.3 (QA T-046: PASS WITH MINORS on v1.2.2) recorded the fix of every T-046 finding (F-39, C-48). v1.2.2 recorded the T-045 cross-review's fix pass (ACCEPT WITH FIXES). v1.2.1 adopts contracts v1.5.1, records P10, P12, P13, P14 and the new enquiry route P17 as WP-16 part 2 built them (T-042c), applies T-047's API hand-offs and updates the §12 go-live list. v1.0 closed X-M9 (QA T-031). v1.1 closed T-031's four Majors T05-M1 to M4, answered its Minors T05-m1 to m7 and nit T05-n1, corrected P14 (B-8) and adopted contracts v1.4 (C-32). v1.2 adopts contracts v1.5 (T-041, C-42) and closes the API items routed to it: H-2, J-11, K-2, K-5, K-6, K-8, the PlanVersionList schema, the Q17 notice pin, P9's REMOVE_ITEM and ADD_ITEM (PC-10) and the examples' v1.5 text. The changelogs below have one line per change, newest first.

| File | What it is |
|---|---|
| `api-contract-v1.md` | This contract: conventions, every planner endpoint, events, diff, later endpoints, what WP-16/17 build, proposed changes |
| `schemas/PlanEvent.v1.json` | One schema for every server-sent event (SSE) of a planner run |
| `schemas/PlanDiff.v1.json` | What changed between a plan version and its parent: "What changed", Undo, `cost_diff_shown` |
| `schemas/PlanView.v1.json` | **v1.1 (T05-M2):** the JSON view every plan read returns (P2, P3, P8, P9, P11, P14), with the client projection enforced |
| `schemas/PlanVersionList.v1.json` | **v1.2:** P4's version list |
| `schemas/PlanMessageList.v1.json` | **v1.2:** P6's message list (chat history) |
| `examples/` | 13 files, all validated by script (§11): E01 create stream, COORDINATOR_FALLBACK stream, EMERGENCY turn, chat change, dates-form turn, single-event runs, two diffs, the three versions they come from and two PlanViews. v1.2: contracts v1.5 text and a dialable synthetic emergency number. v1.2.1: the E29 change per contracts v1.5.1 §7.5 and `optgen-1.5.1` |

**This API carries the planner contracts; it does not redefine them.** PlanRequest, RenderedPlan, the chat tools, `MOVE_ITEM_DATE`, `REMOVE_ITEM` and `ADD_ITEM`, the validator and the message catalogue are **contracts v1.5.4** (`Sprint-1/planner/`, frozen in `app/contracts/v1.5.4`; C-41, C-42, C-44, C-47, C-48). Field names here are theirs (checked by script, §11). Where the API needs something the contracts lack, §10 proposes it; nothing in `Sprint-1/planner/` was edited.

### v1.2.5 changelog (T-063, 30 Dec 2026)

`MJ-Contract: api-v1.2.5; contracts-v1.5.4`. No schema rule changes (each schema's `$comment` names v1.2.5); two rules below are new behaviour (W-5, V-7), so this is a new frozen copy, `app/contracts/api-v1.2.5`. Each line names the finding it closes (QA T-058, `ops/reviews/T-058-review.md`; QA T-062, `ops/reviews/T-062-review.md`) and the decision (F-45, F-46).

| # | Change (where) | Closes |
|---|---|---|
| 1 | **Wording, the code since T-061:** a near-cancel EMERGENCY `show_notice` is sent as an ALERT first, and its NOTICE row is then stored while the run is still open; if the server has already ended the run, or the write fails, the row is refused, STORE_ERROR is alerted, and P6 (and a replay once the run buffer has expired) may lack it. Only EMERGENCY goes out before its row: the model route's counterpart of the screened route's "events sent even if the write fails" (§4 P5 build rules, P16) | **W-2** (C-57, C-58) |
| 2 | **New behaviour:** a P5 chat call's answer that the late-answer guard discards (it came back after the run budget fired) and that carries an EMERGENCY `show_notice` still shows its ALERT, stored under W-2's rule; nothing else in it is used (no reply, other notice, change or tool round), and the call stays a stopped call with its usage. The turn ends as the budget makes it end: the ALERT, the TURN COORDINATOR_FALLBACK notice, `done` FALLBACK; after a stored change, the ALERT and `done` VERSION_CREATED. A cancel ends as C-54 says. The regenerate route (P7, a P5 change's regenerate calls) reads structured output only, so its answers carry no `show_notice` (§2.7, §2.8, §4 P5 build rules, P7) | **W-5** (F-46 (1); C-57, C-58) |
| 3 | **Wording and the test-side stream checker:** §2.8 CHAT: a turn stopped before its USER row is stored sends only its terminal event, `error` (the watchdog) or `done` CANCELLED (P16 plus the cancel grace) | **V-5** (C-55, C-58) |
| 4 | **New behaviour:** a flag-store answer that is not a boolean (`"true"`, `1`, `null`, an object …) counts as unreadable: the kill switch is on, with a FLAG_STORE_ERROR alert, as a read with no answer in time; `true` is on, `false` is off (§2.10) | **V-7** (F-46 (2); C-55, C-58) |

### v1.2.4 changelog (T-053, 29 Dec 2026)

`MJ-Contract: api-v1.2.4; contracts-v1.5.4`. No schema rule changes (each schema's `$comment` names v1.2.4); the behaviour below is new, so this is a new frozen copy, `app/contracts/api-v1.2.4`. Closes the first hard gate of MASTER-PLAN §8.1 (C-39; review J-1(b), `ops/reviews/T-038-cross-review.md`).

| # | Change (where) | Closes |
|---|---|---|
| 1 | **Abort signal through the transport:** every model call takes its run's abort signal, and the transport gets it with the request, so a cancel (P16), an erasure (P13) or the run budget stops the call itself, not only the run. Nothing is sent once the signal has fired; a call in flight ends at once (§2.7, §4 P13, P16) | **J-1(b)** |
| 2 | **Run budget `planner.run.budget_s`** (60 [E]): one deadline per run, from its first model call, over every model call and retry in it (P1 compose, the P10 recompose, P5 with its tool rounds and change regenerates, P7). When it fires the call in flight is aborted, no further call is made, and the run ends with its route's fallback: a stored COORDINATOR_FALLBACK version (P1, P10) or the TURN notice (P5, P7). Output that arrives after the abort is never used or stored (§2.7, §4 P1, P5, P7, P10) | **J-1(b)**, C-39 |
| 3 | **Generation slots:** an aborted compose call makes the run's pipeline settle at once, so its slot comes back at once, exactly once; a hung call no longer holds it (§2.7) | **J-1(b)** (P09d, P18) |
| 4 | **Traces:** an aborted call is traced with what is known: route, attempt, why it stopped (CANCEL or BUDGET) and the usage the transport had reported; P13's erasure applies to it as to any trace (§2.12) | P1's rule (§2.12) |
| 5 | **Safety:** an emergency still never calls the model (no budget starts); the kill switch still wins over the budget; X-1 holds (a `show_notice` the model returned before the deadline is still shown, EMERGENCY as an ALERT); a P16 cancel still sends nothing after the cancel point, **except an EMERGENCY notice that had already arrived**: it is shown and stored, and the turn ends as it would have (§2.10, §4 P5 build rules, P16) | R-1, X-1 (rule decided here) |
| 6 | §12: the J-1 hard gate is closed; the J-4 go-live condition stays open | J-1 |
| 7 | **Fix pass (T-057), the run bounded, not only its calls:** a flag read with no answer within `planner.kill_switch.read_timeout_s` counts as on (K-8); a run watchdog ends a run hung outside a model call (a retrieval, store or rate read) `planner.run.grace_s` after its deadline, with `error` INTERNAL_ERROR (retryable), its slot back and the plan unlocked; P16 frees a compose run's slot at once and ends a turn still hung `planner.run.grace_s` later (§2.7, §2.10, P16) | **U-1** |
| 8 | **Fix pass (T-057), where the budget starts:** a compose run (P1, the P10 recompose) from the run's start, so its budget spent before the first call gives the stored COORDINATOR_FALLBACK version with `model_called` false (as the kill switch's); a P5 or P7 turn from its first model call (its FALLBACK requires `model_called` true) (§2.7) | decision (b) (T-057) |
| 9 | **Fix pass (T-057):** usage reports merge count by count (the adapter may report counts in parts); the API hands every run its limits from its frozen configuration (an injected run registry can't drop the budget); `planner.run.budget_s` 1–600 s, `planner.run.grace_s` 1–60 s, `planner.kill_switch.read_timeout_s` 1–30 s, checked at start-up; CHAT trace entries of stopped calls carry their place in the turn (`call`); P16's "too late" wording (§2.7, §2.12, P16) | U-2, U-3, U-4, U-6, U-8 |

### v1.2.3 changelog (T-042 fix pass 2, 25 Dec 2026)

`MJ-Contract: api-v1.2.3; contracts-v1.5.4`. One schema change (the OUT_OF_SCOPE text pattern), so this is a new frozen copy, `app/contracts/api-v1.2.3`. Each line names the QA T-046 finding it closes (`ops/reviews/T-046-review.md`; C-48).

| # | Change (where) | Closes |
|---|---|---|
| 1 | P16 stops a P5 chat turn and a P7 regenerate run as it stops P1: at its next checkpoint (before and after each model call, before the version or the reply is stored) the run ends `done` CANCELLED; nothing is stored and nothing is sent after the cancel point. A model call already in flight is discarded when it returns, since the transport has no abort (the J-1(b) gate stands); its trace is written, flagged cancelled (§4 P16) | **R-1** (Minor) |
| 2 | The server sends nothing out: the gate refuses network and mail modules in the server code (only the local `node:http` adapter, to serve), and a test with every outbound hook spied proves P17 never sends the address (§4 P17, §8) | **R-2** (Minor) |
| 3 | §2.8 CHAT: a change block may end with the new version's PLAN notice (`notice`(MISSING_DATA_…, PLAN), e.g. "no step-free stay found" when a stay can't meet the need: NEED_UNMET), and the reply may still follow. Only a TURN notice ends the reply | R-3 |
| 4 | P13 during a P5 or P7 run stores the paid call's trace erased, as P1 does, and the run ends quietly (no handler alert) (§4 P13) | R-4 |
| 5 | PlanEvent.v1 pins OUT_OF_SCOPE's text by pattern, not only its template ID (§5) | R-5 |
| 6 | P5: an EMERGENCY text is screened before a reused key is refused. With a key that holds another request it gets the emergency text, not 422: the turn is filed under a key of its own (nothing is stored under the client's key), and its retry replays it (§2.5, §4 P5 build rules) | R-6 (decided, C-48) |
| 7 | P10: a recompose keeps the services the patient removed out, as it keeps locks (contracts v1.5.4 §7.3, §7.4); ADD_ITEM can put them back (§4 P9, P10) | R-7 (decided, C-48) |

### v1.2.2 changelog (T-042 fix pass, 24 Dec 2026)

`MJ-Contract: api-v1.2.2; contracts-v1.5.3` (§2.1 catches up: the app has sent `contracts-v1.5.2` since T-045 adopted it). One schema change (the OUT_OF_SCOPE pin), so this is a new frozen copy, `app/contracts/api-v1.2.2`. Each line names the T-045 finding it closes (`ops/reviews/T-042-cross-review.md`).

| # | Change (where) | Closes |
|---|---|---|
| 1 | P5: a `show_notice` after a stored chat change is shown, EMERGENCY above all (an ALERT), after the change block, with its NOTICE row (`model_called` true, text as shown); the turn ends `done` VERSION_CREATED. Only the fallback notice is left out once a change stands (step 8) (§2.8, §4 P5) | **X-1** (Major) |
| 2 | P5: `planner.chat.max_slots_per_change` counts the regenerate calls of the whole turn; past it the tool result is `{changed: false, reason: SLOT_LIMIT}` (§2.7, §4 P5) | **X-2** |
| 3 | P5: the resolved reply is checked with the 30 bracket characters and their NFKC forms (record values included) before it is sent (§4 P5 reply checks) | **X-3** |
| 4 | P7: a NEED_UNMET version keeps the option's label and reason codes (contracts v1.5.2 §7.2, §7.5 step 7); re-ranked stays join the allow-list with their `{{distance:…}}` token (T47-1) (§4 P7) | **X-4**, N-2 |
| 5 | Records: a record whose shown text (display names, hub city, in-person location) holds a bracket character is refused where it enters (seed, WP-14 loader, WP-19); at the planner's retrieval step an optional record is left out and a bad hub or travel agent gives the coordinator hand-off, with an alert. Never a stream error (§2.6 exception map) | **X-5** |
| 6 | P9 ADD_ITEM restores from the latest generator run (the compose run or a P10 recompute, which keeps its own run in the version's working set); IN_THE_PAST is checked before the rules, on the hub's date (Asia/Kolkata) (§4 P9, P10) | **X-6**, N-3 |
| 7 | OUT_OF_SCOPE is pinned to `ntc_out_of_scope.v2`: "…For anything else, you can ask our team when you request this journey." (contracts v1.5.3, Q27) (§5, PlanEvent.v1) | **X-7** |
| 8 | P5 checks the run lock (409) before the daily turn count (429); P13 drops the plan's run buffers at once; in a P10 recompose a lock that follows its hospital keeps its USER mark; in a recompute `locked` follows the pin result (§4 P5, P10, P13) | N-1, N-4, N-6, N-7 |

### v1.2.1 changelog (T-042c, 24 Dec 2026)

`MJ-Contract: api-v1.2.1; contracts-v1.5.1`. A schema pattern changes and an endpoint is added, so this is a new frozen copy (`app/contracts/api-v1.2.1`), not a documentation patch.

| # | Change (where) | Closes |
|---|---|---|
| 1 | Contracts v1.5.1 adopted: the P7 re-rank (§7.5, `rerankSlot`), L-2's refusals, L-3/X-3 look-alike brackets, L-5; CONSTRAINT_NOT_APPLICABLE joins EDIT_NOT_ALLOWED's reasons (P7 422; P5 a tool result) (§2.6, P7) | C-44, Q23; T-047 hand-off 1 |
| 2 | Every no-bracket pattern of the API schemas (PlanView, PlanEvent, and for the same texts PlanMessageList and PlanDiff) holds contracts §5.2 rule 4's 30 characters: ASCII `[ ] { }` and 26 look-alikes, as RenderedPlan.v1 (§2.9) | T-047 hand-off 4 (K-1, L-3) |
| 3 | E29 examples: `stay_ccu_T02`'s reason codes are ACCESSIBLE only and its LOWEST_RANGE "Why this?" line is gone (under §7.5, T03 is cheaper); the version's `validation.checks_run` lists V2, which the regenerate validator runs; every example says `optgen-1.5.1`. Checked against the app's own output for the same change; the app's overlay `CONTRACTS_V151_EXAMPLE_TEXT` is deleted (§11) | T-047 hand-off 3 |
| 4 | P10 as built: recompute (no model) on the version's own options with locks pinned, picks and removals kept, reason codes drop only, V16 plus C-19's full-tie rule, else a recompose; recompose = P1's compose run with PC-7, cause RECOMPOSE, one daily plan, a generation slot; a lock it can't keep is 409 EDIT_BLOCKED with `blocked_by` before the stream; Undo returns from a NOTICE_ONLY or COORDINATOR_FALLBACK version P10 made (§3, §4 P10) | WP-16 part 2; PC-7 (C-45) |
| 5 | P12, P13 and P14 as built, including P13's metrics-only traces with the J-10 rule behind one setting `erasure_drop_retrieved_ids`, **pending counsel (FA-3, DM-17)** (§2.7, §2.12, §4) | WP-16 part 2; J-10 |
| 6 | New P17 `POST /plans/{plan_id}/enquiries`: email only, the notice code, the contact consent, stored with the plan; no outbound email (a local log of IDs and the code) (§1, §4 P17, §7) | T05-m7 (C-33, C-44) |
| 7 | §12: T05-m7's route is built; the condition stays open until replies are staffed, counsel's contact-consent text exists and an outbound email channel is approved. J-1 and J-4 unchanged and open | T05-m7, J-1, J-4 |
| 8 | Bodies: an unknown member is reported at its parent's path, never by its name (K-4); P13 and P16 take no body (no Content-Type needed) or `{}` (K-9) (§2.1, §2.6, P13, P16) | **K-4**, **K-9** |
| 9 | Configuration: `erasure_drop_retrieved_ids` (J-10, pending counsel) and `consent_text_versions` (C1 for P17, C2/C3/C7 for P12; null = no current text, the route fails closed) (§2.7) | J-10, C-44 |

### v1.2 changelog (T-042a, 24 Dec 2026)

`MJ-Contract: api-v1.2; contracts-v1.5`. Schema files keep their `*.v1.json` names until data is persisted (WP-14) or a client outside the repository exists (C-41); the `$comment` of each schema and the frozen copy `app/contracts/api-v1.2` name the version.

| # | Change (where) | Closes |
|---|---|---|
| 1 | Contracts v1.5 adopted throughout: catalogue v1.5 texts, 26 notice codes, PC-8 chat history, K-1, PC-10 (§2.1, §2.9, §4, §5) | C-41, C-42 |
| 2 | New `schemas/PlanVersionList.v1.json` for P4 (newest first, 50 per page; version 1 has no parent, cause or changes) (§3, P4) | T-038 open item; Sprint 4 scope item 1 |
| 3 | New `schemas/PlanMessageList.v1.json` for P6 (USER text redacted; ASSISTANT and NOTICE text as shown, with no `[ ] { }`) (§3, P6) | Contract check for P6 (T-042a) |
| 4 | EMERGENCY text pinned in PlanEvent: the catalogue sentences exactly, "call <number>." with the number in the dialable shape, the hotline sentence present exactly when `config_slots` lists HOTLINE, and `config_slots` = [EMERGENCY_NUMBER] or [EMERGENCY_NUMBER, HOTLINE]. `config_slots` lists slots in the order the text uses them (§5) | **H-2** |
| 5 | PREFERRED_HOSPITAL_NOT_PLACED pinned: `ntc_preferred_not_placed.v1`, INFO, scope PLAN, BANNER, fixed text, no slot (§5) | Q17 (T-041 item 2) |
| 6 | `chat.disabled_reason` NO_VERSION for a session with no version (a P1 cancelled before version 1); READ_ONLY only when `read_only` is true (§3, PlanView.v1) | **J-11** |
| 7 | `emergency_number` whose digits are all zeros is refused at start-up unless the test-only setting `allow_synthetic_emergency_number` is on (tests and the local demo only); `hotline`, when set, must be dialable too (§2.7) | **K-2** |
| 8 | Kill switch: read before every model call only (not at the start of a run), so screens always run first; a flag store that can't be read counts as **on** (fail-safe: the coordinator hand-off, never an error) (§2.10) | **K-5**, **K-8** |
| 9 | Idempotency: only an answer the server stored keeps its key (a stream that opened, a JSON response); a 5xx before a stream opens stores no key, so the same key can be retried (§2.5) | **K-6** |
| 10 | P5: history = `chatHistory(base_version, earlier turns)` (contracts v1.5 §4.1, PC-8); replies run through V4 including BARE_BRACKET (K-1), so a bracket is a retry, never an invalid `message` event; the reply is also checked against the `message` event schema before it is sent, and a reply that still fails ends in the TURN fallback (§4 P5) | PC-8, **K-1** (API half) |
| 11 | P9: `edit.kind` REMOVE_ITEM `{item_id}` and ADD_ITEM `{item_id, candidate_id}` with contracts v1.5 §7.4's limits; refusals (422 reasons, 409 ITEM_LOCKED and EDIT_BLOCKED); PlanDiff cause actions REMOVE_ITEM and ADD_ITEM with `candidate_id`; a removed or added item gives `item`, `provider_ref` and `cost` entries. Spec only: built in T-042b (§2.6, §4 P9, §6) | PC-10 (T-041 item 3) |
| 12 | Examples regenerated to contracts v1.5 text (the LOWEST_COST headline, the two superlative "Why this?" lines, the PROTOCOL_DURATIONS sentence, `optgen-1.5.0`) and the emergency example's number is the dialable synthetic `0000-0000` (accepted only under the test-only setting, K-2); `000-TEST` is retired. The app's test-side overlay `CONTRACTS_V15_EXAMPLE_TEXT` is deleted (§11) | T-041 item 5; C-40 |
| 13 | H-6's API half: already in v1.1.1 (P9 D14 line; T-040 CLOSED). No change | H-6 |
| 14 | §9: WP-16 part 2 runs in two halves on one branch: T-042a = P5–P8 with K-2, K-3, K-8; T-042b = P9–P14, the enquiry route, K-4, K-7, K-9, K-10 | Sprint 4 plan |

Decisions applied: G-1…G-12 (above all G-4 AI label, G-9 nothing booked, G-11 numbers from code); F-13 (chat goes to the model only after redaction); F-15 and C-13 (`[REPLY_TIME]` from configuration, no hotline or call-back promise); C-10 (one catalogue); C-11 (clearance is a milestone); C-12 (`margin_minor` null); C-18 and C-20 (the only model text a user sees is clarifying questions and chat replies; the explanation stays hidden); C-24 (`MOVE_ITEM_DATE` moves anchored items one level); C-28 (India's emergency number, T05-M3); C-30 (B-8); C-31 and C-32 (contracts v1.4, the PC-6 extension, the WP-16 split); PRD-2 §11.11 kill switch (FLAG-1); contracts README §9 DM-15 (`plan_messages`).

### v1.1 changelog (T-032b, 24 Dec 2026)

| # | Change (where) | Closes |
|---|---|---|
| 1 | P5 screens the raw text in memory, then redacts and strips, then stores the USER row and sends `message`(USER), then the notice. Raw chat text is never stored or echoed, on screened turns too (§4 P5, §2.12) | **T05-M1** |
| 2 | New `schemas/PlanView.v1.json`: its `plan` is RenderedPlan.v1 plus the client projection (options as `client_option`, `rendered.options[].explanation` null, the stored unresolved `clarifying_questions` not sent, `rendered.clarifying_questions` with no `[ ] { }`, `explanation_shown` false). Every JSON read response (P2, P3, P8, P9, P11, P14) validates against it (§2.9, §3, §9) | **T05-M2** |
| 3 | One configuration key `emergency_number`: India's public number (112 [VERIFY], founder action FA-13), replacing `emergency_number.<country>` (§2.7) | **T05-M3** (C-28) |
| 4 | TURN-scope KILL_SWITCH and COORDINATOR_FALLBACK use catalogue v1.4's `ntc_kill_switch_turn.v1` and `ntc_coordinator_fallback_turn.v1`, with no promise; the PLAN templates (with `[REPLY_TIME]`) only where a COORDINATOR_FALLBACK version is stored. The schema pins template, text and slots per scope (§2.10, P5, P7, §5) | **T05-M4** (PC-5) |
| 5 | §2.8 CHAT order: a screen notice ends the turn ("emergency always wins": no tool call or reply after it); a `show_notice` or fallback notice ends the model phase (no reply after it; text the model also wrote is dropped) | T05-m1 |
| 6 | `done.no_change_reason` SCREENED, with `model_called` false by schema; FALLBACK for a failed model call or reply | T05-m2 |
| 7 | Each notice code allows only its own template IDs and severity; each warning code its own chip (fixed text, or "never shown"); progress templates and texts pinned; `option.rendered` refs RenderedPlan `$defs/rendered_option` (no-slot pattern on every code-rendered text). WP-16 test: every notice and chip text equals the catalogue render (§5, §9) | T05-m3 (PC-1, PC-3) |
| 8 | WP-16 test: V7 re-run on the stored unresolved reply text, and `text_shown` = resolve(text, version) (§9) | T05-m4 |
| 9 | A regenerate (P7, a P5 change) BLOCKs any outcome not present in the parent that would BLOCK under AI_DRAFT, and keeps the parent's USER_EDIT WARNs (§2.11); WP-16 test (§9) | T05-m5 |
| 10 | P6 NOTICE rows serve the rendered notice text stored with the row (`plan_messages.text_shown`), never a re-render with today's configuration (§2.12, §3) | T05-m6 (proposal 6) |
| 11 | Enquiry route linked to `plan_id` listed (§7), and a go-live condition: no notice that promises contact ships before it (§12) | T05-m7 |
| 12 | REGENERATE order: `tool_status` FINISHED comes after the change block; the E29 example follows it (§2.8, §11) | T05-n1 |
| 13 | P14 changes no `plan_messages` column: chat message expiry derives from `plan_sessions` (`expires_at`, `last_activity_at`); `plan_messages.expires_at` is dropped in WP-11 (§2.12, P14) | B-8 (C-30) |
| 14 | `notice` events take NO_ALTERNATIVE and CHANGE_FAILED (TURN, no promise) with `done` reasons of the same name (P7, P5, §5) | PC-4 (proposal 3) |
| 15 | `warning` events carry `rendered.warnings[]`' `shown` and `text`: the renderer decides (D32, proposal 2), the UI never does (§5) | PC-2 (proposal 5) |
| 16 | `progress` events use catalogue `prg_*.v1` (`text`, `done_text`); UI error states use catalogue §1a; the 429 body carries `limit_value` for `[PLAN_LIMIT]` (§2.6, §5, §5.1) | PC-3, PC-4 (proposal 7) |
| 17 | §2.11's label rule confirmed as contracts §7.2, plus the CEO-accepted extension: a changed PATIENT_CHOICE or ACCREDITATION option that would make a remaining superlative false becomes CUSTOM too | PC-6 (proposal 8; C-32) |
| 18 | Pipeline exceptions mapped: a ProjectionError becomes the coordinator hand-off (a COORDINATOR_FALLBACK version) or a 500 with an alert, never a raw exception; `LanguageNotAvailableError` is 422 LANGUAGE_NOT_AVAILABLE before any stream (§2.6, P1) | T-030 §5 note; W-2 |
| 19 | §9: WP-16 part 1 = P1, P2, P3, P4, P15, P16, the kill switch on P1 and `ai_traces` written; part 2 = P5 to P14 | C-32 |
| 20 | P1 sends plan notices in catalogue §1 priority order; `RenderedPlan.notices` keeps the stored code order | T-032b review Y-5 |
| 21 | Examples rebuilt from the app's own code (WP-08 renderer; the eval harness's MOVE_ITEM_DATE): v1.4 headlines, `rendered.warnings`, the fallback version's WP-08 shape (mode COORDINATOR, visa kept), the moved flight's anchor offset, rule warnings with no `item_id`, JSON Pointer failure paths (§11) | v1.0 example drift; contracts v1.4 |
| 22 | `MJ-Contract: api-v1.1; contracts-v1.4`. Schema files keep their `*.v1.json` names because nothing consumes them yet (contracts deviation 32's reasoning); from the first WP-16 commit on, every schema change bumps the file version (§2.3) | C-32 (2) |

### v1.1.1 (T-038 fix pass, 24 Dec 2026): documentation only

No schema, endpoint or behaviour change; `MJ-Contract` stays `api-v1.1; contracts-v1.4`.

| # | Change (where) | Closes |
|---|---|---|
| 1 | A retry after a failure sends the same body with a new `Idempotency-Key` (§2.5) | T-039 J-6 |
| 2 | Hard gate before WP-13's first live model call: the run budget and an abort signal (§12) | T-039 J-1 (C-39) |
| 3 | Go-live condition: a server-side key for the anonymous daily limit before the planner is publicly reachable (§12) | T-039 J-4 (C-39) |

---

## 1. Endpoints at a glance

Base path `/api/v1`. "Stream" = `200 text/event-stream` with PlanEvent.v1 events (§5). "View" = the PlanView JSON of §3.

| ID | Method and path | Returns | Model call? | Traces to |
|---|---|---|---|---|
| P1 | `POST /plans` | Stream (COMPOSE) | Yes, unless screened or kill switch | PRD-2 §11.1–11.4, §11.11; AC-D5, D7, D11; Engine Spec §1 |
| P2 | `GET /plans/{plan_id}` | View (current version) | No | AC-C3, AC-D12 |
| P3 | `GET /plans/{plan_id}/versions/{n}` | View (version n) | No | §11.9 step 5 (versions with a diff) |
| P4 | `GET /plans/{plan_id}/versions` | Version list | No | FI-2 version history |
| P5 | `POST /plans/{plan_id}/messages` | Stream (CHAT) | Only after the screens pass | §11.3, §11.12; AC-D3, D13; F-13 |
| P6 | `GET /plans/{plan_id}/messages` | Message list | No | AC-C3 (resume on another device) |
| P7 | `POST /plans/{plan_id}/items/{item_id}/regenerate` | Stream (REGENERATE) | Yes, if a candidate fits | §10.2, §11.3; AC-D4 |
| P8 | `PUT /plans/{plan_id}/items/{item_id}/lock` | View | No | §10.2 lock |
| P9 | `POST /plans/{plan_id}/edits` | View | No | §10 item edit; AC-C1; contracts §7.1 |
| P10 | `POST /plans/{plan_id}/request-changes` | Stream (REQUEST_CHANGE) | Only when the change needs a new composition | §10.2 "every edit runs the rules and cost engine"; E30, E96, E97 |
| P11 | `POST /plans/{plan_id}/undo` | View | No | T-003 D14 (Undo) |
| P12 | `POST /plans/{plan_id}/options/{option_id}/request-journey` | 201 journey | No | §11.9 steps 1–2; G-9; Module A C2, C3, C7; AC-A2 |
| P13 | `DELETE /plans/{plan_id}` | 204 | No | C8 withdrawal; §16.3; DPDP erasure |
| P14 | `POST /plans/{plan_id}/claim` | View | No | FA-10, AC-A5, AC-D12 |
| P15 | `GET /plans/{plan_id}/runs/{run_id}/events` | Stream (resume) | No | UX "stream drops" (T-003 §4) |
| P16 | `POST /plans/{plan_id}/runs/{run_id}/cancel` | 202 | Stops further calls | UX 02-C "Stop planning", 05-B "Stop" |
| P17 | `POST /plans/{plan_id}/enquiries` | 201 | No | **v1.2.1:** T05-m7 (the record behind a contact promise); F-15; C-44 |

Path style: sub-resources (`/claim`, `/regenerate`) replace PRD-3 §15.5's colon verbs (`plans/{id}:claim`), because a colon inside a Next.js dynamic segment is captured as part of the ID. PRD-3 §15.5's free-text `"instruction"` on regenerate is dropped: free text reaches the planner only through P5, behind the screens (F-13, E94).

---

## 2. Conventions

### 2.1 Transport and format
- HTTPS only. JSON in UTF-8. Request bodies need `Content-Type: application/json` (otherwise 415); this also stops simple cross-site form posts.
- `snake_case` names. Dates `YYYY-MM-DD`; timestamps UTC ISO 8601 with `Z`. Money is integer minor units with a currency, in the RenderedPlan shapes (ADR-007).
- Request bodies are closed: an unknown field is a 400 (**v1.2.1, K-4:** reported at its parent's path with UNKNOWN_FIELD; a member's name is submitted content too, so it is never echoed). Body limit 16 KB; chat text 1–1,000 characters. **v1.2.1 (K-9):** P13 and P16 take no body; a request with no body needs no `Content-Type`, and `{}` as JSON is accepted too.
- Every response carries `Cache-Control: no-store` (plans hold the procedure and travel details, class PD), `MJ-Contract: api-v1.2.5; contracts-v1.5.4` (v1.2.5) and `X-Request-Id` (the client's value if it sent a ULID, else the server's). Plans are always returned in the client projection (§2.9).

### 2.2 IDs
| Thing | Pattern | Notes |
|---|---|---|
| Plan (plan session) | `pln_…` | RenderedPlan `plan_id`; Data Model `plan_sessions.id` |
| Itinerary | `iti_…` | One per plan session |
| Run | `run_…` | One per streamed request (P1, P5, P7, P10); used to resume or cancel |
| Chat message | `pmsg_…` | DM-15 `plan_messages.id` |
| AI trace | `trc_…` | `ai_traces.id` |
| Journey | `jrn_…` | Created by P12 |
| Option, item, milestone | `opt_A`, `it_A_flight_out`, `ms_A_clearance` | Contracts v1.4 §3. An item keeps its ID in every version of the plan |

Production IDs are ULIDs after the prefix. Examples use readable synthetic IDs. Holding an ID never grants access (§2.4).

### 2.3 Versioning
- **API:** the major version is in the path (`/api/v1`). Within v1 only additive changes: new optional response fields, new event types, new enum values in responses. Clients ignore unknown fields and unknown event types, and treat unknown enum values with a safe default (show nothing new, keep the plan). A breaking change makes `/api/v2`.
- **Schemas:** `PlanEvent.v1.json`, `PlanDiff.v1.json`, `PlanView.v1.json`, `PlanVersionList.v1.json` and `PlanMessageList.v1.json` carry their major version in the name and the contract version (`api-v1.2`, on contracts v1.5) in `$comment`, like contracts §3. **v1.2 (C-41, amending C-32):** the files keep their `*.v1.json` names until data is persisted (WP-14) or a client outside the repository exists; until then the contract version and the frozen copy (`app/contracts/api-v1.2`) identify the version.
- **Plan versions** are something else: the integer `version` of a plan, 1 for the first draft, +1 for every change (§2.11).

### 2.4 Who may call: anonymous plan session or claimed plan
| State | How the caller is recognised | Can do |
|---|---|---|
| **ANONYMOUS** (`plan_sessions.user_id` null) | The device cookie `mj_device`: 256 random bits, `HttpOnly; Secure; SameSite=Lax; Path=/api; Max-Age` 30 days. The server stores only its keyed hash, in `plan_sessions.anon_device_hash` (it already holds the salted device hash used for rate limits; DM-16 records the second use) | P1 (new plans); P2–P11, P13, P15, P16 on plans made on this device. P12 → 401 (sign up first, UX 07-F). P14 needs a signed-in account as well |
| **CLAIMED** (`user_id` set) | The account session (auth provider not chosen: out of scope). The device cookie no longer opens a claimed plan | P2–P13, P15, P16 on own plans. P13 only while no journey exists |
| Anyone else | — | 404 for every plan route: a plan's existence is never revealed |

- **v1.2.1 (T-042c): accounts.** The account session comes from WP-20 (provider not chosen); WP-16 takes it through an injected resolver. Without one, every caller is anonymous and P12 and P14 answer 401. A claimed plan opens only with its owner's account, never with the cookie. Idempotency keys and burst limits are scoped to the user when signed in, else to the device.
- **Cross-site requests.** Cookie-authenticated writes also need an `Origin` header on the configured allow-list (403 otherwise). With `SameSite=Lax` and the JSON content type, that closes CSRF without a token.
- **Expiry.** An anonymous session expires 30 days after creation (PRD-2 §11.2) unless claimed. Between expiry and the daily purge, routes answer 410 `PLAN_EXPIRED` (UX 03-G). After the purge, 404; the client shows 03-G from the `expires_at` it last saw.
- Staff access (review queue, copilot) goes through the console API, not these routes (§7).

### 2.5 Idempotency and concurrency
- **`Idempotency-Key`** (a ULID or UUIDv4) is required on every POST, PUT and DELETE (400 `IDEMPOTENCY_KEY_REQUIRED`). Keys are scoped to the caller (device hash or user ID) and the route, and kept 24 h with a hash of the body.
  - Same key and same body: JSON routes replay the stored response; stream routes re-attach to the same run (as P15 from `seq` 1, or a `done` rebuilt from the stored version once the run's buffer is gone).
  - Same key, different body: 422 `IDEMPOTENCY_KEY_REUSED`. **v1.2.3 (R-6, C-48):** except an EMERGENCY chat turn (P5), which is never refused: it is answered on a run of its own and filed under its own key, so nothing is stored under the client's key.
  - **A retry after a failure uses a new key (v1.1.1, J-6).** A key keeps the first answer the server **stored** for 24 h: a stream route stores its key with the run when the stream opens, so a run that ended in `error` replays that `error`; a JSON route stores its key with its response. "Try again" sends the same body with a new `Idempotency-Key`.
  - **v1.2 (K-6):** a request refused before anything was stored (a 4xx check, a 503, a 500 before a stream opens) stores no key, so the same key retried later is a new request.
- **`base_version`** is required on every change (P5, P7–P12). If it is not the current version: 409 `VERSION_CONFLICT` with `current_version`. The chat model always answers about `base_version`.
- **One run at a time per plan.** A second streamed request, or a change (P8, P9, P11, P12), while a run is active gets 409 `RUN_IN_PROGRESS` with `run_id`. This also keeps the chat prompt cache valid (chat-refine.v1.2: no parallel requests per session).

### 2.6 Errors
Errors before a stream opens, and every error of a JSON route, use this body. It never echoes a submitted value (a value typed in the wrong field could be personal data) and never carries model text.

```json
{"error": {"code": "VERSION_CONFLICT", "retryable": false, "request_id": "01JFZ8Q4W5T7RS9ABCDEF12345", "current_version": 3}}
```

Optional members, by code: `fields[]` = `{path (JSON pointer), reason}` with reason in REQUIRED, TYPE, ENUM, PATTERN, RANGE, UNKNOWN_FIELD, CONST, FORMAT, CONSTRAINT; `current_version`; `run_id`; `retry_after_s`; `limit` (DAILY_PLANS, CHAT_TURNS, REGENERATIONS, BURST) and, v1.1, `limit_value` (the configured limit as an integer, so the UI fills catalogue §1a's `[PLAN_LIMIT]`; a configuration value, never personal data); `consent` = `{type, reason}` with reason MISSING, OUTDATED or WITHDRAWN; `reason` (EDIT_NOT_ALLOWED and PLAN_READ_ONLY reasons below); `blocked_by[]` = `{rule_ref, code, option_id, item_id}`.

| Code | HTTP | Retry? | When |
|---|---|---|---|
| VALIDATION_FAILED | 400 | No | Body fails its shape or a normaliser rule (e.g. `timing.to` before `timing.from`) |
| IDEMPOTENCY_KEY_REQUIRED | 400 | No | Missing header on a write |
| UNAUTHENTICATED | 401 | No | P12 or P14 without an account session |
| CONSENT_REQUIRED | 403 | No | C8 missing, outdated or withdrawn (P1, P5, P7–P11); C2, C3 or C7 missing on P12 |
| BOT_CHECK_FAILED | 403 | No | Anonymous P1 without a valid bot-check token (provider [VERIFY], chosen with the auth provider) |
| ORIGIN_NOT_ALLOWED | 403 | No | Cookie-authenticated write from an unlisted origin |
| PLAN_NOT_FOUND | 404 | No | No such plan, or not the caller's |
| ITEM_NOT_FOUND / OPTION_NOT_FOUND / RUN_NOT_FOUND | 404 | No | ID not in `base_version` (or the run's buffer is gone) |
| PLAN_EXPIRED | 410 | No | Anonymous session past `expires_at`, not yet purged |
| UNSUPPORTED_MEDIA_TYPE | 415 | No | Not `application/json` |
| LANGUAGE_NOT_AVAILABLE | 422 | No | v1.1 (W-2): the request's `language` has no catalogue text yet (only `en` until FA-8). Checked before any stream opens, retrieval or model call (`LanguageNotAvailableError`); `fields[]` points at `/request/language` |
| PAYLOAD_TOO_LARGE | 413 | No | Body over 16 KB |
| IDEMPOTENCY_KEY_REUSED | 422 | No | Same key, different body |
| EDIT_NOT_ALLOWED | 422 | No | P8/P9 target can't take that edit; `reason` in HOSPITAL_DECIDES, SET_BY_CLEARANCE, SET_BY_RULES, CARE_FROM_DISCHARGE_PLAN, NO_DATES, NOT_LOCKABLE, NOT_REGENERABLE, INVALID_RANGE, IN_THE_PAST, FIELD_NOT_CHANGEABLE; **v1.2 (P9 REMOVE_ITEM, ADD_ITEM; contracts v1.5 §7.4):** REQUIRED_BY_RULES, NEEDED_FOR_DATES, SET_BY_CODE, NOT_IN_OPTION, ALREADY_PRESENT, CANDIDATE_NOT_LISTED; **v1.2.1 (C-44):** CONSTRAINT_NOT_APPLICABLE (P7: a constraint that doesn't apply to the slot, contracts §7.5) |
| VERSION_CONFLICT | 409 | No | `base_version` is not current |
| RUN_IN_PROGRESS | 409 | Yes, after the run | Another run is active |
| ITEM_LOCKED | 409 | No | Regenerate or move a locked item |
| EDIT_BLOCKED | 409 | No | The change would make a rule BLOCK in USER_EDIT context (e.g. D3, D7, D10, D17, D20). No version is written. **v1.2.1:** P10 also answers it, with `blocked_by`, for a lock its recompose can't keep (PC-7) |
| UNDO_NOT_AVAILABLE | 409 | No | Current version has no undoable change (§4, P11) |
| PLAN_READ_ONLY | 409 | No | `reason` JOURNEY_REQUESTED (after P12) or NOT_EDITABLE_OUTCOME (NOTICE_ONLY or COORDINATOR_FALLBACK version) |
| JOURNEY_EXISTS / ALREADY_CLAIMED / PLAN_HAS_JOURNEY | 409 | No | P12 twice with another body; P14 on a plan claimed by someone else; P13 after P12 |
| RATE_LIMITED | 429 | Yes | `Retry-After` header and `retry_after_s`; `limit` says which |
| INTERNAL_ERROR | 500 | Yes | Unexpected fault |
| SERVICE_UNAVAILABLE | 503 | Yes | Back-pressure (more than the configured concurrent generations, PRD-3 §15.6) or maintenance; `Retry-After` |

**The kill switch is never an HTTP error.** It reaches the client as a notice inside a run (§2.10). **A model failure is never an error either:** it ends as a COORDINATOR_FALLBACK notice (§4, P1).

The UI's own wording for these states comes from catalogue v1.4 §1a (PC-4): `err_retryable.v1`, `err_not_retryable.v1`, `err_daily_limit.v1` (with `[PLAN_LIMIT]` from `limit_value`), `err_rate_limited.v1`, `err_plan_load.v1` and the rest. No error makes a reply promise, because nothing was stored (T3b-M1).

**Pipeline exceptions → API (v1.1; T-030 §5 note, W-2).** The WP-08 pipeline returns a plan for every model failure (COORDINATOR_FALLBACK); the exceptions it can still raise are mapped like this, and none reaches a client as a raw exception or a stack trace:

| Exception (`src/server/planner`, `src/core`) | When | API |
|---|---|---|
| `LanguageNotAvailableError` | The request's language can't render (W-2) | 422 LANGUAGE_NOT_AVAILABLE, before any stream, retrieval or model call |
| `PipelineSchemaError` on the request | The request fails PlanRequest.v1 | 400 VALIDATION_FAILED with `fields[]` (paths only) |
| `ProjectionError` | A record breaks the ModelView projection (P1 pattern, T-030 §5). **v1.2.2 (X-5):** also a hub city or travel agent name that breaks the record-text rule (contracts v1.5.2 §5.2 rule 4); a bad optional record (hospital, stay, cab, interpreter, care provider) or visa location is left out instead, and an alert `RECORD_TEXT` names nothing but codes | The coordinator hand-off: a COORDINATOR_FALLBACK version holding the answers (as a model failure), with an alert to the console; if no version can be written, 500 INTERNAL_ERROR with an alert. Never a raw exception |
| `PipelineSchemaError` on the produced plan, `RenderError`, `RequestScreenError` | A code or data fault (a plan that fails RenderedPlan.v1, a missing country row) | 500 INTERNAL_ERROR (or the stream's `error` INTERNAL_ERROR) with an alert; nothing stored |
| `LlmTransportError` | No answer, provider error, timeout, malformed response (W-1) | Not raised: the pipeline already ends in COORDINATOR_FALLBACK (TRANSPORT_ERROR) |

### 2.7 Rate limits and configuration
Values are **configuration, not code** ([E], set by ops before G1). Counters live in the job store (Redis), keyed by device hash or user ID, kept 24 h.

| Key | Default [E] | Applies to |
|---|---|---|
| `planner.anon.plans_per_device_per_day` | 3 (PRD-2 §11.2) | P1, and P10 when it recomposes; on the 4th: 429 `DAILY_PLANS` (UX 01-H) |
| `planner.user.plans_per_day` | 10 | Same, signed in |
| `planner.chat.turns_per_plan_per_day` | 30 | P5 (every accepted turn, screened or not) |
| `planner.chat.max_slots_per_change` | 3 | Regenerate calls one chat change may make (§4, P5). **v1.2.2 (X-2):** counted over the whole turn; past it the tool result is `{changed: false, reason: SLOT_LIMIT}` |
| `planner.regenerate.per_plan_per_hour` | 20 | P7 and chat changes |
| `planner.burst.writes_per_minute` | 30 | P8, P9, P11 |
| `planner.max_concurrent_generations` | 50 (PRD-3 §15.6) | Above it: 503 with `Retry-After`. A compose run (P1, the P10 recompose) holds one slot and gives it back once, when its pipeline settles. **v1.2.4 (T-053, J-1(b)):** a cancel, an erasure or the run budget aborts a hung model call, so the pipeline settles at once and the slot comes back at once |
| `planner.run.budget_s` | 60 (1–600) | **v1.2.4 (T-053; C-39, J-1(b)): the run budget.** One deadline per run covering every model call and retry in it. **Where it starts (T-057, decision (b)):** a compose run (P1's compose attempts, the P10 recompose) from the run's start; a P5 turn (its calls: tool rounds, the reply retry and the regenerate calls of a chat change) and P7 (its attempts) from their first model call, because their FALLBACK `done` requires `model_called` true. It is read before every model call; when it fires the call in flight is aborted through the transport's abort signal and no further call is made, and the run ends with its route's fallback: P1 and P10, a stored COORDINATOR_FALLBACK version (PLAN notice `ntc_coordinator_fallback.v2`, §2.10's table; `ai_traces` fallback reason RUN_BUDGET), also when the budget was spent before the first call (then `model_called` false, as the kill switch's hand-off); P5 and P7, the TURN notice COORDINATOR_FALLBACK (`ntc_coordinator_fallback_turn.v1`) and `done` FALLBACK, except that a P5 change already stored stands with no fallback notice (§4 P5 step 8). An answer that arrived before the deadline is used as usual (a P5 `show_notice` still ends the turn with its notice, X-1); an answer that arrives after the abort is never used or stored, and only the aborted call's trace (§2.12) and the route's fallback are written. **v1.2.5 (W-5; F-46 (1), C-57): one exception.** A P5 chat call's late answer that carries an EMERGENCY `show_notice` still shows its ALERT before the route's fallback, and its NOTICE row is stored under W-2's rule; nothing else in it is used (§4 P5 build rules). P7 and a P5 change's regenerate calls read structured output only, so their answers carry no notice (§4 P7). The kill switch, read before every model call, wins over the budget (§2.10). **Abort signal:** every model call carries its run's signal; P16 and P13 abort it as the budget does (§4 P13, P16); nothing is sent once it has fired. **What is bounded (T-057, U-1):** the budget bounds model calls; the run itself is bounded by its watchdog (`planner.run.grace_s`) and the flag read by `planner.kill_switch.read_timeout_s` (§2.10). A run still open `planner.run.grace_s` after its deadline (a P5 or P7 turn before its first call: after its start plus `planner.run.budget_s`) is hung outside a model call (a retrieval, store or rate read): the server ends it with `error` INTERNAL_ERROR (retryable; any open `tool_status` closes FAILED first), its slot back and, for a compose run, its daily plan back; the run row is FAILED, so the plan is unlocked, and nothing more is sent to the model. A run that resumes within the grace takes its route's fallback itself. A store write already in flight when the server ends a run may still land: store and retrieval calls get the run's signal or a statement timeout with the Postgres store (T-052) |
| `planner.run.grace_s` | 2 (1–60) | **v1.2.4 (T-057, U-1):** how long a run may stay open after its deadline, or after a P16 cancel, before the server ends it itself (above and P16) |
| `planner.kill_switch.read_timeout_s` | 2 (1–30) | **v1.2.4 (T-057, U-1):** a flag-store read with no answer by then counts as unreadable, so the kill switch is on (K-8, §2.10) |
| `planner.run.buffer_ttl_s` | 600 | How long P15 can replay a run |
| `planner.sse.heartbeat_s` | 15 | Comment line `: ping` |
| `planner.anon.session_days` | 30 (PRD-2 §11.2) | `expires_at` |
| `planner.kill_switch` | false | FLAG-1; start-up value `PLANNER_KILL_SWITCH` (`app/docs/configuration.md`; template `app/env.example`, F-21); live value in the flag store |
| `reply_time` | "within 2 business days" (F-15) | Fills `[REPLY_TIME]` |
| `hotline` | empty (F-15, C-13) | `{?HOTLINE: …}` renders only when set. **v1.2:** when set, it must be dialable like `emergency_number` (the server refuses to start otherwise) |
| `emergency_number` | India's public emergency number: 112 (ERSS) [VERIFY, founder action FA-13]; empty until verified, and the server refuses to start while it is empty (H-3, C-34) or not dialable (J-3: ASCII digits, an optional leading "+", single spaces or hyphens between digit groups, 2–15 digits) | One value (v1.1, T05-M3; C-28): fills `[EMERGENCY NUMBER]` in "If you're already in India, call [EMERGENCY NUMBER]." Never the home country's number, never keyed by origin or nationality. **v1.2 (K-2):** a number whose digits are all zeros (the synthetic-data rule's form, e.g. `0000-0000`) is refused unless the **test-only** setting `allow_synthetic_emergency_number` is on; only tests and the local demo set it, never a deployed configuration. Examples use the synthetic `0000-0000` |
| `allow_synthetic_emergency_number` | false | **v1.2 (K-2), test-only:** lets an all-zero synthetic `emergency_number` start the server (tests, the local demo). Never set in a deployed configuration |
| `c8_text_version` | Current C8 notice ID (T-010/T-017 text) | P1 consent check |
| `consent_text_versions` | `{c1, c2, c3, c7}`, each null until its text exists | **v1.2.1:** P17 checks C1 (contact consent; its wording waits for counsel, C-44), P12 checks C2, C3 and C7. null = no consent can be current: the route answers 403 (fails closed) |
| `erasure_drop_retrieved_ids` | true | **v1.2.1 (J-10), PENDING COUNSEL (FA-3, DM-17):** whether P13 drops `ai_traces.retrieved_ids` (record IDs that name the procedure). true drops them; only counsel's written answer may set false |

### 2.8 Streaming (SSE)
- Response: `200`, `Content-Type: text/event-stream; charset=utf-8`, `Cache-Control: no-store`, `X-Accel-Buffering: no`, plus `MJ-Plan-Id` and `MJ-Run-Id` headers. Clients use `fetch` with a streamed body (EventSource can't POST).
- Framing per event: `id: <seq>`, `event: <type>`, `data: <one PlanEvent.v1 JSON object on one line>`, blank line. A comment line `: ping` every `planner.sse.heartbeat_s`.
- Every event carries the envelope `schema_version`, `type`, `plan_id`, `run_id`, `run_kind`, `seq` (1, 2, 3…), `at`, `data`. Event types and payloads: §5.
- **Exactly one terminal event**, last: `done` or `error`.
- **Nothing shown is ever taken back.** `option`, `warning` and `plan_changed` are sent only after the version they belong to is stored.
- **Order per run kind** (`?` optional, `*` any number, `+` one or more):

| Run kind | Order |
|---|---|
| COMPOSE (P1, and P10 when it recomposes) | `progress`* → `notice`* → (`option`+ → `warning`*)? → `done` |
| CHAT (P5) | `message`(USER, redacted) first → `notice`(HEALTH_DETAIL_REMINDER)? → either one `notice` (screen: `done` SCREENED; kill switch: `done` KILL_SWITCH) **or** the model phase, where `tool_status`, `action_required` and change blocks (`plan_changed` → `option`+ → `warning`* → `notice`(MISSING_DATA_…, PLAN)?) may interleave, ending with at most one `message`(ASSISTANT) **or** one `notice` (`show_notice`, COORDINATOR_FALLBACK TURN, NO_ALTERNATIVE, CHANGE_FAILED) → `done`. **v1.1 (T05-m1):** a screen notice ends the turn: no `tool_status`, change block or reply follows it (emergency always wins). A notice in the model phase ends the reply: no `message`(ASSISTANT) follows it, and text the model also wrote is dropped and logged. **v1.2:** the HEALTH_DETAIL_REMINDER notice, when sent, comes right after `message`(USER) and before any other notice; the kill-switch notice comes before any model-phase event. **v1.2.3 (R-3):** a change whose stay can't meet the need (NEED_UNMET, as in P7) ends its block with the version's PLAN notice, e.g. MISSING_DATA_NO_ACCESSIBLE_STAY ("no step-free stay found"); it is part of the version, and the reply may follow it. Only a TURN notice (a screen, the kill switch, `show_notice`, COORDINATOR_FALLBACK, NO_ALTERNATIVE, CHANGE_FAILED) ends the reply. **v1.2.5 (V-5):** a turn stopped before its USER row is stored sends only its terminal event: `error` (the watchdog) or `done` CANCELLED (P16 plus the cancel grace). **v1.2.5 (W-5):** the ALERT of an EMERGENCY `show_notice` in an answer the budget discarded ends the model phase, and the TURN COORDINATOR_FALLBACK notice follows it at once, once, before `done` (none after a stored change, §4 P5 step 8); if their rows can't be stored, only the ALERT has gone out (W-2) |
| REGENERATE (P7) | `notice`(KILL_SWITCH, TURN) → `done` **or** `tool_status`(STARTED) → ( `plan_changed` → `option` → `warning`* → `notice`(MISSING_DATA_…, PLAN)? )? → `notice`(NO_ALTERNATIVE, CHANGE_FAILED or COORDINATOR_FALLBACK, TURN)? → `tool_status`(FINISHED or FAILED) → `done`. **v1.1 (T05-n1):** FINISHED or FAILED always comes after the change block, also when P5 calls the regenerate |
| REQUEST_CHANGE (P10, recompute) | `progress`* → `notice`* → ( `plan_changed` → `option`+ → `warning`* )? → `done` |

  Any run may end with `error` instead of `done`. A `plan_changed` is always followed at once by its `option` events. A COMPOSE run that hits a screen, the kill switch or a fallback sends no `option`. COMPOSE and REQUEST_CHANGE notices are part of the version (scope PLAN, by schema); a TURN notice is shown as CHAT_REPLY in a CHAT run and as BANNER in a REGENERATE run.
- **Resume (P15).** After a drop, the client calls `GET /plans/{plan_id}/runs/{run_id}/events` with `Last-Event-ID: <seq>` and gets the events after it. The buffer lives `planner.run.buffer_ttl_s`; after that, 404 `RUN_NOT_FOUND`, and the client reads the plan with P2 (UX: "Retry quietly 3 times, then 02 State D").
- **Closing the connection does not cancel the run** (so it can be resumed). Only P16 cancels.

### 2.9 Client projection and the G-11 guarantee
Plans leave the server in one projection of RenderedPlan.v1 (still valid against its schema):
- `options[].explain.text_template` is `""` and every `options[].items[].explain.text_template` is `null`; `rendered.options[].explanation` is `null`. These hold the model's hidden explanation (C-20).
- **v1.1 (T05-M2):** the top-level `clarifying_questions` (the model's questions as stored, placeholders unresolved) is sent as `[]`; the client shows `rendered.clarifying_questions`, resolved by code, which may hold no `[`, `]`, `{` or `}`. `generated_by.explanation_shown` is false.
- **Enforced on every path:** PlanEvent and PlanDiff in their schemas, and the JSON read path by `schemas/PlanView.v1.json` (P2, P3 and the responses of P8, P9, P11, P14). Showing the explanation later needs a QA re-check (C-18) **and** new PlanView, PlanEvent and PlanDiff versions.
- Everything else of the version is returned to its owner as stored, including `inputs_snapshot` (their own answers).

**Every user-visible string, and where it comes from:**

| Where | Source | Can a model-written number, price or date get through? |
|---|---|---|
| Option, item and totals text (`rendered.*`), chips (`rendered.warnings`), notices, progress labels | Code: catalogue v1.5 templates (C-10) with engine values and configuration; the schemas pin each code's template and fixed text (v1.1, T05-m3) and refuse slot remnants in every code-rendered field (PC-1) | No. The renderer fills every number; templates hold no model text (C-18) |
| `rendered.clarifying_questions[]` (the stored `clarifying_questions[]` is not sent, v1.1) | Model, after V4 and V6–V11 (C-18) | No. V7 rejects any digit outside a placeholder and number words; placeholders are filled by code; PlanView refuses an unresolved `{{…}}` or `[…]` |
| `message` events with role ASSISTANT (P5) | Model, after V4 (including BARE_BRACKET, K-1) and V6–V11 | No, same checks; placeholders resolved by code against the resulting version. **v1.2:** the resolved text is checked against PlanEvent's `message` rule (no `[ ] { }`) before it is sent; a reply that fails is retried or ends in the TURN fallback, never sent |
| `message` events with role USER | The user's own words, redacted and health-stripped (WP-06 `screenMessage().text_redacted`), on screened turns too (T05-M1) | Not a plan fact: shown only as the user's own message bubble |
| Dates set by `MOVE_ITEM_DATE` (P9) | The user's chosen date or offset; every resulting date is computed by the rules engine | No model involved |
| Errors | Codes only | No text at all |

Emergency and clinical screens run on the raw text in memory **before** any model call (contracts README §2, chat-refine.v1.2 steps 1–3). Create, regenerate, edits, request changes and undo take no free text at all.

### 2.10 Kill switch (FLAG-1)
- **v1.2 (K-5; T-038 decision 3, J-8):** read from the flag store **before every model call** (each compose attempt, each chat or regenerate call), and nowhere else: not at the start of a run, so a run a screen stops never reads it. Flag cache at most 30 s, so the switch acts within 1 minute without a deploy (AC-D11).
- Screens still run first: an emergency always gets its notice.
- **v1.2.4 (T-053):** the run budget (§2.7) is read after the kill switch, before every model call: when both apply, the kill switch wins (its notice, no call). **T-057 (SG-4):** P1 and the P10 recompose read the flag before each compose attempt; a P5 turn reads it once, before its first model call (P5 build rules), and again before each regenerate call of a chat change; P7 reads it before its first call. The budget is checked before every model call, including P5's tool rounds and reply retry. **T-057 (U-1):** a flag read with no answer within `planner.kill_switch.read_timeout_s` counts as unreadable: on, alerted. **v1.2.5 (V-7; F-46 (2), C-58):** so does an answer that is not a boolean (`"true"`, `1`, `0`, `null`, an object …): the kill switch is on, with a FLAG_STORE_ERROR alert (codes only; the value is never logged). `true` means on and `false` means off.
- **v1.2 (K-8, C-40): a flag store that can't be read counts as on** (fail-safe). The run takes the kill-switch path of its endpoint (below): the coordinator hand-off on P1 and P10, the TURN notice on P5 and P7. It never ends in `error`, and the failed read is alerted (codes only).
- Behaviour by endpoint:

| Endpoint | With the kill switch on |
|---|---|
| P1 create | A version with `outcome` COORDINATOR_FALLBACK, `options` [], notice KILL_SWITCH (scope PLAN, `ntc_kill_switch.v2` with `[REPLY_TIME]`), `review_state` PENDING_COORDINATOR, so the team has the answers and can prepare the plan. No model call |
| P5 chat | `notice` KILL_SWITCH, scope TURN, template `ntc_kill_switch_turn.v1` ("Our online planner is paused right now. Your plan is saved as it is."), plan unchanged, `done` reason KILL_SWITCH (E92) |
| P7 regenerate | Same as chat (`ntc_kill_switch_turn.v1`, presentation BANNER) |
| P10 request change | Recompute still works (no model). A change that needs a recompose: a COORDINATOR_FALLBACK version holding the new answers (as P1); Undo returns to the previous options |
| P8, P9, P11, P12, P13, P14, reads | Unaffected: no model involved |

**v1.1 (T05-M4, PC-5; catalogue v1.4 §1).** "Our team will prepare your plan [REPLY_TIME]" appears only where a queue record backs it: the PLAN-scope texts (`ntc_kill_switch.v2`, `ntc_coordinator_fallback.v2`) on a stored COORDINATOR_FALLBACK version (P1, a P10 recompose). In a chat or regenerate turn (scope TURN) nothing is stored or queued, so the texts are `ntc_kill_switch_turn.v1` and `ntc_coordinator_fallback_turn.v1` ("We couldn't answer this online right now. Your plan is saved as it is. Nothing has been booked or charged."), with no promise and no configuration slot. PlanEvent.v1 pins template, text and slots per scope, so a TURN notice with the promise is refused.

### 2.11 Who creates a version, the rule context, and labels after a change
Every change to what a plan holds creates a new, append-only version (`itinerary_versions`), with its diff in `itinerary_versions.diff` (= PlanDiff.v1). Reads, chat answers and refusals create none.

| Change | `created_by` | Rule context (dependency-rules.md column) | `generated_by` | `ai_trace_id`, `validation` |
|---|---|---|---|---|
| Compose: P1, P10 recompose | AI | AI_DRAFT: a BLOCK fails V5, retry, then fallback | This compose | This compose's trace and validation |
| Regenerate: P7, P5 change | USER | USER_EDIT, with one tightening (v1.1, T05-m5): an outcome **not present in the parent** that would BLOCK under AI_DRAFT is a BLOCK here too, because the model chose the replacement; the parent's own USER_EDIT WARNs stay WARN. A BLOCK cancels the change (no version, `done` CHANGE_FAILED) | Copied from the parent (the plan is still an AI draft, G-4) | The regenerate trace; its validation |
| Lock, edit, request recompute, undo: P8, P9, P10, P11 | USER | USER_EDIT | Copied from the parent | `null`; `{passed: true, attempts: 0, checks_run: [], failures: []}` |

- Item `edited_by`: USER on items whose dates the user moved, including anchored items that followed (contracts §7.1); AI on an item whose candidate the model re-chose (P7); unchanged elsewhere.
- `review_state` of a new version: PENDING_COORDINATOR in closed beta (every plan); after that, the review router decides. A lock-only version keeps its parent's state.
- **Labels after a change (confirmed: contracts v1.4 §7.2, PC-6; C-28, C-32).** An option whose items change in a user version (a provider, a date or a cost; a lock alone is not a change) and whose label compares the whole option (BALANCED, EARLIEST, LOWEST_COST) becomes **CUSTOM** ("Changed by you", `hdl_custom.v1`), and its HOSPITAL slot loses the superlative reason codes EARLIEST_AVAILABLE and LOWEST_RANGE, so no "Why this?" line compares it. PATIENT_CHOICE, ACCREDITATION and LOGISTICS_ONLY describe the hospital and stay. After every user version, V16 re-checks the remaining EARLIEST and LOWEST_COST options against the other options that are not CUSTOM ("the options we suggested", `hdl_*.v2`). **Extension (T-032a decision 1, accepted in C-32):** only the changed option moved, so V16 can fail only when a changed PATIENT_CHOICE or ACCREDITATION option now beats a superlative; that changed option becomes CUSTOM too, and a superlative option is never relabelled because of another option's change. An undo (P11) restores the parent's labels; a P10 recompute keeps labels only if V16 still holds, otherwise it becomes a recompose. The eval harness applies this rule today (`evals/lib/edit.ts`, E172–E175); WP-16 must match it.
- **Reason codes after a recompute.** Each selected reason code is re-checked for eligibility (README §6.1 table) and dropped if no longer eligible (e.g. IN_BUDGET after a lower budget). None are added without the model.

### 2.12 What is stored and logged
- **Raw chat text is never stored, logged or sent anywhere.** It exists in memory for the screens only (lexicons 0.3.0 order step 1).
- Application logs hold IDs, codes, timings and counts only: never request bodies, chat text, model input or output.

| Endpoint | `plan_messages` (DM-15, redacted text only) | `ai_traces` (Data Model §5 + DM-12, DM-17) | Other records |
|---|---|---|---|
| P1 | — | One COMPOSE row per run, even with no model call (as RenderedPlan.E19): prompt and model versions, effort, inputs hash, retrieved IDs, output, every attempt's validation, tokens incl. cache, cost, latency, flags (kill switch, explanation shown). **v1.2.4 (T-053):** an attempt the run's signal stopped is kept, with `aborted` (CANCEL or BUDGET) and the usage the transport had reported; a budget fallback has fallback reason RUN_BUDGET | `plan_sessions`, `consent_records` (C8), `itineraries`, version 1 with options and items |
| P5 | USER row every turn, redacted and stripped, also on screened turns (T05-M1); then an ASSISTANT row (validated reply, placeholders unresolved, plus DM-18 `text_shown`) or a NOTICE row (`notice_template_id` and, v1.1, the rendered text as shown in `text_shown`, T05-m6; **v1.2.5, W-5:** two NOTICE rows, the ALERT's then the TURN fallback's, §4 P5 build rules) | CHAT row when the model was called; plus a REGENERATE row per regenerate call. **v1.2.4 (T-053):** a call the run's signal stopped counts as an attempt with its reported usage, listed in `validation.aborted` (`{call, attempt, cause}`: its place among the turn's chat calls, 1–3 (T-057, U-8), its reply attempt, and CANCEL or BUDGET). A run the watchdog ended (§2.7) has flags `fault` RunStalled and `error_code` INTERNAL_ERROR instead of `cancelled` | A version per change; `plan_sessions.chat_turns` + 1 |
| P7 | — | REGENERATE row when the model was called (**v1.2.4:** a stopped call as in P5) | A version if changed |
| P8, P9, P11 | — | — | A version |
| P10 | — | COMPOSE row when it recomposes | A version |
| P12 | — | — | `journeys` row, `consent_records` (C2, C3 per hospital, C7), audit `JOURNEY_REQUESTED` |
| P13 | Deleted | Rows of the session keep metrics only (DM-17; v1.2.1: metric flags only, `retrieved_ids` per `erasure_drop_retrieved_ids`; **v1.2.4 (T-057, SG-7):** `validation`, including `validation.aborted` and `validation.attempts[].aborted`, codes and counts only, is kept) | Session, itinerary, versions (with working sets), runs, the plan's keys and enquiries deleted; C8 withdrawal recorded; audit `PLAN_SESSION_DELETED` (IDs only) |
| P14 | No change: message expiry derives from `plan_sessions` (`expires_at` cleared, then `last_activity_at`; DM-15r), so the append-only table is never updated (B-8) | — | `plan_sessions.user_id`, `claimed_at`, `expires_at` null; audit `PLAN_CLAIMED` |
| P2–P4, P6, P15, P16 | — | — (P16: the interrupted call's trace is still written; **v1.2.4:** the call is aborted, and its trace has what the transport had reported) | — |
| P17 | — | — | **v1.2.1:** the enquiry (plan, version, notice code, email address) and its C1 consent record; the transport logs the enquiry ID, plan ID and notice code only, never the address |

---

## 3. Shared shapes

**PlanView** (P2, P3, and the response of P8, P9, P11, P14). **v1.1 (T05-M2): `schemas/PlanView.v1.json`; every one of these responses validates against it (WP-16 test, §9).**

```json
{
 "plan_session": {
  "plan_id": "pln_E01_example",
  "state": "ANONYMOUS",
  "language": "en",
  "created_at": "2027-07-01T04:30:05Z",
  "expires_at": "2027-07-31T04:30:05Z",
  "current_version": 2,
  "read_only": false,
  "read_only_reason": null,
  "journey_id": null,
  "active_run_id": null,
  "undo": {"available": true, "restores_version": 1},
  "chat": {"enabled": true, "disabled_reason": null, "turns_today": 1, "turns_limit": 30}
 },
 "plan": null,
 "diff_from_parent": null
}
```

- `plan` is the version in the client projection (§2.9): RenderedPlan.v1 with the projection constraints (`PlanView.v1.json#/$defs/client_plan`). It is null only when no version exists yet (a P1 run cancelled before version 1). Above, it is shown as null to keep the block short; `examples/PlanView.E01-v2-move-flight-out.json` (P9's response) and `examples/PlanView.E124-fallback-version.json` (P2 on a fallback) are full ones.
- `diff_from_parent` is the version's PlanDiff.v1, or null for version 1. P8, P9 and P11 return the new version and its diff, so the UI can draw "What changed" and Undo without another call.
- `read_only_reason`: JOURNEY_REQUESTED or NOT_EDITABLE_OUTCOME (v1.2.1: JOURNEY_REQUESTED first; `journey_id` is set by P12). `chat.disabled_reason`: C8_MISSING, READ_ONLY (the plan is read-only), LIMIT_REACHED or, **v1.2 (J-11)**, NO_VERSION (the session has no version yet: a P1 run cancelled before version 1). The first that applies, in that order.
- `undo.available` is true when the current version has a parent, was created by P5, P7, P8, P9, P10 or by a recompose, and is not itself an undo, and the plan is not read-only. **v1.2.1:** also on a NOTICE_ONLY or COORDINATOR_FALLBACK version that a P10 recompose made ("Undo returns to the plan", P10), unless a journey exists; P11 accepts it.

**Version list** (P4; **v1.2: `schemas/PlanVersionList.v1.json`**): `{"plan_id", "current_version", "versions": [{"version", "parent_version", "created_at", "created_by", "outcome", "review_state", "cause_action", "changes_count", "options_changed"}]}`, newest first, 50 per page (`?before=<version>`). `cause_action` is the diff's `cause.action` (null for version 1).

**Message list** (P6; **v1.2: `schemas/PlanMessageList.v1.json`**): `{"plan_id", "messages": [{"message_id", "turn_n", "role", "text", "notice_code", "version", "created_at"}]}`, oldest first, 100 per page (`?after_turn=<n>`). `version` is the turn's `base_version` for USER rows, and the version current when the row was written for ASSISTANT and NOTICE rows. `role` is USER, ASSISTANT or NOTICE. `text` is `text_redacted` for USER, `text_shown` for ASSISTANT, and for NOTICE (v1.1, T05-m6) the notice text **as it was shown**, stored with the row in `text_shown`: never re-rendered with today's configuration, so a changed `reply_time` does not rewrite what was promised (as `rendered.notices[].text`, contracts v1.4 §7). `redaction_counts` (in `message` events) uses the lower-case redaction classes `contact`, `document_number`, `name`, plus `health_detail`; WP-06 returns them as CONTACT, DOCUMENT_NUMBER, NAME and `health_terms_removed`, and WP-16 maps them.

---

## 4. Endpoints

Each table lists: request; checks done before a stream opens (they answer with §2.6 errors); what happens and which events are sent; which RenderedPlan fields change; rule context; consent; kill switch; what is written to `ai_traces` and `plan_messages`.

### P1 · Create plan (stream)
`POST /api/v1/plans` → stream, run kind COMPOSE.

| | |
|---|---|
| Request | `{"request": PlanRequest.v1, "consent": {"c8_text_version": "<id>"}, "bot_check_token": "<token>"}`. The token is required when anonymous. `request` is stored unchanged as `plan_sessions.inputs` |
| Checks | Shape (PlanRequest.v1 incl. `consent_c8: true`) and normaliser rules → 400 · `language` renderable (`en` until FA-8) → 422 `LANGUAGE_NOT_AVAILABLE` (v1.1, W-2) · C8 text version current → 403 `CONSENT_REQUIRED` (OUTDATED) · bot check → 403 · daily limit → 429 (with `limit_value`) · capacity → 503. Then the server creates the plan session (`expires_at` = now + 30 days if anonymous), records C8, sets the device cookie if needed and opens the stream |
| Pipeline and events | Contracts README §2 and Engine Spec §1, steps 2–12. `progress` per §5.1 (first one ≤ 2 s). **Screens** (D19 hold, D20, unsupported procedure, not sure, stretcher, more than 5 travellers): a NOTICE_ONLY version (E19) or a LOGISTICS_ONLY plan, as the contracts say. **Kill switch:** §2.10. **Otherwise** retrieve → skeleton → generator → compose (≤ 3 attempts) → validate → cost → V5, V16 → render → store version 1 → `notice`* (the version's notices, sent in catalogue §1 priority order, scope PLAN; `RenderedPlan.notices` keeps the stored code order) → `option` × each option in rank order → `warning` × each warning (with `rendered.warnings`' `shown` and `text`) → `done`. Validation still failing after 2 retries, an unanswered refusal, a timeout, an API error, a malformed provider response (W-1) or **the run budget (v1.2.4, §2.7: the call in flight is aborted, no retry)**: a COORDINATOR_FALLBACK version (options [], notice COORDINATOR_FALLBACK with the PLAN template `ntc_coordinator_fallback.v2`, `generated_by.mode` COORDINATOR, `validation.passed` false) → `notice` → `done` (`examples/PlanEvent.E124-…`). A ProjectionError takes the same hand-off with an alert (§2.6) |
| RenderedPlan fields | All of version 1: `version` 1, `parent_version` null, `created_by` AI, `origin` AI_PLANNER, `review_state` (PENDING_COORDINATOR in closed beta; NOT_REQUIRED for NOTICE_ONLY, as E19), `generated_by`, `outcome`, `inputs_snapshot`, `options`, `rendered`, `validation` |
| Rule context | AI_DRAFT |
| Consent | C8 accepted with the current text before planning (Module A C8; UX D8). Recorded in `consent_records` with `plan_session_id` and the text version hash |
| Kill switch | COORDINATOR_FALLBACK version with notice KILL_SWITCH; no model call |
| `ai_traces` | One COMPOSE row per run (§2.12) |
| `plan_messages` | None (the form has no free text) |

Request example (the E01 request):

```json
{"request": {"origin": {"country": "BD", "airport": "DAC"}, "nationality": "BD", "procedure": {"code": "ORTHO_TKR_UNI"}, "travellers": {"attendants": 1, "patient_age_band": "60-74", "mobility": ["NONE"], "languages": ["bn"]}, "timing": {"mode": "WINDOW", "from": "2027-07-01", "to": "2027-08-31"}, "preferences": {"package": "ESSENTIAL"}, "language": "en", "consent_c8": true}, "consent": {"c8_text_version": "c8.en.v1"}, "bot_check_token": "synthetic-bot-check-token"}
```

### P2, P3 · Get a plan version
`GET /api/v1/plans/{plan_id}` (current) and `GET /api/v1/plans/{plan_id}/versions/{n}` → PlanView.

| | |
|---|---|
| Checks | Access (§2.4) → 404 · expired → 410 · version exists → 404 `PLAN_NOT_FOUND` |
| RenderedPlan fields | None change. The whole version, client projection (§2.9) |
| Rule context, consent, kill switch | Not applicable (a read of the caller's own plan). Unaffected by the kill switch |
| `ai_traces`, `plan_messages` | Nothing written |

### P4 · List versions
`GET /api/v1/plans/{plan_id}/versions` → version list (§3; **v1.2:** validates against `schemas/PlanVersionList.v1.json`). Read only; same access rules as P2.

### P5 · Chat turn (stream)
`POST /api/v1/plans/{plan_id}/messages` → stream, run kind CHAT.

| | |
|---|---|
| Request | `{"base_version": 1, "text": "Can you find a cheaper stay?"}` (1–1,000 characters) |
| Checks | Access · plan editable (else 409 `PLAN_READ_ONLY`) · C8 recorded and current (else 403) · version (409) · no active run (409) · daily turns (429). Then the stream opens |
| Pipeline and events | In this order (contracts README §2; lexicons 0.3.0 `matching.order`; WP-06 `screenMessage`). **v1.1 (T05-M1): nothing is stored or echoed before redaction, on any path.**<br>1. Normalise the raw text in memory only.<br>2. Screen the raw text in memory: **emergency**, then **clinical question, guarantee, other person's data**. The first match decides the route; nothing is stored or sent yet.<br>3. Redact (contact details, document numbers, names), then strip listed health terms, in memory. The raw text is then discarded: never stored, logged, sent or echoed.<br>4. Only now store the USER row (`text_redacted`, `redaction_counts`, `screen_result` = the screen's code or null, `model_called` false for now) and send `message`(USER) with the redacted text.<br>5. Then the notice. **Screened turn:** `notice` EMERGENCY (ALERT; a coordinator alert task if signed in, console §7) or the screen's notice (CHAT_REPLY; plan unchanged, AC-D3), stored as a NOTICE row with its text, → `done` NO_CHANGE, reason SCREENED, `model_called` false. No model call (`examples/PlanEvent.E01-emergency-turn.json`: "…Call me on [contact].", `redaction_counts` {contact: 1}). **Otherwise:** `notice` HEALTH_DETAIL_REMINDER if a term was stripped, and continue.<br>6. **Kill switch** → `notice` KILL_SWITCH (TURN, `ntc_kill_switch_turn.v1`), `done` KILL_SWITCH.<br>7. **Model** (chat-refine.v1.2, tools chat-tools.v1.2, history rebuilt from stored redacted rows, projection P3 of `base_version`). Tool calls: `get_*` → `tool_status`; `show_notice` → `notice` and the reply ends (any text the model also wrote is dropped and logged, REFUSAL grader; `done` NOTICE_SHOWN); `request_plan_change` → the table below.<br>8. The reply is validated (V4, V6–V11). One retry with the error list. Still failing, or the call itself fails (**v1.2.4:** or the run budget stops it, §2.7): `notice` COORDINATOR_FALLBACK (TURN, `ntc_coordinator_fallback_turn.v1`, no promise) and no reply, `done` FALLBACK; but if a change was already stored, no notice, because the "What changed" card stands.<br>9. Placeholders resolved by code against the resulting version → `message`(ASSISTANT) → `done` |
| `request_plan_change` | CHEAPER, DIFFERENT_PROVIDER, ACCESSIBILITY with a slot → regenerate that slot (as P7) → `plan_changed`, `option`, `warning`*. With slot null → each unlocked OPEN slot of the option(s) whose re-ranked top 3 holds a better fit, up to `planner.chat.max_slots_per_change`, in **one** version. SHIFT_DATES, CHANGE_TRAVELLERS, CHANGE_PACKAGE → `action_required` (OPEN_DATES_FORM, OPEN_TRAVELLERS_FORM, OPEN_PACKAGE_FORM); the form submits P10 (`examples/PlanEvent.E01-chat-dates-form-turn.json`). OTHER → no change. Locked slot → no change. The tool result returned to the model holds only `{changed, reason, changed_item_ids, placeholders}` (IDs and placeholders, no numbers) |
| RenderedPlan fields | Answer or refusal: none (no version). Change: a new version as P7; its diff's cause says via CHAT |
| Rule context | USER_EDIT for change versions (§2.11) |
| Consent | C8 recorded for this plan session and not withdrawn (Module A: "accepted before the first chat message") |
| Kill switch | Step 7; screens still run first (E92) |
| `ai_traces` | One CHAT row when the model was called (stage CHAT, DM-17): tool uses, validation, tokens, cost, latency. Plus one REGENERATE row per regenerate call |
| `plan_messages` | USER row every turn, written only after redaction and stripping (step 4): `text_redacted`, `redaction_counts`, `screen_result`, `model_called`. Then an ASSISTANT row (reply with placeholders unresolved, so history never shows the model a number; DM-18 adds `text_shown`) or a NOTICE row (`notice_template_id` and the text as shown in `text_shown`, T05-m6; **v1.2.5, W-5:** two NOTICE rows, the ALERT's then the TURN fallback's). Raw text: never |

**P5 build rules (v1.2, T-042a).** Where the table leaves a choice open, WP-16 does this:
- **Emergency always wins, before the stream too.** After the write checks (origin, JSON, key), the body shape, access (404/410) and an idempotency replay, the raw text is screened in memory. **v1.2.3 (R-6, C-48):** a replay is the same key with the same body; a key that holds another request doesn't refuse an emergency (no 422): the turn is filed under a key of its own, derived from the key and the body's hash, and a retry of it replays it. An EMERGENCY match is answered at once, whatever the version, the read-only state, an active run or the day's turn count (the turn is counted, never refused): `message`(USER, redacted) → `notice` EMERGENCY (ALERT) → `done` NO_CHANGE SCREENED, `model_called` false. The flag store is not read and the model is not called. The rows (USER, NOTICE) and the turn's run (already ended) are written in one store call; if that write fails, the three events are still sent and the failure is alerted: the emergency text must reach the person. Every other turn then gets the remaining checks: read-only (409), C8 (403), `base_version` (409; a session with no version answers 409 VERSION_CONFLICT with no `current_version`), active run (409), daily turns (429).
- **Append-only rows.** The USER row is written before any notice or reply, with `model_called` false (rows are never updated, DM-15). The row that ends the turn (ASSISTANT, or the NOTICE of `show_notice`, the fallback or a form request) carries the turn's `model_called`.
- **History (PC-8, contracts v1.5 §4.1).** `chatHistory(base_version, earlier turns)`: the version's stored, unresolved clarifying questions as one ASSISTANT turn, then, in turn order, each earlier turn that ended in an ASSISTANT reply (its USER `text_redacted`, then the stored unresolved reply). Turns with no reply (screened, kill switch, notice, fallback, form) are left out, so the model never sees a turn it did not answer.
- **Model input** (block B): P3 of `base_version`, the version's placeholder allow-list (the compose run's OptionSets `placeholders`), the history and the redacted turn. Tool calls: `get_*` are answered from the version's candidate set with IDs and booleans only (P1 projection), at most 2 tool rounds per turn [E]; `show_notice` takes a chat-tools notice code (EMERGENCY becomes ALERT; any text the model also wrote is dropped and logged); `request_plan_change` as the table above.
- **Reply checks.** V4 on the version's allow-list (including BARE_BRACKET, K-1) and V6–V11 on the reply; then placeholders are resolved by code against the version (the renderer's own resolver on the version's stored working set, so a value reads exactly as in the plan); then the resolved text must pass PlanEvent's `message` rule (1–600 characters, no `[ ] { }`; **v1.2.2, X-3:** none of the 30 bracket characters nor an NFKC form of one, record values included). Any failure is one retry with block R; a second failure, a refusal or a transport error ends in the TURN fallback. So a bracket is a retry, never an invalid event.
- **Kill switch** (§2.10): read once, before the first model call; on, or unreadable (K-8): `notice` KILL_SWITCH (TURN, CHAT_REPLY), `done` KILL_SWITCH, `model_called` false.
- **Turn record.** `plan_sessions.chat_turns` + 1 and the daily counter `planner.chat.turns_per_plan_per_day` count every accepted turn (screened or not). **v1.2.2 (N-1):** the run lock (409) is checked before the daily turn count (429).
- **v1.2.2 (X-1): a notice after a change.** When a `request_plan_change` stored a version earlier in the turn and the model then calls `show_notice`, the notice is still shown (EMERGENCY as an ALERT) after the change block, its NOTICE row is written (`model_called` true, text as shown) and the turn ends `done` VERSION_CREATED. Only the COORDINATOR_FALLBACK notice is left out once a change stands (step 8).
- **v1.2.2 (X-2): the slot cap.** The regenerate calls of the whole turn count against `planner.chat.max_slots_per_change`; a call past it gets `{changed: false, reason: SLOT_LIMIT}` and nothing is stored.
- **v1.2.4 (T-053): the run budget and the abort signal.** Every call of the turn (chat calls, tool rounds, the reply retry, a change's regenerate calls) carries the run's abort signal and shares one run budget (§2.7), started by the turn's first model call. **T-057 (U-1):** a turn hung outside a model call is ended by the run watchdog (`error` INTERNAL_ERROR, §2.7), also before its first call, and P16 ends it `planner.run.grace_s` after the cancel at the latest (P16). The budget aborts the call in flight, or stops the next one, and the turn ends in the TURN fallback (`notice` COORDINATOR_FALLBACK, `done` FALLBACK); a change already stored stands (step 8), and a change whose regenerate call the budget stopped ends as P7's call failure (COORDINATOR_FALLBACK, `tool_status` FAILED). An answer that arrived before the deadline is used: a `show_notice` is still shown, EMERGENCY as an ALERT (X-1). An emergency turn calls no model, so no budget starts. A cancel (P16) aborts the call too (§4 P16).
- **v1.2.4 (T-053): an EMERGENCY notice that arrived just before a cancel wins.** When P16 lands after the model's answer arrived and before the turn's closing rows are stored, the cancel wins for every reply and notice (R-1: nothing stored or sent after the cancel point), **except an EMERGENCY `show_notice`**: it is shown (ALERT, India's number) and stored as the turn's NOTICE row, and the turn ends as it would have (`done` NOTICE_SHOWN, or VERSION_CREATED after a stored change, X-1). The cancel came too late for it, as a P1 cancel that lands during the commit (P16). Emergency always wins (above), and the model is the second line behind the lexicon screen (C-18). Nothing is sent to the model after the cancel either way (R-9). A P13 erasure is different: its abort has already ended the stream and erases the plan.
- **v1.2.5 (W-2; C-57, C-58): the ALERT first, then its row.** Such an EMERGENCY notice is sent as an ALERT first; its NOTICE row is then stored while the run is still open. If the server has already ended the run (the cancel grace, the watchdog), or the write fails, the row is refused, a STORE_ERROR alert is raised (never thrown), and P6 (and an idempotent replay once the run buffer has expired) may lack it; P15 replays the ALERT while the buffer lives. Only EMERGENCY goes out before its row: every other notice and the reply are sent once their rows are stored. This is the model route's counterpart of the screened route's rule above (the events are sent even if the write fails).
- **v1.2.5 (W-5; F-46 (1), C-57, C-58): an EMERGENCY in an answer the budget discarded is still shown.** A chat call's answer (the first call, a tool round or the reply retry, also after a stored change) that comes back after the run budget fired is discarded by the late-answer guard (§2.7). If it carries an EMERGENCY `show_notice` (its first `show_notice`; no refusal; a fallback model only when cleared, as for an answer in time), its `notice` EMERGENCY (ALERT, India's number) is still shown. Nothing else in that answer is used: no reply, no other notice, no change, no tool round. The call stays a stopped call (`aborted` BUDGET, its usage), and the CHAT trace's `notice_code` is EMERGENCY. The turn then ends as the budget makes it end: **the ALERT → `notice` COORDINATOR_FALLBACK (TURN) → `done` NO_CHANGE FALLBACK** (`model_called` true), with both NOTICE rows; after a stored change, **the ALERT → `done` VERSION_CREATED** (no fallback notice, step 8). The rows follow W-2 (above): the ALERT goes out first; if the rows can't be stored, only the ALERT has gone out, STORE_ERROR is alerted and the turn ends with the same `done`. **With a cancel, C-54 gives the ending (above):** an EMERGENCY answer that arrived with the cancel is shown and stored, and the turn ends as it would have (`done` NOTICE_SHOWN, or VERSION_CREATED); a P16 that lands after a discarded EMERGENCY answer came back is too late for it (the budget's ending stands); an answer that comes back after the turn has ended can't be shown (the stream is over), and after a P16 it is a stopped call (CANCEL, its usage). A change's regenerate calls carry no `show_notice` (§4 P7).

### P6 · Chat history
`GET /api/v1/plans/{plan_id}/messages` → message list (§3; **v1.2:** validates against `schemas/PlanMessageList.v1.json`). Read only; same access rules as P2; `?after_turn=<n>` pages forward (400 VALIDATION_FAILED if it is not a whole number). Lets the chat log come back on another device (AC-C3). NOTICE rows carry the text as it was shown (T05-m6): a later change of `reply_time` does not rewrite them.

### P7 · Regenerate one item (stream)
`POST /api/v1/plans/{plan_id}/items/{item_id}/regenerate` → stream, run kind REGENERATE. This is the UI's "Change" (T-003 board 05).

| | |
|---|---|
| Request | `{"base_version": 1, "change_type": "CHEAPER", "constraints": ["LOWER_COST"]}`. `change_type`: CHEAPER, DIFFERENT_PROVIDER or ACCESSIBILITY. `constraints`: the chat tool's enum (LOWER_COST, KITCHEN, ACCESSIBLE, NEAR_HOSPITAL, VEGETARIAN_FRIENDLY, HALAL_FRIENDLY, WHEELCHAIR_VEHICLE). No free text |
| Checks | Access, editable, C8, version, run, rate (`planner.regenerate.per_plan_per_hour`) · item in `base_version` (404) · item's slot is one of STAY_PRE, STAY_RECOVERY, TRANSFER, INTERPRETER, CARE_PHYSIO, CARE_NURSING, EQUIPMENT (HOSPITAL is never regenerated, RegenerateItem.v1: 422 `NOT_REGENERABLE`) · not locked (409 `ITEM_LOCKED`) |
| Pipeline and events | Kill switch on → `notice` KILL_SWITCH (TURN, `ntc_kill_switch_turn.v1`, BANNER), `done` KILL_SWITCH (no `tool_status`). Otherwise `tool_status` regenerate_item STARTED → the generator re-ranks the slot under the constraints (D10 filters always) → **no candidate fits:** for a need (ACCESSIBLE, WHEELCHAIR_VEHICLE) the item is flagged NEEDS_COORDINATOR with the matching MISSING_DATA notice (a new version, scope PLAN, regenerate-item.v1.3 header); for a preference, nothing changes: `notice` NO_ALTERNATIVE (TURN, `ntc_no_alternative.v1`, UX 05-D) → `tool_status` FINISHED → `done` NO_ALTERNATIVE → **otherwise** the model (regenerate-item.v1.3, RegenerateItem.v1) → validator (candidate in the new top 3, reason codes eligible, slot not locked, hospital untouched, V4, V6–V9, V11, V15, explanation ≤ 400) with ≤ 2 retries; still failing: `notice` CHANGE_FAILED (TURN, `ntc_change_failed.v1`, UX 05-H) → `tool_status` FAILED → `done` CHANGE_FAILED; the call itself fails (transport, refusal, malformed answer; **v1.2.4:** or the run budget stops it, §2.7, with no retry after it): `notice` COORDINATOR_FALLBACK (TURN, no promise) → `tool_status` FAILED → `done` FALLBACK → cost engine on the option → rules in USER_EDIT with the T05-m5 tightening (§2.11; a BLOCK: CHANGE_FAILED as above) → store → `plan_changed` → `option` → `warning`* → `tool_status` FINISHED (after the change block, T05-n1) → `done`. **v1.2.5 (W-5):** the regenerate route reads structured output (RegenerateItem.v1) and offers the model no tools, so no P7 answer, nor the answer of a P5 change's regenerate call, carries a `show_notice`; an answer back after the budget is discarded with nothing shown (the fallback above). W-5 applies to P5's chat calls (§4 P5 build rules) |
| RenderedPlan fields | New version: `version`, `parent_version`, `created_at`, `created_by` USER, `ai_trace_id`, `validation` (§2.11); in the option: `options[].items[].provider_ref`, `.source_ref`, `.last_verified_at`, `.cost`, `.confidence`, `.edited_by` (AI), `.explain`; the contingency item's `.cost`; `options[].totals`; `options[].label_code` and `options[].explain` (§2.11); `warnings`; `rendered.options[]` (its items, totals text, "Why this?" lines and headline) |
| Rule context | USER_EDIT |
| Consent | C8 recorded |
| Kill switch | `notice` KILL_SWITCH (TURN), no change |
| `ai_traces` | One REGENERATE row when the model was called |
| `plan_messages` | None (no free text). When called from P5, the chat turn's rows |

### P8 · Lock or unlock an item
`PUT /api/v1/plans/{plan_id}/items/{item_id}/lock` with `{"base_version": 1, "locked": true}` → PlanView (new version and diff).

| | |
|---|---|
| Checks | Access, editable, C8, version, run, burst rate · lockable: HOSPITAL_TREATMENT (locks the option's hospital: `hospital_consult` and `hospital_treatment` both get `locked`), FLIGHT, GROUND_TRAVEL, ACCOMMODATION, TRANSFER, INTERPRETER, CARE_SERVICE, EQUIPMENT. VISA, PACKAGE_FEE, CONTINGENCY, FOLLOWUP_VISIT, HOSPITAL_CONSULT directly → 422 `NOT_LOCKABLE` |
| Effect | Already in that state: 200 with the current version, no new version. Otherwise a new version; rules are not re-run (locking changes no date or cost); warnings copied |
| RenderedPlan fields | `version`, `parent_version`, `created_at`, `created_by` USER, `ai_trace_id` null, `validation` (§2.11), `options[].items[].locked`; the diff's change entries have field "locked" |
| Rule context | USER_EDIT (no rule runs) |
| Consent, kill switch | C8 recorded · unaffected |
| `ai_traces`, `plan_messages` | Nothing |

What a lock does: P5 and P7 never change a locked item; P9 refuses to move it (409, "Unlock to change", UX 05-M-26); P10 keeps it as `fixed_by` LOCKED_BY_USER (OptionSets.v1; PC-7).

**P8 build rules (v1.2, T-042a).** Body `{"base_version", "locked"}`, closed. Checks in this order: access · read-only (409) · C8 (403) · `base_version` (409) · active run (409) · burst (`planner.burst.writes_per_minute`, 429 BURST) · item in `base_version` (404 ITEM_NOT_FOUND) · lockable (422 NOT_LOCKABLE). The new version copies its parent and changes only `locked` (both hospital items for HOSPITAL_TREATMENT), `version`, `parent_version`, `created_at`, `created_by` USER, `ai_trace_id` null and `validation` (§2.11); `review_state`, labels, warnings and `rendered` are kept (a lock alone is not a change, §2.11). Its diff: cause `{action: SET_LOCK, via: UI, option_id, item_id, locked}`, `undoable` true, one `locked` change per item, `totals` [], no warnings added or removed. JSON route idempotency: the key stores the response.

### P9 · User edits: move one item date (`MOVE_ITEM_DATE`)
`POST /api/v1/plans/{plan_id}/edits` → PlanView (new version and diff). One `edit` per call; `kind` is a closed list, and v1 has one kind.

```json
{"base_version": 1, "edit": {"kind": "MOVE_ITEM_DATE", "item_id": "it_A_flight_out", "date_field": "start", "offset_days": 1}}
```

| | |
|---|---|
| Request | `edit.kind` MOVE_ITEM_DATE · `item_id` · `date_field` `start` or `end` · **exactly one** of `new_date` (ISO date) or `offset_days` (integer, −60…60). Matches the eval action (EvalScenario v1.2: `option` + `item_key` = our `item_id`) |
| Checks | Access, editable, C8, version, run, burst rate · item in `base_version` · not locked (409) · movable item keys: `flight_out`, `ground_travel_out`, `stay_pre`, `stay_recovery`, `transfer`, `interpreter`. Others → 422 with `reason`: HOSPITAL_DECIDES (`hospital_consult`, `hospital_treatment`, `followup`, milestones), SET_BY_CLEARANCE (`flight_return`, `ground_travel_return`: D3, D12), SET_BY_RULES (`visa`), CARE_FROM_DISCHARGE_PLAN (care items, D17), NO_DATES (`package_fee`, `contingency`, `equipment`) · result keeps start ≤ end (INVALID_RANGE) and is not before today (IN_THE_PAST) |
| Effect (contracts §7.1, C-24) | `new_date` sets the field's earliest and latest to that date; `offset_days` adds to both. A flight (start = end) moves both. **Items anchored to the moved item and field move their anchored date by the same days, one level only**; a locked follower stays put. Cost engine recomputes (stay nights follow the dates). Rules D1–D20 in **USER_EDIT**: D1 → WARN + CONFLICT (ARRIVAL_TOO_LATE), D4 → WARN (VISA_TIMING_AT_RISK), D11 → WARN + CONFLICT (FLIGHT_LANDS_TOO_LATE), D14 → WARN (VISA_LEAD_NOT_MET, kept in `warnings[]`; its chip `chip_visa_lead_not_met.v2` is hidden where VISA_TIMING_AT_RISK shows, proposal 2), D2 → WARN + CONFLICT (NIGHT_GAP). Any BLOCK → 409 `EDIT_BLOCKED`, no version |
| RenderedPlan fields | `version`, `parent_version`, `created_at`, `created_by` USER, `ai_trace_id` null, `validation` (§2.11); `options[].items[].dates`, `.flags` (CONFLICT), `.edited_by` (USER), `.cost` of re-priced stays; the contingency item's `.cost`; `options[].totals`; `options[].label_code` and `options[].explain` (§2.11); `warnings`; `rendered.options[]` |
| Rule context | USER_EDIT |
| Consent, kill switch | C8 recorded · unaffected (no model) |
| `ai_traces`, `plan_messages` | Nothing |

**Worked example (E01, option A, `flight_out` start +1 day; contracts §7.1's first example).** The flight moves from 15 to 16 Jul; `stay_pre` and `transfer` (anchored to the flight's start) follow; the first appointment stays on 16 Jul. D1 and D11 warn, and the flight gets CONFLICT; D2 still passes and D6 keeps its draft FLAG. Stay before admission goes from 2–3 to 1–2 nights (US$90–180 → US$40–120); contingency US$110–190 → US$100–190; option A's total without hospital US$1,620–2,490 → **US$1,560–2,430**, with hospital US$5,420–7,690 → **US$5,360–7,630**. Option A becomes CUSTOM. Files: `examples/PlanDiff.E01-move-flight-out.json` and `examples/RenderedPlan.E01-v2-move-flight-out.client.json`.

**Removing a night** (AC-C1; eval action REMOVE_NIGHT, E95) is `MOVE_ITEM_DATE` on the stay's `end` with `offset_days` −1. No separate kind.

**v1.2: REMOVE_ITEM and ADD_ITEM (PRD-2 §10; contracts v1.5 §7.4, PC-10; EvalScenario v1.3). Spec only in v1.2: built in T-042b, matching the eval harness's editor `evals/lib/edit.ts` (E189–E192).** `edit.kind` is now one of MOVE_ITEM_DATE, REMOVE_ITEM, ADD_ITEM.

```json
{"base_version": 2, "edit": {"kind": "REMOVE_ITEM", "item_id": "it_A_transfer"}}
```

```json
{"base_version": 3, "edit": {"kind": "ADD_ITEM", "item_id": "it_A_transfer", "candidate_id": null}}
```

| | REMOVE_ITEM | ADD_ITEM |
|---|---|---|
| Request | `item_id` (an item of `base_version`) | `item_id` (an item the compose run planned for that option and `base_version` lacks); `candidate_id`: one of that slot's top 3 in the compose run's OptionSets, or null for rank 1 |
| Allowed | Item keys `transfer`, `care_physio`, `care_nursing`, `equipment` only (services the traveller may arrange or decline) | Only an item the generator planned for that option (its compose run's OptionSets) |
| Refusals | 404 ITEM_NOT_FOUND (not in `base_version`) · 409 ITEM_LOCKED · 422 EDIT_NOT_ALLOWED with `reason`: HOSPITAL_DECIDES (`hospital_consult`, `hospital_treatment`, `followup`), REQUIRED_BY_RULES (`visa`, `interpreter`), NEEDED_FOR_DATES (flights, ground travel, stays), SET_BY_CODE (`package_fee`, `contingency`) · 409 EDIT_BLOCKED (a rule BLOCK in USER_EDIT on any option of the new version; no version) | 422 EDIT_NOT_ALLOWED with `reason`: NOT_IN_OPTION (never planned for that option), ALREADY_PRESENT, CANDIDATE_NOT_LISTED · 409 EDIT_BLOCKED |
| Effect | The item, its slot and the slot's selection leave the option (no rule reads the slot's candidate; no "Why this?" line names it); an item anchored to it keeps its dates | The generator's item comes back with the chosen candidate and no reason code (no "Why this?" line without the model); an anchored start follows its anchor item's current date, one level (§7.1) |
| Then (both) | Cost engine on the option; rules D1–D20 in USER_EDIT on every option; the label rule (§2.11, contracts §7.2: a BALANCED, EARLIEST or LOWEST_COST option becomes CUSTOM; V16 on the remaining superlatives); render; a new version with `created_by` USER, `edited_by` USER on an added item, `ai_trace_id` null | ← |
| Diff | cause `{action: REMOVE_ITEM, via: UI, option_id, item_id}`, `undoable` true. A removed item gives, in field order, `item` (before: the client item, after: null), `provider_ref` (before → null) and `cost` (before → null); other changed values follow as usual (e.g. the contingency's `cost`, `label_code`), plus `totals` | cause `{action: ADD_ITEM, via: UI, option_id, item_id, candidate_id}`, `undoable` true; `item` (null → the client item), `provider_ref` (null → after), `cost` (null → after), plus the rest as REMOVE_ITEM |

The `provider_ref` and `cost` entries are the ones the eval harness writes (`changes[k]` = PlanDiff `changes`, PC-9), so `cost_diff_shown` holds for a removed or added item; the `item` entry lets the UI draw "Removed" or "Added". Undo (P11) restores the parent's items and labels. After a REMOVE_ITEM, the compose run's assumption codes stay (contracts §7.4: the sentences still read true).

### P10 · Change answers (stream)
`POST /api/v1/plans/{plan_id}/request-changes` → stream, run kind REQUEST_CHANGE (or COMPOSE events when it recomposes). The dates, travellers and package forms submit here (`action_required`, P5).

| | |
|---|---|
| Request | `{"base_version": 1, "changes": {"timing": {"from": "2027-07-31", "to": "2027-09-30"}}}`. `changes` is a JSON merge patch (RFC 7396) on PlanRequest; the merged request must pass PlanRequest.v1 and the normaliser. `language` and `consent_c8` can't change here (422 `FIELD_NOT_CHANGEABLE`). `base_version` may be null only when the session has no version yet (a cancelled P1: "Start again") |
| Recompute or recompose | **Recompute** (no model) when every changed path is in `timing.*`, `travellers.attendants`, `travellers.patient_age_band` or `budget`: selections kept; skeleton dates rebuilt from the hospital anchors and the new window (non-locked user-moved dates are rebuilt too; the diff shows it); cost engine; rules in USER_EDIT; reason codes re-checked (drop only); V16 on superlatives (§2.11). If V16 fails, or any other path changed, it **recomposes**: a compose run with locked items fixed (PC-7), `created_by` AI, AI_DRAFT, counted against the daily plan limit |
| Events | Recompute: `progress` (visa_timing, then composing) → `notice`* → `plan_changed` → `option`+ → `warning`* → `done`. Recompose: as P1 (`option` events for every option) |
| Screens | The structured screens run again: hold country, Wave-4, stretcher or more than 5 travellers (attendants up to 5, PlanRequest.v1) give their notice. A blocking one writes a NOTICE_ONLY version (Undo returns to the plan) |
| RenderedPlan fields | `inputs_snapshot` and everything that follows from it: `options[].items[].dates`, `.cost`, `.flags`, `options[].totals`, `visa.attendants_planned`, `assumptions`, `warnings`, `rendered`; a recompose may change every option |
| Rule context | USER_EDIT (recompute) · AI_DRAFT (recompose) |
| Consent | C8 recorded |
| Kill switch | Recompute works. Recompose: COORDINATOR_FALLBACK version with the new answers and notice KILL_SWITCH |
| `ai_traces`, `plan_messages` | COMPOSE row when it recomposes · none |

Eval mapping: SHIFT_WINDOW (E30, E97) = `timing.from`/`to` shifted; SET_REQUEST_FIELD (E96) = that path.

**P10 build rules (v1.2.1, T-042c).** Body `{"base_version", "changes"}`, closed. Checks: access · read-only after a journey (409) · C8 (403) · `base_version` (409; null only with no version) · active run (409) · the merged request (400, paths under `/changes`) · `language` or `consent_c8` changed (422 FIELD_NOT_CHANGEABLE) · a patch that changes nothing (400 CONSTRAINT). A NOTICE_ONLY or COORDINATOR_FALLBACK version may take new answers (always a recompose). The request edits work from is the version's own `inputs_snapshot`, so later edits use the new answers and Undo restores the old ones.
- **Recompute** (every changed path in the four above, an editable plan with its working set): the generator rebuilds the version's own options (same hospitals, labels and order), rules in USER_EDIT, locked items pinned (PC-7); the version's picks stay (each must still be a candidate of its slot, else it recomposes), slots keep their candidates (a P7 re-rank stays), items the user removed stay removed; reason codes drop only; assumption codes still allowed are kept and newly mandatory ones added (code-rendered sentences); missing-information fields not allowed any more are dropped (V14). Then cost engine, rules in USER_EDIT (any BLOCK: 409 EDIT_BLOCKED with `blocked_by`, nothing stored), V16 against the options that are not CUSTOM, **plus C-19's full-tie rule:** a remaining EARLIEST or LOWEST_COST whose metric ties across two or more suggested options fails too (it would imply the others are later or dearer). A failure recomposes. Labels are kept; the diff's cause is `{action: REQUEST_CHANGE, via: UI, fields}` and dates move with `moved_by` RECOMPUTE. Events: `progress` (visa_timing, composing) → the version's `notice`s → `plan_changed` → `option` × every option → `warning`* → `done` (`model_called` false). The kill switch doesn't apply (no model).
- **Recompose:** before the stream, the run's retrieval is read once and the screens run on the new answers; with locks, the generator is probed with them (and with the removed services below), and a lock the run can't keep is 409 EDIT_BLOCKED with `blocked_by` (no slot, count or call). Then the daily plan limit (429 DAILY_PLANS) and a generation slot (503). The run is P1's compose run (COMPOSE events, no `plan_changed`): version n + 1, `created_by` AI, cause `{action: RECOMPOSE, via: UI, fields}`, AI_DRAFT, locked items pinned (contracts §7.3, PC-7; a pinned item renders `locked` true and keeps its USER mark). **v1.2.3 (R-7, contracts v1.5.4 §7.3, §7.4):** the services the patient removed stay removed: each removable item the latest generator run planned for an option and the version no longer holds is left out of the option that holds that hospital, and the version's working set keeps its generator form, so P9 ADD_ITEM can put it back. Kill switch: P1's coordinator hand-off version with the new answers. **v1.2.4 (T-053):** the run budget as P1 (§2.7): a COORDINATOR_FALLBACK version holding the new answers, and the slot comes back at once. A screen on the new answers: a NOTICE_ONLY version, no plan counted. Undo returns to the version before either. `base_version` null ("Start again"): version 1, no diff.
- **PC-7 readings where contracts §7.3 is silent** (for T-045 and the next contracts version): a lock follows its hospital to the new option; a locked hospital keeps an option (placed as a chosen hospital, without PATIENT_PREFERENCE; unplaced means the Q17 notice); hospital items keep the hospital and take the hospital's dates; a pinned flight's followers (pre-op stay, pickup) move with it one level; "retrievable" = in the slot's eligible pool for the option (D10 included), else unpinned and flagged NEEDS_COORDINATOR; a pinned candidate carries no comparative reason code; a parent WARN stays WARN only if the rule is in a pinned item's `rule_refs` and its warning codes are ones the parent showed. The run's trace lists the locks kept and dropped.

### P11 · Undo
`POST /api/v1/plans/{plan_id}/undo` with `{"base_version": 2}` → PlanView.

| | |
|---|---|
| Checks | Access, editable, C8, version, run · `undo.available` (§3), else 409 `UNDO_NOT_AVAILABLE` |
| Effect | New version n+1 whose options and items equal those of the current version's parent (content copied, not recomputed), with `created_by` USER and cause UNDO (`undoes_version` n, `restores_version` n−1). Rules re-run in USER_EDIT to refresh warnings (they use today's date); a BLOCK → 409 `EDIT_BLOCKED`. Single step: an undo can't be undone (`undoable` false), and the next change makes Undo available again |
| RenderedPlan fields | Every field that differs from the restored version, typically the ones the undone change touched; the diff lists them |
| Rule context, consent, kill switch | USER_EDIT · C8 recorded · unaffected |
| `ai_traces`, `plan_messages` | Nothing |

### P12 · Request the journey (hand-off to the coordinator queue)
`POST /api/v1/plans/{plan_id}/options/{option_id}/request-journey` → 201.

```json
{"base_version": 2, "hospital_ids": ["hosp_ccu_T01", "hosp_ccu_T02"], "role": "SELF", "consents": {"c2_text_version": "c2.en.v1", "c3": [{"hospital_id": "hosp_ccu_T01", "text_version": "c3.en.v1"}, {"hospital_id": "hosp_ccu_T02", "text_version": "c3.en.v1"}], "c7_text_version": null}}
```

| | |
|---|---|
| Checks | Account session and the caller owns the claimed plan (else 401, UX 07-F) · `outcome` PLAN or LOGISTICS_ONLY · option in `base_version` · `hospital_ids` 0–3, unique, each a verified hospital of the plan's hub and procedure (from the plan's candidate set); at least 1 unless the option is LOGISTICS_ONLY · C2 and one C3 per hospital with current text versions; C7 when `role` is CAREGIVER (AC-A2) → 403 · no journey yet (409 `JOURNEY_EXISTS` unless the same idempotency key) |
| Effect | A `journeys` row (state PLANNING, PRD-2 §11.9 step 2) linked to the itinerary, the plan version and the option (DM-22); consent records; audit `JOURNEY_REQUESTED`. The plan becomes read-only to the patient (`read_only_reason` JOURNEY_REQUESTED): later changes are the coordinator's, as new versions with a diff (§11.9 step 5). **Nothing is booked, charged or sent to a hospital by this call** (G-9; the coordinator sends hospital requests, Module J; the patient's name goes to a hospital only at the invitation-letter stage, C-07) |
| Response | `{"journey_id": "jrn_E01_example", "state": "PLANNING", "plan_id": "pln_E01_example", "version": 2, "option_id": "opt_A"}` |
| RenderedPlan fields | None (no new version; the version is attached as it is) |
| Rule context, kill switch | Not applicable · unaffected |
| `ai_traces`, `plan_messages` | Nothing |

**v1.2.2 (X-6, N-3, N-6, N-7):** ADD_ITEM restores from the latest generator run for the plan: the compose run, or a P10 recompute, which keeps its own run (every item, removed ones included) in the version's working set (**v1.2.3, R-7:** or a P10 recompose, which keeps the generator form of each removed service it left out). P9's IN_THE_PAST is checked before the rules, on the hub's date. In a recompose, a lock that follows its hospital to another option letter keeps its USER mark; in a recompute, `locked` follows the pin result. P7 (X-4, N-2): a NEED_UNMET version keeps labels and reason codes, and re-ranked stays join the allow-list with `{{provider:…}}` and `{{distance:…}}`.

**P12 build rules (v1.2.1, T-042c).** Body `{"base_version", "hospital_ids", "role", "consents"}`, closed. Checks in this order: access (404) · the account that claimed the plan (401 otherwise, also for an anonymous plan: sign up and claim first) · an idempotency replay (201 as stored) · a journey already (409 JOURNEY_EXISTS) · `base_version` (409) · outcome PLAN or LOGISTICS_ONLY (409 PLAN_READ_ONLY NOT_EDITABLE_OUTCOME) · active run (409) · the option (404 OPTION_NOT_FOUND) · each hospital verified, of the plan's hub and procedure, in the version's candidate set (400 CONSTRAINT at `/hospital_ids/i`), at least one unless LOGISTICS_ONLY (400 RANGE) · C2, one C3 per hospital, and C7 for CAREGIVER at `consent_text_versions` (403 CONSENT_REQUIRED, MISSING or OUTDATED). One store transaction writes the journey (PLANNING, linked to the itinerary, version and option), the consent records, the audit row and the key; the itinerary gets the journey ID. The plan view then shows `journey_id`, `read_only` true with JOURNEY_REQUESTED, chat disabled READ_ONLY and no Undo; P5 (except the emergency), P7–P11 and P10 answer 409 PLAN_READ_ONLY JOURNEY_REQUESTED, and P13 409 PLAN_HAS_JOURNEY. The journey row and the response hold no money figure (C-12).

### P13 · Delete the plan (C8 withdrawal)
`DELETE /api/v1/plans/{plan_id}` → 204.

| | |
|---|---|
| Who | The anonymous device that made it, or the owner of a claimed plan with no journey (409 `PLAN_HAS_JOURNEY` otherwise: after a journey, withdrawal follows the C2 flow, AC-A3) |
| Effect, at once and in one transaction | Cancel any active run (it ends with `error` PLAN_NOT_FOUND, not retryable; **v1.2.4:** its model call in flight is aborted through the transport's abort signal, and its trace is stored erased) · delete `plan_messages`, versions, options, items, the itinerary and the plan session (with `inputs`) · record the C8 withdrawal (the consent record keeps IDs and times only) · `ai_traces` rows of the session: drop `output` and `inputs_hash`, null `plan_session_id`, keep the metrics (stage, versions, tokens, cost, latency, validation codes) for the planner cost and quality reports (DM-17; [COUNSEL] confirm that metrics-only rows may stay) · audit `PLAN_SESSION_DELETED` with IDs only · rate-limit counters stay until they expire (24 h) |
| After | Every route answers 404 |
| v1.2.1 build rules (T-042c) | No body, or `{}` (K-9). P13's own key is looked up first and kept (it is scoped to the caller, not to the plan), so a retry with it replays 204. One store transaction deletes the chat rows, every version with its working set, the runs, the plan's keys and enquiries, the itinerary and the session; rewrites the session's traces to metrics only (no `output`, `inputs_hash`, `refusal`, session or run; metric flags only: kill switch, explanation shown, cancelled, fault, error code, outcome, fallback reason, transport error, text dropped; `erased_at` set); appends the C8 withdrawal (IDs and times) and the audit row. Whether `retrieved_ids` go is the one setting `erasure_drop_retrieved_ids`, **pending counsel (FA-3, DM-17; review J-10)**: true (the default) drops them. An active run ends at once with `error` PLAN_NOT_FOUND; its later writes end quietly (a run end is a no-op; a late trace is stored erased). **v1.2.2 (N-4):** the plan's run buffers are dropped at once too. **v1.2.3 (R-4):** this holds for P5 and P7 as for P1: a store refusal after erasure keeps the paid call's trace (stored erased) and raises no alert |
| RenderedPlan fields | The plan is gone |
| Kill switch | Unaffected |

### P14 · Claim an anonymous plan
`POST /api/v1/plans/{plan_id}/claim` with `{}` → PlanView.

| | |
|---|---|
| Checks | Account session (401) **and** the device cookie that made the plan (404 otherwise: it proves possession) · claimed by someone else → 409 `ALREADY_CLAIMED` (by this user → 200, idempotent) |
| v1.2.1 build rules (T-042c) | Body `{}`, closed. The account (401), then possession: the cookie that made the plan, or the account that already claimed it (404 otherwise); someone else's claim 409 ALREADY_CLAIMED; expired 410. One store transaction: the session row, a new C8 row linked to the user (consent rows are never updated), the audit row `PLAN_CLAIMED` and the key. The response is the plan's PlanView with `state` CLAIMED and `expires_at` null |
| Effect | `plan_sessions.user_id` and `claimed_at` set, `expires_at` null; chat messages then follow the claimed retention through the session (`last_activity_at`, DM-15r) with **no write to the append-only `plan_messages`** (v1.1, B-8: the column `plan_messages.expires_at` is gone); the device cookie no longer opens it; the C8 record linked to the user as well; audit `PLAN_CLAIMED`. **No new version**: the plan is unchanged (AC-D12, AC-A5; E93 `plan_unchanged`) |
| RenderedPlan fields | None |
| Kill switch | Unaffected |

### P15 · Resume a run's events
`GET /api/v1/plans/{plan_id}/runs/{run_id}/events` with `Last-Event-ID` → stream of the events after that `seq` (§2.8). Read only; 404 `RUN_NOT_FOUND` once the buffer is gone.

### P16 · Cancel a run
`POST /api/v1/plans/{plan_id}/runs/{run_id}/cancel` → 202. The run stops at its next checkpoint (an in-flight model stream is aborted) and ends with `done` CANCELLED. No version is written; a trace is written if a model call had started. **v1.2.3 (R-1):** P5 and P7 too. The checkpoints are before and after each model call and before the version or the reply is stored. Nothing is stored and nothing is sent after the cancel point: a P7 status already open ends FAILED, and a P5 change in progress ends FAILED with no reply. **v1.2.4 (T-053, J-1(b) closed):** the cancel aborts a model call in flight through the transport's abort signal: the call stops, the run ends at once, and for a compose run (P1, the P10 recompose) the generation slot comes back at once (T-057, U-1: also while its pipeline is hung outside a model call). The aborted call's trace is written once the run has ended, flagged cancelled, with what is known (its attempt, `aborted` CANCEL, the usage the transport had reported up to the abort). A transport that ignores the signal can't hold the run: the client ends the call at the abort and the call is traced as above; a model interface that bypasses the client is ended with its run (the watchdog, §2.7). **T-057 (U-1):** a run hung outside a model call (a retrieval, store or rate read) that hasn't ended `planner.run.grace_s` after the cancel is ended by the server: any open `tool_status` closes FAILED, then `done` CANCELLED, and the run row is CANCELLED, so the plan is unlocked. **"Too late" (T-057, U-6):** a cancel that lands while a run's closing rows or its version are being stored is too late for **any** outcome: the run ends as it would have (`done` ANSWERED, NOTICE_SHOWN, VERSION_CREATED …), as a P1 cancel during the commit. The EMERGENCY rule (§4 P5 build rules, C-54) adds one case before that point: an EMERGENCY notice the model returned before the cancel is still shown and stored. **v1.2.5 (W-2):** it is sent as an ALERT first and its NOTICE row stored while the run is still open; if the server has already ended the run (`planner.run.grace_s` after the cancel) or the write fails, the row is refused, STORE_ERROR is alerted, and P6 (and an idempotent replay once the run buffer has expired) may lack it. Only EMERGENCY goes out before its row, as the screened route sends its events even if the write fails. So after "Stop", the UI accepts whatever `done` the run sends. A P1 run cancelled before version 1 leaves a session with its answers and no version ("Your answers are saved", UX 02-C); "Start again" is P10 with `base_version` null. **v1.2.1 (K-9):** no body (no `Content-Type` needed) or `{}`.

### P17 · Enquiry: the record behind a contact promise (v1.2.1)
`POST /api/v1/plans/{plan_id}/enquiries` with `{"contact_email": "<address>", "notice_code": "STRETCHER_NEEDED", "consent": {"c1_text_version": "<id>"}}` → 201 `{"enquiry_id": "enq_…", "plan_id", "notice_code", "state": "RECEIVED"}`.

| | |
|---|---|
| Why | Notices that promise contact (§12 T05-m7) need a record and a way to reach the patient: the founder answers enquiries by email [REPLY_TIME] (F-15), and an anonymous plan has no other contact |
| Notices | HOLD_COUNTRY, COORDINATOR_FALLBACK and KILL_SWITCH (PLAN scope), UNSUPPORTED_PROCEDURE, STRETCHER_NEEDED, TOO_MANY_TRAVELLERS, MISSING_DATA_NO_VERIFIED_HOSPITAL, MISSING_DATA_NO_ACCESSIBLE_STAY, MISSING_DATA_NO_INTERPRETER, MISSING_DATA_VISA_ROUTE: the plan notices whose text says our team will act (tied to the catalogue by a test) |
| Checks | Write checks (403, 415, 400 key) · access (404, 410; a claimed plan with its account) · body closed (400: paths only, the address never echoed; an address of at most 254 characters) · the current version carries that notice and it is one above (400 CONSTRAINT at `/notice_code`) · C1 at `consent_text_versions.c1` (403; null until counsel's contact-consent text exists, C-44: fails closed) · burst (429 BURST) |
| Effect | The enquiry (plan, version, notice code, email address), its C1 record and the key in one store transaction, so no reply promise is without a record; then one notice to the enquiry transport. **No outbound email:** the only transport is a local log of the enquiry ID, plan ID and notice code, never the address (§2.12). **v1.2.3 (R-2):** proved by a test that spies on every outbound hook (fetch, WebSocket, console, stdout and stderr, the model transport, alerts, the enquiry transport), and the gate keeps network and mail modules out of the server code. Email only (F-15, F-30): no phone, no call-back, no free text. P13 erases a plan's enquiries |
| Kill switch, consent | Unaffected · C1 (contact consent), wording pending counsel (C-44) |
| `ai_traces`, `plan_messages` | Nothing |

---

## 5. Events (`schemas/PlanEvent.v1.json`)

One schema covers every event: the envelope of §2.8, and `data` chosen by `type` (if/then). Payloads hold codes, IDs, engine values and strings rendered by code. Hidden model text is blanked (§2.9).

| `type` | Run kinds | `data` | Notes |
|---|---|---|---|
| `progress` | COMPOSE, REQUEST_CHANGE | `stage`, `label_key`, `template_id`, `text`, `done_text`, `hub` | §5.1; template and texts pinned to catalogue `prg_*.v1` (v1.1, PC-3) |
| `notice` | all | `code` (Common `notice_code`, 26 codes since contracts v1.5), `template_id`, `text`, `severity`, `scope` (PLAN, TURN), `presentation` (ALERT, BANNER, CHAT_REPLY), `config_slots`, `plan_unchanged` | Catalogue v1.4 §1 text, slots filled from configuration. v1.1: each code allows only its own template and severity (T05-m3); KILL_SWITCH and COORDINATOR_FALLBACK by scope, the TURN texts fixed with no slot (T05-M4); NO_ALTERNATIVE and CHANGE_FAILED are TURN with fixed text (PC-4). EMERGENCY must be ALERT; chat-reply codes must be CHAT_REPLY. **v1.2:** EMERGENCY's text is pinned by pattern (the catalogue sentences, "call <dialable number>.", the hotline sentence exactly when `config_slots` lists HOTLINE; `config_slots` = [EMERGENCY_NUMBER] or [EMERGENCY_NUMBER, HOTLINE], in text order) (H-2); PREFERRED_HOSPITAL_NOT_PLACED is a PLAN banner with its fixed text (Q17). **v1.2.3 (R-5):** OUT_OF_SCOPE's text is pinned by pattern to the `ntc_out_of_scope.v2` sentence, so a text-only regression (an offer of contact back in) fails PlanEvent.v1 |
| `option` | COMPOSE, CHAT, REGENERATE, REQUEST_CHANGE | `version`, `index`, `count`, `option` (RenderedPlan `option`), `rendered` (`rendered.options[]` item) | Only after the version is stored |
| `warning` | all that write a version | `version`, `code`, `severity` (INFO, WARN), `rule_ref`, `option_id`, `item_id`, `template_id`, `shown`, `text`, `is_new` | `shown` and `text` = the version's `rendered.warnings[]` entry (v1.1, PC-2): the renderer applies catalogue §2's display rules (never shown, notice only, D32, proposal 2). Each code's chip template is pinned, and a fixed chip text too |
| `message` | CHAT | `message_id`, `turn_n`, `role` (USER, ASSISTANT), `text_source`, `text`, `redaction_counts`, `version` | USER text is the redacted text, also on screened turns (T05-M1). ASSISTANT text has no `[`, `]`, `{` or `}` (no token or unresolved placeholder) |
| `tool_status` | CHAT, REGENERATE | `tool`, `state` (STARTED, FINISHED, FAILED), `option_id`, `slot` | Codes only; `show_notice` becomes a `notice` |
| `plan_changed` | CHAT, REGENERATE, REQUEST_CHANGE | `from_version`, `to_version`, `diff` (PlanDiff.v1) | Followed by the touched options |
| `action_required` | CHAT | `action` (OPEN_DATES_FORM, OPEN_TRAVELLERS_FORM, OPEN_PACKAGE_FORM), `option_id` | The system never guesses dates or counts |
| `done` | all | `result` (VERSION_CREATED, NO_CHANGE, CANCELLED), `version`, `parent_version`, `outcome`, `option_count`, `review_state`, `no_change_reason`, `model_called` | Engine Spec's `{plan_id, version}`; `model_called` lets evals check `no_model_call` |
| `error` | all | `code` (INTERNAL_ERROR, SERVICE_UNAVAILABLE, STREAM_TIMEOUT, PLAN_NOT_FOUND), `retryable`, `retry_after_s` | Nothing new stored. No text |

`no_change_reason`: ANSWERED (a reply only), **SCREENED** (v1.1, T05-m2: an input screen stopped the turn; `model_called` false by schema), NOTICE_SHOWN (the model's `show_notice`), KILL_SWITCH, FORM_REQUESTED, SLOT_LOCKED, NO_ALTERNATIVE, NOT_SUPPORTED (OTHER), CHANGE_FAILED (validation after the retries, or a BLOCK), **FALLBACK** (v1.1: the model call or its reply failed; COORDINATOR_FALLBACK TURN shown). ANSWERED, NOTICE_SHOWN, FALLBACK and CHANGE_FAILED have `model_called` true.

**UI mapping (WP-17; changes from T-003 §4 in bold):** `error` with `retryable` true → 02 State E or 05-H with "Try again" (`err_retryable.v1`); **`retryable` false → 05-H without retry (`err_not_retryable.v1`; not 06 Notice 5): no coordinator promise is made when nothing was stored.** COORDINATOR_FALLBACK always arrives as a `notice`, so Notice 5 shows the catalogue text of its scope. NO_ALTERNATIVE → 05-D and CHANGE_FAILED → 05-H arrive as `notice` events with their catalogue text (PC-4).

### 5.1 Progress labels (T-003's four keys, Q5)
| `label_key` | Stages (Engine Spec §1 step) | Active text | Done text |
|---|---|---|---|
| `checking_hospitals` | `screening` (3), `retrieving` (4) | Checking verified hospitals… | Checked verified hospitals in [HUB_CITY] |
| `visa_timing` | `scheduling` (5) | Working out visa timing… | Worked out visa timing |
| `pricing` | `generating_options` (6) | Pricing flights and stays… | Priced flights and stays |
| `composing` | `composing` (7), `validating` (8), `costing` (9), `rendering` (10) | Putting your plan together… | Plan put together |

Each key at most once per run, in this order; a later key means the earlier ones are done. The UI shows stage 1 on click (T-003 D15); the server's first `progress` follows within 2 s. Texts are catalogue v1.4 templates `prg_<label_key>.v1` (T-003's wording, PC-3 adopted); the server sends them rendered, with `[HUB_CITY]` filled, and the schema pins them.

### 5.2 X-M9 coverage
| Event or payload named in | Covered by |
|---|---|
| Engine Spec §1: `progress` `{stage, label_key}` | `progress` (`stage` enum + T-003 keys, §5.1) |
| Engine Spec §1: `option` "one rendered option" | `option` (RenderedPlan `option` + its `rendered.options[]` entry) |
| Engine Spec §1: `notice` (refusal, emergency, hold country, missing data) | `notice` (all 26 `notice_code` values, contracts v1.5) |
| Engine Spec §1: `done` `{plan_id, version}` | `done` (envelope `plan_id`, `data.version`) |
| Engine Spec §1: `error` `{code, retryable}` | `error` |
| T-003 note §4: progress label keys, "Option N of 3 is ready", `notice` replaces progress, `done` → "Plan ready: N options", `error` retryable or not | `progress`, `option.index`/`count`, `notice.presentation`, `done.option_count`, `error.retryable` |
| T-003 D14: "What changed" (old → new per item and total) + Undo | `plan_changed` + PlanDiff (`changes[].before/after/_text`, `totals[]`); P11 |
| QA X-M9: diff `{option_id, item_id, field, before, after}` | PlanDiff `changes[]` (same five members, plus `milestone_id`, the two texts and `moved_by`) |
| Evals G-16, `changes[k]`, `cost_diff_shown` | PlanDiff `changes[]` with `field` cost (§6) |
| Brief: `warning`; chat tool status | `warning`; `tool_status`, `message`, `action_required` |

---

## 6. Plan diff (`schemas/PlanDiff.v1.json`)

The diff between a version and its parent. Stored in `itinerary_versions.diff`; returned by P8, P9, P11 (`diff_from_parent`) and in `plan_changed`.

- **Members:** `from_version`, `to_version` (= from + 1), `created_at`, `created_by`, `rule_context` (USER_EDIT exactly when `created_by` is USER), `cause` (what made it: `action`, `via`, and the IDs, slot, dates or request paths for that action; never chat text), `undoable`, `changes[]`, `totals[]`, `warnings_added[]`, `warnings_removed[]`.
- **`changes[]`:** one entry per changed value. `field` is one of: item fields `item` (added or removed), `provider_ref`, `dates`, `cost`, `flags`, `locked`, `edited_by`, `confidence`, `pay_to`, `status`, `reason_codes`; option fields `option` (added or removed), `label_code`, `hospital_id`; milestone field `milestone_dates`. `before`/`after` hold the RenderedPlan value (the schema fixes the shape per field). `before_text`/`after_text` are the two versions' rendered strings (date text, cost text, provider text, label chip, flag words), so the UI never formats a number. `moved_by` (dates only): DIRECT, ANCHOR or RECOMPUTE.
- Provenance that follows these fields (`source_ref`, `last_verified_at`, `cost.basis`, hidden `explain.text_template`) is in the version, not repeated in the diff.
- **Order:** options in rank order; per option, option fields, then items in the version's item order, then milestones; per item, fields in the order above.
- **`totals[]`:** for each option whose totals changed (ignoring `computed_at`): the whole `totals` and `totals_text` before and after.
- **What changed** = `changes[]` + `totals[]` of the current version's diff. "No change: …" lines are the option's items with no entry. The "Changed in version N" chip = items with an entry.
- **Undo** restores `from_version`'s content (P11); `totals[].before` and the `before_text` values tell the UI what Undo gives back.
- **`cost_diff_shown`** (evals README §7) holds for an item when its cost differs between steps k−1 and k and `changes[k]` (= this diff's `changes`) has an entry for that `item_id` with `field` cost. Evals G-16 listed fields cost, dates, provider_ref; the others are additions.
- **Worked diffs:** `examples/PlanDiff.E01-move-flight-out.json` (MOVE_ITEM_DATE; adds ARRIVAL_TOO_LATE and FLIGHT_LANDS_TOO_LATE under USER_EDIT, as WP-08 writes rule warnings: option-level, no `item_id`; the moved flight's anchor offset follows its new date) and `examples/PlanDiff.E29-cheaper-recovery-stay.json` (chat change: recovery stay to `stay_ccu_T02`, US$490–900 → US$440–830; option A total without hospital → US$1,560–2,420).

---

## 7. Non-planner endpoints (later, list only)

| Area | Endpoints (sketch) | Source |
|---|---|---|
| Accounts | sign-up and magic link, profile, travellers, consent centre C1–C10 (grant, withdraw, list), sessions, account deletion with 7-day cooling-off | PRD-2 Module A; WP-20 |
| Enquiries | **v1.2.1: built as P17 (§4).** v1.1 (T05-m7): `POST /api/v1/plans/{plan_id}/enquiries` (`{"contact_email", "consent": {"c1_text_version"}}` plus the plan's codes, never free text before the screens), linked to the plan so a NOTICE_ONLY or COORDINATOR_FALLBACK plan has a contact behind its promise; also the "ask our team" form (catalogue §1a, T3b-m6). Answered by email [REPLY_TIME] (F-15). Built with accounts and consents (WP-20) or WP-17, whichever comes first; a go-live condition (§12) | Catalogue §1; UX 06-N3, 06-N5, W-19 |
| Sharing and export | view-only share link, PDF | AI-11; UX 03-H, 04-F |
| Journeys | get and list journeys, timeline, messages panel, item status changes (`PATCH /itinerary-items/{id}/status` → 409 on an invalid transition or missing evidence) | PRD-3 §15.5; Data Model §4 transitions |
| Hospital hub | provider requests, secure reply links | PRD-3 §15.5; WP-22 |
| Quotes and money | full-journey quote, accept, payment webhook, invoices, refunds | PRD-3 §15.5; WP-24 |
| Travel and care | flight bookings (needs payment + C9), care plans (needs the source document), follow-ups, concern reports | PRD-3 §15.5; WP-25, WP-26 |
| Documents | upload with C4 per hospital, malware scan, signed URLs ≤ 15 min | PRD-3 §19.2 |
| Console (staff) | review queue (FI-11), copilot (§11.10), planner data management, feature flags (kill switch toggle), emergency alert tasks | PRD-2 Module I |
| Planner extras | intake chat before the first draft (UX 01-C), re-render a version in another language (DM-11 "per language") | §12 gaps |

---

## 8. Security and privacy

| Threat | Control in this contract |
|---|---|
| Reading another person's plan by guessing an ID | Access needs the device cookie or the owning account; any miss is 404 (§2.4) |
| Cross-site request forgery | `SameSite=Lax` cookie, JSON content type, `Origin` allow-list (§2.4) |
| Personal or health data typed into chat | Screens before redaction, in memory; only redacted, stripped text is stored or sent (DM-15, AC-D13, F-13); V11 on replies; raw text never logged (§2.12) |
| Prompt injection in chat | Chat text is data, never instructions (chat-refine.v1.2); tools take enums only; replies validated; tool results carry IDs and placeholders only |
| Model text reaching users unchecked | Only questions and chat replies, after V4 and V6–V11; hidden explanation blanked (§2.9) |
| Script injection in the UI | Every string is plain text: clients render text nodes, never HTML |
| Abuse and cost | Bot check and daily limits for anonymous planning, per-plan chat and regenerate limits, one run per plan, concurrency cap with 503; **v1.2.4:** the run budget and the abort signal, so no model call runs past its budget or outlives a cancel (§2.7) |
| Leaks through errors or logs | Errors carry codes only and never echo input (§2.6); logs carry IDs and codes |
| Caching on shared devices | `Cache-Control: no-store` everywhere |
| Data kept too long | Anonymous sessions 30 days; P13 deletes at once; idempotency keys 24 h; run buffers 10 min; traces 12 months [VERIFY] |
| Breach | Runbook clocks (CERT-In 6 h; DPDP 72 h) apply; this API adds no new data class |

No secrets in any file here. Every example is synthetic (hospital, stay and cab names say "synthetic"; the emergency number is the zero-filled synthetic `0000-0000`, v1.2, accepted only under the test-only setting of §2.7).

---

## 9. What WP-16 and WP-17 build from this

**v1.2.1: part 2 is built on branch T-042 (T-042a: P5, P6, P8; T-042b: P7, P9, P11, the diff engine; T-042c: PC-7, P10, P12, P13, P14, P17, K-4, K-7, K-9, K-10), for cross-review T-045 and QA T-046.** **v1.2: part 2 runs in two halves on one branch (Sprint 4 plan): T-042a = P5, P6, P7, P8 with K-2, K-3, K-8; T-042b = P9 (incl. PC-10), P10, P11, P12, P13 (erasure designed for J-10), P14, the enquiry route and the Nits K-4, K-7, K-9, K-10.** **WP-16 is split (C-32).** **Part 1 = P1, P2, P3, P4, P15, P16, the kill switch on P1, and `ai_traces` written** (with the middleware, the SSE runner and PlanView for the reads). **Part 2 = P5 to P14** (chat, regenerate, the diff engine and edits, change answers, undo, journey request, erase, claim), after contracts v1.5 adds PC-10 (C-31).

**WP-16 (planner API, mj-tech-lead)** builds, in `src/app/api/v1/` route handlers (05-build-plan §1) over the WP-08 pipeline and the WP-10 replay transport:
1. Middleware: error body and codes (§2.6), `Idempotency-Key` store, `base_version` check, one-run lock, device cookie and account access, `Origin` check, rate limits from configuration, `no-store` headers.
2. The SSE runner: run registry, `seq`, heartbeat, the order rules of §2.8, replay buffer (P15), cancel (P16). Validate every emitted event against PlanEvent.v1 in tests.
3. P1 on the WP-08 pipeline with the progress map (§5.1), the kill switch read before every model call, fallback versions, `ai_traces`.
4. P5 with the screen order, `plan_messages`, the tool loop and the `request_plan_change` table; P7.
5. The diff engine (PlanDiff.v1, §6), P8, P9 (anchors one level, rules in USER_EDIT, the label rule §2.11), P10, P11.
6. P12, P13 (one-transaction erasure), P14, the expiry purge job.
7. Tests: every file in `examples/` as a fixture. E01 create stream byte-for-byte after timestamps; MOVE_ITEM_DATE reproduces `PlanDiff.E01-move-flight-out.json`; E92 (kill switch), E93 (claim unchanged), E29, E94, E95, E30, E96, E97 through the API with the replay transport.
8. **v1.1 test requirements** (each a named WP-16 test):
   - **T05-M2:** every JSON response of P2, P3, P8, P9, P11 and P14 validates against `PlanView.v1.json`; every emitted event against PlanEvent.v1; every stored diff against PlanDiff.v1.
   - **T05-M1:** the T-031 case ("My father collapsed, call me on +880 1700 000000" and the E01 emergency example): the stored USER row and the `message`(USER) text equal `screenMessage(raw).text_redacted`, contain no RD-007 match, and are written before the notice; no log line, trace or event holds the raw text.
   - **T05-M4:** P5 and P7 with the kill switch on, and a failed chat reply, send the `_turn` templates with no promise; P1 sends the PLAN templates.
   - **T05-m3:** every notice, chip and progress text equals the catalogue render with today's configuration (the T-032b check does this for the examples).
   - **T05-m4:** V7 re-runs on each stored unresolved ASSISTANT text, and `text_shown` = resolve(text, version).
   - **T05-m5:** a regenerate whose replacement brings an outcome that would BLOCK under AI_DRAFT and was not in the parent is refused (CHANGE_FAILED, no version); a USER_EDIT WARN the parent already had stays WARN (D5 INTERPRETER_HOURS_SHORT case).
   - **W-2 / T-030:** a `bn` P1 gets 422 LANGUAGE_NOT_AVAILABLE with 0 retrievals and 0 model calls; a ProjectionError ends in the coordinator hand-off (or a 500 with an alert), never a raw exception.
9. **v1.2 test requirements** (each a named WP-16 test):
   - **Emergency (H-2, H-3, K-2):** an EMERGENCY chat turn never calls the model and never ends in `error`: with the kill switch on, with an unreadable flag store, with a failing transport, with a store that refuses the turn's rows, on a read-only plan, with a stale `base_version`, during another run and past the day's turn limit. Its notice validates against the pinned pattern; negative probes (the India sentence removed, another number shape, a hotline sentence without HOTLINE, no EMERGENCY_NUMBER slot) are refused by PlanEvent.v1.
   - **K-1 (API half):** a reply with a bare bracket is retried with block R; a second one ends in the TURN fallback; no `message` event ever fails PlanEvent.v1.
   - **K-8:** an unreadable flag store gives the kill-switch path on P1 and P5, never `error`.
   - **J-11:** a session with no version shows `chat.disabled_reason` NO_VERSION.
   - **Contract checks:** every event of P5 and P7 against PlanEvent.v1, every P8 view against PlanView.v1 (and its diff against PlanDiff.v1), P4 against PlanVersionList.v1 and P6 against PlanMessageList.v1.
10. **v1.2.4 test requirements (T-053; each a named test, with injected timers: none waits 60 seconds):** a hung call ends at the budget with the route's fallback (P1, P10 recompose, P5, P7) and, for compose runs, frees its slot; a cancel during a call aborts it, the transport seeing the signal (P1 and P5, P7); a budget that fires between a call and its retry sends no retry; 50 hung P1 runs hold every slot and the 51st request gets one once a run is aborted (exactly once); the late traces of aborted calls (P16, P13); an emergency turn never calls the model or starts a budget; the kill switch wins; X-1 when the budget fires; an EMERGENCY notice that arrived before a cancel is shown and any other is dropped. **T-057 fix pass:** a run hung in retrieval, a store call, or on a model interface that ignores its signal is ended by the watchdog (`error`, slot back, plan unlocked); P16 on such a run frees a compose run's slot at once and ends a turn within `planner.run.grace_s`; a compose run's budget spent before its first call gives the hand-off version with `model_called` false; a hung flag read counts as on; usage reported in parts; a run registry without limits; the setting ranges.

**WP-17 (planner UI)** builds against the events and views, never against internals:
1. A stream client (`fetch` + SSE parser, resume with `Last-Event-ID`, three quiet retries, then 02 State D).
2. Progress from `label_key` and the server texts; options from `option` events (they may arrive together after `composing`); notices by `presentation` (EMERGENCY takes focus); chips from `warning` events.
3. "What changed" and Undo from `diff_from_parent` / `plan_changed`; the "Changed by you" chip for CUSTOM options; forms on `action_required`.
4. Never compute or format money or dates: use the `rendered` strings and the diff's `_text` fields.
5. The error-to-state map in §5 (note the `retryable: false` change).

**Size** (story points, 1 pt ≈ half a day [E]; PRD-5 §D):

| Part | WP-16 part (C-32) | Pts |
|---|---|---|
| Middleware (errors incl. the §2.6 exception map, idempotency, access, rate limits) | 1 | 5 |
| SSE runner, resume (P15), cancel (P16) | 1 | 5 |
| P1 create on the pipeline, fallback, `ai_traces` written | 1 | 5 |
| P2–P4 reads, PlanView and the client projection | 1 | 2 |
| Kill switch (FLAG-1) on P1, and tests | 1 | 1 |
| **Part 1** | | **18** |
| P6 chat history | 2 | 1 |
| P5 chat turn and tool loop | 2 | 8 |
| P7 regenerate | 2 | 3 |
| Diff engine, P8, P9, P11, label rule | 2 | 8 |
| P10 recompute or recompose | 2 | 5 |
| P12, P13, P14 and the purge job | 2 | 8 |
| Kill switch on P5 and P7, and tests | 2 | 1 |
| **Part 2** | | **34** |
| **Total WP-16** [E] | | **52** |

That overlaps PRD-5 stories AI-7 (8), AI-9 (5), AI-12 (8), AI-13 (5), FLAG-1 (3) and the streaming half of AI-5. v1.0 estimated 51 points; v1.1 adds 1 for PlanView and the exception map. The CEO split it (C-32): part 1 is about one run, part 2 two.

---

## 10. Proposed contract and data-model changes

**Status in v1.2.1:** PC-7 is built in the generator (`src/core/generator/pins.ts`, T-042c, C-45; its readings where contracts §7.3 is silent are listed under P10 for T-045). **Status in v1.2:** PC-1 to PC-7 and PC-9 are in contracts v1.4 (T-032a); PC-8 and PC-10 are in contracts v1.5 (T-041, C-42); all are adopted here. **Status in v1.1:** PC-1 to PC-7 and PC-9 are in contracts v1.4 (T-032a) and adopted here; PC-8 and PC-10 go to contracts v1.5, before WP-16 part 2 (C-31, C-32). DM-16 to DM-23 are in the WP-11 migrations (T-024); B-8 removed DM-15's `expires_at` (C-30), and T05-m6 lets a NOTICE row store `text_shown`. The tables below keep v1.0's wording for the record.

**Contracts, for v1.4 (owner mj-ai-engineer; catalogue C-10):**

| # | Change | Why |
|---|---|---|
| PC-1 | Name `RenderedPlan.$defs.rendered_option` (a pure refactor of the inline item definition of `rendered.options[]`) | PlanEvent then refs it; today it holds a checked copy |
| PC-2 | Add `rendered.warnings[] {code, option_id, item_id, text}` and the flag words shown per item | "`rendered` stores exactly what the user saw" (X-M3): chip texts are shown but not stored |
| PC-3 | Catalogue `prg_<label_key>.v1` (active and done text, T-003 wording, `[HUB_CITY]`) | Progress text from the catalogue (C-10), and Bengali later |
| PC-4 | Notice codes NO_ALTERNATIVE (UX 05-D) and CHANGE_FAILED (05-H), and catalogue texts for the error states (01-H daily limit, 02-D, 05-H, W-ids) | One catalogue; today these exist only as design copy |
| PC-5 | TURN-scope wording for KILL_SWITCH and COORDINATOR_FALLBACK without "our team will prepare your plan" (or confirm the closed-beta reading, §2.10) | C-13 spirit: no promise without a queue record |
| PC-6 | Confirm the label rule (§2.11), and reword `hdl_earliest`/`hdl_lowest_cost` to "of the options we suggested" | Superlatives must stay true next to CUSTOM options |
| PC-7 | Compose with locked items: the generator pins them (`fixed_by` LOCKED_BY_USER); define the rule context for a locked item that already carries a USER_EDIT warning | P10 recompose; today unspecified |
| PC-8 | Send the version's clarifying questions as earlier ASSISTANT turns in chat history (P3 lacks them) | The model can follow up on its own questions |
| PC-9 | Evals: `changes[k]` = PlanDiff.v1 `changes`; REMOVE_NIGHT = MOVE_ITEM_DATE end −1; REGENERATE_ITEM `instruction` is harness-only | WP-09 reads the API's diff |
| PC-10 | REMOVE_ITEM and ADD_ITEM edit kinds, with rule vectors and scenarios | PRD-2 §10 Must; not specified yet |

**Data model (for WP-11 / T-024, mj-tech-lead):**

| # | Change | Why |
|---|---|---|
| DM-16 | `plan_sessions`: `claimed_at`, `last_activity_at`; record that `anon_device_hash` (keyed hash of the device cookie) also binds access | P14; claimed retention "12 months after last activity" (DM-15r) |
| DM-17 | `ai_traces`: stage adds CHAT; add `plan_session_id` (nullable), `run_id`, `erased_at` | Chat traces; group a run; P13 erasure |
| DM-18 | `plan_messages` (DM-15): add `run_id`, `based_on_version_n`, `text_shown` (ASSISTANT only) | What the user saw; replies resolved against a version |
| DM-19 | `idempotency_keys` (scope_hash, key, route, request_hash, response_ref or run_id, created_at, expires_at; 24 h) | §2.5 |
| DM-20 | `plan_runs` (id, plan_session_id, kind, state, started_at, ended_at, last_seq, result) | One-run lock, resume, cancel (the event buffer itself is in Redis) |
| DM-21 | `itinerary_versions.diff` holds PlanDiff.v1 (no new column) | §6 |
| DM-22 | `journeys`: `plan_session_id`, `plan_version_n`, `option_id` | P12 records which option was requested |
| DM-23 | Retention rows: idempotency keys 24 h; run buffers 10 min; rate-limit counters 24 h | Data Model §7 |

**PRD:** PRD-3 §15.5's planner lines (colon paths, free-text regenerate instruction) are superseded by this contract; I recommend a pointer there when the CEO next edits PRD-3.

---

## 11. Examples and checks

| File | Schema | What it shows |
|---|---|---|
| `PlanEvent.E01-create-stream.json` | PlanEvent.v1 (each event) | E01 in order: 4 `progress`, 3 `option` (contracts v1.4 `RenderedPlan.E01`: `hdl_*.v2` headlines, unchanged numbers), 3 `warning` (RETURN_UNSCHEDULED, shown as `rendered.warnings` stores them), `done` |
| `PlanEvent.E124-coordinator-fallback-stream.json` | PlanEvent.v1 | 4 `progress`, `notice` COORDINATOR_FALLBACK with `[REPLY_TIME]` filled, `done` (0 options) |
| `PlanEvent.E01-emergency-turn.json` | PlanEvent.v1 | `message`(USER) with the redacted text ("…Call me on [contact].", T05-M1), `notice` EMERGENCY (ALERT, no hotline sentence), `done` SCREENED with `model_called` false |
| `PlanEvent.E29-chat-cheaper-stay-turn.json` | PlanEvent.v1 | Chat change: `tool_status`, `plan_changed` (with the diff), `option` (option A now CUSTOM), `warning`, regenerate FINISHED after the change block (T05-n1), `message`(ASSISTANT), `done` |
| `PlanEvent.E01-chat-dates-form-turn.json` | PlanEvent.v1 | `action_required` OPEN_DATES_FORM, `done` FORM_REQUESTED |
| `PlanEvent.misc-events.json` | PlanEvent.v1 | Six short runs: KILL_SWITCH on regenerate (TURN template, no promise), NO_ALTERNATIVE (notice and `done`), CHANGE_FAILED on regenerate, a chat reply that fails (COORDINATOR_FALLBACK TURN, `done` FALLBACK), CANCELLED, and a run ending in `error` |
| `PlanDiff.E01-move-flight-out.json` | PlanDiff.v1 | MOVE_ITEM_DATE diff raising two USER_EDIT warnings |
| `PlanDiff.E29-cheaper-recovery-stay.json` | PlanDiff.v1 | Chat change diff |
| `RenderedPlan.E01-v2-move-flight-out.client.json`, `RenderedPlan.E29-v2-cheaper-recovery-stay.client.json`, `RenderedPlan.E124-fallback-version.client.json` | RenderedPlan.v1 (contracts v1.4) | The versions the diffs and the fallback stream refer to, in the client projection. v1.1: produced by the app's own code (the eval harness's MOVE_ITEM_DATE; a WP-08 render of the E29 regenerate; the WP-08 fallback), so they carry `rendered.warnings` (D32: the moved flight's ARRIVAL_TOO_LATE chip has `shown` false) |
| `PlanView.E01-v2-move-flight-out.json`, `PlanView.E124-fallback-version.json` | PlanView.v1 | v1.1 (T05-M2): P9's response after the move (version 2, its diff, Undo available) and P2 on a fallback plan (read-only, chat disabled) |

**v1.2.1:** the E29 files and the `optgen` string were changed by a listed script (12 example values with their old values asserted, 10 schema patterns), and the E29 version, diff and turn were compared with the app's own output for the same chat change (`RegenerateItem.E29`'s pick): they differ only in clocks, minted IDs and the reply wording. **v1.2:** the examples carry contracts v1.5 text (regenerated by a listed replacement script that applies the 7 strings T-041 listed, then the app's own tests compare them with the app's output byte for byte after timestamps) and the emergency example's number is `0000-0000`. The T-042a check validates every example with the app's checker (WP-02) against the v1.2 schemas, and adds negative probes for H-2 (EMERGENCY text) and K-1 (a bracket in a reply); results in `ops/reports/T-042a.md`. **v1.1:** the T-032b check (`check_t032b.py`, results in `ops/reports/T-032b.md`) extends T-005's: every example against its schema with T-005's closed-list checker and again with the app's own checker (`src/core/contracts`); a negative probe for each Major and for the Minors; stream order with T05-m1 and T05-n1; every notice, chip and progress text against catalogue v1.4; the redacted USER text (T05-M1); the examples against the app's own output. Checks run by the T-005 script (results in `ops/reports/T-005.md`): every example against its schema with a closed-list checker (any keyword outside the contracts' set fails); keywords and `$ref` forms; the PlanEvent copy of `rendered_option` equals RenderedPlan's; stream order rules; notice, chip and progress texts equal the catalogue and T-003 masters with configuration filled; diffs agree with the two versions field by field; option A's rules D1, D2, D4, D6, D11 and D14 on the moved plan; ASSISTANT replies pass the lexicon's V6–V8 entries with placeholders removed; RenderedPlan field paths named in §4 exist; JSON blocks in this file parse; synthetic-data and promise-wording scans.

---

## 12. Gaps (listed, not solved here)
- **Go-live condition (v1.1, T05-m7; v1.2.1 status):** no notice that promises contact (HOLD_COUNTRY, STRETCHER_NEEDED, TOO_MANY_TRAVELLERS, UNSUPPORTED_PROCEDURE, the MISSING_DATA_* notices that say "our team will…", and the PLAN-scope COORDINATOR_FALLBACK and KILL_SWITCH) reaches real users before the enquiry route exists **and is staffed** (F-15). **v1.2.1: the route is built (P17, in memory, no outbound email). Still open:** (a) someone answers enquiries (the founder by email until staffed, F-15; F-37 ops from July 2027); (b) counsel's contact-consent (C1) text, so `consent_text_versions.c1` can be set (C-44); (c) an outbound channel to the person who answers (email through SES, F-37), approved by the founder; (d) the console view of enquiries. Until all four hold, those plans are internal tests only.
- **Done (v1.2): contracts v1.5 before WP-16 part 2:** PC-10 (REMOVE_ITEM, ADD_ITEM), PC-8 (clarifying questions in chat history), Q13, Q17, and the "Why this?" superlative lines' wording next to CUSTOM options (T-032b cross-review Y-3).
- **Intake chat before the first draft** (UX 01-C) has no model route in contracts v1.4 (chat-refine needs a plan). v1: the form is the intake, questions come with the draft (C-18), and the 01-C greeting is static copy.
- **Language switch** re-renders a version per language (DM-11) but model-written questions exist in one language only: later.
- **Coordinator alert on an emergency** (signed-in users) and the console's review queue: console API, later.
- **SSE through the hosting proxy** (buffering, idle timeouts) [VERIFY] at deploy (WP-27).
- **Hard gate before WP-13, the first live model call (v1.1.1, J-1; C-39):** `planner.run.budget_s` as a pipeline deadline that ends in COORDINATOR_FALLBACK, and an abort signal through the transport request, so P16 and the budget stop an in-flight call and free its generation slot. WP-16 part 1 has neither: the replay transport answers at once, and a hung call would hold its slot. **Still open in v1.2.1:** part 2 adds model calls (P5, P7, the P10 recompose) on the replay transport only. **Closed in v1.2.4 (T-053):** the run budget and the abort signal are built and tested on the replay transport for P1, P5, P7 and the P10 recompose (§2.7, P16); WP-13's adapter (T-054) must pass the signal to the provider request and report usage as it arrives. With the T-057 fix pass the run itself is bounded too (the watchdog, the flag-read bound, P16 freeing the slot at once); store and retrieval calls get the run's signal or a statement timeout with the Postgres store (**T-052 acceptance**, U-1 (4)).
- **Go-live condition (v1.1.1, J-4; C-39):** the anonymous daily limit (§2.7) binds only clients that keep the device cookie. Before the planner is publicly reachable, anonymous limits need a server-side key (a CEO decision; the API owner, v1.2). **Still open in v1.2.1** (the P10 recompose counts against the same device-keyed limit). **Still open in v1.2.4** (T-053 doesn't touch it; planned before the planner is publicly reachable, Sprint 12).
- **Bot-check provider** and auth provider: not chosen (out of scope).
