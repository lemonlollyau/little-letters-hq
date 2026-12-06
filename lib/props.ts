// Reading the answers customers give on the Shopify product forms (line item properties).
// Pure functions, no database, so migrations and order intake can both use them.
//
// Live site property names (Dec 2026):
//   "Child's first name", "Age band" ("Ages 8–10 · Solo Adventurer" / "Ages 6–7 · Parent Partnered"),
//   "When should the first letter arrive?" ("As soon as possible" / "Postmarked 1 January (perfect for Christmas)"),
//   "Adventure start date" (YYYY-MM-DD, gifts), "Gift from", "Gift message".

export type Details = { child?: string; ageBandRaw?: string; age?: string; start?: string; from?: string; message?: string };

export function propsToDetails(props: Record<string, string>): Details {
  const get = (re: RegExp) => Object.entries(props).find(([k]) => re.test(k))?.[1]?.trim() || undefined;
  return {
    child: get(/child|explorer|recipient.*name|kid/i),
    ageBandRaw: get(/age band|age group|ages/i),
    age: get(/^age$|child.*age|how old/i),
    start: get(/start|arrive|first letter|postmark/i),
    from: get(/\bfrom\b|giver/i),
    message: get(/message|note/i),
  };
}

export function toIsoDate(s?: string) {
  if (!s) return undefined;
  const m = s.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (m) return m[0];
  const d = new Date(s);
  return isNaN(+d) ? undefined : d.toISOString().slice(0, 10);
}

// "As soon as possible" = the order date; "Postmarked 1 January" = the next 1 January after the
// order; a date is used as given.
export function startFromAnswer(answer: string | undefined, orderDate: string): string | undefined {
  if (!answer) return undefined;
  const iso = answer.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return iso[0];
  if (/soon|asap|straight away|immediately|\bnow\b/i.test(answer)) return orderDate;
  const months = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  const m = answer.toLowerCase().match(new RegExp(`(\\d{1,2})\\s*(${months.join('|')})`));
  if (m) {
    const mo = months.indexOf(m[2]) + 1;
    const [oy, om, od] = orderDate.split('-').map(Number);
    const day = Number(m[1]);
    const year = mo < om || (mo === om && day < od) ? oy + 1 : oy;
    return `${year}-${String(mo).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }
  return toIsoDate(answer);
}

// "Ages 8–10 · Solo Adventurer" -> { age_band: '8-10', track: 'solo-adventurer' }
export function parseAgeBand(raw?: string | null): { age_band: string | null; track: string | null } {
  if (!raw) return { age_band: null, track: null };
  const s = String(raw);
  const m = s.match(/(\d{1,2})\s*[–—-]\s*(\d{1,2})/);
  const age_band = m ? `${m[1]}-${m[2]}` : /^\d{1,2}-\d{1,2}$/.test(s.trim()) ? s.trim() : null;
  const track = /solo/i.test(s) ? 'solo-adventurer' : /parent|partner/i.test(s) ? 'parent-partnered' : null;
  return { age_band, track };
}

export const TRACK_LABEL: Record<string, string> = { 'solo-adventurer': 'Solo Adventurer', 'parent-partnered': 'Parent Partnered' };
export function ageBandLabel(band?: string | null, track?: string | null) {
  if (!band && !track) return '';
  return [band ? `Ages ${band.replace('-', '–')}` : '', track ? TRACK_LABEL[track] ?? track : ''].filter(Boolean).join(' · ');
}

export type LineProp = { line: string; name: string; value: string };

// Properties from a Shopify order JSON (webhook or orders.json).
export function propsFromRawOrder(raw: any): LineProp[] {
  const out: LineProp[] = [];
  for (const li of raw?.line_items ?? []) {
    for (const p of li.properties ?? []) {
      if (!p?.name || String(p.name).startsWith('_')) continue;
      out.push({ line: String(li.title ?? ''), name: String(p.name), value: String(p.value ?? '').trim() });
    }
  }
  return out;
}

// Properties written into an order note as "Annual Explorer / Child's first name: Henley" lines.
export function propsFromNote(note?: string | null): LineProp[] {
  const out: LineProp[] = [];
  for (const raw of String(note ?? '').split(/\r?\n/)) {
    const line = raw.trim();
    const m = line.match(/^(.+?)\s+\/\s+(.+?):\s*(.*)$/);
    if (m) out.push({ line: m[1].trim(), name: m[2].trim(), value: m[3].trim() });
  }
  return out;
}

export function groupByLine(props: LineProp[]) {
  const map = new Map<string, Record<string, string>>();
  for (const p of props) {
    if (!map.has(p.line)) map.set(p.line, {});
    map.get(p.line)![p.name] = p.value;
  }
  return map;
}
