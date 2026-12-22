import { expect, it } from 'vitest';
import { newProfile } from '../src/rpg/profile';
import { Battle } from '../src/game/battle';
import { PHYS } from '../src/physics/constants';
it('Nyx calls in airstrikes', () => {
  let used = false;
  for (let seed = 1; seed < 8 && !used; seed++) {
    const b = new Battle({ mode: 'boss', seed, difficulty: 'medium', bossId: 'shadow' }, newProfile());
    const h = b.hero()!; h.hp = h.stats.maxHp = 99999; h.abilities.push('no_drown');
    for (let t = 0; t < 300 && !used; t += PHYS.DT) {
      b.update(PHYS.DT);
      if (b.isPlayerTurn() && b.phase === 'aim') b.skipTurn();
      if (b.projectiles.some((p) => p.weaponId === 'airstrike')) used = true;
    }
  }
  expect(used).toBe(true);
});
