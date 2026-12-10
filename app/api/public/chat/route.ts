import { NextResponse, type NextRequest } from 'next/server';
import { askPip, rateLimited } from '@/lib/pip-chat';
import { HttpError } from '@/lib/plans';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

// Public API for "Chat with Pip" on littlelettersclub.com.au (theme section llc-pip-chat). No login.
//   POST /api/public/chat { messages: [{ role: 'user'|'assistant', content }] } → { reply, offline? }
const ORIGIN_OK = /^https:\/\/([a-z0-9-]+\.)*(littlelettersclub\.com\.au|myshopify\.com|shopifypreview\.com)$/;

function cors(req: NextRequest) {
  const origin = req.headers.get('origin') || '';
  return {
    ...(ORIGIN_OK.test(origin) ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {}),
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Cache-Control': 'no-store',
  };
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: cors(req) });
}

export async function POST(req: NextRequest) {
  const headers = cors(req);
  try {
    const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || null;
    if (rateLimited(ip)) {
      return NextResponse.json({ error: "Pip needs a little rest. Try again in a few minutes, or email pip@littlelettersclub.com.au." }, { status: 429, headers });
    }
    let input: unknown;
    try { input = await req.json(); } catch { throw new HttpError(400, 'Ask Pip a question first.'); }
    return NextResponse.json(await askPip(input), { headers });
  } catch (e: any) {
    const status = e instanceof HttpError ? e.status : 500;
    if (!(e instanceof HttpError)) console.error(e);
    return NextResponse.json({ error: e instanceof HttpError ? e.message : 'Pip dropped her satchel. Please try again, or email pip@littlelettersclub.com.au.' }, { status, headers });
  }
}
