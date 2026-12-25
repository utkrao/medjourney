# Sprint 1 report

Sprint 1 was the AI team's spec sprint (approved F-08). It ran 23 Dec 2026 and **closed 23 Dec 2026**, when QA re-check 1 passed.

Sources: the CEO's final hand-back (mj-ceo), and the main session's close-out below.

## Close-out (main session)

- **QA re-check 1** (`ops/reviews/T-013-review.md`, "Re-check 1"):
  - T-002 contracts v1.2: **PASS WITH MINORS**.
  - T-001 eval set v1.1: **PASS WITH MINORS**.
  - No Blockers.
- **Majors still open**, all carried into Sprint 2:
  1. **T02-M4: clinical claims without digits, partly fixed.** All 17 original probes now behave correctly, but only 7 of 20 new paraphrases are caught.
     - Before WP-07/08: render assumption sentences and headlines from templates.
     - Before the closed beta: broaden the lexicon, get it clinically reviewed, and keep 100% coordinator review until then.
  2. **X-M9: streaming and plan-diff payloads.** Goes with T-005, before WP-16/17.
  3. **T-003b copy items.** Open by decision C-15; due before WP-17.
- **QA's 9 new Minors** are listed in the re-check. They include:
  - real-format phone, ID and passport values in `safety/screen-test-vectors.json`, to be zero-filled before WP-02/06;
  - a hyphenated passport form (`bx-0000000`) that still passes redaction;
  - the EARLIEST tie rule;
  - the stale WP-07 definition of done;
  - T-001's contract gaps.
- **Chosen-hospital rule:** contracts §6.1 stands. It supersedes the main session's brief wording ("replaces the lowest-cost option").
- **Workbook recalculated** (main session, founder-approved): 1,155 formulas, 0 errors, 12/12 expected values match.
- **Founder decisions** made on this report: F-13 to F-19 (decisions 1–7 below, all as recommended), and F-20 (Sprint 2 approved).
- **Spend:** about 23 specialist runs, roughly US$75–150 [E], against the approved US$50–120. It ran over because of two mid-sprint direction changes (F-11, F-12) and the fix passes.

## What each task delivered

| Task | Result | Where |
|---|---|---|
| T-002 Planner contracts v1.2 | Contracts, rules D1–D20, one message catalogue, safety lexicons and the spike runbook. "Why this?" explanations are built in code from fixed templates | `Sprint-1/planner/` |
| T-001 Eval set v1.1 | 186 scenarios and 77 fixtures, including 66 safety/adversarial scenarios and QA's 17 probes (E155–E171) | `Sprint-1/planner/evals/` |
| T-003 Planner screens | 10 canvas boards and a UX note. The copy fixes move to T-003b | Canvas; `Sprint-1/design/planner-ux-notes.md` |
| T-008 Hospital outreach | 8 email drafts, a verification sheet, a data-capture checklist and `hospital_packages.csv`. QA PASS | `Phase-0/outreach-drafts/batch-1/` |
| T-010 Counsel drafts | Pilot consent form, privacy notice, C8 planner notice (v0.2) and Counsel Brief v2.1. QA PASS | `Phase-0/legal/drafts/` |
| T-004 Agent build plan | 27 work packages. WP-01–11 need no packages | `Sprint-1/engineering/05-build-plan.md` |
| T-012 Budget | Plan 3, agent-built, no hires: ≈ ₹0.49 Cr for 2027 with ops staff off (0 journeys); ≈ ₹0.51 Cr with ops staff from July. Lean is ₹1.18 Cr; full is ₹1.63 Cr | `Finance/Sprint-1-Budget-Guardrails.md` |
| T-017a | Notes that the dates are under review, in README, PRD-4 §23–24 and PRD-5 §D | — |

## What QA found

- **T-014 (outreach and counsel):**
  - 1 Blocker: the brief claimed the inquiries were "consented".
  - 6 Majors, including "the AI never gets your name".
  - All fixed; both PASS.
- **T-013 (planner pack):**
  - No Blockers and 20 Majors.
  - Passport numbers typed with a space: fixed.
  - Clinical claims without digits: partly fixed (see above).
  - The privacy line on the screens: moved to T-003b.

## Leftovers carried into Sprint 2

- T-003b: screen copy. Until it's done, don't copy the screens' privacy line or reply-time promises.
- Five rule choices in T-002 v1.2 for the CEO to confirm:
  - the skip rule now also covers the EARLIEST and accreditation labels;
  - chosen-hospital placement;
  - the model's own explanation is hidden by default;
  - the planning buffers, and a default limit of 2 attendants;
  - an emergency notice with no "24-hour" wording.
- QA's three Minors on T-010:
  - the planner notice should say "try to";
  - the trace fingerprint wording, which follows F-13;
  - Counsel Brief line 40's beta date, which goes to T-017.
- Landing-copy call-back promise ("within [4] business hours") to align with F-15 (T-017).
- PRD chat-privacy wording to align with F-13 (T-017).

## Founder decisions (decided 23 Dec; see DECISIONS)

| # | Decision | Logged as |
|---|---|---|
| 1 | Keep planner chat, with v1.2 redaction; counsel's answer on B6 comes before the beta | F-13 |
| 2 | No patient data in AI tools during the manual pilots | F-14 |
| 3 | The founder replies by email within 2 business days; no 24-hour line until it's staffed | F-15 |
| 4 | The ₹8.9 L of optional plan-3 costs are decided together with FA-7 | F-16 |
| 5 | Mumbai visit 9–19 Feb 2027 | F-17 |
| 6 | ADR-004 stays for the spike; add an Opus 5.6 arm and decide on the results | F-18 |
| 7 | Accept the v1.2 planning buffers; the clinical review checks them | F-19 |

## What "agents build everything" requires from the founder

- **FA-9:** allow `registry.npmjs.org` in `/sandbox` during Sprint 2, before WP-12.
- **FA-10, later:** a Claude API organisation with a US$25 limit, the key kept outside the repo, and `api.anthropic.com` allowed. Needed only for the live spike.
- **Later:** domain and email (after FA-2), optional code hosting, a cloud account (after incorporation), payments.
- **Human-only gates before real patients:**
  - founder review and testing;
  - counsel sign-off;
  - a clinical safety review and a native Bengali review, by one-off hourly reviewers;
  - coordinator review of every beta plan;
  - a staffed 24×7 line before the first real trip (G2).

## Sprint 2 (approved, F-20)

- **Work packages:** WP-01 to WP-11, all without packages, on contracts v1.2 and eval set v1.1.
- **Also in the sprint:** T-017, T-003b, T-005 and T-016.
- **Review gates:**
  - a second engineering agent reviews each package;
  - QA re-checks the rules (74/74), E01 and the eval runner;
  - the CEO accepts each package;
  - the founder reviews and tests before anything touches real people.
- **Budget:** about US$100–200 [E].
