DRAFT FOR COUNSEL REVIEW — not legal advice — not for use with real people.

# Privacy notice: v0.2 draft (fix pass 1)

| | |
|---|---|
| Task | T-010 · 23 Dec 2026 |
| Prepared by | mj-legal-compliance-analyst (AI agent; not a lawyer) |
| Readers | Counsel (review). Then patients, caregivers and website visitors |
| Counsel Brief question | **A1** (main); also A3, A5, B1, B2, B4, B5, B6, B9, B10. Section map: `counsel-cover-note.md` §3 |
| Written to | **SPDI Rules 2011 now** (our understanding is that they apply until DPDP Act s.44(2) commences, about 12–13 May 2027 [S6]), and **ready for the DPDP Act 2023 and DPDP Rules 2025** from Phase III. Element-by-element check: §A at the end |
| Gates | G1 (closed beta) needs a live privacy notice (PRD-4 §29). G3 (public launch) needs DPDP Phase III features live |
| Readability | Patient text (2,001 words, after fix pass 1): Flesch-Kincaid grade **4.6** (standard tool) / **5.6** (strict variant). Measured only between the `PATIENT TEXT` markers; banner, header, Counsel notes, §A and sources excluded. Method: `counsel-cover-note.md` §8 |
| Status | Draft. One notice for the website, the planner and pilots. Pilot-only points are marked "In pilots" |

**How to read this file.** Text for patients sits between `PATIENT TEXT` markers. Quote blocks marked **Counsel note** are for counsel only and are not published. `[CAPS]` items are placeholders. `[COUNSEL]` = decision for counsel; `[VERIFY]` = fact to check; `[E]` = estimate; `[ONLY ONCE TRUE]` = delete the line until its condition holds (Landing copy §16).

---

<!-- PATIENT TEXT: START -->
# Privacy notice

Version [PN VERSION] · Last updated [DATE]

## The short version

- We are [LEGAL NAME] (MedJourney). We arrange medical journeys to India. We take care of everything except the medicine.
- We collect only what we need to plan and run your journey.
- Your health information goes only to the hospitals, care providers and helper you choose, to our interpreters, and to the airline if you agree to send it a medical form.
- Our AI trip planner doesn't ask for your name, contact details, passport, documents or symptoms. Please don't type them in the chat: our filters can miss things.
- We never sell your information. No hospital pays us.
- You can see, correct or delete your information, and take back your consent, at any time.
- Questions or complaints? Contact our grievance officer: [GRIEVANCE EMAIL].
<!-- PATIENT TEXT: END -->

---

## §1. Who we are

<!-- PATIENT TEXT: START -->
## 1. Who we are

[LEGAL NAME] ("MedJourney", "we" or "us") is a company in India. Our address is [REGISTERED ADDRESS].

We decide how and why your information is used. We collect it and we keep it.

This notice covers our website, our AI trip planner, and our journey service, including pilot journeys run by our coordinators.

Contact for privacy questions: [PRIVACY EMAIL]. Our grievance officer is named in section 13.
<!-- PATIENT TEXT: END -->

> **Counsel note (§1).** SPDI r.5(3)(d) asks that the person be told "the name and address of ... the agency that is collecting the information" and the agency that will retain it [S3]. DPDP s.8(9) and Rule 9 require publishing the business contact information of a person who can answer questions about processing [S1, S2]. The company is not yet incorporated (Counsel Brief A3). [COUNSEL A1/A3]

---

## §2. What we collect

<!-- PATIENT TEXT: START -->
## 2. What we collect

| What | Examples | When |
|---|---|---|
| Planner answers | Where you travel from, nationality, treatment, number of travellers and their age group, mobility needs, dates, budget, preferences | When you use the planner. No account needed |
| Account details | Email, first name, whether you are the patient or a helper, country, nationality, language, time zone | When you sign up |
| Traveller details | Names, age group, relationship and mobility needs of the patient and attendants | When you request a journey |
| Health information | The treatment you need, reports, scans, medicines, hospital messages, discharge and care plans, concerns you report after you go home | Only after you agree (consents C2 and C4) |
| Passport and travel details | Passport details, flights and stays for each traveller | Only when we book travel (consent C9), or when the hospital you choose writes your visa invitation letter (consent C3) |
| Emergency contact | Name, relationship, phone number | Before we reserve bookings |
| Payment records | What you paid us, when, and the payment reference. We never see or keep your full card number | When you pay our fee or travel costs |
| Messages | Emails, WhatsApp messages and calls with us | When you contact us |
| Website and device data | Cookies, IP address, device and browser type, pages used, security logs | When you use our website (section 11) |
| Helper details | Name, relationship, and the patient's permission | If you arrange a journey for someone else (consent C7) |

**We do not collect:** pictures of ID cards, your full medical history, card numbers, fingerprints or face scans, or your religion or caste.

**Other people's details.** If you give us details about someone else, like an attendant or an emergency contact, please tell them and show them this notice.
<!-- PATIENT TEXT: END -->

> **Counsel note (§2).**
> - Our understanding is that DPDP Rule 3(b)(i) requires "an itemised description of such personal data" [S2], and SPDI r.4(1)(ii) requires the "type of personal or sensitive personal data or information collected" [S3]. Health data, medical records and payment-instrument details are sensitive personal data under SPDI r.3 [S3].
> - The rows follow PRD-3 §16.1 and Data Model v1 §5. "Do not collect" follows PRD-2 Module A and PRD-3 §16.3. Passport *details* only, never scans (FA-5).
> - **Planner answers include a treatment category and mobility needs.** [COUNSEL B6: are these health data (SPDI r.3(iii)) even when pseudonymised? See `planner-notice-C8.md` §2 note.]
> - **Third parties' data** (attendants, emergency contacts) is given to us by the patient. [COUNSEL: do we need their own consent or a notice to them (attendants sign C9 in the pilot form)?]

---

## §3. Why we use it

<!-- PATIENT TEXT: START -->
## 3. Why we use it

| Why | What we use | Our reason |
|---|---|---|
| Make your draft plan in the planner | Planner answers | The planner notice you accept (C8) |
| Create and run your account | Account details | Our terms and this notice (C1) |
| Coordinate with hospitals: inquiries, opinions, estimates, dates, admission, discharge | Health information, traveller details | Your consent (C2, C3, C4) |
| Book flights, stays and transport, and help with your visa | Traveller, passport and travel details | Your consent (C9) |
| Arrange care after you leave hospital, and follow-up after you go home | The hospital's care plan, contact details | Your consent (C2, C10) |
| Let a helper act for a patient | Helper details | The patient's permission (C7) |
| Take payments, send invoices, keep tax records | Payment records | Our contract with you, and the law |
| Check payments against sanctions lists | Name and country of the person paying | The law [COUNSEL B10] |
| Get you help in an emergency | What is needed to get help | To protect your life or health [COUNSEL] |
| Keep our service safe and fix problems | Logs, device data | Security, and the law |
| Answer your questions and complaints | Messages | Your request |
| Send news and offers | Email | Only if you say yes (C6). You can stop at any time |
| Meet our legal duties | Only what the law asks for | The law |

We use your information only for these reasons. If we want to use it for something new, we will ask you first.

We never use your health information to decide what treatment you need. Only your hospital's doctors do that.
<!-- PATIENT TEXT: END -->

> **Counsel note (§3).**
> - Our understanding is that SPDI r.4(1)(iii) requires the "purpose of collection and usage" [S3], and that DPDP Rule 3(b)(ii) requires "the specified purpose or purposes of, and specific description of the goods or services to be provided or uses to be enabled by, such processing" [S2]. DPDP allows processing with consent or for "certain legitimate uses" (s.4(1); s.7 [S1]).
> - **Grounds other than consent.** "The law" rows rely, under DPDP, on s.7(d) (legal obligations to disclose to the State) and s.7(e) (court orders) [S1]; "emergency" on s.7(f) [S1]. These apply from Phase III. Under the SPDI Rules, we found only the r.6(1) exceptions (legal obligation; mandated government agencies) [S3]. [COUNSEL: confirm each ground, now and from May 2027.]
> - **Sanctions screening** is planned at the gateway (PRD-3 §19.1; Counsel Brief §3, B10). [COUNSEL B10]
> - **Marketing (C6)** is optional and separate (PRD-2 C6). Not used in pilots (pilot form §14).

---

## §4. Who we share it with

<!-- PATIENT TEXT: START -->
## 4. Who we share it with

We share only what each one needs.

- **Hospitals you choose.** Your inquiry (without your name) and the documents you pick (C3, C4). Later, the hospital you choose for treatment gets your name and passport details to write your visa invitation letter (C3). Each hospital looks after your information under its own rules.
- **Our interpreters.** They translate hospital messages and must keep them secret.
- **Travel and stay partners.** Our partner travel agent, airlines, hotels and cab companies, for the bookings you agree to (C9).
- **Care providers.** Licensed physio and nursing providers you agree to. They get your hospital's care plan (C10).
- **Your helper**, if the patient named one (C7).
- **Companies that help us run our service.** Cloud hosting (in India), email, WhatsApp Business (Meta), our payment gateway, sanctions screening, website analytics (only with your permission), and our AI model provider (section 5). They may use your information only to provide their service to us.
- **Government bodies and courts**, only when the law requires it.

We never sell your information. No hospital pays us for referrals or to be listed. We never collect your hospital bill: you pay the hospital directly.

You can ask us for a list of everyone we have shared your information with.
<!-- PATIENT TEXT: END -->

> **Counsel note (§4).**
> - Our understanding is that SPDI r.5(3)(c) requires telling the person "the intended recipients of the information" and r.4(1)(iv) requires describing disclosures [S3]; r.6(1) requires "prior permission" before sensitive data goes to a third party, and r.6(4) bars the recipient from disclosing it further [S3]. Under DPDP, processors need "a valid contract" (s.8(2)), and the person may ask for "the identities of all other Data Fiduciaries and Data Processors with whom the personal data has been shared" (s.11(1)(b)) [S1].
> - **Recipient roles** are our assumptions: hospitals, airlines, the travel agent, stays, cab companies and care providers are independent fiduciaries for their own services; interpreters, cloud, email, WhatsApp, the gateway, screening, analytics and the AI provider are our processors. [COUNSEL A1, A5, A8, A10: confirm each role and what each contract or MoU must say.]
> - Consistent with **D1** (no hospital commission; "No hospital pays us to be listed" is a claims-register item, Landing copy §16), **D3** (patients pay hospitals directly) and **D4** (partner travel agent).

---

## §5. Our AI trip planner

<!-- PATIENT TEXT: START -->
## 5. Our AI trip planner

- The planner makes a **draft** plan. Nothing is booked or charged from a plan.
- It does not give medical advice. We send medical questions to the hospital and pass on its written answer word for word.
- The planner form doesn't ask for your name, contact details, passport, documents or symptoms. The AI gets your form answers under a code, not your name. This is called pseudonymisation.
- What you type in the chat also goes to the AI. Before it does, automatic filters try to remove names, contact details and ID numbers, and to keep only the type of treatment if you mention health details. Filters can miss things, so please don't type them.
- We never send the documents and reports you share with hospitals to the AI. The planner can't take files.
- Our AI model provider is [AI PROVIDER NAME]. Its computers are outside India.
- Our contract does not allow the provider to train its AI on your information. [VERIFY vendor terms]
- If you don't sign up, we delete your planner session after 30 days [E]. We keep a safety record of what the planner did, with no name or contact details, for 12 months.

Read more in our planner notice: [PLANNER NOTICE LINK].
<!-- PATIENT TEXT: END -->

> **Counsel note (§5).** Summarises C8 (`planner-notice-C8.md`). Facts: PRD-2 §11.0, §11.2, §11.12; PRD-3 §15.4; ADR-006 (India-region hosting; the model gets pseudonymised, non-clinical inputs; no India inference region on the first-party API); Engine Spec §1, §9, §11 (redacted chat text goes to the model on chat turns; name and health-detail filters are pattern- and lexicon-based). *Fix pass 1 (T10-M1):* earlier absolute wording ("never gets your name … or symptoms") was replaced, because the filters are heuristic. PRD-3 §15.4 ("no … free-text symptoms") conflicts with the Engine Spec chat route: a product decision for the CEO (cover note G-11, CQ-31). The "no training" line is a claims-register item true only once the vendor DPA says so (Landing copy §16). [VERIFY; COUNSEL B6, B8]

---

## §6. Information that leaves India

<!-- PATIENT TEXT: START -->
## 6. Information that leaves India

We store our main records in India. [VERIFY cloud region]

Some information is handled outside India:
- **Our AI model provider** gets your form answers under a code, and your chat messages after our filters. Its computers are outside India.
- **WhatsApp (Meta) and our email provider** may store messages outside India. [VERIFY]
- **Airlines** based outside India get booking details, if you agree (C9).
- **Your own doctor at home** gets your records, if you ask us to send them.

We send information outside India only as this notice explains. We choose companies that protect it as carefully as we do. If the Indian government limits transfers to a country, we will follow that limit.

Your choice about this is recorded as consent C5.
<!-- PATIENT TEXT: END -->

> **Counsel note (§6).**
> - Our understanding is that SPDI r.7 allows transfer of sensitive data to a person "located in any other country, that ensures the same level of data protection", only if "necessary for the performance of the lawful contract" or the person "has consented to data transfer" [S3]. Under DPDP, the Government "may, by notification, restrict the transfer ... to such country or territory outside India as may be so notified" (s.16(1) [S1]); and Rule 15 subjects transfers to Government requirements on making data available to a foreign State [S2]. PRD-3 §19.1 recorded no notified restricted countries as of 7 Nov 2026; not re-checked. [VERIFY]
> - **AI inference outside India** (ADR-006; PRD-3 §15.4: global or US only). [COUNSEL B6: is the pseudonymised data still personal data, and what transfer terms apply?]
> - Counsel Brief §3 (v2.1) now gives the LLM vendor as "inference outside India" (ADR-006), with chat text sent after automatic redaction.
> - B9: home-country laws (e.g. Kenya Data Protection Act 2019) may add duties; flagged only. [COUNSEL B9]

---

## §7. How long we keep it

<!-- PATIENT TEXT: START -->
## 7. How long we keep it

| Information | How long we keep it |
|---|---|
| Planner sessions, if you don't sign up | 30 days [E] |
| Planner safety records (no name or contact details) | 12 months |
| Passport details | 90 days after your return flight |
| Medical documents, hospital messages and care information | 12 months after your journey ends, unless you ask us to keep them longer or the law says we must |
| Invoices and payment records | As long as tax law requires (often 8 years in India) [VERIFY] |
| Records of who looked at your information | 3 years [VERIFY] |
| Account details | While your account is open. If you ask us to delete your account, we wait 7 days in case you change your mind. Then we delete or anonymise it within 30 days [E] |
| Consent records | [COUNSEL] |
| In pilots: WhatsApp and email messages | [COUNSEL] |

When the time is up, we delete your information, or remove anything that could identify you. We keep information longer only when the law requires it.

**All retention periods are being checked with our lawyers.** [VERIFY with counsel]
<!-- PATIENT TEXT: END -->

> **Counsel note (§7).**
> - Periods come from Data Model v1 §7 ("Retention (draft) [VERIFY with counsel]"), PRD-3 §16.3, PRD-2 §11.12 (AI traces 12 months) and PRD-2 FA-8 / AC-A4 (7-day cooling-off; completion within 30 days [E]). Consent records and pilot messages have no period yet; we did not invent one.
> - Our understanding is that SPDI r.5(4) bars keeping sensitive data "for longer than is required for the purposes for which the information may lawfully be used or is otherwise required under any other law" [S3], and DPDP s.8(7) requires erasure on withdrawal or once the purpose is no longer served, unless the law requires retention [S1].
> - **Possible conflict, from Phase III.** DPDP Rule 8(3) requires a fiduciary to "retain ... such personal data, associated traffic data and other logs of the processing for a minimum period of one year from the date of such processing", for Seventh Schedule purposes [S2, r.8(3)]. This may override the 30-day planner period, the 90-day passport period and the 30-day account deletion, at least for logs. [COUNSEL B2: how to reconcile with Data Model v1 §7 and AC-A4.]
> - **CERT-In** directions require ICT system logs to be kept "for a rolling period of 180 days" and "within the Indian jurisdiction" [S5, direction (iv)]. CERT-In's own FAQs (May 2022) soften this: "The logs may be stored outside India also as long as the obligation to produce logs to CERT-In is adhered to by the entities in a reasonable time" (Q35), while records of financial transactions must be kept in Indian jurisdiction (Q36) [S9]. Commentators note the FAQs are not binding. [COUNSEL: can vendor and planner logs held abroad rely on Q35?; VERIFY with engineering]
> - The "8 years" tax figure is from Data Model v1 §7 and is marked [VERIFY] there; we did not research it. [CA, Counsel Brief A4]

---

## §8. How we keep it safe

<!-- PATIENT TEXT: START -->
## 8. How we keep it safe

**In pilot journeys (now):**
- Our coordinators use work accounts only: a WhatsApp Business account and a work email. Never personal phones or personal accounts.
- We keep pilot records in a workspace that only the coordinators working on your journey can open. [VERIFY workspace]
- We share your information only as you chose on your consent form.

**On our platform (once it is live):**
- We encrypt your information when we store it and when we send it.
- Only staff who need your information for your journey can see it.
- Staff must give a reason to open a medical document, and we record every time they do.
- We have our security tested before launch and fix what the tests find.

**In both:**
- Hospitals and partners must protect your information under their agreements with us. [ONLY ONCE TRUE]
<!-- PATIENT TEXT: END -->

> **Counsel note (§8).** *Fix pass 1 (T10-M3):* split into pilots and platform, because the access-reason audit log (G-5) and security testing are platform features that a manual WhatsApp, email and workspace pilot cannot provide. Pilot controls are from Counsel Brief §3 (access-controlled workspace, WhatsApp Business, no personal phones or accounts). "Tested before launch" reflects the penetration test in the G3 gate (PRD-4 §29), not a recurring programme. "[ONLY ONCE TRUE]" means delete the line until the hospital MoU and partner agreements are signed (Counsel Brief A5, §7; G2). Platform controls from PRD-3 §19.2 and §16.3 and PRD-2 G-5. Our understanding is that SPDI r.8 treats a body corporate as compliant if it has "a comprehensive documented information security programme", naming IS/ISO/IEC 27001 as one such standard (r.8(1)–(2) [S3]), and that DPDP Rule 6 lists minimum safeguards: encryption, obfuscation, masking or virtual tokens; access control; logs and monitoring; backups; one-year log retention; and processor contracts (r.6(1)(a)–(g) [S2]). [COUNSEL: is a summary enough in the notice? SPDI r.4(1)(v) asks the policy to provide for "reasonable security practices and procedures" [S3].]

---

## §9. Your rights and choices

<!-- PATIENT TEXT: START -->
## 9. Your rights and choices

You can:
- see a summary of your information, what we do with it, and who we shared it with;
- correct, complete or update it;
- ask us to delete it, unless the law says we must keep it;
- take back your consent at any time. It is as easy as giving it;
- name someone to act for you if you die or cannot act for yourself;
- choose not to give us information. If we need it for a service, we may not be able to give you that service;
- complain to us, and then to the Data Protection Board of India.

**How:** email [PRIVACY EMAIL], use [ACCOUNT PRIVACY PAGE LINK], or tell your coordinator. We may ask you to confirm who you are. We will reply within 30 days.

**Language:** you can read this notice in English or Bengali. [ONLY ONCE TRUE: Bengali version]
<!-- PATIENT TEXT: END -->

> **Counsel note (§9).**
> - **SPDI now:** review and correct (r.5(6)); option not to provide, and withdrawal "sent in writing" (r.5(7)); grievance officer (r.5(9)) [S3].
> - **DPDP from Phase III:** withdrawal as easy as giving consent (s.6(4)); access to a summary and to the identities of fiduciaries and processors shared with (s.11(1)); correction, completion, updating and erasure (s.12); grievance redressal, to be exhausted before approaching the Board (s.13(1), (3)); nomination in case of "death or incapacity" (s.14) [S1]. The notice must tell the person how to withdraw, exercise rights and complain to the Board (s.5(1)(ii)–(iii) [S1]; Rule 3(c) [S2]). Rule 14(1) asks us to publish the means of making requests and any identifier needed [S2].
> - **Board complaint line.** The Board's complaint route operates under the Act's provisions commencing in Phase III [S6]. [COUNSEL: show this line now, or only from May 2027? Add the Board's official link once verified.]
> - **"Within 30 days"** is our proposal [R]: it meets the SPDI one-month grievance limit (r.5(9) [S3]) and is inside the DPDP "not exceeding ninety days" grievance period (Rule 14(3) [S2]). [COUNSEL]
> - **Language.** Our understanding is that DPDP requires the option to read the notice in English or any language in the Eighth Schedule to the Constitution (s.5(3) [S1]). We believe Bengali is an Eighth Schedule language [VERIFY]. Later UI languages (Swahili, Arabic, Russian, French) need a decision. [COUNSEL]

---

## §10. Children and helpers

<!-- PATIENT TEXT: START -->
## 10. Children and helpers

**Children.** Under Indian law, anyone under 18 is a child. For a patient under 18, a parent or lawful guardian must set up the account and give consent. We check that the parent or guardian is an adult and who they are. We do not track children's online behaviour or show them targeted ads.

**Helpers for adults.** If you arrange a journey for an adult patient, we need the patient's own permission (consent C7). Until we have it, a helper cannot send the patient's documents or an inquiry to a hospital.

**Adults who cannot decide for themselves.** Please talk to us first. We will not go ahead on a family member's word alone. [COUNSEL B5]
<!-- PATIENT TEXT: END -->

> **Counsel note (§10).**
> - Our understanding: a "child" has not completed 18 years (DPDP s.2(f)); verifiable parental consent is needed before processing a child's data (s.9(1)); no processing "likely to cause any detrimental effect on the well-being of a child" (s.9(2)); no "tracking or behavioural monitoring of children or targeted advertising directed at children" (s.9(3)) [S1]. Rule 10 sets the due-diligence checks for the parent (identity and age details, or a virtual token, including DigiLocker) [S2]. For persons with disability who have a lawful guardian, s.9(1) and Rule 11 apply (guardian appointed by a court, designated authority or local level committee) [S1, S2].
> - PRD-2 Module A: under-18 patients need a caregiver account and a guardian record; AC-A2 blocks helpers without recorded patient consent.
> - [COUNSEL B5: online authorisation validity; adults lacking capacity without an Indian-appointed guardian; whether the planner age band "0–17" triggers s.9 (see C8 note).]

---

## §11. Cookies and similar tools

<!-- PATIENT TEXT: START -->
## 11. Cookies and similar tools

We use essential cookies to run our website, keep it secure and remember your choices. With your permission, we also measure how the website is used so we can improve it. You can change your choice at any time in [COOKIE SETTINGS LINK].
<!-- PATIENT TEXT: END -->

> **Counsel note (§11).** Matches the Landing copy §15 cookie banner ("Accept / Essential only / Settings"). Analytics vendor not yet chosen [VERIFY]. [COUNSEL B4: apply the CCPA dark-patterns guidelines to the banner; Counsel Brief B4.]

---

## §12. If something goes wrong (data breach)

<!-- PATIENT TEXT: START -->
## 12. If something goes wrong

If your information is lost, stolen, or seen by someone who should not see it, we will tell you without delay. We will contact you through your account or the contact details you gave us.

We will tell you:
- what happened, and when;
- what it may mean for you;
- what we are doing about it;
- what you can do to protect yourself;
- who to contact with questions.

We also report it to the Indian authorities, as the law requires.
<!-- PATIENT TEXT: END -->

> **Counsel note (§12).**
> - **Now:** our understanding is that CERT-In directions require any "body corporate" to report listed cyber incidents, including "Data Breach" and "Data Leak", "within 6 hours of noticing such incidents or being brought to notice about such incidents", and to name a Point of Contact [S5, directions (ii)–(iii), Annexure I]. We found no duty in the SPDI Rules text to notify affected people; r.8(1) requires showing, after a breach, that documented security controls were in place [S3]. We propose notifying patients anyway [R].
> - **From Phase III:** DPDP s.8(6) requires intimation to the Board and each affected person [S1]. Rule 7(1) lists what to tell the person: description, likely consequences, mitigation, safety measures they can take, and a contact; Rule 7(2) requires telling the Board "without delay", with a detailed report "within seventy-two hours" [S2]. The five bullets above mirror Rule 7(1)(a)–(e).
> - [COUNSEL B2: review the breach runbook against both clocks (PRD-3 §19.2).]

---

## §13. Questions and complaints

<!-- PATIENT TEXT: START -->
## 13. Questions and complaints

Our grievance officer:
- Name: [NAME]
- Email: [GRIEVANCE EMAIL]
- Phone: [PHONE]
- Address: [POSTAL ADDRESS]

We confirm we have your complaint within 48 hours. We aim to resolve it within one month.

If you are not happy with our answer, you can complain to the Data Protection Board of India: [BOARD LINK].
<!-- PATIENT TEXT: END -->

> **Counsel note (§13).** SPDI r.5(9): designate a grievance officer, publish "his name and contact details on its website", redress "within one month" [S3]. Consumer Protection (E-Commerce) Rules 2020, r.4(5): the grievance officer "acknowledges the receipt of any consumer complaint within forty-eight hours and redresses the complaint within one month" [S8]. Note that r.4(4) sizes the mechanism to grievances "ordinarily received by such entity from India" [S8], which bears on foreign patients (B4); they likely apply once we sell online (Counsel Brief §5 item 7). DPDP: s.8(10), s.13, Rule 9 (contact published) and Rule 14(3) (grievance period up to 90 days) [S1, S2]. Matches Landing copy §12 and §14 and the claims register ("We acknowledge complaints within 48 hours"). [COUNSEL A3/B4: one officer for all roles? Must the officer be resident in India? Board link and timing as in §9.]

---

## §14. Changes to this notice

<!-- PATIENT TEXT: START -->
## 14. Changes to this notice

If we change this notice, we will update the date at the top. If the change is important, we will tell you before it takes effect. If a change needs your consent, we will ask you again. You can ask us for older versions.
<!-- PATIENT TEXT: END -->

> **Counsel note (§14).** Consent text versions are hashed and must match the current version at acceptance (PRD-2 Module A validation; `consent_records.text_version_hash`). For consents given before Phase III, our understanding is that DPDP s.5(2) requires a fresh notice "as soon as it is reasonably practicable" [S1]. [COUNSEL B2: plan a re-notice to all pilot and beta users before May 2027.]

---

## §15. Contact us

<!-- PATIENT TEXT: START -->
## 15. Contact us

[LEGAL NAME] · [REGISTERED ADDRESS] · [PRIVACY EMAIL] · [PHONE] · [WEBSITE LINK]
<!-- PATIENT TEXT: END -->

---

## §A. Element-by-element check (for counsel)

| Element | SPDI Rules 2011 [S3] | DPDP Act 2023 [S1] / Rules 2025 [S2] | Where in this notice |
|---|---|---|---|
| Privacy policy published, clear and accessible | r.4(1)(i) | Rule 3(a)–(b): understandable independently; clear and plain | Whole notice; short version |
| Types of data collected | r.4(1)(ii) | Rule 3(b)(i): itemised description | §2 |
| Purpose of collection and use | r.4(1)(iii), r.5(3)(b) | s.5(1)(i); Rule 3(b)(ii) | §3 |
| Disclosures and recipients | r.4(1)(iv), r.5(3)(c), r.6 | s.11(1)(b) (on request) | §4 |
| Name and address of collecting and retaining agency | r.5(3)(d) | s.8(9); Rule 9 (contact) | §1, §15 |
| Security practices | r.4(1)(v), r.8 | s.8(5); Rule 6 | §8 |
| Consent in writing before collecting sensitive data | r.5(1) (electronic: secondary [S4]) | s.6(1): free, specific, informed, unconditional, unambiguous, clear affirmative action | Consents C1–C10 (pilot form; product) |
| Option not to provide; withdrawal | r.5(7) | s.6(4)–(6); Rule 3(c)(i) | §9 |
| Review and correction | r.5(6) | s.12 | §9 |
| Access to summary and recipients | Not found | s.11 | §9 |
| Erasure | r.5(4) (retention limit) | s.8(7), s.12(3) | §7, §9 |
| Nomination | Not found | s.14 | §9 |
| Grievance officer, time limit | r.5(9): one month | s.8(10), s.13; Rule 14(3): up to 90 days | §13 |
| Complaint to the Board | n/a | s.5(1)(iii); Rule 3(c)(iii) | §9, §13 [COUNSEL timing] |
| Cross-border transfer | r.7 | s.16; Rule 15 | §6 |
| Retention | r.5(4) | s.8(7)–(8); Rule 8 | §7 |
| Children | Not found | s.9; Rule 10 | §10 |
| Persons with disability, lawful guardians | Not found | s.2(j)(ii), s.9(1); Rule 11 | §10 |
| Breach | r.8(1) (show controls); CERT-In 6 hours [S5] | s.8(6); Rule 7 | §12 |
| Language | Not found | s.5(3): English or Eighth Schedule language | §9 |
| Link and means to withdraw, exercise rights, complain | n/a | Rule 3(c) | §9, §13, §15 |

"Not found" means we did not find it in the text we read; it does not mean no other law requires it. [COUNSEL]

---

## Sources (all checked 23 Dec 2026)

| ID | Source | URL | Type |
|---|---|---|---|
| S1 | Digital Personal Data Protection Act 2023 (No. 22 of 2023), Gazette of India Extraordinary, Part II s.1, 11 Aug 2023. Read: s.2, 3–17, 44(2) | https://www.trai.gov.in/sites/default/files/2024-09/DPDT_11082024.pdf (Gazette copy hosted by TRAI). India Code link https://www.indiacode.nic.in/bitstream/123456789/22037/2/a2023-22.pdf redirected and could not be opened | Primary |
| S2 | DPDP Rules 2025, G.S.R. 846(E), 13 Nov 2025 (MeitY). Read: r.1, 3, 6–11, 14, 15; Third and Seventh Schedules | https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf | Primary |
| S3 | SPDI Rules 2011, G.S.R. 313(E), 11 Apr 2011. Read: r.2–8 | https://prsindia.org/files/bills_acts/bills_parliament/2011/IT_Rules_2011.pdf (Gazette scan hosted by PRS Legislative Research) | Primary text, non-government host |
| S4 | MeitY press note, 24 Aug 2011 (electronic consent), as summarised by Nishith Desai Associates, 26 Aug 2011. MeitY copy could not be opened (certificate error) | https://www.nishithdesai.com/research-and-articles/hotline/technology-law-analysis/clarification-to-the-indian-data-protection-laws-5023 | **Secondary** (law firm) |
| S5 | CERT-In Directions No. 20(3)/2022-CERT-In under IT Act s.70B(6), 28 Apr 2022, effective 60 days after issue. Read: directions (ii)–(iv), Annexure I | https://www.cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf | Primary |
| S6 | Commencement of DPDP Act provisions, G.S.R. 843(E), 13 Nov 2025 (s.3–17 and s.44(2) in the 18-month tranche). Acuity Law via Legal 500, 27 Nov 2025 ("12 May, 2027"); Nishith Desai Associates, 19 Nov 2025. Primary notification not opened. PIB says the Rules were notified on 14 Nov 2025 (https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf), while the Rules carry the date 13 Nov 2025, so the exact Phase III date is [VERIFY] | https://www.legal500.com/intelligence/india/privacy/notification-of-digital-personal-data-protection-law-in-india-certain-key-timelines · https://nishithdesai.com/research-and-articles/hotline/technology-law-analysis/a-new-dawn-indias-new-data-protection-regime-finally-takes-flight-15473 | **Secondary** (law firms); PIB primary for the date only |
| S7 | Status of the proposal to cut the 18-month window to 12 months: "No instrument changing the commencement periods has been located" (dpdprules.org, independent reference site, publisher not identified; updated 24 Nov 2026) | https://dpdprules.org/blog/dpdp-18-months-to-12-months-proposal | **Secondary** (unknown publisher) |
| S8 | Consumer Protection (E-Commerce) Rules 2020, G.S.R. 462(E), 23 Jul 2020, Gazette of India Extraordinary Part II s.3(i). Read: r.4(2), (4), (5). Later amendments not checked [VERIFY]. Corroborated by Lok Sabha Unstarred Question 1317, answered 9 Feb 2021 (https://fcainfoweb.nic.in/PMS/writereaddata/2021_LS_B_1317.pdf) | https://prsindia.org/files/bills_acts/bills_parliament/2021/Consumer%20Protection%20(E-Commerce)%20Rules,%202020.pdf (Gazette copy hosted by PRS Legislative Research) | Primary text, non-government host |
| S9 | CERT-In, "FAQs on Cyber Security Directions of 28.04.2022", May 2022. Read: Q35, Q36 | https://www.cert-in.org.in/PDF/FAQs_on_CyberSecurityDirections_May2022.pdf | Primary (regulator guidance; not binding per commentators) |

Internal sources: PRD-2 Module A (C1–C10, FA-5, FA-8, AC-A2, AC-A4), §9.0 (G-3, G-5, G-8, G-9), §11.0, §11.2, §11.12; PRD-3 §15.4, §16.1, §16.3, §19.1, §19.2; PRD-4 §29; Data Model v1 §5, §7; Landing copy §12, §14, §15, §16; Counsel Brief §3, §5, A1, A3, A5, B2, B4, B5, B6, B9, B10; ops/DECISIONS.md D1, D3, D4, ADR-006.
