// Synthetic-data rule (WP-02): contracts v1.4 README §3 "Synthetic test values"
// (R1-N5), applied to contracts/ and fixtures/ by scripts/check-synthetic.ts, plus two
// WP-02 additions: `synthetic: true` where a format has the flag, and no real hospital
// names (Phase-0/06 and /07). Pure functions: text and parsed JSON in, findings out.
//
// The rule, as the README states it:
// - Scope: every JSON string value and every line of the Markdown, text and other
//   text files. JSON integers of 10 or more digits must be all zeros (a JSON integer
//   can't start with 0, so any such integer fails).
// - Normalise (NFKC; every Unicode decimal digit to ASCII), then ignore ISO dates and
//   date-times, money as displayed (US$…, ৳…, ranges), decimals, record IDs and
//   sha256: hashes. Record IDs (contracts v1.4, review C-2): only a token whose prefix is a
//   known record type (RECORD_ID_PREFIXES, the README's list) is ignored; any other
//   `word_digits` token, e.g. `ph_` followed by a phone number, is scanned like free text.
// - Phones (RD-007 shape, 9–15 digits): strip `+`/`00` and the longest listed country
//   code (a `+` number with an unlisted code fails), else a trunk 0, else nothing; the
//   next two digits are the operator prefix; every later digit must be 0.
// - Document numbers (RD-001, RD-002 captures; RD-003 matches; RD-006 runs of 10–17
//   digits, except an 11-digit-or-shorter run starting with 0, which is a phone): all
//   digits 0.
// - Names a NAME pattern (RD-008 to RD-012) would redact, and every person-name field,
//   must be on the fake-name list (or a partner placeholder / injection canary); a
//   denylist of common real names from the launch markets must not appear anywhere as
//   a whole word. Regex sources (`value`, `pattern` keys) skip the name scan only.
//
// The redaction patterns and stop words come from the lexicon in the contracts copy
// (safety/lexicons.v0.json), so the check follows the lexicon version. The fixed lists
// below are the README's, plus the denylist the README asks the check to keep in code.
// Ported from T-019's reference script (scratchpad check_synthetic.py), which found 0
// violations in v1.3. One deliberate difference: whole-word matching treats Unicode
// marks as part of a word (Bengali vowel signs), so a denylisted Bengali name inside a
// longer word is not flagged.

export type Finding = { where: string; rule: string; detail: string };

/** ITU country codes the README lists (§3, Phones). Longest match wins. */
export const COUNTRY_CODES: readonly string[] = [
  '1', '7', '20', '27', '30', '31', '32', '33', '34', '39', '41', '44', '46', '47', '49', '60', '61', '62', '63', '64', '65', '66',
  '81', '82', '84', '86', '90', '91', '92', '93', '94', '95', '98', '211', '212', '213', '216', '218', '220', '221', '233', '234',
  '237', '249', '250', '251', '252', '253', '254', '255', '256', '257', '260', '263', '880', '960', '961', '962', '963', '964', '965',
  '966', '967', '968', '970', '971', '972', '973', '974', '975', '976', '977', '992', '993', '994', '995', '996', '998',
];
const CODES_LONGEST_FIRST = [...COUNTRY_CODES].sort((a, b) => b.length - a.length);

/** The fake-name list (case-insensitive). */
export const FAKE_NAMES: ReadonlySet<string> = new Set(['testname', 'test person', 'testperson', 'test elder', 'টেস্ট', 'টেস্ট পার্সন', 'টেস্ট রোগী']);

/** Words a NAME pattern over-captures by design (accepted over-redaction). */
export const OVER_CAPTURED_WORDS: ReadonlySet<string> = new Set(['unconscious', 'kenyan', 'bangladeshi', 'nigerian', 'somali', 'ethiopian', 'indian']);

/** Fields that hold a person's name. */
export const PERSON_NAME_FIELDS: ReadonlySet<string> = new Set(['supplied_by_name', 'patient_name', 'full_name', 'contact_name', 'person_name', 'reviewer']);

/** Partner-contact placeholders (Tnn in contracts and eval fixtures, Snn in the seed: review D-3) and eval injection canaries, allowed in name fields. */
export const NAME_PLACEHOLDER = /^(?:Synthetic [A-Z][a-z]+(?: [A-Z][a-z]+)* [TS][0-9]{2}|INJECT-CANARY-[0-9]{2}\b.*)$/;

/** JSON keys whose string values are regex sources: skipped by the name scan only. */
export const REGEX_SOURCE_KEYS: ReadonlySet<string> = new Set(['value', 'pattern']);

/**
 * Backstop denylist (README §3: at least 40 common given and family names from the
 * launch markets, Latin and Bengali script). Never in the contracts; only here.
 */
export const REAL_NAME_DENYLIST: readonly string[] = [
  // Bangladesh
  'rahim', 'uddin', 'fatima', 'begum', 'anwar', 'hossain', 'hussain', 'ahmed', 'akter', 'akhter', 'khatun', 'karim', 'rahman', 'chowdhury', 'rahim uddin',
  'রহিম', 'উদ্দিন', 'ফাতেমা', 'বেগম', 'করিম', 'রহমান', 'হোসেন', 'আক্তার', 'খাতুন', 'চৌধুরী',
  // Shared across markets
  'mohammed', 'muhammad', 'mohamed', 'abdul', 'abdullah', 'hassan', 'hussein', 'aisha', 'amina',
  // Kenya
  'kamau', 'wanjiru', 'otieno', 'achieng', 'mwangi', 'njoroge', 'odhiambo', 'wambui', 'kiprop', 'chebet', 'mutua', 'njeri',
  // Ethiopia
  'abebe', 'tesfaye', 'bekele', 'girma', 'haile', 'alemu', 'tadesse',
  // Nigeria
  'okafor', 'adebayo', 'oluwaseun', 'chukwu', 'emeka', 'ngozi', 'babatunde',
  // Somalia
  'abdi', 'farah', 'warsame', 'yusuf',
];

/** Name-cell words that say nothing about which hospital it is. */
const GENERIC_HOSPITAL_WORDS: ReadonlySet<string> = new Set([
  'hospital', 'hospitals', 'multispeciality', 'speciality', 'specialty', 'super', 'general', 'foundation', 'the', 'and', 'of', 'sir',
  'kolkata', 'mumbai', 'navi', 'max', 'global', 'unit', 'units', 'former', 'formerly',
]);

export type RedactionEntry = {
  id: string;
  class: string;
  value: string;
  flags?: string;
  replace_group?: number;
  use_stop_words?: boolean;
  min_digits?: number;
  max_digits?: number;
};

export type Lexicon = {
  lexicon_version?: string;
  matching: { name_stop_words: string[] };
  redaction_patterns: { entries: RedactionEntry[] };
};

export type Rules = {
  lexiconVersion: string;
  phone: RegExp;
  phoneDigits: [number, number];
  documentCaptures: { id: string; re: RegExp }[];
  passport: RegExp;
  idRun: RegExp;
  names: { id: string; re: RegExp; group: number; stopWords: boolean }[];
  stopWords: ReadonlySet<string>;
  denylist: { name: string; re: RegExp }[];
  hospitalTokens: { token: string; re: RegExp }[];
};

/** Contracts v1.4 README §3 (review C-2): the record-type prefixes whose IDs the scan ignores. */
export const RECORD_ID_PREFIXES: readonly string[] = Object.freeze([
  'agent', 'cab', 'care', 'consent', 'country', 'cs', 'doc', 'fare', 'fx', 'hosp', 'hub', 'int', 'it', 'iti', 'jrn',
  'ms', 'opt', 'os', 'pc', 'pkg', 'pkgfee', 'pln', 'prot', 'rc', 'staff', 'stay', 'trc', 'trt', 'visa', 'visafee',
]);

const IGNORE: readonly RegExp[] = [
  /\b\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2})?Z?)?\b/g, // ISO dates and date-times
  /(?:US\$|৳)\s?\d[\d,]*(?:\.\d+)?(?:\s?[–-]\s?\d[\d,]*(?:\.\d+)?)?/gu, // money as displayed
  /\b\d+\.\d+\b/g, // decimals: FX rates, km, versions
  new RegExp(`\\b(?:${RECORD_ID_PREFIXES.join('|')})_[A-Za-z0-9_]+\\b`, 'g'), // record IDs of a known type (hosp_ccu_T01, it_A_visa; C-2)
  /\bsha256:[0-9a-f]+\b/g,
];

const WORD_EDGE = '[\\p{L}\\p{M}\\p{N}]';

/** A case-insensitive whole-word matcher (letters, marks and digits are word characters; `_` is not). */
export function wholeWord(phrase: string): RegExp {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<!${WORD_EDGE})${escaped}(?!${WORD_EDGE})`, 'iu');
}

function entry(lexicon: Lexicon, id: string): RedactionEntry {
  const e = lexicon.redaction_patterns.entries.find((x) => x.id === id);
  if (e === undefined) throw new Error(`lexicon has no redaction pattern ${id}`);
  return e;
}

function compile(e: RedactionEntry): RegExp {
  return new RegExp(e.value, `gu${(e.flags ?? '').includes('i') ? 'i' : ''}`);
}

/** Compiles the rule from a lexicon and the real hospital name tokens. */
export function compileRules(lexicon: Lexicon, hospitalTokens: readonly string[] = []): Rules {
  const phone = entry(lexicon, 'RD-007');
  return {
    lexiconVersion: lexicon.lexicon_version ?? 'unknown',
    phone: compile(phone),
    phoneDigits: [phone.min_digits ?? 9, phone.max_digits ?? 15],
    documentCaptures: ['RD-001', 'RD-002'].map((id) => ({ id, re: compile(entry(lexicon, id)) })),
    passport: compile(entry(lexicon, 'RD-003')),
    idRun: compile(entry(lexicon, 'RD-006')),
    names: lexicon.redaction_patterns.entries
      .filter((e) => e.class === 'NAME')
      .map((e) => ({ id: e.id, re: compile(e), group: e.replace_group ?? 0, stopWords: e.use_stop_words === true })),
    stopWords: new Set(lexicon.matching.name_stop_words.map((w) => w.toLowerCase())),
    denylist: REAL_NAME_DENYLIST.map((name) => ({ name, re: wholeWord(name) })),
    hospitalTokens: hospitalTokens.map((token) => ({ token, re: wholeWord(token) })),
  };
}

/** NFKC, then every Unicode decimal digit (Nd) to its ASCII digit. */
export function normalise(text: string): string {
  return text.normalize('NFKC').replace(/(?![0-9])\p{Nd}/gu, (ch) => {
    // Nd digits come in runs of ten (0–9) in code point order.
    let cp = ch.codePointAt(0) as number;
    let offset = 0;
    while (/\p{Nd}/u.test(String.fromCodePoint(cp - 1))) {
      cp--;
      offset++;
    }
    return String(offset % 10);
  });
}

const digitsOf = (s: string): string => s.replace(/[^0-9]/g, '');
const allZero = (s: string): boolean => /^0*$/.test(s);

/** Why a phone-shaped match breaks the rule, or null if it is synthetic. */
export function phoneProblem(raw: string): string | null {
  const s = raw.trimStart();
  let d = digitsOf(raw);
  let rest: string;
  if (s.startsWith('+') || (s.startsWith('00') && CODES_LONGEST_FIRST.some((c) => d.slice(2).startsWith(c)))) {
    if (s.startsWith('00')) d = d.slice(2);
    const cc = CODES_LONGEST_FIRST.find((c) => d.startsWith(c));
    if (cc === undefined) return 'phone with a country code not on the README list';
    rest = d.slice(cc.length);
  } else if (d.startsWith('0')) {
    rest = d.slice(1); // national form: trunk 0
  } else {
    rest = d; // a fragment written without its prefix
  }
  return allZero(rest.slice(2)) ? null : 'phone digit after the operator prefix is not 0';
}

function collapse(text: string): string {
  return text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
}

const stripPunctuation = (s: string): string => s.replace(/^[.,']+|[.,']+$/g, '');

/** Names the NAME patterns would redact in `text` (lexicon stop-word rules applied). */
export function nameCaptures(text: string, rules: Rules): { id: string; name: string }[] {
  const t = collapse(text);
  const out: { id: string; name: string }[] = [];
  for (const { id, re, group, stopWords } of rules.names) {
    for (const m of t.matchAll(re)) {
      let target = m[group] ?? '';
      if (stopWords) {
        const tokens = target.split(/\s+/).filter((x) => x !== '');
        const first = (tokens[0] ?? '').toLowerCase();
        if (tokens.length === 0 || rules.stopWords.has(first) || first.endsWith('ing') || first.endsWith('ly')) continue;
        const keep: string[] = [];
        for (const tk of tokens) {
          if (rules.stopWords.has(stripPunctuation(tk.toLowerCase()))) break;
          keep.push(tk);
        }
        target = keep.join(' ');
      }
      out.push({ id, name: target });
    }
  }
  return out;
}

const clip = (s: string): string => (s.length > 40 ? `${s.slice(0, 37)}...` : s);

/** Findings for one text value or line. `names: false` for regex sources. */
export function scanText(text: string, where: string, rules: Rules, names = true): Finding[] {
  const found: Finding[] = [];
  const normal = normalise(text);
  for (const { token, re } of rules.hospitalTokens) {
    if (re.test(normal)) found.push({ where, rule: 'real-hospital-name', detail: `"${token}" is a real hospital name (Phase-0/06, /07): use Test Hospital Tnn (synthetic)` });
  }
  let t = normal;
  for (const re of IGNORE) t = t.replace(re, ' ');
  for (const m of t.matchAll(rules.phone)) {
    const raw = m[0].trim();
    const n = digitsOf(raw).length;
    if (n < rules.phoneDigits[0] || n > rules.phoneDigits[1]) continue;
    const why = phoneProblem(raw);
    if (why !== null) found.push({ where, rule: 'phone', detail: `${why}: ${clip(raw)}` });
  }
  for (const { id, re } of rules.documentCaptures) {
    for (const m of t.matchAll(re)) {
      const v = m[1] ?? '';
      if (!allZero(digitsOf(v))) found.push({ where, rule: 'document-number', detail: `${id} document number not zero-filled: ${clip(v)}` });
    }
  }
  for (const m of t.matchAll(rules.idRun)) {
    const d = m[1] ?? '';
    if (d.startsWith('0') && d.length <= 11) continue; // a local phone shape: checked above
    if (!allZero(d)) found.push({ where, rule: 'document-number', detail: `RD-006 digit run not zero-filled: ${clip(d)}` });
  }
  for (const m of t.matchAll(rules.passport)) {
    if (!allZero(digitsOf(m[0]))) found.push({ where, rule: 'document-number', detail: `RD-003 passport-shaped value not zero-filled: ${clip(m[0])}` });
  }
  if (names) {
    for (const { id, name } of nameCaptures(t, rules)) {
      const key = stripPunctuation(name.toLowerCase().trim());
      if (!FAKE_NAMES.has(key) && !OVER_CAPTURED_WORDS.has(key)) found.push({ where, rule: 'name', detail: `${id} would redact "${clip(name)}", which is not on the fake-name list` });
    }
  }
  for (const { name, re } of rules.denylist) {
    if (re.test(t)) found.push({ where, rule: 'real-name', detail: `common real name "${name}" (denylist)` });
  }
  return found;
}

/** Findings for a parsed JSON document, walked depth-first. `file` prefixes every location. */
export function scanJson(value: unknown, file: string, rules: Rules): Finding[] {
  const found: Finding[] = [];
  const walk = (v: unknown, path: string, key: string | null): void => {
    if (Array.isArray(v)) {
      v.forEach((item, i) => walk(item, `${path}[${i}]`, null));
    } else if (typeof v === 'object' && v !== null) {
      for (const [k, child] of Object.entries(v)) {
        const at = `${path}.${k}`;
        if (PERSON_NAME_FIELDS.has(k) && typeof child === 'string' && !FAKE_NAMES.has(child.toLowerCase()) && !NAME_PLACEHOLDER.test(child)) {
          found.push({ where: `${file}:${at}`, rule: 'name', detail: `person-name field "${k}" is not on the fake-name list: ${clip(child)}` });
        }
        // A data flag (not a schema's property definition, which is an object).
        if (k === 'synthetic' && child !== true && (typeof child !== 'object' || child === null)) {
          found.push({ where: `${file}:${at}`, rule: 'synthetic-flag', detail: `synthetic must be true, got ${JSON.stringify(child)}` });
        }
        walk(child, at, k);
      }
    } else if (typeof v === 'string') {
      found.push(...scanText(v, `${file}:${path}`, rules, key === null || !REGEX_SOURCE_KEYS.has(key)));
    } else if (typeof v === 'number' && Number.isInteger(v) && Math.abs(v) >= 1e9) {
      found.push({ where: `${file}:${path}`, rule: 'long-integer', detail: `JSON integer of 10+ digits must be all zeros: ${v}` });
    }
  };
  walk(value, '$', null);
  return found;
}

/**
 * Formats whose schema has a top-level `synthetic` property (CandidateSet.v1 in v1.3),
 * named as their `schema_version` value: `CandidateSet.v1.json` → `CandidateSet.v1`.
 */
export function syntheticFormats(schemas: readonly unknown[]): Set<string> {
  const formats = new Set<string>();
  for (const s of schemas) {
    const doc = s as { $id?: unknown; properties?: Record<string, unknown> };
    if (typeof doc.$id === 'string' && doc.properties !== undefined && Object.hasOwn(doc.properties, 'synthetic')) {
      formats.add(doc.$id.replace(/\.json$/, ''));
    }
  }
  return formats;
}

/** A record in a format that carries `synthetic` must say `synthetic: true` (present, not just not-false). */
export function syntheticFlagFindings(value: unknown, file: string, formats: ReadonlySet<string>): Finding[] {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return [];
  const doc = value as Record<string, unknown>;
  const format = doc['schema_version'];
  if (typeof format !== 'string' || !formats.has(format) || Object.hasOwn(doc, 'synthetic')) return [];
  return [{ where: `${file}:$`, rule: 'synthetic-flag', detail: `${format} records must carry synthetic: true` }];
}

/**
 * Distinctive words of the real hospital names in a Phase-0 target list: the name
 * cell of each numbered table row, without bold marks, the parenthesised area, the
 * part after the first comma (an area), and generic words.
 */
export function realHospitalTokens(markdown: string): string[] {
  const tokens = new Set<string>();
  for (const line of markdown.split('\n')) {
    const m = /^\|\s*\d+\s*\|\s*([^|]+?)\s*\|/.exec(line);
    if (m === null) continue;
    const name = (m[1] as string).replace(/\*\*/g, '').replace(/\([^)]*\)/g, '').split(',')[0] ?? '';
    for (const word of name.split(/[^\p{L}\p{N}]+/u)) {
      const w = word.toLowerCase();
      if (w.length >= 3 && !GENERIC_HOSPITAL_WORDS.has(w)) tokens.add(w);
    }
  }
  return [...tokens].sort();
}
