import { NextResponse, type NextRequest } from 'next/server';
import { handle, actorOf, intParam } from '@/lib/http';
import { deletePlanFile, getPlanFile } from '@/lib/files';
export const dynamic = 'force-dynamic';

export const GET = handle(async (req: NextRequest, ctx: { params: Promise<{ id: string; fileId: string }> }) => {
  const { id, fileId } = await ctx.params;
  const f = await getPlanFile(intParam(id), intParam(fileId));
  const inline = req.nextUrl.searchParams.get('download') ? 'attachment' : 'inline';
  return new NextResponse(Buffer.from(f.data_b64, 'base64'), {
    headers: { 'content-type': f.content_type || 'application/octet-stream', 'content-disposition': `${inline}; filename="${encodeURIComponent(f.file_name)}"`, 'cache-control': 'private, no-store' },
  });
});

export const DELETE = handle(async (req: NextRequest, ctx: { params: Promise<{ id: string; fileId: string }> }) => {
  const { id, fileId } = await ctx.params;
  await deletePlanFile(intParam(id), intParam(fileId), actorOf(req));
  return { ok: true };
});
