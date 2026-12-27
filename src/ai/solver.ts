/**
 * Ballistic aiming solver. Uses simulateFlight (same stepBody, gravity, wind,
 * drag and DT as real projectiles), so terrain obstacles between bot and target
 * are accounted for automatically: blocked arcs end early and score badly.
 */
import type { WeaponSpec } from '../data/types';
import { launchVelocity, simulateFlight, type SimResult, type SolidFn } from '../physics/ballistics';
import { PHYS } from '../physics/constants';
import { deg } from '../math/vec';

export interface SolveInput {
  fromX: number;
  fromY: number;
  targetX: number;
  targetY: number;
  spec: WeaponSpec;
  wind: number;
  isSolid: SolidFn;
  bounds: { width: number; height: number; waterLevel: number };
  /** offset from character centre to the barrel tip */
  muzzle: number;
  /** returns 'target' | 'friend' | null for a point (body hit test) */
  bodyAt?: (x: number, y: number) => 'target' | 'friend' | 'self' | null;
}

export interface Solution {
  angle: number; // world angle (rad)
  power: number;
  miss: number; // px distance from target at impact
  sim: SimResult;
  score: number;
}

export function muzzlePoint(fromX: number, fromY: number, angle: number, muzzle: number) {
  return { x: fromX + Math.cos(angle) * muzzle, y: fromY - Math.sin(angle) * muzzle };
}

function evaluate(inp: SolveInput, angle: number, power: number): Solution {
  const m = muzzlePoint(inp.fromX, inp.fromY, angle, inp.muzzle);
  const v = launchVelocity(angle, power, inp.spec.speed);
  let hitWho: 'target' | 'friend' | 'self' | null = null;
  const sim = simulateFlight({ x: m.x, y: m.y, vx: v.vx, vy: v.vy }, {
    env: { wind: inp.wind, windFactor: inp.spec.windFactor, gravityFactor: inp.spec.gravityFactor },
    isSolid: inp.isSolid,
    bounds: inp.bounds,
    piercing: inp.spec.piercing,
    maxTime: inp.spec.kind === 'pellets' ? 0.5 : PHYS.MAX_FLIGHT,
    hitTest: inp.bodyAt ? (x, y) => { const w = inp.bodyAt!(x, y); if (w && w !== 'self') { hitWho = w; return true; } return false; } : undefined,
    sampleEvery: 6,
  });
  let miss = Math.hypot(sim.x - inp.targetX, sim.y - inp.targetY);
  if (sim.end === 'out' || sim.end === 'timeout') miss = 5000;
  if (hitWho === 'target') miss = 0;
  let score = -miss;
  if (hitWho === 'friend') score -= 400;
  // self-damage risk
  const selfD = Math.hypot(sim.x - inp.fromX, sim.y - inp.fromY);
  if (selfD < inp.spec.radius + 25) score -= 600;
  return { angle, power, miss, sim, score };
}

/**
 * Grid search then local refinement. Fixed-power weapons only search angle.
 * Returns the best solution found (check `miss` to decide whether it is worth it).
 */
export function solveShot(inp: SolveInput): Solution {
  const dir = inp.targetX >= inp.fromX ? 1 : -1;
  const angles: number[] = [];
  const toWorld = (a: number) => (dir === 1 ? a : Math.PI - a);
  const fixed = !!inp.spec.fixedPower;
  // fixed-power weapons: also try straight line angles around direct line
  if (fixed) {
    const direct = Math.atan2(-(inp.targetY - inp.fromY), Math.abs(inp.targetX - inp.fromX));
    for (let a = -60; a <= 80; a += 2) angles.push(deg(a));
    angles.push(direct);
  } else {
    for (let a = -20; a <= 85; a += 3) angles.push(deg(a));
  }
  const powers = fixed ? [1] : Array.from({ length: 19 }, (_, i) => 0.1 + i * 0.05);
  let best: Solution | null = null;
  for (const a of angles) for (const p of powers) {
    const s = evaluate(inp, toWorld(a), p);
    if (!best || s.score > best.score) best = s;
  }
  // refine
  let b = best!;
  let da = deg(1.5), dp = fixed ? 0 : 0.025;
  for (let iter = 0; iter < 4; iter++) {
    for (const ka of [-1, 0, 1]) for (const kp of fixed ? [0] : [-1, 0, 1]) {
      if (!ka && !kp) continue;
      const p = Math.min(1, Math.max(PHYS.MIN_POWER, b.power + kp * dp));
      const s = evaluate(inp, b.angle + ka * da, p);
      if (s.score > b.score) b = s;
    }
    da /= 2; dp /= 2;
  }
  return b;
}

/** Difficulty spread: angle (deg) and power standard deviation. */
export const AIM_SPREAD: Record<'easy' | 'medium' | 'hard' | 'boss', { angle: number; power: number; think: number }> = {
  easy: { angle: 6, power: 0.08, think: 1.2 },
  medium: { angle: 2.8, power: 0.035, think: 0.9 },
  hard: { angle: 1.0, power: 0.012, think: 0.7 },
  boss: { angle: 0.6, power: 0.008, think: 0.8 },
};

/** Gaussian-ish error via the sum of uniforms, deterministic with the given rng. */
export function gaussian(rng: () => number): number {
  return (rng() + rng() + rng() + rng() - 2) / 0.577;
}

export function applySpread(sol: { angle: number; power: number }, diff: keyof typeof AIM_SPREAD, rng: () => number, fixedPower: boolean) {
  const s = AIM_SPREAD[diff];
  return {
    angle: sol.angle + deg(s.angle) * gaussian(rng),
    power: fixedPower ? 1 : Math.min(1, Math.max(PHYS.MIN_POWER, sol.power + s.power * gaussian(rng))),
  };
}
