import { NextResponse, type NextRequest } from 'next/server';
import { zipSync, strToU8 } from 'fflate';
import { runRecipients } from '@/lib/runs';
import { ornamentNameError, ornamentSheets, ornamentSVG } from '@/lib/laser';
export const dynamic = 'force-dynamic';

// Laser files for a run's Christmas ornaments.
//   ?sheet=1           -> sheet 1 as SVG (all names laid out for the xTool bed)
//   ?zip=1             -> zip of every sheet plus one SVG per child
//   &w=300&h=300&gap=4 -> bed size and spacing in mm
export async function GET(req: NextRequest, ctx: { params: Promise<{ runId: string }> }) {
  const { runId } = await ctx.params;
  const sp = req.nextUrl.searchParams;
  const pack = sp.get('pack') || 'christmas-2026';
  const list = await runRecipients(Number(runId), pack);
  const names = list.map((r) => r.name).filter(Boolean);
  const bad = names.map((n) => [n, ornamentNameError(n)] as const).filter(([, e]) => e);
  const okNames = names.filter((n) => !ornamentNameError(n));
  if (!okNames.length) return NextResponse.json({ error: 'No names in this run can be set on the ornament.', problems: bad }, { status: 400 });
  const { sheets } = ornamentSheets(okNames, { width: Number(sp.get('w') || 300), height: Number(sp.get('h') || 300), gap: Number(sp.get('gap') || 4) });
  if (sp.get('zip')) {
    const files: Record<string, Uint8Array> = {};
    sheets.forEach((s, i) => (files[`run-${runId}-ornament-sheet-${i + 1}.svg`] = strToU8(s)));
    okNames.forEach((n, i) => (files[`single/${String(i + 1).padStart(2, '0')}-Lantern-Point-${n.replace(/[^\p{L}\p{N}-]+/gu, '-')}.svg`] = strToU8(ornamentSVG(n))));
    if (bad.length) files['NOT-INCLUDED.txt'] = strToU8(bad.map(([n, e]) => `${n}: ${e}`).join('\n'));
    return new NextResponse(Buffer.from(zipSync(files)), { headers: { 'content-type': 'application/zip', 'content-disposition': `attachment; filename="run-${runId}-ornaments.zip"` } });
  }
  const i = Math.max(1, Number(sp.get('sheet') || 1));
  const svg = sheets[i - 1];
  if (!svg) return new NextResponse('No such sheet', { status: 404 });
  return new NextResponse(svg, { headers: { 'content-type': 'image/svg+xml', 'content-disposition': `${sp.get('download') ? 'attachment' : 'inline'}; filename="run-${runId}-ornament-sheet-${i}.svg"` } });
}
