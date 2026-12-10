import { type NextRequest } from 'next/server';
import { one } from '@/lib/db';
import { voiceByToken } from '@/lib/voice';
export const dynamic = 'force-dynamic';

// The MP3 behind a voice-message link. No login: the token is the key (12 random bytes).
// Supports Range requests, which iPhones need to play audio.
export async function GET(req: NextRequest, ctx: { params: Promise<{ token: string }> }) {
  const v = await voiceByToken((await ctx.params).token);
  if (!v) return new Response('Not found', { status: 404 });
  const f = await one(`select data_b64 from plan_files where id = $1`, [v.file_id]);
  const buf = Buffer.from(f!.data_b64, 'base64');
  const type = v.content_type || 'audio/mpeg';
  const headers: Record<string, string> = { 'content-type': type, 'accept-ranges': 'bytes', 'cache-control': 'private, max-age=3600', 'x-robots-tag': 'noindex' };
  const range = req.headers.get('range')?.match(/bytes=(\d*)-(\d*)/);
  if (range) {
    const start = range[1] ? Number(range[1]) : Math.max(0, buf.length - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), buf.length - 1) : buf.length - 1;
    if (start >= buf.length || start > end) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${buf.length}` } });
    return new Response(buf.subarray(start, end + 1), { status: 206, headers: { ...headers, 'content-range': `bytes ${start}-${end}/${buf.length}`, 'content-length': String(end - start + 1) } });
  }
  return new Response(buf, { headers: { ...headers, 'content-length': String(buf.length) } });
}
