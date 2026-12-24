"""13. Old Mine (hard): a headframe and sheds on top, two storeys of tunnels, a flooded pit in the middle. Steel girders never break."""
from kit import *
C = W / 2
m = Map('old-mine', 'Old Mine', 3, 'mine', 'Dark tunnels, old rails and far too much dynamite.')
m.water, m.wind = 1110, (0, .5)
PAL = ('#a87a58', '#d4a878', '#85583f', '#5f3f3e', '#b89a94')
soil(m, [(-10, 506), (150, 500), (340, 470), (520, 452), (760, 452), (920, 470), (1040, 500), (1110, 520), (1300, 520), (1400, 500), (1540, 486), (1760, 470), (1960, 440), (2160, 440), (2300, 462), (2410, 470)], [(2410, 1210), (-10, 1210)], PAL, 8, 38, (130, 400))
# pit in the middle, down to the water
m.cut((1090, 440), (1310, 440), (1300, 640), (1330, 840), (1500, 850), (1700, 862), (1760, 900), (1760, 976), (1600, 984), (1400, 984), (1356, 1040), (1350, 1200), (1040, 1200), (1036, 1010), (1000, 964), (860, 958), (690, 956), (672, 900), (720, 850), (900, 836), (1080, 830), (1110, 640))
m.hole(rect(150, 640, 990, 84, 16)); m.hole(rect(590, 400, 90, 560, 6)); m.hole(rect(330, 880, 380, 78, 16))          # left: long gallery, lift shaft, low tunnel
m.hole(rect(1290, 676, 960, 86, 16)); m.hole(rect(2150, 380, 92, 370, 6)); m.hole(rect(1650, 740, 88, 180, 6)); m.hole('M1740 984V892Q1900 880 2060 890Q2080 940 2060 976Z'); m.hole(rect(150, 640, 88, 190, 14)); m.hole(rect(150, 760, 250, 74, 14)); m.hole(rect(330, 780, 74, 170, 10))
inner = '#3a2836'
m.back = P(rect(140, 632, 1980, 570), inner, None) + P(rect(586, 470, 100, 400), inner, None) + P(rect(2090, 632, 164, 132), inner, None) + P(rect(2146, 462, 100, 300), inner, None) + P(rect(1086, 526, 224, 220), inner, None)
def frame(x, top, g): return P(rect(x - 6, top, 12, g - top), '#6a4438', None) + P(rect(x - 34, top, 68, 11), '#7a5040', None)
m.back += ''.join(frame(x, 642, 724) for x in (320, 470, 780, 930)) + ''.join(frame(x, 678, 762) for x in (1430, 1560, 1830, 1980, 2090)) + ''.join(frame(x, 882, 958) for x in (460, 560)) + ''.join(frame(x, 890, 980) for x in (1860, 1980)) + L('M616 470V950M656 470V950', 4, '#6a4438') + L(''.join(f'M616 {y}H656' for y in range(480, 950, 26)), 4, '#6a4438') + L('M2176 470V750M2216 470V750', 4, '#6a4438') + L(''.join(f'M2176 {y}H2216' for y in range(480, 750, 26)), 4, '#6a4438')
def gem(x, y, c): return P(ell(x, y, 30), rgrad(c, .5), None) + P(poly([(x - 9, y), (x - 3, y - 13), (x + 7, y - 8), (x + 10, y + 5), (x, y + 11)]), c, INK, 2.4)
m.back += gem(400, 690, '#f6c445') + gem(860, 690, '#7fe0f4') + gem(1760, 720, '#f6c445') + gem(1910, 724, '#e07ab8') + gem(820, 900, '#e07ab8') + gem(1560, 910, '#7fe0f4') + gem(1200, 720, '#f6c445') + gem(1230, 940, '#7fe0f4')

# ---- girders that stay: broken bridge over the pit, supports in the rock, a rusty island in the water ----
def girder(x, y, w, h=26):
    d = rect(x, y, w, h); b = P(rect(x, y, w, 6), '#d0daf2', INK, 2.4) + P(rect(x, y + h - 7, w, 7), '#555f92', INK, 2.4) + ''.join(P(ell(x + 18 + i * 40, y + h / 2, 3.4), '#d0daf2', INK, 1.8) for i in range(int((w - 20) / 40) + 1))
    m.hard(d, shape(d, '#8d9ac4', b))
girder(1020, 724, 150); girder(1276, 760, 130); girder(720, 958, 190); girder(1420, 984, 200); girder(390, 724, 170); girder(1800, 762, 210); girder(690, 560, 150); girder(1450, 590, 170); girder(1880, 560, 150); girder(380, 958, 160)
d = poly([(1150, 1220), (1150, 990), (1246, 990), (1246, 1220)]); m.hard(d, shape(d, '#8d9ac4', P(rect(1212, 980, 40, 240), '#555f92', None) + P(rect(1150, 990, 96, 9), '#d0daf2', None) + L('M1150 1030H1246M1150 1070H1246', 3) + ''.join(P(ell(x, y, 3.6), '#d0daf2', INK, 1.8) for x in (1162, 1234) for y in (1014, 1050))))

# ---- on top: headframe, shed, spoil heap; below: carts and crates ----
d = poly([(-74, -150), (74, -150), (74, -126), (-74, -126)]); m.put(634, 452, d, shape(d, WOOD, planks(-74, -150, 148, 24, 7, 4, vertical=True)))
m.back += ''.join(L(p, 12) + L(p, 6.4, '#8a5038') for p in ('M572 454L592 326', 'M696 454L676 326', 'M582 400L686 340', 'M686 400L582 340'))
def wheel(x, y, r): return P(ell(x, y, r), 'none', INK, 11) + P(ell(x, y, r), 'none', '#8d9ac4', 5.4) + L(''.join(f'M{x} {y}L{x + r * math.cos(a):.0f} {y + r * math.sin(a):.0f}' for a in [i * math.pi / 3 for i in range(6)]), 3.4) + P(ell(x, y, 6), '#555f92', INK, 2.6)
m.back += L(f'M600 304L634 262L668 304', 12) + L(f'M600 304L634 262L668 304', 6.4, '#8a5038') + wheel(634, 262, 32) + L('M634 294V460', 3)
shed = rect(-78, -74, 156, 82); m.put(1850, 462, shed, shape(shed, '#a05a3a', planks(-78, -74, 156, 82, 8, 6, '#a86848', vertical=True) + P(rect(30, -80, 60, 100), '#4a2440', None, extra='fill-opacity=".28"') + P(rect(-52, -50, 36, 30, 3), '#ffd98a', INK, IN) + L('M-34 -50v30M-52 -35h36', 2.4) + P(rect(6, -50, 38, 60), '#6a3a30', INK, IN)))
rf = poly([(-96, -66), (-70, -108), (70, -108), (96, -66)]); m.put(1850, 462, rf, shape(rf, '#7484b4', P(poly([(24, -114), (74, -114), (104, -60), (40, -60)]), '#4c5a94', None) + L('M-54 -108L-70 -66M-18 -108L-24 -66M18 -108L24 -66M54 -108L70 -66', 2.8)))
def cart(x, g, c='#7484b4', load='#f6c445'):
    d = poly([(-36, -8), (-44, -44), (-28, -44), (-14, -56), (12, -58), (30, -44), (44, -44), (36, -8), (24, 4), (-24, 4)])
    m.put(x, g, d, shape(d, load, P(poly([(-50, -42), (50, -42), (36, -6), (-36, -6)]), c, INK, IN) + P(poly([(16, -42), (50, -42), (36, -6), (12, -6)]), mix(c, '#241a48', .35), None) + P(rect(-50, -46, 100, 8), mix(c, '#ffffff', .4), INK, 2.4) + ''.join(P(ell(s * 20, -2, 9), '#4a4a72', INK, 3) for s in (-1, 1)))) 
rock(m, 300, 476, 84, 32, '#b89a94', 3); rock(m, 960, 478, 76, 30, '#b89a94', 6); rock(m, 1500, 488, 78, 32, '#b89a94', 2); rock(m, 2040, 440, 70, 30, '#b89a94', 9)
boxes(m, 800, 454, (38, 32), (32, 26))

# ---- decorations ----
def rails(w): return L(f'M{-w / 2} -4H{w / 2}', 6) + L(f'M{-w / 2} -5H{w / 2}', 2.4, '#d0daf2') + ''.join(P(rect(-w / 2 + 8 + i * 22, -2, 12, 6), '#8a5038', INK, 1.8) for i in range(int(w / 22)))
for x, g, w in ((330, 724, 150), (880, 724, 190), (1560, 762, 170), (1900, 762, 190)): m.deco(x, g, rails(w), (-w / 2 - 4, -10, w / 2 + 4, 7))
cartd = lambda c: at(0, -4, P(poly([(-34, -42), (34, -42), (26, -8), (-26, -8)]), c, INK, 3.4) + P(poly([(8, -42), (34, -42), (26, -8), (8, -8)]), mix(c, '#241a48', .35), None) + P(rect(-38, -48, 76, 8, 2), mix(c, '#ffffff', .4), INK, 2.6) + ''.join(P(ell(s * 15, -3, 8), '#4a4a72', INK, 2.8) for s in (-1, 1)))
m.deco(890, 724, cartd('#7484b4'), (-42, -56, 42, 6)); m.deco(1530, 762, cartd('#d8434c'), (-42, -56, 42, 6))
for x, g in ((430, 724), (760, 724), (1470, 762), (2060, 762), (500, 958), (1930, 980), (960, 962), (1690, 982)): m.deco(x, g, lamp(44), (-44, -90, 44, 3))
sign = P(rect(-4, -50, 8, 54), WOOD, INK, IN) + P(rect(-30, -58, 60, 30, 3), '#f6c445', INK, 3) + SKULL(0, -45, .95)
m.deco(1062, 510, sign, (-34, -62, 34, 5)); m.deco(1420, 498, flagpole(56), (-8, -74, 62, 5))
def dead(k): return ''.join(L(p, w * k + 6) for p, w in ((f'M0 4Q{-6 * k} {-50 * k} 0 {-104 * k}', 11), (f'M{-2 * k} {-54 * k}L{-30 * k} {-88 * k}', 6), (f'M0 {-70 * k}L{28 * k} {-104 * k}', 6))) + ''.join(L(p, w * k, '#8a5a50') for p, w in ((f'M0 4Q{-6 * k} {-50 * k} 0 {-104 * k}', 11), (f'M{-2 * k} {-54 * k}L{-30 * k} {-88 * k}', 6), (f'M0 {-70 * k}L{28 * k} {-104 * k}', 6)))
m.deco(80, 503, dead(1), (-40, -116, 38, 6)); m.deco(2340, 466, dead(1.1), (-42, -126, 40, 6)); m.deco(440, 460, bush(.7, '#b08a4c', '#8a6040', '#d8b46a'), (-28, -28, 28, 5)); m.deco(1660, 478, bush(.8, '#b08a4c', '#8a6040', '#d8b46a'), (-32, -32, 32, 5))

sky(m, '#e8884c', '#ffe0a0', (380, 210, 74, '#fff4d0', '#fff0b0'), ((760, 130, 1.7, .6), (1240, 250, 1.4, .5), (1700, 140, 1.9, .6), (2220, 230, 1.5, .5)), '#ffe8cc')
mesa = lambda x, w, h, a, b: P(poly([(x - w * .6, 700), (x - w * .5, 700 - h * .5), (x - w * .4, 700 - h), (x + w * .36, 700 - h), (x + w * .46, 700 - h * .55), (x + w * .6, 700)]), a, None) + P(poly([(x + w * .1, 700 - h), (x + w * .36, 700 - h), (x + w * .46, 700 - h * .55), (x + w * .6, 700), (x + w * .2, 700)]), b, None)
m.far = mesa(300, 420, 330, '#d88a5c', '#c0704c') + mesa(1180, 360, 400, '#d88a5c', '#c0704c') + mesa(1980, 520, 420, '#d88a5c', '#c0704c')
m.near = hills(540, 22, '#b86c4c', 6)
m.caps = [[0, 0, W, H, 'none']]
m.duel((980, 494), (1140, 468)); m.duel((480, 452), (512, 470)); m.duel((770, 724), (850, 762)); m.duel((430, 956), (330, 984))
m.crates = [[240, 540], [720, 1040], [1360, 1760], [1940, 2130]]
m.barrels = [[540, 452], [1600, 482], [1000, 724], [1930, 762], [420, 958], [2010, 974]]; m.mines = [[300, 832], [1340, 760]]
