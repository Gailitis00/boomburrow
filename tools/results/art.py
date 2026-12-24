"""Pictures of the victory and defeat screens -> src/assets/results/*.svg.

    python3 tools/results/art.py

Light from the top-left, flat cel shading, #2a1a2e outlines. The window is 640 x 430, the size of the old one."""
import math, os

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


def window():
    outer = 'M20 4L618 3Q636 3 636 20L635 206L637 236L636 408Q636 426 619 426L22 427Q4 427 4 410L5 250L3 214L4 22Q4 4 20 4Z'
    paper = 'M32 21L608 20Q619 20 619 31L618 398Q618 409 607 409L33 410Q22 410 22 399L21 32Q21 21 32 21Z'
    wood = [('M0 0H640V10H0Z', '#a8683f'), ('M0 0H11V430H0Z', '#9a5c3a'), ('M0 416H640V430H0Z', '#46232f'), ('M628 0H640V430H628Z', '#4e2833'),
            L('M60 14H190M430 15H560M12 120V214M631 150V250M150 420H300M400 421H470', '#552d33', 3)]
    marks = [('M0 398H640V430H0Z', '#dcc08c'), ('M607 0H640V430H607Z', '#e9d3a2'), L('M27 392V32Q27 26 34 26H590', '#fffaf0', 6),
             L('M36 372L52 380M590 60L602 54M40 60L46 48', '#e6cf9f', 4)]
    body = S('win', outer, '#7a4632', wood, 7) + S('win', paper, '#fbf0d6', marks, 5)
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


def stamps():
    def make(name, title, w, b, lo, hi, icon):
        r = w - 4
        ticket = f'M14 4H{r-10}Q{r} 4 {r} 13Q{r-8} 20 {r} 27Q{r} 38 {r-10} 38H14Q4 38 4 29Q12 20 4 13Q4 4 14 4Z'
        save(name, f'0 0 {w} 42', title, S(name, ticket, b, [(f'M0 31H{w}V42H0Z', lo), L(f'M16 9H{w-26}', hi, 3)], 5) + icon)
    flame = S('flame', 'M22 36Q8 34 9 22Q10 14 17 9Q17 15 20 16Q20 7 28 0Q28 9 33 14Q38 20 36 27Q33 36 22 36Z', '#ff9a3c', [('M30 -4H50V44H20Q34 34 30 18Z', '#e0503a'), ('M22 36Q14 34 16 26Q18 21 23 17Q24 23 28 26Q30 34 22 36Z', '#ffe066')], 4)
    sun = S('sun', star(23, 20, 20, 12.5, 8, soft=.15), '#ffd23f', [('M24 -4H50V46H6Q30 34 24 -4Z', '#f0962e')], 4) + P(ell(23, 20, 7), '#fff6cf', INK, 3)
    make('stamp-streak', 'Win streak', 174, '#e04a3c', '#a32440', '#ff9a86', flame)
    make('stamp-first', 'First win today', 190, '#3f8fd0', '#2f5a9a', '#9ad4f6', sun)


def cards():
    d = 'M12 4L62 3Q70 3 70 12L71 82Q71 91 62 91L11 92Q3 92 3 83L3 13Q3 4 12 4Z'
    back = [('M0 80H80V100H0Z', '#6b1c3c'), ('M61 0H80V100H61Z', '#9c2640'), L('M9 78V16Q9 10 16 10H52', '#ff8f7a', 4),
            P('M37 17L58 47L37 78L16 47Z', '#ffd052', INK, 4), P('M37 17L58 47L37 78L38 48Z', '#d98a2c', None), P('M37 17L58 47L37 78L16 47Z', 'none', INK, 4)]
    mark = lambda c, w: L('M31 41Q31 35 37 35Q44 35 44 41Q44 45 38 48V52M38 60V60.1', c, w)
    save('card-back', '0 0 74 95', 'Face-down card', S('back', d, '#d9383a', back, 6) + mark(INK, 10) + mark('#fff8e2', 5))
    front = [('M0 82H80V100H0Z', '#dcc08c'), ('M63 0H80V100H63Z', '#ecd8ae'), L('M9 78V16Q9 10 16 10H56', '#ffffff', 4)]
    save('card-front', '0 0 74 95', 'Open card', S('front', d, '#fbf0d6', front, 6))


def bursts():
    save('burst', '-160 -110 320 220', 'Burst', S('burst', star(0, 0, 100, 68, 14, soft=.08), '#ffd23f', [('M10 -110H160V110H-90Q60 60 10 -110Z', '#f6a52e'), (star(0, 0, 70, 50, 14, soft=.08), '#fff3a8')], 7).replace('<path', '<path transform="scale(1.45 1)" vector-effect="non-scaling-stroke"'))
    # rays: two tones of wedge around the middle, faded out by the page
    k = 14; wedge = lambda a, half, r: f'M0 0L{math.cos(a-half)*r:.0f} {math.sin(a-half)*r:.0f}L{math.cos(a+half)*r:.0f} {math.sin(a+half)*r:.0f}Z'
    save('rays', '-600 -600 1200 1200', 'Light rays', ''.join(P(wedge(i * math.tau / k, .115 if i % 2 else .15, 600), '#ffe48a' if i % 2 else '#ffc33d', None) for i in range(k)))


os.makedirs(OUT, exist_ok=True)
window()
banner('victory', 'VICTORY!', dict(b='#e23b3b', mid='#c42c3c', lo='#a32040', hi='#ff8f7a', tail='#b82a3e', fold='#6b1636', gold='#ffd052', goldlo='#d98a2c', text='#fff8e2', size=60, y=86))
banner('defeat', 'DEFEAT', dict(b='#7f93b2', mid='#6c7f9f', lo='#566488', hi='#c3d3e6', tail='#647696', fold='#3b4163', gold='#c9d2e2', goldlo='#8c97b4', text='#f3f6fb', size=60, y=86))
stars(); stamps(); cards(); bursts()
