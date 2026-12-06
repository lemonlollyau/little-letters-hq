'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

// Button that calls the API (same endpoints agents use) and refreshes the page.
export default function ApiButton({ url, method = 'POST', payload, label, confirm, className = 'btn small', done }: { url: string; method?: string; payload?: unknown; label: string; confirm?: string; className?: string; done?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  return (
    <span>
      <button className={className} disabled={busy} onClick={async () => {
        if (confirm && !window.confirm(confirm)) return;
        setBusy(true); setMsg('');
        const res = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: payload === undefined ? undefined : JSON.stringify(payload) });
        const j = await res.json().catch(() => ({}));
        setBusy(false);
        if (!res.ok) { setMsg(j.error || 'Something went wrong'); return; }
        setMsg(done ?? '');
        router.refresh();
      }}>{busy ? 'Working…' : label}</button>
      {msg && <span className={msg === done ? 'ok small' : 'err small'}> {msg}</span>}
    </span>
  );
}
