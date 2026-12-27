/** The target marker of every weapon that is used by clicking a spot, the ground it will hit, and the marker left there. */
import type { Dir } from '../game/targeting';

type G = CanvasRenderingContext2D;
const INK = '#2a1a2e', RED = '#ff4338', DEEP_RED = '#c41f36';

/** Half the size of the marker, in screen px. */
const R = 24;

/** One bomb lying along the x axis, nose to the right, fins to the left; its middle is at 0,0. */
function bomb(g: G): void {
  g.beginPath();
  g.moveTo(24, 0);
  g.bezierCurveTo(21, -5, 14, -6.2, 8, -5); g.quadraticCurveTo(0, -3.2, -11, -2.3);
  g.lineTo(-16, -7.6); g.lineTo(-22, -7.6); g.lineTo(-19.5, 0); g.lineTo(-22, 7.6); g.lineTo(-16, 7.6);
  g.lineTo(-11, 2.3); g.quadraticCurveTo(0, 3.2, 8, 5);
  g.bezierCurveTo(14, 6.2, 21, 5, 24, 0);
  g.closePath();
}

/** Two crossed bombs. The canvas is at the middle of the marker. */
function crossedBombs(g: G, white: string, shade: string, band: string): void {
  g.lineJoin = 'round'; g.lineCap = 'round';
  const turns = [-Math.PI / 4, (-3 * Math.PI) / 4];
  // the ring of a crosshair, open where the bombs reach over it
  for (const [color, w] of [[INK, 6], [white, 2.6]] as const) {
    g.strokeStyle = color; g.lineWidth = w;
    for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(0, 0, 17, i * Math.PI / 2 - 0.36, i * Math.PI / 2 + 0.36); g.stroke(); }
  }
  for (const a of turns) { g.save(); g.rotate(a); bomb(g); g.strokeStyle = INK; g.lineWidth = 6; g.stroke(); g.restore(); }
  for (const a of turns) {
    g.save(); g.rotate(a);
    bomb(g); g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); g.fillStyle = white; g.fill();
    g.save(); bomb(g); g.clip();
    g.fillStyle = shade; g.fillRect(-24, a === turns[0] ? 1.6 : -9, 48, 7.4);
    g.fillStyle = band; g.fillRect(11, -8, 4, 16);
    g.restore(); g.restore();
  }
  g.beginPath(); g.arc(0, 0, 4.6, 0, Math.PI * 2); g.fillStyle = INK; g.fill();
  g.beginPath(); g.arc(0, 0, 2.3, 0, Math.PI * 2); g.fillStyle = band; g.fill();
}

/** Beside the marker: which way they fly. */
function arrow(g: G, dir: Dir, color: string, nudge: number): void {
  g.save(); g.scale(dir, 1); g.translate(R + 9 + nudge, 0);
  g.beginPath(); for (const [px, py] of [[-4, -4], [1, -4], [1, -9], [12, 0], [1, 9], [1, 4], [-4, 4]]) g.lineTo(px, py); g.closePath();
  g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); g.fillStyle = color; g.fill(); g.restore();
}

/** Screen px, at the mouse: turns slowly and breathes. Red with an X where the weapon can't be used. */
export function drawTargetMark(g: G, x: number, y: number, dir: Dir, ok: boolean, time: number): void {
  g.save(); g.translate(x, y); g.lineJoin = 'round'; g.lineCap = 'round';
  g.save(); g.shadowColor = 'rgba(20,8,24,.45)'; g.shadowBlur = 7 * g.getTransform().a; g.shadowOffsetY = 3 * g.getTransform().a;
  g.beginPath(); g.arc(0, 0, R * 0.62, 0, Math.PI * 2); g.fillStyle = 'rgba(20,8,24,.22)'; g.fill(); g.restore();
  g.save(); const k = 1 + 0.06 * Math.sin(time * 4.2); g.scale(k, k); g.rotate(time * 0.45);
  crossedBombs(g, ok ? '#ffffff' : RED, ok ? '#cfc8dc' : DEEP_RED, ok ? RED : '#ffd9d0');
  g.restore();
  arrow(g, dir, ok ? '#ffd23a' : '#b9a9bd', 2 * Math.sin(time * 6));
  if (!ok) {
    g.translate(R * 0.72, R * 0.72);
    g.beginPath(); g.arc(0, 0, 8.5, 0, Math.PI * 2); g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); g.fillStyle = '#fff'; g.fill();
    g.strokeStyle = DEEP_RED; g.lineWidth = 3.4; g.beginPath(); g.moveTo(-3.3, -3.3); g.lineTo(3.3, 3.3); g.moveTo(3.3, -3.3); g.lineTo(-3.3, 3.3); g.stroke();
  }
  g.restore();
}

/** World px: a thin dashed line along the ground that will be hit, with a small foot at each end. */
export function drawHitGround(g: G, lines: { x: number; y: number }[][], zoom: number, time: number): void {
  if (!lines.length) return;
  const px = 1 / zoom, first = lines[0][0], last = lines[lines.length - 1].at(-1)!;
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
  const path = new Path2D();
  for (const l of lines) l.forEach((p, i) => (i ? path.lineTo(p.x, p.y - 3 * px) : path.moveTo(p.x, p.y - 3 * px)));
  const ends = new Path2D();
  for (const p of [first, last]) { ends.moveTo(p.x, p.y - 10 * px); ends.lineTo(p.x, p.y + 4 * px); }
  for (const [color, w] of [[INK, 5.5], ['#ffffff', 2.4]] as const) {
    g.strokeStyle = color; g.lineWidth = w * px;
    g.setLineDash([9 * px, 8 * px]); g.lineDashOffset = -time * 14 * px; g.stroke(path);
    g.setLineDash([]); g.stroke(ends);
  }
  g.restore();
}

/** World px: the called spot. Stamped down with a squash and a flash, then blinks red until the strike arrives.
 * `dir` = the side can still be changed: the arrow stays. */
export function drawCalledMark(g: G, m: { x: number; y: number; t: number }, zoom: number, dir: Dir | null): void {
  const FALL = 0.1, SQUASH = 0.22, t = m.t, down = Math.min(1, t / FALL), hit = Math.max(0, Math.min(1, (t - FALL) / SQUASH));
  const flat = t < FALL ? 0 : Math.sin(Math.PI * Math.min(1, hit * 1.15)) * (1 - hit * 0.4);
  const px = 1 / zoom, lit = hit < 1 || Math.sin((t - FALL - SQUASH) * 21) > -0.15;
  g.save(); g.translate(m.x, m.y); g.scale(px, px); g.lineJoin = 'round';
  if (t >= FALL && hit < 1) { // the flash and a ring running outwards
    const f = g.createRadialGradient(0, 0, 2, 0, 0, 46); f.addColorStop(0, `rgba(255,255,255,${0.95 * (1 - hit)})`); f.addColorStop(1, 'rgba(255,120,90,0)');
    g.fillStyle = f; g.beginPath(); g.arc(0, 0, 46, 0, Math.PI * 2); g.fill();
    g.strokeStyle = `rgba(255,255,255,${1 - hit})`; g.lineWidth = 4 * (1 - hit) + 1; g.beginPath(); g.ellipse(0, 9, 18 + 34 * hit, 6 + 10 * hit, 0, 0, Math.PI * 2); g.stroke();
  }
  if (lit && hit >= 1) { const f = g.createRadialGradient(0, 0, 4, 0, 0, 42); f.addColorStop(0, 'rgba(255,60,50,.6)'); f.addColorStop(1, 'rgba(255,40,40,0)'); g.fillStyle = f; g.beginPath(); g.arc(0, 0, 42, 0, Math.PI * 2); g.fill(); }
  if (dir) arrow(g, dir, '#ffd23a', 2 * Math.sin(t * 12));
  const lift = 1 + 0.5 * (1 - down * down);
  g.scale(lift * (1 + 0.5 * flat), lift * (1 - 0.55 * flat));
  if (lit) crossedBombs(g, RED, DEEP_RED, '#ffe9d8'); else crossedBombs(g, '#8d2440', '#6a1a38', '#c98a90');
  g.restore();
}
