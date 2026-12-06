import { one, q } from './db';
import { logActivity } from './activity';
import { getPack, getSeries, monthLabel, todayAdelaide } from './packs';
import type { Pack } from './packs/types';
import { productLabel } from './products';
import { HttpError, completeIfDone } from './plans';
import { sendKlaviyoEvent } from './klaviyo';
import { getCalendar } from './settings';
import { cutoffFor, type CutoffInfo } from './cutoffs';

const today = () => todayAdelaide();

// Everything the print templates need about one envelope.
export type Recipient = {
  shipment_id: number;
  plan_id: number;
  pack_key: string;
  name: string;
  explorer_no: number | null;
  explorer_no_str: string;
  ending: 'A' | 'B';
  start_month: string;
  voice: boolean;
  voice_url: string | null;
  product_key: string;
  track: string | null;   // explorer track: parent-partnered (6–7) or solo-adventurer (8–10)
  is_gift: boolean;
  gift_from: string | null;
  buyer: string;
  email: string;
  order_number: string | null;
  ship: { name: string; address1: string; address2: string; suburb: string; state: string; postcode: string; country: string };
  due_date: string;
  status: string;
  email_status: string | null;
  tracking_number?: string | null;
  cutoff?: CutoffInfo;
  warnings: string[];
};

const RECIPIENT_SQL = `
  select s.id as shipment_id, s.pack_key, s.due_date, s.status, s.seq, s.kind, s.email_status, s.posted_at, s.tracking_number,
         p.id as plan_id, p.product_key, p.series_key, p.is_gift, p.gift_from, p.letter_ending, p.voice_message, p.voice_url,
         p.ship_to_name, p.address1, p.address2, p.suburb, p.state, p.postcode, p.country, p.order_id, p.explorer_id, p.customer_id,
         e.first_name as child, e.explorer_no, e.track,
         c.email, c.first_name as buyer_first, c.last_name as buyer_last,
         o.order_number
  from shipments s
  join plans p on p.id = s.plan_id
  join customers c on c.id = p.customer_id
  left join explorers e on e.id = p.explorer_id
  left join orders o on o.id = p.order_id`;

async function christmasEnding(r: any): Promise<{ ending: 'A' | 'B'; start: string; warn?: string }> {
  // Ending A = this child also has a Season One membership (same order, or same child on any order).
  const m = await one(
    `select start_date from plans where series_key = 'season-1' and status <> 'cancelled'
       and (order_id = $1 or (explorer_id is not null and explorer_id = $2)) order by start_date nulls last limit 1`,
    [r.order_id, r.explorer_id],
  );
  const auto: 'A' | 'B' = m ? 'A' : 'B';
  const ending = (r.letter_ending === 'A' || r.letter_ending === 'B') ? r.letter_ending : auto;
  const start = m?.start_date ? monthLabel(m.start_date) : '';
  return { ending, start, warn: ending === 'A' && !start ? 'Ending A needs the membership start month. Add a start date to the Season One plan.' : undefined };
}

export async function toRecipient(r: any): Promise<Recipient> {
  const warnings: string[] = [];
  let ending: 'A' | 'B' = 'B';
  let start = '';
  if (r.series_key === 'christmas-2026') {
    const e = await christmasEnding(r);
    ending = e.ending; start = e.start;
    if (e.warn) warnings.push(e.warn);
    if (r.voice_message && !r.voice_url) warnings.push('Voice message bought but no recording link yet: the invitation will show an empty QR box.');
  }
  if (!r.child) warnings.push("No child's name yet.");
  return {
    shipment_id: r.shipment_id,
    plan_id: r.plan_id,
    pack_key: r.pack_key,
    name: r.child ?? '',
    explorer_no: r.explorer_no ?? null,
    explorer_no_str: r.explorer_no ? String(r.explorer_no).padStart(3, '0') : '',
    ending,
    start_month: start,
    voice: !!r.voice_message,
    voice_url: r.voice_url ?? null,
    product_key: r.product_key,
    track: r.track ?? null,
    is_gift: !!r.is_gift,
    gift_from: r.gift_from ?? null,
    buyer: [r.buyer_first, r.buyer_last].filter(Boolean).join(' '),
    email: r.email,
    order_number: r.order_number ?? null,
    ship: { name: r.ship_to_name ?? '', address1: r.address1 ?? '', address2: r.address2 ?? '', suburb: r.suburb ?? '', state: r.state ?? '', postcode: r.postcode ?? '', country: r.country ?? 'AU' },
    due_date: String(r.due_date).slice(0, 10),
    status: r.status,
    email_status: r.email_status ?? null,
    tracking_number: r.tracking_number ?? null,
    warnings,
  };
}

export async function runRecipients(runId: number, packKey: string) {
  const rows = await q(`${RECIPIENT_SQL} where s.run_id = $1 and s.pack_key = $2 and s.status <> 'cancelled' order by s.id`, [runId, packKey]);
  return Promise.all(rows.map(toRecipient));
}

export async function shipmentRecipients(ids: number[]) {
  const rows = await q(`${RECIPIENT_SQL} where s.id = any($1::int[]) order by s.id`, [ids]);
  return Promise.all(rows.map(toRecipient));
}

// Shipments that could go in a run: plan active, pack content ready, due on or before the date.
// Each row carries its address and a cut-off flag, sorted tightest first.
export async function dueShipments(dueBy: string): Promise<any[]> {
  const rows = await q(`${RECIPIENT_SQL} where s.status = 'scheduled' and p.status = 'active' and s.due_date <= $1 order by s.due_date, s.id`, [dueBy]);
  const cal = await getCalendar();
  const t = today();
  return rows
    .map((r: any) => ({ ...r, ready: !!getPack(r.pack_key)?.ready, cutoff: cutoffFor(cal, t, String(r.due_date).slice(0, 10), r.state, r.postcode) }))
    .sort((a: any, b: any) => a.cutoff.urgency - b.cutoff.urgency || String(a.due_date).localeCompare(String(b.due_date)));
}

export async function withCutoffs<T extends { due_date: string; ship: { state: string; postcode: string }; status: string }>(list: T[]) {
  const cal = await getCalendar();
  const t = today();
  return list.map((r) => ({ ...r, cutoff: ['posted', 'cancelled'].includes(r.status) ? undefined : cutoffFor(cal, t, r.due_date, r.ship.state, r.ship.postcode) }));
}

export async function createRun(input: { due_by?: string; pack_keys?: string[]; shipment_ids?: number[]; name?: string }, actor = 'hq') {
  const dueBy = input.due_by || today();
  let rows: any[] = await dueShipments(dueBy);
  if (input.shipment_ids?.length) {
    const want = new Set(input.shipment_ids.map(Number));
    const extra = await q(`${RECIPIENT_SQL} where s.id = any($1::int[]) and s.status = 'scheduled' and p.status = 'active'`, [[...want]]);
    rows = extra.map((r: any) => ({ ...r, ready: !!getPack(r.pack_key)?.ready }));
  }
  if (input.pack_keys?.length) rows = rows.filter((r) => input.pack_keys!.includes(r.pack_key));
  const notReady = rows.filter((r) => !r.ready);
  rows = rows.filter((r) => r.ready);
  if (!rows.length) {
    throw new HttpError(400, notReady.length
      ? `Nothing printable: ${notReady.length} envelope(s) are due but their pack content isn't built yet (${[...new Set(notReady.map((r) => r.pack_key))].join(', ')}).`
      : `No envelopes are due on or before ${dueBy}.`);
  }
  const packs = [...new Set(rows.map((r) => r.pack_key))];
  const name = input.name || `${new Date().toLocaleDateString('en-AU', { day: 'numeric', month: 'short', timeZone: 'Australia/Adelaide' })} · ${packs.map((k) => getPack(k)?.title ?? k).join(' + ')}`;
  const run = (await one(`insert into runs (name) values ($1) returning *`, [name]))!;
  await q(`update shipments set run_id = $1, status = 'in_run' where id = any($2::int[])`, [run.id, rows.map((r) => r.shipment_id)]);
  await logActivity({ type: 'run.created', message: `Print run #${run.id} "${name}": ${rows.length} envelope(s)`, actor, data: { shipment_ids: rows.map((r) => r.shipment_id) } });
  return { run, count: rows.length, skipped_not_ready: notReady.map((r) => ({ shipment_id: r.shipment_id, pack_key: r.pack_key })) };
}

export async function getRun(runId: number) {
  const run = await one(`select * from runs where id = $1`, [runId]);
  if (!run) throw new HttpError(404, `Run ${runId} not found`);
  const rows = await q(`${RECIPIENT_SQL} where s.run_id = $1 order by s.pack_key, s.id`, [runId]);
  const recips = await withCutoffs(await Promise.all(rows.map(toRecipient)));
  const byPack = new Map<string, Recipient[]>();
  for (const r of recips) {
    if (!byPack.has(r.pack_key)) byPack.set(r.pack_key, []);
    byPack.get(r.pack_key)!.push(r);
  }
  const packs = [...byPack.entries()].map(([key, list]) => {
    const pack = getPack(key)!;
    return { key, pack, recipients: list, pick: pickList(pack, list.filter((r) => r.status !== 'cancelled')) };
  });
  return { run, packs, total: recips.length };
}

export function pickList(pack: Pack, list: Recipient[]) {
  return pack.pick.map((p) => {
    const n = p.onlyFor ? list.filter((r) => p.onlyFor!.includes(r.product_key)).length : list.length;
    return { ...p, total: n * (p.qty ?? 1) };
  }).filter((p) => p.total > 0);
}

export async function removeFromRun(shipmentId: number, actor = 'hq') {
  await q(`update shipments set run_id = null, status = 'scheduled', printed_at = null where id = $1 and status in ('in_run','printed')`, [shipmentId]);
  await logActivity({ type: 'shipment.unrun', message: `Envelope #${shipmentId} taken out of its run`, shipment_id: shipmentId, actor });
}

export async function markPrinted(runId: number, actor = 'hq') {
  const rows = await q(`update shipments set status = 'printed', printed_at = now() where run_id = $1 and status = 'in_run' returning id`, [runId]);
  await q(`update runs set status = 'printed' where id = $1 and status = 'open'`, [runId]);
  await logActivity({ type: 'run.printed', message: `Run #${runId} marked printed (${rows.length})`, actor });
  return rows.length;
}

const fmtLong = (d: Date) => d.toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Australia/Adelaide' });

// Mark envelopes as posted. Each main pack with notify: true sends "Pack Posted" to Klaviyo,
// which emails the purchaser.
export async function markPosted(shipmentIds: number[], opts: { posted_at?: string; tracking?: Record<string, string>; send_email?: boolean } = {}, actor = 'hq') {
  if (!shipmentIds.length) throw new HttpError(400, 'shipment_ids is empty');
  const when = opts.posted_at ? new Date(opts.posted_at) : new Date();
  if (isNaN(+when)) throw new HttpError(400, 'posted_at is not a valid date');
  const rows = await q(`${RECIPIENT_SQL} where s.id = any($1::int[])`, [shipmentIds.map(Number)]);
  const results: { shipment_id: number; status: string; email: string }[] = [];
  for (const r of rows) {
    if (r.status === 'posted') { results.push({ shipment_id: r.shipment_id, status: 'already posted', email: 'not resent' }); continue; }
    if (r.status === 'cancelled') { results.push({ shipment_id: r.shipment_id, status: 'cancelled', email: '' }); continue; }
    const tracking = opts.tracking?.[String(r.shipment_id)] ?? null;
    await q(`update shipments set status = 'posted', posted_at = $2, tracking_number = coalesce($3, tracking_number), printed_at = coalesce(printed_at, $2) where id = $1`, [r.shipment_id, when.toISOString(), tracking]);
    const pack = getPack(r.pack_key);
    let email = 'no email for this item';
    if (pack?.notify && opts.send_email !== false) {
      const counts = (await one(
        `select count(*) filter (where kind='main' and status='posted')::int as posted,
                min(due_date) filter (where kind='main' and status in ('scheduled','in_run','printed')) as next_due
         from shipments where plan_id = $1`, [r.plan_id]))!;
      const total = Number(r.packs_total ?? 0) || (pack.series === 'christmas-2026' ? 1 : 0);
      const plan = await one(`select packs_total from plans where id = $1`, [r.plan_id]);
      const packsTotal = Number(plan?.packs_total ?? total);
      const remaining = Math.max(0, packsTotal - counts.posted);
      const res = await sendKlaviyoEvent('Pack Posted', r.email, { first_name: r.buyer_first, last_name: r.buyer_last }, {
        explorer_name: r.child,
        explorer_no: r.explorer_no,
        pack_key: r.pack_key,
        pack_title: pack.emailTitle ?? pack.title,
        series: pack.series,
        series_title: getSeries(pack.series)?.title,
        chapter: pack.seq,
        product: r.product_key,
        product_label: productLabel(r.product_key),
        is_gift: !!r.is_gift,
        gift_from: r.gift_from,
        ship_to_name: r.ship_to_name,
        ship_to_suburb: r.suburb,
        ship_to_state: r.state,
        posted_date: new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Adelaide' }).format(when),
        posted_date_text: fmtLong(when),
        arrival_text: 'Australia Post letters usually arrive in 3–6 business days.',
        tracking_number: tracking,
        packs_posted: counts.posted,
        packs_total: packsTotal,
        packs_remaining: remaining,
        is_final_pack: pack.series === 'season-1' && remaining === 0,
        next_pack_due: counts.next_due ? String(counts.next_due).slice(0, 10) : null,
        order_number: r.order_number,
      }, `pack-posted-${r.shipment_id}`, when);
      email = res.status;
      await q(`update shipments set email_status = $2, email_sent_at = case when $3 then now() else email_sent_at end where id = $1`, [r.shipment_id, res.status, res.ok]);
    }
    await logActivity({ type: 'shipment.posted', message: `${pack?.title ?? r.pack_key} posted to ${r.child ?? 'explorer'}${tracking ? ` (tracking ${tracking})` : ''}. Email: ${email}`, customer_id: r.customer_id, plan_id: r.plan_id, shipment_id: r.shipment_id, order_id: r.order_id, actor });
    await completeIfDone(r.plan_id);
    results.push({ shipment_id: r.shipment_id, status: 'posted', email });
  }
  await q(`update runs set status = 'posted' where id in (select distinct run_id from shipments where id = any($1::int[]) and run_id is not null)
           and not exists (select 1 from shipments s2 where s2.run_id = runs.id and s2.status not in ('posted','cancelled'))`, [shipmentIds.map(Number)]);
  return results;
}
