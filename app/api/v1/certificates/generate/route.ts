import { type NextRequest } from 'next/server';
import { handle, body, actorOf } from '@/lib/http';
import { generateMissingCertificates } from '@/lib/certificates';
export const dynamic = 'force-dynamic';

// POST /api/v1/certificates/generate { plan_ids?: [12, 13] }
// Makes every certificate still to do (or just those plans) that has a child's name and a start
// date. Returns what was made and what was skipped, with the reason.
export const POST = handle(async (req: NextRequest) => {
  const b = await body(req);
  const ids = Array.isArray(b.plan_ids) ? b.plan_ids.map(Number).filter(Boolean) : undefined;
  return generateMissingCertificates(actorOf(req), { plan_ids: ids });
});
