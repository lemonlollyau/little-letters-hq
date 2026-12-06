import { handle } from '@/lib/http';
import { recentActivity } from '@/lib/crm';
export const dynamic = 'force-dynamic';
// GET /api/v1/activity?customer_id=&type=email.*&actor=grok&limit=
export const GET = handle(async (req) => {
  const sp = req.nextUrl.searchParams;
  return { activity: await recentActivity(Math.min(500, Number(sp.get('limit') || 50)), { customer_id: Number(sp.get('customer_id')) || undefined, type: sp.get('type') || undefined, actor: sp.get('actor') || undefined }) };
});
