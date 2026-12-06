import { NextResponse } from 'next/server';
import { handle } from '@/lib/http';
import { q } from '@/lib/db';
import { toCSV } from '@/lib/csv';
import { HttpError } from '@/lib/plans';
export const dynamic = 'force-dynamic';

// Backups: /api/v1/exports/customers.csv, plans.csv, shipments.csv, communications.csv, questions.csv
const QUERIES: Record<string, string> = {
  customers: `select c.id, c.email, c.first_name, c.last_name, c.phone, c.shopify_customer_id, c.notes, c.created_at,
    (select string_agg(e.first_name, '; ') from explorers e where e.customer_id = c.id) as explorers,
    (select string_agg(coalesce(k.name,'') || ' <' || coalesce(k.email,'') || '> ' || k.role, '; ') from customer_contacts k where k.customer_id = c.id) as contacts
    from customers c order by c.id`,
  plans: `select p.id, o.order_number, c.email as purchaser_email, e.first_name as child, e.age, e.age_band, e.track, e.explorer_no, p.product_key, p.series_key, p.status,
    p.is_gift, p.gift_from, p.start_date, p.start_date_source, p.packs_total, p.auto_renew, p.renewal_policy, p.ship_to_name, p.address1, p.address2, p.suburb, p.state, p.postcode, p.country, p.sent_at, p.notes
    from plans p join customers c on c.id = p.customer_id left join explorers e on e.id = p.explorer_id left join orders o on o.id = p.order_id order by p.id`,
  shipments: `select s.id, s.plan_id, e.first_name as child, s.pack_key, s.kind, s.due_date, s.status, s.run_id, s.printed_at, s.posted_at, s.tracking_number, s.email_status, p.suburb, p.state, p.postcode
    from shipments s join plans p on p.id = s.plan_id left join explorers e on e.id = p.explorer_id order by s.due_date, s.id`,
  communications: `select m.id, m.customer_id, c.email as customer_email, m.order_id, m.plan_id, m.direction, m.inbox, m.gmail_message_id, m.gmail_thread_id, m.gmail_draft_id,
    m.occurred_at, m.subject, m.from_email, m.to_email, m.summary, m.status, m.approved_by, m.approved_at, m.actor from communications m join customers c on c.id = m.customer_id order by coalesce(m.occurred_at, m.created_at)`,
  questions: `select k.id, k.customer_id, k.order_id, k.plan_id, k.type, k.question, k.status, k.resolution, k.created_at, k.resolved_at from questions k order by k.id`,
};

export const GET = handle(async (_req, ctx: { params: Promise<{ name: string }> }) => {
  const name = (await ctx.params).name.replace(/\.csv$/, '');
  const sql = QUERIES[name];
  if (!sql) throw new HttpError(404, `Exports: ${Object.keys(QUERIES).map((k) => k + '.csv').join(', ')}`);
  const rows = await q(sql);
  const cols = rows.length ? Object.keys(rows[0]) : [];
  const csv = toCSV([cols, ...rows.map((r) => cols.map((c) => { const v = r[c]; return v instanceof Date ? v.toISOString() : v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v); }))]);
  return new NextResponse(csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="little-letters-${name}-${new Date().toISOString().slice(0, 10)}.csv"` } });
});
