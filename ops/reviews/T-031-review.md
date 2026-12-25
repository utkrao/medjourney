# T-031 QA review: T-005 API contract (X-M9), T-017 re-plan and wording, T-003b planner copy

Reviewer: mj-qa-engineer · 24 Dec 2026 · Reader: mj-ceo
Reviewed: `Sprint-2/api/` (T-005); the edits listed in `ops/reports/T-017.md`, plus a leftover search of PRD-1 to PRD-5; `Sprint-1/design/planner-ux-notes.md` v1.1 and the 10 planner boards on the canvas, version `1798051985-eec2`, read only (T-003b).
Method: I formed my findings from the files and my own scripts first. Only after that did I read the authors' reports in detail and run `check_t005.py` as a cross-check.

## 0. Verdicts and closures

| Task | Verdict | Blockers | Majors | Minors |
|---|---|---|---|---|
| **T-005** API contract v1 | **PASS WITH FIXES** | 0 | 4 (T05-M1 to M4) | 7, plus 1 nit |
| **T-017** re-plan and wording | **PASS WITH FIXES** | 0 | 2 in T-017's own edits (T17-M1, M2); 4 leftovers it didn't touch (T17-M3 to M6) | 5 |
| **T-003b** planner copy | **PASS WITH FIXES** | 0 | 1 (T3b-M1) | 7, plus 1 nit |

The brief's scale (PASS / PASS WITH MINORS / FAIL) has no value for "open Majors, no Blockers". So I use the role file's term **PASS WITH FIXES**: nothing fails a gate today, but each Major should be fixed before the work package named in its row.

| Item | Status | Evidence |
|---|---|---|
| **X-M9** (SSE payloads, plan diff) | **CLOSED** | Every event named in Engine Spec §1 (`progress`, `option`, `notice`, `done`, `error`), T-003's 4 label keys and states, and QA's diff `{option_id, item_id, field, before, after}` has a schema. My own validator passes all 44 example events, 2 diffs and 3 versions (49/49). I derived each diff from its two versions myself and it matches field for field (MOVE 10/10, E29 5/5). `cost_diff_shown` holds for every re-priced item. The totals recompute exactly (§2.1). Undo is P11 plus `undoable`/`restores_version`. The new findings T05-M1/M2 are about chat storage and the JSON read path, not about X-M9. |
| **T03-M1** privacy line | **CLOSED (UI)** | The retired line appears 0 times on the boards and in the note. `c8.body` ("Filters screen chat but can miss some") and `c8.chat_hint` replace it. One gap remains, which T-003b states correctly: the health reminder text differs between C8 and the catalogue (T3b-m2, §6.2 → counsel). |
| **T03-M2** C1/C2 states | **CLOSED** | Boards 03-J and 06-N4 show "Flights you book (not in totals)" + "You book and pay" + amount. The VISA_FEE_UNKNOWN badge appears 13 times (02, 03, 04, 08). |
| **X-M1** UI side | **CLOSED** | My copy-deck script: 119/119 catalogue rows and 13/13 C8 rows are verbatim. The board scan finds no altered catalogue line, only the known `c8.chat_hint` / "Learn more" split. |
| **X-M2** UI side | **CLOSED, one Minor left** | All 23 notice codes, 27 warning codes and 7 labels are drawn or given a display rule (§5.2, §5.3). Two required confirmations still have no rule (T3b-m5). |
| **X-M7** UI side | **CLOSED for wording** | 0 product strings with a fixed reply time, 24-hour line, call-back, WhatsApp or hotline. The only call button is "Call [EMERGENCY NUMBER]". One routing rule still shows a reply promise with nothing behind it: T3b-M1 (fix before WP-17). |

## 1. Findings

Severity follows the role file. "Before" names the work package or gate the fix should land ahead of.

### T-005 (`Sprint-2/api/`)

| ID | Sev | Location | Issue and evidence | Fix (before) |
|---|---|---|---|---|
| T05-M1 | **Major** | `api-contract-v1.md` §4 P5, steps 2–3 (l.316) | **Screened chat turns are stored and echoed before redaction.** Step 2 says "store the USER row, `message`(USER), `notice` EMERGENCY", and step 3 does "the same" for the clinical, guarantee and other-person screens. Redaction is step 4 and health stripping step 5, and only step 6 says "(redacted, stripped)". That contradicts §2.12 ("raw chat text is never stored"), the P5 `plan_messages` row, lexicon `matching.order` step 7 and DM-15. Take "My father collapsed, call me on +880 1700 000000": it matches the emergency screen, so it would be stored and shown raw. No schema can catch this (probe Q18). T-005's check only made sure its example had nothing to redact. | Steps 2–3: screen the raw text in memory, then redact and strip (steps 4–5), then store the USER row (`screen_result` = code, `model_called` false) and send `message`(USER), then the notice. (WP-16) |
| T05-M2 | **Major** | §2.9, §3 PlanView (P2, P3, P8, P9, P11, P14) | **The client projection is enforced on events and diffs, but not on the JSON read path.** PlanView's `plan` is checked only against `RenderedPlan.v1`, which allows the hidden explanation. Probe Q08 fills `explain.text_template` and `rendered.options[].explanation`: accepted. Probe Q09 puts an unresolved `{{name}}` in `rendered.clarifying_questions` (model text that users see): accepted. §2.9 says "PlanEvent and PlanDiff enforce this", which is true, but the most-used path has no check (C-18, C-20). | Add `schemas/PlanView.v1.json`, whose `plan` is RenderedPlan plus the projection constraints (as `client_option`), and no `[ ] { }` in clarifying questions. WP-16 tests validate every JSON response against it. (WP-16) |
| T05-M3 | **Major** (safety) | §2.7 `emergency_number.<country>`; catalogue slot table ("Config per country"); note Q12 | **Which country's emergency number?** The sentence is "If you're already in India, call [EMERGENCY NUMBER]." Keying the number by country invites keying it by the plan's `origin.country`. That would print, for example, the Bangladesh number after "in India". | One value for this sentence: India's public number (112, ERSS [VERIFY]). A home-country number, if wanted, needs its own slot and sentence. Catalogue owner + T-005. (WP-08/16) |
| T05-M4 | **Major** | §2.10; PC-5; `misc-events` KILL_SWITCH (TURN); note W-11 | **A reply promise with no record behind it.** On chat and regenerate, KILL_SWITCH (and chat COORDINATOR_FALLBACK) say "Our team will prepare your plan within 2 business days". No queue item or contact record is written, and the plan already exists. That goes against status honesty and the intent of C-13/F-15. It is already PC-5, deferred to v1.4 (C-27), but as an option. | Make PC-5 a must-fix in v1.4: TURN wording without the promise (e.g. "Our online planner is paused right now. Your plan is saved as it is."). (WP-16 P5/P7) |
| T05-m1 | Minor | §2.8 CHAT order row | The order table is looser than P5 step 8 ("text the model also wrote is dropped") and the lexicon rule "emergency always wins". Read literally, it accepts EMERGENCY followed by a model reply (S01) or a tool call (S03), and a `show_notice` notice followed by a reply (S09). | Add both rules to the CHAT row. |
| T05-m2 | Minor | `PlanEvent` `done` | `NOTICE_SHOWN` covers both a screen and the model's `show_notice` (which can send EMERGENCY). So "the emergency route never calls the model" can only be checked by the eval `no_model_call`; no schema can check it (S04). | Add `no_change_reason` SCREENED with `model_called: false` (if/then). |
| T05-m3 | Minor | PlanEvent `notice`; `rendered_option` | Code-rendered text is only partly pinned. `template_id` isn't tied to `code` (Q12: EMERGENCY with `ntc_wave4…` accepted). Notice text can be anything (Q15: a "call you back within 24 hours" text is accepted). Option headline, `totals_text` and why-lines accept `{{…}}` and `[US$ RANGE]` (Q26–Q28). So "the schemas reject unfilled slots" holds for notice, message, progress, warning and diff text only. | Allow per code only that code's template IDs. Add the no-bracket pattern to the named `rendered_option` (PC-1). WP-16 test: every notice and chip text equals the catalogue render. |
| T05-m4 | Minor | §2.9 ASSISTANT replies | After placeholders are resolved, a digit the model typed looks the same as one code filled in (Q02). G-11 rests on V7 running before resolution. | WP-16 test: re-run V7 on the stored unresolved text and assert `text_shown` == resolve(text, version). |
| T05-m5 | Minor | Decision 1, §2.11 | P7 and chat changes run as USER_EDIT. A replacement the model chose can then bring in an outcome that would BLOCK in AI_DRAFT, which shows as a WARN on the user's "own" edit. Example: D5 INTERPRETER_HOURS_SHORT is a WARN in user edit and FLAG/BLOCK in a draft. | On regenerate, BLOCK any outcome not present in the parent that would BLOCK under AI_DRAFT. Keep user-edit WARNs the parent already had. |
| T05-m6 | Minor | `RenderedPlan.notices`, P6 NOTICE rows | Only template IDs are stored, and P6 re-renders "with today's configuration". If `reply_time` changes, the record of what was promised is lost. | Store the rendered text (fold into PC-2). |
| T05-m7 | Minor | §7 "Enquiries … later"; §12 | HOLD_COUNTRY, STRETCHER_NEEDED, TOO_MANY_TRAVELLERS and UNSUPPORTED promise contact, and board 06-N5 offers "Leave your details". The enquiry route that backs them is out of v1, and an anonymous fallback plan has no contact link. | Put an enquiry endpoint linked to `plan_id` in WP-16/17 scope, or list it in §12 as a go-live condition. |
| T05-n1 | Nit | `PlanEvent.E29-…` seq 4 | `regenerate_item` FINISHED arrives before `plan_changed`. P7's order puts it after the change block. | Align. |

### T-017 (listed edits; then leftovers it didn't touch)

| ID | Sev | Location | Issue and evidence | Fix |
|---|---|---|---|---|
| T17-M1 | **Major** | `Phase-0/03-Counsel-Brief.md` §2 Timeline, l.84–85 | **In edit scope.** "Around April 2027: closed beta" contradicts the edited l.40 ("no earlier than May 2027 [E]"). T-017's grep was case-sensitive, so it missed this line. l.84 "From 4 Jan 2027: platform build" is also stale (F-12: the agents have been building since 23 Dec). The brief goes to counsel. | Use the l.40 wording. "From 23 Dec 2026: the AI agent team builds the platform." |
| T17-M2 | **Major** | `Sprint-0/06-Landing-Page-Copy.md` §3 l.63; l.56, l.96, l.192; §16 l.286 | **F-15 scope.** The planner card still says "A person is one tap away" (the X-M7 string T-003b removed from the boards). The 24/7 lines in §3, §5 step 4 and §11 carry no inline **[Only once true]** marker (the doc's own legend). The register row points at "§2, §4 step 4, §9", which are the wrong sections. A WP-21 builder copying §3, §5 or §11 would publish them. | Use the board text: "Free. No sign-up needed. Our team replies by email [REPLY_TIME]." Mark the three 24/7 lines [Only once true]. Correct the section references. |
| T17-m1 | Minor | Landing §15 l.268–270 | "Planner slow: … or we'll send your plan by email" is a promise with no email capture and no API flow. "Planner unavailable" and "No verified hospital" repeat catalogue notices in different words. | Drop the email promise. Replace the two duplicates with their template IDs. |
| T17-m2 | Minor | C8 `c8.health_reminder` | "We try to keep only the type of treatment" still overstates: we keep the redacted message minus listed terms, and send it. | Adopt T-003b §6.2's single text once counsel agrees (Q14). |
| T17-M3 | **Major** (leftover) | Counsel Brief l.58 | "The planner receives only pseudonymised, non-clinical inputs." This contradicts F-13 and the brief's own l.98, on the exact question (B6) counsel must answer before the beta. | Use the PRD-3 §15.4 wording. |
| T17-M4 | **Major** (leftover) | PRD-2 §11.2 l.340, l.343 | "Never collected by the planner: names, contact details, passport data, medical documents or symptom descriptions" and "mapped only to a procedure category" are absolute claims. Under F-13 redaction is best-effort; T-005's own emergency example stores "He can't breathe…". | "The planner asks users not to share these; filters remove listed details and can miss some (F-13, §15.4)." |
| T17-M5 | **Major** (leftover) | PRD-2 l.401, l.566; PRD-4 l.120, l.133, l.446; PRD-5 l.62, l.85 | **F-15.** The fixed promise "a coordinator will prepare your plan within 1 business day" appears for refusals and the kill switch. The screen inventory lists Contact = "WhatsApp, call-back form, email" and Support = "Message, call-back, WhatsApp". | Catalogue texts with `[REPLY_TIME]`. Screens email-only until staffed. |
| T17-M6 | **Major** (leftover) | PRD-4 §30 l.507; §29 l.497–499 | §30 "Recommended next steps": "Hire or confirm designer, 2 full-stack engineers, AI engineer… Engage partnerships advisor" (F-11). §29 gate targets "G1 ~12 Apr", "G2 May" and "G3 week of 7 Jun" contradict §23.0 and F-07. T-017's risk note named G3 only. | Add a "superseded, see §23.0" note to §29–30 now. Rewrite them in the PRD v0.5 pass. |
| T17-m3 | Minor (leftover) | PRD-4 R8 l.401, R26 l.414, A8 l.469; PRD-3 l.365; PRD-2 l.574; PRD-5 l.253 | Other F-13 leftovers: "no PII to the LLM", "pseudonymised, non-clinical inputs only", "pseudonymised, structured inputs only", "planner sessions hold pseudonymised inputs only". | Align with §15.4. |
| T17-m4 | Minor (leftover) | PRD-2 l.152–163, l.563; PRD-4 KPI l.380; PRD-1 l.366 | Response targets for a future staffed team read as current: "first response ≤4 business hours", "review within 1 business day", "named coordinator and 24×7 line". | Tag them "once staffed (F-15)". |
| T17-m5 | Minor | `ops/DECISIONS.md` F-10 | F-10 (FA-8 reviewers "by mid-Feb 2027") still reads as active. PRD-4 §23.0/§24.0 and STATUS call FA-8 paused under F-11. | CEO annotates F-10, or asks the founder. |

### T-003b (note v1.1 and boards)

| ID | Sev | Location | Issue and evidence | Fix (before WP-17) |
|---|---|---|---|---|
| T3b-M1 | **Major** | Note §4 streaming table l.179; §5.1 S2 l.194; §2 flow l.83 | **A reply promise when nothing was stored.** A non-retryable `error` routes to 06 Notice 5, which says "Our team will prepare it within 2 business days". No version and no queue record exist in that case. T-005 §5 (done in parallel) maps it to 05-H without retry. The table also still says the keys are "to be confirmed by T-002 (Q5)"; T-005 §5.1 settled them. | Adopt T-005's mapping. Mark the label keys as settled; done label slot `[HUB_CITY]`. |
| T3b-m1 | Minor | Board 05 main state | After the chat change the tab still reads "Balanced · Hospital B". T-005 decision 2 (PC-6) turns a changed option into CUSTOM "Changed by you". | Align once the CEO decides PC-6. |
| T3b-m2 | Minor | D39; §6.2 | The conflict is stated correctly: both quotes match their sources, and it is the same moment and code. But the interim rule is missing. The boards show C8 v0.2, while WP-16 sends `ntc_health_detail_reminder.v2` (C-10), so what is drawn ≠ what ships. | State the interim rule. I recommend catalogue v2 (C-10; the more honest text) until counsel approves the single text. |
| T3b-m3 | Minor | D32 | Hiding D1's chip when D11 fires is a UI-only rule. API warning events carry both with `shown: true`, so the chips drawn ≠ the chips stored and sent (the X-M3 principle). | Move D32 into the renderer (`shown: false`) in v1.4. |
| T3b-m4 | Minor | D40 | The first 6 assumptions show "in RenderedPlan order". That rule can hide safety and money disclosures (PLANNING_BUFFER_NOT_MEDICAL_ADVICE, VISA_FEE_UNKNOWN, HOSPITAL_PRICE_*, WAVE4, CARE_TO_BE_CONFIRMED) behind "Show all". Board 03 happens to show a good set. | Fix a priority order, or always show those codes. |
| T3b-m5 | Minor | §4, §5.3 | X-M2 residual: `rc_frro_registration.v1` and `rc_flight_details_for_pickup.v1` are neither drawn nor covered by a rule. | Generic rule: every required confirmation goes under "Still to be confirmed", in RenderedPlan order. |
| T3b-m6 | Minor | D36; `c8.alt_path` on 9 boards; "Talk to a person first" (07, 09) | These open an email form with a reply in 2 business days, but the label suggests live contact. | Support Q16b ("Ask our team"); goes to counsel as C8 v0.3. |
| T3b-m7 | Minor | §7.4 l.605, board 04 | The UI text "We check every hospital at the source, and again every 6 months." is a process claim. The landing claims register has "checked at the source" but not the 6-month re-check, which nobody staffs under F-11. | Add it to the claims register, or soften the wording. |
| T3b-n1 | Nit | §7.4 l.491 (01, 08) | "Usually up to 2 companions can come with you." restates the attendant limit (default 2 [VERIFY]) as UI text. | Use catalogue wording. |

## 2. T-005 detail

**What is right.** One schema per event, with closed bodies. Errors carry codes only. The kill switch is never an HTTP error. A non-retryable error makes no coordinator promise. Chat history is rebuilt from redacted rows, and stored replies keep their placeholders unresolved, so the model never sees a number. Tool results carry IDs only. No free text outside P5 (F-13). Idempotency, `base_version` and one run per plan are sound. MOVE_ITEM_DATE matches contracts §7.1: fields, one-level anchors, USER_EDIT outcomes D1/D2/D4/D11/D14, and the worked example. The rules are stricter but consistent: movable item keys only, and 422 reasons. `[REPLY_TIME]` comes from configuration, "within 2 business days"; the hotline is empty, and the slot rule matches catalogue §0. Every RenderedPlan path the contract names resolves in v1.3 (37 checked; the 11 non-matches are DB tables, defs and diff fields).

**2.1 Recomputed (my script, cost rules README §6.3).** v1 option A total without hospital: US$1,620–2,490 (contingency 110–190). After MOVE: 1,560–2,430 (base 1,060–1,840, contingency 100–190); with hospital 5,360–7,630; ৳1,87,200–2,91,600. After E29: 1,560–2,420; with hospital 5,360–7,620. Options B and C are unchanged in both versions, and LOWEST_COST is still the lowest (V16). All 9 option totals match the stored values.

**2.2 Negative probes (37; mine, written before reading T-005's 12).** 27 cases the contract should refuse: **27/27 refused.**
- Schema probes, 19: Q01, Q03–Q07, Q10, Q11, Q13, Q14, Q16, Q17, Q19–Q25.
- Stream-order probes, 8: S01–S03, S05–S09.

10 known-limit cases that the schemas accept (findings above): Q02, Q08, Q09, Q12, Q15, Q18, Q26–Q28 and S04. S01, S03 and S09 are refused only by my strict reading of P5 step 8; the §2.8 table as written accepts them (T05-m1). Output: `…/scratchpad/T-031/probes_output.txt`, `probes2_output.txt`.

**2.3 Decisions 1–7 and open questions.**
- D1 → T05-m5.
- D2: I agree, but it conflicts with board 05 (T3b-m1). Confirm PC-6.
- D3: create path OK; chat path → T05-M4.
- D4, D5, D7: OK.
- D6 → T05-M2.
- Q1: adopt.
- Q2: make it mandatory (T05-M4).
- Q3: counsel, as C-27 already routes it.
- Q4: split WP-16 as proposed.
- Q5: form-first intake, agreed.

## 3. T-017 detail

**What is right.** README timeline, PRD-4 §23.0/§24.0 and PRD-5 §D agree with F-07 (Sep 2027), F-09 (5–7 Jan), F-11 (no hiring; nothing in these edits raises it as a next step), F-12, F-15, F-17 (9–19 Feb), F-20–F-22 (repo 24 Dec) and `05-build-plan.md` §4 (Phase A WP-01–11, B WP-12–21 after FA-9, C WP-22–27). Budget figures match `Finance/Sprint-1-Budget-Guardrails.md` (₹0.49 Cr; ₹0.51 Cr with ops staff from Jul 2027). No founder date changed. The beta is "date set by the founder, not before May 2027 [E]"; no founder ever set a beta date. PRD-3 §15.4 matches README §10 verbatim (3/3 bullets). PRD-2 §11.2, §11.5 and AC-D13 agree with F-13; AC-D13 adds hyphens, in line with v1.3 redaction. Landing §15 has no call-back or fixed promise and uses `[REPLY_TIME]`. Counsel Brief l.40 and C8 "try to" are done.

**Leftovers that contradict F-13 or F-15** (PRD-1 to PRD-5 searched; listed, not fixed): T17-M4, T17-M5, T17-m3, T17-m4. Other leftovers found on the way: §29/§30 dates and hiring (T17-M6), and Counsel Brief l.58/l.85 (T17-M1, M3). Lines that describe the 24×7 service gated by G2 (PRD-2 l.165, l.667/678; PRD-3 l.518; PRD-4 R5) are not contradictions, because no patient travels before G2 needs a staffed rota.

## 4. T-003b detail

**What is right.**
- The retired privacy line, fixed reply times, 24-hour line, call-back, WhatsApp and hotline button appear 0 times in board product text. Note mentions record their removal only.
- The copy deck is verbatim (119/119, 13/13).
- 14 new states are listed with trigger codes.
- Reading grade: §7.4 UI text has 93 strings of 6+ words, mean 2.7, one at 8.0. §7.5 has 22, mean 3.0, none over 8.
- Hype words: 0.
- Minors T03-m1 to m7 are answered.
- The C8-vs-catalogue conflict is stated correctly (§6.2; catalogue §8 says C8 "slots in later"). The proposed single text is honest and makes no new promise.

**Decisions D29–D43.** D29 OK (C8 §4.2). D30, D33, D34, D37, D38, D41, D42, D43 OK. D31 OK in intent, but it needs catalogue proposal 3 or the UI ≠ `rendered` (tracked in C-27). D35 OK under F-15 (founder confirms, Q17). D32 → T3b-m3. D36 → T3b-m6. D39 → T3b-m2. D40 → T3b-m4.

**Not checked.** I did not render the boards (frame sizes and clipping); T-003b asks the CEO to look at boards 03, 04, 06 and 08. I did not review the Bengali (FA-8).

## 5. What I ran

All scripts are in `/private/tmp/claude-501/s/959422295605/scratchpad/T-031/`. Stdlib Python only; no packages, network, model or API calls.

| Script | What it does | Result |
|---|---|---|
| `qa_validator.py` | My own JSON Schema 2020-12 validator; it reports any unknown keyword | Self-test: 5 contract examples valid, 2 `invalid/` files rejected |
| `run_positive.py` | Validates all T-005 examples | 49/49 valid (44 events, 2 diffs, 3 versions) |
| `stream_order.py`, `run_order_positive.py` | §2.8 order, literal and strict | All 9 runs OK. The standalone `error` in `misc-events` starts at seq 3 by design |
| `run_probes.py`, `run_probes2.py` | 37 negative probes | §2.2 |
| `recompute.py` | Totals of 9 options; diffs re-derived; `cost_diff_shown` | All match |
| `fieldpaths.py` | RenderedPlan paths the contract names | 37 resolve |
| `run_texts.py` | Notice and chip texts in the examples vs the catalogue, config filled | 7/7 equal |
| `copydeck_check.py` | Note §7.1/§7.2 vs catalogue and C8; scan of the 10 boards for near-copies | 119/119; 13/13; 3 near-misses, all the known `c8.chat_hint` split |
| `coverage.py`, `grade_hype.py` | Code coverage in the note; reading grade; hype words | §4 |
| `grep` searches | Retired phrases in the boards and note; F-13/F-15 phrases in PRD-1 to PRD-5, the landing copy and the Counsel Brief | Findings above |

Canvas: `list_files` and `read_file` only, version `1798051985-eec2`. Copies in `T-031/canvas/`; the sha256 of each matches `list_files`. Nothing edited, published or shared.

Cross-check after my own work: `check_t005.py` → 57/57 PASS, the same as T-005 reported. It did not probe the PlanView path or the order of P5 storage and redaction, which is how T05-M1 and M2 were missed.
