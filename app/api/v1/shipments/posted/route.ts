import { handle, body, actorOf } from '@/lib/http';
import { markPosted } from '@/lib/runs';
export const dynamic = 'force-dynamic';

// POST /api/v1/shipments/posted { "shipment_ids": [4,5,6], "posted_at": "2026-12-08", "send_email": true,
//   "tracking": { "4": "ABC123" } }
export const POST = handle(async (req) => {
  const b = await body(req);
  const ids = (Array.isArray(b.shipment_ids) ? b.shipment_ids : String(b.shipment_ids || '').split(',')).map(Number).filter(Boolean);
  return { results: await markPosted(ids, { posted_at: b.posted_at, tracking: b.tracking, send_email: b.send_email !== false && b.send_email !== 'false' }, actorOf(req)) };
});
