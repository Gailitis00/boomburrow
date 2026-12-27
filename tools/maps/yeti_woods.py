"""Yeti Woods (hard): a grumpy giant yeti made of snow, waist-deep in the wood. Walk along his arms, climb his hat, hide in his mouth."""
from big import *
m = Big('yeti-woods', 'Yeti Woods', 3, 'yeti', 'He is not angry. He is just cold.', ink='#333d66')
m.water, m.wind = 1112, (.2, .9)
FUR, FUR_D, FUR_DD = '#eef2fc', '#c4cbea', '#a0a8d4'
SKIN, SKIN_D, SKIN_L = '#a79fcb', '#8780b2', '#c4bce0'
ICE, ICE_D, ICE_L, ICE_DD = '#74c3cb', '#4a9dab', '#b6ebe8', '#35808f'
CLAW = '#6b6078'
tick = lambda x, y, s=1, c=FUR_D: ln(f'M{x} {y}q{6 * s} {20 * s} {22 * s} {26 * s}M{x + 26 * s} {y - 6 * s}q{4 * s} {18 * s} {18 * s} {24 * s}', 5, c)

# ---- ground on the left, with a tunnel through the ice pillar ----
hill = [(-10, 962), (90, 950), (240, 958), (420, 992), (600, 1002), (740, 1030), (840, 1072), (896, 1140), (920, 1210)]
def pillar(x0, x1, top, foot, seed=0, fl=26):
    w = x1 - x0; c = [(x0 - fl, top), (x1 + fl, top), (x1 - 4, top + 90), (x1 + 6, (top + foot) / 2), (x1 - 8, foot), (x0 + 10, foot), (x0 + 2, (top + foot) / 2 + 60), (x0 + 12, top + 110)]
    X = lambda t: x0 + w * t; h = foot - top; Y = lambda t: top + h * t
    d, a = ice(c, [(poly([(X(-.2), Y(0)), (X(.2), Y(0)), (X(.26), Y(.34)), (X(.16), Y(.62)), (X(.24), Y(1)), (X(-.2), Y(1))]), ICE_L), (poly([(X(.62), Y(0)), (X(1.3), Y(0)), (X(1.3), Y(1)), (X(.56), Y(1)), (X(.7), Y(.55)), (X(.58), Y(.3))]), ICE_D),
        (poly([(X(.84), Y(0)), (X(1.3), Y(0)), (X(1.3), Y(1)), (X(.86), Y(1)), (X(.92), Y(.5))]), ICE_DD), (poly([(X(.34), Y(.2)), (X(.5), Y(.12)), (X(.54), Y(.36)), (X(.42), Y(.5))]), ICE_L), (poly([(X(.36), Y(.62)), (X(.52), Y(.56)), (X(.46), Y(.86))]), '#8fd6da')])
    m.add(d, a); return d
p1 = pillar(110, 320, 420, 1010)
m.hole('M60 949L84 900Q120 850 210 846Q310 850 340 900L356 973L240 958L150 953L60 949Z')
m.back += clip(p1, flat(p1, '#2b5a70') + flat('M80 1010L140 850L230 850L200 1010Z', '#3a7086'))
d = join(hill, [(920, 1212), (-10, 1212)])
m.add(d, cel(d, SNOW, (smooth([(-20, 1010), (160, 1030), (360, 1070), (560, 1050), (740, 1110), (880, 1180)]) + 'V1230H-20Z', SNOW_D), (smooth([(-20, 1110), (200, 1130), (420, 1160), (600, 1140), (800, 1190)]) + 'V1230H-20Z', SNOW_DD), (ell(330, 1010, 40, 9), '#fff'), (ell(640, 1016, 60, 10), '#fff')))
# the snow on the pillar, and who lives in it
d, a = snowcap([(40, 470), (48, 420), (96, 380), (170, 352), (260, 348), (340, 372), (392, 420), (398, 466)], 5, 58, 4); m.add(d, a)
m.add(rect(200, 430, 1, 1), flat(smooth([(118, 470), (128, 412), (190, 384), (262, 392), (300, 430), (296, 478)], True), '#2c2440') + peek(206, 440, 1.25, '#6d5a8e', (.4, .15)) + flat(smooth([(100, 500), (130, 474), (200, 484), (260, 472), (320, 500), (260, 512), (160, 514)], True), SNOW))

# ---- firs ----
fir(m, 566, 1008, 700, 400, 4, 3, -14)

# ---- the yeti, looking left ----
back = fur([(1520, 246), (1640, 316), (1720, 430), (1768, 560), (1856, 640), (1926, 770), (1960, 930), (1974, 1220)], 13, 60)
crown = [p[:2] for p in spline([(1062, 366, 0), (1120, 326, 0), (1190, 284, 0), (1290, 236, 0), (1400, 218, 0), (1520, 246, 0)], 8)]
front = [(1090, 1220), (1070, 1130), (1066, 1040), (1100, 950), (1136, 888), (1070, 890), (1006, 862), (970, 812), (976, 768), (1010, 748)]
chin = [p[:2] for p in fur([(1090, 1220), (1072, 1130), (1056, 1040), (1050, 950), (1048, 890)], 13, 52)] + [p[:2] for p in spline([(1048, 880, 0), (1000, 860, 0), (966, 812, 0), (972, 768, 0), (1010, 748, 0)], 8)]
mouth = [(1010, 748), (1120, 762), (1250, 752), (1370, 762), (1440, 742), (1462, 690), (1430, 640), (1350, 612), (1240, 606), (1150, 612), (1090, 622)]
face = [(1090, 622), (1044, 612), (1012, 578), (1016, 536), (1050, 508), (1088, 498), (1092, 450), (1078, 424), (1040, 414), (1036, 386), (1062, 366)]
D = poly(crown + back + chin) [:-1] + 'L' + smooth(mouth)[1:] + 'L' + smooth(face)[1:] + 'Z'
m.back += P(smooth([(1000, 780), (1040, 600), (1200, 560), (1480, 590), (1500, 780)], True), '#6e3d60', INK[0], 6) + P(smooth([(1130, 790), (1170, 742), (1270, 726), (1370, 742), (1430, 790)], True), '#b56a86', INK[0], 4) + ln('M1200 762Q1270 742 1340 762', 4, '#8f4c6d')
for x, y, w, h in ((1010, 762, 42, 74), (1096, 772, 34, 56)): m.back += cel(poly([(x - w / 2, y), (x - 2, y - h), (x + w / 2, y)]), '#fdf3dc', (poly([(x + 2, y - h), (x + w / 2, y), (x + 4, y)]), '#d9c7bd'))
m.add(D, cel(D, FUR,
    (smooth([(1500, 200), (1560, 400), (1600, 560), (1700, 700), (1760, 900), (1780, 1230), (2050, 1230), (2050, 200)], True, .14), FUR_D),
    (smooth([(1660, 240), (1700, 480), (1800, 640), (1880, 820), (1900, 1230), (2050, 1230), (2050, 200)], True, .14), FUR_DD),
    (smooth([(1090, 900), (1220, 950), (1400, 930), (1500, 1000), (1480, 1230), (1050, 1230)], True), FUR_D),
    # face: bare skin from brow to chin
    (smooth([(1000, 420), (1200, 400), (1370, 410), (1440, 500), (1476, 620), (1480, 740), (1400, 830), (1200, 850), (1060, 830), (940, 800), (940, 560)], True, .15), SKIN),
    (smooth([(1010, 800), (1150, 806), (1330, 790), (1470, 730), (1500, 800), (1300, 880), (1100, 880), (960, 850)], True), SKIN_D), (ell(1006, 790, 30, 9), SKIN_L),
    ln('M1470 700q26 8 34 -14', 6), ln('M1390 560q30 14 34 40', 5, SKIN_D),
    tick(1560, 330, 1, FUR_DD), tick(1420, 330), tick(1640, 620, 1, FUR_DD), tick(1290, 1010, 1, FUR_DD), tick(1200, 300), w=5))
# nose, eyes, brow
n = smooth([(1012, 556), (1022, 520), (1064, 502), (1108, 520), (1122, 562), (1098, 596), (1050, 602)], True); m.add(n, cel(n, '#7b6f9f', (ell(1090, 590, 50, 34), '#5f557f'), (ell(1050, 528, 16, 9), '#b0a6cf')))
m.add(rect(1200, 500, 1, 1), eye(1142, 478, 38, 52, (-.35, .15), iris='#e0a840', lid=.3, lidc=SKIN_D, tilt=.35) + eye(1262, 484, 62, 64, (-.4, .12), iris='#e0a840', lid=.32, lidc=SKIN_D, tilt=-.4) + ln('M1206 566q44 22 96 2', 5, SKIN_D))
br = 'M1036 392L1052 366Q1120 330 1210 318Q1310 306 1382 340L1420 372L1392 376L1410 404L1370 400L1366 430L1326 414L1312 444L1270 428L1236 446L1204 432L1176 450L1146 438L1112 448L1092 430L1056 424Z'
m.add(br, cel(br, '#fbfdff', ('M1020 410Q1120 420 1210 408Q1300 396 1420 420V470H1020Z', FUR_D)) )
# bobble hat, far too small
hat = 'M1290 246Q1300 130 1410 120Q1520 126 1540 256Q1420 214 1290 246Z'
m.add(hat, cel(hat, '#dfae4c', ('M1430 100Q1480 160 1476 260H1560V100Z', '#b9833f'), ('M1290 214Q1330 160 1350 150L1372 160Q1340 190 1330 226Z', '#f3d081'), 'x' and ln('M1306 196l22 14l22 -16l22 14l22 -16l22 14l22 -16l22 14l22 -14l22 12l20 -8', 7, '#7a5a86')))
d, a = tube([(1278, 252, 17), (1410, 220, 21), (1552, 262, 17)], '#f0d9a8', '#cda56b', '#fff0cc', over=''.join(ln(f'M{1300 + i * 30} 200v60', 4, '#cda56b') for i in range(9))); m.add(d, a)
q = smooth(fur([(1410 + 34 * math.cos(i * math.pi / 6), 106 + 32 * math.sin(i * math.pi / 6)) for i in range(13)], 7, 24, 1), True, .1); m.add(q, cel(q, '#f0d9a8', (ell(1430, 122, 34, 30), '#cda56b'), (ell(1398, 92, 10, 7), '#fff6dd')))

def arm(pts, over='', shade=1): m.add(*limb(pts, FUR, FUR_D, FUR_DD, over, shade))
def finger(pts, ca, s=1, c=(FUR, FUR_D)):
    """A stubby finger from the palm out, with a claw turned by ca at its tip."""
    x, y, q = pts[-1]; g = f'<g transform="translate({x} {y}) rotate({ca}) scale({s})">'; d = 'M-17 8Q-15 -30 5 -56Q23 -26 18 8Q0 18 -17 8Z'
    m.terrain.append((g + P(d, '#fff', None) + '</g>', g + cel(d, CLAW, ('M3 -70Q30 -20 22 20H5Z', '#4d4560'), w=4) + '</g>'))
    sp = spline(pts, 5); e = sp[-1]; a = math.atan2(e[1] - sp[-4][1], e[0] - sp[-4][0]); tip = [(e[0] + e[2] * math.cos(a + t), e[1] + e[2] * math.sin(a + t)) for t in (math.pi / 2 - i * math.pi / 10 for i in range(11))]
    L, R = [], []
    for k, (px, py, r) in enumerate(sp[:-1]): qx, qy, _ = sp[k + 1]; h = math.hypot(qx - px, qy - py); nx, ny = -(qy - py) / h, (qx - px) / h; L.append((px - nx * r, py - ny * r)); R.append((px + nx * r, py + ny * r))
    d = poly(R + tip + L[::-1]); m.add(d, cel(d, c[0], (poly(R + tip[:5] + [(px, py) for px, py, _ in sp[::-1]]), c[1]), w=5))
# his left arm, stretched out: a bridge over the water that ends in an open hand
n = len(m.terrain); finger([(760, 900, 34), (730, 850, 26), (738, 800, 20)], 14, .8, (FUR_D, FUR_DD)); m.back += ''.join(a for _, a in m.terrain[n:]); del m.terrain[n:]      # the thumb is behind
arm([(1520, 1000, 110), (1360, 1030, 98), (1200, 1008, 84), (1050, 966, 66), (900, 932, 56), (790, 914, 56), (720, 905, 60), (690, 902, 56)], tick(1240, 960) + tick(1020, 930, .8), -1)
for q, a, k in (([(720, 872, 30), (660, 846, 27), (622, 800, 21)], -14, 1), ([(714, 908, 30), (638, 896, 28), (584, 856, 21)], -34, 1), ([(720, 938, 28), (654, 936, 26), (606, 908, 20)], -56, .95)): finger(q, a, k)
pl = smooth([(690, 850), (740, 852), (800, 858), (810, 910), (790, 966), (730, 966), (692, 940), (680, 900)], True); m.terrain.append((P(pl, '#fff', None), clip(pl, flat(pl, FUR) + flat(ell(760, 965, 90, 34), FUR_D)) + ln('M690 851Q750 853 810 859M694 944Q728 968 792 970', 5) + ln('M716 886q14 10 34 8', 4, FUR_DD)))
# his right arm, leaning on the ice
arm([(1680, 850, 96), (1780, 780, 96), (1870, 704, 80), (1960, 646, 62), (2060, 604, 52), (2120, 604, 46)], tick(1930, 660, .8, FUR_DD), 1)

# ---- ice pillar and drift on the right ----
pillar(2130, 2420, 660, 1210, fl=20); m.solid.append(m.terrain.pop())      # old ice: never breaks
d, a = snowcap([(2086, 716), (2090, 676), (2130, 650), (2210, 640), (2290, 636), (2410, 628), (2440, 700)], 5, 52, 9); m.add(d, a)
for q, a, k in (([(2120, 612, 30), (2154, 632, 25), (2162, 664, 19)], 176, .85), ([(2100, 622, 30), (2116, 654, 25), (2110, 690, 19)], 186, .85), ([(2074, 624, 30), (2066, 660, 24), (2054, 692, 18)], 192, .85)): finger(q, a, k)
hb = smooth([(2040, 560), (2110, 556), (2156, 580), (2166, 626), (2130, 648), (2060, 654), (2030, 610)], True); m.terrain.append((P(hb, '#fff', None), clip(hb, flat(hb, FUR) + flat(ell(2100, 650, 90, 26), FUR_D)) + ln('M2098 558Q2160 552 2156 580Q2220 606 2164 628', 5))); m.cover(8)
fir(m, 2272, 616, 420, 160, 3, 8, 0)

# ---- floating ice ----
def floe(x, y, w, h, seed):
    d, a = ice([(x - w * .46, y), (x + w * .46, y), (x + w * .34, y + h * .5), (x + w * .1, y + h), (x - w * .12, y + h * .7), (x - w * .34, y + h * .55)], [(poly([(x - w, y), (x - w * .16, y), (x - w * .1, y + h), (x - w, y + h)]), ICE_L), (poly([(x + w * .16, y), (x + w, y), (x + w, y + h), (x + w * .08, y + h), (x + w * .22, y + h * .4)]), ICE_D)]); m.add(d, a)
    d, a = snowcap([(x - w * .54, y + 14), (x - w * .46, y - 16), (x - w * .2, y - 30), (x + w * .16, y - 28), (x + w * .46, y - 14), (x + w * .54, y + 14)], 4, 30, seed); m.add(d, a)
floe(826, 628, 210, 120, 2); floe(890, 330, 150, 96, 5); floe(1930, 400, 180, 110, 7)

# ---- small things in front ----
twig = ln('M0 4Q4 -20 -8 -40M0 -16Q12 -22 18 -34M-3 -26Q-14 -28 -20 -38', 7) + ln('M0 4Q4 -20 -8 -40M0 -16Q12 -22 18 -34M-3 -26Q-14 -28 -20 -38', 3, '#8a6a66')
mound = lambda w: cel(f'M{-w} 6Q{-w * .8:.0f} -14 {-w * .3:.0f} -16Q{w * .2:.0f} -28 {w * .6:.0f} -10Q{w} -6 {w} 6Z', SNOW, (f'M{w * .1:.0f} -30Q{w * .2:.0f} -8 {-w * .1:.0f} 8H{w}V-30Z', SNOW_D), w=3.5)
sman = P(ell(0, -10, 17, 15), SNOW, INK[0], 3.5) + P(ell(0, -32, 12, 11), SNOW, INK[0], 3.5) + flat(ell(-4, -34, 2.2), INK[0]) + flat(ell(4, -34, 2.2), INK[0]) + P('M0 -31L-15 -28L0 -26Z', '#e8925a', INK[0], 2.2) + ln('M14 -16l14 -10M-14 -16l-12 4', 3)
m.deco(60, 953, mound(34), (-38, -30, 38, 10)); m.deco(455, 988, twig, (-24, -44, 24, 6)); m.deco(700, 1020, mound(28), (-32, -30, 32, 10)); m.deco(790, 1052, twig, (-24, -44, 24, 6)); m.deco(2380, 630, sman, (-30, -46, 30, 8))
gradsky(m, (0, '#1d2347'), (.35, '#2a3462'), (.7, '#43548a'), (1, '#6f86b4'))
r = random.Random(5)
for i in range(70): x, y = r.uniform(0, W), r.uniform(-280, 1080); m.sky += flat(ell(x, y, r.choice((2.5, 3.5, 3.5, 5, 7))), '#dfe9ff', r.choice((.5, .7, .9)))
for i in range(12): x, y = r.uniform(0, W), r.uniform(-100, 900); m.sky += at(x, y, ''.join(f'<g transform="rotate({k * 60})">' + ln('M0 0V-13M0 -8L-4 -12M0 -8L4 -12', 2.6, '#dfe9ff', .8) + '</g>' for k in range(6)))
CL = ('#d9e0f5', '#b4bfe2', '#8d9bc9')
m.sky += puff(560, 150, 1.1, *CL) + puff(1090, 130, .75, *CL, small=True) + puff(2060, 170, 1.15, *CL, -1) + puff(1750, 90, .7, *CL, small=True)
m.spawns = []
def pair(a, b): m.spawns += [dict(x=int(a[0]), y=int(a[1]), side='left'), dict(x=int(b[0]), y=int(b[1]), side='right')]
pair((320, 365), (1930, 372)); pair((890, 302), (1614, 295)); pair((826, 600), (2225, 640)); pair((1075, 757), (1330, 757))
m.crates = [[380, 460], [690, 780], [900, 1040], [1600, 1720], [1980, 2080], [2100, 2220]]
m.barrels = [(130, 952), (1000, 895)]; m.mines = [(620, 1003)]
