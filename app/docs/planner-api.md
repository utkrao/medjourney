# Planner API (WP-16 part 1 and part 2)

**For:** engineering agents (WP-16 part 2, WP-13, WP-17), QA and the founder. *T-038, 24 Dec 2026.* The contract of record is `Sprint-2/api/api-contract-v1.md`, frozen in [`contracts/api-v1.2.4/`](../contracts/api-v1.2.4/) (API v1.2.4 since T-053: the run budget and the abort signal). This page records how part 1 applies it, and what it does not do yet.

## What is built

`src/server/api/`: P1 `POST /api/v1/plans` (streamed), P2 and P3 (PlanView), P4 (version list), P15 (resume a run's events), P16 (cancel a run); **part 2, first half (T-042a): P5 chat turn and P6 chat history (`chat.ts`), P8 lock (`edits.ts`)**. The handlers are framework-neutral (Web `Request` → `Response`, SSE over `ReadableStream`). Storage is behind `PlanStore`, with an in-memory implementation; the Postgres one comes with WP-14. The model is the WP-10 replay transport: there is no live model call. **T-042b added** P7 regenerate (`regenerate.ts`, with P5's chat changes running it), P9 edits and P11 undo (`edits.ts`) and one diff engine (`diff.ts`). **T-042c added** PC-7 in the generator (`src/core/generator/pins.ts`), P10 request-changes (`request-changes.ts`), P12 request-journey, P13 delete and P14 claim (`lifecycle.ts`), the enquiry route P17 (`enquiries.ts`) and the Nits K-4, K-7, K-9 and K-10. Every planner route of API v1.2.1 is built; WP-14 (Postgres), WP-20 (accounts) and WP-13 (the live model) are not.

## Kill switch (FLAG-1, API §2.10; review J-8)

The flag store is read **before every model call**, and nowhere else. On P1 that read comes after the screens, retrieval and the generator. A run a screen stops never reads it: an emergency or a hold always gets its own notice. A switched-on run ends in a COORDINATOR_FALLBACK version with the KILL_SWITCH notice, which keeps the visa block for the team. A switch turned on between a failed attempt and its retry stops the retry. The start-up value comes from `PLANNER_KILL_SWITCH` (docs/configuration.md). The in-memory flag store has no cache; a production store caches the flag for at most 30 s (AC-D11). **Review K-8 (C-40; API v1.2 §2.10):** a flag store that can't be read counts as **on**: the run takes the kill-switch path (on P1 the coordinator hand-off), never a stream `error`, and the failed read is alerted as `FLAG_STORE_ERROR` (codes and IDs only).

## Progress events (API §5.1; review J-7)

Each label goes out at most once per run, in order. `checking_hospitals` ("Checked verified hospitals in [HUB_CITY]") goes out only once the run has passed the screen and retrieval starts. It names its first stage, `screening`, as the API examples do. A run a screen stops sends its notice with no progress at all: a hold-list country by residence or by nationality, a stretcher, more than five travellers. No step is ever shown as done when it didn't happen.

## Generation slots (`planner.max_concurrent_generations`, API §2.7)

- A P1 takes its slot in the same synchronous step as the cap check, before anything is awaited, so simultaneous requests can't all get past the cap (review J-1). Above the cap: 503 with `Retry-After`, and the 503 doesn't use up a daily plan.
- A request that took a slot and then stops (a 429, a store error, a replay of an existing key) gives the slot back at once. A run gives it back, once, when its pipeline settles.
- **Hard gate before WP-13, the first live model call (API §12, v1.1.1; C-39): closed by T-053 (API v1.2.4).** A cancel (P16), an erasure (P13) or the run budget aborts a hung model call, so the pipeline settles at once and the slot comes back; see "Run budget and abort signal" below. Before T-053 a hung call kept its slot for good, and once the cap was reached every later P1 got a 503 (review J-1(b)).

## Run budget and abort signal (T-053; API v1.2.4 §2.7, P16; C-39, review J-1(b))

- **The signal.** Every run has an `AbortSignal` (`RunHandle.signal`), aborted by P16, by P13's abort, or by the run budget. Every model call carries it: `PlannerLlm` calls take `{ signal }` (`src/llm/types.ts`, `LlmCallOptions`), and the client hands it to the transport beside the request (`TransportOptions`: `signal` and `onUsage`), because a `TransportRequest` is recorded and deep-copied. Nothing is sent once the signal has fired. A call in flight ends at once with `LlmAbortedError`, carrying what is known of it (`AbortedCall`: route, attempt, versions, whether it was sent, and the usage the transport had reported through `onUsage`). The client ends the call on the abort even if a transport ignores its signal, so no transport can hold a run or its slot.
- **The budget.** `run_budget_s` (`planner.run.budget_s`, 60 s [E], `src/server/api/config.ts`), frozen at start with the rest (K-7). It starts at the run's first model call (`RunHandle.armBudget`) and is one deadline for every call and retry after it: P1's attempts, the P10 recompose, a P5 turn's calls (tool rounds, the reply retry, a chat change's regenerate calls) and P7's attempts. It is read before every model call, after the kill switch (which wins), and it aborts the call in flight when it fires. Screens, retrieval and emergency turns start none. The timer is cleared when the run ends or is cancelled; tests drive it with the harness clock (`advance`), never real time.
- **When it fires.** P1 and the P10 recompose: the pipeline returns its COORDINATOR_FALLBACK version (fallback reason `RUN_BUDGET`), stored as usual, and the slot comes back. P5: the TURN notice COORDINATOR_FALLBACK and `done` FALLBACK, or, after a stored change, the change stands with no notice. P7: COORDINATOR_FALLBACK (TURN, BANNER), `tool_status` FAILED. An answer that arrived before the deadline is used; one that arrives after the abort never is.
- **Cancels.** P16 aborts the call in flight (the transport sees the signal); the run ends at once, and the stopped call's trace is written after it ends. `untilCancelled` (`cancel.ts`) is the gate for P5 and P7 calls: cancel checkpoint, budget check, budget start, the call with the signal; it sorts an aborted call into `RunCancelled` or `RunBudgetSpent`. The pipeline does the same for compose calls (`PipelineControl.callSignal`, `budgetSpent`).
- **EMERGENCY over a late cancel.** When P16 lands after the model's answer arrived but before the turn's closing rows are stored, the cancel wins (R-1), except for an EMERGENCY `show_notice`: it is shown and stored, and the turn ends as it would have (`cancelOutranked` in `chat.ts`; API v1.2.4 P5 build rules).
- **Traces.** COMPOSE: an aborted attempt keeps `aborted` (CANCEL or BUDGET) and the reported usage in `validation.attempts[]`. CHAT and REGENERATE: a stopped call counts as an attempt, adds its usage, and is listed in `validation.aborted` (`{attempt, cause}`). P13's erasure applies to these rows as to any.
- **For WP-13's adapter (T-054).** Pass `options.signal` to the provider request; on the abort reject with `LlmAbortedError` (never `LlmTransportError`) and never retry; report usage through `options.onUsage` as the stream reports it (`message_start`, then `message_delta`, cumulative); map provider timeouts to `LlmTransportError('TIMEOUT')`, with any SDK timeout no shorter than the run budget.

## Retrying after a failure (`Idempotency-Key`, API §2.5, v1.1.1; review J-6)

- A key keeps its first answer for 24 hours. The same key and body re-attach to the same run, or rebuild its terminal event once the run's buffer is gone. A run that ended in `error` (`INTERNAL_ERROR`, `retryable: true`) therefore answers `error` again for that key.
- **"Try again" sends the same body with a new `Idempotency-Key`.** That starts a new run. WP-17's stream client mints the new key when the patient retries, never on a quiet reconnect (a dropped stream resumes with P15 and `Last-Event-ID`).
- A run that failed on our side doesn't use up a daily plan (review J-5), so retries don't run into the 429. A run the patient cancelled does count.
- A key reused with another body is 422 `IDEMPOTENCY_KEY_REUSED`.

## Chat turn (P5) and chat history (P6) (API v1.2 §4 P5 build rules; T-042a)

- **Order (T05-M1).** The raw text is screened in memory, then redacted and health-stripped; from then on only the screen result exists. The raw text is never stored, logged or sent, and nothing derived from it is either: the idempotency key's request hash is taken over `{base_version, text_redacted}`.
- **EMERGENCY always wins.** After the write checks, the body, access and a key replay, an emergency is answered whatever the version, the read-only state, an active run or the day's turn count: `message`(USER) → `notice` EMERGENCY (ALERT, India's number, the hotline sentence only when configured) → `done` SCREENED. No flag read, no model call, never `error`. The rows and the ended run are written in one store call (`recordScreenedTurn`); if it fails the events still go out and a `STORE_ERROR` alert is raised. In a session with no version yet (a P1 cancelled before version 1) there is no version to file the echo under, so the stream is `notice` → `done` and P6 leaves those rows out.
- **Append-only rows.** The USER row is written before any notice or reply, with `model_called` false; the row that ends the turn carries the turn's `model_called`.
- **History (PC-8).** `chatHistory(base, turns)`: the stored questions as one assistant turn, then each earlier turn that ended in a reply (USER redacted text, stored unresolved reply). Turns without a reply are left out.
- **The model.** P3 of `base_version`, the version's allow-list (`OptionSets.placeholders`, from the version's working set), the history and the redacted turn. `get_*` tools are answered from the version's candidate set with IDs and booleans only. `show_notice` ends the reply (any text is dropped and logged as `text_dropped`). `request_plan_change`: forms (`action_required`), a locked slot (SLOT_LOCKED), OTHER (NOT_SUPPORTED); a change that needs P7 ends in the TURN fallback until P7 exists. At most 3 model calls per turn (tool rounds and the reply retry share it).
- **Replies.** V4 on the allow-list (BARE_BRACKET, K-1), V6–V11, then the renderer's `placeholderResolver` on the version's working set, then PlanEvent's `message` rule (1–600 characters, no brackets). One retry with block R; then the TURN fallback. A reply never becomes an invalid event.
- **Working set.** Each PLAN or LOGISTICS_ONLY version keeps what it was built from (candidate set, option sets, composition, costs), never sent. P8 copies it; T-042b's P9 edits with it (as `evals/lib/edit.ts` does). WP-14 stores it as JSON with the version (proposed DM-24).
- **P6** serves rows as stored: USER `text_redacted`, ASSISTANT and NOTICE `text_shown` (never re-rendered, T05-m6), whole turns per page of ≤ 100 rows.

## Lock (P8) (API v1.2 §4 P8 build rules; T-042a)

A lock version copies its parent and changes only `locked` (the consult and the treatment together for the hospital), with `created_by` USER, `ai_trace_id` null and an empty validation. Labels, warnings, `rendered` and the review state stay (a lock alone is not a change, §2.11). The diff is SET_LOCK with one `locked` change per item, `undoable` true. The same state answers 200 with the current version and writes nothing. The version and the JSON key are written in one transaction, so two changes on one base version can't both win (the second is 409 VERSION_CONFLICT). `planner.burst.writes_per_minute` limits writes per device (429 BURST).

## Regenerate (P7) and chat changes (API v1.2 §4 P7; contracts v1.5.1 §7.5; T-042b)

- `rerankSlot` (contracts §7.5) re-ranks the slot's whole pool on the version's working set. Its refusals are answered before the stream: NOT_IN_OPTION 404 ITEM_NOT_FOUND, SLOT_LOCKED 409 ITEM_LOCKED, NOT_REGENERABLE and CONSTRAINT_NOT_APPLICABLE 422 (C-44).
- NO_ALTERNATIVE: `tool_status` STARTED → `notice` NO_ALTERNATIVE (TURN) → FINISHED, no model call. NEED_UNMET: a new version with the item flagged NEEDS_COORDINATOR (a stay adds the PLAN notice MISSING_DATA_NO_ACCESSIBLE_STAY), no model call.
- RANKED: FLAG-1 before the model call (on or unreadable: the TURN kill-switch notice, no `tool_status`); the regenerate route with at most 2 retries; CHANGE_FAILED after them, the TURN fallback if the call fails. The slot takes the re-ranked list (its candidates' `{{provider:…}}` join the allow-list), the composition takes the pick; cost, USER_EDIT rules with T05-m5, `checkRegenerationApplied`, the label rule, render. The version and its REGENERATE trace are stored together, then `plan_changed` → `option` → `warning`* → FINISHED.
- A chat `request_plan_change` (CHEAPER, DIFFERENT_PROVIDER, ACCESSIBILITY) runs the same core in the chat run (one slot per request; a named slot, or the first unlocked slot whose re-rank finds a candidate), and the reply resolves on the new version. A re-rank refusal is a tool result `{changed: false, reason}`.

## Edits (P9) and undo (P11) (API v1.2 §4 P9, P11; T-042b)

- P9 runs `src/server/planner/user-edit.ts`, the same engine `evals/lib/edit.ts` re-exports, so P9 matches the harness by construction; a test runs E172–E175 and E189–E192 through both. The API checks movable keys and IN_THE_PAST first, refuses a USER_EDIT BLOCK on any option for all three kinds, and carries locks and earlier user edits over. ADD_ITEM puts items back from the latest AI version's option sets.
- P11 copies the parent's working set (content not recomputed), re-runs the rules only for warnings, and writes cause UNDO with `undoable` false.
- Every user version goes through `planDiff` (`diff.ts`), which reproduces the contract's E01 diff byte for byte.
- T-042c: P11 may also undo a NOTICE_ONLY or COORDINATOR_FALLBACK version that P10 recomposed ("Undo returns to the plan"), and it restores the parent's own answers (`inputs_snapshot`). Edits read the request from the version they change, never from the session.

## Compose with locked items (PC-7, contracts §7.3; T-042c)

- `generateOptionSets({ locked })` takes the parent's locked items per parent option (`lockedOptions` in `request-changes.ts` builds them from the version, with the WARNs it showed). A lock follows its hospital to the new option; a locked hospital keeps an option (placed as a chosen hospital). A slot item is pinned (`fixed_by` LOCKED_BY_USER, its provider and dates kept, the slot OPEN with that one candidate); a pinned outbound flight moves the pre-op stay and the pickup with it, one level. A provider outside the slot's pool is unpinned and flagged NEEDS_COORDINATOR.
- `runRulesWithPins` (shared by the generator and the pipeline's V5) runs AI_DRAFT, except that a BLOCK whose USER_EDIT outcome is a WARN the parent showed, on a rule a pinned item carries, stays that WARN. Any other BLOCK on a locked option throws `LockedItemBlockError` (P10: 409 EDIT_BLOCKED). E01 is unchanged without locks. The renderer marks pinned items `locked`.
- The readings where §7.3 is silent are listed in `pins.ts` and API v1.2.1 §4 P10, for T-045.

## Change answers (P10) (API v1.2.1 §4 P10; T-042c)

- `changes` is a JSON merge patch on the version's `inputs_snapshot`. Recompute when only `timing.*`, `travellers.attendants`, `travellers.patient_age_band` or `budget.*` change: the generator rebuilds the version's own options (`layout`), rules in USER_EDIT, locks pinned; picks, slot candidates and removals kept; reason codes drop only; V16 plus C-19's full-tie rule. A USER_EDIT BLOCK is 409 EDIT_BLOCKED (`blocked_by`); a failed label check recomposes. REQUEST_CHANGE events, no model call.
- Recompose: P1's `composeRun` (parent-aware) with the locks; the retrieval is read once before the stream and the generator probed with the locks (409 EDIT_BLOCKED before any slot, count or call); one daily plan and one generation slot; COMPOSE events; cause RECOMPOSE; the trace lists `locks_kept` and `locks_dropped`. A screen gives a NOTICE_ONLY version and counts no plan; the kill switch gives the coordinator hand-off version.
- On E01 a later window ties every option's first appointment, so the recompute recomposes (the eval set already expects SHIFT_WINDOW to need a compose call).

## Journey (P12), delete (P13), claim (P14) (API v1.2.1 §4; T-042c)

- Accounts are WP-20's: `PlannerApiDeps.accounts` resolves the signed-in user (absent: every caller is anonymous; P12 and P14 answer 401). The caller is read once per request into an `AsyncLocalStorage`, so a claimed plan opens only with its owner's account; keys and the burst limit are scoped to the user when signed in.
- P14: the account plus the cookie that made the plan; CLAIMED, `expires_at` null, a new C8 row linked to the user, audit PLAN_CLAIMED; no version, no `plan_messages` write.
- P12: the owner of the claimed plan; verified hospitals of the plan's hub and procedure; C2, C3 per hospital, C7 for a caregiver at `consent_text_versions` (null: 403, fail closed); the journey, consents and audit in one store call; the plan becomes read-only (JOURNEY_REQUESTED). No money figure (C-12).
- P13: one store call (`eraseSession`) deletes messages, versions with working sets, runs, the plan's keys and enquiries, the itinerary and the session; traces keep metrics only; `retrieved_ids` per **`erasure_drop_retrieved_ids` (review J-10, pending counsel FA-3, DM-17; default true: dropped)**; the C8 withdrawal and audit row appended. An active run ends with `error` PLAN_NOT_FOUND (`RunHandle.abort`); its late writes end quietly (an ID tombstone in the store). The key replays 204.

## Enquiries (P17) (API v1.2.1 §4 P17; C-44; T-042c)

- `POST /api/v1/plans/{plan_id}/enquiries`: an email address, a notice code from `CONTACT_NOTICES` that the current version carries, the C1 consent at `consent_text_versions.c1` (null until counsel's text: 403). One store call keeps the enquiry, its C1 record and the key. **No outbound email:** `PlannerApiDeps.enquiries` defaults to `createLogTransport()`, which keeps the enquiry ID, plan ID and notice code in memory and never the address.

## Nits (T-042c)

- K-4: an unknown body member is reported at its parent's path, never by name. K-7: `createPlannerApi` keeps a deep-frozen copy of its configuration. K-9: P13 and P16 take no body without a `Content-Type`. K-10: the seed's reference IDs clash with the fixtures on `visa_bd_v1`, `visa_ke_v1` and `visa_lk_v1` (`referenceClashes` in `scripts/seed/seed.ts`), so WP-14 loads one set per database.

## Fix pass of the T-045 cross-review (API v1.2.2; contracts v1.5.3)

- X-1: a model `show_notice` after a stored chat change is shown (EMERGENCY as an ALERT) with its NOTICE row; the turn ends VERSION_CREATED. X-2: `chat_max_slots_per_change` holds across a whole turn (`SLOT_LIMIT`). X-3: the resolved reply is checked with the 30 bracket characters (`hasK1Bracket`). N-1: P5 checks the run lock before the turn count.
- X-4: a NEED_UNMET regenerate keeps labels and reason codes. N-2: re-ranked stays get their `{{distance:…}}` token.
- X-5: `screenRecordText` (`src/core/generator/record-text.ts`) refuses a record whose shown text holds a bracket at the planner's retrieval step (left out, or the coordinator hand-off for a hub or travel agent; a `RECORD_TEXT` alert; the trace names it); the seed converter refuses such a row.
- X-6: a P10 recompute keeps its generator run in `WorkingSet.generated`; ADD_ITEM restores from the latest generator run. N-3: IN_THE_PAST runs before the rules, on the hub's date (`hubDate`). N-6, N-7: lock marks in a recompose and a recompute follow the pins.
- N-4: P13 drops the plan's run buffers (`RunRegistry.forgetPlan`). N-5: the eval harness carries the relabelled composition between user edits.
- X-7: OUT_OF_SCOPE is `ntc_out_of_scope.v2` ("…you can ask our team when you request this journey."), Q27.

## Fix pass of QA T-046 (API v1.2.3; contracts v1.5.4)

- R-1: P16 stops a P5 chat turn and a P7 regenerate (`src/server/api/cancel.ts`: `checkpoint` before each model call and before a version or reply is stored; `untilCancelled` races a call with the cancel). The run ends `done` CANCELLED with nothing stored and nothing sent after the cancel point. A call in flight is discarded when it returns (the transport has no abort: the J-1(b) gate stands), and its trace is written, flagged cancelled.
- R-2: `checkServerFile` in `scripts/lib/import-boundary.ts` keeps network, mail and process modules, packages, imports from outside `src/`, and `fetch`, `sendBeacon`, `XMLHttpRequest`, `WebSocket` and `EventSource` out of `src/server`. Only `node-adapter.ts` keeps `node:http`, to serve. The P17 tests spy on every outbound hook and find no address leaving.
- R-3: in a CHAT stream a change block may end with its PLAN notice (NEED_UNMET), and the reply follows. Only a TURN notice ends the reply.
- R-4: P13 during a P5 or P7 run keeps the paid call's trace, stored erased, and raises no alert.
- R-5: PlanEvent pins OUT_OF_SCOPE's text by pattern.
- R-6: an EMERGENCY text with a reused key is answered, not refused. It is filed under `emergencyKey(key, hash)`, and a retry replays it.
- R-7: a P10 recompose keeps removed services out (`removedServices`, the generator's `removed` input, `src/core/generator/removed.ts`). The working set keeps their generator form, so ADD_ITEM can put them back.
- R-8: the eval harness runs REMOVE_NIGHT as MOVE_ITEM_DATE end −1 (E95 runs offline), and its skip reasons say what is missing now that WP-16 exists.
- R-9 (QA re-check at 619a868): `untilCancelled` takes the call as a function and starts it only after its checkpoint, so a cancel that lands before a model call (during the kill-switch read, a store read or between tool rounds) sends no call.
