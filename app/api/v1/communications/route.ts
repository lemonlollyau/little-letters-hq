import { handle, body, actorOf } from '@/lib/http';
import { listCommunications, upsertCommunication } from '@/lib/comms';
export const dynamic = 'force-dynamic';

// GET /api/v1/communications?customer_id=&email=&thread_id=&status=&direction=&q=
export const GET = handle(async (req) => {
  const sp = req.nextUrl.searchParams;
  return { communications: await listCommunications({
    customer_id: Number(sp.get('customer_id')) || undefined, email: sp.get('email') || undefined, thread_id: sp.get('thread_id') || undefined,
    status: sp.get('status') ? sp.get('status')!.split(',') : undefined, direction: sp.get('direction') || undefined, q: sp.get('q') || undefined,
    limit: Number(sp.get('limit')) || undefined,
  }) };
});

// POST /api/v1/communications — log one purchaser email. Idempotent on (inbox, gmail_message_id):
// a repeat returns the existing row with created: false.
export const POST = handle(async (req) => upsertCommunication(await body(req), actorOf(req)));
