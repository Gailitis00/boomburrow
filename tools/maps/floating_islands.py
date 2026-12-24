"""10. Floating Islands (hard): grassy islands high over the clouds, like the rocks under the menu's houses. Falling is deadly.
Rune stones inside the islands and the old temple can't be destroyed, so there is always something to hold on to."""
from kit import *
C = W / 2
m = Map('floating-islands', 'Floating Islands', 3, 'sky', 'Swing from island to island. There is nothing below but clouds.')
m.water, m.wind = None, (.2, 1)
ROCK, ROCK_D, ROCK_L = '#9d8fc4', '#5d5190', '#c9bfe6'
def island(cx, y, hw, H, seed, bumps=(), n=None):
    """Grass on top, chunky stone columns hanging below, lit from the left."""
    r = random.Random(seed); n = n or max(3, round(hw / 34)); size = [(r.uniform(.86, 1.05), r.uniform(-6, 6)) for _ in range(n)]
    xs = [cx - hw + 2 * hw * i / n for i in range(n + 1)]
    top = [(cx - hw, y + 12), (cx - hw + 14, y + 2)] + [(cx + a, y - b) for a, b in bumps] + [(cx + hw - 14, y + 2), (cx + hw, y + 12)]
    pull = lambda x, t: cx + (x - cx) * (1 - .34 * t); low = [(cx - hw - 2, y + 34)]; cols = ''
    for i in range(n):
        u = (i + .5) / n; h = H * (.62 + .38 * math.sin(math.pi * u) ** .9) * size[i][0]; a, b = xs[i], xs[i + 1]
        ta, tb = h / H, h / H; tip = (pull((a + b) / 2, ta) + size[i][1], y + h)
        l, q = (pull(a, .8 * ta), y + h * .82), (pull(b, .8 * tb), y + h * .82); low += [l, tip, q]
        lt = mix(mix(ROCK_L, ROCK, min(1, u * 2)), ROCK_D, max(0, u * 1.5 - .75)); d = poly([(a, y - 60), (b, y - 60), (b, y + 34), q, (tip[0], y + h + 8), l, (a, y + 34)])
        cols += P(d, lt, INK, 5.2) + clip(d, P(poly([(a + (b - a) * .68, y - 60), (b + 8, y - 60), (b + 8, y + 34), (q[0] + 8, y + h), (tip[0], y + h + 8), (pull(a + (b - a) * .7, ta), y + h * .7)]), mix(lt, ROCK_D, .55), None) + P(poly([(a, y - 60), (a + 9, y - 60), (pull(a, .4 * ta) + 9, y + h * .45), (pull(a, .4 * ta), y + h * .5)]), mix(lt, '#ffffff', .35), None)
                                   + (L(f'M{pull(a, .3 * ta):.0f} {y + h * r.uniform(.38, .5):.0f}l{(b - a) * .5:.0f} 7l{(b - a) * .5:.0f} -6', 3.2) if r.random() < .75 else ''))
    low.append((cx + hw + 2, y + 34)); d = smooth(top) + ''.join(f'L{a:.1f} {b:.1f}' for a, b in low[::-1]) + 'Z'
    soil = smooth([(cx - hw - 8 + i * (2 * hw + 16) / 12, y + 27 + (6 if i % 2 else -3)) for i in range(13)])
    m.add(d, shape(d, ROCK, cols + P(soil + f'L{cx + hw + 9} {y - 60}L{cx - hw - 9} {y - 60}Z', '#8a5f46', INK, IN) + P(smooth([(cx - hw, y + 18), (cx, y + 14), (cx + hw, y + 18)]), 'none', '#b5825a', 6)))
def rune(cx, cy, w, h, seed=1):
    """Indestructible heart of an island: a banded block with a glowing sign."""
    d = poly([(cx - w / 2, cy - h * .3), (cx - w * .36, cy - h / 2), (cx + w * .36, cy - h / 2), (cx + w / 2, cy - h * .3), (cx + w / 2, cy + h * .3), (cx + w * .36, cy + h / 2), (cx - w * .36, cy + h / 2), (cx - w / 2, cy + h * .3)])
    g = ('M-7 9L0 -10L7 9M-4 2H4', 'M0 -10V10M-8 -4L0 -10L8 -4', 'M-8 -8L8 8M8 -8L-8 8', 'M0 -10L8 0L0 10L-8 0Z')[seed % 4]
    b = P(rect(cx - w / 2, cy + h * .08, w, h), '#4c5a94', None) + P(rect(cx - w / 2, cy - h / 2, w, 5), '#c6d0ea', None)
    for s in (-1, 1): b += P(rect(cx + s * w * .32 - 6, cy - h, 12, h * 2), '#4a4a72', INK, IN) + P(rect(cx + s * w * .32 - 4, cy - h, 3, h * 2), '#8d91bd', None)
    b += f'<g transform="translate({cx} {cy})">' + P(ell(0, 0, 24), rgrad('#7ff0ff', .7), None) + L(g, 7) + L(g, 3.6, '#9ff6ff') + '</g>'
    m.hard(d, shape(d, '#7484b4', b))
def boulder(x, y, w, h):
    s = -1 if x > C else 1; d = smooth([(x + s * a * w, y - b * h + c) for a, b, c in ((-.5, 0, 8), (-.46, .55, 0), (-.16, 1, 0), (.24, .94, 0), (.48, .5, 0), (.5, 0, 8))], False, .14) + 'Z'
    m.add(d, shape(d, '#b4a8d4', P(ell(x + w * .4, y, w * .42, h), '#7a6da8', None) + P(ell(x - w * .16, y - h * .74, w * .15, h * .1), '#ffffff', None, extra='fill-opacity=".7"') + L(f'M{x - w * .1} {y - h * .4}l{w * .14} {h * .16}l{-w * .05} {h * .2}', 2.6)))

# ---- islands ----
CL = 790
#        (dx, y, half width, depth, seed, bumps, rune (dx, dy, w, h), boulder dx or None)
ISLES = dict(
    middle=(0, CL, 262, 345, 3, ((-150, 4), (0, 8), (150, 4)), None, None),
    top=(-50, 400, 165, 195, 14, ((0, 6),), (0, 86, 160, 50), None),
    # left: a big low meadow with a high lookout right above it, a grove, and a wide ledge below the grove that catches you
    meadow=(-915, 815, 300, 335, 40, ((-150, 14), (-40, 3), (110, 6)), (-10, 115, 330, 72), 215),
    lookout=(-985, 490, 150, 185, 50, ((0, 5),), (0, 80, 140, 48), None),
    grove=(-545, 565, 156, 145, 30, ((-50, 3), (50, 3)), (0, 68, 170, 46), 90),
    ledge=(-453, 792, 166, 280, 20, ((-50, 2), (60, 6)), (0, 100, 170, 60), None),
    # right: one long island with a hollow and a hill at the far end, a tree island over it, and the lookout nearer the middle
    hill=(772, 782, 452, 345, 43, ((-330, 8), (-170, -4), (0, 6), (120, 10), (240, 32), (330, 54), (410, 56)), (190, 128, 300, 72), 30),
    crag=(490, 565, 128, 135, 37, ((-40, 5), (60, 2)), (0, 64, 140, 42), -72),
    perch=(870, 435, 158, 195, 53, ((-60, 8), (60, 2)), (0, 84, 150, 48), None))
for i, (dx, y, hw, depth, seed, bumps, core, rock) in enumerate(ISLES.values()):
    island(C + dx, y, hw, depth, seed, bumps)
    if core: rune(C + dx + core[0], y + core[1], core[2], core[3], i)      # hearts
    if i == 6: rune(C + dx - 240, y + 122, 210, 60, 1)
    if rock: boulder(C + dx + rock, y, 50, 26)                             # to hide behind
# tunnel through the middle island with a shaft up into the temple
T0, T1 = CL + 98, CL + 158      # roof and floor of the tunnel; the rock below it is as wide as the island, so it catches you
m.hole(smooth([(C - 290, T0 + 8), (C - 160, T0 + 2), (C, T0 - 4), (C + 160, T0 + 2), (C + 290, T0 + 8)]) + 'L' + smooth([(C + 290, T1 - 3), (C + 150, T1), (C, T1 + 2), (C - 150, T1), (C - 290, T1 - 3)])[1:] + 'Z')
SH = C + 62                    # the shaft comes up beside the temple
m.hole(rect(SH - 26, CL - 60, 52, 200))
rune(C - 105, CL + 56, 150, 46, 1); rune(C + 165, CL + 56, 92, 44, 3)
rune(C - 30, T1 + 62, 210, 56, 0)

# ---- old temple on the middle island ----
STN, STN_L, STN_D = '#c9cfe6', '#eef1fb', '#8d95c0'
TC = C - 105
d = poly([(TC - 112, CL - 76), (TC - 112, CL - 98), (TC - 92, CL - 100), (TC, CL - 126), (TC + 92, CL - 100), (TC + 112, CL - 98), (TC + 112, CL - 76)])
m.hard(d, shape(d, STN, P(poly([(TC, CL - 130), (TC + 116, CL - 100), (TC + 116, CL - 72), (TC + 20, CL - 72)]), STN_D, None, extra='fill-opacity=".7"') + P(rect(TC - 112, CL - 98, 224, 4), STN_L, None) + L(f'M{TC - 112} {CL - 92}H{TC + 112}', IN) + P(ell(TC, CL - 104, 8), '#9ff6ff', INK, IN)))

# a broken pillar on the other side: cover that stays
d = poly([(C + 152, CL + 8), (C + 152, CL - 24), (C + 163, CL - 30), (C + 172, CL - 22), (C + 184, CL - 28), (C + 184, CL + 8)])
m.hard(d, shape(d, STN, P(rect(C + 172, CL - 40, 20, 60), STN_D, None) + L(f'M{C + 150} {CL - 8}h40', IN)))

# ---- behind: temple pillars (you walk in front of them) and the tunnel wall ----
d = poly([(C - 236, T0 - 14), (C + 236, T0 - 14), (C + 222, T1 + 16), (C - 222, T1 + 16)])
m.back = P(d, '#6a5c9c', None) + clip(d, P(rect(C + 60, T0 - 20, 200, 120), '#574a88', None) + L(''.join(f'M{C + a} {T0 - 20}L{C + a * .95:.0f} {T1 + 20}' for a in (-160, -98, -34, 34, 98, 160)), 3, '#463b74')) + P(d, 'none', INK, 4) + P(rect(SH - 35, CL + 4, 70, T0 - CL), '#574a88', None)

for sx in (-1, 1):
    x = TC + sx * 76; d = rect(x - 14, CL - 80, 28, 92); m.back += clip(d, P(d, '#b3bad8', None) + P(rect(x + 3, CL - 80, 14, 92), '#7f88b6', None) + P(rect(x - 11, CL - 80, 5, 92), '#dde2f3', None) + L(f'M{x - 14} {CL - 50}h28M{x - 14} {CL - 24}h28', IN)) + P(d, 'none', INK, OUT)
    d = rect(x - 21, CL - 14, 42, 24, 3); m.back += clip(d, P(d, '#b3bad8', None) + P(rect(x + 4, CL - 14, 20, 26), '#7f88b6', None)) + P(d, 'none', INK, OUT)

# ---- decorations ----
def tree(s=1, c=('#ff9fc0', '#d8688f', '#ffd3e0')):
    d = smooth([(-46 * s, -62 * s), (-40 * s, -92 * s), (-12 * s, -112 * s), (22 * s, -108 * s), (46 * s, -84 * s), (46 * s, -58 * s), (20 * s, -44 * s), (-22 * s, -44 * s)], True)
    return P(f'M{-8 * s} 4Q{-2 * s} {-24 * s} {-6 * s} {-52 * s}H{8 * s}Q{4 * s} {-24 * s} {12 * s} 4Z', '#8a5038', INK, 3) + clip(d, P(d, c[0], None) + P(ell(26 * s, -54 * s, 44 * s, 38 * s), c[1], None) + P(ell(-18 * s, -92 * s, 15 * s, 9 * s), c[2], None) + L(f'M{-14 * s} {-64 * s}q{8 * s} {8 * s} {17 * s} 0M{6 * s} {-84 * s}q{8 * s} {8 * s} {17 * s} 0', 2.6, c[1])) + P(d, 'none', INK, OUT)
flowers = lambda c: ''.join(L(f'M{a} 2Q{a + 1} {-h / 2} {a + b} {-h}', 2.4, '#3d7a4c') + P(ell(a + b, -h, 4.4), c, INK, 1.8) + P(ell(a + b, -h, 1.5), '#ffe07a', None) for a, b, h in ((-12, -3, 13), (0, 2, 18), (11, 3, 11)))
vine = P('M-2 0Q-10 20 0 38Q8 56 -2 74', 'none', '#4f9a45', 4)
GREEN, PINK = ('#8fd05f', '#4f9a55', '#cdf08a'), ('#ff9fc0', '#d8688f', '#ffd3e0')
for dx, y, k, c in ((-1090, 813, 1.05, PINK), (-630, 563, .8, GREEN), (-915, 487, .62, GREEN), (1105, 730, .9, GREEN), (560, 562, .62, PINK), (945, 434, .85, PINK)): m.deco(C + dx, y, tree(k, c), (-52 * k, -116 * k, 52 * k, 6))
for dx, y, c in ((-880, 811, '#ffffff'), (-232, CL + 1, '#ff8fb0'), (-400, 783, '#ffd24a'), (-520, 562, '#c79bff'), (900, 768, '#ffd24a'), (225, CL - 1, '#c79bff'), (600, 782, '#ffffff'), (455, 560, '#ff8fb0'), (815, 428, '#ffffff')): m.deco(C + dx, y, flowers(c), (-20, -26, 20, 4))
m.deco(C - 30, 395, P(rect(-5, -50, 10, 54), WOOD, INK, IN) + P(poly([(-34, -48), (24, -52), (36, -40), (26, -28), (-34, -26)]), '#c98a52', INK, 3) + P(ell(-8, -39, 7, 6), '#fff8e2', INK, 2) + P(rect(-12, -35, 8, 6), '#fff8e2', INK, 1.6), (-40, -58, 42, 6))

# ---- sky ----
s = P(rect(0, SKY_TOP, W, SKY_H), grad('#2f86dc', '#d5f0ff'), None) + P(ell(520, 120, 380), rgrad('#fffbe0', .9), None) + P(ell(520, 120, 78), '#fff6cc', None)
for x, y, k, o in ((1100, 40, 2, .85), (1900, 180, 2.4, .9), (240, 420, 2, .85), (1500, 470, 1.6, .7), (2250, 560, 1.7, .8), (850, 330, 1.3, .7)): s += cloud(x, y + 12, k, '#a9d3f7', o) + cloud(x, y, k, '#ffffff', o)
m.sky = s
def far_isle(x, y, k, a, b, g, fall=True):
    q = P('M-120 0L-96 60L-66 46L-40 128L-8 86L22 150L52 70L84 84L120 0Z', a, None) + P('M20 0L22 150L52 70L84 84L120 0Z', b, None) + P('M-128 4Q-118 -20 -60 -18Q0 -34 64 -18Q120 -18 128 4Q100 20 80 8Q60 24 36 9Q12 26 -14 9Q-40 24 -62 8Q-92 22 -128 4Z', g, None)
    if fall: q += P('M46 -4Q58 60 50 190L74 190Q80 60 70 -6Z', '#ffffff', None, extra='fill-opacity=".75"')
    return at(x, y, q, k)
o = ''
for x, y, k, f in ((330, 560, .9, 1), (840, 430, .55, 0), (1340, 620, .8, 1), (1760, 420, .7, 0), (2160, 600, 1, 1)): o += far_isle(x, y, k, '#9cc4ee', '#8ab4e4', '#b5e3d0', f)
m.far = o + ''.join(cloud(x, y, k, '#ffffff', .75) for x, y, k in ((120, 980, 3), (700, 1040, 3.4), (1300, 1000, 3.2), (1900, 1040, 3.4), (2400, 990, 3))) + P(rect(0, 1090, W, 210), '#ffffff', None, extra='fill-opacity=".75"')
o = ''
for x, y, k, f in ((150, 330, .8, 0), (690, 800, .95, 1), (1720, 850, .9, 1), (2280, 370, .75, 0)): o += far_isle(x, y, k, '#8a9fdc', '#7489cb', '#8fd4b0', f)
m.near = o + ''.join(cloud(x, y, k, '#eaf6ff', .8) for x, y, k in ((420, 1110, 2.6), (1000, 1140, 3), (1600, 1120, 2.8), (2200, 1140, 3)))

m.duel((1010, 811), (1005, 755)); m.duel((800, 811), (885, 770)); m.duel((560, 562), (505, 562)); m.duel((985, 487), (870, 432))
m.crates = [[C - 1110, C - 860], [C + 860, C + 1090], [C - 650, C - 510], [C + 400, C + 620], [C - 220, C + 20]]
m.mines = [[C - 145, 400], [C + 50, 400]]
