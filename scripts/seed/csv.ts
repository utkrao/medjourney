// RFC 4180 CSV reader for the Sprint-0 planner data templates (WP-11, T-024). Pure:
// text in, rows out. Quoted fields may hold commas, doubled quotes and line breaks;
// CRLF or LF line ends; a UTF-8 byte-order mark is dropped; blank lines are skipped.

export type CsvRecord = { line: number; cells: string[] };

/** Parses CSV text into records, each with the 1-based line it starts on. */
export function parseCsv(text: string): CsvRecord[] {
  const src = text.startsWith('﻿') ? text.slice(1) : text;
  const records: CsvRecord[] = [];
  let cells: string[] = [];
  let cell = '';
  let quoted = false;
  let line = 1;
  let start = 1;
  let i = 0;
  const endRecord = (): void => {
    cells.push(cell);
    if (!(cells.length === 1 && cells[0] === '')) records.push({ line: start, cells });
    cells = [];
    cell = '';
  };
  while (i < src.length) {
    const ch = src[i] as string;
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i += 2;
      } else if (ch === '"') {
        quoted = false;
        i++;
      } else {
        if (ch === '\n') line++;
        cell += ch;
        i++;
      }
      continue;
    }
    if (ch === '"') {
      if (cell !== '') throw new SyntaxError(`line ${line}: a quote inside an unquoted field`);
      quoted = true;
      i++;
    } else if (ch === ',') {
      cells.push(cell);
      cell = '';
      i++;
    } else if (ch === '\r' && src[i + 1] === '\n') {
      i++;
    } else if (ch === '\n') {
      endRecord();
      line++;
      start = line;
      i++;
    } else {
      cell += ch;
      i++;
    }
  }
  if (quoted) throw new SyntaxError(`line ${start}: a quoted field is not closed`);
  if (cell !== '' || cells.length > 0) endRecord();
  return records;
}
