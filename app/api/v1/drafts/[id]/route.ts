import { handle, body, actorOf, intParam } from '@/lib/http';
import { patchCommunication } from '@/lib/comms';
import { HttpError } from '@/lib/plans';
export const dynamic = 'force-dynamic';

// PATCH /api/v1/drafts/12 { "status": "approved" | "skipped" } — records Indy's decision.
// It does not send anything: Pip sends from Gmail, then sets status "sent" with the message id.
export const PATCH = handle(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const b = await body(req);
  if (b.status && !['drafted', 'pending_approval', 'approved', 'skipped', 'sent'].includes(b.status)) throw new HttpError(400, 'status must be pending_approval, approved, skipped or sent');
  return { draft: await patchCommunication(intParam((await ctx.params).id), b, actorOf(req)) };
});
