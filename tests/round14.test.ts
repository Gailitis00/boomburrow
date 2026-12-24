import { describe, expect, it } from 'vitest';
import { newProfile } from '../src/rpg/profile';
import { craft, craftState, discardCrafted } from '../src/rpg/shop';
import { owns } from '../src/rpg/progression';

const rich = () => {
  const p = newProfile();
  p.level = 20; p.coins = 1e6;
  for (const k of Object.keys(p.materials)) p.materials[k] = 99;
  return p;
};

describe('round 14: workbench rules', () => {
  it('one upgrade branch at a time; discarding it brings the base back and opens the other branch', () => {
    const p = rich();
    p.inventory.cluster_mortar = { itemId: 'cluster_mortar', uses: 4 };
    expect(craft(p, 'r_toxic_cluster').ok).toBe(true);
    expect(craft(p, 'r_frost_mortar').ok).toBe(true);
    expect(craftState(p, 'r_plague_mortar')).toBe('branch');
    expect(discardCrafted(p, 'frost_mortar').ok).toBe(true);
    expect(owns(p, 'toxic_cluster')).toBe(true);
    expect(p.inventory.frost_mortar).toBeUndefined();
    expect(craftState(p, 'r_plague_mortar')).toBe('ok');
    expect(craft(p, 'r_plague_mortar').ok).toBe(true);
    expect(p.inventory.plague_mortar.uses).toBe(4);
  });

  it('discarding a weapon that was upgraded further also removes the later upgrades', () => {
    const p = rich();
    p.inventory.cluster_mortar = { itemId: 'cluster_mortar', uses: 4 };
    craft(p, 'r_toxic_cluster'); craft(p, 'r_frost_mortar');
    expect(discardCrafted(p, 'toxic_cluster').ok).toBe(true);
    expect(owns(p, 'cluster_mortar')).toBe(true);
    expect(p.inventory.toxic_cluster).toBeUndefined();
    expect(p.inventory.frost_mortar).toBeUndefined();
  });

  it('merging two masks destroys both originals; they can be bought again', () => {
    const p = rich();
    p.inventory.gas_mask = { itemId: 'gas_mask' }; p.inventory.medic_cap = { itemId: 'medic_cap' };
    p.loadout.mask = 'gas_mask';
    expect(craft(p, 'r_plague_visage').ok).toBe(true);
    expect(p.inventory.gas_mask).toBeUndefined();
    expect(p.inventory.medic_cap).toBeUndefined();
    expect(owns(p, 'plague_visage')).toBe(true);
    expect(p.loadout.mask).toBe('plague_visage');
  });
});
