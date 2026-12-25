"""Extract text from a .dc.html board (T-033).

Usage: python3 -B extract.py BOARD.dc.html [--all]
Prints one line per text node / aria-label / placeholder / alt:
  <offset> <S|P> <kind> <text>
S = inside an annotation (an element with data-spec), P = product text.
Stdlib only.
"""
import sys
from html.parser import HTMLParser

VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}
SKIP = {"script", "style", "helmet", "svg"}


class X(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []  # (tag, is_spec, is_skip)
        self.out = []

    def _spec(self):
        return any(s for _, s, _ in self.stack)

    def _skip(self):
        return any(k for _, _, k in self.stack)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        spec = "data-spec" in a
        skip = tag in SKIP
        if not self._skip():
            for key in ("aria-label", "placeholder", "alt", "title"):
                if key in a and a[key] and tag != "svg":
                    self.out.append((self.getpos(), self._spec() or spec, key, a[key]))
        if tag not in VOID:
            self.stack.append((tag, spec, skip))

    def handle_startendtag(self, tag, attrs):
        a = dict(attrs)
        if not self._skip():
            for key in ("aria-label", "placeholder", "alt"):
                if key in a and a[key]:
                    self.out.append((self.getpos(), self._spec() or ("data-spec" in a), key, a[key]))

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] == tag:
                del self.stack[i:]
                return

    def handle_data(self, data):
        if self._skip():
            return
        t = " ".join(data.split())
        if t:
            self.out.append((self.getpos(), self._spec(), "text", t))


def extract(path):
    src = open(path, encoding="utf-8").read()
    starts = [0]
    for line in src.split("\n"):
        starts.append(starts[-1] + len(line) + 1)
    p = X()
    p.feed(src)
    return [((ln, starts[ln - 1] + col), spec, kind, text) for (ln, col), spec, kind, text in p.out]


if __name__ == "__main__":
    path = sys.argv[1]
    show_all = "--all" in sys.argv
    for pos, spec, kind, text in extract(path):
        if spec and not show_all:
            continue
        print(f"{pos[1]:>6} {'S' if spec else 'P'} {kind:<11} {text}")
