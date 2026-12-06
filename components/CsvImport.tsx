'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function CsvImport() {
  const router = useRouter();
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <div>
      <input type="file" accept=".csv,text/csv" disabled={busy} onChange={async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        setBusy(true); setMsg('Importing…');
        const fd = new FormData(); fd.append('file', f);
        const res = await fetch('/api/v1/import/shopify-csv', { method: 'POST', body: fd });
        const j = await res.json().catch(() => ({}));
        setBusy(false);
        setMsg(res.ok ? `Imported ${j.imported} new order(s); ${j.skipped_existing} already in HQ.${j.results?.some((r: any) => r.error) ? ' Some rows failed: ' + j.results.filter((r: any) => r.error).map((r: any) => `${r.order_number} (${r.error})`).join('; ') : ''}` : j.error || 'Import failed');
        e.target.value = '';
        router.refresh();
      }} />
      {msg && <p className="small">{msg}</p>}
    </div>
  );
}
