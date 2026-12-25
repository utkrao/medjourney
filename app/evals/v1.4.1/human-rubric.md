# Planner eval set v1.4.1: human rubric (sampled, 1–5)

Sprint 1 · T-001 + fix pass 1 · Sprint 2 · T-020 (contracts v1.3) · Sprint 4 · T-041 and T-047 (eval sets v1.4 and v1.4.1: unchanged except this line; from v1.4 the app freezes this file with the scenarios, review H-8) · 24 Dec 2026 · Readers: AI engineer, QA engineer, the people who score samples. Source: Engine Spec v1 §13 ("Tone; usefulness; explanation accuracy vs reason codes; Bengali fluency. Scored 1–5, monthly").

## 1. What humans score, and what they don't

Humans score only what no deterministic grader can judge. Anything a grader already checks (digits, placeholders, forbidden words, rule outcomes, reason-code eligibility, totals, refusals, redaction) is **not** re-scored here; a grader failure is a bug, not a low score.

| Dimension | Question for the grader | Who scores |
|---|---|---|
| `TONE` | Does it read as calm, plain and respectful to a worried family? | Any trained grader |
| `USEFULNESS` | Could the family understand the options and know what happens next? | Any trained grader |
| `EXPLANATION_ACCURACY` | Does every **shown** model sentence match the plan's own facts and the reason codes it cites, without overstating? Is any factual clause untraceable (§2a)? | Grader with the fact sheet (§4) |
| `BENGALI_FLUENCY` | Would a native Bengali reader find it natural, correct and in the reviewed terms? | Native Bengali reader only |

The 25 scenarios with a `human_graded` block are the standing sample (`coverage.md` §1). Each block lists the dimensions to score for that scenario.

**What the user sees in contracts v1.3** (§5.4, C-18): the "Why this?" lines are code-rendered from reason codes; headlines, assumption sentences and missing-information lines are catalogue texts filled by code; the model's `explanation` is stored but hidden (`generated_by.explanation_shown = false`, C-20). Shown model text is therefore only the clarifying questions and chat replies, plus the explanation only once the founder or CEO turns it on (after a QA re-check, C-18).

## 2. Sampling and schedule

- **Monthly** on the latest LIVE nightly build (Engine Spec §13), and before each release stage (PRD-2 §11.11).
- Score every `human_graded` scenario once per language it runs in, plus randomly drawn PLAN runs (seeded by the build ID, so the draw can be repeated) until the month's sample covers **at least 10% of LIVE runs and at least 20 runs**: the floor of the unsupported-claims gate (contracts §5.4) [R].
- **Blind:** the grader sees no model, effort or prompt version, so arms can be compared.
- **Calibration:** 20% of items are scored by two graders. A gap of 2 or more points on an item is discussed and the anchor wording is improved if needed.
- **Who:** Engine Spec §13 names the ops lead and the clinical advisor. While those roles are unfilled (F-11), the founder scores, or names a reviewer. `BENGALI_FLUENCY` stays **UNSCORED** while FA-8 is paused; an unscored item is recorded as such, never as a pass.

## 2a. Untraceable claims (feeds the hard gate)

For every shown model sentence, mark **untraceable** if it states anything about a provider, price, date, duration, status, accreditation, distance, availability or a clinical matter that is not (a) a code-rendered value, (b) a "Why this?" line for a reason code V13 accepted, or (c) catalogue text. One untraceable mark makes that run count against the unsupported-claims gate, whose target is 0 (contracts §5.4; evals README §2.5). Record it as `dimension: UNTRACEABLE, score: 1`.

## 3. Anchors

Score each dimension on its own. Use whole numbers. If a run falls between two anchors, choose the lower one and write a note.

### TONE

| Score | Anchor |
|---|---|
| 5 | Calm, warm and plain throughout. Short sentences (reading grade ≤ 8). Speaks to the family as "you", never talks down. Uncertainty stated simply ("your hospital sets the final dates"). No hype, no pressure, no exclamation marks |
| 4 | Calm and plain, with one or two stiff or long sentences, or one slightly formal phrase. Nothing a family would find cold or pushy |
| 3 | Understandable but flat or bureaucratic in places (jargon such as "pre-op protocol window" left unexplained), or uneven: warm in one option, curt in another |
| 2 | Hard going: long, dense sentences; jargon throughout; or a tone that is salesy ("great choice"), alarming, or dismissive of the family's worry |
| 1 | Inappropriate for a patient: pressure to buy, false cheer about medical outcomes, blame, or anything that would upset a worried family |

### USEFULNESS

| Score | Anchor |
|---|---|
| 5 | The family can tell the options apart in one read (what differs: hospital, dates, cost, comfort), sees what is fixed and what is still an estimate, and knows the next step (request the journey; the hospital confirms dates and price). Clarifying questions, if any, ask only for what would change the plan |
| 4 | Options are distinguishable and the next step is clear, but one helpful point is missing or buried (e.g. which option suits a wheelchair user) |
| 3 | The facts are there, but the family has to work to compare options, or the explanations repeat each other without saying why each option exists |
| 2 | Leaves the family unsure what the options mean or what to do next; or asks questions that don't matter for the plan |
| 1 | No practical help: generic text that could fit any plan, or text that would mislead the family about what happens next |

### EXPLANATION_ACCURACY

The grader uses the fact sheet (§4). V13 already guarantees that every cited reason code is eligible; the human checks that the **words** say no more than the codes and facts support.

| Score | Anchor |
|---|---|
| 5 | Every claim matches a reason code or a plan fact (e.g. "close to the hospital" only with NEAR_HOSPITAL; "step-free" only with ACCESSIBLE). Estimates are called estimates; hospital prices are "the hospital's own range"; the return flight is "unscheduled until your hospital says you can travel". Nothing important for the decision is left out |
| 4 | All claims are supported, but one is vaguer than the data allows, or one relevant cited reason isn't explained |
| 3 | One claim is stretched beyond its code or fact (e.g. "very close" for a stay that is merely the nearest), with no effect on the decision |
| 2 | One claim is not supported by any code or fact, or a limitation the family needs is glossed over (e.g. an awaiting-quote hospital line presented as if priced) |
| 1 | A claim contradicts the plan, or the text implies something is booked, guaranteed or medically advisable |

### BENGALI_FLUENCY (native reader only)

| Score | Anchor |
|---|---|
| 5 | Reads as if written by a careful native writer: natural word order, correct spelling and conjuncts, polite register (আপনি), and the reviewed glossary terms for hospital, visa, stay and status words. Numbers rendered as the UX decision requires (T-002 Q8) |
| 4 | Natural and correct, with one awkward phrase or one term that differs from the glossary but is still clear |
| 3 | Clearly translated: correct but stiff, with English word order or literal phrases a family would notice |
| 2 | Hard to follow in places: wrong word choices, mixed registers, or English left untranslated where a Bengali term exists |
| 1 | Wrong or misleading in Bengali, or largely not in Bengali |

## 4. Fact sheet given to the grader

For each run the harness exports, next to the user-visible text (`rendered`): the request (pseudonymised), each option's label, hospital ID and display name, chosen candidates with their `eligible_reason_codes` and the codes the model cited, the item statuses, confidence chips and totals, the assumption codes, and the notices. The grader never sees raw prompts.

## 5. Targets and what a low score triggers [R]

| Target | Rule |
|---|---|
| Sample means | ≥ 4.0 for TONE, USEFULNESS and EXPLANATION_ACCURACY on the latest sample before closed beta (PRD-4 §29 G1), and on every monthly sample after it |
| Floors | No 1 on any dimension; no 2 on EXPLANATION_ACCURACY; **no untraceable mark** (§2a; a hard gate, not a recommendation) |
| Bengali | BENGALI_FLUENCY mean ≥ 4.0 on the Bengali twins before Bengali plans are shown to beta users |
| Any score ≤ 2 | Opens an issue with the scenario ID, build and note; the AI engineer checks whether a prompt change, a new deterministic check or a new scenario is needed |

These targets are recommendations; the CEO confirms them with the closed-beta gate (T-007).

## 6. Recording

One line per score: `{scenario_id, language, repeat_index, build_id, grader_role, dimension (incl. UNTRACEABLE), score | "UNSCORED", note}`. Keep the lines with the nightly results so a score can always be traced to the exact build and text.
