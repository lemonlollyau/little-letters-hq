// Small CSV reader that handles quoted fields, commas and line breaks inside quotes, and a BOM.
export function parseCSV(raw: string): string[][] {
  raw = raw.replace(/^﻿/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let val = '';
  let quoted = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (quoted) {
      if (ch === '"' && raw[i + 1] === '"') { val += '"'; i++; }
      else if (ch === '"') quoted = false;
      else val += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(val); val = ''; }
    else if (ch === '\n' || ch === '\r') {
      row.push(val); val = '';
      if (row.some((v) => v.trim())) rows.push(row);
      row = [];
      if (ch === '\r' && raw[i + 1] === '\n') i++;
    } else val += ch;
  }
  row.push(val);
  if (row.some((v) => v.trim())) rows.push(row);
  return rows;
}

export function csvObjects(raw: string): Record<string, string>[] {
  const [head, ...rest] = parseCSV(raw);
  if (!head) return [];
  const keys = head.map((h) => h.trim());
  return rest.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])));
}

export function toCSV(rows: (string | number | null | undefined)[][]) {
  return rows.map((r) => r.map((v) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(',')).join('\n');
}
