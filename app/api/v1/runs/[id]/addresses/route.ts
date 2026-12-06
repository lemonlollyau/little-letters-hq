import { NextResponse } from 'next/server';
import { handle, intParam } from '@/lib/http';
import { getRun } from '@/lib/runs';
import { toCSV } from '@/lib/csv';
export const dynamic = 'force-dynamic';

// CSV of every address in a run (for Australia Post MyPost Business / Click & Send imports).
export const GET = handle(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  const r = await getRun(intParam((await ctx.params).id));
  const rows: (string | number)[][] = [['shipment_id', 'pack', 'child', 'name', 'address1', 'address2', 'suburb', 'state', 'postcode', 'country', 'order_number', 'purchaser_email']];
  for (const p of r.packs) for (const x of p.recipients) rows.push([x.shipment_id, p.key, x.name, x.ship.name, x.ship.address1, x.ship.address2, x.ship.suburb, x.ship.state, x.ship.postcode, x.ship.country, x.order_number ?? '', x.email]);
  return new NextResponse(toCSV(rows), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="run-${r.run.id}-addresses.csv"` } });
});
