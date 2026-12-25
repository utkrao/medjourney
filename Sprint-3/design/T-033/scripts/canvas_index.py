"""T-033: update project/canvas.json (frames that grew, neighbours moved, notes). Only these keys change."""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
src = os.path.join(HERE, "..", "before", "project", "canvas.json")
dst = os.path.join(HERE, "..", "root", "project", "canvas.json")
c = json.load(open(src, encoding="utf-8"))
B = c["boards"]
def setk(board, key, old, new):
    assert B[board][key] == old, (board, key, B[board][key], old)
    B[board][key] = new
setk("Planner-02-Progress.dc.html", "h", 3400, 3580)
setk("Planner-03-Options.dc.html", "h", 5520, 5600)
setk("Planner-04-Plan.dc.html", "h", 6380, 6480)
setk("Planner-05-Refine.dc.html", "h", 3600, 4420)
setk("Planner-07-Save-Request.dc.html", "y", 8140, 8220)
for b in ("Planner-08-Phone-A.dc.html", "Planner-09-Phone-B.dc.html", "Planner-10-Bengali.dc.html"):
    setk(b, "y", 11520, 12340)
n = c["notes"]
assert n["t003read"]["y"] == 8980
n["t003read"]["y"] = 9080
old_t = "Sprint 1 · AI Trip Planner: full flow and states (T-003, copy pass T-003b)"
assert n["t003title"]["text"] == old_t
n["t003title"]["text"] = "Sprint 1 · AI Trip Planner: full flow and states (T-003, copy passes T-003b and T-033)"
old_r = ("Copy pass T-003b (24 Dec 2026): every notice, chip, label, headline and display string is catalogue v1.3 text; "
         "the planner notice is C8 v0.2 (counsel review pending); reply times show as [REPLY_TIME] = within 2 business days.")
assert old_r in n["t003read"]["text"]
n["t003read"]["text"] = n["t003read"]["text"].replace(old_r,
    "Copy passes T-003b and T-033 (24 Dec 2026): every notice, chip, label, headline, error state and display string is "
    "catalogue v1.4 text; the planner notice is C8 v0.2 (counsel review pending); reply times show as [REPLY_TIME] = "
    "within 2 business days, and only where a record is written. Board 05 shows labels after a change (Changed by you) "
    "and the change-turn replies.")
json.dump(c, open(dst, "w", encoding="utf-8"), ensure_ascii=False)
# overlap check: frames and stickies (sticky height up to 4/3 w)
rects = []
for k, v in B.items():
    rects.append((k, v["x"], v["y"], v["x"] + v["w"], v["y"] + v["h"]))
for k, v in n.items():
    if v.get("kind") is None and "w" in v:
        rects.append(("note:" + k, v["x"], v["y"], v["x"] + v["w"], v["y"] + v["w"] * 4 / 3))
bad = 0
gaps = []
for i in range(len(rects)):
    for j in range(i + 1, len(rects)):
        a, b = rects[i], rects[j]
        if a[1] < b[3] and b[1] < a[3] and a[2] < b[4] and b[2] < a[4]:
            print("OVERLAP", a[0], b[0]); bad += 1
        # vertical gap for frames sharing x range
        if a[1] < b[3] and b[1] < a[3]:
            g = b[2] - a[4] if b[2] >= a[4] else a[2] - b[4]
            if g >= 0:
                gaps.append((g, a[0], b[0]))
print("overlaps:", bad, "| smallest vertical gaps:", sorted(gaps)[:4])
