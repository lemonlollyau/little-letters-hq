import { one, q } from './db';
import { logActivity } from './activity';
import { HttpError, updatePlan } from './plans';
import { createQuestion } from './questions';

// Shopify events other than "Order payment": cancellations, refunds and order edits.
// HQ never cancels a plan by itself: it pauses the plans and puts a question on Needs Indy.

export async function logWebhook(topic: string, shopifyId: string | null, status: 'ok' | 'duplicate' | 'test' | 'ignored' | 'error', message: string) {
  await q(`insert into webhook_log (topic, shopify_id, status, message) values ($1,$2,$3,$4)`, [topic, shopifyId, status, message.slice(0, 500)]).catch(() => undefined);
}

async function orderFor(shopifyId: unknown, name?: string) {
  return one(`select * from orders where shopify_order_id = $1 or ($2::text is not null and order_number = $2)`, [String(shopifyId ?? ''), name ?? null]);
}

const money = (cents: number) => (cents / 100).toLocaleString('en-AU', { style: 'currency', currency: 'AUD' });

export async function handleCancelled(o: any, actor = 'shopify') {
  const order = await orderFor(o.id, o.name);
  if (!order) return { ok: true, message: `Cancelled order ${o.name ?? o.id} isn't in HQ` };
  await q(`update orders set cancelled_at = coalesce($2::timestamptz, now()), financial_status = coalesce($3, financial_status) where id = $1`, [order.id, o.cancelled_at ?? null, o.financial_status ?? null]);
  const plans = await q(`select * from plans where order_id = $1 and status not in ('cancelled','complete','done','sent')`, [order.id]);
  for (const p of plans) {
    if (p.series_key !== 'digital') await updatePlan(p.id, { status: 'paused' }, null, actor);
  }
  const inRun = await one(`select count(*)::int n from shipments s join plans p on p.id = s.plan_id where p.order_id = $1 and s.status in ('in_run','printed')`, [order.id]);
  await createQuestion({
    order_id: order.id, customer_id: order.customer_id, type: 'shopify_change',
    question: `Order ${order.order_number} was cancelled in Shopify${o.cancel_reason ? ` (${o.cancel_reason})` : ''}. Its plans are paused. Cancel them for good, or resume?${inRun?.n ? ` ${inRun.n} envelope(s) are already in a print run: take them out.` : ''}`,
  }, actor);
  await logActivity({ type: 'order.cancelled', message: `Shopify cancelled order ${order.order_number}; ${plans.length} plan(s) paused`, customer_id: order.customer_id, order_id: order.id, actor });
  return { ok: true, order_id: order.id, paused_plans: plans.length };
}

export async function recordRefund(orderId: number, r: { shopify_refund_id?: string | null; amount_cents?: number | null; reason?: string | null; refunded_at?: string | null }, actor: string) {
  const order = await one(`select * from orders where id = $1`, [orderId]);
  if (!order) throw new HttpError(404, 'Order not found');
  if (r.shopify_refund_id) {
    const dup = await one(`select * from refunds where shopify_refund_id = $1`, [String(r.shopify_refund_id)]);
    if (dup) return { refund: dup, created: false };
  }
  const row = (await one(
    `insert into refunds (order_id, shopify_refund_id, amount_cents, reason, refunded_at, actor) values ($1,$2,$3,$4,coalesce($5::timestamptz, now()),$6) returning *`,
    [orderId, r.shopify_refund_id ? String(r.shopify_refund_id) : null, r.amount_cents ?? null, r.reason ?? null, r.refunded_at ?? null, actor],
  ))!;
  await logActivity({ type: 'order.refund', message: `Refund${row.amount_cents != null ? ` of ${money(row.amount_cents)}` : ''} on order ${order.order_number}${row.reason ? `: ${row.reason}` : ''}`, customer_id: order.customer_id, order_id: orderId, actor });
  await createQuestion({ order_id: orderId, customer_id: order.customer_id, type: 'shopify_change', question: `Refund${row.amount_cents != null ? ` of ${money(row.amount_cents)}` : ''} on order ${order.order_number}${row.reason ? ` (${row.reason})` : ''}. Should any plan stop or change?` }, actor);
  return { refund: row, created: true };
}

export async function handleRefund(r: any, actor = 'shopify') {
  const order = await orderFor(r.order_id);
  if (!order) return { ok: true, message: `Refund for order ${r.order_id} that isn't in HQ` };
  const fromTx = (r.transactions ?? []).filter((t: any) => t.kind === 'refund' && t.status !== 'failure').reduce((sum: number, t: any) => sum + Math.round(Number(t.amount || 0) * 100), 0);
  const fromLines = (r.refund_line_items ?? []).reduce((sum: number, l: any) => sum + Math.round(Number(l.subtotal || 0) * 100), 0);
  const res = await recordRefund(order.id, { shopify_refund_id: String(r.id), amount_cents: fromTx || fromLines || null, reason: r.note || null, refunded_at: r.processed_at || r.created_at || null }, actor);
  return { ok: true, duplicate: !res.created, refund_id: res.refund.id };
}

const addrKey = (a: any) => [a?.address1, a?.address2, a?.city, a?.province_code, a?.zip].map((x) => String(x ?? '').trim().toLowerCase()).join('|');

export async function handleUpdated(o: any, actor = 'shopify') {
  const order = await orderFor(o.id, o.name);
  if (!order) return { ok: true, message: `Updated order ${o.name ?? o.id} isn't in HQ` };
  const prevRaw = typeof order.raw === 'string' ? JSON.parse(order.raw) : order.raw;
  await q(`update orders set financial_status = coalesce($2, financial_status), fulfillment_status = $3, raw = $4 where id = $1`, [order.id, o.financial_status ?? null, o.fulfillment_status ?? null, JSON.stringify(o)]);
  if (prevRaw?.shipping_address && o.shipping_address && addrKey(prevRaw.shipping_address) !== addrKey(o.shipping_address)) {
    const a = o.shipping_address;
    await createQuestion({
      order_id: order.id, customer_id: order.customer_id, type: 'address_confirm',
      question: `Shopify shipping address for ${order.order_number} changed to ${[a.name, a.address1, a.address2, a.city, a.province_code, a.zip].filter(Boolean).join(', ')}. HQ plans still post to their saved address: update the plan if this is right.`,
    }, actor);
  }
  return { ok: true, order_id: order.id };
}
