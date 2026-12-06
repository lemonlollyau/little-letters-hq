import { type NextRequest } from 'next/server';
import { shipmentRecipients } from '@/lib/runs';
import { printResponse } from '@/lib/print/page';
export const dynamic = 'force-dynamic';

// Reprint for specific envelopes: /print/shipments/s1-01/letter?ids=4,9
export async function GET(req: NextRequest, ctx: { params: Promise<{ packKey: string; item: string }> }) {
  const { packKey, item } = await ctx.params;
  const ids = (req.nextUrl.searchParams.get('ids') || '').split(',').map(Number).filter(Boolean);
  const list = (await shipmentRecipients(ids)).filter((r) => r.pack_key === packKey);
  return printResponse(packKey, item, list, req.nextUrl.searchParams.get('back') || '/runs', ' (reprint)');
}
