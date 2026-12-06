import Link from 'next/link';
import { listOrders } from '@/lib/crm';
import { productLabel } from '@/lib/products';
import { Pill, fmtDate, money, Empty } from '@/components/ui';
import CsvImport from '@/components/CsvImport';
import JsonImport from '@/components/JsonImport';

export default async function Orders({ searchParams }: { searchParams: Promise<{ q?: string; needs?: string }> }) {
  const sp = await searchParams;
  const orders = await listOrders({ q: sp.q, needs_details: !!sp.needs });
  return (
    <>
      <h1>Orders</h1>
      <div className="grid2">
        <form className="panel row" method="get">
          <input name="q" defaultValue={sp.q} placeholder="Order number, email or name" style={{ flex: 1 }} />
          <label className="row small"><input type="checkbox" name="needs" value="1" defaultChecked={!!sp.needs} /> needs details</label>
          <button className="btn small">Search</button>
        </form>
        <div className="panel">
          <b>Import orders from Shopify (keeps child names)</b>
          <JsonImport store={process.env.SHOPIFY_STORE_DOMAIN || 'h5hvue-ka.myshopify.com'} />
          <details className="small" style={{ marginTop: 8 }}><summary>Or import a CSV export (no child names)</summary>
            <p className="muted">Shopify admin › Orders › Export › Plain CSV. The CSV leaves out line item properties, so child details have to be added afterwards.</p>
            <CsvImport />
          </details>
        </div>
      </div>
      {orders.length === 0 ? <Empty>No orders yet.</Empty> : (
        <table><thead><tr><th>Order</th><th>Date</th><th>Purchaser</th><th>Items → plans</th><th>Total</th></tr></thead><tbody>
          {orders.map((o) => (
            <tr key={o.id}>
              <td><Link href={`/orders/${o.id}`}>{o.order_number}</Link><div className="muted small">{o.source}</div></td>
              <td>{fmtDate(o.ordered_at)}</td>
              <td><Link href={`/customers/${o.customer_id}`}>{[o.first_name, o.last_name].filter(Boolean).join(' ') || o.email}</Link><div className="muted small">{o.email}</div></td>
              <td>{(o.plans ?? []).map((p: any) => <div key={p.plan_id}><Link href={`/plans/${p.plan_id}`}>{productLabel(p.product)}</Link> {p.child ? `· ${p.child}` : ''} <Pill s={p.status} /></div>)}
                {o.unmapped_items?.length > 0 && <div className="err small">Not recognised: {o.unmapped_items.join(', ')}</div>}</td>
              <td>{money(o.total_cents, o.currency)}</td>
            </tr>
          ))}
        </tbody></table>
      )}
    </>
  );
}
