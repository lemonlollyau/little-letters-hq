'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function PlanFiles({ plan }: { plan: any }) {
  const router = useRouter();
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const kind = plan.product_key === 'voice-message' ? 'voice' : 'certificate';
  const setStatus = async (status: string) => {
    setBusy(true); setMsg('');
    const res = await fetch(`/api/v1/plans/${plan.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ status }) });
    const j = await res.json().catch(() => ({}));
    setBusy(false); setMsg(res.ok ? '' : j.error || 'Could not update'); router.refresh();
  };
  return (
    <div className="panel">
      <h3>{kind === 'voice' ? 'Voice message file' : 'Certificate file'}</h3>
      {plan.files.length === 0 ? <p className="small muted">Nothing uploaded yet. Upload the {kind === 'voice' ? 'MP3 / M4A' : 'PDF'} so anyone can see what went out (max 4 MB).</p> : (
        <table><tbody>{plan.files.map((f: any) => (
          <tr key={f.id}><td><a href={f.url} target="_blank" rel="noreferrer">{f.file_name}</a> <span className="small muted">{Math.round((f.size_bytes ?? 0) / 1024)} KB · {f.kind}</span></td>
            <td><a className="btn small light" href={`${f.url}?download=1`}>Download</a> <button className="btn small light" onClick={async () => { if (!confirm(`Remove ${f.file_name}?`)) return; await fetch(f.url, { method: 'DELETE' }); router.refresh(); }}>Remove</button></td></tr>
        ))}</tbody></table>
      )}
      <div className="row" style={{ marginTop: 8 }}>
        <input type="file" accept={kind === 'voice' ? 'audio/*' : 'application/pdf,image/png,image/jpeg'} disabled={busy} onChange={async (e) => {
          const f = e.target.files?.[0]; if (!f) return;
          setBusy(true); setMsg('Uploading…');
          const fd = new FormData(); fd.append('file', f); fd.append('kind', kind);
          const res = await fetch(`/api/v1/plans/${plan.id}/files`, { method: 'POST', body: fd });
          const j = await res.json().catch(() => ({}));
          setBusy(false); setMsg(res.ok ? 'Uploaded' : j.error || 'Upload failed'); e.target.value = ''; router.refresh();
        }} style={{ maxWidth: 320 }} />
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        {!['sent', 'done'].includes(plan.status) && <button className="btn small" disabled={busy} onClick={() => setStatus('sent')}>Mark emailed</button>}
        {plan.status !== 'done' && <button className="btn small light" disabled={busy} onClick={() => setStatus('done')}>Mark done</button>}
        {['sent', 'done'].includes(plan.status) && <button className="btn small light" disabled={busy} onClick={() => setStatus('to_do')}>Back to to-do</button>}
        {plan.sent_at && <span className="small muted">Sent {new Date(plan.sent_at).toLocaleString('en-AU', { timeZone: 'Australia/Adelaide', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span>}
      </div>
      {msg && <p className={`small ${msg === 'Uploaded' ? 'ok' : 'err'}`}>{msg}</p>}
    </div>
  );
}
