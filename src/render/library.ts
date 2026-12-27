/** The moving parts of The Library: the lamp with its light, and the ribbon. Pictures only. */
import type { Battle } from '../game/battle';
import type { GameMap, Lamp } from '../maps';
import { LAMP_FALL } from '../game/lamp';
import { ribbonHangs } from '../game/ribbon';
import { layerImage } from './mapGround';

type G = CanvasRenderingContext2D;
type Pt = [number, number];
const GOLD = '#e0b04a', GOLD_L = '#f8dc8c', GREEN = '#4a7358', GREEN_D = '#335347', GREEN_L = '#74a076';
/** degrees the shade has turned when it lies on the desk */
const DOWN = 74;

/** Warm light on everything below the shade. */
export function drawLampLight(g: G, map: GameMap, lampT: number): void {
  const l = map.lamp;
  if (!l || lampT >= 0) return;
  const t = (l.tilt * Math.PI) / 180, floor = l.base[1] + 38;
  const p = (x: number, y: number): Pt => [l.joint[0] + x * Math.cos(t) - y * Math.sin(t), l.joint[1] + x * Math.sin(t) + y * Math.cos(t)];
  const a = p(-96, 112), b = p(96, 112), m = p(0, 112);
  const x0 = a[0] - 70, x1 = b[0] + 26;
  g.save();
  const beam = g.createLinearGradient(0, m[1], 0, floor);
  beam.addColorStop(0, 'rgba(255,228,140,.5)'); beam.addColorStop(1, 'rgba(255,214,120,.2)');
  g.fillStyle = beam; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(x1, floor); g.lineTo(x0, floor); g.closePath(); g.fill();
  const glow = g.createRadialGradient(m[0], m[1] + 30, 20, m[0], m[1] + 30, 330);
  glow.addColorStop(0, 'rgba(255,214,120,.34)'); glow.addColorStop(1, 'rgba(255,190,90,0)');
  g.fillStyle = glow; g.beginPath(); g.arc(m[0], m[1] + 30, 330, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255,236,170,.5)'; g.beginPath(); g.ellipse((x0 + x1) / 2, floor + 5, (x1 - x0) / 2, 7, 0, 0, Math.PI * 2); g.fill();
  g.restore();
}

/** Where the elbow is when the arm reaches from the base to `j`. */
function elbowFor(l: Lamp, j: Pt): Pt {
  const len = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]), A = len(l.base, l.elbow), B = len(l.elbow, l.joint);
  const d = Math.max(Math.abs(A - B) + 1, Math.min(A + B - 1, len(l.base, j))), ux = (j[0] - l.base[0]) / d, uy = (j[1] - l.base[1]) / d;
  const k = (A * A - B * B + d * d) / (2 * d), h = Math.sqrt(Math.max(0, A * A - k * k));
  return [l.base[0] + ux * k - uy * h, l.base[1] + uy * k + ux * h];
}

/** The lamp on its way down and lying on the desk. While it stands it is part of the ground's picture. */
export function drawFallenLamp(g: G, map: GameMap, lampT: number, shade: HTMLImageElement | null): void {
  const l = map.lamp;
  if (!l || lampT < 0) return;
  const u = Math.min(1, lampT / LAMP_FALL) ** 2, mid = (a: number, b: number) => a + (b - a) * u;
  const j: Pt = [mid(l.joint[0], l.end[0]), mid(l.joint[1], l.end[1])], e = elbowFor(l, j);
  g.save(); g.lineCap = g.lineJoin = 'round';
  const arm = (c: string, w: number, dx = 0) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(l.base[0] + dx, l.base[1] + dx); g.lineTo(e[0] + dx, e[1] + dx); g.lineTo(j[0] + dx, j[1] + dx); g.stroke(); };
  arm(map.ink ?? '#2a1a2e', 20); arm(GOLD, 12); arm(GOLD_L, 3, -2);
  g.beginPath(); g.arc(e[0], e[1], 15, 0, Math.PI * 2); g.fillStyle = GOLD; g.strokeStyle = map.ink ?? '#2a1a2e'; g.lineWidth = 4.5; g.fill(); g.stroke();
  g.translate(...j); g.rotate((mid(l.tilt, DOWN) * Math.PI) / 180);
  if (shade) g.drawImage(shade, ...l.head);
  g.restore();
}

let shade: HTMLImageElement | null = null;
export function drawLamp(g: G, b: Battle): void {
  if (!b.map?.lamp) return;
  if (!shade) void layerImage(b.map.id, 'lamp').then((im) => { shade = im; });
  drawLampLight(g, b.map, b.lampT);
  drawFallenLamp(g, b.map, b.lampT, shade);
}

/** `pts` from the top to the loose end: a flat ribbon with a notch at the bottom. */
function strip(g: G, pts: Pt[], ink: string): void {
  const line = () => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  const [x, y] = pts[pts.length - 1], [px, py] = pts[pts.length - 2], a = Math.atan2(y - py, x - px) - Math.PI / 2;
  g.save(); g.lineJoin = 'round'; g.lineCap = 'butt';
  const tail = () => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(-8, -2); g.lineTo(-9, 24); g.lineTo(0, 13); g.lineTo(9, 24); g.lineTo(8, -2); g.closePath(); };
  tail(); g.strokeStyle = ink; g.lineWidth = 8; g.stroke(); g.restore();
  g.strokeStyle = ink; g.lineWidth = 24; line();
  g.strokeStyle = GREEN; g.lineWidth = 16; line();
  tail(); g.fillStyle = GREEN; g.fill(); g.restore();
  g.translate(5, 0); g.strokeStyle = GREEN_D; g.lineWidth = 6; line();
  g.translate(-9, 0); g.strokeStyle = GREEN_L; g.lineWidth = 3; line();
  g.restore();
}

export function drawRibbon(g: G, map: GameMap, time: number, b?: Battle): void {
  const r = map.ribbon;
  if (!r || (b && !ribbonHangs(b))) return;
  const ink = map.ink ?? '#2a1a2e', c = b?.chars.find((o) => o.alive && o.rope?.ribbon), pts: Pt[] = [];
  if (c?.rope) {
    for (const p of c.rope.anchors) pts.push([p.x, p.y]);
    const [ax, ay] = pts[pts.length - 1], y = c.y - c.look.size;
    pts.push([c.x, y]);
    // what is left of it hangs down from the hands and trails the swing
    const rest = Math.max(20, r.length - Math.hypot(c.x - ax, y - ay)), drag = Math.max(-0.5, Math.min(0.5, -c.vx / 500));
    for (let i = 1; i <= 8; i++) pts.push([c.x + Math.sin(drag * (i / 8)) * rest * (i / 8), y + (rest * i) / 8]);
  } else for (let i = 0; i <= 16; i++) { const u = i / 16; pts.push([r.x + Math.sin(time * 1.3 + u * 3.4) * 7 * u, r.y - 9 + (r.length + 9) * u]); }
  strip(g, pts, ink);
}
