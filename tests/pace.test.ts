import { afterEach, describe, expect, it } from 'vitest';
import { BACKFLIP_TEST, Battle } from '../src/game/battle';
import { newProfile } from '../src/rpg/profile';
import { PHYS } from '../src/physics/constants';
import { PACE, PACE_DEFAULTS, setGameSpeed } from '../src/core/pace';
import { launchVelocity, simulateFlight } from '../src/physics/ballistics';
import { BattleAnimator } from '../src/anim/battleAnim';

const DT = PHYS.DT;
/** The backflip test level: a long flat floor and nobody else. */
function floor(x = 1700) {
  const b = new Battle(BACKFLIP_TEST, newProfile()), c = b.hero()!;
  c.x = x;
  for (let k = 0; k < 240; k++) b.update(DT);
  const run = (secs: number, each?: () => void) => { for (let k = 0; k < Math.round(secs / DT); k++) { each?.(); b.update(DT); } };
  return { b, c, run };
}
afterEach(() => setGameSpeed(undefined));

describe('walking', () => {
  it('is at full speed almost at once and stops within a few pixels', () => {
    const { b, c, run } = floor(), x0 = c.x;
    run(PACE.walk.speedUp + 0.02, () => b.move(1, DT)); expect(c.walkV).toBe(1);
    const x1 = c.x; run(1, () => b.move(1, DT));
    expect(c.x - x1).toBeCloseTo(PACE.walk.speed * c.stats.mobility, 0);
    const x2 = c.x; run(0.2);
    expect(c.x - x2).toBeGreaterThan(1); expect(c.x - x2).toBeLessThan(6); expect(c.walkV).toBeUndefined();
    expect(x1).toBeGreaterThan(x0);
  });
  it('a short tap is still a tiny step', () => {
    const { b, c, run } = floor(), x0 = c.x;
    run(0.02, () => b.move(1, DT)); run(0.3);
    expect(c.x - x0).toBeLessThan(4);
  });
  it('slowing down never slides off an edge', () => {
    for (let stop = 0; stop < 12; stop++) {
      const { b, c, run } = floor(1184);
      c.y = 840; c.grounded = false; run(0.6); // on top of a ledge
      const top = c.y;
      expect(c.grounded).toBe(true);
      let x = c.x;
      for (let k = 0; k < 400 && c.grounded; k++) { x = c.x; b.move(1, DT); b.update(DT); }
      if (c.grounded) continue;
      // the same walk, let go a little before the edge
      Object.assign(c, { x: x - stop, y: top, vx: 0, vy: 0, grounded: true, walkV: 1, late: undefined });
      run(0.4);
      expect(c.y, `${stop} px before the edge`).toBeCloseTo(top, 0);
    }
  });
});

describe('jumping', () => {
  it('bends the knees for as long as the settings say, then leaves the ground', () => {
    for (const back of [false, true]) {
      const { b, c } = floor(); let t = 0;
      b.jump(back);
      while (c.grounded && t < 1) { b.update(DT); t += DT; }
      expect(t).toBeCloseTo(back ? PACE.jump.flipCrouch : PACE.jump.crouch, 1);
      expect(c.facing).toBe(1);
    }
  });
  it('a key pressed just before the landing jumps again, an early one does not', () => {
    const second = (before: number) => {
      const { b, c, run } = floor();
      b.jump(); run(0.2); expect(c.grounded).toBe(false);
      let air = 0; const g = { ...c };
      while (!c.grounded) { b.update(DT); air += DT; }
      // again, now knowing when it lands
      const f = floor(); f.b.jump(); f.run(0.2); f.run(air - before); expect(f.c.grounded).toBe(false);
      f.b.jump(); f.run(before + 0.12);
      expect(g.grounded).toBe(false);
      return !f.c.grounded;
    };
    expect(second(0.06)).toBe(true); expect(second(0.25)).toBe(false);
  });
  it('still works right after walking off an edge', () => {
    const { b, c, run } = floor();
    c.grounded = false; c.y -= 60; c.late = PACE.jump.late; c.vy = 0;
    b.jump(); expect(c.vy).toBeLessThan(-200);
    run(1.5); expect(c.grounded).toBe(true);
  });
  it('lands running: no dead stop, and holding against it makes it shorter', () => {
    const jumped = (hold: -1 | 0 | 1) => { const { b, c, run } = floor(), x0 = c.x; b.jump(); run(0.1); while (!c.grounded) { if (hold) b.move(hold, DT); b.update(DT); } return { far: c.x - x0, v: c.walkV }; };
    expect(jumped(0).v).toBe(1);
    expect(jumped(1).far).toBeCloseTo(jumped(0).far, 0);
    expect(jumped(-1).far).toBeLessThan(jumped(0).far * 0.8); expect(jumped(-1).far).toBeGreaterThan(jumped(0).far * 0.5);
  });
  it('a backflip does not turn round while the knees bend', () => {
    const { b, c, run } = floor(), x0 = c.x;
    b.jump(true); run(0.3, () => b.move(-1, DT));
    expect(c.facing).toBe(1); expect(c.x).toBeLessThan(x0);
  });
  it('the pose crouches, stretches, squashes and is normal again on time', () => {
    const { b, c } = floor(), anim = new BattleAnimator(b.chars), sy = () => anim.pose(c)!.sy;
    const step = () => { b.update(DT); anim.update(b.chars, DT); };
    b.jump(); let least = 1, most = 1;
    for (let k = 0; k < 8 && c.grounded; k++) { step(); least = Math.min(least, sy()); }
    expect(least).toBeLessThan(0.88);
    for (let k = 0; k < 200 && !c.grounded; k++) { step(); most = Math.max(most, sy()); }
    expect(most).toBeGreaterThan(1.15);
    least = 1; for (let t = 0; t < PACE.jump.squash; t += DT) { step(); least = Math.min(least, sy()); }
    expect(least).toBeLessThan(0.82);
    for (let t = 0; t < PACE.jump.recover + 0.02; t += DT) step();
    expect(sy()).toBeGreaterThan(0.96); expect(sy()).toBeLessThan(1.05);
  });
});

describe('shots', () => {
  it('fly faster and land in the same place', () => {
    const { b, c } = floor();
    c.weaponId = 'bazooka'; c.ammo.bazooka = -1; b.steadyWind = 0; b.wind = 0; c.aimAngle = 0.9;
    expect(b.fire(0.6)).toBe(true);
    const p = b.projectiles[0], v = launchVelocity(0.9, 0.6, p.spec.speed);
    const plan = simulateFlight({ x: p.x, y: p.y, vx: v.vx, vy: v.vy }, { env: { ...p.env }, isSolid: b.isSolid, bounds: b.bounds() });
    let t = 0, x = 0; while (b.projectiles.length && t < 15) { x = p.x; b.update(DT); t += DT; }
    expect(Math.abs(x - plan.x)).toBeLessThan(12);
    expect(plan.time / t).toBeCloseTo(PACE.shot.speed, 1);
  });
});

describe('turns', () => {
  /** seconds from the shot landing to the next turn */
  const gap = (busy: boolean) => {
    const b = new Battle({ mode: 'arena', seed: 5, difficulty: 'easy', bots: 1 }, newProfile());
    for (let k = 0; k < 120 * 60 && !(b.isPlayerTurn() && b.canAim()); k++) b.update(DT);
    const c = b.current()!, turn = b.turnNo;
    for (let k = 0; k < 60; k++) b.update(DT);
    c.weaponId = 'bazooka'; c.aimAngle = 1.2; b.fire(0.5);
    while (b.projectiles.length) b.update(DT);
    let t = 0; while (b.turnNo === turn && t < 20) { if (busy && b.canMove()) b.move(Math.floor(t * 2) % 2 ? 1 : -1, DT); b.update(DT); t += DT; }
    return t;
  };
  it('the next one leaves a moment to see what happened, but no more, when you stand still, and you can still use the whole time to run', () => {
    const still = gap(false);
    expect(still).toBeGreaterThan(1.2); expect(still).toBeLessThan(1.7);
    expect(gap(true)).toBeGreaterThan(PACE.turn.runAway);
  });
  it('bots think for at most 0.6 s', () => { for (const s of Object.values(PACE.bot.think)) expect(s).toBeLessThanOrEqual(0.6); });
});

describe('big moments', () => {
  const duel = () => { const b = new Battle({ mode: 'arena', seed: 5, difficulty: 'easy', bots: 1 }, newProfile()); return { b, me: b.hero()!, foe: b.alive('enemy')[0] }; };
  it('a big hit is reported once, a small one not', () => {
    const { b, me, foe } = duel(); foe.stats.armor = 0; me.stats.critChance = 0; me.stats.damageMult = 1; foe.hp = foe.stats.maxHp = 500; foe.passives = [];
    b.damage(me, foe, PACE.impact.bigHit - 20); expect(b.punch).toBeNull();
    b.damage(me, foe, PACE.impact.bigHit + 10); expect(b.punch).toEqual({ final: false, melee: false });
  });
  it('the hit that ends the fight is the final one', () => {
    const { b, me, foe } = duel(); foe.hp = 1; foe.passives = [];
    b.damage(me, foe, 200); expect(foe.alive).toBe(false); expect(b.punch?.final).toBe(true);
  });
});

describe('settings', () => {
  it('the game speed is 1 by default and stays within its limits', () => {
    expect(PACE_DEFAULTS.gameSpeed).toBe(1);
    setGameSpeed(9); expect(PACE.gameSpeed).toBe(2); setGameSpeed(0.1); expect(PACE.gameSpeed).toBe(0.5); setGameSpeed(undefined); expect(PACE.gameSpeed).toBe(1);
  });
});
