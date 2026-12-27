"""Plague Visage: draws the item icon (on its stand) and the wearable mask from the same parts.

    python3 tools/masks/plague_visage.py

Writes src/assets/mask-icons/plague_visage.svg and src/assets/mask-plague.svg.
Every part is a function that draws on the icon's 256 x 256 grid. The wearable one moves and scales
the parts so that the lenses land on the character template's fixed eyes.
"""
import pathlib
import re

INK = '#2a1a2e'
ROOT = pathlib.Path(__file__).resolve().parents[2] / 'src/assets'


def p(d, fill='none', extra=''):
    return f'<path d="{d}" fill="{fill}"{" " + extra if extra else ""}/>'


def line(d, color, w, extra=''):
    return p(d, 'none', f'stroke="{color}" stroke-width="{w:g}"{" " + extra if extra else ""}')


def outlined(d, fill, w):
    return p(d, fill, f'stroke="{INK}" stroke-width="{w:g}"')


def dot(x, y, r, fill, extra=''):
    return f'<circle cx="{x:g}" cy="{y:g}" r="{r:g}" fill="{fill}"{" " + extra if extra else ""}/>'


def grad(name, stops, x1=0, y1=0, x2=0, y2=1):
    s = ''.join(f'<stop offset="{o:g}" stop-color="{c}"/>' for o, c in stops)
    return f'<linearGradient id="pv-{name}" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}">{s}</linearGradient>'


def radial(name, stops, cx=.5, cy=.5, r=.5):
    s = ''.join(f'<stop offset="{o:g}" stop-color="{c}" stop-opacity="{a:g}"/>' for o, c, a in stops)
    return f'<radialGradient id="pv-{name}" cx="{cx}" cy="{cy}" r="{r}">{s}</radialGradient>'


GRADS = '\n'.join([
    grad('hat', [(0, '#383044'), (.5, '#2b2333'), (1, '#1b1521')], 0, 0, 1, 1),
    grad('feather', [(0, '#383050'), (1, '#1c1624')], 0, 0, .7, 1),
    grad('hood', [(0, '#6a2340'), (.5, '#541b32'), (1, '#320d1c')], 0, 0, .7, 1),
    grad('plate', [(0, '#352c40'), (.5, '#272030'), (1, '#19141f')], 0, 0, .8, 1),
    grad('trim', [(0, '#e8b276'), (.45, '#b9853f'), (1, '#8a5a1e')]),
    grad('gold', [(0, '#f4d287'), (.5, '#c4954d'), (1, '#8a5a1e')]),
    grad('band', [(0, '#d8b066'), (1, '#94682a')]),
    grad('buckle', [(0, '#d9a94a'), (1, '#e0903f')], 0, 0, 1, 0),
    grad('beak', [(0, '#372e42'), (.6, '#2a2232'), (1, '#1f1826')]),
    grad('ruby', [(0, '#ec8c96'), (.5, '#cf5a6a'), (1, '#b03046')], 0, 0, 1, 1),
    grad('wood', [(0, '#573830'), (1, '#2f1d1f')]),
    radial('lens', [(0, '#ffd9a0', 1), (.35, '#f3a37c', 1), (.75, '#dd6350', 1), (1, '#c94a40', 1)], .45, .42, .62),
    radial('rivet', [(0, '#fbeaae', 1), (.6, '#d2ac68', 1), (1, '#8a5a1e', 1)], .35, .32, .75),
    radial('halo', [(0, '#ff2a20', .75), (.45, '#e02020', .42), (1, '#d01818', 0)]),
    radial('ember', [(0, '#ff6a30', .8), (.5, '#f04a28', .4), (1, '#f04020', 0)]),
])


# ---------------------------------------------------------------- parts, on the icon's grid

HOOD = ('M84 80C64 96 55 118 57 138C60 160 67 177 78 189L82 203.5L95.500 196.500L104.500 209.500L117 197.500L129 209.500'
        'L140 196.500L150 207.500L158.500 193.500L166 199.500C178 188 187 166 187 140C187 116 176 92 158 80Z')


def hood(w):
    return '\n'.join([
        outlined(HOOD, 'url(#pv-hood)', w),
        line('M71 160C76 176 87 189 104 197', '#3a0e22', 4.5),
        line('M168 178C163 187 157 193 152 197', '#22060f', 3.500),
        p('M172 98C180 108 184 118 183 128L172 126Z', '#6d1628', 'opacity=".7"'),
        p('M76 103L81 108L72 115L70 115Z M66 140L75 137L75 141.500Z', '#93445c'),
    ])


PLATE = 'M81 88C76 118 76 146 82 164C88 183 103 193 121 193C139 193 151 187 160 174C173 156 175 124 167 88Z'


def plate(w):
    return '\n'.join([
        line(PLATE, INK, w + 5), p(PLATE, 'url(#pv-plate)'),
        line(PLATE, 'url(#pv-trim)', 4.8), line(PLATE, '#e2c08a', 1.500),
    ])


def marks():
    """stitching and scratches"""
    return '\n'.join([
        line('M92 160C96 171 104 183 127 184', '#6b5b80', 2.200, 'stroke-dasharray="4 4.200"'),
        line('M84 150L96 156', '#2f1118', 2), line('M108 168L100 176', '#140c14', 2.200),
    ])


def strap(w):
    return '\n'.join([
        p('M64 113L84 116L85 134L66 140Z', INK),
        '<rect x="69" y="118" width="12" height="16" rx="3" fill="#3f2022" stroke="%s" stroke-width="7"/>' % INK,
        '<rect x="69" y="118" width="12" height="16" rx="3" fill="none" stroke="url(#pv-buckle)" stroke-width="3.200"/>',
    ])


BEAK = ('M140 140C138 156 146 169 160 172L194 177L213 180.500C224 184 231 190 235 198C240 190 242 184 241 177'
        'C238 160 220 144 189 134L166 129Z')
FANGS = [(156, 171), (165.5, 173), (174.5, 174.5), (183, 176), (192.5, 178), (201.5, 179.5), (210.5, 180.5)]


def beak(w, fang=1.0):
    f = fang
    def tooth(x, y, k):
        return f'M{x - 2.1 * f * k:.1f} {y - .6 * f:.1f}L{x + 2.1 * f * k:.1f} {y:.1f}L{x + .2 * f:.1f} {y + 4 * f * k:.1f}Z'
    out = [line(' '.join(tooth(x, y, 1) for x, y in FANGS), INK, w * .85), outlined(BEAK, INK, w)]
    out += [
        p('M139.500 140C139 155 146 165 163 168.500C165.500 158 165.500 142 163 130L142 132Z', 'url(#pv-beak)'),
        p('M166 135Q167.500 131.500 171 132C175.500 142 176 156 173.500 169.500L167 168.500C169.500 157 169 146 166 135Z', 'url(#pv-gold)'),
        line('M168 137C169 147 170 156 169.700 166', '#714e1d', 1.500),
        p('M177 134.500L191 139C193.500 150 193 163 190.500 172L177.500 170C179 158 179 146 177 134.500Z', 'url(#pv-beak)'),
        p('M177 134.500L191 138.500L191 146.500L179 144Z', '#5e536f'),
        p('M194 142.500L199 142C203.500 153 203.500 165 200.500 175.500L195.500 174.500C198 163 197.500 152 194 142.500Z', 'url(#pv-gold)'),
        p('M204.500 144.500C211 149 218 153 223.500 158C224 165 221 173 218 178L205 176C206.500 166 206.500 154 204.500 144.500Z', 'url(#pv-beak)'),
        p('M204.500 144.500C211 149 218 153 223.500 158L216 155.500L206.500 151.500Z', '#5e536f'),
        line('M217.500 159.500L220 161.500', '#6b5b80', 2),
        p('M228 160.500C234 167 239 175 239.500 182C239.500 187 237.500 190 236 193.500C233 188 228 184 221.500 181C226 175 228 167 228 160.500Z', 'url(#pv-gold)'),
        p('M229 162C236 169 239.500 178 238 188L234 184C235 176 232 168 229 162Z', '#f8e7b4'),
    ]
    for x, y in [(183.5, 142), (183.5, 166), (214, 154)]:
        out += [dot(x, y, 4.4, INK), dot(x, y, 2.5, 'url(#pv-rivet)')]
    out.append(p(' '.join(tooth(x, y, 1) for x, y in FANGS), '#f3e8cf'))
    return '\n'.join(out)


def lens(x, y, r, ring, outer, rivets, slit):
    """glass eye in its riveted rim (the brow covers the top of the rim)"""
    out = [dot(x, y, outer, INK), line(ring, 'url(#pv-band)', 2.100)]
    out += [dot(a, b, 1.8, '#5a3a10') for a, b in rivets]
    out += [dot(x, y, r, 'url(#pv-lens)'), f'<ellipse cx="{slit[0]}" cy="{slit[1]}" rx="{slit[2]}" ry="{slit[3]}" fill="#1a0408"/>']
    return '\n'.join(out)


def far_lens():
    return lens(150, 121.5, 11.6, 'M163.500 112.500C172 126 163 138 150 138C141 138 134.500 132 133.800 125', 21.5, [(166.3, 122), (161.5, 133.3), (150, 138), (138.5, 133.3)], (151.5, 121, 2.1, 10))


def near_lens():
    return '\n'.join([
        lens(114, 128, 16.2, 'M95 119.500C89 136 100 149 114 149C124 149 131 143 134 135', 27, [(93, 128), (99, 143), (114, 149), (129, 143)], (116, 127, 2.900, 13.5)),
        line('M103 124.500C103.500 121 105 118.500 108 116.500', '#fff0dc', 3.200, 'stroke-linecap="butt"'),
        line('M106 126L115 122L116 116M115 122L122 130L118 144', '#fde6d2', 1.900),
    ])


def brows(w):
    return near_brow(w) + '\n' + far_brow(w)


def brow(d, shine, w):
    return outlined(d, 'url(#pv-hat)', w) + '\n' + line(shine, 'url(#pv-gold)', 2.800)


def near_brow(w):
    return brow('M88 109C100 102 119 104 136 114.500L135.500 120C119 113 104 111.500 92 115.500C88.500 114 87.500 111 88 109Z',
                'M90.500 108C103 103.500 120 107 135 116.500', w)


def far_brow(w):
    return brow('M140 118C146 110 154 104 161.500 102.500L165 107C157 110 150 114 143.500 121.500Z', 'M142 118C147 111.500 154 106.500 161.500 104.500', w)


def feather(w):
    return '\n'.join([
        outlined('M51.500 17.500C62 27 76 41 90 56L84 68C70 56 56 38 51.500 17.500Z', 'url(#pv-feather)', w),
        line('M55 24C65 34 76 46 85.500 57', '#6b5f85', 2),
        line('M65 45L66 43.700M75.500 57.500L78.500 56', '#130d18', 2.200),
    ])


def hat(w):
    return '\n'.join([
        outlined('M44 91C44 82 60 74 84 71L165 69C186 71 204 78 204 86C204 93 194 96.500 182 96.500L171 96L165.500 101L160 96C130 100 110 100 90 100L82 103L76 100C58 101 44 98 44 91Z', 'url(#pv-hat)', w),
        p('M56 86C64 82 72 79.500 81.500 78.500L81.500 82.500C73 84 66 86.500 60 89.500Z', '#574b68'),
        outlined('M84.500 84L84.500 76C86 50 106 38 128 38C148 38 161 50 165 70L166 81C150 89 102 91 84.500 84Z', 'url(#pv-hat)', w),
        p('M92.500 72C93 60 102 49 116 44C106 54 101 62 100.500 73Z', '#574b68'),
        p('M144 48L149 46.500C156 53 160 60 161.500 69L150 72C151 62 149 55 144 48Z', '#150f1a'),
        line('M100 50L106 58L102 64', '#17101c', 2),
        p('M86 74.500C105 80 145 80 164 73L164 80.500C145 88 105 88 86 82.500Z', INK, f'stroke="{INK}" stroke-width="5"'),
        p('M86 74.500C105 80 145 80 164 73L164 80.500C145 88 105 88 86 82.500Z', 'url(#pv-band)'),
        line('M88 77C106 82 144 82 160 76', '#f0dca6', 2.300, 'stroke-linecap="butt"'),
        dot(124, 79, 21, 'url(#pv-halo)', 'opacity=".75"'),
        outlined('M124 71L131 79L124 88.500L117 79Z', INK, 7),
        p('M124 71.500L130.500 79L124 88L117.500 79Z', 'url(#pv-ruby)'),
        p('M123.500 73L126 78L120 78Z', '#fff'),
    ])


def glow():
    """red light from the glass eyes, over the face"""
    return '\n'.join([dot(116, 134, 42, 'url(#pv-halo)', 'opacity=".8"'), dot(152, 126, 34, 'url(#pv-halo)', 'opacity=".8"')])


def ember(x, y, r):
    return '<g>' + dot(x, y, r * 3.1, 'url(#pv-ember)') + dot(x, y, r, '#ffb070') + '</g>'


HEAD = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" stroke-linejoin="round" stroke-linecap="round"'


def icon():
    w = 6
    return '\n'.join([
        HEAD + '>', '<title>Plague Visage</title>', f'<defs>\n{GRADS}\n</defs>',
        dot(121, 132, 108, 'url(#pv-halo)', 'opacity=".38"'),
        '<g id="stand">',
        outlined('M108.500 190L131.500 190L131 218L108.500 218Z', 'url(#pv-wood)', w),
        outlined('M77 234C78 224 97 218.500 121 218.500C145 218.500 164 224 165 234C165 241 146 245 121 245C96 245 77 241 77 234Z', 'url(#pv-wood)', w),
        line('M84.500 232C105 226 137 226 158 232', 'url(#pv-gold)', 3), '</g>',
        '<g id="hood">', hood(w), '</g>', '<g id="feather">', feather(w), '</g>',
        '<g id="face">', plate(w - 3), marks(), strap(w), beak(w), glow(), '</g>',
        '<g id="glass">', near_lens(), far_lens(), '</g>', '<g id="brows">', brows(w), '</g>',
        '<g id="hat">', hat(w), '</g>',
        '<g id="embers">', *[ember(*e) for e in [(60, 112, 2.2), (198, 96, 2.7), (48, 186, 1.9), (186, 210, 2), (214, 132, 1.7)]], '</g>', '</svg>', ''])


# ---------------------------------------------------------------- the wearable mask, on the character template

def fit(markup, sx, sy, dx, dy, widths=1.0):
    """Move and scale a part's points. Outlines keep one thickness, also when a part is stretched (`widths` scales them)."""
    def path(m):
        out, across = [], True
        for t in re.findall(r'[A-Z]|-?[\d.]+', m[1]):
            if t.isalpha():
                out.append(t)
            else:
                out.append(f'{float(t) * sx + dx:.1f} ' if across else f'{float(t) * sy + dy:.1f} ')
                across = not across
        return 'd="' + ''.join(out).strip() + '"'
    r = (abs(sx) + abs(sy)) / 2
    markup = re.sub(r'\bd="([^"]*)"', path, markup)
    for names, k, off in ((('cx', 'x'), sx, dx), (('cy', 'y'), sy, dy), (('r',), r, 0), (('rx', 'width'), sx, 0), (('ry', 'height'), sy, 0), (('stroke-width',), widths, 0)):
        markup = re.sub(r'(?<![\w-])(%s)="(-?[\d.]+)"' % '|'.join(names), lambda m: f'{m[1]}="{float(m[2]) * k + off:.1f}"', markup)
    return markup


# lens centres on the icon -> the template's eyes, which are the same for every character
EYES = {'near': ((114, 128), (135, 128)), 'far': ((150, 121.5), (183, 124.5))}
EYE_SCALE = 4 / 3


def on_eye(which, markup):
    (x, y), (tx, ty) = EYES[which]
    return fit(markup, EYE_SCALE, EYE_SCALE, tx - x * EYE_SCALE, ty - y * EYE_SCALE, 1.15)


def on_face(markup):
    return fit(markup, 4 / 3, 1.1, 135 - 114 * 4 / 3, 128 - 127 * 1.1)


def wearable():
    w = 6
    eye_light = [dot(135, 131, 40, 'url(#pv-halo)', 'opacity=".55"'), dot(183, 127, 32, 'url(#pv-halo)', 'opacity=".55"'),
                 dot(131, 126, 17, 'url(#pv-shine)'), dot(181, 127, 12, 'url(#pv-shine)')]
    return '\n'.join([
        HEAD + ' data-template="chibi-1" data-hides="ears brows snout markings">', '<title>Plague Visage</title>',
        '<!-- Made by tools/masks/plague_visage.py. Fits any character on the chibi-1 template with no offsets. The beak reaches past the 256 grid, into',
        '     MARGIN (src/render/svgCritters.ts). costume_aura goes behind the body.',
        '     mask_brows stay on whatever the face does (data-fixed), mask_glow pulses and each child of mask_embers floats up. -->',
        f'<defs>\n{GRADS}\n' + radial('shine', [(0, '#ffd890', .28), (.5, '#ff7a40', .25), (1, '#ff4030', 0)]) + '\n</defs>',
        '<g id="costume_aura">', dot(130, 130, 124, 'url(#pv-halo)', 'opacity=".45"'), '</g>',
        '<g id="costume_back"><!-- hood -->', fit(hood(w), 1.33, 1.21, 130 - 122 * 1.33, 60 - 80 * 1.21), '</g>',
        '<g id="costume_front"><!-- feather, face plate, beak, glass eyes, hat -->',
        fit(feather(w), 1, .92, 1, -7),
        on_face(plate(w - 3)), on_face(marks()), fit(strap(w), 1.15, 1.15, 84 - 75 * 1.15, 130 - 126 * 1.15),
        fit(beak(w, 1.3), 1.0, .95, 278 - 241, 131 - 129 * .95),
        on_eye('near', dot(116, 134, 42, 'url(#pv-halo)', 'opacity=".8"')), on_eye('far', dot(152, 126, 30, 'url(#pv-halo)', 'opacity=".8"')),
        on_eye('near', near_lens()), on_eye('far', far_lens()),
        '<g id="mask_glow">', *eye_light, '</g>',
        '<g id="mask_brows" data-fixed="1">', on_eye('near', near_brow(5)), on_eye('far', far_brow(5)), '</g>',
        '<g id="mask_hat">', fit(hat(w), 1.24, 1.2, 134 - 124 * 1.24, 89 - 96 * 1.2), '</g>',
        '<g id="mask_embers">', *[ember(*e) for e in [(30, 118, 3), (234, 100, 3.4), (22, 60, 2.6), (222, 206, 2.8), (244, 60, 2.4)]], '</g>',
        '</g>', '</svg>', ''])


if __name__ == '__main__':
    (ROOT / 'mask-icons').mkdir(exist_ok=True)
    (ROOT / 'mask-icons/plague_visage.svg').write_text(icon())
    (ROOT / 'mask-plague.svg').write_text(wearable())
