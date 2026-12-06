import Link from 'next/link';
import { listCustomers } from '@/lib/crm';
import { fmtDate, Empty } from '@/components/ui';

export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const sp = await searchParams;
  const rows = await listCustomers(sp.q);
  return (
    <>
      <h1>Customers</h1>
      <form className="panel row" method="get"><input name="q" defaultValue={sp.q} placeholder="Name, email or child's name" style={{ flex: 1 }} /><button className="btn small">Search</button></form>
      {rows.length === 0 ? <Empty>No customers yet.</Empty> : (
        <table><thead><tr><th>Purchaser</th><th>Explorers</th><th>Orders</th><th>Active plans</th><th>Open items</th><th>Last order</th></tr></thead><tbody>
          {rows.map((c) => (
            <tr key={c.id}><td><Link href={`/customers/${c.id}`}>{[c.first_name, c.last_name].filter(Boolean).join(' ') || c.email}</Link><div className="muted small">{c.email}</div></td>
              <td>{c.explorers ?? '—'}</td><td>{c.orders}</td><td>{c.active_plans}</td><td>{c.open_items ? <span className="pill warn">{c.open_items}</span> : 0}</td><td>{fmtDate(c.last_order)}</td></tr>
          ))}
        </tbody></table>
      )}
    </>
  );
}
