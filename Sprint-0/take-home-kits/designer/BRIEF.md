# Take-home: Planner option card and cost breakdown (Product Designer)

**Time:** up to 4 hours. Stop when you reach it, and tell us what you'd do next.
**Paid:** [₹ AMOUNT] on submission. **You keep ownership of your work.** We use it only to evaluate your application (see the take-home terms).
**Data:** everything here is synthetic. Hospital names and prices are made up.

---

## Context

MedJourney is a medical travel company. People from abroad use our **AI trip planner** to see a full journey to treatment in India, with honest costs. Our team then books and runs everything except the medical care.

**Who you're designing for:** Wanjiru, 34, in Nairobi. She's organising knee surgery in Mumbai for her father, Joseph (61), and her mother will travel with him. She's comfortable on her phone, but this is a big, unfamiliar decision. She will share what she sees with her family on WhatsApp. She needs to understand quickly:
- which option to pick;
- what it will really cost, and who gets paid;
- what is confirmed and what is still an estimate.

## Your task

Design **two parts of the planner results screen for a phone (360–390 px wide)**:

1. **The option card**: one of up to three options (Balanced / Earliest / Lowest estimate).
2. **The cost breakdown**: what opens when she taps "See costs" on a card.

Show these **states**:
- **Default**, using option A in `sample_data.json`.
- **Loading**: our planner shows staged progress ("Checking verified hospitals… Working out visa timing… Pricing stays…") for up to about 40 seconds.
- **"Awaiting quote"**: option B. The hospital hasn't sent a price yet, so it can't be included in the total. Make that clear without alarming her.

**Constraints:**
- Use the tokens in `tokens.json`: colours, type, spacing, radius. You may propose changes, but say why.
- Accessibility: text contrast at least 4.5:1, touch targets at least 44 px, and status shown with **icon or word plus colour**, never colour alone.
- Words matter. No "best", "No. 1" or "guaranteed". Prices are estimates until confirmed. Hospital bills are paid to the hospital directly; everything else is paid to MedJourney, with our margin shown.
- Assume Bengali text runs about **15% longer** than English. Show one place where you designed for that.

## What to send

- A Figma link (view access) or a PDF of the frames.
- A note of **one page at most**:
  - your key decisions;
  - what you'd test with users first;
  - what you'd change with more time.

## What we look for

Clarity for a stressed, non-expert family member. Honest presentation of uncertainty. Craft in type, spacing and hierarchy. Accessible by default. We value a few solid frames over many rough ones.

Questions: [EMAIL]. We reply within one business day.
