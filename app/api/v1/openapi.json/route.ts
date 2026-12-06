import { NextResponse, type NextRequest } from 'next/server';
import { openapi } from '@/lib/openapi';
export const dynamic = 'force-dynamic';
export function GET(req: NextRequest) {
  return NextResponse.json(openapi(process.env.PUBLIC_BASE_URL || req.nextUrl.origin));
}
