/**
 * Grappling hook / ninja rope in the Worms Armageddon style:
 * - the hook flies straight (no gravity) up to ROPE_MAX; it sticks to any terrain it touches
 * - attached, the character is a pendulum bob: gravity + A/D swing force, rope only pulls (taut, never pushes)
 * - W/S shortens/lengthens the rope
 * - the rope wraps around terrain corners (new pivot) and unwraps when the line clears
 * - release keeps the swing momentum, and the hook can be re-fired mid-air
 * Fixed dt, terrain mask only, so it is deterministic like everything else.
 */
import type { Character, Rope } from '../data/types';
import type { TerrainMask } from '../terrain/mask';
import { PHYS } from './constants';
import { getSurfaceNormal, lineOfSight } from '../terrain/collision';
import { sweepSegment } from './ballistics';

export interface RopeInput { swing: -1 | 0 | 1; climb: -1 | 0 | 1 }

const center = (c: Character) => ({ x: c.x, y: c.y - c.look.size });

export function fireHook(c: Character, worldAngle: number): void {
  const p = center(c);
  c.rope = {
    state: 'flying',
    hx: p.x, hy: p.y,
    hvx: Math.cos(worldAngle) * PHYS.ROPE_HOOK_SPEED,
    hvy: -Math.sin(worldAngle) * PHYS.ROPE_HOOK_SPEED,
    anchors: [], length: 0,
  };
}

export function releaseRope(c: Character): void {
  if (!c.rope) return;
  const wasAttached = c.rope.state === 'attached';
  c.rope = undefined;
  if (wasAttached) { c.grounded = false; c.fallStartY = c.y; }
}

/** Total rope length in use (for drawing / debug). */
export function ropePath(c: Character): { x: number; y: number }[] {
  const r = c.rope;
  if (!r) return [];
  const p = center(c);
  return r.state === 'flying' ? [p, { x: r.hx, y: r.hy }] : [...r.anchors, p];
}

/** Advance the flying hook. Returns 'attached' | 'missed' | null. */
function stepHook(c: Character, r: Rope, t: TerrainMask, dt: number): 'attached' | 'missed' | null {
  const nx = r.hx + r.hvx * dt, ny = r.hy + r.hvy * dt;
  const hit = sweepSegment(r.hx, r.hy, nx, ny, (x, y) => t.isSolid(x, y));
  const p = center(c);
  if (hit) {
    const len = Math.hypot(hit.freeX - p.x, hit.freeY - p.y);
    r.state = 'attached';
    r.anchors = [{ x: hit.freeX, y: hit.freeY }];
    r.length = Math.max(PHYS.ROPE_MIN, Math.min(PHYS.ROPE_MAX, len));
    c.grounded = false;
    c.y -= 1;
    return 'attached';
  }
  r.hx = nx; r.hy = ny;
  if (Math.hypot(r.hx - p.x, r.hy - p.y) > PHYS.ROPE_MAX || r.hx < -200 || r.hx > t.width + 200 || r.hy < -800) return 'missed';
  return null;
}

/**
 * One fixed step of rope physics. Returns 'missed' when a flying hook found nothing
 * (rope is removed), otherwise null.
 */
export function stepRope(c: Character, t: TerrainMask, dt: number, input: RopeInput): 'missed' | null {
  const r = c.rope;
  if (!r) return null;
  if (r.state === 'flying') {
    const res = stepHook(c, r, t, dt);
    if (res === 'missed') { c.rope = undefined; return 'missed'; }
    if (res !== 'attached') return null;
  }
  const rad = c.look.size;
  let pivot = r.anchors[r.anchors.length - 1];
  let px = c.x, py = c.y - rad;

  // climb / descend
  if (input.climb) r.length = Math.max(PHYS.ROPE_MIN, Math.min(PHYS.ROPE_MAX, r.length - input.climb * PHYS.ROPE_CLIMB * dt));

  // forces: gravity + swing (perpendicular to rope), light air drag
  let dx = px - pivot.x, dy = py - pivot.y;
  let d = Math.hypot(dx, dy) || 1;
  const tx = -dy / d, ty = dx / d; // tangent (counter-clockwise)
  // A/D pushes left/right along the tangent, whichever way that points on screen
  const tangentSign = Math.sign(tx) || 1;
  c.vx += input.swing * tangentSign * tx * PHYS.ROPE_SWING * dt;
  c.vy += input.swing * tangentSign * ty * PHYS.ROPE_SWING * dt + PHYS.CHAR_GRAVITY * dt;
  c.vx *= 1 - 0.15 * dt;
  c.vy *= 1 - 0.15 * dt;
  const sp = Math.hypot(c.vx, c.vy);
  if (sp > 900) { c.vx *= 900 / sp; c.vy *= 900 / sp; }
  if (input.swing) c.facing = input.swing;

  // integrate with sub-steps + terrain collision
  const steps = Math.max(1, Math.ceil((sp * dt) / 2));
  for (let i = 0; i < steps; i++) {
    const nx = px + (c.vx * dt) / steps, ny = py + (c.vy * dt) / steps;
    if (bodyHits(t, nx, ny, rad)) {
      const n = getSurfaceNormal(t, nx, ny, rad + 2);
      const vn = c.vx * n.x + c.vy * n.y;
      if (vn < 0) { c.vx -= 1.35 * vn * n.x; c.vy -= 1.35 * vn * n.y; } // bounce off with some damping
      c.vx *= 0.85; c.vy *= 0.85;
      // push out
      for (let k = 0; k < 6 && bodyHits(t, px, py, rad); k++) { px += n.x; py += n.y; }
      break;
    }
    px = nx; py = ny;
  }

  // rope constraint: only pulls when taut
  dx = px - pivot.x; dy = py - pivot.y;
  d = Math.hypot(dx, dy) || 1;
  if (d > r.length) {
    const ux = dx / d, uy = dy / d;
    const cx = pivot.x + ux * r.length, cy = pivot.y + uy * r.length;
    if (!bodyHits(t, cx, cy, rad)) { px = cx; py = cy; }
    const vr = c.vx * ux + c.vy * uy;
    if (vr > 0) { c.vx -= vr * ux; c.vy -= vr * uy; }
  }

  // wrap around corners: if the line pivot->body is blocked, add a new pivot at the corner
  if (!lineOfSight(t, pivot.x, pivot.y, px, py, 2)) {
    const corner = cornerPoint(t, px, py, pivot.x, pivot.y);
    const seg = corner ? Math.hypot(corner.x - pivot.x, corner.y - pivot.y) : 0;
    if (corner && seg > 3 && r.anchors.length < 24) {
      r.length = Math.max(PHYS.ROPE_MIN, r.length - seg);
      corner.side = Math.sign(cross(pivot, corner, px, py)) || 1;
      r.anchors.push(corner);
      pivot = corner;
    }
  }
  // unwrap: previous pivot visible again AND the body swung back across the bend line
  while (r.anchors.length > 1) {
    const prev = r.anchors[r.anchors.length - 2];
    const cur = r.anchors[r.anchors.length - 1];
    const side = Math.sign(cross(prev, cur, px, py));
    if (side === cur.side || !lineOfSight(t, prev.x, prev.y, px, py, 2)) break;
    r.length += Math.hypot(cur.x - prev.x, cur.y - prev.y);
    r.anchors.pop();
    pivot = prev;
  }

  c.x = px; c.y = py + rad;
  c.grounded = false;
  c.fallStartY = c.y;
  return null;
}

/** z of (b - a) x (p - a): which side of line a->b the point p is on */
function cross(a: { x: number; y: number }, b: { x: number; y: number }, px: number, py: number): number {
  return (b.x - a.x) * (py - a.y) - (b.y - a.y) * (px - a.x);
}

function bodyHits(t: TerrainMask, cx: number, cy: number, r: number): boolean {
  if (t.isSolid(cx, cy)) return true;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    if (t.isSolid(cx + Math.cos(a) * r * 0.85, cy + Math.sin(a) * r * 0.85)) return true;
  }
  return false;
}

/** Walk from the body toward the old pivot; the last free point before rock is the corner. */
function cornerPoint(t: TerrainMask, bx: number, by: number, ax: number, ay: number): { x: number; y: number; side?: number } | null {
  const len = Math.hypot(ax - bx, ay - by);
  const n = Math.max(1, Math.ceil(len / 1.5));
  let fx = bx, fy = by;
  for (let i = 1; i < n; i++) {
    const k = i / n;
    const x = bx + (ax - bx) * k, y = by + (ay - by) * k;
    if (t.isSolid(x, y)) {
      // nudge the corner slightly away from the rock so the next LOS test passes
      const nrm = getSurfaceNormal(t, x, y, 4);
      return { x: fx + nrm.x * 1.5, y: fy + nrm.y * 1.5 };
    }
    fx = x; fy = y;
  }
  return null;
}
