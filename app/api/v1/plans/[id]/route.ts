import { handle, body, actorOf, intParam } from '@/lib/http';
import { getPlan } from '@/lib/crm';
import { updatePlan } from '@/lib/plans';
export const dynamic = 'force-dynamic';

export const GET = handle(async (_req, ctx: { params: Promise<{ id: string }> }) => getPlan(intParam((await ctx.params).id)));

// PATCH /api/v1/plans/12 { "start_date": "2027-01-01", "ship_to_name": "...", "explorer": { "first_name": "Charlie" } }
export const PATCH = handle(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const id = intParam((await ctx.params).id);
  const b = await body(req);
  const { explorer, ship_to, ...patch } = b;
  if (ship_to) Object.assign(patch, { ship_to_name: ship_to.name, address1: ship_to.address1, address2: ship_to.address2 ?? '', suburb: ship_to.suburb, state: ship_to.state, postcode: ship_to.postcode, country: ship_to.country || 'AU' });
  await updatePlan(id, patch, explorer ?? null, actorOf(req));
  return getPlan(id);
});
