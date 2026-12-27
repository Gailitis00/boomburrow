/** Makes interactive things stand out: the thick outline, the light edge, richer colours, and the shadow under them (numbers: layerStyle.ts). */
import { INTERACTIVE } from './layerStyle';

type G = CanvasRenderingContext2D;
/** width of the outline the characters are drawn with, world px: the ring adds the rest */
const OWN_LINE = 1.1;

let pads: G[] | null = null;
function pad(i: number, size: number): G {
  pads ??= [0, 1, 2].map(() => document.createElement('canvas').getContext('2d')!);
  const g = pads[i], c = g.canvas;
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (c.width < size) { c.width = c.height = Math.ceil(size / 64) * 64; } else g.clearRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  return g;
}

/**
 * Draw something with the interactive outline. `draw` gets a canvas with the same coordinates as `g`; everything it draws
 * within `r` of (cx, cy) is kept.
 */
export function pop(g: G, cx: number, cy: number, r: number, draw: (g: G) => void): void {
  const t = g.getTransform(), k = Math.hypot(t.a, t.b), line = Math.max(0, INTERACTIVE.outline - OWN_LINE) * k, rim = INTERACTIVE.rim * k;
  const half = Math.ceil(r * k + line + rim + 2), size = half * 2;
  const x = Math.round(t.a * cx + t.c * cy + t.e) - half, y = Math.round(t.b * cx + t.d * cy + t.f) - half;
  if (x > g.canvas.width || y > g.canvas.height || x + size < 0 || y + size < 0) return;
  const art = pad(0, size), ink = pad(1, size), light = pad(2, size);
  art.save();
  art.setTransform(t.a, t.b, t.c, t.d, t.e - x, t.f - y);
  draw(art);
  art.restore();
  const copy = (to: G, from: G, dx = 0, dy = 0) => to.drawImage(from.canvas, 0, 0, size, size, dx, dy, size, size);
  // the silhouette; multiplied with itself so soft glows get no outline
  copy(ink, art);
  ink.globalCompositeOperation = 'destination-in'; copy(ink, ink); copy(ink, ink);
  ink.globalCompositeOperation = 'source-in'; ink.fillStyle = INTERACTIVE.color; ink.fillRect(0, 0, size, size);
  const ring = (to: G, from: G, d: number, x0: number, y0: number) => { const n = d > 5 ? 16 : 10; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; copy(to, from, x0 + Math.cos(a) * d, y0 + Math.sin(a) * d); } };
  art.setTransform(1, 0, 0, 1, 0, 0);
  for (const [mode, amount] of [['screen', INTERACTIVE.light], ['overlay', INTERACTIVE.punch]] as const) if (amount > 0) { art.globalCompositeOperation = mode; art.globalAlpha = amount; copy(art, art); }
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  if (INTERACTIVE.rimAlpha > 0 && rim > 0) {
    ring(light, ink, line + rim, 0, 0);
    light.globalCompositeOperation = 'source-in'; light.fillStyle = INTERACTIVE.rimColor; light.fillRect(0, 0, size, size);
    const a = g.globalAlpha; g.globalAlpha = a * INTERACTIVE.rimAlpha; copy(g, light, x, y); g.globalAlpha = a;
  }
  if (line > 0) ring(g, ink, line, x, y);
  copy(g, art, x, y);
  g.restore();
}

/** Soft shadow on the ground under something standing at (x, y); it fades and spreads as that thing rises. */
export function contactShadow(g: G, x: number, y: number, half: number, isSolid: (x: number, y: number) => boolean): void {
  const REACH = 140, floor = (px: number, from: number, to: number): number | null => { for (let q = from; q < to; q++) if (isSolid(px, y + q)) return y + q; return null; };
  const at = floor(x, -6, REACH);
  if (at === null) return;
  const high = Math.max(0, at - y) / REACH, w = half * (1 + high * 0.5), e = half * 0.6, d = at - y;
  const a = floor(x - e, d - 14, d + 14) ?? at, b = floor(x + e, d - 14, d + 14) ?? at;
  g.save(); g.translate(x, at + 1.5); g.rotate(Math.atan2(b - a, e * 2)); g.scale(1, 0.3);
  const s = INTERACTIVE.shadow * (1 - high) ** 1.5, f = g.createRadialGradient(0, 0, w * 0.2, 0, 0, w);
  f.addColorStop(0, `rgba(20,10,30,${s})`); f.addColorStop(0.6, `rgba(20,10,30,${s * 0.6})`); f.addColorStop(1, 'rgba(20,10,30,0)');
  g.fillStyle = f; g.beginPath(); g.arc(0, 0, w, 0, Math.PI * 2); g.fill(); g.restore();
}
