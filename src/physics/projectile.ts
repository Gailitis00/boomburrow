/**
 * Live projectiles. Flight uses ballistics.stepBody (shared with AI + preview);
 * collisions use swept segments so fast shots cannot tunnel.
 */
import type { WeaponSpec } from '../data/types';
import type { TerrainMask } from '../terrain/mask';
import { getSurfaceNormal } from '../terrain/collision';
import { stepBody, sweepSegment, type FlightEnv } from './ballistics';
import { PHYS } from './constants';
import { normalize } from '../math/vec';

export interface Projectile {
  id: number;
  weaponId: string;
  spec: WeaponSpec;
  ownerId: string;
  x: number; y: number; vx: number; vy: number;
  age: number;
  /** remaining fuse for grenades */
  fuse: number;
  env: FlightEnv;
  /** bomblets / airstrike bombs inherit a reduced payload */
  damage: number;
  radius: number;
  isSub: boolean;
  /** the weapon a bomblet came out of (only for its picture) */
  art?: string;
  maxAge: number;
  resting: boolean;
  /** times a grenade has hit the ground */
  bounces?: number;
  /** a Magnet Bomb that holds on to the ground: its fuse is burning */
  stuck?: boolean;
  homingTargetId?: string;
  /** homing: fly to this spot instead of to a character */
  homeTo?: { x: number; y: number };
  /** homing: a point to pass first, to get over a hill */
  via?: { x: number; y: number };
  trail: { x: number; y: number }[];
  dead: boolean;
  /** where it was fired from (long-range bonus) */
  ox?: number; oy?: number;
  /** distance flown so far */
  travelled?: number;
}

export type ProjectileHit =
  | { type: 'explode'; x: number; y: number }
  | { type: 'water'; x: number; y: number }
  | { type: 'gone' };

export interface ProjectileWorld {
  terrain: TerrainMask;
  waterLevel: number;
  /** returns id of a character whose body contains the point (excluding owner early) */
  charAt: (x: number, y: number, p: Projectile) => string | null;
  /** position of a character by id (homing) */
  charPos: (id: string) => { x: number; y: number } | null;
}

export function stepProjectile(p: Projectile, w: ProjectileWorld, dt: number): ProjectileHit | null {
  p.age += dt;
  const k = p.spec.kind;

  const fused = k === 'grenade' || k === 'dynamite' || k === 'magnet';
  if (fused) {
    if (k !== 'magnet' || p.stuck) p.fuse -= dt;
    if (p.fuse <= 0) return { type: 'explode', x: p.x, y: p.y };
    if (p.resting) {
      if (!w.terrain.isSolid(p.x, p.y + 3)) p.resting = false; // ground blown away
      else return null;
    }
  }
  if (p.age > p.maxAge) return k === 'pellets' || k === 'bullet' ? { type: 'gone' } : { type: 'explode', x: p.x, y: p.y };

  if (p.homeTo && Math.hypot(p.homeTo.x - p.x, p.homeTo.y - p.y) < 9) return { type: 'explode', x: p.homeTo.x, y: p.homeTo.y };
  if (p.via && Math.hypot(p.via.x - p.x, p.via.y - p.y) < 70) p.via = undefined;
  if (k === 'homing' && p.age > 0.55 && (p.homeTo || p.homingTargetId)) {
    const tp = p.via ?? (p.homeTo ? { x: p.homeTo.x, y: p.homeTo.y + 12 } : w.charPos(p.homingTargetId!));
    if (tp) {
      const sp = Math.max(500, Math.hypot(p.vx, p.vy));
      const d = normalize(tp.x - p.x, tp.y - 12 - p.y);
      const turn = Math.min(1, 4.5 * dt);
      p.vx += (d.x * sp - p.vx) * turn;
      p.vy += (d.y * sp - p.vy) * turn;
      p.env = { ...p.env, gravityFactor: 0.1 };
    }
  }

  const nb = stepBody(p, dt, p.env);

  // character hit (checked along the swept path too)
  const len = Math.hypot(nb.x - p.x, nb.y - p.y);
  const n = Math.max(1, Math.ceil(len / PHYS.SWEEP_STEP));
  let terrainHit: ReturnType<typeof sweepSegment> = null;
  if (!p.spec.piercing) terrainHit = sweepSegment(p.x, p.y, nb.x, nb.y, (x, y) => w.terrain.isSolid(x, y));
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const x = p.x + (nb.x - p.x) * t, y = p.y + (nb.y - p.y) * t;
    if (terrainHit && Math.hypot(x - p.x, y - p.y) > Math.hypot(terrainHit.x - p.x, terrainHit.y - p.y)) break;
    if (!fused && w.charAt(x, y, p)) {
      p.x = x; p.y = y;
      return { type: 'explode', x, y };
    }
  }

  if (terrainHit) {
    if (fused) {
      // bounce: reflect around surface normal
      const nrm = getSurfaceNormal(w.terrain, terrainHit.x, terrainHit.y, 5);
      const dot = nb.vx * nrm.x + nb.vy * nrm.y;
      const b = p.spec.bounciness ?? 0.4;
      p.vx = (nb.vx - 2 * dot * nrm.x) * b;
      p.vy = (nb.vy - 2 * dot * nrm.y) * b;
      p.x = terrainHit.freeX + nrm.x;
      p.y = terrainHit.freeY + nrm.y;
      p.bounces = (p.bounces ?? 0) + 1;
      // a magnet bounces once, then holds on to the next floor it touches (or to anything, in a narrow crack)
      const holds = k === 'magnet' && ((p.bounces > 1 && nrm.y < -0.45) || p.bounces > 8);
      if (holds || Math.hypot(p.vx, p.vy) < 40) { p.vx = 0; p.vy = 0; p.resting = true; if (k === 'magnet') p.stuck = true; }
      return null;
    }
    p.x = terrainHit.freeX; p.y = terrainHit.freeY;
    return { type: 'explode', x: terrainHit.x, y: terrainHit.y };
  }

  p.x = nb.x; p.y = nb.y; p.vx = nb.vx; p.vy = nb.vy;
  if (p.trail.length > 24) p.trail.shift();
  p.trail.push({ x: p.x, y: p.y });

  if (p.y >= w.waterLevel) return { type: 'water', x: p.x, y: w.waterLevel };
  if (p.x < -PHYS.OUT_OF_BOUNDS_MARGIN || p.x > w.terrain.width + PHYS.OUT_OF_BOUNDS_MARGIN || p.y < -3000) return { type: 'gone' };
  return null;
}
