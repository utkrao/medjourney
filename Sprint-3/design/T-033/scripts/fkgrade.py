"""Flesch-Kincaid grade (heuristic syllables) and hype-word scan for the UI text T-033 added. Stdlib only."""
import re, sys
def syl(w):
    w = w.lower().strip(".,:;!?'\"()…")
    if not w: return 0
    if len(w) <= 3: return 1
    w = re.sub(r"(?:[^laeiouy]es|ed|[^laeiouy]e)$", "", w); w = re.sub(r"^y", "", w)
    return max(1, len(re.findall(r"[aeiouy]{1,2}", w)))
def fk(t):
    t = re.sub(r"\[[^\]]*\]|\{\{[^}]*\}\}", "", t)
    words = re.findall(r"[A-Za-z][A-Za-z'\-]*", t); sents = max(1, len(re.findall(r"[.!?…](?:\s|$)", t)) or 1)
    if not words: return 0.0
    return 0.39 * len(words) / sents + 11.8 * sum(syl(w) for w in words) / len(words) - 15.59
HYPE = re.compile(r"\b(best|No\. ?1|number one|guarantee[ds]?|world[- ]class|unbeatable|cheapest|top-rated)\b", re.I)
NEW = {
 "chrome": ["Changed by you · Hospital B", "At cost plus our margin",
            "You get one quote for everything. Every line shows the price and who you pay.",
            "We check every hospital at the source.", "Stop planning"],
 "catalogue (newly drawn)": [
  "We couldn't make that change. Your plan hasn't changed. Please try again.",
  "We couldn't find another checked choice that fits. Your plan hasn't changed.",
  "Our online planner is paused right now. Your plan is saved as it is.",
  "We couldn't answer this online right now. Your plan is saved as it is. Nothing has been booked or charged.",
  "We couldn't finish this. Please try again.",
  "We couldn't finish this, and nothing was saved. Please try again later.",
  "You've made a lot of changes in a short time. Please wait a little, then try again.",
  "You've made 3 plans today, the most we allow in one day. Please come back tomorrow.",
  "Connection lost. Please check your connection and try again.",
  "This is taking longer than usual.",
  "Please don't share medical details here. Our planner only needs the type of treatment. Our filters remove details they recognise, but they can miss some.",
  "Hospital B: your changed plan",
  "Hospital A: the earliest planned dates of the options we suggested",
  "Hospital C: the lowest estimated total of the options we suggested",
  "Care after discharge is planned as a guide only. Your hospital's care plan decides it.",
  "Fee not known yet", "AI draft, not confirmed", "Changed by you"]}
for k, xs in NEW.items():
    six = [x for x in xs if len(x.split()) >= 6]
    print(f"== {k}: {len(xs)} strings, {len(six)} of 6+ words")
    for x in xs:
        print(f"  {fk(x):5.1f}  {'HYPE ' if HYPE.search(x) else ''}{x}")
    allt = " ".join(xs)
    print(f"  all together: {fk(allt):.1f}; max (6+ words): {max(fk(x) for x in six):.1f}; hype words: {sum(bool(HYPE.search(x)) for x in xs)}")
