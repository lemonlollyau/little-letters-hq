import Link from 'next/link';
import { getRun } from '@/lib/runs';
import { ornamentNameError } from '@/lib/laser';
import { membershipCardProblem } from '@/lib/laser/month1';
import { Pill, fmtDate } from '@/components/ui';
import ApiButton from '@/components/ApiButton';
import RunEnvelopes from '@/components/RunEnvelopes';

export default async function RunPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const r = await getRun(id);
  return (
    <>
      <p className="small"><Link href="/runs">← Print &amp; post</Link></p>
      <h1>Run #{r.run.id}: {r.run.name}</h1>
      <p><Pill s={r.run.status} /> <span className="muted">{r.total} envelope{r.total === 1 ? '' : 's'} · created {fmtDate(r.run.created_at, true)}</span></p>
      <div className="row">
        <ApiButton url={`/api/v1/runs/${id}/printed`} label="Mark everything printed" className="btn small light" done="Done" />
        <a className="btn small light" href={`/api/v1/runs/${id}/addresses`}>Download addresses (CSV)</a>
      </div>
      {r.packs.map((p) => {
        const live = p.recipients.filter((x) => x.status !== 'cancelled');
        const badNames = p.pack.laser?.some((l) => l.key === 'ornament-sheet') ? live.map((x) => x.name && ornamentNameError(x.name)).filter(Boolean) : [];
        const cardProblems = p.pack.laser?.some((l) => l.key === 'membership-card') ? live.map((x) => x.name && membershipCardProblem(x.name)).filter(Boolean) : [];
        return (
          <section key={p.key}>
            <h2>{p.pack.title} · {live.length} envelope{live.length === 1 ? '' : 's'}</h2>
            <div className="grid2">
              <div className="panel">
                <h3>1. Print</h3>
                <p className="small muted">Each link opens a print-ready page. Print at 100%, no margins, background graphics on. Personalised sheets come out in the same order as the envelope list below.</p>
                <table><tbody>
                  {p.pack.items.map((it) => (
                    <tr key={it.key}><td><a href={`/print/run/${id}/${p.key}/${it.key}`} target="_blank">{it.title}</a>{it.personalised && <span className="pill" style={{ marginLeft: 6 }}>per child</span>}<div className="small muted">{it.paper}</div></td></tr>
                  ))}
                </tbody></table>
                {p.pack.laser && p.pack.laser.length > 0 && (<>
                  <h3 style={{ marginTop: 14 }}>Laser (xTool)</h3>
                  <ul className="small">
                    {p.pack.laser.map((l) => (
                      <li key={l.key}><b>{l.title}</b>{l.optional ? ' (optional)' : ''}: {l.note}<br />
                        {l.key === 'decoder' && <a href="/brand/society-decoder-laser.svg" download>Download decoder SVG</a>}
                        {l.key === 'decoder' && <> · <a href="/brand/society-decoder-printable-A4.pdf" target="_blank">printable paper decoder (PDF)</a></>}
                        {l.key === 'ornament-sheet' && <><a href={`/laser/run/${id}?sheet=1&pack=${p.key}`} target="_blank">View sheet</a> · <a href={`/laser/run/${id}?zip=1&pack=${p.key}`}>Download all (zip: sheets + one per child)</a></>}
                        {l.key === 'ornament-sheet' && badNames.length > 0 && <div className="err">{badNames.join(' ')}</div>}
                        {(l.key === 'membership-card' || l.key === 'codebreaker') && <><a href={`/laser/run/${id}?item=${l.key}&sheet=1&pack=${p.key}`} target="_blank">View sheet 1</a> · <a href={`/laser/run/${id}?item=${l.key}&zip=1&pack=${p.key}`}>Download all (zip: sheets{l.key === 'membership-card' ? ' + one per child' : ''})</a></>}
                        {l.key === 'membership-card' && cardProblems.length > 0 && <div className="err">{cardProblems.join(' ')}</div>}
                      </li>
                    ))}
                  </ul>
                </>)}
              </div>
              <div className="panel">
                <h3>2. Pack</h3>
                <p className="small muted">{p.pack.envelope}</p>
                <table><thead><tr><th>Put in</th><th>Total</th></tr></thead><tbody>
                  {p.pick.map((it) => <tr key={it.item}><td>{it.item}{it.onlyFor && <div className="small muted">only for {it.onlyFor.join(', ')}</div>}{it.note && <div className="small muted">{it.note}</div>}</td><td><b>{it.total}</b></td></tr>)}
                </tbody></table>
                <p className="small muted" style={{ marginTop: 8 }}>Postage: {p.pack.postage}</p>
              </div>
            </div>
            <div className="panel">
              <h3>3. Post</h3>
              {!p.pack.notify && <p className="small muted">No purchaser email for this item (postcards are a surprise).</p>}
              <RunEnvelopes runId={id} packKey={p.key} notify={p.pack.notify}
                envelopes={p.recipients.map((x) => ({ shipment_id: x.shipment_id, plan_id: x.plan_id, name: x.name, status: x.status, ship: x.ship, warnings: x.warnings, email_status: x.email_status, gift: x.is_gift, product: x.product_key, tracking: x.tracking_number, cutoff: x.cutoff }))} />
            </div>
          </section>
        );
      })}
    </>
  );
}
