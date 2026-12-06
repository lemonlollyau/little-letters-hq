import { handle, body, actorOf } from '@/lib/http';
import { createQuestion, listQuestions } from '@/lib/questions';
export const dynamic = 'force-dynamic';

// GET /api/v1/questions?status=open | ?open=1 (anything not resolved) &customer_id=&plan_id=
export const GET = handle(async (req) => {
  const sp = req.nextUrl.searchParams;
  return { questions: await listQuestions({ status: sp.get('status') || undefined, open: sp.get('open') === '1', customer_id: Number(sp.get('customer_id')) || undefined, plan_id: Number(sp.get('plan_id')) || undefined }) };
});

// POST /api/v1/questions { "customer_id": 6, "plan_id": 12, "type": "missing_age", "question": "Henley's exact age?", "status": "waiting_on_purchaser" }
export const POST = handle(async (req) => createQuestion(await body(req), actorOf(req)));
