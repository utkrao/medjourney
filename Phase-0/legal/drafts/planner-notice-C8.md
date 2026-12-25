DRAFT FOR COUNSEL REVIEW — not legal advice — not for use with real people.

# Planner notice (consent C8): v0.2 draft (fix pass 1)

| | |
|---|---|
| Task | T-010 · 23 Dec 2026 |
| Prepared by | mj-legal-compliance-analyst (AI agent; not a lawyer) |
| Readers | Counsel (review). Product designer (T-003) and engineers (build). Patients and caregivers (the text in §1–§3) |
| Requirement | PRD-2 Module A, consent **C8**: "what the AI planner processes and that medical details should not be typed into it (accepted before the first chat message, logged even for anonymous sessions)". `PlanRequest.consent_c8` must be `true` (Engine Spec §2) |
| Counsel Brief questions | B6 (LLM vendor, pseudonymised data), B2 (DPDP notice and consent wording), B5 (children), B8 (claims) |
| Short notice length | **79 words** (heading 3 + body 68 + action labels 8). Limit 80. Counting rule in §5 (fix pass 1: text rewritten and recounted) |
| Readability | Flesch-Kincaid grade: short notice **5.1**; all patient text (§1, §2 and the §3 Copy column) **3.8** (standard) / **3.8** (strict). Method in §5 |
| Status | Draft. Designer may use it as placeholder copy now. Final wording only after counsel review |

**How to read this file.** Text for patients sits between `PATIENT TEXT` markers. Quote blocks marked **Counsel note** are for counsel only and are never shown in the product. `[CAPS]` items are placeholders. `[E]` = estimate, `[VERIFY]` = fact to check, `[COUNSEL]` = decision for counsel. The designer should not render the square-bracket tags; they are draft markers.

**For the designer (T-003):** replace `[C8 TEXT: from T-010]` with §1. Every string you need is in the §3 table with an ID. The behaviour rules are in §4. You don't need any other file.

---

## 1. Short in-product notice (shown before the first plan request or chat message)

<!-- PATIENT TEXT: START -->
**Before you start**

Our AI planner drafts your journey from your answers (departure country, nationality, treatment, travellers, dates, budget). The AI runs outside India and gets them under a code, not your name. Please don't type names, contact details, passport numbers, documents or symptoms. Filters screen chat but can miss some. The planner gives no medical advice. Plans are drafts, not bookings. Without an account, we delete yours after 30 days [E].

[I understand]   [Learn more]   [Talk to a person]
<!-- PATIENT TEXT: END -->

> **Counsel note (§1).**
> - **Brief checklist, each item covered:** what the planner processes (the list in brackets); inputs pseudonymised ("under a code, not your name"); chat filters that can miss things ("Filters screen chat but can miss some"); don't type names, contact details, passport numbers, documents or symptoms; not medical advice; a draft, not a booking; anonymous sessions kept 30 days [E] (PRD-2 §11.2; PRD-3 §16.3; Data Model v1 §7).
> - **"Runs outside India"** is included because inference runs outside India (ADR-006; PRD-3 §15.4: the first-party API offers global or US inference only). Our understanding is that a short layered notice can point to a fuller one, but DPDP Rule 3(a) asks that a notice be "understandable independently of any other information" [S2, r.3]. [COUNSEL to confirm the short notice is enough on its own, or what must move up from §2.]
> - **30 days vs 12 months.** The planner session is deleted after 30 days, but PRD-2 §11.12 and Data Model v1 §7 keep a pseudonymised **AI trace for 12 months**. §2 discloses this. [COUNSEL: must the short notice also mention it?] Also, from DPDP Phase III, Rule 8(3) requires keeping "personal data, associated traffic data and other logs of the processing for a minimum period of one year" for Seventh Schedule purposes [S2, r.8(3)]. If anonymous planner data is personal data, the 30-day promise may need to become "30 days, then a minimal log for one year". [COUNSEL]
> - **Consent or notice?** PRD-2 calls C8 a "notice" but logs acceptance. We drafted it to work as consent if needed: itemised data and purpose [S2, r.3(b)], a clear affirmative action (the button; DPDP s.6(1) [S1]), and withdrawal as easy as giving it (the "Delete this plan" control; s.6(4) [S1]). [COUNSEL B6: is anonymous planner data personal data at all, given the device hash and IP logs; and is C8 a consent under s.6, a notice under s.5, or both?]

---

## 2. "Learn more" version (opens in place, without losing what the user typed)

<!-- PATIENT TEXT: START -->
### About the AI trip planner

**What it does**

The planner builds a draft plan for a medical journey to India. It shows hospital options, visa timing, flights, a place to stay, recovery and costs. It uses hospital and partner information we have checked, and live flight prices.

**What it uses**

- Where you travel from, and your nationality.
- The treatment you are asking about, or "not sure".
- How many people are travelling, their age group, and any mobility needs, like a wheelchair.
- Your dates, budget and preferences.
- What you type in the chat about your plan, like "make it cheaper".

**What you should not type**

Please don't type:
- names;
- contact details, like a phone number, email or address;
- passport or ID numbers;
- documents or reports;
- symptoms or medical history.

The planner does not need them. What you type in the chat goes to the AI. Before it does, automatic filters try to remove names, contact details and ID numbers. If you mention health details, they try to keep only the type of treatment. Filters can miss things, so please don't type them.

**How we protect your answers**

- The AI doesn't need to know who you are. The planner form doesn't ask for your name or contact details.
- We send your form answers to the AI under a code, not your name. This is called pseudonymisation.
- Your chat messages go to the AI after the filters described above.
- The AI runs on [AI PROVIDER NAME]'s computers outside India. We store your plan in India. [VERIFY]
- Our contract does not allow the AI provider to train its AI on your answers. [VERIFY vendor terms]

**It is not medical advice**

The planner can't tell you if a treatment is right for you, how long recovery takes, or when it is safe to fly. Only your hospital's doctors can decide that. If you ask, we send your question to the hospital when you request the journey. Then we pass on their written answer word for word.

If this is an emergency, call your local emergency number or go to the nearest hospital now.

**A plan is a draft, not a booking**

Prices and dates are estimates until we confirm them with the hospital and our partners. Nothing is booked or charged from a plan. You pay the hospital directly for treatment. No hospital pays us to appear in your plan.

**How long we keep it**

- If you don't sign up, we delete your planner session after 30 days. [E]
- If you sign up, your plan moves to your account. We keep it as our privacy notice explains.
- We keep a separate safety record of what the planner did for 12 months. It has no name or contact details. We use it to check that the planner is safe and correct. [VERIFY with counsel]
- You can delete your plan at any time. Use "Delete this plan" in the plan menu.

**Your choices**

Accepting this notice lets you use the planner. You can stop at any time. If you'd rather not use the AI, a person can plan with you: [Talk to a person].

Read our full privacy notice: [PRIVACY NOTICE LINK]. Questions: [PRIVACY EMAIL].
<!-- PATIENT TEXT: END -->

> **Counsel note (§2).**
> - **Facts this text relies on (internal sources):** retrieval-only planner and draft status (PRD-2 §11.0, G-4, G-9); redaction classes, which are heuristic (Engine Spec §9; PRD-2 §11.2; AC-D13); chat turns send redacted chat text to the model (Engine Spec §1 step 1, §11 "Chat turn"); form inputs as structured fields under pseudonymous IDs (PRD-3 §15.4; ADR-006); live fare search for flight prices (Engine Spec §1 step 4; G-6); refusal-and-route wording (PRD-2 §11.3; Landing copy §15); patients pay hospitals directly (D3); no hospital payments (D1).
> - **"Our contract does not allow the AI provider to train its AI on your answers"** is a claims-register item (Landing copy §16: "We never use your medical documents to train AI"). It is true only once the vendor DPA is signed and reviewed (PRD-3 §15.4; PRD-4 §30, week of 11 Jan). Remove it if the DPA does not say so. [VERIFY; COUNSEL B6, B8]
> - **Naming the AI provider.** We left `[AI PROVIDER NAME]`. Our understanding is that DPDP s.11(1)(b) gives a right to learn "the identities of all other Data Fiduciaries and Data Processors" on request [S1], which naming up front would satisfy. [COUNSEL: name the provider, or describe the category?]
> - **Is the treatment type health data?** We call the inputs "planning answers". A treatment category (for example "knee replacement") plus mobility needs may still be information about a "physical, physiological and mental health condition" (SPDI Rules r.3(iii) [S3]) even when pseudonymised. PRD-3 §15.4 and ADR-006 describe them as non-clinical. [COUNSEL B6: are they sensitive personal data under SPDI, and personal data under DPDP s.2(t) ("any data about an individual who is identifiable by or in relation to such data") [S1]?]
> - **Children.** The intake has an age band "0–17" (Engine Spec §2). The planner never asks for identity, so our working view is that no child is identifiable in an anonymous session. [COUNSEL B5: confirm no verifiable parental consent (DPDP s.9(1); Rule 10 [S1, S2]) is needed at this stage.]
> - **Emergency line** matches the Engine Spec §9 emergency template in substance.
> - **Fix pass 1 (T10-M1).** Earlier wording ("The AI never learns who you are"; "we remove names …") overstated what the system does: redacted chat text reaches the model, and name and symptom detection is pattern- and lexicon-based (Engine Spec §1, §9, §11). Our understanding is that a notice must give "a fair account" of the processing (DPDP Rule 3(b) [S2]). PRD-3 §15.4 says the model receives "no … free-text symptoms", which conflicts with the Engine Spec chat route; this is a product decision, routed to the CEO (cover note G-11, CQ-31). [COUNSEL]

---

## 3. Microcopy for the designer (T-003)

All strings are English. Bengali versions, when the founder decides to commission them (F-11), must come from a native translator with healthcare experience, never machine translation (Landing copy §18). Allow 10–15% more length for Bengali.

<!-- PATIENT TEXT: START -->
| ID | Where and when | Copy |
|---|---|---|
| `c8.title` | Notice heading | Before you start |
| `c8.body` | Notice body (§1) | Our AI planner drafts your journey from your answers (departure country, nationality, treatment, travellers, dates, budget). The AI runs outside India and gets them under a code, not your name. Please don't type names, contact details, passport numbers, documents or symptoms. Filters screen chat but can miss some. The planner gives no medical advice. Plans are drafts, not bookings. Without an account, we delete yours after 30 days. |
| `c8.accept` | Primary button | I understand |
| `c8.learn_more` | Text link | Learn more |
| `c8.alt_path` | Third action in the notice (secondary style) | Talk to a person |
| `c8.dialog_label` | Screen-reader name of the notice | Planner notice |
| `c8.required` | If the user tries to submit or chat before accepting | Please read the planner notice and choose "I understand" to start. |
| `c8.updated` | Notice text has changed since the user accepted | We've updated the planner notice. Please read it again to keep planning. |
| `c8.chat_placeholder` | Empty chat input | Ask about visas, flights or stays |
| `c8.chat_hint` | Always shown under the chat input | Please don't type names, contact details, passport numbers, documents or symptoms. Our filters can miss things. Learn more |
| `c8.health_reminder` | Assistant message after health details are typed | Thank you. Please don't share symptoms or medical details here. We try to keep only the type of treatment. If you request this journey, you'll share reports safely with the hospitals you choose. |
| `c8.redacted` | Small note under a user message after redaction | We removed contact details or ID numbers before the planner read this. |
| `c8.no_files` | If the user tries to paste or drop a file | The planner can't take files or reports. If you request this journey, we'll ask for them in a safe way. |
| `c8.not_advice` | Line under the plan's AI label | The planner can't answer medical questions. Your hospital's doctors make every medical decision. |
| `c8.expiry` | Banner on an anonymous plan | Not signed up? We'll delete this plan on [DATE]. Sign up to keep it. |
| `c8.delete` | Plan menu item | Delete this plan |
| `c8.delete_confirm` | Confirm dialog | Delete this plan now? You can't undo this. |
| `c8.delete_yes` | Confirm button | Delete |
| `c8.delete_no` | Cancel button | Keep my plan |
| `c8.deleted` | Toast after deletion | Your plan has been deleted. |
<!-- PATIENT TEXT: END -->

Related strings that already exist elsewhere (reuse; don't rewrite):
- Medical question in chat, emergency words in chat, hold country, Wave-4 resident: Engine Spec §9 templates and Landing copy §15.
- Homepage privacy line shown with C8: Landing copy §3 ("Please don't type medical details here. If you request a journey, you'll share reports securely with the hospitals you choose."). It is consistent with this notice.
- AI draft label "Draft — not confirmed": PRD-2 G-4 and Design System v1.

> **Counsel note (§3).** `c8.health_reminder` implements Engine Spec §9 ("keep only the procedure category; show the C8 reminder"). `c8.delete` is the withdrawal route for anonymous users, who have no account; our understanding is that withdrawal must be as easy as giving consent (DPDP s.6(4) [S1]). `c8.expiry` is good practice; our reading is that the 48-hour erasure warning in DPDP Rule 8(2) applies only to the Third Schedule classes (large e-commerce, gaming and social media platforms) [S2, r.8 and Third Schedule]. [COUNSEL to confirm.]

---

## 4. How C8 must behave (for the designer and engineers)

1. **When.** Show §1 before the first plan request **or** the first chat message, whichever comes first. The plan API rejects a request without `consent_c8: true` (Engine Spec §2; PRD-2 C8; Data Model `plan_sessions.consent_c8_at`).
2. **How the user accepts.** Only by pressing `c8.accept`. No pre-ticked box, and no acceptance by scrolling or by starting to type. Our understanding is that consent needs "a clear affirmative action" (DPDP s.6(1) [S1]).
3. **What we log, even for anonymous sessions.** `plan_sessions.consent_c8_at`, plus a `consent_records` row: type `C8`, `plan_session_id`, `text_version_hash`, language, `granted_at` (Data Model v1 §5). On claim at sign-up, move the record to the user (AC-A5).
4. **Versions.** Any text change gives a new hash. Show `c8.updated` and ask again before the next plan or chat turn (PRD-2 Module A validation: consent text version must match).
5. **Language.** Show the notice in the UI language (English or Bengali at launch). [COUNSEL: our understanding is that notices and consent requests must be available in English or a language in the Eighth Schedule to the Constitution (DPDP s.5(3), s.6(3) [S1]). Check this for later UI languages (Swahili, Arabic, Russian, French).]
6. **Layout.** §1 must be readable in full, with all three actions visible, on a 360 px screen without scrolling inside the dialog [designer to check, including Bengali]. "Learn more" opens §2 in place and keeps the user's form input.
7. **Persistent reminder.** `c8.chat_hint` stays under the chat input for the whole session.
8. **Withdrawal.** `c8.delete` is always in the plan menu. Deleting removes the session and its plan, then shows `c8.deleted`. [COUNSEL: whether the 12-month pseudonymised AI trace may be kept after the user deletes the plan.]
9. **No dead end.** A user who doesn't accept can still use `c8.alt_path` to reach a coordinator.
10. **Accessibility.** The notice is a labelled dialog (`c8.dialog_label`), with focus moved into it and returned afterwards, touch targets of at least 44 px, and Design System v1 tokens only (PRD-3 §14.0).

---

## 5. Readability and word count method

**Word count of the short notice (§1): 79 words.** Limit 80, so 1 word of headroom. Heading "Before you start" (3) + body (68) + the three action labels "I understand", "Learn more", "Talk to a person" (8).

**Counting rule.** A word is a whitespace-separated token that contains at least one letter or digit. Square-bracket draft tags such as `[E]` are removed before counting, and so is any punctuation left on its own. "30" counts as one word; "don't" counts as one word. The heading and every action label are included. Counted by script on 23 Dec 2026. *Fix pass 1:* the first version reported 79 because a full stop left after removing `[E]` was counted as a word; QA (T-014) correctly counted 78 for that version. The fix-pass text (rewritten for T10-M1) is 79 under this rule. If the copy changes, recount.

| Text measured | Words | FK grade (standard tool) | FK grade (strict variant) |
|---|---|---|---|
| §1 Short notice (heading, body, action labels) | 77 | 5.1 | 5.1 |
| §2 Learn more | 512 | 3.7 | 3.7 |
| §3 Microcopy: the Copy column only (IDs and "where and when" notes excluded) | 236 | 3.8 | 3.8 |
| **All patient text measured (§1, §2, §3 Copy column)** | **825** | **3.8** | **3.8** |

**Method.** Flesch-Kincaid grade = 0.39 × (words ÷ sentences) + 11.8 × (syllables ÷ words) − 15.59, with a heuristic syllable count (vowel groups, silent-e adjustment), using `fkgrade.py` because `textstat` could not be installed. **Measured:** only the text between the `PATIENT TEXT` markers, and in §3 only the Copy column (fix pass 1, T10-m2). **Excluded:** the counsel-review banner, the header table, the microcopy IDs and "where and when" notes, every Counsel note, §4, this section and the sources. The standard tool strips Markdown and square-bracket placeholders (it also drops the label `[I understand]`; the effect is negligible), and treats colons, semicolons, list items and table cells as sentence breaks, which can understate the grade. The **strict variant** ends sentences only at `.` `!` `?`, counts each table row as one sentence, and does not split at colons or semicolons. Both figures are at or below grade 8. Measured 23 Dec 2026.

---

## Sources (all checked 23 Dec 2026)

| ID | Source | URL | Type |
|---|---|---|---|
| S1 | Digital Personal Data Protection Act 2023 (No. 22 of 2023), Gazette of India Extraordinary, Part II s.1, 11 Aug 2023. Read: s.2(f), (j), (t); s.5; s.6; s.9; s.11 | https://www.trai.gov.in/sites/default/files/2024-09/DPDT_11082024.pdf (Gazette copy hosted by TRAI). India Code link https://www.indiacode.nic.in/bitstream/123456789/22037/2/a2023-22.pdf redirected and could not be opened | Primary |
| S2 | Digital Personal Data Protection Rules 2025, G.S.R. 846(E), 13 Nov 2025 (MeitY). Read: r.1, 3, 8 and Third Schedule, 10 | https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf | Primary |
| S3 | IT (Reasonable Security Practices and Procedures and Sensitive Personal Data or Information) Rules 2011, G.S.R. 313(E), 11 Apr 2011. Read: r.3 | https://prsindia.org/files/bills_acts/bills_parliament/2011/IT_Rules_2011.pdf (Gazette scan hosted by PRS Legislative Research) | Primary text, non-government host |

Internal sources: PRD-2 Module A (C8), §11.0, §11.2, §11.3, §11.12, G-4, G-9; PRD-3 §15.4, §16.3; Sprint-0/03-Data-Model-v1.md §4, §5, §7; Sprint-0/04-Planner-Engine-Spec-v1.md §2, §9; Sprint-0/06-Landing-Page-Copy.md §3, §15, §16, §18; ops/DECISIONS.md D1, D3, ADR-006.
