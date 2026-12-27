import { settleBattle } from '../src/rpg/rewards';
import { describe, expect, it } from 'vitest';
import { migrate, newProfile } from '../src/rpg/profile';
import { Battle, burnResist, hammerDamage, poisonResist } from '../src/game/battle';
import { createHero } from '../src/game/factory';
import { BOSSES, BOSS_NODES } from '../src/data/bosses';
import { isRaceId } from '../src/data/races';
import { RECIPES } from '../src/data/recipes';
import { allocatePoint, buy } from '../src/rpg/shop';
import { gainXp, xpToNext } from '../src/rpg/progression';
import { getItem, ITEMS } from '../src/data/items';
import { PHYS } from '../src/physics/constants';
import { findGroundY } from '../src/terrain/collision';

const startTurn = (seed = 3) => {
  const b = new Battle({ mode: 'boss', seed, difficulty: 'easy', bossId: 'scientist' }, newProfile());
  let t = 0;
  while (!b.isPlayerTurn() && t < 30) { b.update(PHYS.DT); t += PHYS.DT; }
  return b;
};
const give = (b: Battle, id: string) => { const h = b.current()!; h.ammo[id] = 2; h.quickBar.push(id); expect(b.selectWeapon(id)).toBe(true); return h; };

describe('round 6 weapons and rules', () => {
  it('hammer takes 35% of health, clamped to 60..280', () => {
    expect(hammerDamage(100)).toBe(60);
    expect(hammerDamage(600)).toBe(210);
    expect(hammerDamage(5000)).toBe(280);
  });
  it('hammer hits an adjacent enemy for exactly that and buries them', () => {
    const b = startTurn();
    const hero = give(b, 'hammer');
    const boss = b.enemiesOf(hero)[0];
    boss.x = hero.x + hero.facing * (hero.look.size + boss.look.size); boss.y = hero.y;
    const hp = boss.hp;
    const before = b.terrainEvents.length;
    expect(b.fire(1)).toBe(true);
    expect(hp - boss.hp).toBe(hammerDamage(hp));
    expect(b.terrainEvents.slice(before).some((e) => e.type === 'add' && e.half === 'bottom')).toBe(true);
  });
  it('dynamite is placed at your feet, leaves time to run, then deals 75 at the centre', () => {
    const b = startTurn();
    const hero = give(b, 'dynamite');
    expect(b.fire(1)).toBe(true);
    expect(b.phase).toBe('retreat');
    expect(b.canMove()).toBe(true);
    const p = b.projectiles[0];
    expect(Math.abs(p.x - hero.x)).toBeLessThan(10);
    expect(getItem('dynamite')!.weapon!.damage).toBe(75);
    expect(p.fuse).toBeCloseTo(3);
  });
  it('molotov leaves fire that burns 8 HP a second for 5 seconds', () => {
    const b = startTurn();
    const hero = b.current()!;
    const boss = b.enemiesOf(hero)[0];
    const gy = findGroundY(b.terrain, boss.x, 0)!;
    b.fires.push({ x: boss.x, y: gy, r: 20, t: 0.2, ownerId: hero.id, dps: 8, secs: 5 });
    boss.y = gy; boss.grounded = true;
    const hp = boss.hp;
    for (let i = 0; i < 120 * 6; i++) b.update(PHYS.DT);
    const lost = hp - boss.hp;
    expect(lost).toBeGreaterThanOrEqual(32);
    expect(lost).toBeLessThanOrEqual(48);
  });
  it('drill tunnels forward on its own for 5 seconds and can be steered', () => {
    const b = startTurn(0); // a start with solid ground to dig through
    const hero = give(b, 'drill');
    const x0 = hero.x, y0 = hero.y, carves = b.terrainEvents.length;
    expect(b.fire(1)).toBe(true);
    expect(hero.drill).toBeTruthy();
    for (let i = 0; i < 120 * 2; i++) { b.drillSteer = 1; b.update(PHYS.DT); }
    expect(Math.abs(hero.x - x0)).toBeGreaterThan(28);
    expect(hero.y - y0).toBeGreaterThan(20); // steered downwards (drill moves at half speed)
    expect(b.terrainEvents.length).toBeGreaterThan(carves + 10);
    for (let i = 0; i < 120 * 3.2; i++) b.update(PHYS.DT);
    expect(hero.drill).toBeUndefined();
    expect(getItem('drill')!.weapon!.uses).toBe(-1);
    expect(getItem('drill')!.weapon!.endsTurn).toBe(false);
  });
  it('every mask gives health, damage and armor; merged gear has both items\u2019 stats, stronger', () => {
    for (const m of ITEMS.filter((i) => i.category === 'mask' && i.id !== 'panama')) {
      expect(m.stats.hp).toBeGreaterThan(0); expect(m.stats.damage).toBeGreaterThan(0); expect(m.stats.armor).toBeGreaterThan(0);
    }
    const a = getItem('horned_helm')!.stats, c = getItem('tactician_visor')!.stats, w = getItem('warlord_helm')!.stats;
    expect(w.hp!).toBeGreaterThan((a.hp ?? 0) + (c.hp ?? 0));
    expect(w.armor!).toBeGreaterThan((a.armor ?? 0) + (c.armor ?? 0));
    expect(w.critChance!).toBeGreaterThan((a.critChance ?? 0) + (c.critChance ?? 0));
  });
});

describe('round 7', () => {
  it('every weapon has a damage description', async () => {
    const { damageText } = await import('../src/ui/widgets');
    for (const it of ITEMS.filter((i) => i.weapon)) expect(damageText(it).length).toBeGreaterThan(0);
    expect(damageText(getItem('shotgun')!)).toContain('pellets');
  });
});

describe('round 8', () => {
  const heroTurn = (b: Battle) => { let t = 0; while (!(b.isPlayerTurn() && b.current()!.grounded) && t < 30) { b.update(PHYS.DT); t += PHYS.DT; } return b.current()!; };

  it('bosses from Nyx (boss 4) on cannot drown; earlier ones can', () => {
    BOSS_NODES.forEach((n, i) => expect(!!BOSSES[n.bossId].noDrown).toBe(i >= 3));
  });
  it('bosses and their minions use the player races', () => {
    for (const def of Object.values(BOSSES)) { expect(isRaceId(def.species)).toBe(true); expect(isRaceId(def.minion.species)).toBe(true); }
  });
  it('protections: Bogling 50% poison, Wyrmling 50% fire, Gas Mask 80% poison', () => {
    const p = newProfile(); p.races = ['burrower', 'bogling', 'wyrmling'];
    p.race = 'bogling'; expect(poisonResist(createHero(p))).toBeCloseTo(0.5);
    p.race = 'wyrmling'; expect(burnResist(createHero(p))).toBeCloseTo(0.5); expect(poisonResist(createHero(p))).toBe(0);
    p.race = 'burrower'; p.inventory.gas_mask = { itemId: 'gas_mask' }; p.loadout.mask = 'gas_mask';
    expect(poisonResist(createHero(p))).toBeCloseTo(0.8);
  });
  it('toxic clouds hit for 50 a round and the poison grenade cloud lasts 6 rounds', () => {
    const pg = getItem('poison_grenade')!.weapon!;
    expect(pg.cloud!.turns).toBe(6);
    for (const id of ['poison_grenade', 'toxic_cluster', 'plague_mortar']) expect(getItem(id)!.weapon!.cloud!.damage).toBe(50);
    const b = new Battle({ mode: 'arena', seed: 8, mapId: 'giant-drill-mine', difficulty: 'easy', bots: 1 }, newProfile());
    const hero = heroTurn(b);
    b.skipTurn();
    b.clouds.push({ x: hero.x, y: hero.y - 12, r: 80, turns: 6, damage: 50, ownerId: '' });
    b.clouds.push({ x: hero.x, y: hero.y - 12, r: 80, turns: 6, damage: 50, ownerId: '' }); // overlapping clouds still hit once
    let t = 0; const hp0 = hero.hp;
    while (!(b.isPlayerTurn() && b.phase === 'aim') && t < 60) { b.update(PHYS.DT); t += PHYS.DT; }
    expect(hp0 - hero.hp).toBe(50);
    expect(b.clouds[0].turns).toBe(5);
  });
  it('grenades bounce less and the frag blast is bigger', () => {
    expect(getItem('grenade')!.weapon!.bounciness!).toBeLessThan(0.3);
    expect(getItem('poison_grenade')!.weapon!.bounciness!).toBeLessThan(0.3);
    expect(getItem('grenade')!.weapon!.radius).toBeGreaterThan(42);
  });
  it('hunting rifle: unlimited, two shots before the turn ends', () => {
    const p = newProfile();
    const b = new Battle({ mode: 'arena', seed: 9, difficulty: 'easy', bots: 1 }, p);
    const c = heroTurn(b);
    expect(c.ammo.hunting_rifle).toBe(-1);
    expect(b.selectWeapon('hunting_rifle')).toBe(true);
    expect(b.fire(1)).toBe(true);
    expect(b.phase).toBe('aim');
    expect(b.selectWeapon('bazooka')).toBe(false); // finish the rifle first
    for (let i = 0; i < 60; i++) b.update(PHYS.DT);
    expect(b.fire(1)).toBe(true);
    expect(b.phase).toBe('flight');
  });
  it('sniper ignores 10% of armor, railgun 15%', () => {
    expect(getItem('sniper')!.weapon!.armorPierce).toBe(0.1);
    expect(getItem('railgun')!.weapon!.armorPierce).toBe(0.15);
  });
  it('the wrench has an upgrade that knocks foes further', () => {
    const r = RECIPES.find((x) => x.output === 'heavy_wrench')!;
    expect(r.inputs).toEqual(['wrench']);
    expect(getItem('heavy_wrench')!.weapon!.knockback).toBeGreaterThan(getItem('wrench')!.weapon!.knockback);
  });
  it('panama hat: just +30 HP and cheap', () => {
    const it = getItem('panama')!;
    expect(it.stats).toEqual({ hp: 30, damage: 0, armor: 0 });
    const others = ITEMS.filter((i) => i.category === 'mask' && i.id !== 'panama' && !i.shopHidden);
    for (const o of others) expect(it.cost.coins!).toBeLessThan(o.cost.coins!);
  });
  it('mobility cannot be upgraded; old points are refunded', () => {
    const p = newProfile(); p.statPoints = 2;
    expect(allocatePoint(p, 'mobility').ok).toBe(false);
    const m = migrate({ ...newProfile(), statPoints: 1, allocated: { hp: 0, armor: 0, damage: 0, mobility: 3 } });
    expect(m.allocated.mobility).toBe(0);
    expect(m.statPoints).toBe(4);
  });
  it('the rock drill falls when there is no ground under it', () => {
    const b = new Battle({ mode: 'arena', seed: 11, mapId: 'shipwreck-cove', difficulty: 'easy', bots: 1 }, newProfile());
    const c = heroTurn(b);
    // lift the hero into open sky and start drilling sideways
    c.x = 1300; c.y = 200; c.grounded = false;
    c.drill = { t: 2, angle: 0, carveT: 0 };
    const y0 = c.y;
    for (let i = 0; i < 60; i++) b.update(PHYS.DT);
    expect(c.y).toBeGreaterThan(y0 + 40);
  });
});

describe('round 9', () => {
  it('arena tokens: 10 battle tokens, +1 battle token every 15 minutes', async () => {
    const T = await import('../src/rpg/tokens');
    const now = new Date(2026, 11, 21, 10, 0, 0).getTime();
    const p = newProfile(); p.tokens = T.freshTokens(now);
    for (let i = 0; i < 10; i++) expect(T.spendBattleToken(p, 'arena', now)).toBeNull();
    expect(T.spendBattleToken(p, 'arena', now)).toContain('No battle tokens');
    expect(T.refreshTokens(p, now + 14 * 60_000).battle).toBe(0);
    expect(T.refreshTokens(p, now + 15 * 60_000).battle).toBe(1);
    expect(T.refreshTokens(p, now + 46 * 60_000).battle).toBe(3);
    // solo bosses can be beaten again and again; co-op bosses once a day
    const boss = new Battle({ mode: 'boss', seed: 1, difficulty: 'medium', bossId: 'scientist', nodeId: 'n_scientist' }, p); boss.result = 'win';
    for (const coins of [290, 73, 73]) { expect(T.fightBlock(p, 'boss', now + 46 * 60_000)).toBeNull(); expect(settleBattle(p, boss, now + 46 * 60_000).coins).toBe(coins); }
    T.useCoopToken(p, now + 46 * 60_000);
    expect(T.fightBlock(p, 'coop', now + 46 * 60_000)).toContain('co-op boss');
    expect(T.fightBlock(p, 'arena', now + 46 * 60_000)).toBeNull();
    // next day: refilled
    const tomorrow = new Date(2026, 11, 22, 9, 0, 0).getTime();
    const t = T.refreshTokens(p, tomorrow);
    expect(t.coop).toBe(1); expect(t.battle).toBe(10);
  });
  it('new prices, Bubble Shield once per battle, Vampire Fang 8%, Thorn Idol 10%', () => {
    const c = (id: string) => getItem(id)!.cost.coins;
    expect([c('jetpack'), c('drill'), c('poison_grenade'), c('bubble_shield'), c('medic_cap'), c('panama'), c('gas_mask'), c('tactician_visor'), c('vampire_fang'), c('shadow_eye')])
      .toEqual([750, 600, 1300, 1100, 2000, 600, 2200, 2500, 2200, 2700]);
    expect(getItem('drill')!.requiredLevel).toBe(3);
    expect(getItem('bubble_shield')!.requiredLevel).toBe(5);
    expect(getItem('vampire_fang')!.passiveEffect!.value).toBe(0.08);
    expect(getItem('thorn_idol')!.passiveEffect!.value).toBe(0.1);
    const p = newProfile(); p.coins = 1e6; p.level = 10;
    expect(buy(p, 'bubble_shield').ok).toBe(true);
    expect(buy(p, 'bubble_shield').ok).toBe(false);
    expect(createHero(p).ammo.bubble_shield).toBe(1);
  });
  it('a level 1 Burrower has 170 HP', () => {
    expect(createHero(newProfile()).stats.maxHp).toBe(170);
  });
  it('levelling up gives stat points, HP, coins and gems, and queues the level-up screen', () => {
    const p = newProfile(); const coins = p.coins, gems = p.gems;
    expect(gainXp(p, xpToNext(1))).toBe(1);
    expect(p.level).toBe(2);
    expect(p.statPoints).toBe(3);
    expect(p.pendingLevelUp).toEqual({ from: 1, to: 2, statPoints: 3, hp: 10, coins: 150, gems: 1 });
    expect(p.coins).toBe(coins + 150); expect(p.gems).toBe(gems + 1);
    expect(createHero(p).stats.maxHp).toBe(180);
  });
});

describe('round 10', () => {
  it('bosses wear their trophy mask and get its stats; the first boss needs level 2', async () => {
    const { createBoss } = await import('../src/game/factory');
    for (const def of Object.values(BOSSES)) {
      const b = createBoss(def);
      const m = getItem(def.maskId)!;
      expect(b.look.mask).toBe(def.maskId);
      expect(b.stats.maxHp).toBe(def.baseHp + (m.stats.hp ?? 0));
      expect(b.stats.armor).toBe((def.plating ?? def.armor) + (m.stats.armor ?? 0)); // GR-1ND starts with heavy plating
      if (m.passiveEffect) expect(b.passives.some((x) => x.id === m.passiveEffect!.id)).toBe(true);
    }
    expect(BOSS_NODES[0].requiredLevel).toBe(2);
  });
});

describe('round 11', () => {
  it('after throwing a grenade you can still move until it goes off', () => {
    const b = new Battle({ mode: 'arena', seed: 9, mapId: 'shipwreck-cove', difficulty: 'easy', bots: 1 }, newProfile());
    let t = 0;
    while (!(b.isPlayerTurn() && b.current()!.grounded) && t < 30) { b.update(PHYS.DT); t += PHYS.DT; }
    const c = b.current()!;
    expect(b.selectWeapon('grenade')).toBe(true);
    expect(b.fire(0.5)).toBe(true);
    expect(b.phase).toBe('retreat');
    expect(b.canMove()).toBe(true);
    expect(b.canAim()).toBe(false);
    const x0 = c.x; const dir = c.facing === 1 ? -1 : 1;
    for (let i = 0; i < 120; i++) { b.move(dir, PHYS.DT); b.update(PHYS.DT); }
    expect(Math.abs(c.x - x0)).toBeGreaterThan(20);
  });
});
