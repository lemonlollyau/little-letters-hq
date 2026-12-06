import { createHmac, timingSafeEqual } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { fromShopifyWebhook, ingestOrder } from '@/lib/orders';
import { logActivity } from '@/lib/activity';

// Shopify admin > Settings > Notifications > Webhooks > Create webhook
//   Event: "Order payment"  Format: JSON  URL: https://<this site>/api/webhooks/shopify
// Shopify signs each call; SHOPIFY_WEBHOOK_SECRET must match the key shown on that page.
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const raw = await req.text();
  const secret = process.env.SHOPIFY_WEBHOOK_SECRET;
  const sent = req.headers.get('x-shopify-hmac-sha256') || '';
  if (!secret) return NextResponse.json({ error: 'SHOPIFY_WEBHOOK_SECRET is not set' }, { status: 401 });
  const want = createHmac('sha256', secret).update(raw, 'utf8').digest('base64');
  const a = Buffer.from(sent), b = Buffer.from(want);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return NextResponse.json({ error: 'Bad signature' }, { status: 401 });

  const topic = req.headers.get('x-shopify-topic') || '';
  if (!['orders/paid', 'orders/create'].includes(topic)) return NextResponse.json({ ignored: topic });
  try {
    const order = JSON.parse(raw);
    if (topic === 'orders/create' && order.financial_status && !['paid', 'partially_paid'].includes(order.financial_status)) {
      return NextResponse.json({ ignored: `not paid (${order.financial_status})` });
    }
    const result = await ingestOrder(fromShopifyWebhook(order), 'shopify');
    return NextResponse.json(result);
  } catch (e: any) {
    console.error('shopify webhook', e);
    await logActivity({ type: 'webhook.error', message: `Shopify webhook failed: ${e?.message ?? e}`, actor: 'shopify' }).catch(() => undefined);
    // 200 so Shopify doesn't disable the webhook after repeated retries; the error is in the activity log.
    return NextResponse.json({ error: e?.message ?? 'failed' }, { status: 200 });
  }
}
