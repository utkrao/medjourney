"""T-033 board edits: catalogue v1.4 copy, board 05 CUSTOM and change-turn states, 06-N5 redraw.

Reads the boards as served (../before/project), writes the edited copies (../root/project).
Every replacement asserts how often its old text occurs, so a founder edit that moved
or changed a string makes the script stop instead of guessing. Re-runnable.
"""
import os
import re
import sys

sys.path.insert(0, os.path.dirname(__file__))
from html_parts import (ALERT_SVG, BTN_GHOST, BTN_OUTLINE, CLOCK_SVG, INFO_SVG, PAUSE_SVG,  # noqa: E402
                        banner, buttons, chip, notice_bubble, panel, spec_label, spec_tag, user_bubble)

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "..", "before", "project")
DST = os.path.join(HERE, "..", "root", "project")
LOG = []


def rep(s, old, new, count=1, label=""):
    n = s.count(old)
    if n != count:
        raise SystemExit(f"[{label}] expected {count} x {old[:90]!r}, found {n}")
    LOG.append((label, count, old[:70]))
    return s.replace(old, new)


def rerep(s, pattern, new, count=1, label="", flags=re.S):
    ms = list(re.finditer(pattern, s, flags))
    if len(ms) != count:
        raise SystemExit(f"[{label}] expected {count} x /{pattern[:80]}/, found {len(ms)}")
    LOG.append((label, count, pattern[:70]))
    return re.sub(pattern, new, s, flags=flags)


def set_height(s, old_h, new_h, label):
    s = rep(s, f"width: 1440px; height: {old_h}px;", f"width: 1440px; height: {new_h}px;", 1, label + " root")
    s = rep(s, f'"$preview":{{"width":1440,"height":{old_h}}}', f'"$preview":{{"width":1440,"height":{new_h}}}', 1,
            label + " preview")
    return s


WHEN = '<strong style="font-weight: 600; color: #17211F">When:</strong> '


def when(s, old, new, label):
    return rep(s, WHEN + old, WHEN + new, 1, label)


# ---------------------------------------------------------------- shared edits
def shared(name, s):
    b = name[8:10]
    # header annotation: which copy pass and catalogue
    s = rep(s, "T-003 · copy pass T-003b (catalogue v1.3, C8 v0.2)",
            "T-003 · copy passes T-003b and T-033 (catalogue v1.4, C8 v0.2)", 1, b + " header")
    # ui_ai_draft_label.v1 (catalogue v1.4 §6 shared UI strings)
    n = s.count("AI draft — not confirmed</span>")
    if n:
        s = rep(s, "AI draft — not confirmed</span>", "AI draft, not confirmed</span>", n, b + " AI label chip")
    n = len(re.findall(r'<span><strong style="font-weight: 600">AI draft — not confirmed\.</strong> (<span style="color: '
                       r'#17211F">This is a draft plan\.[^<]*</span>)</span>', s))
    if n:
        s = rerep(s, r'<span><strong style="font-weight: 600">AI draft — not confirmed\.</strong> (<span style="color: '
                     r'#17211F">This is a draft plan\.[^<]*</span>)</span>',
                  r'<strong style="font-weight: 600">AI draft, not confirmed</strong>\1', n, b + " AI label + disclaimer")
    # visa fee not known: cst_fee_not_known.v1 as cost text, prc_not_in_totals.v1 as plain label (catalogue §6)
    p1 = (r'<span class="num" style="font-size: 16px; line-height: 24px; font-weight: 600; white-space: nowrap; '
          r'margin-left: auto">Not in totals</span></div><div style="padding-left: 24px"><span style="display: '
          r'inline-flex; align-items: flex-start;[^"]*">(?:(?!</span></span>).)*<span>Visa fee not known yet, not in '
          r'totals</span></span></div>')
    new1 = ('<div style="display: flex; flex-direction: column; align-items: flex-end; margin-left: auto; text-align: '
            'right"><span class="num" style="font-size: 16px; line-height: 24px; font-weight: 600; white-space: nowrap">'
            'Fee not known yet</span> <span style="font-size: 12px; line-height: 16px; color: #56625E">Not in totals'
            '</span></div></div>')
    n1 = len(re.findall(p1, s, re.S))
    if n1:
        s = rerep(s, p1, new1, n1, b + " visa row (card)")
    p2 = (r'<span class="num" style="font-size: 14px; line-height: 20px; font-weight: 600">Not in totals</span>'
          r'<span style="display: inline-flex; align-items: flex-start;[^"]*">(?:(?!</span></span>).)*<span>Visa fee '
          r'not known yet, not in totals</span></span>')
    new2 = ('<span class="num" style="font-size: 14px; line-height: 20px; font-weight: 600">Fee not known yet</span>'
            ' <span style="font-size: 14px; line-height: 20px; color: #56625E">Not in totals</span>')
    n2 = len(re.findall(p2, s, re.S))
    if n2:
        s = rerep(s, p2, new2, n2, b + " visa row (timeline)")
    return s


# ---------------------------------------------------------------- board 01
def b01(s):
    s = rep(s, '<span id="att-h" style="font-size: 14px; line-height: 20px; color: #56625E">Usually up to 2 companions '
               'can come with you.</span>', "", 1, "01 helper (T3b-n1)")
    s = rerep(s, r'<span><strong style="font-weight: 600">You\'ve made 3 plans today on this device\.</strong> <span '
                 r'style="color: #17211F">Sign up to make more, or talk to a person\.</span></span><div style="display: '
                 r'flex; flex-wrap: wrap; gap: 8px; margin-top: 4px"><button type="button" style="[^"]*">Sign up</button>',
              '<span><strong style="font-weight: 600">You\'ve made 3 plans today, the most we allow in one day.</strong> '
              '<span style="color: #17211F">Please come back tomorrow.</span></span><div style="display: flex; '
              'flex-wrap: wrap; gap: 8px; margin-top: 4px">', 1, "01-H")
    s = when(s, "A 4th plan without an account on the same day (PRD-2 §11.2, rate limit).",
             "A 4th plan without an account on the same day: 429 RATE_LIMITED, limit DAILY_PLANS (PRD-2 §11.2). Text "
             "err_daily_limit.v1; [PLAN_LIMIT] comes from config (3 [E]). No Sign up button: the text says the limit is "
             "per day (T-033).", "01-H when")
    s = when(s, "Companions goes above the limit for this nationality. Chip text chip_attendant_limit_exceeded.v1. "
                "Planning can still go ahead.",
             "Companions goes above the limit for this nationality. Chip text chip_attendant_limit_exceeded.v1. "
             "Planning can still go ahead. No helper line states a number before this: the limit depends on the "
             "nationality and is [VERIFY] (T3b-n1).", "01-D when")
    return s


# ---------------------------------------------------------------- board 02
def b02(s):
    s = rep(s, ' <span style="color: #17211F">You can wait, or we\'ll send your plan by email.</span>', "", 1, "02-B text")
    s = rep(s, 'border: 1px solid transparent">Email me my plan</button>',
            'border: 1px solid transparent">Stop planning</button>', 1, "02-B button")
    s = when(s, "No option after 25 s, or no done event after 45 s. Email me my plan opens Save (board 07).",
             "No option event within 25 s, or no done within 45 s. Text err_slow.v1. No email offer: nothing would "
             "store or send the plan (T-033; T17-m1).", "02-B when")
    s = rep(s, '<strong style="font-weight: 600">Connection lost.</strong> <span style="color: #17211F">We\'ll keep '
               'trying. Your answers are safe.</span>',
            '<strong style="font-weight: 600">Connection lost.</strong> <span style="color: #17211F">Please check your '
            'connection and try again.</span>', 1, "02-D")
    s = when(s, "The stream drops. Retry quietly 3 times, then show Try again.",
             "The stream drops and 3 quiet retries (resume, P15) fail. Text err_connection_lost.v1.", "02-D when")
    # State E: E1 can retry, E2 cannot retry (T3b-M1)
    old_e = re.search(r'(<h3 style="[^"]*">)Error, can retry(</h3></div><div style="[^"]*">)<div role="status".*?'
                      r'Ask our team</button></div></div></div>', s, re.S)
    if not old_e:
        raise SystemExit("02-E not found")
    body = (spec_label("E1 · retryable true · err_retryable.v1")
            + banner("We couldn't finish this.", "Please try again.", btns=buttons(BTN_OUTLINE.format(label="Try again")))
            + spec_label("E2 · retryable false · err_not_retryable.v1")
            + banner("We couldn't finish this, and nothing was saved.", "Please try again later."))
    s = s[:old_e.start()] + old_e.group(1) + "Error: can retry, or cannot retry" + old_e.group(2) + body + s[old_e.end():]
    s = when(s, "error event with retryable true. If false, show notice 5 on board 06 (COORDINATOR_FALLBACK).",
             "An error event: nothing new is stored. E1: retryable true. E2: retryable false, so no Try again and no "
             "promise, because nothing was saved (T-005 §5; catalogue §1a; T3b-M1). Notice 5 (board 06) shows only "
             "after a notice event for a stored COORDINATOR_FALLBACK or KILL_SWITCH version.", "02-E when")
    s = rep(s, "done → state G; error → state E or notice 5.",
            "done → state G; error → state E (E1 retryable; E2 not: no retry, no promise). Notice 5 comes only as a "
            "notice event.", 1, "02 build note events")
    s = rep(s, "Stage labels by label_key: checking_hospitals, visa_timing, pricing, composing → the four labels shown. "
               "Done labels: “Checked verified hospitals in [CITY]”, “Worked out visa timing”, “Priced flights and "
               "stays”, “Plan put together”. T-002 to confirm keys.",
            "Stage labels by label_key, settled (T-005 §5.1; catalogue prg_*.v1): checking_hospitals, visa_timing, "
            "pricing, composing. The server sends text and done_text rendered, [HUB_CITY] filled (“Checked verified "
            "hospitals in Mumbai”); show them as sent.", 1, "02 build note labels")
    s = set_height(s, 3400, 3580, "02")
    return s


# ---------------------------------------------------------------- board 03
ASM_LI = ('<li style="display: flex; flex-direction: column; gap: 4px; align-items: flex-start"><span style="display: '
          'inline-flex; align-items: flex-start; gap: 4px; padding: 4px 10px; border-radius: 10px; background: #FFFFFF; '
          'border: 1px solid #D9D4CA; color: #17211F; font-size: 12px; line-height: 16px; font-weight: 500; max-width: '
          '100%; box-sizing: border-box"><span>{badge}</span></span><span style="font-size: 14px; line-height: 20px">'
          '{sentence}</span></li>')


def b03(s):
    s = rep(s, "Hospital A: the earliest planned dates of these options",
            "Hospital A: the earliest planned dates of the options we suggested", 1, "03 hdl_earliest.v2")
    s = rep(s, "Hospital C: the lowest estimated total of these options",
            "Hospital C: the lowest estimated total of the options we suggested", 1, "03 hdl_lowest_cost.v2")
    # compare table: visa row cells
    s = rerep(s, r'(<td style="[^"]*">)Not in totals</td>',
              r'\1<span style="display: block">Fee not known yet</span> <span style="display: block; font-size: 12px; '
              r'line-height: 16px; color: #56625E">Not in totals</span></td>', 3, "03 compare visa cells")
    # What we assumed: always-shown codes first (catalogue §3, T3b-m4)
    hub = ASM_LI.format(badge="City chosen for your country",
                        sentence="We planned your treatment in Mumbai, the city we use for travellers from your country.")
    care = ASM_LI.format(badge="Care to be confirmed by your hospital",
                         sentence="Care after discharge is planned as a guide only. Your hospital's care plan decides it.")
    s = rep(s, hub, "", 1, "03 assumptions: hub out of the first six")
    anchor = ASM_LI.format(badge="Hospital's written times",
                           sentence="Stay times come from each hospital's own written ranges. This covers time in "
                                    "hospital and time in the city after discharge.")
    s = rep(s, anchor, care + anchor, 1, "03 assumptions: care fourth")
    s = when(s, "No official fee row for the nationality (C-06 C1): the visa line stays, out of every total, with the "
                "badge and sentence asm_visa_fee_unknown.v2. Known fee: plain-text Official fee.",
             "No official fee row for the nationality (C-06 C1): the visa line stays, out of every total. Its cost text "
             "is cst_fee_not_known.v1 “Fee not known yet” (never “Awaiting quote”), with plain-text “Not in totals”. "
             "The badge and sentence asm_visa_fee_unknown.v2 sit in What we assumed, always shown. Known fee: "
             "plain-text Official fee.", "03-K when")
    s = rep(s, "label_code → chip (lbl_*.v1) and headline (hdl_*.v1, filled by code, C-18):",
            "label_code → chip (lbl_*.v1) and headline (hdl_*, filled by code, C-18; Earliest dates and Lowest "
            "estimate use hdl_*.v2, “of the options we suggested”; a changed option arrives as CUSTOM, board 05):",
            1, "03 build note labels")
    s = rep(s, "What we assumed: one badge and sentence per assumption code (asm_*.v2), in RenderedPlan order.",
            "What we assumed: one badge and sentence per assumption code (asm_*.v2). Always first, in this order, when "
            "present (catalogue §3, T3b-m4): Planning buffer, Visa fee not known, Awaiting quote, Hospital's range, You "
            "book your flights, Care to be confirmed. Then the rest in RenderedPlan order, six in all before Show all.",
            1, "03 build note assumptions")
    s = set_height(s, 5520, 5600, "03")
    return s


# ---------------------------------------------------------------- board 04
def b04(s):
    s = rerep(s, r'<td class="num" style="([^"]*)">Not in totals</td><td style="([^"]*text-align: right)"></td></tr>'
                 r'</tbody></table><div><span style="display: inline-flex; align-items: flex-start;[^"]*">(?:(?!</span>'
                 r'</span>).)*<span>Visa fee not known yet, not in totals</span></span></div>',
              r'<td class="num" style="\1">Fee not known yet</td><td style="\2"><span style="font-size: 12px; '
              r'line-height: 16px; color: #56625E">Not in totals</span></td></tr></tbody></table>', 1,
              "04 cost table visa row")
    s = rep(s, '<span style="font-size: 12px; line-height: 16px; font-weight: 400; color: #56625E">Our margin is shown '
               'on every line of your quote.</span>', "", 1, "04 margin line (C-12)")
    s = rep(s, "We check every hospital at the source, and again every 6 months.",
            "We check every hospital at the source.", 1, "04 drawer B claim (T3b-m7)")
    s = rep(s, "b: D11 adds Needs attention; D1 says the same and is not drawn twice.",
            "b: D11 adds Needs attention; D1 says the same and is not drawn twice. D32 is a renderer rule (v1.4): the "
            "second chip arrives in rendered.warnings[] with shown false; draw only chips with shown true.", 1,
            "04-D when")
    s = rep(s, "VISA_FEE_UNKNOWN shows “Not in totals” and the badge in place of a confidence chip.",
            "VISA_FEE_UNKNOWN: cost text “Fee not known yet” (cst_fee_not_known.v1) and plain-text “Not in totals” in "
            "place of a confidence chip; the badge sits in What we assumed (board 03).", 1, "04 build note visa")
    s = rep(s, "G-7 and C-12: no margin figure until the founder sets a margin policy. Say “Our margin is shown on every "
               "line of your quote.” (margin_minor stays null).",
            "G-7 and C-12: no margin figure and no margin line until the founder sets a margin policy (C-30; catalogue "
            "v1.4 did not adopt “Our margin is shown…”). margin_minor stays null. Still to be confirmed lists every "
            "required_confirmations[] entry (rc_*.v1) in RenderedPlan order, e.g. Foreigner registration and Flight "
            "details for your airport pickup when present (T3b-m5).", 1, "04 build note margin, rc")
    s = set_height(s, 6380, 6480, "04")
    return s


# ---------------------------------------------------------------- board 05
def b05(s):
    s = rep(s, "Main state: 2 items locked, the stay changed by chat, recovery stay being regenerated, a medical question "
               "refused",
            "Main state: 2 items locked, the stay changed by chat (so the option is now Changed by you), recovery stay "
            "being regenerated, a medical question refused", 1, "05 main caption")
    s = rep(s, 'color: #0B5550">Balanced · Hospital B</button>', 'color: #0B5550">Changed by you · Hospital B</button>', 1,
            "05 tab CUSTOM")
    head = (chip("Changed by you", "selected")
            + '<h2 style="margin: 0; font-size: 18px; line-height: 26px; font-weight: 600">Hospital B: your changed plan</h2>')
    s = rep(s, '</div><div style="display: flex; flex-wrap: wrap; align-items: center; gap: 12px"><span style="display: '
               'inline-flex; align-items: center; gap: 4px; padding: 4px 8px; border-radius: 999px; background: #FDF1E0;',
            '</div><div style="display: flex; flex-wrap: wrap; align-items: center; gap: 12px">' + head + '<span style="display: '
            'inline-flex; align-items: center; gap: 4px; padding: 4px 8px; border-radius: 999px; background: #FDF1E0;', 1,
            "05 headline hdl_custom.v1")
    # D: NO_ALTERNATIVE
    s = rep(s, '>No other choice</h3>', '>No other choice (NO_ALTERNATIVE)</h3>', 1, "05-D title")
    s = rep(s, '<strong style="font-weight: 600">We couldn\'t find another checked stay that fits.</strong> <span '
               'style="color: #17211F">Your stay hasn\'t changed.</span>',
            '<strong style="font-weight: 600">We couldn\'t find another checked choice that fits.</strong> <span '
            'style="color: #17211F">Your plan hasn\'t changed.</span>', 1, "05-D text")
    s = when(s, "Regenerate returns nothing that passes the rules. Nothing changes.",
             "Change, or a chat request for a preference (cheaper, kitchen, nearer), finds no other verified choice "
             "that fits: done reason NO_ALTERNATIVE, ntc_no_alternative.v1. Nothing changes. A need with no fit "
             "(step-free room, wheelchair cab) is different: the item gets Needs our team and its MISSING_DATA notice.",
             "05-D when")
    # G: interim health reminder = catalogue v2 (C-28, T3b-m2)
    s = rep(s, "Draft text: C8 v0.2, counsel review pending",
            "Interim text: catalogue v2 until counsel settles one text (C-28)", 1, "05-G tag")
    s = rep(s, "Thank you. Please don't share symptoms or medical details here. We try to keep only the type of treatment. "
               "If you request this journey, you'll share reports safely with the hospitals you choose.",
            "Please don't share medical details here. Our planner only needs the type of treatment. Our filters remove "
            "details they recognise, but they can miss some.", 1, "05-G text")
    s = when(s, "The health-details list matches. Matched terms are removed; the rest of the message still goes to the "
                "AI, and the filters can miss things (F-13). Text: c8.health_reminder (C8 v0.2).",
             "The health-details list matches. Matched terms are removed; the rest of the message still goes to the "
             "AI, and the filters can miss things (F-13). Text ntc_health_detail_reminder.v2: it ships until counsel "
             "settles one text (C-28, T3b-m2). C8 v0.2's c8.health_reminder must not ship in its place.", "05-G when")
    # H: CHANGE_FAILED + offline
    s = rep(s, ">State H · Error, offline</p>", ">State H1 · Change failed, offline</p>", 1, "05-H label")
    s = rep(s, ">Change failed or no connection</h3>", ">Change failed (CHANGE_FAILED) or no connection</h3>", 1,
            "05-H title")
    s = rep(s, '<span style="color: #17211F">Your plan hasn\'t changed. Try again or talk to a person.</span>',
            '<span style="color: #17211F">Your plan hasn\'t changed. Please try again.</span>', 1, "05-H text")
    s = when(s, "A chat turn fails, or the device is offline. The plan is never half-changed.",
             "A change fails validation after its retries, or would make a rule BLOCK: done reason CHANGE_FAILED, "
             "ntc_change_failed.v1. Nothing is queued, so no promise (PC-5). Offline: nothing is sent and the plan is "
             "never half-changed (the offline line is UI chrome; err_offline_chat.v1 proposed).", "05-H when")
    # new states H2 (errors), I, J, K, appended to the states grid
    labels_body = (
        '<ul style="margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 12px">'
        + '<li style="display: flex; flex-direction: column; gap: 4px; align-items: flex-start">' + chip("Changed by you", "selected")
        + '<p style="margin: 0; font-size: 16px; line-height: 24px; font-weight: 600">Hospital B: your changed plan</p></li>'
        + '<li style="display: flex; flex-direction: column; gap: 4px; align-items: flex-start">' + chip("Earliest dates")
        + '<p style="margin: 0; font-size: 16px; line-height: 24px; font-weight: 600">Hospital A: the earliest planned '
          'dates of the options we suggested</p></li>'
        + '<li style="display: flex; flex-direction: column; gap: 4px; align-items: flex-start">' + chip("Lowest estimate")
        + '<p style="margin: 0; font-size: 16px; line-height: 24px; font-weight: 600">Hospital C: the lowest estimated '
          'total of the options we suggested</p></li></ul>')
    p_i = panel("State I · Labels", "Labels after a change (CUSTOM, PC-6)", labels_body,
                "After a user version (chat change, Change, date move), an option whose items changed and whose label "
                "compares the whole option (Balanced, Earliest dates, Lowest estimate) becomes CUSTOM: lbl_custom.v1, "
                "hdl_custom.v1, and no Why this? line that compares it. The others keep their labels; Earliest dates and "
                "Lowest estimate use hdl_*.v2. A lock alone changes no label. Undo restores the parent's labels "
                "(contracts §7.2).")
    p_j = panel("State J · Kill switch in chat", "Planner paused during a turn (KILL_SWITCH, TURN)",
                user_bubble("Make it cheaper")
                + notice_bubble("Our online planner is paused right now. Your plan is saved as it is.", PAUSE_SVG),
                "Kill-switch flag on during a chat or Change turn (P5, P7; E92): no model call, plan unchanged, done "
                "reason KILL_SWITCH. Text ntc_kill_switch_turn.v1: no promise, because nothing is queued (PC-5). Lock, "
                "Undo and reading still work.")
    p_k = panel("State K · Fallback in chat", "No answer this time (COORDINATOR_FALLBACK, TURN)",
                user_bubble("Show a stay with a kitchen")
                + notice_bubble("We couldn't answer this online right now. Your plan is saved as it is. Nothing has been "
                                "booked or charged."),
                "A chat reply fails validation after its retry, or the chat or Change call fails. Nothing is stored or "
                "queued, so ntc_coordinator_fallback_turn.v1 makes no promise (PC-5). If a change was already stored in "
                "this turn, no notice: the What changed card stands.")
    p_l = panel("State H2 · Error, limit", "Error: can retry, cannot retry, too many changes",
                spec_label("a · retryable true · err_retryable.v1")
                + banner("We couldn't finish this.", "Please try again.", btns=buttons(BTN_OUTLINE.format(label="Try again")))
                + spec_label("b · retryable false · err_not_retryable.v1")
                + banner("We couldn't finish this, and nothing was saved.", "Please try again later.")
                + spec_label("c · 429 RATE_LIMITED · err_rate_limited.v1")
                + banner("You've made a lot of changes in a short time.", "Please wait a little, then try again.",
                         tone="neutral", svg=CLOCK_SVG),
                "A stream error event; nothing new is stored. a: retryable true. b: retryable false: no Try again and no "
                "promise, because nothing was saved (T-005 §5; catalogue §1a; T3b-M1). c: limit CHAT_TURNS, "
                "REGENERATIONS or BURST; Retry-After says when Send works again.")
    end_grid = '</section></div></section><section data-spec="1" style="background: #FFFFFF;'
    s = rep(s, end_grid, '</section>' + p_l + p_i + p_j + p_k + '</div></section><section data-spec="1" style="background: '
                         '#FFFFFF;', 1, "05 new states H2, I-K")
    s = rep(s, "Refusals and emergency replies never change the plan (AC-D3). Always add “Your plan has not changed.”",
            "Refusals and emergency replies never change the plan (AC-D3): add “Your plan has not changed.” under a "
            "refusal. The change-turn notices (D, H1, J, K) already say so; add nothing.", 1, "05 build note refusals")
    s = rep(s, "Lock and Change sit on every item except milestones (Clearance to fly home) and fixed lines (our fee).</li>",
            "Lock and Change sit on every item except milestones (Clearance to fly home) and fixed lines (our fee).</li>"
            '<li style="font-size: 14px; line-height: 20px">Labels come from the option event: label_code and the '
            "rendered headline. A changed Balanced, Earliest or Lowest option arrives as CUSTOM (Changed by you); never "
            "relabel in the browser (contracts §7.2).</li>"
            '<li style="font-size: 14px; line-height: 20px">Change-turn replies use ntc_no_alternative.v1, '
            "ntc_change_failed.v1, ntc_kill_switch_turn.v1 and ntc_coordinator_fallback_turn.v1; errors and limits use "
            "catalogue §1a. None promises a reply: nothing is queued.</li>", 1, "05 build notes added")
    s = set_height(s, 3600, 4420, "05")
    return s


# ---------------------------------------------------------------- board 06
def b06(s):
    s = rep(s, ">Notice 5 · KILL_SWITCH, COORDINATOR_FALLBACK</p>",
            ">Notice 5 · KILL_SWITCH, COORDINATOR_FALLBACK (scope PLAN)</p>", 1, "06-N5 label")
    s = rep(s, ">a · KILL_SWITCH · ntc_kill_switch.v2</p>", ">a · KILL_SWITCH, PLAN · ntc_kill_switch.v2</p>", 1, "06-N5a")
    s = rep(s, ">b · COORDINATOR_FALLBACK · ntc_coordinator_fallback.v2</p>",
            ">b · COORDINATOR_FALLBACK, PLAN · ntc_coordinator_fallback.v2</p>", 1, "06-N5b label")
    c_block = ('<div style="border-top: 1px solid #D9D4CA; padding-top: 12px; display: flex; flex-direction: column; '
               'gap: 8px">' + spec_label("c · Not this notice: a stream error, nothing stored · err_not_retryable.v1")
               + banner("We couldn't finish this, and nothing was saved.", "Please try again later.")
               + '</div>')
    s = rep(s, "Our team will prepare it within 2 business days. Nothing has been booked or charged.</p></div></div></div>",
            "Our team will prepare it within 2 business days. Nothing has been booked or charged.</p></div>" + c_block
            + "</div></div>", 1, "06-N5c")
    s = when(s, "a: kill-switch flag on (AC-D11). b: validation fails after 2 retries, a refusal no fallback answered, a "
                "timeout or an API error. [REPLY_TIME] shows as “within 2 business days” (F-15).",
             "a and b only when a COORDINATOR_FALLBACK version holding the answers is stored (create, or a change that "
             "needs a recompose), so a queue record backs “our team will prepare”. a: kill-switch flag on (AC-D11). b: "
             "validation fails after 2 retries, a refusal no fallback answered, or the model call times out or fails. "
             "c: a stream error event stores nothing, so it never shows this notice: 02-E or 05-H, without Try again "
             "when retryable is false, and no promise (T-005 §5; catalogue §1a; T3b-M1). Chat and Change turns use the "
             "TURN texts (board 05, J and K). [REPLY_TIME] = “within 2 business days” (F-15).", "06-N5 when")
    s = rep(s, ">Notice 9 · HEALTH_DETAIL_REMINDER · c8.health_reminder</p>",
            ">Notice 9 · HEALTH_DETAIL_REMINDER · ntc_health_detail_reminder.v2</p>", 1, "06-N9 label")
    s = rep(s, "Draft text: C8 v0.2, counsel review pending",
            "Interim text: catalogue v2 until counsel settles one text (C-28)", 1, "06-N9 tag")
    s = rep(s, "Thank you. Please don't share symptoms or medical details here. We try to keep only the type of treatment. "
               "If you request this journey, you'll share reports safely with the hospitals you choose.",
            "Please don't share medical details here. Our planner only needs the type of treatment. Our filters remove "
            "details they recognise, but they can miss some.", 1, "06-N9 text")
    s = when(s, "The health-details list matches chat text. Matched terms are removed before the AI; the rest of the "
                "message is sent, and filters can miss things (F-13). C8 v0.2 text; one text for C8 and the catalogue "
                "is proposed in the design note.",
             "The health-details list matches chat text. Matched terms are removed before the AI; the rest of the "
             "message is sent, and filters can miss things (F-13). Catalogue v2 ships until counsel settles one text "
             "for C8 and the catalogue (C-28; design note §6.2).", "06-N9 when")
    s = rep(s, "Wording: every notice is the catalogue v1.3 text for its template ID (C-10), slots filled by code. Notice 9 "
               "is C8 v0.2 (counsel review pending).",
            "Wording: every notice is the catalogue v1.4 text for its template ID (C-10), slots filled by code. Notice 9 "
            "is the interim catalogue text (C-28).", 1, "06 build note wording")
    return s


# ---------------------------------------------------------------- boards 07 and 09
def b07_09(s, b):
    s = rep(s, "You get one quote for everything. Every line shows the price, who you pay and our margin.",
            "You get one quote for everything. Every line shows the price and who you pay.", 1, b + " step 3 (C-12)")
    s = rep(s, "At cost plus our margin, shown on every line of your quote", "At cost plus our margin", 1,
            b + " travel line (C-12)")
    return s


def b07(s):
    s = b07_09(s, "07")
    s = when(s, "Request this journey on any option. Fee and margin are shown before anything is sent (G-7).",
             "Request this journey on any option. The fee is shown before anything is sent (G-7); no margin figure or "
             "per-line margin promise until the founder sets a margin policy (C-12, C-30).", "07-E when")
    s = when(s, "Save, Share, Email me my plan or Request is pressed without an account.",
             "Save, Share or Request is pressed without an account.", "07-A when")
    s = rep(s, "Fee from package_prices for the active price-test variant; margin wording per landing copy §8 (G-7).",
            "Fee from package_prices for the active price-test variant (G-7). No margin line (C-12; catalogue v1.4).", 1,
            "07 build note margin")
    return s


def b09(s):
    return b07_09(s, "09")


# ---------------------------------------------------------------- board 08
def b08(s):
    s = rep(s, '<span id="ma-h" style="font-size: 14px; line-height: 20px; color: #56625E">Usually up to 2 companions '
               'can come with you.</span>', "", 1, "08 helper (T3b-n1)")
    s = rep(s, "Hospital A: the earliest planned dates of these options",
            "Hospital A: the earliest planned dates of the options we suggested", 1, "08 hdl_earliest.v2")
    return s


BOARDS = {
    "Planner-01-Intake.dc.html": b01,
    "Planner-02-Progress.dc.html": b02,
    "Planner-03-Options.dc.html": b03,
    "Planner-04-Plan.dc.html": b04,
    "Planner-05-Refine.dc.html": b05,
    "Planner-06-Notices.dc.html": b06,
    "Planner-07-Save-Request.dc.html": b07,
    "Planner-08-Phone-A.dc.html": b08,
    "Planner-09-Phone-B.dc.html": b09,
    "Planner-10-Bengali.dc.html": lambda s: s,
}

if __name__ == "__main__":
    for name, fn in BOARDS.items():
        s = open(os.path.join(SRC, name), encoding="utf-8").read()
        s = shared(name, s)
        s = fn(s)
        open(os.path.join(DST, name), "w", encoding="utf-8").write(s)
    for label, n, old in LOG:
        print(f"{label:<40} x{n}  {old}")
    print(f"{len(LOG)} edits applied")
