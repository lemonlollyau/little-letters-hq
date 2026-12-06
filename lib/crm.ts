import { one, q } from './db';
import { HttpError, missingForPlan } from './plans';
import { getPack, todayAdelaide } from './packs';
import { productLabel } from './products';

const today = () => todayAdelaide();
const plus = (days: number) => todayAdelaide(days);

export async function summary() {
  const t = today();
  const [awaiting, todo, due, dueSoon, inRuns, postedWeek, active, customers, unmapped, notReady] = await Promise.all([
    one(`select count(*)::int n from plans where status = 'awaiting_details'`),
    one(`select count(*)::int n from plans where status = 'to_do'`),
    one(`select count(*)::int n from shipments s join plans p on p.id = s.plan_id where s.status = 'scheduled' and p.status = 'active' and s.due_date <= $1`, [t]),
    one(`select count(*)::int n from shipments s join plans p on p.id = s.plan_id where s.status = 'scheduled' and p.status = 'active' and s.due_date > $1 and s.due_date <= $2`, [t, plus(7)]),
    one(`select count(*)::int n from shipments where status in ('in_run','printed')`),
    one(`select count(*)::int n from shipments where status = 'posted' and posted_at > now() - interval '7 days'`),
    one(`select count(*)::int n from plans where status = 'active' and series_key = 'season-1'`),
    one(`select count(*)::int n from customers`),
    one(`select count(*)::int n from orders where jsonb_array_length(unmapped_items) > 0`),
    q(`select s.pack_key, count(*)::int n from shipments s join plans p on p.id = s.plan_id where s.status = 'scheduled' and p.status = 'active' and s.due_date <= $1 group by s.pack_key`, [plus(14)]),
  ]);
  return {
    awaiting_details: awaiting!.n,
    digital_to_do: todo!.n,
    due_now: due!.n,
    due_next_7_days: dueSoon!.n,
    in_print_runs: inRuns!.n,
    posted_last_7_days: postedWeek!.n,
    active_season_one_plans: active!.n,
    customers: customers!.n,
    orders_with_unrecognised_items: unmapped!.n,
    due_within_14_days_by_pack: notReady.map((r) => ({ pack_key: r.pack_key, count: r.n, title: getPack(r.pack_key)?.title ?? r.pack_key, content_ready: !!getPack(r.pack_key)?.ready })),
  };
}

const PLAN_LIST_SQL = `
  select p.*, e.first_name as child, e.explorer_no, e.age_band, c.email, c.first_name as buyer_first, c.last_name as buyer_last, o.order_number, o.ordered_at,
    (select count(*)::int from shipments s where s.plan_id = p.id and s.kind = 'main' and s.status = 'posted') as packs_posted,
    (select min(due_date) from shipments s where s.plan_id = p.id and s.status in ('scheduled','in_run','printed')) as next_due
  from plans p join customers c on c.id = p.customer_id left join explorers e on e.id = p.explorer_id left join orders o on o.id = p.order_id`;

export function decoratePlan(p: any) {
  return { ...p, product_label: productLabel(p.product_key), missing: missingForPlan(p) };
}

export async function listPlans(filter: { status?: string; product?: string; customer_id?: number } = {}) {
  const where: string[] = [];
  const vals: unknown[] = [];
  if (filter.status) { vals.push(filter.status); where.push(`p.status = $${vals.length}`); }
  if (filter.product) { vals.push(filter.product); where.push(`p.product_key = $${vals.length}`); }
  if (filter.customer_id) { vals.push(filter.customer_id); where.push(`p.customer_id = $${vals.length}`); }
  const rows = await q(`${PLAN_LIST_SQL} ${where.length ? 'where ' + where.join(' and ') : ''} order by p.created_at desc limit 500`, vals);
  return rows.map(decoratePlan);
}

export async function getPlan(id: number) {
  const p = await one(`${PLAN_LIST_SQL} where p.id = $1`, [id]);
  if (!p) throw new HttpError(404, `Plan ${id} not found`);
  const shipments = await q(`select * from shipments where plan_id = $1 order by due_date, kind`, [id]);
  return { ...decoratePlan(p), shipments: shipments.map((s) => ({ ...s, pack_title: getPack(s.pack_key)?.title ?? s.pack_key, content_ready: !!getPack(s.pack_key)?.ready })) };
}

export async function listOrders(filter: { q?: string; needs_details?: boolean } = {}) {
  const vals: unknown[] = [];
  const where: string[] = [];
  if (filter.q) { vals.push(`%${filter.q.toLowerCase()}%`); where.push(`(lower(o.order_number) like $1 or lower(c.email) like $1 or lower(coalesce(c.first_name,'') || ' ' || coalesce(c.last_name,'')) like $1)`); }
  if (filter.needs_details) where.push(`exists (select 1 from plans p where p.order_id = o.id and p.status = 'awaiting_details')`);
  return q(
    `select o.id, o.order_number, o.shopify_order_id, o.source, o.total_cents, o.currency, o.ordered_at, o.unmapped_items, o.note,
            c.id as customer_id, c.email, c.first_name, c.last_name,
            (select json_agg(json_build_object('plan_id', p.id, 'product', p.product_key, 'status', p.status, 'child', e.first_name) order by p.id)
               from plans p left join explorers e on e.id = p.explorer_id where p.order_id = o.id) as plans
     from orders o left join customers c on c.id = o.customer_id
     ${where.length ? 'where ' + where.join(' and ') : ''} order by o.ordered_at desc limit 300`,
    vals,
  );
}

export async function getOrder(id: number) {
  const o = await one(`select o.*, c.email, c.first_name, c.last_name, c.phone from orders o left join customers c on c.id = o.customer_id where o.id = $1`, [id]);
  if (!o) throw new HttpError(404, 'Order not found');
  const plans = (await q(`${PLAN_LIST_SQL} where p.order_id = $1 order by p.id`, [id])).map(decoratePlan);
  const { raw, ...rest } = o;
  return { ...rest, plans };
}

export async function listCustomers(search?: string) {
  const vals: unknown[] = [];
  let where = '';
  if (search) { vals.push(`%${search.toLowerCase()}%`); where = `where lower(c.email) like $1 or lower(coalesce(c.first_name,'') || ' ' || coalesce(c.last_name,'')) like $1 or exists (select 1 from explorers e where e.customer_id = c.id and lower(e.first_name) like $1)`; }
  return q(
    `select c.*, (select count(*)::int from orders o where o.customer_id = c.id) as orders,
       (select string_agg(e.first_name, ', ' order by e.id) from explorers e where e.customer_id = c.id) as explorers,
       (select count(*)::int from plans p where p.customer_id = c.id and p.status = 'active') as active_plans,
       (select count(*)::int from plans p where p.customer_id = c.id and p.status in ('awaiting_details','to_do')) as open_items,
       (select max(ordered_at) from orders o where o.customer_id = c.id) as last_order
     from customers c ${where} order by last_order desc nulls last, c.id desc limit 500`,
    vals,
  );
}

export async function getCustomer(id: number) {
  const c = await one(`select * from customers where id = $1`, [id]);
  if (!c) throw new HttpError(404, 'Customer not found');
  const [explorers, orders, plans, shipments, activity] = await Promise.all([
    q(`select * from explorers where customer_id = $1 order by id`, [id]),
    q(`select id, order_number, ordered_at, total_cents, currency, source, unmapped_items from orders where customer_id = $1 order by ordered_at desc`, [id]),
    listPlans({ customer_id: id }),
    q(`select s.*, e.first_name as child from shipments s join plans p on p.id = s.plan_id left join explorers e on e.id = p.explorer_id where p.customer_id = $1 order by s.due_date, s.kind`, [id]),
    q(`select * from activity where customer_id = $1 order by created_at desc limit 200`, [id]),
  ]);
  return { ...c, explorers, orders, plans, shipments: shipments.map((s) => ({ ...s, pack_title: getPack(s.pack_key)?.title ?? s.pack_key })), activity };
}

export async function listShipments(filter: { status?: string; due_by?: string; pack_key?: string } = {}) {
  const vals: unknown[] = [];
  const where: string[] = [];
  if (filter.status) { vals.push(filter.status); where.push(`s.status = $${vals.length}`); }
  if (filter.due_by) { vals.push(filter.due_by); where.push(`s.due_date <= $${vals.length}`); }
  if (filter.pack_key) { vals.push(filter.pack_key); where.push(`s.pack_key = $${vals.length}`); }
  const rows = await q(
    `select s.*, p.product_key, p.status as plan_status, p.customer_id, e.first_name as child, c.email, o.order_number
     from shipments s join plans p on p.id = s.plan_id join customers c on c.id = p.customer_id left join explorers e on e.id = p.explorer_id left join orders o on o.id = p.order_id
     ${where.length ? 'where ' + where.join(' and ') : ''} order by s.due_date, s.id limit 1000`,
    vals,
  );
  return rows.map((s) => ({ ...s, pack_title: getPack(s.pack_key)?.title ?? s.pack_key, content_ready: !!getPack(s.pack_key)?.ready }));
}

export async function recentActivity(limit = 50) {
  return q(`select a.*, c.email from activity a left join customers c on c.id = a.customer_id order by a.created_at desc limit $1`, [limit]);
}

export async function listRuns() {
  return q(`select r.*, (select count(*)::int from shipments s where s.run_id = r.id) as envelopes,
              (select count(*)::int from shipments s where s.run_id = r.id and s.status = 'posted') as posted
            from runs r order by r.created_at desc limit 100`);
}
