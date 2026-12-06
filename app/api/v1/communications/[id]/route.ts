import { handle, body, actorOf, intParam } from '@/lib/http';
import { patchCommunication } from '@/lib/comms';
import { one } from '@/lib/db';
import { HttpError } from '@/lib/plans';
export const dynamic = 'force-dynamic';

export const GET = handle(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  const c = await one(`select * from communications where id = $1`, [intParam((await ctx.params).id)]);
  if (!c) throw new HttpError(404, 'Communication not found');
  return { communication: c };
});

// PATCH /api/v1/communications/12 { "status": "sent", "gmail_message_id": "..." }
export const PATCH = handle(async (req, ctx: { params: Promise<{ id: string }> }) => ({ communication: await patchCommunication(intParam((await ctx.params).id), await body(req), actorOf(req)) }));
