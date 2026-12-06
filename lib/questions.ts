import { one, q } from './db';
import { logActivity } from './activity';
import { HttpError } from './plans';

// "Needs Indy" (P1.7): open questions and blockers, so Indy reads one list instead of every note.

export const QUESTION_TYPES = ['missing_age', 'start_date_choice', 'auto_renew_question', 'address_confirm', 'certificate_file', 'awaiting_reply', 'shopify_change', 'other'];
export const QUESTION_STATUSES = ['open', 'waiting_on_purchaser', 'waiting_on_indy', 'resolved'];
const FIELDS = ['customer_id', 'order_id', 'plan_id', 'type', 'question', 'status', 'due_at', 'source_communication_id', 'resolution'] as const;

function check(v: Record<string, any>, creating: boolean) {
  if (creating && !v.question) throw new HttpError(400, 'question is required');
  if (v.type && !QUESTION_TYPES.includes(v.type)) throw new HttpError(400, `type must be one of ${QUESTION_TYPES.join(', ')}`);
  if (v.status && !QUESTION_STATUSES.includes(v.status)) throw new HttpError(400, `status must be one of ${QUESTION_STATUSES.join(', ')}`);
}

async function fillLinks(v: Record<string, any>) {
  if (!v.customer_id && v.plan_id) v.customer_id = (await one(`select customer_id from plans where id = $1`, [v.plan_id]))?.customer_id ?? null;
  if (!v.customer_id && v.order_id) v.customer_id = (await one(`select customer_id from orders where id = $1`, [v.order_id]))?.customer_id ?? null;
  if (!v.order_id && v.plan_id) v.order_id = (await one(`select order_id from plans where id = $1`, [v.plan_id]))?.order_id ?? null;
  return v;
}

export async function createQuestion(input: Record<string, any>, actor: string) {
  const v = await fillLinks(Object.fromEntries(FIELDS.filter((f) => input[f] !== undefined).map((f) => [f, input[f]])));
  v.type = v.type || 'other';
  v.status = v.status || 'open';
  check(v, true);
  // Don't open the same open question twice for the same plan/customer.
  const dup = await one(
    `select * from questions where status <> 'resolved' and type = $1 and lower(question) = lower($2) and coalesce(plan_id,0) = coalesce($3::int,0) and coalesce(customer_id,0) = coalesce($4::int,0)`,
    [v.type, v.question, v.plan_id ?? null, v.customer_id ?? null],
  );
  if (dup) return { question: dup, created: false };
  const cols = Object.keys(v);
  const row = (await one(`insert into questions (${cols.join(', ')}, actor) values (${cols.map((_, i) => `$${i + 1}`).join(', ')}, $${cols.length + 1}) returning *`, [...cols.map((c) => v[c]), actor]))!;
  await logActivity({ type: 'question.opened', message: `Needs Indy: ${row.question}`, customer_id: row.customer_id, order_id: row.order_id, plan_id: row.plan_id, actor, data: { question_id: row.id } });
  return { question: row, created: true };
}

export async function updateQuestion(id: number, input: Record<string, any>, actor: string) {
  const cur = await one(`select * from questions where id = $1`, [id]);
  if (!cur) throw new HttpError(404, `Question ${id} not found`);
  const v = Object.fromEntries(FIELDS.filter((f) => input[f] !== undefined).map((f) => [f, input[f]]));
  check(v, false);
  const cols = Object.keys(v);
  if (cols.length) await q(`update questions set ${cols.map((c, i) => `${c} = $${i + 2}`).join(', ')}, updated_at = now() where id = $1`, [id, ...cols.map((c) => v[c])]);
  if (v.status === 'resolved' && cur.status !== 'resolved') {
    await q(`update questions set resolved_at = now() where id = $1`, [id]);
    await logActivity({ type: 'question.resolved', message: `Resolved: ${cur.question}${v.resolution ? ` · ${v.resolution}` : ''}`, customer_id: cur.customer_id, order_id: cur.order_id, plan_id: cur.plan_id, actor, data: { question_id: id } });
  }
  return one(`select * from questions where id = $1`, [id]);
}

export async function listQuestions(f: { status?: string; customer_id?: number; plan_id?: number; open?: boolean }) {
  const where: string[] = [];
  const vals: unknown[] = [];
  if (f.status) { vals.push(f.status); where.push(`k.status = $${vals.length}`); }
  if (f.open) where.push(`k.status <> 'resolved'`);
  if (f.customer_id) { vals.push(f.customer_id); where.push(`k.customer_id = $${vals.length}`); }
  if (f.plan_id) { vals.push(f.plan_id); where.push(`k.plan_id = $${vals.length}`); }
  return q(
    `select k.*, c.first_name as customer_first, c.last_name as customer_last, c.email, o.order_number, e.first_name as child, m.subject as source_subject
     from questions k left join customers c on c.id = k.customer_id left join orders o on o.id = k.order_id
     left join plans p on p.id = k.plan_id left join explorers e on e.id = p.explorer_id left join communications m on m.id = k.source_communication_id
     ${where.length ? 'where ' + where.join(' and ') : ''}
     order by (k.status = 'resolved'), k.due_at nulls last, k.created_at desc limit 300`,
    vals,
  );
}
