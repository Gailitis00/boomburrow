/**
 * Character grounding, walking, falling and knockback. Operates on plain
 * Character objects and the terrain mask, with fixed dt, so it is deterministic.
 */
import type { Character } from '../data/types';
import type { TerrainMask } from '../terrain/mask';
import { getSurfaceNormal } from '../terrain/collision';
import { PHYS } from './constants';
import { JUMP } from './jumpSettings';
import { PACE } from '../core/pace';
import { worldAngle } from './ballistics';

export interface CharEvents {
  landed?: { fall: number };
  ko?: 'water' | 'out';
}

export const bodyRadius = (c: Character): number => c.look.size;
export const centerY = (c: Character): number => c.y - c.look.size;

const hasFooting = (t: TerrainMask, x: number, y: number): boolean =>
  t.isSolid(x, y) || t.isSolid(x, y + 1) || t.isSolid(x - 3, y + 1) || t.isSolid(x + 3, y + 1);

/** Is the vertical body column at x (from feet-1 to head) blocked? */
function bodyBlocked(t: TerrainMask, x: number, feetY: number, r: number): boolean {
  for (let k = PHYS.MAX_STEP_UP + 1; k <= r * 2; k += 2) if (t.isSolid(x, feetY - k)) return true;
  return false;
}

/**
 * Walk one tick. Climbs steps up to MAX_STEP_UP, refuses walls, walks off ledges.
 * Returns px actually moved (for fuel accounting).
 */
export function walk(c: Character, t: TerrainMask, dir: -1 | 1, dt: number): number {
  if (!c.grounded || !c.alive) return 0;
  c.facing = dir;
  const speed = PACE.walk.speed * c.stats.mobility;
  const want = speed * dt; // no movement limit: walk as far as you like until the turn ends
  const r = c.look.size;
  const nx = c.x + dir * want;
  if (bodyBlocked(t, nx, c.y, r)) return climb(c, t, dir, want);
  // find new feet y: first solid going down from y - MAX_STEP_UP
  let gy: number | null = null;
  for (let y = Math.floor(c.y - PHYS.MAX_STEP_UP); y <= c.y + PHYS.MAX_STEP_UP + 1; y++) {
    if (t.isSolid(nx, y)) { gy = y; break; }
  }
  if (gy !== null && gy < c.y - PHYS.MAX_STEP_UP + 0.5) return climb(c, t, dir, want); // wall
  c.x = nx;
  c.cling = undefined;
  if (gy === null) {
    c.grounded = false; // walked off a ledge
    c.late = PACE.jump.late;
    c.fallStartY = c.y;
    c.vx = dir * PHYS.LEDGE_VX * c.stats.mobility;
    c.vy = 0;
  } else {
    c.y = gy;
  }
  return want;
}

/** Would the next few pixels that way leave the ground? A character that is only slowing down stops there. */
export function edgeAhead(c: Character, t: TerrainMask, dir: -1 | 1): boolean {
  const x = c.x + dir * 3;
  for (let y = Math.floor(c.y - PHYS.MAX_STEP_UP); y <= c.y + PHYS.MAX_STEP_UP + 1; y++) if (t.isSolid(x, y)) return false;
  return true;
}

/** Walls stop normal walking. (Felids climb with climbing mode instead: double-tap Jump.) */
function climb(_c: Character, _t: TerrainMask, _dir: -1 | 1, _want: number): number {
  return 0;
}

// ------------------------------------------------------------------ Felid climbing mode

/** Screen rotation of a climbing character (0 = standing on a floor). */
export const climbRotation = (c: Character): number => (c.climb ? Math.atan2(c.climb.nx, -c.climb.ny) : 0);

/** The world aim angle, turned with the body while climbing. */
export const aimWorldAngle = (c: Character): number => worldAngle(c.aimAngle, c.facing) - climbRotation(c);

/** Body centre sits one radius out from the contact point; (x, y) stay "feet" so centre = (x, y - r). */
function placeOnSurface(c: Character): void {
  const cl = c.climb!;
  const r = c.look.size;
  c.x = cl.px + cl.nx * r;
  c.y = cl.py + cl.ny * r + r;
}

const near = (t: TerrainMask, x: number, y: number, d: number): boolean => {
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; if (t.isSolid(x + Math.cos(a) * d, y + Math.sin(a) * d)) return true; }
  return false;
};

/**
 * Stick to the nearest surface around a body standing at feet (fx, fy). Returns false when
 * there is nothing close enough to hold on to.
 */
export function startClimb(c: Character, t: TerrainMask, fx: number, fy: number): boolean {
  const r = c.look.size;
  const cx = fx, cy = fy - r;
  let best: { x: number; y: number; ux: number; uy: number } | null = null;
  for (let d = 1; d <= r + 14 && !best; d += 1) {
    const n = Math.max(12, Math.round(d * 1.5));
    for (let k = 0; k < n; k++) {
      const a = Math.PI / 2 + (k / n) * Math.PI * 2; // start looking straight down
      const ux = Math.cos(a), uy = Math.sin(a);
      if (t.isSolid(cx + ux * d, cy + uy * d)) { best = { x: cx + ux * d, y: cy + uy * d, ux, uy }; break; }
    }
  }
  if (!best) return false;
  // step back out of the ground to the last empty point
  let px = best.x, py = best.y, guard = 0;
  while (t.isSolid(px, py) && guard++ < 40) { px -= best.ux * 0.5; py -= best.uy * 0.5; }
  c.climb = { px, py, nx: -best.ux, ny: -best.uy, d: 0 };
  c.rope = undefined; c.cling = undefined; c.spin = undefined;
  c.grounded = true;
  c.vx = 0; c.vy = 0;
  placeOnSurface(c);
  return true;
}

/**
 * Move a climbing character `dist` px along the surface (d = 1 or -1 picks the way round), following
 * floors, walls, ceilings and corners. Radial sweep: from the outward normal, turn towards the ground
 * until a sample hits terrain; the last empty sample is the next contact point. dist = 0 only checks
 * that there is still something to hold. Returns false when the surface is gone.
 */
export function climbStep(c: Character, t: TerrainMask, d: 1 | -1, dist: number): boolean {
  const cl = c.climb;
  if (!cl) return false;
  if (!near(t, cl.px, cl.py, 2.5) && !near(t, cl.px, cl.py, 4)) return false;
  const S = 2;
  let moved = 0;
  while (moved < dist - 1e-6) {
    const step = Math.min(S, dist - moved);
    const a0 = Math.atan2(cl.ny, cl.nx);
    // start from an empty direction (the normal can lag behind a sharp corner)
    let a = a0, back = 0;
    while (t.isSolid(cl.px + Math.cos(a) * S, cl.py + Math.sin(a) * S) && back++ < 24) a -= d * (Math.PI / 12);
    let prev: { x: number; y: number } | null = null;
    let found = false;
    for (let k = 0; k <= 48; k++) {
      const q = { x: cl.px + Math.cos(a) * S, y: cl.py + Math.sin(a) * S };
      if (t.isSolid(q.x, q.y)) { found = true; break; }
      prev = q;
      a += d * (Math.PI / 24);
    }
    if (!found || !prev) return false;
    // new normal from the direction travelled: turn the tangent back by 90 degrees
    const tx = (prev.x - cl.px), ty = (prev.y - cl.py);
    const len = Math.hypot(tx, ty) || 1;
    let nx = d === 1 ? ty / len : -ty / len;
    let ny = d === 1 ? -tx / len : tx / len;
    // smooth the normal a little so the body doesn't jitter on rough ground
    nx = cl.nx * 0.55 + nx * 0.45; ny = cl.ny * 0.55 + ny * 0.45;
    const nl = Math.hypot(nx, ny) || 1;
    const fx = prev.x + (step - S) * (tx / len), fy = prev.y + (step - S) * (ty / len);
    cl.px = fx; cl.py = fy; cl.nx = nx / nl; cl.ny = ny / nl;
    moved += step;
  }
  c.facing = d === 1 ? 1 : -1;
  placeOnSurface(c);
  return true;
}

/** Is there wall to hold on to beside a clinging character? */
function wallBeside(c: Character, t: TerrainMask): boolean {
  if (!c.cling) return false;
  const r = c.look.size;
  for (let k = 1; k <= r * 1.6; k += 2) if (t.isSolid(c.x + c.cling * 2, c.y - k) || t.isSolid(c.x + c.cling * 4, c.y - k)) return true;
  return false;
}

/** Jump forward and low, or backflip: high and only a little backwards, with a full spin (drawn by the renderer). */
export function jump(c: Character, back: boolean, jumpBonus: number): void {
  if (!c.grounded || !c.alive) return;
  const k = 1 + jumpBonus;
  const wasClinging = !!c.cling;
  c.grounded = false;
  c.cling = undefined; c.crouch = undefined; c.late = undefined; c.walkV = undefined;
  c.fallStartY = c.y;
  c.y -= 2;
  c.flip = undefined;
  if (back) {
    c.vx = -c.facing * JUMP.backflipBackSpeed; c.vy = -JUMP.backflipUpSpeed * k; c.spin = 0;
    if (!wasClinging) c.flip = { dir: c.facing === 1 ? -1 : 1, t: 0, steer: 0 };
  }
  else { c.vx = c.facing * PHYS.JUMP_VX; c.vy = PHYS.JUMP_VY * k; }
  if (wasClinging) c.vx = -c.facing * PHYS.JUMP_VX * 0.85; // kick off the wall
}

/** What is left of the flight of a backflip, in seconds, if nothing changes. */
function flipTimeLeft(c: Character, t: TerrainMask, waterLevel: number): number {
  const ghost: Character = { ...c, flip: { ...c.flip!, steer: 0 } };
  let time = 0;
  while (time < 2 && !ghost.grounded && !stepCharacter(ghost, t, PHYS.DT, waterLevel).ko) time += PHYS.DT;
  return time;
}

/** Upright again this long before the feet touch the ground, seconds. */
const UPRIGHT = 0.05;

/** Turn the backflip so that the full circle ends right before the landing, on a high ledge as well as on the floor. */
export function stepSpin(c: Character, t: TerrainMask, waterLevel: number, dt: number): void {
  if (c.spin === undefined) return;
  let left = 0.62 * (1 - c.spin / (Math.PI * 2)); // let go of a rope, or knocked off its path: a quick turn
  if (c.flip && !c.grounded) {
    // a fall into a deep hole does not slow the turn down for ever
    const longest = (2 * JUMP.backflipUpSpeed) / PHYS.CHAR_GRAVITY * 1.25;
    left = Math.min(flipTimeLeft(c, t, waterLevel), (longest - c.flip.t) / PACE.jump.airSpeed) - UPRIGHT;
  }
  c.spin += ((Math.PI * 2 - c.spin) * dt) / Math.max(dt, left);
  if (c.spin >= Math.PI * 2 - 1e-6 || c.grounded) c.spin = undefined;
}

/** Standing height at (x, y): a few px up out of the ground. */
function groundTop(t: TerrainMask, x: number, y: number): number {
  let guard = 0;
  while (t.isSolid(x, y - 1) && guard++ < 12) y--;
  return y;
}

/** Came down just beside a ledge, with a foot on its edge: the place to stand on it. */
function ledgeUnderFoot(c: Character, t: TerrainMask, y: number): { x: number; y: number } | null {
  const r = c.look.size, reach = Math.floor(r * 0.7);
  for (let k = 0; k <= 16; k += 2) if (t.isSolid(c.x, y + k)) return null; // a slope or the floor: just land on that
  for (const side of [c.flip!.dir, -c.flip!.dir]) {
    if (!t.isSolid(c.x + side * reach, y) || t.isSolid(c.x + side * reach, y - 4)) continue;
    let k = 1;
    while (k < reach && !t.isSolid(c.x + side * k, y)) k++;
    const x = c.x + side * (k + 3), top = groundTop(t, x, y);
    if (t.isSolid(x, y) && !bodyBlocked(t, x, top, r)) return { x, y: top };
  }
  return null;
}

/**
 * One tick of a backflip: up and over, drifting backwards at a steady speed. A wall behind only holds the character
 * until it is above the edge; then the drift goes on, which is what carries it onto the ledge.
 */
function stepFlip(c: Character, t: TerrainMask, dt: number, ev: CharEvents): void {
  const f = c.flip!, r = c.look.size;
  f.t += dt;
  c.vy += PHYS.CHAR_GRAVITY * dt;
  c.vx = f.dir * JUMP.backflipBackSpeed * (1 + f.dir * f.steer * JUMP.backflipAirControl);
  f.steer = 0;
  const dx = c.vx * dt, dy = c.vy * dt, steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 2));
  for (let i = 0; i < steps; i++) {
    const nx = c.x + dx / steps;
    if (!bodyBlocked(t, nx + f.dir * r * 0.7, c.y, r) && !bodyBlocked(t, nx, c.y, r)) c.x = nx;
    const ny = c.y + dy / steps;
    if (dy < 0) {
      if (t.isSolid(c.x, ny - r * 2)) { c.vy = 0; break; } // hit the ceiling: from here on it falls
      c.y = ny;
      continue;
    }
    const spot = t.isSolid(c.x, ny) ? { x: c.x, y: groundTop(t, c.x, ny) } : ledgeUnderFoot(c, t, ny);
    if (!spot) { c.y = ny; continue; }
    c.x = spot.x; c.y = spot.y;
    c.grounded = true; c.vx = 0; c.vy = 0; c.flip = undefined;
    ev.landed = { fall: c.y - c.fallStartY };
    return;
  }
}

export function applyKnockback(c: Character, vx: number, vy: number, resist: number): void {
  const k = 1 - Math.max(0, Math.min(0.9, resist));
  if (!Number.isFinite(vx) || !Number.isFinite(vy)) return;
  const kx = vx * k, ky = vy * k;
  if (Math.hypot(kx, ky) < 20) return;
  c.flip = undefined;
  c.crouch = undefined; c.late = undefined; c.walkV = undefined;
  c.climb = undefined; // a real hit knocks a climber off the wall
  if (c.grounded) c.fallStartY = c.y;
  c.grounded = false;
  c.vx += kx;
  c.vy += ky;
  c.y -= 2;
}

/**
 * One physics tick for a character: ground check, slope slide, airborne integration
 * with sub-steps, landing + fall damage, and water/out-of-bounds KO.
 */
export function stepCharacter(c: Character, t: TerrainMask, dt: number, waterLevel: number, thrust: -1 | 0 | 1 | 2 = 0): CharEvents {
  const ev: CharEvents = {};
  if (!c.alive) return ev;
  const r = c.look.size;

  // jetpack thrust (2 = straight up, -1/1 = up + sideways)
  if (thrust && c.jetFuel > 0) {
    c.jetFuel = Math.max(0, c.jetFuel - dt);
    c.flip = undefined;
    if (c.grounded) { c.grounded = false; c.y -= 2; c.fallStartY = c.y; }
    c.vy -= PHYS.JETPACK_THRUST * dt;
    if (thrust !== 2) { c.vx += thrust * 500 * dt; c.facing = thrust; }
    c.vy = Math.max(c.vy, -240);
    c.vx = Math.max(-200, Math.min(200, c.vx));
    c.fallStartY = c.y; // no fall damage accumulates while flying
  }

  if (c.grounded && c.cling) {
    if (wallBeside(c, t)) return checkBounds(c, t, waterLevel, ev); // holding on to the wall
    c.cling = undefined;
  }
  if (c.grounded) {
    if (!hasFooting(t, c.x, c.y)) {
      c.grounded = false;
      c.fallStartY = c.y;
      c.vx = 0; c.vy = 0;
    } else {
      // embedded (terrain added on top of us, e.g. bunker): push up
      let up = 0;
      while (t.isSolid(c.x, c.y - 1) && up < r) { c.y--; up++; }
      // steep slope slide
      const n = getSurfaceNormal(t, c.x, c.y, 6);
      const slope = Math.acos(Math.max(-1, Math.min(1, -n.y)));
      if (slope > PHYS.SLIDE_ANGLE && Math.abs(n.x) > 0.05) {
        const dir = n.x > 0 ? 1 : -1;
        const nx = c.x + dir * 70 * dt;
        let gy: number | null = null;
        for (let y = Math.floor(c.y - 2); y <= c.y + 10; y++) if (t.isSolid(nx, y)) { gy = y; break; }
        if (gy === null) { c.x = nx; c.grounded = false; c.fallStartY = c.y; }
        else if (!bodyBlocked(t, nx, gy, r)) { c.x = nx; c.y = gy; }
      }
      return checkBounds(c, t, waterLevel, ev);
    }
  }

  // airborne. Jumps and falls run faster along the same path; flying and the rope keep their own time
  if (!thrust && !c.rope && c.releasedAt === undefined) dt *= PACE.jump.airSpeed;
  if (c.flip) {
    stepFlip(c, t, dt, ev);
    if (!c.grounded) c.fallStartY = Math.min(c.fallStartY, c.y);
    return checkBounds(c, t, waterLevel, ev);
  }
  c.vy += PHYS.CHAR_GRAVITY * dt;
  c.vx *= 1 - 0.4 * dt;
  const dx = c.vx * dt, dy = c.vy * dt;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 2));
  for (let i = 0; i < steps; i++) {
    const sx = dx / steps, sy = dy / steps;
    // horizontal
    const nx = c.x + sx;
    if (t.isSolid(nx, c.y - r) || t.isSolid(nx + Math.sign(sx) * r * 0.7, c.y - r)) {
      c.vx = -c.vx * 0.25;
    } else c.x = nx;
    // vertical
    const ny = c.y + sy;
    if (sy < 0 && t.isSolid(c.x, ny - r * 2)) {
      c.vy = 0; // bonk head
    } else if (sy >= 0 && t.isSolid(c.x, ny)) {
      // land: step up out of the ground
      let y = ny, guard = 0;
      while (t.isSolid(c.x, y - 1) && guard++ < 12) y--;
      c.y = y;
      const fall = c.y - c.fallStartY;
      c.grounded = true;
      c.vx = 0; c.vy = 0;
      ev.landed = { fall };
      break;
    } else c.y = ny;
  }
  if (!c.grounded) c.fallStartY = Math.min(c.fallStartY, c.y);
  return checkBounds(c, t, waterLevel, ev);
}

function checkBounds(c: Character, t: TerrainMask, waterLevel: number, ev: CharEvents): CharEvents {
  if (c.y - c.look.size * 0.5 > waterLevel) ev.ko = 'water';
  else if (c.x < -PHYS.OUT_OF_BOUNDS_MARGIN || c.x > t.width + PHYS.OUT_OF_BOUNDS_MARGIN || c.y > t.height + 50) ev.ko = 'out';
  return ev;
}
