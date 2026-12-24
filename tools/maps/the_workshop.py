"""7. The Workshop (medium): tiny characters on a giant workbench. Books and a hammer on the left, a vice and a toolbox on the right, spilled paint below."""
from kit import *
C = W / 2
m = Map('the-workshop', 'The Workshop', 2, 'workshop', 'You are tiny, the tools are not. The floor is wet paint.')
m.water, m.wind = 1110, (0, .4)
MET, MET_L, MET_D = '#8d9ac4', '#d0daf2', '#555f92'
def bench(x0, x1, y, seed):
    d = rect(x0, y, x1 - x0, 1210 - y); b = planks(x0, y, x1 - x0, 92, 3, seed, '#d09a5c') + P(rect(x0, y + 92, x1 - x0, 300), '#8a5038', None) + L(f'M{x0} {y + 92}H{x1}', 5)
    n = max(1, int((x1 - x0) / 330)); w = (x1 - x0) / n
    for i in range(n): X = x0 + i * w + 18; b += P(rect(X, y + 108, w - 36, 88, 6), '#b0703f', INK, 3.4) + P(rect(X, y + 108, w - 36, 14, 6), WOOD_L, None) + P(ell(X + w / 2 - 18, y + 152, 17), '#f6c445', INK, 3) + P(ell(X + w / 2 - 23, y + 146, 5), '#fff3b0', None) + P(rect(X, y + 210, w - 36, 100, 6), '#9a5a3c', INK, 3.4)
    m.add(d, shape(d, '#c98a52', b))
bench(-10, 1140, 880, 3); bench(1270, 2410, 900, 8)
# steel ruler: the bridge between the two benches, it can't be broken
d = poly([(1080, 862), (1340, 878), (1340, 902), (1080, 886)]); m.hard(d, shape(d, MET_L, P(poly([(1080, 878), (1340, 894), (1340, 910), (1080, 900)]), MET, None) + L(''.join(f'M{1090 + i * 12} {864 + i * .74:.1f}v{11 if i % 5 == 0 else 7}' for i in range(21)), 2)))

# ---- left: books, a jar of brushes, thread, a hammer ----
def book(x, y, w, h, c, dark, turn=False):
    d = rect(x, y - h, w, h, 5); s = x if not turn else x + w - 34
    m.add(d, shape(d, c, P(rect(x + (30 if not turn else 0), y - h + 9, w - 30, h - 18), '#fff3d8', INK, IN) + L(''.join(f'M{x + (34 if not turn else 4)} {y - h + 9 + i * 7}h{w - 40}' for i in range(1, int((h - 18) / 7))), 1.8, '#d8b888') + P(rect(s, y - h, 34, h), dark, INK, IN) + P(rect(s + 10, y - h + 12, 14, h - 24, 3), '#f6c445', INK, 2)))
book(-10, 882, 430, 58, '#4f7fd0', '#34549c'); book(-10, 826, 382, 54, '#d8434c', '#8e2444', True); book(-10, 774, 320, 52, '#46a07e', '#286558')
d = poly([(-46, 6), (-52, -92), (52, -92), (46, 6)]); X = 622
m.put(X, 880, d, shape(d, '#e8d8c4', P(rect(18, -100, 40, 120), '#b89a94', None) + P(rect(-60, -66, 120, 30), '#4f8fe0', INK, IN) + P(rect(-60, -100, 120, 12), '#fff3e4', INK, IN)))
spool = lambda x, g, c: m.put(x, g, poly([(-36, 6), (-36, -8), (-26, -12), (-26, -44), (-36, -48), (-36, -60), (36, -60), (36, -48), (26, -44), (26, -12), (36, -8), (36, 6)]), shape(poly([(-36, 6), (-36, -8), (-26, -12), (-26, -44), (-36, -48), (-36, -60), (36, -60), (36, -48), (26, -44), (26, -12), (36, -8), (36, 6)]), WOOD_L, P(rect(-27, -46, 54, 36), c, INK, IN) + L('M-26 -38H26M-26 -29H26M-26 -20H26', 2.4) + P(rect(12, -64, 30, 74), '#4a2440', None, extra='fill-opacity=".25"')))

d = rect(-150, -30, 230, 26, 8); m.put(930, 882, d, shape(d, '#d8743c', P(rect(-150, -30, 230, 9), '#ffb070', None) + P(rect(-150, -30, 86, 30), '#d8434c', INK, IN)))
d = poly([(70, 6), (70, -58), (84, -70), (122, -70), (134, -58), (134, 6)]); m.put(930, 880, d, lit(d, MET, MET_L, MET_D, 70, 134, -72, 8, L('M70 -46H134', 3)), hard=True)

# ---- right: vice, gear, toolbox you can walk through, a stack of coins ----
d = poly([(-70, 8), (-70, -20), (-48, -26), (-48, -96), (-14, -96), (-14, -34), (26, -34), (26, -96), (60, -96), (60, -26), (78, -20), (78, 8)]); m.put(1490, 900, d, lit(d, MET, MET_L, MET_D, -70, 78, -98, 10, P(rect(-14, -52, 40, 14), '#c6d0ea', INK, IN) + P(rect(-48, -96, 34, 14), '#c6d0ea', INK, IN) + P(rect(26, -96, 34, 14), '#c6d0ea', INK, IN)), hard=True)
d = rect(-140, -150, 280, 158, 8); m.put(1900, 900, d, shape(d, '#d8434c', P(rect(60, -160, 100, 180), '#8e2444', None) + P(rect(-150, -150, 300, 16), '#ff8a80', None) + P(rect(-150, -100, 300, 9), '#f6c445', INK, IN) + P(rect(-22, -116, 44, 34, 5), '#f6c445', INK, 3)))
m.hole(rect(1740, 846, 320, 54, 8)); m.hole(rect(1874, 740, 52, 120))
m.back += P(rect(1764, 764, 272, 136), '#5a2438', None) + L('M1764 846H2036', 3, '#3a1a2e')
for i in range(2): d = rect(-34 + (i % 2) * 6, -16, 68, 17, 5); m.put(2230, 902 - i * 15, d, shape(d, '#f6c445', P(rect(10, -18, 40, 22), '#c8862c', None) + P(rect(-40, -16, 90, 4), '#fff3b0', None)))
def gear(x, y, r, n=8):
    p = []
    for i in range(n * 4): a = 2 * math.pi * (i - .5) / (n * 4); k = r if i % 4 in (0, 1) else r * .78; p.append((k * math.cos(a), k * math.sin(a)))
    d = poly(p); m.put(x, y, d, shape(d, MET, P(ell(r * .4, r * .5, r, r * .8), MET_D, None) + P(ell(0, 0, r * .34), '#4a3350', INK, 3.4)), hard=True)
gear(1680, 868, 40); spool(2380, 900, '#4f8fe0')

# ---- shelves on the wall ----
def shelf(x0, x1, y, seed): d = rect(x0, y, x1 - x0, 34); m.add(d, shape(d, '#c98a52', planks(x0, y, x1 - x0, 34, 2, seed, '#c98a52')))
shelf(330, 690, 590, 2); shelf(980, 1390, 640, 5); shelf(1640, 2010, 560, 7)
for x, y in ((390, 624), (630, 624), (1050, 674), (1320, 674), (1700, 594), (1950, 594)): m.back += P(f'M{x - 8} {y - 4}H{x + 8}V{y + 58}Q{x - 6} {y + 50} {x - 8} {y + 30}Z', '#4d4a78', INK, 3)
def can(x, g, c, dark, h=62, w=72): d = rect(-w / 2, -h, w, h + 6, 5); m.put(x, g, d, shape(d, '#c6d0ea', P(rect(-w / 2, -h + 14, w, h - 26), c, INK, IN) + P(rect(w * .16, -h, w, h + 8), INK, None, extra='fill-opacity=".25"') + P(f'M{-w * .3} {-h + 8}v18q6 8 11 0v-10q5 -5 9 0v-8Z', c, None)))
can(640, 590, '#4f8fe0', '#34549c'); can(1190, 640, '#e8742c', '#a83c34', 58, 78); can(1700, 560, '#46a07e', '#286558')
boxes(m, 1330, 640, (40, 34)); d = rect(-46, -28, 92, 34, 4); m.put(380, 590, d, shape(d, '#fff3d8', P(rect(-46, -28, 92, 10), '#d8434c', INK, IN) + P(rect(20, -30, 40, 40), '#c8a888', None, extra='fill-opacity=".6"')))

# ---- decorations ----
def brush(a, h, c, tip): return f'<g transform="rotate({a})">' + P(rect(-4, -h, 8, h + 4, 3), c, INK, IN) + P(rect(-7, -h - 12, 14, 14), '#c6d0ea', INK, IN) + P(f'M-8 {-h - 12}Q-10 {-h - 34} 0 {-h - 44}Q10 {-h - 34} 8 {-h - 12}Z', tip, INK, 3) + '</g>'
m.deco(X, 788, brush(-14, 60, '#d8743c', '#4f8fe0') + brush(4, 78, '#f6c445', '#d8434c') + brush(18, 56, '#46a07e', '#a05ad0'), (-50, -128, 54, 6))
nail = lambda h: P(rect(-3, -h, 6, h + 4), MET, INK, 2.4) + P(rect(-10, -h - 5, 20, 7, 2), MET_L, INK, 2.4)
m.deco(462, 880, nail(30), (-12, -40, 12, 5)); m.deco(810, 852, nail(26), (-12, -36, 12, 5)); m.deco(1395, 900, nail(34), (-12, -44, 12, 5)); m.deco(2014, 750, nail(28), (-12, -40, 12, 5))
duck = P(f'M-30 0Q-40 -26 -16 -28Q-2 -26 2 -34Q-4 -56 14 -60Q34 -60 34 -42Q42 -40 46 -34Q38 -28 30 -30Q34 0 14 2Z', '#ffd24a', INK, 3.4) + P(ell(18, -46, 3.4), INK, None) + P('M34 -42Q48 -40 48 -33L32 -31Z', '#f0743c', INK, 2.4) + P(ell(-8, -14, 12, 7), '#f0a83c', INK, 2.4)
m.deco(2136, 900, duck, (-44, -64, 50, 6)); m.deco(1890, 560, at(0, 0, duck, .8), (-36, -54, 42, 6)); m.deco(1080, 640, P(poly([(-20, 3), (-24, -20), (24, -20), (20, 3)]), '#b0603f', INK, 3) + at(0, -20, bush(.75)), (-32, -50, 32, 4))

# ---- the wall: window, pegboard, tools ----
s = P(rect(0, SKY_TOP, W, SKY_H), grad('#5a3d58', '#b0705a'), None) + ''.join(P(rect(i * 300, SKY_TOP, 292, SKY_H), '#7a4a58', None, extra=f'fill-opacity="{.25 + .12 * (i % 3)}"') for i in range(8))
m.sky = s
win = P(rect(0, 0, 520, 420, 12), '#8a5040', None) + P(rect(22, 22, 476, 376, 6), grad('#8fc8f0', '#fff0c8'), None) + cloud(170, 150, 1, '#ffffff', .8) + cloud(380, 250, .8, '#ffffff', .7) + P(rect(250, 22, 20, 376), '#8a5040', None) + P(rect(22, 196, 476, 18), '#8a5040', None)
m.far = at(940, 90, win) + P(poly([(960, 510), (1440, 510), (1760, 1250), (820, 1250)]), '#ffe0a0', None, extra='fill-opacity=".16"')
o = P(rect(120, 150, 640, 520, 14), '#94604e', None) + ''.join(P(ell(160 + i * 50, 190 + j * 50, 4), '#6e4444', None) for i in range(12) for j in range(9)) + P(rect(1640, 120, 640, 480, 14), '#94604e', None) + ''.join(P(ell(1680 + i * 50, 160 + j * 50, 4), '#6e4444', None) for i in range(12) for j in range(9))
T, T2 = '#7a4c58', '#64404f'
o += at(260, 230, P('M-14 0H14V210H-14Z', T2, None) + P('M-70 -20H60Q84 0 60 40H-70Z', T, None)) + at(520, 220, P('M-40 0Q0 40 40 0L60 30Q30 80 18 90V260H-18V90Q-30 80 -60 30Z', T, None))
o += at(1780, 190, P('M0 0H230L190 74H0Z', T, None) + P(rect(-60, -10, 70, 100, 20), T2, None)) + at(2150, 180, P(rect(-10, 0, 20, 150), T, None) + P(rect(-26, 150, 52, 120, 14), T2, None))
m.near = o + P(rect(0, 860, W, 450), '#5a3846', None) + P(rect(0, 850, W, 18), '#7a4c54', None)

m.caps = [[0, 0, W, H, 'none']]
m.duel((1060, 722), (770, 750)); m.duel((700, 880), (980, 900)); m.duel((470, 880), (395, 900)); m.duel((680, 590), (640, 560))
m.crates = [[440, 480], [560, 660], [990, 1100], [1390, 1620], [2060, 2200]]
m.barrels = [[1100, 872], [1330, 892], [2075, 900], [1030, 640]]
