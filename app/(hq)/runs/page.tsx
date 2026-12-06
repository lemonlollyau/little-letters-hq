import Link from 'next/link';
import { dueShipments } from '@/lib/runs';
import { listRuns } from '@/lib/crm';
import { getPack } from '@/lib/packs';
import { Pill, fmtDate, CutoffPill } from '@/components/ui';
import CreateRun from '@/components/CreateRun';

import { todayAdelaide } from '@/lib/packs';
const plusDays = (n: number) => todayAdelaide(n);

export default async function Runs({ searchParams }: { searchParams: Promise<{ due?: string }> }) {
  const sp = await searchParams;
  const due = sp.due && /^\d{4}-\d{2}-\d{2}$/.test(sp.due) ? sp.due : plusDays(3);
  const [queue, runs] = await Promise.all([dueShipments(due), listRuns()]);
  const ready = queue.filter((r) => r.ready);
  const notReady = queue.filter((r) => !r.ready);
  const byPack = new Map<string, number>();
  for (const r of ready) byPack.set(r.pack_key, (byPack.get(r.pack_key) ?? 0) + 1);
  const packs = [...byPack.entries()].map(([key, count]) => ({ key, count, title: getPack(key)?.title ?? key }));
  return (
    <>
      <h1>Print &amp; post</h1>
      <p className="muted">1. Start a run for everything that’s due. 2. Print each sheet from the run page and pack the envelopes using the pick list. 3. Tick envelopes as posted: purchasers get their “on its way” email.</p>
      <div className="grid2">
        <CreateRun key={due} packs={packs} defaultDue={due} />
        <div className="panel">
          <h3>Due by {fmtDate(due)} <span className="small muted">(most urgent first)</span></h3>
          {queue.length === 0 ? <p className="muted">Nothing due.</p> : (
            <table><thead><tr><th>Child</th><th>Envelope</th><th>Ships to</th><th>Due / cut-off</th></tr></thead><tbody>
              {queue.slice(0, 60).map((r) => (
                <tr key={r.shipment_id}><td><Link href={`/plans/${r.plan_id}`}>{r.child}</Link></td><td className="small">{getPack(r.pack_key)?.title ?? r.pack_key}{!r.ready && <div className="err">content not built yet</div>}</td>
                  <td className="small">{r.ship_to_name}<br />{r.suburb} <b>{r.state}</b> {r.postcode}</td>
                  <td className="small">{fmtDate(r.due_date)}<div><CutoffPill c={r.cutoff} /></div></td></tr>
              ))}
            </tbody></table>
          )}
          {notReady.length > 0 && <p className="err small">{notReady.length} envelope(s) can’t be printed yet because their month isn’t built in the pack library.</p>}
        </div>
      </div>
      <h2>Runs</h2>
      <table><thead><tr><th>Run</th><th>Created</th><th>Envelopes</th><th>Posted</th><th>Status</th></tr></thead><tbody>
        {runs.length === 0 && <tr><td colSpan={5} className="muted">No runs yet.</td></tr>}
        {runs.map((r) => <tr key={r.id}><td><Link href={`/runs/${r.id}`}>#{r.id} {r.name}</Link></td><td>{fmtDate(r.created_at, true)}</td><td>{r.envelopes}</td><td>{r.posted}</td><td><Pill s={r.status} /></td></tr>)}
      </tbody></table>
    </>
  );
}
