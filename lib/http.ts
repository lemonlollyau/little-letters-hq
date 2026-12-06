import { NextResponse, type NextRequest } from 'next/server';
import { HttpError } from './plans';

// Who made a change, for the activity log: an agent (Bearer key, optional X-Actor header such
// as "grok-bot") or Indy signed in to HQ.
export function actorOf(req: NextRequest | Request) {
  const h = req.headers;
  if (h.get('authorization')?.toLowerCase().startsWith('bearer ')) {
    return `agent:${(h.get('x-actor') || 'api').replace(/[^\w.@ -]/g, '').slice(0, 40)}`;
  }
  return process.env.HQ_USER_NAME || 'indy';
}

export function handle<C = any>(fn: (req: NextRequest, ctx: C) => Promise<unknown>) {
  return async (req: NextRequest, ctx: C) => {
    try {
      const out = await fn(req, ctx);
      if (out instanceof Response) return out;
      return NextResponse.json(out ?? { ok: true });
    } catch (e: any) {
      if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
      console.error(e);
      return NextResponse.json({ error: e?.message ?? 'Server error' }, { status: 500 });
    }
  };
}

export async function body(req: NextRequest): Promise<any> {
  const ct = req.headers.get('content-type') || '';
  if (ct.includes('application/json')) {
    try { return await req.json(); } catch { throw new HttpError(400, 'Body is not valid JSON'); }
  }
  if (ct.includes('form')) return Object.fromEntries((await req.formData()).entries());
  const text = await req.text();
  if (!text) return {};
  try { return JSON.parse(text); } catch { return { text }; }
}

export const intParam = (v: string | string[] | undefined) => {
  const n = Number(Array.isArray(v) ? v[0] : v);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, 'Bad id');
  return n;
};
