import { describe, expect, it } from 'vitest';
import { Battle } from '../src/game/battle';
import { newProfile } from '../src/rpg/profile';
import { jump } from '../src/physics/character';
import { PHYS } from '../src/physics/constants';
import { BattleAnimator } from '../src/anim/battleAnim';

const FRAME = 2; // physics steps per drawn frame
function fight(seed: number) {
  const b = new Battle({ mode: 'arena', seed, difficulty: 'easy', bots: 1 }, newProfile());
  for (let i = 0; i < 240; i++) b.update(PHYS.DT); // everyone lands from the spawn
  const c = b.hero()!, anim = new BattleAnimator(b.chars);
  const frames = (n: number, each?: () => void) => { for (let i = 0; i < n; i++) { for (let k = 0; k < FRAME; k++) b.update(PHYS.DT); anim.update(b.chars, PHYS.DT * FRAME); each?.(); } };
  return { b, c, anim, frames, pose: () => anim.pose(c)! };
}

describe('animations in battle', () => {
  it('never change the fight', () => {
    const run = (watch: boolean) => {
      const b = new Battle({ mode: 'boss', seed: 11, difficulty: 'easy', bossId: 'scientist' }, newProfile());
      b.hero()!.ai = { difficulty: 'hard' };
      const anim = new BattleAnimator(b.chars), hashes: number[] = [];
      for (let i = 0; i < 120 * 60; i++) { b.update(PHYS.DT); if (watch && i % 2) { anim.update(b.chars, PHYS.DT * 2); b.chars.forEach((c) => anim.pose(c)); } if (i % 600 === 0) hashes.push(b.stateHash()); }
      return hashes;
    };
    expect(run(true)).toEqual(run(false));
  }, 60000);

  it('jump: stretches in the air and squashes on landing, and leaves the moving to the physics', () => {
    const { c, frames, pose } = fight(5);
    jump(c, false, 0);
    let tall = 0, flat = 9;
    frames(90, () => { const p = pose(); expect([p.x, p.y, p.spin]).toEqual([0, 0, 0]); if (!c.grounded) tall = Math.max(tall, p.sy); else flat = Math.min(flat, p.sy); });
    expect(c.grounded).toBe(true);
    expect(tall).toBeGreaterThan(1.1); expect(flat).toBeLessThan(0.9);
    frames(60); expect(pose().sy).toBeGreaterThan(0.97);
  });

  it('a backflip is turned by the battle only, so it never turns twice', () => {
    const { c, frames, pose } = fight(5);
    jump(c, true, 0);
    let turned = 0;
    frames(90, () => { turned = Math.max(turned, c.spin ?? 0); expect(pose().spin).toBe(0); });
    expect(turned).toBeGreaterThan(5);
  });

  it('losing HP shows the hurt face, and under a quarter the tired one', () => {
    const { c, frames, pose } = fight(5);
    c.hp -= 5; frames(3); expect(pose().face).toBe('hurt');
    frames(60); expect(pose().face).toMatch(/^(normal|blink)$/);
    c.hp = c.stats.maxHp * 0.2; frames(60); expect(pose().face).toMatch(/^tired/);
    c.hp = c.stats.maxHp; frames(60); expect(pose().face).toMatch(/^(normal|blink)$/);
  });
});
