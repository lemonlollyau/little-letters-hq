import { one, q } from './db';
import { logActivity } from './activity';
import { scheduleFor } from './packs';
import { sendKlaviyoEvent } from './klaviyo';

export const PLAN_FIELDS = [
  'is_gift', 'gift_from', 'gift_message', 'start_date', 'packs_total', 'letter_ending', 'voice_message', 'voice_url',
  'ship_to_name', 'address1', 'address2', 'suburb', 'state', 'postcode', 'country', 'notes', 'status',
  'start_date_source', 'auto_renew', 'renewal_policy', 'shopify_subscription_id', 'renews_at', 'renewal_of_plan_id', 'sent_communication_id',
  'certificate_story',
] as const;

export const PLAN_STATUSES = ['awaiting_details', 'active', 'paused', 'complete', 'cancelled', 'to_do', 'file_ready', 'sent', 'done'];
const ADDRESS_FIELDS = ['ship_to_name', 'address1', 'address2', 'suburb', 'state', 'postcode', 'country'] as const;

export type ExplorerInput = {
  first_name: string;
  last_name?: string | null;
  age?: number | null;
  age_band?: string | null;
  track?: string | null;
  birthday?: string | null;
  notes?: string | null;
};

// Besides plan columns, a patch can carry: start_date_confirmed (true/false), confirm_change
// (true to change a start date the purchaser already confirmed) and communication_id (the
// email that prompted the change, recorded in the history).
export type PlanPatch = Partial<Record<(typeof PLAN_FIELDS)[number] | 'start_date_confirmed' | 'confirm_change' | 'communication_id', any>>;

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
      `insert into explorers (customer_id, first_name, last_name, age, birthday, notes, age_band, track) values ($1,$2,$3,$4,$5,$6,$7,$8) returning *`,
      [customerId, name, e.last_name ?? null, e.age ?? null, e.birthday || null, e.notes ?? '', e.age_band ?? null, e.track ?? null],
    );
    await logActivity({ type: 'explorer.created', message: `Explorer ${name} added`, customer_id: customerId, actor });
  } else {
    await q(
      `update explorers set last_name = coalesce($2, last_name), age = coalesce($3, age), birthday = coalesce($4, birthday), age_band = coalesce($5, age_band), track = coalesce($6, track) where id = $1`,
      [ex.id, e.last_name ?? null, e.age ?? null, e.birthday || null, e.age_band ?? null, e.track ?? null],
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
  const next: Record<string, any> = {};
  for (const f of PLAN_FIELDS) {
    if (patch[f] === undefined) continue;
    let v = patch[f];
    if (typeof v === 'string') v = v.trim();
    if (v === '' && !['notes', 'address2', 'gift_message'].includes(f)) v = null;
    if (f === 'letter_ending' && v && !['A', 'B'].includes(String(v).toUpperCase())) throw new HttpError(400, 'letter_ending must be A or B');
    if (f === 'letter_ending' && v) v = String(v).toUpperCase();
    if (f === 'state' && v) v = String(v).toUpperCase();
    if ((f === 'start_date' || f === 'renews_at') && v && !/^\d{4}-\d{2}-\d{2}$/.test(String(v))) throw new HttpError(400, `${f} must be YYYY-MM-DD`);
    if (f === 'status' && v && !PLAN_STATUSES.includes(String(v))) throw new HttpError(400, `Unknown status. Use one of: ${PLAN_STATUSES.join(', ')}`);
    if (f === 'auto_renew' && v && !['yes', 'no', 'unknown'].includes(String(v))) throw new HttpError(400, 'auto_renew must be yes, no or unknown');
    if (f === 'certificate_story' && v && !['season-1', 'lantern-point'].includes(String(v))) throw new HttpError(400, 'certificate_story must be season-1 or lantern-point (or empty for automatic)');
    if (f === 'start_date_source' && v && !['shopify', 'purchaser_email', 'purchaser_form', 'indy', 'default'].includes(String(v))) throw new HttpError(400, 'start_date_source must be shopify, purchaser_email, purchaser_form, indy or default');
    next[f] = v;
  }

  // A start date the purchaser confirmed is only changed on purpose.
  const startChanging = next.start_date !== undefined && String(next.start_date ?? '') !== String(p.start_date ?? '');
  if (startChanging && p.start_date_confirmed_at && !patch.confirm_change) {
    throw new HttpError(409, `Plan ${planId}'s start date ${p.start_date} was confirmed by the purchaser. Send "confirm_change": true to change it.`);
  }
  if (startChanging && next.start_date_source === undefined) next.start_date_source = actor.startsWith('agent:') ? 'purchaser_email' : 'indy';

  // Certificates and voice messages can only be marked sent/done when something was sent.
  if (p.series_key === 'digital' && ['sent', 'done'].includes(next.status) && next.status !== p.status) {
    const file = await one(`select id from plan_files where plan_id = $1 limit 1`, [planId]);
    const hasVoice = !!(next.voice_url ?? p.voice_url);
    const comm = next.sent_communication_id ?? p.sent_communication_id;
    if (!file && !hasVoice && !comm) {
      throw new HttpError(409, 'Upload the file (POST /api/v1/plans/{id}/files) or give sent_communication_id before marking this sent or done.');
    }
  }
  if (p.series_key === 'digital' && next.status === 'to_do') {
    const file = await one(`select id from plan_files where plan_id = $1 limit 1`, [planId]);
    if (file) next.status = 'file_ready';
  }

  for (const [f, v] of Object.entries(next)) { vals.push(v); sets.push(`${f} = $${vals.length}`); }
  if (next.status === 'sent' || (next.status === 'done' && !p.sent_at)) sets.push(`sent_at = coalesce(sent_at, now())`);
  if (patch.start_date_confirmed === true) sets.push(`start_date_confirmed_at = now()`);
  if (patch.start_date_confirmed === false) sets.push(`start_date_confirmed_at = null`);
  if (explorer?.first_name) {
    const ex = await findOrCreateExplorer(p.customer_id, explorer, actor);
    vals.push(ex.id);
    sets.push(`explorer_id = $${vals.length}`);
  }
  if (sets.length) {
    await q(`update plans set ${sets.join(', ')}, updated_at = now() where id = $1`, vals);
    const keys = Object.keys(patch).filter((k) => !['confirm_change', 'communication_id'].includes(k)).concat(explorer?.first_name ? ['explorer'] : []);
    await logActivity({ type: 'plan.updated', message: `Plan #${planId} updated (${keys.join(', ')})`, customer_id: p.customer_id, plan_id: planId, actor, data: { patch, explorer } });
  }

  // History: address and start date changes keep the old value.
  const addrChanged = ADDRESS_FIELDS.some((f) => next[f] !== undefined && String(next[f] ?? '') !== String(p[f] ?? ''));
  if (addrChanged) {
    const pick = (src: any) => Object.fromEntries(ADDRESS_FIELDS.map((f) => [f, src[f] ?? null]));
    const oldAddr = pick(p);
    const newAddr = { ...oldAddr, ...Object.fromEntries(ADDRESS_FIELDS.filter((f) => next[f] !== undefined).map((f) => [f, next[f]])) };
    if (Object.values(oldAddr).some((v) => v)) {
      await q(`insert into plan_changes (plan_id, kind, old_value, new_value, actor, communication_id) values ($1,'address',$2,$3,$4,$5)`, [planId, JSON.stringify(oldAddr), JSON.stringify(newAddr), actor, patch.communication_id ?? null]);
      const printed = await one(`select count(*)::int n from shipments where plan_id = $1 and status in ('in_run','printed')`, [planId]);
      await logActivity({ type: 'plan.address_changed', message: `Address for plan #${planId} changed from ${[oldAddr.address1, oldAddr.suburb, oldAddr.state].filter(Boolean).join(', ')} to ${[newAddr.address1, newAddr.suburb, newAddr.state].filter(Boolean).join(', ')}${printed?.n ? `. ${printed.n} envelope(s) already in a print run still have the old address: reprint their labels.` : ''}`, customer_id: p.customer_id, plan_id: planId, actor });
    }
  }
  if (startChanging && p.start_date) {
    await q(`insert into plan_changes (plan_id, kind, old_value, new_value, actor, communication_id) values ($1,'start_date',$2,$3,$4,$5)`,
      [planId, JSON.stringify({ start_date: p.start_date, source: p.start_date_source, confirmed_at: p.start_date_confirmed_at }), JSON.stringify({ start_date: next.start_date, source: next.start_date_source }), actor, patch.communication_id ?? null]);
  }

  if (next.status === 'cancelled') {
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
