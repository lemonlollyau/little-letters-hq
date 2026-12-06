import { handle, body, actorOf } from '@/lib/http';
import { createRun, dueShipments } from '@/lib/runs';
import { listRuns } from '@/lib/crm';
export const dynamic = 'force-dynamic';

// GET /api/v1/runs            -> recent runs
// GET /api/v1/runs?preview=2026-12-20 -> what a run due by that date would contain
export const GET = handle(async (req) => {
  const preview = req.nextUrl.searchParams.get('preview');
  if (preview) return { due_by: preview, shipments: (await dueShipments(preview)).map((r) => ({ shipment_id: r.shipment_id, pack_key: r.pack_key, due_date: r.due_date, child: r.child, content_ready: r.ready })) };
  return { runs: await listRuns() };
});

// POST /api/v1/runs { "due_by": "2026-12-11", "pack_keys": ["christmas-2026"] }
export const POST = handle(async (req) => createRun(await body(req), actorOf(req)));
