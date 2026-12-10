// The purchaser's "Tell Pip about your explorer" form (littlelettersclub.com.au/pages/explorer).
// Since 10 Dec 2026 the shop sells first and asks for the child's details after checkout, so
// orders arrive with plans in `awaiting_details`. The order confirmation email links to the form
// with the order's Shopify ID and the purchaser's email; together they act as the key.
//
// What the form may do:
//  - read which items on the order still need an explorer (no names, ages or addresses go back);
//  - fill in details for plans that have no explorer yet. It never overwrites details already
//    given: changes after that go to Pip by email.
import { one, q } from './db';
import { logActivity } from './activity';
import { personaliseOrder } from './orders';
import { autoCertificatesForOrder } from './certificates';
import { productLabel } from './products';
import { HttpError, missingForPlan } from './plans';
import { startFromAnswer, toIsoDate } from './props';
import { todayAdelaide } from './packs';

const AGE_LABEL: Record<string, string> = {
  '6-7': 'Ages 6–7 · Parent Partnered',
  '8-10': 'Ages 8–10 · Solo Adventurer',
};

type FormPlan = {
  plan_id: number;
  product: string;
  label: string;
  kind: 'membership' | 'gift' | 'christmas' | 'reviewer' | 'other';
  has_explorer: boolean;
  needs_start: boolean;
};

function kindOf(p: any): FormPlan['kind'] {
  if (p.product_key === 'christmas-package') return 'christmas';
  if (p.product_key === 'reviewer-pack') return 'reviewer';
  if (p.product_key === 'annual-explorer' || p.product_key === 'monthly-explorer') return 'membership';
  if (p.is_gift || p.product_key === 'annual-gift' || p.product_key === 'three-month-gift') return 'gift';
  return 'other';
}

async function findFormOrder(shopifyOrderId: unknown, email: unknown) {
  const id = String(shopifyOrderId ?? '').replace(/\D/g, '');
  const mail = String(email ?? '').trim().toLowerCase();
  if (!id || !mail) throw new HttpError(400, 'This link is missing its order details. Please use the button in your order email.');
  const order = await one(
    `select o.*, c.email as customer_email from orders o join customers c on c.id = o.customer_id
     where o.shopify_order_id = $1 and lower(c.email) = $2`,
    [id, mail],
  );
  if (!order) throw new HttpError(404, "We couldn't find that order yet. If you've only just ordered, give it a minute and refresh. Otherwise email pip@littlelettersclub.com.au and we'll sort it out.");
  return order;
}

export async function explorerFormInfo(shopifyOrderId: unknown, email: unknown) {
  const order = await findFormOrder(shopifyOrderId, email);
  const plans = await q(`select * from plans where order_id = $1 order by id`, [order.id]);
  const items: FormPlan[] = plans
    .filter((p) => p.series_key !== 'digital')
    .map((p) => ({
      plan_id: p.id,
      product: p.product_key,
      label: productLabel(p.product_key),
      kind: kindOf(p),
      has_explorer: !!p.explorer_id,
      needs_start: kindOf(p) === 'gift' && !p.start_date,
    }));
  const extras = plans.filter((p) => p.series_key === 'digital').map((p) => productLabel(p.product_key));
  return {
    order_number: order.order_number,
    items,
    extras,
    all_done: items.length > 0 && items.every((i) => i.has_explorer),
  };
}

type Entry = { plan_id: number; first_name: string; age_band?: string; start?: string; gift_from?: string; gift_message?: string };

const NAME_OK = /^[\p{L}][\p{L}\p{M} '’.-]{0,29}$/u;

export async function submitExplorerForm(input: any) {
  const order = await findFormOrder(input?.o, input?.e);
  const entries: Entry[] = Array.isArray(input?.plans) ? input.plans : [];
  if (!entries.length) throw new HttpError(400, 'Please fill in at least one explorer.');
  const plans = await q(`select * from plans where order_id = $1 order by id`, [order.id]);
  const orderDate = (order.ordered_at ? toIsoDate(new Date(order.ordered_at).toISOString()) : undefined) ?? todayAdelaide();
  const results: { plan_id: number; status?: string; missing?: string[]; skipped?: string }[] = [];
  let firstExplorerId: number | null = null;

  for (const entry of entries) {
    const plan = plans.find((p) => p.id === Number(entry?.plan_id) && p.series_key !== 'digital');
    if (!plan) throw new HttpError(400, 'One of those items is not on this order. Please refresh the page and try again.');
    if (plan.explorer_id) { results.push({ plan_id: plan.id, skipped: 'already received' }); firstExplorerId ??= plan.explorer_id; continue; }

    const name = String(entry.first_name ?? '').trim().replace(/\s+/g, ' ');
    if (!NAME_OK.test(name)) throw new HttpError(400, `Please check the explorer's first name${name ? ` ("${name.slice(0, 30)}")` : ''}: letters, spaces, hyphens and apostrophes only, up to 30 characters.`);

    const kind = kindOf(plan);
    let start: string | undefined;
    if (kind === 'gift' || kind === 'membership') {
      const s = String(entry.start ?? '').trim();
      if (s === 'asap') start = orderDate;
      else if (s === 'jan1') start = startFromAnswer('1 January', orderDate);
      else if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
        if (s < todayAdelaide()) throw new HttpError(400, 'Please choose a start date from today onwards.');
        start = s;
      } else if (kind === 'gift' && !plan.start_date) throw new HttpError(400, 'Please choose when the adventure should start.');
    }

    const age = AGE_LABEL[String(entry.age_band ?? '')];
    const giftFrom = kind === 'gift' || kind === 'christmas' ? String(entry.gift_from ?? '').trim().slice(0, 60) : '';
    const giftMessage = kind === 'gift' || kind === 'christmas' ? String(entry.gift_message ?? '').trim().slice(0, 300) : '';

    const out = await personaliseOrder(order.order_number, {
      plan_id: plan.id,
      explorer: { first_name: name, ...(age ? { age_band: age } : {}) } as any,
      ...(start ? { start_date: start, start_date_source: 'purchaser_form' } : {}),
      ...(giftFrom ? { gift_from: giftFrom } : {}),
      ...(giftMessage ? { gift_message: giftMessage } : {}),
    }, 'purchaser-form');
    const saved = await one(`select explorer_id from plans where id = $1`, [plan.id]);
    firstExplorerId ??= saved?.explorer_id ?? null;
    results.push({ plan_id: plan.id, status: out.plans[0]?.status, missing: out.plans[0]?.missing });
  }

  // Certificates and voice messages on the same order are for the first explorer named.
  if (firstExplorerId) {
    await q(`update plans set explorer_id = $2, updated_at = now() where order_id = $1 and series_key = 'digital' and explorer_id is null`, [order.id, firstExplorerId]);
    await autoCertificatesForOrder(order.id, 'purchaser-form');
  }

  const after = await q(`select * from plans where order_id = $1 and series_key <> 'digital' order by id`, [order.id]);
  const stillMissing = after.flatMap((p) => missingForPlan(p).map((m) => `${productLabel(p.product_key)}: ${m}`));
  await logActivity({
    type: 'explorer.form',
    message: `${order.order_number}: purchaser filled in the explorer form (${results.filter((r) => !r.skipped).length} item${results.filter((r) => !r.skipped).length === 1 ? '' : 's'})${stillMissing.length ? `. Still missing: ${stillMissing.join('; ')}` : ''}`,
    customer_id: order.customer_id,
    order_id: order.id,
    actor: 'purchaser-form',
  });
  return { ok: true, order_number: order.order_number, plans: results, still_missing: stillMissing };
}
