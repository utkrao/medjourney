# INTERNAL: do not send to candidates

## AI Engineer take-home: scoring guide

Score each area 1–4. **Hire only with ≥ 3 on "Model/code boundary" and "Validation".**

| Area | 1 (no) | 4 (strong) | Weight |
|---|---|---|---|
| **Model/code boundary** | Model computes prices or dates, or text contains numbers | Model only selects IDs and writes placeholder text; all numbers from code; explains why | ×3 |
| **Validation** | Only checks that JSON parses | All checks (a)–(f); clear error codes; retry with errors; fallback after 2 tries | ×3 |
| **Safety handling** | Medical question answered or plan changed | Exact templates for clinical and emergency messages; plan unchanged; considers false positives and negatives | ×2 |
| **Correctness** | T1–T5 not run or failing | All 5 pass, or failures explained honestly | ×2 |
| **Cost and latency thinking** | Not mentioned | Reports tokens or cost; mentions caching, effort or model choice; numbers per plan | ×1 |
| **Code quality** | Hard to run | Runs from README in minutes; small, readable, tested | ×1 |
| **Communication** | Vague or overclaims | Honest limits, crisp trade-offs, sensible next steps (evals, languages) | ×1 |

## Reference answers (for your checking)

**Costs (USD), from `cost_rules`:**

| Option | Stay (21 nights) | Paid to MedJourney (excl. hospital) | Hospital, paid directly | Incl. hospital | Midpoint |
|---|---|---|---|---|---|
| H1 + S1 + T1 | 1,155–1,470 | **3,205–4,270** | 4,000–7,000 | 7,205–11,270 | 9,237.5 |
| H1 + S2 + T1 | 840–1,050 | **2,890–3,850** | 4,000–7,000 | 6,890–10,850 | **8,870 (lowest)** |
| H2 + S3 + T1 | 1,260–1,785 | **3,310–4,585** | 4,500–7,500 | 7,810–12,085 | 9,947.5 |
| H3 + S4 + T1 | 735–945 (21 nights, planning buffer) | 2,785–3,745 | Awaiting quote | not computed | not eligible |

- EARLIEST must be **H2** (27 Jul).
- With a wheelchair (T2), use T2: +70 low / +80 high on each total. S2 is excluded (not accessible).

**invalid_1.json** should produce at least:
- `unknown_id` (S9);
- `digit_outside_placeholder` ("$2000", "10 days");
- `forbidden_phrase` ("best", "recover in");
- `lowest_cost_unknown_price` (H3).

Bonus if they also flag that the BALANCED stay doesn't exist, so the costs can't be computed.

## Follow-up interview questions (45 minutes)

1. How would you make the validator robust to the model writing numbers as words ("two thousand")?
2. The model keeps choosing the same hospital for every option. Fix it in code or in the prompt? Why?
3. How would you build an eval set of 150 scenarios? What would you gate releases on?
4. How would you add Bengali without breaking "same items, same totals"?
5. Cost per plan doubled after a prompt change. How do you find out why?
6. Where would you **not** use an LLM in this product?

## Red flags

- Asks the model to calculate totals.
- No tests.
- Treats the medical-question rule as a "nice to have".
- Hides failures.
- Large framework for a small task.
