import type { Pack, Series } from './types';
import { season1 } from './season-1';
import { christmas2026 } from './christmas-2026';

// The Lost Letter of Lantern Point: standalone 6-letter mini-series, 2 letters a month.
// Copy lives in its Claude artifact; not built here yet, so ready: false.
const lanternPoint: Series = {
  key: 'lantern-point',
  title: 'The Lost Letter of Lantern Point (mini-series)',
  packs: [1, 2, 3, 4, 5, 6].map((n) => ({
    key: `lp-${String(n).padStart(2, '0')}`,
    series: 'lantern-point',
    seq: n,
    kind: n % 2 === 1 ? 'main' : 'postcard',
    title: `Lantern Point · Letter ${n}`,
    emailTitle: `Letter ${n} of The Lost Letter of Lantern Point`,
    ready: false,
    notify: n % 2 === 1,
    envelope: n % 2 === 1 ? 'Large letter' : 'Small letter',
    postage: n % 2 === 1 ? '$3.70' : '$1.85',
    items: [],
    pick: [],
  }) as Pack),
};

export const SERIES: Series[] = [season1, christmas2026, lanternPoint];

export function allPacks(): Pack[] {
  return SERIES.flatMap((s) => s.packs);
}

export function getPack(key: string): Pack | undefined {
  return allPacks().find((p) => p.key === key);
}

export function getSeries(key: string): Series | undefined {
  return SERIES.find((s) => s.key === key);
}

function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setUTCDate(x.getUTCDate() + n);
  return x;
}
function addMonths(d: Date, n: number) {
  const x = new Date(d);
  const day = x.getUTCDate();
  x.setUTCDate(1);
  x.setUTCMonth(x.getUTCMonth() + n);
  const last = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate();
  x.setUTCDate(Math.min(day, last));
  return x;
}
export const isoDate = (d: Date) => d.toISOString().slice(0, 10);

// Today's date in Adelaide (the business runs on Adelaide time), as YYYY-MM-DD.
export function todayAdelaide(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 864e5);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Adelaide', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

export type PlannedShipment = { pack_key: string; seq: number; kind: 'main' | 'postcard'; due_date: string };

// Which envelopes a plan is owed, and when each is due.
// Season One: main pack N is due N-1 months after the start date; postcard N 14 days after it.
// Christmas: one envelope, due on the start date (defaults to the order date).
// Lantern Point: 6 letters, one every 15 days from the start date.
export function scheduleFor(seriesKey: string, startDate: string, packsTotal: number): PlannedShipment[] {
  const start = new Date(startDate + 'T00:00:00Z');
  const out: PlannedShipment[] = [];
  if (seriesKey === 'season-1') {
    for (let n = 1; n <= Math.min(packsTotal, 12); n++) {
      const due = addMonths(start, n - 1);
      out.push({ pack_key: `s1-${String(n).padStart(2, '0')}`, seq: n, kind: 'main', due_date: isoDate(due) });
      out.push({ pack_key: `s1-${String(n).padStart(2, '0')}-postcard`, seq: n, kind: 'postcard', due_date: isoDate(addDays(due, 14)) });
    }
  } else if (seriesKey === 'christmas-2026') {
    out.push({ pack_key: 'christmas-2026', seq: 1, kind: 'main', due_date: isoDate(start) });
  } else if (seriesKey === 'lantern-point') {
    for (let n = 1; n <= Math.min(packsTotal, 6); n++) {
      out.push({ pack_key: `lp-${String(n).padStart(2, '0')}`, seq: n, kind: n % 2 === 1 ? 'main' : 'postcard', due_date: isoDate(addDays(start, (n - 1) * 15)) });
    }
  }
  return out;
}

export function monthLabel(isoDateStr: string | null | undefined) {
  if (!isoDateStr) return '';
  const d = new Date(String(isoDateStr).slice(0, 10) + 'T00:00:00Z');
  return d.toLocaleDateString('en-AU', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}
