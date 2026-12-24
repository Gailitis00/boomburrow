"""1. Snowy Village (easy): the village from the main menu. Two cottages, a river with a bridge, low cover everywhere."""
from kit import *
C = W / 2
m = Map('snowy-village', 'Snowy Village', 1, 'snow', 'Two cottages, a frozen river and a bridge you can blow up.')
m.water, m.wind = 1120, (0, .3)

# ---- ground: the left rises gently to an igloo, the right ends in a snow hill with a cave ----
LINE = [(56, 870), (110, 866), (170, 862), (300, 866), (430, 870), (670, 870), (770, 864), (850, 846), (930, 828), (1030, 824), (1072, 826), (1104, 778), (1165, 762), (1215, 758)]
LINE_R = [(56, 870), (110, 866), (200, 863), (300, 866), (430, 870), (640, 870), (730, 860), (800, 838), (860, 822), (906, 816), (922, 768), (950, 742), (1010, 730), (1090, 728), (1215, 712)]
EARTH, EARTH_L, EARTH_D, DEEP = '#6272b0', '#8294cd', '#4d5996', '#3b4379'
def ground(X, side):
    top = [(X(a), b) for a, b in (LINE if side == 'left' else LINE_R)]
    d = join(top, [(X(1215), 1200), (X(92), 1200), (X(78), 1080), (X(64), 970)])
    r = random.Random(4 if side == 'left' else 9)
    wave = lambda y, a: smooth([(X(40 + i * 66), y + a * math.sin(i * 1.3) + r.uniform(-7, 7)) for i in range(19)])
    b = P(wave(912, 9) + f'L{X(1230)} 1200L{X(30)} 1200Z', EARTH_D, None) + P(wave(1010, 13) + f'L{X(1230)} 1200L{X(30)} 1200Z', DEEP, None)
    b += L(wave(912, 9).replace('M', 'M', 1), 3, INK, .35)
    pts = scatter(3 if side == 'left' else 8, min(X(110), X(1180)), max(X(110), X(1180)), 925, 1160, 24, 92)
    m.add(d, shape(d, EARTH, P(smooth([(x, y + 26) for x, y in top]), 'none', EARTH_L, 14) + b + stones(pts, '#8d9bcd', 5, 17, 34)))
m.both(ground)
m.hole(f'M{C + 890} 816V776H{C + 1040}Q{C + 1086} 778 {C + 1084} 802Q{C + 1082} 816 {C + 1060} 816Z')      # the cave

# ---- bridge ----
up = [(C - 150, 868), (C - 95, 852), (C - 45, 838), (C, 833), (C + 45, 838), (C + 95, 852), (C + 150, 868)]
d = smooth(up) + 'L' + smooth([(x, y + 50 - abs(x - C) * .02) for x, y in up][::-1])[1:] + 'Z'
b = planks(C - 150, 820, 300, 110, 15, 6, vertical=True) + P(smooth([(x, y + 44) for x, y in up]), 'none', WOOD_D, 13)
m.add(d, shape(d, WOOD, b))

# ---- cottages ----
def window(x, y, w=30, h=30):
    return P(rect(x, y, w, h, 4), grad('#ffe98f', '#f59a3c'), INK, 3.4) + L(f'M{x + w / 2} {y}V{y + h}M{x} {y + h / 2}H{x + w}') + P(rect(x - 4, y + h - 1, w + 8, 7, 3), '#ffffff', INK, 2.4)
def door(x, y, w, h, c, wreath=False):
    o = P(arch(x - 5, y, w + 10, h + 5), '#e3ad72', INK, 3) + clip(arch(x, y, w, h), P(arch(x, y, w, h), c, None) + L(f'M{x + w / 3} {y}V{y - h}M{x + w * 2 / 3} {y}V{y - h}', 2.4) + P(rect(x + w * .66, y - h, w, h), '#241a48', None, extra='fill-opacity=".25"')) + P(arch(x, y, w, h), 'none', INK, 3)
    if wreath: o += P(ell(x + w / 2, y - h * .62, 9), 'none', INK, 9.5) + P(ell(x + w / 2, y - h * .62, 9), 'none', '#46a07e', 5) + P(ell(x + w / 2, y - h * .62 + 9, 3.4), '#d8434c', INK, 1.6)
    return o + P(ell(x + w - 7, y - h * .42, 2.8), '#f6c445', INK, 1.6)
def cottage(X, side):
    left = side == 'left'; cx = X(545 if left else 500); g = 872; wl, wr = cx - 98, cx + 98
    wall = rect(wl, 780, 196, g - 780 + 14)
    wood = planks(wl, 780, 196, 106, 6, 3 if left else 5, '#c07c48' if left else '#a85a48') + P(rect(wr - 44, 780, 50, 110), '#4a2440', None, extra='fill-opacity=".3"')
    for px in (wl, cx - 8, wr - 16): wood += P(rect(px, 780, 16, 106), '#8a5038', INK, 2.6) + P(rect(px + 2, 780, 4, 106), WOOD_L, None)
    if left:   # the shop: open counter with a striped awning
        wood += P(rect(cx - 78, 812, 66, 38, 3), grad('#ffe98f', '#f0a050'), INK, 3) + P(ell(cx - 60, 842, 8), '#3b3860', INK, 2.4) + P(poly([(cx - 47, 850), (cx - 41, 832), (cx - 33, 832), (cx - 27, 850)]), '#a05ad0', INK, 2.4) + P(rect(cx - 24, 836, 12, 14), '#d8434c', INK, 2.4)
        wood += P(rect(cx - 82, 848, 74, 32, 2), '#8a5038', INK, 3) + door(cx + 28, g, 36, 58, '#8a5038')
        for i in range(6): wood += P(f'M{cx - 86 + i * 13.5} 798L{cx - 90 + i * 14.8} 818q7.400 9 14.800 0L{cx - 72.5 + i * 13.5} 798Z', '#ffffff' if i % 2 else '#d8434c', INK, 2.4)
    else: wood += window(cx - 74, 816) + window(cx - 40, 816) + door(cx + 26, g, 38, 60, '#a0303c', True)
    m.add(wall, shape(wall, WOOD, wood))
    roof = [(cx - 126, 800), (cx - 118, 780), (cx - 10, 688), (cx + 10, 688), (cx + 118, 780), (cx + 126, 800)]
    rc, rd = ('#c8424c', '#8e2444') if left else ('#2f8f8c', '#1f5a6c'); d = poly(roof)
    t = P(poly([(cx + 14, 680), (cx + 130, 780), (cx + 130, 804), (cx + 60, 804)]), rd, None)
    for y in (738, 758, 778): t += L(smooth([(cx - 140 + i * 14, y + (5 if i % 2 else -3)) for i in range(21)]), 2.8, INK, .75)
    m.add(d, shape(d, rc, t))
    # gable sign over the shop, round window over the home
    if left: m.terrain[-1] = (d, m.terrain[-1][1] + P(rect(cx - 40, 738, 80, 30, 4), '#c98a52', INK, 3) + P(rect(cx - 37, 741, 74, 7), WOOD_L, None) + WORD_SHOP(cx, 753))
    else: m.terrain[-1] = (d, m.terrain[-1][1] + P(ell(cx, 750, 15), grad('#ffe98f', '#f59a3c'), INK, 3.4) + L(f'M{cx} 735V765M{cx - 15} 750H{cx + 15}'))
def chimney(left):
    """On the roof, but only for show: nobody gets stuck behind it."""
    d = poly([(-14, 16), (-14, -36), (14, -36), (14, -8)]); f = P(d, '#a85a50', None) + P(rect(4, -40, 12, 60), '#5a2a3c', None, extra='fill-opacity=".4"') + L('M-14 -18H14M-14 -2H14M0 -18V-2M-5 -2V12', 2.2)
    o = clip(d, f) + P(d, 'none', INK, 3.4) + P(rect(-18, -46, 36, 12, 5), '#ffffff', INK, 3) + ''.join(P(ell(a, b, r), '#cfd9f3', None, extra='fill-opacity=".5"') for a, b, r in ((4, -60, 9), (12, -78, 12), (6, -100, 15)))
    return o if left else flip(o, 0)
def WORD_SHOP(cx, cy):
    g = {'S': 'M9 1.500Q5 -1 1.500 1.500Q-.5 5 5 7Q10.500 9 8.500 12.500Q5 15 .5 12.500', 'H': 'M0 0V14M9 0V14M0 7H9', 'O': 'M5 0Q0 0 0 7Q0 14 5 14Q10 14 10 7Q10 0 5 0Z', 'P': 'M0 14V0H5Q9.500 0 9.500 4Q9.500 8 5 8H0'}
    o = ''
    for w, c in ((8, INK), (3.8, '#ffd24a')): o += ''.join(f'<path transform="translate({cx - 28 + i * 15.5} {cy - 6.500})" d="{g[ch]}" fill="none" stroke="{c}" stroke-width="{w}"/>' for i, ch in enumerate('SHOP'))
    return o
m.both(cottage)

for dx, left in ((-603, True), (558, False)): m.deco(C + dx, 729, chimney(left), (-22, -118, 24, 18))

# ---- low cover ----
def fort(x, g):
    """A wall of snow blocks."""
    d = smooth([(x - 40, g + 8), (x - 36, g - 26), (x - 24, g - 40), (x, g - 43), (x + 24, g - 40), (x + 36, g - 26), (x + 40, g + 8)]) + 'Z'
    m.add(d, shape(d, '#dfeafd', P(rect(x + 14, g - 52, 40, 70), '#a9c4ee', None) + L(f'M{x - 40} {g - 14}H{x + 40}M{x - 12} {g - 34}V{g - 14}M{x + 14} {g - 34}V{g - 14}M{x - 26} {g - 14}V{g + 8}M{x + 2} {g - 14}V{g + 8}M{x + 24} {g - 14}V{g + 8}', 2.4, '#7d9bd6')))
def cover(X, side):
    left = side == 'left'; s = -1 if left else 1
    # snow fort wall near the river
    fort(X(238 if left else 806), 872 if left else 840)
    if not left:              # two crates by the river, and a woodshed behind the house
        for v in (218, 254): m.add(poly([(X(v) - 18, 872), (X(v) - 18, 832), (X(v) + 18, 832), (X(v) + 18, 872)]), at(X(v), 868, crate(36, 36, WOOD if v == 218 else '#a05a3a')[1]))
        d = poly([(X(596), 880), (X(596), 806), (X(672), 828), (X(672), 880)]); m.add(d, shape(d, '#a85a48', planks(X(596), 800, 76, 90, 4, 9, '#a85a48') + P(poly([(X(590), 800), (X(676), 826), (X(676), 840), (X(590), 814)]), '#1f5a6c', INK, IN)))
    # crate by the front wall: the first step up to the roof
    x = X(375 if left else 383); art = crate(38, 34)[1]
    m.add(poly([(x - 19, 872), (x - 19, 838), (x + 19, 838), (x + 19, 872)]), at(x, 872, art))
    # log pile against the cottage
    x = X(680 if left else 707); logs = [(-24, -9), (0, -9), (24, -9), (-12, -27), (12, -27)]
    d = poly([(x - 37, 876), (x - 37, 855), (x - 24, 836), (x + 24, 836), (x + 37, 855), (x + 37, 876)])
    b = ''.join(P(ell(x + a, 868 + c, 11.5), '#e3b27a', INK, 3) + P(ell(x + a, 868 + c, 5.5), 'none', '#a8683f', 2.2) for a, c in logs)
    m.add(d, shape(d, '#8a5038', b))
    if not left: return
    # stone well
    x = X(806); d = poly([(x - 28, 866), (x - 25, 822), (x + 25, 822), (x + 28, 866)])
    m.add(d, shape(d, '#a3b1d3', P(rect(x + 8, 815, 30, 60), '#6f80ae', None) + L(f'M{x - 30} 838H{x + 30}M{x - 30} 852H{x + 30}M{x - 8} 822V838M{x + 12} 822V838M{x - 16} 838V852M{x + 3} 838V852M{x + 18} 838V852')))
    # igloo on the hill, its door towards the village; big enough to hide in
    x = X(1046); g = 840; R = 72; dx = x - s * 78
    pa, pb = sorted((dx - s * 24, dx + s * 46)); porch = f'M{pa} {g + 6}V{g - 44}Q{pa} {g - 62} {pa + 18} {g - 62}H{pb - 18}Q{pb} {g - 62} {pb} {g - 44}V{g + 6}Z'
    m.add(porch, shape(porch, '#dfeafd', P(rect(dx + 4, g - 70, 60, 80), '#a9c4ee', None) + L(f'M{pa} {g - 44}H{pb}', 2.6, '#7d9bd6')))
    dome = f'M{x - R} {g + 6}V{g - 8}A{R} {R - 4} 0 0 1 {x + R} {g - 8}V{g + 6}Z'
    m.add(dome, shape(dome, '#e6effe', P(ell(x + 40, g - 8, 50, 70), '#a9c4ee', None) + L(f'M{x - R} {g - 24}H{x + R}M{x - R} {g - 46}H{x + R}M{x - 36} {g - 46}V{g - 24}M{x + 34} {g - 46}V{g - 24}M{x - 8} {g - 80}V{g - 46}M{x + s * 48} {g - 24}V{g}', 2.6, '#7d9bd6')))
    m.hole(f'M{x - 47} {g - 13}V{g - 20}A47 34 0 0 1 {x + 47} {g - 20}V{g - 13}Z'); m.hole(rect(min(x, x - s * 112), g - 47, 112, 34, 9))
m.both(cover)

# ---- behind the terrain: inside of the igloo and the cottages ----
m.back = P(smooth([(C - 175, 905), (C - 90, 884), (C, 893), (C + 90, 882), (C + 175, 905)]) + f'L{C + 175} 1200L{C - 175} 1200Z', '#33407c', None) + P(smooth([(C - 175, 980), (C - 80, 960), (C, 975), (C + 80, 955), (C + 175, 980)]) + f'L{C + 175} 1200L{C - 175} 1200Z', '#2a3569', None) + ''.join(P(poly([(C + a - 9, 850), (C + a + 9, 850), (C + a, 850 + h)]), '#9fc4f0', None) for a, h in ())
for sx in (-1, 1):
    if sx < 0:
        x = C + sx * 1046; m.back += P(f'M{x - 60} 834V816A60 54 0 0 1 {x + 60} 816V834Z', '#56679f', None) + P(rect(min(x, x - sx * 118), 786, 118, 46), '#56679f', None)
    else: m.back += P(rect(C + 926, 764, 170, 58), '#3f4c86', None) + L(f'M{C + 940} 790l18 -8M{C + 1000} 800l22 -6M{C + 1050} 786l14 6', 3, '#33407c')
    x = C + (-545 if sx < 0 else 500); m.back += P(poly([(x - 92, 878), (x - 92, 786), (x, 706), (x + 92, 786), (x + 92, 878)]), '#4b3354', None) + ''.join(L(f'M{x - 92} {y}H{x + 92}', 2.4, '#38264a') for y in (796, 822, 848)) + P(rect(x - 22, 834, 44, 40, 4), '#6d5470', None) + P(ell(x, 862, 13, 11), '#f59a3c', None) + P(ell(x, 865, 7, 7), '#ffe98f', None)

# ---- decorations ----
def deco(X, side):
    left = side == 'left'
    m.deco(X(140), 862, lamp(70), (-44, -112, 44, 2))
    m.deco(X(424 if left else 338), 870, lamp(56), (-44, -100, 44, 2))
    m.deco(X(888 if left else 1130), 839 if left else 724, pine(0, 4, .62), (-44, -134, 44, 6))
    if not left: m.deco(X(1040), 730, pine(0, 4, .45), (-34, -98, 34, 6))
    m.deco(X(742 if left else 764), 866 if left else 850, pine(0, 4, .42), (-32, -92, 32, 6))
m.both(deco)
snowman = P(ell(0, -13, 17, 15), '#ffffff', INK, 3) + P(ell(5, -10, 11, 11), '#c3daf9', None) + P(ell(0, -36, 12, 12), '#ffffff', INK, 3) + P(ell(-2, -39, 1.7), INK, None) + P(ell(5, -39, 1.7), INK, None) + P(poly([(2, -36), (15, -34), (2, -32)]), '#f0903c', INK, 1.8) + L('M-11 -27Q0 -21 12 -27', 6.5) + L('M-11 -27Q0 -21 12 -27', 3.4, '#d8434c') + P(rect(-8, -62, 16, 15, 2), '#4d4a78', INK, 2.6) + P(rect(-13, -49, 26, 5, 2), '#4d4a78', INK, 2.6) + L('M-15 -20L-28 -32M15 -20L27 -30', 3)
m.deco(C - 293, 866, snowman, (-32, -66, 30, 4))
gift = lambda x, w, h, c, r: P(rect(x, -h, w, h, 2), c, INK, IN) + P(rect(x + w * .4, -h, w * .2, h), r, INK, 1.6) + L(f'M{x + w / 2} {-h}q-9 -9 -10 -1q0 3 10 1q9 -9 10 -1q0 3 -10 1', 2.6, r)
m.deco(C + 293, 866, gift(-26, 24, 22, '#d8434c', '#ffe07a') + gift(4, 20, 17, '#4f8fe0', '#ffffff') + gift(-10, 18, 14, '#46a07e', '#ffe07a'), (-30, -36, 28, 4))
rail = lambda s: P(rect(-5, -34, 10, 36, 2), WOOD, INK, IN) + P(ell(0, -35, 8, 5), '#ffffff', INK, 2)
for dx in (-112, 112): m.deco(C + dx, 856 if abs(dx) > 100 else 842, rail(1), (-9, -42, 9, 4))

# ---- sky, mountains, village ----
r = random.Random(7)
s = P(rect(0, SKY_TOP, W, SKY_H), grad('#1b2658', '#7a97dc'), None)
s += f'<path d="M0 60C300 -20 700 160 1150 40C1600 -80 1900 120 2400 0L2400 190C1900 300 1600 100 1150 220C700 330 300 160 0 250Z" fill="{grad("#5fc0c8", "#4a7fd0", 0, 0, 0, 1, .28, 0)}"/>'
s += ''.join(P(ell(r.uniform(0, W), r.uniform(-290, 420), a), '#eaf4ff', None, extra=f'fill-opacity="{r.uniform(.5, .95):.2f}"') for a in [r.choice((1.8, 2.4, 3.2)) for _ in range(110)])
moon = ell(1760, 200, 84); s += P(ell(1760, 200, 270), rgrad('#cfe6ff', .55), None) + clip(moon, P(moon, '#f4f8ff', None) + P(ell(1800, 230, 92), '#c7d4f3', None) + P(ell(1770, 192, 78), '#f4f8ff', None) + ''.join(P(ell(*c), '#bfcdf0', None) for c in ((1728, 172, 17, 14), (1778, 232, 22, 17), (1790, 162, 10, 9)))) + P(moon, 'none', INK, 6)
s += cloud(420, 190, 1.5, '#4a60a8', .7) + cloud(1160, 330, 1.1, '#5a73bb', .6) + cloud(2140, 380, 1.6, '#5a73bb', .6)
m.sky = s
def peak(x, base, w, h, a, b, cap):
    q = lambda u, v: (x + w * u * v, base - h + h * v)
    return P(poly([q(-.5, 1), q(0, 0), q(.5, 1)]), a, None) + P(poly([q(0, 0), q(.5, 1), q(.06, 1), q(.05, .5)]), b, None) + P(poly([q(-.5, .3), q(0, 0), q(.5, .3), q(.2, .22), q(.02, .4), q(-.22, .22)]), cap, None)
o = ''
for x, w, h in ((60, 620, 470), (520, 560, 380), (900, 680, 520), (1380, 600, 420), (1760, 700, 540), (2240, 640, 460)): o += peak(x, 960, w, h, '#5a73bd', '#4a60a8', '#a9bde8')
for x, w, h in ((260, 520, 330), (720, 560, 350), (1160, 500, 300), (1580, 560, 360), (2020, 540, 330)): o += peak(x, 1000, w, h, '#6b86cd', '#5872ba', '#cfdcf7')
m.far = o + P(rect(0, 940, W, 360), grad('#7f9adb', '#a6bdec'), None)
def hut(x, y, s, f):
    a, b, c = '#7f8fd0', '#6f7dc0', '#ffd98a'
    return at(x, y, P(rect(-46, -52, 92, 56), a, None) + P(rect(14, -52, 32, 56), b, None) + P(poly([(-60, -48), (0, -100), (60, -48)]), '#dfe9fd', None) + P(poly([(0, -100), (60, -48), (22, -48)]), '#bccff5', None) + P(rect(26, -108, 14, 34), b, None) + ''.join(P(rect(u, -36, 16, 18, 2), c, None) for u in ((-34, 6) if f else (-20, 18))), s)
n = P(smooth([(i * 200, 846 + 22 * math.sin(i * 1.7)) for i in range(13)]) + f'L{W} 1300L0 1300Z', '#90a9e2', None)
for x, y, sc in ((120, 850, .7), (700, 846, .6), (1010, 850, .7), (1480, 856, .66), (1690, 850, .62), (2280, 842, .7)): n += pine(x, y, sc, '#5c83bf', '#4f73b2', True, '#4f73b2', '#cfdcf7', 0)
for x, y, sc, f in ((300, 868, 1.15, 1), (520, 872, .95, 0), (860, 866, 1.05, 1), (1610, 872, 1.1, 0), (1960, 866, 1.2, 1), (2150, 872, .9, 0)): n += hut(x, y, sc, f)
ch = P(rect(-34, -150, 68, 156), '#7f8fd0', None) + P(rect(8, -150, 26, 156), '#6f7dc0', None) + P(poly([(-46, -146), (0, -250), (46, -146)]), '#dfe9fd', None) + P(poly([(0, -250), (46, -146), (12, -146)]), '#bccff5', None) + P(ell(0, -112, 18), '#ffe7ad', None) + L('M0 -122V-112L8 -108', 3.5, '#6f7dc0') + P(arch(-13, 6, 26, 48), '#ffd98a', None) + P(rect(34, -62, 84, 68), '#7f8fd0', None) + P(poly([(28, -58), (76, -104), (126, -58)]), '#dfe9fd', None) + P(rect(52, -40, 14, 24, 6), '#ffd98a', None) + P(rect(84, -40, 14, 24, 6), '#ffd98a', None)
n += at(1230, 872, ch, 1.2)
n += P(smooth([(i * 200, 902 + 14 * math.sin(i * 2.1 + 1)) for i in range(13)]) + f'L{W} 1300L0 1300Z', '#a9bfee', None)
m.near = n

# ---- play data ----
m.duel((330, 867), (322, 867)); m.duel((755, 865), (757, 852)); m.duel((855, 846), (858, 822)); m.duel((922, 832), (916, 816))
m.crates = [[C - 420, C - 160], [C + 160, C + 420], [C - 940, C - 740], [C + 740, C + 940], [C - 80, C + 80]]
m.barrels = [[C, 833], [C - 185, 862], [C + 185, 862]]
