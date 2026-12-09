import { NextResponse, type NextRequest } from 'next/server';
import { explorerFormInfo, submitExplorerForm } from '@/lib/explorer-form';
import { HttpError } from '@/lib/plans';

export const dynamic = 'force-dynamic';

// Public API for the purchaser's explorer-details form on littlelettersclub.com.au/pages/explorer.
// No login: the order's Shopify ID (o) plus the purchaser's email (e) are the key.
//   GET  /api/public/explorer?o=<shopify order id>&e=<email>  → which items still need an explorer
//   POST /api/public/explorer { o, e, plans: [{ plan_id, first_name, age_band: '6-7'|'8-10'|'', start: 'asap'|'jan1'|'YYYY-MM-DD', gift_from, gift_message }] }
const ORIGIN_OK = /^https:\/\/([a-z0-9-]+\.)*(littlelettersclub\.com\.au|myshopify\.com|shopifypreview\.com)$/;

function cors(req: NextRequest) {
  const origin = req.headers.get('origin') || '';
  return {
    ...(ORIGIN_OK.test(origin) ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {}),
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Cache-Control': 'no-store',
  };
}

async function respond(req: NextRequest, fn: () => Promise<unknown>) {
  try {
    return NextResponse.json(await fn(), { headers: cors(req) });
  } catch (e: any) {
    const status = e instanceof HttpError ? e.status : 500;
    if (!(e instanceof HttpError)) console.error(e);
    return NextResponse.json({ error: e instanceof HttpError ? e.message : 'Something went wrong on our side. Please try again, or email pip@littlelettersclub.com.au.' }, { status, headers: cors(req) });
  }
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: cors(req) });
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  return respond(req, () => explorerFormInfo(sp.get('o'), sp.get('e')));
}

export async function POST(req: NextRequest) {
  return respond(req, async () => {
    let input: any;
    try { input = await req.json(); } catch { throw new HttpError(400, 'Please try again: the form data did not arrive.'); }
    return submitExplorerForm(input);
  });
}
