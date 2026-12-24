"""Pictures of the victory and defeat screens -> src/assets/results/*.svg.

    python3 tools/results/art.py

Light from the top-left, flat cel shading, #2a1a2e outlines. The window is 640 x 430, the size of the old one."""
import math, os, random

OUT = os.path.join(os.path.dirname(__file__), '../../src/assets/results')
INK = '#2a1a2e'
n = [0]


def P(d, fill='none', stroke=INK, w=6, extra=''):
    s = f' stroke="{stroke}" stroke-width="{w}"' if stroke else ''
    return f'<path d="{d}" fill="{fill}"{s}{extra}/>'
def L(d, c, w): return P(d, 'none', c, w)
def S(name, d, base, parts=(), w=6):
    """cel-shaded shape: base colour, flat shade and highlight parts clipped inside, outline on top"""
    n[0] += 1; i = f'rs-{name}-{n[0]}'
    inner = ''.join(p if isinstance(p, str) else P(p[0], p[1], None) for p in parts)
    return P(d, base, None) + f'<clipPath id="{i}"><path d="{d}"/></clipPath><g clip-path="url(#{i})">{inner}</g>' + P(d, 'none', INK, w)
def ell(x, y, a, b=None):
    b = b or a; return f'M{x-a} {y}A{a} {b} 0 1 1 {x+a} {y}A{a} {b} 0 1 1 {x-a} {y}Z'
def G(inner, t): return f'<g transform="{t}">{inner}</g>'
def save(name, box, title, body):
    with open(f'{OUT}/{name}.svg', 'w') as f:
        f.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}" stroke-linejoin="round" stroke-linecap="round"><title>{title}</title>{body}</svg>\n')
def star(cx, cy, R, r, k=5, turn=-90, soft=0):
    pts = [(cx + math.cos(math.radians(turn + i * 180 / k)) * (r if i % 2 else R), cy + math.sin(math.radians(turn + i * 180 / k)) * (r if i % 2 else R)) for i in range(2 * k)]
    if not soft: return 'M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in pts) + 'Z'
    # round tips and dents
    d = ''
    for i, (x, y) in enumerate(pts):
        (ax, ay), (bx, by) = pts[i - 1], pts[(i + 1) % len(pts)]
        s = soft if i % 2 == 0 else soft * .5
        d += f'{"L" if d else "M"}{x+(ax-x)*s:.1f} {y+(ay-y)*s:.1f}Q{x:.1f} {y:.1f} {x+(bx-x)*s:.1f} {y+(by-y)*s:.1f}'
    return d + 'Z'


def nail(x, y): return G(S('nail', ell(0, 0, 6.5), '#ffd052', [('M1 -9H9V9H-7Q4 6 1 -9Z', '#c9782c')], 4) + P(ell(-2.2, -2.4, 1.7), '#fff', None), f'translate({x} {y})')


def parchment():
    """Old map paper, in flat shapes: a browned ragged edge, stains, folds, fibres and specks."""
    rnd = random.Random(12)
    r = lambda a, b: rnd.uniform(a, b)
    def blob(x, y, a, b, k=11, rough=.2):
        pts = [(x + math.cos(i * math.tau / k) * a * r(1 - rough, 1 + rough), y + math.sin(i * math.tau / k) * b * r(1 - rough, 1 + rough)) for i in range(k)]
        mid = [((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) for p, q in zip(pts, pts[1:] + pts[:1])]
        return f'M{mid[-1][0]:.0f} {mid[-1][1]:.0f}' + ''.join(f'Q{p[0]:.0f} {p[1]:.0f} {m[0]:.0f} {m[1]:.0f}' for p, m in zip(pts, mid)) + 'Z'
    def edge(depth, wild):
        # the paper's middle, with a wavy border `depth` from the frame
        box, pts = (21 + depth, 20 + depth, 619 - depth, 410 - depth), []
        for (x0, y0), (x1, y1) in (((0, 1), (2, 1)), ((2, 1), (2, 3)), ((2, 3), (0, 3)), ((0, 3), (0, 1))):
            ax, ay, bx, by = box[x0], box[y0], box[x1], box[y1]; k = round(math.hypot(bx - ax, by - ay) / 34)
            pts += [(ax + (bx - ax) * i / k + r(-wild, wild), ay + (by - ay) * i / k + r(-wild, wild)) for i in range(k)]
        mid = [((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) for p, q in zip(pts, pts[1:] + pts[:1])]
        return f'M{mid[-1][0]:.0f} {mid[-1][1]:.0f}' + ''.join(f'Q{p[0]:.0f} {p[1]:.0f} {m[0]:.0f} {m[1]:.0f}' for p, m in zip(pts, mid)) + 'Z'
    out = [('M0 0H640V430H0Z', '#c4935a'), (edge(7, 4), '#d9b074'), (edge(17, 6), '#edd29a')]
    # lighter worn middle and darker stains
    out += [(blob(300, 205, 235, 135, 17, .13), '#f3deae')]
    out += [(blob(*s), '#e2c085') for s in ((112, 118, 52, 34), (520, 300, 62, 40), (470, 96, 40, 22), (150, 330, 58, 26), (330, 268, 44, 20))]
    out += [(blob(*s), '#d6b074') for s in ((104, 112, 24, 14), (532, 308, 28, 17), (146, 334, 22, 10))]
    # folds: a dark line with a light one beside it
    for d, m in (('M214 14L210 120L216 230L211 420', 'translate(3 1)'), ('M428 14L432 140L426 260L430 420', 'translate(3 1)'), ('M14 214L160 210L320 216L480 211L626 215', 'translate(0 3)')):
        out += [G(L(d, '#fbedc6', 3), m), L(d, '#cfa669', 2.5)]
    # fibres and specks
    line = lambda x, y, w, b: f'M{x:.0f} {y:.0f}q{w/2:.0f} {b:.0f} {w:.0f} {b*.3:.0f}'
    out.append(L(''.join(line(r(30, 580), r(30, 395), r(14, 38), r(-5, 5)) for _ in range(46)), '#d8b578', 2.2))
    out.append(L(''.join(line(r(30, 580), r(30, 395), r(12, 30), r(-4, 4)) for _ in range(26)), '#fbedc6', 2.2))
    out.append(P(''.join(ell(round(r(32, 608)), round(r(32, 398)), round(r(1.4, 3.4), 1)) for _ in range(44)), '#c4935a', None))
    # light on the top and left edge
    return out + [L('M27 392V32Q27 26 34 26H590', '#f7e2b0', 4)]


def window():
    outer = 'M20 4L618 3Q636 3 636 20L635 206L637 236L636 408Q636 426 619 426L22 427Q4 427 4 410L5 250L3 214L4 22Q4 4 20 4Z'
    paper = 'M32 21L608 20Q619 20 619 31L618 398Q618 409 607 409L33 410Q22 410 22 399L21 32Q21 21 32 21Z'
    wood = [('M0 0H640V10H0Z', '#a8683f'), ('M0 0H11V430H0Z', '#9a5c3a'), ('M0 416H640V430H0Z', '#46232f'), ('M628 0H640V430H628Z', '#4e2833'),
            L('M60 14H190M430 15H560M12 120V214M631 150V250M150 420H300M400 421H470', '#552d33', 3)]
    marks = parchment()
    body = S('win', outer, '#7a4632', wood, 7) + S('win', paper, '#edd29a', marks, 5)
    # gold corners
    c = 'M4 40V22Q4 4 22 4H42Q48 4 47 11Q45 21 36 23Q24 25 23 37Q21 46 12 47Q4 47 4 40Z'
    corner = lambda t, lo: G(S('win', c, '#ffd052', [(lo, '#d98a2c'), L('M12 36V24Q12 12 24 12H36', '#fff3b0', 4) if t == '' else ''], 5), t)
    body += corner('', 'M0 60V44Q26 48 30 30Q50 30 60 14V60Z')
    body += corner('translate(640 0) scale(-1 1)', 'M0 0H15V60H0Z')
    body += corner('translate(0 430) scale(1 -1)', 'M0 0H60V13H0Z')
    body += corner('translate(640 430) scale(-1 -1)', 'M0 0H60V14H14V60H0Z')
    save('window', '0 0 640 430', 'Window', body)


def banner(name, title, c):
    """An arched ribbon, 460 x 128, with its text on the arch (inlined in the page, so the page's font is used)."""
    band = 'M52 38Q230 -8 408 38L414 100Q230 56 46 100Z'
    def tail(flip):
        d = 'M74 58L6 70Q18 86 28 95Q17 106 10 122L98 112Z'
        fold = 'M46 100L98 112L96 86Z'
        g = S(name, d, c['tail'], [('M0 104L100 94V130H0Z', c['lo'])] + ([L('M20 75L72 66', c['hi'], 4)] if not flip else []), 6) + P(fold, c['fold'], INK, 6)
        return G(g, 'translate(460 0) scale(-1 1)') if flip else g
    shade = [('M40 84Q230 40 420 84V130H40Z', c['lo']), ('M372 0H430V130H380Z', c['mid']), L('M64 45Q225 4 330 24', c['hi'], 5)]
    trim = L('M50 88Q230 45 410 88', c['gold'], 4) + L('M56 49Q230 4 404 49', c['gold'], 4)
    body = tail(False) + tail(True) + S(name, band, c['b'], shade + [trim], 7)
    font = f'font-family="Lilita One, sans-serif" font-size="{c["size"]}" text-anchor="middle" letter-spacing="2"'
    path = f'<path id="rs-{name}-arch" d="M44 {c["y"]}Q230 {c["y"]-43} 416 {c["y"]}" fill="none"/>'
    word = lambda fill, extra: f'<text {font} fill="{fill}" {extra}><textPath href="#rs-{name}-arch" startOffset="50%">{title}</textPath></text>'
    body += path + G(word(INK, f'stroke="{INK}" stroke-width="13"'), 'translate(0 3)') + word(c['text'], '')
    for x, y, r in ((74, 66, 11), (386, 66, 11)):
        body += G(S(name, star(0, 0, r, r * .5, soft=.2), c['gold'], [('M2 -20H20V20H-9Q4 8 2 -20Z', c['goldlo'])], 4), f'translate({x} {y}) rotate({-10 if x < 200 else 10})')
    save(f'banner-{name}', '0 0 460 128', title, body)


def stars():
    d = star(50, 53, 46, 23, soft=.22)
    lit = [('M60 -5L74 40L62 60L80 100H10Q50 88 50 60Z', '#f0a02e'), ('M44 100Q88 84 84 34L110 30V110H44Z', '#d9782c'), L('M24 40L38 38L46 22', '#fffbe0', 6)]
    save('star', '0 0 100 100', 'Star', S('star', d, '#ffd23f', lit, 7))
    save('star-empty', '0 0 100 100', 'Star not earned', S('empty', d, '#cdb58a', [('M0 0H100V30L60 34L48 14L36 36L0 44Z', '#a98f6c')], 6))


def currencies():
    """Piles for the big plaques, 128 x 128. The coin and the gem match the ones in the shop (ui-coin, ui-gem)."""
    def coin(x, y, s, turn=0):
        c = S('coin', ell(0, 0, 54), '#f7b93c', [('M40 -54C48 6 16 44 -50 40V70H70V-54Z', '#d07a2c')], 9)
        c += P(ell(0, 0, 36), '#ffd766', '#b0623f', 6) + P('M0 -24C13 -9 17 -1 17 6A17 17 0 0 1 -17 6C-17 -1 -13 -9 0 -24Z', '#b0623f', None) + L('M-37 -10Q-32 -30 -14 -37', '#fffbe0', 8)
        return G(c, f'translate({x} {y}) rotate({turn}) scale({s})')
    def edge_on(x, y, w=27):
        """a coin lying flat in a stack"""
        d = f'M{x-w} {y}Q{x} {y-13} {x+w} {y}V{y+9}Q{x} {y+22} {x-w} {y+9}Z'
        return S('flat', d, '#e2962f', [(f'M{x+w*.3} {y-20}H{x+w+9}V{y+30}H{x+w*.3}Z', '#b9652b')], 5) + P(ell(x, y, w, 7), '#ffd766', INK, 4.5) + L(f'M{x-w*.6} {y-.5}Q{x-w*.2} {y-4} {x+w*.1} {y-3.5}', '#fffbe0', 3.5)
    twinkle = lambda x, y, s: P(f'M{x} {y-s}Q{x} {y} {x+s} {y}Q{x} {y} {x} {y+s}Q{x} {y} {x-s} {y}Q{x} {y} {x} {y-s}Z', '#fffbe0', INK, 3, ' paint-order="stroke"')
    save('coins', '0 0 128 128', 'Coins', ''.join(edge_on(97 + (i % 2) * 3, 104 - i * 15) for i in range(4)) + ''.join(edge_on(32 - (i % 2) * 2, 106 - i * 15) for i in range(2)) + coin(60, 62, .8, -8) + twinkle(106, 30, 13) + twinkle(22, 28, 8))
    orb = star(64, 66, 58, 45, k=8, turn=-90, soft=.3)
    body = S('xp', orb, '#3f8fe0', [('M96 0C104 60 74 100 10 104V130H130V0Z', '#2b5fb8')], 7)
    body += S('xp', ell(64, 66, 36), '#5cc0f7', [('M90 20C98 68 72 92 28 92V110H110V20Z', '#3a93dd'), L('M36 60Q39 43 54 37', '#e9faff', 6)], 5)
    word = 'M43 52L62 82M62 52L43 82M73 82V52H79Q90 53 90 62Q90 71 79 71H73'
    save('xp', '0 0 128 128', 'XP', body + L(word, INK, 17) + L(word, '#fff8e2', 8.5) + twinkle(108, 24, 13) + twinkle(20, 30, 8))
    def gem(x, y, s, turn, c):
        d = 'M-28 -48H28L56 -10L0 54L-56 -10Z'
        g = S('gem', d, c[0], [('M-56 -10L-28 -48L-12 -10L0 54Z', c[1]), ('M-28 -48H28L12 -10H-12Z', c[2]), ('M28 -48L56 -10H12Z', c[3]), ('M12 -10H56L0 54Z', c[4])], 8 if s > .6 else 11)
        return G(g + L('M-52 -10H52', INK, 5) + L('M-34 -20L-24 -36', '#fff', 7), f'translate({x} {y}) rotate({turn}) scale({s})')
    red = ('#e8354a', '#ff8a94', '#ffc2c6', '#c22348', '#8c1d43')
    save('gems', '0 0 128 128', 'Gems', gem(96, 82, .5, 24, red) + gem(31, 84, .52, -24, red) + gem(64, 62, .84, 0, red) + twinkle(104, 26, 13) + twinkle(20, 40, 8))


def rays():
    # rays: two tones of wedge around the middle, faded out by the page
    k = 14; wedge = lambda a, half, r: f'M0 0L{math.cos(a-half)*r:.0f} {math.sin(a-half)*r:.0f}L{math.cos(a+half)*r:.0f} {math.sin(a+half)*r:.0f}Z'
    save('rays', '-600 -600 1200 1200', 'Light rays', ''.join(P(wedge(i * math.tau / k, .115 if i % 2 else .15, 600), '#ffe48a' if i % 2 else '#ffc33d', None) for i in range(k)))


os.makedirs(OUT, exist_ok=True)
window()
banner('victory', 'VICTORY!', dict(b='#e23b3b', mid='#c42c3c', lo='#a32040', hi='#ff8f7a', tail='#b82a3e', fold='#6b1636', gold='#ffd052', goldlo='#d98a2c', text='#fff8e2', size=60, y=86))
banner('defeat', 'DEFEAT', dict(b='#7f93b2', mid='#6c7f9f', lo='#566488', hi='#c3d3e6', tail='#647696', fold='#3b4163', gold='#c9d2e2', goldlo='#8c97b4', text='#f3f6fb', size=60, y=86))
stars(); rays(); currencies()
