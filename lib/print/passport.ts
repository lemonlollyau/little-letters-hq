import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Recipient } from '../runs';
import { arcText } from './stickers';
import { ICONS } from './greatmap';

// The Explorer Passport: a 3.5 × 4.5 inch booklet of 24 pages
// (outside front cover, 22 inside pages, outside back cover).
//
// Page plan
//   1 Front cover (plain kraft look)              13–17 Stops 8–12
//   2 Explorer information (photo, name, likes)   18 Mission Log (the letters say "at the back")
//   3 What do we know about Professor Finch?      19–22 Field notes
//   4 What do we know about Pip?                  23 The Explorer's Oath
//   5 Home: where the adventure starts            24 Back cover
//   6–12 Stops 1–7 (a sticker page for each month; no place names, so nothing is spoiled)
//
// Printed as individual pages at the finished size (3.5 × 4.5 in), in reading order,
// one child after another.

export const PAGE = { w: 88.9, h: 114.3 };
const B = 2; // backgrounds run this far past the edge (clipped at the page edge)

const K = { esp: '#4A3527', ink: '#5b4332', gold: '#D1AE68', gi: '#7E6129', light: '#F3D79B', page: '#fbf6ea', line: '#b9a78c', faint: '#d9ccb4', guide: '#a99a86', kraft: '#c9a77b', kink: '#3b2a1f' };
const esc = (x: unknown) => String(x ?? '').replace(/[&<>"']/g, (s) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[s]!);
const cur = (s: string) => esc(s.replace(/'/g, '’'));

let crestRaw: string | null = null;
function crest(cx: number, cy: number, d: number, color: string, opacity = 1) {
  if (!crestRaw) crestRaw = readFileSync(path.join(process.cwd(), 'public', 'brand', 'crest.svg'), 'utf8').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  return `<g opacity="${opacity}" transform="translate(${cx - d / 2} ${cy - d / 2}) scale(${d / 100})">${crestRaw.replace(/#7E6129/gi, color)}</g>`;
}

// ---------- shared bits ----------
const W = PAGE.w, H = PAGE.h, M = 7; // page margin
const title = (t: string, y = 14.5, size = 5.6) => `<text x="${W / 2}" y="${y}" text-anchor="middle" font-family="Cormorant" font-weight="700" font-size="${size}" letter-spacing=".25" fill="${K.esp}">${cur(t)}</text>`;
const kicker = (t: string, y = 8.6) => `<text x="${W / 2}" y="${y}" text-anchor="middle" font-family="Cormorant" font-weight="700" font-size="2.3" letter-spacing=".7" fill="${K.gi}">${cur(t.toUpperCase())}</text>`;
const label = (x: number, y: number, t: string, size = 2.75) => `<text x="${x}" y="${y}" font-family="Lora" font-size="${size}" fill="${K.ink}">${cur(t)}</text>`;
const rule = (x1: number, x2: number, y: number) => `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${K.line}" stroke-width=".22"/>`;
// "Label: ________" on one line
const field = (x: number, y: number, t: string, x2 = W - M, size = 2.75) => {
  const lw = t.length * size * 0.5 + 1.2;
  return label(x, y, t, size) + rule(x + lw, x2, y + 0.6);
};
const lines = (x1: number, x2: number, y0: number, n: number, pitch = 6.4) => Array.from({ length: n }, (_, i) => rule(x1, x2, y0 + i * pitch)).join('');
const box = (x: number, y: number, w: number, h: number, t: string) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.2" fill="#fffdf8" stroke="${K.line}" stroke-width=".3" stroke-dasharray="1.4 1"/>` +
  `<text x="${x + w / 2}" y="${y + h / 2 + 1}" text-anchor="middle" font-family="Lora" font-style="italic" font-size="2.3" fill="${K.guide}">${cur(t)}</text>`;
const stampSpot = (cx: number, cy: number, t: string) =>
  `<circle cx="${cx}" cy="${cy}" r="25.4" fill="#fffdf8" stroke="${K.line}" stroke-width=".32" stroke-dasharray="1.6 1.1"/>` +
  `<text x="${cx}" y="${cy + 1}" text-anchor="middle" font-family="Lora" font-style="italic" font-size="2.4" fill="${K.guide}">${cur(t)}</text>`;

function insidePage(n: number, body: string) {
  const outer = n % 2 === 0 ? M - 1 : W - M + 1; // page number on the outside edge
  return `<rect x="${-B}" y="${-B}" width="${W + 2 * B}" height="${H + 2 * B}" fill="${K.page}"/>` +
    crest(W / 2, H / 2 + 4, 62, K.gi, 0.055) +
    `<rect x="3.2" y="3.2" width="${W - 6.4}" height="${H - 6.4}" rx="1.5" fill="none" stroke="${K.faint}" stroke-width=".35"/>` +
    body +
    `<text x="${outer}" y="${H - 4.6}" text-anchor="${n % 2 === 0 ? 'start' : 'end'}" font-family="Cormorant" font-weight="700" font-size="2.6" fill="${K.gi}">${n}</text>`;
}

// ---------- covers ----------
function texture(id: string) {
  // plain kraft card: light brown with fine fibres and a little mottling
  return `<defs>` +
    `<filter id="${id}-f" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.75 0.5" numOctaves="2" seed="7" result="n"/>` +
    `<feColorMatrix in="n" type="matrix" values="0 0 0 0 0.45  0 0 0 0 0.32  0 0 0 0 0.19  0 0 0 0.42 -0.16"/></filter>` +
    `<filter id="${id}-m" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="3" result="n"/>` +
    `<feColorMatrix in="n" type="matrix" values="0 0 0 0 0.55  0 0 0 0 0.4  0 0 0 0 0.25  0 0 0 0.22 -0.08"/></filter>` +
    `</defs>` +
    `<rect x="${-B}" y="${-B}" width="${W + 2 * B}" height="${H + 2 * B}" fill="${K.kraft}"/>` +
    `<rect x="${-B}" y="${-B}" width="${W + 2 * B}" height="${H + 2 * B}" filter="url(#${id}-m)"/>` +
    `<rect x="${-B}" y="${-B}" width="${W + 2 * B}" height="${H + 2 * B}" filter="url(#${id}-f)"/>`;
}

function frontCover(r: Recipient | null, id: string) {
  const ink = K.kink;
  const name = r?.name ? `Explorer ${r.name}` : '';
  return texture(id) +
    `<rect x="5" y="5" width="${W - 10}" height="${H - 10}" rx="2" fill="none" stroke="${ink}" stroke-width=".5"/>` +
    `<rect x="6.3" y="6.3" width="${W - 12.6}" height="${H - 12.6}" rx="1.5" fill="none" stroke="${ink}" stroke-width=".2"/>` +
    `<text x="${W / 2}" y="17.5" text-anchor="middle" font-family="Cormorant" font-weight="700" font-size="3" letter-spacing="1.1" fill="${ink}">LOST EXPLORER SOCIETY</text>` +
    crest(W / 2, 44, 36, ink) +
    `<text x="${W / 2}" y="73.5" text-anchor="middle" font-family="Cormorant" font-weight="700" font-size="8.6" letter-spacing="1.6" fill="${ink}">EXPLORER</text>` +
    `<text x="${W / 2}" y="82.4" text-anchor="middle" font-family="Cormorant" font-weight="700" font-size="6" letter-spacing="2.4" fill="${ink}">PASSPORT</text>` +
    `<line x1="${W / 2 - 14}" y1="86.4" x2="${W / 2 + 14}" y2="86.4" stroke="${ink}" stroke-width=".3"/>` +
    (name ? `<text x="${W / 2}" y="96" text-anchor="middle" font-family="Parisienne" font-size="${Math.min(6.2, 58 / (name.length * 0.48)).toFixed(2)}" fill="${ink}">${cur(name)}</text>` : '') +
    (r?.explorer_no_str ? `<text x="${W / 2}" y="102.6" text-anchor="middle" font-family="Cormorant" font-weight="700" font-size="3.2" letter-spacing=".6" fill="${ink}">Nº ${esc(r.explorer_no_str)}</text>` : '');
}

function backCover(id: string) {
  const ink = K.kink;
  return texture(id) +
    `<rect x="5" y="5" width="${W - 10}" height="${H - 10}" rx="2" fill="none" stroke="${ink}" stroke-width=".5"/>` +
    ICONS.compass(W / 2, H / 2 - 6, 1.3, ink) +
    `<text x="${W / 2}" y="${H / 2 + 14}" text-anchor="middle" font-family="Parisienne" font-size="4.6" fill="${ink}">If found, please return</text>` +
    `<text x="${W / 2}" y="${H / 2 + 20}" text-anchor="middle" font-family="Parisienne" font-size="4.6" fill="${ink}">to its explorer.</text>` +
    `<text x="${W / 2}" y="${H - 12}" text-anchor="middle" font-family="Cormorant" font-weight="700" font-size="2.3" letter-spacing=".8" fill="${ink}">LANTERN POINT · EST. 1872</text>`;
}

// ---------- inside pages ----------
function info(r: Recipient | null) {
  const x = M + 1;
  return title('Explorer Information', 13) +
    box(x, 18, 31, 38, 'Your photo here') +
    field(x + 35, 24, 'Name') +
    label(x + 35, 33, 'Explorer No.') + `<text x="${x + 54}" y="33" font-family="Cormorant" font-weight="700" font-size="3.6" fill="${K.esp}">${esc(r?.explorer_no_str ?? '')}</text>` + rule(x + 52.5, W - M, 33.6) +
    field(x + 35, 42, 'Age') +
    field(x + 35, 51, 'Birthday') +
    label(x, 64, 'Things I like:') + lines(x, W - M, 70.4, 2) +
    label(x, 83, 'Things I don’t like:') + lines(x, W - M, 89.4, 2) +
    field(x, 103, 'Signature');
}

// A label with a full writing line underneath it.
const stacked = (x: number, y: number, t: string, x2 = W - M) => label(x, y, t) + rule(x, x2, y + 5.6);

function aboutPage(heading: string, big: string, draw: string, beside: string[], below: string[], more: string) {
  const x = M + 1, bx = W - M - 27;
  return kicker('Explorer’s notes') + title(heading, 14.4, 4.4) + title(big, 20.4, big.length > 6 ? 5.4 : 6) +
    box(bx, 25, 27, 31, draw) +
    beside.map((t, i) => stacked(x, 28.5 + i * 10.6, t, bx - 2.5)).join('') +
    below.map((t, i) => stacked(x, 64 + i * 10.6, t)).join('') +
    label(x, 86.4, more) + lines(x, W - M, 92.4, 2, 6.6);
}
const finch = () => aboutPage('What do we know about', 'Professor Finch?', 'Draw him here', ['His job:', 'Where he lives:', 'What he looks like:'], ['What he is searching for:', 'Where I think he is now:'], 'Clues I’ve found:');
const pip = () => aboutPage('What do we know about', 'Pip?', 'Draw Pip here', ['What kind of animal is she?', 'Where she lives:', 'Where she works:'], ['Her favourite food:', 'Something brave she did:'], 'Other things I know about Pip:');

function home() {
  const x = M + 1;
  return kicker('Where the adventure starts') + title('Home', 16, 6.4) +
    stampSpot(W / 2, 46.5, 'Home sticker here') +
    label(x, 79.5, 'Things I can see from my home') + label(x, 83.6, 'that tell me I’m home:') +
    `<g font-family="Cormorant" font-weight="700" font-size="3" fill="${K.gi}"><text x="${x}" y="91">1</text><text x="${x}" y="98">2</text><text x="${x}" y="105">3</text></g>` +
    rule(x + 3.4, W - M, 91.6) + rule(x + 3.4, W - M, 98.6) + rule(x + 3.4, W - M, 105.6);
}

function stop(k: number) {
  const x = M + 1;
  return kicker(`Chapter ${k}`) + title(`Stop ${k}`, 16, 6.4) +
    stampSpot(W / 2, 45.5, 'Passport stamp here') +
    field(x, 80, 'Place:') + field(x, 88, 'Date I got here:') + field(x, 96, 'Skill earned:') + field(x, 104, 'I discovered:');
}

function missionLog() {
  const x = M + 1;
  let rows = '';
  for (let i = 0; i < 12; i++) {
    const y = 30 + i * 6.35;
    rows += `<text x="${x + 2.4}" y="${y}" text-anchor="middle" font-family="Cormorant" font-weight="700" font-size="3" fill="${K.gi}">${i + 1}</text>` + rule(x + 5.6, W - M, y + 0.6);
  }
  return kicker('Top secret') + title('Mission Log', 15.4, 6) +
    `<text x="${W / 2}" y="21.4" text-anchor="middle" font-family="Lora" font-style="italic" font-size="2.5" fill="${K.ink}">Write each answer here. It tells Pip where to hop next.</text>` + rows;
}

function notes() {
  const x = M + 1;
  return title('Field Notes', 14.5, 5.2) + lines(x, W - M, 24, 13, 6.5);
}

function oath() {
  const t = ['I promise to be curious,', 'to look closely,', 'to be kind to every creature,', 'and never, ever', 'to give up.'];
  return kicker('Lost Explorer Society') + title('The Explorer’s Oath', 16.5, 5.4) +
    t.map((s, i) => `<text x="${W / 2}" y="${36 + i * 8.2}" text-anchor="middle" font-family="Parisienne" font-size="5.2" fill="${K.esp}">${cur(s)}</text>`).join('') +
    ICONS.star(W / 2, 82, 1.2, K.gold) +
    field(M + 1, 96, 'Signed:') + field(M + 1, 104, 'Date:');
}

function pageArt(n: number, r: Recipient | null, id: string) {
  if (n === 1) return frontCover(r, `${id}-fc`);
  if (n === 24) return backCover(`${id}-bc`);
  const body =
    n === 2 ? info(r) : n === 3 ? finch() : n === 4 ? pip() : n === 5 ? home() :
    n >= 6 && n <= 17 ? stop(n - 5) : n === 18 ? missionLog() : n >= 19 && n <= 22 ? notes() : oath();
  return insidePage(n, body);
}

let uid = 0;
// Every page of every child's passport, each on its own 3.5 × 4.5 in page, in reading order.
export function passportPages(people: (Recipient | null)[]) {
  const pages: string[] = [];
  for (const r of people) {
    for (let n = 1; n <= 24; n++) {
      const id = `pp${++uid}`;
      pages.push(`<svg class="ppage" xmlns="http://www.w3.org/2000/svg" width="${PAGE.w}mm" height="${PAGE.h}mm" viewBox="0 0 ${PAGE.w} ${PAGE.h}" data-who="${esc(r?.name ?? '')}" data-page="${n}">${pageArt(n, r, id)}</svg>`);
    }
  }
  return pages;
}

// ---------- Home sticker: 2" circle, "where the adventure starts" ----------
const ABBR: Record<string, string> = {
  st: 'Street', rd: 'Road', ave: 'Avenue', av: 'Avenue', ct: 'Court', crt: 'Court', dr: 'Drive', pl: 'Place', cres: 'Crescent', cr: 'Crescent',
  tce: 'Terrace', hwy: 'Highway', pde: 'Parade', cl: 'Close', bvd: 'Boulevard', blvd: 'Boulevard', gr: 'Grove', gv: 'Grove', ln: 'Lane',
  cct: 'Circuit', wy: 'Way', esp: 'Esplanade', sq: 'Square', pkwy: 'Parkway', rise: 'Rise', mews: 'Mews',
};
const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_m, a, b) => a + b.toUpperCase());

// "45/19 Whittley Ct" -> "Whittley Court". House and unit numbers are left off on purpose.
export function homeStreet(address1: string) {
  let s = (address1 || '').trim();
  if (!s || /^(p\.?\s*o\.?\s*box|locked bag|gpo box|parcel locker)/i.test(s)) return '';
  for (let i = 0; i < 3; i++) s = s.replace(/^(unit|apt|apartment|flat|lot|shop|villa|suite|u)\.?\s*[\w/-]*\d[\w/-]*\s*,?\s*/i, '').replace(/^[\w/-]*\d[\w/-]*\s*,?\s*/, '');
  const words = s.split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  const last = words[words.length - 1].replace(/\.$/, '').toLowerCase();
  if (ABBR[last]) words[words.length - 1] = ABBR[last];
  return titleCase(words.join(' '));
}

function homeSticker(x: number, y: number, r: Recipient | null) {
  const d = 50.8, c = d / 2, bl = 1, ink = '#3f5f3a';
  const street = homeStreet(r?.ship.address1 ?? '');
  const suburb = titleCase(r?.ship.suburb ?? '');
  const fs = (t: string, max: number, room: number) => Math.min(max, room / Math.max(1, t.length * 0.62)).toFixed(2);
  const inner =
    `<circle cx="${c}" cy="${c}" r="${c + bl}" fill="#fbf6ea"/>` +
    `<g opacity=".93"><circle cx="${c}" cy="${c}" r="22.6" fill="none" stroke="${ink}" stroke-width="1.1"/><circle cx="${c}" cy="${c}" r="21.1" fill="none" stroke="${ink}" stroke-width=".35"/>` +
    arcText(c, 16.9, 'top', 'HOME', `font-family="Cormorant" font-weight="700" font-size="4.4" letter-spacing="1.6" fill="${ink}"`) +
    arcText(c, 18.7, 'bottom', 'WHERE THE ADVENTURE STARTS', `font-family="Cormorant" font-weight="700" font-size="2.2" letter-spacing=".25" fill="${ink}"`) +
    ICONS.star(c - 18, c, 0.9, ink) + ICONS.star(c + 18, c, 0.9, ink) +
    // a little house
    `<g transform="translate(${c} ${c - 7.4}) scale(.82)" fill="none" stroke="${ink}" stroke-width=".7" stroke-linejoin="round"><path d="M-6.5 0 L0 -6 L6.5 0"/><path d="M-5 -1 L-5 6 L5 6 L5 -1"/><rect x="-1.4" y="2" width="2.8" height="4"/><rect x="2" y="0.6" width="1.9" height="1.9"/><path d="M3.2 -3 L3.2 -5.4 L4.6 -5.4 L4.6 -1.8"/></g>` +
    (street ? `<rect x="${c - 13}" y="${c + 0.4}" width="26" height="5.8" fill="#fbf6ea" stroke="${ink}" stroke-width=".55"/>` +
      `<text x="${c}" y="${c + 4.4}" text-anchor="middle" font-family="Cormorant" font-weight="700" font-size="${fs(street, 3.1, 22.5)}" fill="${ink}">${cur(street)}</text>` : '') +
    `<text x="${c}" y="${c + (street ? 10.4 : 6)}" text-anchor="middle" font-family="Cormorant" font-weight="700" font-size="${fs(suburb.toUpperCase(), street ? 2.5 : 3.1, 22)}" letter-spacing=".3" fill="${ink}">${cur(suburb.toUpperCase())}</text></g>` +
    `<circle cx="${c}" cy="${c}" r="${c}" fill="none" stroke="#a99a86" stroke-width=".14" stroke-dasharray="1 .8"/>`;
  return `<svg class="stk" style="left:${x - bl}mm;top:${y - bl}mm" xmlns="http://www.w3.org/2000/svg" width="${d + 2 * bl}mm" height="${d + 2 * bl}mm" viewBox="${-bl} ${-bl} ${d + 2 * bl} ${d + 2 * bl}">${inner}</svg>`;
}

// 12 per A4, in run order, each labelled with the child's name.
export function homeStickerPages(people: (Recipient | null)[]) {
  const pages: string[] = [];
  const pitchX = 62, pitchY = 66, x0 = (210 - (2 * pitchX + 50.8)) / 2, y0 = 18;
  for (let i = 0; i < people.length; i += 12) {
    let inner = '';
    people.slice(i, i + 12).forEach((r, j) => {
      const x = x0 + (j % 3) * pitchX, y = y0 + Math.floor(j / 3) * pitchY;
      inner += homeSticker(x, y, r) + `<div class="lab who" style="left:${x}mm;top:${y + 52.4}mm">${esc([r?.name, r?.order_number].filter(Boolean).join(' · '))}</div>`;
    });
    pages.push(inner);
  }
  return pages;
}
