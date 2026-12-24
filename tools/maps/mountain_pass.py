"""8. Mountain Pass (medium): ledges on both sides of a gorge, a rope bridge high above the river, a mine tunnel left and a watchtower right."""
from kit import *
C = W / 2
m = Map('mountain-pass', 'Mountain Pass', 2, 'pass', 'Climb for the view, or sneak through the tunnel.')
m.water, m.wind = 1100, (.2, .8)
PAL = ('#9d90ac', '#c4b9cf', '#7d6f92', '#5d5078', '#b4aabf')
def cliff(top, rest, seed, n, slabs):
    """Rock with big light and dark faces, so it reads as a mountain and not as a field."""
    soil(m, top, rest, PAL, seed, n, (120, 280)); d, a = m.terrain.pop(); r = random.Random(seed)
    b = ''.join(P(poly([(x, y), (x + w * .55, y + 8), (x + w * .4, y + h), (x - w * .1, y + h * .8)]), '#ffffff', None, extra='fill-opacity=".16"') + P(poly([(x + w * .55, y + 8), (x + w, y + 20), (x + w * .8, y + h * .9), (x + w * .4, y + h)]), '#2a1a4e', None, extra='fill-opacity=".2"') + L(f'M{x + w * .55:.0f} {y + 8}L{x + w * .4:.0f} {y + h}', 3, INK, .55) for x, y, w, h in slabs)
    m.add(d, a + clip(d, b) + clip(d, P(d, 'none', INK, OUT * 2)))
cliff([(-10, 556), (120, 550), (262, 558), (278, 600), (290, 642), (420, 646), (556, 648), (574, 710), (584, 772), (720, 774), (842, 780), (858, 850), (872, 916), (960, 920), (1050, 928), (1076, 976)], [(1084, 1200), (-10, 1200)], 3, 22,
      ((20, 640, 150, 190), (190, 700, 90, 150), (320, 740, 140, 120), (470, 760, 120, 150), (620, 860, 130, 160), (40, 900, 170, 200), (300, 960, 150, 180), (800, 980, 140, 170)))
cliff([(1226, 984), (1250, 916), (1330, 910), (1452, 906), (1470, 840), (1484, 768), (1600, 764), (1784, 764), (1800, 700), (1812, 640), (1930, 634), (2080, 636), (2100, 600), (2114, 560), (2240, 548), (2410, 552)], [(2410, 1200), (1216, 1200)], 9, 22,
      ((1500, 800, 130, 130), (1660, 830, 130, 170), (1830, 850, 150, 160), (2130, 600, 130, 180), (2280, 640, 120, 200), (2060, 900, 170, 200), (1300, 980, 140, 150), (1520, 1000, 150, 160)))
# tunnel on the left: in by the river, up a shaft to the middle ledge
m.hole('M884 920V882Q880 852 850 850H620Q560 846 500 816L470 774H410V828Q440 882 520 908Q560 920 620 920Z'); m.hole(rect(410, 640, 62, 190))
# cave on the right: through the hill, from the wide ledge to a window over the river side
m.hole('M1780 764V716Q1780 700 1800 698H2010Q2040 700 2040 730Q2040 764 2010 764Z'); m.hole(rect(1980, 620, 58, 100))
m.back = P('M890 922V872L850 844H620L500 810L472 654H410L404 832L510 914L620 926Z', '#4a3f66', None) + L('M640 848V920M740 848V920M840 846V920M630 854H860', 8, '#6d4a44') + P(rect(1806, 642, 236, 126), '#4a3f66', None) + L('M1860 700V764M1950 700V764', 8, '#5d5080')

# ---- rope bridge, thick boards ----
y = lambda x: 776 + (x - 800) / 700 * -10 + 62 * math.sin(math.pi * (x - 800) / 700)
xs = [800 + i * 35 for i in range(21)]; d = smooth([(x, y(x)) for x in xs]) + 'L' + smooth([(x, y(x) + 30) for x in xs][::-1])[1:] + 'Z'
m.add(d, shape(d, WOOD, ''.join(P(rect(x, 700, 31, 260), ('#b0703f', '#c98a52', '#a0603f')[i % 3], INK, IN) for i, x in enumerate(xs))))
rope = lambda x: y(x) - 46
m.back += P(smooth([(x, rope(x)) for x in xs]), 'none', INK, 7) + P(smooth([(x, rope(x)) for x in xs]), 'none', '#d8b888', 3.4) + L(''.join(f'M{x} {rope(x):.0f}V{y(x) + 4:.0f}' for x in xs[1::2]), 3.4, '#8a5a44')

# ---- cover: a shepherd's hut, boulders, a watchtower with a floor to stand on ----
hut = rect(-62, -66, 124, 74); m.put(50, 552, hut, shape(hut, '#c4b4a4', stones(scatter(3, -58, 58, -58, 2, 16, 24), '#d8ccc0', 3, 12, 17) + P(rect(24, -70, 50, 90), '#4a2440', None, extra='fill-opacity=".25"') + P(arch(-18, 4, 34, 48), '#7a4a3a', INK, 3)))
rf = poly([(-84, -56), (-10, -108), (12, -108), (84, -56)]); m.put(50, 552, rf, shape(rf, '#d8743c', P(poly([(14, -114), (90, -56), (90, -40), (40, -50)]), '#8e3a34', None) + L(smooth([(-90 + i * 13, -72 + (5 if i % 2 else -3)) for i in range(15)]), 2.8, INK, .7)))
rock(m, 350, 646, 72, 30, '#b4aabf', 2); rock(m, 690, 774, 74, 32, '#b4aabf', 5); rock(m, 960, 920, 70, 30, '#b4aabf', 8); rock(m, 1340, 910, 74, 30, '#b4aabf', 4); rock(m, 1600, 764, 72, 32, '#b4aabf', 6); boxes(m, 1880, 638, (36, 32), (30, 26))
d = rect(-66, -120, 132, 26); m.put(2290, 550, d, shape(d, WOOD, planks(-66, -120, 132, 26, 6, 3, vertical=True))); rf = poly([(-80, -170), (0, -214), (80, -170), (74, -158), (-74, -158)]); m.put(2290, 550, rf, shape(rf, '#4f7fd0', P(poly([(6, -220), (90, -170), (90, -150), (30, -150)]), '#34549c', None)))
m.back += ''.join(L(p, 11) + L(p, 6, '#8a5038') for p in ('M2240 550V390', 'M2340 550V390', 'M2240 540L2340 440', 'M2340 540L2240 440'))

# ---- decorations ----
for x, g, k in ((215, 554, .55), (500, 648, .6), (780, 776, .5), (1520, 766, .62), (1730, 764, .5), (2064, 636, .5), (2170, 552, .5), (2380, 552, .7), (1010, 922, .45)): m.deco(x, g, pine(0, 4, k, '#5fa86a', '#34704f', False), (-64 * k, -212 * k, 64 * k, 6))
m.deco(1410, 908, bush(.8), (-32, -32, 32, 5)); m.deco(630, 773, bush(.7), (-28, -28, 28, 5))
sign = P(rect(-4, -46, 8, 50), WOOD, INK, IN) + P(poly([(-34, -50), (20, -50), (32, -40), (20, -28), (-34, -28)]), '#c98a52', INK, 3) + P(poly([(-20, -32), (-10, -44), (0, -36), (6, -41), (12, -32)]), '#7a4236', None)
m.deco(1690, 764, sign, (-38, -54, 36, 5)); m.deco(1940, 636, flagpole(56), (-8, -74, 62, 5))

sky(m, '#3f94e0', '#eaf6ea', (1000, 200, 80, '#fff6cc', '#fffbe0'), ((380, 160, 2, .9), (1440, 130, 1.8, .9), (2060, 260, 1.6, .8), (760, 380, 1.4, .7), (1760, 420, 1.3, .7)))
m.far = peaks(((240, 820, 640), (820, 700, 480), (1300, 900, 720), (1880, 760, 560), (2360, 720, 620)), 1000, '#8fb0dc', '#789ccc', '#ffffff') + hills(960, 20, '#8ab4b4', 2)
n = hills(900, 40, '#7fb09a', 5)
for i in range(22): n += pine(40 + i * 112, 900 + 24 * math.sin(i * 2.3), .5 + .18 * math.sin(i * 1.7), '#6aa08c', '#5a9080', False, '#5a9080', '#ffffff', 0)
m.near = n + P(rect(1000, 940, 320, 360), '#5a86a8', None) + ''.join(L(f'M{x} 950V1250', 9, '#9cc8e0', .7) for x in (1100, 1150, 1210))

m.caps = [[0, 430, 150, 116, 'none'], [2190, 300, 200, 236, 'none'], [846, 700, 640, 200, 'none'], [404, 700, 480, 230, 'none'], [1800, 690, 250, 90, 'none']]
m.duel((985, 556), (960, 550)) ; m.duel((680, 648), (752, 634)); m.duel((577, 776), (460, 764)); m.duel((290, 920), (190, 908))
m.crates = [[300, 540], [600, 830], [1500, 1760], [1830, 2060], [900, 1000]]
m.barrels = [[1150, 826], [700, 920], [1900, 762], [2290, 550]]
