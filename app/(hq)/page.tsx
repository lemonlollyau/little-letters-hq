import Link from 'next/link';
import { summary, recentActivity, listPlans } from '@/lib/crm';
import { fmtDate } from '@/components/ui';
import { dbKind } from '@/lib/db';

export default async function Today() {
  const [s, activity, todo] = await Promise.all([summary(), recentActivity(25), listPlans({ status: 'to_do' })]);
  const now = new Date();
  const xmasCutoff = new Date('2026-12-18T23:59:00+10:30');
  const daysToCutoff = Math.ceil((+xmasCutoff - +now) / 864e5);
  return (
    <>
      <h1>Today</h1>
      {daysToCutoff >= 0 && daysToCutoff <= 14 && (
        <div className="warnbox">Christmas: Australia Post letter cut-off is <b>Fri 18 Dec</b> interstate (Mon 21 Dec same state). {daysToCutoff} day{daysToCutoff === 1 ? '' : 's'} to go. Christmas orders close Fri 11 Dec.</div>
      )}
      {dbKind().startsWith('Local') && <div className="warnbox">Running on the local development database. Set DATABASE_URL in Vercel before taking real orders.</div>}
      <div className="cards">
        <Link className={`stat ${s.awaiting_details ? 'alert' : ''}`} href="/plans?status=awaiting_details"><b>{s.awaiting_details}</b>Waiting for child details</Link>
        <Link className={`stat ${s.due_now ? 'alert' : ''}`} href="/runs"><b>{s.due_now}</b>Envelopes due now</Link>
        <Link className="stat" href="/runs"><b>{s.due_next_7_days}</b>Due in the next 7 days</Link>
        <Link className="stat" href="/runs"><b>{s.in_print_runs}</b>In print runs, not posted</Link>
        <Link className="stat" href="/runs"><b>{s.posted_last_7_days}</b>Posted in the last 7 days</Link>
        <Link className="stat" href="/plans?status=active&product="><b>{s.active_season_one_plans}</b>Active Season One plans</Link>
        <Link className={`stat ${s.digital_to_do ? 'alert' : ''}`} href="/plans?status=to_do"><b>{s.digital_to_do}</b>Certificates / voice messages to do</Link>
        {s.orders_with_unrecognised_items > 0 && <Link className="stat alert" href="/orders"><b>{s.orders_with_unrecognised_items}</b>Orders with products HQ didn’t recognise</Link>}
      </div>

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

      {todo.length > 0 && (
        <div className="panel">
          <h3>Digital to-dos</h3>
          <table><thead><tr><th>What</th><th>Purchaser</th><th>Order</th><th></th></tr></thead><tbody>
            {todo.map((p) => (
              <tr key={p.id}><td>{p.product_label}</td><td>{[p.buyer_first, p.buyer_last].filter(Boolean).join(' ')} <span className="muted small">{p.email}</span></td><td>{p.order_number}</td><td><Link href={`/plans/${p.id}`}>Open</Link></td></tr>
            ))}
          </tbody></table>
        </div>
      )}

      <h2>Recent activity</h2>
      <ul className="timeline panel">
        {activity.length === 0 && <li className="muted">Nothing yet. Orders appear here as soon as Shopify sends them.</li>}
        {activity.map((a) => (
          <li key={a.id}><time>{fmtDate(a.created_at, true)}</time>{a.message} {a.customer_id && <Link className="small" href={`/customers/${a.customer_id}`}>{a.email}</Link>} <span className="muted small">· {a.actor}</span></li>
        ))}
      </ul>
    </>
  );
}
