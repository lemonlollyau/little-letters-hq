import { one, q } from './db';
import { logActivity } from './activity';
import { matchProduct, productLabel } from './products';
import { findOrCreateExplorer, HttpError, missingForPlan, refreshPlanStatus, updatePlan, type ExplorerInput, type PlanPatch } from './plans';
import { csvObjects } from './csv';
import { todayAdelaide } from './packs';

export type Address = { name?: string; address1?: string; address2?: string; suburb?: string; state?: string; postcode?: string; country?: string; phone?: string };

export type NormLine = { ref: string; title: string; sku?: string; quantity: number; properties: Record<string, string> };

export type NormOrder = {
  source: string;
  shopify_order_id?: string;
  order_number: string;
  email: string;
  customer: { shopify_id?: string; first_name?: string; last_name?: string; phone?: string };
  ordered_at?: string;
  total_cents?: number;
  currency?: string;
  note?: string;
  shipping?: Address;
  lines: NormLine[];
  raw?: unknown;
};

const today = () => todayAdelaide();

// ---- Shopify "Order payment" webhook JSON -> NormOrder ----
export function fromShopifyWebhook(o: any): NormOrder {
  const sa = o.shipping_address || o.billing_address || {};
  const cust = o.customer || {};
  return {
    source: 'shopify-webhook',
    shopify_order_id: String(o.id),
    order_number: String(o.name || `#${o.order_number}`),
    email: String(o.email || o.contact_email || cust.email || '').toLowerCase(),
    customer: { shopify_id: cust.id ? String(cust.id) : undefined, first_name: cust.first_name || sa.first_name, last_name: cust.last_name || sa.last_name, phone: cust.phone || sa.phone },
    ordered_at: o.processed_at || o.created_at,
    total_cents: o.total_price != null ? Math.round(Number(o.total_price) * 100) : undefined,
    currency: o.currency,
    note: [o.note, ...(o.note_attributes || []).map((a: any) => `${a.name}: ${a.value}`)].filter(Boolean).join('\n') || undefined,
    shipping: { name: sa.name, address1: sa.address1, address2: sa.address2, suburb: sa.city, state: sa.province_code || sa.province, postcode: sa.zip, country: sa.country_code, phone: sa.phone },
    lines: (o.line_items || []).map((li: any) => ({
      ref: String(li.id),
      title: [li.title, li.variant_title].filter(Boolean).join(' - '),
      sku: li.sku || undefined,
      quantity: Number(li.quantity || 1),
      properties: Object.fromEntries((li.properties || []).filter((p: any) => p && p.name && !String(p.name).startsWith('_')).map((p: any) => [String(p.name), String(p.value ?? '')])),
    })),
    raw: o,
  };
}

// ---- Shopify admin "Export orders" CSV -> NormOrder[] (one row per line item) ----
export function fromShopifyCsv(text: string): NormOrder[] {
  const rows = csvObjects(text);
  if (!rows.length || !('Name' in rows[0]) || !('Lineitem name' in rows[0])) {
    throw new HttpError(400, 'This does not look like a Shopify orders export. Use Orders > Export > "Plain CSV file".');
  }
  const byName = new Map<string, NormOrder>();
  for (const r of rows) {
    const name = r['Name'];
    if (!name) continue;
    let o = byName.get(name);
    if (!o) {
      const [first, ...rest] = (r['Billing Name'] || r['Shipping Name'] || '').split(' ');
      o = {
        source: 'shopify-csv',
        shopify_order_id: r['Id'] || undefined,
        order_number: name,
        email: (r['Email'] || '').toLowerCase(),
        customer: { first_name: first || undefined, last_name: rest.join(' ') || undefined, phone: r['Phone'] || r['Shipping Phone'] || undefined },
        ordered_at: r['Paid at'] || r['Created at'] || undefined,
        total_cents: r['Total'] ? Math.round(Number(r['Total']) * 100) : undefined,
        currency: r['Currency'] || undefined,
        note: [r['Notes'], r['Note Attributes']].filter(Boolean).join('\n') || undefined,
        shipping: {
          name: r['Shipping Name'], address1: r['Shipping Address1'] || r['Shipping Street'], address2: r['Shipping Address2'],
          suburb: r['Shipping City'], state: r['Shipping Province'], postcode: (r['Shipping Zip'] || '').replace(/^'/, ''), country: r['Shipping Country'], phone: r['Shipping Phone'],
        },
        lines: [],
      };
      byName.set(name, o);
    }
    if (r['Lineitem name']) {
      o.lines.push({ ref: `csv${o.lines.length + 1}`, title: r['Lineitem name'], sku: r['Lineitem sku'] || undefined, quantity: Number(r['Lineitem quantity'] || 1), properties: {} });
    }
  }
  return [...byName.values()];
}

// Line item properties the Shopify product forms send. On the live site (Dec 2026) they are:
//   "Child's first name", "Age band" (e.g. "Ages 8–10 · Solo Adventurer"),
//   "When should the first letter arrive?" ("As soon as possible" / "Postmarked 1 January (perfect for Christmas)"),
//   "Adventure start date" (YYYY-MM-DD, gifts), "Gift from", "Gift message".
function propsToDetails(props: Record<string, string>) {
  const get = (re: RegExp) => Object.entries(props).find(([k]) => re.test(k))?.[1]?.trim() || undefined;
  return {
    child: get(/child|explorer|recipient.*name|kid/i),
    ageBand: get(/age band|age group|ages/i),
    age: get(/^age$|child.*age|how old/i),
    start: get(/start|arrive|first letter|postmark/i),
    from: get(/\bfrom\b|giver/i),
    message: get(/message|note/i),
  };
}

// Turns a start-date answer into YYYY-MM-DD. "As soon as possible" = the order date;
// "Postmarked 1 January" = the next 1 January after the order; a date is used as given.
function startFromAnswer(answer: string | undefined, orderDate: string): string | undefined {
  if (!answer) return undefined;
  const iso = answer.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return iso[0];
  if (/soon|asap|straight away|immediately|\bnow\b/i.test(answer)) return orderDate;
  const months = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  const m = answer.toLowerCase().match(new RegExp(`(\\d{1,2})\\s*(${months.join('|')})`));
  if (m) {
    const mo = months.indexOf(m[2]) + 1;
    const [oy, om, od] = orderDate.split('-').map(Number);
    const day = Number(m[1]);
    const year = mo < om || (mo === om && day < od) ? oy + 1 : oy;
    return `${year}-${String(mo).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }
  return toIsoDate(answer);
}

function toIsoDate(s?: string) {
  if (!s) return undefined;
  const m = s.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (m) return m[0];
  const d = new Date(s);
  return isNaN(+d) ? undefined : d.toISOString().slice(0, 10);
}

async function upsertCustomer(o: NormOrder) {
  if (!o.email) throw new HttpError(400, `Order ${o.order_number} has no email address`);
  const c = await one(
    `insert into customers (email, shopify_customer_id, first_name, last_name, phone) values ($1,$2,$3,$4,$5)
     on conflict (email) do update set
       shopify_customer_id = coalesce(customers.shopify_customer_id, excluded.shopify_customer_id),
       first_name = coalesce(customers.first_name, excluded.first_name),
       last_name = coalesce(customers.last_name, excluded.last_name),
       phone = coalesce(customers.phone, excluded.phone),
       updated_at = now()
     returning *`,
    [o.email, o.customer.shopify_id ?? null, o.customer.first_name ?? null, o.customer.last_name ?? null, o.customer.phone ?? null],
  );
  return c!;
}

export type IngestResult = { order_number: string; order_id: number; duplicate: boolean; plans: number[]; unmapped: string[]; renewals: number[] };

// Turn one order into a customer, an order row and plans. Safe to call twice for the same
// order: the second call changes nothing and returns duplicate: true.
export async function ingestOrder(o: NormOrder, actor = 'shopify'): Promise<IngestResult> {
  const existing = await one(
    `select id from orders where (shopify_order_id is not null and shopify_order_id = $1) or order_number = $2`,
    [o.shopify_order_id ?? null, o.order_number],
  );
  if (existing) return { order_number: o.order_number, order_id: existing.id, duplicate: true, plans: [], unmapped: [], renewals: [] };

  const cust = await upsertCustomer(o);
  const order = (await one(
    `insert into orders (shopify_order_id, order_number, customer_id, source, total_cents, currency, note, ordered_at, raw)
     values ($1,$2,$3,$4,$5,$6,$7,coalesce($8::timestamptz, now()),$9) returning *`,
    [o.shopify_order_id ?? null, o.order_number, cust.id, o.source, o.total_cents ?? null, o.currency ?? null, o.note ?? null, o.ordered_at ?? null, o.raw ? JSON.stringify(o.raw) : null],
  ))!;
  const orderDate = toIsoDate(o.ordered_at) ?? today();
  const ship = o.shipping ?? {};
  const created: number[] = [];
  const renewals: number[] = [];
  const unmapped: string[] = [];
  const digital: { key: string; title: string; ref: string; child?: string }[] = [];

  for (const line of o.lines) {
    const rule = matchProduct(line.title, line.sku);
    if (!rule) { unmapped.push(line.title); continue; }
    if (rule.series === 'digital') { const child = propsToDetails(line.properties).child; for (let k = 0; k < line.quantity; k++) digital.push({ key: rule.key, title: line.title, ref: `${line.ref}:${k}`, child }); continue; }
    const det = propsToDetails(line.properties);

    for (let k = 0; k < line.quantity; k++) {
      // Monthly subscription renewals add one more pack to the child's existing plan.
      if (rule.renews && rule.key === 'monthly-explorer') {
        const prev = await q(
          `select p.*, e.first_name as explorer_first from plans p left join explorers e on e.id = p.explorer_id
           where p.customer_id = $1 and p.product_key = 'monthly-explorer' and p.status in ('active','awaiting_details','paused') order by p.id`,
          [cust.id],
        );
        const match = det.child ? prev.find((p) => p.explorer_first?.toLowerCase() === det.child!.toLowerCase()) : prev.length === 1 ? prev[0] : undefined;
        if (match) {
          await q(`update plans set packs_total = coalesce(packs_total,0) + 1, updated_at = now() where id = $1`, [match.id]);
          await logActivity({ type: 'plan.renewed', message: `Monthly renewal ${o.order_number}: plan #${match.id} now has ${Number(match.packs_total ?? 0) + 1} packs`, customer_id: cust.id, order_id: order.id, plan_id: match.id, actor });
          await refreshPlanStatus(match.id, actor);
          renewals.push(match.id);
          continue;
        }
        if (prev.length > 1) {
          await logActivity({ type: 'order.review', message: `${o.order_number}: monthly renewal but this customer has ${prev.length} monthly plans. Created a new plan; merge it by hand if it is a renewal.`, customer_id: cust.id, order_id: order.id, actor });
        }
      }
      const startDefault = rule.series === 'christmas-2026' ? orderDate : rule.gift ? null : orderDate;
      const plan = (await one(
        `insert into plans (order_id, customer_id, product_key, series_key, line_ref, is_gift, gift_from, gift_message, start_date, packs_total,
            ship_to_name, address1, address2, suburb, state, postcode, country)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) returning *`,
        [order.id, cust.id, rule.key, rule.series, `${o.shopify_order_id ?? o.order_number}:${line.ref}:${k}`, rule.gift, det.from ?? null, det.message ?? null,
         startFromAnswer(det.start, orderDate) ?? startDefault, rule.packs,
         ship.name ?? null, ship.address1 ?? null, ship.address2 ?? null, ship.suburb ?? null, ship.state ? String(ship.state).toUpperCase() : null, ship.postcode ?? null, ship.country || 'AU'],
      ))!;
      created.push(plan.id);
      if (det.child) {
        const ex = await findOrCreateExplorer(cust.id, { first_name: det.child, age: det.age ? Number(det.age) || null : null, age_band: det.ageBand ?? null }, actor);
        await q(`update plans set explorer_id = $2 where id = $1`, [plan.id, ex.id]);
      }
    }
  }

  // Voice message add-on goes on the Christmas Pack in the same order; certificate is a to-do.
  for (const d of digital) {
    if (d.key === 'voice-message') {
      const xmas = await one(`select id from plans where order_id = $1 and product_key = 'christmas-package' and voice_message = false order by id limit 1`, [order.id]);
      if (xmas) { await q(`update plans set voice_message = true where id = $1`, [xmas.id]); continue; }
    }
    const plan = (await one(
      `insert into plans (order_id, customer_id, product_key, series_key, line_ref, status, is_gift, voice_message) values ($1,$2,$3,'digital',$4,'to_do',$5,$6) returning id`,
      [order.id, cust.id, d.key, `${o.shopify_order_id ?? o.order_number}:${d.ref}`, d.key === 'certificate', d.key === 'voice-message'],
    ))!;
    if (d.child) {
      const ex = await findOrCreateExplorer(cust.id, { first_name: d.child }, actor);
      await q(`update plans set explorer_id = $2 where id = $1`, [plan.id, ex.id]);
    }
    created.push(plan.id);
  }

  if (unmapped.length) await q(`update orders set unmapped_items = $2 where id = $1`, [order.id, JSON.stringify(unmapped)]);
  for (const id of created) await refreshPlanStatus(id, actor);

  const summary = o.lines.map((l) => `${l.quantity > 1 ? l.quantity + ' × ' : ''}${matchProduct(l.title, l.sku) ? productLabel(matchProduct(l.title, l.sku)!.key) : l.title}`).join(', ');
  await logActivity({ type: 'order.received', message: `Order ${o.order_number} received: ${summary}${unmapped.length ? ` (not recognised: ${unmapped.join(', ')})` : ''}`, customer_id: cust.id, order_id: order.id, actor, data: { source: o.source } });
  return { order_number: o.order_number, order_id: order.id, duplicate: false, plans: created, unmapped, renewals };
}

// ---- Personalisation (the Grok bot, or Indy in HQ) ----
export type PersonaliseInput = {
  plan_id?: number;
  product_key?: string;
  explorer: ExplorerInput;
  start_date?: string;
  is_gift?: boolean;
  gift_from?: string;
  gift_message?: string;
  voice_url?: string;
  letter_ending?: 'A' | 'B';
  ship_to?: Address;
  notes?: string;
};

export async function findOrder(ref: string) {
  const r = String(ref).trim();
  const num = r.startsWith('#') ? r : `#${r}`;
  return one(`select * from orders where order_number = $1 or order_number = $2 or shopify_order_id = $3 or id::text = $3`, [r, num, r]);
}

export async function personaliseOrder(orderRef: string, input: PersonaliseInput, actor = 'agent') {
  const order = await findOrder(orderRef);
  if (!order) throw new HttpError(404, `Order ${orderRef} not found. It may not have arrived from Shopify yet.`);
  if (!input?.explorer?.first_name?.trim()) throw new HttpError(400, 'explorer.first_name is required');
  let plans = await q(`select * from plans where order_id = $1 and series_key <> 'digital' order by id`, [order.id]);
  if (input.plan_id) plans = plans.filter((p) => p.id === Number(input.plan_id));
  else if (input.product_key) plans = plans.filter((p) => p.product_key === input.product_key);
  else {
    const waiting = plans.filter((p) => !p.explorer_id);
    if (waiting.length) plans = waiting;
  }
  if (!plans.length) throw new HttpError(404, `No matching plan on order ${order.order_number}. GET /api/v1/orders/${encodeURIComponent(order.order_number)} lists its plans.`);
  const patch: PlanPatch = {};
  if (input.start_date) patch.start_date = toIsoDate(input.start_date);
  if (input.is_gift != null) patch.is_gift = !!input.is_gift;
  if (input.gift_from != null) patch.gift_from = input.gift_from;
  if (input.gift_message != null) patch.gift_message = input.gift_message;
  if (input.voice_url != null) { patch.voice_url = input.voice_url; patch.voice_message = true; }
  if (input.letter_ending) patch.letter_ending = input.letter_ending;
  if (input.notes != null) patch.notes = input.notes;
  if (input.ship_to) {
    const s = input.ship_to;
    Object.assign(patch, { ship_to_name: s.name, address1: s.address1, address2: s.address2 ?? '', suburb: s.suburb, state: s.state, postcode: s.postcode, country: s.country || 'AU' });
  }
  const out = [];
  for (const p of plans) {
    const updated = await updatePlan(p.id, patch, input.explorer, actor);
    out.push({ plan_id: p.id, product: p.product_key, status: updated?.status, missing: missingForPlan(updated) });
  }
  return { order_number: order.order_number, plans: out };
}
