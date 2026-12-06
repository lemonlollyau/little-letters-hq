import type { ReactNode } from 'react';

export const Pill = ({ s }: { s: string | null | undefined }) => <span className={`pill ${s ?? ''}`}>{STATUS_WORDS[String(s ?? '')] ?? String(s ?? '').replace(/_/g, ' ')}</span>;

export function fmtDate(v: unknown, withTime = false) {
  if (!v) return '';
  const s = String(v instanceof Date ? v.toISOString() : v);
  const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(s + 'T00:00:00Z') : new Date(s);
  if (isNaN(+d)) return s;
  return d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric', timeZone: /^\d{4}-\d{2}-\d{2}$/.test(s) ? 'UTC' : 'Australia/Adelaide', ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}) });
}

export const money = (cents: number | null | undefined, cur = 'AUD') => (cents == null ? '' : (cents / 100).toLocaleString('en-AU', { style: 'currency', currency: cur || 'AUD' }));

export function Empty({ children }: { children: ReactNode }) {
  return <div className="panel muted">{children}</div>;
}

// Who did it, in plain words: "agent:grok-bot" -> "Pip", "indy" -> "Indy".
export function actorLabel(a: string | null | undefined) {
  const s = String(a ?? '');
  if (/grok|pip/i.test(s)) return 'Pip';
  if (s.startsWith('agent:')) return s.slice(6).replace(/^\w/, (c) => c.toUpperCase());
  if (s === 'hq') return 'Indy (HQ)';
  if (s === 'shopify') return 'Shopify';
  if (s === 'system') return 'HQ';
  return s.replace(/^\w/, (c) => c.toUpperCase());
}

export const FLAG_LABEL: Record<string, string> = {
  past_due: 'Past due',
  after_interstate_cutoff: 'After interstate cut-off',
  after_same_state_cutoff: 'After same-state cut-off',
  due_before_cutoff: 'Post before cut-off',
  ok: '',
};

export function CutoffPill({ c }: { c: any }) {
  if (!c) return null;
  const cls = c.cutoff_flag === 'ok' ? '' : c.cutoff_flag === 'due_before_cutoff' ? 'printed' : 'warn';
  return (
    <span className="small">
      {c.cutoff_flag !== 'ok' && <span className={`pill ${cls}`}>{FLAG_LABEL[c.cutoff_flag]}</span>}
      {c.cutoff_date && <span className="muted"> cut-off {fmtDate(c.cutoff_date)}{c.days_to_cutoff != null && c.days_to_cutoff >= 0 ? ` (${c.days_to_cutoff} day${c.days_to_cutoff === 1 ? '' : 's'})` : ''}</span>}
      {c.regional && <span className="pill" style={{ marginLeft: 4 }}>regional?</span>}
    </span>
  );
}

export const STATUS_WORDS: Record<string, string> = { to_do: 'to do', file_ready: 'file ready', pending_approval: 'waiting for Indy', awaiting_reply: 'awaiting reply', waiting_on_purchaser: 'waiting on purchaser', waiting_on_indy: 'waiting on Indy' };
