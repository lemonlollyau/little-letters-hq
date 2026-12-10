'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

// Pip's voice message: the 90-second script for this child, the Artlist settings, the upload and
// the private link that the QR code / email uses.
export default function VoicePanel({ plan, showUpload }: { plan: any; showUpload: boolean }) {
  const router = useRouter();
  const v = plan.voice;
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  if (!v) return null;
  const copy = async (text: string, what: string) => { try { await navigator.clipboard.writeText(text); setMsg(`${what} copied`); } catch { setMsg('Copy failed: select the text and copy it'); } };
  return (
    <div className="panel">
      <h3>Pip's voice message</h3>
      <p className="small">Record it in <b>{v.voice.provider}</b>: voice <b>{v.voice.voice}</b>, model <b>{v.voice.model}</b>, {v.voice.language}, accent <b>{v.voice.accent}</b>. Effect: {v.voice.effect}. Aim for about {v.voice.target_seconds} seconds (this script is {v.words} words, roughly {v.est_seconds} s). Download the MP3 and upload it here.</p>
      {v.missing.length > 0 && <p className="small err">No child's name yet, so the script says "Explorer". Add the child first.</p>}
      <textarea readOnly value={v.script} rows={12} style={{ width: '100%', fontFamily: 'inherit', fontSize: 14 }} />
      <div className="row" style={{ marginTop: 6 }}>
        <button className="btn small light" onClick={() => copy(v.script, 'Script')}>Copy script</button>
        <span className="small muted">{v.festive ? 'Includes a Merry Christmas line (Christmas order).' : ''} Story: {v.story === 'lantern-point' ? 'The Lost Letter of Lantern Point' : 'Season One'}.</span>
      </div>
      {showUpload && (
        <div className="row" style={{ marginTop: 10 }}>
          <input type="file" accept="audio/*" disabled={busy} onChange={async (e) => {
            const f = e.target.files?.[0]; if (!f) return;
            setBusy(true); setMsg('Uploading…');
            const fd = new FormData(); fd.append('file', f); fd.append('kind', 'voice');
            const res = await fetch(`/api/v1/plans/${plan.id}/files`, { method: 'POST', body: fd });
            const j = await res.json().catch(() => ({}));
            setBusy(false); setMsg(res.ok ? 'Uploaded' : j.error || 'Upload failed'); e.target.value = ''; router.refresh();
          }} style={{ maxWidth: 320 }} />
        </div>
      )}
      {v.public_url ? (
        <div style={{ marginTop: 10 }}>
          <audio controls preload="none" src={v.file.url} style={{ width: '100%', maxWidth: 420 }} />
          <p className="small">Private link for the purchaser (and the invitation QR): <a href={v.public_url} target="_blank" rel="noreferrer">{v.public_url}</a> <button className="btn small light" onClick={() => copy(v.public_url, 'Link')}>Copy link</button></p>
        </div>
      ) : <p className="small muted" style={{ marginTop: 8 }}>Once the MP3 is uploaded, HQ makes a private link to Pip's message page and uses it for the QR code.</p>}
      {msg && <p className={`small ${/copied|Uploaded|Uploading/.test(msg) ? 'ok' : 'err'}`}>{msg}</p>}
    </div>
  );
}
