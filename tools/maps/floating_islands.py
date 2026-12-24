"""10. Floating Islands (hard): grassy islands high over the clouds, like the rocks under the menu's houses. Falling is deadly.
Rune stones inside the islands and the old temple can't be destroyed, so there is always something to hold on to."""
from kit import *
C = W / 2
m = Map('floating-islands', 'Floating Islands', 3, 'sky', 'Swing from island to island. There is nothing below but clouds.')
m.water, m.wind = None, (.2, 1)
ROCK, ROCK_D, ROCK_L = '#9d8fc4', '#5d5190', '#c9bfe6'
def island(cx, y, hw, H, seed, bumps=(), n=None):
    """Grass on top, chunky stone columns hanging below, lit from the left. The shape on the right half of the map is the exact
    mirror of the left half (and the middle ones are symmetric), so neither team gets an easier climb."""
    r = random.Random(seed); n = n or max(3, round(hw / 34)); size = [(r.uniform(.86, 1.05), r.uniform(-6, 6)) for _ in range(n)]
    if cx > C: size = [(k, -j) for k, j in size[::-1]]
    elif cx == C: size = [size[i] if i < n / 2 else (size[n - 1 - i][0], -size[n - 1 - i][1]) for i in range(n)]; size[n // 2] = (size[n // 2][0], 0) if n % 2 else size[n // 2]
    xs = [cx - hw + 2 * hw * i / n for i in range(n + 1)]
    top = [(cx - hw, y + 12), (cx - hw + 14, y + 2)] + [(cx + a, y - b) for a, b in bumps] + [(cx + hw - 14, y + 2), (cx + hw, y + 12)]
    pull = lambda x, t: cx + (x - cx) * (1 - .5 * t); low = [(cx - hw - 2, y + 34)]; cols = ''
    for i in range(n):
        u = (i + .5) / n; h = H * (.42 + .58 * math.sin(math.pi * u) ** .9) * size[i][0]; a, b = xs[i], xs[i + 1]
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
CL, MID, OUTL, OUTH, TOP, STEP = 810, 650, 820, 505, 430, 750
island(C, CL, 250, 250, 3, ((-150, 4), (0, 8), (150, 4)))
island(C, TOP, 128, 128, 14, ((0, 6),))
for sx, side in ((-1, 0), (1, 1)):
    island(C + sx * 372, STEP, 62, 92, 20, ((0, 3),))
    island(C + sx * 585, MID, 138, 170, 30, ((-50, 3), (50, 3)))
    island(C + sx * 955, OUTL, 205, 240, 40, ((-90, 5), (90, 5)))
    island(C + sx * 985, OUTH, 112, 118, 50, ((0, 5),))
    # hearts, and rocks to hide behind
    rune(C + sx * 585, MID + 72, 120, 44, side); rune(C + sx * 955, OUTL + 76, 176, 50, side + 2); rune(C + sx * 985, OUTH + 58, 84, 36, side + 1); rune(C + sx * 372, STEP + 50, 58, 32, side + 3)
    boulder(C + sx * 505, MID, 46, 26); boulder(C + sx * 822, OUTL, 54, 26)
rune(C, TOP + 62, 108, 38, 2)
# tunnel through the middle island with a shaft up into the temple
m.hole(smooth([(C - 270, 884), (C - 160, 876), (C, 870), (C + 160, 876), (C + 270, 884), (C + 270, 1080), (C + 142, 1080), (C + 150, 926), (C, 928), (C - 150, 926), (C - 142, 1080), (C - 270, 1080)], True, .02))
m.hole(rect(C - 25, CL - 60, 50, 130)); 
for sx in (-1, 1): m.hole(poly([(C + sx * 137, 915), (C + sx * 200, 915), (C + sx * 200, 970), (C + sx * 118, 970)]))  # no loose rock beside the lower island
for sx in (-1, 1): rune(C + sx * 84, CL + 40, 84, 34, 1 if sx < 0 else 3)
rune(C, 958, 130, 34, 0)

# ---- old temple on the middle island ----
STN, STN_L, STN_D = '#c9cfe6', '#eef1fb', '#8d95c0'
d = poly([(C - 112, CL - 76), (C - 112, CL - 98), (C - 92, CL - 100), (C, CL - 126), (C + 92, CL - 100), (C + 112, CL - 98), (C + 112, CL - 76)])
m.hard(d, shape(d, STN, P(poly([(C, CL - 130), (C + 116, CL - 100), (C + 116, CL - 72), (C + 20, CL - 72)]), STN_D, None, extra='fill-opacity=".7"') + P(rect(C - 112, CL - 98, 224, 4), STN_L, None) + L(f'M{C - 112} {CL - 92}H{C + 112}', IN) + P(ell(C, CL - 104, 8), '#9ff6ff', INK, IN)))

# ---- behind: temple pillars (you walk in front of them) and the tunnel wall ----
m.back = (lambda d: P(d, '#6a5c9c', None) + clip(d, P(rect(C + 60, 850, 200, 120), '#574a88', None) + L(''.join(f'M{C + a} 850L{C + a * .93:.0f} 945' for a in (-150, -92, -30, 34, 98, 152)), 3, '#463b74')) + P(d, 'none', INK, 4))(poly([(C - 212, 860), (C + 212, 860), (C + 186, 940), (C - 186, 940)])) + P(rect(C - 34, CL + 4, 68, 80), '#574a88', None)

for sx in (-1, 1):
    x = C + sx * 76; d = rect(x - 14, CL - 80, 28, 92); m.back += clip(d, P(d, '#b3bad8', None) + P(rect(x + 3, CL - 80, 14, 92), '#7f88b6', None) + P(rect(x - 11, CL - 80, 5, 92), '#dde2f3', None) + L(f'M{x - 14} {CL - 50}h28M{x - 14} {CL - 24}h28', IN)) + P(d, 'none', INK, OUT)
    d = rect(x - 21, CL - 14, 42, 24, 3); m.back += clip(d, P(d, '#b3bad8', None) + P(rect(x + 4, CL - 14, 20, 26), '#7f88b6', None)) + P(d, 'none', INK, OUT)

# ---- decorations ----
def tree(s=1, c=('#ff9fc0', '#d8688f', '#ffd3e0')):
    d = smooth([(-46 * s, -62 * s), (-40 * s, -92 * s), (-12 * s, -112 * s), (22 * s, -108 * s), (46 * s, -84 * s), (46 * s, -58 * s), (20 * s, -44 * s), (-22 * s, -44 * s)], True)
    return P(f'M{-8 * s} 4Q{-2 * s} {-24 * s} {-6 * s} {-52 * s}H{8 * s}Q{4 * s} {-24 * s} {12 * s} 4Z', '#8a5038', INK, 3) + clip(d, P(d, c[0], None) + P(ell(26 * s, -54 * s, 44 * s, 38 * s), c[1], None) + P(ell(-18 * s, -92 * s, 15 * s, 9 * s), c[2], None) + L(f'M{-14 * s} {-64 * s}q{8 * s} {8 * s} {17 * s} 0M{6 * s} {-84 * s}q{8 * s} {8 * s} {17 * s} 0', 2.6, c[1])) + P(d, 'none', INK, OUT)
flowers = lambda c: ''.join(L(f'M{a} 2Q{a + 1} {-h / 2} {a + b} {-h}', 2.4, '#3d7a4c') + P(ell(a + b, -h, 4.4), c, INK, 1.8) + P(ell(a + b, -h, 1.5), '#ffe07a', None) for a, b, h in ((-12, -3, 13), (0, 2, 18), (11, 3, 11)))
vine = P('M-2 0Q-10 20 0 38Q8 56 -2 74', 'none', '#4f9a45', 4)
for sx, side in ((-1, 0), (1, 1)):
    G = ('#8fd05f', '#4f9a55', '#cdf08a')
    m.deco(C + sx * 1090, OUTL - 2, tree(1.05, G if side else ('#ff9fc0', '#d8688f', '#ffd3e0')), (-54, -122, 54, 6))
    m.deco(C + sx * 640, MID - 2, tree(.8, ('#ff9fc0', '#d8688f', '#ffd3e0') if side else G), (-42, -94, 42, 6))
    m.deco(C + sx * 935, OUTH - 3, tree(.62, G), (-34, -74, 34, 6))
    m.deco(C + sx * 880, OUTL - 4, flowers('#ffffff'), (-20, -26, 20, 4)); m.deco(C + sx * 205, CL - 1, flowers('#ff8fb0'), (-20, -26, 20, 4)); m.deco(C + sx * 385, STEP - 2, flowers('#ffd24a'), (-20, -26, 20, 4)); m.deco(C + sx * 560, MID - 3, flowers('#c79bff'), (-20, -26, 20, 4))
m.deco(C + 20, TOP - 5, P(rect(-5, -50, 10, 54), WOOD, INK, IN) + P(poly([(-34, -48), (24, -52), (36, -40), (26, -28), (-34, -26)]), '#c98a52', INK, 3) + P(ell(-8, -39, 7, 6), '#fff8e2', INK, 2) + P(rect(-12, -35, 8, 6), '#fff8e2', INK, 1.6), (-40, -58, 42, 6))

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

for dx, y in ((1010, OUTL - 4), (870, OUTL - 5), (590, MID - 2), (985, OUTH - 3)): m.pair(dx, y)
m.crates = [[C - 1110, C - 860], [C + 860, C + 1110], [C - 680, C - 540], [C + 540, C + 680], [C - 110, C + 110]]
m.mines = [[C - 74, TOP], [C + 74, TOP]]
