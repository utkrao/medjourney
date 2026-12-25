"""Parse the planner message catalogue (v1.4) and C8 v0.2 microcopy into {id: [texts]}.

T-033. Stdlib only. Reads:
  Sprint-1/planner/safety/notice-templates.md   (catalogue, owner mj-ai-engineer, C-10)
  Phase-0/legal/drafts/planner-notice-C8.md     (C8 v0.2 §3 microcopy)
Each entry: id -> list of (part, text). Parts: "text" (default), "badge", "sentence",
"chip", "headline", "active", "done".
Run directly to print every parsed string for a manual eyeball check.
"""
import os
import re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
CAT = os.path.join(ROOT, "Sprint-1", "planner", "safety", "notice-templates.md")
C8 = os.path.join(ROOT, "Phase-0", "legal", "drafts", "planner-notice-C8.md")

ID_RE = re.compile(r"`([a-z0-9]+_[a-z0-9_]+\.v\d+)`")
KEEP_PARENS = {"tot_user_arranged.v1", "dt_planned_single.v1", "dt_planned_range.v1"}


def _cells(line):
    parts = [c.strip() for c in line.strip().strip("|").split("|")]
    return parts


def _unbt(s):
    return s.replace("`", "").strip()


def parse_catalogue(path=CAT):
    text = open(path, encoding="utf-8").read()
    out = {}
    section = None
    for line in text.split("\n"):
        h = re.match(r"^##\s+(\S+)", line)
        if h:
            section = h.group(1)
            continue
        if line.startswith("| `") and section:
            c = _cells(line)
            tid = _unbt(c[0])
            if not ID_RE.fullmatch("`" + tid + "`"):
                continue
            if section == "1.":  # notices: id | code | when | effect | english | bn
                out.setdefault(tid, []).append(("text", c[4]))
            elif section == "1a.":  # id | ui state | trigger | english
                out.setdefault(tid, []).append(("text", c[3]))
            elif section == "2.":  # id | code | rule | chip text
                if c[3] not in ("—",) and not c[3].startswith("— "):
                    out.setdefault(tid, []).append(("text", c[3]))
            elif section == "3.":  # id | code | badge | sentence
                out.setdefault(tid, []).append(("badge", c[2]))
                out.setdefault(tid, []).append(("sentence", c[3]))
            elif section == "3a.":  # id | field | line
                out.setdefault(tid, []).append(("text", c[2]))
            elif section == "4.":  # lbl id | code | chip | hdl id | headline
                out.setdefault(tid, []).append(("chip", c[2]))
                out.setdefault(_unbt(c[3]), []).append(("headline", c[4]))
            elif section == "5.":  # id | reason | slot | line
                out.setdefault(tid, []).append(("text", c[3]))
            elif section == "6.":  # visa lines (id | when | line) or progress (id | key | active | done)
                if len(c) == 3:
                    out.setdefault(tid, []).append(("text", c[2]))
                elif len(c) == 4:
                    out.setdefault(tid, []).append(("active", c[2]))
                    out.setdefault(tid, []).append(("done", c[3]))
            continue
        if section == "6." and line.startswith("**") and "`" in line:
            _inline(line, out)
    return out


def _inline(line, out):
    """Inline display-string paragraphs: `id` Text · `id` Text ..."""
    ms = list(ID_RE.finditer(line))
    for i, m in enumerate(ms):
        tid = m.group(1)
        if tid in out:  # first definition wins; later mentions are prose
            continue
        end = ms[i + 1].start() if i + 1 < len(ms) else len(line)
        seg = line[m.end():end]
        # stop at prose markers
        for stop in (" **", ". Inclusion", " (\"Pending\"", " "):
            k = seg.find(stop)
            if k >= 0:
                seg = seg[:k]
        seg = seg.strip()
        seg = re.sub(r"\s*·\s*$", "", seg).strip()
        if tid not in KEEP_PARENS:
            seg = re.sub(r"\s*\([^()]*\)\s*$", "", seg).strip()
        if seg.endswith(".") and tid.startswith(("sts_", "cnf_", "prc_", "flg_", "pay_", "rc_", "ttl_", "ms_", "dt_", "cst_", "tot_")):
            seg = seg[:-1]
        if seg.startswith(":"):
            seg = seg[1:].strip()
        if seg:
            out[tid] = [("text", seg)]
    # the disclaimer paragraph: **Disclaimer** `dsc_ai_draft.v1` (G-4; ...): text
    m = re.match(r"\*\*Disclaimer\*\* `(dsc_ai_draft\.v\d+)` \([^)]*\): (.+)$", line)
    if m:
        out[m.group(1)] = [("text", m.group(2).strip())]


def parse_c8(path=C8):
    out = {}
    for line in open(path, encoding="utf-8").read().split("\n"):
        m = re.match(r"^\| `(c8\.[a-z_]+)` \| [^|]* \| (.+) \|$", line)
        if m:
            out[m.group(1)] = [("text", m.group(2).strip())]
    return out


if __name__ == "__main__":
    cat = parse_catalogue()
    c8 = parse_c8()
    n = 0
    for k in sorted(cat):
        for part, t in cat[k]:
            n += 1
            print(f"{k:<42} {part:<8} {t}")
    print(f"-- catalogue: {len(cat)} IDs, {n} strings")
    for k in sorted(c8):
        print(f"{k:<42} text     {c8[k][0][1]}")
    print(f"-- C8: {len(c8)} IDs")
