import { describe, expect, it } from 'vitest';
import { launchVelocity, simulateFlight, stepBody, sweepSegment } from '../src/physics/ballistics';
import { PHYS } from '../src/physics/constants';
import { TerrainMask } from '../src/terrain/mask';
import { findGroundY, getSurfaceNormal } from '../src/terrain/collision';
import { solveShot } from '../src/ai/solver';
import { item } from '../src/data/items';
import { stepCharacter, walk } from '../src/physics/character';
import { fireHook, releaseRope, stepRope } from '../src/physics/rope';
import { createHero } from '../src/game/factory';
import { newProfile } from '../src/rpg/profile';

const flat = (w = 2000, h = 1000, ground = 800) => {
  const m = new TerrainMask(w, h);
  for (let y = ground; y < h; y++) for (let x = 0; x < w; x++) m.data[y * w + x] = 1;
  return m;
};

describe('ballistics', () => {
  it('is deterministic', () => {
    const env = { wind: 0.4, windFactor: 1, gravityFactor: 1 };
    let a = { x: 0, y: 0, vx: 300, vy: -400 }, b = { ...a };
    for (let i = 0; i < 500; i++) { a = stepBody(a, PHYS.DT, env); b = stepBody(b, PHYS.DT, env); }
    expect(a).toEqual(b);
  });
  it('guards zero / NaN power', () => {
    const v = launchVelocity(NaN, 0, 1000);
    expect(Number.isFinite(v.vx)).toBe(true);
    expect(Math.hypot(v.vx, v.vy)).toBeCloseTo(PHYS.MIN_POWER * 1000);
  });
  it('sweep catches a 1px wall a fast shot would skip', () => {
    const m = new TerrainMask(200, 50);
    for (let y = 0; y < 50; y++) m.set(100, y, 1);
    expect(sweepSegment(10, 25, 190, 25, (x, y) => m.isSolid(x, y))).not.toBeNull();
  });
  it('reports water and out of bounds', () => {
    const m = new TerrainMask(500, 500);
    const r = simulateFlight({ x: 250, y: 10, vx: 0, vy: 0 }, { env: { wind: 0, windFactor: 0, gravityFactor: 1 }, isSolid: (x, y) => m.isSolid(x, y), bounds: { width: 500, height: 500, waterLevel: 450 } });
    expect(r.end).toBe('water');
    const o = simulateFlight({ x: 250, y: 10, vx: 5000, vy: 0 }, { env: { wind: 0, windFactor: 0, gravityFactor: 0 }, isSolid: () => false, bounds: { width: 500, height: 500, waterLevel: 450 } });
    expect(o.end).toBe('out');
  });
});

describe('terrain helpers', () => {
  it('findGroundY / normals / carve', () => {
    const m = flat();
    expect(findGroundY(m, 100, 0)).toBe(800);
    expect(findGroundY(m, -5, 0)).toBeNull();
    const n = getSurfaceNormal(m, 100, 800);
    expect(n.y).toBeLessThan(-0.9);
    m.carveCircle(100, 800, 30);
    expect(m.isSolid(100, 810)).toBe(false);
    expect(findGroundY(m, 100, 0)).toBe(831);
  });
});

describe('movement & rope', () => {
  const hero = () => createHero(newProfile());
  it('a long fall deals no damage', () => {
    const m = flat();
    const c = hero(); c.x = 500; c.y = 50; c.grounded = false;
    for (let i = 0; i < 2000 && !c.grounded; i++) stepCharacter(c, m, PHYS.DT, 2000);
    expect(c.grounded).toBe(true);
    expect(c.hp).toBe(c.stats.maxHp);
  });
  it('walking has no distance limit', () => {
    const m = flat();
    const c = hero(); c.x = 100; c.y = 800; c.grounded = true;
    for (let i = 0; i < 120 * 20; i++) { walk(c, m, 1, PHYS.DT); stepCharacter(c, m, PHYS.DT, 2000); }
    expect(c.x).toBeGreaterThan(1500);
  });
  it('hook attaches to a ceiling, rope stays within length and swings', () => {
    const m = new TerrainMask(1200, 1000);
    for (let y = 0; y < 100; y++) for (let x = 0; x < 1200; x++) m.data[y * 1200 + x] = 1; // ceiling
    const c = hero(); c.x = 600; c.y = 400; c.grounded = false; c.vx = 0; c.vy = 0;
    fireHook(c, m, Math.PI / 2 + 0.3);
    let i = 0;
    while (c.rope?.state !== 'attached' && i++ < 200) stepRope(c, m, PHYS.DT, { swing: 0, climb: 0 });
    expect(c.rope?.state).toBe('attached');
    const pivot = c.rope!.anchors[0];
    const len = c.rope!.length;
    let maxX = -Infinity, minX = Infinity;
    for (let k = 0; k < 120 * 4; k++) {
      stepRope(c, m, PHYS.DT, { swing: k < 240 ? 1 : 0, climb: 0 });
      const d = Math.hypot(c.x - pivot.x, c.y - c.look.size - pivot.y);
      expect(d).toBeLessThanOrEqual(len + 1);
      maxX = Math.max(maxX, c.x); minX = Math.min(minX, c.x);
    }
    expect(maxX - minX).toBeGreaterThan(80); // it actually swings
    expect(Number.isFinite(c.x) && Number.isFinite(c.y)).toBe(true);
    const vx = c.vx;
    releaseRope(c);
    expect(c.rope).toBeUndefined();
    expect(c.vx).toBe(vx); // momentum kept on release
  });
  it('climbing shortens the rope', () => {
    const m = new TerrainMask(1200, 1000);
    for (let y = 0; y < 100; y++) for (let x = 0; x < 1200; x++) m.data[y * 1200 + x] = 1;
    const c = hero(); c.x = 600; c.y = 400; c.grounded = false;
    fireHook(c, m, Math.PI / 2);
    for (let i = 0; i < 200 && c.rope?.state !== 'attached'; i++) stepRope(c, m, PHYS.DT, { swing: 0, climb: 0 });
    const l0 = c.rope!.length;
    for (let i = 0; i < 60; i++) stepRope(c, m, PHYS.DT, { swing: 0, climb: 1 });
    expect(c.rope!.length).toBeLessThan(l0 - 50);
  });
  it('a hook fired into open sky misses', () => {
    const m = new TerrainMask(1200, 1000);
    const c = hero(); c.x = 600; c.y = 900;
    fireHook(c, m, Math.PI / 2);
    let res: string | null = null;
    for (let i = 0; i < 400 && !res; i++) res = stepRope(c, m, PHYS.DT, { swing: 0, climb: 0 });
    expect(res).toBe('missed');
    expect(c.rope).toBeUndefined();
  });
});

describe('AI solver', () => {
  for (const wind of [-0.8, 0, 0.8]) {
    it(`hits a target with the bazooka in wind ${wind}`, () => {
      const m = flat();
      const spec = item('bazooka').weapon!;
      const sol = solveShot({ fromX: 200, fromY: 787, targetX: 1300, targetY: 787, spec, wind, isSolid: (x, y) => m.isSolid(x, y), bounds: { width: 2000, height: 1000, waterLevel: 990 }, muzzle: 21 });
      expect(sol.miss).toBeLessThan(spec.radius);
    });
  }
  it('arcs over a wall instead of shooting into it', () => {
    const m = flat();
    m.applyShape(700, 700, 120, (dx) => Math.abs(dx) < 20, 1); // tall pillar
    const spec = item('bazooka').weapon!;
    const sol = solveShot({ fromX: 400, fromY: 787, targetX: 1000, targetY: 787, spec, wind: 0, isSolid: (x, y) => m.isSolid(x, y), bounds: { width: 2000, height: 1000, waterLevel: 990 }, muzzle: 21 });
    expect(sol.miss).toBeLessThan(spec.radius);
    expect(sol.angle).toBeGreaterThan(0.5);
  });
});
