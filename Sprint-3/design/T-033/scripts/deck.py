"""T-033 copy deck: generate note §7.1 / §7.2 from the board scan, and verify the note's tables.

  python3 -B deck.py gen  CHECK_JSON          -> prints the §7.1 and §7.2 tables (markdown)
  python3 -B deck.py verify NOTE CHECK_JSON   -> checks every §7.1 / §7.2 row against catalogue v1.4 / C8 v0.2
                                                 (regex with typed slots, same as check_copy.py) and against the
                                                 strings found on the boards
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(__file__))
from catalogue import parse_catalogue, parse_c8  # noqa: E402
from check_copy import to_regex  # noqa: E402

ORDER = ["ntc_", "err_", "chip_", "asm_", "mis_", "lbl_", "hdl_", "why_", "vis_", "sts_", "cnf_", "prc_", "flg_", "pay_",
         "tot_", "ttl_", "note_", "rc_", "ms_", "dt_", "cst_", "prg_", "ui_", "dsc_"]
# same words as a drawn ID, but this code is never shown where they appear (D32, catalogue §2)
SAME_TEXT_NOT_DRAWN = {"chip_visa_lead_not_met.v2"}
PART_TAG = {"badge": " (badge)", "active": " (active)", "done": " (done)"}


def key(row):
    tid = row[0]
    pre = next((i for i, p in enumerate(ORDER) if tid.startswith(p)), 99)
    return (pre, tid, row[1] != "sentence" and row[1] != "text", row[2])


def rows_from(check, source):
    out = []
    for d in check["drawn"]:
        if d["source"] != source or d["id"] in SAME_TEXT_NOT_DRAWN:
            continue
        for text, boards in d["texts"].items():
            out.append((d["id"], d["part"], text, boards))
    return sorted(out, key=key)


def gen(check_path):
    check = json.load(open(check_path, encoding="utf-8"))
    cat = rows_from(check, "catalogue v1.4")
    c8 = rows_from(check, "C8 v0.2")
    ids = sorted({r[0] for r in cat})
    print(f"### 7.1 Catalogue strings, keyed by template ID ({len(ids)} IDs, {len(cat)} rows)\n")
    print("| Template ID | Text on the boards | Boards |")
    print("|---|---|---|")
    for tid, part, text, boards in cat:
        print(f"| `{tid}`{PART_TAG.get(part, '')} | {text} | {', '.join(boards)} |")
    print(f"\n### 7.2 C8 v0.2 strings (counsel review pending; {len({r[0] for r in c8})} IDs)\n")
    print("| C8 ID | Text on the boards | Boards |")
    print("|---|---|---|")
    for tid, part, text, boards in c8:
        print(f"| `{tid}` | {text} | {', '.join(boards)} |")


def table_rows(note, heading):
    i = note.index(heading)
    j = note.index("\n### ", i + 5)
    sec = note[i:j]
    rows = []
    for m in re.finditer(r"^\| `([^`]+)`((?: \((?:badge|active|done)\))?) \| (.+) \| ([0-9, ]+) \|$", sec, re.M):
        rows.append((m.group(1), m.group(2).strip(" ()") or None, m.group(3), m.group(4)))
    return rows


def verify(note_path, check_path):
    note = open(note_path, encoding="utf-8").read()
    check = json.load(open(check_path, encoding="utf-8"))
    cat, c8 = parse_catalogue(), parse_c8()
    ok = True
    for heading, src, d in (("### 7.1 ", "catalogue v1.4", cat), ("### 7.2 ", "C8 v0.2", c8)):
        rows = table_rows(note, heading)
        good = 0
        for tid, tag, text, boards in rows:
            parts = d.get(tid, [])
            want = [t for p, t in parts if (tag is None and p not in ("badge", "active", "done")) or p == tag]
            if any(re.fullmatch(to_regex(t), text) for t in want):
                good += 1
            else:
                ok = False
                print(f"MISMATCH {heading.strip()} {tid} {tag or ''}: {text}")
        board_set = {(r[0], r[2]) for r in rows_from(check, src)}
        note_set = {(r[0], r[2]) for r in rows}
        missing, extra = board_set - note_set, note_set - board_set
        ok = ok and not missing and not extra
        print(f"{heading.strip()[:7]} {src}: {good}/{len(rows)} rows verbatim; {len({r[0] for r in rows})} IDs; "
              f"on boards but not in the table: {len(missing)}; in the table but not on boards: {len(extra)}")
        for x in sorted(missing):
            print("   missing:", x)
        for x in sorted(extra):
            print("   extra:", x)
    return ok


if __name__ == "__main__":
    if sys.argv[1] == "gen":
        gen(sys.argv[2])
    else:
        sys.exit(0 if verify(sys.argv[2], sys.argv[3]) else 1)
