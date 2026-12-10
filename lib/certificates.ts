import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PDFDocument, rgb, setCharacterSpacing, pushGraphicsState, popGraphicsState, moveTo, lineTo, closePath, clip, endPath, type PDFFont, type PDFPage } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { one, q } from './db';
import { logActivity } from './activity';
import { HttpError } from './plans';

// Gift certificates (the "Official Explorer Certificate"), made in HQ as a PDF from the order's
// details: the child's name, the story they're getting, the plan and the start date. The layout
// copies the certificate Indy designed (A4, cream page, gold frame, Pip's scene along the bottom).
//
// Which story: a plan's `certificate_story` ('season-1' | 'lantern-point') wins; otherwise it
// follows the membership on the order (The Lost Letter of Lantern Point -> 'lantern-point',
// everything else -> 'season-1').

export type CertStory = 'season-1' | 'lantern-point';
export const CERT_STORIES: CertStory[] = ['season-1', 'lantern-point'];
export const CERT_STORY_LABEL: Record<CertStory, string> = {
  'season-1': 'Season One: The Lost Explorer Society',
  'lantern-point': 'The Lost Letter of Lantern Point',
};

export type CertificateInfo = {
  plan_id: number;
  story: CertStory;
  story_source: 'set' | 'auto';
  name: string;          // as printed (first name, plus last name when HQ has one)
  first_name: string;
  subtitle: string;
  gift_from: string | null;
  start_date: string | null;
  membership_plan_id: number | null;
  missing: string[];
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function longDate(iso: string | null | undefined) {
  const m = String(iso ?? '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : null;
}

function subtitleFor(story: CertStory, productKey: string | null) {
  if (story === 'lantern-point') return productKey === 'three-month-gift' || productKey === 'lantern-point-mini' ? 'A 3-Month Gift: The Lost Letter of Lantern Point' : 'The Lost Letter of Lantern Point';
  switch (productKey) {
    case 'annual-gift': return '12-Month Gift Membership to Little Letters Club';
    case 'three-month-gift': return '3-Month Gift Membership to Little Letters Club';
    case 'annual-explorer': return '12-Month Membership to Little Letters Club';
    case 'monthly-explorer': return 'Monthly Membership to Little Letters Club';
    default: return 'Membership to Little Letters Club';
  }
}

// The words on the certificate. Pip writes; the letters always say "you".
// Season One follows the story bible (Finch is following a trail of clues; he only sails in
// Month 11). Lantern Point never says who the letter is for: that's the Letter 6 surprise.
export function certificateCopy(story: CertStory, firstName: string) {
  if (story === 'lantern-point') {
    return {
      place: 'LANTERN POINT',
      eyebrow: 'OFFICIAL GIFT CERTIFICATE',
      headline: 'Welcome to Lantern Point!',
      paragraphs: [
        'Something strange has turned up at the Lantern Point post office: a letter posted in 1926 that was never delivered! There’s a riddle where the address should be, and a note saying it mustn’t be opened until a trail of clues is followed.',
        `${firstName}, I need your help! Over the next three months I’ll send you six letters full of secret codes and clues. Together, we’ll follow the trail around Lantern Point and find out who wrote the letter, and who it’s for.`,
      ],
    };
  }
  return {
    place: 'WHISPERING WOODS',
    eyebrow: 'OFFICIAL EXPLORER CERTIFICATE',
    headline: 'Welcome to The Lost Explorer Society!',
    paragraphs: [
      'Professor Theodore Finch has vanished! He was following a trail of clues to a hidden island, in search of something the world thought was lost forever. Where did the trail lead? And where is he now?',
      `${firstName}, I need your help! I’ll send you clues from Whispering Woods. Together, we’ll crack secret codes and piece together a map. Can we follow the trail all the way to Professor Finch?`,
    ],
  };
}

const MEMBERSHIP_ORDER = `case p.product_key when 'lantern-point-mini' then 0 when 'annual-gift' then 1 when 'three-month-gift' then 2 when 'annual-explorer' then 3 when 'monthly-explorer' then 4 else 9 end`;

export async function certificateInfo(planId: number, over: { story?: string | null; name?: string | null; start_date?: string | null } = {}): Promise<CertificateInfo> {
  const p = await one(`select p.*, e.first_name as ex_first, e.last_name as ex_last from plans p left join explorers e on e.id = p.explorer_id where p.id = $1`, [planId]);
  if (!p) throw new HttpError(404, `Plan ${planId} not found`);
  // The membership this certificate announces: the plan itself, or a story plan on the same order
  // (same child first), or failing that the child's story plan on another order.
  let m: any = ['season-1', 'lantern-point'].includes(p.series_key) ? p : null;
  if (!m && p.certificate_for_plan_id) m = await one(`select * from plans where id = $1`, [p.certificate_for_plan_id]);
  if (!m && p.order_id) {
    m = await one(
      `select p.* from plans p where p.order_id = $1 and p.series_key in ('season-1','lantern-point') and p.status <> 'cancelled'
       order by (p.explorer_id is not distinct from $2) desc, ${MEMBERSHIP_ORDER}, p.id limit 1`,
      [p.order_id, p.explorer_id],
    );
  }
  if (!m && p.explorer_id) {
    m = await one(`select p.* from plans p where p.explorer_id = $1 and p.series_key in ('season-1','lantern-point') and p.status <> 'cancelled' order by ${MEMBERSHIP_ORDER}, p.id desc limit 1`, [p.explorer_id]);
  }
  const wanted = over.story || p.certificate_story;
  if (wanted && !CERT_STORIES.includes(wanted as CertStory)) throw new HttpError(400, `story must be ${CERT_STORIES.join(' or ')}`);
  const story: CertStory = (wanted as CertStory) || (m?.series_key === 'lantern-point' ? 'lantern-point' : 'season-1');
  // A certificate tied to a gift is for that gift's child.
  let exFirst = p.ex_first, exLast = p.ex_last;
  if (p.certificate_for_plan_id && m?.explorer_id) {
    const ex = await one(`select first_name, last_name from explorers where id = $1`, [m.explorer_id]);
    if (ex) { exFirst = ex.first_name; exLast = ex.last_name; }
  }
  const first = String(exFirst ?? '').trim();
  const name = String(over.name ?? [first, exLast].filter(Boolean).join(' ')).trim();
  const start = over.start_date || m?.start_date || (p.series_key === 'digital' ? null : p.start_date) || null;
  if (start && !/^\d{4}-\d{2}-\d{2}$/.test(start)) throw new HttpError(400, 'start_date must be YYYY-MM-DD');
  const missing: string[] = [];
  if (!name) missing.push("child's name");
  if (!start) missing.push('start date');
  return {
    plan_id: planId,
    story,
    story_source: wanted ? 'set' : 'auto',
    name,
    first_name: (over.name ? over.name.split(/\s+/)[0] : first) || name.split(/\s+/)[0] || '',
    subtitle: subtitleFor(story, m?.product_key ?? null),
    gift_from: (m?.gift_from ?? p.gift_from ?? null) || null,
    start_date: start,
    membership_plan_id: m?.id ?? null,
    missing,
  };
}

// ---------- PDF ----------

const ASSETS: Record<string, Uint8Array> = {};
function asset(rel: string) {
  if (!ASSETS[rel]) ASSETS[rel] = readFileSync(path.join(process.cwd(), 'public', rel));
  return ASSETS[rel];
}

const hex = (h: string) => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
const C = {
  page: hex('#FBF7EF'), ink: hex('#493127'), cocoa: hex('#735944'), gold: hex('#BE9E62'), goldPale: hex('#DACAA6'), goldFrame: hex('#AF945F'), paw: hex('#8B7360'),
};
const W = 595.28, H = 841.89;
const LEFT = 65, COL = 466;             // body text column
const PS_LIMIT = 524;                    // the P.S. baseline must stay above Pip's scene (top at 539)

function wrap(text: string, font: PDFFont, size: number, width: number) {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const tryLine = line ? `${line} ${word}` : word;
    if (line && font.widthOfTextAtSize(tryLine, size) > width) { lines.push(line); line = word; } else line = tryLine;
  }
  if (line) lines.push(line);
  return lines;
}

function tracked(page: PDFPage, text: string, o: { x?: number; right?: number; center?: boolean; y: number; size: number; font: PDFFont; color: any; track: number }) {
  const w = o.font.widthOfTextAtSize(text, o.size) + o.track * (text.length - 1);
  const x = o.center ? (W - w) / 2 : o.right != null ? o.right - w : o.x!;
  page.pushOperators(setCharacterSpacing(o.track));
  page.drawText(text, { x, y: H - o.y, size: o.size, font: o.font, color: o.color });
  page.pushOperators(setCharacterSpacing(0));
}

function centred(page: PDFPage, text: string, y: number, size: number, font: PDFFont, color: any) {
  page.drawText(text, { x: (W - font.widthOfTextAtSize(text, size)) / 2, y: H - y, size, font, color });
}

function star(page: PDFPage, cx: number, cy: number, r: number) {
  const k = r * 0.28;
  page.drawSvgPath(`M 0 ${-r} L ${k} ${-k} L ${r} 0 L ${k} ${k} L 0 ${r} L ${-k} ${k} L ${-r} 0 L ${-k} ${-k} Z`, { x: cx, y: H - cy, color: C.gold });
}

function paw(page: PDFPage, x: number, y: number) {
  // pad + three toes, about 7 × 10 pt, top-left at (x, y) in top-down coordinates
  page.drawEllipse({ x: x + 2.6, y: H - (y + 6.6), xScale: 2.6, yScale: 3, color: C.paw });
  page.drawEllipse({ x: x + 1.1, y: H - (y + 2.0), xScale: 1.05, yScale: 1.65, color: C.paw });
  page.drawEllipse({ x: x + 3.9, y: H - (y + 1.6), xScale: 1.1, yScale: 1.8, color: C.paw });
  page.drawEllipse({ x: x + 6.2, y: H - (y + 3.5), xScale: 1.0, yScale: 1.6, color: C.paw });
}

export async function renderCertificatePdf(info: Pick<CertificateInfo, 'story' | 'name' | 'first_name' | 'subtitle' | 'gift_from' | 'start_date'>): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(`${info.name || 'Explorer'}: ${info.story === 'lantern-point' ? 'Lantern Point gift certificate' : 'Official Explorer Certificate'}`);
  doc.setAuthor('Pip the Postbunny, Little Letters Club');
  doc.setCreator('Little Letters HQ');
  // Cormorant breaks when pdf-lib subsets it (most letters go missing), so it's embedded whole.
  const font = async (f: string) => doc.embedFont(asset(`fonts/${f}`), { subset: !f.startsWith('Cormorant'), features: { liga: false, clig: false, calt: false, dlig: false } });
  const [cBold, cSemi, lora, loraBold, loraItal, script] = await Promise.all([
    font('Cormorant-700.ttf'), font('Cormorant-600.ttf'), font('Lora-400.ttf'), font('Lora-600.ttf'), font('Lora-400-italic.ttf'), font('Parisienne-400.ttf'),
  ]);
  const logo = await doc.embedPng(asset('brand/logo.png'));
  const scene = await doc.embedJpg(asset('brand/certificate-scene.jpg'));
  const copy = certificateCopy(info.story, info.first_name || info.name || 'Explorer');
  const page = doc.addPage([W, H]);

  // Page, double gold frame
  page.drawRectangle({ x: 16, y: H - 825.9, width: 563.3, height: 809.9, color: C.page });
  page.drawRectangle({ x: 19, y: H - 822.9, width: 557.3, height: 803.9, borderColor: C.gold, borderWidth: 0.82 });
  page.drawRectangle({ x: 23.5, y: H - 818.4, width: 548.3, height: 794.9, borderColor: C.goldPale, borderWidth: 0.5 });

  // Header: SPECIAL DELIVERY · logo · place
  tracked(page, 'SPECIAL DELIVERY', { x: 66.8, y: 65, size: 8.7, font: cBold, color: C.cocoa, track: 1.25 });
  tracked(page, copy.place, { right: 532, y: 65, size: 8.7, font: cBold, color: C.cocoa, track: 1.15 });
  const lw = 121, lh = lw * (logo.height / logo.width);
  page.drawImage(logo, { x: (W - lw) / 2, y: H - 39.5 - lh, width: lw, height: lh });
  page.drawLine({ start: { x: 46, y: H - 89 }, end: { x: 549.3, y: H - 89 }, thickness: 0.62, color: C.goldPale });

  // Eyebrow, name with gold flourishes, headline, subtitle
  tracked(page, copy.eyebrow, { center: true, y: 118, size: 12.5, font: cBold, color: C.cocoa, track: 2 });
  let nameSize = 63;
  const name = info.name || 'Explorer';
  while (nameSize > 34 && cSemi.widthOfTextAtSize(name, nameSize) > 377) nameSize -= 1;
  const nameW = cSemi.widthOfTextAtSize(name, nameSize);
  centred(page, name, 180, nameSize, cSemi, C.ink);
  const nl = (W - nameW) / 2, nr = (W + nameW) / 2, ly = 180 - 0.3 * nameSize; // middle of the lowercase letters
  if (nl - 49 >= 44) {
    page.drawLine({ start: { x: nl - 40, y: H - ly }, end: { x: nl - 15, y: H - ly }, thickness: 0.62, color: C.gold });
    page.drawLine({ start: { x: nr + 15, y: H - ly }, end: { x: nr + 40, y: H - ly }, thickness: 0.62, color: C.gold });
    star(page, nl - 46, ly, 3.2);
    star(page, nr + 46, ly, 3.2);
  }
  let headSize = 26.7;
  while (headSize > 18 && cBold.widthOfTextAtSize(copy.headline, headSize) > 470) headSize -= 0.5;
  centred(page, copy.headline, 221, headSize, cBold, C.ink);
  let y = 246;
  centred(page, info.subtitle, y, 13.1, loraItal, C.cocoa);
  if (info.gift_from) { y += 17; centred(page, `With love from ${info.gift_from}`, y, 12, loraItal, C.cocoa); }

  // Body: Pip's note. Shrinks a little if a long name or a gift line pushes it into the picture.
  const date = longDate(info.start_date);
  const bold = date ? `Our adventure begins on ${date}.` : 'Our adventure begins very soon.';
  const tail = date ? ' Your first letter will arrive soon!' : ' Your first letter is on its way!';
  let s = 1;
  let layout: { paras: string[][]; size: number; lead: number; gap: number; start: number; psY: number };
  for (;;) {
    const size = 12.8 * s, lead = 19.5 * s, gap = 7 * s;
    const paras = copy.paragraphs.map((t) => wrap(t, lora, size, COL));
    const start = y + 35 * Math.min(1, s + 0.1);
    let b = start;
    paras.forEach((lines, i) => { b += lines.length * lead + (i < paras.length - 1 ? gap : 0); });
    const startLine = b - lead + 25.5 * s;                    // "Our adventure begins…" baseline
    const psY = startLine + 109 * s;                          // P.S. baseline (sign-off block in between)
    layout = { paras, size, lead, gap, start, psY };
    if (psY <= PS_LIMIT || s <= 0.82) break;
    s -= 0.02;
  }
  let by = layout.start;
  layout.paras.forEach((lines, i) => {
    for (const line of lines) { page.drawText(line, { x: LEFT, y: H - by, size: layout.size, font: lora, color: C.ink }); by += layout.lead; }
    if (i < layout.paras.length - 1) by += layout.gap;
  });
  const sy = by - layout.lead + 25.5 * s;
  const bw = loraBold.widthOfTextAtSize(bold, layout.size);
  page.drawText(bold, { x: LEFT, y: H - sy, size: layout.size, font: loraBold, color: C.ink });
  page.drawText(tail, { x: LEFT + bw, y: H - sy, size: layout.size * 0.985, font: lora, color: C.ink });

  // Sign-off
  const py = sy + 30 * s;
  page.drawText('Your partner in adventure,', { x: LEFT, y: H - py, size: 11.8 * s, font: loraItal, color: C.cocoa });
  page.drawText('Pip', { x: LEFT, y: H - (py + 37 * s), size: 44 * s, font: script, color: C.ink });
  paw(page, LEFT + 76 * s, py + 21.5 * s);
  page.drawText('Official Postbunny', { x: LEFT + 95 * s, y: H - (py + 28 * s), size: 15.1 * s, font: cBold, color: C.ink });
  centred(page, 'P.S. Can you spot the hot-air balloon before it floats away?', py + 79 * s, 11.7 * s, loraItal, C.cocoa);

  // Pip's scene along the bottom, cropped to fill its frame
  const fx = 29, fy = 539, fw = 537.3, fh = 267;
  const scale = Math.max(fw / scene.width, fh / scene.height);
  const iw = scene.width * scale, ih = scene.height * scale;
  page.pushOperators(pushGraphicsState(), moveTo(fx, H - fy), lineTo(fx + fw, H - fy), lineTo(fx + fw, H - fy - fh), lineTo(fx, H - fy - fh), closePath(), clip(), endPath());
  page.drawImage(scene, { x: fx - (iw - fw) / 2, y: H - fy - fh - (ih - fh) / 2, width: iw, height: ih });
  page.pushOperators(popGraphicsState());
  page.drawRectangle({ x: fx, y: H - fy - fh, width: fw, height: fh, borderColor: C.goldFrame, borderWidth: 0.55 });

  return doc.save();
}

export function certificateFileName(info: Pick<CertificateInfo, 'name' | 'story'>) {
  const base = (info.name || 'Explorer').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');
  return `${base}-${info.story === 'lantern-point' ? 'Lantern-Point-Gift' : 'Explorer'}-Certificate.pdf`;
}

// Make the certificate and attach it to the plan. Earlier certificates HQ made for this plan are
// replaced; files Indy uploaded by hand are kept.
export async function generateCertificate(planId: number, actor: string, over: { story?: string | null; name?: string | null; start_date?: string | null } = {}) {
  const plan = await one(`select * from plans where id = $1`, [planId]);
  if (!plan) throw new HttpError(404, `Plan ${planId} not found`);
  if (over.story) {
    if (!CERT_STORIES.includes(over.story as CertStory)) throw new HttpError(400, `story must be ${CERT_STORIES.join(' or ')}`);
    await q(`update plans set certificate_story = $2, updated_at = now() where id = $1`, [planId, over.story]);
  }
  const info = await certificateInfo(planId, { name: over.name, start_date: over.start_date });
  if (info.missing.length) throw new HttpError(409, `Can't make the certificate yet: missing ${info.missing.join(' and ')}. Add it to the plan (or send name / start_date) and try again.`);
  const bytes = await renderCertificatePdf(info);
  const fileName = certificateFileName(info);
  await q(`delete from plan_files where plan_id = $1 and kind = 'certificate' and generated = true`, [planId]);
  const row = (await one(
    `insert into plan_files (plan_id, kind, file_name, content_type, size_bytes, data_b64, actor, generated) values ($1,'certificate',$2,'application/pdf',$3,$4,$5,true)
     returning id, plan_id, kind, file_name, content_type, size_bytes, created_at`,
    [planId, fileName, bytes.length, Buffer.from(bytes).toString('base64'), actor],
  ))!;
  if (plan.series_key === 'digital' && plan.status === 'to_do') await q(`update plans set status = 'file_ready', updated_at = now() where id = $1`, [planId]);
  await logActivity({ type: 'certificate.generated', message: `Certificate made for ${info.name} (${CERT_STORY_LABEL[info.story]}, starts ${longDate(info.start_date)}) on plan #${planId}`, customer_id: plan.customer_id, plan_id: planId, actor });
  return { ...(row as { id: number; plan_id: number; kind: string; file_name: string; content_type: string; size_bytes: number; created_at: string }), url: `/api/v1/plans/${planId}/files/${row.id}`, certificate: info };
}

// Certificates still to make: to-do certificate plans with no file yet. Plans missing the child's
// name or a start date are skipped and say why.
export async function generateMissingCertificates(actor: string, opts: { plan_ids?: number[]; order_id?: number } = {}) {
  const vals: unknown[] = [];
  let where = `p.product_key = 'certificate' and p.status = 'to_do' and not exists (select 1 from plan_files f where f.plan_id = p.id)`;
  if (opts.plan_ids?.length) { vals.push(opts.plan_ids.map(Number)); where += ` and p.id = any($${vals.length}::int[])`; }
  if (opts.order_id) { vals.push(opts.order_id); where += ` and p.order_id = $${vals.length}`; }
  const rows = await q(`select p.id from plans p where ${where} order by p.id`, vals);
  const generated: any[] = [];
  const skipped: { plan_id: number; reason: string }[] = [];
  for (const r of rows) {
    try {
      const info = await certificateInfo(r.id);
      if (info.missing.length) { skipped.push({ plan_id: r.id, reason: `missing ${info.missing.join(' and ')}` }); continue; }
      const f = await generateCertificate(r.id, actor);
      generated.push({ plan_id: r.id, file_id: f.id, file_name: f.file_name, story: info.story, name: info.name, start_date: info.start_date });
    } catch (e: any) {
      skipped.push({ plan_id: r.id, reason: e?.message ?? 'error' });
    }
  }
  return { generated, skipped };
}

// Called after a purchaser or Pip gives the child's details: make any certificate that is now
// complete. Never throws, so personalising an order can't fail because of a certificate.
export async function autoCertificatesForOrder(orderId: number | null | undefined, actor: string) {
  if (!orderId) return;
  try {
    // Certificates tied to a gift follow that gift's child.
    await q(
      `update plans c set explorer_id = g.explorer_id, updated_at = now() from plans g
       where c.order_id = $1 and c.certificate_for_plan_id = g.id and g.explorer_id is not null and c.explorer_id is distinct from g.explorer_id`,
      [orderId],
    );
    await generateMissingCertificates(actor, { order_id: orderId });
  } catch (e) { console.error('certificate auto-generate failed', e); }
}
