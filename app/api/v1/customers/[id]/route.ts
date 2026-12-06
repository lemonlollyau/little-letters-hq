import { handle, body, actorOf, intParam } from '@/lib/http';
import { getCustomer } from '@/lib/crm';
import { q } from '@/lib/db';
import { logActivity } from '@/lib/activity';
import { setContacts } from '@/lib/crm';
import { HttpError } from '@/lib/plans';
export const dynamic = 'force-dynamic';

export const GET = handle(async (_req, ctx: { params: Promise<{ id: string }> }) => getCustomer(intParam((await ctx.params).id)));

// PATCH /api/v1/customers/3 { "notes": "...", "phone": "...", "add_note": "Called about delivery",
//   "contacts": [{ "name": "Jessie Shadbolt", "email": "jessie@example.com", "role": "correspondent", "is_primary_email": true }] }
// contacts replaces the whole list; add_contact adds one.
export const PATCH = handle(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const id = intParam((await ctx.params).id);
  const b = await body(req);
  for (const f of ['notes', 'phone', 'first_name', 'last_name'] as const) {
    if (typeof b[f] === 'string') await q(`update customers set ${f} = $2, updated_at = now() where id = $1`, [id, b[f]]);
  }
  if (b.contacts !== undefined) {
    if (!Array.isArray(b.contacts)) throw new HttpError(400, 'contacts must be an array');
    await setContacts(id, b.contacts);
    await logActivity({ type: 'customer.contacts', message: `Contacts updated: ${b.contacts.map((k: any) => `${k.name ?? ''} <${k.email ?? ''}> (${k.role ?? 'correspondent'})`).join(', ')}`, customer_id: id, actor: actorOf(req) });
  }
  if (b.add_contact) {
    const k = b.add_contact;
    await q(`insert into customer_contacts (customer_id, name, email, role, is_primary_email) values ($1,$2,$3,$4,$5)`, [id, k.name ?? null, k.email ? String(k.email).toLowerCase() : null, ['purchaser', 'correspondent', 'recipient'].includes(k.role) ? k.role : 'correspondent', !!k.is_primary_email]);
    await logActivity({ type: 'customer.contacts', message: `Contact added: ${k.name ?? ''} <${k.email ?? ''}>`, customer_id: id, actor: actorOf(req) });
  }
  if (b.add_note) await logActivity({ type: 'note', message: String(b.add_note), customer_id: id, actor: actorOf(req) });
  return getCustomer(id);
});
