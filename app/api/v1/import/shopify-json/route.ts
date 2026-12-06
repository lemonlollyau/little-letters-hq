import { handle, actorOf } from '@/lib/http';
import { fromShopifyWebhook, ingestOrder } from '@/lib/orders';
import { HttpError } from '@/lib/plans';
export const dynamic = 'force-dynamic';

// POST the JSON from https://<store>.myshopify.com/admin/orders.json?status=any&limit=250
// (open it while signed in to Shopify, select all, copy, paste). Unlike the CSV export it keeps
// line item properties: child's name, age band, start date, gift from, gift message.
// Only paid orders are imported; orders already in HQ are skipped.
export const POST = handle(async (req) => {
  const text = await req.text();
  let data: any;
  try { data = JSON.parse(text); } catch { throw new HttpError(400, 'That is not valid JSON. Copy the whole page from orders.json.'); }
  const orders: any[] = Array.isArray(data) ? data : Array.isArray(data?.orders) ? data.orders : data?.order ? [data.order] : [];
  if (!orders.length) throw new HttpError(400, 'No orders found in that JSON.');
  const results = [];
  for (const o of orders.sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))) {
    if (!['paid', 'partially_paid', 'partially_refunded'].includes(String(o.financial_status))) {
      results.push({ order_number: o.name, skipped: `not paid (${o.financial_status})` });
      continue;
    }
    if (o.cancelled_at) { results.push({ order_number: o.name, skipped: 'cancelled' }); continue; }
    try {
      const norm = fromShopifyWebhook(o);
      norm.source = 'shopify-json';
      results.push(await ingestOrder(norm, actorOf(req)));
    } catch (e: any) { results.push({ order_number: o.name, error: e?.message ?? String(e) }); }
  }
  return {
    imported: results.filter((r: any) => r.order_id && !r.duplicate).length,
    skipped_existing: results.filter((r: any) => r.duplicate).length,
    results,
  };
});
