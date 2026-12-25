# Batch-1 Verification Sheet (PRD-3 §17.3 items 1a, 2, 3)

T-008 · mj-partnerships-lead · **every fact checked 23 Dec 2026** · For the founder. **Nothing here is VERIFIED.** All 8 targets stay `CANDIDATE` until you complete the checklist (PRD-3 §17.3). Accreditation status lives **only** in this sheet, never in an email.

## How to read this sheet

| Source label | Meaning |
|---|---|
| **[Hospital site]** | The hospital's own claim. Useful, but not proof |
| **[JCI directory – search capture]** | The JCI directory (jointcommission.org "Find Accredited International Organizations") **returned HTTP 403 to automated fetches on 23 Dec 2026**. The values come from search-engine captures of that directory page. They're not opened at source, so they're **[VERIFY]**. The directory's "effective date" looks like the **first award date** for some entries (Fortis Mulund 2005, Apollo Kolkata 2009), so it doesn't show the current 3-year cycle or an expiry |
| **[NABH directory – search capture]** | The NABH directory (portal.nabh.co → nabh.co/find-a-healthcare-organisation) **returned HTTP 403**. The values come from search-engine captures. **[VERIFY]** |
| **[NABH certificate PDF]** | The certificate PDF on portal.nabh.co. It downloads, but the text couldn't be machine-read here. The dates come from search captures of the same PDF and from Phase-0/07. **[VERIFY]** by opening the PDF |
| **[Government]** | Government of India site |
| **[News]** | A newspaper report. Context only |

JCI directory URL (open in a browser, filter Country = India): https://www.jointcommission.org/en-us/about-us/recognizing-excellence/find-accredited-international-organizations?rfkid_7%3Acontent_filters=country%3Aeq%3AIndia&rfkid_7%3Acontent_page=1&rfkid_7%3Acontent_limit=100
NABH directory URL: https://portal.nabh.co/frmViewAccreditedHosp.aspx (redirects to https://nabh.co/find-a-healthcare-organisation/). NABH gives `verification@nabh.co` for certificate checks.

### Item 1a background: the MHA Medical & Ayush Visa Portal

- [F] "The Concerned Hospital is required to register in the Medical and Ayush Visa Portal for generating a medical invitation letter for Patients/Attendants", and must share the letter as a PDF with the applicant and the consulate. Source: Consulate General of India, Dubai, https://www.cgidubai.gov.in/page/medical-tourism-in-india [Government] (page updated 5 May 2026), checked 23 Dec 2026.
- Portal: https://indianfrro.gov.in/frro/medicalvaluetravel [Government]. On 23 Dec 2026 an automated fetch showed only a heading, and **no public list of registered hospitals was found**. So for all 8 targets, registration **can only be confirmed in writing by the hospital** (PRD-3 §17.3 1a). Nothing below proves registration.

## Summary

| # | Target | 1a MHA portal (public) | 2 Accreditation (public, all [VERIFY]) | 3 Joint replacement (public) | Main flag |
|---|---|---|---|---|---|
| 01 | Apollo Kolkata + Navi Mumbai | Not stated | JCI listed for both; current cycle unknown | Yes, both sites | Apollo's "only JCI hospital in Eastern India" claim conflicts with the JCI directory (conflict C1) |
| 02 | Fortis Anandapur + Mulund | Visa invitation help stated [VERIFY] | Mulund: JCI + NABH to 2028. **Anandapur: NABH certificate ended 4 Apr 2026** | Yes, both sites [VERIFY] | **Possibly lapsed NABH at Anandapur** (C2). Site blocks automated reading |
| 03 | Narayana RN Tagore | Not found (international site down) | JCI entry 12 Aug 2023; NABH to 31 Aug 2028 | Yes | JCI cycle possibly due or lapsed (C4) |
| 04 | Manipal Kolkata | Visa recommendations reported in news | NABH company-level record to 11 Mar 2027; no JCI found | Robotic ortho listed; unit not named | Which unit? (C6) |
| 05 | Desun (Kasba) | Visa applications and extensions offered | JCI (Kolkata entry) 30 Aug 2025; NABH to 26 Jun 2027 | Yes | Kolkata vs Siliguri entries; Apollo conflict (C1) |
| 06 | Kokilaben (Andheri W) | "Ayush portal letter" offered | JCI entry 13 Dec 2015; **NABH not found in directory** | Yes | NABH unconfirmed (C5) |
| 07 | Reliance Foundation | Visa assistance offered | JCI entry 17 Oct 2020; NABH to 10 Mar 2029 | Yes | JCI cycle possibly due or lapsed (C4) |
| 08 | Lilavati | Invitation letter after appointment | JCI entry 13 Dec 2025; **NABH ends 31 Jan 2027** | Yes | NABH renewal due within weeks (C3) |

---

## 01 · Apollo: Apollo Multispeciality Hospitals, Kolkata (`hosp_ccu_001`) and Apollo Hospitals, Navi Mumbai (`hosp_bom_002`)

| Item | What public sources say | Source (type) | Checked | Flag |
|---|---|---|---|---|
| 1a | Apollo's International Patient Services page covers appointments, local transport and hotels. **No mention of visas or invitation letters** | https://www.apollohospitals.com/international-patient-services [Hospital site] | 23 Dec 2026 | Get in writing |
| 2 JCI | Apollo's accreditations page lists "Apollo Hospitals, Kolkata" and "Apollo Hospitals, Navi Mumbai" in its JCI table, with **no dates**. Neither appears in its NABH table | https://apollohospitals.com/clinical-quality-and-outcomes/accreditations [Hospital site] | 23 Dec 2026 | Phase-0/07 said this table showed a 2021 survey. It no longer shows dates |
| 2 JCI | Directory: "Apollo Multispeciality Hospitals Limited", Kolkata, Hospital Program, effective 24 Jan 2009. "Apollo Hospitals Enterprise Limited, Navi Mumbai" (CBD Belapur, IHCO ID 60006127), effective 3 Jun 2017 | JCI directory URL above [JCI directory – search capture] | 23 Dec 2026 | **[VERIFY]**; dates are probably first awards, current cycle unknown |
| 2 | The Apollo Kolkata JCI event page and Apollo's Apr 2024 JCI release, both cited in Phase-0/06 and /07, **now return 404**: https://www.apollohospitals.com/events/apollo-kolkata-gets-jci-accreditation/ · https://apollohospitals.com/apollo-hospitals-group-becomes-the-largest-hospital-network-to-have-the-most-jci-accreditations · https://www.apollohospitals.com/kolkata/about-us | [Hospital site] | 23 Dec 2026 | Sources gone; replace in the target lists |
| 2 NABH | No NABH record found for either site, in Apollo's own table or in directory search captures | — | 23 Dec 2026 | Ask |
| 3 Kolkata | "state-of-the-art care for a wide range of musculoskeletal conditions, from sports injuries and joint replacements"; FAQ: "joint replacement and spine surgeries"; procedure pages "Knee Replacement", "Hip Replacement" | https://apollohospitals.com/kolkata [Hospital site] | 23 Dec 2026 | — |
| 3 Navi Mumbai | Total knee replacement procedure page for Apollo Hospitals, Navi Mumbai (Plot 13, Parsik Hill Rd, Sector 23, CBD Belapur); orthopaedic surgeons tagged "Orthopedics Robotic Surgery" | https://www.apollohospitals.com/mumbai/procedures/total-knee-replacement [Hospital site] | 23 Dec 2026 | Hip replacement at Navi Mumbai seen only in search captures |
| 3 Group | IPS page lists "Robotic Knee Replacement" and "Robotic Hip Replacement" among top procedures | https://www.apollohospitals.com/international-patient-services [Hospital site] | 23 Dec 2026 | — |

**Get in writing (Apollo):** MHA portal registration for **each** site (Kolkata and Navi Mumbai) and how fast each can issue an invitation letter · current JCI certificate for each site, with validity dates (then check the directory yourself and screenshot it) · NABH status, if any · confirmation from each site's international desk that it does TKR (one knee and both knees) and THR for international patients · named contact per site.

## 02 · Fortis: Fortis Hospital, Anandapur, Kolkata (`hosp_ccu_002`) and Fortis Hospital, Mulund (`hosp_bom_001`)

**The Fortis site (fortishealthcare.com) returned HTTP 403 to every automated fetch on 23 Dec 2026.** All Fortis-site rows are from search-engine captures, and you need to open them in a browser.

| Item | What public sources say | Source (type) | Checked | Flag |
|---|---|---|---|---|
| 1a | Fortis's Kenya information-centre pages (Nairobi and Mombasa) mention visa help. Search captures differ on which page mentions visa invitation letters (QA's capture puts it on Mombasa), so **both are [VERIFY]**. The Fortis visa-letter process asks for passport details by email | https://www.fortishealthcare.com/international-patients/info-center/nairobi-kenya · https://www.fortishealthcare.com/international-patients [Hospital site – search capture] | 23 Dec 2026 | **[VERIFY]**; portal registration not stated |
| 2 Anandapur NABH | Certificate **H-2013-0173**, Fortis Hospitals Ltd, 730 Anandapur, E.M. Bypass: first accredited 5 Apr 2013, **valid 15 Sep 2022 – 4 Apr 2026** | https://portal.nabh.co/Documents/AccreditedList/Hospitals/H-2013-0173_5th%20Edition.pdf [NABH certificate PDF] | 23 Dec 2026 | **Possibly lapsed**: past expiry, no renewal found (C2) |
| 2 Anandapur | Fortis pages still call it "NABH & NABL Accredited" | https://www.fortishealthcare.com/location/fortis-hospital-anandapur-kolkata [Hospital site – search capture] | 23 Dec 2026 | Conflicts with the certificate dates |
| 2 Anandapur JCI | No JCI entry found | JCI directory [search capture] | 23 Dec 2026 | — |
| 2 Mulund JCI | Directory: "Fortis Hospital Limited, Mulund", Hospital Program, effective 26 Aug 2005. Fortis says Mulund has been JCI accredited "7 times in a row" | JCI directory [search capture] · https://www.fortishealthcare.com/location/fortis-hospital-mulund-mumbai [Hospital site – search capture] | 23 Dec 2026 | **[VERIFY]**; 2005 is probably the first award |
| 2 Mulund NABH | "Fortis Healthcare Limited, Mulund", Acc. No. **H-2014-0236**, valid 7 Jul 2024 – 6 Jul 2028 | NABH directory [search capture] | 23 Dec 2026 | **[VERIFY]** |
| 3 Anandapur | Orthopaedics and joint replacement page for Anandapur. Fortis's robotic and computer-navigated joint reconstruction page lists Anandapur among its locations | https://www.fortishealthcare.com/specialities/hospital/location/orthopaedics-and-joint-replacement-85/fortis-hospital-anandapur-kolkata/kolkata · https://www.fortishealthcare.com/specialities/robotic-and-computer-navigated-joint-reconstruction-86 [Hospital site – search capture] | 23 Dec 2026 | **[VERIFY]** |
| 3 Mulund | Orthopaedics page; robotic (Mako) partial and total knee replacement | https://www.fortishealthcare.com/india/clinical-speciality/orthopaedics-587/fortis-hospital-mulund · https://www.fortishealthcare.com/blogs/robotic-knee-replacement-surgery-mumbai [Hospital site – search capture] | 23 Dec 2026 | **[VERIFY]** |

**Get in writing (Fortis):** **Anandapur's current NABH certificate** (renewal after 4 Apr 2026), or confirmation that it lapsed · Mulund's current JCI certificate · MHA portal registration for each site, and letter turnaround · whether Fortis routes eastern-India international patients to Anandapur, and Mumbai patients to Mulund or to Hiranandani, Vashi · TKR/THR confirmation per site · named contact per site.

## 03 · Narayana RN Tagore Hospital (RTIICS), Mukundapur (`hosp_ccu_003`)

| Item | What public sources say | Source (type) | Checked | Flag |
|---|---|---|---|---|
| 1a | The international patient site is a **maintenance page** with only a Bangladesh missed-call number. No visa information is visible. A search capture of another page on the same site mentions visa invitation letters, but it wasn't opened | https://internationalpatientcare.narayanahealth.org/contact-us/kolkata [Hospital site] | 23 Dec 2026 | Get in writing |
| 2 | "681-bedded JCI and NABH-accredited multisuperspeciality quaternary care hospital" (no dates) | https://www.narayanahealth.org/patients/locations/Kolkata/RTIICS [Hospital site] | 23 Dec 2026 | Own claim |
| 2 JCI | Directory: "Rabindranath Tagore International Institute of Cardiac Sciences (a unit of Narayana Hrudayalaya Ltd.)", Hospital Program, effective 12 Aug 2023 | JCI directory [search capture] | 23 Dec 2026 | **[VERIFY]. Possibly due or lapsed:** if 12 Aug 2023 is the last survey, the 3-year cycle ended Aug 2026 (C4) |
| 2 NABH | Acc. No. **H-2011-0104**, valid 1 Sep 2024 – 31 Aug 2028, "Renewed on 5th Edition"; first accredited 1 Sep 2011 (Phase-0/07) | NABH directory [search capture] · https://portal.nabh.co/Documents/AccreditedList/Hospitals/H-2011-0104_5th%20Edition.pdf [NABH certificate PDF] | 23 Dec 2026 | **[VERIFY]** |
| 3 | "navigation-assisted joint replacement"; "Joint replacement surgery (knee and hip)"; FAQ mentions "robotic-assisted joint replacement". The RTIICS page lists a "Cuvis Joint Active Robot" | https://narayanahealth.org/kolkata/orthopaedics · RTIICS page above [Hospital site] | 23 Dec 2026 | — |
| Context | Named among Kolkata hospitals treating Bangladeshi patients. Reports a sharp fall in Bangladeshi visits after 2024 and a partial recovery | https://www.tbsnews.net/world/south-asia/kolkata-hospitals-report-uptick-bangladeshi-medical-tourists-1309636 [News, 14 Dec 2025] | 23 Dec 2026 | Context only |

**Get in writing (Narayana):** current JCI certificate and its validity · MHA portal registration and invitation-letter turnaround for patients from Bangladesh · TKR/THR confirmation from the international desk · the international desk's current email (the site was down).

## 04 · Manipal Hospitals, Kolkata (ex-AMRI + Medica) (`hosp_ccu_004`)

| Item | What public sources say | Source (type) | Checked | Flag |
|---|---|---|---|---|
| 1a | Manipal "issues about 300 medical visa recommendations a day for its eastern India facilities" (reported). The Global Bangladesh page doesn't mention visas | https://www.tbsnews.net/world/south-asia/kolkata-hospitals-report-uptick-bangladeshi-medical-tourists-1309636 [News, 14 Dec 2025] · https://www.manipalhospitalsglobal.com/bangladesh/ [Hospital site] | 23 Dec 2026 | News only; get in writing |
| 2 | Kolkata page: "most of the hospitals in its network are NABH, NABL… accredited"; no unit named; no JCI | https://www.manipalhospitals.com/kolkata/about-us/ [Hospital site] | 23 Dec 2026 | Not unit-level |
| 2 NABH | "Manipal Hospitals (East) India Private Limited (Earlier Certificate issued in the Name of AMRI Hospitals Ltd.)", Kolkata, valid 12 Mar 2023 – 11 Mar 2027. The unit isn't named | NABH directory [search capture] | 23 Dec 2026 | **[VERIFY]**; which unit(s)? Renewal due Mar 2027 (C6) |
| 2 JCI | No JCI entry found for any Manipal Kolkata unit, or for Medica | JCI directory [search capture] | 23 Dec 2026 | — |
| 3 | "Robotic orthopaedic surgery can help align artificial joint components more precisely", for partial knee and total hip replacement. Lists Salt Lake, Dhakuria, Mukundapur, Broadway and EM Bypass, but not which unit does it. Search captures show knee replacement at Broadway | https://www.manipalhospitals.com/kolkata/specialities/orthopaedic-robotic-surgery/ [Hospital site] | 23 Dec 2026 | Unit unknown |

**Get in writing (Manipal):** which Kolkata unit takes international TKR/THR patients · that unit's own NABH (and any JCI) certificate · MHA portal registration for that unit · named contact for that unit, plus the central overseas team.

## 05 · Desun Hospital, Kasba, Kolkata (`hosp_ccu_005`)

| Item | What public sources say | Source (type) | Checked | Flag |
|---|---|---|---|---|
| 1a | International desk offers "Visa Applications and Extensions for Patient and Family / Attendants". For Bangladesh it lists "Indian Medical Visa (apply at IVAC)" | https://desunhospital.com/international-patient-care [Hospital site] | 23 Dec 2026 | Portal not stated; get in writing |
| 2 JCI (own claim) | Press release "Desun Hospital Kolkata Joins the Global League of JCI-Accredited Hospitals", dated **8 Oct 2025** (updated 18 Nov 2025). **No campus or validity dates named** | https://desunhospital.com/press-release/desun-hospital-kolkata-joins-the-global-league-of-jci-accredited-hospitals · https://desunhospital.com/desun-hospital-kolkata-achieves-jci-accreditation (undated) [Hospital site] | 23 Dec 2026 | Own claim |
| 2 JCI | Directory: "Desun Hospital and Heart Institute (a unit of PN Memorial Neurocentre and Research Institute)", IHCO ID 60011329, effective **30 Aug 2025** (the Kolkata entry). A separate "Desun Hospital" entry (IHCO ID 60012199), effective **2 Oct 2026**, is the **Siliguri** unit | JCI directory [search capture] | 23 Dec 2026 | **[VERIFY]** which entry covers Kasba (C1) |
| 2 NABH | "Desun Hospital & Heart Institute", Kolkata, Acc. No. **H-2011-0090**, valid 27 Jun 2023 – 26 Jun 2027 (renewed, 5th edition). The Siliguri unit's NABH runs 14 Nov 2024 – 13 Nov 2028 | NABH directory [search capture] | 23 Dec 2026 | **[VERIFY]** |
| 3 | "We have a high success rate in hip and knee replacement surgeries" (own claim); "minimally invasive joint replacement, arthroplasty, revision hip and knee replacements"; total knee and total hip replacement pages | https://desunhospital.com/department/orthopaedic/ [Hospital site] | 23 Dec 2026 | The orthopaedics URL in Phase-0/07 now returns 404 |

**Get in writing (Desun):** a JCI certificate naming the **Kasba (EM Bypass) site**, with validity · MHA portal registration and letter turnaround · TKR/THR confirmation from the international desk · the international desk's own email (the published one is the general inbox).

## 06 · Kokilaben Dhirubhai Ambani Hospital, Andheri West (`hosp_bom_003`)

| Item | What public sources say | Source (type) | Checked | Flag |
|---|---|---|---|---|
| 1a | Kenya page: "The hospital can provide an invitation letter & Ayush portal letter for medical visa". FAQ: emails "a scanned copy of the invitation letter requesting priority medical visa" | https://www.kokilabenhospital.com/landingpage/best_hospital_in_india_kenya/ · https://www.kokilabenhospital.com/patients/internationalpatients/faqs.html [Hospital site] | 23 Dec 2026 | Closest public sign of portal use. Still get it in writing |
| 2 (own claim) | "in the league of the world's leading JCI accredited healthcare providers"; "Kokilaben Dhirubhai Ambani Hospital, Mumbai, has attained NABH accreditation". No dates; campus not named | https://kokilabenhospital.com/about/accreditations.html [Hospital site] | 23 Dec 2026 | Own claim |
| 2 JCI | Directory: "Kokilaben Dhirubhai Ambani Hospital & Medical Research Institute", IHCO ID 60003701, effective 13 Dec 2015 | JCI directory [search capture] | 23 Dec 2026 | **[VERIFY]**; current cycle unknown |
| 2 NABH | **Not found** in directory search captures. Phase-0/06 cited NABH from Dec 2014, also from a directory | NABH directory [search capture] | 23 Dec 2026 | **Unconfirmed** (C5) |
| 3 | "Total Knee Replacement"; "Computer-Aided Navigation Systems for Joint Replacement"; "VELYS Robotic System"; revision hip and knee replacement listed in specialist expertise. The page doesn't name the campus | https://www.kokilabenhospital.com/departments/centresofexcellence/centrefor_bonejoint.html [Hospital site] | 23 Dec 2026 | Confirm it applies to Andheri West |

**Get in writing (Kokilaben):** current NABH certificate (and JCI validity) for Andheri West · written confirmation of MHA portal registration (their "Ayush portal letter" suggests it) · TKR/THR confirmation · which international email is current (pages show two domains).

## 07 · Sir H. N. Reliance Foundation Hospital, Girgaum (`hosp_bom_004`)

| Item | What public sources say | Source (type) | Checked | Flag |
|---|---|---|---|---|
| 1a | "Visa assistance for medical care"; a "Visa and Embassy Services" link (`frmMedicalVisaInvitation.aspx`) | https://rfhospital.org/international-patients · https://www.rfhospital.org/international-patients/medical-tourist [Hospital site] | 23 Dec 2026 | Portal not stated; get in writing |
| 2 (own claim) | "Accredited by Joint Commission International (JCI)"; "Accredited by NABH" | Same pages [Hospital site] | 23 Dec 2026 | Own claim |
| 2 JCI | Directory: "Sir H N Reliance Foundation Hospital and Research Centre", IHCO ID 60008393, effective 17 Oct 2020 | JCI directory [search capture] | 23 Dec 2026 | **[VERIFY]. Possibly due or lapsed** if that's the last survey (cycles Oct 2023, Oct 2026) (C4) |
| 2 NABH | Acc. No. **H-2018-0539**, valid 11 Mar 2025 – 10 Mar 2029 (5th edition renewal) | NABH directory [search capture] | 23 Dec 2026 | **[VERIFY]** |
| 3 | Hip and knee "focusing on joint replacement", "joint revision surgery", "robotic hip and knee replacement", "computer-assisted navigation surgery" | https://www.rfhospital.org/care-centres/orthopaedics-joint-replacement/orthopaedics [Hospital site] | 23 Dec 2026 | — |

**Get in writing (Reliance):** current JCI certificate and validity · MHA portal registration and letter turnaround · TKR/THR confirmation.

## 08 · Lilavati Hospital and Research Centre, Bandra West (`hosp_bom_005`)

| Item | What public sources say | Source (type) | Checked | Flag |
|---|---|---|---|---|
| 1a | "Official Letter of Invitation for Medical Visa issued after appointment confirmation for embassy submission" | https://www.lilavatihospital.com/patients-care/international-patients [Hospital site] | 23 Dec 2026 | Portal not stated; get in writing |
| 2 (own claim) | "awarded the prestigious Joint Commission International (JCI) Accreditation – 8th Edition" (no date). The NABH dates on this page (30 Oct 2024 – 29 Oct 2027) are for the **Ethics Committee**, not the hospital | https://www.lilavatihospital.com/about-us/awards-and-accreditations [Hospital site] | 23 Dec 2026 | Don't confuse the ethics-committee dates with hospital NABH |
| 2 JCI | Directory: "Lilavati Hospital and Research Centre", Hospital Program, effective **13 Dec 2025** | JCI directory [search capture] | 23 Dec 2026 | **[VERIFY]**: QA's own search (T-014) couldn't confirm this date and found a Mar 2026 report instead. Not used for the batch choice |
| 2 NABH | Acc. No. **H-2011-0066**, valid 1 Feb 2023 – **31 Jan 2027** | NABH directory [search capture] | 23 Dec 2026 | **Renewal due 24 days (about 3.5 weeks) after the Thu 7 Jan send** (C3) |
| 3 | "A large number of knee and hip replacements thus are routinely carried out including primary, revision and complex"; "2 dedicated operation theatres exclusively for joint replacement"; computer-assisted and minimally invasive joint replacement | https://www.lilavatihospital.com/specialities/orthopaedics [Hospital site] | 23 Dec 2026 | — |

**Get in writing (Lilavati):** NABH renewal after 31 Jan 2027 · JCI certificate · MHA portal registration and letter turnaround · TKR/THR confirmation · a direct email for the International Patient Department.

---

## Conflicts and possibly lapsed records

| # | Conflict | Evidence | What to do |
|---|---|---|---|
| **C1** | **Desun vs Apollo Kolkata JCI claims.** Search-engine captures of Apollo Kolkata pages carry the line that Apollo is "the only hospital in Eastern India to be accredited with Joint Commission International". Desun announced JCI on 8 Oct 2025 | Apollo: https://www.apollohospitals.com/kolkata/about-us (now 404) and https://www.apollohospitals.com/region/kolkata/?p=1127 [Hospital site – search capture]. The live pages we could read on 23 Dec 2026 no longer show the line. Desun: press release above. JCI directory captures list **Apollo Kolkata (2009), Desun Hospital and Heart Institute, Kolkata (30 Aug 2025) and RTIICS, Kolkata (12 Aug 2023)** | If the directory is right, Apollo's "only" line is out of date. Open the JCI directory in a browser, screenshot all three Kolkata entries, and ask Desun for a certificate naming the Kasba site. Never repeat either claim to anyone |
| **C2** | **Fortis Anandapur NABH renewal.** Certificate H-2013-0173 was valid to 4 Apr 2026. Fortis pages still say "NABH accredited" | NABH certificate PDF and Fortis pages above | Treat as **possibly lapsed** until Fortis sends the renewed certificate and the NABH directory shows it |
| C3 | **Lilavati NABH** ends 31 Jan 2027 | NABH directory capture | Ask about renewal at the first meeting. Re-check after 31 Jan |
| C4 | **JCI cycle unknown** for Narayana RTIICS (entry dated 12 Aug 2023) and Reliance Foundation (17 Oct 2020). JCI accredits on a 3-year cycle | JCI directory captures | **Possibly lapsed or due.** Ask both for their current certificate and validity |
| C5 | **Kokilaben NABH**: claimed on its site, but not found in directory captures | Kokilaben accreditations page; NABH captures | Ask for the certificate. Check the directory in a browser |
| C6 | **Manipal Kolkata**: the NABH record is for the company (ex-AMRI), not a named unit, and runs to 11 Mar 2027. No unit-level JCI found | NABH capture; Manipal Kolkata page | Identify the unit, then check that unit's own record |
| C7 | **Sources in Phase-0/06 and /07 that have changed:** Apollo's table no longer shows survey years; the Apollo Kolkata JCI event page, Apollo's Apr 2024 release, the Apollo Kolkata about page and Desun's orthopaedics page now return 404 | Rows above | Proposed target-list updates are in the T-008 report |

## What the founder must get in writing from every hospital (before any row becomes VERIFIED)

1. **MHA Medical & Ayush Visa Portal registration**, confirmed by email or letter, with the date and how quickly they can issue an invitation letter (§17.3 1a; Outreach Pack §8.2 point 10). Record it in `hospitals.csv` `mha_portal_registered_at`.
2. **Current accreditation certificate(s)** with validity dates. Then check the JCI or NABH directory yourself and save a screenshot, the URL and the date (§17.3 item 2).
3. **Joint-replacement programme** confirmed by the international desk: which procedures (TKR one knee, TKR both knees, THR) for international patients (§17.3 item 3).
4. **Written package range** with inclusions and exclusions, for `hospital_packages.csv` (§17.3 item 5), and a **written procedure protocol** with the supplier's name and role, for `procedure_protocols.csv` (§17.3 item 9).
5. Named desk contact and named escalation contact (one-page brief asks 1 and 4).

`Phase-0/08-Planner-Data-Capture-Checklist.md` maps each of these to its template column.
