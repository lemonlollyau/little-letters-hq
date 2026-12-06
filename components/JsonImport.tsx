'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function JsonImport({ store }: { store: string }) {
  const router = useRouter();
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const url = `https://${store}/admin/orders.json?status=any&limit=250`;
  return (
    <div>
      <ol className="small" style={{ margin: '4px 0 8px', paddingLeft: 18 }}>
        <li>While signed in to the Little Letters Club Shopify, open <a href={url} target="_blank" rel="noreferrer">{url}</a></li>
        <li>Select all on that page (⌘A) and copy (⌘C)</li>
        <li>Paste below (⌘V) and press Import</li>
      </ol>
      <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder='{"orders":[...]}' style={{ minHeight: 90, fontFamily: 'monospace', fontSize: 12 }} />
      <div className="row" style={{ marginTop: 6 }}>
        <button className="btn small" disabled={busy || !text.trim()} onClick={async () => {
          setBusy(true); setMsg('');
          const res = await fetch('/api/v1/import/shopify-json', { method: 'POST', headers: { 'content-type': 'application/json' }, body: text });
          const j = await res.json().catch(() => ({}));
          setBusy(false);
          if (!res.ok) { setMsg(j.error || 'Import failed'); return; }
          const errs = (j.results || []).filter((r: any) => r.error);
          setMsg(`Imported ${j.imported} new order(s); ${j.skipped_existing} already in HQ.${errs.length ? ' Problems: ' + errs.map((r: any) => `${r.order_number} (${r.error})`).join('; ') : ''}`);
          setText('');
          router.refresh();
        }}>{busy ? 'Importing…' : 'Import'}</button>
        {msg && <span className="small">{msg}</span>}
      </div>
    </div>
  );
}
