"""11. Giant Treehouse (hard): one enormous tree over a pond, hollow inside, with cabins on its branches and bridges to the smaller trees."""
from kit import *
C = W / 2
m = Map('giant-treehouse', 'Giant Treehouse', 3, 'jungle', 'A whole village in one tree. The way up is half the fight.')
m.water, m.wind = 1120, (.1, .7)
PAL = ('#9a6f4c', '#c89a64', '#7a5040', '#583a3c', '#b09a94')
B, BL, BD = '#a0683f', '#cf9558', '#6e4038'
soil(m, [(-10, 896), (120, 884), (300, 896), (480, 908), (640, 926), (760, 950), (830, 1010)], [(836, 1210), (-10, 1210)], PAL, 4, 14)
soil(m, [(1580, 1000), (1650, 950), (1780, 926), (1960, 914), (2140, 896), (2300, 888), (2410, 892)], [(2410, 1210), (1576, 1210)], PAL, 9, 14)
def wood(d, body='', c=B): m.add(d, shape(d, c, body))
grain = lambda pts: L(''.join(f'M{x} {y}q{dx} {h * .5} 0 {h}' for x, y, h, dx in pts), 4, INK, .55)
# trunk with roots
d = 'M1000 180Q1040 420 1010 700Q1000 860 900 950Q820 1000 740 1010L744 1066Q880 1060 960 1100L960 1210H1460L1470 1090Q1560 1050 1660 1040L1664 984Q1540 970 1450 900Q1390 830 1390 660Q1380 420 1430 180Z'
wood(d, P('M1280 160Q1290 500 1290 760Q1300 940 1400 1220H1720V160Z', BD, None) + P('M1000 180Q1040 420 1010 700Q1000 860 900 950L930 960Q1040 880 1050 700Q1080 420 1044 180Z', BL, None) + grain(((1120, 230, 160, 22), (1190, 470, 130, -18), (1330, 330, 180, 20), (1100, 560, 120, 16), (1350, 760, 120, -16), (1080, 1000, 90, -12), (1240, 1010, 120, 14))))
# branches (thick, tapering), left and right at different heights
def branch(pts, w0, w1):
    n = len(pts); up = [(x, y - (w0 + (w1 - w0) * i / (n - 1)) / 2) for i, (x, y) in enumerate(pts)]; lo = [(x, y + (w0 + (w1 - w0) * i / (n - 1)) / 2) for i, (x, y) in enumerate(pts)]
    d = smooth(up) + 'L' + smooth(lo[::-1])[1:] + 'Z'; wood(d, P(smooth([(x, y + 14) for x, y in lo]), 'none', BD, 44) + P(smooth([(x, y + 6) for x, y in up]), 'none', BL, 14))
branch([(1060, 716), (900, 696), (740, 684), (600, 692), (500, 684)], 110, 62); branch([(1060, 446), (920, 428), (780, 436), (660, 426)], 100, 60)
branch([(1340, 675), (1500, 665), (1660, 675), (1800, 665), (1900, 669)], 112, 64); branch([(1370, 400), (1520, 388), (1640, 396), (1770, 380)], 96, 58)
# small trees at the edges with platforms
for x, t, w in ((190, 610, 96), (2210, 590, 104)):
    d = f'M{x - w * .34} {t}Q{x - w * .24} 800 {x - w * .7} 930H{x + w * .7}Q{x + w * .24} 800 {x + w * .34} {t}Z'; wood(d, P(rect(x + 6, t, w, 340), BD, None) + P(rect(x - w * .3, t, 10, 300), BL, None))
def deck(x0, x1, y, seed): d = rect(x0, y, x1 - x0, 34); m.add(d, shape(d, '#c98a52', planks(x0, y, x1 - x0, 34, max(3, int((x1 - x0) / 26)), seed, '#c98a52', vertical=True)))
deck(60, 330, 602, 2); deck(2070, 2350, 582, 5)
def bridge(x0, y0, x1, y1, sag):
    f = lambda x: y0 + (y1 - y0) * (x - x0) / (x1 - x0) + sag * math.sin(math.pi * (x - x0) / (x1 - x0)); n = max(5, round((x1 - x0) / 26)); xs = [x0 + (x1 - x0) * i / n for i in range(n + 1)]
    d = smooth([(x, f(x)) for x in xs]) + 'L' + smooth([(x, f(x) + 30) for x in xs][::-1])[1:] + 'Z'; m.add(d, shape(d, WOOD, ''.join(P(rect(x, 300, (x1 - x0) / n - 2, 700), ('#b0703f', '#dc9f63', '#a0603f')[i % 3], INK, IN) for i, x in enumerate(xs))))
    m.back += P(smooth([(x, f(x) - 44) for x in xs]), 'none', INK, 7) + P(smooth([(x, f(x) - 44) for x in xs]), 'none', '#d8b888', 3.4) + L(''.join(f'M{x:.0f} {f(x) - 44:.0f}V{f(x) + 4:.0f}' for x in xs[1::2]), 3.4, '#8a5a44')
bridge(322, 604, 520, 656, 26); bridge(1890, 641, 2080, 584, 28)

# hollow trunk: a hall at the roots, a room between the branches, a hatch up through the crown
m.hole('M880 1000Q960 930 1000 880Q1030 850 1090 850H1320Q1370 860 1400 900Q1450 960 1530 990L1520 1010Q1480 1012 1440 1000H980Q920 1000 880 1016Z')
m.hole(rect(846, 925, 190, 75, 8)); m.hole(rect(1370, 925, 196, 72, 8))                 # doors between the roots
m.hole(rect(1090, 560, 230, 126, 26)); m.hole(rect(1160, 640, 84, 240, 10)); m.hole(rect(1020, 594, 120, 88, 14)); m.hole(rect(1280, 540, 130, 86, 14)); m.hole(rect(1090, 330, 220, 96, 24)); m.hole(rect(1240, 400, 72, 190, 10)); m.hole(rect(1010, 328, 120, 62, 14)); m.hole(rect(1290, 290, 140, 62, 14))
inner = '#4a2c3a'
m.back = P('M960 1010Q1040 870 1090 846H1320Q1380 870 1450 1010Z', inner, None) + P(rect(1044, 324, 330, 370), inner, None) + P(rect(1150, 640, 100, 240), inner, None) + P(rect(1286, 288, 116, 66), inner, None) + ''.join(P(ell(x, y, 60), rgrad('#ffc85a', .55), None) for x, y in ((1130, 610), (1210, 370), (1120, 920), (1310, 920))) + L('M1186 680V880M1218 680V880', 4, '#7a5040') + L(''.join(f'M1186 {y}H1218' for y in range(690, 880, 24)), 4, '#7a5040') + m.back

# leaves: thick green cushions that hold you, and hold back shells
def leaves(x, y, w, h, seed):
    r = random.Random(seed); n = 13; pts = [(x + w / 2 * math.cos(2 * math.pi * i / n) * (1.06 if i % 2 else .92), y + h / 2 * math.sin(2 * math.pi * i / n) * (1.1 if i % 2 else .9)) for i in range(n)]; d = smooth(pts, True, .24)
    m.add(d, shape(d, '#5fa84f', P(ell(x + w * .22, y + h * .3, w * .44, h * .42), '#3d7a4c', None) + ''.join(P(smooth([(x + a * w - 20, y + b * h), (x + a * w, y + b * h - 12), (x + a * w + 20, y + b * h)]), 'none', c, 7) for a, b, c in ((-.3, -.16, '#a8d86a'), (-.08, -.3, '#a8d86a'), (.16, -.22, '#a8d86a'), (-.16, .08, '#7cc05a'), (.1, .06, '#2f6644'), (.3, .1, '#2f6644')))))
leaves(1080, 196, 330, 150, 1); leaves(1350, 170, 350, 170, 2); leaves(600, 424, 200, 100, 3); leaves(1810, 372, 210, 110, 4); leaves(470, 730, 150, 74, 5); leaves(1930, 728, 150, 76, 6)

# cabins: walk through them
def cabin(x, g, w, h, wall, roof, dark):
    d = rect(x - w / 2, g - h, w, h + 14); m.add(d, shape(d, wall, planks(x - w / 2, g - h, w, h + 14, int(w / 22), 3, wall, vertical=True)))
    r = poly([(x - w * .66, g - h + 10), (x - w * .1, g - h - 52), (x + w * .1, g - h - 52), (x + w * .66, g - h + 10)]); m.add(r, shape(r, roof, P(poly([(x + w * .12, g - h - 60), (x + w * .7, g - h + 14), (x + w * .3, g - h + 14)]), dark, None) + L(f'M{x - w * .3} {g - h - 30}L{x - w * .4} {g - h + 10}M{x} {g - h - 52}V{g - h + 10}M{x + w * .3} {g - h - 30}L{x + w * .4} {g - h + 10}', 2.8)))
    m.hole(rect(x - w / 2 - 8, g - 54, w + 16, 54, 4)); m.back = P(rect(x - w / 2 + 3, g - 62, w - 6, 64), '#5a3444', None) + P(rect(x - 15, g - 46, 30, 26, 3), '#ffd98a', INK, 2.6) + m.back
cabin(780, 652, 150, 86, '#b8784c', '#d8743c', '#8e3a34'); cabin(1690, 641, 160, 88, '#c98a52', '#4f8fe0', '#34549c'); cabin(2270, 582, 116, 82, '#b8784c', '#d8434c', '#8e2444')

# the tree's stone heart and old idols: they stay
def slab(x, y, w, h): d = rockd(w, h, int(x)); m.put(x, y, d, shape(d, '#8d9ac4', P(ell(w * .36, 0, w * .4, h * .95), '#555f92', None) + P(ell(-w * .16, -h * .76, w * .15, h * .1), '#d0daf2', None) + L(f'M{-w * .1} {-h * .42}l{w * .14} {h * .16}l{-w * .05} {h * .2}', 2.6)), hard=True)
slab(1070, 820, 100, 92); slab(1345, 850, 90, 100); slab(1200, 1100, 220, 78); slab(560, 1010, 130, 60); slab(1860, 1000, 140, 62); slab(1200, 540, 70, 64)
rock(m, 420, 904, 78, 32, '#b09a94', 3); rock(m, 2060, 904, 76, 32, '#b09a94', 6); boxes(m, 560, 918, (38, 32)); boxes(m, 1740, 934, (36, 32), (30, 26)); boxes(m, 110, 604, (34, 30))

# ---- decorations ----
for x, g, k in ((60, 890, 1.1), (330, 898, .9), (1900, 918, .95), (2340, 890, 1.15)): m.deco(x, g, tree(k), (-46 * k, -118 * k, 50 * k, 6))
for x, g, k in ((680, 934, .8), (1690, 944, .8), (2130, 898, .9), (250, 892, .8)): m.deco(x, g, bush(k), (-40 * k, -40 * k, 40 * k, 5))
for x, g in ((930, 646), (1420, 618), (870, 380), (1580, 344), (290, 604), (1060, 998), (1400, 998)): m.deco(x, g, lamp(46), (-44, -92, 44, 3))
m.deco(80, 604, flagpole(64, '#4f8fe0', '#34549c'), (-8, -82, 62, 5)); m.deco(2100, 584, flagpole(64), (-8, -82, 62, 5))

sky(m, '#4aa4c4', '#fbf0b8', (420, 220, 78, '#fff8d0', '#fff6c0'), ((760, 140, 1.7, .8), (1760, 180, 1.9, .8), (2220, 320, 1.4, .7), (240, 430, 1.3, .6)))
r = random.Random(4)
m.far = ''.join(P(ell(i * 170 + 40, 620 + r.uniform(-60, 60), 170, 150), '#a4d0a4', None) for i in range(15)) + P(rect(0, 660, W, 640), '#a4d0a4', None)
m.near = ''.join(P(rect(i * 190 + 70, 560, 34 + 14 * (i % 3), 700), '#5f9a7c', None) for i in range(13)) + ''.join(P(ell(i * 190 + 90, 580 + r.uniform(-50, 50), 130, 86), '#7ab88c', None) for i in range(13)) + hills(900, 20, '#5f9a7c', 3)
m.caps = [[840, 140, 720, 1070, 'none'], [480, 330, 1450, 480, 'none'], [40, 540, 460, 200, 'none'], [1890, 470, 500, 210, 'none'], [730, 1000, 120, 80, 'none'], [1570, 975, 110, 80, 'none']]
m.duel((990, 602), (950, 582)); m.duel((720, 908), (720, 912)); m.duel((280, 642), (342, 618)); m.duel((400, 392), (330, 350))
m.crates = [[160, 380], [820, 960], [1470, 1620], [1960, 2200]]
m.barrels = [[640, 924], [2000, 912], [1130, 686], [1820, 613], [700, 400]]
