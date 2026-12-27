"""Draws the hand-made maps into src/maps/<id>/. Usage: python3 tools/maps/build.py [map-id ...]   (needs Chrome, Pillow and numpy)

terrain.png / solid.png are what the game collides with (solid = ground, transparent = air) and carry the picture too.
The matching .svg files are the same pictures without the cut-out, so the ground stays sharp on any screen.
"""
import importlib, json, pathlib, subprocess, sys, tempfile
import numpy as np
from PIL import Image
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import kit
from kit import P, W, H, SKY_TOP, SKY_H, svg
ROOT = pathlib.Path(__file__).resolve().parents[2]
IDS = ['shipwreck-cove', 'yeti-woods', 'giant-drill-mine', 'garden-shed', 'the-library']

def raster(jobs):
    """[(svg text, w, h)] -> RGBA arrays, drawn by Chrome."""
    with tempfile.TemporaryDirectory() as t:
        files = []
        for i, (s, w, h) in enumerate(jobs): p = pathlib.Path(t, f'{i}.svg'); p.write_text(s); files.append([str(p), str(p.with_suffix('.png')), w, h])
        subprocess.run(['node', str(pathlib.Path(__file__).with_name('raster.mjs')), json.dumps(files)], check=True, cwd=ROOT)
        return [np.array(Image.open(f[1]).convert('RGBA')) for f in files]

def save_png(path, rgb, mask):
    """Flat-colour picture with a hard on/off edge, 255 colours + transparent."""
    im = Image.fromarray(rgb).quantize(255, dither=Image.Dither.NONE)
    idx = np.where(mask, np.array(im), 255).astype(np.uint8); out = Image.fromarray(idx, 'P')
    out.putpalette((im.getpalette() + [0] * 768)[:765] + [0, 0, 0]); out.save(path, transparency=255)

def build(id):
    m = importlib.import_module(id.replace('-', '_')).m; out = ROOT / 'src/maps' / id; out.mkdir(parents=True, exist_ok=True)
    holes = ''.join(d if d[0] == '<' else P(d, '#000', None) for d in m.holes); ink = getattr(m, 'ink', kit.INK)
    white = lambda d: d if d[0] == '<' else P(d, '#fff', None)      # put() hands over finished markup
    page = lambda body: svg(P(f'M0 0H{W}V{H}H0Z', '#000', None) + body)
    # ink under the picture, so nothing pale shows at the edges
    art = svg(P(f'M0 0H{W}V{H}H0Z', ink, None) + ''.join(a for _, a in m.terrain)); hard = svg(''.join(a for _, a in m.solid))
    ground, solid, pic, hpic = raster([(page(''.join(white(d) for d, _ in m.terrain) + holes), W, H), (page(''.join(white(d) for d, _ in m.solid)), W, H), (art, W, H), (hard, W, H)])
    solid = solid[..., 0] > 127; ground = (ground[..., 0] > 127) & ~solid
    save_png(out / 'terrain.png', pic[..., :3], ground); (out / 'terrain.svg').write_text(art)
    if m.solid: save_png(out / 'solid.png', hpic[..., :3], solid); (out / 'solid.svg').write_text(hard)
    else: [(out / f'solid.{e}').unlink(missing_ok=True) for e in ('png', 'svg')]
    layer = (0, SKY_TOP, W, SKY_H)
    for n in ('sky', 'far', 'near'):
        if getattr(m, n): (out / f'{n}.svg').write_text(svg(getattr(m, n), layer))
    if m.back: (out / 'back.svg').write_text(svg(m.back))
    # decorations: one picture, cropped to the band it uses; the game removes an item when the ground at its foot is gone
    y0 = int(min(y + b[1] for _, y, _, b in m.decor)) - 4; y1 = int(max(y + b[3] for _, y, _, b in m.decor)) + 4
    (out / 'decor.svg').write_text(svg(''.join(a for *_, a, _ in m.decor), (0, y0, W, y1 - y0)))
    any_ = ground | solid
    def on_ground(x, y, reach=26):
        """Exact feet height: the first solid pixel near y."""
        x, y = int(x), int(y); col = any_[:, x]; k = max(0, y - reach)
        while k < H and not (col[k] and not col[k - 1]): k += 1
        if abs(k - y) > reach: bad.append(f'{x},{y} (ground: {[j for j in range(1, H) if col[j] and not col[j - 1]]})')
        return k
    bad = []
    for s in m.spawns: s['y'] = on_ground(s['x'], s['y'])
    j = dict(name=m.meta['name'], difficulty=m.meta['difficulty'], theme=m.meta['theme'], about=m.meta['about'], width=W, height=H, waterLevel=m.water, wind=list(m.wind), spawns=m.spawns,
             crateZones=[[int(a), int(b)] for a, b in m.crates], hazards=dict(barrels=[dict(x=int(x), y=on_ground(x, y)) for x, y in m.barrels], mines=[dict(x=int(x), y=on_ground(x, y)) for x, y in m.mines]),
             caps=[dict(x=int(x), y=int(y), w=int(w), h=int(h), style=s) for x, y, w, h, s in m.bare + m.caps], decor=dict(y=y0, h=y1 - y0, items=[dict(x=int(x), y=on_ground(x, y), box=[int(v + (x, y)[i % 2]) for i, v in enumerate(b)]) for x, y, _, b in m.decor]))
    assert not bad, f'{id}: nothing to stand on at ' + '; '.join(bad)
    if hasattr(m, 'ink'): j['ink'] = m.ink
    if getattr(m, 'front', False): j['decor']['front'] = True
    if hasattr(m, 'puddle'): j['puddles'] = [m.puddle]
    if hasattr(m, 'ink_floor'): j['inkFloor'] = m.ink_floor
    if hasattr(m, 'ribbon'): j['ribbon'] = m.ribbon
    if hasattr(m, 'lamp'): j['lamp'] = m.lamp; (out / 'lamp.svg').write_text(svg(m.lamp_art, tuple(m.lamp['head'])))
    if getattr(m, 'preview', False): j['preview'] = True
    txt = json.dumps(j, indent=2); import re
    txt = re.sub(r'\[\s+(-?[\d.]+(?:,\s+-?[\d.]+)*)\s+\]', lambda k: '[' + re.sub(r'\s+', ' ', k[1]) + ']', txt); txt = re.sub(r'\{\s+([^{}\[\]]*(?:\[[^\[\]]*\][^{}\[\]]*)?)\s+\}', lambda k: '{ ' + re.sub(r'\s+', ' ', k[1]).strip() + ' }', txt)
    (out / 'map.json').write_text(txt + '\n')
    print(id, 'ground', f'{ground.mean():.0%}', 'solid', f'{solid.mean():.0%}', {f.name: f.stat().st_size // 1024 for f in sorted(out.iterdir())})
for id in sys.argv[1:] or IDS: build(id)
