import { handle, body, actorOf, intParam } from '@/lib/http';
import { updateQuestion } from '@/lib/questions';
export const dynamic = 'force-dynamic';
// PATCH /api/v1/questions/3 { "status": "resolved", "resolution": "Henley is 9" }
export const PATCH = handle(async (req, ctx: { params: Promise<{ id: string }> }) => ({ question: await updateQuestion(intParam((await ctx.params).id), await body(req), actorOf(req)) }));
