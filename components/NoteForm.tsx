'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function NoteForm({ customerId, notes }: { customerId: number; notes: string }) {
  const router = useRouter();
  const [text, setText] = useState(notes || '');
  const [log, setLog] = useState('');
  const [msg, setMsg] = useState('');
  const save = async (payload: any) => {
    const res = await fetch(`/api/v1/customers/${customerId}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
    setMsg(res.ok ? 'Saved' : 'Could not save');
    router.refresh();
  };
  return (
    <div>
      <label className="f">Notes about this customer</label>
      <textarea value={text} onChange={(e) => setText(e.target.value)} />
      <div className="row" style={{ marginTop: 6 }}><button className="btn small" onClick={() => save({ notes: text })}>Save notes</button></div>
      <label className="f">Log a contact (adds to the timeline)</label>
      <div className="row"><input value={log} onChange={(e) => setLog(e.target.value)} placeholder="e.g. Emailed about the start date" style={{ flex: 1 }} /><button className="btn small light" onClick={async () => { if (log.trim()) { await save({ add_note: log }); setLog(''); } }}>Add</button></div>
      {msg && <p className="small ok">{msg}</p>}
    </div>
  );
}
