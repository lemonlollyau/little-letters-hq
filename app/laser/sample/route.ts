import { NextResponse, type NextRequest } from 'next/server';
import { membershipCard, membershipCardProblem, codebreakerBookmark, pieceSVG } from '@/lib/laser/month1';
export const dynamic = 'force-dynamic';

// One laser piece to look at or download without a run:
//   /laser/sample?item=membership-card&name=Charlie&no=007
//   /laser/sample?item=codebreaker
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const item = sp.get('item') || 'membership-card';
  let svg = '', file = '';
  if (item === 'membership-card') {
    const name = (sp.get('name') || 'Charlie').trim();
    const err = membershipCardProblem(name);
    if (err) return NextResponse.json({ error: err }, { status: 400 });
    svg = pieceSVG(membershipCard(name, sp.get('no') ?? '007'));
    file = `membership-card-${name.replace(/[^\p{L}\p{N}-]+/gu, '-')}.svg`;
  } else if (item === 'codebreaker') {
    svg = pieceSVG(codebreakerBookmark());
    file = 'codebreaker-bookmark.svg';
  } else {
    return NextResponse.json({ error: `Unknown laser item ${item}` }, { status: 400 });
  }
  return new NextResponse(svg, { headers: { 'content-type': 'image/svg+xml', 'content-disposition': `${sp.get('download') ? 'attachment' : 'inline'}; filename="${file}"` } });
}
