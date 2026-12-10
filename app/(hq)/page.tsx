import Link from 'next/link';
import ApiButton from '@/components/ApiButton';
import { summary, recentActivity, listPlans } from '@/lib/crm';
import { listQuestions } from '@/lib/questions';
import { listCommunications } from '@/lib/comms';
import { getCalendar } from '@/lib/settings';
import { todayAdelaide } from '@/lib/packs';
import { Pill, fmtDate, actorLabel } from '@/components/ui';
import { QuestionRow } from '@/components/QuestionActions';
import { dbKind } from '@/lib/db';

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);

export default async function Today() {
  const [s, activity, todo, questions, drafts, cal] = await Promise.all([
    summary(), recentActivity(25), listPlans({}), listQuestions({ open: true }), listCommunications({ drafts: true, direction: 'out', status: ['drafted', 'pending_approval'] }), getCalendar(),
  ]);
  const digital = todo.filter((p) => p.series_key === 'digital' && ['to_do', 'file_ready'].includes(p.status));
  const t = todayAdelaide();
  const banners = cal.letter_cutoffs.filter((c) => c.deliver_by >= t && daysBetween(t, c.interstate) <= 21);
  return (
    <>
      <h1>Today</h1>
      {banners.map((c) => (
        <div key={c.name} className="warnbox">{c.name}: letter cut-off is <b>{fmtDate(c.interstate)}</b> interstate and <b>{fmtDate(c.same_state)}</b> within {cal.origin_state}. {Math.max(0, daysBetween(t, c.interstate))} day(s) to the interstate cut-off.{cal.christmas_orders_close && cal.christmas_orders_close >= t ? ` Christmas orders close ${fmtDate(cal.christmas_orders_close)}.` : ''}</div>
      ))}
      {dbKind().startsWith('Local') && <div className="warnbox">Running on the local development database. Set DATABASE_URL in Vercel before taking real orders.</div>}
      {s.last_webhook?.status === 'error' && <div className="warnbox">The last Shopify webhook failed: {s.last_webhook.message} (<Link href="/settings">Setup</Link>)</div>}
      <div className="cards">
        <Link className={`stat ${s.needs_indy ? 'alert' : ''}`} href="/questions"><b>{s.needs_indy}</b>Needs Indy</Link>
        <Link className={`stat ${s.drafts_waiting_for_indy ? 'alert' : ''}`} href="/drafts"><b>{s.drafts_waiting_for_indy}</b>Drafts waiting for your yes</Link>
        <Link className={`stat ${s.due_now ? 'alert' : ''}`} href="/runs"><b>{s.due_now}</b>Envelopes due now</Link>
        <Link className="stat" href="/runs"><b>{s.due_next_7_days}</b>Due in the next 7 days</Link>
        <Link className="stat" href="/runs"><b>{s.in_print_runs}</b>In print runs, not posted</Link>
        <Link className={`stat ${s.digital_to_do ? 'alert' : ''}`} href="#digital"><b>{s.digital_to_do}</b>Certificates / voice messages to send</Link>
        <Link className={`stat ${s.awaiting_details ? 'alert' : ''}`} href="/plans?status=awaiting_details"><b>{s.awaiting_details}</b>Waiting for child details</Link>
        <Link className="stat" href="/runs"><b>{s.posted_last_7_days}</b>Posted in the last 7 days</Link>
        <Link className="stat" href="/plans?status=active"><b>{s.active_season_one_plans}</b>Active Season One plans</Link>
        {s.orders_with_unrecognised_items > 0 && <Link className="stat alert" href="/orders"><b>{s.orders_with_unrecognised_items}</b>Orders with products HQ didn’t recognise</Link>}
      </div>

      {questions.length > 0 && (
        <div className="panel">
          <h3>Needs Indy</h3>
          <table><tbody>
            {questions.slice(0, 8).map((k) => (
              <tr key={k.id}><td><b>{k.question}</b><div className="small muted">{k.customer_id && <Link href={`/customers/${k.customer_id}`}>{[k.customer_first, k.customer_last].filter(Boolean).join(' ') || k.email}</Link>}{k.child ? ` · ${k.child}` : ''} · <Pill s={k.status} /></div></td><td><QuestionRow q={k} /></td></tr>
            ))}
          </tbody></table>
          {questions.length > 8 && <p className="small"><Link href="/questions">All {questions.length} →</Link></p>}
        </div>
      )}

      {drafts.length > 0 && (
        <div className="panel">
          <h3>Waiting for your yes</h3>
          <ul className="timeline">{drafts.slice(0, 6).map((d) => <li key={d.id}><b>{d.subject}</b> to {[d.customer_first, d.customer_last].filter(Boolean).join(' ') || d.customer_email} <span className="muted small">· {d.summary}</span></li>)}</ul>
          <p className="small"><Link href="/drafts">Approve or skip →</Link></p>
        </div>
      )}

      {s.due_within_14_days_by_pack.length > 0 && (
        <div className="panel">
          <h3>Coming up (next 14 days)</h3>
          <table><thead><tr><th>Pack</th><th>Envelopes</th><th>Content</th></tr></thead><tbody>
            {s.due_within_14_days_by_pack.map((p) => (
              <tr key={p.pack_key}><td>{p.title}</td><td>{p.count}</td><td>{p.content_ready ? <span className="pill active">ready to print</span> : <span className="pill warn">not built yet</span>}</td></tr>
            ))}
          </tbody></table>
        </div>
      )}

      {digital.length > 0 && (
        <div className="panel" id="digital">
          <h3>Certificates and voice messages to send</h3>
          {digital.some((p) => p.product_key === 'certificate' && p.status === 'to_do' && !p.file_count) && (
            <p className="small">Certificates are made automatically once the child's name and start date are in. <ApiButton url="/api/v1/certificates/generate" payload={{}} label="Make any that are ready now" className="btn small light" done="Done" /></p>
          )}
          <table><thead><tr><th>What</th><th>Child</th><th>Purchaser</th><th>Status</th><th></th></tr></thead><tbody>
            {digital.map((p) => (
              <tr key={p.id}><td>{p.product_label}</td><td>{p.child ?? '—'}</td><td>{[p.buyer_first, p.buyer_last].filter(Boolean).join(' ')} <span className="muted small">{p.order_number}</span></td><td><Pill s={p.status} />{p.file_count > 0 && <span className="small muted"> · {p.file_count} file</span>}</td><td><Link href={`/plans/${p.id}`}>Open</Link></td></tr>
            ))}
          </tbody></table>
        </div>
      )}

      <h2>Recent activity</h2>
      <ul className="timeline panel">
        {activity.length === 0 && <li className="muted">Nothing yet. Orders appear here as soon as Shopify sends them.</li>}
        {activity.map((a) => (
          <li key={a.id}><time>{fmtDate(a.created_at, true)}</time>{a.message} {a.customer_id && <Link className="small" href={`/customers/${a.customer_id}`}>{a.email}</Link>} <span className="muted small">· {actorLabel(a.actor)}</span></li>
        ))}
      </ul>
    </>
  );
}
