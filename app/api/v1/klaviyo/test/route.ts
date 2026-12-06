import { handle, body } from '@/lib/http';
import { sendKlaviyoEvent } from '@/lib/klaviyo';
import { HttpError } from '@/lib/plans';
import { todayAdelaide } from '@/lib/packs';
export const dynamic = 'force-dynamic';

// POST /api/v1/klaviyo/test { "email": "you@example.com" }
// Sends sample "Pack Posted" events (one gift, one parent) and an "Explorer Details Received"
// event to that email, so the Klaviyo metrics exist and the flows can be built and previewed
// before any real envelope is posted. Every sample has is_test: true.
export const POST = handle(async (req) => {
  const b = await body(req);
  const email = String(b.email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpError(400, 'Give an email address to send the test events to');
  const now = new Date();
  const stamp = now.getTime();
  const base = {
    is_test: true, explorer_no: 7, series: 'season-1', series_title: 'Season One · The Lost Explorer Society',
    ship_to_suburb: 'Glenelg', ship_to_state: 'SA', posted_date: todayAdelaide(),
    posted_date_text: now.toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Australia/Adelaide' }),
    arrival_text: 'Australia Post letters usually arrive in 3–6 business days.', tracking_number: null, order_number: '#TEST',
  };
  const results = await Promise.all([
    sendKlaviyoEvent('Pack Posted', email, { first_name: 'Test' }, { ...base, explorer_name: 'Charlie', pack_key: 's1-01', pack_title: 'Chapter 1: The Name in the Ledger', chapter: 1, product: 'annual-gift', product_label: 'Annual Gift (12 months)', is_gift: true, gift_from: 'Nana and Pop', ship_to_name: 'Charlie Sample', packs_posted: 1, packs_total: 12, packs_remaining: 11, is_final_pack: false, next_pack_due: null }, `test-gift-${stamp}`, now),
    sendKlaviyoEvent('Pack Posted', email, { first_name: 'Test' }, { ...base, explorer_name: 'Ava', pack_key: 's1-01', pack_title: 'Chapter 1: The Name in the Ledger', chapter: 1, product: 'monthly-explorer', product_label: 'Monthly Explorer', is_gift: false, gift_from: null, ship_to_name: 'Ava Sample', packs_posted: 1, packs_total: 1, packs_remaining: 0, is_final_pack: false, next_pack_due: null }, `test-parent-${stamp}`, now),
    sendKlaviyoEvent('Explorer Details Received', email, { first_name: 'Test' }, { is_test: true, explorer_name: 'Charlie', explorer_no: 7, product: 'annual-gift', series: 'season-1', is_gift: true, start_date: '2027-01-01', order_number: '#TEST' }, `test-details-${stamp}`, now),
  ]);
  return { email, results: results.map((r, i) => ({ event: ['Pack Posted (gift)', 'Pack Posted (parent)', 'Explorer Details Received'][i], ...r })) };
});
