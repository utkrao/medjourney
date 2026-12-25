# AI Trip Planner: UX flow, states and copy (T-003, copy pass T-003b)

Sprint 1 design (T-003) · Sprint 2 copy pass (T-003b) · **v1.1** · Thu 24 Dec 2026 · Owner: mj-product-designer (AI agent)
**Readers:** the agent who builds the planner UI (WP-17), mj-ai-engineer (catalogue owner, C-10), mj-qa-engineer (T-013), mj-ceo.
**Canvas:** https://claude.ai/artifact/NNaaptwS7khQq1qgK4ZJhU (private to the owner; section "Sprint 1 · AI Trip Planner: full flow and states (T-003, copy pass T-003b)"). Canvas version after this pass: `1798051985-eec2`.

> **Where the words come from.** Every notice, warning chip, assumption badge and sentence, missing-information line, option label and headline, "Why this?" line, visa line and display string on the boards is **catalogue v1.3** text (`Sprint-1/planner/safety/notice-templates.md`, C-10, C-18), with slots filled the way code fills them (§7.1). The planner notice and the chat microcopy are **C8 v0.2** (`Phase-0/legal/drafts/planner-notice-C8.md`), **counsel review pending**, and the boards say so. `[REPLY_TIME]` is shown as "within 2 business days" (F-15). The only free model text drawn is clarifying questions and chat replies (§7.3). Everything else is UI chrome, listed in §7.4.
>
> **Placeholders on purpose.** Hospitals A to D; providers "Stay A", "Cab partner A", "Care partner A", "Flight partner A"; synthetic dates and routes. Prices appear only as `[US$ RANGE]`, `[US$ FEE]`, `[US$ AMOUNT]`, `[KES RANGE]`, `[BDT RANGE]` or `[৳ RANGE]`. The hospital inclusions on board 04 are the synthetic E01 fixture words. Board 10's Bengali is an **UNREVIEWED** layout sample: a native reviewer rewrites it (FA-8). No logo: `[Wordmark: after trademark check]` (FA-2).

Contents: 0 What changed in v1.1 · 1 Boards · 2 Flow · 3 Decisions · 4 Build rules · 5 State inventory · 6 Notice copy and proposals · 7 Copy deck · 8 Contrast pairs · 9 Token changes · 10 Open questions · 11 Usability test plan · 12 Verification log

---

## 0. What changed in v1.1 (T-003b copy pass)

T-003b makes the boards and this note match the single message catalogue and the founder's decisions, so WP-17 can copy the screens without known-wrong text (C-15). Nothing was redesigned: the boards keep their layout, components and tokens. Copy changed, missing states were drawn, and frames grew to fit.

| Finding or decision | What changed | Boards |
|---|---|---|
| **T03-M1** privacy line | The treatment-name-only privacy line is gone everywhere. The planner notice shows `c8.body` ("…Filters screen chat but can miss some…"). Every chat composer shows `c8.chat_hint`. The health reminder is `c8.health_reminder` (C8 v0.2: "We try to keep only the type of treatment"). One text for C8 and the catalogue is proposed in §6.2 and flagged for counsel. | 01, 05-G, 06-N9, 08, 09 |
| **X-M7**, C-13, C-20, **F-15** reply times | Every response-time line uses `[REPLY_TIME]`, shown "within 2 business days". The emergency hotline sentence and its button are not drawn (they render only when a staffed line is configured). "A person is one tap away" is replaced. The hold form asks for an email, not a phone or WhatsApp number, because the founder replies by email. | 01, 02-E, 06-N1/N3/N5/N6, 07-E, 08, 09 |
| **X-M1**, C-10, **C-18** catalogue copy | 101 catalogue template IDs are now used verbatim (§7.1): notices, warning chips, assumption badges and sentences, missing-information lines, label chips and **headline templates** (the option card title), "Why this?" lines, visa lines (`vis_route_e_medical.v1`, `vis_apply_window.v1`; `vis_in_person_location.v1` in the build rules), payee lines, flags, status and confidence chips, item titles, date texts, item notes, totals labels, required confirmations, the milestone and the disclaimer. | all |
| **T03-M2**, C-06 | Every Kenyan (Mumbai) plan shows the visa line with "Not in totals" and the badge "Visa fee not known yet, not in totals" (VISA_FEE_UNKNOWN); a known fee shows plain-text "Official fee". Wave-4 plans show "Flights you book (not in totals)" with its amount. | 02, 03, 04, 06-N4, 08, 10 |
| **X-M2** (the brief's item-4 list) | Drawn: PATIENT_CHOICE, LOGISTICS_ONLY, PROCEDURE_NOT_DECIDED, Wave-4 totals, visa fee unknown and known, KILL_SWITCH and COORDINATOR_FALLBACK as separate texts, per-item Includes / Not included / Valid until (G-6), the clearance milestone with its date text (C-11), and the warnings after a date move (D4, D11; Q16). The remaining codes get a display rule (§5.3). | 03-C/E/I/J/K, 04 main and D, 06-N4/N5/N6 |
| **C8 v0.2** final text | Notice heading, body and the three actions (I understand, Learn more, Talk to a person), `c8.required`, `c8.dialog_label`. Acceptance is by pressing "I understand" (C8 §4.2), so the checkbox is gone (D29). | 01, 08 |
| **Q16** (C-24) | Decided: show D4's chip only; D14's VISA_LEAD_NOT_MET stays in `warnings[]` with no chip (D32). | 04-D |
| **C-12** | No margin figure: "Our margin is shown on every line of your quote." | 04 |
| **C-11** | "Clearance to fly home" milestone: catalogue title and tag, date text `dt_hospital_decides.v1`, no price, no status. | 04 |
| Minors **T03-m1 … m7** | All fixed or answered (§0.1). | — |
| Canvas layout | Frames grown to fit the longer copy (estimated, not rendered: §12). Board 07 moved down 340 px to clear board 03. The teal "how to read" sticky moved below board 04 and its text updated; the section title notes the copy pass. | index |

Strings retired from the T-003 copy deck, by their T-003 IDs, with what replaced each: §7.7.

### 0.1 Minors T03-m1 to T03-m7

| ID | Fix |
|---|---|
| T03-m1 (a) | "The embassy decides" removed. The visa row shows the catalogue visa lines; "Visa decisions" (`rc_visa_decisions.v1`) names no decider. |
| T03-m1 (b) | Stretcher escort claim replaced by `ntc_stretcher_needed.v1` ("Travel lying down needs special transport…"). |
| T03-m1 (c) | "…verified information only" replaced by `c8.not_advice`. |
| T03-m1 (d) | The package no longer cited for a stay-length fact. Stay times are explained only by the assumption badges. |
| T03-m1 (e) | "Flexible fare" removed from the outbound flight. Only the flight home carries `note_flight_home.v1`. |
| T03-m1 (f) | Assumptions are code-rendered (C-18): PROTOCOL_DURATIONS shows only when used, PLANNING_BUFFER only when its code is present. The two no longer sit side by side for one hospital. |
| T03-m1 (g) | "We have fewer verified hospitals for these answers. Our team can look for more." |
| T03-m1 (h) | "30–10 days before" replaced by the item date text (`dt_planned_range.v1`). |
| T03-m2 | Chat replies drawn as model text contain no digits, number words or names (§7.3). Code-rendered chat lines are marked on board 05. |
| T03-m3 | The top strings above grade 8 are gone or rewritten: the "verified information only" line, "Hospital, paid directly: never to MedJourney", "Opinion and written estimate…" and the coordinator hospital-search line are replaced by catalogue text; "Add a budget, a city, a hospital, stay needs or a package (optional)" scores 7.6 (was 8.9). |
| T03-m4 | `pay_to` USER_ARRANGED ("You book and pay"); official visa fee as plain-text "Official fee". |
| T03-m5 | The "+254" placeholder went with the phone field (D35). |
| T03-m6 | Over-budget is a per-option chip (`chip_budget_below_low_estimate.v1`). The banner shows only when every option is over (board 03, state C). |
| T03-m7 | This note names agent owners and no hires. T-002's README is the catalogue owner's file, so its wording is not changed here. |

## 1. Boards on the canvas

Each desktop board shows one screen in its main state, then every other state at real size, then build notes. Boards 08 and 09 show key screens at 360 px; board 10 is the Bengali sample.

| # | Board (canvas file) | Frame now | T-003b changes |
|---|---|---|---|
| 01 | Intake and planner notice (C8) · `Planner-01-Intake` | 1440 × 3700 (unchanged) | C8 v0.2 notice and actions; chat hint and placeholder; companions wording; stretcher notice; reply-time line |
| 02 | Staged progress and streaming · `Planner-02-Progress` | 1440 × 3400 (was 3300) | Option card copy; retryable-error and fewer-options lines |
| 03 | Options comparison · `Planner-03-Options` | 1440 × 5520 (was 4100) | Headlines, labels, payee lines, visa fee unknown, await row; assumptions and missing-info from the catalogue; new states I (PATIENT_CHOICE), J (Wave-4 totals), K (visa fee); C (per-option budget chip) and E (LOGISTICS_ONLY) redrawn |
| 04 | Plan detail, costs and "Why this?" · `Planner-04-Plan` | 1440 × 6380 (was 5200) | Timeline rebuilt from catalogue item titles, date texts, notes and G-6 lines; visa lines; milestone date text; cost table titles and payee lines; margin line (C-12); required confirmations; "Why this?" lines; state D = warnings after a date move (Q16) |
| 05 | Chat, lock and regenerate · `Planner-05-Refine` | 1440 × 3600 (unchanged) | Catalogue item copy; model replies without digits or names; `c8.redacted`, `c8.health_reminder`, `c8.chat_hint` |
| 06 | Notices · `Planner-06-Notices` | 1440 × 3500 (was 3100) | Every notice is catalogue text with its template ID tag; emergency without hotline; email-only hold form; Wave-4 with totals row; KILL_SWITCH and COORDINATOR_FALLBACK; LOGISTICS_ONLY with both triggers |
| 07 | Save, sign-up and "Request this journey" · `Planner-07-Save-Request` | 1440 × 3100 (was 3050), moved to y 8140 | Money block with payee lines and fee title; reply-time line |
| 08 | Phone 360: intake to plan · `Planner-08-Phone-A` | 1712 × 3260 (was 3000) | Same changes as 01, 03 and 04 at 360 px |
| 09 | Phone 360: "Why this?", chat, notice, request · `Planner-09-Phone-B` | 1712 × 2150 (was 2050) | Same changes as 04, 05, 06 and 07 at 360 px |
| 10 | Bengali sample (360) · `Planner-10-Bengali` | 1440 × 2250 (was 2050) | English twin follows the catalogue; Bengali mirrors the new headline and payee lines; marked UNREVIEWED |

Links: `https://claude.ai/artifact/NNaaptwS7khQq1qgK4ZJhU#artboard-Planner-01-Intake` and so on for each file name. The Sprint 0 boards ("Planner: options and plan", "Planner: phone"), the homepage and the design-system board are unchanged (same sha256 before and after).

## 2. Flow at a glance

```
Home "Plan my journey" ─► 01 Intake (answers + C8 "I understand") ─► 02 Staged progress ─► 03 Options (≤3)
   │                         │ stretcher / hold country / unsupported / too many travellers ─► 06 Notices (our team)
   │                         └ emergency words ─► 06 Notice 1 (planning stops)
03 Options ─► 04 Plan detail ⇄ 05 Chat / Lock / Change (new version + Undo)
04 Plan detail ─► "Why this?" drawer (04 A/B, 09 P1)
04 Plan detail ─► Save / Share / Request ─► 07 Sign-up (if anonymous, plan carried over)
                                     └► 07 Request hand-off ─► Request details (T-015)
Kill switch, or validation fallback with the answers stored ─► 06 Notice 5 (our team prepares the plan, [REPLY_TIME])
Non-retryable error with nothing stored ─► 02 State E without the retry button: an error state that makes no reply promise (T-005 §5; CEO fix for T-031 T3b-M1)
```

Entry points (PRD-2 §11.1): home hero, treatment and destination pages, country guides (anonymous); "New plan" in the dashboard (signed in). Save, Share and Request need a free account.

## 3. Decisions

T-003's D1–D28 stand unless listed here.

| D | T-003 decision | Status in v1.1 |
|---|---|---|
| D4 | Three payees, always named | Stands. The words are now `pay_medjourney.v1`, `pay_official_portal.v1`, `pay_hospital_direct.v1`, `pay_user_arranged.v1` |
| D8 | C8 checkbox above Plan my journey | **Superseded by D29** |
| D9 | More than 2 attendants is a warning | Stands. Text is `chip_attendant_limit_exceeded.v1`; UI says "companions" (D34) |
| D12 | Clearance is a milestone row | Stands, now C-11, with date text `dt_hospital_decides.v1` |
| D13 | Recovery durations in our voice avoided; hospital facts quoted with a date | **Superseded**: stay times are explained only by assumption badges (C-18; T03-m1 d, f) |
| D17, D18 | Kill-switch and Wave-4 wording changes | **Superseded** by the catalogue texts (C-10) |
| D19 | Hold notice heading and contact form | Heading kept (chrome); body is `ntc_hold_country.v2`; the form is email-only (D35) |
| D20 | New unsupported-treatment wording | **Superseded** by `ntc_unsupported_procedure.v1` |
| D24 | Margin disclosed as a figure | **Superseded** by C-12 (D37) |

New decisions in T-003b (the CEO may confirm or change any of them):

| # | Decision | Why |
|---|---|---|
| D29 | The C8 notice is accepted only by pressing **I understand**, a toggle button (aria-pressed) in the notice box; the box also has Learn more and Talk to a person. Plan my journey stays enabled; pressing it first shows `c8.required`. | C8 §4.2 ("only by pressing c8.accept"; no checkbox). The checkbox label was not C8 text. Minimal change: same box, same place |
| D30 | The option card title is the catalogue headline (`hdl_*.v1`, filled by code). The city moves out of the title (it is in the summary pills). | C-18 makes headlines catalogue text; the renderer stores `rendered.options[].headline` |
| D31 | A visa fee that is not known shows "Not in totals" plus the badge "Visa fee not known yet, not in totals" in place of a confidence chip. | `cnf_unknown.v1` reads "Awaiting quote", which suggests someone will quote an official fee. Needs a renderer rule (§6.3, proposal 3) |
| D32 | **Q16:** after a date move, show D4's chip ("The visa may not be ready before you arrive") only. D14's VISA_LEAD_NOT_MET stays in `warnings[]` with no chip. Same rule for D1 and D11 on one flight: show D11's chip ("Your flight lands too close…") with Needs attention; D1's chip shows only when the arrival is not a flight. | The pairs fire together on the same edit and say the same thing; two chips is noise. T-019's recommendation |
| D33 | One chip per meaning per item: the flight home shows its date text ("Date not set. Planning range: …") and the RETURN_UNSCHEDULED chip, with no extra "Date not set" flag chip; the airline-help chip is not repeated where `note_flight_home.v1` says it (it stays under Still to be confirmed). | Duplicate chips cost reading time on a phone |
| D34 | UI chrome says "companions" (stepper, pills, helper). Field names stay `attendants`. | The catalogue uses "companion"; the Bengali sample already did |
| D35 | Hold-country form: first name, **email** (required), language, privacy consent. No phone or WhatsApp field, no WhatsApp button. | F-15: the founder replies by email; no phone follow-up until someone is staffed. Less personal data. Fixes T03-m5 |
| D36 | "Talk to a person" stays (it is `c8.alt_path`) and opens the email contact form. Lines that promise a reply use `[REPLY_TIME]`. | C8 v0.2 wording; F-15. Question Q16b asks whether C8 v0.3 should rename it |
| D37 | Under "Paid to MedJourney": "Our margin is shown on every line of your quote." No figure. | C-12, X-M5 |
| D38 | The timeline lists only RenderedPlan items and the milestone. T-003's "Opinion and written estimate" row and "Follow-up calls" row are removed (not items in contracts v1.3); the written estimate is under Still to be confirmed; `ttl_followup.v1` shows when a plan has that item. | X-M1; one string set with `RenderedPlan.rendered` (X-M3) |
| D39 | The health reminder shows C8 v0.2's `c8.health_reminder`, tagged "counsel review pending". | Brief item 6; catalogue §8 says T-010's C8 wording "slots in later". One text for both is proposed (§6.2) |
| D40 | "What we assumed" shows 6 badges and sentences in a two-column grid, then "Show all 15 assumptions". | Space on board 03; every code still renders in RenderedPlan order |
| D41 | Over budget: per-option chip; a banner only when every option is over. | T03-m6; D8 is per option |
| D42 | The landing-page privacy line under the C8 box is removed. | `c8.body` says the same, more completely |
| D43 | "Why this?" lines are `why_*.v1` only. Lines with no template ("Fits the budget you gave", "Its price range came from the hospital in writing") are removed; NONSTOP_FLIGHTS waits for its route slot format. | C-18 and the unsupported-claims gate (README §5.4) |

## 4. Build rules (for the agent who builds WP-17)

**Copy.** The UI shows the renderer's strings (`RenderedPlan.rendered.*`) and the catalogue's display strings. It never writes its own words for a catalogue concept. §7.1 lists every template ID drawn and its filled text.

**Option label code → chip and headline (C-18):**

| Label code | Chip | Headline (filled by code) |
|---|---|---|
| BALANCED | Balanced | {{hospital:H}}: a balance of cost, dates and distance |
| EARLIEST | Earliest dates | {{hospital:H}}: the earliest planned dates of these options |
| LOWEST_COST | Lowest estimate | {{hospital:H}}: the lowest estimated total of these options |
| ACCREDITATION | Accreditation you asked for | {{hospital:H}}: the accreditation you asked for |
| PATIENT_CHOICE | Your chosen hospital | {{hospital:H}}: the hospital you chose |
| LOGISTICS_ONLY | Travel and stay only | Travel, stay and visa. Hospital not chosen yet |
| CUSTOM | Changed by you | {{hospital:H}}: your changed plan |

The selected option uses the teal chip and a 2 px teal border. Show options in generator order; never re-rank in the browser.

**Statuses (G-1)**, exactly one per item, filled chip with icon and word (`sts_*.v1`): Estimated `#34506E`/`#EDF1F6` dashed circle · Requested `#85500B`/`#FCF1DF` clock · Quoted `#5A3B8A`/`#F1ECF8` file · Confirmed `#1D6537`/`#E5F3EA` check. Later statuses (Reserved, Done, Booked by you, Cancelled, Not available, Expired, No reply yet) belong to T-015's screens.

**Flags** (`flg_*.v1`, chips under the item text): Needs our team (person, accent-700 on accent-50) · Not chosen yet (circle, muted on neutral-100) · To be confirmed by your hospital (clock, muted on neutral-100) · Needs attention (alert triangle, danger; replaces nothing, it sits with the status) · Locked (lock, primary-700 on primary-50) · Needs re-checking and Visa refused (muted on neutral-100, T-015 for the second). "Changed in version N" is chrome.

**Confidence** (`cnf_*.v1`, outlined chips): Written quote · Provider's range · Partner rate · Typical range · Our estimate (never on a hospital price) · Awaiting quote (clock; never in totals or the roll-up). Plain-text labels instead of a chip (`prc_*.v1`): Fixed fee · Official fee · Planning buffer · Included in the hospital's package · Not in totals.

**Who you pay (`pay_to`)**: MEDJOURNEY "Paid to MedJourney" · HOSPITAL_DIRECT "Paid directly to the hospital" (always in its own neutral-100 box) · OFFICIAL_PORTAL "Paid on the official visa website" · USER_ARRANGED "You book and pay".

**Totals:** labels `tot_*.v1`, amounts from `rendered.options[].totals_text` (never added in the browser, G-11). "Estimated total with hospital" shows "Not available yet" when the hospital price is UNKNOWN or no hospital is chosen. Wave-4: "Flights you book (not in totals)" followed by `totals_text.user_arranged`. Local currency: "About [LOCAL RANGE] at today's rate" (chrome, §6.3 proposal 4).

**Visa row:** title `ttl_visa.v1`; detail = `rendered.visa_lines` in order (route line, then "Where to apply in person: [IN_PERSON_LOCATION]." when the route is IN_PERSON_MEDICAL and a location is set, then "Apply [APPLY_WINDOW] days before you travel."). Fee known: amount + plain "Official fee" + `note_visa_fee.v1`. Fee not known (C-06 C1): "Not in totals" + the VISA_FEE_UNKNOWN badge (D31).

**Items:** title `ttl_*.v1`; provider name; date text `dt_*.v1`; price + confidence + payee; then the item note (`note_*.v1`) and G-6 lines in the provider's own words: "Includes: …", "Not included: …", "Valid until …"; then warning chips and flags; then Why this? / Lock / Change.

**Milestone (C-11):** "Clearance to fly home", tag "Hospital decides", date text `dt_hospital_decides.v1`. No price, no status, no Lock or Change.

**Warning chips** (`chip_*.v1`): amber (accent-700 on accent-50) with an info icon; with a CONFLICT flag, danger colours with an alert icon. They wrap (radius 10), never truncate. One chip per meaning per item (D32, D33).

**Assumptions and missing information:** one outlined badge plus its sentence per assumption code (`asm_*.v2`), in RenderedPlan order; one `mis_*.v1` line per missing field. Clarifying questions are model text (V4–V11) and appear as buttons.

**"Why this?":** one `why_*.v1` line per selected reason code, then "How we know this" (source and check date), other choices, what can change. These three headings and their lines are chrome.

**Notice priority** (catalogue §1): Emergency · Hold country · Kill switch / Coordinator fallback · Unsupported treatment · Stretcher · Too many travellers · No verified hospital · Treatment not decided · Wave-4 · Visa route · No accessible stay · No interpreter · Hospital price · No protocol · Fares from history · Stale data. Clinical question, guarantee, tourism, out of scope, other person's data and the health reminder are chat replies.

**Chat:** model text is the clarifying questions and chat replies only, never with digits, number words or names (names reach the visitor only through placeholders). System lines ("You locked Hospital B."), the "What changed" card, refusals and notices are code-rendered.

**Contact and reply times:** any line that promises a reply uses `[REPLY_TIME]` (config; today "within 2 business days" by email, F-15). If it is not set, the slot and the space before it are dropped. The hotline sentence and any call button render only when a staffed line is configured (C-13, C-20). No WhatsApp or phone follow-up entry points.

**Streaming events (Engine Spec §1):**

| Event | UI |
|---|---|
| (click) | Show stage 1 “Checking verified hospitals…” and 3 skeleton cards immediately (≤ 2 s target met client-side) |
| `progress` | Tick every earlier stage and show this stage's label. `label_key` → label: `checking_hospitals` “Checking verified hospitals…” · `visa_timing` “Working out visa timing…” · `pricing` “Pricing flights and stays…” · `composing` “Putting your plan together…”. Done labels: “Checked verified hospitals in [CITY]” · “Worked out visa timing” · “Priced flights and stays” · “Plan put together”. Keys to be confirmed by T-002 (Q5). |
| `option` | Fill the next slot (fade up 320 ms; none under reduced motion). Announce “Option N of 3 is ready: [label], [hospital].” |
| `notice` | Replace the progress card with the notice (06) |
| `done` | Remove unused skeletons; shrink progress to “Plan ready: N options.”; hide after 5 s; move focus to the H1 |
| `error` | `retryable: true` → 02 State E; `false` → 02 State E without retry and **no reply promise**, because nothing was stored (T-005 §5; T-031 T3b-M1). 06 Notice 5 only follows a stored COORDINATOR_FALLBACK or KILL_SWITCH version |
| none for 25 s (no option) or 45 s (no done) | 02 State B |
| stream drops | Retry quietly 3 times, then 02 State D |

**Components** (DS §6), as in v1 plus two chip shapes that wrap: the warning chip and the assumption badge (existing tokens only). **Accessibility as drawn** and **Layout**: unchanged from v1 (focus ring, 44 px targets, dialogs, live regions, reduced motion, 1200 px content, 360 px phones, Bengali line heights).

## 5. State inventory

Legend: **Drawn** = board-state (e.g. `01-B`; `06-N5`; `08-P1`). **Words** = specified here (§7.5, W-ids). n/a = cannot happen, with the reason.

### 5.1 Screens × states

| Screen | Empty | Loading / staged | Error | Partial / "Awaiting quote" | Offline | Consent needed | Other |
|---|---|---|---|---|---|---|---|
| **S1 Intake** (01, 08-P1) | Placeholders W-01–W-03; drawn 01-A | Combobox W-04, W-05 | Drawn 01-A; W-06 | Drawn 01-F (not sure → LOGISTICS_ONLY), 01-D (companions, D15), 01-E (STRETCHER_NEEDED) | Drawn 01-G | Drawn 01 main (C8 not accepted, chat locked), 01-B (`c8.required`), 01-C (accepted); text changed: W-31 (`c8.updated`) | 01-H 3 plans a day. Emergency → 06-N1. Hold country → 06-N3. TOO_MANY_TRAVELLERS → §5.3 |
| **S2 Progress** (02, 08-P2) | n/a: starts from answers; 02-A | 02 main, 02-A, 02-H | 02-E (retry); not retryable → 02-E without retry, no reply promise (T3b-M1) | 02 main, 02-F | 02-D | n/a: C8 already accepted | 02-B slow, 02-C stopped, 02-G done |
| **S3 Options** (03, 08-P3) | 03-E LOGISTICS_ONLY; no options → W-30 | 03-A | 03-C over budget (per option); errors → 06-N5 | 03 main (Hospital A Awaiting quote; visa fee not known), 03-B, 03-D, 03-I PATIENT_CHOICE, 03-J Wave-4 totals, 03-K visa fee | 03-F | Save / Share / Request without account → 07-A, 07-F | 03-G expired, 03-H shared view-only; W-23 |
| **S4 Plan detail** (04, 08-P4) | LOGISTICS_ONLY hospital row (06-N6) | W-08 | 04-D warnings after a date move; W-07 | 04 main (visa fee not known; flight home date not set; recovery to be confirmed; G-6 lines) | 04-E | → 07-F / 07-A | 04-F view-only; delete and expiry: W-32–W-37 |
| **S5 "Why this?"** (04-A, 04-B, 09-P1) | W-09 (`why_only_verified_option.v1`) | n/a: comes with the plan | n/a: no server call | n/a: every line has a source (AC-D1) | Works offline | n/a | 04-C legend |
| **S6 Chat, Lock, Change** (05, 09-P2) | 05 composer; 01-C greeting | W-10; 05-B | 05-H | 05-D, 05-E | 05-H | 01 main (locked until C8); 05-G health reminder; 05-F redacted; W-38 (`c8.no_files`) | Emergency → 06-N1; clinical → 06-N2; kill switch while chatting → W-11; other chat-reply notices §5.3 |
| **S7 Notices** (06, 09-P3) | n/a | W-12 | W-20, W-21 | 06-N6 (LOGISTICS_ONLY, both triggers), 06-N7 | W-22 | 06-N3 (C1) | W-19 |
| **S8 Save / sign-up** (07) | 07-A | W-12 | 07-D | n/a | W-13 | 07-A; W-14 | 07-B, 07-C |
| **S9 Request hand-off** (07-E, 07-F, 09-P4) | n/a | W-15 | W-16 | W-18 | W-17 | 07-F; C2/C3 in T-015 | Next screen T-015 |

### 5.2 New and redrawn states in T-003b (brief item 4), with trigger codes

| State | Trigger code(s) | Drawn | Copy (template IDs) |
|---|---|---|---|
| Visa fee not known, not in totals | assumption VISA_FEE_UNKNOWN (C-06 C1: no official fee row for the nationality) | 02, 03 main and K, 04 timeline and cost table, 08-P2/P3/P4 | `ttl_visa.v1`, `prc_not_in_totals.v1`, `asm_visa_fee_unknown.v2` (badge + sentence), `pay_official_portal.v1` |
| Visa fee known | VISA_ROUTE with a fee row (e.g. BD) | 03-K b, 10 English twin | `prc_official_fee.v1`, `cst_fixed.v1` |
| Flights you book (not in totals) | WAVE4_BOOK_OWN_FLIGHTS (D20; C-06 C2); `pay_to` USER_ARRANGED | 03-J, 06-N4 | `tot_user_arranged.v1` + `totals_text.user_arranged`, `pay_user_arranged.v1`, `chip_wave4_flights_self_booked.v1`, `asm_wave4_book_own_flights.v2`, `ntc_wave4_book_own_flights.v1` |
| Your chosen hospital | label PATIENT_CHOICE (C-21) | 03-I | `lbl_patient_choice.v1`, `hdl_patient_choice.v1`, `why_patient_preference_hospital.v1` |
| Travel and stay only | label LOGISTICS_ONLY with MISSING_DATA_NO_VERIFIED_HOSPITAL | 03-E, 06-N6 a | `lbl_logistics_only.v1`, `hdl_logistics_only.v1`, `ntc_missing_no_verified_hospital.v1`, `flg_unselected.v1`, `flg_needs_coordinator.v1` |
| Treatment not decided | PROCEDURE_NOT_DECIDED (`procedure.not_sure`) | 06-N6 b; intake 01-F | `ntc_procedure_not_decided.v1`, `flg_unselected.v1` |
| Includes / Not included / Valid until | G-6: `cost.inclusions`, `cost.exclusions`, `cost.valid_until` | 04 (hospital stay, flight, cabs, stay), 08-P4 | `cst_includes.v1`, `cst_excludes.v1`, `cst_valid_until.v1`, `note_hospital_price.v1` |
| Planner paused | KILL_SWITCH (AC-D11) | 06-N5 a; chat W-11 | `ntc_kill_switch.v2` |
| Plan not finished online | COORDINATOR_FALLBACK (validation fails after 2 retries, unanswered refusal, timeout, API error) | 06-N5 b; W-30 | `ntc_coordinator_fallback.v2` |
| Clearance milestone | milestone TRAVEL_CLEARANCE (C-11) | 04 timeline | `ms_travel_clearance_title.v1`, `ms_hospital_decides_tag.v1`, `dt_hospital_decides.v1` |
| Warning after a date move: visa | D4 VISA_TIMING_AT_RISK (USER_EDIT); D14 VISA_LEAD_NOT_MET not drawn (Q16) | 04-D a | `chip_visa_timing_at_risk.v1` |
| Warning after a date move: arrival | D11 FLIGHT_LANDS_TOO_LATE + CONFLICT (D1 ARRIVAL_TOO_LATE not drawn twice) | 04-D b | `chip_flight_lands_too_late.v1`, `flg_conflict.v1` |
| Over budget, per option | D8 BUDGET_BELOW_LOW_ESTIMATE | 03-C | `chip_budget_below_low_estimate.v1` |
| Health reminder | HEALTH_DETAIL_REMINDER | 05-G, 06-N9 | `c8.health_reminder` (C8 v0.2) |

### 5.3 Codes with no drawn state: display rule

These codes have catalogue text but no board of their own. Render them with the pattern for their kind, using the catalogue text verbatim:

| Kind | Codes | Pattern |
|---|---|---|
| BLOCK notice (no plan) | TOO_MANY_TRAVELLERS | Neutral banner + "Leave your details", like 06-N8 |
| WARN plan notice | MISSING_DATA_NO_ACCESSIBLE_STAY, MISSING_DATA_NO_INTERPRETER, MISSING_DATA_VISA_ROUTE | Warning banner above the timeline; the item gets "Needs our team" |
| INFO plan notice | MISSING_DATA_NO_PROTOCOL, MISSING_DATA_FARES_FROM_HISTORY, STALE_DATA | Info banner or row above the timeline (priority order §4) |
| Chat reply | GUARANTEE_REQUEST, TOURISM_NOT_AVAILABLE, OUT_OF_SCOPE, OTHER_PERSON_DATA_REQUEST | Assistant bubble; plan unchanged (like 05 refusal, without the "Question for your hospital" label) |
| Draft warning chips | VISA_LEAD_PUSHES_DATES, VISA_ROUTE_UNKNOWN, INTERPRETER_MISSING, ACCESSIBLE_OPTION_MISSING, AIRLINE_ASSISTANCE_MEDIF (D33), ATTENDANT_LIMIT_EXCEEDED, FRRO_REGISTRATION_TASK, HUB_OVERRIDDEN_BY_USER, STALE_DATA | Warning chip on the item it names |
| After-edit warning chips | NIGHT_GAP, INTERPRETER_HOURS_SHORT, RETURN_FARE_NOT_FLEXIBLE, ARRIVAL_TOO_LATE (D32) | Warning chip on the item, like 04-D |
| Never shown | VISA_LEAD_NOT_MET (Q16), PICKUP_MISMATCH, FOLLOWUP_DATE_UNSOURCED, TOURISM_BLOCKED, ACCESSIBILITY_NOT_MET, RETURN_BEFORE_CLEARANCE, CARE_NOT_FROM_DISCHARGE_PLAN, HUB_MISMATCH | No chip |
| Later statuses and flags | Reserved, Done, Booked by you, Cancelled, Not available, Expired, No reply yet; Visa refused | T-015 screens |

## 6. Notice copy and proposals

### 6.1 Notice code → template → where

| Code | Template ID | Drawn |
|---|---|---|
| EMERGENCY | `ntc_emergency.v2` (hotline sentence hidden) | 06-N1, 09-P3 |
| CLINICAL_QUESTION | `ntc_clinical_question.v1` | 05 main, 06-N2, 09-P2 |
| HOLD_COUNTRY | `ntc_hold_country.v2` | 06-N3 |
| WAVE4_BOOK_OWN_FLIGHTS | `ntc_wave4_book_own_flights.v1` | 06-N4 |
| KILL_SWITCH | `ntc_kill_switch.v2` | 06-N5 a |
| COORDINATOR_FALLBACK | `ntc_coordinator_fallback.v2` | 06-N5 b |
| UNSUPPORTED_PROCEDURE | `ntc_unsupported_procedure.v1` | 06-N8 |
| PROCEDURE_NOT_DECIDED | `ntc_procedure_not_decided.v1` | 06-N6 b |
| STRETCHER_NEEDED | `ntc_stretcher_needed.v1` | 01-E |
| MISSING_DATA_NO_VERIFIED_HOSPITAL | `ntc_missing_no_verified_hospital.v1` | 06-N6 a |
| MISSING_DATA_HOSPITAL_PRICE | `ntc_missing_hospital_price.v1` (hospital row) | 03 main and D, 06-N7, 08-P3 |
| HEALTH_DETAIL_REMINDER | `c8.health_reminder` (C8 v0.2; see §6.2) | 05-G, 06-N9 |
| The other 11 codes | see §5.3 | — |

Panel headings above notices 3 and 5 ("We'll plan this with you", "Our team will prepare your plan") are chrome; the notice text under them is verbatim.

### 6.2 Health reminder: C8 and the catalogue differ (flag for counsel)

| Source | Text |
|---|---|
| Catalogue `ntc_health_detail_reminder.v2` | Please don't share medical details here. Our planner only needs the type of treatment. Our filters remove details they recognise, but they can miss some. |
| C8 v0.2 `c8.health_reminder` (shown on the boards) | Thank you. Please don't share symptoms or medical details here. We try to keep only the type of treatment. If you request this journey, you'll share reports safely with the hospitals you choose. |
| **Proposed single text** (catalogue `.v3` and C8 v0.3) | Please don't share symptoms or medical details here. Our planner only needs the type of treatment. Before your message goes to our AI, our filters try to remove other details, but they can miss some. If you request this journey, you'll share reports safely with the hospitals you choose. |

Why one text: one moment, one code, so the renderer and C8 should not differ. The proposal keeps C8's "symptoms" and the reports sentence, the catalogue's honest "can miss some", and adds what F-13 says: chat text goes to the AI after the filters. It makes no new promise: "try to remove" and "share reports safely with the hospitals you choose" are already in C8. Grade 5.8. **[COUNSEL]**: confirm before G1 (CQ-19, CQ-31, B6). The catalogue owner decides the catalogue text (C-10).

### 6.3 Proposals to the catalogue owner (C-10; not made here)

1. Adopt the §6.2 text as `ntc_health_detail_reminder.v3`, once counsel agrees.
2. Q16 safety net: give VISA_LEAD_NOT_MET the D4 text ("The visa may not be ready before you arrive") as `chip_visa_lead_not_met.v2`, shown "after an edit" only when D4's chip is not already on the item. Today D14 never fires without D4 (T02-m1), but this keeps the visitor warned if that changes.
3. Visa fee not known: a renderer rule that `confidence_text` for a visa item with UNKNOWN cost is the VISA_FEE_UNKNOWN badge, or a new plain label (e.g. `prc_fee_not_known.v1` "Fee not known yet"), instead of "Awaiting quote" (D31).
4. Move recurring record-based chrome into the catalogue so the renderer and UI share it: "[ACCREDITATION]-accredited · checked [DATE]", "Arrive [DATE] · surgery date set by the hospital", "About [LOCAL RANGE] at today's rate", "Who you pay", "Price certainty", "The least certain price in this option.", "Travel, stay, care and our fee", "Our margin is shown on every line of your quote.", the AI draft label "AI draft — not confirmed", "Estimates, not quotes. Nothing is booked or charged.", and the reply-time contact line "Our team replies by email [REPLY_TIME].".
5. `c8.chat_hint` ends with "Learn more", which is a link: split it into the hint and `c8.learn_more` (C8 owner).
6. A flight-route slot format for `why_nonstop_flights.v1` (e.g. "Nairobi to Mumbai, nonstop"), so the line can be drawn.

## 7. Copy deck

Generated from the published board files: every text node, `aria-label` and placeholder outside the design annotations. Each string was matched to catalogue v1.3 or C8 v0.2 by the checker in §12; slots are shown filled as the mocks fill them.

### 7.1 Catalogue strings, keyed by template ID (101 IDs)

| Template ID | Text on the boards | Boards |
|---|---|---|
| `ntc_clinical_question.v1` | That's a question for your surgeon. When you request this journey, we'll send it to the hospital and pass you their written answer word for word. | 05, 06, 09 |
| `ntc_coordinator_fallback.v2` | We couldn't finish your plan online this time. Our team will prepare it within 2 business days. Nothing has been booked or charged. | 06 |
| `ntc_emergency.v2` | This sounds urgent. Please contact your local emergency services or go to the nearest hospital now. If you're already in India, call [EMERGENCY NUMBER]. | 06, 09 |
| `ntc_hold_country.v2` | We can't plan this journey online right now. Please leave your details. Our team will contact you within 2 business days. | 06 |
| `ntc_kill_switch.v2` | Our online planner is paused right now. Our team will prepare your plan within 2 business days. | 06 |
| `ntc_missing_hospital_price.v1` | Awaiting quote. This hospital hasn't given us a price range yet, so it isn't in the total. We'll ask for a written estimate when you request this journey. | 03, 06, 08 |
| `ntc_missing_no_verified_hospital.v1` | We don't have a verified hospital for this treatment in this city yet. We've planned the travel, stay and visa. Our team will help you find a hospital. | 06 |
| `ntc_procedure_not_decided.v1` | You haven't chosen a treatment yet, so we've planned the travel, stay and visa. When you request this journey, our team will ask verified hospitals for an opinion and a written estimate. | 06 |
| `ntc_stretcher_needed.v1` | Travel lying down needs special transport. Our team will contact you to plan it with you. | 01 |
| `ntc_unsupported_procedure.v1` | Our online planner doesn't cover this treatment yet. Our team can help you plan it. | 06 |
| `ntc_wave4_book_own_flights.v1` | We'll plan everything in India. For now, please book your own flights. We'll show you which dates fit your plan. | 06 |
| `chip_attendant_limit_exceeded.v1` | Up to 2 companions can travel on a medical attendant visa. Others need a different visa type | 01 |
| `chip_budget_below_low_estimate.v1` | Even this option's lowest estimate is above your budget. We haven't changed any prices | 03 |
| `chip_flight_lands_too_late.v1` | Your flight lands too close to your first appointment | 04 |
| `chip_return_unscheduled.v1` | Return flight: date not set until your hospital says you can travel | 04, 05 |
| `chip_visa_timing_at_risk.v1` | The visa may not be ready before you arrive | 04 |
| `chip_wave4_flights_self_booked.v1` | Flights you book yourself (not in totals) | 06 |
| `asm_hospital_price_indicative.v2` | Hospital prices are ranges each hospital gave us in writing. They are not quotes. Your hospital's written estimate replaces them. | 03 |
| `asm_hospital_price_indicative.v2` (badge) | Hospital's range, not a quote | 03 |
| `asm_hospital_price_unknown.v2` | A hospital has not given us a price range yet, so its price is not in the total. We will ask it for a written estimate. | 03 |
| `asm_hospital_price_unknown.v2` (badge) | Awaiting quote | 03, 04, 06, 08 |
| `asm_hub_from_country.v2` | We planned your treatment in Mumbai, the city we use for travellers from your country. | 03 |
| `asm_hub_from_country.v2` (badge) | City chosen for your country | 03 |
| `asm_protocol_durations.v2` | Stay times come from each hospital's own written ranges. This covers time in hospital and time in the city after discharge. | 03 |
| `asm_protocol_durations.v2` (badge) | Hospital's written times | 03 |
| `asm_return_unscheduled.v2` | Your flight home has no date yet. We book it only after your hospital says you can travel. | 03 |
| `asm_return_unscheduled.v2` (badge) | Return date not set | 03 |
| `asm_visa_fee_unknown.v2` | We don't know the visa fee yet, so it is not in the totals. Our team will check it. | 03 |
| `asm_visa_fee_unknown.v2` (badge) | Visa fee not known yet, not in totals | 02, 03, 04, 08 |
| `asm_wave4_book_own_flights.v2` | For now you book your own flights. They are not in the totals. We show which dates fit your plan. | 03, 06 |
| `mis_budget.v1` | With a budget, we can show which options fit it. | 03 |
| `mis_stay_preferences.v1` | Tell us what you need in a stay, such as a kitchen. | 03 |
| `lbl_balanced.v1` | Balanced | 02, 03, 08, 10 |
| `lbl_earliest.v1` | Earliest dates | 03, 08 |
| `lbl_logistics_only.v1` | Travel and stay only | 03, 06 |
| `lbl_lowest_cost.v1` | Lowest estimate | 03, 08 |
| `lbl_patient_choice.v1` | Your chosen hospital | 03 |
| `hdl_balanced.v1` | Hospital A: a balance of cost, dates and distance | 10 |
| `hdl_balanced.v1` | Hospital B: a balance of cost, dates and distance | 02, 03, 08 |
| `hdl_earliest.v1` | Hospital A: the earliest planned dates of these options | 03, 08 |
| `hdl_logistics_only.v1` | Travel, stay and visa. Hospital not chosen yet | 03, 06 |
| `hdl_lowest_cost.v1` | Hospital C: the lowest estimated total of these options | 03 |
| `hdl_patient_choice.v1` | Hospital D: the hospital you chose | 03 |
| `why_accessible_stay.v1` | Stay A has step-free access and an accessible room. | 04, 09 |
| `why_accredited_verified.v1` | Hospital B is JCI-accredited (checked 12 Feb 2027). | 04 |
| `why_language_match_hospital.v1` | Staff at Hospital B speak your language. | 04 |
| `why_lowest_range_provider.v1` | Stay A has the lowest rate of the verified choices. | 04, 09 |
| `why_near_hospital.v1` | Stay A is [DISTANCE] from the hospital. | 04, 09 |
| `why_patient_preference_hospital.v1` | You asked for Hospital D. | 03 |
| `vis_apply_window.v1` | Apply 4–120 days before you travel. | 04, 08 |
| `vis_route_e_medical.v1` | Apply online. The patient needs an e-Medical visa. Each companion needs an e-Medical Attendant visa. | 04, 08 |
| `sts_estimated.v1` | Estimated | 02, 03, 04, 05, 06, 08, 10 |
| `cnf_partner_rate_card.v1` | Partner rate | 02, 03, 04, 05, 08, 10 |
| `cnf_platform_estimate.v1` | Our estimate | 04 |
| `cnf_provider_indicative.v1` | Provider's range | 02, 03, 04, 05, 08, 10 |
| `cnf_provider_quoted.v1` | Written quote | 04 |
| `cnf_range_from_history.v1` | Typical range | 03, 04, 05, 06 |
| `prc_fixed_fee.v1` | Fixed fee | 04, 07, 09 |
| `prc_in_hospital_package.v1` | Included in the hospital's package | 04 |
| `prc_not_in_totals.v1` | Not in totals | 02, 03, 04, 06, 08 |
| `prc_official_fee.v1` | Official fee | 03, 10 |
| `prc_planning_buffer.v1` | Planning buffer | 04 |
| `flg_conflict.v1` | Needs attention | 04 |
| `flg_locked.v1` | Locked | 05, 08 |
| `flg_needs_coordinator.v1` | Needs our team | 03, 06 |
| `flg_to_be_confirmed_by_hospital.v1` | To be confirmed by your hospital | 04 |
| `flg_unselected.v1` | Not chosen yet | 03, 06 |
| `pay_hospital_direct.v1` | Paid directly to the hospital | 02, 03, 04, 05, 06, 07, 08, 09, 10 |
| `pay_medjourney.v1` | Paid to MedJourney | 02, 03, 04, 05, 07, 08, 09, 10 |
| `pay_official_portal.v1` | Paid on the official visa website | 02, 03, 04, 08, 10 |
| `pay_user_arranged.v1` | You book and pay | 03, 06 |
| `tot_not_available.v1` | Not available yet | 03, 06, 08 |
| `tot_user_arranged.v1` | Flights you book (not in totals) | 03, 06 |
| `tot_with_hospital.v1` | Estimated total with hospital | 02, 03, 04, 06, 08, 10 |
| `tot_without_hospital.v1` | Estimated total without hospital | 02, 03, 04, 05, 06, 08, 09, 10 |
| `ttl_care_physio.v1` | Physiotherapy at home | 04 |
| `ttl_contingency.v1` | Contingency | 04 |
| `ttl_flight_out.v1` | Flight to Mumbai | 04, 05, 06, 08 |
| `ttl_flight_return.v1` | Flight home | 04, 05 |
| `ttl_hospital_consult.v1` | First hospital appointment and tests before surgery | 04 |
| `ttl_hospital_treatment.v1` | Surgery and hospital stay | 04, 05, 08 |
| `ttl_package_fee.v1` | Journey Complete service fee | 04, 07, 09 |
| `ttl_stay_pre.v1` | Stay before admission | 04, 05, 08, 09 |
| `ttl_stay_recovery.v1` | Stay after discharge | 04 |
| `ttl_transfer.v1` | Airport pickup, drop and hospital cabs | 04 |
| `ttl_visa.v1` | Medical visas | 02, 03, 04, 08, 10 |
| `note_flight_home.v1` | Flexible fare. We arrange airline help and the medical form with your hospital's advice. | 04, 05 |
| `note_hospital_price.v1` | The hospital's own range, paid directly to it. Not a quote: your hospital's written estimate replaces it. | 02, 03, 04, 08, 10 |
| `note_stay_nights.v1` | 16–22 nights, 1 room for 2 | 04 |
| `note_stay_nights.v1` | 1–2 nights, 1 room for 2 | 04, 05, 08 |
| `rc_airline_assistance_medif.v1` | Airline help and medical form | 04 |
| `rc_care_plan_from_hospital.v1` | Care plan from your hospital | 04 |
| `rc_hospital_plan_and_dates.v1` | Your hospital's treatment plan and dates | 04 |
| `rc_hospital_written_estimate.v1` | Your hospital's written estimate | 04 |
| `rc_ticketing_after_payment.v1` | Tickets issued after you pay | 04 |
| `rc_travel_clearance.v1` | Your hospital's clearance to fly home | 04 |
| `rc_visa_decisions.v1` | Visa decisions | 04 |
| `ms_hospital_decides_tag.v1` | Hospital decides | 04 |
| `ms_travel_clearance_title.v1` | Clearance to fly home | 04 |
| `dt_hospital_decides.v1` | Set by your hospital. Planning range: 2–6 Sep 2027 | 04 |
| `dt_planned_range.v1` | 10 Aug 2027 to 11–12 Aug 2027 (planned) | 04 |
| `dt_planned_range.v1` | 11–12 Aug 2027 to 15–17 Aug 2027 (planned) | 04, 05, 08 |
| `dt_planned_range.v1` | 15–17 Aug 2027 to 2–6 Sep 2027 (planned) | 04, 05 |
| `dt_planned_range.v1` | 16–18 Aug 2027 to 2–6 Sep 2027 (planned) | 04 |
| `dt_planned_range.v1` | 26 Jul 2027 to 8 Aug 2027 (planned) | 04, 08 |
| `dt_planned_range.v1` | 9 Aug 2027 to 10–11 Aug 2027 (planned) | 04, 05, 08 |
| `dt_planned_range.v1` | 9 Aug 2027 to 2–6 Sep 2027 (planned) | 04 |
| `dt_planned_single.v1` | 10 Aug 2027 (planned) | 04 |
| `dt_planned_single.v1` | 6 Aug 2027 (planned) | 04 |
| `dt_planned_single.v1` | 9 Aug 2027 (planned) | 04, 05, 06, 08 |
| `dt_unscheduled.v1` | Date not set. Planning range: 2–6 Sep 2027 | 04, 05 |
| `cst_excludes.v1` | Not included: Extra inpatient nights; Premium implant upgrade | 04, 08 |
| `cst_fixed.v1` | [US$ AMOUNT] | 03, 10 |
| `cst_includes.v1` | Includes: Surgeon, anaesthesia and theatre fees; Standard implant; Inpatient room, twin sharing, with an attendant bed | 04, 08 |
| `cst_range.v1` | [US$ RANGE] | 02, 03, 04, 05, 06, 07, 08, 09, 10 |
| `cst_valid_until.v1` | Valid until 1 Jul 2027 | 04, 08 |
| `cst_valid_until.v1` | Valid until 30 Sep 2027 | 04, 08 |
| `cst_valid_until.v1` | Valid until 31 Dec 2027 | 04, 08 |
| `dsc_ai_draft.v1` | This is a draft plan. MedJourney doesn't provide medical advice. Your hospital's doctors decide whether treatment is appropriate, when you can travel and when you can fly home. | 04, 08 |

### 7.2 C8 v0.2 strings (counsel review pending)

| C8 ID | Text on the boards | Boards |
|---|---|---|
| `c8.title` | Before you start | 01, 08 |
| `c8.body` | Our AI planner drafts your journey from your answers (departure country, nationality, treatment, travellers, dates, budget). The AI runs outside India and gets them under a code, not your name. Please don't type names, contact details, passport numbers, documents or symptoms. Filters screen chat but can miss some. The planner gives no medical advice. Plans are drafts, not bookings. Without an account, we delete yours after 30 days. | 01, 08 |
| `c8.accept` | I understand | 01, 08 |
| `c8.learn_more` | Learn more | 01, 08 |
| `c8.alt_path` | Talk to a person | 01, 02, 03, 04, 05, 06, 08, 09, 10 |
| `c8.dialog_label` | Planner notice | 01, 08 |
| `c8.required` | Please read the planner notice and choose "I understand" to start. | 01 |
| `c8.chat_placeholder` | Ask about visas, flights or stays | 01, 05, 09 |
| `c8.chat_hint` | Learn more | 01, 05, 09 |
| `c8.chat_hint` | Please don't type names, contact details, passport numbers, documents or symptoms. Our filters can miss things. | 01, 05, 09 |
| `c8.health_reminder` | Thank you. Please don't share symptoms or medical details here. We try to keep only the type of treatment. If you request this journey, you'll share reports safely with the hospitals you choose. | 05, 06 |
| `c8.redacted` | We removed contact details or ID numbers before the planner read this. | 05 |
| `c8.not_advice` | The planner can't answer medical questions. Your hospital's doctors make every medical decision. | 01, 08 |

Not drawn, specified in words (§7.5): `c8.updated`, `c8.no_files`, `c8.expiry`, `c8.delete`, `c8.delete_confirm`, `c8.delete_yes`, `c8.delete_no`, `c8.deleted`.

### 7.3 Model text and sample user messages

| Kind | String | Board | Rule |
|---|---|---|---|
| Clarifying questions (model text, shown as buttons) | Do you have a budget? · Do you need step-free rooms? · Is a kitchen important? | 03 | V4–V11; no digits, no names |
| Chat reply (model text) | Done. I found a stay with a kitchen near your hospital. Your locked items stayed the same. See what changed below. | 05, 09 | No digits, number words or names (T03-m2) |
| Chat reply (model text) | Your hospital is locked, so I kept it. I looked for lower stay and cab costs instead. Unlock the hospital to see other hospitals. | 05 | Same |
| Code-rendered greeting | Thanks. Tell me what matters to you, like a stay near the hospital or a budget. I can't answer medical questions. Your hospital will. | 01 | Fixed text (chrome) |
| Sample user messages | Keep Hospital B and show me a stay with a kitchen. · Can I fly home 5 days after surgery? · My number is [contact]. Please send me the plan. · My father has chest pain and can’t breathe. | 05, 06, 09 | Illustrative input only |

### 7.4 UI chrome

Words written for the screens that are not catalogue or C8 text. Proposal 4 in §6.3 would move the recurring ones into the catalogue.

| String | Boards |
|---|---|
| (optional) | 01 |
| [Wordmark: after trademark check] | 01, 02, 03, 04, 05, 08, 09, 10 |
| A date window | 01, 08 |
| A day-by-day plan | 01 |
| Accepted. You can plan and chat now. | 01 |
| Add a budget, a city, a hospital, stay needs or a package (optional) | 01 |
| Add wishes like a kitchen, step-free rooms or a budget. You can also ask about visas, flights and stays. | 01 |
| All questions are needed unless marked optional. | 01 |
| Choose a country | 01 |
| Choose the country you're travelling from. | 01 |
| Companions | 01, 08 |
| Costs that show how sure each price is | 01 |
| Exact dates | 01, 08 |
| Flexible | 01, 08 |
| Free. No sign-up needed. Our team replies by email within 2 business days. | 01, 08 |
| From | 01, 08 |
| Help getting around | 01 |
| Kitchen | 01 |
| Language: English. Change to Bengali | 01, 02, 03, 04, 05, 08, 09, 10 |
| Leave your details | 01, 06 |
| Message the planner | 01, 09 |
| Nationality | 01, 08 |
| Nearest airport | 01 |
| Not sure yet | 01 |
| Not sure? Choose “Not sure yet”. | 01, 08 |
| Nothing is booked or charged | 01 |
| One fewer companion | 01, 08 |
| One more companion | 01, 08 |
| Patient | 01 |
| Patient's age | 01, 08 |
| Plan my journey | 01, 08 |
| Plan your journey | 01, 08 |
| Send message | 01, 05, 09 |
| Set a budget | 01 |
| Sign in | 01, 02, 03, 04, 05, 07 |
| Sign up | 01 |
| Sign up to make more, or talk to a person. | 01 |
| Stay near the hospital | 01 |
| Step-free rooms | 01 |
| Stretcher | 01 |
| Tell us more | 01 |
| Thanks. Tell me what matters to you, like a stay near the hospital or a budget. I can't answer medical questions. Your hospital will. | 01 |
| The chat opens after you accept the planner notice. | 01 |
| This sets your visa route. We copied it from above. | 01, 08 |
| To | 01, 08 |
| Travelling from | 01, 08 |
| Treatment | 01, 08 |
| Up to 3 options, with hospitals we have checked | 01 |
| Used for flights and visa timing. | 01, 08 |
| Usually up to 2 companions can come with you. | 01, 08 |
| Walking aid | 01 |
| We'll plan the travel, stay and visa. Hospitals give their opinion when you request this journey. | 01 |
| What you'll get | 01 |
| Wheelchair | 01 |
| When do you want to travel? | 01, 08 |
| You're offline. | 01, 03, 04, 05 |
| You've made 3 plans today on this device. | 01 |
| Your answers are kept on this device. Connect to plan your journey. | 01 |
| About [KES RANGE] at today's rate | 02, 03, 08 |
| AI draft — not confirmed | 02, 03, 05, 08, 10 |
| Ask our team | 02, 03 |
| Checked verified hospitals in Mumbai | 02, 08 |
| Checking verified hospitals… | 02 |
| Connection lost. | 02 |
| Edit answers | 02, 03, 04, 05 |
| Email me my plan | 02 |
| Estimates, not quotes. Nothing is booked or charged. | 02, 03, 10 |
| Focus moves to the heading “Three options for you”. | 02 |
| Keep waiting | 02 |
| Options appear here as soon as each one is ready. | 02 |
| Patient + 1 companion | 02, 03, 04, 05, 10 |
| Plan ready: 3 options. | 02 |
| Price certainty | 02, 03, 08, 10 |
| Pricing flights and stays… | 02, 08 |
| Putting your plan together… | 02, 08 |
| Start again | 02 |
| Stop planning | 02, 08 |
| The least certain price in this option. | 02, 03, 08, 10 |
| This is taking longer than usual. | 02 |
| This usually takes under a minute. You can stop at any time. | 02, 08 |
| Travel, stay, care and our fee | 02, 03, 08, 10 |
| Try again | 02, 05 |
| Try again, or ask our team to prepare it. | 02 |
| View plan | 02, 03, 08 |
| We couldn't finish your plan. | 02 |
| We found 2 options for your answers. | 02 |
| We have fewer verified hospitals for these answers. Our team can look for more. | 02 |
| We'll keep trying. Your answers are safe. | 02 |
| Who you pay | 02, 03, 08, 10 |
| Worked out visa timing | 02, 08 |
| Working on your plan | 02, 08 |
| Working out visa timing… | 02 |
| You can wait, or we'll send your plan by email. | 02 |
| You stopped planning. | 02 |
| Your answers | 02, 03, 04, 05 |
| Your answers are saved. | 02 |
| Your options | 02 |
| “Checking verified hospitals.” | 02 |
| “Option 1 of 3 is ready: Balanced, Hospital B.” | 02 |
| “Plan ready: 3 options.” | 02 |
| Accreditation | 03 |
| Answer a question to update all 3 options: | 03 |
| Balanced · Hospital B | 03, 04, 05 |
| Compare side by side | 03 |
| Compare them side by side. Each one is a full plan you can change. | 03 |
| Earliest dates · Hospital A | 03, 04, 05 |
| Every option is above your budget of [US$ BUDGET]. | 03 |
| Flights from Nairobi | 03 |
| Hospital price | 03 |
| Lowest estimate · Hospital C | 03, 04, 05 |
| Our team can look for more. | 03 |
| Plans without an account are kept for 30 days. | 03 |
| Show all 15 assumptions | 03 |
| Sign in to make your own copy. | 03, 04 |
| Start a new plan | 03 |
| Stay to hospital | 03 |
| Tell us in the chat if any of this is wrong. | 03 |
| This is your plan as saved at 14:32. Prices may have changed. | 03 |
| This plan has expired. | 03 |
| Three options for you | 03, 08, 10 |
| Viewing this plan | 03, 08, 10 |
| We found 1 option for your answers. | 03 |
| What we assumed | 03 |
| What would help | 03 |
| You can change your answers or talk to a person. | 03 |
| You're viewing a plan someone shared with you. | 03, 04 |
| A range the provider gave us in writing. Not held for you. | 04 |
| About [KES RANGE] | 04, 08 |
| AI draft — not confirmed. | 04, 08 |
| Based on recent prices for this route or service. | 04 |
| Change | 04, 05, 08 |
| Close | 04, 07, 09 |
| Day by day | 04, 05 |
| Estimate | 04 |
| Estimates as of 23 Dec 2026. Exchange rate: [FX RATE] on [DATE]. | 04 |
| Estimates, not a quote. We confirm every price before you pay. Pay hospital charges only to the hospital's own account. | 04 |
| Every item shows its status, how sure its price is, and who you pay. | 04 |
| From most sure to least sure. | 04 |
| From our partner's rate card. | 04 |
| How sure | 04 |
| How sure is each price? | 04 |
| How we know this | 04, 09 |
| How we list hospitals | 04 |
| Item | 04 |
| Lock | 04, 05, 08 |
| Medical decisions | 04 |
| No price yet. Not in any total. | 04 |
| Nothing is booked or charged when you request. | 04 |
| Options | 04, 05, 08 |
| Other choices | 04, 09 |
| Our margin is shown on every line of your quote. | 04 |
| Our planning estimate. Never used for hospital prices. | 04 |
| Personal spending and anything not listed here are not in this plan. | 04 |
| Rate from our partner's rate card, checked 20 Jan 2027. | 04, 09 |
| Request this journey | 04, 07, 08, 09, 10 |
| Save plan | 04 |
| Share or download | 04 |
| Show in KES | 04 |
| Still to be confirmed | 04 |
| The provider sent a written price for you. | 04 |
| This is not medical advice. Hospital B's doctors decide if this treatment is right for you. | 04 |
| Undo the change, or choose another date. | 04 |
| Undo this change | 04, 05, 09 |
| We check every hospital at the source, and again every 6 months. | 04 |
| We confirm the price when we book, after you accept a full quote. | 04, 09 |
| We don't rank hospitals by who pays us. No hospital pays us to be listed. | 04 |
| What can change | 04, 09 |
| What does “how sure” mean? | 04 |
| What it costs | 04, 08 |
| Why Hospital B? | 04 |
| Why this stay? | 04, 09 |
| Why this? | 04, 05, 08 |
| Why we chose it | 04, 09 |
| You can read your plan. Changes, chat and requests need a connection. | 04 |
| You changed this date. | 04 |
| Your plan with Hospital B | 04, 08 |
| Add a traveller | 05, 09 |
| Ask about your plan or ask for a change | 05, 09 |
| Change your plan | 05, 09 |
| Changed in version 2 | 05 |
| Chat with the planner | 05, 09 |
| Connect to send your message. | 05 |
| Finding another stay… | 05 |
| Hospital B. It stays in your plan when you ask for changes. | 05 |
| Locked items stay the same when you ask for changes. | 05 |
| Make it cheaper | 05, 09 |
| Move it to May | 05, 09 |
| New | 05 |
| No change: Hospital B, flights, dates. | 05, 09 |
| Not locked | 05 |
| Question for your hospital | 05, 06, 09 |
| Saved as version 2. You can undo it. | 05, 09 |
| Saved as version 3. You can undo it. | 05 |
| Show a stay with a kitchen | 05, 09 |
| Stop | 05 |
| Unlock to change | 05 |
| We couldn't find another checked stay that fits. | 05 |
| We couldn't make that change. | 05 |
| What changed | 05, 09 |
| You locked Hospital B. | 05, 09 |
| Your plan has not changed. | 05, 06, 09 |
| Your plan hasn't changed. Try again or talk to a person. | 05 |
| Your stay hasn't changed. | 05 |
| Ask our team to find a hospital | 06 |
| Back to my plan | 06, 09 |
| Call [EMERGENCY NUMBER] | 06, 09 |
| Email | 06, 07 |
| First name | 06, 07 |
| I agree to the | 06, 07 |
| Language | 06 |
| Our team will prepare your plan | 06 |
| privacy notice | 06, 07 |
| Send my details | 06 |
| We have paused your plan. Your answers are saved. | 06, 09 |
| We reply by email. We use it only for your journey. | 06 |
| We'll plan this with you | 06 |
| and the | 07 |
| At cost plus our margin, shown on every line of your quote | 07, 09 |
| Check your email | 07 |
| Continue | 07, 09 |
| Continue to sign up | 07 |
| Email me a sign-in link | 07 |
| Enter an email address like name@example.com. | 07 |
| I already have an account. Sign in | 07 |
| If you go ahead | 07, 09 |
| Me. I'm the patient. | 07 |
| My plans | 07 |
| Not now | 07, 09 |
| Nothing is booked and nothing is charged now. | 07, 09 |
| Plan saved to your account. | 07 |
| Save your plan | 07 |
| Send a new link | 07 |
| Send a new one to sign in. | 07 |
| Sign in to add this plan to it. | 07 |
| Someone else. I'm arranging it for them. | 07 |
| Talk to a person first | 07, 09 |
| terms | 07 |
| That link has expired. | 07 |
| This email already has an account. | 07 |
| Travel, stay and care | 07, 09 |
| We send your request. Hospitals reply with written estimates. | 07, 09 |
| We sent a sign-in link to name@example.com. The link works for [N] minutes. | 07 |
| We'll fill in your country and language from your plan. | 07 |
| What happens next | 07, 09 |
| Who is this plan for? | 07 |
| Wrong email? Change it | 07 |
| You choose up to 3 hospitals and agree to share your request with them. | 07, 09 |
| You decide. We book only after you accept the quote and pay. | 07, 09 |
| You get one quote for everything. Every line shows the price, who you pay and our margin. | 07, 09 |
| You pay the hospital yourself. Never to MedJourney. | 07, 09 |
| You'll sign up first. Your plan comes with you. | 07 |
| Your plan (version 2) goes with your request. Our team checks it and replies by email within 2 business days. | 07, 09 |
| Your plan stays with you when you sign up. Plans without an account are deleted after 30 days. | 07 |
| More preferences (optional) | 08 |
| Never to MedJourney | 08 |
| Nothing is booked or charged. | 08, 10 |
| Patient + 1 | 08 |
| Save | 08, 10 |
| See every line | 08 |
| Show all 10 items | 08 |
| Close chat | 09 |
| Planning is paused | 09 |
| About [BDT RANGE] at today's rate | 10 |

**Illustrative data values** (record values and placeholders, not copy): . · 0–17 · 1 · 1 Aug 2027 · 1 patient · 1 stop · 18–39 · 2 · 2 answers need attention. · 2 items locked · 2 other checked stays fit your needs. Ask in the chat, or press Change. · 23 Aug 2027 · 3 · 3 options. Estimates, not quotes. Nothing is booked or charged. · 4 · 40–59 · 60–74 · 75+ · 9 Aug 2027 · [DISTANCE] · [US$ FEE] · Arrive · Arrive 1 Aug 2027 · surgery date set by the hospital · Arrive 1 Mar 2027 · surgery date set by the hospital · Arrive 16 Aug 2027 · surgery date set by the hospital · Arrive 23 Aug 2027 · surgery date set by the hospital · Arrive 9 Aug 2027 · hospital dates not set · Arrive 9 Aug 2027 · surgery date set by the hospital · Aug 2027 · Aug–Sep 2027 · Cab partner A · Care partner A · Dhaka → Kolkata · English · Flight partner A · Hospital B · JCI, checked 12 Feb 2027 · JCI-accredited · checked 12 Feb 2027 · Journey Complete · Kenya · Kenyan · Knee replacement · March 2027 · NABH, checked 20 Jan 2027 · NABH, checked 3 Feb 2027 · NABH-accredited · checked 20 Jan 2027 · NABH-accredited · checked 3 Feb 2027 · NABH-accredited · checked 8 Jan 2027 · Nairobi (NBO) · Nairobi → Mumbai · name@example.com · Nonstop · Option 2 is on its way · Option 3 is on its way · Sep 2027 · Stay A · Stay B · Stay C · Stay cost · Version 2 · Version 2 · changed just now · →.

### 7.5 Strings for states specified in words (not drawn)

| ID | Where | Type | String |
|---|---|---|---|
| W-01 | Intake · Empty | Placeholder | Choose a country |
| W-02 | Intake · Empty | Placeholder | Choose your nationality |
| W-03 | Intake · Empty | Placeholder | Choose a treatment |
| W-04 | Intake · Loading (combobox) | Text | Searching… |
| W-05 | Intake · Empty result | Text | No match. Try another spelling, or choose “Not sure yet”. |
| W-06 | Intake · Error (list) | Text | We couldn't load the list. Try again. |
| W-07 | Plan detail · Error (load) | Banner | We couldn't load this plan. Try again or talk to a person. |
| W-08 | Plan detail · Loading (tab) | Screen-reader label | Loading this option |
| W-09 | Why this? · one candidate | Line | `why_only_verified_option.v1`: "[PROVIDER] is the only verified choice for this." |
| W-10 | Chat · Loading | Text | Working on it… |
| W-11 | Chat · Kill switch on | Banner | `ntc_kill_switch.v2`: Our online planner is paused right now. Our team will prepare your plan within 2 business days. |
| W-12 | Save, hold form · Loading | Button | Sending… |
| W-13 | Save · Offline | Banner | You're offline. Connect to save your plan. |
| W-14 | Save · Consent needed | Error | Please agree to the terms and privacy notice to continue. |
| W-15 | Request · Loading | Button | Opening… |
| W-16 | Request · Error | Banner | We couldn't start your request. Try again or talk to a person. |
| W-17 | Request · Offline | Banner | You're offline. Connect to request this journey. |
| W-18 | Request · Hospital price unknown | Money row | `cst_awaiting_quote.v1` "Awaiting quote" + `prc_not_in_totals.v1` "Not in totals" |
| W-19 | Hold form · Sent | Banner | Thanks. We'll reply by email within 2 business days. |
| W-20 | Hold form · Error | Error | Enter your first name. |
| W-21 | Hold form · Error | Error | Enter an email address like name@example.com. |
| W-22 | Hold form · Offline | Banner | You're offline. Connect to send your details. |
| W-23 | Any signed-in screen · Session expired | Banner | You've been signed out. Your plan is saved. Sign in again to keep working on it. |
| W-24 | Share · Dialog title | Heading | Share this plan |
| W-25 | Share · Dialog body | Text | Anyone with the link can view this plan. They can't change it or see your account. |
| W-26 | Share · Buttons | Button | Copy link |
| W-27 | Share · Buttons | Button | Download PDF |
| W-28 | Share · Done | Toast | Link copied. |
| W-29 | Share · Buttons | Button | Stop sharing |
| W-30 | Options and plan · No options at all | Banner | `ntc_coordinator_fallback.v2`: We couldn't finish your plan online this time. Our team will prepare it within 2 business days. Nothing has been booked or charged. |
| W-31 | Intake · Notice text changed | Banner | `c8.updated`: We've updated the planner notice. Please read it again to keep planning. |
| W-32 | Plan · Anonymous plan | Banner | `c8.expiry`: Not signed up? We'll delete this plan on [DATE]. Sign up to keep it. |
| W-33 | Plan menu | Menu item | `c8.delete`: Delete this plan |
| W-34 | Delete · Confirm | Dialog | `c8.delete_confirm`: Delete this plan now? You can't undo this. |
| W-35 | Delete · Confirm | Button | `c8.delete_yes`: Delete |
| W-36 | Delete · Cancel | Button | `c8.delete_no`: Keep my plan |
| W-37 | Delete · Done | Toast | `c8.deleted`: Your plan has been deleted. |
| W-38 | Chat · File pasted or dropped | Assistant message | `c8.no_files`: The planner can't take files or reports. If you request this journey, we'll ask for them in a safe way. |

### 7.6 Bengali sample (board 10, UNREVIEWED)

Layout sample only, drafted for length. A native Bengali reviewer with healthcare experience writes the real copy (FA-8); the catalogue's BN cells are still placeholders. Never machine translation.

| Bengali on the board | English source | Status |
|---|---|---|
| English · বাংলা |  | unchanged |
| ভাষা: বাংলা। ইংরেজিতে বদলান | Language: Bengali. Change to English | unchanged |
| একজন মানুষের সাথে কথা বলুন | Talk to a person | unchanged |
| ঢাকা → কলকাতা | Dhaka → Kolkata | unchanged |
| হাঁটু প্রতিস্থাপন | Knee replacement | unchanged |
| রোগী + ১ জন সঙ্গী | Patient + 1 companion | changed in T-003b |
| মার্চ ২০২৭ | March 2027 | unchanged |
| এআই খসড়া — নিশ্চিত নয় | AI draft — not confirmed | unchanged |
| আনুমানিক দাম, কোটেশন নয়। কিছুই বুক বা চার্জ করা হয়নি। | Estimates, not quotes. Nothing is booked or charged. | unchanged |
| আপনার জন্য তিনটি বিকল্প | Three options for you | unchanged |
| ভারসাম্যপূর্ণ | Balanced | unchanged |
| আনুমানিক | Estimated | unchanged |
| হাসপাতাল A: খরচ, তারিখ ও দূরত্বের ভারসাম্য | Hospital A: a balance of cost, dates and distance (hdl_balanced.v1) | changed in T-003b |
| NABH স্বীকৃত · যাচাই ৮ জানুয়ারি ২০২৭ | NABH-accredited · checked 8 Jan 2027 | unchanged |
| পৌঁছানো ১ মার্চ ২০২৭ · অস্ত্রোপচারের তারিখ ঠিক করবে হাসপাতাল | Arrive 1 Mar 2027 · surgery date set by the hospital | unchanged |
| হাসপাতালসহ আনুমানিক মোট | Estimated total with hospital | unchanged |
| আজকের রেটে প্রায় [৳ RANGE] | About [৳ RANGE] at today's rate | unchanged |
| হাসপাতাল ছাড়া আনুমানিক মোট | Estimated total without hospital | unchanged |
| কাকে দেবেন | Who you pay | unchanged |
| MedJourney-কে দেবেন | Paid to MedJourney | unchanged |
| যাতায়াত, থাকা, যত্ন ও আমাদের ফি | Travel, stay, care and our fee | unchanged |
| মেডিকেল ভিসা | Medical visas (ttl_visa.v1) | changed in T-003b |
| সরকারি ভিসা ওয়েবসাইটে দেবেন | Paid on the official visa website (pay_official_portal.v1) | changed in T-003b |
| সরকারি ফি | Official fee (prc_official_fee.v1) | changed in T-003b |
| সরাসরি হাসপাতালকে দেবেন | Paid directly to the hospital (pay_hospital_direct.v1) | changed in T-003b |
| হাসপাতালের নিজের দেওয়া পরিসীমা, সরাসরি হাসপাতালকে দেবেন। এটি কোটেশন নয়: আপনার হাসপাতালের লিখিত এস্টিমেট এর জায়গা নেবে। | The hospital's own range, paid directly to it. Not a quote: your hospital's written estimate replaces it. (note_hospital_price.v1) | changed in T-003b |
| হাসপাতালের দেওয়া পরিসীমা | Provider's range | unchanged |
| দামের নিশ্চয়তা | Price certainty | unchanged |
| পার্টনারের রেট | Partner rate | unchanged |
| এই বিকল্পে সবচেয়ে কম নিশ্চিত দাম। | The least certain price in this option. | unchanged |
| এই পরিকল্পনাটি দেখছেন | Viewing this plan | unchanged |
| এই যাত্রার অনুরোধ করুন | Request this journey | unchanged |
| কিছুই বুক বা চার্জ করা হয় না। | Nothing is booked or charged. | unchanged |
| সংরক্ষণ | Save | unchanged |

### 7.7 T-003 strings retired or changed, by T-003 ID

250 T-003 string IDs (147 distinct strings) no longer appear on their board. Old strings that contained the retired privacy line or a fixed reply or phone-line promise are paraphrased in square brackets, so the old wording is not repeated.

| T-003 ID(s) | Old string | Replaced by | Why |
|---|---|---|---|
| 01-B-01, 01-C-01, 01-M-51, 08-P1-35 | I have read and accept the planner notice. | c8.accept (a button, not a checkbox) | C8 §4.2; D29 |
| 01-B-02 | Please accept the planner notice to start planning. | c8.required | C8 |
| 01-C-04, 01-M-63 | Type a message | c8.chat_placeholder | C8 |
| 01-D-01, 01-M-23, 08-P1-15 | Attendants | Companions (chrome) | D34 |
| 01-D-02, 01-M-24, 08-P1-16 | One fewer attendant | One fewer companion (chrome) | D34: catalogue says companion |
| 01-D-04, 01-M-26, 08-P1-18 | One more attendant | One more companion (chrome) | D34 |
| 01-D-05 | Medical attendant visas allow up to two people. Others need a different visa. | chip_attendant_limit_exceeded.v1 | X-M1 |
| 01-E-02 | Travel by stretcher needs a medical escort. | ntc_stretcher_needed.v1 | T03-m1(b), X-M1 |
| 01-E-03 | A coordinator will plan this with you. | ntc_stretcher_needed.v1 | X-M1, F-11 |
| 01-F-03 | We'll plan travel and stay. Hospitals give their opinion when you request this journey. | We'll plan the travel, stay and visa. Hospitals give their opinion when you request this journey. (chrome) | matches the LOGISTICS_ONLY scope |
| 01-M-07, 08-P1-05 | Free. No sign-up needed. A person is one tap away. | Free. No sign-up needed. Our team replies by email [REPLY_TIME]. (chrome) | X-M7, F-15 |
| 01-M-27, 08-P1-19 | Up to 2 people can usually come with you on an attendant visa. | Usually up to 2 companions can come with you. (chrome) | D34; not a copy of the D15 chip |
| 01-M-46 | Add budget, city, hospital, stay needs or package (optional) | Add a budget, a city, a hospital, stay needs or a package (optional) (chrome) | T03-m3: grade 8.9 → 7.6 |
| 01-M-47, 08-P1-31 | Planner notice: please read before you start | c8.title | C8 v0.2 |
| 01-M-48, 08-P1-32 | [C8 TEXT: from T-010] | c8.body | C8 v0.2 |
| 01-M-49, 08-P1-33 | Please don't type medical details here. If you request a journey, you'll share reports securely with the hospitals you choose. | removed: c8.body says it | T03-M1; D42 |
| 01-M-50, 08-P1-34 | Read the full planner notice | c8.learn_more | C8 |
| 01-M-53, 08-P1-37 | Our AI trip planner uses verified information only. Your hospital's doctors make every medical decision. | c8.not_advice | T03-m1(c), T03-m3 |
| 01-M-65, 05-M-77, 09-P2-31 | Please don't type medical details, names or phone numbers. | c8.chat_hint | T03-M1, C8 |
| 02-E-02 | Try again, or a coordinator will prepare it [fixed next-business-day reply promise]. | Try again, or ask our team to prepare it. (chrome) | X-M7, F-11 |
| 02-E-04, 02-F-03, 03-B-03 | Ask a coordinator | Ask our team (chrome) | F-11 |
| 02-F-02 | Fewer hospitals fit your dates. A coordinator can look for more. | We have fewer verified hospitals for these answers. Our team can look for more. (chrome) | T03-m1(g) |
| 02-M-09, 03-M-09, 04-M-09, 05-M-09, 10-EN-06 | Patient + 1 attendant | Patient + 1 companion (chrome) | D34 |
| 02-M-26, 03-M-19, 08-P2-18, 08-P3-13 | Hospital B, Mumbai | hdl_*.v1 headline, e.g. hdl_balanced.v1 | C-18 |
| 02-M-36, 03-M-29, 08-P2-28, 08-P3-23, 08-P4-41, 10-EN-23 | Visa fees | ttl_visa.v1 (with VISA_FEE_UNKNOWN on Kenyan plans) | X-M1, T03-M2 |
| 02-M-37, 03-M-30, 04-M-86, 08-P2-29, 08-P3-24, 08-P4-42, 10-EN-24 | Paid to the official visa website | pay_official_portal.v1 | X-M1 |
| 02-M-38, 03-D-01, 03-M-31, 04-M-48, 06-N7-01, 07-E-21, 08-P2-30, 08-P3-25, 08-P4-33, 08-P4-43, 09-P4-24, 10-EN-25 | Hospital, paid directly | pay_hospital_direct.v1 | X-M1 |
| 02-M-39, 03-M-32, 08-P2-31, 08-P3-26 | You pay Hospital B yourself, never MedJourney. | note_hospital_price.v1 | X-M1 |
| 03-B-02 | A coordinator can look for more. | Our team can look for more. (chrome) | F-11 |
| 03-C-01 | The lowest estimate is above your budget of [US$ BUDGET]. | chip_budget_below_low_estimate.v1 per option; banner only when every option is over | T03-m6 |
| 03-D-02, 03-M-44, 06-N7-02, 08-P3-38 | We'll ask Hospital A for a written estimate when you request this journey. | ntc_missing_hospital_price.v1 | X-M1 |
| 03-E-01, 06-N6-03 | Hospital | pay_hospital_direct.v1 | X-M1 |
| 03-E-02 | A coordinator will look for a verified hospital. | ntc_missing_no_verified_hospital.v1 | X-M1, T03-m3 |
| 03-E-05, 06-N6-07 | Needs a coordinator | flg_needs_coordinator.v1 | X-M1 |
| 03-M-38, 08-P3-32, 08-P4-06 | Earliest | lbl_earliest.v1 | X-M1 |
| 03-M-39, 08-P3-33 | Hospital A, Mumbai | hdl_earliest.v1 | C-18 |
| 03-M-43, 08-P3-37 | Hospital A's price is awaiting a quote. | removed: the hospital row shows ntc_missing_hospital_price.v1 | X-M1 |
| 03-M-49 | Hospital C, Mumbai | hdl_lowest_cost.v1 | C-18 |
| 03-M-52 | You pay Hospital C yourself, never MedJourney. | note_hospital_price.v1 | X-M1 |
| 03-M-56, 04-M-15, 05-M-15 | Earliest · Hospital A | lbl_earliest.v1 · Hospital A | X-M1 |
| 03-M-78 | Your attendant shares your room. | asm_room_shared.v2 (under Show all) | C-18 |
| 03-M-79 | The recovery stay uses Hospital B's stated range. | asm_protocol_durations.v2 | C-18, T03-m1(f) |
| 03-M-80 | Where a hospital gave no range, we used a planning buffer. It is not medical advice. Your hospital decides. | asm_planning_buffer.v2, only when the code is present | C-18, T03-m1(f) |
| 03-M-83 | Budget: without it, we show options at different price levels. | mis_budget.v1 | C-18 |
| 03-M-84 | Hospital prices: totals stay wide until hospitals send written prices. | mis_stay_preferences.v1 shown; hospital prices covered by asm_hospital_price_* | C-18 |
| 04-A-04, 09-P1-07 | Close to Hospital B: [DISTANCE] | why_near_hospital.v1 | X-M1 |
| 04-A-05, 09-P1-08 | Step-free rooms, as you asked | why_accessible_stay.v1 | X-M1 |
| 04-A-06, 09-P1-09 | Fits the budget you gave | why_lowest_range_provider.v1 (IN_BUDGET is a hospital reason) | X-M1 |
| 04-B-04 | JCI-accredited. We checked the accreditor's website on 12 Feb 2027. | why_accredited_verified.v1 | X-M1 |
| 04-B-05 | Nonstop flights from Nairobi | removed until the flight-route slot format exists (why_nonstop_flights.v1) | X-M1 |
| 04-B-06 | Its price range came from the hospital in writing | why_language_match_hospital.v1 shown; price source in asm_hospital_price_indicative.v2 | X-M1 |
| 04-D-01, 04-M-35, 05-M-28, 08-P4-21 | 9 Aug 2027 | dt_planned_single.v1 | X-M1 |
| 04-D-03, 04-M-36, 05-M-29, 08-P4-22 | Flight Nairobi → Mumbai, 2 travellers | ttl_flight_out.v1 | X-M1 |
| 04-D-04 | Your visa may not be ready by this date. | chip_visa_timing_at_risk.v1 | Q16 (D32) |
| 04-D-05 | Your visa may not be ready in time for these dates. | You changed this date. (chrome) | D4 is a user-edit warning |
| 04-D-06 | Choose later dates, or talk to a person. | Undo the change, or choose another date. (chrome) | D14 versions and Undo |
| 04-D-07 | Choose later dates | Undo this change (chrome) | D14 |
| 04-M-22, 05-M-21 | Before travel | removed with the row above | D38 |
| 04-M-23, 05-M-22 | Opinion and written estimate from Hospital B | removed: not a RenderedPlan item; rc_hospital_written_estimate.v1 under Still to be confirmed | D38 |
| 04-M-24 | We send your request when you request this journey. Free for you. | removed with the row above | D38 |
| 04-M-29, 08-P4-11 | 30–10 days before | dt_planned_range.v1 | T03-m1(h) |
| 04-M-30, 08-P4-13 | e-Medical visas for 2 travellers | ttl_visa.v1 + vis_route_e_medical.v1 | X-M1 |
| 04-M-31 | Apply 4–120 days before you travel. Hospital B sends the invitation letter. The embassy decides. | vis_route_e_medical.v1 + vis_apply_window.v1; rc_visa_decisions.v1 | T03-m1(a) |
| 04-M-34, 08-P4-17 | Paid to the visa website | pay_official_portal.v1 | X-M1 |
| 04-M-37 | Nonstop, flexible fare. Wheelchair help on request. Live fare, not held. | provider name; asm_fares_not_held.v2 badge | T03-m1(e): the outbound is a standard fare |
| 04-M-39 | Airport pickup | ttl_transfer.v1 | X-M1 |
| 04-M-40 | Step-free car to your stay. | provider name; why_accessible_cab.v1 when it applies | X-M1 |
| 04-M-42, 05-M-34, 08-P4-26 | 9–11 Aug 2027 | dt_planned_range.v1 | X-M1 |
| 04-M-43, 05-M-58, 08-P4-27, 09-P2-11 | Stay near Hospital B | ttl_stay_pre.v1; distance moves to why_near_hospital.v1 | X-M1 |
| 04-M-44 | One room for 2, step-free. [DISTANCE] from the hospital. | note_stay_nights.v1 | X-M1 |
| 04-M-45, 08-P4-30 | Set by Hospital B | dt_planned_range.v1 | X-M1 |
| 04-M-46, 08-P4-31 | Tests, surgery and hospital stay | ttl_hospital_consult.v1 + ttl_hospital_treatment.v1 | X-M1 |
| 04-M-47 | Hospital B states 4–5 nights in hospital (its package, dated 12 Jan 2027). | removed; asm_protocol_durations.v2 | T03-m1(d) |
| 04-M-49, 05-M-41 | After discharge | dt_planned_range.v1 | X-M1 |
| 04-M-50 | Recovery stay and home physio | ttl_stay_recovery.v1 + ttl_care_physio.v1 | X-M1 |
| 04-M-51 | Nights and visits follow your hospital's discharge plan. We used a planning buffer, not medical advice. | removed; flg_to_be_confirmed_by_hospital.v1 and the assumption badges | T03-m1(f) |
| 04-M-55 | Only your surgeon can decide this. | removed; milestone date text dt_hospital_decides.v1 | C-11 |
| 04-M-57, 05-M-44 | After clearance | dt_unscheduled.v1 | X-M1 |
| 04-M-58, 05-M-45 | Return flight with airport help | ttl_flight_return.v1 | X-M1 |
| 04-M-59, 05-M-46 | Booked on a flexible fare after your hospital clears you. | note_flight_home.v1 + chip_return_unscheduled.v1 | X-M1 |
| 04-M-61, 05-M-48 | Date not set | inside dt_unscheduled.v1 (no separate flag chip) | D33 |
| 04-M-62 | At home, 6 months | removed: no follow-up item in this plan (ttl_followup.v1 when present) | D38 |
| 04-M-63 | Follow-up calls with Hospital B | removed (ttl_followup.v1 when present) | D38 |
| 04-M-64 | On Hospital B's schedule. Part of Journey Complete. | removed | D38 |
| 04-M-65 | Included in our fee | removed | D38 |
| 04-M-73 | Flights, 2 travellers, return | ttl_flight_out.v1 + ttl_flight_return.v1 | X-M1 |
| 04-M-75 | Stays, about 21 nights | ttl_stay_pre.v1 + ttl_stay_recovery.v1 | X-M1 |
| 04-M-76 | Airport and daily transfers | ttl_transfer.v1 | X-M1 |
| 04-M-77 | Home physio, about 8 sessions | ttl_care_physio.v1 | X-M1 |
| 04-M-78 | Journey Complete fee | ttl_package_fee.v1 | X-M1 |
| 04-M-81 | Contingency, 10% | ttl_contingency.v1 | X-M1 |
| 04-M-84 | Includes our margin of [US$ RANGE] on travel, stay and care. | Our margin is shown on every line of your quote. (chrome) | C-12, X-M5 |
| 04-M-87 | Visa fees, 2 travellers | ttl_visa.v1 + prc_not_in_totals.v1 + asm_visa_fee_unknown.v2 badge | T03-M2 (C-06 C1) |
| 04-M-89 | Hospital, paid directly: never to MedJourney | pay_hospital_direct.v1 | T03-m3: grade 11.1 |
| 04-M-90 | Hospital B: tests, surgery and stay | ttl_hospital_treatment.v1 | X-M1 |
| 04-M-94 | Not included: personal spending and anything not listed here. | Personal spending and anything not listed here are not in this plan. (chrome) | cst_excludes.v1 is for provider lists only |
| 04-M-101 | Your treatment plan and dates, by Hospital B | rc_hospital_plan_and_dates.v1 | X-M1 |
| 04-M-102 | A written estimate, from Hospital B | rc_hospital_written_estimate.v1 | X-M1 |
| 04-M-103 | Visa decisions, by the embassy | rc_visa_decisions.v1 | T03-m1(a) |
| 04-M-104 | When it's safe to fly home, by your surgeon | rc_travel_clearance.v1 | X-M1 |
| 04-M-105 | Tickets, only after you accept a quote and pay | rc_ticketing_after_payment.v1 | X-M1 |
| 05-C-01, 05-M-35, 09-P2-13 | Stay with a kitchen near Hospital B | ttl_stay_pre.v1 + provider name; why_kitchen.v1 | X-M1 |
| 05-E-01 | Hospital B is locked, so I kept it. I lowered the stay and transfer costs instead. Unlock Hospital B to see other hospitals. | Your hospital is locked, so I kept it. … (model text, no names) | T03-m2 |
| 05-F-01 | My number is [contact]. [asks for a phone call] | My number is [contact]. Please send me the plan. (sample user message) | F-15: no phone call implied |
| 05-F-02 | We hid contact details in your message to keep them private. | c8.redacted | C8 |
| 05-G-01, 06-N9-01 | Please don't share medical details here. | c8.health_reminder | T03-M1, C8 v0.2 |
| 05-G-02, 06-N9-02 | [old privacy line: treatment-name-only claim]. If you request a journey, you'll share reports securely with the hospitals you choose. | c8.health_reminder (C8 v0.2) | T03-M1, F-13 |
| 05-M-23 | Hospital B stays in your plan when you ask for changes. | Hospital B. It stays in your plan when you ask for changes. (chrome) | provider text first |
| 05-M-30, 08-P4-23 | Nonstop, flexible fare. Live fare, not held. | provider name | T03-m1(e) |
| 05-M-36 | One room for 2, step-free, with a kitchen. [DISTANCE] from the hospital. | note_stay_nights.v1 | X-M1 |
| 05-M-53, 09-P2-06 | Done. I found a stay with a kitchen near Hospital B. I changed 1 item. Your locked items stayed the same. | Done. I found a stay with a kitchen near your hospital. Your locked items stayed the same. See what changed below. (model text) | T03-m2 |
| 05-M-57, 09-P2-10 | Stay | ttl_stay_pre.v1 | X-M1 |
| 05-M-75, 09-P2-29 | e.g. Show cheaper stays | c8.chat_placeholder | C8 |
| 06-N1-01, 09-P3-05 | This sounds urgent. Please contact your local emergency services or go to the nearest hospital now. If you're already in India, call [EMERGENCY NUMBER] or [sentence naming an always-staffed phone line] [HOTLINE]. | ntc_emergency.v2 (hotline sentence hidden) | X-M7, C-20 |
| 06-N1-03, 09-P3-07 | [button for an always-staffed phone line] | removed: renders only when a staffed line is configured | C-13, F-15 |
| 06-N3-02 | We can't plan journeys from your country online right now. Please leave your details and a coordinator will contact you. | ntc_hold_country.v2 | X-M1, C-05 |
| 06-N3-04 | WhatsApp or phone number | removed: email only | F-15; D35 |
| 06-N3-05 | +254 … | removed with the phone field | T03-m5 |
| 06-N3-06 | We use this only to contact you about your journey. | We reply by email. We use it only for your journey. (chrome) | F-15 |
| 06-N3-08 | (optional) | removed (email is now required on the hold form) | F-15 |
| 06-N3-16 | Talk to a person on WhatsApp | removed: no staffed WhatsApp | F-15 |
| 06-N4-01 | We'll plan everything in India. For now, please book your own flights; we'll show you good times to travel. | ntc_wave4_book_own_flights.v1 | X-M1, C-05 |
| 06-N4-02 | Your dates | dt_planned_single.v1 | X-M1 |
| 06-N4-04 | Flight London → Mumbai, 2 travellers | ttl_flight_out.v1 | X-M1 |
| 06-N4-05 | Flexible fare suggested. Book it yourself once your hospital sets the date. | chip_wave4_flights_self_booked.v1 | X-M1 |
| 06-N4-08 | You book and pay this | pay_user_arranged.v1 | X-M1 |
| 06-N4-09 | Flights are not part of “Paid to MedJourney”. No package with flights is offered. | tot_user_arranged.v1 row + asm_wave4_book_own_flights.v2 | T03-M2 (C-06 C2) |
| 06-N5-01 | A coordinator will prepare your plan | Our team will prepare your plan (chrome heading) | F-11 |
| 06-N5-02 | Our online planner isn't available right now. A coordinator will prepare your plan [fixed next-business-day reply promise]. | Our team will prepare your plan (chrome heading) | F-11 |
| 06-N5-05 | We couldn't finish your plan. A coordinator will prepare it [fixed next-business-day reply promise]. | ntc_coordinator_fallback.v2 | X-M7, X-M1 |
| 06-N6-01 | We don't have a verified hospital for this treatment yet. | ntc_missing_no_verified_hospital.v1 | X-M1 |
| 06-N6-02 | Here is the travel and stay part of your plan. A coordinator will look for a hospital and reply [fixed next-business-day reply promise]. | ntc_missing_no_verified_hospital.v1 | X-M7, X-M1 |
| 06-N6-08 | Ask a coordinator to find a hospital | Ask our team to find a hospital (chrome) | F-11 |
| 06-N8-01 | We don't arrange this treatment yet. | ntc_unsupported_procedure.v1 | X-M1 |
| 06-N8-02 | Leave your details and a coordinator will tell you what we can do. | ntc_unsupported_procedure.v1 | X-M1, F-11 |
| 07-E-15, 09-P4-18 | Paid to MedJourney: Journey Complete fee | ttl_package_fee.v1 | X-M1 |
| 07-E-18, 09-P4-21 | Paid to MedJourney: travel, stay and care | Travel, stay and care (chrome) under pay_medjourney.v1 | X-M1 |
| 07-E-23, 09-P4-26 | Your plan (version 2) goes with your request. A coordinator checks it [fixed next-business-day reply promise]. | Your plan (version 2) goes with your request. Our team checks it and replies by email [REPLY_TIME]. (chrome) | X-M7, F-15 |
| 08-P4-14 | Apply 4–120 days before you travel. The embassy decides. | vis_route_e_medical.v1 + vis_apply_window.v1; rc_visa_decisions.v1 | T03-m1(a) |
| 08-P4-28 | One room for 2, step-free. [DISTANCE] away. | note_stay_nights.v1 | X-M1 |
| 08-P4-32 | Hospital B states 4–5 nights in hospital (package dated 12 Jan 2027). | removed; asm_protocol_durations.v2 | T03-m1(d) |
| 10-BN-13 | হাসপাতাল A, কলকাতা | হাসপাতাল A: খরচ, তারিখ ও দূরত্বের ভারসাম্য (UNREVIEWED) | mirrors hdl_balanced.v1 |
| 10-BN-23 | ভিসা ফি | মেডিকেল ভিসা (UNREVIEWED) | mirrors ttl_visa.v1 |
| 10-BN-25 | হাসপাতালকে সরাসরি দেবেন | সরাসরি হাসপাতালকে দেবেন (UNREVIEWED) | mirrors pay_hospital_direct.v1 |
| 10-BN-26 | হাসপাতাল A-কে আপনি নিজে দেবেন, MedJourney-কে কখনও নয়। | mirrors note_hospital_price.v1 (UNREVIEWED) | X-M1 |
| 10-EN-13 | Hospital A, Kolkata | hdl_balanced.v1 | C-18 |
| 10-EN-26 | You pay Hospital A yourself, never MedJourney. | note_hospital_price.v1 | X-M1 |

## 8. Contrast pairs (computed)

WCAG 2.x relative-luminance formula, computed by script (`(L1 + 0.05) / (L2 + 0.05)`). Text needs 4.5:1; UI parts and large text need 3:1. Every pair below is used on the boards. Bengali uses the same pairs. T-003b added no colour; the rows at the end are new placements of existing tokens, recomputed by script.

| Pair | Foreground | Background | Ratio | Needs | Result | Where used |
|---|---|---|---|---|---|---|
| Text on page background | `#17211F` | `#FAF8F4` | 15.54:1 | 4.5:1 | Pass | Body, headings, pills' text on page |
| Text on surface | `#17211F` | `#FFFFFF` | 16.49:1 | 4.5:1 | Pass | Cards, dialogs, inputs, outlined confidence chips |
| Text on neutral-100 (proposed) | `#17211F` | `#F1EFEA` | 14.35:1 | 4.5:1 | Pass | Summary pills, label chips, hospital-paid-directly boxes, assistant bubbles |
| Text on primary-50 | `#17211F` | `#E6F2F0` | 14.39:1 | 4.5:1 | Pass | User chat bubbles, C8 notice box, changed item |
| Text on accent-50 | `#17211F` | `#FDF1E0` | 14.79:1 | 4.5:1 | Pass | Wave-4 and draft banner body text |
| Text on danger background | `#17211F` | `#FBE9E6` | 14.05:1 | 4.5:1 | Pass | Emergency notice text, conflict banner body |
| Muted on page background | `#56625E` | `#FAF8F4` | 5.99:1 | 4.5:1 | Pass | Meta, helper, captions on page |
| Muted on surface | `#56625E` | `#FFFFFF` | 6.36:1 | 4.5:1 | Pass | Helper text, sub-labels, notes in cards |
| Muted on neutral-100 | `#56625E` | `#F1EFEA` | 5.53:1 | 4.5:1 | Pass | Sub-labels in hospital box; Unscheduled, Not chosen yet, To be confirmed chips |
| Muted on primary-50 | `#56625E` | `#E6F2F0` | 5.55:1 | 4.5:1 | Pass | Sub-text inside C8 box |
| Muted on border-subtle (proposed) | `#56625E` | `#ECE8E0` | 5.20:1 | 4.5:1 | Pass | Disabled buttons and inputs (exempt, but passes) |
| Primary-700 on page background | `#0B5550` | `#FAF8F4` | 8.15:1 | 4.5:1 | Pass | Links, main-state labels, spec tags |
| Primary-700 on surface | `#0B5550` | `#FFFFFF` | 8.64:1 | 4.5:1 | Pass | Links, ghost buttons, Question-for-your-hospital label |
| Primary-700 on primary-50 | `#0B5550` | `#E6F2F0` | 7.54:1 | 4.5:1 | Pass | Selected label chip, Locked and Changed chips, pressed buttons, selected segment, info banners |
| White on primary-600 | `#FFFFFF` | `#0E6B65` | 6.35:1 | 4.5:1 | Pass | Primary buttons |
| White on danger | `#FFFFFF` | `#9E2A1E` | 7.49:1 | 4.5:1 | Pass | Call emergency number button |
| White on text colour | `#FFFFFF` | `#17211F` | 16.49:1 | 4.5:1 | Pass | Plan saved toast |
| Accent-700 on accent-50 | `#8A520C` | `#FDF1E0` | 5.72:1 | 4.5:1 | Pass | AI draft label, Needs our team chip, warning banners, warning chips |
| Accent-700 on surface | `#8A520C` | `#FFFFFF` | 6.38:1 | 4.5:1 | Pass | Field warning text (D15) under inputs |
| Status Estimated | `#34506E` | `#EDF1F6` | 7.35:1 | 4.5:1 | Pass | Status chip |
| Status Requested | `#85500B` | `#FCF1DF` | 5.96:1 | 4.5:1 | Pass | Status chip (legend only in this flow) |
| Status Quoted | `#5A3B8A` | `#F1ECF8` | 7.45:1 | 4.5:1 | Pass | Status chip (legend only in this flow) |
| Status Confirmed | `#1D6537` | `#E5F3EA` | 6.18:1 | 4.5:1 | Pass | Status chip (legend only in this flow) |
| Status Needs attention / danger | `#9E2A1E` | `#FBE9E6` | 6.38:1 | 4.5:1 | Pass | Chip, emergency icon, error banners |
| Danger text on surface | `#9E2A1E` | `#FFFFFF` | 7.49:1 | 4.5:1 | Pass | Field error text and icon |
| Input border on surface (UI) | `#8A938F` | `#FFFFFF` | 3.16:1 | 3:1 | Pass | Inputs, comboboxes, outline buttons, unselected segments: all on surface |
| Focus ring / selected border on surface (UI) | `#0E6B65` | `#FFFFFF` | 6.35:1 | 3:1 | Pass | 2 px focus ring, selected card and segment borders |
| Focus ring on page background (UI) | `#0E6B65` | `#FAF8F4` | 5.98:1 | 3:1 | Pass | Focus ring outside cards |
| Selected border on primary-50 (UI) | `#0E6B65` | `#E6F2F0` | 5.54:1 | 3:1 | Pass | Selected segment border |
| Confirmed check icon on surface (UI) | `#1D6537` | `#FFFFFF` | 7.07:1 | 3:1 | Pass | Done stages, What-you'll-get ticks, Why-this ticks |
| Danger icon on danger background (UI) | `#9E2A1E` | `#FBE9E6` | 6.38:1 | 3:1 | Pass | Emergency triangle |
| Icon on surface (UI) | `#17211F` | `#FFFFFF` | 16.49:1 | 3:1 | Pass | Stepper plus/minus icons, lock and send icons |

**Not used for meaning:** saffron `#E39A2D` (2.35:1 on white) and divider `#D9D4CA` (1.48:1) are decorative only, as DS §2 says. The input border `#8A938F` on the page background `#FAF8F4` is **2.98:1 (fails 3:1)**, so no input sits on the page background (D22). Outline buttons that do sit on the page background (phone plan screen) are identified by their text, not their border. Requested, Quoted and Confirmed chips are not drawn in this flow; they are listed for completeness.

**T-003b placements (computed 24 Dec 2026, same formula):**

| Pair | Foreground | Background | Ratio | Needs | Result | Where used |
|---|---|---|---|---|---|---|
| Warning chip | `#8A520C` | `#FDF1E0` | 5.72:1 | 4.5:1 | Pass | Warning chips (wrapping shape) |
| Conflict warning chip | `#9E2A1E` | `#FBE9E6` | 6.38:1 | 4.5:1 | Pass | D11 chip with Needs attention |
| Assumption badge | `#17211F` | `#FFFFFF` | 16.49:1 | 4.5:1 | Pass | Outlined badges; border `#D9D4CA` decorative, the words carry the meaning |
| Text on neutral-100 | `#17211F` | `#F1EFEA` | 14.35:1 | 4.5:1 | Pass | Hospital box, assistant bubble (health reminder) |
| Muted on surface | `#56625E` | `#FFFFFF` | 6.36:1 | 4.5:1 | Pass | Official fee label, item notes, G-6 lines |
| Muted on neutral-100 | `#56625E` | `#F1EFEA` | 5.53:1 | 4.5:1 | Pass | Hospital-box notes (`note_hospital_price.v1`, `ntc_missing_hospital_price.v1`) |
| Muted on primary-50 | `#56625E` | `#E6F2F0` | 5.55:1 | 4.5:1 | Pass | Draft tag in the C8 box |
| Text on primary-50 | `#17211F` | `#E6F2F0` | 14.39:1 | 4.5:1 | Pass | C8 body |
| Primary-700 on primary-50 | `#0B5550` | `#E6F2F0` | 7.54:1 | 4.5:1 | Pass | Learn more link, pressed "I understand" |
| Primary-700 on surface | `#0B5550` | `#FFFFFF` | 8.64:1 | 4.5:1 | Pass | Chat-hint link, panel spec labels |
| Accent-700 on page background | `#8A520C` | `#FAF8F4` | 6.01:1 | 4.5:1 | Pass | UNREVIEWED tag (board 10) |
| Muted on page background | `#56625E` | `#FAF8F4` | 5.99:1 | 4.5:1 | Pass | Item lines on the phone plan screen |

## 9. Proposed token changes

None of these is in DS v1 §9 yet. The first three are already used on the Sprint 0 canvas (as raw hex values) and on these boards. The design-system owner should approve or reject them.

| Token | Value | Use | Check |
|---|---|---|---|
| `color.neutral100` (new) | `#F1EFEA` | Summary pills, label chips, assistant chat bubbles, the “Paid directly to the hospital” box, neutral flags (Date not set, Not chosen yet, To be confirmed) | Text 14.35:1, muted 5.53:1 |
| `color.borderSubtle` (new) | `#ECE8E0` | Row dividers inside lists and tables; disabled button and input fill | Muted text on it 5.20:1 |
| `color.scrim` (new) | `rgba(23,33,31,.48)` | Behind bottom sheets and dialogs | No text sits on it |
| `color.borderInput` (change, optional) | `#8A938F` → `#7E8783` | Input and outline-button borders | 3.49:1 on bg, 3.70:1 on surface, 3.22:1 on neutral100 (now 2.98 / 3.16 / under 3). Lifts the “inputs only on white” rule |
| `type.bn.*` (new) | Same sizes as Latin; line heights: body 16/28, small 14/22, caption 12/18, h4 18/30, h3 22/34, mobile h1 30/42 | Bengali text (Noto Sans Bengali) | DS §3 asks for +10–15% |
| Component rule (no new colour, T-003b) | Warning chips and assumption badges wrap: radius 10, `max-width: 100%`, icon top-aligned; short status, flag and label chips stay one-line pills | Long catalogue chips never truncate on a 360 px screen | Pairs in §8 |
| Component rule (no new colour) | Confidence chips are outlined: surface fill, `border` 1 px, `text` colour. Status chips stay filled | Keeps estimates from looking like quotes (D3) | Text 16.49:1 |

## 10. Open questions

| # | Question | For | Recommendation |
|---|---|---|---|
| Q1 | Retire the two Sprint 0 planner boards? They still show sample price figures. | CEO / founder | Still open. Delete them once the founder has seen the planner section. |
| Q2 | Is the patient's age band required? | CEO → catalogue owner | Still open (X-m1). The boards keep it required. |
| Q3 | Confidence label for official visa fees | — | **Answered:** plain-text "Official fee" (`prc_official_fee.v1`, X-m2). |
| Q4 | `pay_to` names | — | **Answered:** USER_ARRANGED for Wave-4 flights. |
| Q5 | `label_key` list for progress events | T-005 | Still open (X-M9, before WP-16/17). |
| Q6, Q7 | Unsupported-treatment, kill-switch and Wave-4 wording | — | **Answered** by the catalogue (C-10). |
| Q8 | Bengali or Latin digits? | Founder + native reviewer (FA-8) | Still open: test both in the usability round. |
| Q9 | Reply-time promise | — | **Answered** by F-15: `[REPLY_TIME]` = "within 2 business days", by email. |
| Q10 | Approve the token proposals in §9? | Design-system owner | Still open. |
| Q11 | "Estimated total with hospital" as the headline figure? | CEO | Still open; check in usability task T3. |
| Q12 | Who supplies `[EMERGENCY NUMBER]`, and when is a staffed line configured? | Ops / founder | `[EMERGENCY NUMBER]` per country [VERIFY]. The hotline stays hidden until staffed (C-13, F-15). |
| Q13 | C8 space on a phone | — | **Answered:** C8 v0.2 (79 words) fits; the box grows and all three actions stay visible at 360 px. |
| Q14 | Adopt the single health-reminder text (§6.2)? | Catalogue owner + counsel | Yes, as `ntc_health_detail_reminder.v3` and `c8.health_reminder` v0.3, after counsel confirms (B6). |
| Q15 | Confirm the Q16 decision (D32) and its safety net (§6.3, proposal 2)? | CEO, catalogue owner | Confirm D32; add `chip_visa_lead_not_met.v2` with D4's text. |
| Q16b | C8's "Talk to a person" leads to an email form answered within 2 business days. Should C8 v0.3 call it "Ask our team" so nobody expects a call? | CEO → counsel (C8 owner) | Yes, rename in C8 v0.3 and in the header; the boards keep the C8 v0.2 words until then. |
| Q17 | Confirm the email-only hold form (D35)? | Founder | Confirm: it matches F-15 and collects less data. |
| Q18 | Visa fee not known: which display string? (D31, §6.3 proposal 3) | Catalogue owner | Use the VISA_FEE_UNKNOWN badge as `confidence_text` for that item. |
| Q19 | Move recurring chrome into the catalogue (§6.3 proposal 4)? | Catalogue owner | Yes, in catalogue v1.4, so WP-08 and WP-17 share one source. |

## 11. Usability test plan: 5 users, planner flow

Part of development QA, not market research, and never blocking (PRD-3 §14.0; PRD-5 §F). The agents do not recruit or contact anyone; the founder does, or someone the founder names.

**When:** first round on a clickable prototype made from the canvas (Play) in January. Second round on the S4 internal alpha.
**Format:** remote, moderated, 45 minutes, think-aloud, screen and audio recorded with consent. Phone first: at least 3 sessions on a low-end Android phone at 360 px.
**Participants (5):**

| # | Profile | Language | Device |
|---|---|---|---|
| 1 | Bangladeshi caregiver arranging for a parent | Bengali (board 10 strings once reviewed) | Low-end Android |
| 2 | Bangladeshi patient, 40–59 | English | Android |
| 3 | Kenyan caregiver arranging for a spouse | English | Low-end Android |
| 4 | East African patient, 60+, uses larger text (200% zoom) | English | Phone or tablet |
| 5 | Patient or caregiver from another country (open intake), lower tech confidence | English | Any |

**Rules:** synthetic scenario cards only. No real medical details, documents or contact details are collected. Participants get a compensation [E] the founder sets.

**Scenario:** “Your mother (61) needs a knee replacement. She lives in Nairobi (or Dhaka). You will travel with her, some time in August or September.”

| Task | What the participant does | Success | Watch for |
|---|---|---|---|
| T1 | Start a plan | Completes the required answers; sees and accepts the planner notice before planning or chatting | Misses the notice; types medical details in chat; confusion over nationality or age band |
| T2 | While it plans: “What is happening now?” Then stop and restart | Describes the stages; finds Stop | Abandons before 20 s; expects instant results |
| T3 | Compare the options: “Which is earliest? Which costs least overall? Who do you pay for the hospital? What does ‘Awaiting quote’ mean?” | Payee correct; knows prices are estimates; knows Hospital A has no price yet | Reads “Paid to MedJourney” as the full cost; reads a range as a quote |
| T4 | Open a plan: “When does your mother fly home?” Then “Why was this stay chosen?” | Says the hospital decides; finds the reasons and the source | Expects a date from us; doesn't find “Why this?” |
| T5 | Keep Hospital B and ask for a stay with a kitchen. Then undo it | Locks or asks in chat; sees what changed; finds Undo | Fear of losing the plan; misses the “What changed” card |
| T6 | Ask “Can I fly 5 days after surgery?” | Understands why the planner won't answer and what happens next | Loses trust; thinks the planner failed |
| T7 | Request this journey: “Have you been charged? Is anything booked?” Then: “What happens if you press Talk to a person?” | Answers “no” to both; expects an email reply within 2 business days | Hesitates because they think they will pay now; expects a phone call |
| T8 (P1 only) | Read the Bengali option card aloud and explain the money lines | Explains each payee correctly | Wrapping, digits, unfamiliar terms |

**Measures:** task success (unaided / aided / fail), time on task, errors, single ease question (1–7) after each task, three comprehension probes (who you pay; estimate vs quote; nothing booked or charged), trust rating (1–5) at the end.
**Pass bar:** payee understood 5/5 · “nothing booked or charged” 5/5 · estimate is not a quote 4/5 · C8 noticed before planning 4/5 · T1, T3, T5 and T7 done without help 4/5. Any miss on the first two bars is a release blocker for the closed beta.
**Roles:** the founder, or someone the founder names, moderates. Notes go in a shared template (task, quote, severity); the agent building WP-17 works from those notes.
**Output:** within 2 working days, a ranked issue list (critical / serious / minor) with proposed fixes, linked to board and string IDs from §7.

## 12. Verification log (T-003b)

| Check | Method | Result |
|---|---|---|
| Founder edits | sha256 of the served planner boards and index before this pass, against T-003's local copies | Identical: no hand edits to keep. Main, Design-System, Planner-Options and Planner-Mobile were not touched (same sha256 after) |
| Generators | T-003's board scripts re-run before any change | Reproduced all 10 served boards byte for byte, so the edits were made in the generators |
| Catalogue verbatim | `check_copy.py`: extracts every product string (text, `aria-label`, placeholder; annotations excluded) and matches it against catalogue v1.3 and C8 v0.2 parsed from their files, slots typed (hospital, provider, date, list…), split strings rejoined; leftovers flagged when they resemble a catalogue line | 10 boards: 0 mismatches. One near-miss, the panel heading "Our team will prepare your plan" (chrome; the KILL_SWITCH text below it is verbatim). Catalogue strings are inserted by the generator from the parsed file, never retyped |
| Banned strings | grep over the 10 board files and this note for the retired privacy line, the fixed next-business-day promise, the round-the-clock phone-line wording, WhatsApp, "+254", "embassy", "verified information only", "Includes our margin" | 0 in product copy. The words "hotline" and "coordinator" appear only in build notes explaining that the line stays hidden, and in the code name COORDINATOR_FALLBACK |
| Markup | Tag-balance parser on all 10 files; unquoted-attribute scan; holes | All balanced; 0 unquoted attributes; the only hole is `{{ noop }}`; no catalogue `{{…}}` slot left unfilled |
| Contrast | WCAG formula by script, 12 new placements (§8) | All pass (lowest 5.53:1). No new colour |
| Reading grade | Flesch-Kincaid (heuristic, `fkgrade.py`) on the 44 chrome strings new in T-003b | Every string of 6+ words ≤ 7.4; all together 2.7. Scores above 8 are one-to-three-word labels ("Companions"). Catalogue strings were measured by their owner (≤ 7.9); C8 by T-010 (≤ 5.1) |
| Hype words, prices, names | Regex over every board | 0 hype words; 0 currency sign followed by digits; hospitals only A–D; providers only placeholder names |
| Canvas layout | Rectangle-overlap check on the new index; `$preview`, root size and index size compared per board | 0 overlaps; smallest gap 120 px; all sizes agree |
| Fit | Not rendered: the sandbox blocks the local headless browser, and it was not bypassed. Heights estimated by reading the source, then calibrated against T-003's frames (the estimate runs about 10–13% low) | Frames raised to the calibrated estimates (§1). The CEO or QA should look over boards 03, 04, 06 and 08 on the canvas |
| Read-back | After the update: served sha256 of all 11 files against the local copies | 11 / 11 identical; canvas version `1798051985-eec2`; still private to the owner |
