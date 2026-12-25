"""T-033 fix pass (QA T-036 §1: T33-M1, T33-m1 to m4, m6, n1). Board edits.

Reads the boards as served at 1798094926-1770 (../fixpass_before/project), writes ../root/project.
Counted replacements, as in edits.py: a moved or changed string stops the script.
"""
import os
import re
import sys

sys.path.insert(0, os.path.dirname(__file__))
from banners import banners, outline_buttons  # noqa: E402
from edits import LOG, WHEN, rep, rerep, when  # noqa: E402
from html_parts import PAUSE_SVG, banner, spec_label  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "..", "fixpass_before", "project")
DST = os.path.join(HERE, "..", "root", "project")

CALL_OLD = '<a href="#" style="width: 100%; min-height: 44px; box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 0 16px; border-radius: 10px; font-family: inherit; font-size: 16px; line-height: 24px; font-weight: 600; text-decoration: none; background: #9E2A1E; color: #FFFFFF; border: 1px solid #9E2A1E">'
CALL_NEW = CALL_OLD.replace("justify-content: center; gap: 8px;", "justify-content: center; text-align: center; gap: 8px;")


def call_button(s, b):
    """T33-M1: the number is India's (catalogue slot rule, T05-M3), so the button says so."""
    s = rep(s, CALL_OLD, CALL_NEW, 1, b + " call button style")
    s = rep(s, "</svg>Call [EMERGENCY NUMBER]</a>", "</svg>In India: call [EMERGENCY NUMBER]</a>", 1, b + " call button label (T33-M1)")
    return s


def banner_borders(s, b):
    """T33-m2: outline buttons inside tinted banners get the borderInput value #7E8783 (>= 3:1 on every tint)."""
    spans = []
    for a, e, bg in banners(s):
        if bg in ("#FDF1E0", "#F1EFEA", "#E6F2F0", "#FBE9E6"):
            spans += [(x, y) for x, y, _ in outline_buttons(s, a, e)]
    out, last = [], 0
    for x, y in spans:
        out.append(s[last:x])
        out.append(s[x:y].replace("border: 1px solid #8A938F", "border: 1px solid #7E8783", 1))
        last = y
    out.append(s[last:])
    if spans:
        LOG.append((b + " banner button borders (T33-m2)", len(spans), "#8A938F -> #7E8783"))
    return "".join(out)


def b01(s):
    i = s.index(">State H · Limit</p>")
    j = s.index("Talk to a person</button>", i)
    s = s[:j] + "Ask our team</button>" + s[j + len("Talk to a person</button>"):]
    LOG.append(("01-H Ask our team (T33-m3)", 1, "Talk to a person -> Ask our team"))
    s = rep(s, "Text err_daily_limit.v1; [PLAN_LIMIT] comes from config (3 [E]). No Sign up button: the text says the limit is per day (T-033).",
            "Text err_daily_limit.v1; [PLAN_LIMIT] comes from the 429 body's limit_value (API v1.1 §2.6; config 3 [E]). No Sign up button: "
            "the text says the limit is per day. Ask our team opens the email form, as in catalogue §1a (T33-m3).", 1, "01-H when")
    return s


def b05(s):
    # T33-m4 (C-34): TURN notices follow the API's presentation. Chat turn (P5): chat reply. Change (P7): banner like 05-D.
    old_bubble = "background: #FDF1E0; color: #8A520C; border-radius: 16px 16px 16px 4px"
    s = rep(s, old_bubble, "background: #F1EFEA; color: #17211F; border-radius: 16px 16px 16px 4px", 2, "05-J/K bubbles neutral")
    s = rep(s, ">Planner paused during a turn (KILL_SWITCH, TURN)</h3>",
            ">Planner paused during a turn (KILL_SWITCH, TURN): in chat, or on Change</h3>", 1, "05-J title")
    j_bubble_start = s.index('<p style="margin: 0; align-self: flex-end; max-width: 85%; background: #E6F2F0; padding: 12px 16px; '
                             'border-radius: 16px 16px 4px 16px; font-size: 14px; line-height: 20px; ">Make it cheaper</p>')
    s = s[:j_bubble_start] + spec_label("a · chat turn (P5): a chat reply") + s[j_bubble_start:]
    j_end_marker = "Our online planner is paused right now. Your plan is saved as it is.</p></div>"
    k = s.index(j_end_marker) + len(j_end_marker)
    s = (s[:k] + spec_label("b · Change on an item (P7): a banner, as 05-D")
         + banner("Our online planner is paused right now.", "Your plan is saved as it is.", tone="neutral", svg=PAUSE_SVG) + s[k:])
    LOG.append(("05-J both presentations (T33-m4)", 1, "chat reply + Change banner"))
    s = when(s, "Kill-switch flag on during a chat or Change turn (P5, P7; E92): no model call, plan unchanged, done reason KILL_SWITCH. "
                "Text ntc_kill_switch_turn.v1: no promise, because nothing is queued (PC-5). Lock, Undo and reading still work.",
             "Kill-switch flag on during a chat or Change turn (P5, P7; E92): no model call, plan unchanged, done reason KILL_SWITCH. "
             "Text ntc_kill_switch_turn.v1: no promise, because nothing is queued (PC-5). Shown by the event's presentation (C-34): "
             "a, a chat reply in the chat log (P5); b, a banner on the plan, like 05-D (P7, BANNER). Lock, Undo and reading still work.",
             "05-J when")
    s = when(s, "A chat reply fails validation after its retry, or the chat or Change call fails. Nothing is stored or queued, so "
                "ntc_coordinator_fallback_turn.v1 makes no promise (PC-5). If a change was already stored in this turn, no notice: the "
                "What changed card stands.",
             "A chat reply fails validation after its retry, or the chat or Change call fails: done reason FALLBACK. Nothing is stored "
             "or queued, so ntc_coordinator_fallback_turn.v1 makes no promise (PC-5). Drawn here as a chat reply (P5); on Change (P7) it "
             "is a banner like 05-D (C-34). If a change was already stored in this turn, no notice: the What changed card stands.",
             "05-K when")
    # CHANGE_FAILED (05-H1) is a change-turn notice too: neutral banner like 05-D (D48)
    m = re.search(r'<div role="status" style="display: flex; gap: 12px; align-items: flex-start; background: #FDF1E0; color: #8A520C;'
                  r'(?:(?!<div role="status").)*?We couldn\'t make that change\.', s, re.S)
    if not m:
        raise SystemExit("05-H1 banner not found")
    seg = m.group(0).replace("background: #FDF1E0; color: #8A520C;", "background: #F1EFEA; color: #17211F;", 1)
    s = s[:m.start()] + seg + s[m.end():]
    LOG.append(("05-H1 banner neutral (D48 = 05-D)", 1, "amber -> neutral-100"))
    s = rep(s, "Change-turn replies use ntc_no_alternative.v1, ntc_change_failed.v1, ntc_kill_switch_turn.v1 and "
               "ntc_coordinator_fallback_turn.v1; errors and limits use catalogue §1a. None promises a reply: nothing is queued.",
            "Change-turn replies use ntc_no_alternative.v1, ntc_change_failed.v1, ntc_kill_switch_turn.v1 and "
            "ntc_coordinator_fallback_turn.v1, shown by the notice's presentation (C-34): a chat reply in a chat turn, a neutral banner "
            "like 05-D on Change. Errors and limits use catalogue §1a. None promises a reply: nothing is queued.", 1, "05 build note")
    return s


def b06(s):
    s = call_button(s, "06")
    c_start = s.index('<div style="border-top: 1px solid #D9D4CA; padding-top: 12px; display: flex; flex-direction: column; gap: 8px">'
                      '<p data-spec="1" style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 500; color: #0B5550">c · Not this notice')
    c_end = s.index("</div></div></div>", c_start)
    # the c block is: wrapper div > [label p, banner div > (svg, inner div > span)] ; it ends where the card's inner column closes
    c_html = s[c_start:c_end + len("</div></div></div>")]
    assert c_html.count("<div") == c_html.count("</div>"), "c block not balanced"
    s = s[:c_start] + s[c_start + len(c_html):]
    LOG.append(("06-N5 panel c out of the card (T33-m1)", 1, "c block removed"))
    s = rep(s, "c: a stream error event stores nothing, so it never shows this notice: 02-E or 05-H, without Try again when retryable is "
               "false, and no promise (T-005 §5; catalogue §1a; T3b-M1).",
            "A stream error event stores nothing, so it never shows this notice: it shows 02-E2 or 05-H2 b (err_not_retryable.v1, no "
            "Try again, no promise; T-005 §5; catalogue §1a; T3b-M1).", 1, "06-N5 when")
    s = rep(s, "The hotline sentence and its button render only when a staffed line is configured (C-13, F-15); none is, so neither is drawn.",
            "The hotline sentence and its button render only when a staffed line is configured (C-13, F-15); none is, so neither is drawn. "
            "[EMERGENCY NUMBER] is India's number (catalogue slot rule, T05-M3), so the button reads “In India: call [EMERGENCY NUMBER]” "
            "(proposed ui_emergency_call_india.v1; T33-M1).", 1, "06-N1 when")
    return s


def b07_09(s, b):
    return rep(s, "We send your request. Hospitals reply with written estimates.",
               "We send your request and ask the hospitals for written estimates.", 1, b + " step 2 (T33-m6)")


def b09(s):
    s = call_button(s, "09")
    s = rep(s, "Shown at once, above everything. Planning is paused.",
            "Shown at once, above everything. Planning is paused. The call button names India (T33-M1).", 1, "09-P3 note")
    return b07_09(s, "09")


BOARDS = {
    "Planner-01-Intake.dc.html": b01,
    "Planner-02-Progress.dc.html": lambda s: s,
    "Planner-03-Options.dc.html": lambda s: s,
    "Planner-04-Plan.dc.html": lambda s: s,
    "Planner-05-Refine.dc.html": b05,
    "Planner-06-Notices.dc.html": b06,
    "Planner-07-Save-Request.dc.html": lambda s: b07_09(s, "07"),
    "Planner-09-Phone-B.dc.html": b09,
}

if __name__ == "__main__":
    for name, fn in BOARDS.items():
        s = open(os.path.join(SRC, name), encoding="utf-8").read()
        s = fn(s)
        s = banner_borders(s, name[8:10])
        open(os.path.join(DST, name), "w", encoding="utf-8").write(s)
    for label, n, old in LOG:
        print(f"{label:<44} x{n}  {old}")
    print(f"{len(LOG)} edits applied")
