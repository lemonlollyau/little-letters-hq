import Link from 'next/link';
import { listQuestions } from '@/lib/questions';
import { Pill, fmtDate, actorLabel, Empty } from '@/components/ui';
import { QuestionRow, NewQuestion } from '@/components/QuestionActions';

export default async function Questions({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const sp = await searchParams;
  const rows = await listQuestions(sp.show === 'all' ? {} : { open: true });
  return (
    <>
      <h1>Needs Indy</h1>
      <p className="muted">Open questions and blockers: ages to find out, start dates to confirm, auto-renew questions, Shopify changes. Pip adds these with <code>POST /api/v1/questions</code>. <Link href={sp.show === 'all' ? '/questions' : '/questions?show=all'}>{sp.show === 'all' ? 'Show only open' : 'Show resolved too'}</Link></p>
      <div className="panel"><NewQuestion /></div>
      {rows.length === 0 ? <Empty>Nothing needs you right now.</Empty> : (
        <table><thead><tr><th>Question</th><th>Who</th><th>Status</th><th>Raised</th><th></th></tr></thead><tbody>
          {rows.map((k) => (
            <tr key={k.id}>
              <td><b>{k.question}</b><div className="small muted">{k.type.replace(/_/g, ' ')}{k.source_subject ? ` · from email "${k.source_subject}"` : ''}</div></td>
              <td className="small">{k.customer_id ? <Link href={`/customers/${k.customer_id}`}>{[k.customer_first, k.customer_last].filter(Boolean).join(' ') || k.email}</Link> : '—'}{k.child && <div>child: {k.child}</div>}{k.plan_id && <div><Link href={`/plans/${k.plan_id}`}>plan #{k.plan_id}</Link></div>}{k.order_number && <div className="muted">{k.order_number}</div>}</td>
              <td><Pill s={k.status} /></td>
              <td className="small">{fmtDate(k.created_at, true)}<div className="muted">by {actorLabel(k.actor)}</div></td>
              <td><QuestionRow q={k} /></td>
            </tr>
          ))}
        </tbody></table>
      )}
    </>
  );
}
