'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

const STORY_LABEL: Record<string, string> = { 'season-1': 'Season One: The Lost Explorer Society', 'lantern-point': 'The Lost Letter of Lantern Point' };
const fmt = (iso?: string | null) => {
  const m = String(iso ?? '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : null;
};

// Make the gift certificate in HQ: pick the story (or leave it automatic), preview, then attach.
export default function CertificatePanel({ plan }: { plan: any }) {
  const router = useRouter();
  const c = plan.certificate;
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  if (!c) return null;
  const made = plan.files.some((f: any) => f.kind === 'certificate' && f.generated);
  const setStory = async (story: string) => {
    setBusy(true); setMsg('');
    const res = await fetch(`/api/v1/plans/${plan.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ certificate_story: story }) });
    const j = await res.json().catch(() => ({}));
    setBusy(false); if (!res.ok) setMsg(j.error || 'Could not save'); router.refresh();
  };
  const generate = async () => {
    setBusy(true); setMsg('Making the certificate…');
    const res = await fetch(`/api/v1/plans/${plan.id}/certificate`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    const j = await res.json().catch(() => ({}));
    setBusy(false); setMsg(res.ok ? `Attached ${j.file_name}` : j.error || 'Could not make it'); router.refresh();
  };
  return (
    <div className="panel">
      <h3>Gift certificate</h3>
      <table><tbody>
        <tr><td className="small muted">Name on it</td><td>{c.name || <span className="err">no child yet</span>}</td></tr>
        <tr><td className="small muted">Story</td><td>
          <select value={c.story_source === 'set' ? c.story : ''} disabled={busy} onChange={(e) => setStory(e.target.value)}>
            <option value="">{c.story_source === 'set' ? 'Automatic (follows the order)' : `Automatic: ${STORY_LABEL[c.story]}`}</option>
            <option value="season-1">{STORY_LABEL['season-1']}</option>
            <option value="lantern-point">{STORY_LABEL['lantern-point']}</option>
          </select>
        </td></tr>
        <tr><td className="small muted">Line under the welcome</td><td className="small">{c.subtitle}{c.gift_from ? ` · With love from ${c.gift_from}` : ''}</td></tr>
        <tr><td className="small muted">Adventure begins</td><td>{fmt(c.start_date) || <span className="err">no start date yet</span>}</td></tr>
      </tbody></table>
      {c.missing.length > 0 && <p className="small err">Needs {c.missing.join(' and ')} first. It's made automatically once the purchaser (or Pip) gives them.</p>}
      <div className="row" style={{ marginTop: 10 }}>
        <a className="btn small light" href={`/api/v1/plans/${plan.id}/certificate`} target="_blank" rel="noreferrer">Preview PDF</a>
        <button className="btn small" disabled={busy || c.missing.length > 0} onClick={generate}>{made ? 'Make it again' : 'Make and attach'}</button>
      </div>
      {msg && <p className={`small ${msg.startsWith('Attached') || msg.startsWith('Making') ? 'ok' : 'err'}`}>{msg}</p>}
    </div>
  );
}
