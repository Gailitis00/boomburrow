import { describe, expect, it } from 'vitest';
import { newProfile } from '../src/rpg/profile';
import { CONSOLATION, settleBattle } from '../src/rpg/rewards';
import { Battle } from '../src/game/battle';
import { arenaReward, BOSSES, BOSS_NODES } from '../src/data/bosses';
import { getItem } from '../src/data/items';
import { upgradeColumns, upgradeRoots } from '../src/ui/workbench';
import { jump, stepCharacter } from '../src/physics/character';
import { createHero } from '../src/game/factory';
import { TerrainMask } from '../src/terrain/mask';
import { PHYS } from '../src/physics/constants';

describe('round 4', () => {
  it('losing pays a small consolation and no loot, winning pays the shown arena reward', () => {
    const p = newProfile();
    const b = new Battle({ mode: 'arena', seed: 9, difficulty: 'medium', bots: 2 }, p);
    b.loot = { scrap: 2 };
    b.result = 'lose';
    b.clock = 300; b.turnNo = 12; b.turnsBy = { [b.localHero()!.id]: 4 }; b.stats.damageDealt = 100;
    const before = { coins: p.coins, xp: p.xp, gems: p.gems };
    const out = settleBattle(p, b);
    const full = arenaReward('medium', 2);
    expect(out.coins).toBe(Math.round(full.coins * CONSOLATION.min)); expect(out.xp).toBe(Math.round(full.xp * CONSOLATION.min)); expect(out.gems).toBe(0);
    expect(p.coins).toBe(before.coins + out.coins); expect(p.xp).toBe(before.xp + out.xp); expect(p.materials.scrap ?? 0).toBe(0);
    const w = new Battle({ mode: 'arena', seed: 9, difficulty: 'medium', bots: 2 }, p);
    w.result = 'win';
    expect(settleBattle(p, w).coins).toBeGreaterThanOrEqual(arenaReward('medium', 2).coins);
  });
  it('arena rewards rise with difficulty and bot count', () => {
    expect(arenaReward('hard', 2).coins).toBeGreaterThan(arenaReward('medium', 2).coins);
    expect(arenaReward('easy', 3).coins).toBeGreaterThan(arenaReward('easy', 1).coins);
  });
  it('15 bosses, each stronger than the last, all with a trophy mask; later ones cannot drown', () => {
    expect(BOSS_NODES.length).toBe(15);
    const defs = BOSS_NODES.map((n) => BOSSES[n.bossId]);
    for (let i = 1; i < defs.length; i++) {
      expect(defs[i].baseHp).toBeGreaterThan(defs[i - 1].baseHp);
      expect(defs[i].damageMult).toBeGreaterThan(defs[i - 1].damageMult);
      expect(BOSS_NODES[i].requiredLevel).toBeGreaterThanOrEqual(BOSS_NODES[i - 1].requiredLevel);
    }
    for (const d of defs) expect(getItem(d.maskId)?.category).toBe('mask');
    expect(defs.slice(4).every((d) => d.noDrown)).toBe(true);
  });
  it('a no-drown boss climbs out of the water', () => {
    const b = new Battle({ mode: 'boss', seed: 4, difficulty: 'easy', bossId: 'frost' }, newProfile());
    const boss = b.chars.find((c) => c.ai?.bossId === 'frost')!;
    boss.x = 1000; boss.y = b.waterLevel + 60; boss.grounded = false; boss.vy = 0;
    for (let i = 0; i < 30; i++) b.update(PHYS.DT);
    expect(boss.alive).toBe(true);
    expect(boss.y).toBeLessThan(b.waterLevel);
  });
  it('workbench lists upgrade paths per category', () => {
    expect(upgradeRoots('weapon')).toContain('cluster_mortar');
    const cols = upgradeColumns('cluster_mortar');
    expect(cols[1].map((n) => n.id)).toEqual(['toxic_cluster']);
    expect(cols[2].map((n) => n.id).sort()).toEqual(['frost_mortar', 'plague_mortar']);
    expect(upgradeRoots('mask').length).toBeGreaterThan(0);
    // every item shows up in exactly one path
    const all = ['weapon', 'mask', 'artifact'].flatMap((c) => upgradeRoots(c).flatMap((r) => upgradeColumns(r).flat().map((n) => n.id)));
    expect(new Set(all).size).toBe(all.length);
    expect(upgradeRoots('artifact').length).toBeGreaterThan(0);
  });
  it('weapon upgrades take one weapon; masks and artifacts merge two and cost more', async () => {
    const { RECIPES } = await import('../src/data/recipes');
    for (const r of RECIPES) {
      const cat = getItem(r.output)!.category;
      if (cat === 'weapon') expect(r.inputs.length).toBe(1);
      else { expect(r.inputs.length).toBe(2); expect(r.coins).toBeGreaterThanOrEqual(3000); expect(r.coins).toBeLessThanOrEqual(7000); }
    }
  });
  it('there are 10 materials and crate odds add up', async () => {
    const { ITEMS } = await import('../src/data/items');
    const { CRATE_TABLE } = await import('../src/game/battle');
    expect(ITEMS.filter((i) => i.category === 'material').length).toBe(10);
    expect(CRATE_TABLE.reduce((a, [, w]) => a + w, 0)).toBeCloseTo(1);
  });
  it('a normal jump now covers more ground', () => {
    const w = 3000, m = new TerrainMask(w, 1000);
    for (let y = 800; y < 1000; y++) for (let x = 0; x < w; x++) m.data[y * w + x] = 1;
    const c = createHero(newProfile()); c.x = 500; c.y = 800; c.grounded = true; c.facing = 1;
    jump(c, false, 0);
    for (let i = 0; i < 400 && !(c.grounded && i > 5); i++) stepCharacter(c, m, PHYS.DT, 2000);
    expect(c.x - 500).toBeGreaterThan(85); // was about 62px before round 4
  });
});
