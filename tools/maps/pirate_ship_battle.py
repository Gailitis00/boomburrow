"""6. Pirate Ship Battle (medium): a big galleon and a quick brig, bow to bow at sunset, with boarding planks and a reef between them."""
from kit import *
C = W / 2
m = Map('pirate-ship-battle', 'Pirate Ship Battle', 2, 'sea', 'Two ships, one plank and a lot of gunpowder.')
m.water, m.wind = 1010, (.2, .7)
def hull(top, side, x0, x1, c, band, gold, seed):
    d = poly(top + side); b = planks(x0 - 20, 640, x1 - x0 + 40, 560, 17, seed, c) + P(rect(x0 - 20, 1060, x1 - x0 + 40, 160), '#2f2a4a', None, extra='fill-opacity=".45"')
    b += ''.join(P(rect(x0 - 20, y, x1 - x0 + 40, 13), f, INK, IN) for y, f in ((944, band), (962, gold)))
    m.add(d, shape(d, c, b))
def port(x, y): return P(rect(x - 17, y - 15, 34, 30, 3), '#2a2038', INK, 3) + P(rect(x - 20, y - 30, 40, 13, 3), '#d8434c', INK, IN)

# ---- left: the galleon, high stern on the outside ----
hull([(40, 700), (60, 676), (296, 676), (300, 800), (800, 800), (806, 744), (1040, 738), (1096, 716)], [(1084, 800), (1040, 940), (980, 1200), (120, 1200), (72, 960)], 40, 1100, '#a8623e', '#d8434c', '#f6c445', 4)
m.hole(f'M104 800V742Q104 724 122 724H304V800Z')                                          # captain's cabin, open to the deck
m.hole(rect(206, 868, 700, 58, 10)); m.hole(rect(560, 780, 58, 110)); m.hole(rect(130, 780, 54, 100)); m.hole(rect(130, 868, 100, 58, 8))   # gun deck and its two hatches
# ---- right: the brig, one long deck with a low house, stern on the outside ----
hull([(1306, 742), (1360, 776), (1640, 786), (1980, 786), (1984, 724), (2300, 716), (2350, 696)], [(2338, 940), (2270, 1200), (1450, 1200), (1360, 940), (1322, 830)], 1306, 2350, '#5a6a8e', '#f4e8e0', '#46a07e', 9)
d = rect(1690, 738, 168, 56); m.add(d, shape(d, '#c98a52', planks(1690, 738, 168, 56, 7, 5, '#c98a52', vertical=True) + P(rect(1686, 738, 176, 10), '#e8c07a', INK, IN) + ''.join(P(ell(x, 768, 9), '#ffd766', INK, 3) for x in (1724, 1774, 1824))))
m.hole(rect(1500, 854, 560, 58, 10)); m.hole(rect(1560, 770, 58, 100)); m.hole(rect(2010, 780, 260, 60, 10)); m.hole(rect(2010, 780, 50, 132)); m.hole(rect(1960, 726, 60, 60))

# ---- between them: planks, and a reef that stays ----
for d in (poly([(1010, 730), (1156, 738), (1156, 768), (1010, 760)]), poly([(1254, 744), (1396, 752), (1396, 780), (1254, 774)])): m.add(d, shape(d, WOOD, ''.join(P(poly([(1010 + i * 43, 700), (1010 + i * 43 + 41, 700), (1010 + i * 43 + 41, 800), (1010 + i * 43, 800)]), ('#b0703f', '#c98a52')[i % 2], INK, IN) for i in range(9))))
d = smooth([(1112, 1220), (1128, 940), (1156, 880), (1204, 866), (1252, 876), (1280, 934), (1296, 1220)]) + 'Z'
m.hard(d, shape(d, '#8d86b4', P(poly([(1220, 880), (1300, 900), (1310, 1220), (1236, 1220)]), '#5d5588', None) + L('M1160 940l30 24l-14 40M1236 940l-16 40', 3) + P(ell(1176, 896, 16, 7), '#c4bfe0', None)))

# ---- crow's nests: the best view on the map, with nowhere to hide ----
def nest(x, y, w, c):
    d = poly([(-w / 2, -26), (-w / 2 + 10, 14), (w / 2 - 10, 14), (w / 2, -26), (w / 2 - 12, -26), (w / 2 - 16, -8), (-w / 2 + 16, -8), (-w / 2 + 12, -26)]); m.put(x, y, d, shape(d, c, planks(-w / 2, -30, w, 50, 7, 3, c, vertical=True)))
nest(520, 478, 128, WOOD); nest(1770, 520, 120, '#c98a52')
def crow_yard(x, y, w): d = rect(-w / 2, -8, w, 18, 6); m.put(x, y, d, shape(d, WOOD, P(rect(-w / 2, -8, w, 6), WOOD_L, None) + ''.join(P(rect(u, -10, 10, 22), '#e8d8b8', INK, 2.2) for u in (-w / 2 + 20, -14, w / 2 - 30))))
crow_yard(520, 606, 330); crow_yard(1770, 632, 280)

# ---- cover on the decks ----
boxes(m, 380, 800, (38, 34), (34, 28)); boxes(m, 1452, 780, (36, 32)); boxes(m, 1908, 786, (34, 32))
def cannon(x, g, turn):
    d = 'M-34 6V-12L-22 -28L34 -34Q42 -30 42 -20Q42 -12 34 -10L18 -8V6Z'
    m.put(x, g, d, shape(d, '#4a4a72', P(poly([(-40, 10), (-34, -10), (18, -8), (18, 10)]), '#8a5038', INK, 3) + L('M-10 -22L36 -28', 5, '#8d91bd') + P(ell(-18, 2, 8), '#7a4236', INK, 2.6) + P(ell(8, 2, 8), '#7a4236', INK, 2.6)), turn=turn)
cannon(716, 800, False); cannon(2130, 722, True); cannon(894, 742, False)

# ---- masts, sails and rooms behind ----
def sail(x, y, w, h, a, b, sign=''):
    d = f'M{x - w / 2} {y}Q{x - w * .38} {y + h * .5} {x - w * .52} {y + h}Q{x} {y + h * .84} {x + w * .52} {y + h}Q{x + w * .38} {y + h * .5} {x + w / 2} {y}Z'
    return clip(d, P(d, a, None) + P(rect(x + w * .14, y, w * .5, h), b, None) + sign) + P(d, 'none', INK, OUT)
mast = lambda x, y, g, w=20: P(rect(x - w / 2, y, w, g - y), '#8a5038', INK, 3.4) + P(rect(x - w / 2 + 3, y, 5, g - y), WOOD_L, None)
m.back = mast(520, 330, 805) + sail(520, 340, 230, 118, '#c8424c', '#8e2444') + sail(520, 612, 300, 150, '#c8424c', '#8e2444', SKULL(520, 676, 3.4)) + mast(1770, 390, 745) + sail(1770, 398, 200, 100, '#f0e8dc', '#c4bcd4') + sail(1770, 640, 250, 92, '#f0e8dc', '#c4bcd4')
m.back += P(rect(98, 718, 202, 88), '#4a2f44', None) + P(rect(146, 742, 40, 34, 4), '#ffd98a', INK, 3) + L('M166 742v34M146 759h40', 2.4) + P(rect(98, 802, 826, 130), '#3a2840', None) + L(''.join(f'M{x} 868V926' for x in range(260, 900, 80)), 8, '#4e3650') + P(rect(1494, 788, 570, 130), '#2f3048', None) + P(rect(2004, 776, 272, 70), '#2f3048', None) + L(''.join(f'M{x} 854V912' for x in range(1540, 2040, 80)), 8, '#41456a')
for i, x in enumerate((300, 420, 700, 820)): m.back += P(ell(x, 896, 26), rgrad('#ffb04a', .4), None)

# ---- decorations ----
m.deco(230, 678, lamp(50, '#ffe07a'), (-44, -94, 44, 3)); m.deco(84, 678, flagpole(70, '#3b3454', '#241d36', SKULL(18, -56, .9)), (-8, -88, 62, 5))
m.deco(2326, 708, flagpole(70, '#46a07e', '#286558'), (-8, -88, 62, 5)); m.deco(2060, 724, lamp(50, '#ffe07a'), (-44, -94, 44, 3))
wheel = P(ell(0, -30, 20), 'none', INK, 9) + P(ell(0, -30, 20), 'none', '#c98a52', 4.5) + ''.join(L(f'M0 -30L{27 * math.cos(a):.0f} {-30 + 27 * math.sin(a):.0f}', 4) for a in [i * math.pi / 3 for i in range(6)]) + P(rect(-4, -28, 8, 30), '#8a5038', INK, 2.6)
m.deco(270, 678, wheel, (-30, -60, 30, 3)); m.deco(2220, 720, wheel, (-30, -60, 30, 3))

# ---- sunset sea ----
sky(m, '#3f5cb4', '#ffbe88', (1240, 600, 104, '#fff0b8', '#ffe0a0'), ((280, 210, 2, .75), (860, 110, 1.6, .6), (1480, 260, 1.9, .75), (2140, 140, 2.1, .7), (2020, 420, 1.3, .6), (420, 460, 1.3, .6)), '#ffc4a8')
m.far = P(rect(0, 690, W, 620), grad('#e8a07c', '#5a78b0'), None) + ''.join(L(f'M{x} {y}h{w}', 6, '#ffe8b8', .7) for x, y, w in ((1130, 710, 220), (1170, 734, 150), (1110, 760, 250), (1190, 790, 110), (300, 730, 120), (1800, 744, 140), (700, 770, 100), (2100, 790, 120))) + P(smooth([(1660, 696), (1780, 620), (1860, 640), (1960, 590), (2100, 696)]) + 'Z', '#a87a9c', None)
m.near = ''.join(P(smooth([(i * 120, y + 10 * math.sin(i * 1.9 + k)) for i in range(21)]) + f'L{W} 1300L0 1300Z', c, None) for y, k, c in ((850, 0, '#4f7ab4'), (930, 1, '#3f6aa6'), (1010, 2, '#32598f')))

m.duel((1010, 676), (985, 722)); m.duel((720, 800), (710, 780)); m.duel((570, 800), (440, 786)); m.duel((250, 742), (345, 784))
m.crates = [[330, 480], [640, 780], [1400, 1680], [2020, 2260]]
m.barrels = [[250, 800], [1060, 734], [2284, 718], [780, 924], [1880, 910]]
