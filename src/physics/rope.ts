/**
 * Grappling hook: a ninja rope like the one in Worms. All its numbers are in ropeSettings.ts.
 * - the hook flies in a straight line and sticks to any terrain; a near miss snaps to the closest edge
 * - attached, the character is a real pendulum: gravity, LEFT/RIGHT push, and a rope that only pulls
 * - pulling the rope in speeds the swing up (angular momentum is kept)
 * - the rope bends around terrain corners and straightens when you swing back
 * - letting go keeps the velocity
 * Fixed dt, terrain mask only and no dice, so both co-op games play it the same way.
 */
import type { Character, Rope } from '../data/types';
import type { TerrainMask } from '../terrain/mask';
import { PHYS } from './constants';
import { ROPE } from './ropeSettings';
import { getSurfaceNormal } from '../terrain/collision';
import { sweepSegment } from './ballistics';

export interface RopeInput { swing: -1 | 0 | 1; climb: -1 | 0 | 1 }
/** 'attached': the hook just stuck. 'missed': it found nothing. 'loose': the ground it was in is gone. */
export type RopeEvent = 'attached' | 'missed' | 'loose';
interface Pt { x: number; y: number }

const MAX_BENDS = 40;
const center = (c: Character): Pt => ({ x: c.x, y: c.y - c.look.size });
const dist = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.y - b.y);
/** z of (b - a) x (p - a): which side of the line a->b the point p is on */
const cross = (a: Pt, b: Pt, p: Pt): number => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);

/** Longest rope on this map, px. */
export const maxRope = (t: TerrainMask): number => ROPE.maxLength * t.width;

// ------------------------------------------------------------------ aiming

export interface HookAim { angle: number; x: number; y: number; hit: boolean; snapped: boolean }

/** Where a hook fired at `angle` (radians, up is positive) would stick. The aim line and the shot both use this. */
export function aimHook(t: TerrainMask, from: Pt, angle: number): HookAim {
  const max = maxRope(t), ux = Math.cos(angle), uy = -Math.sin(angle);
  const solid = (x: number, y: number) => t.isSolid(x, y);
  const end = { x: from.x + ux * max, y: from.y + uy * max };
  const hit = sweepSegment(from.x, from.y, end.x, end.y, solid);
  if (hit) return { angle, x: hit.freeX, y: hit.freeY, hit: true, snapped: false };
  // nothing on the line: the closest edge beside it, not counting the ground the character stands on
  for (let off = 1; off <= ROPE.aimAssist; off++) {
    for (let d = 45; d <= max; d += 2) {
      for (const side of [-1, 1]) {
        const x = from.x + ux * d - uy * off * side, y = from.y + uy * d + ux * off * side;
        if (!t.isSolid(x, y)) continue;
        // aim a little past the edge, so the hook really catches it
        const a = Math.atan2(-(y - from.y), x - from.x);
        const h = sweepSegment(from.x, from.y, from.x + Math.cos(a) * max, from.y - Math.sin(a) * max, solid);
        if (h) return { angle: a, x: h.freeX, y: h.freeY, hit: true, snapped: true };
      }
    }
  }
  return { angle, ...end, hit: false, snapped: false };
}

// ------------------------------------------------------------------ fire and release

export function fireHook(c: Character, t: TerrainMask, worldAngle: number): void {
  const p = center(c), { angle } = aimHook(t, p, worldAngle);
  c.rope = {
    state: 'flying',
    hx: p.x, hy: p.y, ox: p.x, oy: p.y,
    hvx: Math.cos(angle) * ROPE.hookSpeed, hvy: -Math.sin(angle) * ROPE.hookSpeed,
    anchors: [], length: 0,
  };
}

/** Let go. The velocity stays, so you fly off in the direction of the swing. */
export function releaseRope(c: Character): void {
  if (!c.rope) return;
  const wasAttached = c.rope.state === 'attached';
  c.rope = undefined;
  if (wasAttached) { c.grounded = false; c.fallStartY = c.y; }
}

/** From the hook to the character: hook, bends, body. */
export function ropePath(c: Character): Pt[] {
  const r = c.rope;
  if (!r) return [];
  return r.state === 'flying' ? [{ x: r.hx, y: r.hy }, center(c)] : [...r.anchors, center(c)];
}

// ------------------------------------------------------------------ one step

function stepHook(c: Character, r: Rope, t: TerrainMask, dt: number): 'attached' | 'missed' | null {
  const nx = r.hx + r.hvx * dt, ny = r.hy + r.hvy * dt;
  const hit = sweepSegment(r.hx, r.hy, nx, ny, (x, y) => t.isSolid(x, y));
  const max = maxRope(t), from = { x: r.ox, y: r.oy };
  if (hit && dist({ x: hit.freeX, y: hit.freeY }, from) <= max) {
    r.state = 'attached';
    r.hx = hit.freeX; r.hy = hit.freeY;
    r.anchors = [{ x: hit.freeX, y: hit.freeY }];
    r.length = Math.max(ROPE.minLength, dist(r.anchors[0], center(c)));
    if (c.grounded) c.y -= 1;
    c.grounded = false;
    // the character may have moved behind a corner while the hook was in the air
    const p = center(c);
    wrap(t, r, p, p);
    return 'attached';
  }
  r.hx = nx; r.hy = ny;
  return hit || dist({ x: nx, y: ny }, from) >= max ? 'missed' : null;
}

/**
 * One fixed step. While the hook is still flying only the hook moves (the caller keeps moving the character);
 * once attached this moves the character.
 */
export function stepRope(c: Character, t: TerrainMask, dt: number, input: RopeInput): RopeEvent | null {
  const r = c.rope;
  if (!r) return null;
  if (r.state === 'flying') {
    const res = stepHook(c, r, t, dt);
    if (res === 'missed') c.rope = undefined;
    return res;
  }
  if (!nearSolid(t, r.anchors[0], 5)) { releaseRope(c); return 'loose'; }
  dropLostBends(t, r);

  const rad = c.look.size;
  const p = center(c);
  let pivot = r.anchors[r.anchors.length - 1];
  let d = dist(p, pivot) || 1;
  let ux = (p.x - pivot.x) / d, uy = (p.y - pivot.y) / d; // away from the pivot
  const taut = d >= r.length - 0.5;

  // pull in or pay out
  if (input.climb) {
    const old = r.length, room = Math.max(0, maxRope(t) - ropeLength(r));
    const want = old - input.climb * ROPE.reelSpeed * dt;
    r.length = input.climb > 0 ? Math.max(Math.min(old, ROPE.minLength), want) : Math.min(want, old + room);
    if (taut && input.climb > 0) {
      // a shorter pendulum swings faster: speed x length stays the same
      const vt = -c.vx * uy + c.vy * ux, gain = vt * (old / r.length - 1);
      c.vx -= uy * gain; c.vy += ux * gain;
    }
  }

  // gravity, the push along the swing (whichever way round is left or right on screen), air
  const tx = -uy, ty = ux, way = Math.sign(tx) || 1;
  c.vx += input.swing * way * tx * ROPE.swingForce * dt;
  c.vy += input.swing * way * ty * ROPE.swingForce * dt + PHYS.CHAR_GRAVITY * dt;
  c.vx *= 1 - ROPE.airDrag * dt; c.vy *= 1 - ROPE.airDrag * dt;
  const speed = Math.hypot(c.vx, c.vy);
  if (speed > ROPE.maxSpeed) { c.vx *= ROPE.maxSpeed / speed; c.vy *= ROPE.maxSpeed / speed; }
  if (input.swing) c.facing = input.swing;

  // move at most 2 px at a time, so neither the body nor the rope can skip over a thin piece of ground
  const steps = Math.max(1, Math.ceil((Math.min(speed, ROPE.maxSpeed) * dt) / 2)), h = dt / steps;
  for (let i = 0; i < steps; i++) {
    const was = { x: p.x, y: p.y };
    d = dist(p, pivot) || 1; ux = (p.x - pivot.x) / d; uy = (p.y - pivot.y) / d;
    let nx = p.x + c.vx * h, ny = p.y + c.vy * h;
    const nd = Math.hypot(nx - pivot.x, ny - pivot.y);
    if (nd > r.length) {
      // the rope is tight: stay on the circle, and turn the speed along it instead of losing some every step
      const vx = (nx - pivot.x) / nd, vy = (ny - pivot.y) / nd;
      const along = d >= r.length - 0.5 && c.vx * ux + c.vy * uy >= 0 ? -c.vx * uy + c.vy * ux : -c.vx * vy + c.vy * vx;
      nx = pivot.x + vx * r.length; ny = pivot.y + vy * r.length;
      c.vx = -vy * along; c.vy = vx * along;
    }
    if (!bodyHits(t, nx, ny, rad)) { p.x = nx; p.y = ny; }
    else {
      const n = getSurfaceNormal(t, nx, ny, rad + 2);
      const into = -(c.vx * n.x + c.vy * n.y);
      if (into > 0) {
        // a real hit bounces and scrapes some speed off; leaning on a wall only slides along it
        const hard = into > 40, k = hard ? 1 + ROPE.bounce : 1;
        c.vx += k * into * n.x; c.vy += k * into * n.y;
        if (hard) { const rub = 0.9; const vn = c.vx * n.x + c.vy * n.y; c.vx = vn * n.x + (c.vx - vn * n.x) * rub; c.vy = vn * n.y + (c.vy - vn * n.y) * rub; }
      }
      for (let k = 1; k <= 4; k++) if (!bodyHits(t, nx + n.x * k, ny + n.y * k, rad)) { p.x = nx + n.x * k; p.y = ny + n.y * k; break; }
    }
    unwrap(t, r, p);
    wrap(t, r, p, was);
    pivot = r.anchors[r.anchors.length - 1];
  }
  // pulled against a wall that is in the way: the rope can't get shorter than it really is
  r.length = Math.max(r.length, dist(p, pivot) - 4);

  c.x = p.x; c.y = p.y + rad;
  c.grounded = false;
  c.fallStartY = c.y;
  return null;
}

// ------------------------------------------------------------------ bends

/** All of the rope: the parts between bends and the free part. */
function ropeLength(r: Rope): number {
  let sum = r.length;
  for (let i = 1; i < r.anchors.length; i++) sum += dist(r.anchors[i - 1], r.anchors[i]);
  return sum;
}

/** Middle of the first solid stretch on the line from the pivot to the body, or null when it is clear. */
function blockedAt(t: TerrainMask, a: Pt, b: Pt): Pt | null {
  const len = dist(a, b), ux = (b.x - a.x) / (len || 1), uy = (b.y - a.y) / (len || 1);
  // the pivot itself touches the ground, and the last bit is inside the body
  for (let s = 5; s < len - 5; s += 1.5) {
    if (!t.isSolid(a.x + ux * s, a.y + uy * s)) continue;
    let e = s;
    while (e < len - 5 && t.isSolid(a.x + ux * e, a.y + uy * e)) e += 1.5;
    return { x: a.x + ux * (s + e) / 2, y: a.y + uy * (s + e) / 2 };
  }
  return null;
}

/** Bend the rope around every corner that has come between the pivot and the body. `was`: the body one step ago. */
function wrap(t: TerrainMask, r: Rope, p: Pt, was: Pt): void {
  for (let i = 0; i < 6 && r.anchors.length < MAX_BENDS; i++) {
    const pivot = r.anchors[r.anchors.length - 1];
    const m = blockedAt(t, pivot, p);
    if (!m) return;
    const len = dist(pivot, p), nx = -(p.y - pivot.y) / len, ny = (p.x - pivot.x) / len;
    // the corner's tip points to the side the rope came from
    const out = (side: number): number => { for (let k = 1; k <= 160; k++) if (!t.isSolid(m.x + nx * k * side, m.y + ny * k * side)) return k; return Infinity; };
    const from = Math.sign(cross(pivot, p, was));
    const plus = out(1), minus = out(-1);
    const side = from && (from > 0 ? plus : minus) <= 14 ? from : plus <= minus ? 1 : -1;
    const k = (side > 0 ? plus : minus) + 1.5;
    if (!Number.isFinite(k)) return;
    const bend = { x: m.x + nx * k * side, y: m.y + ny * k * side, side: 0 };
    const seg = dist(pivot, bend);
    if (seg < 4 || dist(bend, p) < 4) return;
    bend.side = Math.sign(cross(pivot, bend, p)) || 1;
    r.length = Math.max(4, r.length - seg);
    r.anchors.push(bend);
  }
}

/** Take the last bends out again once the body has swung back past them. */
function unwrap(t: TerrainMask, r: Rope, p: Pt): void {
  while (r.anchors.length > 1) {
    const prev = r.anchors[r.anchors.length - 2], cur = r.anchors[r.anchors.length - 1];
    const seg = dist(prev, cur);
    // sine of the bend: positive while the rope still leans on the corner
    const bent = (cross(prev, cur, p) * (cur.side ?? 1)) / (seg * (dist(cur, p) || 1));
    if (bent > -0.01 || (bent > -0.2 && blockedAt(t, prev, p))) return;
    r.length += seg;
    r.anchors.pop();
  }
}

/** A corner that was blown away no longer holds the rope. */
function dropLostBends(t: TerrainMask, r: Rope): void {
  for (let i = r.anchors.length - 1; i > 0; i--) {
    if (nearSolid(t, r.anchors[i], 6)) continue;
    const before = ropeLength(r);
    r.anchors.splice(i, 1);
    r.length += before - ropeLength(r);
  }
}

// ------------------------------------------------------------------ terrain checks

function nearSolid(t: TerrainMask, p: Pt, r: number): boolean {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r && t.isSolid(p.x + x, p.y + y)) return true;
  return false;
}

const RING = Array.from({ length: 12 }, (_, i) => ({ x: Math.cos((i / 6) * Math.PI) * 0.85, y: Math.sin((i / 6) * Math.PI) * 0.85 }));
function bodyHits(t: TerrainMask, cx: number, cy: number, r: number): boolean {
  if (t.isSolid(cx, cy)) return true;
  for (const q of RING) if (t.isSolid(cx + q.x * r, cy + q.y * r)) return true;
  return false;
}
