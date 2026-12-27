"""Giant Drill Mine (medium): a huge, very tired drilling machine whose steel arm reaches over the whole pit. Arm, drill and tracks never break."""
from big import *
m = Big('giant-drill-mine', 'Giant Drill Mine', 2, 'drill', 'Nobody knows how to switch it off.', ink='#2b2233')
m.water, m.wind = None, (.1, .8)
YEL, YEL_D, YEL_DD, YEL_L = '#f3b53a', '#d08a30', '#a5652f', '#ffdc7c'
RK, RK_D, RK_DD, RK_L = '#57506a', '#433d56', '#332e45', '#8e86a3'
ST, ST_D, ST_L = '#8b8ba0', '#626178', '#c0c1cf'
DK, DK_L = '#3d3549', '#6b6078'

def rock(top, under, seed=1, cracks='', add=None):
    """Angular rock: a light broken edge on top, darker towards the bottom right."""
    pts = top + under; xs = [p[0] for p in pts]; ys = [p[1] for p in pts]; x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys); w, h = x1 - x0, y1 - y0; r = random.Random(seed)
    lip = top + [(x, y + r.uniform(.5, 1.5) * min(26, 10 + w * .03)) for x, y in top[::-1]]
    X = lambda t: x0 + w * t; Y = lambda t: y0 + h * t
    d = poly(pts); (add or m.add)(d, cel(d, RK, (poly([(X(.62), Y(-.1)), (X(1.1), Y(-.1)), (X(1.1), Y(1.1)), (X(.5), Y(1.1)), (X(.58), Y(.6)), (X(.5), Y(.42))]), RK_D), (poly([(X(-.1), Y(.8)), (X(.24), Y(.62)), (X(.5), Y(.76)), (X(.8), Y(.6)), (X(1.1), Y(.72)), (X(1.1), Y(1.1)), (X(-.1), Y(1.1))]), RK_DD), (poly(lip), RK_L), cracks))
    return d
def chunk(x, y, w, h, seed, cracks=''):
    """A floating piece of rock with a flat enough top at y."""
    r = random.Random(seed); j = lambda a: r.uniform(-a, a); k = r.uniform(-.2, .2)
    return rock([(x - w * .5, y + 12 + j(4)), (x - w * .3, y + j(4)), (x + w * .12, y - 4 + j(3)), (x + w * .36, y + j(4)), (x + w * .5, y + 14)],
                [(x + w * (.42 + j(.05)), y + h * (.4 + j(.14))), (x + w * (k + .2), y + h * (.62 + j(.12))), (x + w * (k + .08), y + h * (.96 + j(.08))), (x + w * (k - .12), y + h * (.8 + j(.12))), (x + w * (k - .24), y + h * (.5 + j(.1))), (x - w * (.43 + j(.04)), y + h * (.44 + j(.14)))], seed, cracks)

# ---- rock on the left, with the pit the drill has made and a bored tunnel ----
left = [(-10, 500), (60, 482), (150, 486), (208, 496), (222, 620), (216, 700), (300, 742), (352, 760), (440, 772), (520, 762), (610, 776), (700, 768), (764, 800)]
dl = rock(left, [(786, 850), (744, 880), (752, 960), (770, 1000), (690, 1040), (560, 1050), (470, 1110), (440, 1210), (-10, 1210)], 3, ln('M110 530l24 60l-20 50l30 40', 4, RK_DD) + ln('M640 800l-20 30l16 24', 4, RK_DD))
m.hole(smooth([(800, 872), (660, 862), (480, 856), (300, 862), (150, 880), (110, 920), (150, 962), (300, 972), (480, 966), (640, 962), (800, 962)]) + 'Z')
m.hole('M216 640L306 690L298 780L312 880H200L222 780Z')      # the way down, past the drill
gem = lambda x, y, h, c, l, a=0: f'<g transform="translate({x} {y}) rotate({a})">' + P(poly([(-h * .2, 6), (-h * .24, -h * .7), (0, -h), (h * .22, -h * .66), (h * .2, 6)]), c, INK[0], 4) + flat(poly([(-h * .14, 0), (-h * .17, -h * .66), (-h * .03, -h * .84), (-h * .02, 0)]), l) + '</g>'
m.back += clip(dl, flat(dl, '#5f5079') + ''.join(P(ell(x, 915, 22, 74), 'none', '#726291', 8) for x in (250, 400, 700)) + gem(330, 972, 54, '#9a86c4', '#cfc0ea', -14) + gem(362, 974, 38, '#8473b0', '#cfc0ea', 16) + peek(180, 938, .85, '#7a6248', (.4, .1)) + ln(dl, 9))

# ---- rock shelf under the machine ----
rock([(1380, 930), (1450, 912), (1560, 916), (1700, 912), (2000, 906), (2200, 912), (2410, 904)], [(2410, 1210), (1960, 1210), (1900, 1130), (1780, 1110), (1700, 1040), (1570, 1062), (1490, 1034), (1410, 976)], 8,
     ln('M1600 930l30 40l-14 40', 4, RK_DD) + ln('M2130 940l-22 60l30 50l-10 60', 4, RK_DD))

# ---- the machine ----
# exhausts, only scenery
for x, h in ((2206, 330), (2268, 356)): m.back += tube([(x, 470, 19), (x, h, 17)], ST, ST_D, ST_L)[1] + P(rect(x - 26, h - 14, 52, 22, 6), DK_L, INK[0], 4.5)
m.back += puff(2216, 288, .46, '#cdbfdc', '#a797bd', '#7d6c98', small=True) + puff(2262, 238, .62, '#cdbfdc', '#a797bd', '#7d6c98', -1, small=True)
body = 'M1716 800V640L1740 610V420Q1744 382 1784 376L2040 366Q2078 368 2084 404L2092 470Q2110 444 2140 444L2410 440V800Z'
vent = lambda x, y: P(rect(x, y, 84, 15, 7), YEL_DD, INK[0], 3.5)
m.add(body, cel(body, YEL, ('M2010 350L2030 480L2092 500L2110 800H2420V640L2250 620L2230 430L2140 420L2090 440V350Z', YEL_D), ('M1700 700Q1900 690 2110 724L2420 700V810H1700Z', YEL_D), ('M2250 430H2420V800H2330Q2260 620 2250 430Z', YEL_DD, .55),
    ('M1752 440Q1756 398 1790 392L2010 382V398L1800 410Q1774 416 1772 450V600L1752 612Z', YEL_L), ('M2130 470Q2136 458 2150 456H2240V472H2160Q2146 474 2142 490V600H2130Z', YEL_L),
    ln('M2110 500V800', 5), vent(2300, 520), vent(2300, 550), vent(2300, 580)))
# roof edge of the cab: a dark visor
v = 'M1716 384Q1720 352 1756 350L2060 338Q2098 340 2102 372L2100 396L1718 410Z'; m.add(v, cel(v, DK, ('M1716 372Q1722 352 1756 350L2060 338Q2090 338 2100 356L1740 372Z', DK_L)))
# face: two windows with sleepy yellow lids, and a grille that has seen enough
def window(x, y, w, h, look, tilt):
    d = rect(x, y, w, h, 22); out = rect(x - 13, y - 13, w + 26, h + 26, 30); cx, cy = x + w * (.5 + look), y + h * .62
    lid = poly([(x - 9, y - 9), (x + w + 9, y - 9), (x + w + 9, y + h * (.4 + tilt)), (x - 9, y + h * (.4 - tilt))])
    return P(out, DK, INK[0], 5) + clip(d, flat(d, '#e4f1ec') + flat(poly([(x + w * .55, y), (x + w * .9, y), (x + w * .45, y + h), (x + w * .1, y + h)]), '#f8fffb') + flat(rect(x, y + h * .82, w, h), '#b4cdc9') + flat(ell(cx, cy, 25, 28), INK[0]) + flat(ell(cx - 9, cy - 9, 8, 8), '#fff') + P(lid, YEL_D, INK[0], 5) + flat(poly([(x - 9, y - 9), (x + w, y - 9), (x + w, y + 9), (x - 9, y + 9)]), YEL)) + ln(d, 5)
m.add(rect(1800, 500, 1, 1), window(1776, 446, 112, 124, -.16, .09) + window(1926, 440, 126, 130, -.2, -.09)
    + ln('M1786 590q50 14 96 -2M1938 590q56 14 104 -4', 5, YEL_DD)
    + P(smooth([(1788, 716), (1800, 664), (1850, 634), (1930, 624), (2010, 634), (2056, 664), (2066, 716), (1930, 700)], True, .16), DK, INK[0], 5.5)
    + ''.join(P(rect(x, y, 34, 40, 5), ST_L, INK[0], 4) for x, y in ((1836, 652), (1884, 642), (1932, 640), (1980, 646))))
# the driver, asleep at the side window
zz = lambda x, y, s: ln(f'M{x} {y}h{12 * s}l{-12 * s} {13 * s}h{12 * s}', 5, '#f6e9c9')
wd = rect(2144, 516, 122, 104, 18); mole = smooth([(2160, 640), (2164, 580), (2190, 556), (2226, 560), (2246, 590), (2252, 640)], False) + 'Z'
m.add(rect(2200, 560, 1, 1), P(rect(2132, 504, 146, 128, 26), DK, INK[0], 5) + clip(wd, flat(wd, '#4a4160') + cel(mole, '#8a6a58', (ell(2246, 610, 34, 50), '#6b4e48'), w=4) + P('M2156 566Q2196 530 2240 560L2236 572Q2196 556 2162 578Z', YEL, INK[0], 4) + ln('M2172 592q8 7 16 0M2202 590q8 7 16 0', 4) + P(ell(2180, 610, 14, 10), '#e7a08e', INK[0], 3.5)) + ln(wd, 5) + zz(2226, 528, .8))
m.back += zz(2300, 410, 1) if 0 else ''

# tracks
def stadium(x0, x1, y0, y1): r = (y1 - y0) / 2; return f'M{x0 + r} {y0}H{x1 - r}A{r} {r} 0 0 1 {x1 - r} {y1}H{x0 + r}A{r} {r} 0 0 1 {x0 + r} {y0}Z'
tr = stadium(1590, 2470, 752, 918); wheels = ''
for x, r in ((1673, 56), (1800, 38), (1896, 38), (1992, 38), (2088, 38), (2184, 38), (2280, 38), (2372, 38)):
    y = 835 if r > 40 else 858; wheels += P(ell(x, y, r), ST, INK[0], 5) + clip(ell(x, y, r - 2), flat(ell(x + r * .5, y + r * .5, r), ST_D) + flat(ell(x - r * .4, y - r * .5, r * .34, r * .2), ST_L)) + P(ell(x, y, r * .36), YEL, INK[0], 4)
links = ''.join(ln(f'M{x} 748v24M{x} 898v24', 5) for x in range(1690, 2400, 40))
m.hard(tr, cel(tr, DK_L, (rect(1580, 742, 800, 16), '#8d819c'), (stadium(1612, 2450, 774, 896), DK), links, wheels))

# the arm: pistons, boom, elbow
def steel(pts, c=(YEL, YEL_D, YEL_L), over='', side=1): d, a = tube(pts, *c, over=over, side=side); m.hard(d, a)
def joint(x, y, r): d = ell(x, y, r); m.hard(d, cel(d, ST, (ell(x + r * .4, y + r * .4, r), ST_D), (ell(x - r * .4, y - r * .5, r * .28, r * .18), ST_L), P(ell(x, y, r * .42), DK, INK[0], 4.5)))
sh = poly([(1590, 700), (1610, 640), (1660, 600), (1740, 600), (1790, 640), (1790, 780), (1610, 780)]); m.hard(sh, cel(sh, YEL_D, (poly([(1590, 700), (1610, 640), (1660, 600), (1740, 600), (1745, 616), (1668, 618), (1628, 654), (1612, 704)]), YEL_L), (rect(1580, 730, 230, 60), YEL_DD)))
steel([(1604, 700, 17), (1490, 540, 17)], (ST_L, ST, '#eceaf2')); steel([(1508, 566, 28), (1372, 372, 28)], (YEL_D, YEL_DD, YEL_L))
steel([(1700, 690, 66), (1560, 520, 60), (1420, 370, 54), (1290, 246, 50)], side=-1, over=ln('M1640 560L1470 386', 5, YEL_DD))
steel([(1300, 236, 50), (1130, 196, 58), (960, 204, 56), (800, 250, 50), (668, 312, 44)], side=-1, over=P(rect(960, 188, 170, 30, 12), YEL_D, INK[0], 4) + ln('M850 226v52', 5, YEL_DD))
joint(1294, 240, 62); joint(1690, 684, 50)
# the drill itself
A = Part(m, 560, 440, 33.3)
dome = 'M-112 0V-96Q-110 -150 -60 -168H60Q110 -150 112 -96V0Z'
A.hard(dome, cel(dome, YEL, (rect(20, -180, 100, 200), YEL_D), (rect(-96, -130, 18, 120), YEL_L), ln('M-60 -110H50M-60 -80H50M-60 -50H50', 7, YEL_DD)))
edge = [(-150, 14), (-158, 60), (-128, 84), (-132, 128), (-102, 152), (-104, 196), (-76, 220), (-76, 262), (-50, 286), (-48, 324), (-24, 348), (0, 420), (26, 340), (50, 306), (54, 270), (80, 240), (80, 200), (106, 172), (108, 132), (134, 104), (138, 60), (158, 40), (150, 14)]
cone = poly(edge); th = lambda y, w: f'M{-w - 30} {y}Q0 {y + 74} {w + 40} {y - 40}V{y - 8}Q0 {y + 108} {-w - 30} {y + 32}Z'
A.hard(cone, cel(cone, ST, ('M30 0H170V440H0Q40 200 30 0Z', ST_D), ('M-130 20L-96 20L-30 330L-40 330Z', ST_L), *[(th(y, w), DK_L) for y, w in ((70, 140), (138, 115), (206, 88), (272, 62), (332, 36))], *[ln(th(y, w), 4) for y, w in ((70, 140), (138, 115), (206, 88), (272, 62), (332, 36))]))
col = rect(-170, -14, 340, 44, 18); A.hard(col, cel(col, DK, (rect(-170, -14, 340, 14), DK_L), ''.join(P(poly([(x, -20), (x + 26, -20), (x + 6, 40), (x - 20, 40)]), YEL, None) for x in range(-150, 170, 56))))
joint(660, 306, 44)
# rubble over the tip
rb = poly([(250, 780), (268, 716), (306, 700), (340, 716), (372, 706), (410, 738), (440, 790)]); m.add(rb, cel(rb, RK, (poly([(340, 716), (372, 706), (410, 738), (440, 790), (350, 790)]), RK_D), (poly([(268, 716), (306, 700), (340, 716), (330, 728), (276, 734)]), RK_L))); m.cover(1)

# ---- floating rock and lost pieces of track ----
rock([(884, 734), (930, 718), (1040, 714), (1100, 722), (1134, 738)], [(1112, 784), (1070, 812), (1046, 850), (1000, 838), (960, 846), (936, 800), (900, 782)], 2); chunk(1210, 540, 170, 110, 5); chunk(990, 980, 190, 120, 7); chunk(1270, 800, 160, 110, 12); chunk(190, 216, 230, 120, 4); chunk(884, 392, 150, 92, 9); chunk(2280, 200, 0.1, 0.1, 1) if 0 else None
# one of them is not happy about it
m.add(rect(1000, 760, 1, 1), eye(978, 768, 17, 20, (.1, -.35), lid=.12, lidc=RK_L) + eye(1022, 766, 19, 22, (.05, -.35), lid=.1, lidc=RK_L) + P(ell(1004, 804, 13, 9), '#241d30', INK[0], 4))
def track(pts):
    """A torn-off length of caterpillar track."""
    sp = spline([(x, y, 15) for x, y in pts], 4); o = []; n = len(sp)
    for i in range(4, n - 6, 9):
        x, y, _ = sp[i]; a = math.degrees(math.atan2(sp[i + 1][1] - sp[i - 1][1], sp[i + 1][0] - sp[i - 1][0])); g = f'<g transform="translate({x:.1f} {y:.1f}) rotate({a:.1f})">'; q = rect(-12, 4, 24, 26, 5)
        m.solid.append((g + P(q, '#fff', None) + '</g>', g + P(q, DK, INK[0], 4.5) + '</g>'))
    d, a = tube([(x, y, 15) for x, y in pts], DK_L, DK, '#a093b0', over=''.join(ln(poly([sp[i][:2], sp[i + 1][:2]], False), 34, INK[0]) for i in range(0)), side=-1, hl=(.62, .3)) ; m.hard(d, a)
track([(742, 994), (800, 1000), (850, 1010)]) if 0 else None
track([(1130, 1070), (1200, 1040), (1290, 1032), (1380, 1050), (1430, 1090)]); track([(1000, 420), (1060, 400), (1130, 404), (1180, 380)]); track([(566, 640), (640, 618), (730, 622), (810, 600)])
# a lost wheel
q = ell(1428, 874, 44); m.hard(q, cel(q, ST, (ell(1450, 896, 44), ST_D), (ell(1411, 851, 14, 9), ST_L), P(ell(1428, 874, 17), YEL, INK[0], 4.5)))

# ---- small things in front ----
cone_ = P('M-20 4H20L16 -4H-16Z', '#e98a3a', INK[0], 3.5) + clip('M-12 -4L-4 -42H4L12 -4Z', flat('M-12 -4L-4 -42H4L12 -4Z', '#f09a45') + flat(rect(-12, -28, 24, 10), '#fff3dc')) + ln('M-12 -4L-4 -42H4L12 -4Z', 3.5)
sign = ln('M0 4V-40', 8) + ln('M0 4V-40', 4, '#b98a5c') + P(poly([(0, -92), (34, -34), (-34, -34)]), '#f7cf4e', INK[0], 4.5) + P(ell(-2, -62, 6), INK[0], None) + ln('M-2 -58L4 -48M-4 -54l-8 -4M4 -48l10 2M4 -48l0 8', 4)
peb = lambda w: P(poly([(-w, 5), (-w * .7, -w * .6), (0, -w * .9), (w * .7, -w * .5), (w, 5)]), RK_L, INK[0], 3.5)
m.deco(110, 484, sign, (-40, -98, 40, 8)); m.deco(730, 784, cone_, (-24, -46, 24, 8)); m.deco(2330, 441, cone_, (-24, -46, 24, 8)); m.deco(470, 770, peb(13), (-18, -16, 18, 8)); m.deco(1560, 916, peb(12), (-18, -16, 18, 8)); m.deco(1310, 802, peb(10), (-18, -14, 18, 8))
gradsky(m, (0, '#5f5f9c'), (.3, '#8468a4'), (.6, '#7a5a86'), (1, '#4a3856'))
CL = ('#d3c6e2', '#b3a1cb', '#8f7db0')
m.sky += puff(480, 130, .95, *CL) + puff(1560, 150, 1.05, *CL, -1) + puff(2060, 150, .8, *CL, small=True) + puff(1330, 600, .7, *CL, small=True)
m.spawns = []
def pair(a, b): m.spawns += [dict(x=int(a[0]), y=int(a[1]), side='left'), dict(x=int(b[0]), y=int(b[1]), side='right')]
pair((180, 492), (2160, 446)); pair((950, 150), (1215, 166)); pair((400, 970), (1528, 914)); pair((884, 388), (1900, 344))
m.crates = [[40, 220], [620, 740], [940, 1090], [1200, 1330], [1760, 2060], [2130, 2380]]
m.barrels = [(620, 962), (2290, 441), (1270, 798), (1050, 398)]; m.mines = [(1010, 976)]
