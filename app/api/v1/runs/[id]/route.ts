import { handle, intParam } from '@/lib/http';
import { getRun } from '@/lib/runs';
export const dynamic = 'force-dynamic';

export const GET = handle(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  const r = await getRun(intParam((await ctx.params).id));
  const base = `/print/run/${r.run.id}`;
  return {
    run: r.run,
    total: r.total,
    packs: r.packs.map((p) => ({
      pack_key: p.key, title: p.pack.title, envelope: p.pack.envelope, postage: p.pack.postage,
      print_items: p.pack.items.map((i) => ({ ...i, url: `${base}/${p.key}/${i.key}` })),
      laser: p.pack.laser ?? [],
      pick_list: p.pick,
      envelopes: p.recipients.map((x) => ({ shipment_id: x.shipment_id, plan_id: x.plan_id, child: x.name, status: x.status, ship_to: x.ship, warnings: x.warnings })),
    })),
  };
});
