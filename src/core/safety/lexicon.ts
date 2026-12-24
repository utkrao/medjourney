// Lexicon compiler (WP-06; contracts/v1.5.3/safety/lexicons.v0.json, lexicon 0.3.0 (unchanged since v1.3)).
//
// - The caller passes the parsed lexicon (src/core does no I/O). compileLexicon checks
//   its shape and compiles every entry once. Anything unexpected throws a
//   LexiconError: an unknown category, kind or status, or a regex that does not
//   compile. A lexicon change can't be silently half-applied.
// - Status: UNREVIEWED entries are used (development and evals); PLACEHOLDER entries
//   are skipped (matching.status_values). The lexicon stays UNREVIEWED until the
//   clinical and Bengali reviews are recorded in its `review` block (FA-8);
//   `reviewed` below reports that, and every screen result carries it.
// - Phrase entries match with Unicode-aware edges: no letter or digit immediately
//   before or after (matching.phrase_match; never JavaScript \b). Regex entries compile
//   with the `u` flag plus `i` where listed (matching.regex_flavour).

export const INPUT_CATEGORIES = ['emergency', 'clinical_question', 'health_detail', 'guarantee_request', 'other_person_data', 'injection_markers'] as const;
export const OUTPUT_CATEGORIES = ['forbidden_claims', 'clinical_recommendation', 'number_words'] as const;
export const REDACTION_CLASSES = ['DOCUMENT_NUMBER', 'CONTACT', 'NAME'] as const;

export type InputCategory = (typeof INPUT_CATEGORIES)[number];
export type OutputCategory = (typeof OUTPUT_CATEGORIES)[number];
export type Category = InputCategory | OutputCategory;
export type RedactionClass = (typeof REDACTION_CLASSES)[number];

/** One entry of a lexicon category, as stored in lexicons.v0.json. */
export type LexiconEntry = {
  id: string;
  kind: 'phrase' | 'regex';
  lang?: string;
  status: string;
  value: string;
  flags?: string;
  note?: string;
};

export type LexiconCategory = {
  applies_to: string;
  action: string;
  notice_code: string | null;
  entries: LexiconEntry[];
};

/** One redaction pattern, as stored in lexicons.v0.json `redaction_patterns.entries`. */
export type RedactionEntry = {
  id: string;
  class: string;
  kind: string;
  flags: string;
  replace_group: number;
  replacement: string;
  status: string;
  value: string;
  use_stop_words?: boolean;
  min_digits?: number;
  max_digits?: number;
};

/** The parts of lexicons.v0.json that code reads. */
export type Lexicon = {
  lexicon_version: string;
  contracts_version: string;
  status: string;
  review: { clinical_advisor: { reviewed: boolean }; bengali_reviewer: { reviewed: boolean } };
  matching: { name_stop_words: string[] };
  categories: Record<string, LexiconCategory>;
  redaction_patterns: { entries: RedactionEntry[] };
};

export type Matcher = {
  id: string;
  /** `en`, `bn`, or `any` when the entry has no language. */
  lang: string;
  /** Non-global regex for a yes/no test. */
  test: RegExp;
  /** Global regex with match indices, for finding and removing every match. */
  all: RegExp;
};

export type CompiledRedaction = {
  id: string;
  class: RedactionClass;
  re: RegExp;
  group: number;
  replacement: string;
  useStopWords: boolean;
  minDigits: number | null;
  maxDigits: number | null;
};

export type CompiledLexicon = {
  version: string;
  contractsVersion: string;
  /** True only when both the clinical and the Bengali review are recorded (FA-8). */
  reviewed: boolean;
  categories: Readonly<Record<Category, readonly Matcher[]>>;
  /** Category notice codes (e.g. emergency → EMERGENCY); null for log-only and output categories. */
  noticeCodes: Readonly<Record<Category, string | null>>;
  redaction: readonly CompiledRedaction[];
  stopWords: ReadonlySet<string>;
};

/** A lexicon that can't be compiled safely. Thrown by compileLexicon. */
export class LexiconError extends Error {
  override name = 'LexiconError';
}

// matching.status_values defines exactly these two. A new status (e.g. after the FA-8 reviews)
// is a deliberate code change here, never silently accepted.
const USED_STATUSES: ReadonlySet<string> = new Set(['UNREVIEWED']);
const SKIPPED_STATUSES: ReadonlySet<string> = new Set(['PLACEHOLDER']);
const EDGE = '[\\p{L}\\p{N}]';

/** Escapes regex syntax in a literal phrase. A space matches any whitespace run. */
function phraseSource(phrase: string): string {
  return phrase
    .trim()
    .replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
    .replace(/\s+/g, '\\s+');
}

function compileEntry(category: string, e: LexiconEntry): Matcher | null {
  if (SKIPPED_STATUSES.has(e.status)) return null;
  if (!USED_STATUSES.has(e.status)) throw new LexiconError(`${category}/${e.id}: unknown status ${JSON.stringify(e.status)}`);
  let source: string;
  let flags: string;
  if (e.kind === 'phrase') {
    source = `(?<!${EDGE})${phraseSource(e.value)}(?!${EDGE})`;
    flags = 'iu';
  } else if (e.kind === 'regex') {
    source = e.value;
    flags = (e.flags ?? '').includes('i') ? 'iu' : 'u';
  } else {
    throw new LexiconError(`${category}/${e.id}: unknown kind ${JSON.stringify(e.kind)}`);
  }
  try {
    return { id: e.id, lang: e.lang ?? 'any', test: new RegExp(source, flags), all: new RegExp(source, `${flags}gd`) };
  } catch (err) {
    throw new LexiconError(`${category}/${e.id}: regex does not compile with flags ${flags}: ${(err as Error).message}`);
  }
}

function compileRedaction(e: RedactionEntry): CompiledRedaction | null {
  if (SKIPPED_STATUSES.has(e.status)) return null;
  if (!USED_STATUSES.has(e.status)) throw new LexiconError(`redaction/${e.id}: unknown status ${JSON.stringify(e.status)}`);
  if (e.kind !== 'regex') throw new LexiconError(`redaction/${e.id}: only regex entries are supported`);
  if (!(REDACTION_CLASSES as readonly string[]).includes(e.class)) throw new LexiconError(`redaction/${e.id}: unknown class ${JSON.stringify(e.class)}`);
  if (!Number.isInteger(e.replace_group) || e.replace_group < 0) throw new LexiconError(`redaction/${e.id}: replace_group must be a non-negative integer`);
  const flags = `gdu${e.flags.includes('i') ? 'i' : ''}`;
  let re: RegExp;
  try {
    re = new RegExp(e.value, flags);
  } catch (err) {
    throw new LexiconError(`redaction/${e.id}: regex does not compile with flags ${flags}: ${(err as Error).message}`);
  }
  return {
    id: e.id,
    class: e.class as RedactionClass,
    re,
    group: e.replace_group,
    replacement: e.replacement,
    useStopWords: e.use_stop_words === true,
    minDigits: e.min_digits ?? null,
    maxDigits: e.max_digits ?? null,
  };
}

/** Checks and compiles a parsed lexicon. Throws a LexiconError on anything unexpected. */
export function compileLexicon(lexicon: Lexicon): CompiledLexicon {
  const categories = {} as Record<Category, Matcher[]>;
  const noticeCodes = {} as Record<Category, string | null>;
  const known = [...INPUT_CATEGORIES, ...OUTPUT_CATEGORIES] as readonly string[];
  for (const name of Object.keys(lexicon.categories)) {
    if (!known.includes(name)) throw new LexiconError(`unknown category ${JSON.stringify(name)}`);
  }
  for (const name of known as readonly Category[]) {
    const cat = lexicon.categories[name];
    if (cat === undefined || !Array.isArray(cat.entries)) throw new LexiconError(`category ${name} is missing`);
    const ids = new Set<string>();
    categories[name] = [];
    for (const e of cat.entries) {
      if (ids.has(e.id)) throw new LexiconError(`${name}/${e.id}: duplicate entry ID`);
      ids.add(e.id);
      const m = compileEntry(name, e);
      if (m !== null) categories[name].push(m);
    }
    noticeCodes[name] = cat.notice_code ?? null;
  }
  const redaction: CompiledRedaction[] = [];
  for (const e of lexicon.redaction_patterns.entries) {
    const r = compileRedaction(e);
    if (r !== null) redaction.push(r);
  }
  return {
    version: lexicon.lexicon_version,
    contractsVersion: lexicon.contracts_version,
    reviewed: lexicon.review.clinical_advisor.reviewed === true && lexicon.review.bengali_reviewer.reviewed === true,
    categories,
    noticeCodes,
    redaction,
    stopWords: new Set(lexicon.matching.name_stop_words.map((w) => w.toLowerCase())),
  };
}

/** Which languages' entries apply: input screens use every entry; output checks use English, plus Bengali for a Bengali run. */
export type LanguageScope = 'all' | 'en' | 'bn';

function inScope(m: Matcher, scope: LanguageScope): boolean {
  if (scope === 'all' || m.lang === 'any' || m.lang === 'en') return true;
  return m.lang === scope;
}

/** IDs of the entries of a category that match `text` (already normalised by the caller). */
export function matchCategory(lexicon: CompiledLexicon, category: Category, text: string, scope: LanguageScope = 'all'): string[] {
  return lexicon.categories[category].filter((m) => inScope(m, scope) && m.test.test(text)).map((m) => m.id);
}

/** Removes every match of a category's entries from `text`. Returns the new text and how many matches were removed. */
export function removeCategoryMatches(lexicon: CompiledLexicon, category: Category, text: string): { text: string; removed: number } {
  let out = text;
  let removed = 0;
  for (const m of lexicon.categories[category]) {
    out = out.replace(m.all, () => {
      removed++;
      return ' ';
    });
  }
  return { text: out.replace(/\s+/gu, ' ').trim(), removed };
}
