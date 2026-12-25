### T-033 fix pass (v1.2.1)

| Check | Method | Result |
|---|---|---|
| Founder edits | `list_files` at `1798094926-1770` before the fix: every project file's sha256 against my v1.2 copies | Identical: no hand edits; the fix was made on the served copies (`fixpass_before/`) |
| Edits | `scripts/fixpass_edits.py`, counted replacements | 26/26 applied, 13 of them banner-button borders |
| Catalogue verbatim (boards) | `check_copy.py` | 132 catalogue and 11 C8 IDs drawn word for word; 0 altered; the same 4 near-miss hits (2 chrome strings); 0 banned; 10 promise units, each backed by a record |
| Copy deck | `deck.py verify` | §7.1 160/160 rows, §7.2 11/11; 0 missing, 0 extra |
| Banner buttons | `scripts/banners.py` | 0 outline buttons with `#8A938F` left inside a tinted banner |
| Markup | `check_markup.py` | 10/10 OK |
| Layout | Overlap check on the index | 0 overlaps; 05 ends 120 px above row 3 |
| Fit | `estimate.py`, v1.2 → v1.2.1 | 05 +20 px (frame +20); every other board 0. Still not rendered (FA-11) |
| Contrast | `scripts/contrast_fixpass.py` (§8) | 11 pairs; every pair in use passes |
| Reading grade | Flesch-Kincaid heuristic | "We send your request and ask the hospitals for written estimates." 6.9; "In India: call [EMERGENCY NUMBER]" 1.3; hype words 0 |
| Read-back | Served sha256 after the update | 11/11 identical at `{AFTER}`; still private to the owner |
