import Link from 'next/link';
import { getPlan } from '@/lib/crm';
import { Pill, fmtDate } from '@/components/ui';
import PlanForm from '@/components/PlanForm';

export default async function PlanPage({ params }: { params: Promise<{ id: string }> }) {
  const p: any = await getPlan(Number((await params).id));
  return (
    <>
      <p className="small"><Link href={`/customers/${p.customer_id}`}>← {[p.buyer_first, p.buyer_last].filter(Boolean).join(' ') || p.email}</Link>{p.order_id && <> · <Link href={`/orders/${p.order_id}`}>order {p.order_number}</Link></>}</p>
      <h1>#{p.id} {p.product_label} {p.child ? `· ${p.child}` : ''}</h1>
      <p><Pill s={p.status} /> {p.explorer_no ? <span className="muted"> Explorer No. {String(p.explorer_no).padStart(3, '0')}</span> : null}{p.age_band ? <span className="muted"> · {p.age_band}</span> : null} {p.missing.length > 0 && <span className="err"> Needs: {p.missing.join(', ')}</span>}</p>
      <PlanForm plan={p} />
      {p.series_key !== 'digital' && (<>
        <h2>Envelopes</h2>
        {p.shipments.length === 0 ? <p className="muted">Envelopes are scheduled once the plan has a child, a start date and an address.</p> : (
          <table><thead><tr><th>Envelope</th><th>Due</th><th>Status</th><th>Posted</th><th>Purchaser email</th></tr></thead><tbody>
            {p.shipments.map((s: any) => (
              <tr key={s.id}><td>{s.pack_title}{!s.content_ready && <div className="small muted">content not built yet</div>}</td><td>{fmtDate(s.due_date)}</td>
                <td><Pill s={s.status} />{s.run_id && <> <Link className="small" href={`/runs/${s.run_id}`}>run #{s.run_id}</Link></>}</td><td>{fmtDate(s.posted_at)}</td><td className="small">{s.email_status ?? ''}</td></tr>
            ))}
          </tbody></table>
        )}
      </>)}
    </>
  );
}
