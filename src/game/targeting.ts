/**
 * Weapons that are used by clicking a spot on the map instead of being aimed. They all share this: which spots are
 * allowed, how wide the hit is, and how a homing missile gets there. The marker itself is in ui/targeting.ts and
 * render/targetMark.ts. A new strike weapon only needs `targeted: true` in data/items.ts to work the same way.
 */
import type { Character, WeaponSpec } from '../data/types';
import type { Battle } from './battle';
import { stepProjectile } from '../physics/projectile';
import { findGroundY } from '../terrain/collision';
import { METEOR } from '../physics/meteorSettings';
import { PHYS } from '../physics/constants';
import { clamp, deg } from '../math/vec';

/** 1 = flying from the left to the right */
export type Dir = 1 | -1;
export interface Target { x: number; y: number; dir?: Dir }
export interface Spot {
  /** where it hits, on the ground if there is any */
  x: number; y: number;
  ok: boolean;
  why: string;
  /** homing missile: the way to launch it (angle in the world, up is positive) */
  angle?: number; via?: { x: number; y: number };
}

/** 'sky' = something falls on the spot, 'missile' = it flies there from the player. */
export function targetKind(spec: WeaponSpec | undefined): 'sky' | 'missile' | null {
  return spec?.targeted ? 'sky' : spec?.kind === 'homing' ? 'missile' : null;
}

/** Space between two bombs of an airstrike where they land. */
export const BOMB_GAP = 30;

/** How wide the hit is on the ground. */
export function strikeWidth(spec: WeaponSpec): number {
  if (spec.kind === 'meteors') return METEOR.spread;
  return targetKind(spec) === 'sky' ? ((spec.count ?? 1) - 1) * BOMB_GAP + spec.radius * 2 : spec.radius * 2;
}

/** Gaps thinner than this are cracks in the rock, not a cave. */
const MIN_CAVE = 14;

/** The ground at `x` closest to `y`: down from the air, up from inside the rock. */
function floorAt(b: Battle, x: number, y: number): number {
  let fy = clamp(Math.round(y), 0, b.height - 1);
  if (b.isSolid(x, fy)) { while (fy > 0 && b.isSolid(x, fy - 1)) fy--; return fy; }
  return Math.min(findGroundY(b.terrain, x, fy) ?? b.height, b.waterLevel);
}

/** What something falling straight down at `x` hits first. */
export const skyFloor = (b: Battle, x: number): number => Math.min(findGroundY(b.terrain, clamp(x, 0, b.width - 1), 0) ?? b.height, b.waterLevel);

/** Is there a roof between the sky and the ground at (x, floor)? Rock that reaches down to the floor is a hill, not a roof. */
function roofed(b: Battle, x: number, floor: number): boolean {
  if (floor <= 1) return true; // solid up to the very top
  let rock = false, air = 0;
  for (let y = 0; y < floor; y += 2) {
    if (b.isSolid(x, y)) { rock = true; air = 0; } else if (rock && (air += 2) >= MIN_CAVE) return true;
  }
  return false;
}

/** Something `width` wide falling on (x, y). Not `ok` under a ceiling: in the middle, or over more than half of the area. */
export function skySpot(b: Battle, x: number, y: number, width: number): Spot {
  const cx = clamp(x, 20, b.width - 20), floor = floorAt(b, cx, y), n = 13;
  let covered = 0;
  for (let i = 0; i < n; i++) {
    const px = clamp(cx + width * (i / (n - 1) - 0.5), 0, b.width - 1);
    if (roofed(b, px, floorAt(b, px, floor - 30))) covered++;
  }
  const ok = !roofed(b, cx, floor) && covered <= n / 2;
  return { x: cx, y: floor, ok, why: ok ? '' : 'The ceiling is in the way' };
}

/** Launch angles a missile tries, steepest first: the longer way round also hits harder. */
const LAUNCH = [78, 62, 46, 30, 14, -4].map(deg);
/** If something is in the way it first climbs to a point this high above the spot. */
const OVER = [120, 220, 420, 700];
export const MISSILE_POWER = 0.8;
/** A click this deep inside the ground still means its surface. */
const DEEP = 90;
/** It may hit this far from the spot: something standing on it, or the edge of a crater. */
const NEAR = 34;

/** A homing missile launched to the side `dir`. Not `ok` when every way there ends in a wall. */
function missileSpot(b: Battle, c: Character, x: number, y: number, dir: Dir): Spot {
  const tx = clamp(x, 0, b.width - 1);
  let ty = clamp(y, -200, b.waterLevel);
  if (b.isSolid(tx, ty)) {
    const top = floorAt(b, tx, ty);
    if (ty - top > DEEP) return { x: tx, y: ty, ok: false, why: 'Inside the rock' };
    ty = top;
  }
  const ways: { up: number; via?: { x: number; y: number } }[] = LAUNCH.map((up) => ({ up }));
  for (const o of OVER) for (const up of [LAUNCH[0], LAUNCH[2]]) ways.push({ up, via: { x: tx, y: ty - o } });
  const w = b.world();
  for (const { up, via } of ways) {
    const angle = dir === 1 ? up : Math.PI - up, p = b.missile(c, angle, { x: tx, y: ty }, via);
    for (let t = 0; t < 7; t += PHYS.DT) {
      const hit = stepProjectile(p, w, PHYS.DT);
      if (!hit) continue;
      if (hit.type !== 'gone' && Math.hypot(hit.x - tx, hit.y - ty) < NEAR) return { x: tx, y: ty, ok: true, why: '', angle, via };
      break;
    }
  }
  return { x: tx, y: ty, ok: false, why: 'No way through' };
}

/** Where the weapon in `c`'s hand would hit when the player points at (x, y). */
export function targetSpot(b: Battle, c: Character, spec: WeaponSpec, x: number, y: number, dir: Dir): Spot {
  return targetKind(spec) === 'missile' ? missileSpot(b, c, x, y, dir) : skySpot(b, x, y, strikeWidth(spec));
}

/** The outline of the ground that will be hit, in pieces: it stops at cliffs, water and the edge of the map. */
export function hitGround(b: Battle, spec: WeaponSpec, spot: Spot): { x: number; y: number }[][] {
  const half = strikeWidth(spec) / 2, sky = targetKind(spec) === 'sky', out: { x: number; y: number }[][] = [];
  let line: { x: number; y: number }[] = [];
  const cut = () => { if (line.length > 2) out.push(line); line = []; };
  for (let x = Math.ceil(spot.x - half); x <= spot.x + half; x += 4) {
    if (x < 0 || x >= b.width) { cut(); continue; }
    const y = sky ? skyFloor(b, x) : floorAt(b, x, spot.y - 24), last = line[line.length - 1];
    if (last && Math.abs(last.y - y) > 26) cut();
    if (y <= 1 || y >= Math.min(b.waterLevel, b.height) || (!sky && Math.abs(y - spot.y) > half)) { cut(); continue; }
    line.push({ x, y });
  }
  cut();
  return out;
}
