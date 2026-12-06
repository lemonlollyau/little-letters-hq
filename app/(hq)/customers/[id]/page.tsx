import Link from 'next/link';
import { getCustomer } from '@/lib/crm';
import { Pill, fmtDate, money, actorLabel } from '@/components/ui';
import { ageBandLabel } from '@/lib/props';
import NoteForm from '@/components/NoteForm';
import ContactsForm from '@/components/ContactsForm';
import { QuestionRow, NewQuestion } from '@/components/QuestionActions';

const addr = (a: any) => [a?.ship_to_name, a?.address1, a?.address2, a?.suburb, a?.state, a?.postcode].filter(Boolean).join(', ');

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const c: any = await getCustomer(Number((await params).id));
  const writeTo = c.contacts.find((k: any) => k.is_primary_email);
  return (
    <>
      <p className="small"><Link href="/customers">← Customers</Link></p>
      <h1>{[c.first_name, c.last_name].filter(Boolean).join(' ') || c.email}</h1>
      <p className="muted">{c.email}{c.phone ? ` · ${c.phone}` : ''} · customer since {fmtDate(c.created_at)}{c.shopify_customer_id ? ` · Shopify customer ${c.shopify_customer_id}` : ''}</p>
      {writeTo && <div className="panel small">We write to <b>{writeTo.name ?? writeTo.email}</b>{writeTo.email ? ` at ${writeTo.email}` : ''}; the Shopify billing name is {[c.first_name, c.last_name].filter(Boolean).join(' ') || '—'}.</div>}

      {c.open_questions.length > 0 && (
        <div className="panel"><h3>Needs Indy</h3>
          <table><tbody>{c.open_questions.map((k: any) => <tr key={k.id}><td><b>{k.question}</b><div className="small muted">{k.type.replace(/_/g, ' ')} · <Pill s={k.status} /></div></td><td><QuestionRow q={k} /></td></tr>)}</tbody></table>
        </div>
      )}

      <div className="grid2">
        <div className="panel">
          <h3>Explorers</h3>
          {c.explorers.length === 0 ? <p className="muted">No child details yet.</p> : (
            <ul>{c.explorers.map((e: any) => <li key={e.id}><b>{e.first_name}</b> {e.last_name ?? ''} {e.age ? `· age ${e.age}` : '· age not known'} {e.birthday ? `· born ${fmtDate(e.birthday)}` : ''} {ageBandLabel(e.age_band, e.track) ? `· ${ageBandLabel(e.age_band, e.track)}` : ''} {e.explorer_no ? `· Explorer No. ${String(e.explorer_no).padStart(3, '0')}` : ''}</li>)}</ul>
          )}
          <h3>Orders</h3>
          <ul>{c.orders.map((o: any) => <li key={o.id}><Link href={`/orders/${o.id}`}>{o.order_number}</Link> · {fmtDate(o.ordered_at)} · {money(o.total_cents, o.currency)}</li>)}</ul>
          <h3>Contacts</h3>
          <ContactsForm customerId={c.id} contacts={c.contacts} />
        </div>
        <div className="panel"><NoteForm customerId={c.id} notes={c.notes} /><h3 style={{ marginTop: 14 }}>Add a question for Indy</h3><NewQuestion customerId={c.id} /></div>
      </div>

      <h2>Emails</h2>
      {c.communications.length === 0 ? <p className="muted">No emails logged yet. Pip logs every purchaser email with <code>POST /api/v1/communications</code>.</p> : (
        <table><thead><tr><th></th><th>When (Adelaide)</th><th>Subject and summary</th><th>Inbox</th><th>Status</th><th>Linked</th></tr></thead><tbody>
          {c.communications.map((m: any) => (
            <tr key={m.id}>
              <td><span className={`pill ${m.direction}`}>{m.direction === 'in' ? '← in' : 'out →'}</span></td>
              <td className="small">{fmtDate(m.occurred_at ?? m.created_at, true)}</td>
              <td><b>{m.subject ?? '(no subject)'}</b><div className="small">{m.summary}</div><div className="small muted">{m.direction === 'in' ? `from ${m.from_name ? m.from_name + ' ' : ''}${m.from_email ?? ''}` : `to ${m.to_email ?? ''}`}{m.attachment_names?.length ? ` · 📎 ${m.attachment_names.join(', ')}` : ''}</div></td>
              <td className="small">{m.inbox}{m.gmail_thread_id && <div><a href={`https://mail.google.com/mail/?authuser=${encodeURIComponent(m.inbox)}#all/${m.gmail_thread_id}`} target="_blank" rel="noreferrer">Gmail thread</a></div>}</td>
              <td><Pill s={m.status} /></td>
              <td className="small">{m.order_number}{m.plan_id && <div><Link href={`/plans/${m.plan_id}`}>plan #{m.plan_id}</Link></div>}</td>
            </tr>
          ))}
        </tbody></table>
      )}

      <h2>Plans</h2>
      <table><thead><tr><th>Plan</th><th>Child</th><th>Status</th><th>Start</th><th>Packs posted</th><th>Next due</th><th>Renews</th></tr></thead><tbody>
        {c.plans.map((p: any) => (
          <tr key={p.id}><td><Link href={`/plans/${p.id}`}>#{p.id} {p.product_label}</Link>{p.is_gift && <span className="small muted"> · gift{p.gift_from ? ` from ${p.gift_from}` : ''}</span>}</td>
            <td>{p.child ?? '—'}</td><td><Pill s={p.status} />{p.missing.length > 0 && <div className="err small">needs {p.missing.join(', ')}</div>}</td>
            <td>{fmtDate(p.start_date)}{p.start_date_source && <div className="small muted">{p.start_date_source.replace('_', ' ')}{p.start_date_confirmed_at ? ', confirmed' : ''}</div>}</td>
            <td>{p.series_key === 'digital' ? '—' : `${p.packs_posted} / ${p.packs_total ?? '?'}`}</td><td>{fmtDate(p.next_due)}</td><td className="small">{p.auto_renew}</td></tr>
        ))}
      </tbody></table>

      {c.plan_changes.length > 0 && (<>
        <h2>Address and start-date changes</h2>
        <table><thead><tr><th>When</th><th>Plan</th><th>Was</th><th>Now</th><th>By</th></tr></thead><tbody>
          {c.plan_changes.map((h: any) => (
            <tr key={h.id}><td className="small">{fmtDate(h.created_at, true)}</td><td><Link href={`/plans/${h.plan_id}`}>#{h.plan_id}</Link> {h.child ?? ''} <span className="small muted">{h.kind.replace('_', ' ')}</span></td>
              <td className="small">{h.kind === 'address' ? addr(h.old_value) : fmtDate(h.old_value?.start_date)}</td><td className="small">{h.kind === 'address' ? addr(h.new_value) : fmtDate(h.new_value?.start_date)}</td><td className="small">{actorLabel(h.actor)}</td></tr>
          ))}
        </tbody></table>
      </>)}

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
      <ul className="timeline panel">{c.activity.map((a: any) => <li key={a.id}><time>{fmtDate(a.created_at, true)}</time>{a.message} <span className="muted small">· {actorLabel(a.actor)}</span></li>)}</ul>
    </>
  );
}
