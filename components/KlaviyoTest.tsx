'use client';
import { useState } from 'react';

export default function KlaviyoTest() {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <div>
      <p className="small muted">Sends sample “Pack Posted” (one gift, one parent) and “Explorer Details Received” events to this email so the metrics show up in Klaviyo and you can build and preview the flows. Samples carry <code>is_test: true</code>.</p>
      <div className="row">
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@littlelettersclub.com.au" style={{ maxWidth: 320 }} />
        <button className="btn small" disabled={busy || !email} onClick={async () => {
          setBusy(true); setMsg('');
          const res = await fetch('/api/v1/klaviyo/test', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email }) });
          const j = await res.json().catch(() => ({}));
          setBusy(false);
          setMsg(res.ok ? j.results.map((r: any) => `${r.event}: ${r.status}`).join(' · ') : j.error || 'Failed');
        }}>{busy ? 'Sending…' : 'Send test events'}</button>
      </div>
      {msg && <p className="small">{msg}</p>}
    </div>
  );
}
