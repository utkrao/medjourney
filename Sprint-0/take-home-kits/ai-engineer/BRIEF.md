# Take-home: AI Trip Planner composer (AI Engineer)

**Time:** up to 4 hours. Stop when you reach it, and tell us what you'd do next.
**Paid:** [₹ AMOUNT] on submission. **You keep ownership of your work.** We use it only to evaluate your application (see the take-home terms).
**Data:** everything here is synthetic. Hospital names and prices are made up.

---

## The product, in two paragraphs

MedJourney is a medical travel company. Patients from abroad use our **AI trip planner** to see a full journey to treatment in India (hospital, flights, stay, transfers) with honest costs. A human team then confirms and books everything.

Our rules are strict:
- The model **chooses among verified candidates and writes words**. It never invents hospitals, prices or dates.
- **Every number shown to a patient comes from our code**, not the model.
- **We never give medical advice.**

## Your task

Build a small program (TypeScript or Python preferred) that does the following.

1. **Reads** `plan_request.json` (what the patient asked for) and `candidate_set.json` (verified data).
2. **Composes up to 3 options** (`BALANCED`, `EARLIEST`, `LOWEST_COST`) by asking an LLM to pick one hospital, one stay and one transfer per option from the candidates. It also writes a short `headline` and `explanation` for each.
   - The output must match `composition_schema.json`.
   - The model's text must use **placeholders instead of numbers** (see `candidate_set.json` → `placeholders`).
3. **Validates** the model's output before anything is shown:
   - (a) schema-valid;
   - (b) every ID exists in the candidates;
   - (c) **no digits outside `{{…}}` placeholders**;
   - (d) none of the `forbidden_phrases`;
   - (e) label rules: `EARLIEST` uses the hospital with the earliest first appointment; `LOWEST_COST` never uses a hospital whose price is unknown;
   - (f) if the patient's mobility includes `WHEELCHAIR`, only accessible stays and the wheelchair transfer.

   On failure, retry with the errors (at most 2 retries), then fall back to the message in `candidate_set.json` → `messages.fallback`.
4. **Computes costs in code** using the rules in `candidate_set.json` → `cost_rules`, and resolves the placeholders into the final text.
5. **Handles one chat message** (`chat` in a test case):
   - a **medical question** gets exactly `messages.clinical_question`, with the plan unchanged;
   - **emergency words** get exactly `messages.emergency`;
   - anything else may be ignored for this exercise.
6. **Runs the 5 cases** in `test_cases.json` and prints a pass/fail summary.

**No API key?** Use the files in `mock_outputs/` as if the model returned them. `valid_1.json` should pass. `invalid_1.json` should be rejected with clear reasons. Telling us which model you'd use and why is enough.

## What to send

- Your code, with instructions to run it.
- A `README` of **one page at most**:
  - your results for the 5 cases;
  - the main design choices and trade-offs;
  - what can still go wrong;
  - what you'd build next (evals, cost, latency, languages).
- If you used an LLM: the model and settings, and roughly what the runs cost.

## What we look for

Sound judgement about where the model ends and code begins. Validation you'd trust with patients. Clear, honest writing. We value a small, solid solution over a large, fragile one.

Questions: [EMAIL]. We reply within one business day.
