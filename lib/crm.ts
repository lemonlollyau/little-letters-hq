import { one, q } from './db';
import { certificateInfo } from './certificates';
import { voiceInfo } from './voice';
import { HttpError, missingForPlan } from './plans';
import { getPack, todayAdelaide } from './packs';
import { productLabel } from './products';

const today = () => todayAdelaide();
const plus = (days: number) => todayAdelaide(days);

export async function summary() {
  const t = today();
  const [awaiting, todo, due, dueSoon, inRuns, postedWeek, active, customers, unmapped, notReady] = await Promise.all([
    one(`select count(*)::int n from plans where status = 'awaiting_details'`),
    one(`select count(*)::int n from plans where series_key = 'digital' and status in ('to_do','file_ready')`),
    one(`select count(*)::int n from shipments s join plans p on p.id = s.plan_id where s.status = 'scheduled' and p.status = 'active' and s.due_date <= $1`, [t]),
    one(`select count(*)::int n from shipments s join plans p on p.id = s.plan_id where s.status = 'scheduled' and p.status = 'active' and s.due_date > $1 and s.due_date <= $2`, [t, plus(7)]),
    one(`select count(*)::int n from shipments where status in ('in_run','printed')`),
    one(`select count(*)::int n from shipments where status = 'posted' and posted_at > now() - interval '7 days'`),
    one(`select count(*)::int n from plans where status = 'active' and series_key = 'season-1'`),
    one(`select count(*)::int n from customers`),
    one(`select count(*)::int n from orders where jsonb_array_length(unmapped_items) > 0`),
    q(`select s.pack_key, count(*)::int n from shipments s join plans p on p.id = s.plan_id where s.status = 'scheduled' and p.status = 'active' and s.due_date <= $1 group by s.pack_key`, [plus(14)]),
  ]);
  const [needsIndy, drafts, approved, lastHook] = await Promise.all([
    one(`select count(*)::int n from questions where status <> 'resolved'`),
    one(`select count(*)::int n from communications where status in ('drafted','pending_approval')`),
    one(`select count(*)::int n from communications where status = 'approved'`),
    one(`select status, message, received_at from webhook_log order by id desc limit 1`),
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
    needs_indy: needsIndy!.n,
    drafts_waiting_for_indy: drafts!.n,
    drafts_approved_not_sent: approved!.n,
    last_webhook: lastHook,
    due_within_14_days_by_pack: notReady.map((r) => ({ pack_key: r.pack_key, count: r.n, title: getPack(r.pack_key)?.title ?? r.pack_key, content_ready: !!getPack(r.pack_key)?.ready })),
  };
}

const PLAN_LIST_SQL = `
  select p.*, e.first_name as child, e.explorer_no, e.age_band, e.track, e.age, c.email, c.first_name as buyer_first, c.last_name as buyer_last, o.order_number, o.ordered_at,
    (select count(*)::int from plan_files f where f.plan_id = p.id) as file_count,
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
  const [shipments, files, history, questions, communications] = await Promise.all([
    q(`select * from shipments where plan_id = $1 order by due_date, kind`, [id]),
    q(`select id, kind, file_name, content_type, size_bytes, actor, generated, created_at from plan_files where plan_id = $1 order by id desc`, [id]),
    q(`select * from plan_changes where plan_id = $1 order by created_at desc`, [id]),
    q(`select * from questions where plan_id = $1 order by (status = 'resolved'), created_at desc`, [id]),
    q(`select id, direction, status, subject, summary, occurred_at, inbox, gmail_thread_id from communications where plan_id = $1 order by coalesce(occurred_at, created_at) desc`, [id]),
  ]);
  const certificate = p.product_key === 'certificate' ? await certificateInfo(id).catch(() => null) : null;
  const voice = p.product_key === 'voice-message' || p.voice_message ? await voiceInfo(id).catch(() => null) : null;
  return {
    ...decoratePlan(p),
    certificate,
    voice,
    shipments: shipments.map((s) => ({ ...s, pack_title: getPack(s.pack_key)?.title ?? s.pack_key, content_ready: !!getPack(s.pack_key)?.ready })),
    files: files.map((f) => ({ ...f, url: `/api/v1/plans/${id}/files/${f.id}` })),
    address_history: history.filter((h) => h.kind === 'address'),
    start_date_history: history.filter((h) => h.kind === 'start_date'),
    questions,
    communications,
  };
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

export async function listCustomers(search?: string, exactEmail?: string) {
  const vals: unknown[] = [];
  let where = '';
  if (exactEmail) {
    vals.push(exactEmail.trim().toLowerCase());
    where = `where lower(c.email) = $1 or exists (select 1 from customer_contacts k where k.customer_id = c.id and lower(k.email) = $1)`;
  } else if (search) {
    vals.push(`%${search.toLowerCase()}%`);
    where = `where lower(c.email) like $1 or lower(coalesce(c.first_name,'') || ' ' || coalesce(c.last_name,'')) like $1
      or exists (select 1 from explorers e where e.customer_id = c.id and lower(e.first_name) like $1)
      or exists (select 1 from customer_contacts k where k.customer_id = c.id and (lower(coalesce(k.email,'')) like $1 or lower(coalesce(k.name,'')) like $1))`;
  }
  return q(
    `select c.*, (select count(*)::int from orders o where o.customer_id = c.id) as orders,
       (select string_agg(e.first_name, ', ' order by e.id) from explorers e where e.customer_id = c.id) as explorers,
       (select count(*)::int from plans p where p.customer_id = c.id and p.status = 'active') as active_plans,
       (select count(*)::int from plans p where p.customer_id = c.id and p.status in ('awaiting_details','to_do','file_ready')) as open_items,
       (select count(*)::int from questions k where k.customer_id = c.id and k.status <> 'resolved') as open_questions,
       (select max(ordered_at) from orders o where o.customer_id = c.id) as last_order
     from customers c ${where} order by last_order desc nulls last, c.id desc limit 500`,
    vals,
  );
}

export async function getCustomer(id: number) {
  const c = await one(`select * from customers where id = $1`, [id]);
  if (!c) throw new HttpError(404, 'Customer not found');
  const [explorers, orders, plans, shipments, activity, communications, contacts, open_questions, changes] = await Promise.all([
    q(`select * from explorers where customer_id = $1 order by id`, [id]),
    q(`select id, order_number, ordered_at, total_cents, currency, source, unmapped_items from orders where customer_id = $1 order by ordered_at desc`, [id]),
    listPlans({ customer_id: id }),
    q(`select s.*, e.first_name as child from shipments s join plans p on p.id = s.plan_id left join explorers e on e.id = p.explorer_id where p.customer_id = $1 order by s.due_date, s.kind`, [id]),
    q(`select * from activity where customer_id = $1 order by created_at desc limit 200`, [id]),
    q(`select m.*, o.order_number from communications m left join orders o on o.id = m.order_id where m.customer_id = $1 order by coalesce(m.occurred_at, m.created_at) desc limit 300`, [id]),
    q(`select * from customer_contacts where customer_id = $1 order by is_primary_email desc, id`, [id]),
    q(`select * from questions where customer_id = $1 and status <> 'resolved' order by created_at desc`, [id]),
    q(`select h.*, e.first_name as child from plan_changes h join plans p on p.id = h.plan_id left join explorers e on e.id = p.explorer_id where p.customer_id = $1 order by h.created_at desc`, [id]),
  ]);
  return { ...c, explorers, orders, plans, shipments: shipments.map((s) => ({ ...s, pack_title: getPack(s.pack_key)?.title ?? s.pack_key })), activity, communications, contacts, open_questions, plan_changes: changes };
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

export async function recentActivity(limit = 50, f: { customer_id?: number; type?: string; actor?: string } = {}) {
  const where: string[] = [];
  const vals: unknown[] = [];
  if (f.customer_id) { vals.push(f.customer_id); where.push(`a.customer_id = $${vals.length}`); }
  if (f.type) { vals.push(f.type.endsWith('*') ? f.type.slice(0, -1) + '%' : f.type); where.push(`a.type like $${vals.length}`); }
  if (f.actor) { vals.push(`%${f.actor.toLowerCase()}%`); where.push(`lower(a.actor) like $${vals.length}`); }
  vals.push(limit);
  return q(`select a.*, c.email from activity a left join customers c on c.id = a.customer_id ${where.length ? 'where ' + where.join(' and ') : ''} order by a.created_at desc limit $${vals.length}`, vals);
}

export async function listExplorers(search?: string) {
  const vals: unknown[] = [];
  let where = '';
  if (search) { vals.push(`%${search.toLowerCase()}%`); where = `where lower(e.first_name) like $1 or lower(coalesce(e.last_name,'')) like $1`; }
  return q(
    `select e.*, c.email as purchaser_email, c.first_name as purchaser_first, c.last_name as purchaser_last,
       (select json_agg(json_build_object('plan_id', p.id, 'product', p.product_key, 'status', p.status, 'start_date', p.start_date) order by p.id) from plans p where p.explorer_id = e.id) as plans
     from explorers e join customers c on c.id = e.customer_id ${where} order by e.first_name limit 500`,
    vals,
  );
}

export async function syncStatus() {
  const [counts, hooks, lastImport, missing, dups, lastOk, lastErr] = await Promise.all([
    one(`select (select count(*)::int from orders) as orders, (select count(*)::int from orders where shopify_order_id is not null) as with_shopify_id,
                (select count(*)::int from customers where shopify_customer_id is null) as customers_missing_shopify_id`),
    q(`select topic, status, message, shopify_id, received_at from webhook_log order by id desc limit 10`),
    one(`select message, created_at from activity where type = 'order.received' and actor <> 'shopify' order by created_at desc limit 1`),
    q(`select id, order_number, source from orders where shopify_order_id is null order by ordered_at`),
    q(`select shopify_order_id, count(*)::int n from orders where shopify_order_id is not null group by shopify_order_id having count(*) > 1`),
    one(`select received_at, topic from webhook_log where status in ('ok','duplicate','test') order by id desc limit 1`),
    one(`select received_at, topic, message from webhook_log where status = 'error' order by id desc limit 1`),
  ]);
  return { ...counts, last_webhook_ok: lastOk, last_webhook_error: lastErr, recent_webhooks: hooks, last_manual_import: lastImport, orders_missing_shopify_id: missing, duplicate_shopify_ids: dups };
}

export async function setContacts(customerId: number, contacts: { name?: string; email?: string; role?: string; is_primary_email?: boolean }[]) {
  await q(`delete from customer_contacts where customer_id = $1`, [customerId]);
  for (const k of contacts) {
    if (!k.name && !k.email) continue;
    const role = ['purchaser', 'correspondent', 'recipient'].includes(String(k.role)) ? k.role : 'correspondent';
    await q(`insert into customer_contacts (customer_id, name, email, role, is_primary_email) values ($1,$2,$3,$4,$5)`, [customerId, k.name ?? null, k.email ? String(k.email).toLowerCase() : null, role, !!k.is_primary_email]);
  }
}

export async function listRuns() {
  return q(`select r.*, (select count(*)::int from shipments s where s.run_id = r.id) as envelopes,
              (select count(*)::int from shipments s where s.run_id = r.id and s.status = 'posted') as posted
            from runs r order by r.created_at desc limit 100`);
}
