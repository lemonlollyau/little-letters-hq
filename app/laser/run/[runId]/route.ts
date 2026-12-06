import { NextResponse, type NextRequest } from 'next/server';
import { zipSync, strToU8 } from 'fflate';
import { runRecipients } from '@/lib/runs';
import { ornamentNameError, ornamentSheets, ornamentSVG } from '@/lib/laser';
import { membershipCard, membershipCardProblem, codebreakerBookmark, laserSheets, pieceSVG, type LaserPiece } from '@/lib/laser/month1';
export const dynamic = 'force-dynamic';

// Laser files for a run.
//   ?item=ornament-sheet (default) | membership-card | codebreaker
//   &pack=christmas-2026  which pack in the run
//   &sheet=1              -> that sheet as SVG (everything laid out for the xTool bed)
//   &zip=1                -> zip of every sheet plus one SVG per child (or one bookmark)
//   &w=300&h=300&gap=4    -> bed size and spacing in mm
const slug = (s: string) => s.replace(/[^\p{L}\p{N}-]+/gu, '-');

export async function GET(req: NextRequest, ctx: { params: Promise<{ runId: string }> }) {
  const { runId } = await ctx.params;
  const sp = req.nextUrl.searchParams;
  const item = sp.get('item') || 'ornament-sheet';
  const pack = sp.get('pack') || (item === 'ornament-sheet' ? 'christmas-2026' : 's1-01');
  const list = await runRecipients(Number(runId), pack);
  const bed = { width: Number(sp.get('w') || 300), height: Number(sp.get('h') || 300), gap: Number(sp.get('gap') || 4) };
  const files: Record<string, Uint8Array> = {};
  let sheets: string[] = [];
  let label = item;

  if (item === 'ornament-sheet') {
    const names = list.map((r) => r.name).filter(Boolean);
    const bad = names.map((n) => [n, ornamentNameError(n)] as const).filter(([, e]) => e);
    const okNames = names.filter((n) => !ornamentNameError(n));
    if (!okNames.length) return NextResponse.json({ error: 'No names in this run can be set on the ornament.', problems: bad }, { status: 400 });
    sheets = ornamentSheets(okNames, bed).sheets;
    okNames.forEach((n, i) => (files[`single/${String(i + 1).padStart(2, '0')}-Lantern-Point-${slug(n)}.svg`] = strToU8(ornamentSVG(n))));
    if (bad.length) files['NOT-INCLUDED.txt'] = strToU8(bad.map(([n, e]) => `${n}: ${e}`).join('\n'));
    label = 'ornaments';
  } else if (item === 'membership-card') {
    const bad = list.map((r) => [r.name, membershipCardProblem(r.name)] as const).filter(([, e]) => e);
    const pieces: LaserPiece[] = list.filter((r) => !membershipCardProblem(r.name)).map((r) => membershipCard(r.name, r.explorer_no_str ?? ''));
    if (!pieces.length) return NextResponse.json({ error: 'No children in this run for membership cards.', problems: bad }, { status: 400 });
    sheets = laserSheets(pieces, { ...bed, prefix: 'card' }).sheets;
    pieces.forEach((p, i) => (files[`single/${String(i + 1).padStart(2, '0')}-membership-card-${slug(p.label)}.svg`] = strToU8(pieceSVG(p))));
    if (bad.length) files['NOT-INCLUDED.txt'] = strToU8(bad.map(([n, e]) => `${n}: ${e}`).join('\n'));
    label = 'membership-cards';
  } else if (item === 'codebreaker') {
    const n = Math.max(1, list.length);
    const one = codebreakerBookmark();
    sheets = laserSheets(Array.from({ length: n }, () => one), { ...bed, prefix: 'bookmark' }).sheets;
    files['single/codebreaker-bookmark.svg'] = strToU8(pieceSVG(one));
    label = 'codebreaker-bookmarks';
  } else {
    return NextResponse.json({ error: `Unknown laser item ${item}` }, { status: 400 });
  }

  if (sp.get('zip')) {
    sheets.forEach((s, i) => (files[`run-${runId}-${label}-sheet-${i + 1}.svg`] = strToU8(s)));
    return new NextResponse(Buffer.from(zipSync(files)), { headers: { 'content-type': 'application/zip', 'content-disposition': `attachment; filename="run-${runId}-${label}.zip"` } });
  }
  const i = Math.max(1, Number(sp.get('sheet') || 1));
  const svg = sheets[i - 1];
  if (!svg) return new NextResponse('No such sheet', { status: 404 });
  return new NextResponse(svg, { headers: { 'content-type': 'image/svg+xml', 'content-disposition': `${sp.get('download') ? 'attachment' : 'inline'}; filename="run-${runId}-${label}-sheet-${i}.svg"` } });
}
