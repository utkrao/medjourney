// Static SQL reader for the WP-11 migration tests (T-024). No database: nothing can run
// SQL until WP-14, so this reads the migration files just far enough to check order,
// foreign keys, up/down symmetry and the append-only triggers.
//
// Closed list, like the WP-02 contract checker: it recognises exactly the statement forms
// the migrations use and reports anything else as `unknown`, so a new form fails the test
// instead of being skipped. It assumes the house style of db/migrations: lower-case,
// unquoted identifiers, one object per statement.

export type Column = {
  name: string;
  type: string;
  notNull: boolean;
  hasDefault: boolean;
  generated: boolean;
  references: string | null;
};

export type Constraint = {
  name: string | null;
  kind: 'check' | 'foreign-key' | 'unique' | 'primary-key';
  columns: string[];
  references: string | null;
  /** The constraint text after its name, lower case, string literals restored. */
  body: string;
};

export type Statement =
  | { kind: 'create-type'; name: string; values: string[] }
  | { kind: 'create-function'; name: string }
  | { kind: 'create-table'; name: string; columns: Column[]; constraints: Constraint[] }
  | { kind: 'create-index'; name: string; table: string; unique: boolean; columns: string; where: string | null }
  | { kind: 'create-trigger'; name: string; table: string; timing: string; events: string[]; level: 'row' | 'statement'; fn: string }
  | { kind: 'add-constraint'; table: string; constraint: Constraint }
  | { kind: 'drop-constraint'; table: string; name: string }
  | { kind: 'comment'; target: 'table' | 'column' | 'function'; name: string; text: string }
  | { kind: 'drop'; object: 'table' | 'type' | 'function' | 'index'; name: string }
  | { kind: 'unknown'; text: string };

/** A statement as written: `code` is lower case with comments removed and every string
 * literal or dollar-quoted body replaced by the placeholder `'@<n>'`; `strings` holds the
 * literals in order (see `restore`). */
export type RawStatement = { code: string; strings: string[]; line: number };

/** Splits SQL into statements on top-level semicolons, removing comments. */
export function splitStatements(sql: string): RawStatement[] {
  const out: RawStatement[] = [];
  let code = '';
  let strings: string[] = [];
  let line = 1;
  let startLine = 1;
  let i = 0;
  const flush = (): void => {
    const c = code.replace(/\s+/g, ' ').trim();
    if (c !== '') out.push({ code: c, strings, line: startLine });
    code = '';
    strings = [];
  };
  while (i < sql.length) {
    const ch = sql[i] as string;
    const next = sql[i + 1];
    if (code.trim() === '' && !/\s/.test(ch) && !(ch === '-' && next === '-') && !(ch === '/' && next === '*')) startLine = line;
    if (ch === '\n') line++;
    if (ch === '-' && next === '-') {
      while (i < sql.length && sql[i] !== '\n') i++;
      code += ' ';
      continue;
    }
    if (ch === '/' && next === '*') {
      let depth = 0;
      do {
        if (sql[i] === '/' && sql[i + 1] === '*') {
          depth++;
          i += 2;
        } else if (sql[i] === '*' && sql[i + 1] === '/') {
          depth--;
          i += 2;
        } else {
          if (sql[i] === '\n') line++;
          i++;
        }
      } while (depth > 0 && i < sql.length);
      if (depth > 0) throw new SyntaxError(`unterminated block comment at line ${line}`);
      code += ' ';
      continue;
    }
    if (ch === "'") {
      let value = '';
      i++;
      for (;;) {
        if (i >= sql.length) throw new SyntaxError(`unterminated string at line ${line}`);
        if (sql[i] === "'" && sql[i + 1] === "'") {
          value += "'";
          i += 2;
        } else if (sql[i] === "'") {
          i++;
          break;
        } else {
          if (sql[i] === '\n') line++;
          value += sql[i];
          i++;
        }
      }
      code += `'@${strings.length}'`;
      strings.push(value);
      continue;
    }
    if (ch === '"') throw new SyntaxError(`quoted identifier at line ${line}: the migrations use unquoted lower-case names`);
    const dollar = ch === '$' ? /^\$([A-Za-z_][A-Za-z0-9_]*)?\$/.exec(sql.slice(i)) : null;
    if (dollar !== null) {
      const tag = dollar[0];
      const end = sql.indexOf(tag, i + tag.length);
      if (end < 0) throw new SyntaxError(`unterminated dollar-quoted body at line ${line}`);
      const body = sql.slice(i + tag.length, end);
      line += body.split('\n').length - 1;
      code += `'@${strings.length}'`;
      strings.push(body);
      i = end + tag.length;
      continue;
    }
    if (ch === ';') {
      flush();
      i++;
      continue;
    }
    code += ch.toLowerCase();
    i++;
  }
  flush();
  return out;
}

/** Puts the string literals back into `text` (lower case, quotes doubled as in SQL). */
export function restore(text: string, strings: readonly string[]): string {
  return text.replace(/'@([0-9]+)'/g, (_, n: string) => `'${(strings[Number(n)] ?? '').toLowerCase().replace(/'/g, "''")}'`);
}

/** Splits `text` on commas that are not inside parentheses. */
export function splitTopLevel(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of text) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      parts.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim() !== '') parts.push(cur.trim());
  return parts;
}

/** The text inside the parentheses that open at `open` (an index of '('), and the index after the close. */
export function balanced(text: string, open: number): { inner: string; end: number } {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '(') depth++;
    if (text[i] === ')') {
      depth--;
      if (depth === 0) return { inner: text.slice(open + 1, i), end: i + 1 };
    }
  }
  throw new SyntaxError(`unbalanced parentheses in: ${text.slice(open, open + 60)}`);
}

const NAME = '[a-z_][a-z0-9_]*';
const COLUMN_KEYWORDS = new Set(['not', 'null', 'default', 'primary', 'references', 'check', 'unique', 'constraint', 'generated', 'collate']);

const names = (list: string): string[] => list.split(',').map((s) => s.trim()).filter((s) => s !== '');

function parseConstraint(text: string, strings: readonly string[]): Constraint | null {
  const m = new RegExp(`^(?:constraint (${NAME}) )?(.*)$`).exec(text) as RegExpExecArray;
  const name = m[1] ?? null;
  const body = restore(m[2] as string, strings);
  let k: RegExpExecArray | null;
  if ((k = new RegExp(`^foreign key \\(([^)]*)\\) references (${NAME})`).exec(body)) !== null) {
    return { name, kind: 'foreign-key', columns: names(k[1] as string), references: k[2] as string, body };
  }
  if ((k = /^primary key \(([^)]*)\)/.exec(body)) !== null) return { name, kind: 'primary-key', columns: names(k[1] as string), references: null, body };
  if ((k = /^unique \(([^)]*)\)/.exec(body)) !== null) return { name, kind: 'unique', columns: names(k[1] as string), references: null, body };
  if (body.startsWith('check ')) return { name, kind: 'check', columns: [], references: null, body };
  return null;
}

function parseColumn(text: string): Column {
  const tokens = text.split(' ');
  const name = tokens[0] as string;
  const typeTokens: string[] = [];
  let i = 1;
  // The type ends at the first constraint keyword; parenthesised parts (numeric(18, 8)) stay with it.
  while (i < tokens.length && !COLUMN_KEYWORDS.has(tokens[i] as string)) typeTokens.push(tokens[i++] as string);
  const rest = tokens.slice(i).join(' ');
  const ref = new RegExp(`(?:^| )references (${NAME})`).exec(rest);
  return {
    name,
    type: typeTokens.join(' '),
    notNull: /(?:^| )not null(?: |$)/.test(rest) || / primary key/.test(` ${rest}`),
    hasDefault: /(?:^| )default /.test(rest),
    generated: /(?:^| )generated always as /.test(rest),
    references: ref === null ? null : (ref[1] as string),
  };
}

/** Recognises one statement (closed list; anything else is `unknown`). */
export function parseStatement(raw: RawStatement): Statement {
  const c = raw.code;
  let m: RegExpExecArray | null;
  if ((m = new RegExp(`^create type (${NAME}) as enum \\((.*)\\)$`).exec(c)) !== null) {
    return { kind: 'create-type', name: m[1] as string, values: [...raw.strings] };
  }
  if ((m = new RegExp(`^create (?:or replace )?function (${NAME})\\(`).exec(c)) !== null) {
    return { kind: 'create-function', name: m[1] as string };
  }
  if ((m = new RegExp(`^create table (${NAME}) \\(`).exec(c)) !== null) {
    const { inner, end } = balanced(c, c.indexOf('('));
    if (c.slice(end).trim() !== '') return { kind: 'unknown', text: c };
    const columns: Column[] = [];
    const constraints: Constraint[] = [];
    for (const part of splitTopLevel(inner)) {
      const constraint = /^(constraint |primary key|unique \(|foreign key|check )/.test(part) ? parseConstraint(part, raw.strings) : null;
      if (constraint !== null) {
        constraints.push(constraint);
        continue;
      }
      const col = parseColumn(part);
      columns.push(col);
      const body = restore(part, raw.strings);
      if (col.references !== null) constraints.push({ name: null, kind: 'foreign-key', columns: [col.name], references: col.references, body });
      if (/ primary key/.test(` ${part}`)) constraints.push({ name: null, kind: 'primary-key', columns: [col.name], references: null, body });
    }
    const pk = constraints.find((k) => k.kind === 'primary-key');
    if (pk !== undefined) for (const col of columns) if (pk.columns.includes(col.name)) col.notNull = true;
    return { kind: 'create-table', name: m[1] as string, columns, constraints };
  }
  if ((m = new RegExp(`^create (unique )?index (${NAME}) on (${NAME}) \\(`).exec(c)) !== null) {
    const { inner, end } = balanced(c, c.indexOf('(', m[0].length - 1));
    const tail = c.slice(end).trim();
    const where = tail === '' ? null : /^where (.+)$/.exec(tail)?.[1] ?? undefined;
    if (where === undefined) return { kind: 'unknown', text: c };
    return { kind: 'create-index', name: m[2] as string, table: m[3] as string, unique: m[1] !== undefined, columns: restore(inner.trim(), raw.strings), where };
  }
  if ((m = new RegExp(`^create trigger (${NAME}) (before|after) ((?:insert|update|delete|truncate)(?: or (?:insert|update|delete|truncate))*) on (${NAME}) for each (row|statement) execute function (${NAME})\\(\\)$`).exec(c)) !== null) {
    return { kind: 'create-trigger', name: m[1] as string, timing: m[2] as string, events: (m[3] as string).split(' or '), table: m[4] as string, level: m[5] as 'row' | 'statement', fn: m[6] as string };
  }
  if ((m = new RegExp(`^alter table (${NAME}) add (constraint ${NAME} .*)$`).exec(c)) !== null) {
    const constraint = parseConstraint(m[2] as string, raw.strings);
    if (constraint === null) return { kind: 'unknown', text: c };
    return { kind: 'add-constraint', table: m[1] as string, constraint };
  }
  if ((m = new RegExp(`^alter table (${NAME}) drop constraint (${NAME})$`).exec(c)) !== null) {
    return { kind: 'drop-constraint', table: m[1] as string, name: m[2] as string };
  }
  if ((m = new RegExp(`^comment on (table|column|function) (${NAME}(?:\\.${NAME})?)(?:\\(\\))? is '@0'$`).exec(c)) !== null && raw.strings.length === 1) {
    return { kind: 'comment', target: m[1] as 'table' | 'column' | 'function', name: m[2] as string, text: raw.strings[0] as string };
  }
  if ((m = new RegExp(`^drop (table|type|index) (${NAME})$`).exec(c)) !== null) {
    return { kind: 'drop', object: m[1] as 'table' | 'type' | 'index', name: m[2] as string };
  }
  if ((m = new RegExp(`^drop function (${NAME})\\(\\)$`).exec(c)) !== null) {
    return { kind: 'drop', object: 'function', name: m[1] as string };
  }
  return { kind: 'unknown', text: c };
}

export function parseSql(sql: string): Statement[] {
  return splitStatements(sql).map(parseStatement);
}

// ---------------------------------------------------------------------------------------
// Schema simulation: apply statements in order and report what a database would reject.

export type Table = { name: string; columns: Column[]; constraints: Constraint[]; comment: string | null };

export type Schema = {
  types: Map<string, string[]>;
  functions: Set<string>;
  tables: Map<string, Table>;
  indexes: Map<string, Extract<Statement, { kind: 'create-index' }>>;
  triggers: Map<string, Extract<Statement, { kind: 'create-trigger' }>>;
  columnComments: Map<string, string>;
};

export function emptySchema(): Schema {
  return { types: new Map(), functions: new Set(), tables: new Map(), indexes: new Map(), triggers: new Map(), columnComments: new Map() };
}

/** Built-in base types the migrations use (lower case, without array brackets or sizes). */
const BUILTIN_TYPES = new Set(['text', 'integer', 'bigint', 'boolean', 'date', 'timestamptz', 'jsonb', 'bytea', 'char', 'numeric']);

/** The base type name of a column type: `char(3)` → char, `item_flag[]` → item_flag. */
export function baseType(type: string): string {
  return type.replace(/\[\]$/, '').replace(/\s*\(.*\)$/, '').trim();
}

/**
 * Applies statements to `schema` (mutated) and returns the problems a database would
 * raise: references to missing tables or types, duplicates, drops that would break a
 * dependant object, and unknown statements. `where` prefixes every message.
 */
export function apply(schema: Schema, statements: readonly Statement[], where: string): string[] {
  const problems: string[] = [];
  const fail = (msg: string): void => {
    problems.push(`${where}: ${msg}`);
  };
  const referrers = (table: string): string[] => {
    const out: string[] = [];
    for (const t of schema.tables.values()) {
      if (t.name === table) continue;
      for (const k of t.constraints) if (k.kind === 'foreign-key' && k.references === table) out.push(`${t.name}${k.name === null ? '' : `.${k.name}`}`);
    }
    return out;
  };
  for (const s of statements) {
    switch (s.kind) {
      case 'create-type':
        if (schema.types.has(s.name)) fail(`type ${s.name} created twice`);
        schema.types.set(s.name, s.values);
        break;
      case 'create-function':
        if (schema.functions.has(s.name)) fail(`function ${s.name} created twice`);
        schema.functions.add(s.name);
        break;
      case 'create-table': {
        if (schema.tables.has(s.name)) fail(`table ${s.name} created twice`);
        for (const col of s.columns) {
          const base = baseType(col.type);
          if (!BUILTIN_TYPES.has(base) && !schema.types.has(base)) fail(`${s.name}.${col.name}: type ${col.type} does not exist yet`);
        }
        for (const k of s.constraints) {
          if (k.kind === 'foreign-key' && k.references !== s.name && !schema.tables.has(k.references as string)) {
            fail(`${s.name}: foreign key to ${k.references} before ${k.references} is created`);
          }
        }
        schema.tables.set(s.name, { name: s.name, columns: s.columns, constraints: [...s.constraints], comment: null });
        break;
      }
      case 'create-index': {
        if (schema.indexes.has(s.name)) fail(`index ${s.name} created twice`);
        if (!schema.tables.has(s.table)) fail(`index ${s.name} on missing table ${s.table}`);
        schema.indexes.set(s.name, s);
        break;
      }
      case 'create-trigger': {
        if (schema.triggers.has(`${s.table}.${s.name}`)) fail(`trigger ${s.name} on ${s.table} created twice`);
        if (!schema.tables.has(s.table)) fail(`trigger ${s.name} on missing table ${s.table}`);
        if (!schema.functions.has(s.fn)) fail(`trigger ${s.name} uses missing function ${s.fn}`);
        schema.triggers.set(`${s.table}.${s.name}`, s);
        break;
      }
      case 'add-constraint': {
        const t = schema.tables.get(s.table);
        if (t === undefined) {
          fail(`constraint on missing table ${s.table}`);
          break;
        }
        if (t.constraints.some((k) => k.name === s.constraint.name)) fail(`${s.table}: constraint ${s.constraint.name} added twice`);
        if (s.constraint.kind === 'foreign-key' && !schema.tables.has(s.constraint.references as string)) {
          fail(`${s.table}: foreign key to ${s.constraint.references} before ${s.constraint.references} is created`);
        }
        t.constraints.push(s.constraint);
        break;
      }
      case 'drop-constraint': {
        const t = schema.tables.get(s.table);
        const at = t?.constraints.findIndex((k) => k.name === s.name) ?? -1;
        if (t === undefined || at < 0) fail(`drop of missing constraint ${s.table}.${s.name}`);
        else t.constraints.splice(at, 1);
        break;
      }
      case 'comment': {
        if (s.target === 'table') {
          const t = schema.tables.get(s.name);
          if (t === undefined) fail(`comment on missing table ${s.name}`);
          else t.comment = s.text;
        } else if (s.target === 'column') {
          const [table, column] = s.name.split('.') as [string, string];
          if (!schema.tables.get(table)?.columns.some((col) => col.name === column)) fail(`comment on missing column ${s.name}`);
          schema.columnComments.set(s.name, s.text);
        } else if (!schema.functions.has(s.name)) {
          fail(`comment on missing function ${s.name}`);
        }
        break;
      }
      case 'drop': {
        if (s.object === 'table') {
          if (!schema.tables.has(s.name)) {
            fail(`drop of missing table ${s.name}`);
            break;
          }
          const deps = referrers(s.name);
          if (deps.length > 0) fail(`drop table ${s.name} while referenced by ${deps.join(', ')}`);
          schema.tables.delete(s.name);
          for (const [key, idx] of schema.indexes) if (idx.table === s.name) schema.indexes.delete(key);
          for (const [key, trg] of schema.triggers) if (trg.table === s.name) schema.triggers.delete(key);
          for (const key of schema.columnComments.keys()) if (key.startsWith(`${s.name}.`)) schema.columnComments.delete(key);
        } else if (s.object === 'type') {
          if (!schema.types.has(s.name)) fail(`drop of missing type ${s.name}`);
          const users = [...schema.tables.values()].filter((t) => t.columns.some((col) => baseType(col.type) === s.name)).map((t) => t.name);
          if (users.length > 0) fail(`drop type ${s.name} while used by ${users.join(', ')}`);
          schema.types.delete(s.name);
        } else if (s.object === 'function') {
          if (!schema.functions.has(s.name)) fail(`drop of missing function ${s.name}`);
          const users = [...schema.triggers.values()].filter((t) => t.fn === s.name).map((t) => `${t.table}.${t.name}`);
          if (users.length > 0) fail(`drop function ${s.name} while used by ${users.join(', ')}`);
          schema.functions.delete(s.name);
        } else {
          if (!schema.indexes.has(s.name)) fail(`drop of missing index ${s.name}`);
          schema.indexes.delete(s.name);
        }
        break;
      }
      case 'unknown':
        fail(`statement form not recognised (add it to db/test-support/sql.ts on purpose): ${s.text.slice(0, 100)}`);
        break;
    }
  }
  return problems;
}

/** Names of the objects a list of statements creates, as `kind:name` (constraints as `constraint:table.name`). */
export function createdObjects(statements: readonly Statement[]): string[] {
  const out: string[] = [];
  for (const s of statements) {
    if (s.kind === 'create-type') out.push(`type:${s.name}`);
    else if (s.kind === 'create-function') out.push(`function:${s.name}`);
    else if (s.kind === 'create-table') out.push(`table:${s.name}`);
    else if (s.kind === 'add-constraint') out.push(`constraint:${s.table}.${s.constraint.name}`);
  }
  return out;
}

/** Names of the objects a list of statements drops, in the same notation. */
export function droppedObjects(statements: readonly Statement[]): string[] {
  const out: string[] = [];
  for (const s of statements) {
    if (s.kind === 'drop' && s.object !== 'index') out.push(`${s.object}:${s.name}`);
    else if (s.kind === 'drop-constraint') out.push(`constraint:${s.table}.${s.name}`);
  }
  return out;
}
