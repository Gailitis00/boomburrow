import { describe, expect, it } from 'vitest';
import { getItem, isWeapon } from '../src/data/items';
import { RECIPES } from '../src/data/recipes';
import { newProfile } from '../src/rpg/profile';
import { weaponUses } from '../src/rpg/progression';

describe('upgraded weapon uses', () => {
  it('an upgrade of an unlimited weapon is unlimited too (Bazooka -> Plasma Launcher)', () => {
    expect(getItem('plasma_bazooka')!.weapon!.uses).toBe(-1);
    for (const r of RECIPES) {
      const from = getItem(r.inputs[0]), to = getItem(r.output);
      if (isWeapon(from) && isWeapon(to) && from.weapon.uses === -1) expect(to.weapon.uses).toBe(-1);
    }
    // an old save that stored 1 use for the Plasma Launcher gets unlimited now
    const p = newProfile(); p.inventory.plasma_bazooka = { itemId: 'plasma_bazooka', uses: 1 };
    expect(weaponUses(p, 'plasma_bazooka')).toBe(-1);
  });
});
