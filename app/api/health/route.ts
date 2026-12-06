import { NextResponse } from 'next/server';
import { one, dbKind } from '@/lib/db';

export const dynamic = 'force-dynamic';
export async function GET() {
  try {
    await one('select 1 as ok');
    return NextResponse.json({ ok: true, database: dbKind() });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e?.message }, { status: 500 });
  }
}
