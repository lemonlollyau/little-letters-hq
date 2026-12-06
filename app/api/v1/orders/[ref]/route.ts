import { handle } from '@/lib/http';
import { findOrder } from '@/lib/orders';
import { getOrder } from '@/lib/crm';
import { HttpError } from '@/lib/plans';
export const dynamic = 'force-dynamic';

// GET /api/v1/orders/1042  (order number with or without #, or the Shopify order id)
export const GET = handle(async (_req, ctx: { params: Promise<{ ref: string }> }) => {
  const { ref } = await ctx.params;
  const o = await findOrder(decodeURIComponent(ref));
  if (!o) throw new HttpError(404, `Order ${ref} not found`);
  return getOrder(o.id);
});
