import { afterEach, describe, expect, it } from 'vitest';
import { BACKFLIP_TEST, Battle } from '../src/game/battle';
import { newProfile } from '../src/rpg/profile';
import { PHYS } from '../src/physics/constants';
import { JUMP, resetJump } from '../src/physics/jumpSettings';
import { applyKnockback } from '../src/physics/character';
import { BACKFLIP_SPOTS, LOW_CEILING, backflipLevel } from '../src/terrain/backflipLevel';
import { BattleAnimator } from '../src/anim/battleAnim';

const DT = PHYS.DT;
/** The test level, standing at ledge `i` or at a free place on the floor. */
function at(i: number, x?: number) {
  const b = new Battle(BACKFLIP_TEST, newProfile()), c = b.hero()!;
  b.toSpot(i);
  if (x !== undefined) c.x = x;
  for (let k = 0; k < 240; k++) b.update(DT);
  expect(c.grounded).toBe(true); expect(b.canMove()).toBe(true);
  return { b, c };
}
/** Jump and follow it to the landing. */
function leap({ b, c }: ReturnType<typeof at>, back: boolean, hold: -1 | 0 | 1 = 0) {
  const x0 = c.x, y0 = c.y;
  let top = y0, air = 0, upright = 0, spun = 0;
  b.jump(back);
  for (let k = 0; k < 20 && c.grounded; k++) { if (hold) b.move(hold, DT); b.update(DT); } // bends its knees first
  while (!c.grounded && air < 4) {
    if (hold) b.move(hold, DT);
    b.update(DT); air += DT; top = Math.min(top, c.y);
    if (c.spin !== undefined) { expect(c.spin).toBeGreaterThan(spun); spun = c.spin; upright = air; }
  }
  return { back: (x0 - c.x) * c.facing, up: y0 - c.y, height: y0 - top, air, upright, spun };
}
const OPEN = 1700; // flat floor

afterEach(resetJump);

describe('backflip', () => {
  it('goes high and a little back; the jump goes low and forward, as before', () => {
    const flip = leap(at(0, OPEN), true), jump = leap(at(0, OPEN), false);
    expect(jump.height).toBeGreaterThan(35); expect(jump.height).toBeLessThan(41);
    expect(-jump.back).toBeGreaterThan(85); expect(-jump.back).toBeLessThan(105);
    expect(flip.height).toBeGreaterThan(jump.height * 1.6);
    expect(flip.back).toBeGreaterThan(35); expect(flip.back).toBeLessThan(50);
    expect(flip.height).toBeGreaterThan(flip.back * 1.4);
  });

  it('lands on ledges of 1, 1.5 and 2 times the height, from right at the wall to a step away', () => {
    BACKFLIP_SPOTS.slice(0, 3).forEach((s, i) => {
      for (let gap = 1; gap <= 32; gap += 3.1) for (const hold of [-1, 0, 1] as const) {
        const f = leap(at(i, s.edge + gap), true, hold);
        expect(f.up, `${s.label}, ${gap} px from the wall, holding ${hold}`).toBeCloseTo(s.y - s.top.y, -1);
      }
    });
  }, 30000);

  it('stays on the ledge after landing', () => {
    const p = at(2); leap(p, true);
    const { x, y } = p.c;
    for (let k = 0; k < 120; k++) p.b.update(DT);
    expect([p.c.x, p.c.y]).toEqual([x, y]);
  });

  it('turns twice, from the launch until right before the landing, and once onto the highest ledge', () => {
    for (const [f, turns] of [[leap(at(0, OPEN), true), 2], [leap(at(0), true), 2], [leap(at(2), true), 1]] as const) {
      expect(f.spun).toBeGreaterThan(turns * Math.PI * 2 - 0.5); expect(f.spun).toBeLessThan(turns * Math.PI * 2);
      expect(f.air - f.upright).toBeGreaterThan(0.02); expect(f.air - f.upright).toBeLessThan(0.1);
    }
  });

  it('holding left or right moves the landing by at most a fifth of the drift', () => {
    const still = leap(at(0, OPEN), true).back, more = leap(at(0, OPEN), true, -1).back, less = leap(at(0, OPEN), true, 1).back;
    expect(more / still).toBeCloseTo(1.2, 1); expect(less / still).toBeCloseTo(0.8, 1);
    expect(more).toBeLessThanOrEqual(still * 1.205);
  });

  it('stops rising at a ceiling and never goes into it', () => {
    const p = at(3), f = leap(p, true);
    expect(f.height).toBeLessThanOrEqual(900 - LOW_CEILING - 30 + 1);
    expect(f.up).toBeCloseTo(30, -1);
    expect(f.spun).toBeGreaterThan(5.5);
  });

  it('uses the numbers of the settings', () => {
    JUMP.backflipUpSpeed = 300; JUMP.backflipBackSpeed = 100; JUMP.backflipAirControl = 0;
    const f = leap(at(0, OPEN), true, -1);
    expect(f.height).toBeCloseTo(50, -1); expect(f.back).toBeCloseTo(66, -1);
  });

  it('a hit in the middle finishes the circle it is in, without a jump in the angle', () => {
    const { b, c } = at(0, OPEN);
    b.jump(true); while (!((c.spin ?? 0) > 8)) b.update(DT);
    applyKnockback(c, 0, -300, 0);
    let last = c.spin!; while (c.spin !== undefined) { expect(c.spin - last).toBeLessThan(0.2); last = c.spin; b.update(DT); }
    expect(last).toBeGreaterThan(Math.PI * 4 - 0.2); expect(last).toBeLessThan(Math.PI * 4);
  });

  it('a hit takes over from the backflip', () => {
    const { b, c } = at(0, OPEN);
    b.jump(true); for (let k = 0; k < 20; k++) b.update(DT);
    applyKnockback(c, 400, -100, 0);
    const x = c.x; for (let k = 0; k < 30; k++) b.update(DT);
    expect(c.x).toBeGreaterThan(x + 60);
  });

  it('the pose keeps time with the turn', () => {
    const { b, c } = at(0, OPEN), anim = new BattleAnimator(b.chars);
    let tall = 0, flat = 9;
    b.jump(true);
    for (let k = 0; k < 90; k++) { b.update(DT); b.update(DT); anim.update(b.chars, DT * 2); const p = anim.pose(c)!; expect(p.spin).toBe(0); if (c.grounded) flat = Math.min(flat, p.sy); else tall = Math.max(tall, p.sy); }
    expect(tall).toBeGreaterThan(1.15); expect(flat).toBeLessThan(0.85);
  });

  it('the level has the ledges it says', () => {
    const t = backflipLevel(2600, 1300);
    for (const s of BACKFLIP_SPOTS) { expect(t.isSolid(s.top.x, s.top.y + 1)).toBe(true); expect(t.isSolid(s.top.x, s.top.y - 2)).toBe(false); expect(t.isSolid(s.x, s.y - 2)).toBe(false); }
  });
});
