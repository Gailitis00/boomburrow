import { describe, expect, it } from 'vitest';
import { importProfile, migrate, newProfile, purgeExpired } from '../src/rpg/profile';
import { buy, buyState, craft, craftState, equip, compareEquip, gemPrice, grantTimedMask, usesToBuy } from '../src/rpg/shop';
import { createHero } from '../src/game/factory';
import { applyXp, computeStats, owns } from '../src/rpg/progression';
import { ITEMS, getItem, isWeapon, priceValue } from '../src/data/items';
import { craftedClass } from '../src/data/recipes';
import { BOSSES, BOSS_NODES } from '../src/data/bosses';
import * as shop from '../src/rpg/shop';

describe('profile & migration', () => {
  it('migrates v1 saves', () => {
    const p = migrate({ version: 1, coins: 50, inventory: { bazooka: -1, grenade: 4, gas_mask: 1 }, loadout: { mask: 'gas_mask', artifact: null } });
    expect(p.version).toBe(7);
    expect(owns(p, 'grenade')).toBe(true);
    expect(owns(p, 'grapple')).toBe(true);
    expect(p.loadout.mask).toBe('gas_mask');
    expect(p.coins).toBe(50);
  });
  it('migrates v3 saves (counts, star tiers, artifact list)', () => {
    const p = migrate({ version: 3, coins: 10, inventory: { bazooka: { itemId: 'bazooka', count: -1 }, sniper: { itemId: 'sniper', count: 0 }, vampire_fang: { itemId: 'vampire_fang', count: 1, stars: 2 } },
      loadout: { mask: null, artifacts: ['vampire_fang', null], quickBar: ['bazooka'] }, progress: { n_scientist: ['easy', 'medium'] } });
    expect(p.loadout.artifact).toBe('vampire_fang');
    expect(p.loadout.quickBar).toContain('grapple');
    expect(p.progress.n_scientist).toBe(2);
    expect(owns(p, 'vampire_fang')).toBe(true);
  });
  it('rejects junk, keeps working', () => {
    expect(importProfile('{oops').ok).toBe(false);
    expect(migrate(null).level).toBe(1);
    const p = migrate({ version: 5, inventory: { nope: { itemId: 'nope' } }, loadout: { mask: 'nope' } });
    expect(p.inventory.nope).toBeUndefined();
    expect(p.loadout.mask).toBeNull();
  });
  it('starts with the grappling hook equipped', () => {
    const p = newProfile();
    expect(owns(p, 'grapple')).toBe(true);
    expect(p.loadout.quickBar).toContain('grapple');
    expect(Object.values(p.materials).every((n) => n === 0)).toBe(true);
  });
});

describe('shop rules', () => {
  it('limited weapons can be bought up to 4 times (+1 use each), no selling', () => {
    const p = newProfile(); p.coins = 1e6; p.level = 10;
    expect(buy(p, 'sniper').ok).toBe(true);
    expect(createHero(p).ammo.sniper).toBe(1);
    for (let i = 0; i < 3; i++) expect(buy(p, 'sniper').ok).toBe(true);
    expect(createHero(p).ammo.sniper).toBe(4);
    expect(buyState(p, getItem('sniper')!)).toBe('owned');
    const c = p.coins;
    expect(buy(p, 'sniper').ok).toBe(false);
    expect(p.coins).toBe(c);
    expect(buy(p, 'drill').ok).toBe(true); // unlimited: bought once
    expect(buyState(p, getItem('drill')!)).toBe('owned');
    expect('sell' in shop).toBe(false);
  });
  it('marks the crafted masks and artifacts, not the crafted weapons', () => {
    expect(ITEMS.filter(craftedClass).map((it) => it.id).sort()).toEqual(['blood_idol', 'plague_visage', 'titan_core', 'warlord_helm']);
  });
  it('has no rarity, materials and boss masks are not for sale', () => {
    for (const it of ITEMS) expect('rarity' in it).toBe(false);
    const p = newProfile(); p.coins = 1e6; p.gems = 1e4; p.level = 20;
    expect(buy(p, 'scrap').ok).toBe(false);
    expect(buy(p, 'mask_nyx').ok).toBe(false);
  });
  it('pricier weapons in a branch allow more uses per battle', () => {
    const chain = ['shotgun', 'sawed_off', 'dragon_shotgun'].map((id) => getItem(id)!);
    for (let i = 1; i < chain.length; i++) {
      expect(priceValue(chain[i])).toBeGreaterThan(priceValue(chain[i - 1]));
      expect(chain[i].weapon!.uses).toBeGreaterThan(chain[i - 1].weapon!.uses);
    }
    for (const w of ITEMS.filter(isWeapon)) expect(w.weapon.uses === -1 || w.weapon.uses >= 1).toBe(true);
  });
  it('enforces level and funds', () => {
    const p = newProfile();
    expect(buy(p, 'airstrike').ok).toBe(false);
    p.level = 10; p.coins = 0; p.gems = 0;
    expect(buy(p, 'airstrike').ok).toBe(false);
  });
  it('one mask and one artifact', () => {
    const p = newProfile(); p.coins = 1e5; p.gems = 100; p.level = 20;
    buy(p, 'gas_mask'); buy(p, 'horned_helm'); buy(p, 'vampire_fang'); buy(p, 'thorn_idol');
    equip(p, 'gas_mask'); equip(p, 'horned_helm');
    expect(p.loadout.mask).toBe('horned_helm');
    equip(p, 'vampire_fang'); equip(p, 'thorn_idol');
    expect(p.loadout.artifact).toBe('thorn_idol');
  });
  it('equipping changes combat stats', () => {
    const p = newProfile(); p.coins = 5000; p.level = 5;
    buy(p, 'horned_helm');
    const cmp = compareEquip(p, 'horned_helm');
    expect(cmp.find((c) => c.key === 'armor')!.after).toBeGreaterThan(cmp.find((c) => c.key === 'armor')!.before);
    const hp0 = computeStats(p).maxHp;
    equip(p, 'horned_helm');
    expect(computeStats(p).maxHp).toBe(hp0 + 30);
  });
  it('upgrading needs the previous weapon and coins but no materials, replaces it and keeps its uses', () => {
    const p = newProfile(); p.coins = 1e5; p.level = 8;
    buy(p, 'cluster_mortar'); buy(p, 'cluster_mortar'); // 2 of 4 uses
    expect(craftState(p, 'r_toxic_cluster')).toBe('uses');
    expect(usesToBuy(p, 'r_toxic_cluster')).toEqual([2, 4]);
    expect(craft(p, 'r_toxic_cluster').ok).toBe(false);
    expect(craft(p, 'r_toxic_cluster', 'gems').ok).toBe(false);
    buy(p, 'cluster_mortar'); buy(p, 'cluster_mortar'); // all 4 uses bought: now it can be upgraded
    expect(usesToBuy(p, 'r_toxic_cluster')).toBe(null);
    p.materials.toxin = 15;
    const coins = p.coins;
    expect(craft(p, 'r_toxic_cluster').ok).toBe(true);
    expect(owns(p, 'toxic_cluster')).toBe(true);
    expect(owns(p, 'cluster_mortar')).toBe(false);
    expect(buyState(p, getItem('cluster_mortar')!)).toBe('upgraded');
    expect(p.loadout.quickBar).not.toContain('cluster_mortar');
    expect(createHero(p).ammo.toxic_cluster).toBe(4);
    expect(p.coins).toBe(coins - 750);
    expect(p.materials.toxin).toBe(15); // kept for the Forge
    // pick one route: plague or frost
    expect(craft(p, 'r_plague_mortar').ok).toBe(true);
    expect(craftState(p, 'r_frost_mortar')).toBe('branch');
    expect(createHero(p).ammo.plague_mortar).toBe(4);
    expect(craft(p, 'r_toxic_cluster').ok).toBe(false); // already done
  });
  it('upgrades can be paid in gems: 100 coins = 1 gem, rounded up', () => {
    expect(gemPrice(700)).toBe(7);
    expect(gemPrice(701)).toBe(8);
    const p = newProfile(); p.level = 8; p.coins = 0; p.gems = 7;
    p.inventory.cluster_mortar = { itemId: 'cluster_mortar', uses: 4 };
    expect(craftState(p, 'r_toxic_cluster')).toBe('funds');
    p.gems = 20;
    expect(craftState(p, 'r_toxic_cluster')).toBe('ok');
    expect(craft(p, 'r_toxic_cluster', 'coins').ok).toBe(false);
    expect(p.gems).toBe(20);
    expect(craft(p, 'r_toxic_cluster', 'gems').ok).toBe(true);
    expect(p.gems).toBe(12);
    expect(p.coins).toBe(0);
    expect(p.inventory.toxic_cluster.uses).toBe(4);
  });
  it('boss trophy mask lasts 24 hours', () => {
    const p = newProfile();
    const t0 = 1_000_000;
    grantTimedMask(p, 'mask_fizzwick', 24, t0);
    p.loadout.mask = 'mask_fizzwick';
    expect(owns(p, 'mask_fizzwick', t0 + 23 * 3600_000)).toBe(true);
    expect(owns(p, 'mask_fizzwick', t0 + 25 * 3600_000)).toBe(false);
    expect(purgeExpired(p, t0 + 25 * 3600_000)).toBe(true);
    expect(p.loadout.mask).toBeNull();
    expect(p.inventory.mask_fizzwick).toBeUndefined();
  });
  it('levels up', () => {
    expect(applyXp(1, 0, 100).level).toBe(2);
    expect(applyXp(1, 0, -50).xp).toBe(0);
  });
});

describe('bosses', () => {
  it('each boss is stronger than the previous one', () => {
    const defs = BOSS_NODES.map((n) => BOSSES[n.bossId]);
    for (let i = 1; i < defs.length; i++) {
      expect(defs[i].baseHp).toBeGreaterThan(defs[i - 1].baseHp);
      expect(defs[i].damageMult).toBeGreaterThan(defs[i - 1].damageMult);
      expect(getItem(defs[i].maskId)?.category).toBe('mask');
    }
  });
});
