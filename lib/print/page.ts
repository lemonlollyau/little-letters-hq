import { NextResponse } from 'next/server';
import { getPack } from '../packs';
import type { PrintItemKey } from '../packs/types';
import type { Recipient } from '../runs';
import { renderItem } from './render';

export async function printResponse(packKey: string, item: string, list: Recipient[], backHref: string, extraTitle = '') {
  const pack = getPack(packKey);
  if (!pack) return new NextResponse(`Unknown pack ${packKey}`, { status: 404 });
  const def = pack.items.find((i) => i.key === item);
  if (!def) return new NextResponse(`Pack ${packKey} has no print item ${item}`, { status: 404 });
  const warnings = [...new Set(list.flatMap((r) => (r.warnings ?? []).map((w) => (r.name ? `${r.name}: ${w}` : w))))];
  if (!pack.ready) warnings.unshift('This pack is not marked ready: content is still a placeholder.');
  const html = await renderItem(pack, item as PrintItemKey, list, {
    title: `${def.title}${extraTitle}`,
    howTo: [def.howTo, def.personalised ? `${list.length} ${list.length === 1 ? 'child' : 'children'}, in the same order as the other sheets in this run.` : `Enough copies for ${Math.max(1, list.length)} envelope${list.length === 1 ? '' : 's'}.`].filter(Boolean).join(' '),
    paper: def.paper,
    backHref,
    warnings,
  });
  return new NextResponse(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}

export function sampleRecipient(name: string, packKey: string, opts: { ending?: string; voice?: boolean; track?: string | null; gift?: boolean; product?: string } = {}): Recipient {
  return {
    shipment_id: 0, plan_id: 0, pack_key: packKey, name, explorer_no: 7, explorer_no_str: '007',
    ending: opts.ending === 'B' ? 'B' : 'A', start_month: 'January 2027', voice: !!opts.voice, voice_url: opts.voice ? 'https://littlelettersclub.com.au/pip' : null,
    product_key: opts.product || 'annual-gift', track: opts.track ?? null, is_gift: opts.gift ?? true, gift_from: opts.gift === false ? null : 'Nana and Pop', buyer: 'Sample Buyer', email: 'sample@example.com', order_number: '#SAMPLE',
    ship: { name: `${name} Sample`, address1: '12 Lighthouse Road', address2: '', suburb: 'Lantern Point', state: 'SA', postcode: '5000', country: 'AU' },
    due_date: new Date().toISOString().slice(0, 10), status: 'preview', email_status: null, warnings: [],
  };
}
