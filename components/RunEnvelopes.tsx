'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

type Env = { shipment_id: number; plan_id: number; name: string; status: string; ship: any; warnings: string[]; email_status?: string | null; gift: boolean; product: string; tracking?: string | null; cutoff?: any };

const FLAG: Record<string, string> = { past_due: 'Past due', after_interstate_cutoff: 'After interstate cut-off', after_same_state_cutoff: 'After same-state cut-off', due_before_cutoff: 'Post before cut-off' };

export default function RunEnvelopes({ runId, packKey, envelopes, notify }: { runId: number; packKey: string; envelopes: Env[]; notify: boolean }) {
  const router = useRouter();
  const open = envelopes.filter((e) => !['posted', 'cancelled'].includes(e.status));
  const [sel, setSel] = useState<number[]>(open.map((e) => e.shipment_id));
  const [date, setDate] = useState(new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Adelaide' }).format(new Date()));
  const [sendEmail, setSendEmail] = useState(true);
  const [tracking, setTracking] = useState<Record<number, string>>({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const toggle = (id: number) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  return (
    <div>
      <table><thead><tr><th style={{ width: 30 }}><input type="checkbox" checked={sel.length === open.length && open.length > 0} onChange={(e) => setSel(e.target.checked ? open.map((x) => x.shipment_id) : [])} /></th><th>#</th><th>Child</th><th>Ships to</th><th>Status</th><th>Tracking (optional)</th><th></th></tr></thead><tbody>
        {envelopes.map((e, i) => (
          <tr key={e.shipment_id}>
            <td>{!['posted', 'cancelled'].includes(e.status) && <input type="checkbox" checked={sel.includes(e.shipment_id)} onChange={() => toggle(e.shipment_id)} />}</td>
            <td className="muted">{i + 1}</td>
            <td><a href={`/plans/${e.plan_id}`}>{e.name || '—'}</a>{e.gift && <span className="small muted"> · gift</span>}{e.warnings.map((w) => <div key={w} className="err small">{w}</div>)}</td>
            <td className="small">{e.ship.name}<br />{[e.ship.address1, e.ship.address2].filter(Boolean).join(', ')}<br />{e.ship.suburb} <b>{e.ship.state}</b> {e.ship.postcode}
              {e.cutoff && e.cutoff.cutoff_flag !== 'ok' && <div><span className={`pill ${e.cutoff.cutoff_flag === 'due_before_cutoff' ? 'printed' : 'warn'}`}>{FLAG[e.cutoff.cutoff_flag]}</span>{e.cutoff.cutoff_date ? ` by ${e.cutoff.cutoff_date}` : ''}</div>}
              {e.cutoff?.regional && <div><span className="pill">regional?</span></div>}</td>
            <td><span className={`pill ${e.status}`}>{e.status.replace(/_/g, ' ')}</span>{e.email_status && <div className="small muted">{e.email_status}</div>}</td>
            <td>{['posted', 'cancelled'].includes(e.status) ? <span className="small">{e.tracking ?? ''}</span> : <input value={tracking[e.shipment_id] ?? e.tracking ?? ''} onChange={(ev) => setTracking({ ...tracking, [e.shipment_id]: ev.target.value })} placeholder="e.g. 33ABC…" style={{ width: 140 }} />}</td>
            <td>{!['posted', 'cancelled'].includes(e.status) && <button className="btn small light" onClick={async () => { await fetch(`/api/v1/runs/${runId}/remove`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ shipment_id: e.shipment_id }) }); router.refresh(); }}>Take out</button>}</td>
          </tr>
        ))}
      </tbody></table>
      {open.length > 0 && (
        <div className="row" style={{ marginTop: 10 }}>
          <label className="small">Posted on <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ width: 160 }} /></label>
          {notify && <label className="row small"><input type="checkbox" checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} /> email each purchaser</label>}
          <button className="btn" disabled={busy || !sel.length} onClick={async () => {
            if (!confirm(`Mark ${sel.length} envelope(s) as posted${notify && sendEmail ? ' and email the purchasers' : ''}?`)) return;
            setBusy(true); setMsg('');
            const res = await fetch('/api/v1/shipments/posted', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ shipment_ids: sel, posted_at: date + 'T12:00:00+10:30', send_email: sendEmail, tracking: Object.fromEntries(Object.entries(tracking).filter(([id, v]) => v.trim() && sel.includes(Number(id))).map(([id, v]) => [id, v.trim()])) }) });
            const j = await res.json().catch(() => ({}));
            setBusy(false);
            if (!res.ok) { setMsg(j.error || 'Failed'); return; }
            const emails = (j.results || []).map((r: any) => r.email).filter((s: string) => s && s.startsWith('skipped'));
            setMsg(`Marked ${j.results.filter((r: any) => r.status === 'posted').length} posted.${emails.length ? ' Emails not sent: ' + emails[0] : ''}`);
            router.refresh();
          }}>{busy ? 'Saving…' : `Mark ${sel.length} posted`}</button>
          {msg && <span className="small">{msg}</span>}
        </div>
      )}
    </div>
  );
}
