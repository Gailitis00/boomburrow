/**
 * The chest-only weapons: the pull of the Magnet Bomb and the switch of the Swap Ray (the Titan Grenade is a grenade that
 * pins its thrower down, see `rooted` in battle.ts). Everything they remember is plain data on the battle and its
 * projectiles, so co-op saves and compares it with everything else.
 */
import type { Character } from '../data/types';
import type { Battle, SoundEvent } from './battle';
import type { Projectile } from '../physics/projectile';
import { MAGNET, SWAP, TITAN } from '../data/specialSettings';
import { BARREL } from '../physics/barrelSettings';
import { wake } from '../physics/barrel';
import { aimWorldAngle, slide } from '../physics/character';
import { releaseRope } from '../physics/rope';
import { circleHitsTerrain } from '../terrain/collision';
import { clamp } from '../math/vec';
import { passiveValue } from './factory';

export const MAGNET_ID = 'magnet_bomb', SWAP_ID = 'swap_ray', TITAN_ID = 'titan_grenade';
export const SPECIAL_IDS = [MAGNET_ID, SWAP_ID, TITAN_ID];

/** What makes their explosions different from the usual one. */
export const specialBlast = (weaponId: string): { crater?: number; sound?: SoundEvent; shake?: number } =>
  weaponId === MAGNET_ID ? { crater: MAGNET.crater, sound: 'magnet_boom' } : weaponId === TITAN_ID ? { sound: 'titan_boom', shake: TITAN.shake } : {};

/** Clunks, ticks and hums of a bomb during one tick. `before` = how it was at the start of the tick. */
export function bombSounds(b: Battle, p: Projectile, before: { bounces: number; fuse: number; stuck: boolean }): void {
  if (p.weaponId === MAGNET_ID) {
    if (p.stuck && !before.stuck) b.sounds.push('magnet_hum');
    else if ((p.bounces ?? 0) > before.bounces && !before.stuck) b.sounds.push('barrel_ping');
  } else if (p.weaponId === TITAN_ID) {
    if ((p.bounces ?? 0) > before.bounces && !p.resting) b.sounds.push('titan_clunk');
    // twice a second, then faster
    const beat = p.fuse > 1 ? 0.5 : 0.2;
    if (Math.floor(p.fuse / beat) !== Math.floor(before.fuse / beat)) b.sounds.push('titan_tick');
  }
}

// ------------------------------------------------------------------ Magnet Bomb

export const isPulling = (p: Projectile): boolean => p.weaponId === MAGNET_ID && !!p.stuck && !p.dead;

/** Stronger the closer something is. */
const pullSpeed = (d: number): number => MAGNET.pullEdge + (MAGNET.pullNear - MAGNET.pullEdge) * (1 - clamp(d / MAGNET.pullRadius, 0, 1));

/** Everything a working magnet has hold of: the middle of each one (for the pull lines). */
export function pulledBy(b: Battle, p: Projectile): { x: number; y: number }[] {
  const all = [
    ...b.alive().filter((c) => !c.totem).map((c) => ({ x: c.x, y: c.y - c.look.size })),
    ...b.crates.map((o) => ({ x: o.x, y: o.y - 11 })), ...b.hazards.map((o) => ({ x: o.x, y: o.y - 10 })), ...b.barrels.map((o) => ({ x: o.x, y: o.y })),
  ];
  return all.filter((o) => Math.hypot(o.x - p.x, o.y - p.y) < MAGNET.pullRadius);
}

export function updateMagnets(b: Battle, dt: number): void {
  for (const c of b.chars) if (c.dragged) c.dragged = undefined;
  for (const p of b.projectiles) {
    if (!isPulling(p)) continue;
    for (const c of b.alive()) if (!c.totem) pullCharacter(b, c, p, dt);
    for (const cr of b.crates) if (pullBox(b, cr, 22, p, dt)) { cr.landed = false; cr.chute = false; }
    for (const h of b.hazards) pullBox(b, h, 20, p, dt);
    for (const o of b.barrels) {
      const { d, ux, uy, v } = toward(p, o.x, o.y);
      if (d > MAGNET.pullRadius || o.down > 0) continue;
      const go = d > BARREL.size + 8 ? v * 1.1 : 0;
      wake(o);
      o.vx = ux * go;
      if (uy < -0.5) o.vy = uy * go; // up out of a hole; otherwise it rolls
    }
  }
}

function toward(p: Projectile, x: number, y: number): { d: number; ux: number; uy: number; v: number } {
  const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy) || 1;
  return { d, ux: dx / d, uy: dy / d, v: pullSpeed(d) };
}

/** Along the ground when it can, through the air when the bomb is higher up or there is no ground. */
function pullCharacter(b: Battle, c: Character, p: Projectile, dt: number): void {
  const { d, ux, uy, v: full } = toward(p, c.x, c.y - c.look.size);
  if (d > MAGNET.pullRadius) return;
  const v = full * (1 - clamp(passiveValue(c, 'knockback_resist'), 0, 0.9));
  if (c.rope) releaseRope(c);
  b.leaveClimb(c);
  c.drill = c.cling = c.flip = c.spin = c.crouch = c.leap = undefined;
  c.dragged = true;
  c.fallStartY = c.y;
  if (d < c.look.size + 10) { c.vx = 0; return; } // right on top of it
  const side = ux > 0 ? 1 : -1;
  if (c.grounded && uy > -0.6 && slide(c, b.terrain, side, v * Math.max(0.35, Math.abs(ux)), dt)) return;
  if (c.grounded) {
    if (uy > -0.2) return; // held against a wall
    c.grounded = false; c.y -= 2;
  }
  c.vx = ux * v; c.vy = uy * v;
}

/** Crates, map barrels and mines: (x, y) is the middle of the bottom, h the height. Returns false when out of reach. */
function pullBox(b: Battle, o: { x: number; y: number; vy: number }, h: number, p: Projectile, dt: number): boolean {
  const { d, ux, uy, v } = toward(p, o.x, o.y - h / 2), t = b.terrain;
  if (d > MAGNET.pullRadius) return false;
  o.vy = 0;
  if (d < 24) return true;
  const nx = o.x + ux * v * dt, side = ux > 0 ? 1 : -1;
  let up = 0;
  while (up < 7 && t.isSolid(nx, o.y - up)) up++;
  const blocked = up >= 7 || t.isSolid(nx + side * 9, o.y - up - h / 2);
  if (!blocked) { o.x = nx; o.y -= up; }
  const down = uy * v * dt;
  if (down > 0) { if (![-7, 0, 7].some((dx) => t.isSolid(o.x + dx, o.y + down + 1))) o.y += down; }
  else if ((blocked || uy < -0.6) && !t.isSolid(o.x, o.y + down - h)) o.y += down;
  return true;
}

// ------------------------------------------------------------------ Swap Ray

export interface SwapRay {
  /** from the middle of the shooter to where the ray ends */
  x0: number; y0: number; x: number; y: number;
  /** what it ends on; undefined = ground, water or nothing */
  char?: Character; box?: { x: number; y: number }; barrel?: Battle['barrels'][number];
}

/** The straight ray `c` would fire now: it stops at the first character, crate or barrel, at the ground and at the water. */
export function swapRay(b: Battle, c: Character): SwapRay {
  const a = aimWorldAngle(c), ux = Math.cos(a), uy = -Math.sin(a), x0 = c.x, y0 = c.y - c.look.size;
  const wet = b.waterLevel; // nothing under water can be hit
  const others = b.alive().filter((o) => o !== c && o.y - o.look.size < wet);
  for (let d = 0; d < SWAP.range; d += 2) {
    const x = x0 + ux * d, y = y0 + uy * d, end = { x0, y0, x, y };
    const char = others.find((o) => Math.hypot(o.x - x, o.y - o.look.size - y) < o.look.size);
    if (char) return { ...end, char };
    const box = b.crates.find((o) => o.y - 11 < wet && Math.abs(o.x - x) < 13 && y > o.y - 23 && y < o.y + 1) ?? b.hazards.find((o) => o.kind === 'barrel' && o.y - 14 < wet && Math.hypot(o.x - x, o.y - 14 - y) < 14);
    if (box) return { ...end, box };
    const barrel = b.barrels.find((o) => o.y < wet && Math.hypot(o.x - x, o.y - y) < BARREL.size);
    if (barrel) return { ...end, barrel };
    if (y >= wet || (d > c.look.size * 0.7 && b.terrain.isSolid(x, y))) return end;
    if (x < -200 || x > b.width + 200 || y < -1500) return end;
  }
  return { x0, y0, x: x0 + ux * SWAP.range, y: y0 + uy * SWAP.range };
}

/** Room for a body of radius r standing at (x, y): there, or a little beside or above it. Null when it would be inside the ground. */
function room(b: Battle, x: number, y: number, r: number): { x: number; y: number } | null {
  for (let up = 0; up <= 24; up += 3) for (const dx of [0, -5, 5, -10, 10]) if (!circleHitsTerrain(b.terrain, x + dx, y - up - r, r * 0.6)) return { x: x + dx, y: y - up };
  return null;
}
const inHard = (b: Battle, x: number, y: number, r: number): boolean => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].some(([dx, dy]) => b.terrain.isHard(x + dx, y + dy));

/** Fires the ray. The shooter and what it hits trade places; false when it was wasted. */
export function fireSwapRay(b: Battle, c: Character): boolean {
  const ray = swapRay(b, c), size = c.look.size, from = { x: c.x, y: c.y };
  const event = (hit: boolean, a = { x: ray.x0, y: ray.y0 }, z = { x: ray.x, y: ray.y }) =>
    b.weaponEvents.push({ kind: 'shot', charId: c.id, weaponId: SWAP_ID }, { kind: 'swap', weaponId: SWAP_ID, x0: ray.x0, y0: ray.y0, x1: ray.x, y1: ray.y, a, b: z, hit });
  const wasted = (why: string) => {
    event(false);
    b.sounds.push('swap_miss');
    b.float(c.x, c.y - size * 2 - 30, why, '#e0b0ff');
    return false;
  };
  const { char, box, barrel } = ray, target = char ?? box ?? barrel;
  if (!target) return wasted('Missed!');
  // its feet, how big it is, and how far from its feet its own (x, y) is
  const r = char ? char.look.size : barrel ? BARREL.size : 11, lift = barrel ? r : 0;
  const to = { x: target.x, y: target.y + lift };
  const mine = room(b, to.x, to.y, size), theirs = room(b, from.x, from.y, r);
  if (inHard(b, to.x, to.y - r, r * 0.6) || !mine || !theirs) return wasted('Can\u2019t swap with that!');
  land(b, c, mine);
  if (char) land(b, char, theirs);
  else { target.x = theirs.x; target.y = theirs.y - lift - 1; }
  if (barrel) { barrel.vx = barrel.vy = 0; wake(barrel); }
  for (const o of [...b.crates, ...b.hazards]) if (o === box) { o.vy = 0; if ('landed' in o) { o.landed = false; o.chute = false; } }
  event(true, { x: from.x, y: from.y - size }, { x: to.x, y: to.y - r });
  b.sounds.push('swap_zwip');
  b.particlesBurst(from.x, from.y - size, 14, '#c78aff', 170, 'spark');
  b.particlesBurst(to.x, to.y - r, 14, '#5af0dc', 170, 'spark');
  return true;
}

/** Puts a character down somewhere else, free of whatever it was doing. */
function land(b: Battle, c: Character, at: { x: number; y: number }): void {
  if (c.rope) releaseRope(c);
  b.leaveClimb(c);
  c.drill = c.cling = c.flip = c.spin = c.crouch = c.leap = undefined;
  c.x = at.x; c.y = at.y - 1; c.vx = 0; c.vy = 0; c.grounded = false; c.fallStartY = c.y;
}
