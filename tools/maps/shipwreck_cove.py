"""Shipwreck Cove (medium): a tilted pirate ship on a dune, with a face: two portholes and a big hole full of plank teeth."""
from big import *
m = Big('shipwreck-cove', 'Shipwreck Cove', 2, 'cove', 'Fight on the decks, hide in its mouth.', ink='#553a3c')
m.water, m.wind = 1100, (.1, .7)
SAND, SAND_D, SAND_L = '#f2d680', '#dcb163', '#fbef9f'
WOOD, WOOD_D, WOOD_L, DEEP = '#b5653f', '#8a4a38', '#dc935a', '#3a2834'
SAIL, SAIL_D, SAIL_L = '#efe3c8', '#cdb79a', '#fbf5e4'
ROCK, ROCK_D, ROCK_L = '#dcae88', '#b98465', '#efcda9'
IRON, IRON_D, IRON_L = '#76808c', '#535a6b', '#a6b1b8'

def curve(sx, sy, r): return smooth([(sx - r, sy), (sx, sy), (sx + r, sy)])
def shine(x, y, rx, ry): return (ell(x, y, rx, ry), SAND_L)

# ---- the ship, drawn upright and then tilted: x -640 (stern) to 600 (bow), keel at y 0 ----
S = Part(m, 900, 1000, -9)
def mast(pts, over=''): S.back(tube(pts, '#c98a5c', '#a46a4c', '#dba574', over=over)[1])     # behind the decks: you walk past the masts
crack = ln('M-8 -640l10 30l-8 22', 3.5)
mast([(-70, -250, 25), (-66, -560, 21), (-58, -944, 14)], crack)
mast([(-500, -400, 19), (-494, -560, 17), (-486, -720, 13)])
mast([(330, -300, 20), (334, -430, 18), (340, -552, 16)])
# the snapped top of the fore mast: jagged
j = poly([(322, -548), (326, -600), (333, -574), (342, -622), (347, -580), (358, -600), (356, -548)]); S.back(cel(j, '#c98a5c', (poly([(344, -540), (344, -630), (370, -630), (370, -540)]), '#a46a4c')))
# bowsprit
pole(S, [(520, -372, 26), (720, -446, 20), (900, -520, 13)], (WOOD_L, '#b06d45', '#f0b87c'))
# rolled-up sails: chunky sausages tied to a yard
def rolled(x0, y0, x1, y1, r, ties, seed=1):
    rn = random.Random(seed); n = ties * 2; pts = []
    for i in range(n + 1): t = i / n; pts.append((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + r * .72, r * (.62 if i % 2 == 0 else 1 + rn.uniform(-.06, .1))))
    d, a = tube(pts, SAIL, SAIL_D, SAIL_L, side=1, lo=.2, hl=(-.6, -.25)); S.add(d, a)
    pole(S, [(x0 - 34, y0 - 4 - (y1 - y0) * .1, 11), ((x0 + x1) / 2, (y0 + y1) / 2 - 4, 13), (x1 + 34, y1 - 4 + (y1 - y0) * .1, 11)], (WOOD, WOOD_D, WOOD_L))
    for i in range(1, ties):
        x, y, q = pts[i * 2]; t = [(x - 2, y - q - 24, 7), (x + 4, y, 7), (x, y + q + 5, 7)]; d, a = tube(t, '#d9a25c', '#a8713f', '#f3cf8c', w=3.5); S.add(d, a)
# torn main sail under the left half of the yard
sail = 'M-332 -606L-96 -612C-84 -540 -92 -470 -120 -404L-150 -436L-170 -376L-206 -430L-232 -392L-262 -440L-300 -404C-280 -470 -292 -540 -332 -606Z'
S.add(sail, cel(sail, SAIL, ('M-160 -620C-130 -540 -150 -460 -190 -360L-60 -360L-60 -620Z', SAIL_D), ('M-306 -590C-280 -540 -274 -500 -282 -460C-262 -500 -262 -550 -276 -592Z', SAIL_L),
    ln('M-214 -600q12 60 0 120', 3.5, SAIL_D), P('M-252 -520l34 -6l8 34l-38 6Z', '#c9a06a', INK[0], 3.5) + ln('M-258 -508l14 -2M-214 -500l12 -2M-236 -530l2 12M-226 -480l3 -12', 3)))
rolled(-340, -622, 210, -600, 34, 5, 3)
rolled(-590, -640, -390, -634, 24, 3, 5)
# crow's nest: a tub to stand in
tub = 'M-142 -806L22 -806L2 -734Q-60 -716 -122 -734Z'
S.add(tub, cel(tub, WOOD, ('M-30 -820L40 -820L30 -700L-50 -700Z', WOOD_D), ('M-150 -812H40V-792H-150Z', WOOD_L), ln('M-100 -790L-92 -728M-58 -790V-722M-16 -790L-22 -728', 3.5, WOOD_D)))
# hull
hull = 'M-664 -478L-368 -452L-352 -318Q-60 -276 236 -304L258 -378L606 -424Q596 -300 506 -168Q430 -56 300 -14Q0 22 -380 6Q-560 -8 -606 -120Q-640 -260 -664 -478Z'
seams = ln('M-640 -300Q-520 -262 -352 -244', 4, WOOD_D) + ln('M250 -236Q400 -250 560 -296', 4, WOOD_D) + ln('M-600 -110Q-500 -60 -360 -52', 4, WOOD_D) + ln('M-618 -200Q-560 -176 -470 -164', 4, WOOD_D) + ln('M470 -210Q510 -222 536 -240', 4, WOOD_D) + ln('M300 -170Q360 -170 420 -186', 4, WOOD_D)
S.add(hull, cel(hull, WOOD, ('M-640 -170Q-300 -40 60 -60Q380 -80 560 -300L640 -200L400 60L-640 60Z', WOOD_D),
    ('M-654 -452L-360 -426L-344 -292Q-60 -250 244 -278L266 -352L604 -398V-440L230 -400L220 -330L-340 -350L-350 -480L-680 -500Z', WOOD_L), seams))
# trim along the edges of the decks
def rail(pts, r=11): d, a = tube([(x, y, r) for x, y in pts], '#e9b06c', '#b5713f', '#ffd694'); S.add(d, a)
rail([(-676, -482), (-520, -468), (-358, -454)]); rail([(-358, -322), (-210, -302), (-60, -294), (90, -297), (242, -308)]); rail([(246, -380), (420, -404), (618, -430)])
# cabin window in the stern castle: a lit window and a cat-flap of a balcony
S.add(rect(-570, -420, 1, 1), P(rect(-590, -408, 120, 74, 10), '#ffd98a', INK[0], 5) + flat(poly([(-566, -406), (-540, -406), (-572, -336), (-588, -336), (-588, -350)]), '#fff2c4') + ln('M-530 -408V-334M-590 -370H-470', 5) + P(rect(-604, -336, 148, 16, 5), '#e9b06c', INK[0], 4.5))
# face: portholes with worried eyes, plank eyebrows
def port(x, y, r, look, brow):
    S.add(rect(x, y, 1, 1), P(ell(x, y, r + 13), '#e0b053', INK[0], 5) + flat(ell(x + 5, y + 6, r + 7), '#b07a3c') + P(ell(x, y, r), DEEP, INK[0], 4.5) + clip(ell(x, y, r), eye(x + 2, y + 6, r * .84, r * .78, look, lid=.24, lidc='#7a6a9a', iris='#7fbf5a')))
    a, b = brow; d = poly([(x - r - 24, y - r - 8 + a), (x + r + 20, y - r - 8 + b), (x + r + 26, y - r + 14 + b), (x + r + 4, y - r + 12 + b), (x - r - 22, y - r + 16 + a)]); S.add(d, cel(d, WOOD_L, (poly([(x - r - 30, y - r + 8 + a), (x + r + 30, y - r + 6 + b), (x + r + 30, y), (x - r - 30, y)]), '#b06d45')))
port(-96, -198, 34, (.35, .2), (-20, 0)); port(118, -204, 38, (-.3, .25), (0, -22))
# the mouth: open under the bow, teeth hang from the top; a hatch in the deck leads in
S.hole('M-330 -84L-342 -150L-312 -178L-296 -142L-270 -178L-250 -178L-252 -340L-158 -330L-160 -156L-128 -112L-92 -146L-52 -146L-30 -96L4 -142L50 -142L78 -96L112 -140L160 -142L190 -92L220 -146L262 -152L292 -112L322 -160L380 -176L520 -192L505 -130L440 -40L400 -8L60 -40Z')
S.back(clip(hull, flat('M-344 -60V-190L-262 -190V-318L-150 -306V-170L330 -180L560 -210L500 60Z', '#624552') + flat('M-240 -310L-170 -300L-110 -40H-300Z', '#7a5860', .7) + ''.join(ln(f'M{x} -170V-24', 9, '#77545c') for x in (-60, 60, 180, 300)) + ln(hull, 9)))
# flag: a fishbone with a bow tie of a skull
flag = 'M-54 -926Q-10 -958 34 -930T128 -936L104 -904L126 -868Q80 -846 34 -866T-50 -858Z'
S.back(cel(flag, '#4d4660', ('M34 -950Q60 -900 34 -850H140V-960Z', '#38324a')) + P('M6 -896L-14 -910V-880ZM6 -896H62', '#f3ead6', '#f3ead6', 5) + ln('M22 -908V-884M38 -910V-882', 5, '#f3ead6') + flat(ell(76, -896, 16, 14), '#f3ead6') + flat(ell(80, -900, 4), '#38324a'))

# ---- dune ----
dune = [(-10, 948), (90, 938), (220, 962), (380, 974), (560, 968), (760, 966), (980, 962), (1180, 948), (1330, 934), (1480, 944), (1600, 962), (1680, 1000), (1730, 1060), (1770, 1140)]
d = join(dune, [(1780, 1210), (-10, 1210)])
m.add(d, cel(d, SAND, (smooth([(-20, 1150), (200, 1100), (500, 1130), (800, 1090), (1100, 1110), (1400, 1060), (1620, 1090), (1850, 1190)]) + 'V1220H-20Z', SAND_D),
    shine(560, 1020, 230, 24), shine(1330, 992, 170, 26), shine(120, 990, 90, 18), (ell(900, 1050, 26, 8), SAND_L), (ell(960, 1062, 12, 5), SAND_L), (ell(1560, 1040, 24, 8), SAND_L), (ell(300, 1056, 22, 7), SAND_L)))
# ---- giant iron anchor stuck in the sand (never breaks) ----
A = Part(m, 1575, 1003, -13, .95)
def iron(pts, w=OUT): d, a = tube(pts, IRON, IRON_D, IRON_L, w=w); A.hard(d, a)
iron([(-150, -120, 10), (-128, -40, 19), (-66, 16, 25), (0, 34, 28), (66, 16, 25), (128, -40, 19), (150, -120, 10)])
for s in (-1, 1): d = poly([(s * 152, -168), (s * 196, -84), (s * 150, -96), (s * 100, -72)]); A.hard(d, cel(d, IRON, (poly([(s * 150, -170), (s * 196, -84), (s * 150, -96)]), IRON_D if s > 0 else IRON_L)))
iron([(0, 30, 24), (0, -140, 20), (0, -330, 17)])
t = [(44 * math.sin(i * math.pi / 8), -374 - 44 * math.cos(i * math.pi / 8), 11) for i in range(17)]; d, a = tube(t, IRON, IRON_D, IRON_L, side=-1); A.back(a)
d, a = tube([(-138, -292, 13), (0, -292, 19), (138, -292, 13)], WOOD, WOOD_D, WOOD_L); A.hard(d, a)

# ---- rowboat hanging from the bowsprit ----
B = Part(m, 1840, 610, 5)
bt = S.at(880, -512)
m.back += ln(f'M{bt[0]:.0f} {bt[1]:.0f}L1736 560M{bt[0]:.0f} {bt[1]:.0f}L1948 578', 9) + ln(f'M{bt[0]:.0f} {bt[1]:.0f}L1736 560M{bt[0]:.0f} {bt[1]:.0f}L1948 578', 4, '#e2bd7c')
boat = 'M-136 -62Q-128 -30 -118 -26Q0 -10 104 -26Q122 -34 140 -72Q138 24 74 46Q0 58 -78 46Q-134 22 -136 -62Z'
B.add(boat, cel(boat, '#5f9a86', ('M-150 14Q0 50 150 4V70H-150Z', '#457a70'), ('M-150 -90L160 -90V-22Q0 10 -150 -12Z', '#e9b06c'), ln('M-126 2Q0 26 126 -6', 4, '#457a70')))

# ---- rock stack on the right, with a cave and someone living in it ----
isl = [(1960, 1210), (1976, 1090), (1990, 1000), (1974, 930), (1950, 890), (1956, 858), (2010, 846), (2110, 846), (2138, 830), (2130, 760), (2146, 700), (2180, 672), (2290, 660), (2410, 668)]
d = smooth(isl, False, .12) + 'V1210Z'
m.add(d, cel(d, ROCK, ('M2230 640Q2250 760 2220 850Q2260 960 2230 1210H2420V640Z', ROCK_D), ('M1940 880Q2020 876 2090 880Q2020 900 1940 902Z', ROCK_L), ('M2150 700Q2180 690 2222 690Q2196 712 2160 722Z', ROCK_L),
    ('M1960 1030Q2060 1010 2130 1040Q2200 1050 2240 1040V1064Q2160 1076 2080 1056Q2010 1040 1960 1056Z', '#c9946f'), ln('M2300 720q-12 40 8 70l-14 34', 4), ln('M2040 1070q10 26 -4 50', 4), (ell(2190, 780, 11, 18), ROCK_D), (ell(2200, 830, 7, 11), ROCK_D)))
m.hole('M1960 985L2000 918Q2080 886 2160 924Q2230 960 2410 930V1010Q2300 1030 2160 1016Q2060 1004 1960 1016Z')
m.back += clip(d, flat('M1900 1030V880H2160L2410 900V1040Z', '#5b4048') + ln(d, 9)) + peek(2262, 978, .8, '#6d5a86', (-.35, .05))
sk = join([(1890, 1180), (1950, 1090), (2030, 1060), (2160, 1066), (2300, 1076), (2410, 1060)], [(2410, 1210), (1880, 1210)])
m.add(sk, cel(sk, SAND, shine(2160, 1096, 130, 14)))
# palms
G = {'g': ('#8fae4a', '#64863c', '#bdd06a'), 'o': ('#a89a4a', '#7a7038', '#cbbf6c')}
palmtree(m, [(2340, 690, 30), (2346, 610, 19), (2300, 520, 16), (2286, 430, 14), (2230, 330, 13)], [
    ([(0, 0, 10), (-70, -66, 27), (-150, -72, 34), (-216, -10, 20), (-236, 60, 3)], 'o', -1), ([(0, 0, 10), (-70, 8, 25), (-128, 54, 29), (-158, 120, 20), (-162, 180, 3)], 'g', -1),
    ([(0, 0, 10), (10, -90, 22), (66, -158, 26), (130, -160, 3)], 'g', 1), ([(0, 0, 10), (60, -10, 26), (104, 40, 27), (124, 110, 16), (124, 160, 3)], 'o', 1)], G, ((-14, 22, 21), (22, 26, 18)))
x, y = 2216, 352; m.add(rect(x, y, 1, 1), eye(x - 9, y, 7, 8, (.3, .2)) + eye(x + 8, y, 7, 8, (.3, .2)))
palmtree(m, [(30, 960, 26), (20, 820, 18), (46, 680, 16), (30, 540, 14), (76, 400, 12)], [
    ([(0, 0, 9), (-40, -46, 22), (-90, -66, 24), (-140, -66, 16)], 'o', -1), ([(0, 0, 9), (-24, 24, 18), (-44, 80, 18), (-50, 150, 3)], 'g', -1),
    ([(0, 0, 9), (50, -60, 24), (116, -58, 29), (170, 0, 17), (186, 56, 3)], 'g', 1), ([(0, 0, 9), (40, 14, 20), (66, 70, 20), (62, 130, 3)], 'o', 1)], G, ((-10, 20, 17), (16, 22, 15)))
# giant barrel at the stern
bx, by = 78, 950
d = smooth([(bx - 70, by), (bx - 88, by - 76), (bx - 68, by - 152), (bx + 68, by - 152), (bx + 88, by - 76), (bx + 70, by)], False, .14) + 'Z'
hoop = lambda y: P(f'M{bx - 100} {y}Q{bx} {y + 22} {bx + 100} {y}V{y + 24}Q{bx} {y + 46} {bx - 100} {y + 24}Z', IRON, INK[0], 4.5) + flat(f'M{bx + 26} {y + 13}Q{bx + 70} {y + 10} {bx + 100} {y}V{y + 24}Q{bx + 70} {y + 34} {bx + 26} {y + 36}Z', IRON_D)
m.add(d, cel(d, WOOD, (rect(bx + 26, by - 210, 80, 220), WOOD_D), (rect(bx - 66, by - 210, 18, 220), WOOD_L), ln(f'M{bx - 26} {by - 200}Q{bx - 34} {by - 100} {bx - 26} {by}M{bx + 24} {by - 200}Q{bx + 32} {by - 100} {bx + 24} {by}', 4, WOOD_D), hoop(by - 132), hoop(by - 44), P(ell(bx - 4, by - 68, 16), DEEP, INK[0], 4.5) + flat(ell(bx - 9, by - 69, 4.5, 6), '#fff') + flat(ell(bx + 4, by - 69, 4.5, 6), '#fff')))

# treasure chest on the lower ledge of the dune, bow side
C = Part(m, 1862, 1130, 6, .8)
GOLD, GOLD_D, GOLD_L = '#f4c23f', '#c98a2c', '#ffe88a'
lid = 'M-106 -92L-126 -178Q-116 -206 -60 -212Q20 -224 86 -204Q112 -196 114 -164L102 -92Z'
sb = smooth([(1740, 1150), (1800, 1108), (1870, 1096), (1940, 1112), (1990, 1150)]) + 'V1210H1740Z'; m.add(sb, cel(sb, SAND))
C.add(lid, cel(lid, WOOD, ('M-108 -100L-118 -146Q-10 -182 96 -152L92 -90Z', DEEP)))
gold = smooth([(-96, -80), (-84, -112), (-50, -126), (-16, -146), (20, -138), (48, -124), (78, -112), (92, -80)], False, .16) + 'Z'
C.add(gold, cel(gold, GOLD, (smooth([(-20, -80), (10, -112), (50, -118), (110, -90), (110, -70)]) + 'Z', GOLD_D), (ell(-34, -116, 20, 7), GOLD_L), (ell(10, -132, 12, 5), GOLD_L)))
box = 'M-108 -88H100L92 10H-100Z'
C.add(box, cel(box, WOOD, (rect(30, -90, 80, 110), WOOD_D), (rect(-110, -90, 220, 14), WOOD_L), P(rect(-84, -90, 22, 110), GOLD, INK[0], 4) + P(rect(54, -90, 22, 110), GOLD_D, INK[0], 4) + P(rect(-26, -96, 44, 46, 8), GOLD, INK[0], 4.5) + P('M-4 -82a7 7 0 0 1 3 13l3 10h-12l3 -10a7 7 0 0 1 3 -13Z', INK[0], None)))

# ---- small things in front ----
starfish = lambda c, cd: P(smooth([(0, -24), (6, -8), (24, -6), (10, 5), (16, 22), (0, 12), (-16, 22), (-10, 5), (-24, -6), (-6, -8)], True, .1), c, INK[0], 3.5) + flat(ell(-5, -2, 3), INK[0]) + flat(ell(5, -2, 3), INK[0]) + ln('M-4 6q4 4 8 0', 2.6)
shell = P('M-16 4Q-20 -14 0 -20Q20 -14 16 4Z', '#fbe0cf', INK[0], 3.2) + ln('M-6 2L-8 -13M0 2V-17M6 2L8 -13', 2.4, '#c99a88')
crab = ln('M-20 -4l-12 6M-20 -10l-14 -2M20 -4l12 6M20 -10l14 -2', 4) + P(ell(0, -10, 22, 13), '#e8925a', INK[0], 3.5) + flat(ell(-8, -15, 6, 3), '#ffc58c') + P(ell(-28, -26, 9, 8), '#e8925a', INK[0], 3.2) + P(ell(28, -26, 9, 8), '#e8925a', INK[0], 3.2) + ln('M-7 -22V-30M7 -22V-30', 3) + P(rect(-15, -38, 13, 9, 3), '#2b2233', INK[0], 2) + P(rect(2, -38, 13, 9, 3), '#2b2233', INK[0], 2) + ln('M-2 -34h4', 3)
for x, y, s in ((1460, 942, .9), (2180, 672, .8), (1985, 850, .8), (150, 948, .7)): m.deco(x, y, tuft(s), (-40 * s, -40 * s, 40 * s, 8))
m.deco(205, 958, at(0, 2, starfish('#6fae8a', ''), .9), (-26, -26, 26, 26)); m.deco(1250, 944, shell, (-20, -24, 20, 8)); m.deco(1350, 935, crab, (-40, -42, 40, 8)); m.deco(2100, 847, shell, (-20, -24, 20, 8))
fx, fy = S.at(-57, -925)
gradsky(m, (0, '#46b3c4'), (.35, '#63bcc0'), (.75, '#9dbf9d'), (1, '#c3bf8c'))
m.sky += puff(330, 190, 1.25, '#f4fbff', '#d3e6f2', '#a9c4dc') + puff(1330, 90, .8, '#f4fbff', '#d3e6f2', '#a9c4dc', small=True) + puff(1800, 200, 1.05, '#f4fbff', '#d3e6f2', '#a9c4dc', -1) + puff(1010, 330, .8, '#eaf6f4', '#cbe2e2', '#a2c4c6', small=True)
m.spawns = []
def pair(a, b): m.spawns += [dict(x=int(a[0]), y=int(a[1]), side='left'), dict(x=int(b[0]), y=int(b[1]), side='right')]
pair(S.at(-590, -470), (1840, 595)); pair(S.at(20, -300), (2225, 666)); pair(S.at(-200, -72), (1290, 945)); pair((78, 798), (2055, 846))
m.crates = [[300, 420], [650, 1100], [1280, 1420], [1760, 1900], [1970, 2120], [2170, 2260]]
m.barrels = [S.at(140, -305), (2100, 1010), (1862, 965)]; m.mines = [(1130, 956)]
