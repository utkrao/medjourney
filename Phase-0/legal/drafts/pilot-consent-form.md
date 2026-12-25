DRAFT FOR COUNSEL REVIEW — not legal advice — not for use with real people.

# Pilot consent form (coordinator-run pilots): v0.2 draft (fix pass 1)

| | |
|---|---|
| Task | T-010 · 23 Dec 2026 |
| Prepared by | mj-legal-compliance-analyst (AI agent; not a lawyer) |
| Readers | Counsel (review). Then patients and caregivers in coordinator-run pilots, before the platform exists |
| Counsel Brief question | **A1** (main). Also A3, A5, A8, A9, A10, B5, B6. Section-by-section map: `counsel-cover-note.md` §3 |
| Consents covered (PRD-2 Module A IDs) | **C1, C2, C3** (per hospital, up to 3), **C4** (per document), **C5, C7, C9, C10**, plus how to withdraw. **Not covered: C6, C8** (reasons in §14) |
| Gate | G2 (first real patient travel) needs "consent forms in use" (PRD-4 §29). The outreach claim "Patient consent is recorded before we share anything" is allowed only once a counsel-reviewed version of this form is in use (Outreach Pack §3) |
| Readability | Patient text (1,672 words, after fix pass 1): Flesch-Kincaid grade **4.2** (standard tool) / **5.4** (strict variant). Measured only between the `PATIENT TEXT` markers; banner, header and Counsel notes excluded. Method: `counsel-cover-note.md` §8 |
| Status | Draft. Not for use until counsel has reviewed it and the founder approves |

**How to read this file.** Text for patients sits between `PATIENT TEXT` markers. Quote blocks marked **Counsel note** are for counsel only and are never given to patients. `[CAPS]` items are placeholders. `[COUNSEL]` = decision for counsel; `[VERIFY]` = fact to check; `[ASSUMPTION]` = our working assumption, listed in the cover note. `[ONLY ONCE TRUE]` = a claims-register item (Landing copy §16): delete the line until its condition holds.

**Pilot context (internal sources).** Pilots start from about March 2027. Coordinators run the same flows by hand in an access-controlled workspace with a WhatsApp Business account. No personal phones or accounts. Real medical documents are collected only once this form is in place (Counsel Brief §3).

---

## §1. About this form

<!-- PATIENT TEXT: START -->
# Your medical journey: consent form

**Please read this before you sign.**

This form is for people who use the MedJourney pilot service. In the pilot, our coordinators arrange your journey by message, email and phone. Our website and app are not ready yet.

Read this form together with our privacy notice. The notice explains what we do with your information, how long we keep it, and your rights.

You choose what we share, and who gets it. You can say no to any part. Some parts are needed before we can help you. We mark those parts "Needed".

You can change your mind at any time. See part 9, "Changing your mind".

If anything is not clear, please ask your coordinator before you sign. We can explain this form in your language.

**Who we are**

[LEGAL NAME] ("MedJourney", "we" or "us"). Address: [REGISTERED ADDRESS]. We collect your information and we keep it.

Your coordinator: [COORDINATOR FIRST NAME] · [WHATSAPP BUSINESS NUMBER] · [WORK EMAIL]
<!-- PATIENT TEXT: END -->

> **Counsel note (§1).**
> - **Entity.** Our understanding is that the SPDI Rules apply to a "body corporate" as defined in IT Act s.43A (SPDI r.2(1)(c) [S3]), and that the person collecting must tell the provider of information "the name and address of the agency that is collecting the information" and of the agency that will retain it (r.5(3)(d) [S3]). The company is not yet incorporated (Counsel Brief A3). [COUNSEL A1/A3: should we incorporate before collecting any medical documents, and whose name goes here until then?]
> - **Which law applies today.** Our understanding is that the SPDI Rules still apply until DPDP Act s.44(2) commences and omits IT Act s.43A [S1, s.44(2)(a)]. Secondary sources place s.44(2) in the 18-month tranche, about 12–13 May 2027 [S6]. We could not open the commencement notification itself (G.S.R. 843(E)). The form is written to meet both regimes. [COUNSEL to confirm the date and that SPDI applies now.]
> - **Language.** Our understanding is that, under DPDP, consent requests must be in "clear and plain language", available in English or a language in the Eighth Schedule (s.6(3) [S1]). [COUNSEL: is a coordinator or interpreter explaining the form orally in another language enough, if we record it in the signature block?]

---

## §2. Who does what

<!-- PATIENT TEXT: START -->
## Who does what

| Task | Your hospital | MedJourney | You | Our partners |
|---|---|---|---|---|
| Diagnosis, treatment, surgery, medicines, care for problems after surgery, medical follow-up | Responsible | Never | You decide with your doctors | None |
| Deciding when you can travel and fly | Decides, in writing | Books travel to match | None | The airline may ask for a medical form |
| Talking to the hospital: records, estimates, dates, admission, bills, discharge papers | Gives the answers | Does this for you | You approve every decision | None |
| Translating hospital messages | Writes the message | Our qualified interpreters translate it | None | Interpreter |
| Visa | Writes the invitation letter | Helps with the letter, checklist and appointment | You apply, and give true details | The embassy or visa office decides |
| Flights | None | Books them through a partner travel agent | You pay us, and keep your passport valid | Travel agent, airline |
| Stay, airport pickup, daily transport | None | Books and checks them | You pay us | Hotel, cab company |
| Care in India after you leave hospital | Writes your care plan | Books licensed providers who follow it | You follow the plan | Licensed physio and nursing providers |
| Care after you go home (if your package includes it) | Medical follow-up | Books the hospital's video calls, tracks the plan, and sends your concerns to the hospital | You tell your doctors about symptoms | None |
| Hospital bill | Bills you | Never collects it | You pay the hospital directly | None |
| Emergency | Gives medical care | Calls the hospital or ambulance first, then handles the rest | None | Ambulance |

**No hospital pays us.** We do not take commission or referral fees from hospitals.
<!-- PATIENT TEXT: END -->

> **Counsel note (§2).** The table follows Plan v2 §2.2 and Landing copy §7. It reflects D1 (no hospital commission), D3 (patients pay hospitals directly), D4 (flights through an IATA-accredited partner agent) and D6 (care after return is teleconsult scheduling, care-plan tracking and escalation to the hospital). "Care after you go home" is a Journey Complete feature (PRD-2 P-12). [COUNSEL A9, A10: does putting this split in a consent form create any undertaking or liability beyond the journey T&Cs, which counsel drafts? Should the table live only in the T&Cs, with a short summary here?]

---

## §3. We never give medical advice

<!-- PATIENT TEXT: START -->
## We never give medical advice

- We do not diagnose, suggest treatment, read your reports for you, or decide when you can travel.
- Medical messages come only from the hospital, in writing. We pass them on to you word for word.
- If a message needs translating, a qualified interpreter does it. We keep the original next to the translation, with the interpreter's name.
- If you have a medical question, we send it to the hospital in your own words. Then we give you their written answer.
- In an emergency, call your local emergency number or go to the nearest hospital. In India, call [EMERGENCY NUMBER] or our 24-hour line, [24-HOUR LINE]. [ONLY ONCE TRUE: 24-hour rota staffed]
<!-- PATIENT TEXT: END -->

> **Counsel note (§3).** This is the clinical boundary in G-3 and G-8 (PRD-2 §9.0), Module J's business rules, and PRD-2 §13.1. Plan v2 §2.2 says the communication rule is "what lets MedJourney take responsibility for 'all interaction' without taking on clinical liability" [COUNSEL to confirm wording; Counsel Brief A5 and A10].

---

## §4. Terms and privacy notice (C1)

<!-- PATIENT TEXT: START -->
## Your choices

Tick a box only if you agree. Ask us about anything you are not sure of.

### Part 1. Terms and privacy notice (C1) · Needed

☐ I have read, or had read to me, the pilot journey terms and the privacy notice. I had time to ask questions.

Terms version: [TERMS VERSION] · Privacy notice version: [PRIVACY NOTICE VERSION]
<!-- PATIENT TEXT: END -->

> **Counsel note (C1).** The pilot journey terms are a counsel document (Counsel Brief §7, Part A; out of scope for T-010). [COUNSEL A1/A2: can this form be signed before the pilot terms exist, or must both be ready together? G2 needs both.] Our understanding is that, under the SPDI Rules, a privacy policy must be published (r.4 [S3]) and the provider of information must be told the purpose and intended recipients before collection (r.5(3) [S3]). The companion `privacy-notice.md` covers this.

---

## §5. Using your health information (C2)

<!-- PATIENT TEXT: START -->
### Part 2. Using your health information (C2) · Needed for hospital estimates

Health information means things like your reports, scans, the treatment you need, your medicines, and messages from hospitals about your care.

☐ I agree that MedJourney may use my health information to coordinate my journey. This means MedJourney may:
- keep it safe in our records;
- read it only to arrange things, never to give advice;
- let our qualified interpreters read it to translate hospital messages. They must keep it secret.

We share your health information only with the people you choose in this form, or when the law requires it, or to get you help in an emergency.
<!-- PATIENT TEXT: END -->

> **Counsel note (C2).**
> - Our understanding is that health data is "sensitive personal data or information" under SPDI r.3(iii) and (v) [S3], so the SPDI Rules need consent "in writing through letter or Fax or email ... regarding purpose of usage before collection" (r.5(1) [S3]). A 2011 MeitY press note reportedly clarified that this "includes consent given by any mode of electronic communication" (secondary [S4]). [COUNSEL A1: which signing methods are acceptable: wet ink, e-sign, an email reply, or a recorded WhatsApp reply?]
> - **Interpreters** see health data but are not a separate consent in PRD-2. We folded them into C2. [COUNSEL A1: are interpreters our processors under contract (DPDP s.8(2) [S1]), or do they need their own consent line?]
> - **Emergencies.** Our understanding is that DPDP s.7(f) allows processing "for responding to a medical emergency involving a threat to the life or immediate threat to the health" of the person, without consent [S1]; this applies from Phase III. We found no equivalent emergency exception in the SPDI Rules text; r.6(1) allows disclosure without consent only for legal obligations and to mandated government agencies [S3]. [COUNSEL: is the "emergency" sentence safe before May 2027?]
> - **Withdrawal of C2** creates a staff task and stops new provider requests (PRD-2 Module A business rule; AC-A3).

---

## §6. Sending your inquiry to hospitals (C3)

<!-- PATIENT TEXT: START -->
### Part 3. Sending your inquiry to hospitals (C3) · One line for each hospital, up to 3

We send your inquiry only to the hospitals you choose. It helps each hospital give a medical opinion and a written estimate. An inquiry has:
- **About you:** your age, sex, country and city, the languages you speak, and your height and weight.
- **Your health:** facts taken from your own doctors' reports, not our opinion. This means your condition, what your doctor recommends, which scans you have, other health conditions, the medicines you take, any past problems with surgery or anaesthesia, allergies, and how well you can walk.
- **Your request:** the treatment you are asking about, the options you want priced, when you hope to be admitted, how many attendants are coming, and your questions for the surgeon.

It does **not** include your name or your documents. Documents need a separate yes, in part 4.

| | Hospital name | City | Do you agree? | Date | Your initials |
|---|---|---|---|---|---|
| 1 | [HOSPITAL A] | [CITY] | ☐ Yes ☐ No | | |
| 2 | [HOSPITAL B] | [CITY] | ☐ Yes ☐ No | | |
| 3 | [HOSPITAL C] | [CITY] | ☐ Yes ☐ No | | |

**Your name, later.** When you choose a hospital for your treatment, it needs your name and passport details to write your visa invitation letter. We send them only to that hospital, and only at that stage. Your attendants' details go only if they agree in part 7.

☐ I agree that MedJourney may send my name and passport details to the hospital I choose for treatment, for my visa invitation letter. Hospital: [HOSPITAL] [COUNSEL]

We only work with hospitals we have checked. [ONLY ONCE TRUE: every listed hospital verified] No hospital pays us to be on our list.
<!-- PATIENT TEXT: END -->

> **Counsel note (C3).** Per-hospital consent follows PRD-2 C3 and Plan v2 §3, stage 2 ("up to 3 hospitals the patient chooses"). Our understanding is that the SPDI Rules require "prior permission" before sensitive data is disclosed to a third party (r.6(1) [S3]), and that DPDP consent must be "specific" and "limited to such personal data as is necessary" (s.6(1) [S1]). *Fix pass 1 (T10-M2):* the inquiry contents now follow the template hospitals are asked to adopt (Outreach Pack §8.1), as CEO decision C-07 requires. The patient's name goes to a hospital only at the invitation-letter stage [COUNSEL to confirm], under its own tick. PRD-3 §16.1 and Data Model v1 `treatment_inquiries` (summary text, age band) hold fewer fields than §8.1; that mismatch is flagged to the CEO (cover note G-12). The minimisation rule is "Partners receive only what that request needs" (PRD-3 §16.3). [COUNSEL: is every §8.1 field necessary for an estimate (SPDI r.5(2)(b); DPDP s.6(1))? Does the invitation-letter line belong under C3, under C9, or under a new consent ID (PRD-2 has none)? A name-free inquiry with age, sex, city and history is still likely to be personal data.] [COUNSEL A5: we assume each hospital is an independent data fiduciary for what it receives (Counsel Brief A5). Confirm, and say what the MoU must require of hospitals.]

---

## §7. Sending your documents to hospitals (C4)

<!-- PATIENT TEXT: START -->
### Part 4. Sending your documents to hospitals (C4) · One line for each document

We send a document only to the hospitals you tick for that document. We send only what a hospital needs to give an opinion or an estimate.

| Document (what it is, and its date) | Hospital 1 | Hospital 2 | Hospital 3 | Date | Your initials |
|---|---|---|---|---|---|
| [e.g. knee X-ray report, 12 Mar 2027] | ☐ | ☐ | ☐ | | |
| | ☐ | ☐ | ☐ | | |
| | ☐ | ☐ | ☐ | | |
| | ☐ | ☐ | ☐ | | |

**How we send documents:** [COUNSEL A1: WhatsApp vs email]
<!-- PATIENT TEXT: END -->

> **Counsel note (C4).**
> - Per-document consent follows PRD-2 C4 and `documents.consent_scope` (Data Model v1 §5). [COUNSEL A1: is one signature per document necessary, or can the patient approve a batch per hospital?]
> - **Channel.** Counsel Brief A1 asks whether WhatsApp Business is acceptable for coordination and whether medical documents should stay off it. PRD-3 §19.2 recommends "no personal WhatsApp for medical documents — use business account with retention rules". The line above stays open until counsel decides. Options: (a) WhatsApp Business for everything; (b) WhatsApp for coordination, email for documents; (c) a secure upload link for documents. [COUNSEL A1]

---

## §8. Information that may leave India (C5)

<!-- PATIENT TEXT: START -->
### Part 5. Information that may leave India (C5)

We keep our pilot records in [WORKSPACE NAME], stored in [COUNTRY OR REGION]. [VERIFY]

Some of your information may be handled outside India:
- Messages and files you send us on WhatsApp are carried by WhatsApp (Meta). Meta may store them outside India. [VERIFY]
- Our email provider may store emails outside India. [VERIFY]
- Airlines based outside India get booking details if you agree in part 7.
- If you ask us to send your records to your own doctor at home, they go to your country.

In the pilot, we do not put your information into AI tools. [ASSUMPTION]

☐ I understand and agree that some of my information may be handled outside India, as listed above.
<!-- PATIENT TEXT: END -->

> **Counsel note (C5).**
> - Our understanding is that, under the SPDI Rules, sensitive data may be transferred to a person "located in any other country, that ensures the same level of data protection", and only if "necessary for the performance of the lawful contract" or the person "has consented to data transfer" (r.7 [S3]). *Fix pass 1 (T10-m7):* the tick now reads "I understand and agree", because r.7 relies on the person having "consented to data transfer" where the transfer isn't contractually necessary; PRD-2 calls C5 a "notice". [COUNSEL CQ-10: is "agree" right?] Under DPDP, transfers are allowed unless the Government restricts a country by notification (s.16(1) [S1]), subject to any Government requirements on making data available to a foreign State (Rule 15 [S2]). PRD-3 §19.1 records that no restricted countries had been notified as of 7 Nov 2026; we did not re-check this. [VERIFY; COUNSEL A1/B6: how do we evidence "same level of protection" for Meta, the email provider and the pilot workspace?]
> - **No AI in pilots** is confirmed by the founder (Counsel Brief §3 says pilots are "handled manually"). If coordinators will use the copilot (PRD-2 §11.10) or any AI tool on pilot data, this part must change first. [COUNSEL B6]
> - B9 (home-country law) is flagged only: Bangladesh and Kenya may have their own transfer and consent rules. [COUNSEL B9]

---

## §9. If someone is helping you (C7)

<!-- PATIENT TEXT: START -->
### Part 6. If someone is helping you (C7)

Fill in this part if a family member or friend is arranging the journey for the patient.

**a) The patient is 18 or over and can decide for themselves**

☐ I, the patient, allow [HELPER NAME] ([RELATIONSHIP]) to:
- arrange my journey with MedJourney;
- see and send my information, as I have chosen in this form;
- get messages about my journey, including messages from hospitals.

I can end this at any time by telling MedJourney.

**b) The patient is under 18**

A parent or lawful guardian must sign this form for the patient. We will check who you are. [COUNSEL: method]

**c) The patient is 18 or over but cannot decide for themselves**

Please talk to your coordinator first. We will not go ahead on a family member's word alone. [COUNSEL B5]
<!-- PATIENT TEXT: END -->

> **Counsel note (C7).**
> - PRD-2 Module A: "Under-18 patients need a caregiver account and a guardian record"; AC-A2: a caregiver without recorded patient consent cannot upload documents or send a hospital inquiry.
> - **Children.** Our understanding is that a "child" is a person who has not completed 18 years (DPDP s.2(f) [S1]); that the data fiduciary must obtain "verifiable consent of the parent" before processing a child's data (s.9(1) [S1]); and that, from Phase III, Rule 10 requires due diligence that the person is an identifiable adult, by reference to reliable identity and age details, or a virtual token from an authorised entity such as DigiLocker (Rule 10(1) [S2]). [COUNSEL B5: what check is enough in a manual pilot (for example, a copy of the parent's passport page seen and not kept)?]
> - **Adults who cannot consent.** Our understanding is that, for a person with disability who has a lawful guardian, the guardian is included in "Data Principal" (s.2(j)(ii) [S1]), and that Rule 11 requires checking that the guardian was appointed by a court, a designated authority or a local level committee [S2, r.11(1)]. Family members of an adult who lacks capacity but has no appointed guardian are not covered by these provisions as we read them. [COUNSEL B5: what do we do then, especially for foreign patients whose guardianship comes from a foreign court?]

---

## §10. Sharing booking details (C9)

<!-- PATIENT TEXT: START -->
### Part 7. Sharing booking details (C9) · One line for each booking

To book your travel and stay, we must share some details with the companies that provide them. We share only what each booking needs.

What we may share: travellers' names, nationality, passport details, phone number, travel dates and times, and any help needed, like a wheelchair at the airport.

| Booking | Who gets the details | Do you agree? | Date | Your initials |
|---|---|---|---|---|
| Flights | Our partner travel agent, [AGENT NAME], and the airline | ☐ Yes ☐ No | | |
| Stay | [HOTEL OR GUEST HOUSE NAME] | ☐ Yes ☐ No | | |
| Airport pickup and daily transport | [CAB COMPANY NAME] | ☐ Yes ☐ No | | |
| Other: [DESCRIBE] | [NAME] | ☐ Yes ☐ No | | |

Each adult traveller agrees for their own details, below or on their own copy of this part. [COUNSEL]

| Traveller name | Signature | Date |
|---|---|---|
| | | |
| | | |

**Medical form for the airline.** Some airlines ask for a medical form before you fly. Your doctor fills it in. ☐ I agree that MedJourney may send my airline medical form to the airline.

Hotels and airlines may have to give some of your details to the Indian government, as the law requires. [COUNSEL]
<!-- PATIENT TEXT: END -->

> **Counsel note (C9).**
> - PRD-2 C9 (per booking); FK-3: ticketing only after payment and C9; passport details collected only at the booking step (FA-5; PRD-3 §16.3). D4: flights are booked through an IATA-accredited partner agent.
> - **Attendants' own data.** Attendants are adults whose passport details we share. We added their own signature lines. [COUNSEL A1/A8: is the patient's consent enough for attendants' data, or must each adult attendant consent?]
> - **Airline medical form (MEDIF).** This is health data going to an airline (FK-4). We gave it its own tick box. [COUNSEL A1/A8: is this enough?]
> - **Wheelchair and assistance needs** may be health data under SPDI r.3(iii) [S3]. [COUNSEL]
> - **Legal reporting.** Counsel Brief §3 says stays do "foreign-guest reporting", and PRD-3 §19.1 records that hospitals and stays report foreign nationals under the Immigration and Foreigners Act 2025 and its rules (secondary sources cited there; we did not re-check). Our understanding is that the SPDI Rules allow disclosure without consent where "necessary for compliance of a legal obligation" (r.6(1) [S3]), and that DPDP s.7(d) covers fulfilling a legal obligation to disclose information to the State [S1]. [COUNSEL to confirm the duties and the wording.]
> - **Payment data** is not in this form: the pilot terms and the privacy notice cover fees, which are out of scope here. [COUNSEL A2, A4]

---

## §11. Sharing your care plan with care providers (C10)

<!-- PATIENT TEXT: START -->
### Part 8. Sharing your care plan with care providers (C10) · One line for each provider

After you leave hospital, licensed physio or nursing providers may visit you. They follow your hospital's written care plan. We never change the plan.

What we share: your hospital's discharge and care plan, your name, the address where you are staying, and a phone number.

| Care provider | Type of care | Do you agree? | Date | Your initials |
|---|---|---|---|---|
| [PROVIDER NAME] | [physio / nursing / equipment] | ☐ Yes ☐ No | | |
| [PROVIDER NAME] | | ☐ Yes ☐ No | | |
<!-- PATIENT TEXT: END -->

> **Counsel note (C10).** PRD-2 C10, P-3 and P-4 (care tasks only from the hospital's written plan; providers licensed and verified and given the plan only with C10). D6. [COUNSEL A10: licensing checks for providers in West Bengal and Maharashtra, and whether providers are our processors or independent fiduciaries.]

---

## §12. Changing your mind (withdrawal)

<!-- PATIENT TEXT: START -->
## Part 9. Changing your mind

You can take back any "yes" in this form at any time. It is as easy to take back as it was to give.

**How:** tell your coordinator in writing. A message or an email is fine: [WHATSAPP BUSINESS NUMBER] · [EMAIL].

**What happens next:**
- We stop using or sharing that information for that purpose within [X] days. [COUNSEL]
- We tell the hospitals or partners we shared it with.
- We offer to delete what we hold, except what the law says we must keep.

**What we can't undo:**
- A hospital or partner that already has your information keeps its own copy under its own rules. We will ask them to stop using it for your journey. [COUNSEL]
- If you take back part 2, we can't keep talking to hospitals for you. Bookings already made follow each supplier's rules.

In an emergency, we will still contact the hospital and emergency services. [COUNSEL]
<!-- PATIENT TEXT: END -->

> **Counsel note (withdrawal).**
> - Our understanding is that, under the SPDI Rules, the provider of information may withdraw consent at any time, the withdrawal "shall be sent in writing", and the body corporate may then decline to provide the service (r.5(7) [S3]). Under DPDP, withdrawal must be as easy as giving consent (s.6(4)); it does not affect processing done before (s.6(5)); and the fiduciary must, "within a reasonable time", stop and make its processors stop, unless the law requires otherwise (s.6(6)) [S1]. Erasure on withdrawal is required unless retention is "necessary for compliance with any law" (s.8(7) [S1]).
> - PRD-2: withdrawing C2 creates a staff task within 24 hours and blocks new provider requests (AC-A3).
> - **"Within [X] days"**: we suggest 2 business days for stopping use and notifying recipients [R]. [COUNSEL: what is "a reasonable time"?]
> - **Recipients' copies.** Hospitals and some partners are probably independent fiduciaries with their own legal duties to keep records. [COUNSEL A5]

---

## §13. Questions, complaints and signatures

<!-- PATIENT TEXT: START -->
## Questions or complaints

Your coordinator: [COORDINATOR FIRST NAME] · [WHATSAPP BUSINESS NUMBER] · [WORK EMAIL]

Our grievance officer: [NAME] · [EMAIL] · [PHONE] · [POSTAL ADDRESS]. We reply within 48 hours and aim to resolve complaints within one month. [ONLY ONCE TRUE: grievance process live]

## Signatures

| Who | Name | Signature | Date |
|---|---|---|---|
| Patient | | | |
| Helper (if any), with relationship | | | |
| Parent or guardian (if the patient is under 18) | | | |
| MedJourney coordinator | | | |

This form was explained in [LANGUAGE]. Interpreter (if used): [NAME OR ID].

Form version: [FORM VERSION] · Date given to the patient: [DATE]

You get a copy of this signed form. Keep it safe.
<!-- PATIENT TEXT: END -->

> **Counsel note (complaints and signatures).**
> - Our understanding is that the SPDI Rules require a grievance officer whose name and contact details are published on the website, who resolves grievances "within one month" (r.5(9) [S3]). The 48-hour acknowledgement comes from the Consumer Protection (E-Commerce) Rules 2020, r.4(5) [S8]; whether those Rules apply to pilots sold offline is open (Counsel Brief §5 item 7; B4). DPDP adds a grievance mechanism (s.8(10), s.13) with a response period "not exceeding ninety days" from Phase III (Rule 14(3) [S2]). [COUNSEL: one grievance officer for all three, and is "48 hours / one month" right for pilots?]
> - **Signature method** and record-keeping: [COUNSEL A1]. We assume each tick is logged as a `consent_records` row (type, scope, text version, time) even in pilots, using a controlled spreadsheet until the platform exists [ASSUMPTION]. Our understanding is that, if challenged, the fiduciary must prove that notice was given and consent obtained (DPDP s.6(10) [S1]).

---

## §14. Consents not in this form, and why

| PRD-2 ID | Consent | Why it is left out of the pilot form |
|---|---|---|
| **C6** | Marketing (optional) | Not needed to run a pilot journey. Putting a marketing tick box in a care-consent form risks looking bundled. Our understanding is that DPDP consent must be "specific" and "limited to such personal data as is necessary for such specified purpose" (s.6(1) [S1]), and the SPDI Rules allow collecting sensitive data only where "necessary" for the purpose (r.5(2)(b) [S3]). If we ever market to pilot patients, we ask separately, later, on its own form. |
| **C8** | Planner notice | Coordinator-run pilots don't use the AI planner, and patients don't type into it (see the C5 assumption). C8 lives in the product: `planner-notice-C8.md`. If a pilot patient also uses the planner, they accept C8 there. |

---

## Sources (all checked 23 Dec 2026)

| ID | Source | URL | Type |
|---|---|---|---|
| S1 | Digital Personal Data Protection Act 2023 (No. 22 of 2023), Gazette of India Extraordinary, Part II s.1, 11 Aug 2023. Read: s.2(f), (j), (t); s.6; s.7(d), (f); s.8(2), (7), (10); s.9(1); s.13; s.16(1); s.44(2) | https://www.trai.gov.in/sites/default/files/2024-09/DPDT_11082024.pdf (Gazette copy hosted by TRAI). India Code link https://www.indiacode.nic.in/bitstream/123456789/22037/2/a2023-22.pdf redirected and could not be opened | Primary |
| S2 | DPDP Rules 2025, G.S.R. 846(E), 13 Nov 2025 (MeitY). Read: r.1, 10, 11, 14, 15 | https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf | Primary |
| S3 | SPDI Rules 2011, G.S.R. 313(E), 11 Apr 2011. Read: r.2(1)(c), 3, 4, 5, 6, 7 | https://prsindia.org/files/bills_acts/bills_parliament/2011/IT_Rules_2011.pdf (Gazette scan hosted by PRS Legislative Research) | Primary text, non-government host |
| S4 | MeitY press note, 24 Aug 2011, on the SPDI Rules (electronic consent), as summarised by Nishith Desai Associates, 26 Aug 2011. The MeitY copy could not be opened (certificate error) | https://www.nishithdesai.com/research-and-articles/hotline/technology-law-analysis/clarification-to-the-indian-data-protection-laws-5023 | **Secondary** (law firm) |
| S6 | Commencement of DPDP Act provisions, G.S.R. 843(E), 13 Nov 2025: s.44(2) in the 18-month tranche. Acuity Law via Legal 500, 27 Nov 2025 ("12 May, 2027"); Nishith Desai Associates, 19 Nov 2025 ("18 months"). Primary notification not found or opened | https://www.legal500.com/intelligence/india/privacy/notification-of-digital-personal-data-protection-law-in-india-certain-key-timelines · https://nishithdesai.com/research-and-articles/hotline/technology-law-analysis/a-new-dawn-indias-new-data-protection-regime-finally-takes-flight-15473 | **Secondary** (law firms) |
| S8 | Consumer Protection (E-Commerce) Rules 2020, G.S.R. 462(E), 23 Jul 2020. Read: r.4(4), (5) ("acknowledges the receipt of any consumer complaint within forty-eight hours and redresses the complaint within one month"). Later amendments not checked [VERIFY]. Corroborated by Lok Sabha Unstarred Question 1317, 9 Feb 2021 (https://fcainfoweb.nic.in/PMS/writereaddata/2021_LS_B_1317.pdf) | https://prsindia.org/files/bills_acts/bills_parliament/2021/Consumer%20Protection%20(E-Commerce)%20Rules,%202020.pdf (Gazette copy hosted by PRS Legislative Research) | Primary text, non-government host |

Internal sources: PRD-2 Module A (C1–C10, AC-A2, AC-A3), §9.0 (G-3, G-8), Module J, FK-3, FK-4, P-3, P-4, P-12, §13.1; PRD-3 §16.1, §16.3, §19.1, §19.2; PRD-4 §29; Plan v2 §2.2, §3; Counsel Brief §3, §5, A1–A10, B5, B6, B9; Data Model v1 §5; Landing copy §7; Outreach Pack §3; ops/DECISIONS.md D1, D3, D4, D6.
