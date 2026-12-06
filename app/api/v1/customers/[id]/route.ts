import { handle, body, actorOf, intParam } from '@/lib/http';
import { getCustomer } from '@/lib/crm';
import { q } from '@/lib/db';
import { logActivity } from '@/lib/activity';
export const dynamic = 'force-dynamic';

export const GET = handle(async (_req, ctx: { params: Promise<{ id: string }> }) => getCustomer(intParam((await ctx.params).id)));

// PATCH /api/v1/customers/3 { "notes": "...", "phone": "...", "add_note": "Called about delivery" }
export const PATCH = handle(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const id = intParam((await ctx.params).id);
  const b = await body(req);
  for (const f of ['notes', 'phone', 'first_name', 'last_name'] as const) {
    if (typeof b[f] === 'string') await q(`update customers set ${f} = $2, updated_at = now() where id = $1`, [id, b[f]]);
  }
  if (b.add_note) await logActivity({ type: 'note', message: String(b.add_note), customer_id: id, actor: actorOf(req) });
  return getCustomer(id);
});
