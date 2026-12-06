import { type NextRequest } from 'next/server';
import { printResponse, sampleRecipient } from '@/lib/print/page';
import { getPack } from '@/lib/packs';
export const dynamic = 'force-dynamic';

// Preview any print item with a sample child: /print/preview/christmas-2026/xmas-letter?name=Charlie&ending=B&voice=1
// Parent letters also take &track=parent-partnered|solo-adventurer, &gift=0 and &product=three-month-gift.
export async function GET(req: NextRequest, ctx: { params: Promise<{ packKey: string; item: string }> }) {
  const { packKey, item } = await ctx.params;
  const sp = req.nextUrl.searchParams;
  const names = (sp.get('names') || sp.get('name') || 'Charlie').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 40);
  // Items only some plans get (the founding badge) preview as that plan unless &product= says otherwise.
  const only = getPack(packKey)?.items.find((i) => i.key === item)?.onlyFor;
  const product = sp.get('product') || only?.[0] || undefined;
  const list = names.map((n) => sampleRecipient(n, packKey, { ending: sp.get('ending') || 'A', voice: sp.get('voice') === '1', track: sp.get('track'), gift: sp.get('gift') !== '0' && !only, product }));
  return printResponse(packKey, item, list, `/packs/${packKey}`, ' (preview)');
}
