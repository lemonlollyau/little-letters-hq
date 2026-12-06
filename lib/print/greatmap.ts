// The Great Map of Captain Amelia Wren: one illustration, cut into 12 pieces (4 across, 3 down).
// Every piece is cut from this same drawing, so the coastlines and the dotted routes line up
// when the child fills the chart. All 12 routes meet at the empty sea where pieces 6, 7, 10
// and 11 touch. Wren's Isle is never drawn here (it only appears on the Month 10 overlay).
//
// Units are millimetres. Pieces are 98 × 77 mm so the chart (A3) has room for a frame,
// a title and the corner marks the Month 10 overlay lines up with.

export const PIECE = { w: 98, h: 77 };
export const MAP = { w: PIECE.w * 4, h: PIECE.h * 3 };
export const CENTRE = { x: PIECE.w * 2, y: PIECE.h * 2 };

export const C = {
  sea: '#e3e6d8', ripple: '#c6cfbd', land: '#f1e4c3', ink: '#5b4332', soft: '#8c7560', route: '#9b4434',
  desert: '#e7c39a', red: '#d9a07a', snow: '#fbfaf5', ice: '#9fb2b8', forest: '#a9b08d', tree: '#7f8a63',
  grass: '#d8d6a3', water: '#a9c1c4', gold: '#b8924f', rose: '#c98d7f',
};

// ---------- Icons (shared with the passport stamps; `mono` draws them in one ink colour) ----------
type IconFn = (x: number, y: number, s: number, mono?: string) => string;
const col = (c: string, mono?: string) => mono ?? c;

export const ICONS: Record<string, IconFn> = {
  lighthouse: (x, y, s, m) => {
    // base at (x, y), about 24 units tall
    return `<g transform="translate(${x} ${y}) scale(${s})">` +
      (m ? '' : `<path d="M-9 -9 L-17 -15 M9 -9 L17 -15 M-9 -12 L-18 -12 M9 -12 L18 -12" stroke="${C.gold}" stroke-width=".6" stroke-linecap="round" opacity=".8"/>`) +
      `<path d="M-6 0 L-4 -16 L4 -16 L6 0Z" fill="${col('#fffaf0', m && 'none')}" stroke="${col(C.ink, m)}" stroke-width=".7"/>` +
      `<path d="M-5.4 -5 L5.4 -5 L5.1 -2.6 L-5.1 -2.6Z M-4.6 -11.5 L4.6 -11.5 L4.4 -9 L-4.4 -9Z" fill="${col('#b5513f', m)}"/>` +
      `<rect x="-3.4" y="-20" width="6.8" height="4" fill="${col('#f6d77d', m && 'none')}" stroke="${col(C.ink, m)}" stroke-width=".6"/>` +
      `<path d="M-4.4 -20 L0 -24 L4.4 -20Z" fill="${col(C.ink, m)}"/><path d="M-7 0 L7 0" stroke="${col(C.ink, m)}" stroke-width=".8"/>` +
      `</g>`;
  },
  mine: (x, y, s, m) => `<g transform="translate(${x} ${y}) scale(${s})">` +
    `<path d="M-14 0 C-10 -9 -4 -12 2 -12 C8 -12 12 -8 15 0Z" fill="${col('#c98a63', m && 'none')}" stroke="${col(C.ink, m)}" stroke-width=".6"/>` +
    `<path d="M-4 0 L-4 -6 C-4 -9 4 -9 4 -6 L4 0Z" fill="${col('#3d2b20', m)}"/>` +
    `<path d="M-5 0 L-5 -6.5 L5 -6.5 L5 0 M-5.6 -6.5 L5.6 -6.5" fill="none" stroke="${col('#7a5233', m)}" stroke-width=".9"/>` +
    `<path d="M6 0 L16 0" stroke="${col(C.ink, m)}" stroke-width=".5" stroke-dasharray="1 1"/></g>`,
  penguin: (x, y, s, m) => `<g transform="translate(${x} ${y}) scale(${s})">` +
    `<ellipse cx="0" cy="-6" rx="4.2" ry="6" fill="${col('#2f2a2a', m)}"/>` +
    `<ellipse cx="0.6" cy="-5.2" rx="2.6" ry="4.6" fill="${m ? 'none' : '#ffffff'}" ${m ? `stroke="${m}" stroke-width=".4"` : ''}/>` +
    `<circle cx="0.2" cy="-12.4" r="3" fill="${col('#2f2a2a', m)}"/><circle cx="1.2" cy="-12.8" r=".5" fill="${m ? '#fff' : '#fff'}"/>` +
    `<path d="M3 -12.2 L5.4 -11.6 L3 -11Z" fill="${col('#e39a3b', m)}"/>` +
    `<path d="M-1.6 0 L-3.2 .6 L-.2 .6Z M1.8 0 L.6 .6 L3.4 .6Z" fill="${col('#e39a3b', m)}"/>` +
    // the little hat
    `<path d="M-2.6 -14.6 L2.8 -14.6 L2.2 -15.4 L-2 -15.4Z" fill="${col('#b5513f', m)}"/><rect x="-1.6" y="-19" width="3.4" height="3.8" fill="${col('#b5513f', m)}"/>` +
    `<rect x="-1.6" y="-16.2" width="3.4" height=".7" fill="${col('#f6d77d', m && '#fff')}"/></g>`,
  tree: (x, y, s, m) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0 L0 -3" stroke="${col('#6b5240', m)}" stroke-width=".8"/>` +
    `<path d="M0 -10 C3.5 -10 4.5 -6.5 3.2 -4.6 C2.8 -2.6 -2.8 -2.6 -3.2 -4.6 C-4.5 -6.5 -3.5 -10 0 -10Z" fill="${col(C.tree, m && 'none')}" stroke="${col(C.ink, m)}" stroke-width=".45"/></g>`,
  pyramids: (x, y, s, m) => `<g transform="translate(${x} ${y}) scale(${s})">` +
    `<path d="M-13 0 L-6 -10 L1 0Z" fill="${col('#e4b77f', m && 'none')}" stroke="${col(C.ink, m)}" stroke-width=".6"/><path d="M-6 -10 L1 0 L-3 0Z" fill="${col('#c99a63', m)}" opacity="${m ? 1 : .8}"/>` +
    `<path d="M-2 0 L6 -13 L14 0Z" fill="${col('#e4b77f', m && 'none')}" stroke="${col(C.ink, m)}" stroke-width=".6"/><path d="M6 -13 L14 0 L9.5 0Z" fill="${col('#c99a63', m)}" opacity="${m ? 1 : .8}"/>` +
    `<path d="M12 0 L16.5 -6 L21 0Z" fill="${col('#e4b77f', m && 'none')}" stroke="${col(C.ink, m)}" stroke-width=".55"/></g>`,
  peaks: (x, y, s, m) => `<g transform="translate(${x} ${y}) scale(${s})">` +
    `<path d="M-16 0 L-7 -14 L2 0Z M-4 0 L6 -19 L16 0Z" fill="${col('#cbc6bb', m && 'none')}" stroke="${col(C.ink, m)}" stroke-width=".6" stroke-linejoin="round"/>` +
    `<path d="M-7 -14 L-9.8 -9.6 L-7.6 -10.6 L-6 -9.2 L-4.4 -10.2Z M6 -19 L2.4 -12.2 L4.8 -13.4 L6.6 -11.6 L8.4 -13.2 L9.6 -12.2Z" fill="${m ? m : '#ffffff'}" stroke="${col(C.ink, m)}" stroke-width=".35" stroke-linejoin="round"/></g>`,
  crane: (x, y, s, m) => `<g transform="translate(${x} ${y}) scale(${s})">` +
    `<path d="M-8 -2 L0 -4 L3 -11 L5 -3 L11 -6 L7 0 L2 0Z" fill="${col('#fffaf0', m && 'none')}" stroke="${col(C.ink, m)}" stroke-width=".55" stroke-linejoin="round"/>` +
    `<path d="M0 -4 L2 0 M3 -11 L2 0" stroke="${col(C.ink, m)}" stroke-width=".35"/><path d="M-8 -2 L-10 -4.5" stroke="${col(C.ink, m)}" stroke-width=".55" stroke-linecap="round"/>` +
    `<circle cx="-8.6" cy="-3.2" r=".7" fill="${col('#b5513f', m)}"/></g>`,
  volcano: (x, y, s, m) => `<g transform="translate(${x} ${y}) scale(${s})">` +
    `<path d="M-13 0 L-4 -12 L4 -12 L13 0Z" fill="${col('#a39385', m && 'none')}" stroke="${col(C.ink, m)}" stroke-width=".6" stroke-linejoin="round"/>` +
    `<path d="M-4 -12 L-2 -9 L0 -11 L2 -8.6 L4 -12Z" fill="${col('#d4573b', m)}"/>` +
    `<path d="M-1 -14 C-4 -16 -2 -19 1 -18.6 C2 -21.4 6 -21 6.4 -18 C9 -18 9 -14.6 6.4 -14.4" fill="none" stroke="${col(C.soft, m)}" stroke-width=".6" stroke-linecap="round"/></g>`,
  giraffe: (x, y, s, m) => `<g transform="translate(${x} ${y}) scale(${s})">` +
    `<path d="M-5 0 L-5 -6 M-2.6 0 L-2.6 -6 M3 0 L3 -6 M5.2 0 L5.2 -6" stroke="${col('#b07a3f', m)}" stroke-width="1" stroke-linecap="round"/>` +
    `<path d="M-6 -6 C-6 -9 6 -10 6.4 -6.4 C6.6 -5 -6 -4.6 -6 -6Z" fill="${col('#e1b46a', m && 'none')}" stroke="${col(C.ink, m)}" stroke-width=".45"/>` +
    `<path d="M4.4 -8 L7.6 -17 L9.4 -16.6 L6.4 -7.4Z" fill="${col('#e1b46a', m && 'none')}" stroke="${col(C.ink, m)}" stroke-width=".45" stroke-linejoin="round"/>` +
    `<path d="M7.2 -17.6 C8 -19 10.6 -18.8 11.6 -17.6 L9.6 -16.2Z" fill="${col('#e1b46a', m && 'none')}" stroke="${col(C.ink, m)}" stroke-width=".45"/>` +
    `<path d="M8 -18.6 L7.8 -20 M9 -18.8 L9.2 -20.2" stroke="${col(C.ink, m)}" stroke-width=".4"/>` +
    (m ? '' : `<circle cx="-2.6" cy="-7.4" r=".7" fill="#a96f35"/><circle cx="1" cy="-7.8" r=".8" fill="#a96f35"/><circle cx="3.6" cy="-6.8" r=".6" fill="#a96f35"/><circle cx="6.6" cy="-11" r=".55" fill="#a96f35"/>`) + `</g>`,
  hummingbird: (x, y, s, m) => `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${col('#8b5a3c', m)}" stroke-width=".55" stroke-linejoin="round" stroke-linecap="round">` +
    // a single continuous line, like the Nazca geoglyph
    `<path d="M-15 -1 L-4 -2 C-2 -6 1 -7 3 -6 L12 -16 L9 -5 L15 -11 L10 -2 C10 1 8 3 5 3 L6 9 L3 12 L2 6 L-1 11 L0 4 C-2 3 -3 1 -4 0 L-15 -1"/>` +
    `<circle cx="1.6" cy="-4" r=".4"/></g>`,
  camel: (x, y, s, m) => `<g transform="translate(${x} ${y}) scale(${s})">` +
    `<path d="M-6 0 L-6 -5 M-3.6 0 L-3.6 -5 M3.4 0 L3.4 -5 M5.8 0 L5.8 -5" stroke="${col('#9c7448', m)}" stroke-width="1" stroke-linecap="round"/>` +
    `<path d="M-7 -5 C-7.4 -8 -6 -9 -4.6 -9 C-4 -12 -1.6 -12 -1 -9.4 C0 -9.2 .8 -9.2 1.4 -9.4 C2 -12 4.6 -12 5 -9 C6 -8.8 7 -8.6 7.6 -8.2 L9.6 -12.4 L12 -12 L11.4 -10.8 L9.4 -6.2 C8.6 -4.6 7 -4.6 6.4 -4.8 L-6 -4.6Z" fill="${col('#d6aa74', m && 'none')}" stroke="${col(C.ink, m)}" stroke-width=".45" stroke-linejoin="round"/></g>`,
  nest: (x, y, s, m) => `<g transform="translate(${x} ${y}) scale(${s})">` +
    `<path d="M-7 -2 C-6 1 6 1 7 -2 C4 -3.6 -4 -3.6 -7 -2Z" fill="${col('#a77d4f', m && 'none')}" stroke="${col(C.ink, m)}" stroke-width=".45"/>` +
    `<ellipse cx="-2.6" cy="-4" rx="1.8" ry="2.3" fill="${col('#fbf4e4', m && 'none')}" stroke="${col(C.ink, m)}" stroke-width=".4"/>` +
    `<ellipse cx="1" cy="-4.4" rx="1.8" ry="2.4" fill="${col('#fbf4e4', m && 'none')}" stroke="${col(C.ink, m)}" stroke-width=".4"/>` +
    `<ellipse cx="4.2" cy="-3.6" rx="1.6" ry="2.1" fill="${col('#fbf4e4', m && 'none')}" stroke="${col(C.ink, m)}" stroke-width=".4"/></g>`,
  compass: (x, y, s, m) => `<g transform="translate(${x} ${y}) scale(${s / 10})"><path d="M0 -49 L9 -11 49 0 9 11 0 49 -9 11 -49 0 -9 -11Z M0 -32 L0 0 -7 -8Z M0 0 L31 0 7 -7Z M0 0 L0 32 7 8Z M0 0 L-32 0 -7 7Z" fill="${col(C.ink, m)}" fill-rule="evenodd"/><circle r="23" fill="none" stroke="${col(C.ink, m)}" stroke-width="3"/></g>`,
  star: (x, y, s, m) => `<path d="M${x} ${y - s}L${x + s * .3} ${y - s * .3} ${x + s} ${y} ${x + s * .3} ${y + s * .3} ${x} ${y + s} ${x - s * .3} ${y + s * .3} ${x - s} ${y} ${x - s * .3} ${y - s * .3}Z" fill="${col(C.gold, m)}"/>`,
};

// Captain Wren's little compass mark, hidden on every piece.
const wrenMark = (x: number, y: number, d = 4.4) => ICONS.compass(x, y, d / 10, C.soft);

function compassRose(x: number, y: number, r: number) {
  const pts = (n: number, rOut: number, rIn: number, rot = 0) => {
    let d = '';
    for (let i = 0; i < n; i++) {
      const a = rot + (i * 2 * Math.PI) / n, b = a + Math.PI / n, c = a - Math.PI / n;
      d += `M${x} ${y} L${(x + Math.sin(c) * rIn).toFixed(2)} ${(y - Math.cos(c) * rIn).toFixed(2)} L${(x + Math.sin(a) * rOut).toFixed(2)} ${(y - Math.cos(a) * rOut).toFixed(2)} L${(x + Math.sin(b) * rIn).toFixed(2)} ${(y - Math.cos(b) * rIn).toFixed(2)}Z`;
    }
    return d;
  };
  return `<g><circle cx="${x}" cy="${y}" r="${r * 0.78}" fill="none" stroke="${C.ink}" stroke-width=".35"/><circle cx="${x}" cy="${y}" r="${r * 0.72}" fill="none" stroke="${C.ink}" stroke-width=".2"/>` +
    `<path d="${pts(8, r * 0.62, r * 0.16, Math.PI / 8)}" fill="${C.gold}" stroke="${C.ink}" stroke-width=".25"/>` +
    `<path d="${pts(4, r, r * 0.2)}" fill="#fffaf0" stroke="${C.ink}" stroke-width=".35"/>` +
    `<path d="${pts(4, r, 0.001)}" fill="${C.ink}" opacity=".85" transform="rotate(0)"/>` +
    `<text x="${x}" y="${y - r - 1.4}" text-anchor="middle" font-family="Cormorant" font-weight="700" font-size="${r * 0.42}" fill="${C.ink}">N</text></g>`;
}

const waves = (list: [number, number][]) => list.map(([x, y]) => `<path d="M${x} ${y} q1.6 -1.4 3.2 0 q1.6 1.4 3.2 0" fill="none" stroke="${C.ripple}" stroke-width=".55" stroke-linecap="round"/>`).join('');
const tufts = (list: [number, number][], color = '#8f915e') => list.map(([x, y]) => `<path d="M${x - 1.2} ${y} l.6 -1.8 M${x} ${y} l0 -2.3 M${x + 1.2} ${y} l-.6 -1.8" stroke="${color}" stroke-width=".4" stroke-linecap="round"/>`).join('');
const rocks = (list: [number, number][]) => list.map(([x, y]) => `<path d="M${x - 2} ${y} L${x - 1} ${y - 1.8} L${x + .6} ${y - 2.2} L${x + 2} ${y}Z" fill="#c9a77b" stroke="${C.ink}" stroke-width=".3"/>`).join('');

// Land masses in map coordinates. Each crosses no route-meeting corner: the sea around the
// centre (196, 154) stays empty.
const LAND = {
  north: 'M-6 -6 L194 -6 L192 6 C191 16 186 26 178 34 C170 42 160 48 146 52 C134 55 122 52 112 55 C104 57 98 54 90 50 C84 47 78 44 72 46 C66 48 62 52 58 56 C55 59 51 58 49 54 C47 49 44 44 38 42 C30 40 24 45 16 46 C9 47 3 45 -6 47Z',
  ice: 'M198 -6 L300 -6 L298 6 C294 12 288 13 282 15 C276 17 272 22 264 22 C256 22 252 18 244 19 C236 20 232 25 222 24 C214 23 208 19 202 20 C199 20 197 18 198 14Z',
  forest: 'M398 -6 L320 -6 C314 4 306 14 305 24 C304 32 309 38 310 46 C311 55 318 63 328 68 C340 74 356 76 372 72 C384 69 392 70 398 72Z',
  africa: 'M-6 86 C8 82 20 84 32 84 C44 84 54 90 64 98 C72 105 77 116 78 128 C79 138 72 146 72 156 C72 168 80 178 84 192 C87 204 80 214 80 224 L80 237 L-6 237Z',
  peaks: 'M106 92 C112 84 124 80 138 80 C152 80 166 82 176 90 C184 96 186 106 182 114 C178 122 168 124 158 125 C148 126 140 132 130 132 C120 132 112 126 108 118 C104 110 102 100 106 92Z',
  isles: [
    'M244 86 C250 82 258 84 260 90 C262 96 256 100 250 99 C244 98 240 92 244 86Z',
    'M262 98 C268 95 276 98 277 104 C278 110 272 114 266 112 C260 110 258 102 262 98Z',
    'M274 116 C279 113 286 116 286 121 C286 127 281 130 276 128 C271 126 270 119 274 116Z',
    'M281 133 C285 131 289 134 288 138 C287 142 283 143 280 141 C277 139 278 135 281 133Z',
    'M234 92 C236 90 239 91 239 93 C239 95 236 96 234 95 C233 94 233 93 234 92Z',
  ],
  iceland: 'M318 104 C324 94 338 90 352 92 C364 94 376 100 376 110 C376 120 364 126 350 127 C336 128 322 124 318 116 C316 112 316 108 318 104Z',
  nazca: 'M102 237 C100 222 98 206 104 194 C110 182 122 174 136 172 C150 170 164 176 174 186 C182 194 188 206 190 218 C191 226 190 232 190 237Z',
  gobi: 'M228 237 C222 224 220 210 226 198 C232 186 244 178 258 174 C268 171 278 171 284 175 C290 180 290 190 288 200 C286 212 284 224 286 237Z',
};

function landShape(d: string, fill: string) {
  return `<path d="${d}" fill="none" stroke="${C.ripple}" stroke-width="5.2" stroke-linejoin="round"/>` +
    `<path d="${d}" fill="none" stroke="${C.sea}" stroke-width="3.3" stroke-linejoin="round"/>` +
    `<path d="${d}" fill="none" stroke="${C.ripple}" stroke-width="1.6" stroke-linejoin="round"/>` +
    `<path d="${d}" fill="${fill}" stroke="${C.ink}" stroke-width=".5" stroke-linejoin="round"/>`;
}

// Routes: each starts at its piece's landmark and ends at the centre.
const ROUTES: [number, number, number, number][] = [
  [56, 50, 112, 128],   // 1 Lantern Point
  [150, 34, 178, 96],   // 2 Coober Pedy mine
  [254, 40, 222, 98],   // 3 penguin
  [310, 40, 262, 112],  // 4 river mouth
  [62, 118, 122, 152],  // 5 pyramids
  [150, 104, 176, 132], // 6 the peaks
  [236, 112, 214, 142], // 7 crane
  [342, 112, 272, 150], // 8 volcano
  [58, 192, 128, 176],  // 9 giraffe
  [146, 198, 172, 170], // 10 hummingbird
  [262, 196, 226, 164], // 11 camel
  [312, 188, 252, 166], // 12 title panel
];

let cachedMap: string | null = null;

// The whole map as SVG content (no <svg> wrapper), in a 392 × 231 mm space. Background
// colour runs 6 mm past every edge so pieces can print with bleed.
export function mapArt() {
  if (cachedMap) return cachedMap;
  const W = MAP.w, H = MAP.h, cx = CENTRE.x, cy = CENTRE.y;
  const grad = `<defs><linearGradient id="gm-africa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.desert}"/><stop offset=".42" stop-color="${C.desert}"/><stop offset=".58" stop-color="${C.grass}"/><stop offset="1" stop-color="${C.grass}"/></linearGradient>` +
    `<pattern id="gm-dunes" width="9" height="5" patternUnits="userSpaceOnUse"><path d="M0 4 q2.2 -2 4.5 0 q2.2 2 4.5 0" fill="none" stroke="#c98d62" stroke-width=".35" opacity=".55"/></pattern></defs>`;
  const parts: string[] = [grad, `<rect x="-6" y="-6" width="${W + 12}" height="${H + 12}" fill="${C.sea}"/>`];
  // faint lines of latitude and longitude
  for (let x = 49; x < W; x += 49) parts.push(`<line x1="${x}" y1="-6" x2="${x}" y2="${H + 6}" stroke="${C.ripple}" stroke-width=".25" stroke-dasharray="1.4 2.2"/>`);
  for (let y = 38.5; y < H; y += 38.5) parts.push(`<line x1="-6" y1="${y}" x2="${W + 6}" y2="${y}" stroke="${C.ripple}" stroke-width=".25" stroke-dasharray="1.4 2.2"/>`);
  parts.push(waves([[70, 66], [20, 62], [118, 66], [168, 64], [228, 44], [286, 34], [214, 64], [278, 66], [90, 92], [92, 140], [200, 110], [300, 92], [300, 146], [384, 84], [380, 140], [96, 168], [210, 196], [206, 226], [312, 226], [384, 226], [20, 72]]));
  // land
  parts.push(landShape(LAND.north, C.land));
  parts.push(`<path d="M102 -6 L194 -6 L192 6 C191 16 186 26 178 34 C170 42 160 48 146 52 C134 55 122 52 112 55 C116 46 104 40 110 30 C116 20 100 14 106 4 Z" fill="${C.red}" opacity=".55"/><path d="M110 4 L190 4 L186 26 C178 40 160 48 140 50 C126 50 116 50 114 46Z" fill="url(#gm-dunes)"/>`);
  parts.push(landShape(LAND.ice, C.snow));
  parts.push(`<path d="M214 12 l6 3 l5 -2 M236 10 l4 4 l6 -1 M262 8 l5 4 l7 0 M280 6 l4 3" fill="none" stroke="${C.ice}" stroke-width=".4" stroke-linecap="round"/>`);
  parts.push(landShape(LAND.forest, C.forest));
  parts.push(landShape(LAND.africa, 'url(#gm-africa)'));
  parts.push(landShape(LAND.peaks, '#e9e2d2'));
  LAND.isles.forEach((d) => parts.push(landShape(d, C.land)));
  parts.push(landShape(LAND.iceland, '#f4f2ec'));
  parts.push(landShape(LAND.nazca, C.desert));
  parts.push(`<path d="${LAND.nazca}" fill="url(#gm-dunes)" opacity=".7"/>`);
  parts.push(landShape(LAND.gobi, '#e2c9a0'));
  // rivers
  parts.push(`<path d="M388 10 C376 14 380 24 368 26 C356 28 358 38 344 38 C332 38 330 46 318 42 L309 41" fill="none" stroke="${C.water}" stroke-width="1.3" stroke-linecap="round"/>`);
  parts.push(`<path d="M52 150 C48 140 56 132 50 122 C45 114 50 104 44 96 L40 88 M44 96 L36 88 M44 96 L46 87" fill="none" stroke="${C.water}" stroke-width="1.1" stroke-linecap="round"/>`);
  // routes, under the icons
  for (const [x, y, qx, qy] of ROUTES) parts.push(`<path d="M${x} ${y} Q${qx} ${qy} ${cx} ${cy}" fill="none" stroke="${C.route}" stroke-width=".75" stroke-dasharray="0 2.1" stroke-linecap="round"/>`);
  // piece 1: Lantern Point
  parts.push(tufts([[18, 30], [28, 24], [40, 30], [62, 30], [74, 22], [86, 36], [10, 18], [50, 16]]));
  parts.push(ICONS.tree(30, 14, 0.8) + ICONS.tree(36, 16, 0.7) + ICONS.tree(80, 12, 0.8) + ICONS.tree(86, 16, 0.65));
  parts.push(rocks([[52, 57], [60, 55], [48, 52]]));
  parts.push(ICONS.lighthouse(55, 52, 0.95));
  parts.push(`<text x="24" y="38.5" text-anchor="middle" font-family="Parisienne" font-size="5" fill="${C.ink}">Lantern Point</text>`);
  parts.push(compassRose(80, 66, 8.4));
  // piece 2: red desert and the mine
  parts.push(ICONS.mine(150, 34, 0.95));
  parts.push(rocks([[126, 22], [170, 18], [134, 40], [176, 30]]));
  // piece 3: ice and a penguin in a little hat
  parts.push(`<ellipse cx="254" cy="41.5" rx="9" ry="2.6" fill="${C.snow}" stroke="${C.ink}" stroke-width=".45"/>`);
  parts.push(ICONS.penguin(254, 41, 0.95));
  parts.push(`<path d="M226 52 L230 46 L234 52Z M282 50 L285 45 L289 50Z M212 40 L214 37 L217 40Z" fill="${C.snow}" stroke="${C.ice}" stroke-width=".45"/>`);
  // piece 4: river and forest
  for (const [x, y, s] of [[330, 12, .9], [338, 18, .8], [352, 14, .9], [362, 20, .8], [374, 32, .9], [384, 40, .8], [348, 46, .9], [356, 56, .8], [336, 54, .9], [326, 30, .8], [370, 58, .85], [384, 58, .8], [320, 50, .75]] as const) parts.push(ICONS.tree(x, y, s));
  // piece 5: Egypt
  parts.push(ICONS.pyramids(62, 120, 0.85));
  parts.push(rocks([[24, 104], [30, 124], [70, 140]]));
  parts.push(`<path d="M14 98 q4 -2 8 0 M18 114 q4 -2 8 0 M20 136 q4 -2 8 0" fill="none" stroke="#c98d62" stroke-width=".35"/>`);
  // piece 6: snowy peaks, and a magpie footprint in the corner
  parts.push(ICONS.peaks(132, 108, 0.95) + ICONS.peaks(160, 116, 0.75) + ICONS.peaks(150, 96, 0.55));
  parts.push(`<g transform="translate(104 84) rotate(-24)" fill="none" stroke="${C.ink}" stroke-width=".5" stroke-linecap="round"><path d="M0 0 L0 -3.6 M0 0 L-2.4 -2.8 M0 0 L2.4 -2.8 M0 0 L0 2.4"/></g>`);
  // piece 7: islands and a crane
  parts.push(ICONS.tree(252, 92, .55) + ICONS.tree(268, 106, .55) + ICONS.tree(279, 123, .5));
  parts.push(ICONS.crane(236, 116, 0.75));
  // piece 8: icy island with a volcano
  parts.push(ICONS.volcano(342, 114, 0.95));
  parts.push(`<path d="M326 108 l5 2 l4 -1 M356 118 l5 1 l4 -2 M360 102 l4 2" fill="none" stroke="${C.ice}" stroke-width=".4"/>`);
  // piece 9: plains, a waterhole and a giraffe
  parts.push(`<ellipse cx="34" cy="200" rx="10" ry="4" fill="${C.water}" stroke="${C.ink}" stroke-width=".45"/>`);
  parts.push(tufts([[18, 182], [26, 214], [48, 210], [62, 222], [14, 222], [70, 200], [44, 176], [12, 196]], '#868a52'));
  parts.push(`<g transform="translate(18 180)"><path d="M0 8 L0 0" stroke="#6b5240" stroke-width=".7"/><path d="M-6 0 C-4 -3 4 -3 6 0Z" fill="${C.tree}" stroke="${C.ink}" stroke-width=".4"/></g>`);
  parts.push(ICONS.giraffe(58, 194, 1));
  // piece 10: desert with a hummingbird drawn on it
  parts.push(ICONS.hummingbird(146, 204, 1.05));
  // piece 11: rocky desert, a camel and a nest of eggs
  parts.push(rocks([[240, 190], [278, 186], [272, 222], [236, 226], [252, 182]]));
  parts.push(ICONS.camel(262, 204, 1.05) + ICONS.nest(244, 214, 0.9));
  // piece 12: the title panel
  parts.push(`<g><path d="M308 176 L384 176 C387 176 389 179 389 182 L389 210 C389 213 387 216 384 216 L308 216 C305 216 303 213 303 210 L303 182 C303 179 305 176 308 176Z" fill="#fbf5e6" stroke="${C.ink}" stroke-width=".55"/>` +
    `<path d="M306 179 L386 179 L386 213 L306 213Z" fill="none" stroke="${C.gold}" stroke-width=".35"/>` +
    `<text x="346" y="189" text-anchor="middle" font-family="Cormorant" font-weight="700" font-size="7.2" letter-spacing=".5" fill="${C.ink}">THE GREAT MAP</text>` +
    `<text x="346" y="198" text-anchor="middle" font-family="Parisienne" font-size="6.2" fill="${C.ink}">of Captain Amelia Wren</text>` +
    `<text x="346" y="207.5" text-anchor="middle" font-family="Cormorant" font-weight="700" font-size="5" letter-spacing="1.2" fill="${C.gold}">· 1872 ·</text></g>`);
  parts.push(`<path d="M318 226 c3 -4 7 -4 10 0 c3 4 7 4 10 0" fill="none" stroke="${C.soft}" stroke-width=".5"/>`);
  // Wren's compass mark, one hidden on every piece
  parts.push([[8, 8], [186, 70], [290, 70], [384, 8], [8, 146], [112, 146], [286, 84], [384, 146], [90, 224], [104, 160], [288, 224], [384, 166]].map(([x, y]) => wrenMark(x, y)).join(''));
  // the map's own frame (only the outer edges of edge pieces show it)
  parts.push(`<rect x="1.4" y="1.4" width="${W - 2.8}" height="${H - 2.8}" fill="none" stroke="${C.ink}" stroke-width=".6"/><rect x="2.6" y="2.6" width="${W - 5.2}" height="${H - 5.2}" fill="none" stroke="${C.gold}" stroke-width=".3"/>`);
  cachedMap = parts.join('');
  return cachedMap;
}

// Piece n (1–12) as an SVG element: the piece's area of the map plus `bleed` mm all round.
export function pieceSVG(n: number, bleed = 1, number = true) {
  const col = (n - 1) % 4, row = Math.floor((n - 1) / 4);
  const x = col * PIECE.w, y = row * PIECE.h;
  const w = PIECE.w + 2 * bleed, h = PIECE.h + 2 * bleed;
  // the piece number, small, in the bottom-right corner so it can be matched to its space
  const tag = number ? `<g><circle cx="${x + PIECE.w - 5.2}" cy="${y + PIECE.h - 5.2}" r="2.6" fill="#fbf5e6" stroke="${C.ink}" stroke-width=".35"/><text x="${x + PIECE.w - 5.2}" y="${y + PIECE.h - 4.05}" text-anchor="middle" font-family="Cormorant" font-weight="700" font-size="3.3" fill="${C.ink}">${n}</text></g>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="${x - bleed} ${y - bleed} ${w} ${h}">${mapArt()}${tag}</svg>`;
}

export function fullMapSVG(widthMm = MAP.w) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${widthMm}mm" height="${(widthMm * MAP.h) / MAP.w}mm" viewBox="0 0 ${MAP.w} ${MAP.h}">${mapArt()}</svg>`;
}
