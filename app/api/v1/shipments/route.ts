import { handle } from '@/lib/http';
import { listShipments } from '@/lib/crm';
export const dynamic = 'force-dynamic';

// GET /api/v1/shipments?status=scheduled&due_by=2026-12-20&pack_key=s1-01
export const GET = handle(async (req) => {
  const sp = req.nextUrl.searchParams;
  return { shipments: await listShipments({ status: sp.get('status') || undefined, due_by: sp.get('due_by') || undefined, pack_key: sp.get('pack_key') || undefined }) };
});
