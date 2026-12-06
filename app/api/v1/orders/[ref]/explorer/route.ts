import { handle, body, actorOf } from '@/lib/http';
import { personaliseOrder } from '@/lib/orders';
export const dynamic = 'force-dynamic';

// POST /api/v1/orders/1042/explorer — the Grok bot sends the child's details here.
// { "explorer": { "first_name": "Charlie", "age": 7 }, "start_date": "2027-01-01",
//   "is_gift": true, "gift_from": "Nana and Pop",
//   "ship_to": { "name": "Charlie Smith", "address1": "12 Shell St", "suburb": "Glenelg", "state": "SA", "postcode": "5045" },
//   "plan_id": 12 (optional: only this plan), "product_key": "christmas-package" (optional) }
export const POST = handle(async (req, ctx: { params: Promise<{ ref: string }> }) => {
  const { ref } = await ctx.params;
  return personaliseOrder(decodeURIComponent(ref), await body(req), actorOf(req));
});
