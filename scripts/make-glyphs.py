#!/usr/bin/env python3
"""Turn the brand fonts into glyph outline tables for laser files.

xTool needs text as outlines, so HQ sets laser text from these tables instead of fonts.
Run from the repo root:  python3 scripts/make-glyphs.py
Writes lib/laser/glyphs/<font>.json:
  {"upm": units per em, "asc": ascender, "desc": descender,
   "g": {char: [svg path in font units (y up), [xMin, yMin, xMax, yMax], advance]},
   "k": {"AV": -80, ...}}   pair kerning in font units, only pairs inside the character set
"""
import json
import os
import sys

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont

# Special Elite is left out on purpose: its distressed outlines are 1.2 MB and engrave noisily.
FONTS = {
    'cormorant': 'Cormorant-700.ttf',
    'parisienne': 'Parisienne-400.ttf',
}
CHARS = [chr(c) for c in range(32, 127)] + [chr(c) for c in range(0xC0, 0x180)] + list('’‘“”–—·•№º×')

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
out_dir = os.path.join(root, 'lib', 'laser', 'glyphs')
os.makedirs(out_dir, exist_ok=True)


def pair_kerning(font, names):
    """Pair kerning from GPOS PairPos lookups (formats 1 and 2) used by the 'kern' feature."""
    if 'GPOS' not in font:
        return {}
    gpos = font['GPOS'].table
    lookups = set()
    for fr in gpos.FeatureList.FeatureRecord:
        if fr.FeatureTag == 'kern':
            lookups.update(fr.Feature.LookupListIndex)
    wanted = set(names.values())
    kern = {}
    for li in sorted(lookups):
        lookup = gpos.LookupList.Lookup[li]
        subs = lookup.SubTable
        if lookup.LookupType == 9:  # extension
            subs = [s.ExtSubTable for s in subs]
        for st in subs:
            if getattr(st, 'LookupType', 2) != 2 and st.__class__.__name__ != 'PairPos':
                continue
            cov = st.Coverage.glyphs
            if st.Format == 1:
                for i, first in enumerate(cov):
                    if first not in wanted:
                        continue
                    for pvr in st.PairSet[i].PairValueRecord:
                        v = pvr.Value1.XAdvance if pvr.Value1 and hasattr(pvr.Value1, 'XAdvance') else 0
                        if v and pvr.SecondGlyph in wanted:
                            kern.setdefault((first, pvr.SecondGlyph), v)
            elif st.Format == 2:
                c1 = st.ClassDef1.classDefs
                c2 = st.ClassDef2.classDefs
                for first in cov:
                    if first not in wanted:
                        continue
                    row = st.Class1Record[c1.get(first, 0)]
                    for second in wanted:
                        rec = row.Class2Record[c2.get(second, 0)]
                        v = rec.Value1.XAdvance if rec.Value1 and hasattr(rec.Value1, 'XAdvance') else 0
                        if v:
                            kern.setdefault((first, second), v)
    by_name = {v: k for k, v in names.items()}
    return {by_name[a] + by_name[b]: v for (a, b), v in kern.items()}


for key, file in FONTS.items():
    font = TTFont(os.path.join(root, 'public', 'fonts', file))
    cmap = font.getBestCmap()
    gs = font.getGlyphSet()
    hmtx = font['hmtx']
    names = {c: cmap[ord(c)] for c in CHARS if ord(c) in cmap}
    # Lining figures (all the same height) read better on a codebreaker than old-style ones.
    if 'GSUB' in font:
        g = font['GSUB'].table
        for fr in g.FeatureList.FeatureRecord:
            if fr.FeatureTag == 'lnum':
                for li in fr.Feature.LookupListIndex:
                    for st in g.LookupList.Lookup[li].SubTable:
                        for c in '0123456789':
                            if c in names and names[c] in getattr(st, 'mapping', {}):
                                names[c] = st.mapping[names[c]]
    glyphs = {}
    for c, name in names.items():
        pen = SVGPathPen(gs)
        gs[name].draw(pen)
        bp = BoundsPen(gs)
        gs[name].draw(bp)
        b = [round(v) for v in bp.bounds] if bp.bounds else [0, 0, 0, 0]
        glyphs[c] = [pen.getCommands(), b, hmtx[name][0]]
    data = {
        'upm': font['head'].unitsPerEm,
        'asc': font['hhea'].ascent,
        'desc': font['hhea'].descent,
        'g': glyphs,
        'k': pair_kerning(font, names),
    }
    path = os.path.join(out_dir, f'{key}.json')
    with open(path, 'w') as f:
        json.dump(data, f, separators=(',', ':'), ensure_ascii=False)
    missing = [c for c in CHARS if c not in names]
    print(f'{key}: {len(glyphs)} glyphs, {len(data["k"])} kerning pairs, {os.path.getsize(path) // 1024} KB'
          + (f', missing {"".join(missing)}' if missing else ''), file=sys.stderr)
