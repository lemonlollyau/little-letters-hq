import Link from 'next/link';
import { getOrder } from '@/lib/crm';
import { q } from '@/lib/db';
import { Pill, fmtDate, money } from '@/components/ui';

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const o: any = await getOrder(Number((await params).id));
  const refunds = await q(`select * from refunds where order_id = $1 order by refunded_at`, [o.id]);
  const props: { line: string; name: string; value: string }[] = typeof o.properties === 'string' ? JSON.parse(o.properties) : o.properties ?? [];
  return (
    <>
      <p className="small"><Link href="/orders">← Orders</Link></p>
      <h1>Order {o.order_number}</h1>
      <div className="panel">
        <div><b>{[o.first_name, o.last_name].filter(Boolean).join(' ')}</b> · {o.email} {o.phone ? `· ${o.phone}` : ''} · <Link href={`/customers/${o.customer_id}`}>customer record</Link></div>
        <div className="muted small">{fmtDate(o.ordered_at, true)} · {money(o.total_cents, o.currency)} · via {o.source}{o.shopify_order_id ? ` · Shopify id ${o.shopify_order_id}` : ''}</div>
        <div className="small">Payment: <b>{o.financial_status ?? 'unknown'}</b> · Fulfilment: <b>{o.fulfillment_status ?? 'unfulfilled'}</b>{o.cancelled_at && <span className="err"> · cancelled {fmtDate(o.cancelled_at, true)}</span>}</div>
        {refunds.length > 0 && <div className="small err">Refunds: {refunds.map((r: any) => `${money(r.amount_cents)}${r.reason ? ` (${r.reason})` : ''} on ${fmtDate(r.refunded_at)}`).join('; ')}</div>}
        {o.note && <p className="small" style={{ whiteSpace: 'pre-wrap' }}>{o.note}</p>}
        {o.unmapped_items?.length > 0 && <p className="err">HQ didn’t recognise: {o.unmapped_items.join(', ')}. Add a rule in lib/products.ts if this product should create a plan.</p>}
      </div>
      {props.length > 0 && (<>
        <h2>Answers from checkout</h2>
        <table><thead><tr><th>Product</th><th>Question</th><th>Answer</th></tr></thead><tbody>
          {props.map((p, i) => <tr key={i}><td className="small">{p.line}</td><td className="small">{p.name}</td><td>{p.value}</td></tr>)}
        </tbody></table>
      </>)}
      <h2>Plans in this order</h2>
      <table><thead><tr><th>Plan</th><th>Child</th><th>Status</th><th>Start</th><th>Ships to</th><th>Missing</th></tr></thead><tbody>
        {o.plans.map((p: any) => (
          <tr key={p.id}><td><Link href={`/plans/${p.id}`}>#{p.id} {p.product_label}</Link>{p.is_gift && <div className="small muted">gift{p.gift_from ? ` from ${p.gift_from}` : ''}</div>}</td>
            <td>{p.child ?? '—'}</td><td><Pill s={p.status} /></td><td>{fmtDate(p.start_date)}</td>
            <td className="small">{p.ship_to_name}<br />{[p.suburb, p.state, p.postcode].filter(Boolean).join(' ')}</td>
            <td className="err small">{p.missing.join(', ')}</td></tr>
        ))}
      </tbody></table>
      <p className="small muted">Agents can personalise this order with <code>POST /api/v1/orders/{encodeURIComponent(o.order_number)}/explorer</code>.</p>
    </>
  );
}
