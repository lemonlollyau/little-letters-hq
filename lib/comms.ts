import { one, q } from './db';
import { logActivity } from './activity';
import { HttpError } from './plans';

// Purchaser email log (P1.1) and the drafts/approvals queue (P1.2). Both live in one table,
// `communications`. A draft is an outbound communication with status drafted or
// pending_approval and a gmail_draft_id. HQ never sends email: Pip sends from Gmail after
// Indy's yes, then PATCHes the row to status "sent" with the sent message id.

export const COMM_STATUSES = ['received', 'awaiting_reply', 'drafted', 'pending_approval', 'approved', 'sent', 'skipped'] as const;
const FIELDS = ['customer_id', 'order_id', 'plan_id', 'direction', 'inbox', 'gmail_message_id', 'gmail_thread_id', 'gmail_draft_id', 'occurred_at', 'subject',
  'from_name', 'from_email', 'to_email', 'summary', 'body_text', 'body_html', 'attachment_names', 'status'] as const;

type Input = Partial<Record<(typeof FIELDS)[number], any>> & { customer_email?: string; order_number?: string };

async function resolveLinks(b: Input) {
  const out: Record<string, any> = { ...b };
  if (!out.customer_id && b.customer_email) {
    const c = await one(`select c.id from customers c left join customer_contacts k on k.customer_id = c.id
                         where lower(c.email) = lower($1) or lower(k.email) = lower($1) order by c.id limit 1`, [b.customer_email]);
    if (c) out.customer_id = c.id;
  }
  if (!out.order_id && b.order_number) {
    const r = String(b.order_number).trim();
    const o = await one(`select id, customer_id from orders where order_number = $1 or order_number = $2`, [r, r.startsWith('#') ? r : `#${r}`]);
    if (o) { out.order_id = o.id; out.customer_id = out.customer_id ?? o.customer_id; }
  }
  if (!out.customer_id && out.plan_id) out.customer_id = (await one(`select customer_id from plans where id = $1`, [out.plan_id]))?.customer_id;
  if (!out.customer_id && out.order_id) out.customer_id = (await one(`select customer_id from orders where id = $1`, [out.order_id]))?.customer_id;
  return out;
}

function validate(v: Record<string, any>, creating: boolean) {
  if (creating && !v.customer_id) throw new HttpError(400, 'customer_id is required (or customer_email / order_number that matches a customer in HQ)');
  if (v.direction !== undefined && !['in', 'out'].includes(v.direction)) throw new HttpError(400, 'direction must be "in" or "out"');
  if (creating && !v.direction) throw new HttpError(400, 'direction is required ("in" or "out")');
  if (v.status !== undefined && !COMM_STATUSES.includes(v.status)) throw new HttpError(400, `status must be one of ${COMM_STATUSES.join(', ')}`);
  if (v.gmail_message_id && !v.inbox && creating) throw new HttpError(400, 'inbox is required with gmail_message_id');
  if (v.attachment_names !== undefined && !Array.isArray(v.attachment_names)) throw new HttpError(400, 'attachment_names must be an array of file names');
  if (v.occurred_at !== undefined && v.occurred_at !== null && isNaN(Date.parse(v.occurred_at))) throw new HttpError(400, 'occurred_at must be a date-time, e.g. 2026-12-05T00:03:00+10:30');
}

function pickFields(v: Record<string, any>) {
  const out: Record<string, any> = {};
  for (const f of FIELDS) if (v[f] !== undefined) out[f] = f === 'attachment_names' ? JSON.stringify(v[f] ?? []) : v[f];
  return out;
}

async function findExisting(v: Record<string, any>) {
  const inbox = v.inbox ?? '';
  if (v.gmail_message_id) {
    const r = await one(`select * from communications where inbox = $1 and gmail_message_id = $2`, [inbox, v.gmail_message_id]);
    if (r) return r;
  }
  if (v.gmail_draft_id) {
    const r = await one(`select * from communications where inbox = $1 and gmail_draft_id = $2`, [inbox, v.gmail_draft_id]);
    if (r) return r;
  }
  return null;
}

async function insertRow(v: Record<string, any>, actor: string) {
  const f = pickFields({ inbox: '', ...v });
  const cols = Object.keys(f);
  const row = await one(
    `insert into communications (${cols.join(', ')}, actor) values (${cols.map((_, i) => `$${i + 1}`).join(', ')}, $${cols.length + 1}) returning *`,
    [...cols.map((c) => f[c]), actor],
  );
  return row!;
}

async function updateRow(id: number, v: Record<string, any>) {
  const f = pickFields(v);
  delete f.customer_id; // never move an email to another customer by accident
  const cols = Object.keys(f);
  if (!cols.length) return one(`select * from communications where id = $1`, [id]);
  return one(`update communications set ${cols.map((c, i) => `${c} = $${i + 2}`).join(', ')}, updated_at = now() where id = $1 returning *`, [id, ...cols.map((c) => f[c])]);
}

function activityFor(c: any, verb: string) {
  const when = c.occurred_at ? new Date(c.occurred_at).toLocaleString('en-AU', { timeZone: 'Australia/Adelaide', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';
  const dir = c.direction === 'in' ? `Email from ${c.from_email ?? c.from_name ?? 'purchaser'}` : `Email to ${c.to_email ?? 'purchaser'}`;
  return `${dir}${when ? ` (${when})` : ''}${c.subject ? `: "${c.subject}"` : ''}${c.status ? ` [${c.status.replace('_', ' ')}]` : ''}${verb ? ` ${verb}` : ''}${c.summary ? ` · ${c.summary}` : ''}`;
}

// Upsert by (inbox, gmail_message_id), else (inbox, gmail_draft_id). A second call with the same
// ids returns the existing row with created: false and changes nothing unless fields differ.
export async function upsertCommunication(input: Input, actor: string) {
  const v = await resolveLinks(input);
  if (!v.status) v.status = v.direction === 'in' ? 'received' : v.gmail_draft_id && !v.gmail_message_id ? 'pending_approval' : 'sent';
  validate(v, true);
  const existing = await findExisting(v);
  if (existing) {
    const changes = Object.fromEntries(Object.entries(pickFields(v)).filter(([k, val]) => k !== 'customer_id' && String(existing[k] ?? '') !== String(val ?? '') && !(k === 'attachment_names' && JSON.stringify(existing[k]) === val)));
    if (!Object.keys(changes).length) return { communication: existing, created: false };
    const updated = await updateRow(existing.id, Object.fromEntries(Object.keys(changes).map((k) => [k, v[k]])));
    await logActivity({ type: updated!.direction === 'in' ? 'email.in' : 'email.out', message: activityFor(updated, 'updated'), customer_id: updated!.customer_id, order_id: updated!.order_id, plan_id: updated!.plan_id, actor, data: { communication_id: updated!.id } });
    return { communication: updated, created: false };
  }
  try {
    const row = await insertRow(v, actor);
    await logActivity({ type: row.direction === 'in' ? 'email.in' : 'email.out', message: activityFor(row, ''), customer_id: row.customer_id, order_id: row.order_id, plan_id: row.plan_id, actor, data: { communication_id: row.id } });
    return { communication: row, created: true };
  } catch (e: any) {
    // Two calls at the same moment: the unique index stops the second; return the first.
    const again = await findExisting(v);
    if (again) return { communication: again, created: false };
    throw e;
  }
}

export async function patchCommunication(id: number, input: Input & { approved?: boolean }, actor: string) {
  const c = await one(`select * from communications where id = $1`, [id]);
  if (!c) throw new HttpError(404, `Communication ${id} not found`);
  const v: Record<string, any> = await resolveLinks({ ...input, customer_id: undefined });
  validate(v, false);
  if (v.gmail_message_id && v.gmail_message_id !== c.gmail_message_id) {
    const clash = await one(`select id from communications where inbox = $1 and gmail_message_id = $2 and id <> $3`, [v.inbox ?? c.inbox, v.gmail_message_id, id]);
    if (clash) throw new HttpError(409, `That Gmail message is already logged as communication ${clash.id}`);
  }
  const updated = await updateRow(id, v);
  if (v.status === 'approved' || v.status === 'skipped') {
    await q(`update communications set approved_by = $2, approved_at = now() where id = $1`, [id, actor]);
  }
  const fresh = await one(`select * from communications where id = $1`, [id]);
  if (v.status && v.status !== c.status) {
    await logActivity({ type: fresh!.direction === 'in' ? 'email.in' : 'email.out', message: activityFor(fresh, `(was ${String(c.status).replace('_', ' ')})`), customer_id: fresh!.customer_id, order_id: fresh!.order_id, plan_id: fresh!.plan_id, actor, data: { communication_id: id } });
  }
  return fresh ?? updated;
}

export async function listCommunications(f: { customer_id?: number; email?: string; thread_id?: string; status?: string[]; direction?: string; q?: string; drafts?: boolean; limit?: number }) {
  const where: string[] = [];
  const vals: unknown[] = [];
  // "?" in the SQL is replaced with this value's placeholder (repeatable).
  const add = (sql: string, v: unknown) => { vals.push(v); where.push(sql.replace(/\?/g, `$${vals.length}`)); };
  if (f.customer_id) add('m.customer_id = ?', f.customer_id);
  if (f.email) add('(lower(m.from_email) = lower(?) or lower(m.to_email) = lower(?))', f.email);
  if (f.thread_id) add('m.gmail_thread_id = ?', f.thread_id);
  if (f.status?.length) add('m.status = any(?::text[])', f.status);
  if (f.direction) add('m.direction = ?', f.direction);
  if (f.drafts) where.push(`m.gmail_draft_id is not null`);
  if (f.q) add(`(lower(coalesce(m.subject,'')) like ? or lower(coalesce(m.summary,'')) like ?)`, `%${f.q.toLowerCase()}%`);
  return q(
    `select m.*, c.first_name as customer_first, c.last_name as customer_last, c.email as customer_email, o.order_number,
       (select string_agg(distinct e.first_name, ', ') from plans p join explorers e on e.id = p.explorer_id where p.customer_id = m.customer_id and (m.plan_id is null or p.id = m.plan_id)) as children
     from communications m join customers c on c.id = m.customer_id left join orders o on o.id = m.order_id
     ${where.length ? 'where ' + where.join(' and ') : ''}
     order by coalesce(m.occurred_at, m.created_at) desc limit ${Math.min(500, f.limit ?? 200)}`,
    vals,
  );
}

// Drafts (P1.2): upsert by gmail_draft_id, default status pending_approval.
export async function upsertDraft(input: Input, actor: string) {
  if (!input.gmail_draft_id) throw new HttpError(400, 'gmail_draft_id is required');
  return upsertCommunication({ direction: 'out', status: 'pending_approval', ...input }, actor);
}
