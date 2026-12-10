import { type NextRequest } from 'next/server';
import { handle, body, actorOf, intParam } from '@/lib/http';
import { certificateInfo, certificateFileName, generateCertificate, renderCertificatePdf } from '@/lib/certificates';
export const dynamic = 'force-dynamic';

// GET  /api/v1/plans/12/certificate            -> the certificate PDF as it would be made now (preview, nothing saved)
//      ?story=season-1|lantern-point&name=…&start_date=YYYY-MM-DD to try other details; ?info=1 for JSON; ?download=1
// POST /api/v1/plans/12/certificate { story?, name?, start_date? } -> make it, attach it to the plan (replacing
//      any certificate HQ made before) and move a to-do to file_ready. `story` is saved on the plan.
export const GET = handle(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const id = intParam((await ctx.params).id);
  const sp = req.nextUrl.searchParams;
  const info = await certificateInfo(id, { story: sp.get('story'), name: sp.get('name'), start_date: sp.get('start_date') });
  if (sp.get('info')) return info;
  const bytes = await renderCertificatePdf(info);
  return new Response(Buffer.from(bytes), {
    headers: {
      'content-type': 'application/pdf',
      'content-disposition': `${sp.get('download') ? 'attachment' : 'inline'}; filename="${certificateFileName(info)}"`,
      'cache-control': 'no-store',
    },
  });
});

export const POST = handle(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const id = intParam((await ctx.params).id);
  const b = await body(req);
  return generateCertificate(id, actorOf(req), { story: b.story ?? null, name: b.name ?? null, start_date: b.start_date ?? null });
});
