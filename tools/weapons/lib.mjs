/**
 * Small drawing kit for the weapon SVGs. Every weapon is drawn lying flat, pointing right, with its grip at (0,0).
 * The icon is then tilted to -35 degrees and centred; the in-match version stays flat, so the game only has to rotate it.
 */
export const INK = '#2a1a2e';
export const TILT = -35;

export class Art {
  /** match: the small in-battle version (thicker outlines, no fine details) */
  constructor(id, match) { this.id = id; this.match = match; this.defs = []; this.out = []; this.n = 0; }
  uid(kind) { return `${this.id}-${kind}${this.n++}`; }
  add(s) { this.out.push(s); return this; }
  /** Straight gradient, light at the top edge. */
  grad(stops, dir = [0, 0, 0, 1]) {
    if (typeof stops === 'string') return stops;
    const id = this.uid('g');
    this.defs.push(`<linearGradient id="${id}" x1="${dir[0]}" y1="${dir[1]}" x2="${dir[2]}" y2="${dir[3]}">${stops.map((c, i) => `<stop offset="${(i / (stops.length - 1)).toFixed(2)}" stop-color="${c}"/>`).join('')}</linearGradient>`);
    return `url(#${id})`;
  }
  /** Soft round light. */
  glow(cx, cy, r, color, opacity = 0.75) {
    const id = this.uid('r');
    this.defs.push(`<radialGradient id="${id}"><stop offset="0" stop-color="${color}" stop-opacity="${opacity}"/><stop offset=".45" stop-color="${color}" stop-opacity="${(opacity * 0.45).toFixed(2)}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`);
    return this.add(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})"/>`);
  }
  /** One outlined part: gradient, hard shadow shapes, then white strips along the lit edge. */
  part(d, fill, { shade = [], shadeColor, light = [], lightColor = '#fff', lightWidth = 5, line = 6, dir } = {}) {
    const w = this.match ? line * 1.55 : line;
    this.add(`<path d="${d}" fill="${this.grad(fill, dir)}"/>`);
    if (shade.length || light.length) {
      const id = this.uid('c');
      this.defs.push(`<clipPath id="${id}"><path d="${d}"/></clipPath>`);
      this.add(`<g clip-path="url(#${id})">${shade.map((s) => `<path d="${s}" fill="${shadeColor}"/>`).join('')}${light.map((l) => `<path d="${l}" fill="none" stroke="${lightColor}" stroke-width="${lightWidth}" opacity=".9"/>`).join('')}</g>`);
    }
    return this.add(`<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w.toFixed(1)}"/>`);
  }
  line(d, color, width) { return this.add(`<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}"/>`); }
  /** Fine detail: left out of the in-match version. */
  detail(fn) { if (!this.match) fn(this); return this; }
  /** A named group the game can animate on its own. */
  group(name, fn, attrs = '') { this.add(`<g id="${this.id}-${name}" data-part="${name}"${attrs ? ' ' + attrs : ''}>`); fn(this); return this.add('</g>'); }
  rivet(x, y, r = 6, colors = ['#ffe9a0', '#d08a2c']) {
    const c = `M${x - r} ${y}A${r} ${r} 0 1 1 ${x + r} ${y}A${r} ${r} 0 1 1 ${x - r} ${y}Z`;
    this.part(c, colors, { line: 4 });
    return this.add(`<circle cx="${x - r * 0.25}" cy="${y - r * 0.35}" r="${(r * 0.3).toFixed(1)}" fill="#fff"/>`);
  }
}

/**
 * `box`: the drawing's outline box when tilted, as {x, y, w, h} around the grip.
 * `size`: how long it is in a match compared with the other weapons (1 when left out).
 * `thrown`: the thing itself leaves the hand when it is used.
 * `level`: held upright instead of being turned to the aim.
 * `muzzle`: where shots leave the barrel, `tip`: the far end of a melee weapon, both measured from the grip.
 */
export function icon(art, meta, box) {
  const S = 256, pad = 9, k = Math.min((S - pad * 2) / box.w, (S - pad * 2) / box.h);
  const px = S / 2 - (box.x + box.w / 2) * k, py = S / 2 - (box.y + box.h / 2) * k;
  return head(art, meta, '0 0 256 256', `${px.toFixed(1)},${py.toFixed(1)}`, TILT)
    + `<g transform="translate(${px.toFixed(1)} ${py.toFixed(1)}) scale(${k.toFixed(4)}) rotate(${TILT})">\n${art.out.join('\n')}\n</g>\n</svg>\n`;
}
export function matchIcon(art, meta, box) {
  const b = [box.x - 4, box.y - 4, box.w + 8, box.h + 8].map((v) => Math.round(v));
  return head(art, meta, b.join(' '), '0,0', 0) + art.out.join('\n') + '\n</svg>\n';
}
function head(art, m, viewBox, pivot, angle) {
  const end = m.shot ? `data-length="${m.shot}"` : m.muzzle ? `data-muzzle="${m.muzzle}"` : `data-tip="${m.tip}"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" stroke-linejoin="round" stroke-linecap="round" data-weapon="${art.id}" data-tier="${m.tier}" data-pivot="${pivot}" data-angle="${angle}" ${end}${m.size ? ` data-size="${m.size}"` : ''}${m.thrown ? ' data-thrown="1"' : ''}${m.level ? ' data-level="1"' : ''}>
<title>${m.name}</title>
<defs>${art.defs.join('')}</defs>
`;
}
