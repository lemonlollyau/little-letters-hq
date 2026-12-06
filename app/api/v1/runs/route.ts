import { handle, body, actorOf } from '@/lib/http';
import { createRun, dueShipments } from '@/lib/runs';
import { listRuns } from '@/lib/crm';
export const dynamic = 'force-dynamic';

// GET /api/v1/runs            -> recent runs
// GET /api/v1/runs?preview=2026-12-20 -> what a run due by that date would contain
export const GET = handle(async (req) => {
  const preview = req.nextUrl.searchParams.get('preview');
  if (preview) return { due_by: preview, shipments: (await dueShipments(preview)).map((r) => ({
    shipment_id: r.shipment_id, plan_id: r.plan_id, pack_key: r.pack_key, due_date: r.due_date, child: r.child, content_ready: r.ready,
    ship_to_name: r.ship_to_name, suburb: r.suburb, state: r.state, postcode: r.postcode,
    cutoff_flag: r.cutoff.cutoff_flag, cutoff_date: r.cutoff.cutoff_date, days_to_cutoff: r.cutoff.days_to_cutoff, interstate: r.cutoff.interstate, regional: r.cutoff.regional,
  })) };
  return { runs: await listRuns() };
});

// POST /api/v1/runs { "due_by": "2026-12-11", "pack_keys": ["christmas-2026"] }
export const POST = handle(async (req) => createRun(await body(req), actorOf(req)));
