import { handle, body, actorOf } from '@/lib/http';
import { listOrders } from '@/lib/crm';
import { ingestOrder, type NormOrder } from '@/lib/orders';
import { HttpError } from '@/lib/plans';
export const dynamic = 'force-dynamic';

// GET /api/v1/orders?q=smith&needs_details=1
export const GET = handle(async (req) => {
  const sp = req.nextUrl.searchParams;
  return { orders: await listOrders({ q: sp.get('q') || undefined, needs_details: !!sp.get('needs_details') }) };
});

// POST /api/v1/orders  — add an order by hand (markets, friends, replacements).
// { order_number, email, first_name, last_name, items: [{ title, quantity }], ship_to: {...} }
export const POST = handle(async (req) => {
  const b = await body(req);
  if (!b.order_number || !b.email || !Array.isArray(b.items) || !b.items.length) throw new HttpError(400, 'order_number, email and items[] are required');
  const o: NormOrder = {
    source: 'manual',
    order_number: String(b.order_number),
    email: String(b.email).toLowerCase(),
    customer: { first_name: b.first_name, last_name: b.last_name, phone: b.phone },
    ordered_at: b.ordered_at,
    note: b.note,
    shipping: b.ship_to,
    lines: b.items.map((it: any, i: number) => ({ ref: `m${i + 1}`, title: String(it.title), quantity: Number(it.quantity || 1), properties: it.properties || {} })),
  };
  return ingestOrder(o, actorOf(req));
});
