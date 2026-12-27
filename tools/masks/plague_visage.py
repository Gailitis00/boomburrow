"""Plague Visage: draws the worn mask in the style of the other masks.

    python3 tools/masks/plague_visage.py      writes src/assets/mask-plague.svg

Same recipe as every mask: a flat colour, one crisp shadow shape, one bold highlight and a thick outline.
The icon is this same drawing on the wooden stand (src/render/icons.ts).
"""
import pathlib

INK = '#2a1a2e'
LEATHER = ('#5a5578', '#383353', '#a19dc4')
FACE = ('#3f3a5e', '#2f2948', '#8580ab')
HAT = ('#474266', '#2f2a48', '#8580ab')
RED = ('#b93347', '#6d1f4e', '#f07f7c')
GOLD = ('#f2b335', '#b0623f', '#ffe9a0')
GLASS = ('#f0353c', '#a3183f', '#ff9a78')
clips = []


def fill(d, color):
    return f'<path d="{d}" fill="{color}"/>'


def line(d, w, color=INK):
    return f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{w:g}"/>'


def cel(d, color, inside='', w=6):
    """a flat shape with its shadow and highlight clipped to it, and the outline on top"""
    clips.append(f'<clipPath id="plg-{len(clips)}"><path d="{d}"/></clipPath>')
    return f'{fill(d, color)}\n<g clip-path="url(#plg-{len(clips) - 1})">{inside}</g>\n{line(d, w)}'


def ellipse(x, y, rx, ry):
    a, b = rx * .5523, ry * .5523
    return (f'M{x - rx:g} {y}C{x - rx:g} {y - b:.1f} {x - a:.1f} {y - ry:g} {x} {y - ry:g}C{x + a:.1f} {y - ry:g} {x + rx:g} {y - b:.1f} {x + rx:g} {y}'
            f'C{x + rx:g} {y + b:.1f} {x + a:.1f} {y + ry:g} {x} {y + ry:g}C{x - a:.1f} {y + ry:g} {x - rx:g} {y + b:.1f} {x - rx:g} {y}Z')


def hood():
    d = 'M62 80C40 104 32 138 38 168L22 190L48 188L56 208L78 194L98 214L122 200L146 216L168 200L190 210L202 186C216 160 218 118 202 84Z'
    return cel(d, RED[0], fill('M20 168C44 178 62 172 76 156L100 190L200 190L216 80L240 80L240 230L10 230Z', RED[1])
               + line('M56 176C48 156 48 134 54 116', 4) + line('M66 96C58 106 53 116 51 128', 6, RED[2]))


def feather():
    d = 'M88 62C62 60 36 44 24 10C54 12 84 28 102 52Z'
    return cel(d, HAT[0], fill('M20 6C40 34 66 50 100 58L80 80L10 50Z', HAT[1]) + line('M42 24C58 32 72 41 84 52', 5, HAT[2]))


def plate():
    d = 'M84 98C78 126 80 156 94 176C110 194 142 202 170 196C198 190 214 172 218 146L216 98Z'
    return cel(d, FACE[0], fill('M80 166C112 188 160 186 196 150L206 80L240 80L240 220L80 220Z', FACE[1])
               + line(d, 28) + line(d, 19, GOLD[0]) + line('M92 168C112 192 160 204 206 176', 7, GOLD[1])
               + line('M112 170L119 175M130 180L139 182', 5, LEATHER[2]))


def strap():
    band = 'M40 124L86 122L86 142L38 146Z'
    buckle = 'M52 116L74 115L75 150L53 151Z'
    return '\n'.join([cel(band, LEATHER[1], '', 5), cel(buckle, GOLD[0], fill('M66 110L84 110L84 160L48 160L48 143L66 142Z', GOLD[1]) + line('M58 122L58 130', 4, GOLD[2]), 5),
                      fill('M60 126L68 126L68 140L60 140Z', INK)])


def beak():
    d = 'M160 148C174 136 200 134 220 142C244 152 253 174 251 194C250 204 247 211 242 217C239 202 230 190 216 184C200 180 178 183 162 184C154 176 153 158 160 148Z'
    inside = (fill('M150 176C180 178 204 172 222 156L262 160L262 224L150 224Z', LEATHER[1]) + line('M190 150C202 149 213 152 222 158', 6, LEATHER[2])
              + line('M164 136C170 152 170 172 165 194', 21) + line('M164 136C170 152 170 172 165 194', 11, GOLD[0]) + line('M169 170C169 178 167 186 165 194', 11, GOLD[1])
              + fill('M232 138C236 162 230 178 214 196L262 232L262 138Z', INK) + fill('M239 144C243 166 236 182 222 197L262 232L262 144Z', GOLD[0])
              + fill('M262 178C250 184 243 196 242 224L262 226Z', GOLD[1]) + line('M246 172C247 178 246 183 244 188', 5, GOLD[2]))
    fangs = ''.join(f'<path d="M{x} {y}L{x + 15} {y}L{x + 7} {y + 18}Z" fill="#fff" stroke="{INK}" stroke-width="4"/>' for x, y in [(176, 181), (193, 180), (210, 183)])
    return cel(d, LEATHER[0], inside) + '\n' + fangs


def eye(x, y, rx, ry, rim, far=False):
    ring, glass = ellipse(x, y, rx + rim, ry + rim), ellipse(x, y, rx, ry)
    s = rx / 23
    return '\n'.join([
        cel(ring, GOLD[0], fill(f'M{x - rx - 20} {y + 12}C{x} {y + ry + 8} {x + rx} {y + ry - 6} {x + rx + 1} {y - ry - 20}L{x + 80} {y - 40}L{x + 80} {y + 80}L{x - 80} {y + 80}Z', GOLD[1])
            + ('' if far else line(f'M{x - rx - rim / 2 - .5} {y + 4}C{x - rx - rim / 2 - 1} {y - 2} {x - rx - 3} {y - 8} {x - rx - 1} {y - 12}', 4, GOLD[2]))),
        cel(glass, GLASS[0], fill(f'M{x + rx * .3:g} {y - ry}C{x + rx:g} {y} {x + rx * .3:g} {y + ry * .8:.1f} {x - rx} {y + ry * .6:.1f}L{x - rx} {y + 40}L{x + 40} {y + 40}L{x + 40} {y - ry}Z', GLASS[1]), 5),
    ]), fill(ellipse(x + 5 * s, y + 3, 6 * s ** .5, 15 * s ** .5), INK), s


def brow(d, shade, shine):
    return cel(d, LEATHER[0], fill(shade, LEATHER[1]) + line(shine, 7, GOLD[0]), 5)


def hat():
    brim = 'M20 92C22 76 52 66 84 64L186 62C212 63 232 69 238 79L225 86L239 92C232 101 212 104 188 104C152 108 110 108 78 108C46 108 18 104 20 92Z'
    crown = 'M72 84C68 44 92 16 130 14C168 14 194 40 194 80C160 94 106 96 72 84Z'
    band = 'M71 66C106 78 160 76 193 62L195 81C160 95 106 97 71 85Z'
    gem = 'M136 58L153 77L136 98L119 77Z'
    return '\n'.join([
        cel(brim, HAT[0], fill('M14 94C70 104 170 100 214 74L250 70L250 120L14 120Z', HAT[1]) + line('M38 86C46 81 54 78 62 76', 6, HAT[2])),
        cel(crown, HAT[0], fill('M156 8C176 30 180 56 172 100L210 100L210 8Z', HAT[1]) + line('M88 54C90 42 96 34 104 29', 7, HAT[2]) + line('M150 12L142 26L152 38', 4)),
        cel(band, GOLD[0], fill('M160 60L200 50L200 100L68 100L68 80C100 90 136 88 160 82Z', GOLD[1]) + line('M82 76L96 78', 5, GOLD[2])),
        cel(gem, GLASS[0], fill('M136 54L160 77L136 102L136 80Z', GLASS[1]) + line('M130 74L135 68', 5, '#ffd0d2'), 5),
    ])


def ember(x, y, s):
    drop = lambda k, dy: (f'M{x} {y - 9 * s * k + dy:.1f}C{x + 7 * s * k:.1f} {y - 1 * s * k + dy:.1f} {x + 6 * s * k:.1f} {y + 7 * s * k + dy:.1f} {x} {y + 7 * s * k + dy:.1f}'
                          f'C{x - 6 * s * k:.1f} {y + 7 * s * k + dy:.1f} {x - 7 * s * k:.1f} {y - 1 * s * k + dy:.1f} {x} {y - 9 * s * k + dy:.1f}Z')
    return f'<g><path d="{drop(1, 0)}" fill="{GLASS[0]}" stroke="{GLASS[1]}" stroke-width="4"/>{fill(drop(.5, 2 * s), "#ffb04a")}</g>'


def mask():
    near, near_slit, _ = eye(134, 128, 23, 22, 10)
    far, far_slit, _ = eye(186, 126, 16, 20, 8, True)
    shine = lambda d, w: line(d, w, '#fff')
    # dark slits, a shine and the crack; also on top of the light, so it never hides them
    pupils = near_slit + far_slit + shine('M121 129L122 124', 6) + shine('M155 126L147 134L152 141L147 148', 3.5)
    body = '\n'.join([
        '<g id="costume_back"><!-- hood -->', hood(), '</g>',
        '<g id="costume_front"><!-- feather, face, strap, beak, glass eyes, hat -->',
        '<g transform="translate(0 -5)">', feather(), '</g>', plate(), strap(), beak(), far, near,
        # the light in the glass: the game makes it pulse
        pupils, '<g id="mask_glow" clip-path="url(#plg-under)">', fill(ellipse(131, 134, 14, 11), GLASS[2]), fill(ellipse(185, 133, 8, 9), GLASS[2]), pupils, '</g>',
        # the forehead covers the tops of the rims
        fill('M88 88L216 88L216 108C196 110 182 118 169 132C150 114 120 104 90 108Z', FACE[1]),
        '<g id="mask_brows" data-pivot="168,132" data-fixed="1">',
        brow('M88 104L114 96C136 100 156 110 170 124L168 138C146 124 118 118 92 120Z', 'M84 116L120 112L172 134L166 146L84 128Z', 'M92 102L114 98C136 102 156 112 172 126'),
        brow('M168 138L171 122C180 110 194 102 210 98L217 104L213 116C196 120 182 126 168 138Z', 'M160 140L176 128L222 108L222 124L170 146Z', 'M171 124C182 112 196 104 214 100'),
        '</g>', '<g transform="translate(0 -8)">', hat(), '</g>',
        '<g id="mask_embers">', ember(18, 134, 1), ember(236, 124, 1.1), ember(222, 42, .9), '</g>', '</g>'])
    return '\n'.join([
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" stroke-linejoin="round" stroke-linecap="round" data-template="chibi-1" data-hides="ears brows snout markings">',
        '<title>Plague doctor mask</title>',
        '<!-- Made by tools/masks/plague_visage.py. Fits any character on the chibi-1 template with no offsets. Light from top-left.',
        '     mask_brows stay on whatever the face does (data-fixed), mask_glow pulses and each child of mask_embers floats up. -->',
        '<defs>', *clips, '<clipPath id="plg-under"><path d="M80 124C118 122 146 128 168 142C182 131 196 124 213 120L240 112L240 180L80 180Z"/></clipPath>', '</defs>', body, '</svg>', ''])


if __name__ == '__main__':
    (pathlib.Path(__file__).resolve().parents[2] / 'src/assets/mask-plague.svg').write_text(mask())
