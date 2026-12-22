import { PHYS } from './constants';
import { clamp, isFiniteNum } from '../math/vec';

/** Pure ballistic state. */
export interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface FlightEnv {
  /** wind in [-1, 1] */
  wind: number;
  windFactor: number;
  gravityFactor: number;
}

export type SolidFn = (x: number, y: number) => boolean;

/**
 * Advance a body one fixed step (semi-implicit Euler). Pure: returns a new body.
 * The same function is used by the engine, the trajectory preview and the AI solver.
 */
export function stepBody(b: Body, dt: number, env: FlightEnv): Body {
  const ax = clamp(env.wind, -1, 1) * PHYS.WIND_ACCEL * env.windFactor - b.vx * PHYS.DRAG;
  const ay = PHYS.GRAVITY * env.gravityFactor - b.vy * PHYS.DRAG;
  const vx = b.vx + ax * dt;
  const vy = b.vy + ay * dt;
  return { x: b.x + vx * dt, y: b.y + vy * dt, vx, vy };
}

/**
 * World-space launch velocity. `angle` is measured from +x axis, counter-clockwise
 * (screen y is down, so up is negative y). Power is clamped and floored so a
 * zero-power shot still leaves the barrel instead of producing NaNs or a stuck shell.
 */
export function launchVelocity(angle: number, power: number, speed: number): { vx: number; vy: number } {
  const a = isFiniteNum(angle) ? angle : 0;
  const p = clamp(isFiniteNum(power) ? power : 0, PHYS.MIN_POWER, 1);
  const s = Math.max(0, isFiniteNum(speed) ? speed : 0);
  return { vx: Math.cos(a) * s * p, vy: -Math.sin(a) * s * p };
}

/** Convert a character-relative aim (0 = level, + = up) and facing into a world angle. */
export function worldAngle(aim: number, facing: 1 | -1): number {
  return facing === 1 ? aim : Math.PI - aim;
}

/**
 * Swept segment test: walk from (x0,y0) to (x1,y1) in <= SWEEP_STEP increments and
 * return the first solid sample (and the last free one) or null. Prevents fast
 * projectiles from tunnelling through thin terrain.
 */
export function sweepSegment(
  x0: number, y0: number, x1: number, y1: number, isSolid: SolidFn,
): { x: number; y: number; freeX: number; freeY: number } | null {
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  const steps = Math.max(1, Math.ceil(len / PHYS.SWEEP_STEP));
  let fx = x0, fy = y0;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const x = x0 + dx * t, y = y0 + dy * t;
    if (isSolid(x, y)) return { x, y, freeX: fx, freeY: fy };
    fx = x; fy = y;
  }
  return null;
}

export interface SimOptions {
  env: FlightEnv;
  isSolid: SolidFn;
  bounds: { width: number; height: number; waterLevel: number };
  maxTime?: number;
  /** optional: called each step; return true to stop (e.g. character hit) */
  hitTest?: (x: number, y: number) => boolean;
  /** record a point every N steps (0 = none) */
  sampleEvery?: number;
  /** ignore terrain (railgun) */
  piercing?: boolean;
}

export type SimEnd = 'terrain' | 'hit' | 'water' | 'out' | 'timeout';

export interface SimResult {
  end: SimEnd;
  x: number;
  y: number;
  time: number;
  points: { x: number; y: number }[];
}

/** Simulate a non-bouncing projectile until it hits something. Pure given its inputs. */
export function simulateFlight(start: Body, opts: SimOptions): SimResult {
  const dt = PHYS.DT;
  const maxTime = opts.maxTime ?? PHYS.MAX_FLIGHT;
  const points: { x: number; y: number }[] = [{ x: start.x, y: start.y }];
  let b = start;
  let t = 0;
  let n = 0;
  const { width, waterLevel } = opts.bounds;
  const M = PHYS.OUT_OF_BOUNDS_MARGIN;
  while (t < maxTime) {
    const nb = stepBody(b, dt, opts.env);
    t += dt;
    n++;
    if (!opts.piercing) {
      const hit = sweepSegment(b.x, b.y, nb.x, nb.y, opts.isSolid);
      if (hit) {
        points.push({ x: hit.x, y: hit.y });
        return { end: 'terrain', x: hit.freeX, y: hit.freeY, time: t, points };
      }
    }
    if (opts.hitTest && opts.hitTest(nb.x, nb.y)) {
      points.push({ x: nb.x, y: nb.y });
      return { end: 'hit', x: nb.x, y: nb.y, time: t, points };
    }
    if (nb.y >= waterLevel) {
      points.push({ x: nb.x, y: waterLevel });
      return { end: 'water', x: nb.x, y: waterLevel, time: t, points };
    }
    if (nb.x < -M || nb.x > width + M) {
      return { end: 'out', x: nb.x, y: nb.y, time: t, points };
    }
    if (opts.sampleEvery && n % opts.sampleEvery === 0) points.push({ x: nb.x, y: nb.y });
    b = nb;
  }
  return { end: 'timeout', x: b.x, y: b.y, time: t, points };
}
