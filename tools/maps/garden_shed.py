"""Garden Shed (easy): a garden seen by someone very small. A grumpy gnome is the hill on the left, a tipped-over watering
can lies on a mound next to him, and flower pots, a sunflower, a fence and a rake stand on the other side of the gap."""
from big import *
m = Big('garden-shed', 'Garden Shed', 1, 'garden', 'Mind the gnome. He minds you.', ink='#2a1a2e')
m.water, m.wind = 1112, (.05, .5)
m.preview = True      # only on the map test page until it is approved
SOIL, SOIL_D, SOIL_L = '#9a6a4a', '#7a4f42', '#b98658'
GRASS, GRASS_D, GRASS_L = '#86b84e', '#5c9148', '#b9dc72'
CLAY, CLAY_D, CLAY_L = '#d98352', '#aa5a48', '#f3ab76'
TIN, TIN_D, TIN_L = '#a3b4c4', '#74839c', '#d6e2ea'
WOOD, WOOD_D, WOOD_L = '#c08a58', '#935f48', '#e0b27c'
CREAM, CREAM_D = '#f6ecd6', '#d3c2b4'
SKIN, SKIN_D, SKIN_L = '#eeb48c', '#cc8674', '#fbd3ae'
COAT, COAT_D, COAT_L = '#6f9a78', '#4f7566', '#96bb8e'
PETAL, PETAL_D, PETAL_L = '#f4c545', '#d8953a', '#ffe58a'
BRASS, BRASS_D, BRASS_L = '#d9a845', '#a87534', '#f6d98a'
DEEP = '#4a2f3a'

def land(top, rest, blobs, n, seed):
    """Soil with a thick grass blanket on top that hangs over in soft lobes."""
    d = join(top, rest); m.add(d, cel(d, SOIL, *blobs))
    (x0, y0), (x1, y1) = top[0], top[-1]; sp = spline([(x, y, 0) for x, y in top], 6); w = x1 - x0; r = random.Random(seed)
    lobes = []; cuts = [x0 + w * (i + (r.uniform(-.22, .22) if 0 < i < n else 0)) / n for i in range(n + 1)]
    at_ = lambda x: min(sp, key=lambda p: abs(p[0] - x))[1]
    def lower(lo, hi):
        o = ''; q = cuts[::-1]
        for a, b in zip(q, q[1:]): k = r.uniform(lo, hi); o += f'C{a:.0f} {at_(a) + k * 1.25:.0f} {b:.0f} {at_(b) + k * 1.25:.0f} {b:.0f} {at_(b) + 20:.0f}'
        return o
    cap = poly([p[:2] for p in sp], False) + f'L{x1:.0f} {y1 + 20:.0f}' + lower(34, 60) + 'Z'
    shade = poly([(x, y + 22 + 5 * math.sin(x / 37)) for x, y, _ in sp] + [(x1 + 20, y1 + 200), (x0 - 20, y0 + 200)])
    shine = poly([(x, y + 5) for x, y, _ in sp] + [(x, y + 11) for x, y, _ in sp][::-1])
    m.terrain.append((P(cap, '#fff', None), clip(cap, flat(cap, GRASS) + flat(shade, GRASS_D) + flat(shine, GRASS_L) + ln(cap, 7))))
def stone(x, y, a, b, rot=0):
    d = smooth([(-a, 4), (-a * .7, -b * .8), (0, -b), (a * .8, -b * .6), (a, b * .3), (a * .4, b), (-a * .6, b * .9)], True)
    return group(x, y, rot)(clip(d, flat(d, '#b7a49a') + flat(ell(a * .4, b * .6, a, b * .8), '#8f7a80') + flat(ell(-a * .3, -b * .5, a * .35, b * .2), '#d8cabc')) + ln(d, 4))

# ---- garden hose over the gap ----
d, a = tube([(1214, 948, 15), (1238, 962, 15), (1264, 998, 15), (1304, 1018, 15), (1346, 1000, 15), (1380, 968, 15), (1412, 964, 15), (1440, 1000, 15)], '#a9bf5a', '#76923f', '#dcea94', side=1, lo=.2); m.add(d, a)
noz = poly([(1226, 929), (1200, 929), (1200, 936), (1172, 925), (1168, 965), (1200, 957), (1200, 964), (1226, 964)]); m.add(noz, cel(noz, BRASS, (poly([(1170, 948), (1230, 948), (1230, 980), (1170, 980)]), BRASS_D), (poly([(1204, 933), (1222, 933), (1222, 938), (1204, 938)]), BRASS_L)))

# ---- the ground: left half, right half ----
L_TOP = [(-20, 850), (120, 852), (300, 846), (400, 806), (470, 742), (550, 722), (630, 734), (700, 776), (780, 832), (860, 886), (930, 928), (980, 950), (1016, 972), (1044, 992), (1070, 1002), (1118, 1002), (1144, 992), (1166, 974), (1190, 962), (1230, 962)]
land(L_TOP, [(1234, 1006), (1208, 1060), (1222, 1120), (1196, 1210), (-20, 1210)],
     [(smooth([(-30, 1040), (240, 1010), (480, 960), (700, 1010), (900, 1080), (1210, 1090)]) + 'V1220H-30Z', SOIL_D), (ell(560, 860, 90, 20), SOIL_L), (ell(150, 960, 80, 15), SOIL_L), (ell(690, 890, 26, 8), SOIL_L),
      stone(330, 1010, 50, 30, -8), stone(830, 1050, 36, 22, 10),
      # a worm on the way to work
      ln('M640 960Q664 926 690 950T744 944', 25) + ln('M640 960Q664 926 690 950T744 944', 17, '#e6a58e') + flat(ell(742, 939, 4), INK[0]) + P('M728 930h24M733 930v-15h14v15', '#6b5160', INK[0], 3.5)], 17, 4)
R_TOP = [(1376, 970), (1430, 964), (1560, 964), (1740, 968), (1900, 962), (2060, 954), (2200, 946), (2420, 944)]
land(R_TOP, [(2420, 1210), (1408, 1210), (1388, 1130), (1400, 1060), (1372, 1010)],
     [(smooth([(1340, 1100), (1600, 1080), (1900, 1100), (2150, 1060), (2420, 1070)]) + 'V1220H1340Z', SOIL_D), (ell(1580, 1040, 90, 15), SOIL_L), (ell(2230, 1030, 70, 13), SOIL_L), stone(1850, 1050, 46, 26, 6), stone(2060, 1080, 24, 16, -10)], 13, 9)

# ---- the gnome ----
first = len(m.terrain)
boots = lambda x: smooth([(x - 66, 862), (x - 64, 820), (x - 30, 800), (x + 30, 802), (x + 66, 826), (x + 68, 862)], True, .16)
for x in (140, 300): d = boots(x); m.add(d, cel(d, '#7b5548', (ell(x + 40, 850, 60, 34), '#5a3b42'), (ell(x - 28, 822, 20, 7), '#a87a5e')))
coat = smooth([(66, 838), (44, 760), (58, 690), (110, 634), (220, 616), (336, 632), (394, 690), (408, 760), (386, 838), (226, 850)], True, .16)
m.add(coat, cel(coat, COAT, (smooth([(300, 600), (318, 700), (290, 860), (440, 860), (440, 600)], True), COAT_D), (smooth([(70, 690), (100, 656), (94, 720), (70, 770), (58, 740)], True), COAT_L),
    P('M20 790Q226 826 430 788V818Q226 856 20 820Z', '#7b5548', INK[0], 4) + P(rect(196, 796, 62, 42, 8), BRASS, INK[0], 4) + P(rect(212, 808, 30, 18, 4), '#7b5548', INK[0], 3.5)))
# crossed arms
for pts, side in (([(338, 640, 8), (366, 662, 30), (386, 722, 38), (330, 772, 36), (216, 774, 29)], 1), ([(112, 640, 8), (86, 662, 30), (66, 722, 38), (124, 770, 36), (252, 756, 29)], -1)):
    d, a = tube(pts, COAT, COAT_D, COAT_L, side=side, lo=.3); m.add(d, a)
hand = smooth([(242, 734), (276, 726), (306, 738), (312, 764), (284, 782), (246, 780)], True); m.add(hand, cel(hand, CREAM, (ell(296, 780, 36, 18), CREAM_D), ln('M282 742q14 4 24 2M284 758q14 3 26 0', 3.5)))
# ears, face, beard
for x, f in ((92, -1), (360, 1)): d = smooth([(x - f * 24, 500), (x + f * 26, 482), (x + f * 34, 512), (x + f * 14, 556), (x - f * 24, 566)], True); m.add(d, cel(d, SKIN if f < 0 else SKIN_D, (ell(x + f * 6, 526, 12, 18), SKIN_D if f < 0 else '#b06f66')))
face = smooth([(92, 470), (226, 452), (360, 470), (366, 560), (330, 640), (226, 662), (122, 640), (86, 560)], True)
m.add(face, cel(face, SKIN, (smooth([(310, 440), (322, 540), (296, 670), (400, 670), (400, 440)], True), SKIN_D), (ell(132, 574, 24, 15), '#e89a80'), (ell(326, 576, 22, 15), '#c4776c')))
beard = 'M88 548Q104 596 152 594Q190 578 226 590Q264 578 302 594Q350 596 366 546Q388 620 352 676Q356 700 322 712Q306 744 270 738Q232 782 196 742Q154 748 136 712Q98 706 100 672Q66 622 88 548Z'
m.add(beard, cel(beard, CREAM, ('M300 560Q312 660 250 720Q240 760 230 790H420V540Z', CREAM_D), ln('M160 640Q164 682 188 702M232 652Q236 690 228 716M298 640Q296 676 276 696', 4, '#b9a49e')))
mouth = 'M176 634Q226 602 280 634Q226 624 176 634Z'; m.add(mouth, P(mouth, DEEP, INK[0], 5))
stache = 'M226 584Q190 560 150 578Q118 592 96 576Q104 624 156 624Q204 624 226 600Q250 624 300 624Q350 624 360 576Q336 592 304 578Q262 560 226 584Z'
m.add(stache, cel(stache, '#fffaf0', ('M232 600Q260 610 300 604Q340 600 366 570V640H226Z', CREAM_D)))
def geye(x, tilt): m.add(ell(x, 528, 30, 28), eye(x, 528, 30, 28, (.32, .2), lid=.4, lidc=SKIN_D, iris='#8a9a4a', tilt=tilt))
geye(168, .3); geye(284, -.3)
nose = smooth([(196, 556), (204, 524), (228, 512), (254, 526), (262, 558), (230, 586)], True); m.add(nose, cel(nose, '#ee9f7c', (ell(252, 574, 32, 28), '#cc7466'), (ell(216, 536, 10, 8), '#ffd2b4')))
for q in ('M112 488Q150 478 208 512L204 536Q160 512 116 518Q100 504 112 488Z', 'M342 488Q300 478 246 512L250 536Q292 512 338 518Q354 504 342 488Z'): m.add(q, cel(q, '#fffaf0', ('M100 512Q160 500 206 530V560H100Z' if q[1] == '1' else 'M250 532Q292 500 350 510V560H250Z', CREAM_D), w=4.5))
# the hat folds over: a soft ledge to stand on
hat = 'M72 492Q88 372 142 284Q180 216 262 206Q350 198 400 236Q448 276 452 372Q424 344 402 312Q378 288 352 308Q348 380 384 490Q226 446 72 492Z'
m.add(hat, cel(hat, CLAY, ('M300 190Q276 300 316 380Q330 440 330 500H400V300L470 400V200Z', CLAY_D), ('M112 420Q138 320 186 262Q212 236 236 232Q180 300 156 408Q140 440 112 420Z', CLAY_L), ln('M352 308Q332 278 296 276M344 352Q326 340 312 342', 4.5),
    P(rect(196, 330, 60, 56, 5), GRASS, INK[0], 4) + ln('M204 326v10M226 326v10M248 326v10M204 380v10M226 380v10M248 380v10', 3.5, CREAM)))
brim = 'M58 500Q56 466 84 460Q226 414 374 458Q400 466 396 500Q388 518 366 510Q226 472 90 512Q64 518 58 500Z'
m.add(brim, cel(brim, CLAY_L, ('M56 498Q226 446 400 496V530H50Z', CLAY)))
pom = ell(452, 384, 25); m.add(pom, cel(pom, CREAM, (ell(462, 396, 23), CREAM_D)))

# he stands right at the edge of the map, so nobody gets stuck behind him
m.terrain[first:] = [(f'<g transform="translate(-74 0)">{d if d[0] == "<" else P(d, "#fff", None)}</g>', f'<g transform="translate(-74 0)">{a}</g>') for d, a in m.terrain[first:]]

# ---- the watering can: metal, nothing breaks it. Drawn upright (front = right), then tipped over ----
CAN = (530, 590, 75)
def can(d, art): m.put(CAN[0], CAN[1], d, art, hard=True, rot=CAN[2])
def cpos(x, y): a = math.radians(CAN[2]); return CAN[0] + x * math.cos(a) - y * math.sin(a), CAN[1] + x * math.sin(a) + y * math.cos(a)
d, a = tube([(112, -58, 38), (208, -196, 28), (300, -328, 24), (384, -446, 24)], TIN, TIN_D, TIN_L, side=1, lo=.2); can(d, a)
d, a = tube([(-112, -306, 15), (-190, -318, 17), (-236, -262, 17), (-238, -190, 16), (-206, -142, 13)], TIN, TIN_D, TIN_L, side=-1, lo=.2); can(d, a)
body = 'M-140 -8L-126 -318Q0 -346 126 -318L140 -8Q0 26 -140 -8Z'
ring = lambda y, h, k: P(f'M-150 {y}Q0 {y + k} 150 {y}V{y + h}Q0 {y + h + k} -150 {y + h}Z', TIN_L, INK[0], 4.5) + flat(f'M30 {y + k * .5 + 3}Q90 {y + k * .4 + 3} 150 {y + 3}V{y + h}Q90 {y + h + k * .4 - 3} 30 {y + h + k * .5 - 3}Z', TIN)
can(body, cel(body, TIN, ('M44 -350Q56 -160 40 40H160V-350Z', TIN_D), ('M-112 -300Q-122 -160 -118 -30L-88 -24Q-90 -160 -82 -304Z', TIN_L), ring(-74, 20, 26), ring(-282, 18, 22),
    # a daisy sticker
    group(-14, -166, -75)(''.join(P(ell(40 * math.cos(i * math.pi / 4), 40 * math.sin(i * math.pi / 4), 18), CREAM, INK[0], 4) for i in range(8)) + flat(ell(0, 0, 36), CREAM) + P(ell(0, 0, 20), PETAL, INK[0], 4))))
mouth_ = ell(0, -322, 134, 30); can(mouth_, cel(mouth_, TIN_L, (ell(4, -318, 114, 20), '#4b4a62'), (ell(20, -308, 90, 12), '#6a6c88')))
rose = 'M352 -430Q372 -450 408 -432L470 -468Q478 -484 466 -500Q410 -548 344 -558Q326 -556 326 -540Z'
can(rose, cel(rose, TIN, ('M388 -420L420 -540L500 -490L440 -420Z', TIN_D)))
plate = 'M320 -546Q328 -572 350 -568Q424 -554 476 -506Q490 -488 474 -470Q466 -464 458 -474Q404 -524 336 -532Q318 -534 320 -546Z'
can(plate, cel(plate, TIN_L, ('M420 -536Q470 -510 480 -460H400Z', TIN)))

# ---- fence ----
rails = lambda y: P(rect(2000, y, 430, 34, 5), WOOD_D, INK[0], 4.5) + flat(rect(2004, y + 5, 426, 8), WOOD)
for y in (560, 800): d = rect(2008, y, 420, 34, 5); m.add(d, rails(y))
def plank(x, w, top, seed, broken=False):
    c = 16; t = [(x, top + c), (x + c, top), (x + w - c, top), (x + w, top + c)] if not broken else [(x, top + 20), (x + 18, top + 4), (x + 30, top + 26), (x + 52, top - 6), (x + w, top + 14)]
    d = poly(t + [(x + w, 958), (x, 958)]); k = random.Random(seed); gy = k.randint(640, 720)
    m.add(d, cel(d, mix(WOOD, WOOD_D, k.uniform(0, .25)), (rect(x + w * .68, top - 10, w, 560), WOOD_D), (rect(x + 9, top + 24, 9, 470, 4), WOOD_L), ln(f'M{x + w * .42:.0f} {gy}q9 40 0 84M{x + w * .56:.0f} {gy + 170}q-8 26 0 54', 4, WOOD_D), *(flat(ell(x + w / 2, y + 16, 5), INK[0]) for y in (560, 800))))
plank(2006, 88, 482, 6); plank(2092, 82, 470, 1); plank(2178, 82, 458, 2); plank(2264, 80, 474, 3); plank(2350, 90, 462, 5)
kx, ky = 2132, 640; m.add(ell(kx, ky, 24, 27), P(ell(kx, ky, 24, 27), DEEP, INK[0], 5) + eye(kx + 1, ky + 1, 14, 15, (-.35, .1), lid=.2, lidc='#7a6a8e'))

# ---- flower pots ----
def pot(cx, foot, rim, rw, bw, rh=56, extra=''):
    b = f'M{cx - rw + 20} {rim + rh - 6}L{cx - bw} {foot + 8}Q{cx} {foot + 22} {cx + bw} {foot + 8}L{cx + rw - 20} {rim + rh - 6}Z'
    m.add(b, cel(b, CLAY, (f'M{cx + rw * .34} {rim}Q{cx + rw * .3} {foot - 80} {cx + bw * .3} {foot + 30}H{cx + rw}V{rim}Z', CLAY_D), (f'M{cx - rw + 38} {rim + rh + 14}L{cx - bw + 14} {foot - 14}L{cx - bw + 34} {foot - 12}L{cx - rw + 64} {rim + rh + 14}Z', CLAY_L),
        flat(f'M{cx - rw} {rim + rh}H{cx + rw}V{rim + rh + 14}Q{cx} {rim + rh + 26} {cx - rw} {rim + rh + 14}Z', '#8e4a44'), extra))
    s = smooth([(cx - rw + 14, rim + 16), (cx - rw * .6, rim - 6), (cx, rim - 12), (cx + rw * .6, rim - 6), (cx + rw - 14, rim + 16)]) + 'Z'; m.add(s, cel(s, SOIL_D, (ell(cx - rw * .35, rim - 1, rw * .3, 4), SOIL)))
    r = rect(cx - rw, rim, 2 * rw, rh, 12); m.add(r, cel(r, CLAY, (rect(cx + rw * .36, rim - 5, rw, rh + 10), CLAY_D), (rect(cx - rw + 14, rim + 11, rw * 1.05, 9, 4), CLAY_L)))
# the cracked one: pieces have fallen out on both sides, so you can hide inside or walk through
pot(1600, 966, 742, 152, 106, extra=ln('M1640 800L1624 836L1650 856', 5) + ln('M1690 798L1700 840L1686 862', 5))
hole = 'M1440 964L1470 868L1502 834L1528 850L1556 818L1586 856L1622 846L1640 880L1664 866L1688 896L1716 884L1740 900V964Z'; m.hole(hole)
inside = poly([(1470, 800), (1730, 800), (1704, 975), (1496, 975)]); m.back += clip(inside, flat(inside, DEEP) + flat(poly([(1450, 800), (1560, 800), (1590, 975), (1450, 975)]), '#6b4148')) + ln(inside, 5) + peek(1616, 936, .62, '#7a6a8e', (-.3, .05))
# the big one, with a snail on its side
pot(1925, 962, 700, 154, 110)

# ---- sunflower ----
m.back += tube([(1925, 706, 18), (1912, 600, 17), (1930, 460, 16), (1950, 330, 15), (1940, 200, 14)], '#7fae4c', '#54863f', '#b4d870')[1]
def bigleaf(pts, side):
    d, a = leaf(pts, '#7fb24c', '#558b45', '#b7dc74', 0, side); sp = spline(pts, 5); m.add(d, a + ln(smooth([p[:2] for p in sp[3:-8:6]]), 4, '#447440'))
bigleaf([(1948, 338, 9), (1992, 286, 30), (2052, 260, 40), (2112, 268, 34), (2160, 322, 3)], 1)
bigleaf([(1926, 500, 9), (1880, 446, 30), (1806, 420, 40), (1730, 440, 35), (1664, 510, 3)], -1)
cx, cy = 1926, 176
def petals(n, r0, r1, wd, c, cd, off):
    for i in range(n):
        a = off + 2 * math.pi * i / n; g = group(cx, cy, math.degrees(a)); q = f'M{r0} 0Q{(r0 + r1) / 2:.0f} {-wd} {r1} 0Q{(r0 + r1) / 2:.0f} {wd} {r0} 0Z'
        low = math.sin(a) + math.cos(a) > .3
        m.terrain.append((g(P(q, '#fff', None)), g(cel(q, cd if low else c, (f'M{r0} 0L{r1} 0L{r1} {wd * 2}H{r0}Z' if math.cos(a) > 0 else f'M{r0} 0L{r1} 0L{r1} {-wd * 2}H{r0}Z', mix(cd, '#a86034', .35) if low else cd), w=4))))
petals(13, 40, 128, 42, PETAL_D, '#c07c38', .36); petals(13, 40, 116, 40, PETAL, PETAL_D, .12)
q = ell(cx, cy, 68); m.add(q, cel(q, '#8a5a42', (ell(cx + 22, cy + 24, 68), '#64404a'), (ell(cx - 30, cy - 34, 20, 13), '#b57e55')))
m.add(q, eye(cx - 26, cy - 6, 15, 17, (-.3, .3), lid=.38, lidc='#64404a') + eye(cx + 20, cy - 6, 15, 17, (-.3, .3), lid=.38, lidc='#64404a') + ln(f'M{cx - 16} {cy + 32}q14 10 28 -2', 5))

# ---- rake: metal and hard wood, nothing breaks it ----
R = (2150, 952, 8.5)
def rake(d, a): m.put(R[0], R[1], d, a, hard=True, rot=R[2])
d, a = tube([(0, 0, 13), (0, -300, 12), (0, -560, 12)], '#e0a964', '#b0743f', '#f7d397', side=1); rake(d, a)
fan = 'M-14 -548L-96 -668Q-108 -690 -92 -700Q-80 -706 -68 -694Q-60 -716 -42 -710Q-34 -724 -18 -716Q0 -728 18 -716Q34 -724 42 -710Q60 -716 68 -694Q80 -706 92 -700Q108 -690 96 -668L14 -548Z'
rake(fan, cel(fan, TIN, ('M20 -540L30 -740H120V-540Z', TIN_D), ln('M-10 -560L-67 -690M-6 -560L-42 -704M-2 -560L-18 -712M2 -560L18 -712M6 -560L42 -704M10 -560L67 -690', 5), P('M-84 -664Q0 -700 84 -664L76 -644Q0 -678 -76 -644Z', TIN_L, INK[0], 4)))
col = rect(-20, -566, 40, 44, 7); rake(col, cel(col, BRASS, (rect(4, -570, 30, 60), BRASS_D)))

# ---- small things in front ----
G2 = (GRASS_L, GRASS)
for x, y, s in ((388, 812, .9), (512, 728, .8), (1000, 960, .7), (1455, 964, .8), (1758, 968, .7)): m.deco(x, y, tuft(s, G2), (-40 * s, -40 * s, 40 * s, 8))
petal = lambda r: f'<g transform="rotate({r})">' + cel('M-24 0Q0 -17 24 0Q0 15 -24 0Z', PETAL, ('M-24 0L24 0L20 20H-20Z', PETAL_D), w=3) + '</g>'
m.deco(1500, 742, at(0, -3, petal(-12)), (-28, -20, 28, 14)); m.deco(878, 897, at(0, -3, petal(32)), (-28, -20, 28, 14)); m.deco(1880, 692, at(0, -3, petal(8)), (-28, -20, 28, 14))
bug = ln('M-14 -2v6M0 -1v6M13 -2v6M-24 -16q-10 -4 -10 -14M-20 -18q-4 -8 0 -16', 3.2) + P(ell(-20, -10, 11, 10), '#3d2c40', INK[0], 3) + clip('M-18 0Q-18 -28 6 -28Q28 -26 28 0Z', flat('M-18 0Q-18 -28 6 -28Q28 -26 28 0Z', '#ee9a4a') + flat(ell(20, 0, 18, 20), '#c56f3e') + flat(ell(-3, -13, 5), INK[0]) + flat(ell(12, -19, 4.5), INK[0]) + flat(ell(14, -5, 5), INK[0])) + ln('M-18 0Q-18 -28 6 -28Q28 -26 28 0Z', 3.4) + flat(ell(-24, -12, 3.5, 4), '#fff')
m.deco(1800, 398, bug, (-38, -38, 34, 9))
snail = P('M-46 -8L-54 -34M-34 -12L-32 -38', 'none', INK[0], 4) + flat(ell(-55, -36, 5.5), INK[0]) + flat(ell(-32, -40, 5.5), INK[0]) + cel('M-62 6Q-68 -16 -44 -18Q-26 -18 -18 -4L40 -4Q62 0 72 6Z', '#f0cf9c', ('M-70 -2H80V10H-70Z', '#d0a478'), w=3.5) + ln('M-56 -4q6 3 11 -1', 2.6) + P(ell(12, -30, 31, 30), '#a9795a', INK[0], 4) + flat(ell(1, -42, 12, 8), '#d2a27c') + swirl(12, -29, 20, INK[0], 4, 1.6)
m.deco(1830, 698, at(0, 0, snail, .8), (-62, -56, 64, 9))
m.puddle = dict(x0=1000, x1=1172, y=986, drip=[int(v) for v in cpos(474, -476)])

gradsky(m, (0, '#7cc6ea'), (.4, '#a5daf0'), (.8, '#d6eff0'), (1, '#eef6dc'))
CL = ('#ffffff', '#dceaf5', '#a8c6de')
m.sky += puff(620, 190, 1.0, *CL) + puff(1270, 330, 1.15, *CL, -1) + puff(1560, 130, .8, *CL, small=True) + puff(2250, 170, .75, *CL, small=True)
m.spawns = []
def pair(a, b): m.spawns += [dict(x=int(a[0]), y=int(a[1]), side='left'), dict(x=int(b[0]), y=int(b[1]), side='right')]
pair((222, 206), (2092, 222)); pair((560, 446), (2140, 470)); pair((850, 755), (1600, 732)); pair((935, 930), (1430, 964))
m.crates = [[150, 310], [520, 600], [880, 980], [1380, 1430], [1480, 1720], [1720, 1840], [2110, 2230]]
m.barrels = [(715, 402), (1968, 690)]; m.mines = [(1545, 964)]
