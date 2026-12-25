"""T-033 rough layout estimator for .dc.html boards (no browser: the sandbox blocks one).

Estimates the content height of each board's root column from inline styles: flex rows and
columns with gap and wrap, CSS grid repeat(N), 2-column lists, tables, buttons, inputs, and
text wrapped by an average glyph width per font size. It is crude, so use it for DELTAS:
compare a board before and after an edit with the same model, then move the frame by that.
Usage: python3 -B estimate.py BEFORE_DIR AFTER_DIR
"""
import glob
import math
import os
import re
import sys
from html.parser import HTMLParser

VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}
SKIP = {"script", "style", "helmet", "title", "head"}
INLINE = {"span", "strong", "em", "b", "i", "a", "small", "abbr", "code", "output", "label", "time"}


class N:
    __slots__ = ("tag", "a", "st", "kids", "parent")

    def __init__(self, tag, a, parent):
        self.tag, self.a, self.kids, self.parent = tag, a, [], parent
        self.st = parse_style(a.get("style", ""))


def parse_style(s):
    d = {}
    for part in s.split(";"):
        if ":" in part:
            k, v = part.split(":", 1)
            d[k.strip()] = v.strip()
    return d


class P(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = N("root", {}, None)
        self.cur = self.root
        self.skip = 0

    def handle_starttag(self, tag, attrs):
        if self.skip or tag in SKIP:
            if tag not in VOID:
                self.skip += 1
            return
        n = N(tag, dict(attrs), self.cur)
        self.cur.kids.append(n)
        if tag not in VOID and tag != "svg":
            self.cur = n
        elif tag == "svg":
            self.cur = n

    def handle_startendtag(self, tag, attrs):
        if not self.skip:
            self.cur.kids.append(N(tag, dict(attrs), self.cur))

    def handle_endtag(self, tag):
        if self.skip:
            if tag not in VOID:
                self.skip -= 1
            return
        n = self.cur
        while n is not self.root and n.tag != tag:
            n = n.parent
        if n is not self.root:
            self.cur = n.parent

    def handle_data(self, d):
        if not self.skip and self.cur.tag != "svg" and not (self.cur.parent and self.cur.parent.tag == "svg"):
            if self.cur.tag in ("path", "circle", "line", "polyline", "rect", "polygon"):
                return
            self.cur.kids.append(d)


def px(v, ref=0.0):
    if v is None:
        return None
    v = v.strip()
    m = re.match(r"^(-?\d+(?:\.\d+)?)px$", v)
    if m:
        return float(m.group(1))
    m = re.match(r"^(-?\d+(?:\.\d+)?)%$", v)
    if m:
        return ref * float(m.group(1)) / 100.0
    if v == "0":
        return 0.0
    return None


def box4(v):
    if not v:
        return (0, 0, 0, 0)
    vals = [px(x) or 0 for x in v.split()]
    if len(vals) == 1:
        return (vals[0],) * 4
    if len(vals) == 2:
        return (vals[0], vals[1], vals[0], vals[1])
    if len(vals) == 3:
        return (vals[0], vals[1], vals[2], vals[1])
    return tuple(vals[:4])


def gaps(st):
    g = st.get("gap")
    if g:
        parts = g.split()
        r = px(parts[0]) or 0
        c = px(parts[1]) if len(parts) > 1 else r
        return r, (c or 0)
    return (px(st.get("row-gap")) or 0, px(st.get("column-gap")) or 0)


def font(n, inh):
    fs = px(n.st.get("font-size")) or inh[0]
    lh = px(n.st.get("line-height")) or (inh[1] if px(n.st.get("font-size")) is None else round(fs * 1.4))
    fw = n.st.get("font-weight") or inh[2]
    if n.tag in ("h1", "h2", "h3", "strong", "b", "th") and not n.st.get("font-weight"):
        fw = "600"
    return (fs, lh, fw)


def glyph(fs, fw):
    try:
        w = int(fw)
    except (TypeError, ValueError):
        w = 400
    return fs * (0.56 if w >= 600 else 0.53)


def text_of(n):
    out = []
    for k in n.kids:
        if isinstance(k, str):
            out.append(k)
        elif k.tag not in ("svg",):
            out.append(text_of(k))
    return "".join(out)


def is_block_kid(k):
    if isinstance(k, str):
        return False
    d = k.st.get("display", "")
    if d in ("block", "flex", "grid", "list-item", "table"):
        return True
    if d.startswith("inline"):
        return False
    return k.tag not in INLINE and k.tag not in ("svg", "button", "input", "img", "br")


def measure(n, w, inh=(16, 24, "400")):
    """Return (height, intrinsic_width) of node n given available width w."""
    if isinstance(n, str):
        t = " ".join(n.split())
        if not t:
            return 0, 0
        fs, lh, fw = inh
        tw = len(t) * glyph(fs, fw)
        lines = max(1, math.ceil(tw / max(w, 1)))
        return lines * lh, min(tw, w)
    st = n.st
    if st.get("display") == "none":
        return 0, 0
    f = font(n, inh)
    if n.tag == "svg":
        return float(n.a.get("height", 0) or 0), float(n.a.get("width", 0) or 0)
    if n.tag == "input":
        return max(px(st.get("min-height")) or 0, 44), w
    pt, pr, pb, pl = box4(st.get("padding"))
    if st.get("padding-left"):
        pl = px(st.get("padding-left")) or pl
    if st.get("padding-top"):
        pt = px(st.get("padding-top")) or pt
    bw = 0
    b = st.get("border", "")
    m = re.match(r"(\d+)px", b)
    if m:
        bw = float(m.group(1))
    bt = bw + (px((st.get("border-top", "").split() or ["0"])[0]) or 0)
    bb = bw + (px((st.get("border-bottom", "").split() or ["0"])[0]) or 0)
    width = px(st.get("width"), w)
    maxw = px(st.get("max-width"), w)
    inner_w = width if width is not None else w
    if maxw is not None:
        inner_w = min(inner_w, maxw)
    inner_w = inner_w - pl - pr - 2 * bw
    kids = [k for k in n.kids if not (isinstance(k, str) and not k.strip())]
    disp = st.get("display", "")
    fixed_h = px(st.get("height"))
    if fixed_h is not None and n.tag != "div" or (fixed_h is not None and n.parent and n.parent.tag == "x-dc"):
        return fixed_h, inner_w
    rg, cg = gaps(st)
    h = 0
    iw = 0
    if disp == "grid":
        m = re.search(r"repeat\((\d+)", st.get("grid-template-columns", ""))
        cols = int(m.group(1)) if m else 1
        cw = (inner_w - cg * (cols - 1)) / cols
        rows = [kids[i:i + cols] for i in range(0, len(kids), cols)]
        for r in rows:
            h += max(measure(k, cw, f)[0] for k in r)
        h += rg * max(0, len(rows) - 1)
        iw = inner_w
    elif disp in ("flex", "inline-flex") and st.get("flex-direction", "row").startswith("column"):
        hs = [measure(k, inner_w, f) for k in kids]
        h = sum(x[0] for x in hs) + rg * max(0, len(hs) - 1)
        iw = max([x[1] for x in hs] + [0])
    elif disp in ("flex", "inline-flex"):
        wrap = st.get("flex-wrap") == "wrap"
        items = []
        for k in kids:
            basis = None
            if not isinstance(k, str):
                fl = k.st.get("flex", "")
                mm = re.search(r"(\d+)px", fl)
                if mm:
                    basis = float(mm.group(1))
                if k.st.get("min-width") and px(k.st.get("min-width")):
                    basis = max(basis or 0, px(k.st.get("min-width")))
            ih, iwk = measure(k, inner_w, f)
            if basis is not None:
                iwk = max(iwk, basis)
            if not isinstance(k, str) and k.tag == "button":
                iwk += 2
            items.append((k, iwk, basis))
        if wrap:
            lines, cur, curw = [], [], 0
            for it in items:
                need = it[1] + (cg if cur else 0)
                if cur and curw + need > inner_w + 0.5:
                    lines.append(cur)
                    cur, curw = [it], it[1]
                else:
                    cur.append(it)
                    curw += need
            if cur:
                lines.append(cur)
            for ln in lines:
                free = inner_w - sum(x[1] for x in ln) - cg * (len(ln) - 1)
                grow = [x for x in ln if not isinstance(x[0], str) and (x[0].st.get("flex", "").startswith("1") or x[2])]
                hh = 0
                for x in ln:
                    ww = x[1] + (free / len(grow) if x in grow and grow else 0)
                    hh = max(hh, measure(x[0], max(ww, 1), f)[0])
                h += hh
            h += rg * max(0, len(lines) - 1)
            iw = inner_w if len(lines) > 1 else sum(x[1] for x in items) + cg * max(0, len(items) - 1)
        else:
            total = sum(x[1] for x in items) + cg * max(0, len(items) - 1)
            grow = [x for x in items if not isinstance(x[0], str) and (x[0].st.get("flex", "").startswith("1") or x[2])]
            free = inner_w - total
            hh = 0
            for x in items:
                ww = x[1]
                if free < 0 and grow and x in grow:
                    ww = max(40, x[1] + free / len(grow))
                elif free > 0 and grow and x in grow:
                    ww = x[1] + free / len(grow)
                elif free < 0 and not grow:
                    ww = max(40, x[1] * inner_w / max(total, 1))
                hh = max(hh, measure(x[0], ww, f)[0])
            h = hh
            iw = min(total, inner_w)
    elif n.tag == "table":
        rows = [k for k in walk(n) if not isinstance(k, str) and k.tag == "tr"]
        for r in rows:
            cells = [c for c in r.kids if not isinstance(c, str) and c.tag in ("td", "th")]
            if cells:
                cw = inner_w / len(cells)
                h += max(measure(c, cw, f)[0] for c in cells)
        cap = [k for k in n.kids if not isinstance(k, str) and k.tag == "caption"]
        for c in cap:
            h += measure(c, inner_w, f)[0]
        iw = inner_w
    elif n.tag == "ul" and st.get("columns", "").startswith("2"):
        cw = (inner_w - (px(st.get("column-gap")) or 0)) / 2
        tot = sum(measure(k, cw - 20, f)[0] for k in kids)
        h = tot / 2 + 10
        iw = inner_w
    else:
        # block flow: runs of inline content become paragraphs; block kids stack
        run = []

        def flush():
            nonlocal h, iw
            if not run:
                return
            t = "".join(text_of(k) if not isinstance(k, str) else k for k in run)
            t = " ".join(t.split())
            boxes = [k for k in run if not isinstance(k, str) and (k.tag in ("button", "input", "svg") or
                                                                    k.st.get("display", "").startswith("inline-flex"))]
            if t:
                lh = f[1]
                tw = len(t) * glyph(f[0], f[2]) + sum(16 for _ in boxes)
                lines = max(1, math.ceil(tw / max(inner_w, 1)))
                hh = lines * lh
                for bx in boxes:
                    hh = max(hh, measure(bx, inner_w, f)[0])
                h += hh
                iw = max(iw, min(tw, inner_w))
            elif boxes:
                h += max(measure(bx, inner_w, f)[0] for bx in boxes)
            run.clear()

        for k in kids:
            if is_block_kid(k):
                flush()
                kh, kw = measure(k, inner_w, f)
                mt = px(k.st.get("margin-top")) or 0 if not isinstance(k, str) else 0
                h += kh + (mt or 0)
                iw = max(iw, kw)
            else:
                run.append(k)
        flush()
    if n.tag == "button" or px(st.get("min-height")):
        h = max(h, px(st.get("min-height")) or 44)
    return h + pt + pb + bt + bb, iw + pl + pr + 2 * bw


def walk(n):
    yield n
    for k in n.kids:
        if not isinstance(k, str):
            yield from walk(k)


def board_height(path):
    p = P()
    p.feed(open(path, encoding="utf-8").read())
    xdc = next((k for k in walk(p.root) if k.tag == "x-dc"), p.root)
    rootdiv = next(k for k in xdc.kids if not isinstance(k, str) and k.tag == "div")
    w = px(rootdiv.st.get("width")) or 1440
    st = dict(rootdiv.st)
    rootdiv.st = {k: v for k, v in st.items() if k != "height"}
    h, _ = measure(rootdiv, w)
    return round(h), int(px(st.get("height")) or 0)


if __name__ == "__main__":
    a, b = sys.argv[1], sys.argv[2]
    print(f"{'board':<34}{'frame':>7}{'est.before':>12}{'est.after':>11}{'delta':>8}{'frame+delta':>13}")
    for f in sorted(glob.glob(os.path.join(a, "Planner-[0-9][0-9]-*.dc.html"))):
        name = os.path.basename(f)
        hb, fb = board_height(f)
        ha, fa = board_height(os.path.join(b, name))
        print(f"{name:<34}{fb:>7}{hb:>12}{ha:>11}{ha - hb:>8}{fb + ha - hb:>13}   (after frame {fa})")
