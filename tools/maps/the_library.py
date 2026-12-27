"""The Library (medium): a desk at night. An open book is the hill in the middle, fallen books are the stairs on the left,
the edge of a bookshelf stands on the right behind a gap."""
from big import *
m = Big('the-library', 'The Library', 2, 'library', 'Shhh. Explosions only.', ink='#2a1a2e')
m.water, m.wind = None, (0, .2)
m.preview = True      # only on the map test page until it is approved
PAGE, PAGE_D, PAGE_L, PAGE_DD = '#f4e6c4', '#d9c09c', '#fff8e2', '#b79a80'
RED = ('#8a3b50', '#642b44', '#b2606a'); GREEN = ('#4a7358', '#335347', '#74a076'); PLUM = ('#6c5080', '#4d3a63', '#957aa6'); TAN = ('#b07a4c', '#825440', '#d6a870'); OLIVE = ('#8c8848', '#66623c', '#b9b56e')
GOLD, GOLD_D, GOLD_L = '#e0b04a', '#ab7a36', '#f8dc8c'
WOOD, WOOD_D, WOOD_L = '#a8683f', '#7b4638', '#d0925a'
DEEP = '#3a2536'
INKC, INKC_L = '#3d3158', '#7a6aa6'

# letters drawn with a pen: (0, 0) to (20, 30)
ABC = dict(A='M0 30L10 0L20 30M4 19H16', B='M2 0V30H10Q20 29 19 21Q18 14 9 14Q17 13 16 6Q15 0 8 0Z', O='M10 0Q0 1 0 15Q0 30 10 30Q20 30 20 15Q20 0 10 0Z', M='M0 30L3 0L10 18L17 0L20 30', Z='M1 0H19L1 30H19', Q='M10 0Q0 1 0 14Q0 28 10 28Q20 28 20 14Q20 0 10 0ZM12 20L21 31', S='M18 4Q12 -2 5 2Q-1 8 8 13Q21 18 17 25Q11 33 1 26', H='M2 0V30M18 0V30M2 15H18', R='M2 30V0H10Q19 1 18 8Q17 15 8 15H2M9 15L19 30')
def letter(c, x, y, s=1, col=GOLD, w=4, rot=0, edge=False):
    g = group(x, y, rot, s); return g((ln(ABC[c], w + 6) if edge else '') + ln(ABC[c], w, col))
def word(t, x, y, s, col, w=4, gap=27): return ''.join(letter(c, x + i * gap * s, y, s, col, w) for i, c in enumerate(t))

# ---- books ----
def lying(x0, x1, y0, y1, col, rot=0, spine=True, text='', add=None, bands=True):
    """A book lying down. spine: its back faces us (cloth, gold bands and letters), otherwise you see the paper between the covers."""
    w, h = x1 - x0, y1 - y0; b, dk, l = col; cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; g = group(cx, cy, rot); X, Y = -w / 2, -h / 2
    if spine:
        d = rect(X, Y, w, h, min(13, h * .28))
        a = cel(d, b, (rect(X - 5, Y + h * .62, w + 10, h), dk), (rect(X + 14, Y + 8, w - 44, max(4, h * .11), 3), l),
            *([P(rect(X + e, Y - 5, 13, h + 10), GOLD, INK[0], 3.5) + flat(rect(X + e + 2, Y + h * .62, 9, h), GOLD_D) for e in (26, w - 39)] if bands else []), word(text, -len(text) * 27 * h / 150, Y + h * .26, h / 75, GOLD_L, 5) if text else '')
    else:
        c = max(7, h * .15); d = f'M{X} {Y}H{X + w - 6}Q{X + w} {Y} {X + w} {Y + 5}V{Y + c}H{X + w - 9}V{Y + h - c}H{X + w}V{Y + h - 5}Q{X + w} {Y + h} {X + w - 6} {Y + h}H{X}Q{X - 14} {Y + h / 2} {X} {Y}Z'
        lines = ln(''.join(f'M{X + 34 + (i * 37) % 60} {Y + c + (h - 2 * c) * t:.0f}H{X + w - 30 - (i * 53) % 90}' for i, t in enumerate((.36, .66))), 3, PAGE_DD) if h > 40 else ''
        a = cel(d, PAGE, (rect(X, Y + h * .6, w, h), PAGE_D), P(rect(X - 20, Y - 6, w + 40, c + 6), b, INK[0], 3.5) + P(rect(X - 20, Y + h - c, w + 40, c + 8), dk, INK[0], 3.5) + P(f'M{X - 16} {Y - 6}H{X + 15}Q{X + 26} {Y + h / 2} {X + 15} {Y + h + 6}H{X - 16}Z', b, INK[0], 3.5) + flat(rect(X + 20, Y + 3, w - 40, 3.5, 1), l), lines)
    m.terrain.append((g(P(d, '#fff', None)), g(a)))
def upright(x, w, y0, y1, col, bands=2):
    """A book standing on a shelf, seen from its back (only a drawing)."""
    b, dk, l = col; d = rect(x, y0, w, y1 - y0, 6); h = y1 - y0
    return cel(d, b, (rect(x + w * .62, y0, w, h), dk), (rect(x + 6, y0 + 12, 5, h - 30, 2), l), *(P(rect(x - 5, y0 + h * t, w + 10, 9), GOLD, INK[0], 3) for t in (.16, .78)[:bands]), w=3.5)

# ---- the desk ----
desk = 'M52 1000H2004Q2020 1000 2020 1014V1034Q2020 1046 2004 1050L1990 1096H66L52 1050Q36 1046 36 1034V1014Q36 1000 52 1000Z'
ink_ = 'M1604 998H1806Q1828 1002 1818 1014Q1806 1022 1800 1016Q1792 1014 1790 1034Q1786 1062 1774 1062Q1762 1062 1762 1036Q1760 1018 1746 1020Q1732 1022 1730 1040Q1726 1050 1718 1042Q1714 1020 1696 1020Q1660 1024 1604 1016Z'
m.add(desk, cel(desk, WOOD, ('M30 1046H2030V1110H30Z', WOOD_D), ('M30 996H2030V1011H30Z', WOOD_L), ln('M36 1048H2020', 4), ln('M180 1030q120 -12 250 0M700 1032q90 10 210 -2M1180 1028q140 12 260 2M1880 1030q40 -8 90 0', 3.5, WOOD_D),
    P(ink_, INKC, INK[0], 4) + flat('M1690 1003H1784V1008H1690Z', INKC_L) + flat(ell(1775, 1046, 4, 8), INKC_L)))
# drawers under the desk top, in the dark
for x in (190, 850, 1510): m.back += cel(rect(x, 1080, 420, 190), '#5c3a3e', (rect(x, 1080, 420, 34), '#452b36'), P(rect(x + 34, 1126, 352, 110, 8), '#6d4644', INK[0], 4) + P(ell(x + 210, 1160, 17, 14), GOLD_D, INK[0], 4))

# ---- fallen books: stairs up to a high ledge, with a tunnel ----
for x, w, c, k in ((96, 52, PLUM, 0), (150, 66, OLIVE, 2), (218, 46, RED, 1), (266, 70, GREEN, 2), (338, 52, TAN, 1), (392, 60, PLUM, 2)):
    m.back += upright(x, w, 780, 868, tuple(mix(q, '#2a1a2e', .5) for q in c), 0)
lying(60, 640, 930, 1002, GREEN, 0, text='SHH')
lying(638, 704, 965, 1002, RED, 0, False)
lying(70, 584, 862, 932, RED, 0, False)
lying(566, 640, 896, 932, TAN, 0, bands=False)
lying(524, 586, 836, 864, PLUM, 0, bands=False); lying(530, 582, 812, 838, OLIVE, 0, False)
lying(82, 472, 758, 796, OLIVE, 0, bands=False)
lying(74, 424, 692, 760, PLUM, 0, text='MOO')
lying(422, 474, 726, 760, RED, 0, bands=False)
lying(84, 374, 626, 694, GREEN, 0, False)
lying(372, 426, 658, 694, TAN, 0, False)
lying(86, 320, 558, 628, TAN, 0, text='BOOM')
lying(318, 376, 592, 628, GREEN, 0, bands=False)
lying(58, 272, 488, 560, RED, -1.2, False)
lying(256, 322, 524, 560, PLUM, 0, bands=False)

# ---- the open book, with its ribbon ----
C, CD, CL = RED
cover = 'M786 704Q786 690 800 690H1462Q1476 690 1476 704V992Q1476 1002 1462 1002H1160Q1131 1010 1102 1002H800Q786 1002 786 992Z'
m.add(cover, cel(cover, C, (rect(1452, 680, 40, 330), CD), (rect(780, 978, 700, 40), CD), (rect(794, 706, 7, 262, 3), CL)))
LT = [(812, 680), (836, 622), (890, 574), (960, 556), (1036, 574), (1096, 624), (1131, 668)]; RT = [(1131, 668), (1160, 628), (1220, 574), (1296, 552), (1370, 570), (1424, 618), (1450, 680)]
LB = [(1131, 986), (1090, 966), (1020, 954), (930, 956), (812, 976)]; RB = [(1450, 976), (1330, 954), (1230, 954), (1170, 968), (1131, 986)]
left = smooth(LT) + smooth(LB).replace('M', 'L', 1) + 'Z'; right = smooth(RT) + smooth(RB).replace('M', 'L', 1) + 'Z'
def tline(x0, x1, y, bow=0): return f'M{x0} {y}Q{(x0 + x1) / 2:.0f} {y - bow} {x1} {y}'
sheets = lambda x, s: ''.join(ln(f'M{x + s * i * 9} {694 + i * 2 - 26 * i}V{968 - i * 3}', 3, PAGE_DD) for i in (1, 2))
drop = P(rect(862, 662, 66, 66, 6), RED[0], INK[0], 4) + flat(rect(868, 668, 54, 6, 2), RED[2]) + letter('B', 880, 676, 1.35, GOLD_L, 5)
text = ln(tline(944, 1060, 668, 3) + tline(944, 1086, 696, 3) + tline(944, 1030, 724, 3) + tline(864, 1020, 756, 4) + tline(864, 1010, 786, 4) + tline(864, 950, 816, 2) + tline(864, 942, 846, 2) + tline(864, 950, 876, 2) + tline(864, 1010, 912, 3) + tline(1040, 1086, 918, 1), 7, '#9c7f6c')
title = ln(tline(910, 1010, 612, 5), 11, '#8a5a50')
# the bookworm sleeps in a hole it has eaten
hole = smooth([(962, 846), (978, 806), (1022, 790), (1070, 806), (1092, 848), (1072, 890), (1020, 902), (976, 886)], True)
WORM, WORM_D, WORM_L = '#a9c46a', '#7b9a4e', '#d5e79a'
seg = lambda x, y, r: cel(ell(x, y, r, r * .95), WORM, (ell(x + r * .45, y + r * .5, r, r), WORM_D), (ell(x - r * .35, y - r * .45, r * .3, r * .2), WORM_L), w=4)
worm = P(hole, DEEP, INK[0], 5) + clip(hole, seg(1082, 838, 26) + seg(1056, 858, 29)) + seg(1008, 862, 36)
worm += ln('M982 866q8 9 17 2M1008 868q9 8 18 0', 4.5) + ln('M994 884q8 5 16 0', 4) + flat(ell(984, 880, 6, 4), '#d99a7a') + flat(ell(1027, 881, 6, 4), '#c98a6a')
worm += P('M974 846Q978 800 1022 804Q1060 800 1078 838Q1062 830 1046 836Q1046 844 1042 852Q1008 830 974 846Z', PLUM[0], INK[0], 4.5) + flat('M1030 808Q1060 806 1072 832Q1056 828 1044 834Z', PLUM[1]) + P('M968 856Q966 840 978 838Q1012 828 1044 844Q1052 850 1046 860Q1010 840 968 856Z', PAGE_L, INK[0], 4) + P(ell(1080, 844, 11), PAGE_L, INK[0], 4)
worm += letter('Z', 1040, 762, .55, '#8a5a50', 7, -8) + letter('Z', 1066, 734, .8, '#8a5a50', 6, 8)
m.add(left, cel(left, PAGE, (smooth([(1060, 560), (1050, 660), (1078, 800), (1070, 1000), (1150, 1000), (1150, 560)], True), PAGE_D), ('M1108 620Q1096 800 1112 1000H1150V620Z', PAGE_DD), (smooth([(850, 640), (890, 594), (950, 574), (980, 578), (910, 604), (868, 652)], True), PAGE_L), sheets(804, 1), title, drop, text, worm))
frame = rect(1196, 628, 208, 186, 6)
pic = clip(frame, flat(frame, '#cfe0c0') + flat('M1190 770Q1290 740 1410 776V830H1190Z', '#9bbb84') + P(ell(1296, 734, 52, 50), '#51465f', INK[0], 5) + flat(ell(1312, 748, 42, 38), '#3b3249') + flat(ell(1274, 712, 13, 9), '#9a8fae') + P(rect(1284, 670, 28, 20, 4), '#51465f', INK[0], 4.5) + ln('M1298 670Q1302 646 1326 650', 9) + ln('M1298 670Q1302 646 1326 650', 4, TAN[2])
    + P('M1336 632L1341 645L1356 643L1346 654L1354 667L1340 662L1330 674L1328 659L1314 654L1328 648Z', GOLD, INK[0], 3.5) + eye(1282, 736, 10, 11, (.2, .1), lid=.3, lidc='#3b3249') + eye(1306, 736, 10, 11, (.2, .1), lid=.3, lidc='#3b3249') + ln('M1284 760q12 -8 24 0', 4)) + ln(frame, 5)
rtext = ln(tline(1186, 1410, 848, 4) + tline(1186, 1398, 878, 4) + tline(1186, 1300, 908, 3) + tline(1190, 1240, 936, 1), 7, '#9c7f6c')
# reading glasses on the page: letters look bigger through them
def lens(x, y, c): d = ell(x, y, 44, 40); return clip(d, flat(d, '#dfeee2') + letter(c, x - 21, y - 30, 2, '#8a5a50', 6) + flat(poly([(x - 44, y - 10), (x - 8, y - 46), (x + 6, y - 46), (x - 44, y + 6)]), '#ffffff', .7)) + ln(d, 12) + ln(d, 5.5, GOLD)
glasses = ln('M1362 870Q1424 850 1444 890', 11) + ln('M1362 870Q1424 850 1444 890', 5, GOLD) + ln('M1290 892Q1302 878 1314 892', 11) + ln('M1290 892Q1302 878 1314 892', 5, GOLD) + lens(1246, 896, 'Q') + lens(1358, 896, 'R')
m.add(right, cel(right, PAGE, ('M1110 600H1154Q1142 800 1158 1000H1110Z', PAGE_DD), (smooth([(1400, 560), (1420, 700), (1410, 1000), (1480, 1000), (1480, 560)], True), PAGE_D), (smooth([(1196, 630), (1236, 588), (1296, 568), (1336, 574), (1260, 594), (1216, 634)], True), PAGE_L), sheets(1458, -1), rtext, pic, glasses))
rib = 'M1487 644Q1500 740 1492 800T1494 900L1493 930L1502 918L1512 929Q1520 860 1510 800T1502 644Z'   # hangs behind everything, nobody bumps into it
m.back += cel(rib, GREEN[0], ('M1502 640Q1516 740 1504 800T1506 940H1530V640Z', GREEN[1]), ('M1490 660Q1502 740 1495 800T1497 900H1500Q1504 850 1499 800T1494 660Z', GREEN[2]))
d, a = tube([(1420, 640, 9), (1450, 634, 10), (1482, 636, 10), (1500, 648, 9)], *GREEN, side=1, w=4); m.add(d, a)

# ---- inkwell and quill ----
q = [(1640, 890, 5), (1628, 830, 6), (1612, 770, 6), (1590, 700, 5), (1572, 640, 3)]
vane = smooth([(1626, 820), (1590, 792), (1560, 740), (1544, 670), (1552, 612), (1590, 640), (1624, 690), (1640, 750), (1640, 800)], True)
notch = 'M1540 742L1578 744L1556 758ZM1650 712L1612 716L1646 728Z'
m.add(vane, cel(vane, '#7ea088', (smooth([(1560, 610), (1586, 690), (1628, 822), (1670, 800), (1650, 640)], True), '#567a6c'), (smooth([(1560, 660), (1566, 730), (1590, 776), (1574, 720)], True), '#b2cbaa'), ln('M1572 690L1552 684M1586 736L1562 734M1598 700L1620 688M1612 746L1636 738', 3.5, '#476659')))
d, a = tube(q, PAGE, PAGE_D, PAGE_L, w=3.5); m.add(d, a)
well = 'M1602 894H1678V912Q1706 924 1708 956V990Q1708 1002 1694 1002H1586Q1572 1002 1572 990V956Q1574 924 1602 912Z'
m.add(well, cel(well, INKC, ('M1662 880Q1650 940 1664 1010H1720V880Z', '#2b2344'), (smooth([(1590, 950), (1604, 928), (1612, 930), (1600, 952), (1596, 984), (1588, 984)], True), INKC_L), P('M1604 944H1668V978H1604Z', PAGE, INK[0], 4) + ln('M1614 956H1658M1614 966H1644', 3.5, '#9c7f6c')))
lip = rect(1592, 880, 96, 22, 8); m.add(lip, cel(lip, '#5a4c80', (rect(1650, 876, 50, 30), '#40355f'), (rect(1600, 885, 40, 5, 2), INKC_L)))

# ---- the desk lamp ----
LAMP = dict(base=(1930, 962), elbow=(1968, 772), joint=(1832, 640))
def rod(a, b, r=9): d, art = tube([(*a, r), ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, r), (*b, r)], GOLD, GOLD_D, GOLD_L, side=1, lo=.1); return d, art
for a, b in ((LAMP['base'], LAMP['elbow']), (LAMP['elbow'], LAMP['joint'])): m.add(*rod(a, b))
for p in (LAMP['elbow'],): m.add(ell(*p, 17), cel(ell(*p, 17), GOLD, (ell(p[0] + 7, p[1] + 8, 15), GOLD_D), (ell(p[0] - 6, p[1] - 7, 5, 4), GOLD_L)))
# the shade, drawn around its joint with the opening down
shade = 'M-22 -26Q0 -40 22 -26L34 18Q80 46 92 104Q0 128 -92 104Q-80 46 -34 18Z'
shade_art = P(ell(0, 112, 36, 30), '#fff3b8', INK[0], 4.5) + cel(shade, GREEN[0], ('M14 -50Q30 40 40 130H110V-50Z', GREEN[1]), ('M-24 26Q-66 50 -78 96L-62 99Q-50 56 -14 28Z', GREEN[2]), P('M-100 92Q0 120 100 92V112Q0 138 -100 112Z', GOLD, INK[0], 4) + flat('M30 104Q70 100 100 92V112Q70 122 30 126Z', GOLD_D)) + P(ell(0, 0, 13), GOLD, INK[0], 4) + flat(ell(-4, -4, 4, 3), GOLD_L)
TILT = 16
m.put(*LAMP['joint'], shade, shade_art, rot=TILT)
m.lamp_light = dict(x=LAMP['joint'][0], y=LAMP['joint'][1], tilt=TILT, floor=1000)
foot = 'M1858 1002Q1858 978 1890 974L1912 970V950Q1930 938 1948 950V970L1972 974Q2002 978 2002 1002Z'
m.add(foot, cel(foot, GREEN[0], ('M1944 930H2010V1010H1956Z', GREEN[1]), ('M1870 990Q1876 982 1906 979V984Q1884 986 1880 992Z', GREEN[2]), P(rect(1850, 990, 160, 20), GOLD, INK[0], 4) + P(ell(1930, 960, 10), GOLD, INK[0], 4)))

# ---- the bookshelf on the right ----
S0 = 2190
body = rect(S0, 232, 260, 1010); m.add(body, cel(body, '#6b4142', (rect(2330, 200, 100, 1100), '#533240')))
# books standing in the open compartments
def row(y0, y1, xs): return ''.join(upright(x, w, y0 + top, y1 + 4, c, 2) for x, w, top, c in xs)
m.terrain.append(('<g/>', row(256, 440, [(2300, 44, 20, GREEN), (2346, 56, 44, TAN)]) + row(464, 690, [(2352, 50, 26, PLUM)]) + row(854, 1040, [(2310, 40, 24, OLIVE), (2352, 52, 6, RED)]) + row(1064, 1210, [(2218, 50, 14, GREEN), (2270, 40, 30, PLUM), (2312, 58, 8, TAN), (2372, 40, 26, RED)])))
lying(2222, 2296, 404, 442, OLIVE, bands=False); lying(2096, 2298, 330, 372, GREEN, text='AHA'); lying(2214, 2296, 370, 406, RED, 0, False)
lying(2214, 2350, 648, 692, TAN, 0, False); lying(2052, 2352, 606, 650, RED, text='ZOO'); lying(2212, 2344, 564, 608, GREEN, 0, False); lying(2212, 2350, 520, 566, PLUM, bands=False); lying(2062, 2346, 478, 522, OLIVE, 0, False)
lying(2214, 2306, 990, 1042, PLUM, 0, False); lying(2084, 2304, 944, 992, TAN, bands=False); lying(2074, 2306, 900, 946, GREEN, 0, False)
for y in (440, 690, 830, 1040): d = rect(S0 - 6, y, 270, 26); m.add(d, cel(d, WOOD, (rect(S0 - 10, y + 15, 280, 20), WOOD_D), (rect(S0, y + 5, 260, 5), WOOD_L)))
d = rect(S0 - 6, 700, 270, 32); m.add(d, cel(d, WOOD, (rect(S0 - 10, 718, 280, 30), WOOD_D)))
m.hole(rect(2150, 734, 260, 96)); m.back += clip(rect(S0, 726, 230, 112), flat(rect(S0, 700, 230, 150), DEEP) + flat(poly([(S0, 720), (2250, 720), (2290, 840), (S0, 840)]), '#573645')) + peek(2352, 806, .66, '#8a7a96', (-.35, .05))
corn = 'M2160 210H2420V248H2184Q2180 232 2164 230Q2154 222 2160 210Z'; m.add(corn, cel(corn, WOOD, (rect(2150, 234, 280, 30), WOOD_D), (rect(2166, 215, 260, 6), WOOD_L)))

# ---- in front: letters that fell out of the books, loose pages, dust in the lamp light ----
def lost(c, col, rot=0, s=1): return group(0, 0, rot)(letter(c, -10 * s, -31 * s, s, col, 6, edge=True))
for x, y, c, col, rot in ((670, 965, 'S', GOLD, -14), (1748, 1000, 'O', PAGE, 8), (2246, 830, 'M', GOLD, 6), (446, 930 - 68, 'H', PAGE, -8), (1062, 594, 'A', RED[2], 24)): m.deco(x, y, lost(c, col, rot, .8), (-26, -36, 26, 8))
sheet = lambda rot, flip=1: f'<g transform="rotate({rot}) scale({flip} 1)">' + cel('M-40 4L-22 -22Q-4 -32 12 -24Q28 -16 46 -26L32 0Q14 10 -2 2Q-20 -6 -40 4Z', PAGE, ('M10 -40L-6 14H60V-40Z', PAGE_D), w=3) + ln('M-20 -14q12 -7 24 0M-26 -5q12 -6 22 -1M16 -12q8 2 16 -3', 3, PAGE_DD) + '</g>'
m.deco(1546, 1000, at(0, -6, sheet(0)), (-48, -30, 54, 8)); m.deco(604, 896, at(0, -5, sheet(-4, -1)), (-54, -30, 48, 8)); m.deco(2330, 210, at(0, -6, sheet(3)), (-48, -30, 54, 8))
r = random.Random(11); motes = ''
for i in range(46): x, y = r.uniform(-900, 1150), r.uniform(-840, -60); motes += P(ell(x, y, r.choice((2.5, 3, 4))), '#ffe9ae', None, extra=f'fill-opacity="{r.choice((.35, .5, .7))}"')
for x, y, rot in ((-330, -700, -24), (560, -640, 18), (-560, -330, 30)): motes += at(x, y, sheet(rot), .8)
m.deco(1130 - 370, 1000, at(370, 0, motes), (-760, -900, 1640, 0))

# ---- the room at night ----
gradsky(m, (0, '#3b3050'), (.45, '#4b3a58'), (.8, '#5a4258'), (1, '#4a3346'))
for x in range(0, W, 240): m.sky += flat(rect(x, SKY_TOP, 110, SKY_H), '#ffffff', .025)
wx, wy, ww, wh = 560, -20, 500, 520
glass = f'M{wx} {wy + wh}V{wy + 190}Q{wx} {wy - 20} {wx + ww / 2} {wy - 20}Q{wx + ww} {wy - 20} {wx + ww} {wy + 190}V{wy + wh}Z'
stars = ''.join(flat(f'M{x} {y - s}L{x + s * .3:.1f} {y - s * .3:.1f}L{x + s} {y}L{x + s * .3:.1f} {y + s * .3:.1f}L{x} {y + s}L{x - s * .3:.1f} {y + s * .3:.1f}L{x - s} {y}L{x - s * .3:.1f} {y - s * .3:.1f}Z', '#dfe6ff') for x, y, s in ((626, 200, 11), (700, 90, 8), (1010, 262, 9), (760, 300, 8), (940, 400, 11), (620, 390, 8)))
moon = flat(ell(934, 160, 92), '#7f8cc4', .35) + P(ell(934, 160, 64), '#f7eec6', None) + clip(ell(934, 160, 64), flat(ell(964, 186, 62), '#dccf9f') + flat(ell(922, 146, 57), '#f7eec6') + flat(ell(908, 132, 12, 10), '#dccf9f') + flat(ell(942, 174, 16, 13), '#dccf9f') + flat(ell(900, 184, 8, 7), '#dccf9f'))
m.sky += P(glass, 'none', '#2f2440', 46) + clip(glass, P(rect(wx, wy - 40, ww, wh + 60), grad('#2a3568', '#4a5c98'), None) + stars + moon + at(680, 470, puff(0, 0, .8, '#6473ab', '#5563a0', '#7d8bc0', small=True))) + P(glass, 'none', '#7d5a5c', 26) + P(f'M{wx + ww / 2} {wy - 20}V{wy + wh}M{wx} {wy + 250}H{wx + ww}', 'none', '#7d5a5c', 18) + P(rect(wx - 44, wy + wh, ww + 88, 34, 6), '#8d6762', '#2f2440', 6)
for f in (-1, 1):   # curtains
    X = wx + ww / 2 + f * (ww / 2 + 46); c = lambda u, v: f'{X + f * u:.0f} {v}'
    cur = f'M{c(-90, -80)}Q{c(-40, 200)} {c(10, 330)}Q{c(-14, 440)} {c(-6, 590)}H{X + f * 96:.0f}V-80Z'; m.sky += clip(cur, flat(cur, '#6b3b54') + flat(f'M{c(20, -80)}Q{c(30, 300)} {c(40, 600)}H{X + f * 60:.0f}Q{c(62, 300)} {c(50, -80)}Z', '#57304a')) + P(cur, 'none', '#2f2440', 6)
m.sky += P(rect(wx - 170, -84, ww + 340, 24, 12), '#a9803f', '#2f2440', 6)

m.ink_floor = dict(x0=1700, x1=1826, y=1000)
m.spawns = []
def pair(a, b): m.spawns += [dict(x=int(a[0]), y=int(a[1]), side='left'), dict(x=int(b[0]), y=int(b[1]), side='right')]
pair((160, 490), (2136, 480)); pair((960, 556), (2112, 608)); pair((260, 862), (2300, 830)); pair((736, 1000), (1524, 1000))
m.crates = [[90, 250], [900, 1010], [1230, 1360], [720, 780], [1500, 1550], [2090, 2160], [2200, 2380]]
m.barrels = [(1131, 668), (2270, 210)]; m.mines = [(1310, 553)]
