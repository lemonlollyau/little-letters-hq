import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Recipient } from '../runs';
import { arcText, capsFit } from './stickers';
import { ICONS, PIECE, pieceSVG } from './greatmap';

// Print pieces that go in the main packs alongside the letters:
// the Great Map chart (A3), map pieces, passport stamp + Society stickers, and the
// Founding Explorer button badge. Each function returns the inner HTML of whole pages.

const esc = (x: unknown) => String(x ?? '').replace(/[&<>"']/g, (s) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[s]!);
const K = { esp: '#4A3527', gold: '#D1AE68', gi: '#7E6129', cream: '#fbf6ea', light: '#F3D79B', guide: '#a99a86', ink: '#5b4332' };

let crestInner: string | null = null;
function crest(cx: number, cy: number, d: number, color: string) {
  if (!crestInner) {
    const raw = readFileSync(path.join(process.cwd(), 'public', 'brand', 'crest.svg'), 'utf8');
    crestInner = raw.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  }
  return `<g transform="translate(${cx - d / 2} ${cy - d / 2}) scale(${d / 100})">${crestInner.replace(/#7E6129/gi, color)}</g>`;
}
const circleGuide = (c: number, r: number, stroke = K.guide) => `<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${stroke}" stroke-width=".14" stroke-dasharray="1 .8"/>`;
const svgAt = (x: number, y: number, w: number, h: number, vb: string, inner: string) =>
  `<svg class="stk" style="left:${x}mm;top:${y}mm" xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="${vb}">${inner}</svg>`;

// ---------- Great Map chart: A3 landscape, 12 numbered spaces, one per child ----------
export const CHART = { w: 420, h: 297, gx: 14, gy: 44 };

export function mapChart(r: Recipient | null) {
  const { w, h, gx, gy } = CHART;
  const pw = PIECE.w, ph = PIECE.h;
  let spaces = '';
  for (let n = 1; n <= 12; n++) {
    const x = gx + ((n - 1) % 4) * pw, y = gy + Math.floor((n - 1) / 4) * ph;
    spaces += `<rect x="${x + .6}" y="${y + .6}" width="${pw - 1.2}" height="${ph - 1.2}" fill="#f6eedd" stroke="#b39a74" stroke-width=".35" stroke-dasharray="1.8 1.4"/>` +
      `<text x="${x + pw / 2}" y="${y + ph / 2 + 9}" text-anchor="middle" font-family="Cormorant" font-weight="700" font-size="27" fill="#b39a74" opacity=".32">${n}</text>`;
  }
  const gw = pw * 4, gh = ph * 3;
  // Wren's compass at each outer corner of the grid: the Month 10 overlay uses the same marks.
  const corners = [[gx - 4.2, gy - 4.2], [gx + gw + 4.2, gy - 4.2], [gx - 4.2, gy + gh + 4.2], [gx + gw + 4.2, gy + gh + 4.2]].map(([x, y]) => ICONS.compass(x, y, 0.6, K.esp)).join('');
  const how = ['Stick each map piece in its numbered', 'space as you find it. Twelve pieces,', 'one map. A true explorer never gives up.'];
  const name = r?.name ? `Collected by Explorer ${esc(r.name)}` : 'Collected by Explorer ____________';
  const no = r?.explorer_no_str ? ` · Nº ${esc(r.explorer_no_str)}` : '';
  const art =
    `<rect width="${w}" height="${h}" fill="${K.cream}"/>` +
    `<rect x="5" y="5" width="${w - 10}" height="${h - 10}" fill="none" stroke="${K.esp}" stroke-width=".6"/><rect x="6.2" y="6.2" width="${w - 12.4}" height="${h - 12.4}" fill="none" stroke="${K.gold}" stroke-width=".3"/>` +
    crest(34, 25.5, 24, K.gi) +
    `<text x="${w / 2}" y="25" text-anchor="middle" font-family="Cormorant" font-weight="700" font-size="13" letter-spacing="2.4" fill="${K.esp}">THE GREAT MAP</text>` +
    `<text x="${w / 2}" y="35.2" text-anchor="middle" font-family="Parisienne" font-size="6.6" fill="${K.gi}">${name}${no}</text>` +
    how.map((t, i) => `<text x="${w - 16}" y="${21 + i * 5.2}" text-anchor="end" font-family="Lora" font-size="3.5" fill="${K.esp}"${i === 2 ? ' font-style="italic"' : ''}>${t}</text>`).join('') +
    spaces + corners +
    `<text x="${w / 2}" y="${h - 9.8}" text-anchor="middle" font-family="Cormorant" font-weight="700" font-size="3.4" letter-spacing="1.1" fill="${K.gi}">LOST EXPLORER SOCIETY · LANTERN POINT · EST. 1872</text>` +
    // fold marks for folding A3 to A4
    `<path d="M${w / 2} 1.5 L${w / 2} 4.4 M${w / 2} ${h - 1.5} L${w / 2} ${h - 4.4}" stroke="${K.guide}" stroke-width=".3"/>`;
  return `<svg class="chart" xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}">${art}</svg>`;
}

// ---------- Map pieces: 4 per A4 landscape, 1 mm bleed, crop marks ----------
export function mapPiecePages(pieces: number[]) {
  const pages: string[] = [];
  const B = 1, gap = 12;
  const W = 297, H = 210, pw = PIECE.w, ph = PIECE.h;
  const x0 = (W - 2 * pw - gap) / 2, y0 = (H - 2 * ph - gap) / 2;
  for (let i = 0; i < pieces.length; i += 4) {
    let inner = '';
    pieces.slice(i, i + 4).forEach((n, k) => {
      const x = x0 + (k % 2) * (pw + gap), y = y0 + Math.floor(k / 2) * (ph + gap);
      inner += `<div class="piece" style="left:${x - B}mm;top:${y - B}mm">${pieceSVG(n, B)}</div>`;
      // crop marks just outside the bleed at each trim corner
      const m = (cx: number, cy: number, dx: number, dy: number) =>
        `<line x1="${cx + dx * (B + 1)}" y1="${cy}" x2="${cx + dx * (B + 4.5)}" y2="${cy}"/><line x1="${cx}" y1="${cy + dy * (B + 1)}" x2="${cx}" y2="${cy + dy * (B + 4.5)}"/>`;
      inner += `<svg class="crops" style="left:0;top:0" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}"><g stroke="#000" stroke-width=".18">${m(x, y, -1, -1)}${m(x + pw, y, 1, -1)}${m(x, y + ph, -1, 1)}${m(x + pw, y + ph, 1, 1)}</g></svg>`;
    });
    pages.push(inner);
  }
  return pages;
}

// ---------- Passport stamp (rubber-stamp look) and Society sticker: 2" circles ----------
export type StampInfo = { place: string; skill: string; chapter: string; icon: string; ink: string };
const D2 = 50.8; // 2-inch punch

function stampSticker(x: number, y: number, s: StampInfo) {
  const c = D2 / 2, B = 1, ink = s.ink;
  const top = s.place.toUpperCase();
  const icon = ICONS[s.icon] ?? ICONS.compass;
  const iconSvg = s.icon === 'compass' || !ICONS[s.icon] ? ICONS.compass(c, c - 5, 0.9, ink) : icon(c, c + 1, 0.55, ink);
  const inner =
    `<circle cx="${c}" cy="${c}" r="${c + B}" fill="${K.cream}"/>` +
    `<g opacity=".93"><circle cx="${c}" cy="${c}" r="22.6" fill="none" stroke="${ink}" stroke-width="1.1"/><circle cx="${c}" cy="${c}" r="21.1" fill="none" stroke="${ink}" stroke-width=".35"/>` +
    arcText(c, 16.9, 'top', top, `font-family="Cormorant" font-weight="700" font-size="${capsFit(top, 34, .45, 4.1).toFixed(2)}" letter-spacing=".45" fill="${ink}"`) +
    arcText(c, 18.7, 'bottom', 'LOST EXPLORER SOCIETY', `font-family="Cormorant" font-weight="700" font-size="2.4" letter-spacing=".35" fill="${ink}"`) +
    ICONS.star(c - 18, c, 0.9, ink) + ICONS.star(c + 18, c, 0.9, ink) +
    iconSvg +
    `<rect x="${c - 13}" y="${c + 2.4}" width="26" height="6" fill="${K.cream}" stroke="${ink}" stroke-width=".55"/>` +
    `<text x="${c}" y="${c + 6.6}" text-anchor="middle" font-family="Cormorant" font-weight="700" font-size="${Math.min(3.2, 20.5 / (s.skill.length * 0.7)).toFixed(2)}" letter-spacing=".25" fill="${ink}">${esc(s.skill.toUpperCase())}</text>` +
    `<text x="${c}" y="${c + 12.2}" text-anchor="middle" font-family="Special" font-size="2.2" fill="${ink}">${esc(s.chapter.toUpperCase())}</text></g>` +
    circleGuide(c, c);
  return svgAt(x - B, y - B, D2 + 2 * B, D2 + 2 * B, `${-B} ${-B} ${D2 + 2 * B} ${D2 + 2 * B}`, inner);
}

function societySticker(x: number, y: number) {
  const c = D2 / 2, B = 1;
  const inner =
    `<circle cx="${c}" cy="${c}" r="${c + B}" fill="${K.esp}"/>` +
    `<circle cx="${c}" cy="${c}" r="23.6" fill="none" stroke="${K.gold}" stroke-width=".5"/>` +
    crest(c, c, 44, K.light) +
    circleGuide(c, c, '#8a7458');
  return svgAt(x - B, y - B, D2 + 2 * B, D2 + 2 * B, `${-B} ${-B} ${D2 + 2 * B} ${D2 + 2 * B}`, inner);
}

// 6 children per A4: rows 1–2 passport stamps, rows 3–4 Society stickers.
export function stampStickerPages(stamp: StampInfo, n: number) {
  const pages: string[] = [];
  const pitchX = 62, pitchY = 64, x0 = (210 - (2 * pitchX + D2)) / 2, y0 = 22;
  for (let i = 0; i < n; i += 6) {
    const k = Math.min(6, n - i);
    let inner = `<div class="lab" style="left:${x0}mm;top:${y0 - 8}mm">Passport stamp · ${esc(stamp.place)} · goes on that month's stamp page</div>` +
      `<div class="lab" style="left:${x0}mm;top:${y0 + 2 * pitchY - 8}mm">Lost Explorer Society sticker</div>`;
    for (let j = 0; j < k; j++) {
      const x = x0 + (j % 3) * pitchX, y = y0 + Math.floor(j / 3) * pitchY;
      inner += stampSticker(x, y, stamp) + societySticker(x, y + 2 * pitchY);
    }
    pages.push(inner);
  }
  return pages;
}

// ---------- Founding Explorer button badge: 58 mm face, artwork with bleed to 62 mm ----------
export const BADGE = { face: 58, cut: 62 };

function badge(x: number, y: number, r: Recipient | null) {
  const cut = BADGE.cut, c = cut / 2, B = 0.6;
  const no = r?.explorer_no_str ?? '';
  const centre = no
    ? ICONS.compass(c, c - 7.6, 0.72, K.gold) +
      `<text x="${c}" y="${c + 4.2}" text-anchor="middle" font-family="Cormorant" font-weight="700" font-size="9.4" fill="${K.light}">Nº ${esc(no)}</text>` +
      `<text x="${c}" y="${c + 9.6}" text-anchor="middle" font-family="Cormorant" font-weight="700" font-size="2.6" letter-spacing="1" fill="${K.gold}">· 2026 ·</text>`
    : ICONS.compass(c, c, 1.5, K.gold);
  const inner =
    `<circle cx="${c}" cy="${c}" r="${c + B}" fill="${K.esp}"/>` +
    `<circle cx="${c}" cy="${c}" r="24.4" fill="none" stroke="${K.gold}" stroke-width=".6"/><circle cx="${c}" cy="${c}" r="23.4" fill="none" stroke="${K.gold}" stroke-width=".22"/>` +
    `<circle cx="${c}" cy="${c}" r="14.6" fill="none" stroke="${K.gold}" stroke-width=".35"/>` +
    arcText(c, 18.5, 'top', 'FOUNDING EXPLORER', `font-family="Cormorant" font-weight="700" font-size="3.7" letter-spacing=".45" fill="${K.light}"`) +
    arcText(c, 20.2, 'bottom', 'LOST EXPLORER SOCIETY', `font-family="Cormorant" font-weight="700" font-size="2.7" letter-spacing=".5" fill="${K.light}"`) +
    ICONS.star(c - 20, c, 1, K.gold) + ICONS.star(c + 20, c, 1, K.gold) +
    centre +
    circleGuide(c, cut / 2, '#8a7458');
  return svgAt(x - B, y - B, cut + 2 * B, cut + 2 * B, `${-B} ${-B} ${cut + 2 * B} ${cut + 2 * B}`, inner);
}

// 12 badges per A4 (3 × 4), in run order.
export function badgePages(people: (Recipient | null)[]) {
  const pages: string[] = [];
  const pitchX = 66, pitchY = 68, x0 = (210 - (2 * pitchX + BADGE.cut)) / 2, y0 = 16;
  for (let i = 0; i < people.length; i += 12) {
    let inner = '';
    people.slice(i, i + 12).forEach((r, j) => {
      const x = x0 + (j % 3) * pitchX, y = y0 + Math.floor(j / 3) * pitchY;
      inner += badge(x, y, r) + `<div class="lab who" style="left:${x}mm;top:${y + BADGE.cut + 1.4}mm">${esc([r?.name, r?.order_number].filter(Boolean).join(' · '))}</div>`;
    });
    pages.push(inner);
  }
  return pages;
}

