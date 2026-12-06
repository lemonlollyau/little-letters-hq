import { handle } from '@/lib/http';
import { listExplorers } from '@/lib/crm';
export const dynamic = 'force-dynamic';
// GET /api/v1/explorers?q=henley
export const GET = handle(async (req) => ({ explorers: await listExplorers(req.nextUrl.searchParams.get('q') || undefined) }));
