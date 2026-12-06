import { handle } from '@/lib/http';
import { listPlans } from '@/lib/crm';
export const dynamic = 'force-dynamic';

// GET /api/v1/plans?status=awaiting_details&product=annual-gift
export const GET = handle(async (req) => {
  const sp = req.nextUrl.searchParams;
  return { plans: await listPlans({ status: sp.get('status') || undefined, product: sp.get('product') || undefined }) };
});
