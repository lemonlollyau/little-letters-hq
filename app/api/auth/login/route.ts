import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, checkPassword, makeSessionToken, sessionMaxAge } from '@/lib/auth';

export async function POST(req: NextRequest) {
  const form = await req.formData();
  const next = String(form.get('next') || '/');
  const safeNext = next.startsWith('/') && !next.startsWith('//') ? next : '/';
  if (!process.env.ADMIN_PASSWORD) return NextResponse.redirect(new URL('/login?error=setup', req.url), 303);
  if (!checkPassword(String(form.get('password') || ''))) {
    await new Promise((r) => setTimeout(r, 600));
    return NextResponse.redirect(new URL(`/login?error=1&next=${encodeURIComponent(safeNext)}`, req.url), 303);
  }
  const res = NextResponse.redirect(new URL(safeNext, req.url), 303);
  res.cookies.set(SESSION_COOKIE, await makeSessionToken(), { httpOnly: true, sameSite: 'lax', secure: req.nextUrl.protocol === 'https:', path: '/', maxAge: sessionMaxAge });
  return res;
}
