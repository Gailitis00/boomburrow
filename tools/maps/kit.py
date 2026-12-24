"""Drawing kit for the hand-made battle maps. World units = pixels on the 2400x1200 map; light comes from the top left.

A map is a Map object: destructible shapes, holes cut out of them, indestructible shapes, a back wall, decorations that
vanish with the ground under them, and three parallax layers. build.py turns it into the files in src/maps/<id>/.
"""
import math, random, re

W, H = 2400, 1200
SKY_TOP, SKY_H = -300, 1600          # parallax layers are drawn taller than the map, so tall windows are covered too
INK = '#2a1a2e'
OUT, IN = 4.0, 2.6                   # outline of a shape, lines inside it

# ---- colours and gradients (kept per file, see svg()) ----
_defs = {}
def grad(a, b, x1=0, y1=0, x2=0, y2=1, oa=1, ob=1):
    k = (a, b, x1, y1, x2, y2, oa, ob)
    if k not in _defs:
        i = f'g{len(_defs)}'
        _defs[k] = (i, f'<linearGradient id="{i}" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}"><stop offset="0" stop-color="{a}" stop-opacity="{oa}"/><stop offset="1" stop-color="{b}" stop-opacity="{ob}"/></linearGradient>')
    return f'url(#{_defs[k][0]})'
def rgrad(a, oa=1, ob=0):
    k = ('r', a, oa, ob)
    if k not in _defs:
        i = f'g{len(_defs)}'
        _defs[k] = (i, f'<radialGradient id="{i}"><stop offset="0" stop-color="{a}" stop-opacity="{oa}"/><stop offset="1" stop-color="{a}" stop-opacity="{ob}"/></radialGradient>')
    return f'url(#{_defs[k][0]})'
def clip(d, body):
    k = ('c', d)
    if k not in _defs: _defs[k] = (f'c{len(_defs)}', ''); i = _defs[k][0]; _defs[k] = (i, f'<clipPath id="{i}"><path d="{d}"/></clipPath>')
    return f'<g clip-path="url(#{_defs[k][0]})">{body}</g>'
def svg(body, box=(0, 0, W, H)):
    """Only the gradients and clips this drawing uses go into its file."""
    used, todo = [], [body]
    while todo:
        t = todo.pop()
        for i in re.findall(r'url\(#(\w+)\)', t):
            for v in _defs.values():
                if v[0] == i and v[1] not in used: used.append(v[1]); todo.append(v[1])
    d = f'<defs>{"".join(used)}</defs>' if used else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{box[2]}" height="{box[3]}" viewBox="{box[0]} {box[1]} {box[2]} {box[3]}" stroke-linejoin="round" stroke-linecap="round">{d}{body}</svg>\n'
def mix(a, b, t):
    f = lambda c: [int(c[i:i + 2], 16) for i in (1, 3, 5)]
    return '#' + ''.join(f'{round(x + (y - x) * max(0, min(1, t))):02x}' for x, y in zip(f(a), f(b)))

# ---- paths ----
def P(d, fill='none', s=INK, w=IN, extra=''):
    st = f' stroke="{s}" stroke-width="{w}"' if s else ''
    return f'<path d="{d}" fill="{fill}"{st}{" " + extra if extra else ""}/>'
def L(d, w=IN, s=INK, o=1): return P(d, 'none', s, w, f'stroke-opacity="{o}"' if o < 1 else '')
def poly(pts, close=True): return 'M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in pts) + ('Z' if close else '')
def smooth(pts, close=False, k=.18):
    n = len(pts); g = (lambda i: pts[i % n]) if close else (lambda i: pts[max(0, min(n - 1, i))])
    d = f'M{pts[0][0]:.1f} {pts[0][1]:.1f}'
    for i in range(n if close else n - 1):
        a, b, c, e = g(i - 1), g(i), g(i + 1), g(i + 2)
        d += f'C{b[0] + (c[0] - a[0]) * k:.1f} {b[1] + (c[1] - a[1]) * k:.1f} {c[0] - (e[0] - b[0]) * k:.1f} {c[1] - (e[1] - b[1]) * k:.1f} {c[0]:.1f} {c[1]:.1f}'
    return d + ('Z' if close else '')
def join(top, rest):
    """A soft top line closed by straight edges."""
    return smooth(top) + ''.join(f'L{x:.1f} {y:.1f}' for x, y in rest) + 'Z'
def rect(x, y, w, h, r=0):
    if not r: return poly([(x, y), (x + w, y), (x + w, y + h), (x, y + h)])
    return f'M{x + r:.1f} {y:.1f}H{x + w - r:.1f}Q{x + w:.1f} {y:.1f} {x + w:.1f} {y + r:.1f}V{y + h - r:.1f}Q{x + w:.1f} {y + h:.1f} {x + w - r:.1f} {y + h:.1f}H{x + r:.1f}Q{x:.1f} {y + h:.1f} {x:.1f} {y + h - r:.1f}V{y + r:.1f}Q{x:.1f} {y:.1f} {x + r:.1f} {y:.1f}Z'
def ell(x, y, rx, ry=None):
    ry = rx if ry is None else ry
    return f'M{x - rx:.1f} {y:.1f}A{rx:.1f} {ry:.1f} 0 1 1 {x + rx:.1f} {y:.1f}A{rx:.1f} {ry:.1f} 0 1 1 {x - rx:.1f} {y:.1f}Z'
def arch(x, y, w, h):
    """Doorway standing on y, h tall, with a round top."""
    r = min(w / 2, h); return f'M{x:.1f} {y:.1f}V{y - h + r:.1f}A{w / 2:.1f} {r:.1f} 0 0 1 {x + w:.1f} {y - h + r:.1f}V{y:.1f}Z'
def shape(d, fill, body='', w=OUT):
    """Filled shape with its details kept inside and the outline drawn on the inner side."""
    return clip(d, P(d, fill, None) + body + P(d, 'none', INK, w * 2))
def flip(body, x): return f'<g transform="translate({2 * x} 0) scale(-1 1)">{body}</g>'
def at(x, y, body, s=1): return f'<g transform="translate({x:.1f} {y:.1f})' + (f' scale({s})' if s != 1 else '') + f'">{body}</g>'

class Map:
    def __init__(s, id, name, difficulty, theme, about):
        s.meta = dict(id=id, name=name, difficulty=difficulty, theme=theme, about=about)
        s.terrain, s.holes, s.solid, s.decor = [], [], [], []
        s.back = s.sky = s.far = s.near = ''
        s.spawns, s.crates, s.barrels, s.mines, s.caps = [], [], [], [], []
        s.water, s.wind = None, (0, .5)
    def add(s, d, art): s.terrain.append((d, art))
    def hole(s, d): s.holes.append(d)
    def hard(s, d, art): s.solid.append((d, art))
    def deco(s, x, y, art, box):
        """Decoration standing on (x, y); box = (left, top, right, bottom) around that point."""
        s.decor.append((x, y, at(x, y, art), box))
    def duel(s, left, right):
        """Two matching starts, (distance from the middle, y) each: about the same height and cover, not the same spot."""
        s.spawns += [dict(x=W // 2 - left[0], y=left[1], side='left'), dict(x=W // 2 + right[0], y=right[1], side='right')]
    def both(s, fn):
        """Draw something on the left and its mirror place on the right: fn(X, side), X(dx) = distance from the middle."""
        fn(lambda dx: W / 2 - dx, 'left'); fn(lambda dx: W / 2 + dx, 'right')

# ---- things several maps use ----
WOOD, WOOD_D, WOOD_L = '#b0703f', '#7a4236', '#dc9f63'
def planks(x, y, w, h, n, seed=1, c=WOOD, vertical=False):
    """Wooden boards: lit left edges, dark right edges, a few chunky grain marks."""
    r = random.Random(seed); o = ''; s = (w if vertical else h) / n
    for i in range(n):
        f = mix(c, WOOD_D, r.uniform(0, .35))
        if vertical: o += P(rect(x + i * s, y, s, h), f, None) + P(rect(x + i * s, y, s * .22, h), WOOD_L, None, extra='fill-opacity=".55"') + L(f'M{x + i * s:.1f} {y}V{y + h}')
        else: o += P(rect(x, y + i * s, w, s), f, None) + P(rect(x, y + i * s, w, s * .25), WOOD_L, None, extra='fill-opacity=".5"') + L(f'M{x} {y + i * s:.1f}H{x + w}')
    return o
def crate(w, h, c=WOOD):
    """Crate with its bottom middle on (0, 0)."""
    d = rect(-w / 2, -h, w, h, 3)
    return d, shape(d, c, planks(-w / 2, -h, w, h, 3, 3, c) + L(f'M{-w / 2 + 4} -5L{w / 2 - 4} {-h + 5}', 9) + L(f'M{-w / 2 + 4} -5L{w / 2 - 4} {-h + 5}', 4.5, WOOD_L) + P(rect(w * .3, -h, w * .3, h), WOOD_D, None, extra='fill-opacity=".35"'))
def stones(pts, c, seed, lo=16, hi=34):
    """Chunky rounded rocks buried in the ground."""
    r = random.Random(seed); o = ''
    for x, y in pts:
        a = r.uniform(lo, hi); b = a * r.uniform(.55, .78); n = 7
        q = [(x + a * math.cos(2 * math.pi * i / n + .3) * r.uniform(.85, 1.1), y + b * math.sin(2 * math.pi * i / n + .3) * r.uniform(.85, 1.1)) for i in range(n)]
        d = smooth(q, True, .13)
        o += clip(d, P(d, c, None) + P(ell(x + a * .35, y + b * .5, a, b * .8), mix(c, '#241a48', .32), None) + P(ell(x - a * .35, y - b * .5, a * .42, b * .25), mix(c, '#ffffff', .4), None)) + P(d, 'none', INK, IN)
    return o
def scatter(seed, x0, x1, y0, y1, n, gap=70, ok=lambda x, y: True):
    r = random.Random(seed); out = []
    for _ in range(n * 30):
        if len(out) >= n: break
        p = (r.uniform(x0, x1), r.uniform(y0, y1))
        if ok(*p) and all(math.hypot(p[0] - q[0], (p[1] - q[1]) * 1.5) > gap for q in out): out.append(p)
    return out
def cloud(x, y, s, c, o=1):
    return f'<path transform="translate({x} {y}) scale({s})" d="M-150 20C-150 -6 -112 -14 -92 -2C-84 -38 -28 -44 -10 -14C14 -34 62 -26 66 2C96 -10 140 0 144 20Z" fill="{c}" fill-opacity="{o}"/>'
def pine(x, y, s, a='#46a07e', b='#286558', snow=True, ink=INK, lit='#ffffff', w=OUT):
    """Three-tier pine like the ones on the main menu, about 200*s tall."""
    q = lambda u, v: (x + u * s, y + v * s); o = P(poly([q(-9, -30), q(9, -30), q(11, 2), q(-11, 2)]), '#7a4638' if ink == INK else ink, ink, w * .8)
    for b0, h, wd in ((-20, 84, 62), (-72, 84, 50), (-118, 88, 36)):
        t = b0 - h
        d = 'M%.1f %.1f' % q(0, t) + 'Q%.1f %.1f %.1f %.1f' % (*q(-wd * .38, b0 - h * .42), *q(-wd, b0)) + 'Q%.1f %.1f %.1f %.1f' % (*q(0, b0 + 15), *q(wd, b0)) + 'Q%.1f %.1f %.1f %.1fZ' % (*q(wd * .38, b0 - h * .42), *q(0, t))
        cap = 'M%.1f %.1f' % q(-wd, t) + ''.join('L%.1f %.1f' % q(*p) for p in ((-wd, t + h * .42), (-wd * .22, t + h * .5), (-wd * .06, t + h * .36), (wd * .12, t + h * .54), (wd * .3, t + h * .4), (wd, t + h * .46), (wd, t))) + 'Z'
        o += clip(d, P(d, a, None) + P(poly([q(wd * .1, t), q(wd * 1.1, t), q(wd * 1.1, b0 + 16), q(wd * .3, b0 + 16)]), b, None) + (P(cap, lit, ink if ink == INK else None, w * .6) if snow else '')) + P(d, 'none', ink, w)
    return o
def lamp(h=66, lit='#ffd86a'):
    """Street lamp standing on (0, 0)."""
    return (P(ell(0, -h, 42), rgrad(lit, .55), None) + P(rect(-4, -h + 12, 8, h - 12), '#4d4a78', INK, IN) + P(rect(-9, -8, 18, 8, 2), '#4d4a78', INK, IN)
            + P(poly([(-9, -h - 8), (9, -h - 8), (7, -h + 13), (-7, -h + 13)]), lit, INK, IN) + P(poly([(-1, -h - 8), (9, -h - 8), (7, -h + 13), (1, -h + 13)]), '#f59a3c', None, extra='fill-opacity=".6"')
            + P(poly([(-13, -h - 7), (0, -h - 19), (13, -h - 7)]), '#4d4a78', INK, IN))
