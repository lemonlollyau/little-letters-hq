import { one, q } from './db';
import { autoCertificatesForOrder } from './certificates';
import { logActivity } from './activity';
import { matchProduct, productLabel } from './products';
import { findOrCreateExplorer, HttpError, missingForPlan, refreshPlanStatus, updatePlan, type ExplorerInput, type PlanPatch } from './plans';
import { csvObjects } from './csv';
import { todayAdelaide } from './packs';
import { propsToDetails, startFromAnswer, toIsoDate, parseAgeBand } from './props';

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
  financial_status?: string;
  fulfillment_status?: string;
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
    financial_status: o.financial_status || undefined,
    fulfillment_status: o.fulfillment_status || undefined,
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
        financial_status: r['Financial Status'] || undefined,
        fulfillment_status: r['Fulfillment Status'] || undefined,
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
  const lineProps = o.lines.flatMap((l) => Object.entries(l.properties).map(([name, value]) => ({ line: l.title, name, value: String(value).trim() })));
  const order = (await one(
    `insert into orders (shopify_order_id, order_number, customer_id, source, total_cents, currency, note, ordered_at, raw, financial_status, fulfillment_status, properties)
     values ($1,$2,$3,$4,$5,$6,$7,coalesce($8::timestamptz, now()),$9,$10,$11,$12) returning *`,
    [o.shopify_order_id ?? null, o.order_number, cust.id, o.source, o.total_cents ?? null, o.currency ?? null, o.note ?? null, o.ordered_at ?? null, o.raw ? JSON.stringify(o.raw) : null,
     o.financial_status ?? null, o.fulfillment_status ?? null, JSON.stringify(lineProps)],
  ))!;
  const orderDate = toIsoDate(o.ordered_at) ?? today();
  const ship = o.shipping ?? {};
  const created: number[] = [];
  const renewals: number[] = [];
  const unmapped: string[] = [];
  const digital: { key: string; title: string; ref: string; child?: string }[] = [];
  const giftMemberships: number[] = []; // gift story plans: each one comes with a printable certificate

  for (const line of o.lines) {
    const rule = matchProduct(line.title, line.sku);
    if (!rule) { unmapped.push(line.title); continue; }
    if (rule.series === 'included') continue;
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
      const fromAnswer = startFromAnswer(det.start, orderDate);
      const startSource = fromAnswer ? 'shopify' : startDefault ? 'default' : null;
      const renews = rule.key === 'annual-explorer' || rule.key === 'monthly-explorer';
      const plan = (await one(
        `insert into plans (order_id, customer_id, product_key, series_key, line_ref, is_gift, gift_from, gift_message, start_date, packs_total,
            ship_to_name, address1, address2, suburb, state, postcode, country, start_date_source, auto_renew, renewal_policy)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20) returning *`,
        [order.id, cust.id, rule.key, rule.series, `${o.shopify_order_id ?? o.order_number}:${line.ref}:${k}`, rule.gift || !!det.from, det.from ?? null, det.message ?? null,
         fromAnswer ?? startDefault, rule.packs,
         ship.name ?? null, ship.address1 ?? null, ship.address2 ?? null, ship.suburb ?? null, ship.state ? String(ship.state).toUpperCase() : null, ship.postcode ?? null, ship.country || 'AU',
         startSource, renews ? 'yes' : 'no', renews ? 'shopify_subscription' : 'none'],
      ))!;
      created.push(plan.id);
      if ((rule.gift || !!det.from) && (rule.series === 'season-1' || rule.series === 'lantern-point') && rule.key !== 'reviewer-pack') giftMemberships.push(plan.id);
      if (det.child) {
        const band = parseAgeBand(det.ageBandRaw);
        const ex = await findOrCreateExplorer(cust.id, { first_name: det.child, age: det.age ? Number(det.age) || null : null, age_band: band.age_band, track: band.track }, actor);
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
      `insert into plans (order_id, customer_id, product_key, series_key, line_ref, status, is_gift, voice_message, auto_renew, renewal_policy) values ($1,$2,$3,'digital',$4,'to_do',$5,$6,'no','none') returning id`,
      [order.id, cust.id, d.key, `${o.shopify_order_id ?? o.order_number}:${d.ref}`, d.key === 'certificate', d.key === 'voice-message'],
    ))!;
    if (d.child) {
      const ex = await findOrCreateExplorer(cust.id, { first_name: d.child }, actor);
      await q(`update plans set explorer_id = $2 where id = $1`, [plan.id, ex.id]);
    }
    created.push(plan.id);
  }

  // Every gift comes with a printable certificate (the shop promises it). If the order didn't
  // include the free Christmas Gift Certificate line for each gift, add a certificate to-do tied to
  // that gift, so HQ makes it once the child and start date are known.
  const certLines = digital.filter((d) => d.key === 'certificate').length;
  for (const giftId of giftMemberships.slice(certLines)) {
    const g = (await one(`select explorer_id from plans where id = $1`, [giftId]))!;
    const cert = (await one(
      `insert into plans (order_id, customer_id, product_key, series_key, line_ref, status, is_gift, explorer_id, certificate_for_plan_id, auto_renew, renewal_policy, notes)
       values ($1,$2,'certificate','digital',$3,'to_do',true,$4,$5,'no','none','Added by HQ: every gift includes a printable certificate.') returning id`,
      [order.id, cust.id, `${o.shopify_order_id ?? o.order_number}:gift-certificate:${giftId}`, g.explorer_id ?? null, giftId],
    ))!;
    created.push(cert.id);
  }

  if (unmapped.length) await q(`update orders set unmapped_items = $2 where id = $1`, [order.id, JSON.stringify(unmapped)]);
  for (const id of created) await refreshPlanStatus(id, actor);
  // Product-page answers can already give the child and start date: make those certificates now.
  await autoCertificatesForOrder(order.id, actor);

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
  start_date_source?: string;
  start_date_confirmed?: boolean;
  confirm_change?: boolean;
  communication_id?: number;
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
  if (input.start_date_source) patch.start_date_source = input.start_date_source;
  if (input.start_date_confirmed != null) patch.start_date_confirmed = input.start_date_confirmed;
  if (input.confirm_change != null) patch.confirm_change = input.confirm_change;
  if (input.communication_id != null) patch.communication_id = input.communication_id;
  if (input.ship_to) {
    const s = input.ship_to;
    Object.assign(patch, { ship_to_name: s.name, address1: s.address1, address2: s.address2 ?? '', suburb: s.suburb, state: s.state, postcode: s.postcode, country: s.country || 'AU' });
  }
  const out = [];
  for (const p of plans) {
    const band = parseAgeBand((input.explorer as any).age_band ?? (input.explorer as any).age_band_raw);
    const ex: ExplorerInput = { ...input.explorer, age_band: band.age_band ?? undefined, track: (input.explorer as any).track ?? band.track ?? undefined };
    const updated = await updatePlan(p.id, patch, ex, actor);
    out.push({ plan_id: p.id, product: p.product_key, status: updated?.status, missing: missingForPlan(updated) });
  }
  // A certificate on this order can be made as soon as its child and start date are known.
  await autoCertificatesForOrder(order.id, actor);
  return { order_number: order.order_number, plans: out };
}
