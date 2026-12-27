/**
 * The five treasure chests as real 3D boxes, drawn as SVG in the menu's 2.5D style: a 3/4 view with the front, the right side
 * and the curved lid going back, lit from the top left (lid brightest, front medium, side darkest). `lid` is how far the lid
 * has swung open on its back hinge, so the opening animation shows the inside of the lid and of the chest.
 * Units: x = width, y = up, z = depth away from the viewer; the chest stands on y = 0, centred on (0, 0).
 */
import type { ChestId } from '../data/chestSettings';

type V = readonly [number, number, number];
type P2 = readonly [number, number];
export const INK = '#2a1a2e';

// ---- camera and light ----
const YAW = 0.5, PITCH = 0.42, FAR = 1100;
const CY = Math.cos(YAW), SY = Math.sin(YAW), CP = Math.cos(PITCH), SP = Math.sin(PITCH);
/** Turned with the chest, but not yet flattened. */
const turn = ([x, y, z]: V): V => [x * CY + z * SY, y, -x * SY + z * CY];
export function project(p: V): P2 {
  const [x, y, z] = turn(p), k = FAR / (FAR + z * CP - y * SP);
  return [x * k, -(y * CP + z * SP) * k];
}
const LIGHT: V = [-0.5, 0.76, -0.42];
/** Outward normal of a face whose points run anticlockwise seen from outside (depth grows away from the viewer). */
const cross = (a: V, b: V, c: V): V => {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n: V = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
  return [-n[0] / l, -n[1] / l, -n[2] / l];
};
const lightOn = (normal: V): number => { const n = turn(normal); return n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]; };

// ---- colours ----
/** light, middle and dark of a material */
export type Mat = readonly [string, string, string];
const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const mix = (a: string, b: string, t: number): string => { const A = rgb(a), B = rgb(b); return `#${A.map((v, i) => Math.round(v + (B[i] - v) * Math.max(0, Math.min(1, t))).toString(16).padStart(2, '0')).join('')}`; };
/** Light on a face from about -0.4 (side) to 1 (lid top). */
const shade = (m: Mat, l: number): string => (l > 0.55 ? mix(m[1], m[0], (l - 0.55) / 0.38) : mix(m[2], m[1], (l + 0.3) / 0.85));

// ---- drawing ----
const n1 = (v: number) => v.toFixed(1);
export const path2 = (p: readonly P2[], close = true): string => `M${p.map(([x, y]) => `${n1(x)} ${n1(y)}`).join('L')}${close ? 'Z' : ''}`;
const path = (p: readonly V[], close = true) => path2(p.map(project), close);
const draw = (d: string, fill: string, w = 0, stroke = INK, extra = '') => `<path d="${d}" fill="${fill}"${w ? ` stroke="${stroke}" stroke-width="${w}"` : ''}${extra}/>`;
const line = (p: readonly V[], w: number, stroke = INK, extra = '') => draw(path(p, false), 'none', w, stroke, extra);
/** True when a face (points anticlockwise seen from outside) looks at the camera. */
function faces(p: readonly V[]): boolean {
  let a = 0;
  const q = p.map(project);
  for (let i = 0; i < q.length; i++) { const [x1, y1] = q[i], [x2, y2] = q[(i + 1) % q.length]; a += x1 * y2 - x2 * y1; }
  return a < 0;
}
function hull(points: readonly P2[]): P2[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: P2[]) => { const o: P2[] = []; for (const c of list) { while (o.length > 1) { const a = o[o.length - 2], b = o[o.length - 1]; if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0) break; o.pop(); } o.push(c); } o.pop(); return o; };
  return [...half(p), ...half(p.reverse())];
}

class Art {
  private defs = ''; private n = 0; private id: string;
  constructor(id: string) { this.id = id; }
  /** Straight gradient between two points of the drawing. */
  grad(a: string, b: string, from: P2, to: P2): string {
    const id = `${this.id}g${this.n++}`;
    this.defs += `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${n1(from[0])}" y1="${n1(from[1])}" x2="${n1(to[0])}" y2="${n1(to[1])}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
    return `url(#${id})`;
  }
  clip(d: string, inner: string): string {
    const id = `${this.id}c${this.n++}`;
    this.defs += `<clipPath id="${id}"><path d="${d}"/></clipPath>`;
    return `<g clip-path="url(#${id})">${inner}</g>`;
  }
  /** A flat face with a soft gradient, lit for its direction. */
  face(p: readonly V[], m: Mat, w: number, soft = 0.16): string {
    const l = lightOn(cross(p[0], p[1], p[2])), q = p.map(project);
    const top = q.reduce((a, b) => (b[1] < a[1] ? b : a)), low = q.reduce((a, b) => (b[1] > a[1] ? b : a));
    return draw(path2(q), this.grad(shade(m, l + soft), shade(m, l - soft), top, low), w);
  }
  finish(body: string): string { return `<defs>${this.defs}</defs>${body}`; }
}

// ---- the designs ----
interface Look {
  W: number; H: number; D: number; /** height of the lid's curve */ dome: number;
  body: Mat; trim: Mat; inside: Mat; /** light from inside when it opens */ glow: string;
  planks?: boolean; /** straps over lid and body, as shares of the width */ straps: number[]; strapW: number; frame: number; spikes?: boolean;
  lock: 'iron' | 'steel' | 'gold' | 'skull' | 'gem'; horns?: boolean; crest?: boolean; cracks?: boolean; diamonds?: boolean;
}
const LOOKS: Record<ChestId, Look> = {
  common: { W: 150, H: 66, D: 98, dome: 42, body: ['#dd9b58', '#ae6a3c', '#653648'], trim: ['#c9cee0', '#8186a3', '#454763'], inside: ['#8a5038', '#5a3034', '#38203a'], glow: '#ffd76a', planks: true, straps: [0.22, 0.78], strapW: 17, frame: 0, lock: 'iron' },
  rare: { W: 152, H: 70, D: 100, dome: 44, body: ['#79b6f2', '#3f74cf', '#283a86'], trim: ['#ffffff', '#b9c8e6', '#61709f'], inside: ['#3b4f9c', '#2a3472', '#1d2150'], glow: '#7ad4ff', straps: [0.5], strapW: 30, frame: 13, lock: 'steel', diamonds: true },
  epic: { W: 158, H: 74, D: 102, dome: 50, body: ['#bd72f4', '#7f3ccb', '#46207f'], trim: ['#fff09a', '#f2b233', '#a65a2a'], inside: ['#6a2fa8', '#431d78', '#2c1452'], glow: '#ffc93c', straps: [0.24, 0.76], strapW: 15, frame: 13, lock: 'gold', crest: true },
  boss: { W: 158, H: 74, D: 102, dome: 46, body: ['#6d5a78', '#43334f', '#241a31'], trim: ['#a9a3bd', '#666078', '#363145'], inside: ['#5a1a2c', '#3a1024', '#220a1a'], glow: '#ff4a3a', straps: [0.2, 0.8], strapW: 19, frame: 11, spikes: true, lock: 'skull', horns: true, cracks: true },
  coop: { W: 152, H: 70, D: 100, dome: 46, body: ['#6fe6cf', '#22a596', '#125a68'], trim: ['#fff3cf', '#e3bd76', '#93603f'], inside: ['#1c7a78', '#12525c', '#0c3444'], glow: '#6affd8', straps: [], strapW: 0, frame: 14, lock: 'gem' },
};
export const chestGlow = (id: ChestId): string => LOOKS[id].glow;
/** Where the keyhole is in the drawing (same units as the SVG). */
export const keyholeAt = (id: ChestId): P2 => { const k = LOOKS[id]; return project([0, k.H - 17, -k.D / 2 - 10]); };
export const mouthAt = (id: ChestId): P2 => project([0, LOOKS[id].H + 6, 0]);

const OUT = 5.5, IN = 3.2, LIP = 13, ARC = 16;
let serial = 0;

/** The chest's SVG content. `lid` 0 = shut, 1 = wide open. `rim` = strength of the torchlight on its edges. */
export function chestSvg(id: ChestId, lid = 0, rim = 1): string {
  const k = LOOKS[id], art = new Art(`ch${serial++}-`), hw = k.W / 2, hd = k.D / 2, open = Math.max(0, lid) * 1.95;
  const cs = Math.cos(open), sn = Math.sin(open);
  /** A point of the lid (given shut) after the swing around the hinge at the back. */
  const swing = ([x, y, z]: V): V => { const u = hd - z, v = y - k.H; return [x, k.H + u * sn + v * cs, hd - (u * cs - v * sn)]; };
  // the lid's side view, front to back; `r` pushes it outwards
  const profile = (r = 0): P2[] => {
    const o: P2[] = [[-hd - r, k.H]];
    for (let i = 0; i <= ARC; i++) { const a = (Math.PI * i) / ARC; o.push([-Math.cos(a) * (hd + r), k.H + LIP + Math.sin(a) * (k.dome + r)]); }
    o.push([hd + r, k.H]);
    return o;
  };
  const at = (x: number, [z, y]: P2): V => swing([x, y, z]);

  // ------------------------------------------------ lid
  /** The part of the lid's curve between two x, as strips that follow the light. */
  const ribbon = (x0: number, x1: number, m: Mat, r: number, w: number): string => {
    const p = profile(r), seen: number[] = [];
    let o = '';
    for (let i = 0; i < p.length - 1; i++) {
      const q = [at(x0, p[i]), at(x1, p[i]), at(x1, p[i + 1]), at(x0, p[i + 1])];
      if (!faces(q)) continue;
      seen.push(i);
      const c = shade(m, lightOn(cross(q[0], q[1], q[2])) + 0.04);
      o += draw(path(q), c, 1, c);
    }
    if (!seen.length) return '';
    const a = seen[0], b = seen[seen.length - 1] + 1, run = p.slice(a, b + 1);
    return o + (w ? draw(path([...run.map((q) => at(x0, q)), ...run.reverse().map((q) => at(x1, q))]), 'none', w) : '');
  };
  /** The D-shaped end of the lid, on the right (or the left, when it shows). */
  const lidEnd = (side: 1 | -1): string => {
    const x = side * hw, p = profile(), ring = side < 0 ? p : [...p].reverse(), q = ring.map((v) => at(x, v));
    if (!faces(q)) return '';
    let o = art.face(q, k.body, 0, 0.1);
    if (k.planks) o += art.clip(path(q), line([at(x, [-hd, k.H + LIP]), at(x, [hd, k.H + LIP])], IN) + line([at(x, [-hd, k.H + LIP + 22]), at(x, [hd, k.H + LIP + 22])], IN));
    if (k.frame) {
      const s = (hd - k.frame) / hd, inner = ring.map(([z, y]): P2 => [z * s, k.H + k.frame * 0.8 + (y - k.H) * (s - 0.08)]).map((v) => at(x, v));
      o += art.face(q, k.trim, 0, 0.1) + art.face(inner, k.body, IN, 0.1);
    }
    return o + draw(path(q), 'none', OUT);
  };
  const lidArt = (): string => {
    const p = profile(), all = [...p.map((q) => at(-hw, q)), ...p.map((q) => at(hw, q))].map(project);
    let o = draw(path2(hull(all)), k.body[2], OUT);
    o += ribbon(-hw, hw, k.body, 0, 0);
    if (k.planks) for (const i of [2, 5, 8, 11, 14]) { const e = [at(-hw, p[i]), at(hw, p[i])]; if (faces([at(-hw, p[i]), at(hw, p[i]), at(hw, p[i + 1]), at(-hw, p[i + 1])])) o += line(e, IN, INK, ' stroke-opacity=".75"'); }
    if (open < 1.2) { // a cel glint along the curve
      const g = [6, 7].map((i) => p[i]);
      o += draw(path([at(-hw + 12, g[0]), at(hw * 0.35, g[0]), at(hw * 0.3, g[1]), at(-hw + 14, g[1])]), '#ffffff', 0, INK, ' fill-opacity=".34"');
    }
    if (k.cracks) o += art.clip(path2(hull(all)), crack([[-34, 9], [-20, 7], [-26, 6], [-6, 4]], (x, i) => at(x, p[i])) + crack([[12, 10], [22, 8], [16, 7], [34, 5]], (x, i) => at(x, p[i])));
    if (k.frame) o += ribbon(-hw, -hw + k.frame, k.trim, 0.5, IN) + ribbon(hw - k.frame, hw, k.trim, 0.5, IN) + lipTrim();
    for (const s of k.straps) { const x = -hw + s * k.W; o += ribbon(x - k.strapW / 2 + 3, x + k.strapW / 2 + 3, [k.trim[2], k.trim[2], k.trim[2]], 1, IN) + ribbon(x - k.strapW / 2, x + k.strapW / 2, k.trim, 3, IN) + lidRivets(x); }
    if (!k.frame) o += lipTrim();
    o += lidEnd(1) + lidEnd(-1);
    // the open underside: rim of the lid, then the hollow inside it
    const t = 9, rimQ: V[] = [[-hw, k.H, -hd], [-hw, k.H, hd], [hw, k.H, hd], [hw, k.H, -hd]].map((v) => swing(v as unknown as V));
    if (open > 0.02 && faces(rimQ)) {
      const hole: V[] = [[-hw + t, k.H, -hd + t], [-hw + t, k.H, hd - t], [hw - t, k.H, hd - t], [hw - t, k.H, -hd + t]].map((v) => swing(v as unknown as V));
      const inner = profile(-t).map(([z, y]): P2 => [z, y]);
      let inn = '';
      for (let i = 0; i < inner.length - 1; i++) {
        const q = [at(-hw + t, inner[i]), at(-hw + t, inner[i + 1]), at(hw - t, inner[i + 1]), at(hw - t, inner[i])];
        const c = mix(shade(k.inside, lightOn(cross(q[0], q[1], q[2])) + 0.25), k.glow, 0.12 + 0.36 * Math.min(1, open) * (1 - i / inner.length));
        inn += draw(path(q), c, 1, c);
      }
      const endL = inner.map((q) => at(-hw + t, q));
      inn += draw(path(endL), mix(k.inside[1], k.glow, 0.22), IN);
      for (const x of k.straps.length ? k.straps : [0.33, 0.67]) inn += line(inner.map((q) => at(-hw + x * k.W, q)), 4, mix(k.inside[2], k.glow, 0.1));
      o += art.face(rimQ, k.frame ? k.trim : k.body, OUT) + draw(path(hole), k.inside[2]) + art.clip(path(hole), inn) + draw(path(hole), 'none', 4);
    }
    return o + draw(path2(hull(all)), 'none', OUT);
  };
  function lipTrim(): string {
    const q = [at(-hw, [-hd - 0.5, k.H]), at(hw, [-hd - 0.5, k.H]), at(hw, [-hd - 0.5, k.H + LIP]), at(-hw, [-hd - 0.5, k.H + LIP])];
    if (!faces(q)) return '';
    return art.face(q, k.planks ? k.body : k.trim, IN);
  }
  function lidRivets(x: number): string {
    const p = profile(4);
    return [3, 6, 9].map((i) => { const a = at(x, p[i]), q = [at(x - 5, p[i]), at(x + 5, p[i]), at(x + 5, p[i + 1])]; return faces([at(x - 5, p[i]), at(x + 5, p[i]), at(x + 5, p[i + 1]), at(x - 5, p[i + 1])]) ? (k.spikes ? spike(a, cross(q[0], q[1], q[2])) : dot(a)) : ''; }).join('');
  }
  function dot(p: V, r = 3.6): string { const [x, y] = project(p); return `<circle cx="${n1(x)}" cy="${n1(y)}" r="${r}" fill="${k.trim[0]}" stroke="${INK}" stroke-width="2.4"/>`; }
  function spike(p: V, n: V, len = 13): string {
    const a = project(p), b = project([p[0] + n[0] * len, p[1] + n[1] * len, p[2] + n[2] * len]);
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, sx = (-dy / l) * 5.5, sy = (dx / l) * 5.5;
    if (l < 4) return dot(p, 4);
    return draw(path2([[a[0] + sx, a[1] + sy], b, [a[0] - sx, a[1] - sy]]), '#d9d4e6', 2.8);
  }
  /** A glowing crack (Boss): dark red with a hot core. */
  function crack(pts: P2[], to: (a: number, b: number) => V): string { const q = pts.map(([a, b]) => to(a, b)); return line(q, 7, '#1c0f20') + line(q, 3.4, '#ff5a3a'); }

  // ------------------------------------------------ body
  const F = (x0: number, y0: number, x1: number, y1: number, off = 0): V[] => [[x0, y0, -hd - off], [x1, y0, -hd - off], [x1, y1, -hd - off], [x0, y1, -hd - off]];
  const S = (z0: number, y0: number, z1: number, y1: number, off = 0): V[] => [[hw + off, y0, z0], [hw + off, y0, z1], [hw + off, y1, z1], [hw + off, y1, z0]];
  const bodyArt = (): string => {
    let o = art.face(S(-hd, 0, hd, k.H), k.body, OUT) + art.face(F(-hw, 0, hw, k.H), k.body, OUT);
    if (k.planks) {
      for (const y of [22, 44]) o += line([[-hw, y, -hd], [hw, y, -hd], [hw, y, hd]], IN);
      for (const [x, y, l] of [[-58, 33, 16], [-14, 12, 22], [26, 55, 18], [44, 33, 12]] as const) o += line([[x, y, -hd], [x + l, y, -hd]], 2.6, k.body[2], ' stroke-opacity=".7"');
      o += line([[hw, 33, -10], [hw, 33, 14]], 2.6, INK, ' stroke-opacity=".5"') + line([[-hw + 6, 62, -hd], [-hw + 22, 62, -hd]], 3, k.body[0], ' stroke-opacity=".9"');
    }
    if (k.diamonds) for (const x of [-46, 46]) o += art.face([[x, 16, -hd], [x + 13, 35, -hd], [x, 54, -hd], [x - 13, 35, -hd]], [k.body[0], mix(k.body[0], '#ffffff', 0.35), k.body[1]], IN);
    if (k.diamonds) o += art.face([[hw, 16, 0], [hw, 35, 15], [hw, 54, 0], [hw, 35, -15]], [k.body[0], k.body[1], mix(k.body[1], k.body[2], 0.35)], IN);
    if (k.cracks) o += crack([[-58, 60], [-50, 44], [-56, 34], [-40, 16]], (x, y) => [x, y, -hd]) + crack([[34, 14], [44, 28], [38, 38], [54, 56]], (x, y) => [x, y, -hd]) + crack([[-20, 58], [-6, 40], [-14, 28], [6, 12]], (z, y) => [hw, y, z]);
    const f = k.frame;
    if (f) {
      // frame on the side first, then on the front, so the corner belongs to both
      o += art.face(S(-hd, 0, hd, f), k.trim, IN) + art.face(S(-hd, k.H - f, hd, k.H), k.trim, IN) + art.face(S(hd - f, 0, hd, k.H), k.trim, IN) + art.face(S(-hd, 0, -hd + f, k.H), k.trim, IN);
      o += art.face(F(-hw, 0, hw, f), k.trim, IN) + art.face(F(-hw, k.H - f, hw, k.H), k.trim, IN) + art.face(F(-hw, 0, -hw + f, k.H), k.trim, IN) + art.face(F(hw - f, 0, hw, k.H), k.trim, IN);
      for (const x of [-hw + f / 2, hw - f / 2]) for (const y of [f / 2, k.H - f / 2]) o += dot([x, y, -hd]);
      for (const z of [-hd + f / 2, hd - f / 2]) for (const y of [f / 2, k.H - f / 2]) o += dot([hw, y, z], 3);
    } else {
      // iron corners that fold around the edge
      const c = 20;
      o += art.face([[hw, 0, -hd], [hw, 0, -hd + c], [hw, c, -hd]], k.trim, IN) + art.face([[hw - c, 0, -hd], [hw, 0, -hd], [hw, c, -hd]], k.trim, IN) + art.face([[-hw, 0, -hd], [-hw + c, 0, -hd], [-hw, c, -hd]], k.trim, IN) + art.face([[hw, 0, hd - c], [hw, 0, hd], [hw, c, hd]], k.trim, IN);
      // a band around the middle of the side, continuing the straps
      o += art.face(S(-8, 0, 9, k.H), k.trim, IN) + dot([hw, 12, 0], 3) + dot([hw, k.H - 12, 0], 3);
    }
    for (const s of k.straps) {
      if (k.lock === 'steel' && s === 0.5) continue;
      const x = -hw + s * k.W, w = k.strapW / 2;
      o += draw(path(F(x - w + 3, 0, x + w + 4, k.H)), k.trim[2], IN) + art.face(F(x - w, 0, x + w, k.H, 2.5), k.trim, IN) + (k.spikes ? spike([x, 20, -hd - 2], [0, 0.25, -1], 22) + spike([x, 54, -hd - 2], [0, 0.25, -1], 22) : dot([x, 14, -hd - 3]) + dot([x, k.H - 14, -hd - 3]));
    }
    // outline, and the dark line where lid and body meet
    return o + draw(path(S(-hd, 0, hd, k.H)), 'none', OUT) + draw(path(F(-hw, 0, hw, k.H)), 'none', OUT);
  };
  /** Torchlight from both walls: warm lines just inside the edges that face the torches. */
  const rims = (): string => {
    if (!rim) return '';
    const e = 4.5, warm = (p: V[], o: number, w = 3.6) => line(p, w, '#ffb04a', ` stroke-opacity="${(o * rim).toFixed(2)}"`);
    let o = warm([[hw, 5, hd - e], [hw, k.H - 5, hd - e]], 1, 4.2) + warm([[-hw + e, 5, -hd], [-hw + e, k.H - 5, -hd]], 0.8);
    if (!open) {
      const p = profile(-4), n = p.length;
      o += warm(p.slice(Math.floor(n / 2) + 1, n - 1).map((q) => at(hw, q)), 1, 4) + warm(p.slice(1, 7).map((q) => at(-hw + 4, q)), 0.8);
    }
    return o;
  };

  // ------------------------------------------------ inside
  const insideArt = (): string => {
    const t = 9, top = (i: number): V[] => [[-hw + i, k.H, -hd + i], [hw - i, k.H, -hd + i], [hw - i, k.H, hd - i], [-hw + i, k.H, hd - i]];
    const hole = path(top(t)), low = k.H * 0.62;
    let inn = art.face([[-hw + t, 0, hd - t], [hw - t, 0, hd - t], [hw - t, k.H, hd - t], [-hw + t, k.H, hd - t]], [mix(k.inside[0], k.glow, 0.7), mix(k.inside[1], k.glow, 0.6), k.inside[2]], 0);
    inn += art.face([[-hw + t, 0, -hd + t], [-hw + t, 0, hd - t], [-hw + t, k.H, hd - t], [-hw + t, k.H, -hd + t]], [k.inside[0], mix(k.inside[1], k.glow, 0.55), mix(k.inside[1], k.glow, 0.45)], IN);
    // the treasure: a bright heap
    const heap: P2[] = [];
    for (let i = 0; i <= 12; i++) { const u = i / 12, [x, y] = project([-hw + t + u * (k.W - 2 * t), low + Math.sin(u * Math.PI) * 20 + (i % 2) * 5, 8]); heap.push([x, y]); }
    inn += draw(path2([...heap, project([hw + 10, -40, 0]), project([-hw - 10, -40, 0])]), art.grad('#fffbe0', k.glow, [0, heap[6][1]], [0, heap[6][1] + 34]), IN, mix(k.glow, INK, 0.4));
    for (const [x, z, r] of [[-42, -8, 9], [-18, 6, 11], [10, -6, 10], [34, 4, 11], [52, -10, 8], [-54, 12, 8]] as const) { const [a, b] = project([x, low + 16, z]); inn += `<ellipse cx="${n1(a)}" cy="${n1(b)}" rx="${r}" ry="${n1(r * 0.72)}" fill="#ffe487" stroke="${mix('#a65a2a', INK, 0.25)}" stroke-width="2.6"/><path d="M${n1(a - r * 0.5)} ${n1(b - r * 0.2)}q${n1(r * 0.3)} ${n1(-r * 0.3)} ${n1(r * 0.7)} ${n1(-r * 0.2)}" fill="none" stroke="#fffbe0" stroke-width="2.4"/>`; }
    return art.face(top(0), k.frame ? k.trim : k.body, OUT) + draw(hole, k.inside[2]) + art.clip(hole, inn) + draw(hole, 'none', 4);
  };

  // ------------------------------------------------ lock, horns, crest
  /** A small box on the front, with its own top and side. */
  const plate = (x0: number, y0: number, x1: number, y1: number, d: number, m: Mat, w = 4): string =>
    art.face([[x1, y0, -hd - d], [x1, y0, -hd], [x1, y1, -hd], [x1, y1, -hd - d]], m, w) + art.face([[x0, y1, -hd - d], [x1, y1, -hd - d], [x1, y1, -hd], [x0, y1, -hd]], m, w) + art.face(F(x0, y0, x1, y1, d), m, w);
  const keyhole = (y: number, off: number): string => { const [x, b] = project([0, y, -hd - off]); return `<path d="M${n1(x - 4.6)} ${n1(b)}a4.6 4.8 0 1 1 9.2 0q-1 3 -1.600 3.400l2.200 9h-10.400l2.200 -9q-1 -.6 -1.600 -3.400z" transform="translate(.4 0)" fill="${INK}"/>`; };
  const lockArt = (): string => {
    const H = k.H;
    /** drawn on the front plane in its own flat units, y up from the lock's middle */
    const flat = (pts: P2[], off: number, cy = H - 17): V[] => pts.map(([a, b]) => [a, cy + b, -hd - off]);
    if (k.lock === 'iron') return plate(-16, H - 34, 16, H - 1, 8, ['#e9ecf6', '#9aa0bb', '#50526f']) + keyhole(H - 15, 8);
    if (k.lock === 'steel') return plate(-20, H - 40, 20, H - 1, 9, ['#ffffff', '#c9d6f0', '#6474a6']) + art.face(flat([[-12, 0], [0, -16], [12, 0], [0, 14]], 9.5), ['#a8e2ff', '#4f9df0', '#2f55b8'], IN) + keyhole(H - 15, 10);
    if (k.lock === 'gold') {
      const s: P2[] = [[-24, 12], [-10, 16], [0, 22], [10, 16], [24, 12], [20, -12], [0, -28], [-20, -12]];
      return draw(path(flat(s, 0).map(([x, y, z]): V => [x + 5, y - 2, z])), k.trim[2], 4) + art.face(flat(s, 9), k.trim, 4) + art.face(flat(s.map(([a, b]): P2 => [a * 0.68, b * 0.66 - 1]), 9.5), ['#e7a6ff', '#a04fe8', '#5c2396'], IN) + keyhole(H - 15, 10);
    }
    if (k.lock === 'gem') {
      const s: P2[] = [[0, 26], [-21, 13], [-21, -13], [0, -27], [21, -13], [21, 13]], g = s.map(([a, b]): P2 => [a * 0.7, b * 0.7]), c: P2[] = [[0, 9], [-7, 4], [-7, -5], [0, -10], [7, -5], [7, 4]];
      const tone = ['#e8fff8', '#c8fbff', '#4fcdf0', '#2482c8', '#38b8e8', '#8ff2ff'];
      let o = draw(path(flat(s, 0).map(([x, y, z]): V => [x + 6, y - 2, z])), k.trim[2], 4) + art.face(flat(s, 9), k.trim, 4);
      for (let i = 0; i < 6; i++) o += draw(path(flat([g[i], g[(i + 1) % 6], c[(i + 1) % 6], c[i]], 12)), tone[i], 1.6, '#1d6a92');
      return o + draw(path(flat(c, 13)), '#d4fbff', 1.6, '#1d6a92') + draw(path(flat(g, 12)), 'none', IN) + keyhole(H - 15, 13);
    }
    // skull lock
    const p = (a: number, b: number, off: number) => project([a, H - 13 + b, -hd - off]);
    const [x, y] = p(0, 0, 12), [sx, sy] = p(4, -2, 0);
    const skull = 'M-25 -5C-27 -29 -14 -37 0 -37C14 -37 27 -29 25 -5C25 4 20 7 15 9L14 20Q0 26 -14 20L-15 9C-20 7 -25 4 -25 -5Z';
    return `<path d="${skull}" transform="translate(${n1(sx + 5)} ${n1(sy + 3)})" fill="#6e6478" stroke="${INK}" stroke-width="4"/><g transform="translate(${n1(x)} ${n1(y)}) skewY(3)"><path d="${skull}" fill="${art.grad('#fff8ea', '#c4b3b0', [-20, -34], [18, 20])}" stroke="${INK}" stroke-width="4.4"/>`
      + `<path d="M8 -36C20 -34 27 -24 25 -5C25 4 20 7 15 9L14 20L5 22L8 6C16 0 18 -20 8 -36Z" fill="#8d7c8c" fill-opacity=".5"/><path d="M-19 -9Q-17 -17 -6 -12Q-3 -2 -11 0Q-20 1 -19 -9ZM19 -9Q17 -17 6 -12Q3 -2 11 0Q20 1 19 -9Z" fill="${INK}"/><circle cx="-11" cy="-6.500" r="3.600" fill="#ff5a3a"/><circle cx="11" cy="-6.500" r="3.600" fill="#ff5a3a"/>`
      + `<path d="M-7 21V14M7 21V14" stroke="${INK}" stroke-width="3"/><path d="M-4.500 6a4.500 4.500 0 1 1 9 0l-1.600 3l2.200 9h-10.200l2.200 -9z" fill="${INK}"/></g>`;
  };
  /** Boss: a curved horn on each end of the lid. Drawn as rings along a curve. */
  const horn = (side: 1 | -1): string => {
    const spine: { p: P2; r: number }[] = [];
    for (let i = 0; i <= 14; i++) {
      const u = i / 14, a = u * 1.75;
      spine.push({ p: project(swing([side * (hw - 6 + Math.sin(a) * 38 + u * 6), k.H + LIP + 14 + (1 - Math.cos(a)) * 46 + u * 6, -8])), r: 13.5 * (1 - u) ** 0.8 + 0.6 });
    }
    const L: P2[] = [], R: P2[] = [];
    spine.forEach(({ p, r }, i) => { const a = spine[Math.max(0, i - 1)].p, b = spine[Math.min(14, i + 1)].p, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; L.push([p[0] + nx * r, p[1] + ny * r]); R.push([p[0] - nx * r, p[1] - ny * r]); });
    const d = path2([...L, ...[...R].reverse()]), from = side > 0 ? L : R;
    let rings = '';
    for (const i of [2, 4, 6, 8]) rings += draw(path2([L[i], R[i]], false), 'none', 3, '#8a6a58');
    return draw(d, art.grad('#fff3d8', '#b98f74', spine[14].p, spine[0].p)) + art.clip(d, draw(path2([...from, ...spine.map((s) => s.p).reverse()]), '#6a4a56', 0, INK, ` fill-opacity="${side > 0 ? 0.5 : 0.28}"`) + rings) + draw(d, 'none', OUT - 0.5);
  };
  /** Epic: a little crown on top of the lid. */
  const crest = (): string => {
    const base = profile(3)[Math.round(ARC / 2) - 1], y = base[1] - 3, z = base[0], w = 24;
    const pts: P2[] = [[-w, 0], [w, 0], [w + 5, 25], [w * 0.5, 13], [0, 32], [-w * 0.5, 13], [-w - 5, 25]];
    const q = pts.map(([a, b]) => swing([a, y + b, z])), back = pts.map(([a, b]) => swing([a, y + b, z + 14]));
    return draw(path(back), k.trim[2], 4) + art.face(q, k.trim, 4) + [[w + 5, 25], [0, 32], [-w - 5, 25]].map(([a, b]) => { const [x, c] = project(swing([a, y + b, z])); return `<circle cx="${n1(x)}" cy="${n1(c)}" r="5" fill="#ff6a8a" stroke="${INK}" stroke-width="2.8"/>`; }).join('') + dot(swing([0, y + 9, z]), 4);
  };

  /** Swung back: horns and crown are behind the lid. */
  const lidBack = () => (k.horns ? horn(-1) + horn(1) : '') + lidArt() + hasp();
  /** The tongue of the lock, on the lid. */
  function hasp(): string {
    if (k.lock === 'skull' || k.lock === 'gem') return '';
    const q = F(-9, k.H - 4, 9, k.H + LIP + 3, 6).map(swing);
    return faces(q) ? art.face(q, k.trim, 3.6) : '';
  }
  const shut = (k.horns ? horn(-1) : '') + lidArt() + (k.crest ? crest() : '') + rims() + (k.horns ? horn(1) : '') + hasp();
  const body = open === 0 ? bodyArt() + shut + lockArt()
    : open < 1.1 ? insideArt() + bodyArt() + shut + lockArt()
      : lidBack() + insideArt() + bodyArt() + rims() + lockArt();
  return art.finish(`<g stroke-linejoin="round" stroke-linecap="round">${body}</g>`);
}

/** Corners of the chest's footprint on the ground, for shadows (scaled around its middle). */
export function footprint(id: ChestId, grow = 1): string {
  const k = LOOKS[id], x = (k.W / 2) * grow, z = (k.D / 2) * grow;
  return path([[-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z]]);
}

/** Height of a pedestal: the chest stands on y = 0, the cave floor is this far below. */
export const PEDESTAL_H = 58;

/** A block of rock with a flat top, broken faces and rubble at its foot, seen and lit like the chests. */
export function pedestalSvg(seed: number): string {
  let r = seed * 7919 + 13;
  const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
  const stone: Mat = ['#a79dcb', '#6d6296', '#372d58'], art = new Art(`pd${serial++}-`), H = PEDESTAL_H;
  // corners, clockwise from the front left seen from above
  const around = [-150, -118, -84, -50, -22, 14, 52, 90, 128, 168].map((d) => ((d + (rnd() - 0.5) * 10) * Math.PI) / 180);
  const ring = (rx: number, rz: number, y: number, rough: number): V[] => around.map((a) => { const c = Math.cos(a), s = Math.sin(a), k = 1 + (rnd() - 0.5) * rough; return [Math.sign(c) * Math.abs(c) ** 0.75 * rx * k, y + (rnd() - 0.5) * rough * 60, Math.sign(s) * Math.abs(s) ** 0.75 * rz * k]; });
  const top = ring(112, 88, 0, 0).map((v): V => [v[0], 0, v[2]]), mid = ring(117, 93, -H * 0.42, 0.08), low = ring(126, 101, -H, 0.06).map((v): V => [v[0], -H, v[2]]);
  let o = draw(path2(hull([...top, ...low].map(project))), stone[2], OUT + 2);
  const wall = (a: V[], b: V[]) => { for (let i = 0; i < a.length; i++) { const j = (i + 1) % a.length, q = [b[i], b[j], a[j], a[i]]; if (faces(q)) o += art.face(q, stone, IN, 0.14); } };
  wall(mid, low); wall(top, mid);
  // cracks, chips and moss of light on the rock
  for (let i = 0; i < around.length; i++) {
    const k = (i + 1) % around.length, q = [mid[i], mid[k], top[k], top[i]];
    if (!faces(q) || rnd() < 0.35) continue;
    const [x, y, z] = [0, 1, 2].map((a) => q.reduce((n, v) => n + v[a], 0) / 4);
    o += line([[x, y + 9, z], [x + 7, y, z - 2], [x + 3, y - 8, z - 3]], 2.8, INK, ' stroke-opacity=".6"');
  }
  const lid = path(top);
  o += draw(lid, art.grad('#c9c1e6', '#867bb0', project([-60, 0, 80]), project([70, 0, -80])), OUT);
  o += art.clip(lid, line(top.map(([x, , z]): V => [x * 0.94, 0, z * 0.94]), 3.5, '#e2dcf6', ' stroke-opacity=".55"') + line([[-96, 0, -20], [-74, 0, -34], [-78, 0, -52]], 2.6, INK, ' stroke-opacity=".5"') + line([[98, 0, 18], [84, 0, 34], [90, 0, 50]], 2.6, INK, ' stroke-opacity=".5"'));
  // torchlight along the right edge
  o += line([top[4], top[5], top[6]].map(([x, , z]): V => [x * 0.97, -1, z * 0.97]), 3.4, '#ffb04a', ' stroke-opacity=".75"');
  // rubble
  for (const [x, z, s] of [[-118, -70, 13], [-88, -104, 9], [104, -96, 14], [128, -40, 9], [30, -112, 8]] as const) {
    const [a, b] = project([x, -H, z]), k = s * (0.85 + rnd() * 0.3);
    o += `<ellipse cx="${n1(a + k * 0.5)}" cy="${n1(b + 2)}" rx="${n1(k * 1.4)}" ry="${n1(k * 0.5)}" fill="#120b22" fill-opacity=".45"/>` + draw(path2([[a - k, b], [a - k * 0.8, b - k * 0.7], [a - k * 0.1, b - k * 1.05], [a + k * 0.75, b - k * 0.65], [a + k, b + 1], [a, b + k * 0.35]]), '#75699f', 4.4) + draw(path2([[a - k * 0.7, b - k * 0.55], [a - k * 0.1, b - k * 0.85], [a + k * 0.3, b - k * 0.55], [a - k * 0.3, b - k * 0.35]]), '#b3a9d4');
  }
  return art.finish(`<g stroke-linejoin="round" stroke-linecap="round">${o}</g>`);
}
