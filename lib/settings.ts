import { one, q } from './db';

// Small key/value settings editable in HQ (Setup & API).

export type Cutoff = { name: string; interstate: string; same_state: string; deliver_by: string };
export type PostingCalendar = { origin_state: string; christmas_orders_close: string | null; letter_cutoffs: Cutoff[] };

export const DEFAULT_CALENDAR: PostingCalendar = {
  origin_state: 'SA',
  christmas_orders_close: '2026-12-11',
  letter_cutoffs: [{ name: 'Christmas 2026 (Australia Post letters)', interstate: '2026-12-18', same_state: '2026-12-21', deliver_by: '2026-12-25' }],
};

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const r = await one(`select value from settings where key = $1`, [key]);
  if (!r) return fallback;
  return (typeof r.value === 'string' ? JSON.parse(r.value) : r.value) as T;
}

export async function setSetting(key: string, value: unknown) {
  await q(`insert into settings (key, value, updated_at) values ($1, $2, now()) on conflict (key) do update set value = excluded.value, updated_at = now()`, [key, JSON.stringify(value)]);
}

export async function getCalendar(): Promise<PostingCalendar> {
  return getSetting<PostingCalendar>('posting_calendar', DEFAULT_CALENDAR);
}
