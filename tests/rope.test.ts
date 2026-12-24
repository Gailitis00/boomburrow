import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Battle, ROPE_PRACTICE, type BattleSetup } from '../src/game/battle';
import { newProfile } from '../src/rpg/profile';
import { createHero } from '../src/game/factory';
import { TerrainMask } from '../src/terrain/mask';
import { PHYS } from '../src/physics/constants';
import { ROPE, resetRope } from '../src/physics/ropeSettings';
import { aimHook, fireHook, maxRope, releaseRope, ropePath, stepRope, type RopeInput } from '../src/physics/rope';
import type { Character } from '../src/data/types';

const DT = PHYS.DT, REST: RopeInput = { swing: 0, climb: 0 };
afterEach(resetRope);
// the physics tests bring their own rope length and bounce, so tuning the game's numbers doesn't break them
const fixed = () => beforeEach(() => { ROPE.maxLength = 0.4; ROPE.bounce = 0.3; });

const world = (...blocks: [number, number, number, number][]) => {
  const t = new TerrainMask(2000, 1400);
  for (const [x0, y0, x1, y1] of blocks) for (let y = y0; y < y1; y++) t.data.fill(1, y * 2000 + x0, y * 2000 + x1);
  return t;
};
const CEILING: [number, number, number, number] = [0, 0, 2000, 100];
const hero = (x: number, y: number) => { const c = createHero(newProfile()); Object.assign(c, { x, y, vx: 0, vy: 0, grounded: false }); return c; };
const hang = (c: Character, t: TerrainMask, angle: number) => {
  fireHook(c, t, angle);
  for (let i = 0; i < 200 && c.rope?.state === 'flying'; i++) stepRope(c, t, DT, REST);
  expect(c.rope?.state).toBe('attached');
};
const mid = (c: Character) => ({ x: c.x, y: c.y - c.look.size });
const speed = (c: Character) => Math.hypot(c.vx, c.vy);
const total = (c: Character) => { const r = c.rope!; return r.length + r.anchors.slice(1).reduce((s, a, i) => s + Math.hypot(a.x - r.anchors[i].x, a.y - r.anchors[i].y), 0); };

describe('rope: aiming', () => {
  fixed();
  it('reaches its share of the map width and no further', () => {
    const t = world(CEILING);
    expect(maxRope(t)).toBe(800);
    expect(aimHook(t, { x: 1000, y: 880 }, Math.PI / 2).hit).toBe(true);
    const far = aimHook(t, { x: 1000, y: 920 }, Math.PI / 2);
    expect(far.hit).toBe(false);
    expect(far.y).toBeCloseTo(120);
  });
  it('snaps to an edge a few px beside the line, but not to one further away', () => {
    const t = world([1000, 300, 1100, 340]);
    const near = aimHook(t, { x: 992, y: 800 }, Math.PI / 2), far = aimHook(t, { x: 970, y: 800 }, Math.PI / 2);
    expect(near).toMatchObject({ hit: true, snapped: true });
    expect(far.hit).toBe(false);
  });
  it('the hook lands where the aim line says', () => {
    const t = world([1000, 300, 1100, 340], CEILING);
    for (const a of [1.2, 1.5, 1.7, 2]) {
      const c = hero(990, 700), aim = aimHook(t, mid(c), a);
      hang(c, t, a);
      expect(Math.hypot(c.rope!.anchors[0].x - aim.x, c.rope!.anchors[0].y - aim.y)).toBeLessThan(3);
    }
  });
});

describe('rope: swinging', () => {
  fixed();
  it('a free swing keeps its height, like a real pendulum', () => {
    ROPE.airDrag = 0;
    const t = world(CEILING), c = hero(1000, 600);
    hang(c, t, Math.PI / 4);
    const top = c.y;
    let highest = Infinity, crossed = 0, way = 0;
    for (let i = 0; i < 120 * 12; i++) {
      stepRope(c, t, DT, REST);
      const w = Math.sign(c.vx); if (w && w !== way) { if (way) { crossed++; highest = Math.min(highest, c.y); } way = w; }
    }
    expect(crossed).toBeGreaterThan(2);
    expect(Math.abs(highest - top)).toBeLessThan(12);
  });
  it('pushing in time with the swing builds up speed', () => {
    const t = world(CEILING), c = hero(1000, 500);
    hang(c, t, Math.PI / 2);
    const peaks: number[] = [];
    let peak = 0, way = 1;
    for (let i = 0; i < 120 * 6; i++) {
      stepRope(c, t, DT, { swing: (Math.sign(c.vx) || 1) as 1 | -1, climb: 0 });
      peak = Math.max(peak, speed(c));
      if (Math.sign(c.vx) === -way) { way = -way; peaks.push(peak); peak = 0; }
    }
    expect(peaks[1]).toBeGreaterThan(peaks[0] * 1.2);
  });
  it('shortening the rope speeds up the swing', () => {
    const run = (climb: 0 | 1) => {
      const t = world(CEILING), c = hero(1000, 600);
      hang(c, t, Math.PI / 4);
      while (c.x < c.rope!.anchors[0].x) stepRope(c, t, DT, REST);
      for (let i = 0; i < 30; i++) stepRope(c, t, DT, { swing: 0, climb });
      return speed(c);
    };
    expect(run(1)).toBeGreaterThan(run(0) * 1.1);
  });
  it('a wall gives back about 30% of the speed', () => {
    ROPE.airDrag = 0;
    const t = world(CEILING, [1000, 100, 1100, 900]), c = hero(700, 640);
    hang(c, t, Math.atan2(500, 285)); // hook just left of the wall's top corner
    let before = 0, after = 0;
    for (let i = 0; i < 600; i++) { before = c.vx; stepRope(c, t, DT, REST); if (before > 60 && c.vx < 0) { after = -c.vx; break; } }
    expect(after / before).toBeGreaterThan(0.2);
    expect(after / before).toBeLessThan(0.4);
  });
  it('letting go keeps the velocity', () => {
    const t = world(CEILING), c = hero(1000, 600);
    hang(c, t, Math.PI / 4);
    for (let i = 0; i < 60; i++) stepRope(c, t, DT, REST);
    const v = [c.vx, c.vy];
    releaseRope(c);
    expect([c.vx, c.vy]).toEqual(v);
  });
});

describe('rope: corners', () => {
  fixed();
  // a pillar hangs from the ceiling between the hook and the swing
  const t = world(CEILING, [1000, 100, 1060, 400]);
  it('bends around a corner and straightens on the way back, without changing length', () => {
    ROPE.airDrag = 0;
    const c = hero(620, 640);
    hang(c, t, Math.atan2(520, 330));
    const len = total(c);
    let most = 0, straightAgain = false;
    for (let i = 0; i < 120 * 8; i++) {
      stepRope(c, t, DT, REST);
      const n = c.rope!.anchors.length;
      most = Math.max(most, n);
      if (most > 1 && n === 1) straightAgain = true;
      expect(Math.abs(total(c) - len)).toBeLessThan(12);
      // no part of the rope runs through the ground
      const pts = ropePath(c);
      let inside = 0;
      for (let k = 1; k < pts.length; k++) for (let u = 0.05; u < 0.95; u += 0.01) if (t.isSolid(pts[k - 1].x + (pts[k].x - pts[k - 1].x) * u, pts[k - 1].y + (pts[k].y - pts[k - 1].y) * u)) inside++;
      expect(inside).toBeLessThan(8);
    }
    expect(most).toBeGreaterThan(1);
    expect(straightAgain).toBe(true);
  });
  it('comes loose when the ground at the hook is destroyed', () => {
    const m = world(CEILING), c = hero(1000, 500);
    hang(c, m, Math.PI / 2);
    m.carveCircle(1000, 90, 40);
    expect(stepRope(c, m, DT, REST)).toBe('loose');
    expect(c.rope).toBeUndefined();
  });
});

describe('rope: in a fight', () => {
  const start = (setup: BattleSetup = ROPE_PRACTICE) => {
    const b = new Battle(setup, newProfile());
    for (let t = 0; t < 30 && !b.canAim(); t += DT) b.update(DT);
    b.selectWeapon('grapple');
    return b;
  };
  const run = (b: Battle, s: number) => { for (let i = 0; i < s * 120; i++) b.update(DT); };
  /** hang from the ceiling of the practice level */
  const up = (b: Battle) => { b.aimAt(1.3); expect(b.useGrapple()).toBe(true); run(b, 0.6); expect(b.current()!.rope?.state).toBe('attached'); };

  it('allows only so many hooks a turn, each counted for Rope Master, and the timer keeps running', () => {
    const b = start(), t0 = b.timer;
    for (let i = 0; i < ROPE.hooksPerTurn; i++) { up(b); b.useGrapple(); }
    expect(b.useGrapple()).toBe(false);
    expect(b.stats.ropes).toBe(ROPE.hooksPerTurn);
    expect(b.timer).toBeCloseTo(t0 - 0.6 * ROPE.hooksPerTurn, 1);
    b.skipTurn(); run(b, 4);
    expect(b.hooksLeft()).toBe(ROPE.hooksPerTurn);
  });
  it('aims anywhere, facing the right way', () => {
    const b = start(), c = b.current()!;
    b.aimAt(2.5); expect(c.facing).toBe(-1); expect(c.aimAngle).toBeCloseTo(Math.PI - 2.5);
    b.aimAt(-0.4); expect(c.facing).toBe(1); expect(c.aimAngle).toBeCloseTo(-0.4);
  });
  it('drops one bomb while hanging, and then the turn is spent', () => {
    for (const id of ['dynamite', 'grenade']) {
      const b = start(), c = b.current()!;
      up(b);
      b.selectWeapon(id);
      expect(b.fire(1)).toBe(true);
      expect(b.projectiles.map((p) => p.weaponId)).toEqual([id]);
      expect(c.rope?.state).toBe('attached');
      expect(b.phase).toBe('retreat');
      expect(b.canAim()).toBe(false);
      const turn = b.turnNo; run(b, 9);
      expect(b.turnNo).toBeGreaterThan(turn);
    }
  });
  it('other weapons need the rope let go first, unless attacking ends the rope', () => {
    const b = start({ mode: 'arena', seed: 2, difficulty: 'easy', bots: 1 }), c = b.current()!;
    b.terrain.applyShape(c.x, c.y - 300, 60, () => true, 1);
    b.aimAt(Math.PI / 2); b.useGrapple(); run(b, 0.5);
    expect(c.rope?.state).toBe('attached');
    b.selectWeapon('bazooka');
    expect(b.fire(0.5)).toBe(false);
    ROPE.attackWhileHanging = 'endsRope';
    expect(b.fire(0.5)).toBe(true);
    expect(c.rope).toBeUndefined();
    expect(b.phase).toBe('flight');
  });
  it('falls only start to count one second after letting go', () => {
    const b = start(), c = b.current()!;
    up(b);
    b.useGrapple();
    c.x = 200; c.y = -2000; c.vx = 0; c.vy = 0;
    run(b, 0.95); expect(c.fallStartY).toBe(c.y);
    run(b, 0.3); expect(c.fallStartY).toBeLessThan(c.y);
  });
  it('a fast release does a backflip', () => {
    const b = start(), c = b.current()!;
    up(b); c.vx = 600; b.jump();
    expect(c.rope).toBeUndefined();
    expect(c.spin).toBe(0);
  });
  it('plays the same way in both co-op games', () => {
    const setup: BattleSetup = { mode: 'boss', seed: 8, difficulty: 'medium', bossId: 'scientist', coop: { guest: newProfile() } };
    const play = () => {
      const b = start(setup), out: number[] = [];
      for (let i = 0; i < 120 * 12; i++) {
        if (b.canMove() && !b.current()!.ai) {
          if (i % 130 === 5) b.aimAt(0.6 + (i % 5) * 0.4);
          if (i % 130 === 6 || i % 130 === 110) b.useGrapple();
          b.ropeInput = { swing: Math.floor(i / 70) % 2 ? 1 : -1, climb: i % 3 ? 1 : 0 };
        }
        b.update(DT);
        if (i % 60 === 0) out.push(b.stateHash());
      }
      expect(b.stats.ropes).toBeGreaterThan(3);
      return out;
    };
    expect(play()).toEqual(play());
  });
  it('practice has no knock-outs: the water puts you back at the start', () => {
    const b = start(), c = b.current()!;
    c.x = 550; c.y = 1200; c.grounded = false;
    run(b, 3);
    expect(c.alive).toBe(true); expect(c.x).toBe(200); expect(b.phase).not.toBe('over');
  });
});
