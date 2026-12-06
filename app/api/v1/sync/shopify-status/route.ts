import { handle } from '@/lib/http';
import { syncStatus } from '@/lib/crm';
export const dynamic = 'force-dynamic';
export const GET = handle(async () => syncStatus());
