# Contractor Agreement Brief — MedJourney

**Confidential.** 23 Dec 2026. A companion to the [Counsel Brief](03-Counsel-Brief.md). For Indian counsel covering commercial, IP and employment law, working with a CA on tax.

How to use it: send it to the firm handling the counsel brief, or ask for a separate fixed fee. **We need these documents before the first contractor starts (target mid-January 2027).**

---

## Cover email

**Subject:** Contractor, advisor and IP documents for an early-stage start-up (fixed-fee request)

> Dear [Name],
>
> Further to our counsel brief, MedJourney is about to engage its first product team as independent contractors: a product designer, two full-stack engineers, an AI engineer and, later, a QA engineer. We're also engaging a hospital-partnerships advisor on a retainer. We'd like to start them in mid-January 2027.
>
> We need a small set of documents that make sure all work belongs to the company, protect confidential and health data, and keep our partnerships clean. These are listed in §2 of the attached brief, together with the questions we'd like advice on.
>
> Could you confirm a fixed fee and turnaround? We'd ideally have drafts by [DATE, about 10 January 2027].
>
> Kind regards,
> [Name]
> Founder, MedJourney · [Phone] · [email]

---

## 1. Context

| | |
|---|---|
| Company | MedJourney (working name; trademark check pending). Full-service medical travel company (details in the Counsel Brief §2) |
| Entity | **Not yet incorporated.** A private limited company is planned (Counsel Brief A3). Some engagements may need to start before incorporation |
| Who we're engaging | **Product team** (independent contractors, remote, India-based):<br>• product designer;<br>• full-stack engineers (2);<br>• AI engineer;<br>• QA engineer (part-time, from March).<br>Terms: 3–6 months, contract-to-hire.<br>**Partnerships advisor:** independent consultant, part-time retainer, 5–6 months, with milestone payments |
| What they'll create | Source code, prompts and AI evaluation sets, designs, brand assets (logo, design system), website copy, data models and specifications. Advisor: introductions, partner terms, collected partner data |
| Data they may touch | **Synthetic data only** until consent, hosting and data-protection processes are in place. Later, limited access to personal and health data (international patients) through company systems, with audit logs |
| Tools | Company accounts (code hosting, design tools, cloud, an LLM API). Contractors may use AI coding assistants; we want rules for that (§3, Q8) |
| Pay | Monthly fees, invoiced monthly; India-based contractors. Advisor: retainer + capped milestone payments |
| Founder's position | The founder is currently employed elsewhere and has created early planning and specification documents personally (§3, Q10) |

## 2. Documents we need

| # | Document | Key requirements |
|---|---|---|
| D1 | **Master Consultancy Agreement** (product team), with a **Statement of Work** template | IP assignment (§4); confidentiality; data protection and security; open-source and AI-tool rules; deliverables and acceptance; fees and invoicing; termination and handover; no authority to bind the company; independent-contractor status; conversion to employment |
| D2 | **Partnerships Advisor Agreement** | Everything relevant from D1, plus the integrity clauses (§5), milestone definitions and cap, conflict disclosure, and expense rules |
| D3 | **Mutual NDA** | For candidates who see specs, hospital partners in early talks, and service partners |
| D4 | **Paid take-home test terms** (one page) | Candidate keeps ownership of test work; we get a licence only to evaluate it; confidentiality of the materials we share; fixed fee |
| D5 | **Founder IP assignment deed** | Founder assigns all MedJourney-related work created before incorporation to the company (§3, Q10) |
| D6 | **Pre-incorporation engagement mechanism** | How contractors can start before incorporation, and how their agreements and IP move to the company (novation or assignment) |
| D7 | *(Later)* Employment offer template and advisory-equity terms | For contract-to-hire conversions and advisor equity (§3, Q9) |

## 3. Questions for advice

**Q1. Making IP assignment watertight under Indian copyright law.**
Our understanding, which we'd like you to confirm or correct:
- Copyright in a contractor's work stays with the contractor unless validly assigned in writing.
- An assignment that doesn't state its duration or territory may be limited by default (we understand five years and India only).
- An assignment may lapse if the assignee doesn't exercise the rights within a set period, unless the agreement says otherwise.

Please draft D1, D2 and D5 so the assignment is:
- **perpetual, worldwide and irrevocable**;
- **covers future works** as they're created;
- **excludes lapse**;
- covers all media and formats.

Please also cover inventions, database rights and know-how, and advise on moral rights (the extent to which a waiver or non-assertion can be relied on).

**Q2. Background IP and tools.** How should we handle a contractor's pre-existing code, libraries or design assets? We'd like a licence to anything used in deliverables, with a schedule where they list such items.

**Q3. Contractor classification.** What are the misclassification risks under current Indian labour law for contract-to-hire engagements of 3–6 months? What should the agreement and our practice include to keep independent status clear (own tools, invoicing, control of method, no fixed hours)?

**Q4. Restrictive covenants.**
- What restrictions are enforceable during the engagement (no work for direct competitors, no soliciting our partners)?
- What can apply after termination, given the limits on restraint of trade?
- We want only what's enforceable: confidentiality and non-solicitation, with no unenforceable non-competes.

**Q5. Data protection and security.**
- Please set out contractor obligations as a data processor (or as our personnel), under SPDI now and DPDP from 13 May 2027.
- Access only through company systems. No copies on personal devices. MFA. No sharing outside the engagement.
- **Notify us within a few hours of any suspected incident**, so we can meet CERT-In's 6-hour reporting rule.
- Return or deletion on exit. Audit rights.

**Q6. Tax and payments** (with a CA): TDS on contractor fees under current income-tax law; GST on contractor invoices; invoice requirements. If a contractor is based outside India, what withholding, FEMA and permanent-establishment points apply?

**Q7. Pre-incorporation.** Can the founder engage contractors personally before incorporation and then assign or novate to the company? What are the risks, and is it simpler to incorporate first? What stamp duty applies to these agreements, and in which state?

**Q8. AI coding assistants and open source.** Please draft clauses that:
- require contractors to use only company-approved AI tools, and never paste confidential or personal data into unapproved ones;
- confirm that AI-assisted output is a deliverable covered by the assignment;
- give a warranty that deliverables don't knowingly include third-party code or content that breaches its licence;
- ban copyleft licences (e.g. GPL/AGPL) in deliverables without written approval, and require a list of third-party components.

**Q9. Equity for advisors and contractors.** Our understanding is that ESOPs under Indian company law are generally limited to employees and directors. What are the options for a consultant-advisor (e.g. sweat equity after conversion, phantom equity, a cash bonus instead)? What's the simplest approach for an early company?

**Q10. Founder's position (please treat as priority).**
- The founder is currently employed by another company. Please review the founder's employment agreement and employer policies covering outside business activities, IP ownership and the use of employer equipment or tools.
- Please advise what the founder must disclose or get approval for, and how to keep MedJourney's IP clearly owned by MedJourney, including the planning and specification documents created so far.
- Then draft D5 accordingly.

**Q11. Dispute resolution and governing law.** Indian law. Arbitration (seat [CITY]) or courts? What's proportionate for small contracts?

## 4. IP assignment clause: what it must achieve

- Every deliverable and work product (code, prompts, eval sets, designs, logos, copy, data models, documentation) belongs to the company **from creation**.
- The assignment is perpetual, worldwide, irrevocable and royalty-free, excludes lapse, and covers future works.
- Payment of fees is the consideration, with no further royalty.
- Contractors **must hand over all source files, design files, credentials and documentation** on request and on exit.
- A power of attorney or further-assurance clause, so we can register rights if needed.
- The contractor warrants the work is original (subject to the disclosed background IP and open-source list) and doesn't infringe third-party rights. They indemnify us for breach of that warranty, proportionate to contract size.

## 5. Advisor integrity clauses (D2)

From the [Partnerships Advisor role](04-Partnerships-Advisor-Role.md) §7:
1. **No payments, fees, gifts or benefits from any hospital or partner** for introductions or partnerships with MedJourney, during the engagement and for 12 months after.
2. **Full written disclosure** of current hospital affiliations, consultancies and facilitator businesses, kept up to date. Undisclosed conflicts are grounds for termination and clawback of milestone payments.
3. **No offering or accepting referral commissions** on MedJourney's behalf.
4. **No payments, gifts or inducements to doctors**, and no promises of patient volumes.
5. **No authority to sign** or commit MedJourney. All agreements are signed by the company.
6. **Anti-bribery and accurate representation:** describe MedJourney only as set out in our outreach guidance.
7. **Milestone definition:** a payment is due only when a hospital is (a) signed by the company, (b) has passed our verification checklist and (c) has returned a complete written estimate within 48 hours on the test inquiry. Cap total milestones at [6] hospitals.

## 6. What we've already decided (for drafting)

- Contractors are paid monthly against an SOW with deliverables and acceptance criteria.
- Notice period: 15–30 days either side; immediate termination for material breach.
- Handover on exit: code, designs, documentation and credentials to the company within 5 working days.
- Company provides tool accounts; contractor provides own equipment, which must meet the security baseline (disk encryption, MFA, up-to-date OS).
- Take-home tests are paid; candidates keep their test work.
- Contract-to-hire: conversion terms agreed at the time. IP stays with the company regardless.

## 7. Timeline

| By | Need |
|---|---|
| ~10 Jan 2027 | Drafts of D1, D3, D4; advice on Q1, Q7 and **Q10** |
| ~17 Jan 2027 | Final D1–D6; advice on Q2–Q6, Q8, Q11 |
| Before any equity offer | Q9 advice and D7 |
