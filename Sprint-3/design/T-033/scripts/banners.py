"""List (or fix) outline buttons inside banners (role="status" boxes with a tinted background). T-033 fix pass."""
import re, sys, glob, os
def element_end(s, start):
    """Index just past the element whose start tag begins at start (balanced on that tag name)."""
    tag = re.match(r'<([a-z0-9]+)', s[start:]).group(1)
    depth, i = 0, start
    pat = re.compile(r'<(/?)%s\b[^>]*>' % tag)
    for m in pat.finditer(s, start):
        depth += -1 if m.group(1) else 1
        if depth == 0:
            return m.end()
    raise ValueError("unbalanced")
def banners(s):
    for m in re.finditer(r'<div role="status" style="([^"]*)">', s):
        bg = re.search(r'background: (#[0-9A-F]{6})', m.group(1))
        yield m.start(), element_end(s, m.start()), (bg.group(1) if bg else None)
def outline_buttons(s, a, b):
    for m in re.finditer(r'<button type="button" style="([^"]*border: 1px solid #8A938F[^"]*)">((?:(?!</button>).)*)</button>', s[a:b]):
        yield a + m.start(), a + m.end(), re.sub(r'<[^>]+>', '', m.group(2))
if __name__ == "__main__":
    fix = "--fix" in sys.argv
    d = sys.argv[1]
    for f in sorted(glob.glob(os.path.join(d, "Planner-[0-9][0-9]-*.dc.html"))):
        s = open(f, encoding="utf-8").read()
        found = []
        spans = []
        for a, b, bg in banners(s):
            if bg in ("#FDF1E0", "#F1EFEA", "#FBE9E6", "#E6F2F0"):
                for x, y, lab in outline_buttons(s, a, b):
                    found.append((bg, lab)); spans.append((x, y))
        if fix and spans:
            out, last = [], 0
            for x, y in spans:
                out.append(s[last:x]); out.append(s[x:y].replace("border: 1px solid #8A938F", "border: 1px solid #7E8783", 1)); last = y
            out.append(s[last:]); s = "".join(out)
            open(f, "w", encoding="utf-8").write(s)
        print(os.path.basename(f)[:10], found)
