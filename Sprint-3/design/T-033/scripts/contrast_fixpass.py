"""WCAG contrast for the pairs the T-033 fix pass changed or added (QA T-036 T33-m2, T33-m4, T33-M1). Stdlib only."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from contrast import ratio  # noqa: E402  (importing prints the v1.2 table to stderr-free stdout; suppressed below)
PAIRS = [
 ("Change-turn notice, chat reply (05-J a, 05-K): text", "#17211F", "#F1EFEA", 4.5),
 ("Change-turn notice, chat reply: icon (UI)", "#17211F", "#F1EFEA", 3.0),
 ("Change-turn banner (05-D, 05-H1, 05-J b): text and icon", "#17211F", "#F1EFEA", 4.5),
 ("Banner button border on amber, before (UI)", "#8A938F", "#FDF1E0", 3.0),
 ("Banner button border on amber, after: borderInput #7E8783 (UI)", "#7E8783", "#FDF1E0", 3.0),
 ("Banner button border on neutral-100, before (UI)", "#8A938F", "#F1EFEA", 3.0),
 ("Banner button border on neutral-100, after (UI)", "#7E8783", "#F1EFEA", 3.0),
 ("Banner button border on primary-50, before (UI)", "#8A938F", "#E6F2F0", 3.0),
 ("Banner button border on primary-50, after (UI)", "#7E8783", "#E6F2F0", 3.0),
 ("Banner button label on its white fill", "#17211F", "#FFFFFF", 4.5),
 ("Emergency call button (In India: call …)", "#FFFFFF", "#9E2A1E", 4.5),
]
if __name__ == "__main__":
    for name, fg, bg, need in PAIRS:
        r = ratio(fg, bg)
        print(f"| {name} | `{fg}` | `{bg}` | {r:.2f}:1 | {need:g}:1 | {'Pass' if r >= need else 'FAIL'} |")
