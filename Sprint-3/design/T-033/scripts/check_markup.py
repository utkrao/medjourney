"""T-033 markup checks for .dc.html boards: tag balance, unquoted attributes, holes, required lines,
root size = $preview = canvas.json frame, and duplicate ids.
Usage: python3 -B check_markup.py ROOT_DIR   (ROOT_DIR holds project/canvas.json and the boards)
"""
import glob
import json
import os
import re
import sys
from html.parser import HTMLParser

VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}


class Bal(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack, self.errors, self.ids = [], [], []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a:
            self.ids.append(a["id"])
        if tag not in VOID:
            self.stack.append((tag, self.getpos()))

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        if not self.stack:
            self.errors.append(f"stray </{tag}> at {self.getpos()}")
            return
        top, pos = self.stack.pop()
        if top != tag:
            self.errors.append(f"</{tag}> closes <{top}> opened at {pos} (at {self.getpos()})")


def main(root):
    canvas = json.load(open(os.path.join(root, "project", "canvas.json"), encoding="utf-8"))
    ok = True
    for f in sorted(glob.glob(os.path.join(root, "project", "Planner-[0-9][0-9]-*.dc.html"))):
        name = os.path.basename(f)
        s = open(f, encoding="utf-8").read()
        b = Bal()
        body = s.split('<script type="text/x-dc"')[0]
        b.feed(body)
        errs = list(b.errors)
        # x-dc, body, html stay open until the end of the cut; anything else open is an error
        leftovers = [t for t, _ in b.stack if t not in ("html", "body")]
        if leftovers:
            errs.append(f"unclosed: {leftovers[:6]}")
        unq = re.findall(r'<[a-z][^<>]*\s[a-z-]+=[^"\'\s>][^\s>]*', body)
        if unq:
            errs.append(f"unquoted attributes: {unq[:3]}")
        holes = sorted(set(re.findall(r"\{\{[^}]*\}\}", body)))
        if '<script src="./support.js"></script>' not in s:
            errs.append("support.js line missing")
        m = re.search(r'width: (\d+)px; height: (\d+)px; box-sizing: border-box; padding: 64px', s)
        pv = re.search(r'"\$preview":\{"width":(\d+),"height":(\d+)\}', s)
        fr = canvas["boards"].get(name, {})
        sizes = (m.groups() if m else None, pv.groups() if pv else None, (str(fr.get("w")), str(fr.get("h"))))
        if not (sizes[0] == sizes[1] == sizes[2]):
            errs.append(f"size mismatch root/preview/frame: {sizes}")
        dup = sorted({i for i in b.ids if b.ids.count(i) > 1})
        if dup:
            errs.append(f"duplicate ids: {dup}")
        status = "OK" if not errs else "FAIL"
        ok = ok and not errs
        print(f"{status:<5}{name:<36} frame {sizes[2][0]}x{sizes[2][1]}  holes {holes}  {'; '.join(errs)}")
    return ok


if __name__ == "__main__":
    sys.exit(0 if main(sys.argv[1]) else 1)
