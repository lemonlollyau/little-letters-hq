import { handle, body, actorOf } from '@/lib/http';
import { findOrder } from '@/lib/orders';
import { recordRefund } from '@/lib/shopify-events';
import { HttpError } from '@/lib/plans';
export const dynamic = 'force-dynamic';
// POST /api/v1/orders/1042/refunds { "amount_cents": 4995, "reason": "Duplicate order", "shopify_refund_id": "optional" }
export const POST = handle(async (req, ctx: { params: Promise<{ ref: string }> }) => {
  const o = await findOrder(decodeURIComponent((await ctx.params).ref));
  if (!o) throw new HttpError(404, 'Order not found');
  const b = await body(req);
  return recordRefund(o.id, { shopify_refund_id: b.shopify_refund_id ?? null, amount_cents: b.amount_cents != null ? Number(b.amount_cents) : null, reason: b.reason ?? null, refunded_at: b.refunded_at ?? null }, actorOf(req));
});
