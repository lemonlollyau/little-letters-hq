'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

const STATUSES = [['open', 'open'], ['waiting_on_purchaser', 'waiting on purchaser'], ['waiting_on_indy', 'waiting on Indy'], ['resolved', 'resolved']];

export function QuestionRow({ q }: { q: any }) {
  const router = useRouter();
  const [res, setRes] = useState('');
  const save = async (payload: any) => {
    await fetch(`/api/v1/questions/${q.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
    router.refresh();
  };
  if (q.status === 'resolved') return <span className="small muted">{q.resolution}</span>;
  return (
    <div className="row" style={{ gap: 6 }}>
      <select value={q.status} onChange={(e) => save({ status: e.target.value })} style={{ width: 170 }}>{STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      <input value={res} onChange={(e) => setRes(e.target.value)} placeholder="Answer / what happened" style={{ width: 220 }} />
      <button className="btn small" onClick={() => save({ status: 'resolved', resolution: res || undefined })}>Resolve</button>
    </div>
  );
}

export function NewQuestion({ customerId, planId }: { customerId?: number; planId?: number }) {
  const router = useRouter();
  const [text, setText] = useState('');
  const [type, setType] = useState('other');
  const [msg, setMsg] = useState('');
  return (
    <div className="row">
      <select value={type} onChange={(e) => setType(e.target.value)} style={{ width: 180 }}>
        {['other', 'missing_age', 'start_date_choice', 'auto_renew_question', 'address_confirm', 'certificate_file', 'awaiting_reply', 'shopify_change'].map((t) => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}
      </select>
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Question or blocker" style={{ flex: 1, minWidth: 220 }} />
      <button className="btn small" disabled={!text.trim()} onClick={async () => {
        const res = await fetch('/api/v1/questions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question: text, type, customer_id: customerId, plan_id: planId }) });
        const j = await res.json().catch(() => ({}));
        setMsg(res.ok ? '' : j.error || 'Failed'); if (res.ok) setText('');
        router.refresh();
      }}>Add</button>
      {msg && <span className="err small">{msg}</span>}
    </div>
  );
}
