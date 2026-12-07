import QRCode from 'qrcode';
import { FONT_FACES, PRINT_CSS } from './styles';
import type { Pack, PrintItemKey } from '../packs/types';
import { getParentLetter, PARENT_SHARED } from '../packs/parent-letters';
import { stickerPages } from './stickers';
import { mapChart, mapPiecePages, stampStickerPages, badgePages } from './month-extras';
import { passportCoverPages, passportInsidePages, homeStickerPages } from './passport';
import type { Recipient } from '../runs';

// Turns a pack + print item + list of recipients into a printable HTML document.
// One function per item below. Text comes from the pack's `content`; layout lives here.

export const esc = (x: unknown) => String(x ?? '').replace(/[&<>"']/g, (s) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[s]!);
const img = (file: string, cls = '') => `<img alt="" class="${cls}" src="/brand/${file}">`;
const wrap = (cls: string, inner: string, style = '') => `<section class="paper ${cls}"${style ? ` style="${style}"` : ''}>${inner}</section>`;
const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

function fill(text: string, r: Recipient | null, extra: Record<string, string> = {}) {
  const map: Record<string, string> = {
    '{Name}': esc(r?.name || '{Name}'),
    '{Explorer No.}': esc(r?.explorer_no_str || '___'),
    '{Start month}': esc(r?.start_month || '{Start month}'),
    ...extra,
  };
  return text.replace(/\{Name\}|\{Explorer No\.\}|\{Start month\}|\{Ending\}|\{Gift from\}/g, (m) => map[m] ?? m);
}

const RETURN = () => ({
  org: 'Lost Explorer Society',
  l1: process.env.RETURN_ADDRESS_LINE1 || 'PO Box 382',
  l2: process.env.RETURN_ADDRESS_LINE2 || 'Brighton SA 5048',
});

// ---------- Christmas ----------
function xmasLetter(r: Recipient, c: any) {
  const ending = fill(r.ending === 'A' ? c.endingA : c.endingB, r);
  const paras = c.letter.map((t: string) => fill(t, r, { '{Ending}': ending }));
  return wrap('sheet a4 framed letter',
    img('sprig.svg', 'sprig a') + img('sprig.svg', 'sprig b') + img('crest.svg', 'crest') +
    `<div class="cap">THE LOST EXPLORER SOCIETY · LANTERN POINT</div><div class="date">Christmas Eve</div>` +
    `<div class="lettertext"><p class="greeting">${paras[0]}</p>${paras.slice(1).map((p: string) => `<p>${p}</p>`).join('')}` +
    `<div class="sign hand">${esc(c.signoff)}${img('paw.svg')}</div><div class="hand ps">${esc(c.ps)}</div></div>` +
    img('santa.png', 'santa') + `<div class="footer">${img('logo.png')}</div>`);
}

function journalPage(c: { place: string; paras: string[]; sign: string; chapter?: string; wheel?: boolean; dense?: boolean }) {
  return wrap(`sheet a4 journal${c.dense ? ' dense' : ''}`,
    `<div class="age"></div><div class="edge"></div><div class="ring"></div>` +
    `<div class="head">${c.chapter ? `<div class="chapter">${esc(c.chapter)}</div>` : ''}<div class="call">From the journal of</div><div class="h">Professor Theodore Finch</div><div class="place">${esc(c.place)}</div>${img('tower.png', 'tower')}</div>` +
    `<div class="text">${c.paras.map((s, i) => (c.wheel && i === 3 ? img('wheel.png', 'wheel') : '') + `<p>${esc(s)}</p>`).join('')}<div class="hand signed">${esc(c.sign)}</div></div>` +
    img('compass.svg', 'mark'));
}

function cipherMessage(no: number, lines: string[]) {
  const line = (s: string) => s.split(' ').map((w) => `<div class="word">${[...w].map((ch) => `<span class="glyph">${esc(ch)}<i></i></span>`).join('')}</div>`).join('');
  return `<div class="message"><div class="cap label">Message ${no}</div>${lines.map((s) => `<div class="cipherrow">${line(s)}</div>`).join('')}</div>`;
}

function xmasPuzzle(c: any) {
  const p = c.puzzle;
  return `<div class="sheet puzzle"><div class="frame"></div><div class="h">${esc(p.title)}</div><div class="sub">${esc(p.sub)}</div>` +
    p.steps.map((s: string, i: number) => `<div class="step"><b>${i + 1}</b><span>${esc(s)}</span></div>`).join('') +
    `<div class="messages">${p.messages.map((m: string[], i: number) => cipherMessage(i + 1, m)).join('')}</div>` +
    `<div class="bonus"><b>${esc(p.bonusTitle)}</b>${esc(p.bonus)}</div><div class="hint"><b>${esc(p.hintTitle)}</b>${esc(p.hint)}</div></div>`;
}

function invitationFront() {
  return `<div class="sheet card framed front">${img('sprig.svg', 'sprig tl')}${img('sprig.svg', 'sprig br')}<div class="call">You are invited</div>${img('crest.svg', 'crest')}<div class="cap">OFFICIAL INVITATION</div></div>`;
}

async function qrSVG(url: string | null) {
  if (!url) return '<div class="qr-empty">25 mm<br>Voice QR</div>';
  if (!/^https?:\/\//i.test(url)) return '<div class="qr-empty">Check the<br>recording link</div>';
  const svg = await QRCode.toString(url, { type: 'svg', errorCorrectionLevel: 'M', margin: 2, color: { dark: '#000000', light: '#ffffff' } });
  return svg.replace('<svg ', '<svg shape-rendering="crispEdges" ');
}

async function invitationBack(r: Recipient | null, c: any) {
  const inv = c.invitation;
  const voice = !!r?.voice;
  return `<div class="sheet card framed back ${voice ? 'qr' : ''}"><div class="invite-text">${img('crest.svg', 'invite-crest')}<div>${esc(inv.lead)}</div><span class="name fitname">${esc(r?.name ?? '')}</span><div>${inv.body}</div><div class="courage">${esc(inv.courage)}</div><div class="signatures hand">${inv.signatures.map((s: string) => `<div>${esc(s)}</div>`).join('')}</div></div>` +
    (voice ? `<div class="prompt">${await qrSVG(r?.voice_url ?? null)}${esc(inv.qrPrompt)}<small>${esc(inv.qrSmall)}</small></div>` : '') + '</div>';
}

// Four A6 cards per A4: a page of fronts, then a page of backs with the columns swapped, so
// when the sheet turns over on its short edge each back lands behind its own front.
async function fourUp(list: (Recipient | null)[], front: (r: Recipient | null) => string | Promise<string>, back: (r: Recipient | null) => string | Promise<string>) {
  let html = '';
  for (const g of chunk(list, 4)) {
    const fronts = await Promise.all([0, 1, 2, 3].map((i) => (g[i] !== undefined ? front(g[i]) : '<div></div>')));
    const backs = await Promise.all([1, 0, 3, 2].map((i) => (g[i] !== undefined ? back(g[i]) : '<div></div>')));
    html += wrap('cards', fronts.join('')) + wrap('cards', backs.join(''));
  }
  return html;
}

// ---------- Season One ----------
function monthLetter(r: Recipient, c: any) {
  const paras = c.letter.map((t: string) => fill(t, r));
  return wrap('sheet a4 framed letter',
    img('crest.svg', 'crest') + `<div class="cap">THE LOST EXPLORER SOCIETY · LANTERN POINT</div><div class="date">Lantern Point</div>` +
    `<div class="lettertext"><p class="greeting">${paras[0]}</p>${paras.slice(1).map((p: string) => `<p>${p}</p>`).join('')}` +
    `<div class="sign hand">${esc(c.signoff)}${img('paw.svg')}</div><div class="hand ps">${esc(c.ps)}</div></div>` +
    img('tower.png', 'lighthouse') + `<div class="footer">${img('logo.png')}</div>`);
}

function numberPuzzle(c: any) {
  const p = c.puzzle;
  const line = (nums: number[]) => `<div class="word">${nums.map((n) => `<span class="glyph num">${n}<i></i></span>`).join('')}</div>`;
  return `<div class="sheet puzzle"><div class="frame"></div><div class="h">${esc(p.title)}</div><div class="sub">${esc(p.sub)}</div>` +
    `<p class="intro">${esc(p.intro)}</p>` +
    `<div class="numcode">${p.words.map((w: number[]) => w.join(' · ')).join('&nbsp;&nbsp;&nbsp;&nbsp;')}</div>` +
    `<div class="messages numanswers"><div class="message"><div class="cap label">Your answer</div>${p.words.map((w: number[]) => `<div class="cipherrow">${line(w)}</div>`).join('')}</div></div>` +
    `<div class="bonus"><b>${esc(p.bonusTitle)}</b>${esc(p.bonus)}</div><div class="hint"><b>${esc(p.hintTitle)}</b>${esc(p.hint)}</div></div>`;
}

function bookmark() {
  const rows = Array.from({ length: 26 }, (_, i) => `<tr><td>${String.fromCharCode(65 + i)}</td><td class="n">${i + 1}</td></tr>`).join('');
  return `<div class="bookmark">${img('crest.svg', 'crest')}<div class="t">Codebreaker</div><div class="s">Lost Explorer Society</div><table>${rows}</table><div class="tip">Every explorer has to start somewhere.</div></div>`;
}

function memberCard(r: Recipient | null, c: any) {
  const m = c.membershipCard;
  return `<div class="member">${img('crest.svg')}<div><div class="top">${esc(m.top)}</div><div class="who fitname">${fill(m.line, r)}</div><div class="no">${fill(m.no, r)}</div><div class="foot">${esc(m.foot)}</div></div></div>`;
}

function passportId(r: Recipient | null, c: any) {
  const joined = new Date().toLocaleDateString('en-AU', { month: 'long', year: 'numeric', timeZone: 'Australia/Adelaide' });
  return `<div class="pid"><div class="hdr">${img('crest.svg')}<div><div class="h">${esc(c.passport.heading)}</div><div class="cap">Lost Explorer Society · Est. 1872</div></div></div>` +
    `<div class="photo">Draw or stick<br>your explorer<br>photo here</div>` +
    `<div class="field">Explorer <span class="script fitname">${esc(r?.name ?? '')}</span></div>` +
    `<div class="field">Explorer No. <span>${esc(r?.explorer_no_str ?? '')}</span></div>` +
    `<div class="field">Joined <span>${esc(joined)}</span></div>` +
    `<div class="field">Signature <span></span></div>` +
    `<div class="oath">“${esc(c.passport.oath)}”</div></div>`;
}

function postcardFront(c: any) {
  const spark = (x: number, y: number) => `<img alt="" class="sparkle" style="left:${x}mm;top:${y}mm" src="/brand/compass.svg">`;
  return `<div class="sheet card framed pc-front"><div class="kicker">${esc(c.frontKicker)}</div><div class="place">${esc(c.frontPlace)}</div><div class="sub">${esc(c.frontSub)}</div>${spark(22, 20)}${spark(118, 26)}${spark(104, 70)}<div class="hills"></div></div>`;
}

function postcardBack(r: Recipient | null, c: any) {
  const s = r?.ship ?? { name: '', address1: '', address2: '', suburb: '', state: '', postcode: '' } as any;
  const lines = c.lines.map((t: string) => `<p>${fill(t, r)}</p>`).join('');
  return `<div class="sheet card pc-back"><div class="msg">${lines}<div class="sig">${esc(c.signoff)} <img alt="" src="/brand/paw.svg"></div><div class="extras"><b>Fun fact:</b> ${esc(c.funFact)}<br><b>Mini-puzzle:</b> ${esc(c.miniPuzzle)}</div></div><div class="rule"></div>` +
    `<div class="addr"><div class="stamp">Stamp<br>$1.85</div><div class="line recipient">${esc(s.name)}</div><div class="line">${esc([s.address1, s.address2].filter(Boolean).join(', '))}</div><div class="line">${esc([s.suburb, s.state, s.postcode].filter(Boolean).join(' ').toUpperCase())}</div><div class="brandline">Lost Explorer Society · Lantern Point</div></div></div>`;
}

// ---------- Pip's letter for the grown-ups (every main pack) ----------
function parentLetter(r: Recipient | null, packKey: string) {
  const L = getParentLetter(packKey);
  if (!L) return wrap('sheet a4 framed parent', `<div class="body"><p class="greeting">No grown-ups letter written for ${esc(packKey)} yet.</p><p>Add it to lib/packs/parent-letters.ts.</p><div class="end"></div></div>`);
  const S = PARENT_SHARED;
  // Curly apostrophes for print; quotation marks in the copy are already curly.
  const f = (t: string) => fill(esc(t.replace(/'/g, '\u2019')), r, { '{Gift from}': esc(r?.gift_from ?? '') });
  const reading = L.reading ?? S.reading[r?.track ?? ''] ?? S.reading.default;
  const intro = [...L.intro, ...(r?.voice && L.voiceLine ? [L.voiceLine] : [])];
  const keep = L.keepNoStart && (r?.ending !== 'A' || !r?.start_month) ? L.keepNoStart : L.keep;
  const after = [
    ...(L.giftEnd && r?.product_key === 'three-month-gift' ? [L.giftEnd] : []),
    ...(L.closing ? [L.closing] : []),
  ];
  const giftPs = packKey === 's1-01' && r?.is_gift && r?.gift_from && /gift/.test(r.product_key ?? '');
  return wrap('sheet a4 framed parent',
    `<div class="band">${img('crest.svg', 'crest')}<div><div class="call">${esc(S.band)}</div><div class="cap">${esc(L.bandSub ?? S.bandSub)}</div></div></div>` +
    `<div class="kicker">${esc(L.kicker)}</div>` +
    `<div class="body"><p class="greeting">${f(S.greeting)}</p>` +
    intro.map((t) => `<p>${f(t)}</p>`).join('') +
    `<p class="lead">${f(reading)}</p>` +
    `<div class="qtitle">${esc(L.questionsTitle ?? S.questionsTitle)}</div>` +
    `<ol class="questions">${L.questions.map((t, i) => `<li><b>${i + 1}</b><span>${f(t)}</span></li>`).join('')}</ol>` +
    (L.activity ? `<div class="activity"><div class="qtitle">${esc(S.activityTitle)}</div><p>${f(L.activity)}</p></div>` : '') +
    `<div class="corner"><div class="ctitle">${esc(S.cornerTitle)}</div><ul>${[S.care[0], ...L.notes, ...(L.finale ? [] : S.care.slice(1))].map((t) => `<li>${f(t)}</li>`).join('')}</ul>` +
    (keep ? `<p class="keep"><b>Keep safe:</b> ${f(keep)}</p>` : '') +
    `<p class="lost">${f(L.lost ?? S.lost)}</p></div>` +
    after.map((t) => `<p class="after">${f(t)}</p>`).join('') +
    (L.pip ? img(L.pip, 'pip') : '') +
    `<div class="signoff"><div class="hand">${esc(S.signoff)}</div><div class="hand pipname">${esc(S.name)}${img('paw.svg')}</div><div class="title">${esc(S.title)}</div><div class="contact">${esc(S.contact)}</div></div>` +
    (giftPs ? `<div class="hand ps">${f(S.giftPs)}</div>` : '') +
    `<div class="end"></div></div>` +
    img('compass.svg', 'compassmark'));
}

// ---------- Labels and sheets ----------
const nameLabel = (r: Recipient | null) => `<div class="namelabel">${img('paw.svg', 'micro')}<div class="call fitname">${esc(r?.name ?? '')}</div><div class="cap">BY PIP’S POST · LOST EXPLORER SOCIETY</div></div>`;
const addressLabel = (r: Recipient | null) => {
  const s = r?.ship;
  return `<div class="address"><div class="recipient">${esc(s?.name)}</div><div>${esc(s?.address1)}</div>${s?.address2 ? `<div>${esc(s.address2)}</div>` : ''}<div>${esc([s?.suburb, s?.state, s?.postcode].filter(Boolean).join(' ').toUpperCase())}</div></div>`;
};
const returnLabel = () => { const a = RETURN(); return `<div class="address ret"><b>${esc(a.org)}</b><div>${esc(a.l1)}</div><div>${esc(a.l2)}</div></div>`; };

// ---------- Public API ----------
export type RenderOpts = { title: string; howTo?: string; paper?: string; backHref?: string; warnings?: string[] };

const PAGE_SIZE: Partial<Record<PrintItemKey, string>> = {
  'xmas-puzzle': 'A4 landscape', puzzle: 'A4 landscape', 'xmas-invitations': 'A4 landscape', postcards: 'A4 landscape',
  'map-pieces': 'A4 landscape', 'great-map-chart': 'A3 landscape',
};

export async function renderItem(pack: Pack, item: PrintItemKey, list: Recipient[], opts: RenderOpts) {
  const c = pack.content ?? {};
  // Items for some plans only (e.g. the founding badge for Annual Explorer members).
  const only = pack.items.find((i) => i.key === item)?.onlyFor;
  if (only && list.length) {
    list = list.filter((r) => only.includes(r.product_key));
    if (!list.length) return shell(wrap('stickpage', `<div class="lab" style="left:15mm;top:20mm;font-size:12pt">Nobody in this run needs this (only for ${esc(only.join(', '))}).</div>`), 'A4', 1, opts);
  }
  const n = Math.max(1, list.length);
  const people: (Recipient | null)[] = list.length ? list : [null];
  let body = '';
  switch (item) {
    case 'xmas-letter': body = people.map((r) => xmasLetter(r ?? ({} as Recipient), c)).join(''); break;
    case 'xmas-journal': body = Array.from({ length: n }, () => journalPage({ place: c.journalPlace, paras: c.journal, sign: c.journalSign, wheel: true })).join(''); break;
    case 'xmas-puzzle': body = chunk(Array.from({ length: n }), 2).map(() => wrap('pair', xmasPuzzle(c) + xmasPuzzle(c))).join(''); break;
    case 'xmas-invitations': body = await fourUp(people, () => invitationFront(), (r) => invitationBack(r, c)); break;
    case 'letter': body = people.map((r) => monthLetter(r ?? ({} as Recipient), c)).join(''); break;
    case 'parent-letter': body = people.map((r) => parentLetter(r, pack.key)).join(''); break;
    case 'envelope-stickers': body = stickerPages(people, pack).map((pg) => wrap('stickpage', pg)).join(''); break;
    case 'great-map-chart': body = people.map((r) => wrap('chartpage', mapChart(r))).join(''); break;
    case 'map-pieces': body = mapPiecePages((c.mapPieces ?? []).flatMap((p: number) => Array.from({ length: n }, () => p))).map((pg) => wrap('piecepage', pg)).join(''); break;
    case 'month-stickers': body = stampStickerPages(c.stamp, n).map((pg) => wrap('stickpage', pg)).join(''); break;
    case 'founding-badge': body = badgePages(people).map((pg) => wrap('stickpage', pg)).join(''); break;
    case 'passport-cover': body = passportCoverPages(people).map((pg) => wrap('stickpage passpage', pg)).join(''); break;
    case 'passport-pages': body = passportInsidePages(people).map((pg) => wrap('stickpage passpage', pg)).join(''); break;
    case 'home-stickers': body = homeStickerPages(people).map((pg) => wrap('stickpage', pg)).join(''); break;
    case 'chapter': body = Array.from({ length: n }, () => journalPage({ place: c.chapterPlace, paras: c.chapter, sign: c.chapterSign, chapter: c.chapterTitle, dense: c.chapter.join(' ').length > 2400 })).join(''); break;
    case 'puzzle': body = chunk(Array.from({ length: n }), 2).map(() => wrap('pair', numberPuzzle(c) + numberPuzzle(c))).join(''); break;
    case 'codebreaker': body = chunk(Array.from({ length: n }), 4).map((g) => wrap('bookmarks', g.map(() => bookmark()).join(''))).join(''); break;
    case 'membership-cards': body = chunk(people, 10).map((g) => wrap('bizpage', g.map((r) => memberCard(r, c)).join(''))).join(''); break;
    case 'passport-id': body = chunk(people, 4).map((g) => wrap('a6page', g.map((r) => passportId(r, c)).join(''))).join(''); break;
    case 'postcards': body = await fourUp(people, () => postcardFront(c), (r) => postcardBack(r, c)); break;
    case 'name-labels': body = chunk(people, 12).map((g) => wrap('namepage', g.map(nameLabel).join(''))).join(''); break;
    case 'address-labels': body = chunk(people, 14).map((g) => wrap('mailpage', g.map(addressLabel).join(''))).join(''); break;
    case 'return-labels': body = Array.from({ length: Math.max(1, Math.ceil(n / 42)) }, () => wrap('returnpage', returnLabel().repeat(42))).join(''); break;
    case 'seals': body = Array.from({ length: Math.max(1, Math.ceil(n / 15)) }, () => wrap('marksheet', img('seal.svg').repeat(15))).join(''); break;
    case 'stickers': body = Array.from({ length: Math.max(1, Math.ceil(n / 15)) }, () => wrap('marksheet', img('sticker.png').repeat(15))).join(''); break;
    default: throw new Error(`Unknown print item ${item}`);
  }
  const size = PAGE_SIZE[item] ?? 'A4';
  const pages = (body.match(/<section class="paper/g) || []).length;
  return shell(body, size, pages, opts);
}

function shell(body: string, size: string, pages: number, o: RenderOpts) {
  const warn = (o.warnings ?? []).filter(Boolean);
  return `<!doctype html><html lang="en-AU"><head><meta charset="utf-8"><title>${esc(o.title)}</title><meta name="viewport" content="width=device-width,initial-scale=1">
<style>${FONT_FACES}${PRINT_CSS}@page{size:${size};margin:0}${size === 'A4 landscape' ? '.paper{width:297mm;height:210mm}' : size === 'A3 landscape' ? '.paper{width:420mm;height:297mm}' : ''}</style></head>
<body><div class="toolbar noprint"><div class="meta"><h1>${esc(o.title)}</h1>
<div class="how">${pages} page${pages === 1 ? '' : 's'} · Paper: ${esc(o.paper ?? 'A4')} · Print at 100% scale, no margins, background graphics on, headers and footers off.${o.howTo ? ' ' + esc(o.howTo) : ''}</div>
${warn.map((w) => `<div class="warn">⚠ ${esc(w)}</div>`).join('')}<div id="fitstatus"></div></div>
<div>${o.backHref ? `<a href="${esc(o.backHref)}">← Back</a>&nbsp;&nbsp;` : ''}<button id="printbtn" onclick="window.print()">Print or save as PDF</button></div></div>
<main id="pages">${body}</main>
<script>
(async function(){
  await document.fonts.ready;
  const problems=[];
  document.querySelectorAll('.fitname').forEach(el=>{let sz=parseFloat(getComputedStyle(el).fontSize);while(el.scrollWidth>el.clientWidth+1&&sz>9){sz-=.5;el.style.fontSize=sz+'px'}if(el.scrollWidth>el.clientWidth+1)problems.push('A name is too long for its space: '+el.textContent)});
  document.querySelectorAll('.lettertext').forEach(el=>{const end=el.querySelector('.ps'),foot=el.parentElement.querySelector('.footer');if(!end||!foot)return;let sz=5;while(end.getBoundingClientRect().bottom>foot.getBoundingClientRect().top-6&&sz>1.4){sz-=.2;el.querySelectorAll('p').forEach(p=>p.style.marginBottom=sz+'mm')}if(end.getBoundingClientRect().bottom>foot.getBoundingClientRect().top-2)problems.push('A letter runs past the bottom of its page.')});
  document.querySelectorAll('.parent .body').forEach(el=>{const end=el.querySelector('.end'),page=el.closest('.paper');const lim=(mm)=>page.getBoundingClientRect().bottom-mm*96/25.4;let sz=11.5;while(end.getBoundingClientRect().bottom>lim(14)&&sz>9.6){sz-=.2;el.style.fontSize=sz+'pt'}if(end.getBoundingClientRect().bottom>lim(11))problems.push('A grown-ups letter runs past the bottom of its page.')});
  document.querySelectorAll('.journal .text').forEach(el=>{const page=el.closest('.paper');if(el.getBoundingClientRect().bottom>page.getBoundingClientRect().bottom-12)problems.push('A journal page runs past the bottom of its page.')});
  document.querySelectorAll('.address,.member,.pid,.namelabel,.pc-back .msg').forEach(el=>{if(el.scrollHeight>el.clientHeight+2)problems.push('Some text is too long for its space (check addresses and names).')});
  const s=document.getElementById('fitstatus');const u=[...new Set(problems)];
  s.innerHTML=u.length?u.map(p=>'<div class="warn">⚠ '+p.replace(/</g,'&lt;')+'</div>').join(''):'<div class="ok">✓ Everything fits.</div>';
  const pane=document.getElementById('pages');const w=pane.clientWidth-36;document.querySelectorAll('.paper').forEach(p=>p.style.zoom=Math.min(1,w/p.offsetWidth));
  window.addEventListener('beforeprint',()=>document.querySelectorAll('.paper').forEach(p=>p.style.zoom=1));
  window.addEventListener('afterprint',()=>{const w=pane.clientWidth-36;document.querySelectorAll('.paper').forEach(p=>p.style.zoom=Math.min(1,w/p.offsetWidth))});
})();
</script></body></html>`;
}
