import { handle } from '@/lib/http';
import { one } from '@/lib/db';
import { todayAdelaide } from '@/lib/packs';
export const dynamic = 'force-dynamic';

// GET /api/v1/reports/summary?from=2026-12-01&to=2026-12-31  (Adelaide dates, inclusive)
export const GET = handle(async (req) => {
  const sp = req.nextUrl.searchParams;
  const to = sp.get('to') || todayAdelaide();
  const from = sp.get('from') || to.slice(0, 8) + '01';
  const range = [`${from}T00:00:00+10:30`, `${to}T23:59:59+10:30`];
  const r = await one(
    `select
      (select count(*)::int from orders where ordered_at between $1 and $2) as orders,
      (select coalesce(sum(total_cents),0)::int from orders where ordered_at between $1 and $2 and cancelled_at is null) as revenue_cents,
      (select coalesce(sum(amount_cents),0)::int from refunds where refunded_at between $1 and $2) as refunds_cents,
      (select count(*)::int from shipments where posted_at between $1 and $2) as envelopes_posted,
      (select count(*)::int from shipments where status <> 'posted' and status <> 'cancelled' and due_date between $3 and $4) as envelopes_due_not_posted,
      (select count(*)::int from plans where series_key = 'digital' and status in ('to_do','file_ready')) as digital_outstanding,
      (select count(*)::int from plans where series_key = 'digital' and sent_at between $1 and $2) as digital_sent,
      (select count(*)::int from questions where status <> 'resolved') as open_questions,
      (select count(*)::int from communications where coalesce(occurred_at, created_at) between $1 and $2 and direction = 'in') as emails_in,
      (select count(*)::int from communications where coalesce(occurred_at, created_at) between $1 and $2 and direction = 'out' and status = 'sent') as emails_out`,
    [...range, from, to],
  );
  return { from, to, ...r };
});
