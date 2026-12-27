/** The chest weapons on the battlefield: the magnet's pull, the Swap Ray's aim line, dish and teleport rings. Only pictures. */
import type { Battle, WeaponEvent } from '../game/battle';
import { isPulling, pulledBy, swapRay } from '../game/specials';
import { MAGNET } from '../data/specialSettings';
import type { Character } from '../data/types';
import { weaponEnd } from './heldWeapons';

type G = CanvasRenderingContext2D;
const INK = '#2a1a2e', VIOLET = '#a85af0', TEAL = '#5af0dc';
const ease = (t: number) => 1 - (1 - t) ** 3;
const stroke = (g: G, color: string, width: number) => { g.strokeStyle = color; g.lineWidth = width; g.stroke(); };

/** Blue rings closing in on the bomb, and a line to everything it has hold of with the light running towards it. */
export function drawMagnets(g: G, b: Battle, time: number): void {
  for (const p of b.projectiles) {
    if (!isPulling(p)) continue;
    const on = 1 - p.fuse / MAGNET.pullTime, show = Math.min(1, on * 6);
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    const glow = g.createRadialGradient(p.x, p.y, 4, p.x, p.y, MAGNET.pullRadius);
    glow.addColorStop(0, `rgba(120,210,255,${0.55 * show})`); glow.addColorStop(0.35, `rgba(70,160,255,${0.22 * show})`); glow.addColorStop(1, 'rgba(60,140,255,0)');
    g.fillStyle = glow; g.beginPath(); g.arc(p.x, p.y, MAGNET.pullRadius, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 3; i++) {
      const k = 1 - ((time * 1.5 + i / 3) % 1);
      g.globalAlpha = show * Math.min(1, (1 - k) * 3) * 0.75;
      g.beginPath(); g.arc(p.x, p.y, 14 + (MAGNET.pullRadius - 14) * k, 0, Math.PI * 2); stroke(g, '#7ad0ff', 1.5 + 2.5 * (1 - k));
    }
    g.globalAlpha = show;
    for (const o of pulledBy(b, p)) {
      const dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy);
      if (d < 26) continue;
      const near = 1 - d / MAGNET.pullRadius, wave = (k: number) => Math.sin(k * d * 0.09 - time * 26) * 5 * Math.sin(Math.PI * k), n = Math.max(6, Math.ceil(d / 8));
      const line = () => { g.beginPath(); for (let i = 0; i <= n; i++) { const k = i / n, off = wave(k); g.lineTo(o.x + dx * k - (dy / d) * off, o.y + dy * k + (dx / d) * off); } };
      line(); stroke(g, INK, 6 + 3 * near); line(); stroke(g, '#3fa0ff', 3.6 + 2.6 * near);
      g.setLineDash([9, 15]); g.lineDashOffset = -time * 260; line(); stroke(g, '#e6faff', 2 + near); g.setLineDash([]);
    }
    g.restore();
  }
}

/** Where the Swap Ray would go: a straight line with a ring around whoever would trade places, or a cross where it is wasted. */
export function drawSwapAim(g: G, b: Battle, c: Character, time: number): void {
  const r = swapRay(b, c), hit = r.char ?? r.box ?? r.barrel, long = Math.hypot(r.x - r.x0, r.y - r.y0);
  if (long < 1) return;
  const ux = (r.x - r.x0) / long, uy = (r.y - r.y0) / long, off = Math.min(long, weaponEnd(c.weaponId, c.look.size).x + 10);
  g.save(); g.lineCap = 'round';
  const line = () => { g.beginPath(); g.moveTo(r.x0 + ux * off, r.y0 + uy * off); g.lineTo(r.x, r.y); };
  g.setLineDash([12, 11]); g.lineDashOffset = -time * 40;
  line(); stroke(g, 'rgba(42,26,46,.75)', 5.5); line(); stroke(g, hit ? TEAL : '#d9a8ff', 2.6); g.setLineDash([]);
  if (hit) {
    const y = r.char ? r.char.y - r.char.look.size : r.barrel ? r.barrel.y : r.box!.y - 11;
    ring(g, hit.x, y, (r.char?.look.size ?? 13) + 9 + Math.sin(time * 6) * 1.5, time * 2.4, 1);
  } else if (r.x > 0 && r.x < b.width && r.y > 0) {
    const cross = () => { g.beginPath(); g.moveTo(r.x - 6, r.y - 6); g.lineTo(r.x + 6, r.y + 6); g.moveTo(r.x + 6, r.y - 6); g.lineTo(r.x - 6, r.y + 6); };
    cross(); stroke(g, INK, 7.5); cross(); stroke(g, '#ff8a8a', 3.4);
  }
  g.restore();
}

/** A broken ring in two colours, turning. */
function ring(g: G, x: number, y: number, r: number, turn: number, k: number): void {
  if (r <= 0 || k <= 0) return;
  for (const [w, colors] of [[7.5, [INK, INK]], [3.8, [VIOLET, TEAL]]] as const) for (let i = 0; i < 4; i++) {
    g.beginPath(); g.arc(x, y, r, turn + (i * Math.PI) / 2, turn + (i * Math.PI) / 2 + 1.05); stroke(g, colors[i % 2], w * k);
  }
}

export type SwapEvent = Extract<WeaponEvent, { kind: 'swap' }>;
export const SWAP_TIME = 0.75;

/** The ray itself, then a flash and swirling rings at both ends. */
export function drawSwap(g: G, e: SwapEvent, t: number): void {
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  if (t < 0.28) {
    const k = 1 - ease(t / 0.28), long = Math.hypot(e.x1 - e.x0, e.y1 - e.y0) || 1, nx = -(e.y1 - e.y0) / long, ny = (e.x1 - e.x0) / long;
    const beam = (color: string, w: number, wave: number) => {
      const n = Math.max(2, Math.round(long / 10));
      g.beginPath(); for (let i = 0; i <= n; i++) { const off = Math.sin(i * 0.9 - t * 60) * wave; g.lineTo(e.x0 + ((e.x1 - e.x0) * i) / n + nx * off, e.y0 + ((e.y1 - e.y0) * i) / n + ny * off); }
      stroke(g, color, w * k);
    };
    beam(INK, 15, 0); beam(VIOLET, 11, 0); beam(TEAL, 4, 6); beam('#ffffff', 4, 0);
  }
  if (e.hit) for (const [p, way] of [[e.a, 1], [e.b, -1]] as const) {
    const k = t / SWAP_TIME, fade = 1 - Math.max(0, (k - 0.5) * 2);
    if (t < 0.24) {
      const f = g.createRadialGradient(p.x, p.y, 2, p.x, p.y, 74), a = 1 - t / 0.24;
      f.addColorStop(0, `rgba(255,255,255,${a})`); f.addColorStop(0.4, `rgba(214,150,255,${0.75 * a})`); f.addColorStop(1, 'rgba(150,80,240,0)');
      g.fillStyle = f; g.beginPath(); g.arc(p.x, p.y, 74, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = fade;
    // a swirl drawn as two spiral arms, and rings that open one after another
    for (const [w, color] of [[8, INK], [4.4, VIOLET], [1.8, '#f0d8ff']] as const) for (const arm of [0, Math.PI]) {
      g.beginPath(); for (let i = 0; i <= 22; i++) { const q = i / 22, a = arm + way * (q * 4.4 + t * 13), r = q * 27 * ease(Math.min(1, k * 2.4)); g.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); }
      stroke(g, color, w * fade);
    }
    ring(g, p.x, p.y, 34 * ease(Math.min(1, k * 2)), way * t * 9, fade);
    ring(g, p.x, p.y, 50 * ease(Math.max(0, Math.min(1, k * 2 - 0.35))), -way * t * 6, fade * 0.8);
  }
  g.restore();
}

/** The turning light in the Swap Ray's dish. The canvas is at the grip, turned to the aim. */
export function drawDish(g: G, id: string, s: number, time: number): void {
  const end = weaponEnd(id, s), r = s * 0.62;
  g.save(); g.translate(end.x + s * 0.1, end.y); g.lineCap = 'round';
  const glow = g.createRadialGradient(0, 0, 0, 0, 0, r * 1.7), a = 0.5 + 0.2 * Math.sin(time * 7);
  glow.addColorStop(0, `rgba(230,170,255,${a})`); glow.addColorStop(1, 'rgba(168,90,240,0)');
  g.fillStyle = glow; g.beginPath(); g.arc(0, 0, r * 1.7, 0, Math.PI * 2); g.fill();
  g.scale(0.36, 1); // seen from the side
  for (let i = 0; i < 3; i++) { const from = time * 8 + (i * Math.PI * 2) / 3; g.beginPath(); g.arc(0, 0, r * 0.82, from, from + 1.2); stroke(g, i % 2 ? '#ffffff' : TEAL, s * 0.16); }
  g.restore();
}
