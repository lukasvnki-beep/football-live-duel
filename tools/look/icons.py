# Builds fonts/ld-icons.woff2: our own drawings for the emojis the app uses most (coin, gem, pack, trophy...).
# A colour font (COLR v0, works on iPhone, Android and desktop) so every text that already says "🪙 600" shows our coin, no code change.
# Usage: pip install fonttools brotli && python3 tools/look/icons.py
import math, os
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.transformPen import TransformPen
from fontTools.svgLib.path import parse_path
from fontTools.ttLib.tables._c_m_a_p import CmapSubtable

FG = 'fg'  # the colour of the text around it
def c(x, y, r): return f'M{x-r} {y}a{r} {r} 0 1 0 {2*r} 0a{r} {r} 0 1 0 {-2*r} 0z'
def rr(x, y, w, h, r): return f'M{x+r} {y}h{w-2*r}a{r} {r} 0 0 1 {r} {r}v{h-2*r}a{r} {r} 0 0 1 {-r} {r}h{-(w-2*r)}a{r} {r} 0 0 1 {-r} {-r}v{-(h-2*r)}a{r} {r} 0 0 1 {r} {-r}z'
def poly(n, x, y, r, a=-90, r2=None):
    P = []
    for i in range(n * (2 if r2 else 1)):
        q = r2 if r2 and i % 2 else r; t = math.radians(a + i * 360 / (n * (2 if r2 else 1)))
        P.append(f'{x+math.cos(t)*q:.1f} {y+math.sin(t)*q:.1f}')
    return 'M' + 'L'.join(P) + 'z'
def line(x1, y1, x2, y2, w):
    d = math.hypot(x2-x1, y2-y1); a, b = -(y2-y1)/d*w/2, (x2-x1)/d*w/2
    return f'M{x1+a:.1f} {y1+b:.1f}L{x2+a:.1f} {y2+b:.1f}L{x2-a:.1f} {y2-b:.1f}L{x1-a:.1f} {y1-b:.1f}z'
def spokes(x, y, r1, r2, w): return ''.join(line(x+math.cos(math.radians(-90+72*i))*r1, y+math.sin(math.radians(-90+72*i))*r1, x+math.cos(math.radians(-90+72*i))*r2, y+math.sin(math.radians(-90+72*i))*r2, w) for i in range(5))
NAVY, GR, GR2, GR3, GOLD, GOLD2, GOLD3, BL, BL2, BL3, W = '#0a1a66', '#45c158', '#2a8f3f', '#8be69a', '#ffc233', '#c47a08', '#ffe08a', '#3d7bff', '#1f49c9', '#a8c8ff', '#ffffff'
def medal(a, b, d, n): return [(BL2, 'M26 4h20l12 34H38z'), (BL, 'M74 4H54L42 38h20z'), (b, poly(5, 50, 64, 35, 90)), (a, poly(5, 50, 62, 30, 90)), (d, n)]
ONE, TWO, THREE = 'M46 48h9v28h-9V58l-6 3v-8z', 'M39 55c0-6 5-9 11-9s11 3 11 9c0 5-4 8-10 13h11v8H38v-7c8-7 13-10 13-14 0-3-5-3-5 1z', 'M39 47h21v7l-7 6c5 1 8 4 8 8 0 6-5 9-11 9-6 0-10-2-12-6l6-4c1 2 3 3 5 3 5 0 5-6-1-6h-3v-5l6-5H39z'
ICONS = {
 0x1FA99: [(GOLD2, c(50, 53, 42)), (GOLD, c(50, 48, 42)), ('#e89f16', c(50, 48, 33)), (GOLD3, poly(5, 50, 48, 13)), (GOLD3, spokes(50, 48, 12, 29, 4.5))],
 0x1F48E: [(BL2, 'M50 92L8 40h84z'), (BL, 'M50 92L30 40h40z'), (BL3, 'M8 40l18-24h48l18 24z'), ('#6fa2ff', 'M8 40l18-24 6 24zM92 40L74 16l-6 24z'), (W, 'M26 16h24L32 40z')],
 0x1F381: [(GR2, 'M20 8l5 4 5-4 5 4 5-4 5 4 5-4 5 4 5-4 5 4 5-4 5 4 5-4v84l-5-4-5 4-5-4-5 4-5-4-5 4-5-4-5 4-5-4-5 4-5-4-5 4z'), (GR, 'M24 20h52v60H24z'), (GR3, 'M24 20h14L28 80h-4z'), (W, poly(5, 51, 50, 9)), (W, spokes(51, 50, 8, 19, 3.6)), (W, c(51, 50, 21) + 'M34.500 50a16.500 16.500 0 1 1 33 0a16.500 16.500 0 1 1-33 0z')],
 0x1F39F: [(GR2, 'M6 30a4 4 0 0 1 4-4h50a7 7 0 0 0 14 0h16a4 4 0 0 1 4 4v44a4 4 0 0 1-4 4H74a7 7 0 0 0-14 0H10a4 4 0 0 1-4-4z'), (GR, 'M6 27a4 4 0 0 1 4-4h50a7 7 0 0 0 14 0h16a4 4 0 0 1 4 4v42a4 4 0 0 1-4 4H74a7 7 0 0 0-14 0H10a4 4 0 0 1-4-4z'), (W, poly(5, 33, 48, 16, -90, 7)), (W, rr(65, 34, 4, 8, 2) + rr(65, 46, 4, 8, 2) + rr(65, 58, 4, 8, 2))],
 0x1F6CD: [(BL2, 'M14 34h72l-6 58H20z'), (BL, 'M14 32h72l-5 50H19z'), (W, 'M34 44V28a16 16 0 0 1 32 0v16h-7V28a9 9 0 0 0-18 0v16z')],
 0x1F512: [('#9fb2ea', 'M28 48V32a22 22 0 0 1 44 0v16H61V32a11 11 0 0 0-22 0v16z'), (BL2, rr(17, 46, 66, 46, 11)), (BL, rr(17, 43, 66, 43, 11)), (W, c(50, 60, 6) + 'M47 62h6v13h-6z')],
 0x1F513: [('#9fb2ea', 'M28 48V26a22 22 0 0 1 43-7l-10 4a11 11 0 0 0-22 3v22z'), (GR2, rr(17, 46, 66, 46, 11)), (GR, rr(17, 43, 66, 43, 11)), (W, c(50, 60, 6) + 'M47 62h6v13h-6z')],
 0x1F3C6: [(GOLD2, 'M12 18h18v9h-9c0 11 4 17 12 19l-2 8C18 51 12 38 12 18zM88 18H70v9h9c0 11-4 17-12 19l2 8c13-3 19-16 19-36z'), (GOLD, 'M27 10h46v24c0 19-10 29-23 29S27 53 27 34z'), (GOLD3, 'M27 10h12v24c0 11 3 20 9 28-13-1-21-11-21-28z'), (GOLD2, 'M45 60h10v16H45z'), (NAVY, rr(27, 74, 46, 17, 5)), (GOLD, rr(38, 79, 24, 6, 3))],
 0x2B50: [(GOLD2, poly(5, 50, 56, 46, -90, 20)), (GOLD, poly(5, 50, 51, 45, -90, 20)), (GOLD3, 'M50 6L36.800 34.800 50 51zM7.200 37.100L38.200 32.800 50 51z')],
 0x1F525: [('#f0441f', 'M52 4c4 18 30 28 30 56 0 20-14 34-32 34S18 80 18 60c0-14 8-22 14-32 4 6 6 10 6 14 8-8 14-22 14-38z'), ('#ff8a1f', 'M52 34c3 12 18 18 18 35 0 13-9 23-20 23S30 83 30 70c0-9 5-14 9-20 2 4 4 6 4 9 5-6 9-14 9-25z'), ('#ffd54a', 'M51 60c2 7 9 9 9 18 0 8-4 13-10 13s-11-5-11-12c0-5 3-8 5-11l3 4c3-3 4-7 4-12z')],
 0x26A1: [(GOLD2, 'M60 6L18 58h26l-8 38 46-56H54z'), (GOLD, 'M60 3L18 54h26l-8 36 46-54H54z')],
 0x2694: [(FG, line(8, 8, 62, 62, 13)), (FG, line(46, 78, 78, 46, 9)), (FG, line(62, 62, 86, 86, 9)), (FG, c(88, 88, 7)), (FG, line(92, 8, 38, 62, 13)), (FG, line(22, 46, 54, 78, 9)), (FG, line(38, 62, 14, 86, 9)), (FG, c(12, 88, 7))],
 0x23F1: [('#9fb2ea', rr(42, 3, 16, 12, 3) + line(76, 20, 86, 30, 9)), (BL2, c(50, 56, 39)), (W, c(50, 54, 30)), (GR, 'M50 54V24a30 30 0 0 1 26 45z'), (NAVY, line(50, 57, 50, 33, 6) + c(50, 54, 5))],
 0x1F3AF: [('#d8322b', c(50, 50, 44)), (W, c(50, 50, 34)), ('#ff5a4f', c(50, 50, 24)), (W, c(50, 50, 13)), (NAVY, c(50, 50, 5) + line(50, 50, 86, 14, 7)), (GR, 'M74 14L88 2l2 10 10 2-12 13-12-2z')],
 0x1F9F1: [('#8c3516', rr(6, 16, 88, 70, 6)), ('#e0703a', rr(10, 20, 36, 17, 3) + rr(51, 20, 39, 17, 3) + rr(10, 42, 18, 17, 3) + rr(33, 42, 36, 17, 3) + rr(74, 42, 16, 17, 3) + rr(10, 64, 36, 17, 3) + rr(51, 64, 39, 17, 3))],
 0x1F9CA: [('#5aa8e8', 'M50 94L12 74V30l38-20 38 20v44z'), ('#a9dcff', 'M50 52v42L12 74V30z'), ('#dff4ff', 'M50 10l38 20-38 22-38-22z'), (W, 'M22 44l12 7v8l-12-7z')],
 0x1F4A5: [('#f0441f', poly(9, 50, 50, 48, -90, 27)), ('#ffb21f', poly(9, 50, 50, 34, -70, 19)), (W, poly(9, 50, 50, 18, -90, 10))],
 0x26BD: [(NAVY, c(50, 50, 46)), (W, c(50, 50, 42)), (NAVY, poly(5, 50, 50, 17)), (NAVY, spokes(50, 50, 15, 42, 4.5)), (NAVY, ''.join(poly(3, 50+math.cos(math.radians(-90+72*i))*39, 50+math.sin(math.radians(-90+72*i))*39, 12, -90+72*i+180) for i in range(5)))],
 0x1F4CB: [(GOLD2, rr(16, 10, 68, 84, 9)), (W, rr(23, 19, 54, 68, 4)), ('#9fb2ea', rr(35, 4, 30, 17, 5)), (BL, rr(31, 33, 38, 6, 3) + rr(31, 48, 38, 6, 3) + rr(31, 63, 24, 6, 3))],
 0x1F389: [(BL2, 'M6 94L32 32l36 36z'), (BL, 'M6 94L32 32l12 12z'), (GR, rr(52, 8, 11, 11, 2) + poly(4, 86, 50, 9, -60) + rr(80, 76, 9, 9, 2)), (GOLD, c(76, 18, 7) + rr(66, 46, 10, 10, 2) + c(34, 14, 5)), (W, poly(4, 90, 32, 6, -80) + rr(48, 28, 8, 8, 1))],
 0x1F514: [(GOLD2, c(50, 84, 11)), (GOLD, 'M50 8c18 0 28 13 28 31v16l10 17v7H12v-7l10-17V39C22 21 32 8 50 8z'), (GOLD3, 'M50 8C36 14 33 27 33 42v37H12v-7l10-17V39C22 21 32 8 50 8z')],
 0x1F4AC: [(BL2, 'M12 18h76a7 7 0 0 1 7 7v42a7 7 0 0 1-7 7H48L26 94V74H12a7 7 0 0 1-7-7V25a7 7 0 0 1 7-7z'), (W, c(29, 46, 6.500) + c(50, 46, 6.500) + c(71, 46, 6.500))],
 0x1F947: medal(GOLD, GOLD2, '#5e3900', ONE), 0x1F948: medal('#d9e2ee', '#8493ad', '#33415c', TWO), 0x1F949: medal('#e0935a', '#99501f', '#46200a', THREE),
}
U = 1000; glyphs, colr, pal, cmap, wid = {}, {}, [], {}, {}
def pi(h):
    if h == FG: return 0xFFFF
    v = tuple(int(h[i:i+2], 16)/255 for i in (1, 3, 5)) + (1.0,)
    if v not in pal: pal.append(v)
    return pal.index(v)
def glyph(d):
    p = TTGlyphPen(None); q = Cu2QuPen(p, 1.0, reverse_direction=True)
    parse_path(d, TransformPen(q, (10.4, 0, 0, -10.4, 60, 890))); return p.glyph()
glyphs['.notdef'] = TTGlyphPen(None).glyph(); glyphs['vs16'] = TTGlyphPen(None).glyph(); wid['.notdef'] = 500; wid['vs16'] = 0; cmap[0xFE0F] = 'vs16'
for cp, L in ICONS.items():
    n = f'u{cp:X}'; cmap[cp] = n; colr[n] = []
    glyphs[n] = glyph(' '.join(d for _, d in L[:1])); wid[n] = 1160
    for i, (col, d) in enumerate(L): m = f'{n}.{i}'; glyphs[m] = glyph(d); wid[m] = 1160; colr[n].append((m, pi(col)))
fb = FontBuilder(U, isTTF=True); fb.setupGlyphOrder(list(glyphs)); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs)
g = fb.font['glyf']; fb.setupHorizontalMetrics({n: (wid[n], getattr(g[n], 'xMin', 0) or 0) for n in glyphs}); fb.setupHorizontalHeader(ascent=930, descent=-250)
fb.setupNameTable({'familyName': 'LD Icons', 'styleName': 'Regular'}); fb.setupOS2(sTypoAscender=930, sTypoDescender=-250, usWinAscent=930, usWinDescent=250); fb.setupPost()
fb.setupCOLR(colr); fb.setupCPAL([pal]); fb.font.flavor = 'woff2'
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../fonts/ld-icons.woff2'); fb.save(out); print(os.path.getsize(out), 'bytes', len(ICONS), 'icons')
print('unicode-range:' + ','.join(f'U+{x:X}' for x in sorted(cmap)))
