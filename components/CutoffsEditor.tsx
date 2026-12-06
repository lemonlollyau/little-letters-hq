'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

type Cut = { name: string; interstate: string; same_state: string; deliver_by: string };

export default function CutoffsEditor({ calendar }: { calendar: { origin_state: string; christmas_orders_close: string | null; letter_cutoffs: Cut[] } }) {
  const router = useRouter();
  const [origin, setOrigin] = useState(calendar.origin_state);
  const [close, setClose] = useState(calendar.christmas_orders_close ?? '');
  const [rows, setRows] = useState<Cut[]>(calendar.letter_cutoffs);
  const [msg, setMsg] = useState('');
  const set = (i: number, k: keyof Cut, v: string) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  return (
    <div>
      <div className="row">
        <label className="small">Posting from (state) <select value={origin} onChange={(e) => setOrigin(e.target.value)} style={{ width: 90 }}>{['SA', 'NSW', 'VIC', 'QLD', 'WA', 'TAS', 'ACT', 'NT'].map((s) => <option key={s}>{s}</option>)}</select></label>
        <label className="small">Christmas orders close <input type="date" value={close} onChange={(e) => setClose(e.target.value)} style={{ width: 170 }} /></label>
      </div>
      <table style={{ marginTop: 8 }}><thead><tr><th>Name</th><th>Interstate letter cut-off</th><th>Same-state cut-off</th><th>Must arrive by</th><th></th></tr></thead><tbody>
        {rows.map((r, i) => (
          <tr key={i}><td><input value={r.name} onChange={(e) => set(i, 'name', e.target.value)} /></td>
            <td><input type="date" value={r.interstate} onChange={(e) => set(i, 'interstate', e.target.value)} /></td>
            <td><input type="date" value={r.same_state} onChange={(e) => set(i, 'same_state', e.target.value)} /></td>
            <td><input type="date" value={r.deliver_by} onChange={(e) => set(i, 'deliver_by', e.target.value)} /></td>
            <td><button className="btn small light" onClick={() => setRows(rows.filter((_, j) => j !== i))}>Remove</button></td></tr>
        ))}
      </tbody></table>
      <div className="row" style={{ marginTop: 8 }}>
        <button className="btn small light" onClick={() => setRows([...rows, { name: '', interstate: '', same_state: '', deliver_by: '' }])}>Add cut-off</button>
        <button className="btn small" onClick={async () => {
          const res = await fetch('/api/v1/settings/cutoffs', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ origin_state: origin, christmas_orders_close: close || null, letter_cutoffs: rows }) });
          const j = await res.json().catch(() => ({}));
          setMsg(res.ok ? 'Saved' : j.error || 'Could not save'); router.refresh();
        }}>Save calendar</button>
        {msg && <span className={`small ${msg === 'Saved' ? 'ok' : 'err'}`}>{msg}</span>}
      </div>
    </div>
  );
}
