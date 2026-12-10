// End-to-end check against a running HQ (local or a Vercel preview).
//   BASE=http://localhost:3000 AGENT_API_KEY=... SHOPIFY_WEBHOOK_SECRET=... node scripts/smoke-test.mjs
// Sends signed Shopify "Order payment" webhooks for sample orders, personalises them the way
// the Grok bot would, creates a print run, renders every print item and marks envelopes posted.
// Only run it against a database you're happy to fill with sample data.
import { createHmac } from 'node:crypto';

const BASE = process.env.BASE || 'http://localhost:3000';
const KEY = process.env.AGENT_API_KEY;
const SECRET = process.env.SHOPIFY_WEBHOOK_SECRET;
if (!KEY || !SECRET) { console.error('Set AGENT_API_KEY and SHOPIFY_WEBHOOK_SECRET'); process.exit(1); }
const stamp = Date.now().toString().slice(-6);
let fails = 0;
const check = (ok, msg) => { console.log(`${ok ? '✓' : '✗'} ${msg}`); if (!ok) fails++; };

async function api(path, opts = {}) {
  const res = await fetch(BASE + path, { ...opts, headers: { authorization: `Bearer ${KEY}`, 'x-actor': 'smoke-test', 'content-type': 'application/json', ...(opts.headers || {}) } });
  const ct = res.headers.get('content-type') || '';
  return { status: res.status, body: ct.includes('json') ? await res.json() : await res.text(), headers: res.headers };
}

async function webhook(order, topic = 'orders/paid') {
  const raw = JSON.stringify(order);
  const sig = createHmac('sha256', SECRET).update(raw).digest('base64');
  const res = await fetch(`${BASE}/api/webhooks/shopify`, { method: 'POST', body: raw, headers: { 'content-type': 'application/json', 'x-shopify-topic': topic, 'x-shopify-hmac-sha256': sig } });
  return { status: res.status, body: await res.json() };
}

const addr = (name, a1, city, st, zip) => ({ name, first_name: name.split(' ')[0], last_name: name.split(' ').slice(1).join(' '), address1: a1, address2: '', city, province_code: st, zip, country_code: 'AU' });
const order = (n, email, cust, lines, ship, extra = {}) => ({
  id: Number(`9${stamp}${n}`), name: `#T${stamp}${n}`, order_number: Number(`${stamp}${n}`), email, created_at: new Date().toISOString(), processed_at: new Date().toISOString(),
  financial_status: 'paid', total_price: '0.00', currency: 'AUD',
  customer: { id: Number(`7${stamp}${n}`), email, first_name: cust[0], last_name: cust[1] },
  shipping_address: ship, billing_address: ship,
  line_items: lines.map((l, i) => ({ id: Number(`5${stamp}${n}${i}`), title: l.title, variant_title: null, quantity: l.qty || 1, sku: '', properties: l.props || [] })),
  ...extra,
});

console.log(`Smoke test against ${BASE}`);

// 1. Bad signature is rejected
{
  const res = await fetch(`${BASE}/api/webhooks/shopify`, { method: 'POST', body: '{}', headers: { 'x-shopify-topic': 'orders/paid', 'x-shopify-hmac-sha256': 'nope' } });
  check(res.status === 401, 'webhook with a bad signature is rejected');
}
// 2. API needs the key
{
  const res = await fetch(`${BASE}/api/v1/summary`);
  check(res.status === 401, 'API without a key is rejected');
}

// 3. Orders
const grandma = order(1, `nana${stamp}@example.com`, ['Margaret', 'Hughes'], [{ title: 'Annual Gift' }, { title: 'Under-the-Tree Christmas Package' }, { title: 'Personalised Voice Message from Pip' }], addr('Margaret Hughes', '4 Jetty Road', 'Brighton', 'SA', '5048'));
const parent = order(2, `parent${stamp}@example.com`, ['Sam', 'Nguyen'], [{ title: 'Monthly Explorer', props: [{ name: "Child's name", value: 'Ava' }] }], addr('Sam Nguyen', '18 Banksia Street', 'Fitzroy', 'VIC', '3065'));
const xmasOnly = order(3, `aunt${stamp}@example.com`, ['Priya', 'Shah'], [{ title: 'Under-the-Tree Christmas Package', qty: 2 }], addr('Priya Shah', '7 Harbour View Rd', 'Mosman', 'NSW', '2088'));
const annual = order(4, `dad${stamp}@example.com`, ['Tom', 'Walker'], [{ title: 'Annual Explorer' }, { title: 'Mystery Sticker Pack' }], addr('Tom Walker', '22 Wattle Ave', 'Toowong', 'QLD', '4066'));

for (const o of [grandma, parent, xmasOnly, annual]) {
  const r = await webhook(o);
  check(r.status === 200 && r.body.order_id, `webhook ${o.name}: ${r.body.plans?.length ?? 0} plan(s)${r.body.unmapped?.length ? `, unrecognised: ${r.body.unmapped}` : ''}`);
}
{
  const r = await webhook(grandma);
  check(r.body.duplicate === true, 'same webhook twice is ignored (duplicate: true)');
}
{
  const renew = order(5, parent.email, ['Sam', 'Nguyen'], [{ title: 'Monthly Explorer' }], parent.shipping_address);
  const r = await webhook(renew);
  check(r.body.renewals?.length === 1, 'second Monthly Explorer order extends the existing plan');
}

// 3b. Import from Shopify orders.json with the live site's line item properties
{
  const sa = addr('Kim Lee', '5 Coral St', 'Cottesloe', 'WA', '6011');
  const props = (pairs) => Object.entries(pairs).map(([name, value]) => ({ name, value }));
  const j1 = order(6, `kim${stamp}@example.com`, ['Kim', 'Lee'], [
    { title: 'Christmas Gift Certificate', props: props({ "Child's first name": 'Lily ' }) },
    { title: 'Annual Explorer', props: props({ "Child's first name": 'Lily ', 'Age band': 'Ages 8–10 · Solo Adventurer', 'When should the first letter arrive?': 'Postmarked 1 January (perfect for Christmas)' }) },
  ], sa, { created_at: '2026-12-03T00:27:00+10:30', processed_at: '2026-12-03T00:27:00+10:30' });
  const j2 = order(7, `henley${stamp}@example.com`, ['Nic', 'Sedge'], [
    { title: 'Annual Explorer', props: props({ "Child's first name": 'Henley', 'Age band': 'Ages 8–10 · Solo Adventurer', 'When should the first letter arrive?': 'As soon as possible' }) },
  ], addr('Nic Sedge', '9 Palm Ave', 'Noosa', 'QLD', '4567'), { created_at: '2026-11-24T08:22:00+10:30', processed_at: '2026-11-24T08:22:00+10:30' });
  const j3 = order(8, `ryker${stamp}@example.com`, ['Car', 'Schulz'], [
    { title: 'Under-the-Tree Christmas Package', props: props({ "Child's first name": 'Ryker' }) },
    { title: 'Annual Gift', props: props({ "Child's first name": 'Ryker', 'Age band': 'Ages 6–7 · Parent Partnered', 'Adventure start date': '2027-01-01', 'Gift from': 'Mama and Dada' }) },
  ], addr('Car Schulz', '3 Gum Rd', 'Toowoomba', 'QLD', '4350'), { created_at: '2026-11-23T10:55:00+10:30', processed_at: '2026-11-23T10:55:00+10:30' });
  const unpaid = order(9, `x${stamp}@example.com`, ['X', 'Y'], [{ title: 'Annual Gift' }], sa, { financial_status: 'pending' });
  const r = await api('/api/v1/import/shopify-json', { method: 'POST', body: JSON.stringify({ orders: [j1, j2, j3, unpaid] }) });
  check(r.status === 200 && r.body.imported === 3, `orders.json import: ${r.body.imported} imported, unpaid skipped`);
  const p1 = (await api(`/api/v1/orders/${encodeURIComponent(j1.name)}`)).body.plans;
  const ae = p1.find((p) => p.product_key === 'annual-explorer');
  check(ae?.child === 'Lily' && ae?.start_date === '2027-01-01' && ae?.status === 'active' && ae?.age_band === '8-10' && ae?.track === 'solo-adventurer', `"Postmarked 1 January" -> start ${ae?.start_date}, child ${ae?.child}, ${ae?.status}`);
  check(p1.some((p) => p.product_key === 'certificate' && p.child === 'Lily' && p.status === 'file_ready'), 'certificate with the child and start date known is made straight away (file_ready)');
  const p2 = (await api(`/api/v1/orders/${encodeURIComponent(j2.name)}`)).body.plans[0];
  check(p2.start_date === '2026-11-24' && p2.status === 'active', `"As soon as possible" -> start ${p2.start_date} (order date)`);
  const p3 = (await api(`/api/v1/orders/${encodeURIComponent(j3.name)}`)).body.plans;
  const gift = p3.find((p) => p.product_key === 'annual-gift');
  check(gift?.start_date === '2027-01-01' && gift?.gift_from === 'Mama and Dada' && gift?.is_gift && gift?.status === 'active', `gift: start ${gift?.start_date}, from ${gift?.gift_from}`);
  check(p3.find((p) => p.product_key === 'christmas-package')?.status === 'active', 'Christmas Pack with a gift membership is active straight away');
}

// 4. Grok bot personalises
const g = await api(`/api/v1/orders/${encodeURIComponent(grandma.name)}`);
check(g.status === 200 && g.body.plans.filter((p) => p.series_key !== 'digital').length === 2 && g.body.plans.some((p) => p.product_key === 'christmas-package' && p.voice_message), `order ${grandma.name}: Annual Gift + Christmas Pack, voice add-on attached to the Christmas Pack`);
check(g.body.plans.some((p) => p.product_key === 'certificate' && p.status === 'to_do'), 'a gift without the certificate line still gets a certificate to-do');
{
  const r = await api(`/api/v1/orders/${encodeURIComponent(grandma.name)}/explorer`, { method: 'POST', body: JSON.stringify({ explorer: { first_name: 'Charlie', age: 7 }, start_date: '2026-12-07', is_gift: true, gift_from: 'Nana and Pop', voice_url: 'https://littlelettersclub.com.au/pip/charlie', ship_to: { name: 'Charlie Hughes', address1: '12 Shell Street', suburb: 'Glenelg', state: 'SA', postcode: '5045' } }) });
  check(r.status === 200 && r.body.plans.every((p) => p.status === 'active'), `Grok bot personalised ${grandma.name}: ${JSON.stringify(r.body.plans?.map((p) => p.status))}`);
}
{
  const o = await api(`/api/v1/orders/${encodeURIComponent(xmasOnly.name)}`);
  const [a, b] = o.body.plans;
  const r1 = await api(`/api/v1/orders/${encodeURIComponent(xmasOnly.name)}/explorer`, { method: 'POST', body: JSON.stringify({ plan_id: a.id, explorer: { first_name: 'Wilhelmina-Rose' } }) });
  const r2 = await api(`/api/v1/orders/${encodeURIComponent(xmasOnly.name)}/explorer`, { method: 'POST', body: JSON.stringify({ plan_id: b.id, explorer: { first_name: 'Bo' }, ship_to: { name: 'Bo Shah', address1: 'Unit 3, 41 Military Road', suburb: 'Neutral Bay', state: 'NSW', postcode: '2089' } }) });
  check(r1.body.plans?.[0]?.status === 'active' && r2.body.plans?.[0]?.status === 'active', 'two children on one order personalised separately with plan_id');
}
{
  const r = await api(`/api/v1/orders/${encodeURIComponent(annual.name)}/explorer`, { method: 'POST', body: JSON.stringify({ explorer: { first_name: 'Zoë' } }) });
  check(r.body.plans?.[0]?.status === 'active', 'annual explorer personalised (start date defaulted to order date, Shopify address used)');
}
{
  const r = await api(`/api/v1/orders/T000000/explorer`, { method: 'POST', body: JSON.stringify({ explorer: { first_name: 'X' } }) });
  check(r.status === 404, 'unknown order gives 404 with a clear message');
}

// 4b. Certificates made in HQ, and Pip's voice message
{
  const o = (await api(`/api/v1/orders/${encodeURIComponent(grandma.name)}`)).body;
  const cert = o.plans.find((p) => p.product_key === 'certificate');
  const info = (await api(`/api/v1/plans/${cert.id}/certificate?info=1`)).body;
  check(info.name === 'Charlie' && info.story === 'season-1' && info.start_date === '2026-12-07' && info.gift_from === 'Nana and Pop' && info.missing.length === 0, `certificate details: ${info.name}, ${info.story}, ${info.start_date}, from ${info.gift_from}`);
  const plan = (await api(`/api/v1/plans/${cert.id}`)).body;
  check(plan.status === 'file_ready' && plan.files.filter((f) => f.generated).length === 1, `gift certificate made automatically after personalising (${plan.status}, ${plan.files.length} file)`);
  const pdf = await fetch(`${BASE}/api/v1/plans/${cert.id}/certificate`, { headers: { authorization: `Bearer ${KEY}` } });
  const bytes = new Uint8Array(await pdf.arrayBuffer());
  check(pdf.status === 200 && pdf.headers.get('content-type') === 'application/pdf' && new TextDecoder().decode(bytes.slice(0, 5)) === '%PDF-' && bytes.length < 4 * 1024 * 1024, `certificate preview is a PDF (${Math.round(bytes.length / 1024)} KB)`);
  const lp = await api(`/api/v1/plans/${cert.id}/certificate`, { method: 'POST', body: JSON.stringify({ story: 'lantern-point' }) });
  const after = (await api(`/api/v1/plans/${cert.id}`)).body;
  check(lp.status === 200 && lp.body.file_name.includes('Lantern-Point') && after.certificate_story === 'lantern-point' && after.files.filter((f) => f.generated).length === 1, 'remade as Lantern Point: story saved, old HQ file replaced');
  const xmas = o.plans.find((p) => p.product_key === 'christmas-package');
  const v = (await api(`/api/v1/plans/${xmas.id}/voice`)).body;
  check(v.script?.includes('Charlie') && v.festive && v.words >= 200 && v.words <= 260 && v.voice.voice === 'Curiosity' && v.voice.accent === 'British', `voice script for Charlie: ${v.words} words, about ${v.est_seconds}s`);
  const fd = new FormData();
  fd.append('file', new Blob([new Uint8Array([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, 10, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10])], { type: 'audio/mpeg' }), 'Charlie-Pip.mp3');
  fd.append('kind', 'voice');
  const up = await fetch(`${BASE}/api/v1/plans/${xmas.id}/files`, { method: 'POST', body: fd, headers: { authorization: `Bearer ${KEY}`, 'x-actor': 'smoke-test' } });
  check(up.status === 200, 'voice MP3 uploaded to the Christmas Pack');
  const v2 = (await api(`/api/v1/plans/${xmas.id}/voice`)).body;
  check(!!v2.public_url && v2.voice_url === 'https://littlelettersclub.com.au/pip/charlie', 'voice gets a private link; a link typed in by hand is kept');
  const token = v2.public_url.split('/pip/')[1];
  const page = await fetch(`${BASE}/pip/${token}`);
  const html = await page.text();
  check(page.status === 200 && html.includes('A message from Pip') && html.includes('for Charlie') && !html.includes('Hughes'), 'voice page opens without a login and shows only the first name');
  const part = await fetch(`${BASE}/api/public/voice/${token}`, { headers: { range: 'bytes=0-3' } });
  check(part.status === 206 && part.headers.get('content-range') === 'bytes 0-3/20', 'voice audio supports Range requests (iPhone)');
  const nope = await fetch(`${BASE}/pip/not-a-real-token-123`);
  check(nope.status === 404, 'a wrong voice link is a 404');
  const batch = await api('/api/v1/certificates/generate', { method: 'POST', body: '{}' });
  check(batch.status === 200 && Array.isArray(batch.body.generated) && Array.isArray(batch.body.skipped), `batch: ${batch.body.generated?.length} made, ${batch.body.skipped?.length} skipped`);
}

// 5. Summary + queue
const s = await api('/api/v1/summary');
check(s.status === 200, `summary: due now ${s.body.due_now}, waiting ${s.body.awaiting_details}, to-do ${s.body.digital_to_do}`);
const plus = (d) => { const x = new Date(); x.setUTCDate(x.getUTCDate() + d); return x.toISOString().slice(0, 10); };
const prev = await api(`/api/v1/runs?preview=${plus(3)}`);
check(prev.body.shipments?.length > 0, `queue by ${plus(3)}: ${prev.body.shipments?.length} envelope(s)`);

// 6. Run
const run = await api('/api/v1/runs', { method: 'POST', body: JSON.stringify({ due_by: plus(3), pack_keys: ['christmas-2026', 's1-01'] }) });
check(run.status === 200 && run.body.run?.id, `print run #${run.body.run?.id} created with ${run.body.count} envelope(s)`);
const rd = await api(`/api/v1/runs/${run.body.run.id}`);
for (const p of rd.body.packs) {
  console.log(`  ${p.title}: ${p.envelopes.map((e) => e.child).join(', ')}`);
  for (const w of p.envelopes.flatMap((e) => e.warnings)) console.log(`    ⚠ ${w}`);
  for (const it of p.print_items) {
    const res = await fetch(BASE + it.url, { headers: { authorization: `Bearer ${KEY}` } });
    const html = await res.text();
    check(res.status === 200 && html.includes('<section class="paper'), `  print ${p.pack_key}/${it.key} (${(html.match(/<section class="paper/g) || []).length} pages)`);
  }
}
// Pip's letter for the grown-ups: written for every main pack, personalised, following the child's track
{
  const get = async (path) => { const r = await fetch(BASE + path, { headers: { authorization: `Bearer ${KEY}` } }); return { status: r.status, html: await r.text() }; };
  const keys = ['christmas-2026', ...Array.from({ length: 12 }, (_, i) => `s1-${String(i + 1).padStart(2, '0')}`)];
  let ok = 0;
  for (const k of keys) {
    const r = await get(`/print/preview/${k}/parent-letter?names=Charlie&track=solo-adventurer`);
    if (r.status === 200 && r.html.includes('Charlie’s grown-ups') && r.html.includes('pip@littlelettersclub.com.au') && r.html.includes('Grown-up corner')) ok++;
    else console.log(`    ✗ ${k}: ${r.status}`);
  }
  check(ok === keys.length, `grown-ups letters render for all ${keys.length} main packs`);
  const solo = await get('/print/preview/s1-02/parent-letter?names=Charlie&track=solo-adventurer');
  const pair = await get('/print/preview/s1-02/parent-letter?names=Charlie&track=parent-partnered');
  check(solo.html.includes('read and solve this solo') && pair.html.includes('made for reading together'), 'grown-ups letter follows the age track');
  const g3 = await get('/print/preview/s1-03/parent-letter?names=Charlie&product=three-month-gift');
  const a3 = await get('/print/preview/s1-03/parent-letter?names=Charlie&product=annual-explorer&gift=0');
  check(g3.html.includes('last envelope in Charlie’s 3-Month Gift') && !a3.html.includes('3-Month Gift'), 'month 3 mentions the end of a 3-month gift only for that plan');
  const gift = await get('/print/preview/s1-01/parent-letter?names=Charlie');
  const own = await get('/print/preview/s1-01/parent-letter?names=Charlie&gift=0&product=annual-explorer');
  check(gift.html.includes('a gift from Nana and Pop') && !own.html.includes('a gift from'), 'month 1 names the gift giver only on gift plans');
  const xv = await get('/print/preview/christmas-2026/parent-letter?names=Charlie&voice=1&ending=B');
  check(xv.html.includes('QR code') && xv.html.includes('need it again') && xv.html.includes('Try this together') && xv.html.includes('santa.png') && !xv.html.includes('wooden') && !xv.html.includes('laminated') && xv.html.includes('screen-free'), 'Christmas grown-ups letter: voice line, no-membership wording, decoder activity, screen-free note, Pip');
  const st = await get('/print/preview/s1-02/envelope-stickers?names=Charlie,Bo,Ava,Zoe');
  check(st.status === 200 && st.html.includes('FROM COOBER PEDY') && st.html.includes('>Charlie<') && (st.html.match(/class="kit"/g) || []).length === 4 && (st.html.match(/<section class="paper/g) || []).length === 2,
    'envelope stickers: month place, child names, 3 sets per sheet');
}
{
  const res = await fetch(`${BASE}/laser/run/${run.body.run.id}?zip=1`, { headers: { authorization: `Bearer ${KEY}` } });
  check(res.status === 200 && res.headers.get('content-type') === 'application/zip', 'ornament laser zip downloads');
}
// Month 1: wooden card and bookmark (laser), Great Map chart, map pieces, stamp stickers, founding badge
{
  const auth = { headers: { authorization: `Bearer ${KEY}` } };
  const card = await fetch(`${BASE}/laser/run/${run.body.run.id}?item=membership-card&pack=s1-01&sheet=1`, auth);
  const cardSvg = await card.text();
  const engraveOf = (svg) => svg.split('<g id="CUT-RED">')[0];
  check(card.status === 200 && cardSvg.includes('ENGRAVE-BLACK') && cardSvg.includes('CUT-RED') && !cardSvg.includes('<text') && !/stroke=/.test(engraveOf(cardSvg)), 'membership card laser sheet: engrave layer is filled shapes only (xTool cuts outlines), text as outlines');
  const bmSheet = await (await fetch(`${BASE}/laser/run/${run.body.run.id}?item=codebreaker&pack=s1-01&sheet=1`, auth)).text();
  check(!/stroke=/.test(engraveOf(bmSheet)) && (bmSheet.split('<g id="CUT-RED">')[1].match(/stroke="#FF0000"/g) || []).length >= 2, 'bookmark laser sheet: only the red outline and ribbon hole are cut lines');
  const bm = await fetch(`${BASE}/laser/run/${run.body.run.id}?item=codebreaker&pack=s1-01&zip=1`, auth);
  check(bm.status === 200 && bm.headers.get('content-type') === 'application/zip', 'codebreaker bookmark laser zip downloads');
  const sample = await fetch(`${BASE}/laser/sample?item=membership-card&name=Zoë&no=012`, auth);
  check(sample.status === 200 && (await sample.text()).includes('<path'), 'membership card sample with an accented name');
  const get = async (path) => { const r = await fetch(BASE + path, auth); return { status: r.status, html: await r.text() }; };
  const chart = await get('/print/preview/s1-01/great-map-chart?names=Charlie,Bo');
  check(chart.status === 200 && (chart.html.match(/class="paper chartpage"/g) || []).length === 2 && chart.html.includes('Explorer Charlie') && chart.html.includes('size:A3 landscape'), 'Great Map chart: A3, one per child');
  const p10 = await get('/print/preview/s1-10/map-pieces?names=A,B,C');
  check(p10.status === 200 && (p10.html.match(/class="piece"/g) || []).length === 6, 'map pieces: month 10 prints pieces 6 and 10 for each child');
  const ms = await get('/print/preview/s1-01/month-stickers?names=A,B,C,D,E,F,G');
  check(ms.status === 200 && ms.html.includes('LANTERN POINT') && ms.html.includes('CODEBREAKER') && (ms.html.match(/<section class="paper/g) || []).length === 2, 'passport stamp + Society stickers: 6 children per sheet');
  const fb = await get('/print/preview/s1-01/founding-badge?names=Charlie');
  const fbGift = await get('/print/preview/s1-01/founding-badge?names=Charlie&product=annual-gift');
  const fb3 = await get('/print/preview/s1-01/founding-badge?names=Charlie&product=three-month-gift');
  check(fb.html.includes('FOUNDING EXPLORER') && fbGift.html.includes('FOUNDING EXPLORER') && fb3.html.includes('Nobody in this run needs this'), 'founding badge for Annual Explorer and Annual Gift only');
  // Explorer Passport: 24 individual 3.5 × 4.5 in pages per child, in reading order
  const sides = (h) => (h.match(/<section class="paper/g) || []).length;
  const pp1 = await get('/print/preview/s1-01/passport-pages?names=Charlie');
  const pp2 = await get('/print/preview/s1-01/passport-pages?names=Charlie,Bo');
  const order = [...pp1.html.matchAll(/data-page="(\d+)"/g)].map((m) => Number(m[1]));
  check(sides(pp1.html) === 24 && sides(pp2.html) === 48 && order.join(',') === Array.from({ length: 24 }, (_, i) => i + 1).join(',') && pp1.html.includes('size:88.9mm 114.3mm'),
    'passport: 24 individual 3.5 × 4.5 in pages per child, in reading order');
  check(pp1.html.includes('PASSPORT') && pp1.html.includes('Explorer Charlie') && pp1.html.includes('Explorer Information') && pp1.html.includes('Mission Log') && pp1.html.includes('Stop 12') && pp1.html.includes('Explorer’s Oath') && !/Coober|Antarctica/.test(pp1.html),
    'passport pages: cover, information, stops, Mission Log, oath; no place names (no spoilers)');
  const hs = await fetch(`${BASE}/print/run/${run.body.run.id}/s1-01/home-stickers`, auth).then((r) => r.text());
  check(hs.includes('Banksia Street') && !hs.includes('18 Banksia') && hs.includes('WHERE THE ADVENTURE STARTS'), 'home sticker: street and suburb without the house number');
}
{
  const res = await fetch(`${BASE}/api/v1/runs/${run.body.run.id}/addresses`, { headers: { authorization: `Bearer ${KEY}` } });
  check(res.status === 200 && (await res.text()).split('\n').length > 1, 'address CSV downloads');
}

// 7. Post
const ids = rd.body.packs.flatMap((p) => p.envelopes.map((e) => e.shipment_id));
const posted = await api('/api/v1/shipments/posted', { method: 'POST', body: JSON.stringify({ shipment_ids: ids }) });
check(posted.status === 200 && posted.body.results.every((r) => r.status === 'posted'), `marked ${ids.length} posted; email: ${posted.body.results?.[0]?.email}`);
const again = await api('/api/v1/shipments/posted', { method: 'POST', body: JSON.stringify({ shipment_ids: ids.slice(0, 1) }) });
check(again.body.results?.[0]?.status === 'already posted', 'posting twice does not send a second email');

const cust = await api(`/api/v1/customers?q=${encodeURIComponent(grandma.email)}`);
const c = await api(`/api/v1/customers/${cust.body.customers[0].id}`);
check(c.body.shipments.some((x) => x.status === 'posted') && c.body.activity.length > 3, `CRM: ${c.body.first_name} has ${c.body.shipments.length} envelopes and ${c.body.activity.length} timeline entries`);


// 8. CRM features (communications, drafts, questions, files, history, contacts, webhooks)
console.log('\nCRM features');
{
  const grandmaCust = (await api(`/api/v1/customers?email=${encodeURIComponent(grandma.email)}`)).body.customers;
  check(grandmaCust.length === 1, 'exact email lookup finds one customer');
  check((await api('/api/v1/customers?email=nobody@example.com')).body.customers.length === 0, 'exact email lookup with an unknown email returns none (not everyone)');
  const cid = grandmaCust[0].id;
  const gOrder = (await api(`/api/v1/orders/${encodeURIComponent(grandma.name)}`)).body;
  const giftPlan = gOrder.plans.find((p) => p.product_key === 'annual-gift');

  // communications
  const msg = { customer_email: grandma.email, direction: 'in', inbox: 'pip@littlelettersclub.com.au', gmail_message_id: `m-${stamp}`, gmail_thread_id: `t-${stamp}`,
    occurred_at: '2026-12-05T00:03:00+10:30', subject: 'Does the gift renew?', from_email: grandma.email, to_email: 'pip@littlelettersclub.com.au', summary: 'Asked whether the gift auto-renews.', status: 'awaiting_reply', plan_id: giftPlan.id };
  const c1 = await api('/api/v1/communications', { method: 'POST', body: JSON.stringify(msg) });
  check(c1.status === 200 && c1.body.created === true && c1.body.communication.customer_id === cid, 'log inbound email (customer found by email)');
  const c2 = await api('/api/v1/communications', { method: 'POST', body: JSON.stringify(msg) });
  check(c2.body.created === false && c2.body.communication.id === c1.body.communication.id, 'logging the same Gmail message again does not duplicate');
  const bad = await api('/api/v1/communications', { method: 'POST', body: JSON.stringify({ direction: 'sideways', customer_id: cid }) });
  check(bad.status === 400, 'bad direction rejected');

  // drafts
  const d = await api('/api/v1/drafts', { method: 'POST', body: JSON.stringify({ customer_id: cid, plan_id: giftPlan.id, inbox: 'pip@littlelettersclub.com.au', gmail_draft_id: `r-${stamp}`, gmail_thread_id: `t-${stamp}`, to_email: grandma.email, subject: 'Re: Does the gift renew?', summary: 'No, gifts are one year only.' }) });
  check(d.body.created && d.body.communication.status === 'pending_approval', 'draft queued as pending_approval');
  const d2 = await api('/api/v1/drafts', { method: 'POST', body: JSON.stringify({ customer_id: cid, inbox: 'pip@littlelettersclub.com.au', gmail_draft_id: `r-${stamp}`, summary: 'No, gifts are one year only. Edited.' }) });
  check(d2.body.created === false && d2.body.communication.summary.endsWith('Edited.'), 'draft upsert by gmail_draft_id updates the same row');
  const pend = await api('/api/v1/drafts?status=pending_approval');
  check(pend.body.drafts.some((x) => x.id === d.body.communication.id), 'draft listed as waiting for Indy');
  const appr = await api(`/api/v1/drafts/${d.body.communication.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'approved' }) });
  check(appr.body.draft.status === 'approved' && appr.body.draft.approved_at, 'approve records the decision (no send)');
  const sent = await api(`/api/v1/communications/${d.body.communication.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'sent', gmail_message_id: `s-${stamp}` }) });
  check(sent.body.communication.status === 'sent' && sent.body.communication.gmail_message_id === `s-${stamp}`, 'Pip marks the draft sent with the sent message id');

  // questions
  const qn = { customer_id: cid, plan_id: giftPlan.id, type: 'auto_renew_question', question: 'Does the gift auto-renew?', status: 'waiting_on_indy', source_communication_id: c1.body.communication.id };
  const q1 = await api('/api/v1/questions', { method: 'POST', body: JSON.stringify(qn) });
  const q2 = await api('/api/v1/questions', { method: 'POST', body: JSON.stringify(qn) });
  check(q1.body.created && q2.body.created === false, 'question opened once (no duplicate)');
  const sum1 = (await api('/api/v1/summary')).body;
  check(sum1.needs_indy >= 1, `summary needs_indy = ${sum1.needs_indy}`);
  const q3 = await api(`/api/v1/questions/${q1.body.question.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'resolved', resolution: 'Gifts are one year only' }) });
  check(q3.body.question.status === 'resolved' && q3.body.question.resolved_at, 'question resolved');

  // files and digital sent state
  const lilyOrder = (await api(`/api/v1/orders/${encodeURIComponent('#T' + stamp + '6')}`)).body;
  const cert = lilyOrder.plans.find((p) => p.product_key === 'certificate');
  // HQ made this certificate at import; take its file off to test the upload path by hand.
  for (const f of (await api(`/api/v1/plans/${cert.id}`)).body.files) await api(`/api/v1/plans/${cert.id}/files/${f.id}`, { method: 'DELETE' });
  check((await api(`/api/v1/plans/${cert.id}`)).body.status === 'to_do', 'removing the only file puts the certificate back to to-do');
  const noFile = await api(`/api/v1/plans/${cert.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'sent' }) });
  check(noFile.status === 409, 'certificate cannot be marked sent without a file');
  const fd = new FormData();
  fd.append('file', new Blob(['%PDF-1.4\n% test certificate\n'], { type: 'application/pdf' }), 'Lily-Certificate.pdf');
  fd.append('kind', 'certificate');
  const up = await fetch(`${BASE}/api/v1/plans/${cert.id}/files`, { method: 'POST', body: fd, headers: { authorization: `Bearer ${KEY}`, 'x-actor': 'smoke-test' } });
  const upj = await up.json();
  check(up.status === 200 && upj.status === 'file_ready', `certificate uploaded -> ${upj.status}`);
  const dl = await fetch(BASE + upj.url, { headers: { authorization: `Bearer ${KEY}` } });
  check(dl.status === 200 && (await dl.text()).startsWith('%PDF'), 'certificate downloads');
  const before = (await api('/api/v1/summary')).body.digital_to_do;
  const markSent = await api(`/api/v1/plans/${cert.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'sent' }) });
  const after = (await api('/api/v1/summary')).body.digital_to_do;
  check(markSent.body.status === 'sent' && markSent.body.sent_at && after === before - 1, `marked sent; digital to-do ${before} -> ${after}`);

  // explorer fields
  const ex = (await api('/api/v1/explorers?q=lily')).body.explorers[0];
  const exu = await api(`/api/v1/explorers/${ex.id}`, { method: 'PATCH', body: JSON.stringify({ age: 9, birthday: '2017-03-02' }) });
  check(exu.body.explorer.age === 9 && exu.body.explorer.age_band === '8-10' && exu.body.explorer.track === 'solo-adventurer', 'explorer age saved; band/track from checkout kept');

  // address history
  const addrPatch = await api(`/api/v1/plans/${giftPlan.id}`, { method: 'PATCH', body: JSON.stringify({ ship_to: { name: 'Charlie Hughes', address1: '1 New Street', suburb: 'Glenelg', state: 'SA', postcode: '5045' }, communication_id: c1.body.communication.id }) });
  check(addrPatch.body.address_history.some((h) => h.old_value.address1 === '12 Shell Street' && h.new_value.address1 === '1 New Street'), 'address change keeps the old address');

  // start date confirmation guard
  await api(`/api/v1/plans/${giftPlan.id}`, { method: 'PATCH', body: JSON.stringify({ start_date_confirmed: true }) });
  const blocked = await api(`/api/v1/plans/${giftPlan.id}`, { method: 'PATCH', body: JSON.stringify({ start_date: '2027-02-01' }) });
  check(blocked.status === 409, 'confirmed start date is protected');
  const allowed = await api(`/api/v1/plans/${giftPlan.id}`, { method: 'PATCH', body: JSON.stringify({ start_date: '2027-02-01', confirm_change: true }) });
  check(allowed.status === 200 && allowed.body.start_date === '2027-02-01' && allowed.body.start_date_history.length === 1 && allowed.body.start_date_source === 'purchaser_email', 'start date changed with confirm_change; history and source recorded');
  check(allowed.body.auto_renew === 'no' && allowed.body.renewal_policy === 'none', 'gift defaults to no auto-renew');

  // contacts
  const con = await api(`/api/v1/customers/${cid}`, { method: 'PATCH', body: JSON.stringify({ add_contact: { name: 'Jessie', email: `jessie${stamp}@example.com`, role: 'correspondent', is_primary_email: true } }) });
  check(con.body.contacts.length === 1, 'contact added');
  check((await api(`/api/v1/customers?email=jessie${stamp}@example.com`)).body.customers[0]?.id === cid, 'exact lookup by contact email finds the purchaser');
  const full = await api(`/api/v1/customers/${cid}`);
  check(full.body.communications.length === 2 && Array.isArray(full.body.open_questions) && full.body.plan_changes.length >= 2, `customer record has communications (${full.body.communications.length}), questions, history (${full.body.plan_changes.length})`);
  const act = await api(`/api/v1/activity?customer_id=${cid}&type=email.*`);
  check(act.body.activity.length >= 2 && act.body.activity.every((a) => a.type.startsWith('email.')), 'activity filter by customer and email.* type');

  // queue flags
  const prev2 = await api(`/api/v1/runs?preview=2027-12-31`);
  const anyRow = prev2.body.shipments[0];
  check(anyRow && 'cutoff_flag' in anyRow && 'state' in anyRow && 'suburb' in anyRow, `queue rows carry address + cutoff_flag (first: ${anyRow?.child}, ${anyRow?.state}, ${anyRow?.cutoff_flag})`);

  // settings
  const cal = await api('/api/v1/settings/cutoffs');
  const cal2 = await api('/api/v1/settings/cutoffs', { method: 'PATCH', body: JSON.stringify({ ...cal.body.calendar, christmas_orders_close: '2026-12-11' }) });
  check(cal2.status === 200 && cal2.body.calendar.letter_cutoffs.length >= 1, 'posting calendar read and saved');

  // webhooks: test ping, cancel, refund, duplicate
  const pingRaw = '{"id":820982911946154508,"name":"#9999","email":"jon@example.com","financial_status":"paid","line_items":[]}';
  const pingRes = await fetch(`${BASE}/api/webhooks/shopify`, { method: 'POST', body: pingRaw, headers: { 'content-type': 'application/json', 'x-shopify-topic': 'orders/paid', 'x-shopify-hmac-sha256': createHmac('sha256', SECRET).update(pingRaw).digest('base64') } });
  const ping = { body: await pingRes.json() };
  check(ping.body.test === true, 'Shopify test notification logged and ignored');
  const canc = await webhook({ ...annual, cancelled_at: new Date().toISOString(), cancel_reason: 'customer', financial_status: 'refunded' }, 'orders/cancelled');
  check(canc.body.ok && canc.body.paused_plans >= 1, `cancelled order: ${canc.body.paused_plans} plan(s) paused`);
  const ref = await webhook({ id: Number(`8${stamp}`), order_id: xmasOnly.id, note: 'customer changed mind', transactions: [{ kind: 'refund', status: 'success', amount: '47.90' }] }, 'refunds/create');
  const ref2 = await webhook({ id: Number(`8${stamp}`), order_id: xmasOnly.id, transactions: [{ kind: 'refund', status: 'success', amount: '47.90' }] }, 'refunds/create');
  check(ref.body.ok && ref2.body.duplicate === true, 'refund recorded once');
  const qs = await api('/api/v1/questions?open=1');
  check(qs.body.questions.filter((k) => k.type === 'shopify_change').length >= 2, 'cancel and refund opened Needs Indy questions');
  const dupHook = await webhook(grandma);
  check(dupHook.body.ok === true && dupHook.body.duplicate === true, 'repeat order webhook returns ok + duplicate');
  const sync = await api('/api/v1/sync/shopify-status');
  check(sync.body.recent_webhooks.length >= 3 && sync.body.last_webhook_ok, 'webhook log visible in sync status');

  // reports, exports, backfill
  const rep = await api('/api/v1/reports/summary?from=2026-01-01&to=2027-12-31');
  check(rep.status === 200 && rep.body.orders >= 4, `report: ${rep.body.orders} orders, ${rep.body.envelopes_posted} posted, ${rep.body.emails_in} email(s) in`);
  for (const n of ['customers', 'plans', 'shipments', 'communications', 'questions']) {
    const r = await fetch(`${BASE}/api/v1/exports/${n}.csv`, { headers: { authorization: `Bearer ${KEY}` } });
    check(r.status === 200 && (await r.text()).split('\n').length > 1, `export ${n}.csv`);
  }
  const bf = await api('/api/v1/maintenance/backfill', { method: 'POST' });
  check(bf.status === 200, `backfill ran (${bf.body.changes?.length ?? 0} change(s))`);
}


// ---- Buy first, details after checkout (10 Dec 2026) ----
{
  const pub = async (method, qs = '', data) => {
    const res = await fetch(`${BASE}/api/public/explorer${qs}`, { method, headers: { 'content-type': 'application/json', origin: 'https://littlelettersclub.com.au' }, body: data ? JSON.stringify(data) : undefined });
    return { status: res.status, body: await res.json(), cors: res.headers.get('access-control-allow-origin') };
  };
  const giftNoForm = order(71, `gran${stamp}@example.com`, ['June', 'Park'], [{ title: 'Annual Gift' }, { title: 'Under-the-Tree Christmas Package' }, { title: 'Christmas Gift Certificate' }], addr('June Park', '9 Pier St', 'Glenelg', 'SA', '5045'));
  const hook = await webhook(giftNoForm);
  check(hook.status === 200, 'gift order with no form answers accepted');
  const info = await pub('GET', `?o=${giftNoForm.id}&e=${encodeURIComponent(giftNoForm.email)}`);
  check(info.status === 200 && info.body.items?.length === 2 && info.body.items.every((i) => !i.has_explorer), `public form lists ${info.body.items?.length} items needing an explorer`);
  check(info.cors === 'https://littlelettersclub.com.au', 'public form allows the shop origin');
  check(!JSON.stringify(info.body).includes('Pier St'), 'public form returns no address');
  const wrong = await pub('GET', `?o=${giftNoForm.id}&e=someone-else@example.com`);
  check(wrong.status === 404, 'wrong email is refused');
  const gift = info.body.items.find((i) => i.kind === 'gift');
  const xmas = info.body.items.find((i) => i.kind === 'christmas');
  check(gift?.needs_start === true, 'gift plan asks for a start date');
  const noStart = await pub('POST', '', { o: giftNoForm.id, e: giftNoForm.email, plans: [{ plan_id: gift.plan_id, first_name: 'Rosie' }] });
  check(noStart.status === 400, 'gift without a start date is refused');
  const sent = await pub('POST', '', { o: giftNoForm.id, e: giftNoForm.email, plans: [
    { plan_id: gift.plan_id, first_name: 'Rosie', age_band: '6-7', start: 'jan1', gift_from: 'Grandma June', gift_message: 'Happy adventuring!' },
    { plan_id: xmas.plan_id, first_name: 'Rosie', age_band: '6-7', gift_from: 'Grandma June' },
  ] });
  check(sent.status === 200 && sent.body.plans.every((p) => p.status === 'active'), `form submit activates both plans (${sent.body.plans?.map((p) => p.status).join(', ')})`);
  const o7 = await api(`/api/v1/orders/${encodeURIComponent(giftNoForm.name)}`);
  const giftPlan = o7.body.plans?.find((p) => p.id === gift.plan_id);
  check(giftPlan?.start_date?.slice(5, 10) === '01-01', `gift starts on 1 January (${giftPlan?.start_date})`);
  check(o7.body.plans?.filter((p) => p.series_key === 'digital').every((p) => p.explorer_id), 'certificate linked to the explorer');
  const again = await pub('POST', '', { o: giftNoForm.id, e: giftNoForm.email, plans: [{ plan_id: gift.plan_id, first_name: 'Someone', start: 'asap' }] });
  check(again.status === 200 && again.body.plans[0].skipped === 'already received', 'form never overwrites details already given');

  const monthlyKit = order(81, `mum${stamp}@example.com`, ['Lee', 'Tran'], [{ title: 'Monthly Explorer' }, { title: 'Explorer Starter Kit' }], addr('Lee Tran', '3 Gum Rd', 'Unley', 'SA', '5061'));
  const h8 = await webhook(monthlyKit);
  check(h8.status === 200 && !(h8.body.unmapped || []).length, 'Monthly + Starter Kit: kit recognised, nothing unmapped');
  const reviewer = order(91, `rev${stamp}@example.com`, ['Kim', 'Ross'], [{ title: 'Reviewer Pack: Season One, Month 1', props: [{ name: "Child's first name", value: 'Milo' }] }], addr('Kim Ross', '5 Bay Rd', 'Hove', 'SA', '5048'));
  const h9 = await webhook(reviewer);
  check(h9.status === 200 && !(h9.body.unmapped || []).length, 'Reviewer Pack recognised');
}

// ---- Chat with Pip (public, no login) ----
{
  const chat = async (data, origin = 'https://littlelettersclub.com.au') => {
    const res = await fetch(`${BASE}/api/public/chat`, { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify(data) });
    return { status: res.status, body: await res.json(), headers: res.headers };
  };
  const empty = await chat({ messages: [] });
  check(empty.status === 400, 'chat: an empty conversation is refused');
  const ask = await chat({ messages: [{ role: 'user', content: 'What ages is it for?' }] });
  check(ask.status === 200 && typeof ask.body.reply === 'string' && ask.body.reply.length > 0, `chat: Pip answers${ask.body.offline ? ' (offline reply, no ANTHROPIC_API_KEY)' : ''}`);
  check(ask.headers.get('access-control-allow-origin') === 'https://littlelettersclub.com.au', 'chat: the shop is allowed to call it');
  const other = await chat({ messages: [{ role: 'user', content: 'hi' }] }, 'https://example.com');
  check(!other.headers.get('access-control-allow-origin'), 'chat: other sites are not allowed');
  const lastIsPip = await chat({ messages: [{ role: 'user', content: 'hi' }, { role: 'assistant', content: 'Hello!' }] });
  check(lastIsPip.status === 400, 'chat: a conversation must end with a question');
}

console.log(fails ? `\n${fails} check(s) failed` : '\nAll checks passed');
process.exit(fails ? 1 : 0);
