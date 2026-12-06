import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getPack } from '@/lib/packs';

export default async function PackPage({ params, searchParams }: { params: Promise<{ key: string }>; searchParams: Promise<{ names?: string }> }) {
  const { key } = await params;
  const sp = await searchParams;
  const p = getPack(key);
  if (!p) notFound();
  const names = sp.names || 'Charlie,Wilhelmina-Rose,Bo';
  return (
    <>
      <p className="small"><Link href="/packs">← Pack library</Link></p>
      <h1>{p.title}</h1>
      <p className="muted">{p.envelope} · {p.postage}</p>
      <form className="panel row" method="get"><label className="small" style={{ flex: 1 }}>Preview with these names (comma separated) <input name="names" defaultValue={names} /></label><button className="btn small">Update previews</button></form>
      <table><thead><tr><th>Print item</th><th>Paper</th><th>Preview</th></tr></thead><tbody>
        {p.items.map((i) => (
          <tr key={i.key}><td>{i.title}{i.personalised && <span className="pill" style={{ marginLeft: 6 }}>per child</span>}</td><td className="small">{i.paper}</td>
            <td><a href={`/print/preview/${p.key}/${i.key}?names=${encodeURIComponent(names)}`} target="_blank">Open</a>
              {i.key === 'xmas-letter' && <> · <a href={`/print/preview/${p.key}/${i.key}?names=${encodeURIComponent(names)}&ending=B`} target="_blank">ending B</a></>}
              {i.key === 'parent-letter' && <> · <a href={`/print/preview/${p.key}/${i.key}?names=${encodeURIComponent(names)}&track=parent-partnered`} target="_blank">ages 6–7</a> · <a href={`/print/preview/${p.key}/${i.key}?names=${encodeURIComponent(names)}&track=solo-adventurer`} target="_blank">ages 8–10</a></>}
              {i.key === 'parent-letter' && p.key === 'christmas-2026' && <> · <a href={`/print/preview/${p.key}/${i.key}?names=${encodeURIComponent(names)}&ending=B&voice=1`} target="_blank">no membership, with voice</a></>}
              {i.key === 'parent-letter' && p.key === 's1-03' && <> · <a href={`/print/preview/${p.key}/${i.key}?names=${encodeURIComponent(names)}&product=three-month-gift`} target="_blank">end of 3-month gift</a></>}
              {i.key === 'xmas-invitations' && <> · <a href={`/print/preview/${p.key}/${i.key}?names=${encodeURIComponent(names)}&voice=1`} target="_blank">with voice QR</a></>}</td></tr>
        ))}
      </tbody></table>
      {p.laser && (
        <div className="panel"><h3>Laser files</h3><ul className="small">{p.laser.map((l) => <li key={l.key}><b>{l.title}</b>: {l.note} {l.key === 'ornament-sheet' && <a href={`/laser/ornament?name=${encodeURIComponent(names.split(',')[0])}`} target="_blank">sample ornament</a>}{l.key === 'decoder' && <a href="/brand/society-decoder-laser.svg" target="_blank">decoder SVG</a>}{l.key === 'membership-card' && <a href={`/laser/sample?item=membership-card&name=${encodeURIComponent(names.split(',')[0])}&no=007`} target="_blank">sample card</a>}{l.key === 'codebreaker' && <a href="/laser/sample?item=codebreaker" target="_blank">bookmark SVG</a>}</li>)}</ul></div>
      )}
      <div className="panel"><h3>Pick list</h3><ul>{p.pick.map((x) => <li key={x.item}>{x.item}{x.onlyFor ? <span className="muted small"> (only {x.onlyFor.join(', ')})</span> : ''}{x.note ? <span className="muted small"> · {x.note}</span> : ''}</li>)}</ul></div>
    </>
  );
}
