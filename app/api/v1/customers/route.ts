import { handle } from '@/lib/http';
import { listCustomers } from '@/lib/crm';
export const dynamic = 'force-dynamic';
export const GET = handle(async (req) => ({ customers: await listCustomers(req.nextUrl.searchParams.get('q') || undefined) }));
