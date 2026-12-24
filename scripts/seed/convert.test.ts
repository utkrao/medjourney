// Unit tests for the CSV → seed converter (WP-11, T-024). Every template text here is
// invented; hospital and partner names are made up and must never reach the output.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { convertTable, convertTemplates, isSourceReference, newContext, parseCell, serialiseSeed, specFor, TABLE_SPECS } from './convert.ts';
import { findTemplates, readTemplates } from './seed.ts';
import { repoRoot } from '../lib/repo.ts';

const HUBS = 'code,city,state,airports,languages,status,notes\nCCU,Kolkata,West Bengal,CCU,bn|en,ACTIVE,\nBOM,Mumbai,Maharashtra,BOM,en|hi,ACTIVE,\n';
const HOSPITAL_HEADER =
  'id,hub_code,display_name,legal_name,address,accreditations,mha_portal_registered_at,languages,services,intl_desk_name,intl_desk_email,intl_desk_whatsapp,verification_status,verified_at,next_review_at,source_notes';
const hospitalRow = (id: string, hub: string, name: string, status: string, verifiedAt: string, notes: string): string =>
  `${id},${hub},"${name}",,,Quillmark accreditation claim,,,,Desk Person,desk@example.invalid,,${status},${verifiedAt},,${notes}`;
const PACKAGES_HEADER = 'id,hospital_id,procedure_code,option_code,low,high,currency,inclusions,exclusions,valid_until,supplied_by_name,supplied_by_role,source_document,verified_at';
const PRICES_HEADER = 'tier,variant,fee,currency,effective_from,active,notes';

/** Converts the named templates in order with a shared context; hubs first unless given. */
function run(templates: Record<string, string>) {
  const ctx = newContext();
  const out: Record<string, ReturnType<typeof convertTable>> = {};
  for (const [name, text] of Object.entries({ 'hubs.csv': HUBS, ...templates })) out[name] = convertTable(specFor(name), text, ctx);
  return out;
}

const hospitals = (...rows: string[]): string => [HOSPITAL_HEADER, ...rows].join('\n') + '\n';
const oneHospital = hospitals(hospitalRow('hosp_ccu_001', 'CCU', 'Quillmark Hospital, Sometown', 'CANDIDATE', '', 'notes naming Quillmark'));

describe('money: major units to integer minor units, never rounded (ADR-007)', () => {
  const packages = (low: string, high: string, currency: string): string =>
    `${PACKAGES_HEADER}\npkg1,hosp_ccu_001,ORTHO_TKR_UNI,STANDARD,${low},${high},${currency},A|B,C,2027-12-31,,,,\n`;

  test('whole and decimal amounts convert exactly with the currency exponent', () => {
    const out = run({ 'hospitals.csv': oneHospital, 'hospital_packages.csv': packages('3800', '5200.5', 'USD') })['hospital_packages.csv'];
    assert.deepEqual(out?.errors, []);
    assert.equal(out?.file.rows[0]?.['low_minor'], 380000);
    assert.equal(out?.file.rows[0]?.['high_minor'], 520050);
    const ugx = run({ 'hospitals.csv': oneHospital, 'hospital_packages.csv': packages('1500', '2500', 'UGX') })['hospital_packages.csv'];
    assert.deepEqual([ugx?.file.rows[0]?.['low_minor'], ugx?.file.rows[0]?.['high_minor']], [1500, 2500]); // UGX has no minor unit
    const iqd = run({ 'hospitals.csv': oneHospital, 'hospital_packages.csv': packages('1.234', '2', 'IQD') })['hospital_packages.csv'];
    assert.deepEqual([iqd?.file.rows[0]?.['low_minor'], iqd?.file.rows[0]?.['high_minor']], [1234, 2000]); // exponent 3
  });

  test('more decimals than the currency has, separators, signs and unknown currencies are errors', () => {
    const cases: [string, string, string, RegExp][] = [
      ['12.345', '20', 'USD', /low: "12\.345" has more decimal places than USD \(2\)/],
      ['1500.5', '2000', 'UGX', /more decimal places than UGX \(0\)/],
      ['"1,500"', '2000', 'USD', /not a plain decimal amount/],
      ['-5', '20', 'USD', /not a plain decimal amount/],
      ['5', '20', 'XYZ', /currency XYZ has no minor-unit exponent/],
    ];
    for (const [low, high, cur, re] of cases) {
      const out = run({ 'hospitals.csv': oneHospital, 'hospital_packages.csv': packages(low, high, cur) })['hospital_packages.csv'];
      assert.equal(out?.file.rows.length, 0, `${low} ${cur}`);
      assert.ok(out?.errors.some((e) => re.test(e)), `${low} ${cur}: ${out?.errors.join(' | ')}`);
    }
  });

  test('low above high is an error', () => {
    const out = run({ 'hospitals.csv': oneHospital, 'hospital_packages.csv': packages('600', '500', 'USD') })['hospital_packages.csv'];
    assert.match(out?.errors.join() ?? '', /low \(60000\) is above high \(50000\)/);
  });

  test('package fees: 400 USD is 40000 minor units; the [E] note stays in source_ref', () => {
    const out = run({ 'package_prices.csv': `${PRICES_HEADER}\nESSENTIAL,A,400,USD,2027-06-07,true,[E] arm A\nFREE,-,0,USD,2027-06-07,true,\n` })['package_prices.csv'];
    assert.deepEqual(out?.errors, []);
    // B-11: the decision of record (P-01) leads the source, and its date is verified_at.
    assert.deepEqual(out?.file.rows.map((r) => [r['id'], r['fee_minor'], r['source_ref'], r['verified_at']]), [
      ['pkgfee_ESSENTIAL_A', 40000, 'ops/DECISIONS.md#P-01; Sprint-0/planner-data-templates/package_prices.csv ([E] arm A)', '2026-12-23'],
      ['pkgfee_FREE', 0, 'ops/DECISIONS.md#P-01; Sprint-0/planner-data-templates/package_prices.csv', '2026-12-23'],
    ]);
  });

  test('review B-11 (T-030): an ACTIVE hub cites decision D2 and its date; a PLANNED hub only its template', () => {
    const out = run({ 'hubs.csv': `${HUBS}DEL,Delhi,Delhi,DEL,hi|en,PLANNED,\n` })['hubs.csv'];
    assert.deepEqual(out?.errors, []);
    assert.deepEqual(out?.file.rows.map((r) => [r['code'], r['source_ref'], r['verified_at']]), [
      ['CCU', 'ops/DECISIONS.md#D2; Sprint-0/planner-data-templates/hubs.csv', '2026-12-23'],
      ['BOM', 'ops/DECISIONS.md#D2; Sprint-0/planner-data-templates/hubs.csv', '2026-12-23'],
      ['DEL', 'Sprint-0/planner-data-templates/hubs.csv', null],
    ]);
  });
});

describe('columns: required present, unknown rejected', () => {
  test('a missing required column stops the template', () => {
    const out = run({ 'package_prices.csv': 'tier,variant,fee,effective_from,active,notes\nESSENTIAL,A,400,2027-06-07,true,\n' })['package_prices.csv'];
    assert.deepEqual(out?.errors, ['package_prices.csv:1: required column "currency" is missing']);
    assert.equal(out?.file.rows.length, 0);
  });

  test('an unknown column stops the template (nothing is silently dropped)', () => {
    const out = run({ 'package_prices.csv': `${PRICES_HEADER},discount\nESSENTIAL,A,400,USD,2027-06-07,true,,10\n` })['package_prices.csv'];
    assert.deepEqual(out?.errors, ['package_prices.csv:1: unknown column "discount": not in the template spec (scripts/seed/convert.ts)']);
    assert.equal(out?.file.rows.length, 0);
  });

  test('a duplicated column, a short row and an empty required value are errors', () => {
    const dup = run({ 'package_prices.csv': `${PRICES_HEADER},fee\n` })['package_prices.csv'];
    assert.match(dup?.errors.join() ?? '', /column "fee" appears twice/);
    const short = run({ 'package_prices.csv': `${PRICES_HEADER}\nESSENTIAL,A,400\n` })['package_prices.csv'];
    assert.match(short?.errors.join() ?? '', /:2: 3 cells for 7 columns/);
    const empty = run({ 'package_prices.csv': `${PRICES_HEADER}\nESSENTIAL,A,,USD,2027-06-07,true,\n` })['package_prices.csv'];
    assert.match(empty?.errors.join() ?? '', /:2: fee: required value is empty/);
  });

  test('every spec lists its columns once and names a database table', () => {
    for (const spec of TABLE_SPECS) {
      assert.ok(Object.keys(spec.columns).length > 3, spec.template);
      assert.match(spec.table, /^[a-z_]+$/);
    }
  });
});

describe('no source, no row (templates README rule 1)', () => {
  test('a VERIFIED hospital without a source is refused', () => {
    const out = run({ 'hospitals.csv': hospitals(hospitalRow('hosp_ccu_001', 'CCU', 'Quillmark Hospital', 'VERIFIED', '2027-05-10', '')) })['hospitals.csv'];
    assert.equal(out?.file.rows.length, 0);
    assert.deepEqual(out?.errors, ['hospitals.csv:2: marked verified (verification_status VERIFIED) without a source in source_notes: no source, no row (templates README rule 1)']);
  });

  test('a VERIFIED hospital with a source but no verified_at is refused; with both it passes, as a placeholder', () => {
    const noDate = run({ 'hospitals.csv': hospitals(hospitalRow('hosp_ccu_001', 'CCU', 'Quillmark Hospital', 'VERIFIED', '', 'email 1')) })['hospitals.csv'];
    assert.match(noDate?.errors.join() ?? '', /without a verified_at date/);
    // D-2: the passing source must be a document, URL or email ("email 1" is not one any more).
    const ok = run({ 'hospitals.csv': hospitals(hospitalRow('hosp_ccu_001', 'CCU', 'Quillmark Hospital', 'VERIFIED', '2027-05-10', 'verification-letter.pdf')) })['hospitals.csv'];
    assert.deepEqual(ok?.errors, []);
    assert.deepEqual(ok?.file.rows[0], {
      id: 'hosp_ccu_S01', hub_code: 'CCU', display_name: 'Test Hospital S01 (synthetic)', accreditations: [], verification_status: 'VERIFIED',
      verified_at: '2027-05-10', next_review_at: null, source_ref: 'doc_SYN_hosp_ccu_S01', synthetic: true,
    });
  });

  test('an ACTIVE country without source_ref, and a protocol with a verified_at but no source document, are refused', () => {
    const country = run({ 'countries.csv': 'iso2,name_en,wave,wave4_no_flight_packages,default_hubs,languages,currency,visa_route_summary,source_ref,verified_at,status,notes\nBD,Bangladesh,W1,false,CCU,bn,BDT,,,2026-11-07,ACTIVE,\n' })['countries.csv'];
    assert.match(country?.errors.join() ?? '', /marked verified \(status ACTIVE\) without a source in source_ref/);
    const protocol = run({
      'hospitals.csv': oneHospital,
      'procedure_protocols.csv': 'id,hospital_id,procedure_code,preop_days_low,preop_days_high,inpatient_nights_low,inpatient_nights_high,stay_before_travel_days_low,stay_before_travel_days_high,followup_schedule,supplied_by_name,supplied_by_role,source_document,verified_at,valid_until\np1,hosp_ccu_001,ORTHO_TKR_UNI,1,2,4,5,10,14,,,,,2027-05-10,\n',
    })['procedure_protocols.csv'];
    assert.match(protocol?.errors.join() ?? '', /marked verified \(verified_at 2027-05-10\) without a source in source_document/);
  });

  test('review D-2 (T-027 W1): a VERIFIED row needs a document, URL or email as its source; "Priority A" is refused', () => {
    const verified = (notes: string) => run({ 'hospitals.csv': hospitals(hospitalRow('hosp_ccu_001', 'CCU', 'Quillmark Hospital', 'VERIFIED', '2027-05-10', notes)) })['hospitals.csv'];
    const refused = verified('Priority A');
    assert.equal(refused?.file.rows.length, 0);
    assert.deepEqual(refused?.errors, ['hospitals.csv:2: marked verified (verification_status VERIFIED), but source_notes is not a document, URL or email: no source, no row (templates README rule 1)']);
    for (const good of ['quote.pdf', 'https://example.invalid/accreditation', 'desk@example.invalid', 'doc_SYN_letter_1', 'quote.pdf; https://example.invalid/x']) {
      assert.deepEqual(verified(good)?.errors, [], good);
    }
    assert.match(verified('quote.pdf; Priority A')?.errors.join() ?? '', /not a document, URL or email/, 'every joined source must have a source form');
  });

  test('review H-7 (T-035): a decision of record (ops/DECISIONS.md#<ID>) is a source, and a source may carry one note in brackets', () => {
    for (const good of ['ops/DECISIONS.md#D2', 'ops/DECISIONS.md#P-01', 'ops/DECISIONS.md#F-12', 'quote.pdf ([E] arm A)', 'ops/DECISIONS.md#P-01; Sprint-0/planner-data-templates/package_prices.csv ([E] Essential A + 300)']) {
      assert.equal(isSourceReference(good), true, good);
    }
    for (const bad of ['ops/DECISIONS.md D2', 'ops/DECISIONS.md', 'ops/DECISIONS.md#', 'ops/DECISIONS.md#d2', 'notes/DECISIONS.md#D2', 'Priority A (see quote.pdf)', 'Priority A', '(quote.pdf)', 'quote.pdf (a) (b)']) {
      assert.equal(isSourceReference(bad), false, bad);
    }
  });

  test('review D-2: a hospital package or protocol with a verified_at needs a document as source_document; a VERIFY reference row may cite research text', () => {
    const pkg = (doc: string) =>
      run({ 'hospitals.csv': oneHospital, 'hospital_packages.csv': `${PACKAGES_HEADER}\npkg1,hosp_ccu_001,ORTHO_TKR_UNI,STD,4000,5500,USD,,,2027-12-31,,,${doc},2027-05-10\n` })['hospital_packages.csv'];
    assert.match(pkg('Priority A')?.errors.join() ?? '', /source_document is not a document, URL or email/);
    assert.deepEqual(pkg('estimate-2027.pdf')?.errors, []);
    const country = run({ 'countries.csv': 'iso2,name_en,wave,wave4_no_flight_packages,default_hubs,languages,currency,visa_route_summary,source_ref,verified_at,status,notes\nBD,Bangladesh,W1,false,CCU,bn,BDT,,PRD-1 §4.1,2026-11-07,VERIFY,\n' })['countries.csv'];
    assert.deepEqual(country?.errors, [], 'VERIFY rows keep their research pointer and show [VERIFY]');
  });

  test('partners.csv has no source column, so a VERIFIED partner is always refused', () => {
    const out = run({ 'partners.csv': 'id,type,hub_code,name,licence_ref,languages,accessibility,contact_name,contact_phone,contact_email,verification_status,verified_at,notes\np1,STAY,CCU,Quillmark Stays,,bn,,,,,VERIFIED,2027-04-01,\n' })['partners.csv'];
    assert.match(out?.errors.join() ?? '', /partners\.csv has no source column/);
  });
});

describe('synthetic identities and provenance', () => {
  test('hospitals get placeholder IDs per hub and synthetic names; real names, contacts and claims never reach the output', () => {
    const out = run({
      'hospitals.csv': hospitals(
        hospitalRow('hosp_ccu_001', 'CCU', 'Quillmark Hospital, Sometown', 'CANDIDATE', '', ''),
        hospitalRow('hosp_bom_001', 'BOM', 'Testwell Hospital', 'CANDIDATE', '', 'Quillmark chain'),
        hospitalRow('hosp_ccu_002', 'CCU', 'Brightford Clinic', 'IN_REVIEW', '', ''),
      ),
    })['hospitals.csv'];
    assert.deepEqual(out?.errors, []);
    assert.deepEqual(out?.file.rows.map((r) => [r['id'], r['display_name'], r['source_ref']]), [
      ['hosp_ccu_S01', 'Test Hospital S01 (synthetic)', null],
      ['hosp_bom_S01', 'Test Hospital S01 (synthetic)', 'doc_SYN_hosp_bom_S01'],
      ['hosp_ccu_S02', 'Test Hospital S02 (synthetic)', null],
    ]);
    const text = serialiseSeed(out?.file as never);
    for (const real of ['Quillmark', 'Testwell', 'Brightford', 'Sometown', 'Desk Person', 'desk@example.invalid', 'hosp_ccu_001']) assert.ok(!text.includes(real), real);
    assert.ok(out?.file.rows.every((r) => r['synthetic'] === true));
    assert.deepEqual(out?.file.dropped_columns.map((d) => d.column).sort(), [
      'accreditations', 'address', 'display_name', 'intl_desk_email', 'intl_desk_name', 'intl_desk_whatsapp', 'languages', 'legal_name', 'mha_portal_registered_at', 'services', 'source_notes',
    ]);
  });

  test('protocols and packages follow the hospital placeholder; an unknown hospital is an error; template rows stay VERIFY', () => {
    const out = run({
      'hospitals.csv': oneHospital,
      'procedure_protocols.csv': 'id,hospital_id,procedure_code,preop_days_low,preop_days_high,inpatient_nights_low,inpatient_nights_high,stay_before_travel_days_low,stay_before_travel_days_high,followup_schedule,supplied_by_name,supplied_by_role,source_document,verified_at,valid_until\np1,hosp_ccu_001,ORTHO_TKR_UNI,1,2,4,5,10,14,"+2w TELECONSULT; +6w FOLLOWUP_VISIT",A. Person,Desk head,quillmark-letter.pdf,2027-05-10,2027-11-10\np2,hosp_ccu_009,ORTHO_THR,1,2,4,5,10,14,,,,,,\n',
    })['procedure_protocols.csv'];
    assert.deepEqual(out?.errors, ['procedure_protocols.csv:3: hospital_id hosp_ccu_009 is not in hospitals.csv']);
    assert.deepEqual(out?.file.rows[0], {
      id: 'prot_hosp_ccu_S01_ORTHO_TKR_UNI', hospital_id: 'hosp_ccu_S01', procedure_code: 'ORTHO_TKR_UNI', is_current: true,
      preop_days_low: 1, preop_days_high: 2, inpatient_nights_low: 4, inpatient_nights_high: 5, stay_before_travel_days_low: 10, stay_before_travel_days_high: 14,
      first_appointment_lead_days: null, followup_schedule: [{ at: '+2w', type: 'TELECONSULT' }, { at: '+6w', type: 'FOLLOWUP_VISIT' }],
      supplied_by_name: 'Synthetic Desk Lead S01', supplied_by_role: 'Desk head', source_ref: 'doc_SYN_prot_hosp_ccu_S01_ORTHO_TKR_UNI',
      verified_at: '2027-05-10', valid_until: '2027-11-10', status: 'VERIFY', synthetic: true,
    });
  });

  test('partners and rate cards: placeholder IDs and names, contacts dropped, rates in minor units, unknown partner refused', () => {
    const out = run({
      'partners.csv': 'id,type,hub_code,name,licence_ref,languages,accessibility,contact_name,contact_phone,contact_email,verification_status,verified_at,notes\nsp1,STAY,CCU,Quillmark Stays,LIC-9,bn|en,step_free|grab_rails,A. Person,,a@example.invalid,CANDIDATE,,note\nag1,TRAVEL_AGENT,,Brightford Travel,,,,,,,IN_REVIEW,,\n',
      'rate_cards.csv': 'id,partner_id,service,unit,low,high,currency,valid_from,valid_until,source_ref,notes\nr1,sp1,ROOM_DOUBLE_NIGHT,NIGHT,45,60,USD,2027-04-01,2027-12-31,quillmark rate sheet,\nr2,sp9,DAILY_CAB,DAY,20,30,USD,,,,\nr3,sp1,ROOM_SINGLE_NIGHT,NIGHT,40,50,USD,2027-12-31,2027-04-01,,\n',
    });
    assert.deepEqual(out['partners.csv']?.errors, []);
    assert.deepEqual(out['partners.csv']?.file.rows, [
      { id: 'stay_ccu_S01', type: 'STAY', hub_code: 'CCU', name: 'Test Stay S01 (synthetic)', licence_ref: 'SYN-LIC-stay_ccu_S01', accessibility: { step_free: true, grab_rails: true }, languages: ['bn', 'en'], verification_status: 'CANDIDATE', verified_at: null, synthetic: true },
      { id: 'agent_S01', type: 'TRAVEL_AGENT', hub_code: null, name: 'Test IATA Agent S01 (synthetic)', licence_ref: null, accessibility: {}, languages: [], verification_status: 'IN_REVIEW', verified_at: null, synthetic: true },
    ]);
    const rc = out['rate_cards.csv'];
    assert.deepEqual(rc?.file.rows[0], {
      id: 'rc_stay_ccu_S01_S01', partner_id: 'stay_ccu_S01', service: 'ROOM_DOUBLE_NIGHT', unit: 'NIGHT', low_minor: 4500, high_minor: 6000, currency: 'USD',
      valid_from: '2027-04-01', valid_until: '2027-12-31', source_ref: 'doc_SYN_rc_stay_ccu_S01_S01', status: 'VERIFY', synthetic: true,
    });
    assert.deepEqual(rc?.errors, ['rate_cards.csv:3: partner_id sp9 is not in partners.csv', 'rate_cards.csv:4: valid_from 2027-12-31 is after valid_until 2027-04-01']);
    const text = serialiseSeed(out['partners.csv']?.file as never) + serialiseSeed(rc?.file as never);
    for (const real of ['Quillmark', 'Brightford', 'LIC-9', 'A. Person', 'a@example.invalid']) assert.ok(!text.includes(real), real);
  });

  test('reference rows keep their values and provenance unchanged', () => {
    const out = run({
      'countries.csv': 'iso2,name_en,wave,wave4_no_flight_packages,default_hubs,languages,currency,visa_route_summary,source_ref,verified_at,status,notes\nBD,Bangladesh,W1,false,CCU,bn|en,BDT,E_MEDICAL,PRD-1 §4.1,2026-11-07,VERIFY,a note\n',
      'visa_rules.csv': 'id,nationality_iso2,route,apply_min_days,apply_max_days,processing_buffer_days,attendant_limit,validity_note,extension_note,in_person_location,source_ref,verified_at,status\nvisa_bd_v1,BD,E_MEDICAL,4,120,7,2,"Note, with comma",,,https://example.invalid/visa,2026-11-07,VERIFY\n',
    });
    assert.deepEqual(out['countries.csv']?.file.rows[0], {
      iso2: 'BD', name_en: 'Bangladesh', wave: 'W1', wave4_no_flight_packages: false, default_hubs: ['CCU'], languages: ['bn', 'en'], currency: 'BDT',
      source_ref: 'PRD-1 §4.1', verified_at: '2026-11-07', status: 'VERIFY', synthetic: true,
    });
    const rule = out['visa_rules.csv']?.file.rows[0];
    assert.deepEqual([rule?.['source_ref'], rule?.['verified_at'], rule?.['apply_max_days'], rule?.['validity_note']], ['https://example.invalid/visa', '2026-11-07', 120, 'Note, with comma']);
  });

  test('review X-5 (contracts v1.5.2 §5.2 rule 4): a hub city or a visa rule\'s in-person location holding a bracket character never enters the seed', () => {
    const hubs = run({ 'hubs.csv': `${HUBS}DEL,Del【hi】,Delhi,DEL,hi|en,PLANNED,\n` })['hubs.csv'];
    assert.match(hubs?.errors.join() ?? '', /hubs\.csv:4: city holds a bracket character/);
    assert.deepEqual(hubs?.file.rows.map((r) => r['code']), ['CCU', 'BOM']);
    const out = run({
      'countries.csv': 'iso2,name_en,wave,wave4_no_flight_packages,default_hubs,languages,currency,visa_route_summary,source_ref,verified_at,status,notes\nBD,Bangladesh,W1,false,CCU,bn|en,BDT,E_MEDICAL,PRD-1 §4.1,2026-11-07,VERIFY,a note\n',
      'visa_rules.csv': 'id,nationality_iso2,route,apply_min_days,apply_max_days,processing_buffer_days,attendant_limit,validity_note,extension_note,in_person_location,source_ref,verified_at,status\nvisa_bd_v1,BD,IN_PERSON_MEDICAL,4,120,7,2,,,"Embassy ［Dhaka］",https://example.invalid/visa,2026-11-07,VERIFY\n',
    });
    assert.match(out['visa_rules.csv']?.errors.join() ?? '', /in_person_location holds a bracket character/);
  });

  test('cross-template references: a default hub, a nationality or a hospital hub that does not exist is an error', () => {
    const out = run({
      'countries.csv': 'iso2,name_en,wave,wave4_no_flight_packages,default_hubs,languages,currency,visa_route_summary,source_ref,verified_at,status,notes\nKE,Kenya,W1,false,DEL,en,KES,,,,VERIFY,\n',
      'visa_rules.csv': 'id,nationality_iso2,route,apply_min_days,apply_max_days,processing_buffer_days,attendant_limit,validity_note,extension_note,in_person_location,source_ref,verified_at,status\nvisa_ng_v1,NG,PAPER_MEDICAL,,,30,,,,,,,VERIFY\n',
      'hospitals.csv': hospitals(hospitalRow('hosp_maa_001', 'MAA', 'Quillmark Hospital', 'CANDIDATE', '', '')),
    });
    assert.match(out['countries.csv']?.errors.join() ?? '', /default_hubs: DEL is not in hubs\.csv/);
    assert.match(out['visa_rules.csv']?.errors.join() ?? '', /nationality_iso2 NG is not in countries\.csv/);
    assert.match(out['hospitals.csv']?.errors.join() ?? '', /hub_code MAA is not in hubs\.csv/);
  });
});

describe('template rows and cells', () => {
  test('EXAMPLE_DELETE_ME rows are skipped and listed; a bracketed placeholder in any other row is an error', () => {
    const out = run({
      'hospitals.csv': oneHospital,
      'hospital_packages.csv': `${PACKAGES_HEADER}\nEXAMPLE_DELETE_ME,[hosp_ccu_nnn],ORTHO_TKR_UNI,[X],[low],[high],[USD],,,[date],[Name],[Role],[file],\npkg2,hosp_ccu_001,ORTHO_TKR_UNI,STANDARD,[low],600,USD,,,2027-12-31,,,,\n`,
    })['hospital_packages.csv'];
    assert.deepEqual(out?.file.skipped_rows, [{ line: 2, id: 'EXAMPLE_DELETE_ME', reason: 'format example row in the template (EXAMPLE_DELETE_ME): not data' }]);
    assert.deepEqual(out?.errors, ['hospital_packages.csv:3: low: unfilled template placeholder "[low]"']);
  });

  test('cell rules: dates are real calendar dates, booleans are true/false, enums are closed, follow-ups have a fixed shape', () => {
    assert.equal(parseCell('2028-02-29', { type: 'date' }), '2028-02-29');
    assert.throws(() => parseCell('2027-02-29', { type: 'date' }), /not a YYYY-MM-DD date/);
    assert.throws(() => parseCell('07/01/2027', { type: 'date' }), /not a YYYY-MM-DD date/);
    assert.equal(parseCell(' true ', { type: 'bool' }), true);
    assert.throws(() => parseCell('yes', { type: 'bool' }), /true or false/);
    assert.throws(() => parseCell('W5', { type: 'enum', values: ['W1', 'W4'] }), /not one of W1, W4/);
    assert.throws(() => parseCell('3.5', { type: 'int' }), /not a whole number/);
    assert.deepEqual(parseCell('bn| en |', { type: 'list' }), ['bn', 'en']);
    assert.deepEqual(parseCell('', { type: 'list' }), []);
    assert.equal(parseCell('  ', { type: 'text' }), null);
    assert.throws(() => parseCell('2 weeks TELECONSULT', { type: 'followups' }), /must look like/);
  });

  test('a duplicate key is an error', () => {
    const out = run({ 'package_prices.csv': `${PRICES_HEADER}\nESSENTIAL,A,400,USD,2027-06-07,true,\nESSENTIAL,A,450,USD,2027-06-07,true,\n` })['package_prices.csv'];
    assert.match(out?.errors.join() ?? '', /:3: duplicate id pkgfee_ESSENTIAL_A/);
  });
});

describe('the real Sprint-0 templates', () => {
  const dir = findTemplates(repoRoot);

  test('convert without an error, twice to the same bytes (no clock, no randomness)', (t) => {
    if (dir === null) {
      t.skip('Sprint-0/planner-data-templates not found above the repository');
      return;
    }
    const a = convertTemplates(readTemplates(dir));
    const b = convertTemplates(readTemplates(dir));
    assert.deepEqual(a.errors, []);
    assert.deepEqual(a.files.map(serialiseSeed), b.files.map(serialiseSeed));
    assert.deepEqual(a.files.map((f) => f.table), TABLE_SPECS.map((s) => s.table));
  });

  test('a missing template is reported', () => {
    const { errors } = convertTemplates(new Map([['hubs.csv', HUBS]]));
    assert.ok(errors.includes('countries.csv: template not found'));
  });
});
