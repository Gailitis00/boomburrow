"""5. Castle Arena (medium): the arena castle from the main menu, seen from the front. A tall gatehouse on the left and a long, lower wall on
the right, a moat, stairs down to the yard, and a keep in the middle with a passage below, a throne hall above and a battlement on top."""
from kit import *
C = W / 2
m = Map('castle-arena', 'Castle Arena', 2, 'castle', 'Hold the battlements or fight in the yard. Mind the moat.')
m.water, m.wind = 1010, (.1, .6)
ST, ST_L, ST_D, ST_J = '#a3b1d3', '#c6d0ea', '#7484b4', '#5d6b9e'      # stone: base, light, shade, joints
RED, RED_D, GOLD = '#d8434c', '#8e2444', '#f6c445'
YARD, TOWER, HALL, ROOF = 880, 690, 764, 636

def masonry(x0, y0, x1, y1, seed, c=ST, bw=58, bh=30):
    """Big blocks with only some of the joints drawn, like the towers on the menu."""
    r = random.Random(seed); o = P(rect(x0, y0, x1 - x0, y1 - y0), c, None); d = ''
    for j, y in enumerate(range(int(y0), int(y1), bh)):
        for i in range(int((x1 - x0) // bw) + 2):
            x = x0 - (j % 2) * bw / 2 + i * bw
            if r.random() < .22: o += P(rect(x, y, bw, bh), mix(c, r.choice((ST_L, ST_D)), .45), None)
            if r.random() < .6: d += f'M{x:.0f} {y + bh}H{x + bw * r.uniform(.55, 1):.0f}'
            if r.random() < .5: d += f'M{x:.0f} {y}V{y + bh}'
    return o + L(d, 2.6, ST_J)
def merlons(x0, x1, y, n, w=22, h=22):
    """Teeth along a battlement top."""
    s = (x1 - x0 - w) / (n - 1); return [rect(x0 + i * s, y - h, w, h + 8) for i in range(n)]
def banner(x, y, w, h):
    d = poly([(x - w / 2, y), (x + w / 2, y), (x + w / 2, y + h), (x, y + h - 14), (x - w / 2, y + h)])
    return clip(d, P(d, RED, None) + P(rect(x + w * .14, y, w, h), RED_D, None) + P(poly([(x, y + h * .22), (x + w * .24, y + h * .42), (x, y + h * .62), (x - w * .24, y + h * .42)]), GOLD, INK, 2.4)) + P(d, 'none', INK, 3) + L(f'M{x - w / 2 - 5} {y}H{x + w / 2 + 5}', 8) + L(f'M{x - w / 2 - 5} {y}H{x + w / 2 + 5}', 4, '#e2b274')
def slit(x, y, w=14, h=30): return P(arch(x - w / 2, y + h, w, h), grad('#ffe98f', '#f59a3c'), INK, 3)

# ---- fields and the moat ----
def field(X, side):
    top = [(X(896), 876), (X(958), 873), (X(1010), 868), (X(1080), 858), (X(1150), 846), (X(1215), 838)]
    if side == 'right': top = [(X(896), 876), (X(960), 868), (X(1020), 846), (X(1090), 826), (X(1150), 820), (X(1215), 822)]
    d = join(top, [(X(1215), 1200), (X(906), 1200)]); s = 5 if side == 'left' else 11
    pts = scatter(s, min(X(930), X(1190)), max(X(930), X(1190)), 925, 1170, 13, 78)
    wave = smooth([(X(880 + i * 52), 902 + 8 * math.sin(i * 1.9)) for i in range(8)])
    m.add(d, shape(d, '#a8794c', P(smooth([(x, y + 24) for x, y in top]), 'none', '#c99a62', 14) + P(wave + f'L{X(1245)} 1200L{X(880)} 1200Z', '#8a5f46', None) + P(wave.replace('902', '902') + f'L{X(1245)} 1200L{X(880)} 1200Z', '#6b4650', None, extra='transform="translate(0 110)"') + stones(pts, '#a99bb0', s, 15, 28)))
    if side == 'right':      # crates and a barrel store instead of the hay cart, and a stone bridge
        x = X(1026); d = rect(x - 38, 812, 76, 44); m.add(d, shape(d, WOOD, planks(x - 38, 812, 38, 44, 3, 5) + planks(x, 812, 38, 44, 3, 8, '#a05a3a') + L(f'M{x} 810V860M{x - 38} 834H{x + 38}', 4)))
        d = f'M{X(786)} 874H{X(926)}V934Q{X(900)} 922 {X(853)} 920Q{X(806)} 922 {X(786)} 960Z'; m.add(d, shape(d, ST, masonry(X(786), 874, X(926), 964, 13) + P(rect(X(786), 874, 140, 9), ST_L, None)))
        return
    # hay cart as cover
    x = X(1022); d = 'M%.1f 872L%.1f 840Q%.1f 824 %.1f 828Q%.1f 820 %.1f 840L%.1f 872Z' % (x - 34, x - 38, x - 20, x, x + 24, x + 38, x + 34)
    m.add(d, shape(d, '#f0c860', P(rect(x + 8, 816, 40, 60), '#c8923c', None) + L(f'M{x - 26} 842l12 5M{x - 6} 834l14 6M{x + 10} 846l14 -5', 2.6, '#a8742c') + P(rect(x - 40, 852, 80, 20), WOOD, INK, 3) + P(rect(x - 40, 854, 80, 4), WOOD_L, None)))
    # drawbridge
    d = rect(min(X(786), X(926)), 874, 140, 44); m.add(d, shape(d, WOOD, planks(min(X(786), X(926)), 874, 140, 44, 7, 4, vertical=True) + P(rect(min(X(786), X(926)), 902, 140, 18), WOOD_D, INK, IN)))
m.both(field)

# ---- foundations: old stone nobody can blow up ----
def base(X, side):
    x = min(X(800), X(0)); d = rect(x, 930, 800, 280)
    m.hard(d, clip(d, masonry(x, 930, x + 800, 1210, 21 if side == 'left' else 22, '#5f6c9c', 84, 46) + P(rect(x, 1040, 800, 170), '#3c4678', None, extra='fill-opacity=".55"') + P(rect(x, 930, 800, 9), '#8d9bcd', None)))
m.both(base); d = rect(C - 800, 930, 1600, 280); m.solid[-1] = (m.solid[-1][0], m.solid[-1][1] + P(d, 'none', INK, OUT * 2))
# yard floor on top of them
d = rect(C - 700, YARD, 1400, 56)
m.add(d, shape(d, '#8a96be', P(rect(C - 700, YARD, 1400, 12), '#b9c4e2', None) + L(''.join(f'M{C - 700 + i * 74} {YARD}v56' for i in range(1, 19)) + f'M{C - 700} {YARD + 30}h1400', 2.6, ST_J)))

# ---- gatehouses with stairs ----
def gatehouse(X, side):
    s = -1 if side == 'left' else 1; T, IN_, n = (TOWER, 640, 20) if s < 0 else (736, 580, 14); wd = 800 - IN_; end = IN_ - n * 9; x0, x1 = sorted((X(IN_), X(800)))
    # stairs from the tower top into the yard: steps low enough to walk
    pts = [(X(IN_ + 5), T)]
    for i in range(n): pts += [(X(IN_ - i * 9), T + i * 7), (X(IN_ - i * 9), T + i * 7 + 7)]
    pts += [(X(end), YARD - 38), (X(IN_ + 5), YARD - 38)]; d = poly(pts); lo = min(p[0] for p in pts); hi = max(p[0] for p in pts)
    m.add(d, shape(d, ST, masonry(lo, T, hi, YARD + 10, 31) + P(poly([(X(IN_), T + 44), (X(end + 40), YARD - 30), (X(IN_), YARD - 30)]), ST_D, None, extra='fill-opacity=".45"')))
    # first step on its own, so the gate passage opens into the yard under the stairs
    a = min(X(end - 74), X(end - 36)); d = rect(a, YARD - 28, 38, 36); m.add(d, shape(d, ST_L, P(rect(a + 24, YARD - 30, 20, 40), ST_D, None)))
    d = rect(x0, T, wd, 940 - T); b = masonry(x0, T, x1, 940, 41 if s < 0 else 42) + P(rect(x0 + 4, T, 16, 250), ST_L, None) + P(rect(x1 - 52, T, 52, 250), ST_D, None, extra='fill-opacity=".75"')
    b += (slit(x0 + 40, 730) + slit(x1 - 40, 730) + banner((x0 + x1) / 2, 722, 38, 74) if s < 0 else ''.join(banner(x0 + v, 766, 26, 46) for v in (44, wd - 44)) + slit(x0 + wd / 2, 770, 14, 26)) + P(arch(x0 - 20, YARD, 200, 90), 'none', None)
    m.add(d, shape(d, ST, b))
    crown = rect(x0 - 12, T, wd + 24, 26); m.add(crown, shape(crown, ST_L, P(rect(x1 - 40, T, 60, 30), ST_D, None) + L(''.join(f'M{x0 - 12 + i * 23} {T + 9}v20' for i in range(1, wd // 23 + 1)), 2.6, ST_J)))
    # a tooth on the outer edge only, the inner side is the way down
    a = min(X(812), X(776)); d = rect(a, T - 24, 36, 32); m.add(d, shape(d, ST_L, P(rect(a + 23, T - 30, 20, 40), ST_D, None)))
    a, b = sorted((X(810), X(IN_ - 10)))      # gate, then a low passage under the stairs
    m.hole(f'M{a} {YARD}V{YARD - 40}Q{(a + b) / 2} {YARD - 96} {b} {YARD - 40}V{YARD}Z'); m.hole(rect(min(X(IN_), X(end - 20)), YARD - 40, IN_ - end + 20, 40))
m.both(gatehouse)

# ---- keep ----
K = 236
def slab(d, seed, c=ST):
    a = [float(v) for v in re.findall(r'-?[\d.]+', d)]; xs, ys = a[0::2], a[1::2]
    return shape(d, c, masonry(min(xs), min(ys), max(xs), max(ys), seed, c))
for sx in (-1, 1):                                                    # outer walls, open windows in the hall
    x = C + sx * (K - 30) - 30; d = rect(x, HALL, 60, YARD - HALL + 10); m.add(d, slab(d, 51 + sx))
    d = rect(x, ROOF, 60, 64); m.add(d, slab(d, 55 + sx))
    x = C + (-95 if sx < 0 else 30) - 23; d = rect(x, ROOF + 10, 46, 54); m.add(d, slab(d, 58 + sx))
d1 = rect(C - K, HALL, K + 34, 50); d2 = rect(C + 98, HALL, K - 98, 50)      # hall floor with a hole beside the throne
for d, s in ((d1, 61), (d2, 62)): m.add(d, slab(d, s))
d = rect(C - K - 14, ROOF, 2 * K + 28, 48); m.add(d, slab(d, 63, ST_L))
for x0, x1 in ((C - K - 14, C - K + 74), (C + K - 74, C + K + 14)):
    for d in merlons(x0, x1, ROOF, 2): m.add(d, shape(d, ST_L, P(rect(float(d[1:].split()[0]) + 13, ROOF - 30, 20, 40), ST_D, None)))
for sx in (-1,):                                                      # a balcony on the left, big steps on the right
    x = C + sx * (K + 27) - 31; d = rect(x, HALL, 62, 28); m.add(d, shape(d, WOOD, planks(x, HALL, 62, 28, 4, 8, vertical=True)))
for x, h in ((K - 4, 70), (K + 32, 35)):
    d = rect(C + x, YARD - h, 40, h + 8); m.add(d, slab(d, 64 + h, ST_L))
CC, C = C, C - 96
# little tower on the roof: red cone, flag
d = rect(C - 40, ROOF - 72, 80, 80); m.add(d, shape(d, ST, masonry(C - 40, ROOF - 72, C + 40, ROOF + 8, 71) + P(rect(C + 12, ROOF - 78, 30, 90), ST_D, None, extra='fill-opacity=".75"') + slit(C - 8, ROOF - 52, 16, 34)))
d = f'M{C - 60} {ROOF - 64}Q{C - 22} {ROOF - 108} {C} {ROOF - 182}Q{C + 22} {ROOF - 108} {C + 60} {ROOF - 64}Z'
m.add(d, shape(d, RED, P(f'M{C + 4} {ROOF - 188}Q{C + 24} {ROOF - 108} {C + 66} {ROOF - 58}H{C + 14}Z', RED_D, None) + L(f'M{C - 40} {ROOF - 96}Q{C} {ROOF - 80} {C + 40} {ROOF - 96}M{C - 24} {ROOF - 128}Q{C} {ROOF - 116} {C + 24} {ROOF - 128}', 2.8, INK, .6)))
FC, C = C, CC
m.caps = [[C - 928, 862, 144, 62, 'none'], [C + 784, 862, 144, 62, 'none'], [FC - 66, ROOF - 198, 132, 140, 'none'], [C - 850, 400, 1700, 800, 'stone']]
# the cart is hay, not grass
m.caps = [[C - 1062, 806, 82, 50, 'none'], [C + 980, 806, 82, 50, 'none']] + m.caps

# ---- inside walls, seen through the gates and windows ----
IN1, IN2 = '#4c5488', '#3f467a'
b = ''
for sx in (-1, 1):
    x = C + sx * 720; b += P(rect(*((x - 78, 800, 156, 84) if sx < 0 else (C + 584, 806, 214, 78))), IN2, None) + P(rect(*((C - 642, 832, 184, 52) if sx < 0 else (C + 450, 832, 140, 52))), IN2, None) + L(f'M{x - 80} 838H{x + 80}M{x - 30} 800V838M{x + 26} 838V884', 2.4, '#353b6b')
b += P(rect(C - K + 4, ROOF + 10, 2 * K - 8, YARD - ROOF - 6), IN1, None) + P(rect(C - K + 4, HALL + 14, 2 * K - 8, YARD - HALL - 12), IN2, None)
b += L(''.join(f'M{C - 200 + i * 80} {y}h52' for i in range(5) for y in (708 + (i % 2) * 24, 834 + (i % 2) * 18)), 2.4, '#353b6b')
b += P(arch(C - 56, HALL + 2, 52, 74), '#5c3a5c', None) + P(poly([(C - 48, HALL), (C - 48, HALL - 46), (C - 30, HALL - 58), (C - 12, HALL - 46), (C - 12, HALL)]), '#94405c', None)   # throne
for sx in (-1, 1): b += P(poly([(C + sx * 130 - 15, 688), (C + sx * 130 + 15, 688), (C + sx * 130 + 15, 746), (C + sx * 130, 736), (C + sx * 130 - 15, 746)]), '#94405c', None) + P(ell(C + sx * 150, 846, 30), rgrad('#ffb04a', .5), None) + P(rect(C + sx * 150 - 3, 846, 6, 18), '#8a5038', None) + P('M%d 846q-9 -10 0 -24q9 14 0 24Z' % (C + sx * 150), '#ffb84a', None)
m.back = b

# ---- decorations ----
def flag(h=58, s=1):
    d = f'M2 {-h}Q16 {-h - 8} 30 {-h + 1}T56 {-h - 1}L46 {-h + 13}L56 {-h + 27}Q42 {-h + 34} 30 {-h + 28}T2 {-h + 28}Z'
    return L(f'M0 3V{-h - 4}', 7) + L(f'M0 3V{-h - 4}', 3.4, '#e2b274') + clip(d, P(d, RED, None) + P(rect(26, -h - 10, 12, 60), RED_D, None, extra='fill-opacity=".7"')) + P(d, 'none', INK, 3) + P(ell(0, -h - 5, 4.5), GOLD, INK, 2)
m.deco(FC, ROOF - 180, flag(44), (-8, -60, 62, 4))
def deco(X, side):
    left = side == 'left'
    m.deco(X(700 if left else 640), TOWER if left else 736, flag(70 if left else 50), (-8, -86, 62, 4))
    torch = P(ell(0, -44, 40), rgrad('#ffb04a', .55), None) + P(poly([(-7, 0), (-5, -30), (5, -30), (7, 0)]), WOOD, INK, IN) + P(rect(-9, -36, 18, 8, 2), '#6d7096', INK, IN) + P('M-8 -36Q-12 -50 0 -64Q12 -50 8 -36Z', '#ff9a2e', INK, IN) + P('M-4 -36Q-5 -46 1 -52Q6 -44 4 -36Z', '#ffe98f', None)
    m.deco(X(262 if left else 434), YARD, torch, (-40, -86, 40, 2))
    tree = lambda s: P(rect(-6 * s, -34 * s, 12 * s, 36 * s), '#7a4638', INK, IN) + (lambda d: clip(d, P(d, '#5fa84f', None) + P(ell(18 * s, -44 * s, 34 * s, 40 * s), '#3d7a4c', None) + P(ell(-16 * s, -78 * s, 12 * s, 8 * s), '#a8d86a', None)) + P(d, 'none', INK, OUT))(smooth([(-34 * s, -46 * s), (-32 * s, -70 * s), (-14 * s, -92 * s), (10 * s, -94 * s), (32 * s, -74 * s), (36 * s, -48 * s), (18 * s, -32 * s), (-16 * s, -30 * s)], True))
    m.deco(X(1168), 844 if left else 820, tree(1.05 if left else .9), (-42, -104, 42, 4))
    # training dummy and a weapon rack in the yard
    if left: m.deco(X(312), YARD, P(rect(-4, -20, 8, 22), WOOD, INK, IN) + P(ell(0, -32, 14, 17), '#e8c98a', INK, 3) + P(ell(0, -31, 7), '#ffffff', INK, 2.2) + P(ell(0, -31, 3), RED, None) + L('M-22 -38H-12M12 -38H22', 6), (-28, -54, 28, 4))
    else: m.deco(X(358), YARD, L('M-20 0V-30M20 0V-30M-24 -26H24M-24 -10H24', 7) + L('M-20 0V-30M20 0V-30M-24 -26H24M-24 -10H24', 3.4, WOOD_L) + ''.join(P(poly([(a - 3, -4), (a - 3, -36), (a, -44), (a + 3, -36), (a + 3, -4)]), '#dfe7fa', INK, 2.2) + L(f'M{a - 6} -10H{a + 6}', 3.6) for a in (-10, 2, 13)), (-30, -50, 30, 4))
m.both(deco)

# ---- evening sky, hills, castle towers behind ----
s = P(rect(0, SKY_TOP, W, 860), grad('#4a5ac4', '#e592b4'), None) + P(rect(0, 559, W, 741), grad('#e592b4', '#ffdc9c'), None)
s += P(ell(600, 640, 420), rgrad('#fff0b8', .75), None) + P(ell(600, 640, 96), '#fff3c8', None)
for x, y, k, c, o in ((300, 230, 2, '#ff9f96', .75), (980, 120, 1.5, '#e58fb0', .6), (1500, 330, 2.1, '#ffb59a', .8), (2100, 170, 1.9, '#e58fb0', .65), (1950, 520, 1.5, '#ffd0a0', .8), (180, 520, 1.3, '#ffd0a0', .8)): s += cloud(x, y, k, c, o)
m.sky = s
hill = lambda y, a, c, p, n=13: P(smooth([(i * W / (n - 1), y + a * math.sin(i * p + p)) for i in range(n)]) + f'L{W} 1300L0 1300Z', c, None)
m.far = hill(700, 56, '#a08fd0', 1.3) + hill(800, 40, '#8a7cc4', 1.9)
def btower(x, y, w, h, a, bb, roof, rd, sc=1):
    return at(x, y, P(rect(-w / 2, -h, w, h + 200), a, None) + P(rect(w * .12, -h, w * .38, h + 200), bb, None) + P(rect(-w * .62, -h - 14, w * 1.24, 24), a, None) + P(rect(w * .12, -h - 14, w * .5, 24), bb, None)
              + P(f'M{-w * .72} {-h - 12}Q{-w * .22} {-h - 60} 0 {-h - w * 1.5}Q{w * .22} {-h - 60} {w * .72} {-h - 12}Z', roof, None) + P(f'M0 {-h - w * 1.5}Q{w * .22} {-h - 60} {w * .72} {-h - 12}H{w * .16}Z', rd, None)
              + ''.join(P(arch(-w * .16, -h + v, w * .22, 34), '#ffd98a', None) for v in (70, 150)), sc)
n = hill(860, 26, '#7b86c4', 2.3) 
A, B2, R1, R2 = '#8791c9', '#737db9', '#c06a94', '#a2557f'
n += P(rect(C - 420, 560, 840, 500), A, None) + ''.join(P(rect(C - 420 + i * 60, 536, 34, 40), A, None) for i in range(14)) + P(rect(C - 420, 640, 840, 12), B2, None)
for x, w, h in ((C - 430, 120, 460), (C + 430, 120, 460), (C - 190, 96, 540), (C + 190, 96, 540)): n += btower(x, 900, w, h, A, B2, R1, R2)
n += hill(905, 18, '#6f9a86', 1.7)
for i in range(18):
    x = i * 142 + 40
    if abs(x - C) > 480: n += P(ell(x, 880, 62, 48), '#5f8a7c', None) + P(ell(x - 14, 866, 30, 20), '#7fa98c', None)
m.near = n

m.duel((1100, 850), (1105, 824)); m.duel((715, TOWER), (710, 736)); m.duel((340, YARD), (344, YARD)); m.duel((150, HALL), (158, HALL))
m.crates = [[C - 1150, C - 1070], [C + 1070, C + 1150], [C - 740, C - 660], [C + 600, C + 740], [C - 440, C - 300], [C + 300, C + 440]]
m.barrels = [[C, YARD], [C - 855, 874], [C + 855, 874]]
