import { readFileSync } from 'node:fs';
import path from 'node:path';

// Text as outlines for laser files (xTool needs no fonts). Glyph tables come from
// scripts/make-glyphs.py. Sizes and positions are in millimetres; `size` is the em size.

type Glyph = [string, number[], number];
type Font = { upm: number; asc: number; desc: number; g: Record<string, Glyph>; k: Record<string, number> };
export type FontKey = 'cormorant' | 'parisienne';

const cache: Partial<Record<FontKey, Font>> = {};
function font(key: FontKey): Font {
  if (!cache[key]) cache[key] = JSON.parse(readFileSync(path.join(process.cwd(), 'lib', 'laser', 'glyphs', `${key}.json`), 'utf8'));
  return cache[key]!;
}

const prep = (text: string, upper?: boolean) => [...(upper ? text.toUpperCase() : text).normalize('NFC').replace(/'/g, '’')];

export function missingGlyphs(key: FontKey, text: string, upper = false) {
  const f = font(key);
  return [...new Set(prep(text, upper).filter((c) => !f.g[c]))];
}

// Advance width in mm (letter spacing `ls` in mm between characters).
export function measure(key: FontKey, text: string, size: number, ls = 0, upper = false) {
  const f = font(key), s = size / f.upm, chars = prep(text, upper);
  let w = 0;
  chars.forEach((c, i) => {
    const g = f.g[c];
    if (!g) return;
    w += g[2] * s + (i < chars.length - 1 ? ls + (f.k[c + chars[i + 1]] ?? 0) * s : 0);
  });
  return w;
}

export type TextOpts = { x: number; y: number; size: number; anchor?: 'start' | 'middle' | 'end'; ls?: number; upper?: boolean; maxWidth?: number; fill?: string };

// SVG <path> elements for `text` with its baseline at y. Shrinks to fit `maxWidth`.
// Returns the markup plus the size actually used.
export function textPaths(key: FontKey, text: string, o: TextOpts) {
  const f = font(key);
  let size = o.size;
  const ls = o.ls ?? 0;
  const natural = measure(key, text, size, ls, o.upper);
  if (o.maxWidth && natural > o.maxWidth) size *= o.maxWidth / natural;
  const lsUsed = o.maxWidth && natural > o.maxWidth ? ls * (o.maxWidth / natural) : ls;
  const width = measure(key, text, size, lsUsed, o.upper);
  const s = size / f.upm;
  let x = o.x - (o.anchor === 'middle' ? width / 2 : o.anchor === 'end' ? width : 0);
  const chars = prep(text, o.upper);
  const parts: string[] = [];
  chars.forEach((c, i) => {
    const g = f.g[c];
    if (!g) return;
    if (g[0]) parts.push(`<path fill="${o.fill ?? '#000000'}" transform="translate(${x.toFixed(3)} ${o.y.toFixed(3)}) scale(${s.toFixed(6)} ${(-s).toFixed(6)})" d="${g[0]}"/>`);
    x += g[2] * s + (i < chars.length - 1 ? lsUsed + (f.k[c + chars[i + 1]] ?? 0) * s : 0);
  });
  return { svg: parts.join(''), size, width };
}

// Cap height in mm for a given em size (Cormorant capitals are about 0.63 em).
export const capHeight = (key: FontKey, size: number) => size * (key === 'cormorant' ? 0.63 : 0.7);
