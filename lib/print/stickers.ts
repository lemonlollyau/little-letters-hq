import type { Pack } from '../packs/types';
import type { Recipient } from '../runs';

// Decorative envelope stickers: one set per envelope, three sets per A4 sticker sheet.
// Front: "By Pip's Post" banner (airmail-style stripes, but no "Par Avion": this is domestic post), round "From {place}" badge, paw print.
// Back: round Top Secret seal with the child's name, Society stamp, "Handle with care" strip.
// Every sticker is drawn at its cut size plus 1 mm of bleed, so a slightly off-centre punch or
// cut never shows white. Circles match standard 1", 1.5" and 2" circle punches.

const esc = (x: unknown) => String(x ?? '').replace(/[&<>"']/g, (s) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[s]!);
const curly = (s: string) => s.replace(/'/g, '’');

const C = { esp: '#4A3527', gold: '#D1AE68', gi: '#7E6129', cream: '#fcf6e9', light: '#F3D79B', body: '#efe3cb', guide: '#a99a86' };
const PAW = 'M12 54C8 49 9 42 12 38C16 33 22 36 26 42C31 49 31 56 27 60C23 64 16 61 12 54Z M31 33C28 23 31 12 37 10C45 8 50 19 49 30C49 39 46 44 41 44C36 44 33 40 31 33Z M53 30C53 19 58 9 65 10C73 12 74 23 71 33C68 41 64 46 59 44C54 42 53 37 53 30Z M76 42C81 35 87 34 91 39C95 45 92 54 86 59C80 64 73 62 72 56C71 52 73 47 76 42Z M26 74C31 67 34 64 40 55C46 46 55 47 61 55C68 65 73 67 77 74C84 85 76 94 66 92C60 91 55 87 51 87C44 87 39 93 31 92C23 91 20 83 26 74Z';
const COMPASS = 'M50 1 L59 39 99 50 59 61 50 99 41 61 1 50 41 39Z M50 18L50 50 43 42Z M50 50L81 50 57 43Z M50 50L50 82 57 58Z M50 50L18 50 43 57Z';
const STAR = (x: number, y: number, r: number, fill: string) =>
  `<path d="M${x} ${y - r}L${x + r * 0.3} ${y - r * 0.3} ${x + r} ${y} ${x + r * 0.3} ${y + r * 0.3} ${x} ${y + r} ${x - r * 0.3} ${y + r * 0.3} ${x - r} ${y} ${x - r * 0.3} ${y - r * 0.3}Z" fill="${fill}"/>`;

const BLEED = 1;
let uid = 0;

// An SVG whose user units are millimetres, 0..w × 0..h being the cut area.
function sticker(x: number, y: number, w: number, h: number, inner: string, cls = '') {
  const W = w + 2 * BLEED, H = h + 2 * BLEED;
  return `<svg class="stk ${cls}" style="left:${x - BLEED}mm;top:${y - BLEED}mm" xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="${-BLEED} ${-BLEED} ${W} ${H}">${inner}</svg>`;
}
const guideRect = (w: number, h: number) => `<rect width="${w}" height="${h}" fill="none" stroke="${C.guide}" stroke-width=".14" stroke-dasharray="1 .8"/>`;
const guideCircle = (c: number, stroke = C.guide) => `<circle cx="${c}" cy="${c}" r="${c}" fill="none" stroke="${stroke}" stroke-width=".14" stroke-dasharray="1 .8"/>`;

// Text along the top of a circle (reads clockwise) or the bottom (reads left to right, upright).
export function arcText(c: number, r: number, where: 'top' | 'bottom', text: string, attrs: string) {
  const id = `arc${++uid}`;
  const d = where === 'top' ? `M${c - r} ${c} A${r} ${r} 0 0 1 ${c + r} ${c}` : `M${c - r} ${c} A${r} ${r} 0 0 0 ${c + r} ${c}`;
  return `<defs><path id="${id}" d="${d}"/></defs><text ${attrs}><textPath href="#${id}" startOffset="50%" text-anchor="middle">${esc(text)}</textPath></text>`;
}

// Rough size so capitals in Cormorant bold fill an arc of `len` mm.
export const capsFit = (text: string, len: number, ls: number, max: number) => Math.min(max, (len / text.length - ls) / 0.68);

function banner(x: number, y: number) {
  const w = 95, h = 24, id = `stripe${++uid}`;
  return sticker(x, y, w, h,
    `<defs><pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="${C.cream}"/><rect width="1.7" height="6" fill="${C.esp}"/><rect x="3" width="1.7" height="6" fill="${C.gold}"/></pattern></defs>` +
    `<rect x="-1" y="-1" width="${w + 2}" height="${h + 2}" fill="url(#${id})"/>` +
    `<rect x="3.3" y="3.3" width="${w - 6.6}" height="${h - 6.6}" rx="1.2" fill="${C.cream}" stroke="${C.gold}" stroke-width=".35"/>` +
    `<path d="${PAW}" transform="translate(7.4 7.4) scale(.092)" fill="${C.esp}"/>` +
    `<path d="${PAW}" transform="translate(${w - 7.4} 7.4) scale(-.092 .092)" fill="${C.esp}"/>` +
    `<text x="${w / 2}" y="12.9" text-anchor="middle" font-family="Cormorant" font-weight="700" font-size="7" letter-spacing=".9" fill="${C.esp}">BY PIP’S POST</text>` +
    `<text x="${w / 2}" y="17.7" text-anchor="middle" font-family="Special" font-size="2.45" letter-spacing=".2" fill="${C.gi}">LOST EXPLORER SOCIETY · LANTERN POINT</text>` +
    guideRect(w, h));
}

function badge(x: number, y: number, from: string, centre: string) {
  const d = 38.1, c = d / 2;
  const top = `FROM ${from}`.toUpperCase();
  const fsTop = capsFit(top, 37, 0.32, 3.2);
  const fsMid = Math.min(2.4, 17 / (centre.length * 0.6));
  return sticker(x, y, d, d,
    `<circle cx="${c}" cy="${c}" r="${c + 1}" fill="${C.cream}"/>` +
    `<circle cx="${c}" cy="${c}" r="17.5" fill="none" stroke="${C.esp}" stroke-width=".7"/>` +
    `<circle cx="${c}" cy="${c}" r="16.7" fill="none" stroke="${C.esp}" stroke-width=".22"/>` +
    `<circle cx="${c}" cy="${c}" r="10.7" fill="none" stroke="${C.esp}" stroke-width=".35"/>` +
    arcText(c, 13.7, 'top', top, `font-family="Cormorant" font-weight="700" font-size="${fsTop.toFixed(2)}" letter-spacing=".32" fill="${C.esp}"`) +
    arcText(c, 15.7, 'bottom', 'VIA PIP’S POST', `font-family="Cormorant" font-weight="700" font-size="2.7" letter-spacing=".45" fill="${C.esp}"`) +
    STAR(c - 14.7, c, 0.9, C.gold) + STAR(c + 14.7, c, 0.9, C.gold) +
    `<path d="${COMPASS}" transform="translate(${c - 4.6} ${c - 8.6}) scale(.092)" fill="${C.gold}"/>` +
    `<text x="${c}" y="${c + 6.1}" text-anchor="middle" font-family="Special" font-size="${fsMid.toFixed(2)}" fill="${C.esp}">${esc(centre.toUpperCase())}</text>` +
    guideCircle(c));
}

function paw(x: number, y: number) {
  const d = 25.4, c = d / 2;
  return sticker(x, y, d, d,
    `<circle cx="${c}" cy="${c}" r="${c + 1}" fill="${C.esp}"/>` +
    `<circle cx="${c}" cy="${c}" r="11.4" fill="none" stroke="${C.gold}" stroke-width=".45"/>` +
    `<circle cx="${c}" cy="${c}" r="10.6" fill="none" stroke="${C.gold}" stroke-width=".18"/>` +
    `<path d="${PAW}" transform="translate(${c - 6.9} ${c - 7.2}) scale(.138)" fill="${C.cream}"/>` +
    guideCircle(c, '#8a7458'));
}

function seal(x: number, y: number, name: string, no: string) {
  const d = 50.8, c = d / 2;
  const nm = name || 'Explorer';
  const fsName = Math.min(8.2, 28 / (nm.length * 0.5));
  return sticker(x, y, d, d,
    `<circle cx="${c}" cy="${c}" r="${c + 1}" fill="${C.esp}"/>` +
    `<circle cx="${c}" cy="${c}" r="24" fill="none" stroke="${C.gold}" stroke-width=".55"/>` +
    `<circle cx="${c}" cy="${c}" r="23.1" fill="none" stroke="${C.gold}" stroke-width=".2"/>` +
    `<circle cx="${c}" cy="${c}" r="16.3" fill="none" stroke="${C.gold}" stroke-width=".35"/>` +
    arcText(c, 18.7, 'top', 'TOP SECRET', `font-family="Cormorant" font-weight="700" font-size="4.2" letter-spacing=".8" fill="${C.light}"`) +
    arcText(c, 20.7, 'bottom', 'FOR EXPLORER’S EYES ONLY', `font-family="Cormorant" font-weight="700" font-size="2.65" letter-spacing=".42" fill="${C.light}"`) +
    STAR(c - 19.7, c, 1.1, C.gold) + STAR(c + 19.7, c, 1.1, C.gold) +
    `<text x="${c}" y="${c - 5.4}" text-anchor="middle" font-family="Cormorant" font-weight="700" font-size="2.3" letter-spacing=".7" fill="${C.gold}">EXPLORER</text>` +
    `<text x="${c}" y="${c + 2.6}" text-anchor="middle" font-family="Parisienne" font-size="${fsName.toFixed(2)}" fill="${C.light}">${esc(nm)}</text>` +
    (no ? `<text x="${c}" y="${c + 9}" text-anchor="middle" font-family="Special" font-size="2.3" fill="${C.gold}">Nº ${esc(no)}</text>` : STAR(c, c + 8.2, 0.9, C.gold)) +
    guideCircle(c, '#8a7458'));
}

function stamp(x: number, y: number) {
  const w = 32, h = 40, step = 2.4, r = 0.95;
  const bx = 1.6, by = 1.6, bw = w - 3.2, bh = h - 3.2;
  let holes = '';
  for (let px = bx; px <= bx + bw + 0.01; px += bw / Math.round(bw / step)) holes += `<circle cx="${px.toFixed(2)}" cy="${by}" r="${r}"/><circle cx="${px.toFixed(2)}" cy="${by + bh}" r="${r}"/>`;
  for (let py = by; py <= by + bh + 0.01; py += bh / Math.round(bh / step)) holes += `<circle cx="${bx}" cy="${py.toFixed(2)}" r="${r}"/><circle cx="${bx + bw}" cy="${py.toFixed(2)}" r="${r}"/>`;
  return sticker(x, y, w, h,
    `<rect x="-1" y="-1" width="${w + 2}" height="${h + 2}" fill="#fff"/>` +
    `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="${C.body}"/><g fill="#fff">${holes}</g>` +
    `<rect x="3.6" y="3.6" width="${w - 7.2}" height="${h - 7.2}" fill="${C.cream}" stroke="${C.gold}" stroke-width=".3"/>` +
    `<text x="${w / 2}" y="7.6" text-anchor="middle" font-family="Cormorant" font-weight="700" font-size="2.3" letter-spacing=".32" fill="${C.esp}">LOST EXPLORER</text>` +
    `<text x="${w / 2}" y="10.2" text-anchor="middle" font-family="Cormorant" font-weight="700" font-size="2.3" letter-spacing=".32" fill="${C.esp}">SOCIETY</text>` +
    `<image href="/brand/tower.png" x="5" y="11.2" width="22" height="15.5" preserveAspectRatio="xMidYMid meet"/>` +
    `<text x="${w / 2}" y="30.4" text-anchor="middle" font-family="Cormorant" font-weight="700" font-size="2.35" letter-spacing=".3" fill="${C.esp}">LANTERN POINT</text>` +
    `<text x="${w / 2}" y="33.6" text-anchor="middle" font-family="Special" font-size="1.95" fill="${C.gi}">EST. 1872</text>` +
    guideRect(w, h));
}

function careStrip(x: number, y: number, post: string) {
  const w = 90, h = 16;
  return sticker(x, y, w, h,
    `<rect x="-1" y="-1" width="${w + 2}" height="${h + 2}" fill="${C.cream}"/>` +
    `<rect x="1.3" y="1.3" width="${w - 2.6}" height="${h - 2.6}" rx="1" fill="none" stroke="${C.esp}" stroke-width=".5"/>` +
    `<rect x="2.3" y="2.3" width="${w - 4.6}" height="${h - 4.6}" rx=".6" fill="none" stroke="${C.gold}" stroke-width=".22"/>` +
    `<path d="${COMPASS}" transform="translate(4.4 4.1) scale(.078)" fill="${C.gold}"/>` +
    `<path d="${COMPASS}" transform="translate(${w - 4.4 - 7.8} 4.1) scale(.078)" fill="${C.gold}"/>` +
    `<text x="${w / 2}" y="8.3" text-anchor="middle" font-family="Cormorant" font-weight="700" font-size="4.4" letter-spacing="1.1" fill="${C.esp}">HANDLE WITH CARE</text>` +
    `<text x="${w / 2}" y="12.2" text-anchor="middle" font-family="Special" font-size="2.25" fill="${C.gi}">${esc(curly(post))}</text>` +
    guideRect(w, h));
}

// One envelope's set, laid out in a 210 × 99 mm band (three bands per A4 sheet).
function kit(r: Recipient | null, pack: Pack) {
  const s = pack.stickers ?? { from: 'Lantern Point', centre: 'Lost Explorer Society', post: "Explorer's post inside · Please don't bend" };
  const who = [r?.name || 'Sample', s.centre, r?.order_number].filter(Boolean).join(' · ');
  return `<div class="kit">` +
    `<div class="lab" style="left:6mm;top:3.2mm">Front · left half, clear of the stamp and address</div>` +
    `<div class="lab" style="left:108mm;top:3.2mm">Back</div>` +
    banner(6, 9) + badge(8, 40, s.from, s.centre) + paw(60, 46.5) +
    seal(108, 9, r?.name ?? '', r?.explorer_no_str ?? '') + stamp(168, 9) + careStrip(108, 68, s.post) +
    `<div class="lab who" style="left:6mm;top:89mm">${esc(who)}</div>` +
    `</div>`;
}

export function stickerPages(people: (Recipient | null)[], pack: Pack): string[] {
  const pages: string[] = [];
  for (let i = 0; i < people.length; i += 3) pages.push(people.slice(i, i + 3).map((r) => kit(r, pack)).join(''));
  return pages;
}
