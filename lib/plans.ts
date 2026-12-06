import { one, q } from './db';
import { logActivity } from './activity';
import { scheduleFor } from './packs';
import { sendKlaviyoEvent } from './klaviyo';

export const PLAN_FIELDS = [
  'is_gift', 'gift_from', 'gift_message', 'start_date', 'packs_total', 'letter_ending', 'voice_message', 'voice_url',
  'ship_to_name', 'address1', 'address2', 'suburb', 'state', 'postcode', 'country', 'notes', 'status',
] as const;

export type ExplorerInput = {
  first_name: string;
  last_name?: string | null;
  age?: number | null;
  age_band?: string | null;
  birthday?: string | null;
  notes?: string | null;
};

export type PlanPatch = Partial<Record<(typeof PLAN_FIELDS)[number], any>>;

export function addressComplete(p: any) {
  return !!(p.ship_to_name && p.address1 && p.suburb && p.state && /^\d{4}$/.test(String(p.postcode ?? '').trim()));
}

export function missingForPlan(p: any): string[] {
  if (p.series_key === 'digital') return [];
  const m: string[] = [];
  if (!p.explorer_id) m.push("child's first name");
  if (!p.start_date) m.push('start date');
  if (!addressComplete(p)) m.push('postal address');
  return m;
}

export async function findOrCreateExplorer(customerId: number, e: ExplorerInput, actor = 'system') {
  const name = e.first_name.trim();
  let ex = await one(`select * from explorers where customer_id = $1 and lower(first_name) = lower($2) order by id limit 1`, [customerId, name]);
  if (!ex) {
    ex = await one(
      `insert into explorers (customer_id, first_name, last_name, age, birthday, notes, age_band) values ($1,$2,$3,$4,$5,$6,$7) returning *`,
      [customerId, name, e.last_name ?? null, e.age ?? null, e.birthday || null, e.notes ?? '', e.age_band ?? null],
    );
    await logActivity({ type: 'explorer.created', message: `Explorer ${name} added`, customer_id: customerId, actor });
  } else {
    await q(
      `update explorers set last_name = coalesce($2, last_name), age = coalesce($3, age), birthday = coalesce($4, birthday), age_band = coalesce($5, age_band) where id = $1`,
      [ex.id, e.last_name ?? null, e.age ?? null, e.birthday || null, e.age_band ?? null],
    );
  }
  return ex!;
}

// Create any envelopes the plan is owed that don't exist yet, and move the due dates of
// envelopes that haven't been printed if the start date changed.
export async function syncShipments(planId: number) {
  const p = await one(`select * from plans where id = $1`, [planId]);
  if (!p || p.status !== 'active' || !p.start_date || p.series_key === 'digital') return;
  const start = String(p.start_date).slice(0, 10);
  for (const s of scheduleFor(p.series_key, start, p.packs_total ?? 0)) {
    await q(
      `insert into shipments (plan_id, pack_key, seq, kind, due_date) values ($1,$2,$3,$4,$5)
       on conflict (plan_id, pack_key) do update set due_date = excluded.due_date where shipments.status = 'scheduled'`,
      [planId, s.pack_key, s.seq, s.kind, s.due_date],
    );
  }
}

// A plan becomes active once it has a child, a start date and a full address.
export async function refreshPlanStatus(planId: number, actor = 'system') {
  const p = await one(`select * from plans where id = $1`, [planId]);
  if (!p || p.series_key === 'digital') return p;
  if (['cancelled', 'paused', 'complete'].includes(p.status)) return p;
  const ready = missingForPlan(p).length === 0;
  if (ready && p.status !== 'active') {
    await q(`update plans set status = 'active', updated_at = now() where id = $1`, [planId]);
    if (p.series_key === 'season-1') {
      await q(`update explorers set explorer_no = nextval('explorer_no_seq') where id = $1 and explorer_no is null`, [p.explorer_id]);
    }
    await logActivity({ type: 'plan.active', message: `Plan #${planId} is active and scheduled`, customer_id: p.customer_id, plan_id: planId, actor });
  } else if (!ready && p.status === 'active') {
    await q(`update plans set status = 'awaiting_details', updated_at = now() where id = $1`, [planId]);
  }
  await syncShipments(planId);
  await completeIfDone(planId);
  return one(`select * from plans where id = $1`, [planId]);
}

export async function completeIfDone(planId: number) {
  const r = await one(
    `select p.packs_total, p.series_key, count(s.*) filter (where s.kind = 'main' and s.status = 'posted') as posted
     from plans p left join shipments s on s.plan_id = p.id where p.id = $1 group by p.id`,
    [planId],
  );
  if (!r || r.series_key === 'digital' || !r.packs_total) return;
  const allPosted = await one(`select count(*)::int as n from shipments where plan_id = $1 and status not in ('posted','cancelled')`, [planId]);
  if (Number(r.posted) >= Number(r.packs_total) && allPosted && allPosted.n === 0) {
    await q(`update plans set status = 'complete', updated_at = now() where id = $1 and status = 'active'`, [planId]);
  }
}

export async function updatePlan(planId: number, patch: PlanPatch, explorer: ExplorerInput | null, actor = 'system') {
  const p = await one(`select * from plans where id = $1`, [planId]);
  if (!p) throw new HttpError(404, `Plan ${planId} not found`);
  const sets: string[] = [];
  const vals: unknown[] = [planId];
  for (const f of PLAN_FIELDS) {
    if (patch[f] === undefined) continue;
    let v = patch[f];
    if (typeof v === 'string') v = v.trim();
    if (v === '' && !['notes', 'address2', 'gift_message'].includes(f)) v = null;
    if (f === 'letter_ending' && v && !['A', 'B'].includes(String(v).toUpperCase())) throw new HttpError(400, 'letter_ending must be A or B');
    if (f === 'letter_ending' && v) v = String(v).toUpperCase();
    if (f === 'state' && v) v = String(v).toUpperCase();
    if (f === 'start_date' && v && !/^\d{4}-\d{2}-\d{2}$/.test(String(v))) throw new HttpError(400, 'start_date must be YYYY-MM-DD');
    if (f === 'status' && v && !['awaiting_details', 'active', 'paused', 'complete', 'cancelled', 'to_do', 'done'].includes(String(v))) throw new HttpError(400, 'Unknown status');
    vals.push(v);
    sets.push(`${f} = $${vals.length}`);
  }
  if (explorer?.first_name) {
    const ex = await findOrCreateExplorer(p.customer_id, explorer, actor);
    vals.push(ex.id);
    sets.push(`explorer_id = $${vals.length}`);
  }
  if (sets.length) {
    await q(`update plans set ${sets.join(', ')}, updated_at = now() where id = $1`, vals);
    await logActivity({ type: 'plan.updated', message: `Plan #${planId} updated (${Object.keys(patch).concat(explorer?.first_name ? ['explorer'] : []).join(', ')})`, customer_id: p.customer_id, plan_id: planId, actor, data: { patch, explorer } });
  }
  if (patch.status === 'cancelled') {
    await q(`update shipments set status = 'cancelled' where plan_id = $1 and status = 'scheduled'`, [planId]);
  }
  const before = p.status;
  const after = await refreshPlanStatus(planId, actor);
  if (before !== 'active' && after?.status === 'active') await notifyDetailsReceived(planId);
  return after;
}

async function notifyDetailsReceived(planId: number) {
  const p = await one(
    `select p.*, c.email, c.first_name as buyer_first, c.last_name as buyer_last, e.first_name as child, e.explorer_no, o.order_number
     from plans p join customers c on c.id = p.customer_id left join explorers e on e.id = p.explorer_id left join orders o on o.id = p.order_id where p.id = $1`,
    [planId],
  );
  if (!p) return;
  await sendKlaviyoEvent('Explorer Details Received', p.email, { first_name: p.buyer_first, last_name: p.buyer_last }, {
    explorer_name: p.child, explorer_no: p.explorer_no, product: p.product_key, series: p.series_key, is_gift: p.is_gift,
    start_date: p.start_date ? String(p.start_date).slice(0, 10) : null, order_number: p.order_number,
  }, `details-${planId}`).catch(() => undefined);
}

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
