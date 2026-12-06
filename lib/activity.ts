import { q } from './db';

export type ActivityInput = {
  type: string;
  message: string;
  customer_id?: number | null;
  order_id?: number | null;
  plan_id?: number | null;
  shipment_id?: number | null;
  data?: unknown;
  actor?: string;
};

// The CRM timeline. Every meaningful change writes one line here.
export async function logActivity(a: ActivityInput) {
  await q(
    `insert into activity (type, message, customer_id, order_id, plan_id, shipment_id, data, actor)
     values ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [a.type, a.message, a.customer_id ?? null, a.order_id ?? null, a.plan_id ?? null, a.shipment_id ?? null, a.data == null ? null : JSON.stringify(a.data), a.actor ?? 'system'],
  );
}
