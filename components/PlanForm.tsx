'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

const STATES = ['SA', 'NSW', 'VIC', 'QLD', 'WA', 'TAS', 'ACT', 'NT'];

export default function PlanForm({ plan }: { plan: any }) {
  const router = useRouter();
  const digital = plan.series_key === 'digital';
  const [f, setF] = useState<any>({
    child: plan.child ?? '', age: '', start_date: plan.start_date ?? '', is_gift: !!plan.is_gift, gift_from: plan.gift_from ?? '', gift_message: plan.gift_message ?? '',
    ship_to_name: plan.ship_to_name ?? '', address1: plan.address1 ?? '', address2: plan.address2 ?? '', suburb: plan.suburb ?? '', state: plan.state ?? '', postcode: plan.postcode ?? '',
    letter_ending: plan.letter_ending ?? '', voice_message: !!plan.voice_message, voice_url: plan.voice_url ?? '', notes: plan.notes ?? '', packs_total: plan.packs_total ?? '',
    start_confirmed: !!plan.start_date_confirmed_at, auto_renew: plan.auto_renew ?? 'unknown', renews_at: plan.renews_at ?? '', renewal_of_plan_id: plan.renewal_of_plan_id ?? '',
  });
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function save(extra: any = {}) {
    setBusy(true); setMsg('');
    const payload: any = {
      start_date: f.start_date, is_gift: f.is_gift, gift_from: f.gift_from, gift_message: f.gift_message,
      ship_to_name: f.ship_to_name, address1: f.address1, address2: f.address2, suburb: f.suburb, state: f.state, postcode: f.postcode,
      letter_ending: f.letter_ending, voice_message: f.voice_message, voice_url: f.voice_url, notes: f.notes,
      auto_renew: f.auto_renew, renews_at: f.renews_at, renewal_of_plan_id: f.renewal_of_plan_id === '' ? null : Number(f.renewal_of_plan_id), ...extra,
    };
    if (f.start_confirmed !== !!plan.start_date_confirmed_at) payload.start_date_confirmed = f.start_confirmed;
    if (digital) { for (const k of ['start_date', 'is_gift', 'gift_from', 'gift_message', 'ship_to_name', 'address1', 'address2', 'suburb', 'state', 'postcode', 'letter_ending', 'renews_at', 'renewal_of_plan_id']) delete payload[k]; }
    if (f.packs_total !== '' && f.packs_total != null) payload.packs_total = Number(f.packs_total);
    if (f.child.trim() && f.child.trim() !== (plan.child ?? '')) payload.explorer = { first_name: f.child.trim(), age: f.age ? Number(f.age) : null };
    const res = await fetch(`/api/v1/plans/${plan.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
    let j = await res.json().catch(() => ({}));
    if (res.status === 409 && /confirm_change/.test(j.error || '') && confirm('The purchaser confirmed the current start date. Change it anyway?')) {
      const again = await fetch(`/api/v1/plans/${plan.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...payload, confirm_change: true }) });
      j = await again.json().catch(() => ({}));
      setBusy(false);
      if (!again.ok) { setMsg(j.error || 'Could not save'); return; }
      setMsg('Saved'); router.refresh(); return;
    }
    setBusy(false);
    if (!res.ok) { setMsg(j.error || 'Could not save'); return; }
    setMsg(j.missing?.length ? `Saved. Still needs: ${j.missing.join(', ')}` : `Saved. Status: ${String(j.status).replace(/_/g, ' ')}`);
    router.refresh();
  }

  if (digital) {
    return (
      <div className="panel">
        {plan.product_key === 'voice-message' && (<><label className="f">Recording link (MP3 in Shopify Files, or any https link)</label><input value={f.voice_url} onChange={set('voice_url')} placeholder="https://…" /></>)}
        <label className="f">Notes</label><textarea value={f.notes} onChange={set('notes')} />
        <div className="row" style={{ marginTop: 10 }}>
          <button className="btn" disabled={busy} onClick={() => save()}>Save</button>
        </div>
        {msg && <p className="small">{msg}</p>}
      </div>
    );
  }

  return (
    <div className="panel">
      <div className="grid2">
        <div>
          <h3>Explorer</h3>
          <label className="f">Child’s first name (as it should appear on letters)</label><input value={f.child} onChange={set('child')} />
          {!plan.child && (<><label className="f">Age (optional)</label><input value={f.age} onChange={set('age')} inputMode="numeric" /></>)}
          <label className="f">Start date (first envelope due)</label><input type="date" value={f.start_date} onChange={set('start_date')} />
          <div className="small muted" style={{ marginTop: 3 }}>Source: {plan.start_date_source ? plan.start_date_source.replace('_', ' ') : '—'}</div>
          <label className="f row"><input type="checkbox" checked={f.start_confirmed} onChange={set('start_confirmed')} /> Purchaser has confirmed this start date</label>
          <label className="f">Packs in this plan</label><input value={f.packs_total} onChange={set('packs_total')} inputMode="numeric" />
          <label className="f row"><input type="checkbox" checked={f.is_gift} onChange={set('is_gift')} /> This is a gift</label>
          {f.is_gift && (<><label className="f">Gift from</label><input value={f.gift_from} onChange={set('gift_from')} placeholder="e.g. Nana and Pop" /><label className="f">Gift message</label><textarea value={f.gift_message} onChange={set('gift_message')} /></>)}
          {plan.series_key === 'christmas-2026' && (<>
            <label className="f">Christmas letter ending</label>
            <select value={f.letter_ending} onChange={set('letter_ending')}><option value="">Automatic (A if this child also has a membership)</option><option value="A">A · gift membership: “Your first letter arrives in …”</option><option value="B">B · package only: “ask a grown-up to visit…”</option></select>
            <label className="f row"><input type="checkbox" checked={f.voice_message} onChange={set('voice_message')} /> Voice message from Pip (QR on the invitation)</label>
            {f.voice_message && (<><label className="f">Recording link</label><input value={f.voice_url} onChange={set('voice_url')} placeholder="https://…" /></>)}
          </>)}
        </div>
        <div>
          <h3>Ship to</h3>
          <label className="f">Name on envelope</label><input value={f.ship_to_name} onChange={set('ship_to_name')} />
          <label className="f">Address line 1</label><input value={f.address1} onChange={set('address1')} />
          <label className="f">Address line 2</label><input value={f.address2} onChange={set('address2')} />
          <label className="f">Suburb</label><input value={f.suburb} onChange={set('suburb')} />
          <div className="grid2">
            <div><label className="f">State</label><select value={f.state} onChange={set('state')}><option value=""></option>{STATES.map((s) => <option key={s}>{s}</option>)}</select></div>
            <div><label className="f">Postcode</label><input value={f.postcode} onChange={set('postcode')} inputMode="numeric" maxLength={4} /></div>
          </div>
          <label className="f">Notes</label><textarea value={f.notes} onChange={set('notes')} />
          <h3 style={{ marginTop: 12 }}>Renewal</h3>
          <div className="grid2">
            <div><label className="f">Auto-renews?</label><select value={f.auto_renew} onChange={set('auto_renew')}><option value="unknown">unknown</option><option value="yes">yes</option><option value="no">no</option></select></div>
            <div><label className="f">Renews on</label><input type="date" value={f.renews_at} onChange={set('renews_at')} /></div>
          </div>
          <div className="small muted" style={{ marginTop: 3 }}>Policy: {plan.renewal_policy ? plan.renewal_policy.replace('_', ' ') : '—'}{plan.is_gift ? ' · gifts are one year only unless the buyer says otherwise' : ''}</div>
          <label className="f">Renewal of plan # (if this order renews an earlier plan)</label><input value={f.renewal_of_plan_id} onChange={set('renewal_of_plan_id')} inputMode="numeric" />
        </div>
      </div>
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn" disabled={busy} onClick={() => save()}>{busy ? 'Saving…' : 'Save'}</button>
        {plan.status !== 'cancelled' && <button className="btn light" disabled={busy} onClick={() => { if (confirm('Cancel this plan? Envelopes not yet printed are cancelled too.')) save({ status: 'cancelled' }); }}>Cancel plan</button>}
        {plan.status === 'active' && <button className="btn light" disabled={busy} onClick={() => save({ status: 'paused' })}>Pause</button>}
        {plan.status === 'paused' && <button className="btn light" disabled={busy} onClick={() => save({ status: 'awaiting_details' })}>Resume</button>}
      </div>
      {msg && <p className="small">{msg}</p>}
    </div>
  );
}
