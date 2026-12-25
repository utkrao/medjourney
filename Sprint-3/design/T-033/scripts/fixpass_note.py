"""T-033 fix pass: design note v1.2 -> v1.2.1 (QA T-036 §1, T33-M1 to T33-n3; CEO C-34).

Counted replacements on the v1.2 note (snapshot saved first as ../checks/planner-ux-notes.v1.2.md);
§7.1 and §7.2 are replaced by the tables regenerated from the fixed boards (../checks/deck_fixpass.md).
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
NOTE = os.path.abspath(os.path.join(HERE, "..", "..", "..", "..", "Sprint-1", "design", "planner-ux-notes.md"))
V12 = os.path.join(HERE, "..", "checks", "planner-ux-notes.v1.2.md")
DECK = os.path.join(HERE, "..", "checks", "deck_fixpass.md")
CONTRAST = os.path.join(HERE, "..", "checks", "contrast_fixpass.md")
BEFORE, AFTER = "1798094926-1770", (sys.argv[1] if len(sys.argv) > 1 else "PENDING")


def rep(s, old, new, count=1):
    n = s.count(old)
    if n != count:
        raise SystemExit(f"expected {count} x {old[:110]!r}, found {n}")
    return s.replace(old, new)


def between(s, start, end, new):
    i = s.index(start)
    return s[:i] + new + s[s.index(end, i):]


if not os.path.exists(V12):
    open(V12, "w", encoding="utf-8").write(open(NOTE, encoding="utf-8").read())
s = open(V12, encoding="utf-8").read()
deck = open(DECK, encoding="utf-8").read()

# header
s = rep(s, "Sprint 3 design pass (T-033) · **v1.2** · Thu 24 Dec 2026",
        "Sprint 3 design pass (T-033) and its fix pass · **v1.2.1** · Thu 24 Dec 2026")
s = rep(s, "Canvas version after this pass: `1798094926-1770` (before: `1798094387-a584`).",
        f"Canvas version after the fix pass: `{AFTER}` (v1.2: `{BEFORE}`; before T-033: `1798094387-a584`).")
s = rep(s, "Contents: 0 What changed (v1.2, v1.1)", "Contents: 0 What changed (v1.2.1, v1.2, v1.1)")

# §0.0
FIX = f"""## 0. What changed

### 0.0 v1.2.1 (T-033 fix pass after QA T-036, 24 Dec 2026)

One fix pass on the QA findings (`ops/reviews/T-036-review.md` §1). Canvas `{BEFORE}` → `{AFTER}`.

| Finding | What changed | Boards / note |
|---|---|---|
| **T33-M1** (Major, safety) | The emergency call button read "Call [EMERGENCY NUMBER]", but the number is India's (catalogue slot rule, T05-M3). It now reads **"In India: call [EMERGENCY NUMBER]"**. Proposed to the catalogue owner as `ui_emergency_call_india.v1` (§6.4 proposal 9); until it exists the label is proposed UI chrome (§7.4) | 06-N1, 09-P3; §4, §6.4, §7.4, Q26 |
| T33-m1 | Panel c (a stream error, nothing saved) is out of the Notice 5 card, so no promise heading sits over it. Notice 5's note points to 02-E2 and 05-H2 b, which draw it | 06-N5; §1, §4, §5.2 |
| T33-m2 | Outline buttons inside tinted banners use the §9 `borderInput` value `#7E8783`: 3.32:1 on amber, 3.22:1 on neutral-100, 3.23:1 on primary-50 (were 2.83, 2.75, 2.76). 13 buttons | 01, 02, 03, 04, 05, 06, 07; §4, §8, §9 |
| T33-m3 | 01-H offers "Ask our team" (catalogue §1a), not C8's "Talk to a person". §0.2's T3b-m6 claim now holds | 01-H; D51, §4, §7.4 |
| T33-m4 (CEO C-34) | TURN-scope notices follow the event's `presentation`: a chat turn (P5) shows a chat reply, a Change turn (P7) shows a banner like 05-D. 05-J now draws both. All change-turn notices use 05-D's neutral style (05-J, 05-K and 05-H1 moved from amber to neutral-100). §6.4 proposal 5 is withdrawn; Q25 is answered | 05-H1, 05-J, 05-K; D48, §4, §6.4, §8 |
| T33-m5 | No canvas change: catalogue text stays word for word. The wording goes to contracts v1.5 (CEO) | §6.4 proposal 3 |
| T33-m6 | Request step 2 reads "We send your request and ask the hospitals for written estimates." We can ask, not promise replies | 07-E, 09-P4; §7.4, §7.8 |
| T33-n1 | §4 streaming table follows API v1.1: `done` FALLBACK → 05-K and SCREENED (screen notice, no model call); `[PLAN_LIMIT]` from the 429 body's `limit_value` | §4; 01-H note |
| T33-n2 | "Showing 5 of 10 items." added to §7.4 | §7.4 |
| T33-n3 | §5.2's COORDINATOR_FALLBACK trigger uses board 06's words ("the model call times out or fails") | §5.2 |
| Layout | 05's frame 4420 → 4440 (05-J's second case; estimate +20 px); boards 08–10 moved down 20 px to keep 120 px. 0 overlaps | index |

"""
s = rep(s, "## 0. What changed\n\n", FIX)

# §1 boards
s = rep(s, "| 05 | Chat, lock and regenerate · `Planner-05-Refine` | 1440 × 4420 (was 3600) |",
        "| 05 | Chat, lock and regenerate · `Planner-05-Refine` | 1440 × 4440 (was 3600; 4420 in v1.2) |")
s = rep(s, "Notice 5 redrawn: a and b PLAN scope only; new c (a stream error: no notice, no promise); notice 9 catalogue v2",
        "Notice 5 redrawn: a and b PLAN scope only; the stream-error case is referenced to 02-E2 and 05-H2 b, not drawn in the card (v1.2.1); notice 9 catalogue v2; call button \"In India: call [EMERGENCY NUMBER]\" (v1.2.1)")
for b in ("08 | Phone 360: intake to plan · `Planner-08-Phone-A` | 1712 × 3260, moved to y 12340",
          "09 | Phone 360: \"Why this?\", chat, notice, request · `Planner-09-Phone-B` | 1712 × 2150, moved to y 12340",
          "10 | Bengali sample (360) · `Planner-10-Bengali` | 1440 × 2250, moved to y 12340"):
    s = rep(s, b, b.replace("y 12340", "y 12360"))

# §3 decisions
s = rep(s, "| D48 | TURN-scope notices and change-turn replies are drawn in the chat log as amber notice bubbles with an icon (pause for KILL_SWITCH, info otherwise), not as page banners. No \"Your plan has not changed.\" line goes under them: their own text says it | They answer the turn (catalogue §1, \"change-turn replies\"); status by icon and words |",
        "| D48 | **v1.2.1 (CEO C-34):** TURN-scope notices and change-turn replies follow the notice event's `presentation`. In a chat turn (P5) they are a chat reply in the chat log; on Change (P7) they are a banner on the plan. Both use 05-D's neutral style (neutral-100, icon + words: pause for KILL_SWITCH, info otherwise). No \"Your plan has not changed.\" line goes under them: their own text says it | API v1.1 sends BANNER on P7 (§2.10, P7) and WP-17 renders notices by `presentation`; one look for all change-turn notices (T33-m4) |")
s = rep(s, "| D51 | 01-H keeps only \"Talk to a person\". The Sign up button is gone, because the catalogue text says the limit is per day | `err_daily_limit.v1` |",
        "| D51 | 01-H offers \"Ask our team\" (catalogue §1a; v1.2.1, T33-m3). The Sign up button is gone, because the catalogue text says the limit is per day | `err_daily_limit.v1` |")

# §4 build rules
s = rep(s, "NO_ALTERNATIVE, CHANGE_FAILED and the TURN-scope KILL_SWITCH and COORDINATOR_FALLBACK texts are change-turn replies in the chat log (05-D, 05-H1, 05-J, 05-K; D48).",
        "NO_ALTERNATIVE, CHANGE_FAILED and the TURN-scope KILL_SWITCH and COORDINATOR_FALLBACK texts are change-turn replies, shown by their `presentation` (C-34): a chat reply in a chat turn, a neutral banner on Change (05-D, 05-H1, 05-J, 05-K; D48). **Emergency call button** (06-N1, 09-P3): \"In India: call [EMERGENCY NUMBER]\", never a bare \"Call …\", because the number is India's (catalogue slot rule, T05-M3; T33-M1; proposed `ui_emergency_call_india.v1`).")
s = rep(s, "| `notice` | Replace the progress card with the notice (06). In a chat or Change turn, add it to the chat log (05-D, 05-H1, 05-J, 05-K) |",
        "| `notice` | Replace the progress card with the notice (06). In a turn, follow `presentation` (C-34): CHAT_REPLY in the chat log (chat turn, P5); BANNER on the plan (Change, P7; 05-D, 05-H1, 05-J b); ALERT takes focus (EMERGENCY) |")
s = rep(s, "In a change turn, `no_change_reason` NO_ALTERNATIVE → 05-D; CHANGE_FAILED → 05-H1; KILL_SWITCH → 05-J (each arrives with its `notice`) |",
        "In a turn, `no_change_reason` (API v1.1): NO_ALTERNATIVE → 05-D; CHANGE_FAILED → 05-H1; KILL_SWITCH → 05-J; FALLBACK → 05-K; SCREENED → the screen's notice (06-N1 emergency, 06-N2 clinical, or a chat reply), with no model call. Each arrives with its `notice` |")
s = rep(s, "`DAILY_PLANS` → 01-H (`err_daily_limit.v1`, `[PLAN_LIMIT]` from config);",
        "`DAILY_PLANS` → 01-H (`err_daily_limit.v1`, `[PLAN_LIMIT]` from the 429 body's `limit_value`, API v1.1 §2.6);")
s = rep(s, "| `err_not_retryable.v1` | 02-E2, 05-H2 b, 06-N5 c | Drawn; amber banner, no button |",
        "| `err_not_retryable.v1` | 02-E2, 05-H2 b (06-N5's note points here) | Drawn; amber banner, no button |")
s = rep(s, "| `err_daily_limit.v1` | 01-H | Drawn; neutral banner, Talk to a person (D51) |",
        "| `err_daily_limit.v1` | 01-H | Drawn; neutral banner, Ask our team (D51); `[PLAN_LIMIT]` from `limit_value` |")
s = rep(s, "**Components** (DS §6), as in v1 plus two chip shapes that wrap:",
        "**Outline buttons inside tinted banners** (amber, neutral-100, primary-50) use the border `#7E8783` (§9 `borderInput` proposal), so their edge is at least 3:1 (v1.2.1, T33-m2; §8).\n\n**Components** (DS §6), as in v1 plus two chip shapes that wrap:")

# §5.2
s = rep(s, "| Plan not finished online | COORDINATOR_FALLBACK (validation fails after 2 retries, unanswered refusal, timeout, API error) | 06-N5 b; W-30 |",
        "| Plan not finished online | COORDINATOR_FALLBACK, scope PLAN, a fallback version stored (validation fails after 2 retries, a refusal no fallback answered, or the model call times out or fails; T33-n3) | 06-N5 b; W-30 |")
s = rep(s, "| 02-E1/E2, 05-H2 a/b, 06-N5 c | `err_retryable.v1`, `err_not_retryable.v1` |",
        "| 02-E1/E2, 05-H2 a/b | `err_retryable.v1`, `err_not_retryable.v1` |")
s = rep(s, "| **T-033:** Planner paused in a turn | KILL_SWITCH, scope TURN (PC-5; E92) | 05-J | `ntc_kill_switch_turn.v1` |",
        "| **T-033:** Planner paused in a turn | KILL_SWITCH, scope TURN (PC-5; E92) | 05-J a (chat reply, P5), 05-J b (banner, P7) | `ntc_kill_switch_turn.v1` |")

# §6.4
s = rep(s, "3. **`hdl_lowest_cost.v2` reading grade.**", "3. **`hdl_lowest_cost.v2` reading grade** (v1.2.1: the CEO sends it to contracts v1.5, T33-m5).")
s = rep(s, "5. TURN-scope KILL_SWITCH and COORDINATOR_FALLBACK, NO_ALTERNATIVE and CHANGE_FAILED `notice` events: `presentation` CHAT_REPLY, since the UI draws them in the chat log (D48).",
        "5. ~~TURN-scope notices as CHAT_REPLY.~~ **Withdrawn (v1.2.1):** the CEO decided the design follows the API's `presentation` (C-34): chat turn CHAT_REPLY, Change BANNER (D48).")
s = rep(s, "8. §10 (l.175) \"we check them again every six months\" is T3b-m7's unstaffed claim. Suggest dropping the second half, as on board 04.\n",
        "8. §10 (l.175) \"we check them again every six months\" is T3b-m7's unstaffed claim. Suggest dropping the second half, as on board 04.\n\n"
        "To mj-ai-engineer (catalogue, C-10), v1.2.1:\n"
        "9. **`ui_emergency_call_india.v1`** \"In India: call [EMERGENCY NUMBER]\": the label of the emergency call button (06-N1, 09-P3). The number is India's (slot rule, T05-M3), so a bare \"Call [EMERGENCY NUMBER]\" tells a visitor still at home to call India's number (T33-M1). Before WP-17. Until it exists the boards carry the label as proposed UI chrome.\n")

# §7.1, §7.2
s = between(s, "### 7.1 Catalogue strings, keyed by template ID", "### 7.2 C8 v0.2 strings", deck[deck.index("### 7.1 "):deck.index("### 7.2 ")])
s = between(s, "### 7.2 C8 v0.2 strings", "Not drawn: `c8.health_reminder`", deck[deck.index("### 7.2 "):].rstrip() + "\n\n")

# §7.4
s = rep(s, "| Ask our team | 02, 03 |", "| Ask our team | 01, 02, 03 |")
s = rep(s, "| Call [EMERGENCY NUMBER] | 06, 09 |",
        "| In India: call [EMERGENCY NUMBER] (proposed catalogue string `ui_emergency_call_india.v1`; UI chrome until it exists; T33-M1) | 06, 09 |")
s = rep(s, "| We send your request. Hospitals reply with written estimates. | 07, 09 |",
        "| We send your request and ask the hospitals for written estimates. | 07, 09 |")
s = rep(s, "| Show all 15 assumptions | 03 |", "| Show all 15 assumptions | 03 |\n| Showing 5 of 10 items. | 05 |")

# §7.8
s = rep(s, "| We check every hospital at the source, and again every 6 months. | We check every hospital at the source. | 04 | T3b-m7 |\n",
        "| We check every hospital at the source, and again every 6 months. | We check every hospital at the source. | 04 | T3b-m7 |\n"
        "| Call [EMERGENCY NUMBER] (v1.2.1) | In India: call [EMERGENCY NUMBER] | 06, 09 | T33-M1 |\n"
        "| We send your request. Hospitals reply with written estimates. (v1.2.1) | We send your request and ask the hospitals for written estimates. | 07, 09 | T33-m6 |\n"
        "| Talk to a person on 01-H (v1.2.1) | Ask our team | 01 | T33-m3 |\n")

# §8
s = rep(s, "| Notice bubble text (05-J, 05-K) | `#17211F` | `#FDF1E0` | 14.79:1 | 4.5:1 | Pass |\n| Notice bubble icon (pause / info) | `#8A520C` | `#FDF1E0` | 5.72:1 | 3:1 | Pass |\n",
        "| Notice bubble text (05-J, 05-K; v1.2, amber until v1.2.1) | `#17211F` | `#FDF1E0` | 14.79:1 | 4.5:1 | Pass |\n| Notice bubble icon (pause / info; v1.2) | `#8A520C` | `#FDF1E0` | 5.72:1 | 3:1 | Pass |\n")
s = rep(s, "| Try again button border on accent-50 (UI) | `#8A938F` | `#FDF1E0` | 2.83:1 | 3:1 | FAIL |\n",
        "| Try again button border on accent-50 (UI; v1.2, fixed in v1.2.1) | `#8A938F` | `#FDF1E0` | 2.83:1 | 3:1 | FAIL |\n")
s = rep(s, "| Warning banner lead (02-E1/E2, 05-H1, 05-H2 a/b, 06-N5c) |", "| Warning banner lead (02-E1/E2, 05-H2 a/b; in v1.2 also 05-H1 and 06-N5 c) |")
CT = open(CONTRAST, encoding="utf-8").read()
i = s.index("The one fail is the 1 px border of the white Try again button inside an amber banner")
j = s.index("\n", i)
s = s[:i] + ("**v1.2.1 fix pass (T33-m2, T33-m4, T33-M1; `scripts/contrast_fixpass.py`).** Banner buttons now use `#7E8783`; change-turn notices use neutral-100. "
             "QA's unlisted neutral-100 pair is added.\n\n| Pair | Foreground | Background | Ratio | Needs | Result |\n|---|---|---|---|---|---|\n" + CT +
             "\nEvery pair in use now passes. The \"before\" rows are kept to show what changed.") + s[j:]
s = rep(s, "| `color.borderInput` (change, optional) | `#8A938F` → `#7E8783` | Input and outline-button borders |",
        "| `color.borderInput` (change, optional) | `#8A938F` → `#7E8783` | Input and outline-button borders. **Used since v1.2.1 for outline buttons inside tinted banners** (T33-m2, CEO); inputs still use `#8A938F` until Q10 is decided |")

# §10
s = rep(s, "| Q25 | Change-turn notices as CHAT_REPLY (§6.4 proposal 5)? | T-032b | Yes. |",
        "| Q25 | Change-turn notices as CHAT_REPLY (§6.4 proposal 5)? | — | **Answered (C-34):** the design follows the API's `presentation`: chat turn CHAT_REPLY, Change BANNER (D48). |\n"
        "| Q26 | Adopt `ui_emergency_call_india.v1` \"In India: call [EMERGENCY NUMBER]\" (§6.4 proposal 9)? | Catalogue owner | Yes, before WP-17 (T33-M1, safety). |")

# §12
s = rep(s, "## 12. Verification log\n\n", "## 12. Verification log\n\n" + open(os.path.join(HERE, "..", "checks", "verification_fixpass.md"), encoding="utf-8").read().replace("{AFTER}", AFTER) + "\n")
open(NOTE, "w", encoding="utf-8").write(s)
print("note written:", NOTE, len(s), "chars")
