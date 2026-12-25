"""T-033: design note v1.1 -> v1.2 (Sprint-1/design/planner-ux-notes.md).

Applies the T-033 changes as exact, counted replacements on the v1.1 text (saved first as
../checks/planner-ux-notes.v1.1.md), and drops in the copy-deck tables generated from the
board scan (../checks/deck_7_1_7_2.md). Run once from a v1.1 copy; re-runnable from that copy.
"""
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
NOTE = os.path.abspath(os.path.join(HERE, "..", "..", "..", "..", "Sprint-1", "design", "planner-ux-notes.md"))
V11 = os.path.join(HERE, "..", "checks", "planner-ux-notes.v1.1.md")
DECK = os.path.join(HERE, "..", "checks", "deck_7_1_7_2.md")
VERSION_BEFORE = "1798094387-a584"
VERSION_AFTER = sys.argv[1] if len(sys.argv) > 1 else "PENDING"


def rep(s, old, new, count=1):
    n = s.count(old)
    if n != count:
        raise SystemExit(f"expected {count} x {old[:100]!r}, found {n}")
    return s.replace(old, new)


def between(s, start, end, new):
    i = s.index(start)
    j = s.index(end, i)
    return s[:i] + new + s[j:]


if not os.path.exists(V11):
    open(V11, "w", encoding="utf-8").write(open(NOTE, encoding="utf-8").read())
s = open(V11, encoding="utf-8").read()
deck = open(DECK, encoding="utf-8").read()

# ------------------------------------------------------------------ header
s = rep(s, "# AI Trip Planner: UX flow, states and copy (T-003, copy pass T-003b)",
        "# AI Trip Planner: UX flow, states and copy (T-003, copy passes T-003b and T-033)")
s = rep(s, "Sprint 1 design (T-003) · Sprint 2 copy pass (T-003b) · **v1.1** · Thu 24 Dec 2026 · Owner: mj-product-designer (AI agent)\n"
           "**Readers:** the agent who builds the planner UI (WP-17), mj-ai-engineer (catalogue owner, C-10), mj-qa-engineer (T-013), mj-ceo.\n"
           "**Canvas:** https://claude.ai/artifact/NNaaptwS7khQq1qgK4ZJhU (private to the owner; section \"Sprint 1 · AI Trip Planner: full flow and states (T-003, copy pass T-003b)\"). Canvas version after this pass: `1798051985-eec2`.",
        "Sprint 1 design (T-003) · Sprint 2 copy pass (T-003b) · Sprint 3 design pass (T-033) · **v1.2** · Thu 24 Dec 2026 · Owner: mj-product-designer (AI agent)\n"
        "**Readers:** the agent who builds the planner UI (WP-17), mj-ai-engineer (catalogue owner, C-10), mj-tech-lead (API contract, T-032b), mj-qa-engineer (T-036), mj-ceo.\n"
        f"**Canvas:** https://claude.ai/artifact/NNaaptwS7khQq1qgK4ZJhU (private to the owner; section \"Sprint 1 · AI Trip Planner: full flow and states (T-003, copy passes T-003b and T-033)\"). Canvas version after this pass: `{VERSION_AFTER}` (before: `{VERSION_BEFORE}`).")
s = rep(s, "> **Where the words come from.** Every notice, warning chip, assumption badge and sentence, missing-information line, option label and headline, \"Why this?\" line, visa line and display string on the boards is **catalogue v1.3** text",
        "> **Where the words come from.** Every notice, error and limit state, warning chip, assumption badge and sentence, missing-information line, option label and headline, \"Why this?\" line, visa line, progress label and display string on the boards is **catalogue v1.4** text")
s = rep(s, "**counsel review pending**, and the boards say so. `[REPLY_TIME]` is shown as \"within 2 business days\" (F-15).",
        "**counsel review pending**, and the boards say so. The health reminder is the catalogue's interim text `ntc_health_detail_reminder.v2` (C-28), not C8's. `[REPLY_TIME]` is shown as \"within 2 business days\" (F-15), and only where a record is written.")
s = rep(s, "Contents: 0 What changed in v1.1 · 1 Boards",
        "Contents: 0 What changed (v1.2, v1.1) · 1 Boards")

# ------------------------------------------------------------------ §0
V12 = """## 0. What changed

### 0.1 v1.2 (T-033 design pass, 24 Dec 2026)

T-033 brings the boards and this note in line with contracts and catalogue v1.4 (T-032a, merged 24 Dec, C-32), so the agent who builds WP-17 copies screens that match what the code renders. Layout, components and tokens are unchanged: copy changed, states were added, frames grew.

| Finding or decision | What changed | Boards |
|---|---|---|
| **T3b-M1** (a non-retryable error promised a reply) | A stream `error` stores nothing, so it never routes to 06 Notice 5. 02-E now shows E1 (retryable: `err_retryable.v1`, Try again) and E2 (not retryable: `err_not_retryable.v1`, no button, no promise). 05-H2 shows the same pair in chat, plus the 429 limit. 06-N5 is redrawn: a and b are PLAN scope only (a stored COORDINATOR_FALLBACK version backs "our team will prepare"), and a new panel c shows what a stream error shows instead | 02-E, 05-H2, 06-N5 |
| **T3b-m1**, PC-6 (C-28, C-32) | Board 05: after the chat change, the changed option's tab reads "Changed by you · Hospital B" and its headline is `hdl_custom.v1` "Hospital B: your changed plan". New state 05-I shows the three labels after a change, Earliest dates and Lowest estimate on `hdl_*.v2` | 05 main, 05-I |
| PC-6 headlines | `hdl_earliest.v2` and `hdl_lowest_cost.v2` ("of the options we suggested") on every option card | 03, 05-I, 08 |
| PC-4 change-turn replies | 05-D is NO_ALTERNATIVE (`ntc_no_alternative.v1`); 05-H1 is CHANGE_FAILED (`ntc_change_failed.v1`) | 05-D, 05-H1 |
| PC-5 TURN scope | New 05-J (`ntc_kill_switch_turn.v1`) and 05-K (`ntc_coordinator_fallback_turn.v1`) in the chat log. No promise: nothing is queued | 05-J, 05-K |
| Catalogue §1a error and limit states | Drawn: 01-H `err_daily_limit.v1`, 02-B `err_slow.v1`, 02-D `err_connection_lost.v1`, 02-E1/E2, 05-H2 a–c. The rest get a display rule (§4, §7.5). 02-B's "we'll send your plan by email" offer and its button are gone: nothing would store or send the plan | 01, 02, 05 |
| "Fee not known yet" (D31; catalogue §6 `cst_fee_not_known.v1`) | Every visa row with an unknown fee shows "Fee not known yet" with plain "Not in totals" under or beside it. The VISA_FEE_UNKNOWN badge leaves the row (one chip per meaning, D33) and stays in What we assumed | 02, 03 (cards, compare table, K), 04 (timeline, cost table), 08 |
| **T3b-m4** always-shown assumptions | Board 03's What we assumed shows the always-shown codes first, in catalogue order (here VISA_FEE_UNKNOWN, HOSPITAL_PRICE_UNKNOWN, HOSPITAL_PRICE_INDICATIVE, CARE_TO_BE_CONFIRMED), then RenderedPlan order. CARE_TO_BE_CONFIRMED (this plan has home physio) was behind Show all before; HUB_FROM_COUNTRY_CONFIG moves there | 03 |
| **T3b-m2** interim health reminder | 05-G and 06-N9 draw `ntc_health_detail_reminder.v2`, tagged "Interim text: catalogue v2 until counsel settles one text (C-28)" | 05-G, 06-N9 |
| `ui_*` shared strings (catalogue §6) | "AI draft, not confirmed" (comma, `ui_ai_draft_label.v1`) wherever the label shows; on 04 and 08 it now sits on its own line above the disclaimer. The other `ui_*` strings were already word for word and now count as catalogue text | 02, 03, 04, 05, 08, 10 (English twin) |
| C-12, C-30 (catalogue v1.4 declined the margin line as untrue today) | "Our margin is shown on every line of your quote." removed. Request hand-off: step 3 reads "Every line shows the price and who you pay."; the travel line reads "At cost plus our margin". No margin promise is left on the boards (D44) | 04, 07, 09 |
| **T3b-m7** | "We check every hospital at the source, and again every 6 months." → "We check every hospital at the source." | 04-B |
| **T3b-n1** | The companions helper "Usually up to 2 companions can come with you." is removed: the limit depends on the nationality and is [VERIFY]. 01-D shows `chip_attendant_limit_exceeded.v1` when the count passes it | 01, 08 |
| T3b-m3 | D32 is a renderer rule (`rendered.warnings[].shown`). 04-D's note and §4 say so; nothing drawn changes | 04-D |
| T3b-m5 | Rule: every required confirmation goes under Still to be confirmed, in RenderedPlan order (§4; 04 build note) | 04 |
| Progress label keys | Settled (T-005 §5.1; catalogue `prg_*.v1`). 02's build note and §4 say so | 02 |
| Canvas layout | Frames grown to fit, by estimate (not rendered, §12): 02 3400 → 3580, 03 5520 → 5600, 04 6380 → 6480, 05 3600 → 4420. Board 07 moved down 80 px (140 px below 03); boards 08–10 moved down 820 px (120 px below 05); the teal "how to read" sticky moved 100 px down (120 px below 04) and now names T-033. Board 06 keeps its size: its row height is set by notice 6 | index |

Strings retired or changed in T-033: §7.8.

### 0.2 Minors T3b-m2 to T3b-m7 and T3b-n1 (QA T-031)

| ID | Closed how |
|---|---|
| T3b-m2 | **Closed.** Interim rule: `ntc_health_detail_reminder.v2` ships until counsel settles one text (C-28; catalogue §1). The boards now draw it; C8 v0.2's `c8.health_reminder` must not ship in its place. The single text (§6.2) becomes `.v3` only after counsel agrees |
| T3b-m3 | **Closed.** D32 is a renderer rule (catalogue §2, PC-2): the second chip arrives in `rendered.warnings[]` with `shown: false`. The UI draws only chips with `shown: true` and never decides D32 itself |
| T3b-m4 | **Closed.** The always-shown rule is drawn on 03 and written in §4. **The six codes: confirmed.** One proposal for v1.5: add VISA_FEE_GRATIS_AIR right after VISA_FEE_UNKNOWN, because a visa fee shown as zero that we still have to check is a money disclosure. A plan has one nationality, so one visa-fee basis: it never shows together with VISA_FEE_UNKNOWN, and the first six still hold every always-shown code [H]. PROTOCOL_DURATIONS is for the clinical review to decide (T-032a Q5) |
| T3b-m5 | **Closed.** Generic rule in §4: every `required_confirmations[]` entry (`rc_*.v1`) goes under Still to be confirmed, in RenderedPlan order. That covers `rc_frro_registration.v1` and `rc_flight_details_for_pickup.v1` |
| T3b-m6 | **Answered, no change now.** The header and notices keep C8 v0.2's "Talk to a person". Renaming it "Ask our team" stays a C8 v0.3 proposal for counsel (Q16b). Error states already use catalogue §1a's "ask our team" where they offer it |
| T3b-m7 | **Closed.** Softened to "We check every hospital at the source.", which the claims register covers. Landing copy §10 makes the same six-month claim ("we check them again every six months"): flagged to the CEO (Q22) |
| T3b-n1 | **Closed.** Helper removed; the catalogue chip carries the limit when it applies |

### 0.3 v1.1 (T-003b copy pass)

"""
s = rep(s, "## 0. What changed in v1.1 (T-003b copy pass)\n\n", V12)
s = rep(s, "### 0.1 Minors T03-m1 to T03-m7", "#### Minors T03-m1 to T03-m7 (v1.1)")

s = rep(s, "| Minors **T03-m1 … m7** | All fixed or answered (§0.1). | — |", "| Minors **T03-m1 … m7** | All fixed or answered (table below). | — |")
s = rep(s, "### 5.2 New and redrawn states in T-003b (brief item 4), with trigger codes", "### 5.2 New and redrawn states (T-003b brief item 4; T-033 rows marked), with trigger codes")

# ------------------------------------------------------------------ §1 boards
B1_OLD_START = "| # | Board (canvas file) | Frame now | T-003b changes |"
B1_NEW = """| # | Board (canvas file) | Frame now | T-033 changes (v1.2) |
|---|---|---|---|
| 01 | Intake and planner notice (C8) · `Planner-01-Intake` | 1440 × 3700 (unchanged) | 01-H `err_daily_limit.v1`, no Sign up button; companions helper removed (T3b-n1) |
| 02 | Staged progress and streaming · `Planner-02-Progress` | 1440 × 3580 (was 3400) | 02-B `err_slow.v1`, no email offer; 02-D `err_connection_lost.v1`; 02-E split into E1 (retryable) and E2 (not retryable, no promise; T3b-M1); visa row "Fee not known yet"; AI label; label keys settled |
| 03 | Options comparison · `Planner-03-Options` | 1440 × 5600 (was 5520) | `hdl_*.v2` headlines; "Fee not known yet" in cards, compare table and K; always-shown assumptions (T3b-m4); AI label |
| 04 | Plan detail, costs and "Why this?" · `Planner-04-Plan` | 1440 × 6480 (was 6380) | "Fee not known yet" in the timeline and cost table; margin line removed (C-12); 04-B source-check line softened (T3b-m7); AI label on its own line; D32 and required-confirmation notes |
| 05 | Chat, lock and regenerate · `Planner-05-Refine` | 1440 × 4420 (was 3600) | CUSTOM tab and headline; 05-D NO_ALTERNATIVE; 05-G catalogue v2 reminder; 05-H1 CHANGE_FAILED; new 05-H2 errors and 429, 05-I labels after a change, 05-J kill switch (TURN), 05-K fallback (TURN) |
| 06 | Notices · `Planner-06-Notices` | 1440 × 3500 (unchanged) | Notice 5 redrawn: a and b PLAN scope only; new c (a stream error: no notice, no promise); notice 9 catalogue v2 |
| 07 | Save, sign-up and "Request this journey" · `Planner-07-Save-Request` | 1440 × 3100, moved to y 8220 | Margin promise removed from step 3 and the travel line (C-12) |
| 08 | Phone 360: intake to plan · `Planner-08-Phone-A` | 1712 × 3260, moved to y 12340 | Same changes as 01, 03 and 04 at 360 px |
| 09 | Phone 360: "Why this?", chat, notice, request · `Planner-09-Phone-B` | 1712 × 2150, moved to y 12340 | Same changes as 07 |
| 10 | Bengali sample (360) · `Planner-10-Bengali` | 1440 × 2250, moved to y 12340 | English twin: AI label. Bengali unchanged (UNREVIEWED, FA-8) |

"""
s = between(s, B1_OLD_START, "Links: `https://claude.ai", B1_NEW)
s = rep(s, "The Sprint 0 boards (\"Planner: options and plan\", \"Planner: phone\"), the homepage and the design-system board are unchanged (same sha256 before and after).",
        "The Sprint 0 boards (\"Planner: options and plan\", \"Planner: phone\"), the homepage and the design-system board are unchanged (same sha256 before and after T-033). T-003b's frame history is in §0.3.")

# ------------------------------------------------------------------ §2 flow
s = rep(s, """Kill switch, or validation fallback with the answers stored ─► 06 Notice 5 (our team prepares the plan, [REPLY_TIME])
Non-retryable error with nothing stored ─► 02 State E without the retry button: an error state that makes no reply promise (T-005 §5; CEO fix for T-031 T3b-M1)""",
        """Kill switch or model fallback at create or recompose, answers stored (scope PLAN) ─► 06 Notice 5 a/b (our team prepares the plan, [REPLY_TIME])
Kill switch or fallback in a chat or Change turn (scope TURN) ─► 05-J / 05-K (plan saved as it is; no promise)
05 Change or chat change ─► changed option becomes CUSTOM (05 main, 05-I) · no fit 05-D (NO_ALTERNATIVE) · fails 05-H1 (CHANGE_FAILED)
Stream error, nothing stored ─► retryable 02-E1 / 05-H2 a (Try again) · not retryable 02-E2 / 05-H2 b (no retry, no promise) · 429 01-H / 05-H2 c""")

# ------------------------------------------------------------------ §3 decisions
s = rep(s, "New decisions in T-003b (the CEO may confirm or change any of them):",
        "Decisions from T-003b (D29–D43), with their v1.2 status where it changed: D31 is now a catalogue rule (`cst_fee_not_known.v1`) and the row no longer carries the badge (D50); D32 stands as a renderer rule; D36 stands (T3b-m6); D37 is superseded by D44, D39 by D45, D40 by D46.\n\n"
        "New decisions in T-003b (the CEO may confirm or change any of them):")
D_NEW = """
New decisions in T-033 (the CEO may confirm or change any of them):

| # | Decision | Why |
|---|---|---|
| D44 | No margin line anywhere until the founder sets a margin policy. "Our margin is shown on every line of your quote." is removed (04); the request hand-off's step 3 and travel line lose their per-line margin promise; "At cost plus our margin" stays as the pricing model, with no figure | Catalogue v1.4 declined the line as untrue today (C-12, C-30). Q20 asks the founder to confirm the remaining wording |
| D45 | The health reminder drawn is `ntc_health_detail_reminder.v2`, tagged "interim" | C-28: what is drawn is what ships (T3b-m2) |
| D46 | What we assumed: the always-shown codes first, in catalogue order, then RenderedPlan order, six in all before Show all. The list has six codes, so none of them is ever hidden | Catalogue §3 (T3b-m4) |
| D47 | On board 05 the CUSTOM headline sits in the option header row (chip, headline, AI label, version), so the main state gains no height. Tabs read "[label chip] · [hospital]" | PC-6; no new component |
| D48 | TURN-scope notices and change-turn replies are drawn in the chat log as amber notice bubbles with an icon (pause for KILL_SWITCH, info otherwise), not as page banners. No "Your plan has not changed." line goes under them: their own text says it | They answer the turn (catalogue §1, "change-turn replies"); status by icon and words |
| D49 | A stream error is not a notice. 02-E and 05-H2 show catalogue §1a text. With `retryable: false` there is no Try again and no other promise; the header's "Talk to a person" stays the way to reach us | T3b-M1; T-005 §5 |
| D50 | Visa row with an unknown fee: "Fee not known yet" in the price slot, plain muted "Not in totals" with it; the badge lives in What we assumed | Catalogue §6 (proposal 3 adopted); D33 one chip per meaning |
| D51 | 01-H keeps only "Talk to a person". The Sign up button is gone, because the catalogue text says the limit is per day | `err_daily_limit.v1` |
| D52 | The board-05 error panels are named 05-H1 (CHANGE_FAILED, offline) and 05-H2 (errors, 429), so the catalogue's and the API's "05-H" covers both | Catalogue §1a and API §5 say 05-H |
"""
s = rep(s, "| D43 | \"Why this?\" lines are `why_*.v1` only. Lines with no template (\"Fits the budget you gave\", \"Its price range came from the hospital in writing\") are removed; NONSTOP_FLIGHTS waits for its route slot format. | C-18 and the unsupported-claims gate (README §5.4) |\n",
        "| D43 | \"Why this?\" lines are `why_*.v1` only. Lines with no template (\"Fits the budget you gave\", \"Its price range came from the hospital in writing\") are removed; NONSTOP_FLIGHTS waits for its route slot format. | C-18 and the unsupported-claims gate (README §5.4) |\n" + D_NEW)

# ------------------------------------------------------------------ §4 build rules
s = rep(s, "| EARLIEST | Earliest dates | {{hospital:H}}: the earliest planned dates of these options |\n| LOWEST_COST | Lowest estimate | {{hospital:H}}: the lowest estimated total of these options |",
        "| EARLIEST | Earliest dates | {{hospital:H}}: the earliest planned dates of the options we suggested (`hdl_earliest.v2`) |\n| LOWEST_COST | Lowest estimate | {{hospital:H}}: the lowest estimated total of the options we suggested (`hdl_lowest_cost.v2`) |")
s = rep(s, "The selected option uses the teal chip and a 2 px teal border. Show options in generator order; never re-rank in the browser.",
        "The selected option uses the teal chip and a 2 px teal border. Show options in generator order; never re-rank in the browser.\n\n"
        "**Labels after a change (PC-6, contracts §7.2).** Show the `label_code` and rendered headline that each `option` event carries. A changed Balanced, Earliest dates or Lowest estimate option arrives as CUSTOM (\"Changed by you\", `hdl_custom.v1`) with no superlative \"Why this?\" line; the others keep theirs. A lock alone changes no label; Undo restores the parent's labels. Never relabel in the browser (05 main, 05-I).")
s = rep(s, "Local currency: \"About [LOCAL RANGE] at today's rate\" (chrome, §6.3 proposal 4).",
        "Local currency: \"About [LOCAL RANGE] at today's rate\" (`ui_local_estimate.v1`).")
s = rep(s, "Fee not known (C-06 C1): \"Not in totals\" + the VISA_FEE_UNKNOWN badge (D31).",
        "Fee not known (C-06 C1): cost text \"Fee not known yet\" (`cst_fee_not_known.v1`, never \"Awaiting quote\") and plain \"Not in totals\" (`prc_not_in_totals.v1`); the VISA_FEE_UNKNOWN badge sits in What we assumed (D50).")
s = rep(s, "They wrap (radius 10), never truncate. One chip per meaning per item (D32, D33).",
        "They wrap (radius 10), never truncate. One chip per meaning per item (D32, D33). Draw only `rendered.warnings[]` entries with `shown: true`: D32 and the VISA_LEAD_NOT_MET rule are renderer rules (catalogue §2), so the browser never filters chips itself.")
s = rep(s, "**Assumptions and missing information:** one outlined badge plus its sentence per assumption code (`asm_*.v2`), in RenderedPlan order; one `mis_*.v1` line per missing field.",
        "**Assumptions and missing information:** one outlined badge plus its sentence per assumption code (`asm_*.v2`). **Always shown first, in this order, when present** (catalogue §3, T3b-m4): PLANNING_BUFFER_NOT_MEDICAL_ADVICE · VISA_FEE_UNKNOWN · HOSPITAL_PRICE_UNKNOWN · HOSPITAL_PRICE_INDICATIVE · WAVE4_BOOK_OWN_FLIGHTS · CARE_TO_BE_CONFIRMED; then the rest in RenderedPlan order, six in all before \"Show all N assumptions\" (D46). One `mis_*.v1` line per missing field.\n\n"
        "**Required confirmations (T3b-m5):** every `required_confirmations[]` entry, as its `rc_*.v1` text, under \"Still to be confirmed\", in RenderedPlan order. None is dropped or merged; that includes Foreigner registration and Flight details for your airport pickup when present.")
s = rep(s, "Clinical question, guarantee, tourism, out of scope, other person's data and the health reminder are chat replies.\n\n**Chat:**",
        "Clinical question, guarantee, tourism, out of scope, other person's data and the health reminder are chat replies. NO_ALTERNATIVE, CHANGE_FAILED and the TURN-scope KILL_SWITCH and COORDINATOR_FALLBACK texts are change-turn replies in the chat log (05-D, 05-H1, 05-J, 05-K; D48).\n\n**Chat:**")
s = rep(s, "The hotline sentence and any call button render only when a staffed line is configured (C-13, C-20). No WhatsApp or phone follow-up entry points.",
        "The hotline sentence and any call button render only when a staffed line is configured (C-13, C-20). No WhatsApp or phone follow-up entry points. A promise appears only where a record backs it: the contact form, the request (P12) or a stored COORDINATOR_FALLBACK version (PLAN scope). TURN-scope notices, change-turn replies and error states promise nothing (PC-5, T3b-M1).")
s = rep(s, "| `progress` | Tick every earlier stage and show this stage's label. `label_key` → label: `checking_hospitals` “Checking verified hospitals…” · `visa_timing` “Working out visa timing…” · `pricing` “Pricing flights and stays…” · `composing` “Putting your plan together…”. Done labels: “Checked verified hospitals in [CITY]” · “Worked out visa timing” · “Priced flights and stays” · “Plan put together”. Keys to be confirmed by T-002 (Q5). |",
        "| `progress` | Tick every earlier stage and show this stage's label. **Keys settled** (T-005 §5.1): `checking_hospitals`, `visa_timing`, `pricing`, `composing`. Show the event's `text` and `done_text` as sent (`prg_*.v1`, `[HUB_CITY]` filled): “Checking verified hospitals…” / “Checked verified hospitals in Mumbai” · “Working out visa timing…” / “Worked out visa timing” · “Pricing flights and stays…” / “Priced flights and stays” · “Putting your plan together…” / “Plan put together”. The live region announces the same text |")
s = rep(s, "| `notice` | Replace the progress card with the notice (06) |",
        "| `notice` | Replace the progress card with the notice (06). In a chat or Change turn, add it to the chat log (05-D, 05-H1, 05-J, 05-K) |")
s = rep(s, "| `done` | Remove unused skeletons; shrink progress to “Plan ready: N options.”; hide after 5 s; move focus to the H1 |",
        "| `done` | Remove unused skeletons; shrink progress to “Plan ready: N options.”; hide after 5 s; move focus to the H1. In a change turn, `no_change_reason` NO_ALTERNATIVE → 05-D; CHANGE_FAILED → 05-H1; KILL_SWITCH → 05-J (each arrives with its `notice`) |")
s = rep(s, "| `error` | `retryable: true` → 02 State E; `false` → 02 State E without retry and **no reply promise**, because nothing was stored (T-005 §5; T-031 T3b-M1). 06 Notice 5 only follows a stored COORDINATOR_FALLBACK or KILL_SWITCH version |",
        "| `error` | `retryable: true` → 02-E1 or 05-H2 a (`err_retryable.v1`, Try again); `false` → 02-E2 or 05-H2 b (`err_not_retryable.v1`): no Try again and **no reply promise**, because nothing was stored (T-005 §5; catalogue §1a; T3b-M1). 06 Notice 5 only follows a `notice` for a stored COORDINATOR_FALLBACK or KILL_SWITCH version |\n"
        "| 429 `RATE_LIMITED` | `DAILY_PLANS` → 01-H (`err_daily_limit.v1`, `[PLAN_LIMIT]` from config); `CHAT_TURNS`, `REGENERATIONS`, `BURST` → 05-H2 c (`err_rate_limited.v1`) |")
s = rep(s, "| none for 25 s (no option) or 45 s (no done) | 02 State B |",
        "| none for 25 s (no option) or 45 s (no done) | 02-B (`err_slow.v1`; Keep waiting, Stop planning; no email offer) |")
s = rep(s, "| stream drops | Retry quietly 3 times, then 02 State D |",
        "| stream drops | Retry quietly 3 times (P15), then 02-D (`err_connection_lost.v1`) |")
ERR_TABLE = """
**Error and limit states (catalogue §1a).** The API sends a code, never text (API §2.6); the UI shows these strings, word for word. None promises a reply, because nothing was stored.

| Template ID | Where | Drawn or rule |
|---|---|---|
| `err_retryable.v1` | 02-E1, 05-H2 a | Drawn; amber banner + Try again |
| `err_not_retryable.v1` | 02-E2, 05-H2 b, 06-N5 c | Drawn; amber banner, no button |
| `err_slow.v1` | 02-B | Drawn; Keep waiting, Stop planning |
| `err_connection_lost.v1` | 02-D | Drawn; Try again |
| `err_daily_limit.v1` | 01-H | Drawn; neutral banner, Talk to a person (D51) |
| `err_rate_limited.v1` | 05-H2 c | Drawn; neutral banner with a clock icon; Send works again after `Retry-After` |
| `err_list_load.v1` | W-06 | Rule: inline under the combobox, Try again |
| `err_plan_load.v1` | W-07 | Rule: banner pattern of 05-H2 a, Try again + Ask our team |
| `err_request_start.v1` | W-16 | Rule: same as W-07, in the hand-off dialog |
| `err_offline_save.v1`, `err_offline_request.v1`, `err_offline_send.v1` | W-13, W-17, W-22 | Rule: neutral offline banner (wifi-off icon), as 05-H1's offline line |
| `err_signed_out.v1` | W-23 | Rule: neutral banner + Sign in |

"""
s = rep(s, "**Components** (DS §6), as in v1 plus two chip shapes that wrap:", ERR_TABLE + "**Components** (DS §6), as in v1 plus two chip shapes that wrap:")

# ------------------------------------------------------------------ §5
s = rep(s, "| Drawn 01-G | Drawn 01 main (C8 not accepted, chat locked), 01-B (`c8.required`), 01-C (accepted); text changed: W-31 (`c8.updated`) | 01-H 3 plans a day.",
        "| Drawn 01-G | Drawn 01 main (C8 not accepted, chat locked), 01-B (`c8.required`), 01-C (accepted); text changed: W-31 (`c8.updated`) | 01-H daily limit (`err_daily_limit.v1`).")
s = rep(s, "| 02-E (retry); not retryable → 02-E without retry, no reply promise (T3b-M1) |",
        "| 02-E1 (retry); 02-E2 not retryable: no retry, no reply promise (T3b-M1) |")
s = rep(s, "| 02-B slow, 02-C stopped, 02-G done |", "| 02-B slow (`err_slow.v1`), 02-C stopped, 02-G done |")
s = rep(s, "| 03-C over budget (per option); errors → 06-N5 |", "| 03-C over budget (per option); a stored fallback → 06-N5; load error W-07 |")
s = rep(s, "| **S6 Chat, Lock, Change** (05, 09-P2) | 05 composer; 01-C greeting | W-10; 05-B | 05-H | 05-D, 05-E | 05-H | 01 main (locked until C8); 05-G health reminder; 05-F redacted; W-38 (`c8.no_files`) | Emergency → 06-N1; clinical → 06-N2; kill switch while chatting → W-11; other chat-reply notices §5.3 |",
        "| **S6 Chat, Lock, Change** (05, 09-P2) | 05 composer; 01-C greeting | W-10; 05-B | 05-H1 CHANGE_FAILED; 05-H2 errors and 429 | 05-D NO_ALTERNATIVE, 05-E | 05-H1 | 01 main (locked until C8); 05-G health reminder; 05-F redacted; W-38 (`c8.no_files`) | Emergency → 06-N1; clinical → 06-N2; kill switch while chatting → 05-J; fallback → 05-K; labels after a change → 05-I; other chat-reply notices §5.3 |")
S52_ADD = """| **T-033:** Changed option (CUSTOM) | PC-6: an option whose items changed in a user version and whose label compares the whole option | 05 main, 05-I | `lbl_custom.v1`, `hdl_custom.v1`, `hdl_earliest.v2`, `hdl_lowest_cost.v2` |
| **T-033:** No other choice | `done` NO_ALTERNATIVE (PC-4) | 05-D | `ntc_no_alternative.v1` |
| **T-033:** Change failed | `done` CHANGE_FAILED (PC-4) | 05-H1 | `ntc_change_failed.v1` |
| **T-033:** Planner paused in a turn | KILL_SWITCH, scope TURN (PC-5; E92) | 05-J | `ntc_kill_switch_turn.v1` |
| **T-033:** No answer this time | COORDINATOR_FALLBACK, scope TURN (PC-5) | 05-K | `ntc_coordinator_fallback_turn.v1` |
| **T-033:** Error, can retry / cannot retry | stream `error`, `retryable` true / false (T3b-M1) | 02-E1/E2, 05-H2 a/b, 06-N5 c | `err_retryable.v1`, `err_not_retryable.v1` |
| **T-033:** Too many changes | 429 `RATE_LIMITED` (CHAT_TURNS, REGENERATIONS, BURST) | 05-H2 c | `err_rate_limited.v1` |
| **T-033:** Daily plan limit | 429 `RATE_LIMITED` (DAILY_PLANS) | 01-H | `err_daily_limit.v1` |
| **T-033:** Slow, connection lost | 25 s / 45 s timers; stream drop after 3 retries | 02-B, 02-D | `err_slow.v1`, `err_connection_lost.v1` |
| **T-033:** Visa fee not known (redrawn) | VISA_FEE_UNKNOWN (C-06 C1) | 02, 03 (cards, compare, K), 04, 08 | `cst_fee_not_known.v1`, `prc_not_in_totals.v1`; badge in What we assumed |
| **T-033:** Always-shown assumptions | catalogue §3 list (T3b-m4) | 03 | `asm_*.v2` |
"""
s = rep(s, "| Health reminder | HEALTH_DETAIL_REMINDER | 05-G, 06-N9 | `c8.health_reminder` (C8 v0.2) |\n",
        "| Health reminder | HEALTH_DETAIL_REMINDER | 05-G, 06-N9 | `ntc_health_detail_reminder.v2` (interim, C-28; was `c8.health_reminder` in v1.1) |\n" + S52_ADD)
s = rep(s, "| After-edit warning chips | NIGHT_GAP, INTERPRETER_HOURS_SHORT, RETURN_FARE_NOT_FLEXIBLE, ARRIVAL_TOO_LATE (D32) | Warning chip on the item, like 04-D |\n"
           "| Never shown | VISA_LEAD_NOT_MET (Q16), PICKUP_MISMATCH, FOLLOWUP_DATE_UNSOURCED, TOURISM_BLOCKED, ACCESSIBILITY_NOT_MET, RETURN_BEFORE_CLEARANCE, CARE_NOT_FROM_DISCHARGE_PLAN, HUB_MISMATCH | No chip |",
        "| After-edit warning chips | NIGHT_GAP, INTERPRETER_HOURS_SHORT, RETURN_FARE_NOT_FLEXIBLE, ARRIVAL_TOO_LATE (shown only when the renderer says so: D32) | Warning chip on the item, like 04-D |\n"
        "| Shown only without D4's chip | VISA_LEAD_NOT_MET (`chip_visa_lead_not_met.v2`, renderer rule; today never shown, T02-m1) | Warning chip, like 04-D a |\n"
        "| Never shown | PICKUP_MISMATCH, FOLLOWUP_DATE_UNSOURCED, TOURISM_BLOCKED, ACCESSIBILITY_NOT_MET, RETURN_BEFORE_CLEARANCE, CARE_NOT_FROM_DISCHARGE_PLAN, HUB_MISMATCH | No chip |\n"
        "| Error and limit states not drawn | `err_list_load.v1`, `err_plan_load.v1`, `err_request_start.v1`, `err_offline_*`, `err_signed_out.v1` | Pattern in §4 \"Error and limit states\"; text word for word |")

# ------------------------------------------------------------------ §6
s = rep(s, "| KILL_SWITCH | `ntc_kill_switch.v2` | 06-N5 a |\n| COORDINATOR_FALLBACK | `ntc_coordinator_fallback.v2` | 06-N5 b |",
        "| KILL_SWITCH (PLAN) | `ntc_kill_switch.v2` | 06-N5 a |\n| KILL_SWITCH (TURN) | `ntc_kill_switch_turn.v1` | 05-J |\n| COORDINATOR_FALLBACK (PLAN) | `ntc_coordinator_fallback.v2` | 06-N5 b |\n| COORDINATOR_FALLBACK (TURN) | `ntc_coordinator_fallback_turn.v1` | 05-K |")
s = rep(s, "| HEALTH_DETAIL_REMINDER | `c8.health_reminder` (C8 v0.2; see §6.2) | 05-G, 06-N9 |\n| The other 11 codes | see §5.3 | — |",
        "| HEALTH_DETAIL_REMINDER | `ntc_health_detail_reminder.v2` (interim until counsel, C-28; see §6.2) | 05-G, 06-N9 |\n| NO_ALTERNATIVE | `ntc_no_alternative.v1` | 05-D |\n| CHANGE_FAILED | `ntc_change_failed.v1` | 05-H1 |\n| The other 11 codes | see §5.3 | — |")
s = rep(s, "### 6.2 Health reminder: C8 and the catalogue differ (flag for counsel)\n",
        "### 6.2 Health reminder: C8 and the catalogue differ (flag for counsel)\n\n"
        "**Interim rule (T3b-m2, C-28):** the catalogue's `ntc_health_detail_reminder.v2` ships, and the boards draw it, until counsel agrees one text. C8 v0.2's `c8.health_reminder` must not ship in its place. The proposed single text below becomes `.v3` (and `c8.health_reminder` v0.3) only after counsel.\n")
s = rep(s, "| C8 v0.2 `c8.health_reminder` (shown on the boards) |", "| C8 v0.2 `c8.health_reminder` (drawn in v1.1; not drawn since v1.2) |")
s = rep(s, "| Catalogue `ntc_health_detail_reminder.v2` | Please",
        "| Catalogue `ntc_health_detail_reminder.v2` (drawn since v1.2; ships until counsel) | Please")
s = rep(s, "### 6.3 Proposals to the catalogue owner (C-10; not made here)\n",
        "### 6.3 Proposals to the catalogue owner from v1.1 (C-10), with their status\n\n"
        "Status after catalogue v1.4: 1 waits for counsel; 2, 3 and 6 were adopted; 4 was adopted except the margin line (C-12); 5 is the C8 owner's.\n")
P64 = """
### 6.4 New proposals (T-033; not made here)

To mj-ai-engineer (catalogue, C-10), for v1.5:
1. **`err_offline_chat.v1`** "You're offline. Connect to send your message." 05-H1 draws it as chrome today; every other offline line is in §1a.
2. **Always-shown list:** add VISA_FEE_GRATIS_AIR right after VISA_FEE_UNKNOWN (T3b-m4, §0.2).
3. **`hdl_lowest_cost.v2` reading grade.** It scores about 9.1 on our Flesch-Kincaid heuristic (T-032a measured about 10). "{{hospital:H}}: the lowest cost estimate of the options we suggested" scores 8.0 and keeps "estimate". The boards draw v2 word for word until then.
4. **`asm_protocol_durations.v2` with mixed hospitals.** "Stay times come from each hospital's own written ranges" is untrue when the same plan also carries PLANNING_BUFFER_NOT_MEDICAL_ADVICE (one hospital sent no protocol). Suggest `.v3`: "Where a hospital gave us written stay times, we used them. This covers time in hospital and time in the city after discharge."

To mj-tech-lead (API contract, T-032b):
5. TURN-scope KILL_SWITCH and COORDINATOR_FALLBACK, NO_ALTERNATIVE and CHANGE_FAILED `notice` events: `presentation` CHAT_REPLY, since the UI draws them in the chat log (D48).
6. T05-m7 stays open for G1: an anonymous PLAN-scope fallback has no contact record, yet notice 5 says our team will prepare the plan. The boards keep "Leave your details" under it; the enquiry route linked to `plan_id` is what backs the promise for an anonymous visitor.

To mj-ceo (landing copy, `Sprint-0/06-Landing-Page-Copy.md`, not mine to edit):
7. The per-line margin promise appears in §4 (l.81), §5 step 3 (l.95), §8 (l.139) and the claims register row (l.289). Catalogue v1.4 declined the same line (C-12, C-30). Suggest the boards' wording: "Every line shows its price and who you pay."
8. §10 (l.175) "we check them again every six months" is T3b-m7's unstaffed claim. Suggest dropping the second half, as on board 04.
"""
s = rep(s, "6. A flight-route slot format for `why_nonstop_flights.v1` (e.g. \"Nairobi to Mumbai, nonstop\"), so the line can be drawn.\n",
        "6. A flight-route slot format for `why_nonstop_flights.v1` (e.g. \"Nairobi to Mumbai, nonstop\"), so the line can be drawn.\n" + P64)

# ------------------------------------------------------------------ §7 copy deck
s = rep(s, "Generated from the published board files: every text node, `aria-label` and placeholder outside the design annotations. Each string was matched to catalogue v1.3 or C8 v0.2 by the checker in §12; slots are shown filled as the mocks fill them.",
        "Generated from the published board files (v1.2): every text unit, text node, `aria-label` and placeholder outside the design annotations. Each string was matched to **catalogue v1.4** or C8 v0.2 by the checker in §12 (`check_copy.py`), and every row below was then checked back against the catalogue by `deck.py verify`; slots are shown filled as the mocks fill them. Notes: \"Awaiting quote\" is the text of three IDs (`cnf_unknown.v1`, `cst_awaiting_quote.v1`, `asm_hospital_price_unknown.v2` badge), and all three uses are drawn. `chip_visa_lead_not_met.v2` has D4's words but is never drawn where D4's chip is (renderer rule), so it is not listed.")
deck71 = deck[deck.index("### 7.1 "):deck.index("### 7.2 ")]
deck72 = deck[deck.index("### 7.2 "):]
s = between(s, "### 7.1 Catalogue strings, keyed by template ID", "### 7.2 C8 v0.2 strings", deck71)
s = between(s, "### 7.2 C8 v0.2 strings", "Not drawn, specified in words (§7.5):", deck72.rstrip() + "\n\n")
s = rep(s, "Not drawn, specified in words (§7.5): `c8.updated`, `c8.no_files`,",
        "Not drawn: `c8.health_reminder` (the catalogue's v2 ships instead, C-28). Specified in words (§7.5): `c8.updated`, `c8.no_files`,")
s = rep(s, "| Sample user messages | Keep Hospital B and show me a stay with a kitchen. · Can I fly home 5 days after surgery? · My number is [contact]. Please send me the plan. · My father has chest pain and can’t breathe. | 05, 06, 09 | Illustrative input only |",
        "| Sample user messages | Keep Hospital B and show me a stay with a kitchen. · Can I fly home 5 days after surgery? · My number is [contact]. Please send me the plan. · My father has chest pain and can’t breathe. · Make it cheaper (05-J) · Show a stay with a kitchen (05-K) | 05, 06, 09 | Illustrative input only |")

# §7.4 chrome: rows that left the boards or became catalogue text
s74_start = s.index("### 7.4 UI chrome")
s74_end = s.index("### 7.5", s74_start)
sec = s[s74_start:s74_end]
DROP = ["AI draft — not confirmed", "AI draft — not confirmed.", "About [KES RANGE] at today's rate",
        "About [BDT RANGE] at today's rate", "Checked verified hospitals in Mumbai", "Checking verified hospitals…",
        "Connection lost.", "Email me my plan", "Estimates, not quotes. Nothing is booked or charged.", "Price certainty",
        "Pricing flights and stays…", "Putting your plan together…", "The least certain price in this option.",
        "This is taking longer than usual.", "Travel, stay, care and our fee", "Try again, or ask our team to prepare it.",
        "We couldn't finish your plan.", "We'll keep trying. Your answers are safe.", "Who you pay", "Worked out visa timing",
        "Working out visa timing…", "You can wait, or we'll send your plan by email.", "Sign up",
        "Sign up to make more, or talk to a person.", "Usually up to 2 companions can come with you.",
        "You've made 3 plans today on this device.", "Our margin is shown on every line of your quote.",
        "We couldn't find another checked stay that fits.", "We couldn't make that change.",
        "Your plan hasn't changed. Try again or talk to a person.", "Your stay hasn't changed."]
for t in DROP:
    pat = re.compile(r"^\| " + re.escape(t) + r" \| [0-9, ]+ \|\n", re.M)
    if len(pat.findall(sec)) != 1:
        raise SystemExit(f"§7.4 row not found once: {t!r}")
    sec = pat.sub("", sec)
CHG = [("| Free. No sign-up needed. Our team replies by email within 2 business days. | 01, 08 |",
        "| Free. No sign-up needed. (then `ui_reply_by_email.v1`) | 01, 08 |"),
       ("| We check every hospital at the source, and again every 6 months. | 04 |", "| We check every hospital at the source. | 04 |"),
       ("| At cost plus our margin, shown on every line of your quote | 07, 09 |", "| At cost plus our margin | 07, 09 |"),
       ("| You get one quote for everything. Every line shows the price, who you pay and our margin. | 07, 09 |",
        "| You get one quote for everything. Every line shows the price and who you pay. | 07, 09 |"),
       ("| Balanced · Hospital B | 03, 04, 05 |", "| Balanced · Hospital B | 03, 04 |\n| Changed by you · Hospital B | 05 |"),
       ("| Words written for the screens that are not catalogue or C8 text. Proposal 4 in §6.3 would move the recurring ones into the catalogue.",
        "| Words written for the screens that are not catalogue or C8 text.")]
for a, b in CHG:
    if a.startswith("| Words"):
        continue
    if sec.count(a) != 1:
        raise SystemExit(f"§7.4 change not found once: {a!r}")
    sec = sec.replace(a, b)
sec = sec.replace("Words written for the screens that are not catalogue or C8 text. Proposal 4 in §6.3 would move the recurring ones into the catalogue.",
                  "Words written for the screens that are not catalogue or C8 text. Since catalogue v1.4 adopted §6.3 proposal 4, the recurring record-based strings (\"Who you pay\", \"Price certainty\", the AI label, the local estimate and others) are catalogue `ui_*` text and listed in §7.1. Progress labels (`prg_*`) and error states (`err_*`) moved to §7.1 too.")
s = s[:s74_start] + sec + s[s74_end:]

# §7.5 W-ids
W = [("| W-06 | Intake · Error (list) | Text | We couldn't load the list. Try again. |",
      "| W-06 | Intake · Error (list) | Text | `err_list_load.v1`: We couldn't load the list. Try again. |"),
     ("| W-07 | Plan detail · Error (load) | Banner | We couldn't load this plan. Try again or talk to a person. |",
      "| W-07 | Plan detail · Error (load) | Banner | `err_plan_load.v1`: We couldn't load this plan. Try again, or ask our team. |"),
     ("| W-11 | Chat · Kill switch on | Banner | `ntc_kill_switch.v2`: Our online planner is paused right now. Our team will prepare your plan within 2 business days. |",
      "| W-11 | Chat · Kill switch on | Chat-log notice (drawn: 05-J) | `ntc_kill_switch_turn.v1`: Our online planner is paused right now. Your plan is saved as it is. |"),
     ("| W-13 | Save · Offline | Banner | You're offline. Connect to save your plan. |",
      "| W-13 | Save · Offline | Banner | `err_offline_save.v1`: You're offline. Connect to save your plan. |"),
     ("| W-16 | Request · Error | Banner | We couldn't start your request. Try again or talk to a person. |",
      "| W-16 | Request · Error | Banner | `err_request_start.v1`: We couldn't start your request. Try again, or ask our team. |"),
     ("| W-17 | Request · Offline | Banner | You're offline. Connect to request this journey. |",
      "| W-17 | Request · Offline | Banner | `err_offline_request.v1`: You're offline. Connect to request this journey. |"),
     ("| W-22 | Hold form · Offline | Banner | You're offline. Connect to send your details. |",
      "| W-22 | Hold form · Offline | Banner | `err_offline_send.v1`: You're offline. Connect to send your details. |"),
     ("| W-23 | Any signed-in screen · Session expired | Banner | You've been signed out. Your plan is saved. Sign in again to keep working on it. |",
      "| W-23 | Any signed-in screen · Session expired | Banner | `err_signed_out.v1`: You've been signed out. Your plan is saved. Sign in again to keep working on it. |"),
     ("| W-30 | Options and plan · No options at all | Banner | `ntc_coordinator_fallback.v2`:",
      "| W-30 | Options and plan · No options at all (a stored COORDINATOR_FALLBACK version, PLAN scope) | Banner | `ntc_coordinator_fallback.v2`:")]
for a, b in W:
    s = rep(s, a, b)

# §7.6 Bengali
s = rep(s, "| এআই খসড়া — নিশ্চিত নয় | AI draft — not confirmed | unchanged |",
        "| এআই খসড়া — নিশ্চিত নয় | AI draft — not confirmed (English twin now reads `ui_ai_draft_label.v1` \"AI draft, not confirmed\"; the native reviewer mirrors it, FA-8) | unchanged in T-033 |")

# §7.8 retired in T-033
R78 = """
### 7.8 Strings retired or changed in T-033

| Old string (v1.1) | Replaced by | Boards | Why |
|---|---|---|---|
| Balanced · Hospital B (tab after the chat change) | Changed by you · Hospital B; headline `hdl_custom.v1` | 05 | PC-6 (T3b-m1) |
| Hospital A: the earliest planned dates of these options | `hdl_earliest.v2` | 03, 08 | PC-6 |
| Hospital C: the lowest estimated total of these options | `hdl_lowest_cost.v2` | 03 | PC-6 |
| AI draft — not confirmed / AI draft — not confirmed. | `ui_ai_draft_label.v1` | 02, 03, 04, 05, 08, 10 | Catalogue v1.4 §6 |
| Not in totals + badge "Visa fee not known yet, not in totals" in the visa row | `cst_fee_not_known.v1` + `prc_not_in_totals.v1`; badge in What we assumed | 02, 03, 04, 08 | D31, D50 |
| City chosen for your country (first six assumptions) | `asm_care_to_be_confirmed.v2` in the first six; Hub badge under Show all | 03 | T3b-m4 |
| You can wait, or we'll send your plan by email. · Email me my plan | removed; button Stop planning | 02 | No record backs it |
| Connection lost. We'll keep trying. Your answers are safe. | `err_connection_lost.v1` | 02 | §1a |
| We couldn't finish your plan. Try again, or ask our team to prepare it. · Ask our team | `err_retryable.v1` (E1); `err_not_retryable.v1` (E2) | 02 | §1a, T3b-M1 |
| You've made 3 plans today on this device. Sign up to make more, or talk to a person. · Sign up | `err_daily_limit.v1`; Talk to a person kept | 01 | §1a, D51 |
| Usually up to 2 companions can come with you. | removed | 01, 08 | T3b-n1 |
| We couldn't find another checked stay that fits. Your stay hasn't changed. | `ntc_no_alternative.v1` | 05 | PC-4 |
| We couldn't make that change. Your plan hasn't changed. Try again or talk to a person. | `ntc_change_failed.v1` | 05 | PC-4 |
| `c8.health_reminder` (C8 v0.2) | `ntc_health_detail_reminder.v2` | 05, 06 | C-28, T3b-m2 |
| Our margin is shown on every line of your quote. | removed | 04 | C-12, C-30, D44 |
| You get one quote for everything. Every line shows the price, who you pay and our margin. | …Every line shows the price and who you pay. | 07, 09 | D44 |
| At cost plus our margin, shown on every line of your quote | At cost plus our margin | 07, 09 | D44 |
| We check every hospital at the source, and again every 6 months. | We check every hospital at the source. | 04 | T3b-m7 |
"""
s = rep(s, "\n## 8. Contrast pairs (computed)", R78 + "\n## 8. Contrast pairs (computed)")

# ------------------------------------------------------------------ §8 contrast
C8T = open(os.path.join(HERE, "..", "checks", "contrast_t033.md"), encoding="utf-8").read()
s = rep(s, "\n## 9. Proposed token changes",
        "\n**T-033 placements (computed 24 Dec 2026, same formula; `scripts/contrast.py`).** No new colour: existing tokens in new places.\n\n"
        "| Pair | Foreground | Background | Ratio | Needs | Result |\n|---|---|---|---|---|---|\n" + C8T +
        "\nThe one fail is the 1 px border of the white Try again button inside an amber banner (2.83:1), a pattern T-003b already used on 02-E and 05-H. The button is identified by its label (16.49:1) and white fill, as §8's rule for outline buttons says; the §9 `borderInput` proposal (`#7E8783`) would lift it to 3.32:1.\n"
        "\n## 9. Proposed token changes")
s = rep(s, "None of these is in DS v1 §9 yet.", "T-033 proposes no token change. None of these is in DS v1 §9 yet.")

# ------------------------------------------------------------------ §10 questions
QS = [("| Q5 | `label_key` list for progress events | T-005 | Still open (X-M9, before WP-16/17). |",
       "| Q5 | `label_key` list for progress events | — | **Answered:** settled by T-005 §5.1 and catalogue `prg_*.v1`. |"),
      ("| Q12 | Who supplies `[EMERGENCY NUMBER]`, and when is a staffed line configured? | Ops / founder | `[EMERGENCY NUMBER]` per country [VERIFY]. The hotline stays hidden until staffed (C-13, F-15). |",
       "| Q12 | Who supplies `[EMERGENCY NUMBER]`, and when is a staffed line configured? | Founder (FA-13) | **Answered by v1.4:** one value, India's public number (112 [VERIFY], FA-13), never the home country's (T05-M3, C-28). The hotline stays hidden until staffed (C-13, F-15). |"),
      ("| Q15 | Confirm the Q16 decision (D32) and its safety net (§6.3, proposal 2)? | CEO, catalogue owner | Confirm D32; add `chip_visa_lead_not_met.v2` with D4's text. |",
       "| Q15 | Confirm the Q16 decision (D32) and its safety net (§6.3, proposal 2)? | — | **Answered by v1.4:** both are renderer rules (catalogue §2). |"),
      ("| Q18 | Visa fee not known: which display string? (D31, §6.3 proposal 3) | Catalogue owner | Use the VISA_FEE_UNKNOWN badge as `confidence_text` for that item. |",
       "| Q18 | Visa fee not known: which display string? (D31, §6.3 proposal 3) | — | **Answered by v1.4:** `cst_fee_not_known.v1` \"Fee not known yet\" (D50). |"),
      ("| Q19 | Move recurring chrome into the catalogue (§6.3 proposal 4)? | Catalogue owner | Yes, in catalogue v1.4, so WP-08 and WP-17 share one source. |",
       "| Q19 | Move recurring chrome into the catalogue (§6.3 proposal 4)? | — | **Answered by v1.4:** adopted as `ui_*`, except the margin line (C-12). |\n"
        "| Q20 | Confirm D44: no margin line, and \"At cost plus our margin\" kept on the request hand-off? | Founder, via CEO | Keep it: it states the pricing model without a figure. Drop \"plus our margin\" too if the margin policy may be zero on some lines. |\n"
        "| Q21 | Confirm the six always-shown codes, plus VISA_FEE_GRATIS_AIR (§0.2, §6.4 proposal 2)? | Catalogue owner | Yes, in v1.5. |\n"
        "| Q22 | Landing copy: the margin promise (§4, §5, §8, register) and the six-month re-check (§10) | CEO → landing copy owner | Apply the boards' wording (§6.4 proposals 7, 8) before WP-21 copies the landing page. |\n"
        "| Q23 | Anonymous PLAN-scope fallback: what backs \"our team will prepare your plan\" with no contact record (T05-m7)? | CEO → T-032b / WP-16 | An enquiry route linked to `plan_id` before G1; until then \"Leave your details\" stays under notice 5. |\n"
        "| Q24 | `err_offline_chat.v1` and the `hdl_lowest_cost` wording (§6.4 proposals 1, 3)? | Catalogue owner | Yes, in v1.5. |\n"
        "| Q25 | Change-turn notices as CHAT_REPLY (§6.4 proposal 5)? | T-032b | Yes. |")]
for a, b in QS:
    s = rep(s, a, b)
s = rep(s, "| Q16b | C8's \"Talk to a person\" leads to an email form answered within 2 business days. Should C8 v0.3 call it \"Ask our team\" so nobody expects a call? | CEO → counsel (C8 owner) | Yes, rename in C8 v0.3 and in the header; the boards keep the C8 v0.2 words until then. |",
        "| Q16b | C8's \"Talk to a person\" leads to an email form answered within 2 business days. Should C8 v0.3 call it \"Ask our team\" so nobody expects a call? | CEO → counsel (C8 owner) | Still open (T3b-m6): yes, rename in C8 v0.3 and in the header; the boards keep the C8 v0.2 words until then. |")
# ------------------------------------------------------------------ §11 usability
s = rep(s, "| T5 | Keep Hospital B and ask for a stay with a kitchen. Then undo it | Locks or asks in chat; sees what changed; finds Undo | Fear of losing the plan; misses the “What changed” card |",
        "| T5 | Keep Hospital B and ask for a stay with a kitchen. Then undo it | Locks or asks in chat; sees what changed; finds Undo; says what “Changed by you” means | Fear of losing the plan; misses the “What changed” card; thinks “Changed by you” means the plan is confirmed |")

# ------------------------------------------------------------------ §12 verification
V = open(os.path.join(HERE, "..", "checks", "verification_t033.md"), encoding="utf-8").read().replace("{VERSION_AFTER}", VERSION_AFTER)
s = rep(s, "## 12. Verification log (T-003b)", "## 12. Verification log\n\n" + V + "\n### T-003b (v1.1)")
open(NOTE, "w", encoding="utf-8").write(s)
print("note written:", NOTE, len(s), "chars")
