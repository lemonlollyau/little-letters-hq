import { handle } from '@/lib/http';
import { listCustomers } from '@/lib/crm';
export const dynamic = 'force-dynamic';
// GET /api/v1/customers?q=<name, email, child or contact>  |  ?email=<exact purchaser or contact email>
export const GET = handle(async (req) => {
  const sp = req.nextUrl.searchParams;
  return { customers: await listCustomers(sp.get('q') || undefined, sp.get('email') || undefined) };
});
