import { NextResponse, type NextRequest } from 'next/server';
import { ornamentNameError, ornamentSVG } from '@/lib/laser';
export const dynamic = 'force-dynamic';

// One ornament: /laser/ornament?name=Charlie  (blank ornament with ?name=)
export async function GET(req: NextRequest) {
  const name = (req.nextUrl.searchParams.get('name') || '').trim();
  if (name) {
    const err = ornamentNameError(name);
    if (err) return NextResponse.json({ error: err }, { status: 400 });
  }
  return new NextResponse(ornamentSVG(name), { headers: { 'content-type': 'image/svg+xml', 'content-disposition': `${req.nextUrl.searchParams.get('download') ? 'attachment' : 'inline'}; filename="Lantern-Point-${name.replace(/[^\p{L}\p{N}-]+/gu, '-') || 'Blank'}.svg"` } });
}
