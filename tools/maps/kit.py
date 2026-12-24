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
        s.bare = []  # tops without grass or snow: crates
        s.water, s.wind = None, (0, .5)
    def add(s, d, art): s.terrain.append((d, art))
    def hole(s, d): s.holes.append(d)
    def hard(s, d, art): s.solid.append((d, art))
    def deco(s, x, y, art, box):
        """Decoration standing on (x, y); box = (left, top, right, bottom) around that point."""
        s.decor.append((x, y, at(x, y, art), box))
    def put(s, x, y, d, art, k=1, turn=False, hard=False, rot=0):
        """A solid thing drawn around (0, 0) = its foot, placed at (x, y); k scales it, turn mirrors it, rot tilts it."""
        g = f'<g transform="translate({x:.1f} {y:.1f}) rotate({rot}) scale({-k if turn else k} {k})">'
        (s.solid if hard else s.terrain).append((g + P(d, '#fff', None) + '</g>', g + art + '</g>'))
    def cut(s, *pts): s.hole(smooth(pts, True))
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

# ---- ground, and things that stand on it (all drawn around their foot at (0, 0)) ----
def soil(m, top, rest, pal, seed, n=20, layers=(46, 140), lit=True):
    """A piece of land: a soft top line closed by `rest`, with two darker layers and buried stones. pal = base, light, dark, deep, stone."""
    d = join(top, rest); xs = [p[0] for p in top + rest]; ys = [p[1] for p in top + rest]; x0, x1, y1 = min(xs), max(xs), max(ys); r = random.Random(seed)
    def level(x):
        q = sorted(top)
        for (a, b), (c, e) in zip(q, q[1:]):
            if a <= x <= c: return b + (e - b) * (x - a) / max(1, c - a)
        return q[0][1] if x < q[0][0] else q[-1][1]
    b = ''
    for i, off in enumerate(layers):
        k = max(3, int((x1 - x0) / 66)); pts = [(x0 - 30 + j * (x1 - x0 + 60) / k, level(x0 - 30 + j * (x1 - x0 + 60) / k) + off + r.uniform(-9, 9)) for j in range(k + 1)]
        b += P(smooth(pts) + f'L{x1 + 40} {y1 + 20}L{x0 - 40} {y1 + 20}Z', pal[2 + i], None) + (L(smooth(pts), 3, INK, .3) if i == 0 else '')
    pts = scatter(seed + 1, x0 + 24, x1 - 24, min(ys) + 60, min(y1, 1180), n, 92, lambda x, y: y > level(x) + 62)
    m.add(d, shape(d, pal[0], (P(smooth([(x, y + 24) for x, y in top]), 'none', pal[1], 14) if lit else '') + b + stones(pts, pal[4], seed, 15, 32)))
def lit(d, base, light, dark, x0, x1, y0, y1, body=''):
    """Cel shading for a blocky thing: a light left edge and a dark right third."""
    w = x1 - x0; return shape(d, base, P(rect(x0, y0, w * .16, y1 - y0), light, None) + P(rect(x1 - w * .32, y0, w * .32, y1 - y0), dark, None, extra='fill-opacity=".7"') + body)
def boxes(m, x, g, *sizes, c=WOOD):
    """Crates side by side, standing on g."""
    for i, (w, h) in enumerate(sizes): d, art = crate(w, h, c if i % 2 == 0 else '#a05a3a'); m.put(x + w / 2, g + 4, d, art); m.bare.append([x - 3, g - h - 6, w + 6, h + 4, 'none']); x += w - 2
def bush(s=1, a='#5fa84f', b='#3d7a4c', c='#a8d86a'):
    d = smooth([(-34 * s, 4), (-38 * s, -14 * s), (-22 * s, -30 * s), (2 * s, -36 * s), (24 * s, -28 * s), (38 * s, -12 * s), (34 * s, 4)], True)
    return clip(d, P(d, a, None) + P(ell(18 * s, 2, 32 * s, 24 * s), b, None) + P(ell(-12 * s, -24 * s, 12 * s, 6 * s), c, None)) + P(d, 'none', INK, 3.4)
def tree(s=1, a='#5fa84f', b='#3d7a4c', c='#a8d86a', trunk='#7a4638'):
    d = smooth([(-40 * s, -58 * s), (-38 * s, -88 * s), (-14 * s, -112 * s), (18 * s, -112 * s), (42 * s, -86 * s), (44 * s, -58 * s), (20 * s, -42 * s), (-20 * s, -42 * s)], True)
    return P(f'M{-7 * s} 4Q{-3 * s} {-24 * s} {-6 * s} {-50 * s}H{7 * s}Q{3 * s} {-24 * s} {10 * s} 4Z', trunk, INK, 3) + clip(d, P(d, a, None) + P(ell(24 * s, -52 * s, 40 * s, 42 * s), b, None) + P(ell(-16 * s, -92 * s, 14 * s, 9 * s), c, None)) + P(d, 'none', INK, OUT)
def palm(s=1, lean=1, leaf=('#4faa5a', '#2f7a58', '#9ad86a')):
    q = lambda u, v: (lean * u * s, v * s); o = P(poly([]) if 0 else 'M%.0f %.0fQ%.0f %.0f %.0f %.0fL%.0f %.0fQ%.0f %.0f %.0f %.0fZ' % (*q(-10, 4), *q(-4, -60), *q(14, -126), *q(25, -122), *q(10, -58), *q(9, 4)), '#b0703f', INK, 3.4)
    o += ''.join(L('M%.0f %.0fL%.0f %.0f' % (*q(-7 + i * 3.4 + i * i * .3, -14 - i * 21), *q(9 + i * 2.6, -10 - i * 21)), 2.6) for i in range(5)); cx, cy = 20, -126
    for ex, ey, up in ((-68, 26, -40), (-46, 62, -22), (76, 20, -44), (60, 60, -20), (-10, 74, 0), (12, -46, -30)):
        a, b = q(cx, cy); c, d = q(cx + ex, cy + ey); mx, my = q(cx + ex * .55, cy + up); nx, ny = q(cx + ex * .42, cy + up + 26)
        o += P(f'M{a:.0f} {b:.0f}Q{mx:.0f} {my:.0f} {c:.0f} {d:.0f}Q{nx:.0f} {ny:.0f} {a:.0f} {b:.0f}Z', leaf[0] if ex * lean < 0 else leaf[1], INK, 3)
    return o + ''.join(P(ell(*q(cx + a, cy + b), 7 * s), '#8a5038', INK, 2.4) for a, b in ((-6, 9), (9, 10)))
def hills(y, amp, c, seed, n=12, base=1300):
    r = random.Random(seed); return P(smooth([(i * W / n, y + r.uniform(-amp, amp)) for i in range(n + 1)]) + f'L{W} {base}L0 {base}Z', c, None)
def peaks(spec, base, a, b, cap):
    """Distant mountains: (x, width, height) each."""
    o = ''
    for x, w, h in spec:
        q = lambda u, v: (x + w * u * v, base - h + h * v)
        o += P(poly([q(-.5, 1), q(0, 0), q(.5, 1)]), a, None) + P(poly([q(0, 0), q(.5, 1), q(.06, 1), q(.05, .5)]), b, None) + (P(poly([q(-.5, .3), q(0, 0), q(.5, .3), q(.2, .22), q(.02, .4), q(-.22, .22)]), cap, None) if cap else '')
    return o
def sky(m, a, b, sun=None, clouds=(), c='#ffffff'):
    """sun = x, y, r, colour, glow; clouds = x, y, scale, opacity."""
    s = P(rect(0, SKY_TOP, W, SKY_H), grad(a, b), None)
    if sun: x, y, r, col, glow = sun; s += P(ell(x, y, r * 4.2), rgrad(glow, .75), None) + P(ell(x, y, r), col, None)
    m.sky = s + ''.join(cloud(x, y + 10, k, mix(c, b, .5), o) + cloud(x, y, k, c, o) for x, y, k, o in clouds)
def flagpole(h=58, c='#d8434c', dark='#8e2444', sign=''):
    d = f'M2 {-h}Q16 {-h - 8} 30 {-h + 1}T56 {-h - 1}L46 {-h + 13}L56 {-h + 27}Q42 {-h + 34} 30 {-h + 28}T2 {-h + 28}Z'
    return L(f'M0 3V{-h - 4}', 7) + L(f'M0 3V{-h - 4}', 3.4, '#e2b274') + clip(d, P(d, c, None) + P(rect(28, -h - 10, 12, 60), dark, None, extra='fill-opacity=".7"') + sign) + P(d, 'none', INK, 3) + P(ell(0, -h - 5, 4.5), '#f6c445', INK, 2)
SKULL = lambda x, y, k=1, c='#ffffff': at(x, y, P(ell(0, 0, 9, 8), c, INK, 1.8) + P(rect(-5, 5, 10, 6), c, INK, 1.8) + P(ell(-3.4, 0, 2.3), INK, None) + P(ell(3.4, 0, 2.3), INK, None), k)
def rockd(w, h, seed=1):
    """A chunky boulder outline standing on 0."""
    r = random.Random(seed); return smooth([(-w / 2, 10), (-w * .47, -h * r.uniform(.45, .6)), (-w * .2, -h), (w * .2, -h * r.uniform(.88, .97)), (w * .46, -h * r.uniform(.4, .6)), (w / 2, 10)], False, .13) + 'Z'
def rock(m, x, g, w, h, c='#a99bb0', seed=1, hard=False):
    d = rockd(w, h, seed); m.put(x, g, d, shape(d, c, P(ell(w * .36, 0, w * .4, h * .95), mix(c, '#241a48', .32), None) + P(ell(-w * .16, -h * .76, w * .15, h * .1), mix(c, '#ffffff', .5), None) + L(f'M{-w * .1} {-h * .42}l{w * .14} {h * .16}l{-w * .05} {h * .2}', 2.6)), hard=hard)
