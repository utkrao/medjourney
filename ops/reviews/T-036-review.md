# T-036 QA review: T-033 design pass, and T-034 IATA-agent outreach drafts and visit sheet

Reviewer: mj-qa-engineer · Thu 24 Dec 2026 · Reader: mj-ceo
Reviewed:
- **T-033:** the 10 planner boards on the canvas, version **`1798094926-1770`**, read only (`list_files`, `read_file`); `Sprint-1/design/planner-ux-notes.md` v1.2; against catalogue v1.4 (`Sprint-1/planner/safety/notice-templates.md`), C8 v0.2 and API contract v1.1 §2.6, §2.10, §5.
- **T-034:** `Phase-0/outreach-drafts/agents/` (README and drafts 01–04) and `Phase-0/10-February-Visit-Sheet.md`.

Method: I formed my findings from the files, my own scripts and 14 web fetches first. Only then did I read `ops/reports/T-033.md` and `T-034.md` as a cross-check (§5). I edited nothing under review and shared nothing. Note: the brief asks me to read DECISIONS C-31 to C-33. **C-33 does not exist yet** (the log ends at C-32).

## 0. Verdicts

| Task | Verdict | Blockers | Majors | Minors | Nits |
|---|---|---|---|---|---|
| **T-033** design pass | **PASS WITH FIXES** | 0 | 1 (T33-M1, there since T-003b; safety) | 6 | 3 |
| **T-034** agent drafts and visit sheet | **PASS WITH FIXES** (Minors only) | 0 | 0 | 5 | 3 |

**T-033.** The copy is word for word:
- 171/171 deck rows match catalogue v1.4 and C8 v0.2;
- every catalogue string on the boards is in the deck;
- no catalogue line is altered.

T3b-M1 and all 8 Minors and nits are closed or answered (§1.1). Stream errors and TURN-scope notices promise nothing. There is no margin figure, no new colour and no status shown by colour alone. One Major should be fixed before WP-17: the emergency call button uses India's number but doesn't say "in India" (T33-M1). It has been on the boards since T-003b, and catalogue v1.4's one-number rule makes it misleading.

**T-034.** Everything my checks covered is accurate:
- 12 of 14 fetched sources fully support the drafts. The other 2 support the email wording, but each has a mislabelled detail in the notes (T34-m2, m3).
- Body word counts match the author's (166, 167, 169, 137 + hook ≤ 159; all ≤ 180).
- No prices, volumes, launch dates or patient data appear in any email.
- The pre-launch and "not yet incorporated" wording is honest.
- FA-1 and FA-2 are stated in every file.
- All 107 weekday claims are correct, and the Mumbai window matches F-17.

The emails can go once the gates are clear and the small fixes are made (about 20 minutes).

> **Founder: read before sending the agent emails (11–24 Jan)**
> 1. **Gates.** Send nothing until FA-1 (employer position) is done and FA-2 (trademark search) is clear. Check FA-5: while incorporation is open, keep "MedJourney is not yet incorporated". Send from a business address (Counsel Brief §8 step 3). The drafts already say all this.
> 2. **The Kolkata window has to be decided by Mon 4 Jan, and the list of edits in the visit sheet is incomplete (T34-m1).** If you choose option A (27 Jan – 6 Feb), change the dates in more places than the visit sheet lists:
>    - Outreach Pack §6.2: batch-1 drafts 03–05 send their follow-up 1 from it "as written", and it says "[18 January] to [7 February]";
>    - the Manipal follow-up 2 note: "By then you're in Kolkata" on Fri 22 Jan is no longer true under A.
>    Otherwise hospitals and agents get different Kolkata dates.
> 3. **Before sending, fix two source notes:**
>    - Thomas Cook: `enquiry@thomascook.in` sits in the head-office block, not under a "General enquiries" label (T34-m2);
>    - FCM: "headquartered in Westlands" describes FCM's Kenyan partner, Charleston Travel, not FCM Kenya (T34-m3).
>    The email sentences themselves are supported.
> 4. **On calls, say "We'll show patients our fee openly",** not "We show…". We have no patients yet (T34-m5).

## 1. T-033: design pass

### 1.1 T-003b findings (QA T-031)

| Item | Status | Evidence |
|---|---|---|
| **T3b-M1** (a non-retryable error promised a reply) | **CLOSED** | Note §4 streaming table l.242, §2 flow l.126, §5.1 l.275, D49: a stream `error` stores nothing and never routes to Notice 5. The boards draw `err_not_retryable.v1` with no button and no promise on 02-E2, 05-H2 b and 06-N5 c. 06-N5 a and b are annotated "only when a COORDINATOR_FALLBACK version holding the answers is stored", which matches catalogue PC-5 and API v1.1 §2.10. The label keys are marked settled (§4 l.238, Q5). The done text's `[HUB_CITY]` is filled ("Checked verified hospitals in Mumbai", 02 and 08). I agree with T-033's reading of "06-N5b redrawn": b stays the PLAN-scope fallback, and the error moved to its own panel, c. Residuals: the card layout (T33-m1), and the anonymous PLAN-scope fallback, which is still tracked as T05-m7 / Q23 / API v1.1 §12 (go-live condition) |
| **T3b-m1** (CUSTOM after a change) | **CLOSED** | Board 05 main: the tab reads "Changed by you · Hospital B", with chip `lbl_custom.v1` and headline `hdl_custom.v1` ("Hospital B: your changed plan"). 05-I shows "Earliest dates" / `hdl_earliest.v2` and "Lowest estimate" / `hdl_lowest_cost.v2`. No superlative "Why this?" line appears on 05. Note §4 l.201 matches API §2.11 (with the C-32 extension) |
| **T3b-m2** (interim health reminder) | **CLOSED** | §0.2, §6.2 and D45 state the rule (catalogue v2 until counsel). 05-G and 06-N9 draw `ntc_health_detail_reminder.v2` word for word. The C8 v0.2 text "We try to keep only…" appears 0 times on the boards |
| **T3b-m3** (D32 as a renderer rule) | **CLOSED** | §4 l.219: "Draw only `rendered.warnings[]` entries with `shown: true`". This matches catalogue §2 (PC-2) and API v1.1 change 15 |
| **T3b-m4** (always-shown assumptions) | **CLOSED** | §4 l.221 matches catalogue §3. Board 03 shows Visa fee not known, Awaiting quote, Hospital's range and Care to be confirmed (in catalogue order), then Hospital's written times and Return date not set (RenderedPlan order): six before "Show all 15". I agree with confirming the six codes. I also support adding VISA_FEE_GRATIS_AIR (a money disclosure); the owner should confirm the "one nationality per plan" reading [H] behind it |
| **T3b-m5** (required confirmations) | **CLOSED** | §4 l.223: every `rc_*.v1` entry, in RenderedPlan order, explicitly including FRRO registration and the flight details for pickup |
| **T3b-m6** ("Ask our team") | **ANSWERED** (no change, as the brief asked) | §0.2, Q16b. One side effect: see T33-m3 (01-H) |
| **T3b-m7** (6-month re-check) | **CLOSED** | 04-B reads "We check every hospital at the source." The old line appears 0 times. The landing-copy duplicate goes to the CEO (Q22, §6.4 proposal 8) |
| **T3b-n1** (companions helper) | **CLOSED** | "Usually up to 2 companions…" is gone from 01 and 08 (my before/after diff). 01-D shows `chip_attendant_limit_exceeded.v1` when the count passes the limit |
| Label keys settled (T-005 §5.1) | **Done** | §4 l.238; `prg_*.v1` texts drawn on 02 and 08 |

### 1.2 Brief checks

| Check | Result | Evidence |
|---|---|---|
| **Copy deck vs catalogue v1.4 and C8 v0.2** (my own `check_copy.py`) | **Pass** | Deck §7.1: 160/160 rows verbatim, 131 IDs. Deck §7.2: 11/11. Every row's text is checked against its own ID's master, with typed slots. |
| **Board text vs the catalogue** | **Pass** | 10 boards; 1,307 text segments and attribute values, of which 674 are catalogue or C8 text. 131 catalogue IDs drawn (counting the shared "Awaiting quote" text for its three IDs) and 11 C8 IDs. **0 strings on the boards are missing from the deck.** 3 deck rows don't match a whole segment, and all three are explained: "Awaiting quote" is shared by three IDs (2 rows), and `ui_reply_by_email.v1` is drawn inside "Free. No sign-up needed. …", as the note says. 2 "Boards" cells list strings that are drawn inside a longer one (`ui_estimates_not_quotes.v1` on 08; `c8.learn_more` inside `c8.chat_hint` on 05 and 09). |
| **Near-misses** | **Pass: 0 altered catalogue lines** | 6 hits on 4 strings, all chrome on purpose: the screen-reader example “Checking verified hospitals.”; "Estimate" (a column heading); "Talk to a person first"; and "3 options. Estimates, not quotes. …", where the catalogue line is drawn word for word inside. 8 partial-copy hits, all of them whole catalogue lines inside chrome. |
| **Every new v1.4 code drawn or given a rule** | **Pass** | All are drawn: NO_ALTERNATIVE (05-D), CHANGE_FAILED (05-H1), TURN-scope KILL_SWITCH and COORDINATOR_FALLBACK (05-J, 05-K), `cst_fee_not_known.v1` (02, 03, 04, 08), the `prg_*` and `ui_*` strings, and the always-shown list (03). Of the 13 §1a states, 6 are drawn and 7 have a rule (§4 table). Notice codes: §6.1 covers 14 and §5.3 the other 11, so 25/25. |
| **Promises** (F-15, C-13) | **Pass**, with T33-m1 and T33-m6 | 24 product units match my promise pattern (`promise_scan.py`). Each has a record behind it: the contact form (01/08 reply line; 06 hold text, form note and "Ask our team"; 01-E and 06-N8 with "Leave your details"); the request, P12 (07, 09); or a stored PLAN-scope fallback (06-N5 heading, a, b). Some are code-rendered conditional or process lines with no time: CLINICAL_QUESTION ("when you request"), the asm/ntc "our team will check" lines, and Wave-4 "we'll show you". **Stream errors (02-E2, 05-H2 b, 06-N5 c) and TURN notices (05-J, 05-K, 05-D, 05-H1) promise nothing.** Banned phrases (24-hour, call-back, WhatsApp, hotline, fixed reply time, email offer, margin line, 6-month claim, C8 reminder, hype words): **0** |
| **No margin figure** (C-12) | **Pass** | The only margin words in product text are "At cost plus our margin" (07, 09), with no figure. Annotations keep `margin_minor` null. Whether to keep the phrase is Q20, the founder's call |
| **Reading grade and hype, new UI text** | **Pass for chrome**; 1 catalogue string over 8 | 6 new chrome strings: highest 5.7. 19 newly drawn catalogue strings: all ≤ 8 except `hdl_lowest_cost.v2` (T33-m5). Hype words: 0 |
| **Contrast, new colour use** | **No new colour**; 1 pattern weak | 18 colours before and 18 after, none new. My values match all 17 of T-033's pairs. I also found an unlisted pair: the button border on neutral-100 banners, 2.75:1 (T33-m2) |
| **Status never by colour alone** | **Pass** | 27 `role=status` or `alert` banners on 01, 02, 05, 06 and 09: all have an icon and words. The CUSTOM, label and status chips all carry words |
| **Frames** | **Pass** | 11 planner frames: root size = `canvas.json` size; 0 overlaps; smallest gap 120 px. Main, Planner-Options and Planner-Mobile have the same sha256 as before. **Not rendered** (FA-11): I agree with T-033's list for the founder (05, 02-E, 06-N5, 03 and 08) |
| **Provenance** | **Pass** | The served files at `1798094926-1770` match `list_files` sha256 (11/11). T-033's `before/` copies are byte-identical to my own T-031 copies at `1798051985-eec2`, so nobody edited the boards in between. The canvas is still private to the owner (`read: owner`) |

### 1.3 Findings: T-033

| ID | Sev | Location | Issue and evidence | Fix (before) |
|---|---|---|---|---|
| **T33-M1** | **Major** (safety; on the boards since T-003b) | Boards 06-N1 and 09-P3, the "Call [EMERGENCY NUMBER]" button; note §7.4 l.775 | **The call button uses India's number with no "in India".** Catalogue v1.4's slot table (l.21) says `[EMERGENCY NUMBER]` is one value, India's number (112 [VERIFY], FA-13). It "fills the 'If you're already in India' sentence", and it is never the home country's number (T05-M3, C-28). The notice sentence keeps that condition, but the button directly under it reads "Call 112" with none, on the most safety-critical screen. A visitor still at home in Dhaka or Nairobi is told to call India's number, where the home country's number may differ. T-033 synced the boards to v1.4 but didn't revisit the button. | Label it "In India: call [EMERGENCY NUMBER]", or drop the button and make the number in the sentence a `tel:` link. Ask the catalogue owner for a `ui_*` string for the label, so it is catalogue text (C-10). (WP-17) |
| T33-m1 | Minor | 06 Notice 5 card; T-033 report, "Risks" | **A promise heading sits over the no-promise panel.** The product heading "Our team will prepare your plan" heads one card holding a, b **and** c, the stream error that "nothing was saved". The annotation says "Not this notice", but a builder copying the card, or a render-check viewer, sees the promise above the error. T-033 flagged this as a risk itself. | Move panel c out of the Notice 5 card; 02-E2 and 05-H2 b already draw it. (WP-17) |
| T33-m2 | Minor | Banners on 02-B, C, D, E1 and 05-H1, H2 a; note §8 l.1171 | **Button edges in banners are below 3:1.** "Try again" on amber: border 2.83:1 (listed). The same white outline buttons on neutral-100 (02-B Keep waiting, 02-C Start again, 02-D Try again): **2.75:1, not in the §8 table**. The white fill against the banner is 1.11:1 or 1.15:1. A text button can be identified by its label under WCAG 1.4.11, so this isn't a strict failure. But the table is incomplete, and on amber the button is hard to spot. | Adopt the §9 `borderInput` token `#7E8783` (3.32:1 on amber, 3.22:1 on neutral-100) or a primary-700 outline. Add the neutral-100 row to §8. (WP-15 tokens) |
| T33-m3 | Minor | 01-H; D51 (l.180); §0.2 T3b-m6 row (l.51) | **01-H keeps "Talk to a person".** Catalogue §1a (l.69) says error states use "ask our team". §0.2 claims "error states already use catalogue §1a's 'ask our team' where they offer it", but 01-H, a limit state, contradicts that. 02 and 03 already say "Ask our team". | Use "Ask our team" on 01-H (it is an error state, not C8's header), or correct the §0.2 claim. (WP-17) |
| T33-m4 | Minor | D48 (l.177), 05-J; API v1.1 §2.10 l.238, P7 l.376, §9 item 2 | **Where TURN notices show: the design and the API disagree.** API v1.1 sends a TURN-scope KILL_SWITCH from Change (P7) with `presentation` BANNER, and WP-17 renders "notices by `presentation`". The boards draw 05-J ("chat or Change turn") as a bubble in the chat log. T-033's proposal 5 / Q25 asks for CHAT_REPLY, but v1.1 merged with BANNER. D48 also says "amber bubbles", while 05-D is a neutral banner. | CEO decides before WP-17: CHAT_REPLY for TURN notices on P5 and P7 in the API, or a banner for P7 in D48 and 05-J. Make D48 match 05-D. (WP-17) |
| T33-m5 | Minor (catalogue owner; T-035 cross-check) | `hdl_lowest_cost.v2` (catalogue l.188), drawn on 03, 05 and 08 | **Reading grade above 8.** My heuristic gives 8.9 with the slot removed and 10.2 with "Hospital C:" filled; T-033 got 9.1 and T-032a about 10. That is above handbook §3 rule 6 and catalogue v1.3's own "≤ 8" rule. T-033 drew it word for word, as required, and proposed a fix. Strictly this misses a §3 rule; I rate it Minor because Flesch-Kincaid is noisy on a single 9–11-word headline and a one-word fix exists. | Catalogue v1.5: "{{hospital:H}}: the lowest cost estimate of the options we suggested" (7.6 on my measure; T-033's proposal 3) |
| T33-m6 | Minor (there since T-003b) | 07-E step 2 and 09-P4; note §7.4 l.810 | **"We send your request. Hospitals reply with written estimates."** This states hospital replies as fact. We can ask, but we can't promise them (status honesty). | "We send your request and ask the hospitals for written estimates." (WP-17) |
| T33-n1 | Nit | Note §4 streaming table, `done` and 429 rows (l.241, l.243) | It doesn't list API v1.1's `done` reasons FALLBACK (→ 05-K) and SCREENED. The UI fills `[PLAN_LIMIT]` from the 429 body's `limit_value` (API §2.6 v1.1), not from "config". | Align with API v1.1 |
| T33-n2 | Nit | 05 main | "Showing 5 of 10 items." is chrome that isn't in §7.4. | Add it to §7.4 |
| T33-n3 | Nit | Note §5.2 l.296 | The COORDINATOR_FALLBACK trigger lists "API error", meaning the model call. A WP-17 reader may take it for the stream `error`. The board 06 annotation is clearer ("the model call times out or fails"). | Use the annotation's words |

Process note (no severity): T-033 itself reports that it listed folder names in the shared scratchpad, outside the MedJourney folder (handbook §4). It read no file content there, and stopped.

## 2. T-034: agent drafts and visit sheet

### 2.1 Sources checked (WebFetch, 24 Dec 2026)

No site blocked access or failed a certificate check. No curl, no `allowed_domains`, and nothing worked around.

| # | Source | Claim in T-034 | Result |
|---|---|---|---|
| 1 | fcmtravel.com …/our-locations/india | Head office in Mumbai; Kolkata office; Corporate Traveller for SMEs; `info@in.fcm.travel` | **Supports** (the Marol address isn't labelled head office, but the page says "headquartered in Mumbai") |
| 2 | fcmtravel.com …/our-locations/kenya | FCM Kenya "headquartered in Westlands, Nairobi", through Charleston Travel; 24/7 | **Partly.** The partnership and 24/7 are supported. "Headquartered in Westlands" is said of **Charleston Travel**; FCM Kenya's address is "Muthangari Drive, off Waiyaki Way" (T34-m3) |
| 3 | thomascook.in/corporate-travel | SMEs among client sectors; 24x7 desk; Corporate Travel only in Pune, Lucknow, Ahmedabad, Hyderabad; no IATA | **Supports** |
| 4 | stores.thomascook.in …/kolkata | 10 Kolkata stores tagged "Flights, Hotels, Forex & Holidays" | **Supports** |
| 5 | thomascook.in/contact-information | Marathon Futurex, Lower Parel; not labelled | **Supports** |
| 6 | thomascook.in/contact-us | `enquiry@thomascook.in` is the "General enquiries" address | **Partly.** The address is there, but under "Thomas Cook India Ltd. (Registered Office/Head Office/Corporate Office)". "General enquiries" doesn't appear (T34-m2) |
| 7 | ls.balmerlawrie.com MSME portal release | Launched 6 Mar 2026 at Kolkata; for MSMEs; no IATA | **Supports** |
| 8 | balmerlawrie.com/contact-us | 21 Netaji Subhas Road; COO [Travel] role; Mumbai named with no address | **Supports** |
| 9 | akbartravels.com …/akbar-travels-mumbai | "one of 57 IATA approved branch"; Akbar Bhavan; `headoffice@` | **Supports** |
| 10 | newzealand.com … pristine-travel-pvt-ltd | IATA code 143 5398 6; incorporated 1997 | **Supports** |
| 11 | amadeus.com … riya … ndc | 21 Jul 2021; Riya Connect for agents in the USA, Canada and India | **Supports** |
| 12 | wbxpress.com WB holidays 2027 | Netaji Sat 23 Jan; Republic Day Tue 26 Jan; Saraswati Puja Thu 11 Feb; No. 4418-F(P2) | **Supports** |
| 13 | officeholidays.com Maharashtra 2027 | No Shivaji Jayanti row | **Supports** the sheet's "sources disagree" ([VERIFY] stays) |
| 14 | equitybulls.com 379557 | 25 Nov 2026; "10 locations in the city and 11 across the State" | **Supports** |

### 2.2 Brief checks

| Check | Result | Evidence |
|---|---|---|
| No prices, volumes, launch dates, patient data in any email | **Pass** | Script scan of every [SEND] block (currency, %, lakh/crore, "N patients/journeys", "launch in/by"): 0 hits. The emails describe the service ("a patient and one or two attendants, some needing wheelchair assistance"), not people. README §7 keeps the Outreach Pack §3 volume answer for calls only, labelled "a goal, not a forecast" [E], which T-034's acceptance criteria allow |
| Honest pre-launch and incorporation wording | **Pass** | Every first email: "being set up in India", "We're pre-launch and have no travellers yet", and "[Keep while FA-5 is open] MedJourney is not yet incorporated" with an [Only once true] swap. Nothing implies existing patients or partners; no hospital is named |
| Gates FA-1 and FA-2 stated | **Pass** | README banner, §2 and §5; the banner of every draft (01–04). FA-5 and the business email are in §2 |
| Word counts | **Pass**, matching the author | Bodies: 01 = 166, 02 = 167, 03 = 169, 04 = 130 + hook (149, 155, 159), or 157/164/170 with each reserve's added sentence. All ≤ 180. (T-034's "137 before the hook" counts the 7-word `[HOOK: …]` placeholder.) Follow-ups: 64, 65, 64. LinkedIn: 183 and 190 characters with a 10-character name |
| No hype words | **Pass** | Hype words appear only in the source notes and in the README's "don't use" rule ("oldest IATA accredited", "one of India's largest", both deliberately left out of the emails) |
| Nothing presented as verified | **Pass** | Every agent is CANDIDATE with "IATA status not checked". The reserve hooks attribute IATA wording to the agent's own page or listing. The visit sheet calls every hospital and partner CANDIDATE |
| Visit-sheet dates vs F-17 | **Pass** | Mumbai Tue 9 – Fri 19 Feb 2027; travel Mon 8 Feb; home Sat 20 Feb. 107 weekday claims across the five files: 0 wrong. Working days recomputed: A = 8, B = 10, C = 14 (with Republic Day out), short A = 5; trip A 3.7 weeks; reply gaps 20–22 and 13–15 days, all as stated |
| Proposed Kolkata window vs batch-1 (18 Jan – 7 Feb placeholder) | **Pass with a gap** | §1.2 states the placeholder correctly, asks for a decision by Mon 4 Jan, and compares A, B and C. A ends on 6 Feb, before Mumbai, with no overlap (T8-M3 still holds). The agent follow-ups already use A. **The list of edits is incomplete** (T34-m1) |
| Contact routes and personal data | **Pass** | Generic addresses only. For Balmer Lawrie: the published COO [Travel] role, with the address not copied into the files |

### 2.3 Findings: T-034

| ID | Sev | Location | Issue and evidence | Fix |
|---|---|---|---|---|
| T34-m1 | Minor | Visit sheet §1.2, option A "Edits needed" (l.24) | **The edit list for option A is incomplete.** It names batch-1 drafts 01–05 (first email and follow-up 1), batch-1 §3 and its §7 LinkedIn messages. It misses: (a) **Outreach Pack §6.2** (l.148), which drafts 03, 04 and 05 send "as written" for follow-up 1 (03 l.56, 04 l.58, 05 l.55), and which says "[18 January] to [7 February]"; (b) the Manipal follow-up 2 note (04 l.60), "By then you're in Kolkata", on Fri 22 Jan, which is false under A; (c) the internal "avoids the Kolkata visit (18 Jan – 7 Feb)" rows in drafts 01, 02 and 06–08. T-034's report lists pack §6.2, but the sheet the founder works from doesn't. | Add (a) to (c) to §1.2's list |
| T34-m2 | Minor | 02 "To" row (l.9); README §4 (l.61) | `enquiry@thomascook.in` is described as the "General enquiries" address. The page has no such label: the address sits in the "Registered Office/Head Office/Corporate Office" block at Marathon Futurex. The hook note (l.51) says no company page labels the Mumbai address, but this one calls it the head office. The email's "offices in Mumbai" stays true. | Correct the label. Optionally write "your head office in Mumbai" |
| T34-m3 | Minor | 01 hook table, Kenya row (l.46) | The table quotes FCM Kenya as "headquartered in Westlands, Nairobi". The page says that of Charleston Travel Ltd and lists FCM Kenya at "10th Floor, Muthangari Drive, off Waiyaki Way". The email's "FCM Kenya is based in Nairobi" is still supported. | Fix the quote and its attribution |
| T34-m4 | Minor | README §3 (l.52); visit sheet §2.3 (l.66), §7.1 Fri 29 Jan (l.251) | **The decision day is too early for the reserves.** "Decide primary and backup by Fri 29 Jan", but reserves triggered on Thu 21 Jan get their follow-up on Thu 28 Jan, with calls "late January, or in person". A reserve can't send a written IATA code and terms by the 29th. | Say the backup may be decided after the visits if reserves are in play, or trigger the reserves with the follow-ups (Tue 19 Jan) |
| T34-m5 | Minor | README §7 (l.119) | "We show patients our own fee openly" describes a practice that isn't running yet: we have no patients (pre-launch; the same pattern as T8-m2). | "We'll show patients our fee openly." |
| T34-n1 | Nit | 03 first email (l.25) | "In March you launched…" lands in January 2027, about March 2026. | "In March 2026" or "Last March" |
| T34-n2 | Nit | 01 l.70, 03 l.69 | The longest-name figure is off by one. 27 (01/02) and 20 (03) characters give exactly 200, not "under 200"; the strict figures are 26 and 19. | Say "200 or fewer", or use 26 and 19 |
| T34-n3 | Nit | Visit sheet §5 (l.209) | The pass rule is cited as "PRD Appendix F.3". PRD-5 §F has no F.3 and no 3-of-5 rule: the rule is in Outreach Pack §9, which repeats the same stale reference. | Cite pack §9 |

## 3. Counts

| | Blockers | Majors | Minors | Nits |
|---|---|---|---|---|
| T-033 | 0 | 1 | 6 | 3 |
| T-034 | 0 | 0 | 5 | 3 |
| **Total** | **0** | **1** | **11** | **6** |

## 4. What I ran

All scripts and outputs are in `/private/tmp/claude-501/s/959422295605/scratchpad/T-036/` (`scripts/`, `out/`, `canvas/`, `before/`). Stdlib Python only: no packages, model or API calls. The network was used only for the 14 WebFetches above.

| Script | What it does | Counts |
|---|---|---|
| `catalogue.py` | Parses catalogue v1.4 (§1 to §6, inline lists and tables) and the C8 v0.2 microcopy | 254 rows, 227 IDs (27 ntc, 13 err, 19 chips, 23 asm × 2, …); 20 C8 rows |
| `boardtext.py` | Board product text: skips `data-spec` annotations, style, script and svg | Library |
| `check_copy.py` | Board segments vs the catalogue and C8 (typed slots, joined spans); deck §7.1/§7.2 vs masters; deck ↔ boards; near-miss and partial-copy scans | 1,307 units, 674 catalogue or C8; 131 + 11 IDs; deck 171/171; 0 missing from the deck; 6 near-miss hits / 4 strings; 8 partial copies; 0 altered lines |
| `chrome_check.py` | Uncovered text vs note §7.3/§7.4 and the illustrative values | 330 distinct; 289 listed; 41 not listed: 34 Bengali (out of scope), "English · বাংলা", 2 split artefacts, 2 punctuation, the 07 "Next screen" placeholder card (2), and "Showing 5 of 10 items." (T33-n2) |
| `promise_scan.py` | Promise and banned-phrase patterns over product text | 24 promise units, all with a record or conditional/no time; 0 banned |
| `newtext.py` | Product strings before (T-031 copies, `1798051985-eec2`) vs after | 42 new, 38 gone; every string retired in note §7.8 is among the gone |
| `grade_hype.py` | Flesch-Kincaid (my own syllable heuristic) and hype list | Chrome: 6 strings, max 5.7. Catalogue: 19 strings, 1 over 8 (`hdl_lowest_cost.v2`). Hype: 0 |
| `contrast.py` | Colours before and after; WCAG ratios | 18 → 18, 0 new; 20 pairs plus 3: T-033's 17 values reproduced; extra 2.75:1 on neutral-100 |
| `banner_icons.py` | Icon plus words on every status or alert banner | 27 banners, 0 without an icon |
| `layout_check.py` | `canvas.json` frames vs root sizes; overlaps | 11/11 sizes match; 0 overlaps |
| `margin_price_scan.py` | Margin words, currency figures, real names in product text | 2 units, both "At cost plus our margin"; 0 figures, 0 real names |
| `t034_counts.py` | Email body, follow-up and LinkedIn counts; hype, price, volume and launch scans | 7 bodies plus 3 notes, all as the author stated; 0 hits in emails |
| `t034_dates.py` | Weekdays and working-day arithmetic | 107 claims, 0 wrong; A/B/C = 8/10/14 |
| `out/web_checks.txt` | 14 source fetches | 12 support, 2 partly, 0 blocked |

## 5. Cross-check with the authors' reports (read after my own work)

- **T-033.** The report agrees with my findings on:
  - the copy figures (160/160, 11/11, 131 IDs, 132 including `chip_visa_lead_not_met.v2`, which has the same words as D4);
  - the contrast fail;
  - `hdl_lowest_cost.v2`;
  - the missing render check.

  It flagged the Notice 5 card itself (my T33-m1). It did not flag T33-M1 (the call button), T33-m3 (01-H), the neutral-100 button edges (T33-m2) or the BANNER conflict with API v1.1 (T33-m4). API v1.1 changed after T-033's note was written.
- **T-034.** The counts, sources and dates agree with mine. The report reported no blocked sites, and I found none either. Its proposed change 1 already lists pack §6.2, but the visit sheet doesn't (T34-m1). The two partly-supported source notes (T34-m2, m3) aren't mentioned.

## 6. Report (handbook §7)

The brief allows me to write this review file only, so this section stands in for `ops/reports/T-036.md`. No separate report file was written.

```
REPORT T-036: QA of T-033 (design pass) and T-034 (agent drafts, visit sheet)
Status: DONE
Summary: T-033 PASS WITH FIXES: copy word for word (deck 171/171; boards fully in the deck), T3b-M1 and all 8 T-003b Minors/nit
  closed or answered, no promise on errors or TURN notices, no margin figure, no new colour. One Major from T-003b: the emergency
  call button lacks "in India" (T33-M1), fix before WP-17. T-034 PASS WITH FIXES (Minors only): 14 sources checked, 12 support
  and 2 have mislabelled notes; counts, gates, honesty and dates are right. Sendable after FA-1, FA-2, the Kolkata window and
  about 20 minutes of fixes.
Files: ops/reviews/T-036-review.md (new). Scripts and outputs in the session scratchpad, T-036/.
Acceptance criteria: each item has a verdict and evidence (§1.1–§1.2, §2.1–§2.2): met. Counts for every script (§4): met.
  Scripts and outputs kept in the scratchpad: met.
Decisions I made: PASS WITH FIXES for both, since no Blocker was found; T33-M1 rated Major although it predates T-033 (the
  v1.4 one-number rule makes it wrong now); T33-m5 rated Minor although it misses handbook §3 rule 6 (noisy heuristic, owner's text).
Open questions: (1) CEO: TURN-notice presentation, CHAT_REPLY vs BANNER (T33-m4), before WP-17. (2) Founder: the Kolkata window
  by Mon 4 Jan, with the full edit list (T34-m1). (3) Catalogue owner: a ui_* label for the emergency call button (T33-M1),
  and the hdl_lowest_cost.v2 wording (T33-m5).
Risks and caveats: the boards were not rendered (FA-11). Reading grades are heuristic. Bengali not reviewed (FA-8). Web facts
  can change before 11 Jan (README §5 re-check rule). C-33, named in the brief, does not exist in DECISIONS.md.
Verification done: §4 (13 scripts, 14 fetches); sha256 provenance of every board; weekday arithmetic.
Suggested next tasks: a fix pass of T33-M1 and T33-m1–m4, m6 on the canvas and in the note before WP-17; T-034 owner applies
  T34-m1–m5; catalogue v1.5 picks up T33-m5 and the T33-M1 label.
```
