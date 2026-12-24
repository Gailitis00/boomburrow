"""4. Market Square (easy): a cobbled square with stalls, a fountain that stays, a bakery on the left, an inn on the right and a canal."""
from kit import *
C = W / 2
m = Map('market-square', 'Market Square', 1, 'market', 'Stalls, a fountain and a canal. Mind the fireworks.')
m.water, m.wind = 1090, (0, .3)
STO, STO_L, STO_D = '#c4b4a4', '#e4d8c8', '#8d7c88'
G = 870
def paving(x0, x1, seed):
    r = random.Random(seed); d = rect(x0, G, x1 - x0, 1210 - G); b = ''
    for j, y in enumerate(range(G + 30, 1210, 34)):
        x = x0 - (j % 2) * 34
        while x < x1:
            w = r.uniform(58, 92); f = mix(mix(STO, '#7a6470', min(1, j / 7)), r.choice((STO_L, STO_D)), r.uniform(0, .3)); b += P(rect(x + 2, y + 2, w - 4, 30, 8), f, '#5a4858', 2.4); x += w
    m.add(d, shape(d, '#5a4858', P(rect(x0, G, x1 - x0, 30), STO_L, None) + L(''.join(f'M{x} {G + 2}v26' for x in range(x0 + 30, x1, 46)), 2.4, STO_D) + L(f'M{x0} {G + 30}H{x1}', 3) + b))
paving(-10, 1500, 3); paving(1610, 2410, 7)
# stone bridge over the canal
d = f'M1462 {G + 6}Q1500 {G - 26} 1555 {G - 30}Q1612 {G - 26} 1648 {G + 6}V{G + 74}Q1600 {G + 22} 1555 {G + 22}Q1512 {G + 22} 1462 {G + 74}Z'
m.add(d, shape(d, STO, L(''.join(f'M{1470 + i * 26} {G - 40}V{G + 80}' for i in range(8)), 2.6, STO_D) + P(f'M1462 {G + 10}Q1500 {G - 20} 1555 {G - 24}Q1612 {G - 20} 1648 {G + 10}', 'none', STO_L, 9)))

def house(x, w, h, wall, roof, dark, seed, sign):
    """Half-timbered house; the roof is a real place to stand."""
    a = w / 2; d = rect(-a, -h, w, h + 8); b = P(rect(a - w * .3, -h, w * .3, h + 10), dark, None, extra='fill-opacity=".28"')
    b += ''.join(L(p, 12) + L(p, 7, '#8a5038') for p in (f'M{-a + 5} 0V{-h}', f'M{a - 5} 0V{-h}', f'M{-a} {-h + 5}H{a}', f'M{-a} {-h * .52:.0f}H{a}', f'M0 {-h * .52:.0f}V{-h}', f'M{-a + 8} {-h * .52:.0f}L{-a * .55:.0f} {-h}', f'M{a - 8} {-h * .52:.0f}L{a * .55:.0f} {-h}'))
    win = lambda u, v, s=30: P(rect(u - s / 2, v, s, s, 3), grad('#ffe98f', '#f59a3c'), INK, 3) + L(f'M{u} {v}v{s}M{u - s / 2} {v + s / 2}h{s}')
    b += win(-a * .5, -h * .86) + win(a * .5, -h * .86) + win(-a * .52, -h * .4, 34) + P(arch(a * .2, 4, 40, 58), '#7a3a48' if seed % 2 else '#3f6f6a', INK, 3) + sign
    m.put(x, G, d, shape(d, wall, b))
    q = poly([(-a - 26, -h + 18), (-a - 16, -h - 6), (-a * .42, -h - 74), (a * .42, -h - 74), (a + 16, -h - 6), (a + 26, -h + 18)])
    t = P(poly([(a * .3, -h - 84), (a + 40, -h - 6), (a + 40, -h + 24), (a * .7, -h + 24)]), mix(roof, '#241a48', .4), None) + ''.join(L(smooth([(-a - 40 + i * 14, -h - y + (5 if i % 2 else -3)) for i in range(int((w + 80) / 14) + 1)]), 2.8, INK, .7) for y in (48, 26, 4))
    m.put(x, G, q, shape(q, roof, t))
house(110, 210, 128, '#f4e2c4', '#d8743c', '#7a3a48', 1, P(rect(-44, -60, 0, 0), 'none', None) + P(ell(0, -48, 17, 12), '#e8b062', INK, 3) + L('M-8 -53l5 9M2 -54l5 10', 2.6))
house(2288, 250, 118, '#d8e0ee', '#4f6fae', '#3a3466', 2, P(rect(-20, -58, 26, 26, 4), '#46a07e', INK, 3) + P(rect(-13, -51, 12, 14, 2), '#ffd766', INK, 2.2) + L('M-1 -48q6 4 0 9', 2.4))

def stall(x, w, c, goods, tilt=0):
    """Counter as low cover, awning as a step up."""
    a = w / 2; d = rect(-a, -32, w, 40); m.put(x, G, d, shape(d, WOOD, planks(-a, -32, w, 40, 6, 3, '#b0703f', vertical=True) + P(rect(-a - 4, -34, w + 8, 10), WOOD_L, INK, IN)))
    q = poly([(-a + 6, -104), (a - 6, -104), (a + 14, -78), (-a - 14, -78)]); n = 7; b = ''
    for i in range(n): u0, u1 = -a + 6 + (w - 12) * i / n, -a + 6 + (w - 12) * (i + 1) / n; v0, v1 = -a - 14 + (w + 28) * i / n, -a - 14 + (w + 28) * (i + 1) / n; b += P(poly([(u0, -106), (u1, -106), (v1, -70), (v0, -70)]), c if i % 2 == 0 else '#ffffff', INK, 2.4)
    m.put(x, G, q, shape(q, c, b)); m.back += ''.join(P(rect(x + u, G - 82, 9, 52), '#8a5038', INK, 2.6) for u in (-a + 2, a - 11))
    m.deco(x, G - 32, goods, (-a, -26, a, 3))
fruit = lambda cs: ''.join(P(ell(-42 + i * 14, -6 - (i % 2) * 6, 8), cs[i % len(cs)], INK, 2.4) for i in range(7))
stall(520, 150, '#d8434c', fruit(('#d8434c', '#f6a03c', '#8ed05a')))
stall(1010, 136, '#46a07e', ''.join(P(rect(-46 + i * 25, -20, 16, 21, 5), c, INK, 2.4) + P(rect(-43 + i * 25, -25, 10, 6), '#e2b274', INK, 2) for i, c in enumerate(('#4f8fe0', '#a05ad0', '#f6c445', '#d8743c'))))
stall(1800, 160, '#4f8fe0', ''.join(P(f'M{-56 + i * 32} -6q10 -12 22 0l8 -6v12l-8 -6q-12 12 -22 0Z', c, INK, 2.4) for i, c in enumerate(('#8fc4ea', '#ff9f96', '#8fc4ea'))))

# ---- fountain: stone that stays ----
d = 'M-104 8V-24H104V8Z'; m.put(1258, G, d, lit(d, STO, STO_L, STO_D, -104, 104, -26, 10, P(rect(-104, -26, 208, 9), STO_L, INK, IN) + L('M-60 -14V8M-20 -14V8M20 -14V8M60 -14V8', 2.4, STO_D)), hard=True)
d = poly([(-15, -20), (-11, -66), (-46, -78), (-46, -90), (46, -90), (46, -78), (11, -66), (15, -20)]); m.put(1258, G, d, lit(d, STO, STO_L, STO_D, -46, 46, -92, -18), hard=True)
m.deco(1258, G - 90, P(ell(0, -10, 8, 12), '#f6c445', INK, 3) + P('M-3 -20Q-40 -58 -62 14Q-40 -30 -6 -8ZM3 -20Q40 -58 62 14Q40 -30 6 -8Z', '#a9e0ff', INK, 2.4), (-64, -50, 64, 5))

# ---- crates, hay cart, a stack of sacks ----
boxes(m, 700, G, (38, 34), (34, 28)); boxes(m, 1950, G, (36, 32))
d = 'M-44 4V-18Q-20 -36 10 -34Q40 -32 46 -18V4Z'; m.put(850, G, d, shape(d, '#f0c860', P(rect(14, -40, 40, 50), '#c8923c', None) + P(rect(-50, -12, 100, 20), WOOD, INK, 3)))
for u, v in ((44, 0),): q = smooth([(-22, 6), (-24, -16), (-8, -30), (10, -30), (24, -14), (22, 6)]) + 'Z'; m.put(1390 + u, G, q, shape(q, '#d8b888', P(ell(16, -4, 18, 26), '#a8845c', None) + L('M-8 -24H9', 3)))

# ---- decorations ----
for x in (330, 620, 1130, 1700, 2030): m.deco(x, G, lamp(74), (-44, -118, 44, 3))
tub = lambda: P(poly([(-18, 3), (-22, -16), (22, -16), (18, 3)]), '#b0603f', INK, 3) + at(0, -16, bush(.7))
m.deco(780, G, tub(), (-28, -44, 28, 4)); m.deco(1900, G, tub(), (-28, -44, 28, 4))
m.back += P(rect(1494, 850, 122, 360), '#4a5a80', None) + ''.join(P(rect(1500 + (j % 2) * 28, 900 + j * 36, 52, 22, 5), '#5a6c94', None) for j in range(6))

# ---- town behind ----
sky(m, '#4f9ee4', '#ffeccc', (1840, 170, 76, '#fff6cc', '#fffbe0'), ((340, 180, 2, .9), (1080, 120, 1.7, .85), (1480, 330, 1.5, .7), (2200, 330, 1.8, .8), (700, 400, 1.2, .6)))
def town(y, seed, cs, k):
    r = random.Random(seed); o = ''; x = -40
    while x < W + 60:
        w = r.uniform(110, 190) * k; h = r.uniform(150, 280) * k; a, b = r.choice(cs)
        o += P(rect(x, y - h, w, h + 400), a, None) + P(poly([(x - 12, y - h + 4), (x + w * .5, y - h - w * .5), (x + w + 12, y - h + 4)]), b, None) + ''.join(P(rect(x + w * u, y - h + 26 * k + v * 60 * k, 18 * k, 26 * k, 4), '#ffe9a8', None) for u in (.2, .6) for v in range(int(h / 70 / k)))
        x += w + r.uniform(0, 14)
    return o
m.far = town(860, 4, (('#a9b2dc', '#8f97cc'), ('#b8b4dc', '#9a92c8')), .95)
t = P(rect(-56, -430, 112, 500), '#c79a94', None) + P(rect(16, -430, 40, 500), '#b0828a', None) + P(poly([(-72, -424), (0, -560), (72, -424)]), '#8a5f7c', None) + P(ell(0, -360, 34), '#fff3d2', None) + L('M0 -384V-360L16 -350', 6, '#8a5f7c')
m.near = at(1330, 870, t) + town(872, 9, (('#e0b898', '#b87a72'), ('#d8a88c', '#a8706c'), ('#e8c8a4', '#c08474')), .9) + P(rect(0, 866, W, 440), '#c0a494', None)

m.duel((878, G), (840, G)); m.duel((552, G), (712, G)); m.duel((280, G), (488, G)); m.duel((85, G), (184, G))
m.crates = [[350, 480], [640, 960], [1100, 1420], [1680, 2040]]
m.barrels = [[405, G], [1555, G - 28], [2130, G]]
