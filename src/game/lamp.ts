/**
 * The desk lamp of a map. Its arm and shade are ordinary ground until something explodes next to them; then the lamp falls
 * over, and the hot bulb sets fire to the place it lands on. `battle.lampT` is all of its state, so co-op needs nothing more.
 */
import type { Battle, TerrainEvent } from './battle';
import type { Lamp } from '../maps';

/** seconds the fall takes, and turns the fire burns */
export const LAMP_FALL = 0.55;
const FIRE_TURNS = 4, FLAME_GAP = 26, CLOSE = 12;
type Pt = { x: number; y: number };

/** Circles that cover everything that falls: the arm in two parts, then the shade. */
function lampParts(l: Lamp): (Pt & { r: number })[] {
  const out: (Pt & { r: number })[] = [];
  for (const [a, b] of [[l.base, l.elbow], [l.elbow, l.joint]]) {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 12);
    for (let i = 0; i <= n; i++) out.push({ x: a[0] + ((b[0] - a[0]) * i) / n, y: a[1] + ((b[1] - a[1]) * i) / n, r: 20 });
  }
  const t = (l.tilt * Math.PI) / 180;
  for (const [x, y, r] of [[0, 0, 46], [0, 60, 62], [-54, 88, 54], [54, 88, 54], [0, 112, 46]]) out.push({ x: l.joint[0] + x * Math.cos(t) - y * Math.sin(t), y: l.joint[1] + x * Math.sin(t) + y * Math.cos(t), r });
  return out;
}

export const lampFalling = (b: Battle): boolean => b.lampT >= 0 && b.lampT < LAMP_FALL;

/** The ground changed: was that next to the lamp? Returns the holes to make where it stood. */
export function knockLamp(b: Battle, ev: TerrainEvent): TerrainEvent[] {
  const l = b.map?.lamp;
  if (!l || b.lampT >= 0 || ev.type !== 'carve') return [];
  const parts = lampParts(l);
  if (!parts.some((p) => Math.hypot(p.x - ev.x, p.y - ev.y) < ev.r + CLOSE + p.r * 0.5)) return [];
  b.lampT = 0;
  b.lampBy = b.currentId;
  b.sounds.push('barrel_clang');
  return parts.map((p) => ({ type: 'carve', x: p.x, y: p.y, r: p.r }));
}

export function updateLamp(b: Battle, dt: number): void {
  if (!lampFalling(b)) return;
  b.lampT += dt;
  if (b.lampT < LAMP_FALL) return;
  const [x0, x1] = b.map!.lamp!.fire, y = b.map!.lamp!.end[1];
  for (let x = x0; x <= x1; x += FLAME_GAP) b.embers.push({ x, y, vx: 0, vy: 0, ownerId: b.lampBy, turns: FIRE_TURNS });
  b.sounds.push('barrel_clang', 'fire_crackle');
  b.shake = Math.max(b.shake, 7);
  b.particlesBurst((x0 + x1) / 2, y + 40, 22, '#ffd27a', 220, 'spark');
}
