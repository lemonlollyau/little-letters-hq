import Link from 'next/link';
import { listPlans } from '@/lib/crm';
import { PRODUCT_RULES } from '@/lib/products';
import { Pill, fmtDate, Empty } from '@/components/ui';

const STATUSES = ['awaiting_details', 'active', 'to_do', 'paused', 'complete', 'cancelled', 'done'];

export default async function Plans({ searchParams }: { searchParams: Promise<{ status?: string; product?: string }> }) {
  const sp = await searchParams;
  const plans = await listPlans({ status: sp.status || undefined, product: sp.product || undefined });
  return (
    <>
      <h1>{sp.status === 'awaiting_details' ? 'Waiting for child details' : 'Plans'}</h1>
      {sp.status === 'awaiting_details' && <p className="muted">These orders are paid but HQ can’t schedule them until it has the child’s name, a start date and a postal address. The Grok bot fills these in through the API; you can also open a plan and type them in.</p>}
      <form className="panel row" method="get">
        <select name="status" defaultValue={sp.status || ''} style={{ width: 220 }}><option value="">Any status</option>{STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}</select>
        <select name="product" defaultValue={sp.product || ''} style={{ width: 280 }}><option value="">Any product</option>{PRODUCT_RULES.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}</select>
        <button className="btn small">Filter</button>
      </form>
      {plans.length === 0 ? <Empty>Nothing here.</Empty> : (
        <table><thead><tr><th>Plan</th><th>Child</th><th>Purchaser</th><th>Status</th><th>Start</th><th>Packs</th><th>Next due</th></tr></thead><tbody>
          {plans.map((p) => (
            <tr key={p.id}><td><Link href={`/plans/${p.id}`}>#{p.id} {p.product_label}</Link><div className="small muted">{p.order_number}{p.is_gift ? ' · gift' : ''}</div></td>
              <td>{p.child ?? '—'}</td><td><Link href={`/customers/${p.customer_id}`}>{[p.buyer_first, p.buyer_last].filter(Boolean).join(' ') || p.email}</Link></td>
              <td><Pill s={p.status} />{p.missing.length > 0 && <div className="err small">needs {p.missing.join(', ')}</div>}</td>
              <td>{fmtDate(p.start_date)}</td><td>{p.series_key === 'digital' ? '—' : `${p.packs_posted}/${p.packs_total ?? '?'}`}</td><td>{fmtDate(p.next_due)}</td></tr>
          ))}
        </tbody></table>
      )}
    </>
  );
}
