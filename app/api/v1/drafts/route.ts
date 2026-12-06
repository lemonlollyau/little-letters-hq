import { handle, body, actorOf } from '@/lib/http';
import { listCommunications, upsertDraft } from '@/lib/comms';
export const dynamic = 'force-dynamic';

// GET /api/v1/drafts?status=pending_approval   (default: drafted,pending_approval,approved)
export const GET = handle(async (req) => {
  const st = req.nextUrl.searchParams.get('status');
  return { drafts: await listCommunications({ drafts: true, direction: 'out', status: st ? st.split(',') : ['drafted', 'pending_approval', 'approved'] }) };
});

// POST /api/v1/drafts — create or update by (inbox, gmail_draft_id). Default status pending_approval.
export const POST = handle(async (req) => upsertDraft(await body(req), actorOf(req)));
