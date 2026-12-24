"""The Polish letters that the game's fonts lack, built from the fonts' own glyphs and accents into assets/fonts.

    pip install fonttools brotli
    python3 scripts/polish-fonts.py ShareTechMono-Regular.ttf Orbitron.ttf      (from github.com/google/fonts, ofl/)
    python3 scripts/polish-fonts.py Almendra-Bold.ttf                           (the headings of the high fantasy maps, toybox/skins)

New names, because the OFL reserves the old ones for the originals; style.css puts both under the same CSS family.
"""
import sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools import subset
LETTERS = 'ĄĆĘŁŃŚŹŻąćęłńśźż'
BASE = dict(zip(LETTERS, 'ACELNSZZacelnszz'))
MARK = dict(zip(LETTERS, ['ogonek', 'acute', 'ogonek', 'slash', 'acute', 'acute', 'acute', 'dot'] * 2))
def hook(pen, x, y):
    """An ogonek for a font without one, its root ending at x on the line y: a broad-nib hook like the rest of Almendra."""
    pen.moveTo((x, y + 24)); pen.qCurveTo((x - 62, y - 40), (x - 58, y - 104)); pen.qCurveTo((x - 52, y - 142), (x + 2, y - 128)); pen.lineTo((x + 26, y - 104))
    pen.lineTo((x + 38, y - 138)); pen.qCurveTo((x - 20, y - 214), (x - 92, y - 196)); pen.qCurveTo((x - 156, y - 172), (x - 142, y - 92)); pen.qCurveTo((x - 124, y - 20), (x - 74, y + 24)); pen.closePath()
def build(src, out, family, weight, style, ogonek, slash, dy_cap, ogonek_up, notice):
    f = TTFont(src)
    if 'fvar' in f: f = instantiateVariableFont(f, {'wght': weight})
    cmap, gs = f.getBestCmap(), f.getGlyphSet()
    def bounds(name):
        b = BoundsPen(gs); gs[name].draw(b); return b.bounds
    def draw(pen, name, dx=0, dy=0):
        rec = DecomposingRecordingPen(gs); gs[name].draw(rec); rec.replay(TransformPen(pen, (1, 0, 0, 1, dx, dy)))
    made = {}
    for ch in LETTERS:
        base = cmap[ord(BASE[ch])]; pen = TTGlyphPen(None); draw(pen, base)
        x0, y0, x1, y1 = bounds(base); mark = MARK[ch]
        if mark in ('acute', 'dot'):
            name = cmap[0xB4] if mark == 'acute' else cmap.get(0x2D9, 'dotaccentcmb'); m = bounds(name)
            draw(pen, name, (x0 + x1) / 2 - (m[0] + m[2]) / 2 + (12 if mark == 'acute' else 0), dy_cap if ch.isupper() else 0)
        elif mark == 'ogonek' and 'ogonek' not in gs: hook(pen, x1 + ogonek.get(ch, 0), ogonek_up)
        elif mark == 'ogonek':
            m = bounds('ogonek'); draw(pen, 'ogonek', x1 - m[2] + ogonek.get(ch, 0), ogonek_up)
        elif (cp := ord(ch)) in cmap:
            pen = TTGlyphPen(None); draw(pen, cmap[cp])
        else:
            for pts in slash[ch]:
                pen.moveTo(pts[0]); [pen.lineTo(p) for p in pts[1:]]; pen.closePath()
        made[ch] = (pen.glyph(), f['hmtx'][base][0])
    for ch, (g, adv) in made.items():
        name = f'uni{ord(ch):04X}'
        if ord(ch) in cmap: name = cmap[ord(ch)]
        else: f.setGlyphOrder(f.getGlyphOrder() + [name]) if name not in f.getGlyphOrder() else None
        f['glyf'][name] = g; g.recalcBounds(f['glyf']); f['hmtx'][name] = (adv, g.xMin)
        for t in f['cmap'].tables:
            if t.isUnicode(): t.cmap[ord(ch)] = name
    f['maxp'].numGlyphs = len(f.getGlyphOrder())
    o = subset.Options(); o.layout_features = []; o.hinting = False; o.name_IDs = [0, 1, 2, 3, 4, 6, 13, 14]; o.notdef_outline = True
    s = subset.Subsetter(o); s.populate(unicodes=[ord(c) for c in LETTERS]); s.subset(f)
    n = f['name']; n.names = []  # the OFL keeps the original names for the originals
    for i, v in {0: notice, 1: family, 2: style, 3: f'{family} {style}', 4: f'{family} {style}', 6: f'{family.replace(" ", "")}-{style}', 13: 'SIL Open Font License, Version 1.1', 14: 'https://openfontlicense.org'}.items(): n.setName(v, i, 3, 1, 0x409)
    f.flavor = 'woff2'; f.save(out)

if len(sys.argv) == 2:
    build(sys.argv[1], 'assets/fonts/polish-fantasy.woff2', 'VibePilot Fantasy PL', 700, 'Bold', {'Ą': -10, 'ą': -10, 'Ę': -60, 'ę': -70}, {}, 170, 0,
          'Copyright (c) 2011-2012, Ana Sanfelippo. Polish letters derived from it for VibePilot.')
    sys.exit()
build(sys.argv[1], 'assets/fonts/polish-mono.woff2', 'VibePilot Mono PL', 400, 'Regular', {'Ą': 20, 'ą': 10, 'Ę': 10, 'ę': -40}, {}, 126, 0,
      'Copyright (c) 2012, Carrois Type Design, Ralph du Carrois. Polish letters derived from it for VibePilot.')
for w, st in ((700, 'Bold'), (900, 'Black')):
    t = 0 if w == 700 else 14
    bar = lambda x, y, dx=170, dy=95, h=100: [[(x, y), (x + dx * 2, y + dy * 2), (x + dx * 2, y + dy * 2 + h + t), (x, y + h + t)]]
    build(sys.argv[2], f'assets/fonts/polish-display-{w}.woff2', 'VibePilot Display PL', w, st, {'Ą': 0, 'ą': 0, 'Ę': -40, 'ę': -60},
          {'Ł': bar(-30, 230, 150, 75), 'ł': bar(-30, 290, 110, 60, 90)}, 140, 45, 'Copyright 2018 The Orbitron Project Authors. Polish letters derived from it for VibePilot.')
