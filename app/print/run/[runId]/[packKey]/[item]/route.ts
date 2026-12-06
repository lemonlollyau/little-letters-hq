import { type NextRequest } from 'next/server';
import { runRecipients } from '@/lib/runs';
import { printResponse } from '@/lib/print/page';
export const dynamic = 'force-dynamic';

export async function GET(_req: NextRequest, ctx: { params: Promise<{ runId: string; packKey: string; item: string }> }) {
  const { runId, packKey, item } = await ctx.params;
  const list = await runRecipients(Number(runId), packKey);
  return printResponse(packKey, item, list, `/runs/${runId}`);
}
