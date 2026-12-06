// One-off tidy-ups of records created before a feature existed. Each step is safe to run
// more than once (it only fills empty fields). Runs as migration 4, and on demand from
// POST /api/v1/maintenance/backfill.
import { groupByLine, parseAgeBand, propsFromNote, propsFromRawOrder, propsToDetails, startFromAnswer, type LineProp } from './props';

type Run = (text: string, params?: unknown[]) => Promise<Record<string, any>[]>;

export async function backfill(run: Run) {
  const log: string[] = [];

  // 1. Order properties: from the raw Shopify JSON, else from "Product / Key: value" note lines.
  for (const o of await run(`select id, raw, note, ordered_at from orders where properties = '[]'::jsonb`)) {
    let props: LineProp[] = o.raw ? propsFromRawOrder(typeof o.raw === 'string' ? JSON.parse(o.raw) : o.raw) : [];
    if (!props.length) props = propsFromNote(o.note);
    if (props.length) {
      await run(`update orders set properties = $2 where id = $1`, [o.id, JSON.stringify(props)]);
      log.push(`order ${o.id}: ${props.length} properties`);
    }
  }

  // 2. Fill plans and explorers from those properties where they're still empty.
  const orders = await run(`select id, customer_id, properties, ordered_at from orders where properties <> '[]'::jsonb`);
  for (const o of orders) {
    const props: LineProp[] = typeof o.properties === 'string' ? JSON.parse(o.properties) : o.properties;
    const byLine = groupByLine(props);
    const orderDate = new Date(o.ordered_at).toISOString().slice(0, 10);
    const plans = await run(`select * from plans where order_id = $1 order by id`, [o.id]);
    for (const p of plans) {
      // Match the plan to its line by product words (e.g. "Annual Explorer" line -> annual-explorer plan).
      const words = String(p.product_key).split('-').filter((w) => w.length > 2);
      const entry = [...byLine.entries()].find(([line]) => words.every((w) => line.toLowerCase().includes(w === 'three' ? '3' : w)))
        ?? [...byLine.entries()].find(([line]) => words.some((w) => line.toLowerCase().includes(w === 'three' ? '3' : w)));
      if (!entry) continue;
      const det = propsToDetails(entry[1]);
      if (det.child && !p.explorer_id) {
        let ex = (await run(`select * from explorers where customer_id = $1 and lower(first_name) = lower($2) limit 1`, [o.customer_id, det.child]))[0];
        if (!ex) ex = (await run(`insert into explorers (customer_id, first_name) values ($1,$2) returning *`, [o.customer_id, det.child]))[0];
        await run(`update plans set explorer_id = $2 where id = $1 and explorer_id is null`, [p.id, ex.id]);
        log.push(`plan ${p.id}: child ${det.child}`);
      }
      if (det.start && !p.start_date && p.series_key !== 'digital') {
        const start = startFromAnswer(det.start, orderDate);
        if (start) { await run(`update plans set start_date = $2, start_date_source = 'shopify' where id = $1 and start_date is null`, [p.id, start]); log.push(`plan ${p.id}: start ${start}`); }
      }
      if (det.start && p.start_date && !p.start_date_source) await run(`update plans set start_date_source = 'shopify' where id = $1`, [p.id]);
      if (det.from && !p.gift_from) await run(`update plans set gift_from = $2, is_gift = true where id = $1`, [p.id, det.from]);
      if (det.message && !p.gift_message) await run(`update plans set gift_message = $2 where id = $1`, [p.id, det.message]);
      if (det.ageBandRaw) {
        const { age_band, track } = parseAgeBand(det.ageBandRaw);
        const exId = (await run(`select explorer_id from plans where id = $1`, [p.id]))[0]?.explorer_id;
        if (exId) await run(`update explorers set age_band = coalesce(age_band, $2), track = coalesce(track, $3) where id = $1`, [exId, age_band, track]);
      }
    }
  }

  // 3. Normalise any age band saved as the raw checkout text.
  for (const e of await run(`select id, age_band, track from explorers where age_band is not null and age_band !~ '^[0-9]+-[0-9]+$'`)) {
    const { age_band, track } = parseAgeBand(e.age_band);
    await run(`update explorers set age_band = $2, track = coalesce(track, $3) where id = $1`, [e.id, age_band, track]);
  }

  // 4. Digital to-dos (certificates, voice messages) take the child from the same order when there's only one.
  const unlinked = await run(`select p.id, p.order_id from plans p where p.series_key = 'digital' and p.explorer_id is null and p.order_id is not null`);
  for (const p of unlinked) {
    const kids = await run(`select distinct explorer_id from plans where order_id = $1 and explorer_id is not null`, [p.order_id]);
    if (kids.length === 1) { await run(`update plans set explorer_id = $2 where id = $1`, [p.id, kids[0].explorer_id]); log.push(`digital plan ${p.id}: linked to child`); }
  }

  // 5. Renewal defaults: gifts and one-offs don't renew; Annual and Monthly Explorer are Shopify subscriptions.
  await run(`update plans set auto_renew = 'no', renewal_policy = 'none' where auto_renew = 'unknown' and renewal_policy is null and (is_gift or product_key in ('christmas-package','lantern-point-mini','certificate','voice-message','three-month-gift','annual-gift'))`);
  await run(`update plans set auto_renew = 'yes', renewal_policy = 'shopify_subscription' where auto_renew = 'unknown' and renewal_policy is null and product_key in ('annual-explorer','monthly-explorer')`);

  // 6. Start dates with no source recorded.
  await run(`update plans set start_date_source = 'default' where start_date is not null and start_date_source is null`);

  return log;
}
