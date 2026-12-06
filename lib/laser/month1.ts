import { readFileSync } from 'node:fs';
import path from 'node:path';
import { textPaths, missingGlyphs } from './text';

// Month 1 wooden pieces for the xTool: the personalised membership card and the Codebreaker
// bookmark. Drawn in millimetres. Black = engrave (filled shapes and score lines), red = cut.
// Both are sized for 2–3 mm basswood or ply.

const ENGRAVE = '#000000';
const CUT = '#FF0000';
const COMPASS = 'M50 1 L59 39 99 50 59 61 50 99 41 61 1 50 41 39Z M50 18L50 50 43 42Z M50 50L81 50 57 43Z M50 50L50 82 57 58Z M50 50L18 50 43 57Z';
const PAW = 'M12 54C8 49 9 42 12 38C16 33 22 36 26 42C31 49 31 56 27 60C23 64 16 61 12 54Z M31 33C28 23 31 12 37 10C45 8 50 19 49 30C49 39 46 44 41 44C36 44 33 40 31 33Z M53 30C53 19 58 9 65 10C73 12 74 23 71 33C68 41 64 46 59 44C54 42 53 37 53 30Z M76 42C81 35 87 34 91 39C95 45 92 54 86 59C80 64 73 62 72 56C71 52 73 47 76 42Z M26 74C31 67 34 64 40 55C46 46 55 47 61 55C68 65 73 67 77 74C84 85 76 94 66 92C60 91 55 87 51 87C44 87 39 93 31 92C23 91 20 83 26 74Z';

let crestInner: string | null = null;
// The Society crest (public/brand/crest.svg, 100 × 100 units) in engrave black, placed by centre and diameter.
function crest(cx: number, cy: number, d: number) {
  if (!crestInner) {
    const raw = readFileSync(path.join(process.cwd(), 'public', 'brand', 'crest.svg'), 'utf8');
    crestInner = raw.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/#7E6129/gi, ENGRAVE).replace(/#[0-9a-f]{6}/gi, ENGRAVE);
  }
  const s = d / 100;
  return `<g transform="translate(${(cx - d / 2).toFixed(3)} ${(cy - d / 2).toFixed(3)}) scale(${s.toFixed(5)})">${crestInner}</g>`;
}
const compass = (cx: number, cy: number, d: number) =>
  `<g transform="translate(${cx - d / 2} ${cy - d / 2}) scale(${d / 100})"><path d="${COMPASS}" fill="${ENGRAVE}" fill-rule="evenodd"/><circle cx="50" cy="50" r="27" fill="none" stroke="${ENGRAVE}" stroke-width="5"/></g>`;
const paw = (cx: number, cy: number, d: number, rot = 0) =>
  `<g transform="translate(${cx} ${cy}) rotate(${rot}) translate(${-d / 2} ${-d / 2}) scale(${d / 100})"><path d="${PAW}" fill="${ENGRAVE}"/></g>`;
const line = (x1: number, y1: number, x2: number, y2: number, w = 0.2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${ENGRAVE}" stroke-width="${w}"/>`;
const rrect = (x: number, y: number, w: number, h: number, r: number, stroke: string, sw: number) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" ry="${r}" fill="none" stroke="${stroke}" stroke-width="${sw}"/>`;

export type LaserPiece = { w: number; h: number; engrave: string; cut: string; label: string };

// ---------- Membership card: 85 × 54 mm, one per child ----------
export const CARD = { w: 85, h: 54 };

export function membershipCard(name: string, explorerNo: string): LaserPiece {
  const { w, h } = CARD;
  const cx = 59.4; // centre of the text block
  const T = (k: 'cormorant' | 'parisienne', t: string, o: any) => textPaths(k, t, o).svg;
  const engrave =
    rrect(2.4, 2.4, w - 4.8, h - 4.8, 2.4, ENGRAVE, 0.35) +
    rrect(3.4, 3.4, w - 6.8, h - 6.8, 1.8, ENGRAVE, 0.15) +
    crest(20, h / 2, 29) +
    T('cormorant', 'Lost Explorer Society', { x: cx, y: 12.6, size: 3.5, anchor: 'middle', ls: 0.42, upper: true, maxWidth: 37 }) +
    line(cx - 17, 15.4, cx + 17, 15.4, 0.18) +
    T('parisienne', 'Explorer', { x: cx, y: 22.6, size: 6.4, anchor: 'middle', maxWidth: 40 }) +
    T('parisienne', name || ' ', { x: cx, y: 33.4, size: 10.5, anchor: 'middle', maxWidth: 38 }) +
    (explorerNo ? T('cormorant', `Nº ${explorerNo}`, { x: cx, y: 41.8, size: 5.4, anchor: 'middle', ls: 0.5 }) : line(cx - 9, 41.8, cx + 9, 41.8, 0.25)) +
    T('cormorant', 'Lantern Point · Est. 1872', { x: cx, y: 47.6, size: 2.6, anchor: 'middle', ls: 0.3, upper: true, maxWidth: 40 });
  const cut = rrect(0, 0, w, h, 3.5, CUT, 0.1);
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
      (i < 12 ? line(5, y + 2.55, 21.2, y + 2.55, 0.12) + line(25, y + 2.55, 41.6, y + 2.55, 0.12) : '');
    table += `<circle cx="13" cy="${(y - 1.7).toFixed(2)}" r="0.32" fill="${ENGRAVE}"/><circle cx="33.9" cy="${(y - 1.7).toFixed(2)}" r="0.32" fill="${ENGRAVE}"/>`;
  }
  const engrave =
    rrect(2.4, 2.4, w - 4.8, h - 4.8, 2.8, ENGRAVE, 0.35) +
    crest(mid, 21.5, 17) +
    T('cormorant', 'Codebreaker', { x: mid, y: 37.4, size: 6.2, anchor: 'middle', ls: 0.55, upper: true, maxWidth: 37 }) +
    T('cormorant', 'Lost Explorer Society', { x: mid, y: 42.2, size: 2.5, anchor: 'middle', ls: 0.3, upper: true, maxWidth: 34 }) +
    line(8, 44.8, w - 8, 44.8, 0.2) +
    line(mid, 47.3, mid, top + 12 * pitch + 2, 0.15) +
    table +
    line(8, 146.6, w - 8, 146.6, 0.2) +
    T('parisienne', 'Every explorer has to', { x: mid, y: 152.6, size: 4.3, anchor: 'middle', maxWidth: 36 }) +
    T('parisienne', 'start somewhere.', { x: mid, y: 157.6, size: 4.3, anchor: 'middle', maxWidth: 36 }) +
    paw(8.6, 21.5, 4.4, -16) + paw(w - 8.6, 21.5, 4.4, 16);
  const cut = rrect(0, 0, w, h, 4, CUT, 0.1) + `<circle cx="${mid}" cy="7.6" r="2" fill="none" stroke="${CUT}" stroke-width="0.1"/>`;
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
