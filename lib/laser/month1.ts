import { readFileSync } from 'node:fs';
import path from 'node:path';
import { textPaths, missingGlyphs } from './text';

// Month 1 wooden pieces for the xTool: the personalised membership card and the Codebreaker
// bookmark. Drawn in millimetres. Black = engrave, red = cut. Both suit 2–3 mm basswood or ply.
//
// Everything in the engrave layer is a FILLED shape, never an outline: xTool treats outlined
// (stroked) paths as cut lines, which cut the crest rings and border out of the piece. So
// lines, rings and borders are drawn as thin filled shapes (at least 0.22 mm wide, so the
// fill engraving picks them up), and only the red cut layer uses outlines.

const ENGRAVE = '#000000';
const CUT = '#FF0000';
const PAW = 'M12 54C8 49 9 42 12 38C16 33 22 36 26 42C31 49 31 56 27 60C23 64 16 61 12 54Z M31 33C28 23 31 12 37 10C45 8 50 19 49 30C49 39 46 44 41 44C36 44 33 40 31 33Z M53 30C53 19 58 9 65 10C73 12 74 23 71 33C68 41 64 46 59 44C54 42 53 37 53 30Z M76 42C81 35 87 34 91 39C95 45 92 54 86 59C80 64 73 62 72 56C71 52 73 47 76 42Z M26 74C31 67 34 64 40 55C46 46 55 47 61 55C68 65 73 67 77 74C84 85 76 94 66 92C60 91 55 87 51 87C44 87 39 93 31 92C23 91 20 83 26 74Z';

const MIN_W = 0.22; // thinnest engraved line, in mm
const f3 = (n: number) => n.toFixed(3);

// A ring (annulus) as one filled shape.
function ringPath(cx: number, cy: number, r: number, w: number) {
  const ro = r + w / 2, ri = Math.max(0.01, r - w / 2);
  const circ = (rr: number) => `M${f3(cx - rr)} ${f3(cy)}A${f3(rr)} ${f3(rr)} 0 1 0 ${f3(cx + rr)} ${f3(cy)}A${f3(rr)} ${f3(rr)} 0 1 0 ${f3(cx - rr)} ${f3(cy)}Z`;
  return `<path fill="${ENGRAVE}" fill-rule="evenodd" d="${circ(ro)}${circ(ri)}"/>`;
}
// A straight line as a thin filled bar.
function bar(x1: number, y1: number, x2: number, y2: number, w: number) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1, nx = (-(y2 - y1) / len) * (w / 2), ny = ((x2 - x1) / len) * (w / 2);
  return `<path fill="${ENGRAVE}" d="M${f3(x1 + nx)} ${f3(y1 + ny)}L${f3(x2 + nx)} ${f3(y2 + ny)}L${f3(x2 - nx)} ${f3(y2 - ny)}L${f3(x1 - nx)} ${f3(y1 - ny)}Z"/>`;
}
// A rounded rectangle path (clockwise).
function rrectD(x: number, y: number, w: number, h: number, r: number) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  return `M${f3(x + r)} ${f3(y)}H${f3(x + w - r)}A${f3(r)} ${f3(r)} 0 0 1 ${f3(x + w)} ${f3(y + r)}V${f3(y + h - r)}A${f3(r)} ${f3(r)} 0 0 1 ${f3(x + w - r)} ${f3(y + h)}H${f3(x + r)}A${f3(r)} ${f3(r)} 0 0 1 ${f3(x)} ${f3(y + h - r)}V${f3(y + r)}A${f3(r)} ${f3(r)} 0 0 1 ${f3(x + r)} ${f3(y)}Z`;
}
// An engraved rounded-rectangle border of width sw, centred on the given rectangle, as one filled shape.
function rrectBorder(x: number, y: number, w: number, h: number, r: number, sw: number) {
  sw = Math.max(sw, MIN_W);
  const o = sw / 2;
  return `<path fill="${ENGRAVE}" fill-rule="evenodd" d="${rrectD(x - o, y - o, w + sw, h + sw, r + o)}${rrectD(x + o, y + o, w - sw, h - sw, Math.max(0, r - o))}"/>`;
}
// Cut outlines stay as red strokes.
const cutRect = (x: number, y: number, w: number, h: number, r: number) => `<path d="${rrectD(x, y, w, h, r)}" fill="none" stroke="${CUT}" stroke-width="0.1"/>`;

const crestCache = new Map<number, string>();
// The Society crest (public/brand/crest.svg, 100 × 100 units) in engrave black, placed by centre
// and diameter, with its outlined rings and rays turned into filled shapes.
function crest(cx: number, cy: number, d: number) {
  const s = d / 100;
  const minW = MIN_W / s; // in crest units
  const key = Math.round(minW * 1000);
  if (!crestCache.has(key)) {
    const raw = readFileSync(path.join(process.cwd(), 'public', 'brand', 'crest.svg'), 'utf8');
    let inner = raw.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/#[0-9a-f]{6}/gi, ENGRAVE);
    inner = inner.replace(/<circle\s+cx="([\d.]+)"\s+cy="([\d.]+)"\s+r="([\d.]+)"\s+fill="none"\s+stroke="[^"]+"\s+stroke-width="([\d.]+)"\s*\/>/g,
      (_m, x, y, r, w) => ringPath(+x, +y, +r, Math.max(+w, minW)));
    inner = inner.replace(/<path\s+d="M([-\d.]+)\s+([-\d.]+)l([-\d.]+)\s+([-\d.]+)"\s+stroke="[^"]+"\s+stroke-width="([\d.]+)"\s*\/>/g,
      (_m, x, y, dx, dy, w) => bar(+x, +y, +x + +dx, +y + +dy, Math.max(+w, minW)));
    if (/stroke="(?!none)/.test(inner)) throw new Error('crest.svg has an outline the laser export does not convert');
    crestCache.set(key, inner);
  }
  return `<g transform="translate(${f3(cx - d / 2)} ${f3(cy - d / 2)}) scale(${s.toFixed(5)})">${crestCache.get(key)}</g>`;
}
const paw = (cx: number, cy: number, d: number, rot = 0) =>
  `<g transform="translate(${cx} ${cy}) rotate(${rot}) translate(${-d / 2} ${-d / 2}) scale(${d / 100})"><path d="${PAW}" fill="${ENGRAVE}"/></g>`;
const line = (x1: number, y1: number, x2: number, y2: number, w = 0.25) => bar(x1, y1, x2, y2, Math.max(w, MIN_W));

export type LaserPiece = { w: number; h: number; engrave: string; cut: string; label: string };

// ---------- Membership card: 85 × 54 mm, one per child ----------
export const CARD = { w: 85, h: 54 };

export function membershipCard(name: string, explorerNo: string): LaserPiece {
  const { w, h } = CARD;
  const cx = 59.4; // centre of the text block
  const T = (k: 'cormorant' | 'parisienne', t: string, o: any) => textPaths(k, t, o).svg;
  const engrave =
    rrectBorder(2.4, 2.4, w - 4.8, h - 4.8, 2.4, 0.4) +
    rrectBorder(3.5, 3.5, w - 7, h - 7, 1.8, 0.22) +
    crest(20, h / 2, 29) +
    T('cormorant', 'Lost Explorer Society', { x: cx, y: 12.6, size: 3.5, anchor: 'middle', ls: 0.42, upper: true, maxWidth: 37 }) +
    line(cx - 17, 15.4, cx + 17, 15.4, 0.18) +
    T('parisienne', 'Explorer', { x: cx, y: 22.6, size: 6.4, anchor: 'middle', maxWidth: 40 }) +
    T('parisienne', name || ' ', { x: cx, y: 33.4, size: 10.5, anchor: 'middle', maxWidth: 38 }) +
    (explorerNo ? T('cormorant', `Nº ${explorerNo}`, { x: cx, y: 41.8, size: 5.4, anchor: 'middle', ls: 0.5 }) : line(cx - 9, 41.8, cx + 9, 41.8, 0.25)) +
    T('cormorant', 'Lantern Point · Est. 1872', { x: cx, y: 47.6, size: 2.6, anchor: 'middle', ls: 0.3, upper: true, maxWidth: 40 });
  const cut = cutRect(0, 0, w, h, 3.5);
  return { w, h, engrave, cut, label: name || 'blank' };
}

export function membershipCardProblem(name: string) {
  const bad = missingGlyphs('parisienne', name);
  return bad.length ? `"${name}" has characters the card lettering can't do (${bad.join(' ')}). Engrave this one by hand in xTool.` : null;
}

// ---------- Codebreaker bookmark: 46 × 165 mm, same for every child ----------
export const BOOKMARK = { w: 46, h: 165 };

export function codebreakerBookmark(): LaserPiece {
  const { w, h } = BOOKMARK;
  const mid = w / 2;
  const T = (k: 'cormorant' | 'parisienne', t: string, o: any) => textPaths(k, t, o).svg;
  let table = '';
  const top = 52.5, pitch = 7.35;
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (let i = 0; i < 13; i++) {
    const y = top + i * pitch;
    table +=
      T('cormorant', letters[i], { x: 7.6, y, size: 5.4, anchor: 'middle' }) +
      T('cormorant', String(i + 1), { x: 18.4, y, size: 5.4, anchor: 'middle' }) +
      T('cormorant', letters[i + 13], { x: 28.6, y, size: 5.4, anchor: 'middle' }) +
      T('cormorant', String(i + 14), { x: 39.2, y, size: 5.4, anchor: 'middle' }) +
      (i < 12 ? line(5, y + 2.55, 21.2, y + 2.55, 0.22) + line(25, y + 2.55, 41.6, y + 2.55, 0.22) : '');
    table += `<circle cx="13" cy="${(y - 1.7).toFixed(2)}" r="0.32" fill="${ENGRAVE}"/><circle cx="33.9" cy="${(y - 1.7).toFixed(2)}" r="0.32" fill="${ENGRAVE}"/>`;
  }
  const engrave =
    rrectBorder(2.4, 2.4, w - 4.8, h - 4.8, 2.8, 0.4) +
    crest(mid, 21.5, 17) +
    T('cormorant', 'Codebreaker', { x: mid, y: 37.4, size: 6.2, anchor: 'middle', ls: 0.55, upper: true, maxWidth: 37 }) +
    T('cormorant', 'Lost Explorer Society', { x: mid, y: 42.2, size: 2.5, anchor: 'middle', ls: 0.3, upper: true, maxWidth: 34 }) +
    line(8, 44.8, w - 8, 44.8, 0.2) +
    line(mid, 47.3, mid, top + 12 * pitch + 2, 0.22) +
    table +
    line(8, 146.6, w - 8, 146.6, 0.2) +
    T('parisienne', 'Every explorer has to', { x: mid, y: 152.6, size: 4.3, anchor: 'middle', maxWidth: 36 }) +
    T('parisienne', 'start somewhere.', { x: mid, y: 157.6, size: 4.3, anchor: 'middle', maxWidth: 36 }) +
    paw(8.6, 21.5, 4.4, -16) + paw(w - 8.6, 21.5, 4.4, 16);
  const cut = cutRect(0, 0, w, h, 4) + `<circle cx="${mid}" cy="7.6" r="2" fill="none" stroke="${CUT}" stroke-width="0.1"/>`;
  return { w, h, engrave, cut, label: 'codebreaker' };
}

// ---------- Sheets for the xTool bed ----------
// Lays pieces out in rows on a W × H bed (mm), keeping engrave and cut layers separate.
export function laserSheets(pieces: LaserPiece[], opts: { width?: number; height?: number; gap?: number; prefix: string }) {
  if (!pieces.length) return { sheets: [] as string[], perSheet: 0 };
  const W = opts.width ?? 300, H = opts.height ?? 300, gap = opts.gap ?? 4;
  const { w, h } = pieces[0];
  const cols = Math.max(1, Math.floor((W + gap) / (w + gap)));
  const rows = Math.max(1, Math.floor((H + gap) / (h + gap)));
  const per = cols * rows;
  const sheets: string[] = [];
  for (let i = 0; i < pieces.length; i += per) {
    const group = pieces.slice(i, i + per);
    const placed = group.map((p, k) => {
      const x = (k % cols) * (w + gap), y = Math.floor(k / cols) * (h + gap);
      const id = `${opts.prefix}-${i + k + 1}-${p.label.replace(/[^\p{L}\p{N}]+/gu, '-')}`;
      return { e: `<g id="${id}-engrave" transform="translate(${x} ${y})">${p.engrave}</g>`, c: `<g id="${id}-cut" transform="translate(${x} ${y})">${p.cut}</g>` };
    });
    const usedW = Math.min(group.length, cols) * (w + gap) - gap;
    const usedH = Math.ceil(group.length / cols) * (h + gap) - gap;
    sheets.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${usedW}mm" height="${usedH}mm" viewBox="0 0 ${usedW} ${usedH}">\n<g id="ENGRAVE-BLACK">${placed.map((p) => p.e).join('\n')}</g>\n<g id="CUT-RED">${placed.map((p) => p.c).join('\n')}</g>\n</svg>`);
  }
  return { sheets, perSheet: per };
}

// One piece on its own (for single files and previews).
export function pieceSVG(p: LaserPiece) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${p.w}mm" height="${p.h}mm" viewBox="0 0 ${p.w} ${p.h}">\n<g id="ENGRAVE-BLACK">${p.engrave}</g>\n<g id="CUT-RED">${p.cut}</g>\n</svg>`;
}
