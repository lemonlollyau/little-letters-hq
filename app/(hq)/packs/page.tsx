import Link from 'next/link';
import { SERIES } from '@/lib/packs';

export default function Packs() {
  return (
    <>
      <h1>Pack library</h1>
      <p className="muted">Every pack HQ knows about. “Ready” packs can go into print runs. Envelopes for packs that aren’t built yet stay in the queue until their content is added (see AGENTS.md › Adding a month).</p>
      {SERIES.map((s) => (
        <section key={s.key}>
          <h2>{s.title}</h2>
          <table><thead><tr><th>Pack</th><th>Kind</th><th>Print items</th><th>Status</th></tr></thead><tbody>
            {s.packs.map((p) => (
              <tr key={p.key}><td>{p.ready ? <Link href={`/packs/${p.key}`}>{p.title}</Link> : p.title}<div className="small muted">{p.key}</div></td><td>{p.kind}</td><td className="small">{p.items.map((i) => i.title).join(' · ') || '—'}{!p.ready && p.items.some((i) => i.key === 'parent-letter') && <div><a href={`/print/preview/${p.key}/parent-letter?names=Charlie`} target="_blank">Preview the grown-ups letter</a></div>}</td>
                <td>{p.ready ? <span className="pill active">ready</span> : <span className="pill warn">not built</span>}</td></tr>
            ))}
          </tbody></table>
        </section>
      ))}
    </>
  );
}
