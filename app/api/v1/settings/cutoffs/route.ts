import { handle, body, actorOf } from '@/lib/http';
import { getCalendar, setSetting, type PostingCalendar } from '@/lib/settings';
import { logActivity } from '@/lib/activity';
import { HttpError } from '@/lib/plans';
export const dynamic = 'force-dynamic';

export const GET = handle(async () => ({ calendar: await getCalendar() }));

// PATCH /api/v1/settings/cutoffs { "origin_state": "SA", "christmas_orders_close": "2026-12-11",
//   "letter_cutoffs": [{ "name": "...", "interstate": "2026-12-18", "same_state": "2026-12-21", "deliver_by": "2026-12-25" }] }
export const PATCH = handle(async (req) => {
  const b = await body(req);
  const cur = await getCalendar();
  const d = /^\d{4}-\d{2}-\d{2}$/;
  const next: PostingCalendar = {
    origin_state: String(b.origin_state ?? cur.origin_state).toUpperCase(),
    christmas_orders_close: b.christmas_orders_close === undefined ? cur.christmas_orders_close : b.christmas_orders_close || null,
    letter_cutoffs: Array.isArray(b.letter_cutoffs) ? b.letter_cutoffs : cur.letter_cutoffs,
  };
  if (next.christmas_orders_close && !d.test(next.christmas_orders_close)) throw new HttpError(400, 'christmas_orders_close must be YYYY-MM-DD');
  for (const c of next.letter_cutoffs) {
    if (!c.name || !d.test(c.interstate) || !d.test(c.same_state) || !d.test(c.deliver_by)) throw new HttpError(400, 'Each cut-off needs name, interstate, same_state and deliver_by (YYYY-MM-DD)');
  }
  await setSetting('posting_calendar', next);
  await logActivity({ type: 'settings.cutoffs', message: 'Posting calendar updated', actor: actorOf(req), data: next });
  return { calendar: next };
});
