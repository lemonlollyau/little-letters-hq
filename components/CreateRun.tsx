'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function CreateRun({ packs, defaultDue }: { packs: { key: string; title: string; count: number }[]; defaultDue: string }) {
  const router = useRouter();
  const [due, setDue] = useState(defaultDue);
  const [chosen, setChosen] = useState<string[]>(packs.map((p) => p.key));
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <div className="panel">
      <h3>Start a print run</h3>
      <div className="row">
        <label className="small">Include envelopes due on or before <input type="date" value={due} onChange={(e) => { setDue(e.target.value); router.push(`/runs?due=${e.target.value}`); }} style={{ width: 170 }} /></label>
      </div>
      <div style={{ margin: '8px 0' }}>
        {packs.length === 0 && <p className="muted small">Nothing printable is due by this date.</p>}
        {packs.map((p) => (
          <label key={p.key} className="row small" style={{ margin: '3px 0' }}>
            <input type="checkbox" checked={chosen.includes(p.key)} onChange={(e) => setChosen(e.target.checked ? [...chosen, p.key] : chosen.filter((k) => k !== p.key))} />
            {p.title} · <b>{p.count}</b> envelope{p.count === 1 ? '' : 's'}
          </label>
        ))}
      </div>
      <button className="btn" disabled={busy || !chosen.length} onClick={async () => {
        setBusy(true); setMsg('');
        const res = await fetch('/api/v1/runs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ due_by: due, pack_keys: chosen }) });
        const j = await res.json().catch(() => ({}));
        setBusy(false);
        if (!res.ok) { setMsg(j.error || 'Could not create the run'); return; }
        router.push(`/runs/${j.run.id}`);
      }}>{busy ? 'Creating…' : 'Create print run'}</button>
      {msg && <p className="err small">{msg}</p>}
    </div>
  );
}
