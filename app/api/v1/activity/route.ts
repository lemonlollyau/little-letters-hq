import { handle } from '@/lib/http';
import { recentActivity } from '@/lib/crm';
export const dynamic = 'force-dynamic';
export const GET = handle(async (req) => ({ activity: await recentActivity(Math.min(500, Number(req.nextUrl.searchParams.get('limit') || 50))) }));
