DRAFT FOR COUNSEL REVIEW — not legal advice — not for use with real people.

# Cover note for counsel: pilot consent form, privacy notice and planner notice (C8)

| | |
|---|---|
| Task | T-010 · 23 Dec 2026 · v0.2 (fix pass 1 after QA review T-014) |
| Prepared by | mj-legal-compliance-analyst, MedJourney's AI compliance analyst. **Not a lawyer.** Nothing here is legal advice, and we are not relying on it |
| For | Indian counsel engaged under the Counsel Brief (v2, 23 Dec 2026). The founder sends this; nobody has contacted counsel |
| Serves | Counsel Brief **A1** and the §7 Part A document "Pilot consent form and privacy notice (SPDI, ready for DPDP)". Also prepares **B2, B5, B6** and touches A2, A3, A5, A8, A9, A10, B1, B4, B9, B10 |
| Why | We are self-funded. Plain-language drafts to mark up should cost less counsel time than drafting from scratch |

---

## 1. What we are asking you to do

1. **Answer the decisions in §4**, starting with those marked **P-A**. They block real patient data in pilots and gate G2, first real patient travel (PRD-4 §29).
2. **Mark up the three drafts.** Correct anything wrong, add anything missing, and delete anything that creates risk.
3. **Confirm or correct "our understanding"** in §6. Every legal point is labelled as our understanding, with its source and the date we checked it. None of it is settled until you confirm it.

Each draft keeps the patient text (between `PATIENT TEXT` markers) apart from our notes to you (**Counsel note** blocks).

---

## 2. The drafts

| File | What it is | Reader of the patient text | Patient-text readability (Flesch-Kincaid grade) |
|---|---|---|---|
| `pilot-consent-form.md` | Consent form for coordinator-run pilots before the platform exists. Covers C1, C2, C3 (per hospital, up to 3), C4 (per document), C5, C7, C9, C10 and withdrawal. Omits C6 and C8, with reasons in its §14 | Patients and caregivers | 4.2 standard / 5.4 strict (1,672 words) |
| `privacy-notice.md` | One notice for the website, planner and pilots. Written to the SPDI Rules now and ready for DPDP Phase III. Ends with an element-by-element check (§A) | Patients, caregivers, visitors | 4.6 / 5.6 (2,001 words) |
| `planner-notice-C8.md` | Short in-product notice (**79 words**), a "learn more" version, microcopy for the designer, and behaviour rules | Planner users | 3.8 / 3.8 (825 words); short notice 5.1 |

Consent IDs are PRD-2 Module A: **C1** terms and privacy notice · **C2** processing health information · **C3** share inquiry with named hospitals (per hospital) · **C4** share medical documents (per document) · **C5** cross-border notice · **C6** marketing · **C7** caregiver authorisation · **C8** planner notice · **C9** share booking data (per booking) · **C10** share discharge and care plan with named care providers.

---

## 3. Map: draft sections to Counsel Brief questions

| Draft and section | Counsel Brief question(s) | What we need from you |
|---|---|---|
| Pilot form §1 About; who we are | A1, A3 | Entity name before incorporation; whether to incorporate first (CQ-02) |
| Pilot form §2 Who does what | A9, A10, A5; Plan v2 §2.2 | Whether the responsibility table belongs in a consent form (CQ-12) |
| Pilot form §3 We never give medical advice | A10, A5 (IMC 2002); PRD-2 G-3, G-8 | Clinical-boundary wording (CQ-12) |
| Pilot form C1 | A1, A2; Brief §7 (journey T&Cs) | Use before pilot terms exist? (CQ-13) |
| Pilot form C2 | A1, B2 | Signing method (CQ-03); interpreters (CQ-07); emergencies (CQ-11) |
| Pilot form C3 (inquiry contents per Outreach Pack §8.1; name only for the invitation letter) | A1, A5, A6 | Hospitals' role (CQ-05); name timing and consent ID (CQ-32) |
| Pilot form C4 | A1 ("Is WhatsApp Business acceptable ...?") | Document channel (CQ-04); granularity (CQ-08) |
| Pilot form C5 | A1, B6, B9 | Transfer safeguards (CQ-10); no AI in pilots (CQ-30) |
| Pilot form C7 | B5 | Children (CQ-17); adults who cannot consent (CQ-18) |
| Pilot form C9 | A1, A8, A9 | Attendants, airline medical form, assistance needs (CQ-09); legal reporting (CQ-28) |
| Pilot form C10 | A1, A10 | Care providers' role (CQ-06) |
| Pilot form: changing your mind | A1, B2 | Timing and effect of withdrawal (CQ-14) |
| Pilot form: complaints, signatures | A1, A3, B4 | Grievance officer (CQ-15); signing (CQ-03) |
| Pilot form §14 (C6, C8 omitted) | A1 | Agree with the omissions |
| Privacy notice §1–§4 | A1, A5, B1 | Roles (CQ-05, CQ-06); s.17(1)(d) (CQ-29) |
| Privacy notice §5 AI planner, §6 Leaving India | B6, B9; A1 | CQ-10, CQ-19, CQ-20, CQ-31 |
| Privacy notice §7 Retention | A1, B2; A4 (tax records, with the CA) | CQ-22 |
| Privacy notice §8 Security | A1, B2 | Level of detail |
| Privacy notice §9 Rights; §13 Complaints | B2, B4 | CQ-15, CQ-16, CQ-24 |
| Privacy notice §10 Children and helpers | B5 | CQ-17, CQ-18 |
| Privacy notice §11 Cookies | B4 (dark patterns) | Banner design |
| Privacy notice §12 Breach | B2 | CQ-23 |
| Privacy notice §3 sanctions row | B10 | CQ-25 |
| C8 short notice, learn more, microcopy | B6, B2, B5, B8 | CQ-19, CQ-20, CQ-21, CQ-31 |

---

## 4. Decisions needed from counsel

Priority: **P-A** = before pilots handle real data (G2) · **P-G1** = before the closed beta (privacy notice and C8 live) · **P-B** = before DPDP Phase III and public launch. "Our default" is what the drafts assume until you decide.

| # | Question | Brief | Priority | Our default in the drafts |
|---|---|---|---|---|
| CQ-01 | **Which regime applies today, and from what exact date does DPDP Phase III apply?** Secondary sources put DPDP s.44(2) (which omits IT Act s.43A, the basis of the SPDI Rules) in the 18-month tranche: Acuity Law says 12 May 2027; the Counsel Brief says 13 May 2027; PIB says the Rules were notified on 14 Nov 2025. We could not open G.S.R. 843(E) itself. A web-search summary attributed a November 2026 date for the s.43A omission to two firm alerts. When we opened one of them, it said 12 May 2027; we could not read the other. | A1, B2 | **P-A** | SPDI applies now; DPDP from about 13 May 2027 [VERIFY]. Drafts meet both |
| CQ-02 | Should we incorporate before collecting any medical documents? Whose name goes on the forms until then? (SPDI applies to a "body corporate", r.2(1)(c).) | A1, A3 | **P-A** | Incorporate first [R]; `[LEGAL NAME]` placeholder |
| CQ-03 | What counts as consent "in writing" for sensitive data (SPDI r.5(1)): wet ink, e-sign, email reply, or a recorded WhatsApp reply? A 2011 MeitY press note reportedly accepts "any mode of electronic communication" (secondary). | A1 | **P-A** | Signed form (paper or e-sign) plus a per-item log |
| CQ-04 | Channel for medical documents: (a) WhatsApp Business; (b) WhatsApp for coordination and email for documents; (c) a secure upload link. | A1 | **P-A** | Open: `[COUNSEL A1: WhatsApp vs email]`. We lean to (b) or (c), in line with PRD-3 §19.2 [R] |
| CQ-05 | Are hospitals independent data fiduciaries for what they receive? What happens to their copy after a patient withdraws? What must the MoU say? | A1, A5 | **P-A** | Independent fiduciaries; we ask them to stop using it for the journey |
| CQ-06 | Roles and contract terms for interpreters, travel agent, airlines, stays, cab companies, care providers and service vendors (DPDP s.8(2); SPDI r.6(4) bars onward disclosure). | A1, A8, A10 | **P-A** | Interpreters and vendors are processors; travel, stay and care suppliers are independent fiduciaries |
| CQ-07 | Can interpreters sit under C2, or do they need their own consent line? | A1 | **P-A** | Under C2 |
| CQ-08 | Is a signature per document (C4) needed, or may a patient approve a batch per hospital? | A1 | **P-A** | Per document, as PRD-2 C4 says |
| CQ-09 | Must each adult attendant consent to sharing their own passport details? Is a separate tick enough for sending the airline medical form (MEDIF)? Are wheelchair and assistance needs health data? | A1, A8 | **P-A** | Attendants sign for themselves; separate MEDIF tick |
| CQ-10 | How do we show "the same level of data protection" (SPDI r.7) for Meta (WhatsApp), the email provider, the pilot workspace and the AI vendor? Confirm no country is restricted under DPDP s.16. Must the C5 tick read "I agree" (r.7 relies on the person having "consented to data transfer")? The pilot form now says "I understand and agree". | A1, B6 | **P-A** (pilot tools) / **P-B** (AI) | Listed in C5 and privacy notice §6; vendor terms [VERIFY] |
| CQ-11 | Before Phase III, may we share health data in a medical emergency without consent? We found no emergency exception in the SPDI text; DPDP s.7(f) applies from Phase III. | A1, A10 | **P-A** | Drafts say we will still contact the hospital and emergency services [COUNSEL] |
| CQ-12 | Should the responsibility table and clinical-boundary wording appear in the consent form, or only in the journey T&Cs? Does the wording create any undertaking or liability? | A9, A10, A5 | **P-A** | In the form, short and plain |
| CQ-13 | Can the consent form be signed before the pilot journey terms exist (C1 refers to them)? | A1, A2 | **P-A** | No: both must be ready together |
| CQ-14 | What is "a reasonable time" to stop processing after withdrawal (DPDP s.6(6))? What must we keep by law? | A1, B2 | **P-A** | Stop and notify recipients within 2 business days [R] |
| CQ-15 | One grievance officer for SPDI r.5(9), DPDP s.8(9) and Rule 9, and the E-Commerce Rules r.4? Must they live in India? Do "48 hours to acknowledge, one month to resolve" apply to offline pilots? | A1, A3, B4 | **P-A** | One named officer in India; 48 h / one month |
| CQ-16 | Is an oral explanation by an interpreter, recorded on the form, enough for patients who don't read English? Which languages must the notice be offered in (DPDP s.5(3), s.6(3): English or an Eighth Schedule language)? What about Swahili, Arabic, Russian and French later? | A1, B2 | **P-A** / **P-B** | English and Bengali; oral explanation recorded |
| CQ-17 | Children: what parental check is enough in a manual pilot and on the platform (DPDP s.9(1); Rule 10, including DigiLocker tokens)? Does the planner's "0–17" age band trigger s.9 when the session is anonymous? | B5 | **P-A** / **P-B** | Parent or guardian signs and is identified; anonymous planner not treated as processing a child's data |
| CQ-18 | Adult patients who cannot consent: who may act if there is no guardian appointed under Indian law (Rule 11), or the guardian was appointed abroad? | B5 | **P-A** | We pause and ask counsel |
| CQ-19 | Is pseudonymised planner input personal data (DPDP s.2(t)) and, given the treatment category and mobility needs, sensitive health data (SPDI r.3(iii))? Is C8 a consent (s.6), a notice (s.5), or both? | B6 | **P-G1** | Drafted to work as consent: itemised, clear affirmative action, easy withdrawal |
| CQ-20 | Should the notice name the AI provider? What wording is safe for "our contract does not allow the provider to train its AI on your information" (claims register)? | B6, B8 | **P-G1** | `[AI PROVIDER NAME]`; claim kept only if the DPA says so |
| CQ-21 | Is the 80-word C8 notice enough on its own (Rule 3(a): understandable independently)? Must it mention the 12-month pseudonymised AI trace? | B6, B2 | **P-G1** | Trace disclosed in "learn more" and privacy notice §5 |
| CQ-22 | **Retention.** Confirm the Data Model v1 §7 periods. Reconcile them with DPDP Rule 8(3) (keep personal data, traffic data and logs for at least one year, from Phase III), CERT-In's 180-day logs kept in India, AC-A4 (deletion within 30 days), the 30-day planner sessions and the 90-day passport deletion. Set periods for consent records and pilot messages. | B2, A1; A4 | **P-A** (pilot) / **P-B** | Data Model periods, marked [VERIFY] |
| CQ-23 | Breach: before Phase III we found no duty in the SPDI text to tell affected people. We propose telling them anyway, and reporting to CERT-In within 6 hours. Please review the runbook against both clocks. | B2 | **P-A** | Notify patients without delay; CERT-In within 6 h; Board within 72 h from Phase III |
| CQ-24 | When should the notice show the Data Protection Board complaint route? How do we re-notify people whose consent predates Phase III (s.5(2))? | B2 | **P-B** | Line shown with [COUNSEL]; re-notice before May 2027 |
| CQ-25 | Is sanctions screening a legal ground for processing payer data, and how should we describe it? | B10 | **P-B** (before taking payments) | Listed as "the law" [COUNSEL] |
| CQ-26 | Consent managers (Rule 4, from 13 Nov 2026): must we accept consents given through a registered Consent Manager (s.6(7))? | B2 | **P-B** | No integration planned (out of scope) |
| CQ-27 | Home-country law: do Bangladesh or Kenya require their own consent wording, transfer terms or registration before we take their residents' data? | B9 | **P-B** (before wave-1 marketing) | Flagged only |
| CQ-28 | Legal-obligation disclosures, such as stays and hospitals reporting foreign nationals: which duties apply, and is our wording right? | A1 | **P-A** | General line in C9 and privacy notice §4 |
| CQ-29 | Confirm that the s.17(1)(d) exemption does not apply, so the notice assumes the full DPDP regime. | B1 | **P-B** | Full regime assumed |
| CQ-30 | May we promise "in the pilot, we do not put your information into AI tools"? If coordinators later use the copilot (PRD-2 §11.10), what must change first? | A1, B6 | **P-A** | Promise made; confirmed by the founder (DECISIONS F-14) |
| CQ-31 | **AI chat text and heuristic filters.** On chat turns, chat text goes to the model after automatic redaction (Engine Spec §1, §11). Name and health-detail filters are pattern- and lexicon-based (Engine Spec §9), so a name or symptom phrased another way can reach the model abroad. Is our wording ("filters can miss things, so please don't type them") a fair account (DPDP Rule 3(b))? Does residual free text change the B6 analysis? **Upstream product conflict:** PRD-3 §15.4 says the model receives "no … free-text symptoms" [COUNSEL / product: CEO to resolve with T-002/T-013] | B6, B2 | **P-G1** | Wording now says the form doesn't ask, filters try to remove, and filters can miss things |
| CQ-32 | **Inquiry contents and name timing.** Per CEO decision C-07, an inquiry carries the Outreach Pack §8.1 fields (age, sex, city, languages, height and weight; clinical summary from the patient's own doctors' reports; request) but no name. The name and passport details go only to the hospital chosen for treatment, for the visa invitation letter. Please confirm. Is every §8.1 field necessary for an estimate? Does the invitation-letter line belong under C3, under C9, or under a new consent ID? | A1, A5 | **P-A** | Separate tick under C3 |

---

## 5. Assumptions we made

| # | Assumption | Source |
|---|---|---|
| AS-01 | MedJourney will be an Indian private limited company before pilots collect documents. The drafts use `[LEGAL NAME]` | Counsel Brief §2, A3 |
| AS-02 | Each hospital is an independent data fiduciary for what it receives | Counsel Brief A5 |
| AS-03 | Interpreters, cloud host, email, WhatsApp, gateway, screening, analytics and the AI provider are our processors. Travel agent, airlines, stays, cab companies and care providers are independent fiduciaries | Our working view [COUNSEL CQ-06] |
| AS-04 | No AI tools process pilot patients' data (confirmed by the founder, F-14) | Counsel Brief §3 ("handled manually"); DECISIONS C-07 |
| AS-05 | Pilots use a WhatsApp Business account in an access-controlled workspace, with no personal phones; the document channel is open | Counsel Brief §3; PRD-3 §19.2 |
| AS-06 | Retention periods as in Data Model v1 §7, PRD-2 FA-8 and AC-A4, and PRD-2 §11.12 | Internal |
| AS-07 | Main records are hosted in an India cloud region. The pilot workspace region is unknown | ADR-006 [VERIFY] |
| AS-08 | Model inference runs outside India (global or US). The vendor DPA (no training, limited retention) is not yet signed | PRD-3 §15.4; ADR-006; PRD-4 §30 [VERIFY] |
| AS-09 | The model gets form answers as structured fields under pseudonymous IDs, plus chat text after automatic redaction. Redaction targets names, contact details and document numbers, and maps health details to a procedure category, but it is heuristic and can miss things | PRD-3 §15.4; Engine Spec §1, §9, §11; AC-D13 |
| AS-10 | Anonymous planner sessions are kept 30 days [E]; AI traces 12 months | PRD-2 §11.2, §11.12; Data Model v1 §7 |
| AS-11 | The grievance officer is a named person in India. Acknowledge in 48 hours, resolve within one month, reply to rights requests within 30 days | Landing copy §12, §16 [R] |
| AS-12 | A parent or guardian creates the account and consents for patients under 18 | PRD-2 Module A |
| AS-13 | English first. Bengali by a native translator with healthcare experience when the founder decides to commission one (no reviewer engaged, F-11); other languages later. Lines promising Bengali are marked [ONLY ONCE TRUE] | Landing copy §18; PRD-2 FA-3; DECISIONS F-11 |
| AS-14 | Every consent tick is logged with type, scope, text version and time, even in pilots (a controlled spreadsheet until the platform exists) | Data Model v1 §5 |
| AS-15 | A patient's home doctor gets records only when the patient asks | PRD-3 §19.1 (patient-directed sharing) |
| AS-16 | Decisions D1 (no hospital commission), D3 (patients pay hospitals directly), D4 (flights via an IATA-accredited partner agent) and D6 (care after return = teleconsult scheduling, care-plan tracking, escalation) hold | ops/DECISIONS.md |
| AS-17 | Marketing (C6) is not used in pilots | Pilot form §14 |
| AS-18 | Fees, refunds and payment terms belong in the pilot journey terms (counsel drafts these; out of scope for T-010) | Counsel Brief §7; T-010 brief |

---

## 6. Legal points we relied on ("our understanding", for you to confirm)

| # | Our understanding [COUNSEL to confirm] | Source | Type |
|---|---|---|---|
| L-01 | The SPDI Rules apply now. DPDP s.44(2)(a) omits IT Act s.43A, their parent provision, from the date s.44(2) commences | S3 (preamble: made under s.43A); S1 s.44(2)(a); S6 | Primary (text); secondary (date) |
| L-02 | Phase III (DPDP Rules 3, 5–16, 22, 23) starts 18 months after the Rules' Gazette publication; Rule 4 (consent managers) after one year | S2 r.1(3)–(4) | Primary |
| L-03 | The proposal to shorten the 18-month window had not been notified, as last reported | S7 (updated 24 Nov 2026) | Secondary |
| L-04 | Health data and payment-instrument details are sensitive personal data under SPDI | S3 r.3 | Primary text |
| L-05 | SPDI needs consent in writing before collecting sensitive data; notice of purpose, recipients and the collecting and retaining agency; an option to refuse and to withdraw in writing; a grievance officer resolving within one month; prior permission before disclosure; transfers only to equal-protection recipients and only if contractually necessary or consented | S3 r.4–r.7 | Primary text |
| L-06 | Electronic consent satisfies SPDI r.5(1) | S4 | **Secondary** |
| L-07 | DPDP notice must itemise the data and the purposes, be understandable on its own, and give the means to withdraw, exercise rights and complain to the Board | S1 s.5; S2 r.3 | Primary |
| L-08 | DPDP consent must be free, specific, informed, unconditional, unambiguous and given by clear affirmative action. Withdrawal must be as easy as giving consent | S1 s.6(1), (4)–(6) | Primary |
| L-09 | Under 18 is a child; verifiable parental consent; no tracking or targeted ads at children; Rule 10 checks; Rule 11 for lawful guardians | S1 s.2(f), s.9; S2 r.10–11 | Primary |
| L-10 | Rights: access (summary and recipients), correction and erasure, grievance (to be exhausted before the Board), nomination | S1 s.11–14 | Primary |
| L-11 | Transfers abroad are allowed unless restricted by notification, subject to Rule 15 | S1 s.16; S2 r.15 | Primary |
| L-12 | Retention: erase on withdrawal or once the purpose ends, unless the law requires otherwise; from Phase III, keep personal data, traffic data and logs for at least one year (Seventh Schedule purposes); the 48-hour erasure warning applies only to Third Schedule classes | S1 s.8(7); S2 r.8 and Third and Seventh Schedules | Primary |
| L-13 | Breach: CERT-In report within 6 hours, now; DPDP intimation to people "without delay" and to the Board "without delay", with a detailed report in 72 hours, from Phase III | S5 (ii); S2 r.7 | Primary |
| L-14 | CERT-In: logs kept for a rolling 180 days, within Indian jurisdiction; a Point of Contact must be designated. CERT-In's FAQs (May 2022) say logs "may be stored outside India also" if they can be produced to CERT-In in reasonable time (Q35), but financial-transaction records stay in India (Q36); the FAQs are described as non-binding | S5 (iii)–(iv); S9 | Primary |
| L-15 | DPDP minimum security safeguards (encryption, access control, logs, backups, processor contracts) | S2 r.6 | Primary |
| L-16 | Grievance redressal under DPDP: response period up to 90 days, published | S2 r.14(3) | Primary |
| L-17 | E-Commerce Rules r.4(5): grievance officer acknowledges within 48 hours and resolves within one month. r.4(4) sizes the mechanism to grievances "ordinarily received by such entity from India" | S8 | Primary text |
| L-18 | Emergency processing without consent (DPDP s.7(f)) and legal-obligation disclosures (s.7(d)–(e)), from Phase III; SPDI r.6(1) exceptions now | S1 s.7; S3 r.6 | Primary |

---

## 7. Conflicts and gaps we found

| # | Issue | Effect | Where flagged |
|---|---|---|---|
| G-01 | The exact Phase III date varies by source: 12, 13 or 14 May 2027 | Deadlines in the Counsel Brief and the PRD | CQ-01 |
| G-02 | DPDP Rule 8(3) one-year minimum retention vs our 30-day, 90-day and 30-day deletion periods | Retention schedule; C8 wording; AC-A4 | CQ-22; C8 note §1; privacy notice §7 |
| G-03 | CERT-In 180-day logs "within the Indian jurisdiction" vs AI-vendor logs held outside India. CERT-In FAQ Q35 may ease this (logs abroad if producible in reasonable time), so the conflict may be smaller than first stated | Vendor review; ADR-006 | CQ-22; privacy notice §7 |
| G-04 | 30-day planner sessions vs the 12-month pseudonymised AI trace | Honest C8 wording | CQ-21; disclosed in C8 §2 and privacy notice §5, §7 |
| G-05 | ADR-006 calls model inputs "non-clinical", but a treatment category and mobility needs may be health data | Cross-border analysis (B6) | CQ-19 |
| G-06 | The Counsel Brief said public launch "around June 2027"; F-07 moved it to about Sep 2027 | Part B timing in the engagement letter | **Resolved in fix pass 1:** Brief v2.1 now gives "public launch target about Sep 2027, under review" |
| G-07 | Counsel Brief §3 gave the LLM vendor region as "to be confirmed"; ADR-006 says inference runs outside India | Accuracy of the Brief | **Resolved in fix pass 1:** Brief v2.1 §3 now says inference outside India and describes the chat route |
| G-08 | Interpreters (C2) and attendants (C9) have no consent of their own in PRD-2 | Consent design | CQ-07, CQ-09 |
| G-09 | No retention period yet for consent records or pilot WhatsApp and email messages | Privacy notice §7 | CQ-22 |
| G-10 | The SPDI text we read has no patient breach notice, children's rules, access right or nomination right. We wrote to the DPDP standard for these | Higher bar than may be needed before May 2027 | §A in the privacy notice; CQ-23 |
| G-11 | **PRD-3 §15.4 vs Engine Spec §1, §11.** PRD-3 §15.4 says the model receives "no names, contact details, passport data, uploaded documents or free-text symptoms". The Engine Spec sends redacted chat text to the model on chat turns, and its redaction is heuristic (§9). The drafts now describe the Engine Spec behaviour. [COUNSEL / product: CEO to resolve upstream; we did not edit the PRD] | Accuracy of privacy wording; B6 | CQ-31 |
| G-12 | **Outreach Pack §8.1 vs PRD-3 §16.1.** The inquiry hospitals are asked to accept (§8.1) has many more fields than PRD-3 §16.1 / Data Model v1 `treatment_inquiries` (summary text, age band). CEO decision C-07 adopts §8.1, with the name sent only at the invitation-letter stage. The pilot form now follows C-07. [COUNSEL to confirm; product to reconcile PRD-3 §16.1] | Consent scope (C3); data model | CQ-32 |

---

## 8. Readability and word count

**Method.** Flesch-Kincaid grade = 0.39 × (words ÷ sentences) + 11.8 × (syllables ÷ words) − 15.59, with a heuristic syllable count (vowel groups, silent-e adjustment). The tool is `fkgrade.py`; `textstat` could not be installed. It strips Markdown and `[BRACKETED]` placeholders.

**What we measured:** only the text between `PATIENT TEXT` markers in each draft: headings, body, lists, table cells, checkbox labels and microcopy. **Excluded:** the counsel-review banner, the header tables, every Counsel note, the source tables and §A.

**Two figures.** The standard tool treats colons, semicolons, list items and table cells as sentence breaks, which can understate the grade. We also report a stricter variant: sentences end only at `.` `!` `?`; each table row counts as one sentence; colons and semicolons don't split.

| Draft | Patient-text words | FK grade, standard tool | FK grade, strict variant |
|---|---|---|---|
| `pilot-consent-form.md` | 1,672 | 4.2 | 5.4 |
| `privacy-notice.md` | 2,001 | 4.6 | 5.6 |
| `planner-notice-C8.md`, patient text (§1, §2, and the §3 Copy column only) | 825 | 3.8 | 3.8 |
| `planner-notice-C8.md`, short notice only (§1) | 77 | 5.1 | 5.1 |

All figures are at or below grade 8. Re-measured 23 Dec 2026 after fix pass 1. QA's independent strict variant (T-014) ran 0.3–0.7 grades above ours on v0.1; that would still be below 8. For C8, only the Copy column of the microcopy table is measured; string IDs and "where and when" notes are excluded (T10-m2). These are heuristic scores. A native-speaker read-through (Landing copy §18) is still needed, including for any Bengali versions once the founder decides to commission them (F-11).

**Word count of the short C8 notice:** **79 words** (limit 80): heading 3 + body 68 + action labels 8 ("I understand", "Learn more", "Talk to a person"). **Counting rule:** a word is a whitespace-separated token containing at least one letter or digit; square-bracket draft tags such as `[E]` are removed first; "30" and "don't" each count as one word; the heading and all action labels are included. (v0.1 reported 79 because a stray full stop was counted, and QA correctly counted 78. The v0.2 text was rewritten for T10-M1 and is 79 under this rule.)

---

## 9. Suggested review order (to save counsel time)

1. §4 decisions marked **P-A** (CQ-01 to CQ-18, CQ-22, CQ-23, CQ-28, CQ-30, CQ-32). These unblock pilots.
2. `pilot-consent-form.md` (about 1,700 words of patient text).
3. `privacy-notice.md` §2–§7 and §12, then §A.
4. `planner-notice-C8.md` §1 and §2 (P-G1, before the closed beta).
5. Part B items (CQ-19 to CQ-21, CQ-24 to CQ-27, CQ-29, CQ-31) with the rest of Part B.

---

## Sources (all checked 23 Dec 2026)

| ID | Source | URL | Type |
|---|---|---|---|
| S1 | Digital Personal Data Protection Act 2023 (No. 22 of 2023), Gazette of India Extraordinary, Part II s.1, 11 Aug 2023 | https://www.trai.gov.in/sites/default/files/2024-09/DPDT_11082024.pdf (Gazette copy hosted by TRAI). India Code link https://www.indiacode.nic.in/bitstream/123456789/22037/2/a2023-22.pdf redirected and could not be opened | Primary |
| S2 | DPDP Rules 2025, G.S.R. 846(E), 13 Nov 2025 (MeitY) | https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf | Primary |
| S3 | SPDI Rules 2011, G.S.R. 313(E), 11 Apr 2011 | https://prsindia.org/files/bills_acts/bills_parliament/2011/IT_Rules_2011.pdf (Gazette scan hosted by PRS Legislative Research) | Primary text, non-government host |
| S4 | MeitY press note, 24 Aug 2011, as summarised by Nishith Desai Associates, 26 Aug 2011 (MeitY copy: certificate error) | https://www.nishithdesai.com/research-and-articles/hotline/technology-law-analysis/clarification-to-the-indian-data-protection-laws-5023 | **Secondary** |
| S5 | CERT-In Directions No. 20(3)/2022-CERT-In, 28 Apr 2022 | https://www.cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf | Primary |
| S6 | Commencement of DPDP Act provisions (G.S.R. 843(E), 13 Nov 2025), as reported by Acuity Law via Legal 500 (27 Nov 2025) and Nishith Desai Associates (19 Nov 2025); PIB explainer (17 Nov 2025) for the "notified on 14 November 2025" date | https://www.legal500.com/intelligence/india/privacy/notification-of-digital-personal-data-protection-law-in-india-certain-key-timelines · https://nishithdesai.com/research-and-articles/hotline/technology-law-analysis/a-new-dawn-indias-new-data-protection-regime-finally-takes-flight-15473 · https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf | **Secondary** (firms); PIB primary for the date |
| S7 | dpdprules.org, "DPDP deadline: is the 18 month window being cut to 12 months?" (updated 24 Nov 2026; publisher not identified) | https://dpdprules.org/blog/dpdp-18-months-to-12-months-proposal | **Secondary** |
| S8 | Consumer Protection (E-Commerce) Rules 2020, G.S.R. 462(E), 23 Jul 2020: r.4(4)–(5). Later amendments not checked [VERIFY]. Corroborated by Lok Sabha Unstarred Question 1317, 9 Feb 2021 (https://fcainfoweb.nic.in/PMS/writereaddata/2021_LS_B_1317.pdf) | https://prsindia.org/files/bills_acts/bills_parliament/2021/Consumer%20Protection%20(E-Commerce)%20Rules,%202020.pdf (Gazette copy hosted by PRS) | Primary text, non-government host |
| S9 | CERT-In, "FAQs on Cyber Security Directions of 28.04.2022", May 2022: Q35, Q36 | https://www.cert-in.org.in/PDF/FAQs_on_CyberSecurityDirections_May2022.pdf | Primary (regulator guidance) |

Internal: PRD-2 Module A, §9.0, §11.2, §11.10, §11.12, §13.1; PRD-3 §15.4, §16.3, §19.1, §19.2, §19.3; PRD-4 §29, §30; Counsel Brief (all); Plan v2 §2.2, §3, §8; Data Model v1 §5, §7; Engine Spec §2, §9; Landing copy §3, §7, §12, §14–§16, §18; Outreach Pack §3; ops/DECISIONS.md D1–D6, F-05, F-07, ADR-006.
