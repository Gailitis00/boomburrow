import { describe, expect, it } from 'vitest';
import { barrelSpot } from '../src/game/oilBarrels';
import { Battle } from '../src/game/battle';
import { newProfile } from '../src/rpg/profile';
import { PHYS } from '../src/physics/constants';

function runAuto(setup: ConstructorParameters<typeof Battle>[0], maxSec = 900) {
  const p = newProfile();
  const b = new Battle(setup, p);
  const hero = b.hero()!;
  hero.ai = { difficulty: 'hard' }; // let a bot play the hero
  if (setup.mode === 'boss') { hero.hp = hero.stats.maxHp = 600; hero.abilities.push('no_drown'); } // a level 1 hero vs later bosses ends too fast to test
  let t = 0;
  while (b.phase !== 'over' && t < maxSec) { b.update(PHYS.DT); t += PHYS.DT; }
  return { b, t };
}

describe('full battle simulation', () => {
  it('arena battle finishes with a result', () => {
    const { b, t } = runAuto({ mode: 'arena', seed: 42, difficulty: 'medium' });
    expect(b.result).not.toBeNull();
    expect(t).toBeLessThan(900);
  }, 60000);
  for (const bossId of ['scientist', 'shaman', 'mech', 'shadow']) {
    it(`boss ${bossId} battle runs without errors`, () => {
      const { b } = runAuto({ mode: 'boss', seed: 7, difficulty: 'easy', bossId }, 600);
      expect(b.turnNo).toBeGreaterThan(3);
      for (const c of b.chars) { expect(Number.isFinite(c.x)).toBe(true); expect(Number.isFinite(c.y)).toBe(true); }
    }, 60000);
  }
});

import { ITEMS, isWeapon } from '../src/data/items';

describe('every weapon in the catalog fires and resolves', () => {
  for (const w of ITEMS.filter(isWeapon).filter((x) => x.weapon.kind !== 'grapple')) {
    it(w.id, () => {
      const b = new Battle({ mode: 'boss', seed: 3, difficulty: 'easy', bossId: 'scientist' }, newProfile());
      let t = 0;
      while (!b.isPlayerTurn() && t < 30) { b.update(PHYS.DT); t += PHYS.DT; }
      expect(b.isPlayerTurn()).toBe(true);
      const hero = b.current()!;
      hero.ammo[w.id] = 2;
      hero.quickBar.push(w.id);
      expect(b.selectWeapon(w.id)).toBe(true);
      const boss = b.enemiesOf(hero)[0];
      b.setAim(0.6, boss.x > hero.x ? 1 : -1);
      // a barrel is put down beside you, everything else goes at the boss
      const at = w.weapon.kind === 'barrel' ? [-90, -60, -45, 45, 60, 90].map((dx) => barrelSpot(b, hero, { x: hero.x + dx, y: hero.y - 40 })).find((s) => s.ok)! : { x: boss.x, y: boss.y };
      expect(b.fire(0.7, at)).toBe(true);
      expect(hero.ammo[w.id]).toBe(1);
      t = 0;
      while ((b.projectiles.length || (b.phase !== 'settle' && b.phase !== 'over')) && t < 40) { b.update(PHYS.DT); t += PHYS.DT; if (!w.weapon.endsTurn && t > 1) b.skipTurn(); }
      expect(['settle', 'over', 'start', 'aim']).toContain(b.phase);
      expect(b.projectiles.length).toBe(0);
    });
  }
});

describe('grappling hook in battle', () => {
  it('does not use up the turn and can be fired again', () => {
    const b = new Battle({ mode: 'boss', seed: 3, difficulty: 'easy', bossId: 'scientist' }, newProfile());
    let t = 0;
    while (!b.isPlayerTurn() && t < 30) { b.update(PHYS.DT); t += PHYS.DT; }
    const hero = b.current()!;
    expect(hero.quickBar).toContain('grapple');
    expect(b.selectWeapon('grapple')).toBe(true);
    b.setAim(1.4, 1);
    expect(b.fire(0.5)).toBe(true);
    expect(hero.rope).toBeDefined();
    for (let i = 0; i < 120; i++) b.update(PHYS.DT);
    expect(b.current()).toBe(hero);
    expect(b.phase).toBe('aim');
    expect(b.canAim()).toBe(true);
    if (hero.rope) { b.fire(0.5); expect(hero.rope).toBeUndefined(); }
    // still my turn: a real weapon can be fired afterwards
    expect(b.selectWeapon('bazooka')).toBe(true);
  });
  it('crates only appear occasionally and carry materials', () => {
    let seen = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const b = new Battle({ mode: 'arena', seed, difficulty: 'easy', bots: 1 }, newProfile());
      b.hero()!.ai = { difficulty: 'hard' };
      let t = 0;
      while (b.phase !== 'over' && t < 300) { b.update(PHYS.DT); t += PHYS.DT; }
      for (const c of b.crates) { seen++; expect(Object.keys(c.loot).length).toBeGreaterThan(0); }
    }
    expect(seen).toBeLessThan(40);
  }, 120000);
});
