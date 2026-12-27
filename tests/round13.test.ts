import { describe, expect, it } from 'vitest';
import { newProfile } from '../src/rpg/profile';
import { Battle, WARD_FACTOR } from '../src/game/battle';
import { getItem } from '../src/data/items';
import { BOSSES, BOSS_NODES } from '../src/data/bosses';
import { PHYS } from '../src/physics/constants';
import { settleBattle } from '../src/rpg/rewards';

const fight = (bossId: string, seed = 3) => {
  const b = new Battle({ mode: 'boss', seed, difficulty: 'medium', bossId, nodeId: BOSS_NODES.find((n) => n.bossId === bossId)!.id }, newProfile());
  for (let t = 0; t < 30 && !b.isPlayerTurn(); t += PHYS.DT) b.update(PHYS.DT);
  return { b, hero: b.hero()!, boss: b.char(b.boss!.charId)! };
};

describe('round 13', () => {
  it('no boss uses mirror ward, quake, totems or silence any more', () => {
    for (const def of Object.values(BOSSES)) for (const a of def.abilities) expect(['reflect', 'quake', 'totem', 'silence']).not.toContain(a.kind);
  });

  it('a boss beaten again the same day pays a quarter; the mask is the same, and the next day pays in full', () => {
    const { b } = fight('scientist');
    const p = newProfile();
    b.result = 'win';
    const first = settleBattle(p, b);
    expect(first.gems).toBeGreaterThan(0);
    const again = settleBattle(p, b);
    expect(again.repeat).toBe(true);
    expect(again.reason).toBe('boss repeat');
    expect(again.gems).toBe(0);
    expect(again.xp).toBe(Math.round(first.xp * 0.25));
    expect(again.baseCoins).toBe(Math.round(first.baseCoins * 0.25));
    expect(again.mask).toBe(first.mask);
    expect(settleBattle(p, b, Date.now() + 86_400_000).coins).toBe(first.coins);
  });

  it('Old Moss: a one-hit totem every 2nd boss turn wards it to 35% damage, and it survives one fall into the water', () => {
    const { b, hero, boss } = fight('shaman');
    expect(boss.abilities).toContain('swim_escape');
    for (let i = 0; i < 3; i++) b.spawnWardTotem(); // only one at a time
    const totems = b.chars.filter((c) => c.totem && c.alive);
    expect(totems.length).toBe(1);
    expect(totems[0].hp).toBe(1);
    const hp = boss.hp; b.damage(hero, boss, 100, undefined, { noCrit: true, fixed: true });
    expect(hp - boss.hp).toBe(Math.round(100 * WARD_FACTOR));
    // poison counts too
    const hp2 = boss.hp; b.damage(null, boss, 40, undefined, { noCrit: true });
    expect(hp2 - boss.hp).toBe(Math.round(40 * (1 - boss.stats.armor / (boss.stats.armor + 40)) * WARD_FACTOR));
    b.damage(hero, totems[0], 1, undefined, { fixed: true });
    expect(totems[0].alive).toBe(false);
    const hp3 = boss.hp; b.damage(hero, boss, 100, undefined, { noCrit: true, fixed: true });
    expect(hp3 - boss.hp).toBe(100);
    // the totem rises on the 4th boss turn
    const b2 = fight('shaman', 7).b;
    const h2 = b2.hero()!; h2.hp = h2.stats.maxHp = 99999; h2.abilities.push('no_drown');
    for (let t = 0; t < 600 && b2.bossTurns < 1; t += PHYS.DT) { b2.update(PHYS.DT); if (b2.isPlayerTurn() && b2.phase === 'aim') b2.skipTurn(); }
    expect(b2.chars.some((c) => c.totem)).toBe(false);
    for (let t = 0; t < 600 && b2.bossTurns < 2; t += PHYS.DT) { b2.update(PHYS.DT); if (b2.isPlayerTurn() && b2.phase === 'aim') b2.skipTurn(); }
    expect(b2.bossTurns).toBe(2);
    expect(b2.chars.some((c) => c.totem)).toBe(true);
  });

  it('GR-1ND starts heavily armored and loses 5% of it with every hit', () => {
    const { b, hero, boss } = fight('mech');
    const start = boss.stats.armor;
    expect(start).toBeGreaterThanOrEqual(300);
    b.damage(hero, boss, 50, undefined, { noCrit: true });
    expect(boss.stats.armor).toBeCloseTo(start * 0.95, 1);
    for (let i = 0; i < 30; i++) b.damage(hero, boss, 5, undefined, { noCrit: true });
    expect(boss.stats.armor).toBe(0);
  });

  it('GR-1ND: poison and fire do no damage but strip its plating', () => {
    const { b, boss } = fight('mech');
    const start = boss.stats.armor, hp = boss.hp;
    expect(b.damage(null, boss, 50, undefined, { noCrit: true, fixed: true, element: 'poison' })).toBe(0);
    expect(b.damage(null, boss, 8, undefined, { fixed: true, element: 'fire' })).toBe(0);
    expect(boss.hp).toBe(hp);
    expect(boss.stats.armor).toBeCloseTo(start * 0.9, 1);
    // a poison status tick at the start of its turn goes through the same path
    b.addStatus(boss, { id: 'poison', turns: 2, value: 10 });
    const a = boss.stats.armor;
    (b as unknown as { currentId: string }).currentId = b.hero()!.id;
    for (let t = 0; t < 60 && b.currentId !== boss.id; t += PHYS.DT) { if (b.isPlayerTurn() && b.phase === 'aim') b.skipTurn(); b.update(PHYS.DT); }
    expect(boss.hp).toBe(hp);
    expect(boss.stats.armor).toBeLessThan(a);
  });

  it('Nyx: Sniper and Airstrike, 5% dodge, and slips away when a hero is close after its turn', () => {
    expect(BOSSES.shadow.weapons).toContain('sniper');
    expect(BOSSES.shadow.weapons).toContain('airstrike');
    expect(BOSSES.shadow.weapons).not.toContain('railgun');
    const { b, hero, boss } = fight('shadow');
    expect(boss.passives.find((x) => x.id === 'dodge')?.value).toBe(0.05);
    let dodged = 0;
    for (let i = 0; i < 400; i++) { boss.hp = boss.stats.maxHp; if (b.damage(hero, boss, 50, undefined, { noCrit: true }) === 0) dodged++; }
    expect(dodged).toBeGreaterThan(5);
    expect(dodged).toBeLessThan(45);
    // stand next to Nyx and let its turn end
    hero.hp = hero.stats.maxHp = 99999; hero.abilities.push('no_drown');
    let t = 0;
    while (b.currentId !== boss.id && t < 60) { if (b.isPlayerTurn() && b.phase === 'aim') b.skipTurn(); b.update(PHYS.DT); t += PHYS.DT; }
    const x0 = (hero.x = boss.x + 60);
    hero.y = boss.y;
    b.endTurn();
    for (let k = 0; k < 400 && b.currentId === boss.id; k++) b.update(PHYS.DT);
    expect(Math.abs(boss.x - x0)).toBeGreaterThan(200);
  });

  it('Medkit: half the missing health, once per battle, keeps your turn, 2000 coins', () => {
    const it = getItem('medkit')!;
    expect(it.cost.coins).toBe(2000);
    expect(it.weapon!.maxUses).toBe(1);
    const { b, hero } = fight('scientist');
    hero.ammo.medkit = 1; hero.quickBar.push('medkit');
    hero.hp = hero.stats.maxHp - 100;
    expect(b.selectWeapon('medkit')).toBe(true);
    b.fire(1);
    expect(hero.hp).toBe(hero.stats.maxHp - 50);
    expect(b.canAim()).toBe(true);
    expect(b.selectWeapon('bazooka')).toBe(true);
  });

  it('Sniper and Railgun hit harder from far away; Railgun ignores 15% armor; frag, poison and molotov ignore wind', () => {
    expect(getItem('railgun')!.weapon!.armorPierce).toBe(0.15);
    for (const id of ['sniper', 'railgun']) expect(getItem(id)!.weapon!.rangeBonus).toBeGreaterThan(0);
    for (const id of ['grenade', 'poison_grenade', 'molotov']) expect(getItem(id)!.weapon!.windFactor).toBe(0);
    const { b } = fight('scientist');
    const spec = getItem('sniper')!.weapon!;
    const p = { spec, ox: 0, oy: 0 } as Parameters<Battle['rangeMult']>[0];
    expect(b.rangeMult(p, 150, 0)).toBe(1);
    expect(b.rangeMult(p, 1200, 0)).toBeCloseTo(1.6);
    expect(b.rangeMult(p, 700, 0)).toBeCloseTo(1.3);
  });
});

describe('round 13b', () => {
  it('the homing missile hits harder the further it has flown; broken totems leave no grave', () => {
    const { b, hero } = fight('shaman');
    const spec = getItem('homing_missile')!.weapon!;
    expect(spec.rangeBonus).toBeGreaterThan(0);
    // a curving flight: lands 100 px from where it started, but flew 1200 px
    const p = { spec, ox: 0, oy: 0, travelled: 1200 } as Parameters<Battle['rangeMult']>[0];
    expect(b.rangeMult(p, 100, 0)).toBeCloseTo(1.6);
    b.spawnWardTotem();
    const t = b.chars.find((c) => c.totem)!;
    const graves = b.graves.length;
    b.damage(hero, t, 5, undefined, { fixed: true });
    expect(t.alive).toBe(false);
    expect(b.graves.length).toBe(graves);
  });
  it('Skarn wears a samurai kabuto', () => {
    expect(getItem(BOSSES.frost.maskId)!.icon).toBe('mask_samurai');
  });
});
