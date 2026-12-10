import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, checkBearer, verifySessionToken } from './lib/auth';

// Everything is private except the login page, the Shopify webhook (it checks its own
// signature), the purchaser's explorer-details form API (/api/public: it checks the order's
// Shopify ID and email), Pip's voice-message pages (/pip/<private token>) and static files. /api/v1 accepts either Indy's login cookie or an agent's
// "Authorization: Bearer <AGENT_API_KEY>" (so do /print and /laser, for agents fetching files).
const PUBLIC = [/^\/login/, /^\/pip\//, /^\/api\/auth\//, /^\/api\/webhooks\//, /^\/api\/public\//, /^\/_next\//, /^\/fonts\//, /^\/brand\//, /^\/favicon/, /^\/api\/health$/];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC.some((r) => r.test(pathname))) return NextResponse.next();

  const authed = await verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value);
  const isApi = pathname.startsWith('/api/');
  if (authed) return NextResponse.next();
  if (/^\/(api|print|laser)\//.test(pathname) && checkBearer(req.headers.get('authorization'))) return NextResponse.next();
  if (isApi) return NextResponse.json({ error: 'Not signed in. Send Authorization: Bearer <AGENT_API_KEY>.' }, { status: 401 });

  const url = req.nextUrl.clone();
  url.pathname = '/login';
  url.searchParams.set('next', pathname + req.nextUrl.search);
  return NextResponse.redirect(url);
}

export const config = { matcher: ['/((?!_next/static|_next/image).*)'] };
