/**
 * Meteor Shower: choosing the spot, the falling rocks, and the embers they leave.
 * The state (battle.shower, battle.embers) is plain data on the Battle, so co-op saves and compares it with everything else.
 */
import type { Character, WeaponSpec } from '../data/types';
import type { Battle } from './battle';
import type { Projectile } from '../physics/projectile';
import { findGroundY } from '../terrain/collision';
import { METEOR } from '../physics/meteorSettings';
import { fireOnWater, touchFire } from './oilBarrels';
import { clamp } from '../math/vec';

export const METEOR_ID = 'meteor_shower';

export interface MeteorShower {
  ownerId: string;
  /** middle of the marked area, on the ground */
  x: number; y: number;
  /** 1 = they come from the left, flying right */
  dir: 1 | -1;
  /** seconds since it was called */
  t: number;
  /** when each one sets off, and where it should land */
  drops: { t: number; x: number }[];
  total: number;
  landed: number;
  /** after the last hit: seconds until it is over */
  end: number;
}

export interface Ember { x: number; y: number; vx: number; vy: number; ownerId: string; /** turn changes left */ turns: number }

export interface MeteorSpot { x: number; y: number; ok: boolean; why: string }

/** The meteors start this high above the map. */
const TOP = -90;
/** Embers reach this far. */
const EMBER_R = 13;
/** Gaps thinner than this are cracks in the rock, not a cave. */
const MIN_CAVE = 14;
/** Slow motion covers the last bit of the fall and the first of the explosion. */
const SLOW_BEFORE = 0.2, SLOW_AFTER = 0.16;

// ------------------------------------------------------------------ choosing the spot

/** The ground at `x` closest to `y`: down from the air, up from inside the rock. */
function floorAt(b: Battle, x: number, y: number): number {
  let fy = clamp(Math.round(y), 0, b.height - 1);
  if (b.isSolid(x, fy)) { while (fy > 0 && b.isSolid(x, fy - 1)) fy--; return fy; }
  return Math.min(findGroundY(b.terrain, x, fy) ?? b.height, b.waterLevel);
}

/** Is there a roof between the sky and the ground at (x, floor)? Rock that reaches down to the floor is a hill, not a roof. */
function roofed(b: Battle, x: number, floor: number): boolean {
  if (floor <= 1) return true; // solid up to the very top
  let rock = false, air = 0;
  for (let y = 0; y < floor; y += 2) {
    if (b.isSolid(x, y)) { rock = true; air = 0; } else if (rock && (air += 2) >= MIN_CAVE) return true;
  }
  return false;
}

/** Where a shower called at (x, y) comes down. Not `ok` under a ceiling: in the middle, or over more than half of the area. */
export function meteorSpot(b: Battle, x: number, y: number): MeteorSpot {
  const cx = clamp(x, 20, b.width - 20), floor = floorAt(b, cx, y), n = 13;
  let covered = 0;
  for (let i = 0; i < n; i++) {
    const px = clamp(cx + METEOR.spread * (i / (n - 1) - 0.5), 0, b.width - 1);
    if (roofed(b, px, floorAt(b, px, floor - 30))) covered++;
  }
  const ok = !roofed(b, cx, floor) && covered <= n / 2;
  return { x: cx, y: floor, ok, why: ok ? '' : 'The ceiling is in the way' };
}

// ------------------------------------------------------------------ the shower

export function startShower(b: Battle, c: Character, spot: { x: number; y: number }, dir: 1 | -1): void {
  const n = Math.max(1, Math.round(METEOR.count));
  // one in each part of the area, in a random order, so together they flatten all of it
  const xs = Array.from({ length: n }, (_, i) => spot.x + METEOR.spread * ((i + b.rng()) / n - 0.5));
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(b.rng() * (i + 1)); [xs[i], xs[j]] = [xs[j], xs[i]]; }
  b.shower = { ownerId: c.id, x: spot.x, y: spot.y, dir, t: 0, drops: xs.map((x, i) => ({ t: METEOR.warning + i * METEOR.delay, x })), total: n, landed: 0, end: 0 };
  b.banner = { text: 'Meteor shower!', t: 1.6, color: '#ff8a4a' };
  b.sounds.push('meteor_rumble');
}

const falling = (b: Battle): Projectile[] => b.projectiles.filter((p) => p.weaponId === METEOR_ID && !p.dead);

export function updateShower(b: Battle, dt: number, spec: WeaponSpec, launch: (weaponId: string, spec: WeaponSpec, x: number, y: number, vx: number, vy: number) => void): void {
  const s = b.shower;
  if (!s) return;
  s.t += dt;
  while (s.drops.length && s.t >= s.drops[0].t) {
    const { x } = s.drops.shift()!, ground = Math.min(findGroundY(b.terrain, clamp(x, 0, b.width - 1), 0) ?? b.waterLevel, b.waterLevel), fall = ground - TOP;
    // in from the side, but not from so far out that it counts as gone
    const from = clamp(x - s.dir * METEOR.slant * fall, -250, b.width + 250);
    launch(METEOR_ID, { ...spec, kind: 'mortar', damage: METEOR.damage, radius: METEOR.radius, knockback: METEOR.knockback, windFactor: METEOR.wind, gravityFactor: 0, status: { id: 'burning', turns: 1, value: METEOR.burnDamage } }, from, TOP, ((x - from) / fall) * METEOR.speed, METEOR.speed);
    b.sounds.push('meteor_whistle');
  }
  if (s.landed >= s.total && (s.end -= dt) <= 0) b.shower = null;
}

/** One is down. `hit` = it exploded; otherwise it fell into the water or off the map. */
export function meteorLanded(b: Battle, p: Projectile, hit: { x: number; y: number } | null): void {
  const s = b.shower;
  if (hit) {
    for (let i = 0; i < METEOR.embers; i++) {
      const side = METEOR.embers === 1 ? 0 : (i / (METEOR.embers - 1)) * 2 - 1;
      // out of the middle of the hole, which is where there is surely room
      b.embers.push({ x: hit.x, y: hit.y - 4, vx: side * METEOR.crater * 2 + (b.rng() - 0.5) * 50, vy: -150 - b.rng() * 90, ownerId: p.ownerId, turns: METEOR.emberTurns });
    }
    b.shake = Math.max(b.shake, METEOR.shake + METEOR.shakeGrow * (s?.landed ?? 0));
    b.particlesBurst(hit.x, hit.y - 8, 10, '#8a7466', 110, 'smoke');
  }
  if (!s || ++s.landed < s.total) return;
  s.end = SLOW_AFTER;
  if (b.embers.length) b.sounds.push('fire_crackle');
}

/** The last meteor is about to hit, or has just hit: the moment for slow motion. */
export function lastImpact(b: Battle): boolean {
  const s = b.shower;
  if (!s || s.drops.length) return false;
  if (s.landed >= s.total) return true;
  const p = falling(b);
  if (p.length !== 1) return false;
  for (let t = 0; t <= SLOW_BEFORE; t += 0.02) if (b.isSolid(p[0].x + p[0].vx * t, p[0].y + p[0].vy * t)) return true;
  return false;
}

// ------------------------------------------------------------------ embers

const isWet = (b: Battle, y: number) => y >= b.waterLevel;

export function updateEmbers(b: Battle, dt: number): void {
  if (!b.embers.length) return;
  for (const e of b.embers) {
    // they fly out of the crater, lie on the ground, and fall again when it is blown away
    if (!b.isSolid(e.x, e.y + 1)) {
      e.vy = Math.min(e.vy + 700 * dt, 600);
      const nx = e.x + e.vx * dt, ny = e.y + e.vy * dt;
      if (b.isSolid(nx, e.y)) e.vx = 0; else e.x = nx;
      if (e.vy < 0) { if (b.isSolid(e.x, ny)) e.vy = 0; else e.y = ny; } else while (e.y < ny && !b.isSolid(e.x, e.y + 1)) e.y++;
    } else { e.vx = 0; e.vy = 0; }
    if (isWet(b, e.y)) { fireOnWater(b, e.x); b.particlesBurst(e.x, b.waterLevel, 3, '#e8e0d8', 40, 'smoke'); continue; }
    touchFire(b, e.x, e.y, EMBER_R, e.ownerId);
    for (const c of b.alive()) {
      if (c.totem || c.statuses.some((s) => s.id === 'burning')) continue;
      if (Math.abs(c.x - e.x) < c.look.size * 0.6 + EMBER_R * 0.6 && e.y > c.y - c.look.size * 2 && e.y < c.y + 12) b.burnFromEmber(c);
    }
  }
  b.embers = b.embers.filter((e) => !isWet(b, e.y) && e.x > -50 && e.x < b.width + 50 && e.y < b.height + 60);
}

/** Every new turn. */
export function ageEmbers(b: Battle): void {
  for (const e of b.embers) if (e.turns <= 0) b.particlesBurst(e.x, e.y - 4, 2, '#4a4058', 40, 'smoke');
  b.embers = b.embers.filter((e) => e.turns-- > 0);
}
