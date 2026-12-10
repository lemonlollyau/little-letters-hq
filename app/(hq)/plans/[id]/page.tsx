import Link from 'next/link';
import { getPlan } from '@/lib/crm';
import { Pill, fmtDate, actorLabel } from '@/components/ui';
import { ageBandLabel } from '@/lib/props';
import PlanForm from '@/components/PlanForm';
import PlanFiles from '@/components/PlanFiles';
import CertificatePanel from '@/components/CertificatePanel';
import VoicePanel from '@/components/VoicePanel';
import { QuestionRow, NewQuestion } from '@/components/QuestionActions';

const addr = (a: any) => [a?.ship_to_name, a?.address1, a?.address2, a?.suburb, a?.state, a?.postcode].filter(Boolean).join(', ');

export default async function PlanPage({ params }: { params: Promise<{ id: string }> }) {
  const p: any = await getPlan(Number((await params).id));
  return (
    <>
      <p className="small"><Link href={`/customers/${p.customer_id}`}>← {[p.buyer_first, p.buyer_last].filter(Boolean).join(' ') || p.email}</Link>{p.order_id && <> · <Link href={`/orders/${p.order_id}`}>order {p.order_number}</Link></>}</p>
      <h1>#{p.id} {p.product_label} {p.child ? `· ${p.child}` : ''}</h1>
      <p><Pill s={p.status} /> {p.explorer_no ? <span className="muted"> Explorer No. {String(p.explorer_no).padStart(3, '0')}</span> : null}{ageBandLabel(p.age_band, p.track) ? <span className="muted"> · {ageBandLabel(p.age_band, p.track)}</span> : null}{p.age ? <span className="muted"> · age {p.age}</span> : p.child ? <span className="muted"> · exact age not known</span> : null} {p.missing.length > 0 && <span className="err"> Needs: {p.missing.join(', ')}</span>}</p>
      {p.product_key === 'certificate' && <CertificatePanel plan={p} />}
      {p.series_key === 'digital' && <PlanFiles plan={p} />}
      {p.voice && <VoicePanel plan={p} showUpload={p.series_key !== 'digital'} />}
      <PlanForm plan={p} />

      {p.questions.length > 0 && (
        <div className="panel"><h3>Needs Indy</h3><table><tbody>{p.questions.map((k: any) => <tr key={k.id}><td><b>{k.question}</b> <Pill s={k.status} /></td><td><QuestionRow q={k} /></td></tr>)}</tbody></table></div>
      )}
      <div className="panel"><h3>Add a question for Indy about this plan</h3><NewQuestion customerId={p.customer_id} planId={p.id} /></div>

      {p.communications.length > 0 && (<>
        <h2>Emails about this plan</h2>
        <table><tbody>{p.communications.map((m: any) => <tr key={m.id}><td><span className={`pill ${m.direction}`}>{m.direction}</span></td><td className="small">{fmtDate(m.occurred_at, true)}</td><td><b>{m.subject}</b><div className="small">{m.summary}</div></td><td><Pill s={m.status} /></td></tr>)}</tbody></table>
      </>)}

      {p.series_key !== 'digital' && (<>
        <h2>Envelopes</h2>
        {p.shipments.length === 0 ? <p className="muted">Envelopes are scheduled once the plan has a child, a start date and an address.</p> : (
          <table><thead><tr><th>Envelope</th><th>Due</th><th>Status</th><th>Posted</th><th>Purchaser email</th></tr></thead><tbody>
            {p.shipments.map((s: any) => (
              <tr key={s.id}><td>{s.pack_title}{!s.content_ready && <div className="small muted">content not built yet</div>}</td><td>{fmtDate(s.due_date)}</td>
                <td><Pill s={s.status} />{s.run_id && <> <Link className="small" href={`/runs/${s.run_id}`}>run #{s.run_id}</Link></>}</td><td>{fmtDate(s.posted_at)}{s.tracking_number && <div className="small">{s.tracking_number}</div>}</td><td className="small">{s.email_status ?? (s.status === 'posted' ? '' : '—')}</td></tr>
            ))}
          </tbody></table>
        )}
      </>)}

      {(p.address_history.length > 0 || p.start_date_history.length > 0) && (<>
        <h2>History</h2>
        <table><thead><tr><th>When</th><th>What</th><th>Was</th><th>Now</th><th>By</th></tr></thead><tbody>
          {[...p.address_history, ...p.start_date_history].sort((a: any, b: any) => String(b.created_at).localeCompare(String(a.created_at))).map((h: any) => (
            <tr key={h.id}><td className="small">{fmtDate(h.created_at, true)}</td><td className="small">{h.kind.replace('_', ' ')}</td>
              <td className="small">{h.kind === 'address' ? addr(h.old_value) : `${fmtDate(h.old_value?.start_date)}${h.old_value?.source ? ` (${h.old_value.source})` : ''}`}</td>
              <td className="small">{h.kind === 'address' ? addr(h.new_value) : `${fmtDate(h.new_value?.start_date)}${h.new_value?.source ? ` (${h.new_value.source})` : ''}`}</td><td className="small">{actorLabel(h.actor)}</td></tr>
          ))}
        </tbody></table>
      </>)}
    </>
  );
}
