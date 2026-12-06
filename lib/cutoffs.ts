import type { PostingCalendar } from './settings';

// Cut-off flags for the Print & post queue, from the posting calendar in Settings.
//   past_due                 due date has passed and it isn't posted
//   after_interstate_cutoff  due after the interstate letter cut-off but before the deliver-by date (e.g. Christmas)
//   after_same_state_cutoff  same, for addresses in the origin state
//   due_before_cutoff        a cut-off is coming and this is due before it: post it in time
//   ok                       nothing time-critical

export type CutoffInfo = {
  cutoff_flag: 'past_due' | 'after_interstate_cutoff' | 'after_same_state_cutoff' | 'due_before_cutoff' | 'ok';
  cutoff_name: string | null;
  cutoff_date: string | null;
  days_to_cutoff: number | null;
  interstate: boolean;
  regional: boolean;
  urgency: number; // lower = more urgent, for sorting
};

const days = (a: string, b: string) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);

// Rough metro test by postcode (capital-city ranges). Anything outside is treated as regional,
// which usually takes a day or two longer. A guide for sorting, not Australia Post's own zones.
const METRO: Record<string, [number, number][]> = {
  NSW: [[1000, 2249], [2555, 2574], [2740, 2786]],
  ACT: [[200, 299], [2600, 2620], [2900, 2920]],
  VIC: [[3000, 3207], [3335, 3341], [3427, 3443], [3750, 3810], [3910, 3920], [3926, 3944], [3975, 3978], [8000, 8999]],
  QLD: [[4000, 4207], [4300, 4305], [4500, 4519], [9000, 9499]],
  SA: [[5000, 5199], [5800, 5999]],
  WA: [[6000, 6199], [6800, 6999]],
  TAS: [[7000, 7099], [7800, 7999]],
  NT: [[800, 832]],
};

export function isRegional(state?: string | null, postcode?: string | null) {
  const pc = Number(String(postcode ?? '').trim());
  const ranges = METRO[String(state ?? '').toUpperCase()];
  if (!ranges || !pc) return false;
  return !ranges.some(([a, b]) => pc >= a && pc <= b);
}

export function cutoffFor(cal: PostingCalendar, today: string, due: string, state?: string | null, postcode?: string | null): CutoffInfo {
  const st = String(state ?? '').toUpperCase();
  const interstate = !!st && st !== cal.origin_state.toUpperCase();
  const regional = isRegional(st, postcode);
  const active = cal.letter_cutoffs.filter((c) => c.deliver_by >= today).sort((a, b) => a.deliver_by.localeCompare(b.deliver_by));
  for (const c of active) {
    const cut = interstate ? c.interstate : c.same_state;
    if (due > cut && due <= c.deliver_by) {
      return { cutoff_flag: interstate ? 'after_interstate_cutoff' : 'after_same_state_cutoff', cutoff_name: c.name, cutoff_date: cut, days_to_cutoff: days(today, cut), interstate, regional, urgency: 50 + days(today, cut) };
    }
    if (due <= cut && cut >= today) {
      const d = days(today, cut);
      return { cutoff_flag: due < today ? 'past_due' : 'due_before_cutoff', cutoff_name: c.name, cutoff_date: cut, days_to_cutoff: d, interstate, regional, urgency: (due < today ? 0 : 10) + d - (regional ? 0.5 : 0) };
    }
  }
  if (due < today) return { cutoff_flag: 'past_due', cutoff_name: null, cutoff_date: null, days_to_cutoff: null, interstate, regional, urgency: 5 - (regional ? 0.5 : 0) };
  return { cutoff_flag: 'ok', cutoff_name: null, cutoff_date: null, days_to_cutoff: null, interstate, regional, urgency: 100 + days(today, due) };
}

export const FLAG_TEXT: Record<CutoffInfo['cutoff_flag'], string> = {
  past_due: 'Past due',
  after_interstate_cutoff: 'Due after the interstate cut-off',
  after_same_state_cutoff: 'Due after the same-state cut-off',
  due_before_cutoff: 'Post before cut-off',
  ok: '',
};
