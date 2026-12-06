import type { ReactNode } from 'react';

export const Pill = ({ s }: { s: string | null | undefined }) => <span className={`pill ${s ?? ''}`}>{String(s ?? '').replace(/_/g, ' ')}</span>;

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
