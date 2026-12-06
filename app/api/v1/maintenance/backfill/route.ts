import { handle, actorOf } from '@/lib/http';
import { q } from '@/lib/db';
import { backfill } from '@/lib/backfill';
import { refreshPlanStatus } from '@/lib/plans';
export const dynamic = 'force-dynamic';
// POST /api/v1/maintenance/backfill — fill empty fields on older records from order properties,
// then re-check every plan still waiting for details. Safe to run any time.
export const POST = handle(async (req) => {
  const log = await backfill((t, p) => q(t, p));
  const waiting = await q(`select id from plans where status = 'awaiting_details'`);
  for (const p of waiting) await refreshPlanStatus(p.id, actorOf(req));
  return { changes: log, rechecked_waiting_plans: waiting.length };
});
