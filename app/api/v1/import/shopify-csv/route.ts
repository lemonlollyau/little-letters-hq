import { type NextRequest } from 'next/server';
import { handle, actorOf } from '@/lib/http';
import { fromShopifyCsv, ingestOrder } from '@/lib/orders';
import { HttpError } from '@/lib/plans';
export const dynamic = 'force-dynamic';

// POST a Shopify orders export (Orders > Export > Plain CSV) as text/csv or as a form file "file".
// Orders already in HQ are skipped, so re-importing the same file is safe.
export const POST = handle(async (req: NextRequest) => {
  const ct = req.headers.get('content-type') || '';
  let text = '';
  if (ct.includes('multipart/form-data')) {
    const f = (await req.formData()).get('file');
    if (!f || typeof f === 'string') throw new HttpError(400, 'Attach the CSV as "file"');
    text = await f.text();
  } else text = await req.text();
  const orders = fromShopifyCsv(text);
  const results = [];
  for (const o of orders) {
    try { results.push(await ingestOrder(o, actorOf(req))); }
    catch (e: any) { results.push({ order_number: o.order_number, error: e?.message ?? String(e) }); }
  }
  return { imported: results.filter((r: any) => !r.error && !r.duplicate).length, skipped_existing: results.filter((r: any) => r.duplicate).length, results };
});
