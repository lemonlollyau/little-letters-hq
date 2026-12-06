import { handle, actorOf, intParam } from '@/lib/http';
import { markPrinted } from '@/lib/runs';
export const dynamic = 'force-dynamic';
export const POST = handle(async (req, ctx: { params: Promise<{ id: string }> }) => ({ marked_printed: await markPrinted(intParam((await ctx.params).id), actorOf(req)) }));
