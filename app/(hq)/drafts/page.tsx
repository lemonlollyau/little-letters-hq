import Link from 'next/link';
import { listCommunications } from '@/lib/comms';
import { Pill, fmtDate, actorLabel, Empty } from '@/components/ui';
import ApiButton from '@/components/ApiButton';

const gmailLink = (inbox: string, draftId?: string | null, threadId?: string | null) => {
  if (threadId) return `https://mail.google.com/mail/?authuser=${encodeURIComponent(inbox)}#all/${threadId}`;
  if (draftId) return `https://mail.google.com/mail/?authuser=${encodeURIComponent(inbox)}#drafts`;
  return null;
};

export default async function Drafts({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const sp = await searchParams;
  const status = sp.show === 'all' ? ['drafted', 'pending_approval', 'approved', 'sent', 'skipped'] : ['drafted', 'pending_approval', 'approved'];
  const drafts = await listCommunications({ drafts: true, direction: 'out', status });
  return (
    <>
      <h1>Waiting for Indy</h1>
      <p className="muted">Replies Pip has drafted in Gmail. Approving here records your yes. It doesn’t send anything: Pip sends from Gmail and then marks the email sent. <Link href={sp.show === 'all' ? '/drafts' : '/drafts?show=all'}>{sp.show === 'all' ? 'Show only waiting' : 'Show sent and skipped too'}</Link></p>
      {drafts.length === 0 ? <Empty>No drafts waiting. Pip adds them here with <code>POST /api/v1/drafts</code>.</Empty> : (
        <table><thead><tr><th>Purchaser</th><th>Child</th><th>Subject and summary</th><th>Drafted</th><th>Status</th><th></th></tr></thead><tbody>
          {drafts.map((d) => {
            const g = gmailLink(d.inbox, d.gmail_draft_id, d.gmail_thread_id);
            return (
              <tr key={d.id}>
                <td><Link href={`/customers/${d.customer_id}`}>{[d.customer_first, d.customer_last].filter(Boolean).join(' ') || d.customer_email}</Link><div className="small muted">to {d.to_email ?? d.customer_email}</div></td>
                <td>{d.children ?? '—'}</td>
                <td><b>{d.subject ?? '(no subject)'}</b><div className="small">{d.summary}</div>{d.attachment_names?.length > 0 && <div className="small muted">📎 {d.attachment_names.join(', ')}</div>}<div className="small muted">from {d.inbox}{g && <> · <a href={g} target="_blank" rel="noreferrer">open in Gmail</a></>}</div></td>
                <td className="small">{fmtDate(d.occurred_at ?? d.created_at, true)}<div className="muted">by {actorLabel(d.actor)}</div></td>
                <td><Pill s={d.status} />{d.approved_at && <div className="small muted">{d.status === 'skipped' ? 'skipped' : 'approved'} {fmtDate(d.approved_at, true)} by {actorLabel(d.approved_by)}</div>}</td>
                <td>{['drafted', 'pending_approval'].includes(d.status) && <div className="row"><ApiButton url={`/api/v1/drafts/${d.id}`} method="PATCH" payload={{ status: 'approved' }} label="Approve" /><ApiButton url={`/api/v1/drafts/${d.id}`} method="PATCH" payload={{ status: 'skipped' }} label="Skip" className="btn small light" /></div>}
                  {d.status === 'approved' && <span className="small muted">Pip will send it</span>}</td>
              </tr>
            );
          })}
        </tbody></table>
      )}
    </>
  );
}
