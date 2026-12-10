import { type NextRequest } from 'next/server';
import { handle, intParam } from '@/lib/http';
import { voiceInfo } from '@/lib/voice';
export const dynamic = 'force-dynamic';

// GET /api/v1/plans/12/voice -> Pip's 90-second voice-message script for this child, the Artlist
// settings to record it with, and the private link once an MP3 is uploaded
// (POST /api/v1/plans/12/files with kind=voice). ?story=season-1|lantern-point&festive=1|0 to override.
export const GET = handle(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const id = intParam((await ctx.params).id);
  const sp = req.nextUrl.searchParams;
  const f = sp.get('festive');
  return voiceInfo(id, { story: sp.get('story'), festive: f == null ? null : f === '1' || f === 'true' });
});
