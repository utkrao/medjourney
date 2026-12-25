// CSV → seed JSON converter for the Sprint-0 planner data templates (WP-11, T-024).
// Pure: template texts in, seed files and errors out (scripts/seed/seed.ts does the I/O).
//
// What it guarantees for every seed row (db/README.md, "Seed"):
// - Columns are the database columns of db/migrations, in table order, plus the fixture
//   marker `synthetic: true` (the WP-14 loader drops it before INSERT).
// - Money: major units in the CSV become integer minor units with WP-02's
//   `decimalToMinor` (ADR-007). Nothing is ever rounded: more decimals than the
//   currency has is an error.
// - No source, no row (templates README rule 1): a row marked verified (a VERIFIED or
//   ACTIVE status, or a verified_at date) without a source and a verified_at is refused.
//   A VERIFIED or ACTIVE row, and a hospital document column, also needs a source that is
//   a document, URL or email (review D-2): "Priority A" is not a source.
// - Synthetic identities: hospitals and partners get placeholder IDs (hosp_ccu_S01) and
//   names ("Test Hospital S01 (synthetic)"); their contacts, addresses, accreditation
//   claims and free-text notes are dropped, because the templates hold real names.
//   Free-text sources of those rows become doc_SYN_<id>. Reference rows (hubs,
//   countries, visa rules, package fees) keep their values and provenance unchanged,
//   with their VERIFY status (as contracts CandidateSet.E01 does). Hubs and package fees,
//   MedJourney's own records, cite their decision of record (D2, P-01) as source (B-11).
// - Template rows are never activated: protocols, packages and rate cards are seeded as
//   VERIFY. Activation is a data-admin step with a source (WP-19).
// - Format-example rows (id EXAMPLE_DELETE_ME) are skipped and listed; any other cell
//   still holding a [bracketed] template placeholder is an error.
// - Unknown or missing columns are errors. The output is deterministic (no clock).

import { decimalToMinor, exponentOf } from '../../src/core/money/money.ts';
import { badRecordText, RECORD_TEXT_FIELDS } from '../../src/core/generator/record-text.ts';
import { sha256 } from '../lib/manifest.ts';
import { parseCsv } from './csv.ts';

export const SEED_FORMAT = 'mj-seed.v1';
export const TEMPLATES_DIR = 'Sprint-0/planner-data-templates';
export const EXAMPLE_ROW_ID = 'EXAMPLE_DELETE_ME';

type Followup = { at: string; type: string };
type Value = string | number | boolean | string[] | Followup[] | null;
type Cells = Record<string, Value>;
export type SeedRow = Record<string, unknown>;

type Rule =
  | { type: 'text' | 'int' | 'bool' | 'date' | 'list' | 'decimal' | 'currency' | 'followups' }
  | { type: 'enum'; values: readonly string[] };
type ColumnSpec = Rule & { required?: boolean; drop?: string };

export type SeedFile = {
  seed_format: string;
  synthetic: true;
  table: string;
  template: string;
  template_sha256: string;
  note: string;
  dropped_columns: { column: string; reason: string }[];
  skipped_rows: { line: number; id: string; reason: string }[];
  rows: SeedRow[];
};

export type Ctx = {
  hubs: Set<string>;
  countries: Set<string>;
  hospitals: Map<string, string>;
  partners: Map<string, string>;
  counters: Map<string, number>;
};

export type TableSpec = {
  template: string;
  table: string;
  key: string;
  idColumn: string | null;
  columns: Record<string, ColumnSpec>;
  statusColumn: string | null;
  verifiedValues: readonly string[];
  sourceColumns: readonly string[];
  build: (c: Cells, ctx: Ctx, fail: (msg: string) => void) => SeedRow | null;
};

const RECORD_STATUS = ['ACTIVE', 'VERIFY', 'EXPIRED', 'SUSPENDED'] as const;
const VERIFICATION_STATUS = ['CANDIDATE', 'IN_REVIEW', 'VERIFIED', 'SUSPENDED'] as const;
const VISA_ROUTE = ['E_MEDICAL', 'PAPER_MEDICAL', 'IN_PERSON_MEDICAL', 'NONE_REQUIRED', 'NOT_SUPPORTED', 'UNKNOWN'] as const;
const PARTNER_TYPE = ['HOSPITAL', 'STAY', 'CAB', 'INTERPRETER', 'CARE', 'TRAVEL_AGENT'] as const;
const SERVICE_CODES = [
  'ROOM_SINGLE_NIGHT', 'ROOM_DOUBLE_NIGHT', 'ROOM_ACCESSIBLE_NIGHT', 'AIRPORT_TRANSFER', 'DAILY_CAB', 'WHEELCHAIR_CAB_TRIP',
  'INTERPRETER_HOUR', 'PHYSIO_HOME_SESSION', 'NURSING_VISIT', 'WALKER_RENTAL_WEEK', 'WHEELCHAIR_RENTAL_WEEK', 'FLIGHT_BOOKING_FEE',
] as const;
const RATE_UNITS = ['NIGHT', 'TRIP', 'DAY', 'HOUR', 'SESSION', 'VISIT', 'WEEK', 'TICKET'] as const;
const PARTNER_PREFIX: Record<string, [string, string]> = {
  HOSPITAL: ['hpart', 'Hospital Partner'],
  STAY: ['stay', 'Stay'],
  CAB: ['cab', 'Cabs'],
  INTERPRETER: ['intp', 'Interpreter'],
  CARE: ['care', 'Home Care'],
  TRAVEL_AGENT: ['agent', 'IATA Agent'],
};

const NOTE_DROP = 'free-text note: no column in Data Model v1';
const IDENTITY_DROP = 'identifies a real organisation or person: not carried into a synthetic seed';

const str = (v: Value): string | null => (typeof v === 'string' ? v : null);
const pad2 = (n: number): string => String(n).padStart(2, '0');

/**
 * Seed placeholders have their own scope, S01 … S99 (review D-3, T-024): the contracts and the eval fixtures name
 * their own, different synthetic records T01, T02 …, so a seed ID never names a contract or eval record.
 */
export const SEED_PLACEHOLDER_LETTER = 'S';

/** Next placeholder number for a scope (S01 … S99). */
function nextT(ctx: Ctx, scope: string, fail: (msg: string) => void): string | null {
  const n = (ctx.counters.get(scope) ?? 0) + 1;
  ctx.counters.set(scope, n);
  if (n > 99) {
    fail(`more than 99 rows for ${scope}: placeholder numbers run out`);
    return null;
  }
  return `${SEED_PLACEHOLDER_LETTER}${pad2(n)}`;
}

function money(c: Cells, column: string, currency: string | null, fail: (msg: string) => void): number | null {
  const text = str(c[column] ?? null);
  if (text === null || currency === null) return null;
  try {
    return decimalToMinor(text, currency);
  } catch (err) {
    fail(`${column}: ${(err as Error).message}`);
    return null;
  }
}

function range(c: Cells, currency: string | null, fail: (msg: string) => void): { low_minor: number | null; high_minor: number | null } {
  const low = money(c, 'low', currency, fail);
  const high = money(c, 'high', currency, fail);
  if (low !== null && high !== null && low > high) fail(`low (${low}) is above high (${high})`);
  return { low_minor: low, high_minor: high };
}

const PROVENANCE_PLACEHOLDER = (id: string, present: Value): string | null => (present === null ? null : `doc_SYN_${id}`);

/** Document file types a written source can be (templates README rule 1: "a document, URL or email"). */
const DOCUMENT_EXTENSIONS = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'csv', 'txt', 'eml', 'msg', 'png', 'jpg', 'jpeg', 'heic', 'htm', 'html'];
const SOURCE_FORMS: readonly RegExp[] = [
  /^https?:\/\/[^\s]+$/i, // a URL
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/, // an email address
  new RegExp(`^\\S.*\\.(?:${DOCUMENT_EXTENSIONS.join('|')})$`, 'i'), // a file name (or relative path) with a document extension
  /^doc_[A-Za-z0-9_]+$/, // a documents record ID
  /^ops\/DECISIONS\.md#[A-Z]+-?[0-9]+$/, // a recorded decision, e.g. ops/DECISIONS.md#D2 (review H-7: B-11's own records)
];

/** One trailing note in brackets after a source, e.g. "package_prices.csv ([E] price-test arm A)" (review H-7). */
const SOURCE_NOTE = /\s+\([^();|]*\)$/;

/**
 * Review D-2 (T-027): a source must be a document, URL or email (templates README rule 1), not just any text such as
 * "Priority A". Several sources may be joined with ";" or "|"; each one must have a source form, optionally followed by
 * one note in brackets. Review H-7 (T-035): a decision of record cites ops/DECISIONS.md#<ID>. Exported so the WP-19
 * import builds on the same rule.
 */
export function isSourceReference(text: string): boolean {
  const parts = text.split(/[;|]/).map((p) => p.trim().replace(SOURCE_NOTE, ''));
  return parts.length > 0 && parts.every((p) => p !== '' && SOURCE_FORMS.some((re) => re.test(p)));
}

/**
 * Review B-11 (T-030): hubs and package fees are MedJourney's own records, decided by the founder, not third-party
 * facts, and their templates have no source or date columns. Their provenance is the decision of record in
 * ops/DECISIONS.md, cited with its date (as contracts CandidateSet.E01 records them): D2 (launch hubs Kolkata and
 * Mumbai) and P-01 (package fees and price-test arms), both 2026-12-23. A PLANNED hub cites only its template.
 */
export const OWN_RECORD_PROVENANCE = Object.freeze({
  hubs: Object.freeze({ decision: 'ops/DECISIONS.md#D2', verified_at: '2026-12-23' }),
  package_prices: Object.freeze({ decision: 'ops/DECISIONS.md#P-01', verified_at: '2026-12-23' }),
});

export const TABLE_SPECS: readonly TableSpec[] = [
  {
    template: 'hubs.csv',
    table: 'hubs',
    key: 'code',
    idColumn: 'code',
    statusColumn: null,
    verifiedValues: [],
    sourceColumns: [],
    columns: {
      code: { type: 'text', required: true },
      city: { type: 'text', required: true },
      state: { type: 'text' },
      airports: { type: 'list', required: true },
      languages: { type: 'list', required: true },
      status: { type: 'enum', values: ['ACTIVE', 'PLANNED'], required: true },
      notes: { type: 'text', drop: NOTE_DROP },
    },
    build: (c, ctx) => {
      ctx.hubs.add(c['code'] as string);
      const active = c['status'] === 'ACTIVE';
      const template = `${TEMPLATES_DIR}/hubs.csv`;
      return {
        code: c['code'], city: c['city'], state: c['state'], airports: c['airports'], languages: c['languages'], status: c['status'],
        source_ref: active ? `${OWN_RECORD_PROVENANCE.hubs.decision}; ${template}` : template,
        verified_at: active ? OWN_RECORD_PROVENANCE.hubs.verified_at : null,
      };
    },
  },
  {
    template: 'countries.csv',
    table: 'countries',
    key: 'iso2',
    idColumn: 'iso2',
    statusColumn: 'status',
    verifiedValues: ['ACTIVE'],
    sourceColumns: ['source_ref'],
    columns: {
      iso2: { type: 'text', required: true },
      name_en: { type: 'text', required: true },
      wave: { type: 'enum', values: ['W1', 'W2', 'W3', 'W4', 'HOLD'], required: true },
      wave4_no_flight_packages: { type: 'bool', required: true },
      default_hubs: { type: 'list' },
      languages: { type: 'list' },
      currency: { type: 'currency', required: true },
      visa_route_summary: { type: 'text', drop: 'summary text: the route itself lives in visa_rules (no countries column in Data Model v1)' },
      source_ref: { type: 'text' },
      verified_at: { type: 'date' },
      status: { type: 'enum', values: RECORD_STATUS, required: true },
      notes: { type: 'text', drop: NOTE_DROP },
    },
    build: (c, ctx, fail) => {
      const iso2 = c['iso2'] as string;
      if (!/^[A-Z]{2}$/.test(iso2)) fail(`iso2 must be two capital letters: ${JSON.stringify(iso2)}`);
      for (const hub of c['default_hubs'] as string[]) if (!ctx.hubs.has(hub)) fail(`default_hubs: ${hub} is not in hubs.csv`);
      ctx.countries.add(iso2);
      return {
        iso2,
        name_en: c['name_en'],
        wave: c['wave'],
        wave4_no_flight_packages: c['wave4_no_flight_packages'],
        default_hubs: c['default_hubs'],
        languages: c['languages'],
        currency: c['currency'],
        source_ref: c['source_ref'],
        verified_at: c['verified_at'],
        status: c['status'],
      };
    },
  },
  {
    template: 'visa_rules.csv',
    table: 'visa_rules',
    key: 'id',
    idColumn: 'id',
    statusColumn: 'status',
    verifiedValues: ['ACTIVE'],
    sourceColumns: ['source_ref'],
    columns: {
      id: { type: 'text', required: true },
      nationality_iso2: { type: 'text', required: true },
      route: { type: 'enum', values: VISA_ROUTE, required: true },
      apply_min_days: { type: 'int' },
      apply_max_days: { type: 'int' },
      processing_buffer_days: { type: 'int', required: true },
      attendant_limit: { type: 'int' },
      validity_note: { type: 'text' },
      extension_note: { type: 'text' },
      in_person_location: { type: 'text' },
      source_ref: { type: 'text' },
      verified_at: { type: 'date' },
      status: { type: 'enum', values: RECORD_STATUS, required: true },
    },
    build: (c, ctx, fail) => {
      const id = c['id'] as string;
      if (!/^visa_[a-z]{2}_v[0-9]+$/.test(id)) fail(`id must look like visa_<iso2>_v<n>: ${JSON.stringify(id)}`);
      if (!ctx.countries.has(c['nationality_iso2'] as string)) fail(`nationality_iso2 ${c['nationality_iso2']} is not in countries.csv`);
      const min = c['apply_min_days'] as number | null;
      const max = c['apply_max_days'] as number | null;
      if (min !== null && max !== null && min > max) fail(`apply_min_days ${min} is above apply_max_days ${max}`);
      return {
        id,
        nationality_iso2: c['nationality_iso2'],
        route: c['route'],
        apply_min_days: min,
        apply_max_days: max,
        processing_buffer_days: c['processing_buffer_days'],
        attendant_limit: c['attendant_limit'],
        validity_note: c['validity_note'],
        extension_note: c['extension_note'],
        in_person_location: c['in_person_location'],
        source_ref: c['source_ref'],
        verified_at: c['verified_at'],
        status: c['status'],
      };
    },
  },
  {
    template: 'package_prices.csv',
    table: 'package_prices',
    key: 'id',
    idColumn: null,
    statusColumn: null,
    verifiedValues: [],
    sourceColumns: [],
    columns: {
      tier: { type: 'enum', values: ['FREE', 'ESSENTIAL', 'COMPLETE'], required: true },
      variant: { type: 'text', required: true },
      fee: { type: 'decimal', required: true },
      currency: { type: 'currency', required: true },
      effective_from: { type: 'date', required: true },
      active: { type: 'bool', required: true },
      notes: { type: 'text', drop: 'kept inside source_ref, after the template path (e.g. the [E] price-test note)' },
    },
    build: (c, _ctx, fail) => {
      const variant = c['variant'] as string;
      if (!/^([A-C]|-)$/.test(variant)) fail(`variant must be A, B, C or -: ${JSON.stringify(variant)}`);
      const currency = c['currency'] as string;
      const note = str(c['notes'] ?? null);
      return {
        id: variant === '-' ? `pkgfee_${c['tier']}` : `pkgfee_${c['tier']}_${variant}`,
        tier: c['tier'],
        variant,
        fee_minor: money(c, 'fee', currency, fail),
        currency,
        effective_from: c['effective_from'],
        effective_to: null,
        active: c['active'],
        source_ref: `${OWN_RECORD_PROVENANCE.package_prices.decision}; ${TEMPLATES_DIR}/package_prices.csv${note === null ? '' : ` (${note})`}`,
        verified_at: OWN_RECORD_PROVENANCE.package_prices.verified_at,
      };
    },
  },
  {
    template: 'hospitals.csv',
    table: 'hospitals',
    key: 'id',
    idColumn: 'id',
    statusColumn: 'verification_status',
    verifiedValues: ['VERIFIED'],
    // T-008 capture checklist: hospitals.csv names its documents in source_notes.
    sourceColumns: ['source_notes'],
    columns: {
      id: { type: 'text', required: true },
      hub_code: { type: 'text', required: true },
      display_name: { type: 'text', required: true, drop: `${IDENTITY_DROP}; replaced by "Test Hospital Snn (synthetic)"` },
      legal_name: { type: 'text', drop: IDENTITY_DROP },
      address: { type: 'text', drop: IDENTITY_DROP },
      accreditations: { type: 'text', drop: 'claims about a real hospital: a synthetic seed carries none ([])' },
      mha_portal_registered_at: { type: 'date', drop: 'a fact about a real hospital: not carried' },
      languages: { type: 'list', drop: 'a fact about a real hospital: not carried' },
      services: { type: 'list', drop: 'a fact about a real hospital: not carried' },
      intl_desk_name: { type: 'text', drop: 'business contact (class B): never in fixtures' },
      intl_desk_email: { type: 'text', drop: 'business contact (class B): never in fixtures' },
      intl_desk_whatsapp: { type: 'text', drop: 'business contact (class B): never in fixtures' },
      verification_status: { type: 'enum', values: VERIFICATION_STATUS, required: true },
      verified_at: { type: 'date' },
      next_review_at: { type: 'date' },
      source_notes: { type: 'text', drop: 'names real hospitals: checked for the no-source rule, then replaced by doc_SYN_<id> when present' },
    },
    build: (c, ctx, fail) => {
      const templateId = c['id'] as string;
      const hub = c['hub_code'] as string;
      if (!ctx.hubs.has(hub)) fail(`hub_code ${hub} is not in hubs.csv`);
      if (!new RegExp(`^hosp_${hub.toLowerCase()}_[A-Za-z0-9]+$`).test(templateId)) fail(`id must look like hosp_${hub.toLowerCase()}_<n>: ${JSON.stringify(templateId)}`);
      const t = nextT(ctx, `hospitals in ${hub}`, fail);
      if (t === null) return null;
      const id = `hosp_${hub.toLowerCase()}_${t}`;
      ctx.hospitals.set(templateId, id);
      return {
        id,
        hub_code: hub,
        display_name: `Test Hospital ${t} (synthetic)`,
        accreditations: [],
        verification_status: c['verification_status'],
        verified_at: c['verified_at'],
        next_review_at: c['next_review_at'],
        source_ref: PROVENANCE_PLACEHOLDER(id, c['source_notes'] ?? null),
      };
    },
  },
  {
    template: 'procedure_protocols.csv',
    table: 'procedure_protocols',
    key: 'id',
    idColumn: 'id',
    statusColumn: null,
    verifiedValues: [],
    sourceColumns: ['source_document'],
    columns: {
      id: { type: 'text', required: true, drop: 'replaced by prot_<placeholder hospital>_<procedure>' },
      hospital_id: { type: 'text', required: true },
      procedure_code: { type: 'text', required: true },
      preop_days_low: { type: 'int' },
      preop_days_high: { type: 'int' },
      inpatient_nights_low: { type: 'int' },
      inpatient_nights_high: { type: 'int' },
      stay_before_travel_days_low: { type: 'int' },
      stay_before_travel_days_high: { type: 'int' },
      followup_schedule: { type: 'followups' },
      supplied_by_name: { type: 'text', drop: `${IDENTITY_DROP}; replaced by "Synthetic Desk Lead Snn"` },
      supplied_by_role: { type: 'text' },
      source_document: { type: 'text', drop: 'may name the hospital: replaced by doc_SYN_<id> in source_ref when present' },
      verified_at: { type: 'date' },
      valid_until: { type: 'date' },
    },
    build: (c, ctx, fail) => {
      const hospital = ctx.hospitals.get(c['hospital_id'] as string);
      if (hospital === undefined) {
        fail(`hospital_id ${c['hospital_id']} is not in hospitals.csv`);
        return null;
      }
      const id = `prot_${hospital}_${c['procedure_code']}`;
      const pairs = [['preop_days_low', 'preop_days_high'], ['inpatient_nights_low', 'inpatient_nights_high'], ['stay_before_travel_days_low', 'stay_before_travel_days_high']] as const;
      for (const [lo, hi] of pairs) {
        const a = c[lo] as number | null;
        const b = c[hi] as number | null;
        if (a !== null && b !== null && a > b) fail(`${lo} ${a} is above ${hi} ${b}`);
      }
      return {
        id,
        hospital_id: hospital,
        procedure_code: c['procedure_code'],
        is_current: true,
        preop_days_low: c['preop_days_low'],
        preop_days_high: c['preop_days_high'],
        inpatient_nights_low: c['inpatient_nights_low'],
        inpatient_nights_high: c['inpatient_nights_high'],
        stay_before_travel_days_low: c['stay_before_travel_days_low'],
        stay_before_travel_days_high: c['stay_before_travel_days_high'],
        first_appointment_lead_days: null,
        followup_schedule: c['followup_schedule'] ?? [],
        supplied_by_name: c['supplied_by_name'] === null ? null : `Synthetic Desk Lead ${hospital.slice(-3)}`,
        supplied_by_role: c['supplied_by_role'],
        source_ref: PROVENANCE_PLACEHOLDER(id, c['source_document'] ?? null),
        verified_at: c['verified_at'],
        valid_until: c['valid_until'],
        status: 'VERIFY',
      };
    },
  },
  {
    template: 'hospital_packages.csv',
    table: 'hospital_packages',
    key: 'id',
    idColumn: 'id',
    statusColumn: null,
    verifiedValues: [],
    sourceColumns: ['source_document'],
    columns: {
      id: { type: 'text', required: true, drop: 'replaced by pkg_<placeholder hospital>_<procedure>_<option>' },
      hospital_id: { type: 'text', required: true },
      procedure_code: { type: 'text', required: true },
      option_code: { type: 'text', required: true },
      low: { type: 'decimal', required: true },
      high: { type: 'decimal', required: true },
      currency: { type: 'currency', required: true },
      inclusions: { type: 'list' },
      exclusions: { type: 'list' },
      valid_until: { type: 'date', required: true },
      supplied_by_name: { type: 'text', drop: `${IDENTITY_DROP}; replaced by "Synthetic Desk Lead Snn"` },
      supplied_by_role: { type: 'text' },
      source_document: { type: 'text', drop: 'may name the hospital: replaced by doc_SYN_<id> in source_ref when present' },
      verified_at: { type: 'date' },
    },
    build: (c, ctx, fail) => {
      const hospital = ctx.hospitals.get(c['hospital_id'] as string);
      if (hospital === undefined) {
        fail(`hospital_id ${c['hospital_id']} is not in hospitals.csv`);
        return null;
      }
      const option = c['option_code'] as string;
      if (!/^[A-Z][A-Z0-9_]*$/.test(option)) fail(`option_code must be an upper-case code: ${JSON.stringify(option)}`);
      const id = `pkg_${hospital}_${c['procedure_code']}_${option}`;
      const currency = c['currency'] as string;
      return {
        id,
        hospital_id: hospital,
        procedure_code: c['procedure_code'],
        option_code: option,
        ...range(c, currency, fail),
        currency,
        inclusions: c['inclusions'],
        exclusions: c['exclusions'],
        valid_until: c['valid_until'],
        supplied_by_name: c['supplied_by_name'] === null ? null : `Synthetic Desk Lead ${hospital.slice(-3)}`,
        supplied_by_role: c['supplied_by_role'],
        source_ref: PROVENANCE_PLACEHOLDER(id, c['source_document'] ?? null),
        verified_at: c['verified_at'],
        status: 'VERIFY',
      };
    },
  },
  {
    template: 'partners.csv',
    table: 'partner_orgs',
    key: 'id',
    idColumn: 'id',
    statusColumn: 'verification_status',
    verifiedValues: ['VERIFIED'],
    // partners.csv has no source column, so no partner row can be marked verified.
    sourceColumns: [],
    columns: {
      id: { type: 'text', required: true, drop: 'replaced by <type>_<hub>_Snn' },
      type: { type: 'enum', values: PARTNER_TYPE, required: true },
      hub_code: { type: 'text' },
      name: { type: 'text', required: true, drop: `${IDENTITY_DROP}; replaced by "Test <type> Snn (synthetic)"` },
      licence_ref: { type: 'text', drop: 'a real licence reference: replaced by SYN-LIC-<id> when present' },
      languages: { type: 'list' },
      accessibility: { type: 'list' },
      contact_name: { type: 'text', drop: 'business contact (class B): never in fixtures' },
      contact_phone: { type: 'text', drop: 'business contact (class B): never in fixtures' },
      contact_email: { type: 'text', drop: 'business contact (class B): never in fixtures' },
      verification_status: { type: 'enum', values: VERIFICATION_STATUS, required: true },
      verified_at: { type: 'date' },
      notes: { type: 'text', drop: NOTE_DROP },
    },
    build: (c, ctx, fail) => {
      const type = c['type'] as string;
      const hub = str(c['hub_code'] ?? null);
      if (hub !== null && !ctx.hubs.has(hub)) fail(`hub_code ${hub} is not in hubs.csv`);
      const [prefix, label] = PARTNER_PREFIX[type] as [string, string];
      const t = nextT(ctx, `${type} partners in ${hub ?? 'no hub'}`, fail);
      if (t === null) return null;
      const id = hub === null ? `${prefix}_${t}` : `${prefix}_${hub.toLowerCase()}_${t}`;
      ctx.partners.set(c['id'] as string, id);
      return {
        id,
        type,
        hub_code: hub,
        name: `Test ${label} ${t} (synthetic)`,
        licence_ref: c['licence_ref'] === null ? null : `SYN-LIC-${id}`,
        accessibility: Object.fromEntries((c['accessibility'] as string[]).map((f) => [f, true])),
        languages: c['languages'],
        verification_status: c['verification_status'],
        verified_at: c['verified_at'],
      };
    },
  },
  {
    template: 'rate_cards.csv',
    table: 'rate_cards',
    key: 'id',
    idColumn: 'id',
    statusColumn: null,
    verifiedValues: [],
    sourceColumns: ['source_ref'],
    columns: {
      id: { type: 'text', required: true, drop: 'replaced by rc_<placeholder partner>_<n>' },
      partner_id: { type: 'text', required: true },
      service: { type: 'enum', values: SERVICE_CODES, required: true },
      unit: { type: 'enum', values: RATE_UNITS, required: true },
      low: { type: 'decimal', required: true },
      high: { type: 'decimal', required: true },
      currency: { type: 'currency', required: true },
      valid_from: { type: 'date' },
      valid_until: { type: 'date' },
      source_ref: { type: 'text', drop: 'may name the partner: replaced by doc_SYN_<id> when present' },
      notes: { type: 'text', drop: NOTE_DROP },
    },
    build: (c, ctx, fail) => {
      const partner = ctx.partners.get(c['partner_id'] as string);
      if (partner === undefined) {
        fail(`partner_id ${c['partner_id']} is not in partners.csv`);
        return null;
      }
      const t = nextT(ctx, `rate cards of ${partner}`, fail);
      if (t === null) return null;
      const id = `rc_${partner}_${t}`;
      const currency = c['currency'] as string;
      const from = str(c['valid_from'] ?? null);
      const until = str(c['valid_until'] ?? null);
      if (from !== null && until !== null && from > until) fail(`valid_from ${from} is after valid_until ${until}`);
      return {
        id,
        partner_id: partner,
        service: c['service'],
        unit: c['unit'],
        ...range(c, currency, fail),
        currency,
        valid_from: from,
        valid_until: until,
        source_ref: PROVENANCE_PLACEHOLDER(id, c['source_ref'] ?? null),
        status: 'VERIFY',
      };
    },
  },
];

/** Cross-template state: known hubs and countries, and template ID → placeholder ID maps. */
export function newContext(): Ctx {
  return { hubs: new Set(), countries: new Set(), hospitals: new Map(), partners: new Map(), counters: new Map() };
}

/** The spec of one template, by file name. */
export function specFor(template: string): TableSpec {
  const spec = TABLE_SPECS.find((s) => s.template === template);
  if (spec === undefined) throw new RangeError(`no spec for ${template}`);
  return spec;
}

/** Parses one cell by its rule. Throws a RangeError on a bad value. */
export function parseCell(raw: string, rule: Rule): Value {
  const v = raw.trim();
  if (rule.type === 'list') return v === '' ? [] : v.split('|').map((s) => s.trim()).filter((s) => s !== '');
  if (v === '') return null;
  switch (rule.type) {
    case 'text':
    case 'decimal':
      return v;
    case 'int':
      if (!/^[0-9]+$/.test(v)) throw new RangeError(`not a whole number: ${JSON.stringify(v)}`);
      return Number(v);
    case 'bool':
      if (v !== 'true' && v !== 'false') throw new RangeError(`must be true or false: ${JSON.stringify(v)}`);
      return v === 'true';
    case 'date': {
      const m = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(v);
      const d = m === null ? null : new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
      if (d === null || d.toISOString().slice(0, 10) !== v) throw new RangeError(`not a YYYY-MM-DD date: ${JSON.stringify(v)}`);
      return v;
    }
    case 'currency':
      if (!/^[A-Z]{3}$/.test(v)) throw new RangeError(`not a currency code: ${JSON.stringify(v)}`);
      try {
        exponentOf(v);
      } catch {
        throw new RangeError(`currency ${v} has no minor-unit exponent in src/core/money (CURRENCY_EXPONENTS)`);
      }
      return v;
    case 'enum':
      if (!rule.values.includes(v)) throw new RangeError(`${JSON.stringify(v)} is not one of ${rule.values.join(', ')}`);
      return v;
    case 'followups':
      return v.split(';').map((part) => {
        const m = /^(\+[0-9]{1,2}[dw]) (TELECONSULT|FOLLOWUP_VISIT)$/.exec(part.trim());
        if (m === null) throw new RangeError(`follow-up "${part.trim()}" must look like "+2w TELECONSULT" or "+6w FOLLOWUP_VISIT"`);
        return { at: m[1] as string, type: m[2] as string };
      });
  }
}

const isPlaceholder = (cell: string): boolean => /^\[[^]*\]$/.test(cell.trim());

/** Converts one template. Errors are `<template>:<line>: <message>`. */
export function convertTable(spec: TableSpec, text: string, ctx: Ctx): { file: SeedFile; errors: string[] } {
  const errors: string[] = [];
  const file: SeedFile = {
    seed_format: SEED_FORMAT,
    synthetic: true,
    table: spec.table,
    template: `${TEMPLATES_DIR}/${spec.template}`,
    template_sha256: sha256(new TextEncoder().encode(text)),
    note: 'SYNTHETIC seed generated by scripts/seed/seed.ts from the Sprint-0 planner data template. Do not edit by hand. Identities are placeholders; see db/README.md (Seed).',
    dropped_columns: [],
    skipped_rows: [],
    rows: [],
  };
  let records;
  try {
    records = parseCsv(text);
  } catch (err) {
    return { file, errors: [`${spec.template}: ${(err as Error).message}`] };
  }
  const header = records[0];
  if (header === undefined) return { file, errors: [`${spec.template}: empty file (the header row is missing)`] };
  const columns = header.cells.map((h) => h.trim());
  const at = (line: number, msg: string): void => {
    errors.push(`${spec.template}:${line}: ${msg}`);
  };
  const unknown = columns.filter((h) => spec.columns[h] === undefined);
  for (const h of unknown) at(header.line, `unknown column "${h}": not in the template spec (scripts/seed/convert.ts)`);
  for (const h of columns.filter((x, i) => columns.indexOf(x) !== i)) at(header.line, `column "${h}" appears twice`);
  const missing = Object.entries(spec.columns).filter(([name, col]) => col.required === true && !columns.includes(name)).map(([name]) => name);
  for (const h of missing) at(header.line, `required column "${h}" is missing`);
  if (errors.length > 0) return { file, errors };
  file.dropped_columns = Object.entries(spec.columns)
    .filter(([name, col]) => col.drop !== undefined && columns.includes(name))
    .map(([column, col]) => ({ column, reason: col.drop as string }));

  const keys = new Set<string>();
  for (const rec of records.slice(1)) {
    const fail = (msg: string): void => at(rec.line, msg);
    if (rec.cells.length !== columns.length) {
      fail(`${rec.cells.length} cells for ${columns.length} columns`);
      continue;
    }
    const raw = Object.fromEntries(columns.map((h, i) => [h, rec.cells[i] as string]));
    const id = spec.idColumn === null ? '' : (raw[spec.idColumn] ?? '').trim();
    if (id === EXAMPLE_ROW_ID) {
      file.skipped_rows.push({ line: rec.line, id, reason: 'format example row in the template (EXAMPLE_DELETE_ME): not data' });
      continue;
    }
    const before = errors.length;
    const cells: Cells = {};
    for (const h of columns) {
      const cell = raw[h] as string;
      const rule = spec.columns[h] as ColumnSpec;
      if (isPlaceholder(cell)) {
        fail(`${h}: unfilled template placeholder ${JSON.stringify(cell.trim())}`);
        continue;
      }
      try {
        cells[h] = parseCell(cell, rule);
      } catch (err) {
        fail(`${h}: ${(err as Error).message}`);
        continue;
      }
      if (rule.required === true && (cells[h] === null || (Array.isArray(cells[h]) && (cells[h] as unknown[]).length === 0))) fail(`${h}: required value is empty`);
    }
    if (errors.length > before) continue;

    // No source, no row (templates README rule 1).
    const status = spec.statusColumn === null ? null : str(cells[spec.statusColumn] ?? null);
    const markedByStatus = status !== null && spec.verifiedValues.includes(status);
    const verifiedAt = str(cells['verified_at'] ?? null);
    if (markedByStatus || verifiedAt !== null) {
      const source = spec.sourceColumns.find((s) => str(cells[s] ?? null) !== null);
      const marker = markedByStatus ? `${spec.statusColumn} ${status}` : `verified_at ${verifiedAt}`;
      if (spec.sourceColumns.length === 0) {
        fail(`marked verified (${marker}), but ${spec.template} has no source column: no source, no row (templates README rule 1)`);
        continue;
      }
      if (source === undefined || verifiedAt === null) {
        fail(`marked verified (${marker}) without ${source === undefined ? `a source in ${spec.sourceColumns.join(' or ')}` : 'a verified_at date'}: no source, no row (templates README rule 1)`);
        continue;
      }
      // Review D-2: a row the planner treats as verified (a VERIFIED or ACTIVE status), and any hospital document
      // column, needs a source that is a document, URL or email. A VERIFY reference row may cite research text: it is
      // shown with [VERIFY] and never treated as verified.
      if ((markedByStatus || source === 'source_document') && !isSourceReference(str(cells[source] ?? null) as string)) {
        fail(`marked verified (${marker}), but ${source} is not a document, URL or email: no source, no row (templates README rule 1)`);
        continue;
      }
    }

    const row = spec.build(cells, ctx, fail);
    if (row === null || errors.length > before) continue;
    // Review X-5 (contracts v1.5.2 §5.2 rule 4, CandidateSet.v1): a record whose shown text holds a bracket character
    // never enters the seed; the plan copies these strings into code-rendered text and chat replies.
    const badText = RECORD_TEXT_FIELDS.filter((f) => badRecordText(row[f]));
    if (badText.length > 0) {
      fail(`${badText.join(', ')} holds a bracket character (contracts v1.5.2 section 5.2 rule 4): no such record enters`);
      continue;
    }
    const key = String(row[spec.key]);
    if (keys.has(key)) {
      fail(`duplicate ${spec.key} ${key}`);
      continue;
    }
    keys.add(key);
    file.rows.push({ ...row, synthetic: true });
  }
  return { file, errors };
}

/**
 * Converts every template, in dependency order (hubs before countries, hospitals before
 * protocols, partners before rate cards). `texts` maps template file names to contents;
 * a missing template is an error.
 */
export function convertTemplates(texts: ReadonlyMap<string, string>): { files: SeedFile[]; errors: string[] } {
  const ctx = newContext();
  const files: SeedFile[] = [];
  const errors: string[] = [];
  for (const spec of TABLE_SPECS) {
    const text = texts.get(spec.template);
    if (text === undefined) {
      errors.push(`${spec.template}: template not found`);
      continue;
    }
    const out = convertTable(spec, text, ctx);
    files.push(out.file);
    errors.push(...out.errors);
  }
  return { files, errors };
}

/** The JSON text written for a seed file (stable: 2-space indent, trailing newline). */
export function serialiseSeed(file: SeedFile): string {
  return `${JSON.stringify(file, null, 2)}\n`;
}
