"""Drawing kit for the "giant object" maps: one huge thing is the ground, in big flat shapes with cel shading.

Same Map object and file format as kit.py. Every shape = one flat colour + one darker side + one or two highlights, inside an
outline in the map's own dark colour. No bricks, no noise: a line is only drawn where it says something.
"""
import math, random
from kit import W, H, SKY_TOP, SKY_H, Map, P, clip, smooth, poly, rect, ell, at, grad, rgrad, mix, join

class Big(Map):
    """A map with its own outline colour, no far-away scenery, and small things drawn in front of the characters."""
    front = True
    def __init__(s, *a, ink): super().__init__(*a); s.ink = ink; INK[0] = ink
    def cover(s, n):
        """The last n pieces of terrain lie in front of the hard parts: draw them there too, still breakable."""
        for d, a in s.terrain[-n:]: s.solid.append((d.replace('#fff', '#000') if d[0] == '<' else P(d, '#000', None), a))
INK = ['#3a2a3a']
OUT = 4.5

def ln(d, w=3.5, c=None, o=1): return P(d, 'none', c or INK[0], w, f'stroke-opacity="{o}"' if o < 1 else '')
def flat(d, c, o=1): return P(d, c, None, extra=f'fill-opacity="{o}"' if o < 1 else '')
def cel(d, base, *over, w=OUT):
    """A flat shape; `over` = (path, colour[, opacity]) or finished markup, kept inside it."""
    return clip(d, flat(d, base) + ''.join(o if isinstance(o, str) else flat(*o) for o in over) + ln(d, w * 2))

def spline(pts, step=8):
    """Evenly dense points on a soft curve through pts."""
    out = []; n = len(pts); g = lambda i: pts[max(0, min(n - 1, i))]
    for i in range(n - 1):
        a, b, c, e = g(i - 1), g(i), g(i + 1), g(i + 2); k = max(2, int(math.dist(b[:2], c[:2]) / step))
        for j in range(k):
            t = j / k
            out.append(tuple(.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t ** 3) for p, q, r, s in zip(a, b, c, e)))
    return out + [tuple(pts[-1])]
def band(sp, lo, hi):
    """The strip between two offsets (-1 = left edge, 1 = right edge) of a spline whose points carry (x, y, half width)."""
    L, R = [], []
    for i, (x, y, r) in enumerate(sp):
        x0, y0, _ = sp[max(0, i - 1)]; x1, y1, _ = sp[min(len(sp) - 1, i + 1)]; k = math.hypot(x1 - x0, y1 - y0) or 1; nx, ny = -(y1 - y0) / k, (x1 - x0) / k
        L.append((x + nx * r * lo, y + ny * r * lo)); R.append((x + nx * r * hi, y + ny * r * hi))
    return poly(L + R[::-1])
def tube(pts, base, dark, light, side=1, over='', w=OUT, lo=.25, hl=(-.62, -.3)):
    """A long thing with changing width: (x, y, half width) points. side = 1 puts the shadow on the right of its direction."""
    sp = spline(pts); d = band(sp, -1, 1); q = lambda a, b: band(sp, a * side, b * side)
    m = max(2, len(sp) // 12); inner = sp[m:-m] or sp
    return d, cel(d, base, (q(lo, 1.2), dark), (band(inner, hl[0] * side, hl[1] * side), light), over, w=w)

# ---- sky ----
def swirl(x, y, r, c, w, turns=1.6, flip=1, start=math.pi):
    n = 34; q = [(x + flip * math.cos(start + t * turns * 2 * math.pi) * r * (1 - t * .86), y + math.sin(start + t * turns * 2 * math.pi) * r * (1 - t * .86)) for t in (i / n for i in range(n + 1))]
    return P(smooth(q), 'none', c, w)
def puff(x, y, s, c, shade, edge, flip=1, small=False):
    """Cartoon cloud with a flat foot and curls."""
    if small:
        d = 'M-86 0C-104 -4 -96 -30 -66 -26C-54 -34 -46 -34 -36 -30C-30 -72 34 -84 58 -48C82 -44 92 -10 84 0Z'
        b = flat(ell(30, -2, 70, 22), shade) + swirl(24, -36, 17, edge, 4.5, 1.2)
    else:
        d = 'M-176 0C-206 -4 -196 -44 -150 -40C-140 -56 -124 -60 -106 -54C-110 -124 -28 -156 18 -116C44 -126 74 -104 74 -72C100 -84 128 -66 126 -40C164 -44 190 -10 172 0Z'
        b = flat(smooth([(-200, 6), (-150, -16), (-60, -10), (10, -26), (90, -18), (200, -20), (200, 20), (-200, 20)], True), shade) + swirl(-30, -76, 34, edge, 5, 1.7) + swirl(84, -40, 19, edge, 4.5, 1.3, -1)
    return f'<g transform="translate({x} {y}) scale({s * flip} {s})">' + clip(d, flat(d, c) + b) + P(d, 'none', edge, 4.5) + '</g>'
def gradsky(m, *stops):
    """Smooth vertical sky: (height 0..1, colour) stops."""
    n = len(stops); o = ''
    for (a, c), (b, e) in zip(stops, stops[1:]): y0, y1 = SKY_TOP + a * SKY_H, SKY_TOP + b * SKY_H; o += P(rect(0, y0, W, y1 - y0 + 1), grad(c, e), None)
    m.sky += o

# ---- faces ----
def eye(x, y, rx, ry, look=(0, 0), pupil='#2b2233', lid=0, lidc='#888888', iris=None, tilt=0):
    """Big white eye; lid 0..1 closes it from the top, tilt slants the lid."""
    d = ell(x, y, rx, ry); px, py = x + look[0] * rx, y + look[1] * ry; o = flat(d, '#ffffff') + flat(ell(x + rx * .2, y + ry * .75, rx, ry * .5), '#cfd3e6')
    if iris: o += flat(ell(px, py, rx * .56), iris)
    o += flat(ell(px, py, rx * .34), pupil) + flat(ell(px - rx * .16, py - ry * .2, rx * .14), '#ffffff')
    if lid:
        yl = y - ry + 2 * ry * lid; t = rx * tilt; q = poly([(x - rx * 1.3, y - ry * 1.4), (x + rx * 1.3, y - ry * 1.4), (x + rx * 1.3, yl + t), (x - rx * 1.3, yl - t)])
        o += P(q, lidc, INK[0], 4)
    return clip(d, o) + ln(d, 4.5)
def peek(x, y, s=1, fur='#3a4668', look=(.25, .1), up=0):
    """Someone fluffy hiding in a dark hole: two worried eyes, drawn around (x, y)."""
    d = smooth([(-50, 40), (-54, -6), (-40, -26), (-34, -40), (-16, -38), (0, -50), (14, -38), (34, -40), (40, -24), (54, -4), (50, 40)], False, .12) + 'Z'
    return at(x, y, cel(d, fur, (ell(20, 40, 60, 34), mix(fur, '#140f24', .35)), w=3) + eye(-18, -6, 17, 20, look) + eye(20, -8, 16, 19, look), s)

# ---- plants ----
def leaf(pts, base, dark, light, notch=5, side=1):
    """A fat palm leaf: smooth on top, torn below."""
    sp = spline(pts, 5); n = len(sp); top = []; low = []
    for i, (x, y, r) in enumerate(sp):
        x0, y0, _ = sp[max(0, i - 1)]; x1, y1, _ = sp[min(n - 1, i + 1)]; k = math.hypot(x1 - x0, y1 - y0) or 1; nx, ny = -(y1 - y0) / k * side, (x1 - x0) / k * side
        t = i / (n - 1); f = (t * notch) % 1; cut = 1 - (.55 * max(0, (f - .72) / .28) if .12 < t < .95 else 0)
        top.append((x - nx * r * .62, y - ny * r * .62)); low.append((x + nx * r * 1.25 * cut, y + ny * r * 1.25 * cut))
    d = poly(top + low[::-1]); mid = [(x, y, 0) for x, y, _ in sp]
    return d, cel(d, base, (poly([p[:2] for p in sp] + low[::-1]), dark), (band(sp[n // 8:-n // 6], -.42 * side, -.16 * side), light))
def palmtree(m, trunk, leaves, cols, nuts=(), wood=('#a8714f', '#7f4f42', '#cf9a6a')):
    """trunk = (x, y, half width) from the foot up; leaves = lists of points from the crown out; nuts = (dx, dy, r)."""
    x, y, _ = trunk[-1]; order = sorted(leaves, key=lambda q: q[2])
    for pts, tone, side in order:
        b, dk, l = cols[tone]; d, a = leaf([(x + u, y + v, r) for u, v, r in pts], b, dk, l, side=side); m.add(d, a)
    sp = spline(trunk); rings = ''.join(ln(f'M{px - r * .9:.0f} {py:.0f}q{r * .8:.0f} {r * .45:.0f} {r * 1.5:.0f} {r * .1:.0f}', 3.5, wood[1]) for px, py, r in sp[8:-6:max(8, len(sp) // 6)])
    d, a = tube(trunk, *wood, side=1, over=rings); m.back += a      # behind everything, so it never blocks the way
    for u, v, r in nuts: q = ell(x + u, y + v, r); m.add(q, cel(q, '#7a4a35', (ell(x + u + r * .5, y + v + r * .5, r, r), '#5a3330'), (ell(x + u - r * .35, y + v - r * .4, r * .3, r * .22), '#b9825a')))
def tuft(s=1, cols=('#8fae3c', '#6a8a3a'), n=5):
    o = ''
    for i in range(n):
        a = (i - (n - 1) / 2) / (n / 2); tx = a * 34; h = 34 - abs(a) * 14
        o += P(f'M{a * 8 - 5:.0f} 5Q{a * 12 - 5:.0f} {-h * .6:.0f} {tx:.0f} {-h:.0f}Q{a * 14 + 6:.0f} {-h * .4:.0f} {a * 8 + 5:.0f} 5Z', cols[i % 2], INK[0], 3)
    return f'<g transform="scale({s})">{o}</g>'

# ---- wood ----
def pole(m, pts, wood=('#b5713f', '#8a4f38', '#dd9f62'), over='', add=None):
    d, a = tube(pts, *wood, over=over); (add or m.add)(d, a)
def group(x, y, rot=0, k=1): return lambda body: f'<g transform="translate({x} {y}) rotate({rot}) scale({k})">{body}</g>'
class Part:
    """Adds things to a map in the tilted frame of a big object: same calls as the map, local coordinates."""
    def __init__(s, m, x, y, rot=0, k=1): s.m, s.x, s.y, s.rot, s.k = m, x, y, rot, k; s.g = group(x, y, rot, k)
    def add(s, d, art): s.m.terrain.append((s.g(P(d, '#fff', None)), s.g(art)))
    def hard(s, d, art): s.m.solid.append((s.g(P(d, '#fff', None)), s.g(art)))
    def hole(s, d): s.m.holes.append(s.g(P(d, '#000', None)))
    def back(s, art): s.m.back += s.g(art)
    def at(s, x, y):
        a = math.radians(s.rot); x, y = x * s.k, y * s.k
        return s.x + x * math.cos(a) - y * math.sin(a), s.y + x * math.sin(a) + y * math.cos(a)

# ---- snow, ice, fur ----
SNOW, SNOW_D, SNOW_DD = '#f7fbff', '#cbdcf4', '#a3b9e2'
def scallop(x1, y1, x0, y0, n, deep, seed=1):
    """Hanging snow lobes from (x1, y1) back to (x0, y0), as path commands."""
    r = random.Random(seed); o = ''; px, py = x1, y1
    for i in range(n):
        t = (i + 1) / n; x, y = x1 + (x0 - x1) * t, y1 + (y0 - y1) * t; d = deep * r.uniform(.65, 1.25)
        o += f'C{px + (x - px) * .02:.0f} {py + d:.0f} {px + (x - px) * .85:.0f} {py + d * 1.15:.0f} {x:.0f} {y:.0f}'; px, py = x, y
    return o
def snowcap(top, n, deep, seed=1, side=0, add=None):
    """A heavy snow blanket: soft top line, lobes below. Lit from the top left."""
    (x0, y0), (x1, y1) = top[0], top[-1]; d = smooth(top) + scallop(x1, y1, x0, y0, n, deep, seed) + 'Z'
    m = max(p[1] for p in top); hi = min(p[1] for p in top); w = x1 - x0
    low = 'M%.0f %.0f' % (x0 - 20, y0 + deep * .12) + smooth([(x0 + w * t, y0 + (y1 - y0) * t + deep * (.12 + .16 * math.sin(t * 11 + seed))) for t in (0, .15, .3, .45, .6, .75, .9, 1.05)]).replace('M', 'L', 1) + f'V{m + deep * 3}H{x0 - 20}Z'
    a = cel(d, SNOW, (low, SNOW_D), (smooth([(x1 - w * .2, hi - 30), (x1 - w * .12, (y1 + hi) / 2), (x1 - w * .17, y1 + deep), (x1 + 40, y1 + deep), (x1 + 40, hi - 30)], True), SNOW_D))
    (add or (lambda d, a: None))(d, a); return d, a
def ice(pts, facets, base='#74c3cb', w=OUT):
    d = poly(pts); return d, cel(d, base, *facets, w=w)
def fir(m, x, foot, H, W, n=4, seed=1, lean=0, green=('#2c6a63', '#1d4a4c')):
    """A giant snowy fir: every tier is a ledge; the trunk is only scenery."""
    r = random.Random(seed); m.back += tube([(x, foot + 30, W * .07), (x + lean * .3, foot - H * .5, W * .05)], '#7a5a58', '#5a4250', '#96736a')[1]
    top = foot - H; first = foot - 104
    for i in range(n):          # from the bottom up
        t = i / n; w = W / 2 * (1 - t) ** .82 + W * .05; b = first - (first - top) * t * .97; h = (first - top) / n * 1.55; cx = x + lean * t; a = max(top, b - h)
        zig = []; k = 7
        for j in range(k * 2 + 1): u = 1 - j / k; zig.append((cx + u * w * .96, b + (30 if j % 2 else 2) * (1 - .4 * abs(u)) + 16 * (1 - u * u)))
        d = f'M{cx:.0f} {a:.0f}Q{cx + w * .34:.0f} {b - h * .42:.0f} {cx + w:.0f} {b - 2:.0f}' + ''.join(f'L{p:.0f} {q:.0f}' for p, q in zig) + f'L{cx - w:.0f} {b - 2:.0f}Q{cx - w * .34:.0f} {b - h * .42:.0f} {cx:.0f} {a:.0f}Z'
        m.add(d, cel(d, green[0], (f'M{cx + w * .1:.0f} {a}L{cx + w * .2:.0f} {b + 60:.0f}H{cx + w * 1.2:.0f}V{a}Z', green[1])))
        s = .93; y1 = b - h * .16
        cap = f'M{cx:.0f} {a - 7:.0f}Q{cx + w * .36:.0f} {b - h * .46:.0f} {cx + w * s:.0f} {y1 - 4:.0f}Q{cx + w * 1.02:.0f} {y1 + 6:.0f} {cx + w * .86:.0f} {y1 + 12:.0f}' + scallop(cx + w * .86, y1 + 10, cx - w * .84, y1 + 10, 5, h * .17 * (1 if i % 2 else 1.25), seed + i).replace('Z', '') + f'Q{cx - w * 1.02:.0f} {y1 + 8:.0f} {cx - w * s:.0f} {y1 - 4:.0f}Q{cx - w * .36:.0f} {b - h * .46:.0f} {cx:.0f} {a - 7:.0f}Z'
        gap = f'M{cx + w * .3:.0f} {y1 + h * .3:.0f}Q{cx + w * .14:.0f} {y1 - h * .08:.0f} {cx + w * .24:.0f} {y1 - h * .2:.0f}Q{cx + w * .5:.0f} {y1 - h * .08:.0f} {cx + w * .46:.0f} {y1 + h * .3:.0f}Z'
        m.add(cap, cel(cap, SNOW, (f'M{cx + w * .06:.0f} {a - 20:.0f}Q{cx + w * .1:.0f} {b - h * .3:.0f} {cx + w * .5:.0f} {y1 - h * .02:.0f}L{cx + w * .4:.0f} {y1 + h * .5:.0f}H{cx + w * 1.3:.0f}V{a - 20:.0f}Z', SNOW_D),
            (smooth([(cx - w * .8, y1 + h * .05), (cx - w * .5, y1 + h * .07), (cx - w * .2, y1 + h * .1), (cx + w * .1, y1 + h * .06)]) + f'V{y1 + h:.0f}H{cx - w:.0f}Z', SNOW_D)))
def limb(pts, base, dark, deep, over='', shade=1, w=5):
    """An arm that grows out of the body: no outline and no shadow where it starts."""
    sp = spline(pts, 6); n = len(sp); d = band(sp, -1, 1); k = lambda i: min(1, i / (n * .45))
    def shadow(lo):
        lo_, hi_ = [], []
        for i, (x, y, rr) in enumerate(sp):
            x0, y0, _ = sp[max(0, i - 1)]; x1, y1, _ = sp[min(n - 1, i + 1)]; q = math.hypot(x1 - x0, y1 - y0) or 1; nx, ny = -(y1 - y0) / q, (x1 - x0) / q
            t = 1.02 - (1.02 - lo) * k(i); lo_.append((x + nx * rr * t * shade, y + ny * rr * t * shade)); hi_.append((x + nx * rr * 1.1 * shade, y + ny * rr * 1.1 * shade))
        return poly(lo_ + hi_[::-1])
    def edge(q):
        o = []
        for i, (x, y, rr) in enumerate(sp):
            x0, y0, _ = sp[max(0, i - 1)]; x1, y1, _ = sp[min(n - 1, i + 1)]; m_ = math.hypot(x1 - x0, y1 - y0) or 1; o.append((x - (y1 - y0) / m_ * rr * q, y + (x1 - x0) / m_ * rr * q))
        return o
    a, b = edge(-1), edge(1); s0 = int(n * .1)
    return d, clip(d, flat(d, base) + flat(shadow(.15), dark) + flat(shadow(.62), deep) + over + ln(poly(a[s0:], False), w * 2) + ln(poly(b[s0:], False), w * 2))
def fur(pts, size=16, every=44, out=1):
    """Dense outline points with soft tufts along a spline (no tufts where size is 0)."""
    sp = spline([(x, y, 0) for x, y in pts], 5); o = []; run = 0
    for i, (x, y, _) in enumerate(sp):
        x0, y0, _ = sp[max(0, i - 1)]; x1, y1, _ = sp[min(len(sp) - 1, i + 1)]; k = math.hypot(x1 - x0, y1 - y0) or 1
        run += math.dist((x0, y0), (x, y)); f = (run % every) / every; h = size * f ** 1.7; o.append((x + out * (y1 - y0) / k * h, y - out * (x1 - x0) / k * h))
    return o
