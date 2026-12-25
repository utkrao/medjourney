"""WCAG 2.x contrast for the colour pairs T-033 placed (all existing tokens). Stdlib only."""
def lum(h):
    h = h.lstrip('#'); r, g, b = (int(h[i:i+2], 16) / 255 for i in (0, 2, 4))
    f = lambda c: c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
def ratio(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True); return (la + 0.05) / (lb + 0.05)
PAIRS = [
 ("Notice bubble text (05-J, 05-K)", "#17211F", "#FDF1E0", 4.5),
 ("Notice bubble icon (pause / info)", "#8A520C", "#FDF1E0", 3.0),
 ("Warning banner lead (02-E1/E2, 05-H1, 05-H2 a/b, 06-N5c)", "#8A520C", "#FDF1E0", 4.5),
 ("Warning banner body", "#17211F", "#FDF1E0", 4.5),
 ("Neutral banner (05-D, 05-H2 c)", "#17211F", "#F1EFEA", 4.5),
 ("Changed by you chip (05 main, 05-I)", "#0B5550", "#E6F2F0", 4.5),
 ("Earliest / Lowest label chips (05-I)", "#17211F", "#F1EFEA", 4.5),
 ("CUSTOM headline on page background (05 main)", "#17211F", "#FAF8F4", 4.5),
 ("05-I headlines on surface", "#17211F", "#FFFFFF", 4.5),
 ("Fee not known yet on surface (cards, timeline, tables)", "#17211F", "#FFFFFF", 4.5),
 ("Not in totals, muted on surface", "#56625E", "#FFFFFF", 4.5),
 ("User bubble (05-J, 05-K)", "#17211F", "#E6F2F0", 4.5),
 ("Try again button border on surface (UI)", "#8A938F", "#FFFFFF", 3.0),
 ("Try again button border on accent-50 (UI)", "#8A938F", "#FDF1E0", 3.0),
 ("Try again button text on its white fill", "#17211F", "#FFFFFF", 4.5),
 ("Spec labels (annotations) on surface", "#0B5550", "#FFFFFF", 4.5),
 ("Interim tag (annotation) on surface", "#56625E", "#FFFFFF", 4.5),
]
for name, fg, bg, need in PAIRS:
    r = ratio(fg, bg)
    print(f"| {name} | `{fg}` | `{bg}` | {r:.2f}:1 | {need:g}:1 | {'Pass' if r >= need else 'FAIL'} |")
