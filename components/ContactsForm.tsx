'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

type Contact = { name?: string; email?: string; role?: string; is_primary_email?: boolean };

export default function ContactsForm({ customerId, contacts }: { customerId: number; contacts: Contact[] }) {
  const router = useRouter();
  const [rows, setRows] = useState<Contact[]>(contacts.length ? contacts : []);
  const [msg, setMsg] = useState('');
  const set = (i: number, k: keyof Contact, v: any) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  return (
    <div>
      {rows.length === 0 && <p className="small muted">No extra contacts. Add one when emails come from someone other than the Shopify buyer (e.g. Jessie writing from Ann’s order).</p>}
      {rows.map((r, i) => (
        <div key={i} className="row" style={{ marginBottom: 6 }}>
          <input value={r.name ?? ''} onChange={(e) => set(i, 'name', e.target.value)} placeholder="Name" style={{ width: 150 }} />
          <input value={r.email ?? ''} onChange={(e) => set(i, 'email', e.target.value)} placeholder="Email" style={{ width: 210 }} />
          <select value={r.role ?? 'correspondent'} onChange={(e) => set(i, 'role', e.target.value)} style={{ width: 140 }}><option>purchaser</option><option>correspondent</option><option>recipient</option></select>
          <label className="row small"><input type="checkbox" checked={!!r.is_primary_email} onChange={(e) => set(i, 'is_primary_email', e.target.checked)} /> we write to this one</label>
          <button className="btn small light" onClick={() => setRows(rows.filter((_, j) => j !== i))}>Remove</button>
        </div>
      ))}
      <div className="row">
        <button className="btn small light" onClick={() => setRows([...rows, { role: 'correspondent' }])}>Add contact</button>
        <button className="btn small" onClick={async () => {
          const res = await fetch(`/api/v1/customers/${customerId}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ contacts: rows }) });
          setMsg(res.ok ? 'Saved' : 'Could not save'); router.refresh();
        }}>Save contacts</button>
        {msg && <span className="small ok">{msg}</span>}
      </div>
    </div>
  );
}
