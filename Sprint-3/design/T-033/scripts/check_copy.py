"""T-033 copy checker: boards vs catalogue v1.4 and C8 v0.2.

Usage: python3 -B check_copy.py BOARD_DIR [--json OUT] [--chrome] [--quiet]

For every planner board (Planner-NN-*.dc.html) it extracts product text (annotations with
data-spec excluded): text units (an inline run, or a block with its own text), single text
nodes, aria-label and placeholder values. Each catalogue / C8 string is turned into a regex
with its slots typed the way code fills them (hospital, provider, date, range, config).
A string is "drawn" when a unit or text node matches it in full, or (for strings that end a
sentence) when it is a whole sentence run inside a unit.
Reports:
  1. every template ID drawn, with its filled text(s) and boards  -> the copy deck (§7.1)
  2. near-misses: product units that look like a catalogue string (ratio >= 0.80) but do not match
  3. banned phrases in product text
  4. optional: the chrome list (units matching no catalogue / C8 string)
Stdlib only, offline.
"""
import difflib
import glob
import json
import os
import re
import sys
from html.parser import HTMLParser

sys.path.insert(0, os.path.dirname(__file__))
from catalogue import parse_catalogue, parse_c8  # noqa: E402

INLINE = {"span", "strong", "em", "b", "i", "a", "small", "abbr", "code", "output", "time", "mark", "sup", "sub"}
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}
SKIP = {"script", "style", "helmet", "svg", "title", "head"}

# ---- slot types (how code fills them; boards show placeholders on purpose) ----
DATE = r"(?:\d{1,2} [A-Z][a-z]{2} \d{4}|\[DATE\])"
RANGE_D = r"(?:\d{1,2}(?:–\d{1,2})? [A-Z][a-z]{2}(?: \d{4})?(?: – \d{1,2} [A-Z][a-z]{2})? \d{4}|\d{1,2}–\d{1,2} [A-Z][a-z]{2} \d{4}|\[RANGE\])"
DATE_OR_RANGE = r"(?:%s|%s)" % (RANGE_D, DATE)
MONEY = r"(?:\[(?:US\$|KES|BDT|৳|LOCAL) RANGE\]|US\$[\d,]+(?:–[\d,]+)?|৳[\d,]+(?:–[\d,]+)?)"
HOSP = r"(?:Hospital [A-D]|Test Hospital T\d+ \(synthetic\))"
PROV = r"(?:Stay [A-C]|Cab partner [A-C]|Care partner [A-C]|Flight partner [A-C]|Interpreter partner [A-C])"
SLOTS = {
    "[REPLY_TIME]": r"(?:within 2 business days)",
    "[EMERGENCY NUMBER]": r"\[EMERGENCY NUMBER\]",
    "[HOTLINE]": r"\[HOTLINE\]",
    "[STALE_PERIOD]": r"(?:\d+ months)",
    "[PLAN_LIMIT]": r"\d+",
    "[LIMIT]": r"\d+",
    "[DATE]": DATE,
    "[START]": DATE_OR_RANGE,
    "[END]": DATE_OR_RANGE,
    "[RANGE]": DATE_OR_RANGE,
    "[US$ RANGE]": MONEY,
    "[US$ AMOUNT]": r"(?:\[US\$ (?:AMOUNT|FEE)\]|US\$[\d,]+)",
    "[LOCAL RANGE]": MONEY,
    "[HOSPITAL]": HOSP,
    "[PROVIDER]": PROV,
    "[HUB_CITY]": r"(?:Mumbai|Kolkata)",
    "[LIST]": r".+?",
    "[TIER]": r"(?:Essential|Complete|Free)",
    "[IN_PERSON_LOCATION]": r".+?",
    "[APPLY_WINDOW]": r"\d+–\d+",
    "[NIGHTS]": r"\d+(?:–\d+)?",
    "[ROOMS]": r"\d+",
    "[TRAVELLERS]": r"\d+",
    "[ACCREDITATION]": r"[A-Z]{2,6}",
}
PH = [
    (r"\{\{hospital:[^}]+\}\}", HOSP),
    (r"\{\{provider:[^}]+\}\}", PROV),
    (r"\{\{accreditation:[^}]+\}\}", r"[A-Z]{2,6}-accredited \(checked %s\)" % DATE),
    (r"\{\{distance:[^}]+\}\}", r"(?:\[DISTANCE\]|\d+(?:\.\d+)? km)"),
    (r"\{\{date:[^}]+\}\}", DATE),
    (r"\{\{total:[^}]+\}\}", MONEY),
    (r"\{\{flight_route:[^}]+\}\}", r"[A-Z]{3} → [A-Z]{3}(?:, nonstop)?"),
]


def to_regex(t):
    t = re.sub(r"\s*\{\?HOTLINE:[^}]*\}", "", t)  # hidden until a staffed line is configured (C-13, F-15)
    out = ""
    i = 0
    tokens = re.compile(r"\[[A-Z_$ ৳]+\]|\{\{[^}]+\}\}")
    for m in tokens.finditer(t):
        out += re.escape(t[i:m.start()])
        tok = m.group(0)
        if tok in SLOTS:
            if tok == "[REPLY_TIME]":
                out = out[:-2] if out.endswith("\\ ") else out  # optional slot: drop it and the space before
                out += r"(?: " + SLOTS[tok] + r")?"
            else:
                out += SLOTS[tok]
        else:
            rep = None
            for pat, rx in PH:
                if re.fullmatch(pat, tok):
                    rep = rx
            out += rep if rep else re.escape(tok)
        i = m.end()
    out += re.escape(t[i:])
    return out


class Node:
    __slots__ = ("tag", "attrs", "children", "parent", "spec")

    def __init__(self, tag, attrs, parent):
        self.tag, self.attrs, self.children, self.parent = tag, attrs, [], parent
        self.spec = ("data-spec" in attrs) or (parent.spec if parent else False)


class P(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("root", {}, None)
        self.cur = self.root
        self.skip = 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if self.skip or tag in SKIP:
            if tag not in VOID:
                self.skip += 1
            return
        n = Node(tag, a, self.cur)
        self.cur.children.append(n)
        if tag not in VOID:
            self.cur = n

    def handle_startendtag(self, tag, attrs):
        if self.skip:
            return
        self.cur.children.append(Node(tag, dict(attrs), self.cur))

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
        if not self.skip:
            self.cur.children.append(d)


def norm(s):
    return " ".join(s.split())


def full_text(n):
    out = []
    for c in n.children:
        out.append(c if isinstance(c, str) else full_text(c))
    return "".join(out)


def has_direct_text(n):
    return any(isinstance(c, str) and c.strip() for c in n.children)


def walk(n):
    yield n
    for c in n.children:
        if not isinstance(c, str):
            yield from walk(c)


def units(path):
    """Return product strings of a board: [(kind, text)]."""
    p = P()
    p.feed(open(path, encoding="utf-8").read())
    xdc = None
    for n in walk(p.root):
        if n.tag == "x-dc":
            xdc = n
            break
    xdc = xdc or p.root
    out = []
    seen_units = set()
    for n in walk(xdc):
        if n.spec:
            continue
        for k in ("aria-label", "placeholder"):
            if n.attrs.get(k):
                out.append((k, norm(n.attrs[k])))
        for c in n.children:
            if isinstance(c, str) and c.strip():
                out.append(("node", norm(c)))
                # unit: climb inline ancestors
                u = n
                while u.tag in INLINE and u.parent is not None and u.parent.tag in INLINE:
                    u = u.parent
                if u.tag in INLINE and u.parent is not None and has_direct_text(u.parent) and not u.parent.spec:
                    u = u.parent
                if id(u) not in seen_units:
                    seen_units.add(id(u))
                    out.append(("unit", norm(full_text(u))))
    return out


def build_patterns():
    cat = parse_catalogue()
    c8 = parse_c8()
    pats = []
    for src, d in (("catalogue v1.4", cat), ("C8 v0.2", c8)):
        for tid, parts in d.items():
            for part, text in parts:
                if text in ("—",):
                    continue
                rx = re.compile(to_regex(text))
                pats.append((tid, part, text, rx, src))
    return pats


BANNED = [
    (r"24[- ]?hour|24/7|round[- ]the[- ]clock", "24-hour line"),
    (r"call[- ]?back|call you back", "call-back"),
    (r"WhatsApp", "WhatsApp"),
    (r"\bbest\b|No\. ?1|number one|guaranteed?\b|world[- ]class", "hype word"),
    (r"within (?:one|1|a) (?:business |working )?day|next business day|within \d+ hours?", "fixed reply time"),
    (r"send your plan by email|we'll email your plan|Email me my plan", "email promise with no record"),
    (r"margin is shown|shown on every line|shows the price, who you pay and our margin", "margin line (C-12)"),
    (r"again every 6 months|every six months", "6-month re-check claim"),
    (r"We try to keep only the type of treatment", "C8 v0.2 health reminder (catalogue v2 ships)"),
    (r"US\$\s?\d|৳\s?\d|KES\s?\d|₹\s?\d", "real-looking price"),
]
REPLY_PROMISE = re.compile(r"(?:will|'ll) (?:prepare|contact|reply|get back|call)|replies by email|reply by email", re.I)


def scan(board_dir):
    pats = build_patterns()
    files = sorted(glob.glob(os.path.join(board_dir, "Planner-[0-9][0-9]-*.dc.html")))
    drawn = {}  # (tid, part) -> {text: set(boards)}
    near = []
    banned = []
    promises = []
    chrome = {}
    for f in files:
        board = os.path.basename(f)[8:10]
        us = units(f)
        for kind, t in us:
            matched = False
            for tid, part, text, rx, src in pats:
                hit = None
                if rx.fullmatch(t):
                    hit = t
                elif kind == "unit" and text[-1:] in ".?!…":
                    m = re.search(r"(?:^|(?<=[.?!…] ))(?:%s)(?= |$)" % rx.pattern, t)
                    if m:
                        hit = m.group(0)
                if hit:
                    matched = True
                    drawn.setdefault((tid, part, src), {}).setdefault(hit, set()).add(board)
            for pat, why in BANNED:
                if re.search(pat, t, re.I):
                    banned.append((board, why, t))
            if kind == "unit" and REPLY_PROMISE.search(t):
                promises.append((board, t))
            if not matched and kind in ("unit", "aria-label", "placeholder"):
                chrome.setdefault(t, set()).add(board)
                # near-miss check
                for tid, part, text, rx, src in pats:
                    tt = re.sub(r"\[[A-Z_$ ৳]+\]|\{\{[^}]+\}\}|\{\?HOTLINE:[^}]*\}", "", text)
                    if abs(len(tt) - len(t)) > 0.35 * max(len(tt), 1) or len(tt) < 12:
                        continue
                    sm = difflib.SequenceMatcher(None, t, tt)
                    if sm.quick_ratio() >= 0.80 and sm.ratio() >= 0.80:
                        near.append((board, tid, round(sm.ratio(), 2), t))
    # chrome units fully covered by drawn strings are not chrome
    return files, pats, drawn, near, banned, promises, chrome


if __name__ == "__main__":
    d = sys.argv[1]
    files, pats, drawn, near, banned, promises, chrome = scan(d)
    ids = sorted({k[0] for k in drawn})
    cat_ids = sorted({k[0] for k in drawn if k[2] == "catalogue v1.4"})
    c8_ids = sorted({k[0] for k in drawn if k[2] == "C8 v0.2"})
    if "--quiet" not in sys.argv:
        for (tid, part, src), texts in sorted(drawn.items()):
            for t, bs in sorted(texts.items()):
                print(f"DRAWN\t{src}\t{tid}\t{part}\t{t}\t{', '.join(sorted(bs))}")
    for b, tid, r, t in near:
        print(f"NEAR\t{b}\t{tid}\t{r}\t{t}")
    for b, why, t in banned:
        print(f"BANNED\t{b}\t{why}\t{t}")
    for b, t in promises:
        print(f"PROMISE\t{b}\t{t}")
    if "--chrome" in sys.argv:
        for t, bs in sorted(chrome.items(), key=lambda x: (min(x[1]), x[0])):
            print(f"CHROME\t{', '.join(sorted(bs))}\t{t}")
    print(f"SUMMARY boards={len(files)} catalogue_ids_drawn={len(cat_ids)} c8_ids_drawn={len(c8_ids)} "
          f"near_misses={len(near)} banned={len(banned)} reply_promise_units={len(promises)}")
    if "--json" in sys.argv:
        out = sys.argv[sys.argv.index("--json") + 1]
        json.dump({"drawn": [{"id": k[0], "part": k[1], "source": k[2], "texts": {t: sorted(b) for t, b in v.items()}}
                             for k, v in sorted(drawn.items())],
                   "near": near, "banned": banned, "promises": promises,
                   "chrome": {t: sorted(b) for t, b in chrome.items()}}, open(out, "w"), ensure_ascii=False, indent=1)
