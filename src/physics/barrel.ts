/** The rolling body of an Oil Barrel: a circle that falls, bounces, rolls down slopes and comes to rest. Fixed dt, so it is deterministic. */
import type { TerrainMask } from '../terrain/mask';
import { circleHitsTerrain, getSurfaceNormal } from '../terrain/collision';
import { BARREL } from './barrelSettings';

export interface RollingBody {
  /** middle of the barrel */
  x: number; y: number; vx: number; vy: number;
  /** how far it has rolled round, radians */
  a: number;
  /** lying still: costs nothing until something wakes it */
  rest: boolean;
  /** tilt of the ground it rests on */
  slope: number;
  /** where it was when it last clearly moved, and for how long it has not */
  ax: number; ay: number; still: number;
}

/** Barely moving for this long means it has come to rest. */
const REST_AFTER = 0.45, REST_MOVE = 3;

export function wake(b: RollingBody): void { b.rest = false; b.still = 0; b.ax = b.x; b.ay = b.y; }

export function shove(b: RollingBody, vx: number, vy: number): void {
  b.vx += vx; b.vy += vy;
  const v = Math.hypot(b.vx, b.vy);
  if (v > BARREL.maxSpeed) { b.vx *= BARREL.maxSpeed / v; b.vy *= BARREL.maxSpeed / v; }
  wake(b);
}

/** One tick. Returns how hard it hit the ground (px/s, 0 = not at all). */
export function stepBarrel(b: RollingBody, t: TerrainMask, dt: number): number {
  if (b.rest) return 0;
  const r = BARREL.size;
  b.vy += BARREL.gravity * dt;
  let hit = 0, touching = false;
  const steps = Math.max(1, Math.ceil((Math.hypot(b.vx, b.vy) * dt) / 2)), h = dt / steps;
  for (let i = 0; i < steps; i++) {
    const x0 = b.x, y0 = b.y;
    b.x += b.vx * h; b.y += b.vy * h;
    if (!circleHitsTerrain(t, b.x, b.y, r)) continue;
    const n = getSurfaceNormal(t, b.x, b.y, r + 2);
    let out = 0;
    while (circleHitsTerrain(t, b.x, b.y, r) && out < r) { b.x += n.x * 0.5; b.y += n.y * 0.5; out += 0.5; }
    if (out >= r) { b.x = x0; b.y = y0; b.vx = 0; b.vy = 0; } // stuck in a crack (or buried): stay put
    touching = true;
    const into = b.vx * n.x + b.vy * n.y;
    if (into < 0) {
      hit = Math.max(hit, -into);
      const back = into < -110 ? 1 + BARREL.bounce : 1;
      b.vx -= back * into * n.x; b.vy -= back * into * n.y;
    }
    b.slope = Math.atan2(n.x, -n.y);
  }
  if (touching) {
    const v = Math.hypot(b.vx, b.vy), slow = Math.max(0, v * (1 - BARREL.rollDrag * dt) - BARREL.friction * dt);
    if (v > 0) { b.vx *= slow / v; b.vy *= slow / v; }
  }
  b.a += (b.vx / r) * dt;
  if (Math.hypot(b.x - b.ax, b.y - b.ay) > REST_MOVE) { b.ax = b.x; b.ay = b.y; b.still = 0; }
  else if ((b.still += dt) > REST_AFTER) {
    b.rest = true; b.vx = 0; b.vy = 0;
    b.a = Math.round(b.a / (Math.PI / 2)) * (Math.PI / 2); // ends up standing or lying, never on its edge
    if (Math.abs(b.slope) > 0.8) b.slope = 0;
  }
  return hit;
}
