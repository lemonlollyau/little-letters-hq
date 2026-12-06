import { handle, body, actorOf } from '@/lib/http';
import { removeFromRun } from '@/lib/runs';
export const dynamic = 'force-dynamic';
// POST /api/v1/runs/3/remove { "shipment_id": 17 }  -> back to the queue
export const POST = handle(async (req) => { const b = await body(req); await removeFromRun(Number(b.shipment_id), actorOf(req)); return { ok: true }; });
