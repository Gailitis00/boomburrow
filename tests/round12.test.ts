import { describe, expect, it } from 'vitest';
import { newProfile, sanitize } from '../src/rpg/profile';
import { Battle, FLOOD_MAX, WATER_START } from '../src/game/battle';
import { getItem } from '../src/data/items';
import { PHYS } from '../src/physics/constants';
import { computeStats } from '../src/rpg/progression';
import { createHero } from '../src/game/factory';
import { affixSlots, forgedStats, forgeReroll, forgeUpgrade, MAX_TIER, upgradeChance, upgradeCost } from '../src/rpg/forge';
import { BOT_COUNTS, rollBots } from '../src/ui/bossMap';

const bossFight = (bossId = 'scientist') => {
  const b = new Battle({ mode: 'boss', seed: 3, difficulty: 'medium', bossId }, newProfile());
  for (let t = 0; t < 30 && !b.isPlayerTurn(); t += PHYS.DT) b.update(PHYS.DT);
  return { b, hero: b.hero()!, boss: b.char(b.boss!.charId)! };
};

describe('round 12: tweaks', () => {
  it('bot count is rolled: easy 1-2, medium 2, hard 2-3', () => {
    expect(BOT_COUNTS).toEqual({ easy: [1, 2], medium: [2, 2], hard: [2, 3] });
    expect(rollBots('easy', () => 0)).toBe(1);
    expect(rollBots('easy', () => 0.99)).toBe(2);
    expect(rollBots('medium', () => 0.5)).toBe(2);
    expect(rollBots('hard', () => 0)).toBe(2);
    expect(rollBots('hard', () => 0.99)).toBe(3);
  });
  it('Blood Idol heals 15% of damage and gives +4 armor', () => {
    const it = getItem('blood_idol')!;
    expect(it.passiveEffect).toMatchObject({ id: 'lifesteal', value: 0.15 });
    expect(it.stats.armor).toBe(4);
  });
  it('poison grenade: no blast, no crater, a bigger cloud that poisons whoever is in it', () => {
    const { b, hero, boss } = bossFight();
    const spec = getItem('poison_grenade')!.weapon!;
    expect(spec.cloud!.radius).toBeGreaterThan(100);
    // the boss wears Fizzwick's Goggles (poison immune), so it gasses the hero instead
    const solidBefore = b.terrain.isSolid(hero.x, hero.y + 4);
    const hp = hero.hp, x = hero.x;
    b.explode(boss, hero.x, hero.y + 2, { damage: spec.damage, radius: spec.radius, spec, isSub: false });
    expect(hero.hp).toBe(hp);
    expect(hero.x).toBe(x);
    expect(b.terrain.isSolid(hero.x, hero.y + 4)).toBe(solidBefore);
    expect(b.clouds.at(-1)!.r).toBe(spec.cloud!.radius);
    expect(hero.statuses.some((s) => s.id === 'poison')).toBe(true);
  });
});

describe('round 12: Forge', () => {
  const rich = () => { const p = newProfile(); p.coins = 1e7; p.gems = 999; for (const m of ['scrap', 'wire', 'crystal', 'ember', 'storm', 'core']) p.materials[m] = 999; p.inventory.gas_mask = { itemId: 'gas_mask' }; p.loadout.mask = 'gas_mask'; return p; };
  it('tiers raise the item stats 8% each and open bonus slots at +3, +6, +9', () => {
    const p = rich();
    const base = computeStats(p).maxHp;
    for (let i = 0; i < MAX_TIER; i++) { const r = forgeUpgrade(p, 'gas_mask', () => 0); expect(r).toMatchObject({ ok: true, success: true }); }
    expect(p.inventory.gas_mask.tier).toBe(10);
    expect(p.inventory.gas_mask.affixes!.length).toBe(3);
    expect(affixSlots(2)).toBe(0); expect(affixSlots(3)).toBe(1); expect(affixSlots(9)).toBe(3);
    expect(forgeUpgrade(p, 'gas_mask')).toMatchObject({ ok: false });
    expect(computeStats(p).maxHp).toBeGreaterThan(base);
    const hp = getItem('gas_mask')!.stats.hp ?? 0;
    if (hp) expect(forgedStats({ ...p, inventory: { gas_mask: { itemId: 'gas_mask', tier: 10 } } }, 'gas_mask').hp).toBe(Math.round(hp * 1.8));
  });
  it('from +5 it can fail: you keep the item and tier, and the next try is 10% likelier', () => {
    expect(upgradeChance(4)).toBe(1);
    expect(upgradeChance(5)).toBeLessThan(1);
    expect(upgradeChance(10)).toBeGreaterThanOrEqual(0.3);
    expect(upgradeChance(8, 2)).toBeCloseTo(upgradeChance(8) + 0.2);
    const p = rich(); p.inventory.gas_mask.tier = 6; p.inventory.gas_mask.affixes = [{ id: 'hp', value: 30 }, { id: 'armor', value: 3 }];
    const coins = p.coins;
    const r = forgeUpgrade(p, 'gas_mask', () => 0.999);
    expect(r).toMatchObject({ ok: true, success: false, tier: 6 });
    expect(p.inventory.gas_mask.tier).toBe(6);
    expect(p.inventory.gas_mask.forgeFails).toBe(1);
    expect(p.coins).toBe(coins - upgradeCost(6).coins);
  });
  it('rerolls change a bonus for coins and gems, and bonuses reach the hero', () => {
    const p = rich(); p.inventory.gas_mask.tier = 3; p.inventory.gas_mask.affixes = [{ id: 'lifesteal', value: 0.04 }];
    expect(createHero(p).passives.some((x) => x.id === 'lifesteal' && x.value === 0.04)).toBe(true);
    const gems = p.gems;
    expect(forgeReroll(p, 'gas_mask', 0, () => 0).ok).toBe(true);
    expect(p.gems).toBe(gems - 2);
    expect(p.inventory.gas_mask.affixes![0].id).not.toBe('lifesteal');
  });
  it('24h trophies cannot be forged, and saves keep tiers and bonuses', () => {
    const p = rich(); p.inventory.mask_fizzwick = { itemId: 'mask_fizzwick', expiresAt: Date.now() + 1e6 };
    expect(forgeUpgrade(p, 'mask_fizzwick').ok).toBe(false);
    p.inventory.gas_mask.tier = 4; p.inventory.gas_mask.affixes = [{ id: 'crit', value: 0.03 }];
    const back = sanitize(JSON.parse(JSON.stringify(p)));
    expect(back.inventory.gas_mask).toMatchObject({ tier: 4, affixes: [{ id: 'crit', value: 0.03 }] });
  });
});

describe('round 12: boss mechanics', () => {
  it('flood raises the water, up to a limit', () => {
    const { b } = bossFight('bogking');
    b.flood(40);
    expect(b.waterLevel).toBe(WATER_START - 40);
    for (let i = 0; i < 10; i++) b.flood(40);
    expect(b.waterLevel).toBe(WATER_START - FLOOD_MAX);
  });
  it('gale brings strong wind', () => {
    const { b, hero } = bossFight('frost');
    b.gale(3);
    b.skipTurn();
    for (let t = 0; t < 10 && b.currentId === hero.id; t += PHYS.DT) b.update(PHYS.DT);
    expect(Math.abs(b.wind)).toBeGreaterThanOrEqual(2);
  });
});
