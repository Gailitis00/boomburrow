"""The four chest items: Phoenix Mask, Burning Skeleton Mask, Wooden Staff, Lantern, and the Phoenix badge of the battle HUD.

    python3 tools/masks/chest_items.py      writes the SVGs into src/assets

Drawn after the written descriptions, as stand-ins: Gustavs' own SVGs can replace the files one by one.
Same recipe as every mask: a flat colour, one crisp shadow shape, one bold highlight and a thick outline.
"""
import math
import pathlib

INK = '#2a1a2e'
ASSETS = pathlib.Path(__file__).resolve().parents[2] / 'src/assets'


class Art:
    def __init__(self, prefix):
        self.prefix, self.clips = prefix, []

    def cel(self, d, color, inside='', w=6.0):
        """a flat shape with its shadow and highlight clipped to it, and the outline on top"""
        name = f'{self.prefix}-{len(self.clips)}'
        self.clips.append(f'<clipPath id="{name}"><path d="{d}"/></clipPath>')
        return f'{fill(d, color)}\n<g clip-path="url(#{name})">{inside}</g>\n{line(d, w)}'


def fill(d, color, extra=''):
    return f'<path d="{d}" fill="{color}"{extra}/>'


def line(d, w, color=INK, extra=''):
    return f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{w:g}"{extra}/>'


def ellipse(x, y, rx, ry):
    a, b = rx * .5523, ry * .5523
    return (f'M{x - rx:g} {y:g}C{x - rx:g} {y - b:.1f} {x - a:.1f} {y - ry:g} {x:g} {y - ry:g}C{x + a:.1f} {y - ry:g} {x + rx:g} {y - b:.1f} {x + rx:g} {y:g}'
            f'C{x + rx:g} {y + b:.1f} {x + a:.1f} {y + ry:g} {x:g} {y + ry:g}C{x - a:.1f} {y + ry:g} {x - rx:g} {y + b:.1f} {x - rx:g} {y:g}Z')


def blade(x0, y0, x1, y1, w, bend=0.0):
    """a feather or a leaf from its root to its tip; `bend` pushes the middle sideways"""
    dx, dy = x1 - x0, y1 - y0
    n = math.hypot(dx, dy)
    ux, uy, px, py = dx / n, dy / n, -dy / n, dx / n
    at = lambda t, s: (x0 + ux * n * t + px * (s * w + bend * math.sin(math.pi * t)), y0 + uy * n * t + py * (s * w + bend * math.sin(math.pi * t)))
    p = [at(.25, .55), at(.7, .75), at(.7, -.75), at(.25, -.55)]
    f = lambda q: f'{q[0]:.1f} {q[1]:.1f}'
    return f'M{x0:g} {y0:g}C{f(p[0])} {f(p[1])} {x1:g} {y1:g}C{f(p[2])} {f(p[3])} {x0:g} {y0:g}Z'


def flamelet(x, y, s, colors, w=4.0):
    def drop(k, dy):
        q = s * k
        return (f'M{x + 2 * q:.1f} {y - 11 * q + dy:.1f}C{x + 3 * q:.1f} {y - 5 * q + dy:.1f} {x + 8 * q:.1f} {y - 1 * q + dy:.1f} {x + 6 * q:.1f} {y + 4 * q + dy:.1f}'
                f'C{x + 4 * q:.1f} {y + 9 * q + dy:.1f} {x - 4 * q:.1f} {y + 9 * q + dy:.1f} {x - 6 * q:.1f} {y + 4 * q + dy:.1f}C{x - 8 * q:.1f} {y - 2 * q + dy:.1f} {x - 1 * q:.1f} {y - 4 * q + dy:.1f} {x + 2 * q:.1f} {y - 11 * q + dy:.1f}Z')
    return f'<g>{fill(drop(1, 0), colors[0])}{line(drop(1, 0), w, colors[2])}{fill(drop(.55, 2 * s), colors[1])}</g>'


def mask(name, title, note, hides, art, body):
    (ASSETS / name).write_text('\n'.join([
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" stroke-linejoin="round" stroke-linecap="round" data-template="chibi-1" data-hides="{hides}">',
        f'<title>{title}</title>',
        f'<!-- Made by tools/masks/chest_items.py. Fits any character on the chibi-1 template with no offsets. Light from top-left.\n     {note} -->',
        '<defs>', *art.clips, '</defs>', body, '</svg>', '']))


def picture(name, title, art, body, box=200):
    (ASSETS / name).write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {box} {box}" stroke-linejoin="round" stroke-linecap="round"><title>{title}</title>'
                               f'<!-- Made by tools/masks/chest_items.py --><defs>{"".join(art.clips)}</defs>\n{body}</svg>\n')


# ---------------------------------------------------------------- Phoenix Mask
GOLD, GOLD_LO, GOLD_HI = '#f9b52f', '#d9692e', '#fff0a6'
FIRE, FIRE_LO, FIRE_HI = '#ee4a2b', '#a81f4a', '#ff9d3c'
SUN = '#ffd84a'


def phoenix():
    a = Art('phx')
    feather = lambda x0, y0, x1, y1, w, bend, base, tip: a.cel(
        blade(x0, y0, x1, y1, w, bend), base,
        fill(ellipse(x1, y1, w * 1.7, w * 1.7), tip) + line(f'M{x0} {y0}Q{(x0 + x1) / 2 - (y1 - y0) / 90 * bend:.0f} {(y0 + y1) / 2 + (x1 - x0) / 90 * bend:.0f} {x0 + (x1 - x0) * .8:.0f} {y0 + (y1 - y0) * .8:.0f}', 4, GOLD_LO if base == GOLD else FIRE_LO), 6)
    back = '\n'.join([
        feather(92, 150, 14, 188, 25, -6, FIRE, SUN), feather(94, 126, 4, 128, 27, -8, GOLD, FIRE), feather(96, 106, 16, 64, 27, -8, FIRE, SUN),
        feather(196, 108, 248, 60, 21, 6, FIRE, SUN), feather(200, 126, 253, 108, 19, 5, GOLD, FIRE),
    ])
    crest = 'M70 104C54 78 60 48 82 30C81 45 89 54 99 53C91 33 101 12 126 4C119 21 129 35 143 42C143 28 154 18 170 15C163 31 176 44 187 58C199 73 204 88 202 106Z'
    crest = a.cel(crest, FIRE, fill('M160 10C170 40 184 66 172 112L215 112L215 10Z', FIRE_LO)
                  + fill('M84 106C74 84 78 66 88 56C92 68 100 72 108 68C104 50 110 36 121 26C120 46 130 58 145 62C146 52 152 44 160 38C160 56 174 66 178 82C182 94 180 102 176 110Z', FIRE_HI)
                  + fill('M102 106C96 92 100 84 106 78C112 86 118 82 118 72C126 82 138 82 148 78C152 88 162 92 158 106Z', SUN))
    d = 'M68 100C98 82 176 80 210 98C221 122 219 152 206 172C190 194 148 208 112 199C96 196 84 188 76 178L60 176L66 160L52 152L62 138L52 124L66 118Z'
    face = a.cel(d, GOLD, fill('M58 168C92 196 156 192 188 158C200 142 206 118 204 92L240 92L240 220L50 220Z', GOLD_LO)
                 + line('M78 112C84 106 92 102 102 100', 8, GOLD_HI) + line('M80 158C84 166 90 173 98 178M98 160C103 168 110 174 118 177', 5, '#b34a30'))
    beak = a.cel('M156 164C170 151 202 148 222 158C242 168 250 194 237 220C232 205 220 197 204 196C184 197 166 192 157 182C152 176 152 169 156 164Z', '#fff0c4',
                 fill('M150 182C178 186 206 182 224 162L262 162L262 230L150 230Z', '#d99a5c') + fill('M224 184C238 190 240 206 236 224L262 224L262 176Z', INK)
                 + line('M172 164C184 159 198 158 208 161', 6, '#ffffff') + fill(ellipse(208, 172, 5, 3.4), INK))
    beak += line('M157 181C176 190 200 186 219 192', 4)
    eye = lambda x, y, rx, ry: a.cel(ellipse(x, y, rx, ry), '#5c1236', '', 6)
    fire = lambda x, y, rx, ry: fill(ellipse(x, y + 2, rx, ry), '#ff6a1f') + fill(ellipse(x, y + 5, rx * .68, ry * .66), SUN) + fill(ellipse(x + 3, y + 3, rx * .24, ry * .62), INK) + fill(ellipse(x - rx * .4, y - ry * .1, 3.4, 3.4), '#fff')
    brow = lambda d, lo, hi: a.cel(d, FIRE, fill(lo, FIRE_LO) + line(hi, 5, FIRE_HI), 5)
    ruby = a.cel('M146 84L162 101L146 122L130 101Z', '#e8243f', fill('M146 80L170 101L146 126L148 102Z', '#8c1440') + line('M139 99L145 92', 5, '#ffc2c6'), 5)
    embers = [(28, 100, 1.0), (234, 136, 1.0), (212, 40, 1.1), (64, 48, .9)]
    body = '\n'.join([
        '<g id="costume_back"><!-- side feathers -->', back, '</g>',
        '<g id="costume_front"><!-- flame crest, golden face, eyes, beak, ruby -->', crest, face, eye(124, 145, 23, 21), eye(171, 144, 16, 19),
        '<g id="mask_glow">', fire(124, 145, 18, 16), fire(171, 144, 12, 15), '</g>', beak,
        '<g id="mask_brows" data-pivot="152,140" data-fixed="1">',
        brow('M88 112L116 106C136 110 150 122 157 138L152 151C138 136 118 129 92 131Z', 'M86 124L118 119L156 142L150 156L86 136Z', 'M96 116L116 112C130 115 142 122 149 132'),
        brow('M157 151L160 136C168 122 182 113 199 109L206 116L201 129C184 133 170 141 157 151Z', 'M152 152L170 136L212 118L212 134L160 158Z', 'M165 134C173 125 183 119 195 115'),
        '</g>', ruby, '<g id="mask_embers">', *[flamelet(x, y, s, (FIRE_HI, '#fff3a0', FIRE_LO)) for x, y, s in embers], '</g>', '</g>'])
    mask('mask-phoenix.svg', 'Phoenix mask', 'mask_brows stay on whatever the face does (data-fixed), mask_glow pulses and each child of mask_embers floats up.', 'ears brows snout markings', a, body)


# ---------------------------------------------------------------- Burning Skeleton Mask
BONE, BONE_LO, BONE_HI = '#f1e8d2', '#a896b8', '#ffffff'
GHOST, GHOST_LO, GHOST_HI, GHOST_CORE = '#3fd070', '#177a6a', '#9dff8a', '#efffd0'


def skull():
    a = Art('skl')
    flames = 'M56 126C34 104 36 74 54 54C56 68 64 74 73 71C62 48 72 24 94 12C91 30 101 42 114 42C112 24 122 8 142 2C136 20 146 32 158 40C160 28 170 20 184 18C178 34 190 46 200 60C216 80 222 104 208 128Z'
    back = a.cel(flames, GHOST, fill('M178 14C182 50 206 76 190 130L230 130L230 14Z', GHOST_LO)
                 + fill('M66 124C52 104 54 88 62 78C68 88 78 90 86 84C78 62 84 46 92 38C94 56 106 64 122 60C122 44 128 32 134 26C136 46 148 54 162 58C164 50 170 44 174 40C176 58 192 72 194 92C196 108 192 118 188 126Z', GHOST_HI)
                 + fill('M82 120C74 100 80 92 86 86C94 94 104 88 104 74C116 84 134 80 138 66C146 78 160 84 168 78C172 92 176 104 170 120Z', GHOST_CORE))
    d = 'M51 140C49 96 84 68 130 67C178 67 213 98 212 142C211 158 206 168 199 174L198 198C176 214 124 216 101 203L96 183C68 178 53 162 51 140Z'
    bone = a.cel(d, BONE, fill('M48 158C80 182 104 172 128 184C160 192 196 174 196 78L240 78L240 230L48 230Z', BONE_LO)
                 + line('M70 122C74 104 86 92 104 86', 10, BONE_HI))
    crack = line('M96 69L104 84L95 95L108 107L103 117', 5) + line('M95 95L84 99', 4) + line('M190 88L184 100L192 108', 4)
    grin = a.cel('M104 180C128 188 176 188 203 176C206 184 204 192 199 199C176 209 130 210 108 200C103 194 102 187 104 180Z', '#fffaf0',
                 fill('M100 196C130 204 176 204 206 190L206 214L100 214Z', '#cdbfd0') + line('M121 180L123 212M138 182L139 212M155 183L155 212M172 182L171 212M188 178L186 212', 4.5) + line('M103 192C130 199 176 199 204 187', 4), 5.5)
    nose = fill('M156 157C162 162 167 169 166 175C162 177 159 176 156 172C153 176 149 177 146 174C146 167 150 161 156 157Z', INK)
    socket = lambda x, y, rx, ry: fill(ellipse(x, y, rx, ry), INK) + line(f'M{x - rx * .7:.1f} {y + ry * .75:.1f}Q{x} {y + ry * 1.12:.1f} {x + rx * .7:.1f} {y + ry * .75:.1f}', 3, GHOST_LO)
    glow = lambda x, y, r: fill(ellipse(x, y, r * 1.55, r * 1.6), GHOST_LO) + fill(ellipse(x, y, r * 1.15, r * 1.2), GHOST) + fill(ellipse(x, y, r * .72, r * .78), GHOST_CORE)
    ridge = lambda d, hi: a.cel(d, BONE, line(hi, 5, BONE_HI), 5)
    licks = [(38, 112, 1.1), (224, 96, 1.1), (70, 40, 1.2), (204, 36, 1.1), (118, 22, 1.2)]
    body = '\n'.join([
        '<g id="costume_back"><!-- ghost flames behind the skull -->', back, '</g>',
        '<g id="costume_front"><!-- skull, crack, sockets, grin -->', bone, crack, socket(122, 144, 26, 26), socket(174, 142, 18, 24), nose, grin,
        '<g id="mask_glow">', glow(126, 147, 10), glow(176, 145, 8), '</g>',
        '<g id="mask_brows" data-pivot="152,136" data-fixed="1">',
        ridge('M90 118C108 106 134 112 153 134L149 145C132 130 112 126 92 131Z', 'M100 119C114 114 130 119 141 128'),
        ridge('M158 145L159 133C168 118 184 110 202 114L202 126C184 126 170 134 158 145Z', 'M167 130C174 123 184 119 194 119'),
        '</g>', '<g id="mask_embers">', *[flamelet(x, y, s, (GHOST, GHOST_CORE, GHOST_LO)) for x, y, s in licks], '</g>', '</g>'])
    mask('mask-burning-skull.svg', 'Burning skeleton mask', 'mask_brows stay on whatever the face does (data-fixed), mask_glow pulses and each child of mask_embers (green flames) floats up.', 'ears brows snout markings', a, body)


# ---------------------------------------------------------------- Wooden Staff
def staff():
    a = Art('stf')
    pole = 'M38 184C52 158 78 136 92 108C106 82 86 58 104 34C122 10 164 12 176 42C184 66 168 88 146 86'
    knots = line('M62 152L48 146M100 92L116 96', 20) + line('M62 152L48 146M100 92L116 96', 9, '#a8683c')
    wood = (knots + line(pole, 31) + line(pole, 17, '#a8683c') + line('M44 184C58 160 84 138 98 112C112 86 94 62 110 40C126 20 158 22 170 46C176 64 166 80 146 82', 6, '#6a3a4a')
            + line('M50 158C60 146 72 134 80 122M90 74C88 60 92 48 100 38C108 28 120 24 132 24', 4.5, '#e3a566'))
    glow = ''.join(fill(ellipse(138, 56, r, r), '#8dff6a', f' fill-opacity="{o}"') for r, o in [(38, .22), (28, .3)])
    gem = a.cel('M138 26L156 46L150 74L134 86L120 70L120 44Z', '#4fe05a', fill('M138 26L162 46L152 78L134 90L140 56Z', '#1f9a5c') + fill('M138 26L120 44L128 52L140 56Z', '#d6ffb0') + line('M140 56L134 84M140 56L156 46M140 56L120 48', 3, '#1a6a52'), 7)
    twine = ''.join(line(f'M{x} {y}L{x + 25} {y + 12}', 13) for x, y in [(66, 118), (59, 130), (52, 142)]) + ''.join(line(f'M{x} {y}L{x + 25} {y + 12}', 6.5, '#f2ddb0') for x, y in [(66, 118), (59, 130), (52, 142)]) + line('M88 140L100 154', 9) + line('M88 140L100 154', 4, '#f2ddb0')

    def leaf(x0, y0, x1, y1, w, bend):
        return a.cel(blade(x0, y0, x1, y1, w, bend), '#7cc643', fill(blade(x0, y0, x1, y1 + 14, w, bend + 8), '#3f8a4c') + line(f'M{x0} {y0}L{x0 + (x1 - x0) * .75:.0f} {y0 + (y1 - y0) * .75:.0f}', 3.5, '#d5f28a'), 6)
    leaves = leaf(96, 70, 48, 48, 15, -4) + leaf(98, 82, 52, 92, 13, 4) + leaf(114, 100, 162, 116, 15, -5) + leaf(168, 82, 190, 112, 10, 3)
    spores = ''.join(fill(ellipse(x, y, r, r), '#c8ff8a') + line(ellipse(x, y, r, r), 3.5, '#2f8a4c') for x, y, r in [(26, 112, 6), (72, 22, 5), (128, 140, 6.5), (184, 146, 5), (152, 172, 4.5)])
    picture('artifacts/wooden_staff.svg', 'Wooden Staff', a, glow + wood + twine + gem + leaves + spores)


# ---------------------------------------------------------------- Lantern
def lantern():
    a = Art('lnt')
    rays = ''.join(f'<path d="M-9 -58L0 -98L9 -58Z" transform="translate(100 112) rotate({r})" fill="#8fdcff" fill-opacity=".75"/>' for r in (-122, -90, -58, 58, 90, 122))
    halo = ''.join(fill(ellipse(100, 112, r, r), '#6fc8ff', f' fill-opacity="{o}"') for r, o in [(84, .22), (68, .25)])
    ring = line('M76 42C66 4 134 4 124 42', 18) + line('M76 42C66 4 134 4 124 42', 7, GOLD) + line('M80 26C83 18 90 14 98 14', 3.5, GOLD_HI)
    glass = a.cel('M62 74H138L148 150H52Z', '#234a8c', fill('M118 70H160V156H112C120 128 122 98 118 70Z', '#1a2f66') + fill(ellipse(98, 124, 34, 38), '#2f7fd8'), 8)
    flame = a.cel('M104 78C107 94 126 104 124 124C122 142 112 148 99 148C84 148 74 138 75 122C76 110 86 106 86 94C94 98 96 102 97 106C104 98 106 88 104 78Z', '#4fc0ff',
                  fill('M112 92C124 110 120 134 100 150H134V92Z', '#2f86e8') + fill('M101 104C104 114 113 118 112 129C111 138 106 142 99 142C91 142 86 136 87 128C88 120 97 116 101 104Z', '#e9fbff'), 6)
    flame += fill(ellipse(93, 129, 3.2, 4.6), INK) + fill(ellipse(106, 129, 3.2, 4.6), INK)
    bars = line('M64 76L56 150M136 76L144 150', 17) + line('M64 76L56 150', 7, GOLD) + line('M136 76L144 150', 7, GOLD_LO) + line('M76 88L72 116', 5, '#bfeaff')
    roof = a.cel('M100 32C126 34 146 50 154 70Q155 80 146 80H54Q45 80 46 70C54 50 74 34 100 32Z', GOLD, fill('M112 26C130 46 132 64 124 90H170V26Z', GOLD_LO) + line('M66 62C71 53 79 47 88 44', 7, GOLD_HI), 8)
    base = a.cel('M50 146H150Q158 146 158 154L162 176Q162 186 152 186H48Q38 186 38 176L42 154Q42 146 50 146Z', GOLD, fill('M120 140C128 156 126 172 114 192H172V140Z', GOLD_LO) + fill('M36 172H166V192H36Z', '#b34a30', ' fill-opacity=".55"') + line('M54 158H84', 6, GOLD_HI), 8)
    picture('artifacts/spirit_lantern.svg', 'Lantern', a, halo + rays + ring + glass + flame + bars + roof + base)


# ---------------------------------------------------------------- Phoenix badge (HUD, 64 x 64)
def badge():
    a = Art('phb')
    bird = 'M32 60C25 54 24 48 27 42C16 44 6 36 3 20C10 24 15 24 18 22C13 18 11 12 12 5C18 14 25 18 28 24C27 16 29 10 35 6C41 5 45 9 45 13L53 17L44 20C42 24 41 26 41 28C46 24 50 20 58 12C62 28 54 42 39 43C41 48 39 54 32 60Z'
    body = a.cel(bird, FIRE_HI, fill('M38 4C44 22 42 34 30 44C36 48 36 54 32 64L64 64L64 4Z', FIRE) + fill('M27 30C32 28 37 30 37 35C37 40 33 42 30 41C27 38 26 34 27 30Z', '#fff0a6'), 4.5)
    picture('phoenix-badge.svg', 'Rebirth is ready', a, body + fill(ellipse(38, 13, 2.3, 2.6), INK), 64)


if __name__ == '__main__':
    phoenix(); skull(); staff(); lantern(); badge()
