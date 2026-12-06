import { readFileSync } from 'node:fs';
import path from 'node:path';

// Lantern Point Christmas ornament for the xTool M2 (from the Name Maker).
// 51.52 × 70 mm, 3 mm ply. Black = engrave, red = cut. The name is set as outlines in the
// script lettering so xTool needs no fonts. Template viewBox is 1154 × 1568 units.
const DIR = path.join(process.cwd(), 'lib', 'laser');
let cache: { orn: string; glyphs: Record<string, [string, number[], number]> } | null = null;

function load() {
  if (!cache) {
    cache = {
      orn: readFileSync(path.join(DIR, 'lantern-point-ornament.svg'), 'utf8'),
      glyphs: JSON.parse(readFileSync(path.join(DIR, 'lantern-point-glyphs.json'), 'utf8')),
    };
  }
  return cache;
}

export const ORNAMENT_MM = { w: 51.517857, h: 70 };
const UNITS = { w: 1154, h: 1568 };

export function ornamentNameError(name: string): string | null {
  const { glyphs } = load();
  const chars = [...name.trim().normalize('NFC')];
  const bad = chars.filter((c) => !glyphs[c]);
  if (bad.length) return `"${name}" has characters the ornament lettering can't do (${[...new Set(bad)].join(' ')}). Make this one by hand in xTool.`;
  try { namePaths(name); } catch (e: any) { return e.message; }
  return null;
}

function namePaths(name: string) {
  const { glyphs } = load();
  const chars = [...name.trim().normalize('NFC')].map((c) => glyphs[c]);
  if (!chars.length) return '';
  if (chars.some((g) => !g)) throw new Error(`"${name}" has characters outside the ornament lettering.`);
  let x = 0, L = Infinity, R = -Infinity, T = -Infinity, B = Infinity;
  const placed = chars.map(([p, b, w]) => {
    const dx = x; x += w;
    if (p) { L = Math.min(L, dx + b[0]); R = Math.max(R, dx + b[2]); T = Math.max(T, b[3]); B = Math.min(B, b[1]); }
    return [dx, p] as const;
  });
  const s = Math.min(716 / (R - L), 110 / (T - B), 0.0715);
  if (s < 0.032) throw new Error(`"${name}" is too long for the ornament scroll. Use a shorter first name.`);
  const y = 1204 + ((B + T) * s) / 2;
  return placed.map(([dx, p]) => p ? `<path fill="#000000" transform="translate(${(561 + (dx - (R + L) / 2) * s).toFixed(4)} ${y.toFixed(4)}) scale(${s.toFixed(7)} ${(-s).toFixed(7)})" d="${p}"/>` : '').join('');
}

export function ornamentSVG(name: string) {
  return load().orn.replace('<!--NAME-->', namePaths(name));
}

// Several ornaments on one sheet for the xTool bed. Each ornament keeps its engrave (black)
// and cut (red) layers. Returns one SVG per sheet.
export function ornamentSheets(names: string[], opts: { width?: number; height?: number; gap?: number } = {}) {
  const W = opts.width ?? 300, H = opts.height ?? 300, gap = opts.gap ?? 4;
  const cols = Math.max(1, Math.floor((W + gap) / (ORNAMENT_MM.w + gap)));
  const rows = Math.max(1, Math.floor((H + gap) / (ORNAMENT_MM.h + gap)));
  const per = cols * rows;
  const scale = ORNAMENT_MM.w / UNITS.w;
  const sheets: string[] = [];
  for (let i = 0; i < names.length; i += per) {
    const group = names.slice(i, i + per);
    const items = group.map((n, k) => {
      const svg = ornamentSVG(n);
      const inner = svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')
        .replace(/id="([^"]+)"/g, (_m, id) => `id="${id}-${i + k + 1}"`);
      const cx = (k % cols) * (ORNAMENT_MM.w + gap);
      const cy = Math.floor(k / cols) * (ORNAMENT_MM.h + gap);
      return `<g id="ornament-${i + k + 1}-${n.replace(/[^\p{L}\p{N}]+/gu, '-')}" transform="translate(${cx.toFixed(3)} ${cy.toFixed(3)}) scale(${scale.toFixed(7)})">${inner}</g>`;
    }).join('\n');
    const usedW = Math.min(group.length, cols) * (ORNAMENT_MM.w + gap) - gap;
    const usedH = Math.ceil(group.length / cols) * (ORNAMENT_MM.h + gap) - gap;
    sheets.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${usedW.toFixed(3)}mm" height="${usedH.toFixed(3)}mm" viewBox="0 0 ${usedW.toFixed(3)} ${usedH.toFixed(3)}">\n${items}\n</svg>`);
  }
  return { sheets, perSheet: per, cols, rows };
}
