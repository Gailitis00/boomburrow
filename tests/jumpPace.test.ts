import { describe, expect, it } from 'vitest';
import { BACKFLIP_TEST, Battle } from '../src/game/battle';
import { newProfile } from '../src/rpg/profile';
import { PHYS } from '../src/physics/constants';
import { JUMP_PACE } from '../src/physics/jumpSettings';
import { applyKnockback } from '../src/physics/character';
import { launchVelocity, simulateFlight } from '../src/physics/ballistics';
import { BattleAnimator } from '../src/anim/battleAnim';

const DT = PHYS.DT;
/** The backflip test level: a long flat floor and nobody else. */
function floor() {
  const b = new Battle(BACKFLIP_TEST, newProfile()), c = b.hero()!;
  c.x = 1700;
  for (let k = 0; k < 240; k++) b.update(DT);
  return { b, c };
}
const airTime = ({ b, c }: ReturnType<typeof floor>) => { let t = 0; while (!c.grounded && t < 4) { b.update(DT); t += DT; } return t; };

describe('faster jumps', () => {
  it('bend the knees first, then fly faster than gravity alone', () => {
    for (const back of [false, true]) {
      const f = floor(); let t = 0;
      f.b.jump(back);
      while (f.c.grounded && t < 1) { if (back) f.b.move(-1, DT); f.b.update(DT); t += DT; }
      expect(t).toBeCloseTo(back ? JUMP_PACE.flipCrouch : JUMP_PACE.crouch, 1);
      expect(f.c.facing).toBe(1);
      expect(airTime(f)).toBeCloseTo((2 * (back ? 340 : 260)) / PHYS.CHAR_GRAVITY / JUMP_PACE.air, 1);
    }
  });
  it('a character thrown by a hit falls at the old speed, also out of a jump', () => {
    const f = floor();
    applyKnockback(f.c, 0, -260, 0);
    expect(airTime(f)).toBeCloseTo((2 * 260) / PHYS.CHAR_GRAVITY, 1);
    const g = floor(); g.b.jump(); for (let k = 0; k < 20; k++) g.b.update(DT);
    expect(g.c.leap).toBe(true); applyKnockback(g.c, 100, -100, 0); expect(g.c.leap).toBeUndefined();
  });
  it('the pose crouches, stretches, squashes and is normal again on time', () => {
    const { b, c } = floor(), anim = new BattleAnimator(b.chars), sy = () => anim.pose(c)!.sy;
    const step = () => { b.update(DT); anim.update(b.chars, DT); };
    b.jump(); let least = 1, most = 1;
    for (let k = 0; k < 8 && c.grounded; k++) { step(); least = Math.min(least, sy()); }
    expect(least).toBeLessThan(0.88);
    for (let k = 0; k < 200 && !c.grounded; k++) { step(); most = Math.max(most, sy()); }
    expect(most).toBeGreaterThan(1.15);
    least = 1; for (let t = 0; t < JUMP_PACE.squash; t += DT) { step(); least = Math.min(least, sy()); }
    expect(least).toBeLessThan(0.82);
    for (let t = 0; t < JUMP_PACE.recover + 0.02; t += DT) step();
    expect(sy()).toBeGreaterThan(0.96); expect(sy()).toBeLessThan(1.05);
  });
});

describe('shots', () => {
  const shoot = (id: string) => {
    const { b, c } = floor();
    c.weaponId = id; c.ammo[id] = -1; b.wind = 0; c.aimAngle = 0.9;
    expect(b.fire(0.6)).toBe(true);
    const p = b.projectiles[0], v = launchVelocity(0.9, 0.6, p.spec.speed);
    const plan = simulateFlight({ x: p.x, y: p.y, vx: v.vx, vy: v.vy }, { env: { ...p.env }, isSolid: b.isSolid, bounds: b.bounds() });
    const at0 = p.x; let t = 0, x = 0;
    for (let k = 0; k < 30; k++) b.update(DT);
    const early = (p.x - at0) / (v.vx * 30 * DT);
    t = 30 * DT; while (b.projectiles.length && t < 15) { x = p.x; b.update(DT); t += DT; }
    return { faster: plan.time / t, miss: Math.abs(x - plan.x), early };
  };
  it('from the bazooka and the plasma launcher fly faster and land in the same place', () => {
    for (const id of ['bazooka', 'plasma_bazooka']) { const s = shoot(id); expect(s.faster, id).toBeCloseTo(PHYS.SHOT_PACE, 1); expect(s.miss, id).toBeLessThan(12); }
  });
  it('grenades and other thrown weapons fly as before', () => {
    for (const id of ['grenade', 'poison_grenade', 'cluster_mortar', 'molotov']) expect(shoot(id).early, id).toBeCloseTo(0.99, 1);
  });
});
