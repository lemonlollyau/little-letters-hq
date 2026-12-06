import Link from 'next/link';
import { getCustomer } from '@/lib/crm';
import { Pill, fmtDate, money } from '@/components/ui';
import NoteForm from '@/components/NoteForm';

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const c: any = await getCustomer(Number((await params).id));
  return (
    <>
      <p className="small"><Link href="/customers">← Customers</Link></p>
      <h1>{[c.first_name, c.last_name].filter(Boolean).join(' ') || c.email}</h1>
      <p className="muted">{c.email}{c.phone ? ` · ${c.phone}` : ''} · customer since {fmtDate(c.created_at)}</p>
      <div className="grid2">
        <div className="panel">
          <h3>Explorers</h3>
          {c.explorers.length === 0 ? <p className="muted">No child details yet.</p> : (
            <ul>{c.explorers.map((e: any) => <li key={e.id}><b>{e.first_name}</b> {e.last_name ?? ''} {e.age ? `· age ${e.age}` : ''} {e.age_band ? `· ${e.age_band}` : ''} {e.explorer_no ? `· Explorer No. ${String(e.explorer_no).padStart(3, '0')}` : ''}</li>)}</ul>
          )}
          <h3>Orders</h3>
          <ul>{c.orders.map((o: any) => <li key={o.id}><Link href={`/orders/${o.id}`}>{o.order_number}</Link> · {fmtDate(o.ordered_at)} · {money(o.total_cents, o.currency)}</li>)}</ul>
        </div>
        <div className="panel"><NoteForm customerId={c.id} notes={c.notes} /></div>
      </div>

      <h2>Plans</h2>
      <table><thead><tr><th>Plan</th><th>Child</th><th>Status</th><th>Start</th><th>Packs posted</th><th>Next due</th></tr></thead><tbody>
        {c.plans.map((p: any) => (
          <tr key={p.id}><td><Link href={`/plans/${p.id}`}>#{p.id} {p.product_label}</Link>{p.is_gift && <span className="small muted"> · gift{p.gift_from ? ` from ${p.gift_from}` : ''}</span>}</td>
            <td>{p.child ?? '—'}</td><td><Pill s={p.status} />{p.missing.length > 0 && <div className="err small">needs {p.missing.join(', ')}</div>}</td>
            <td>{fmtDate(p.start_date)}</td><td>{p.series_key === 'digital' ? '—' : `${p.packs_posted} / ${p.packs_total ?? '?'}`}</td><td>{fmtDate(p.next_due)}</td></tr>
        ))}
      </tbody></table>

      <h2>Who got what, when</h2>
      {c.shipments.length === 0 ? <p className="muted">Nothing scheduled yet.</p> : (
        <table><thead><tr><th>Envelope</th><th>Child</th><th>Due</th><th>Status</th><th>Posted</th><th>Email to purchaser</th></tr></thead><tbody>
          {c.shipments.map((s: any) => (
            <tr key={s.id}><td>{s.pack_title}</td><td>{s.child}</td><td>{fmtDate(s.due_date)}</td><td><Pill s={s.status} />{s.run_id && <> <Link className="small" href={`/runs/${s.run_id}`}>run #{s.run_id}</Link></>}</td>
              <td>{fmtDate(s.posted_at)}{s.tracking_number && <div className="small">{s.tracking_number}</div>}</td><td className="small">{s.email_status ?? ''}</td></tr>
          ))}
        </tbody></table>
      )}

      <h2>Timeline</h2>
      <ul className="timeline panel">{c.activity.map((a: any) => <li key={a.id}><time>{fmtDate(a.created_at, true)}</time>{a.message} <span className="muted small">· {a.actor}</span></li>)}</ul>
    </>
  );
}
