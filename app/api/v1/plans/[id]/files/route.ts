import { type NextRequest } from 'next/server';
import { handle, actorOf, intParam } from '@/lib/http';
import { addPlanFile, listPlanFiles } from '@/lib/files';
import { HttpError } from '@/lib/plans';
export const dynamic = 'force-dynamic';

export const GET = handle(async (_req, ctx: { params: Promise<{ id: string }> }) => ({ files: await listPlanFiles(intParam((await ctx.params).id)) }));

// POST multipart/form-data: file=<PDF or audio>, kind=certificate|voice (optional)
export const POST = handle(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const id = intParam((await ctx.params).id);
  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  if (!file || typeof file === 'string') throw new HttpError(400, 'Send the file as multipart/form-data field "file"');
  return addPlanFile(id, file, (form!.get('kind') as string) || null, actorOf(req));
});
