# INTERNAL: do not send to candidates

## Product Designer take-home: scoring guide

Score each area 1–4. **Hire only with ≥ 3 on "Clarity" and "Honest uncertainty".**

| Area | 1 (no) | 4 (strong) | Weight |
|---|---|---|---|
| **Clarity for the persona** | Dense, jargon, unclear what to do next | Wanjiru can tell in seconds which option fits, what it costs and who gets paid; one obvious next step | ×3 |
| **Honest uncertainty** | Estimates look like quotes; "Awaiting quote" hidden or alarming | Clear distinction between estimated, pending and confirmed; awaiting quote explained calmly; totals visibly exclude it | ×3 |
| **Visual craft** | Inconsistent spacing and type | Strong hierarchy, rhythm and alignment; tabular figures; restrained colour | ×2 |
| **Accessibility** | Colour-only status; small targets | Icon or word plus colour; contrast passes; 44 px targets; readable at 360 px | ×2 |
| **States** | Only the happy path | Default, loading (stages and a long wait) and awaiting quote all thought through | ×1 |
| **Bengali and length** | Ignored | Shows labels growing about 15% without breaking; avoids fixed-width chips | ×1 |
| **Reasoning note** | Describes the visuals only | Explains choices, names risks and proposes what to test with users | ×1 |

## What to look for specifically

- Is "Paid to MedJourney" vs "Hospital, paid directly" impossible to miss?
- Does the option card avoid ranking language ("best")?
- Is the AI label visible but not scary?
- Does the loading state set expectations for up to about 40 seconds, with an escape ("Talk to a person")?

## Follow-up interview questions (45 minutes)

1. How would this change for a 55-year-old patient planning their own trip, on a low-end Android phone?
2. What's the riskiest misunderstanding a family could have from your design? How would you test for it?
3. How would you design "price changed after the hospital replied" without breaking trust?
4. Walk us through turning this into design-system components and states.
5. How would you work with engineers to keep it fast on 3G?

## Red flags

- Decorative gradients and stock imagery in a cost screen.
- Estimates styled like confirmed prices.
- No states.
- Ignores the tokens without explanation.
