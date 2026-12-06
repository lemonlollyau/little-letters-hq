import { createHmac, timingSafeEqual } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { fromShopifyWebhook, ingestOrder } from '@/lib/orders';
import { handleCancelled, handleRefund, handleUpdated, logWebhook } from '@/lib/shopify-events';
import { logActivity } from '@/lib/activity';

// Shopify admin > Settings > Notifications > Webhooks (JSON, URL https://<this site>/api/webhooks/shopify):
//   Order payment       (orders/paid)      -> new customer, order, plans
//   Order cancellation  (orders/cancelled) -> plans paused + a Needs Indy question
//   Refund create       (refunds/create)   -> refund recorded + a Needs Indy question
//   Order update        (orders/updated)   -> payment/fulfilment status; address change -> question
// Every call is checked against SHOPIFY_WEBHOOK_SECRET and written to webhook_log.
export const dynamic = 'force-dynamic';

// Shopify's "Send test" uses a sample order. Its id (820982911946154508) is too big for a JavaScript
// number, so it's matched in the raw text, along with the sample's name and email.
const isSampleOrder = (raw: string, body: any) =>
  /"(order_)?id"\s*:\s*820982911946154508\b/.test(raw) || (body?.email === 'jon@example.com' && body?.name === '#9999');

export async function POST(req: NextRequest) {
  const raw = await req.text();
  const topic = req.headers.get('x-shopify-topic') || '';
  const secret = process.env.SHOPIFY_WEBHOOK_SECRET;
  const sent = req.headers.get('x-shopify-hmac-sha256') || '';
  if (!secret) {
    await logWebhook(topic, null, 'error', 'SHOPIFY_WEBHOOK_SECRET is not set in Vercel');
    return NextResponse.json({ error: 'SHOPIFY_WEBHOOK_SECRET is not set' }, { status: 401 });
  }
  const want = createHmac('sha256', secret).update(raw, 'utf8').digest('base64');
  const a = Buffer.from(sent), b = Buffer.from(want);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    await logWebhook(topic, null, 'error', 'Bad signature: SHOPIFY_WEBHOOK_SECRET does not match the key in Shopify');
    return NextResponse.json({ error: 'Bad signature' }, { status: 401 });
  }

  let body: any;
  try { body = JSON.parse(raw); } catch { await logWebhook(topic, null, 'error', 'Body is not JSON'); return NextResponse.json({ error: 'Not JSON' }, { status: 400 }); }
  const id = body?.id != null ? String(body.id) : null;

  try {
    const isTest = isSampleOrder(raw, body) || (body?.test === true && process.env.ACCEPT_TEST_ORDERS !== '1');
    if (isTest) {
      await logWebhook(topic, id, 'test', `Test notification received (${topic}). Nothing was created.`);
      return NextResponse.json({ ok: true, test: true });
    }
    if (topic === 'orders/paid' || topic === 'orders/create') {
      if (topic === 'orders/create' && body.financial_status && !['paid', 'partially_paid'].includes(body.financial_status)) {
        await logWebhook(topic, id, 'ignored', `Not paid yet (${body.financial_status})`);
        return NextResponse.json({ ok: true, ignored: `not paid (${body.financial_status})` });
      }
      const result = await ingestOrder(fromShopifyWebhook(body), 'shopify');
      await logWebhook(topic, id, result.duplicate ? 'duplicate' : 'ok', result.duplicate ? `${result.order_number} already in HQ` : `${result.order_number}: ${result.plans.length} plan(s)${result.unmapped.length ? `, not recognised: ${result.unmapped.join(', ')}` : ''}`);
      return NextResponse.json({ ok: true, ...result });
    }
    if (topic === 'orders/cancelled') {
      const r = await handleCancelled(body);
      await logWebhook(topic, id, 'ok', 'message' in r ? String(r.message) : `${r.paused_plans} plan(s) paused`);
      return NextResponse.json(r);
    }
    if (topic === 'refunds/create') {
      const r = await handleRefund(body);
      await logWebhook(topic, id, 'ok', 'message' in r ? String(r.message) : `refund recorded`);
      return NextResponse.json(r);
    }
    if (topic === 'orders/updated') {
      const r = await handleUpdated(body);
      await logWebhook(topic, id, 'ok', 'message' in r ? String(r.message) : 'statuses updated');
      return NextResponse.json(r);
    }
    await logWebhook(topic, id, 'ignored', `Topic ${topic} not used`);
    return NextResponse.json({ ok: true, ignored: topic });
  } catch (e: any) {
    console.error('shopify webhook', e);
    await logWebhook(topic, id, 'error', e?.message ?? String(e));
    await logActivity({ type: 'webhook.error', message: `Shopify webhook (${topic}) failed: ${e?.message ?? e}`, actor: 'shopify' }).catch(() => undefined);
    // 200 so Shopify doesn't disable the webhook after repeated retries; the error is in the webhook log.
    return NextResponse.json({ ok: false, error: e?.message ?? 'failed' }, { status: 200 });
  }
}

export function GET() {
  return NextResponse.json({ error: 'Shopify posts here. Use Settings in HQ to see recent webhook calls.' }, { status: 405 });
}
