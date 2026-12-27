import { afterEach, describe, expect, it } from 'vitest';
import { BARREL_TEST, Battle } from '../src/game/battle';
import { addBarrel, barrelSpot, spill, type OilBarrel } from '../src/game/oilBarrels';
import { BARREL, resetBarrel } from '../src/physics/barrelSettings';
import { PHYS } from '../src/physics/constants';
import { getItem, ITEMS } from '../src/data/items';
import { newProfile } from '../src/rpg/profile';
import { buy, equip, unequip } from '../src/rpg/shop';
import { weaponUses } from '../src/rpg/progression';
import { settleBattle } from '../src/rpg/rewards';
import { itemsFor } from '../src/ui/shop';
import { findGroundY } from '../src/terrain/collision';
import { launchVelocity } from '../src/physics/ballistics';

afterEach(resetBarrel);
const run = (b: Battle, secs: number, each?: () => void) => { for (let t = 0; t < secs; t += PHYS.DT) { b.update(PHYS.DT); each?.(); } };
/** The test level with nothing on it but the hero, at the start of their turn. */
function level(keep = false): Battle {
  const b = new Battle(BARREL_TEST, newProfile());
  if (!keep) { b.barrels = []; b.oils = []; }
  for (let i = 0; i < 1000 && !b.canAim(); i++) b.update(PHYS.DT);
  expect(b.canAim()).toBe(true);
  for (const c of b.chars) c.stats = { ...c.stats, critChance: 0, armor: 0, damageMult: 1 };
  return b;
}
const drop = (b: Battle, x: number, y = findGroundY(b.terrain, x, 0)! - BARREL.size): OilBarrel => addBarrel(b, b.nextId(), 'x', x, y);
/** Put one down; `walk`: first go this far to the side. */
const put = (b: Battle, walk = 0) => {
  const c = b.current()!; c.x += walk;
  b.selectWeapon('oil_barrel'); const ok = b.fire(1);
  if (ok) run(b, BARREL.placeTime + 0.05);
  return ok;
};

describe('oil barrel: placing', () => {
  it('goes down right where it is carried, on either side', () => {
    for (const side of [1, -1] as const) {
      const b = level(), c = b.current()!; c.facing = side;
      expect(put(b)).toBe(true);
      const o = b.barrels[0]; expect(o.x).toBeCloseTo(c.x + side * BARREL.carry, 0);
      run(b, 2); expect(o.x).toBeCloseTo(c.x + side * BARREL.carry, 0); expect(o.y + BARREL.size).toBeCloseTo(c.y, -1);
    }
  });
  it('takes a moment: you stand still until it is down, then it clunks', () => {
    const b = level(), c = b.current()!, x = c.x; b.selectWeapon('oil_barrel'); b.sounds.length = 0;
    expect(b.fire(1)).toBe(true);
    run(b, BARREL.placeTime * 0.6);
    b.move(1, 0.1); expect(c.x).toBe(x); expect(b.fire(1)).toBe(false); expect(b.sounds).not.toContain('barrel_place');
    run(b, BARREL.placeTime * 0.6);
    expect(b.sounds).toContain('barrel_place'); expect(b.canAim()).toBe(true);
    b.move(1, 0.1); expect(c.x).toBeGreaterThan(x);
  });
  it('is free: the turn goes on, with the weapon you had before', () => {
    const b = level(), c = b.current()!;
    b.selectWeapon('hunting_rifle');
    expect(put(b)).toBe(true);
    expect(b.barrels).toHaveLength(1);
    expect(b.phase).toBe('aim');
    expect(c.weaponId).toBe('hunting_rifle');
    const x = c.x; b.move(-1, 0.1); expect(c.x).toBeLessThan(x);
    expect(b.fire(1)).toBe(true);
  });
  it('one a turn, and only so many on the map', () => {
    const b = level();
    expect(put(b)).toBe(true); expect(put(b, 40)).toBe(false);
    b.placedThisTurn = 0; expect(put(b)).toBe(true);
    b.placedThisTurn = 0; expect(put(b, 40)).toBe(true);
    b.placedThisTurn = 0; expect(put(b, 40)).toBe(false);
    expect(b.barrels).toHaveLength(BARREL.maxOnMap);
  });
  it('two in a battle', () => {
    const b = level(), c = b.current()!; c.ammo.oil_barrel = 2;
    for (const walk of [0, 40]) { b.placedThisTurn = 0; expect(put(b, walk)).toBe(true); }
    b.placedThisTurn = 0;
    expect(b.selectWeapon('oil_barrel')).toBe(false);
  });
  it('only on the ground, with room for it, and not on top of someone', () => {
    const b = level(), c = b.current()!, why = () => barrelSpot(b, c).why;
    expect(barrelSpot(b, c).ok).toBe(true);
    c.grounded = false; expect(why()).toBe('Stand on the ground first'); c.grounded = true;
    c.y -= 200; expect(why()).toBe('No ground here'); c.y += 200;
    const foe = b.chars[1], home = foe.x; foe.x = c.x + 30; foe.y = c.y; expect(why()).toBe('Someone is standing here'); foe.x = home;
    drop(b, c.x + 30); expect(why()).toBe('Something is in the way');
  });
  it('can be knocked away with the hammer from the same spot', () => {
    const b = level(); expect(put(b)).toBe(true); const o = b.barrels[0], x = o.x;
    b.selectWeapon('hammer'); b.setAim(0.3, 1); expect(b.fire(1)).toBe(true); run(b, 4);
    expect(o.x).toBeGreaterThan(x + 150);
  });
});

describe('oil barrel: what sets it off', () => {
  it('a bullet: a ping, then the bang at once', () => {
    const b = level(), c = b.current()!; b.sounds.length = 0;
    const o = drop(b, c.x + 200); b.selectWeapon('hunting_rifle');
    b.setAim(Math.atan2(c.y - c.look.size - o.y, 200), 1); expect(b.fire(1)).toBe(true);
    run(b, 0.3);
    expect(b.barrels).toHaveLength(0);
    expect(b.sounds.indexOf('barrel_ping')).toBeGreaterThan(-1);
    expect(b.sounds.indexOf('barrel_boom')).toBeGreaterThan(b.sounds.indexOf('barrel_ping'));
  });
  it('fire: it flashes for half a second first', () => {
    const b = level(), o = drop(b, 420);
    b.fires.push({ x: 420, y: 820, r: 20, t: 3, ownerId: '', dps: 8, secs: 3 });
    run(b, 0.4); expect(o.burning).toBe(true); expect(b.barrels).toHaveLength(1);
    run(b, 0.2); expect(b.barrels).toHaveLength(0);
  });
  it('a burning character touching it', () => {
    const b = level(), c = b.current()!, o = drop(b, c.x + 31);
    run(b, 0.3); expect(o.fuse).toBe(0);
    b.addStatus(c, { id: 'burning', turns: 2, value: 5 });
    b.update(PHYS.DT); expect(o.burning).toBe(true);
  });
  it('a Molotov lights it, a rocket blast blows it up', () => {
    for (const [id, burning] of [['molotov', true], ['bazooka', false]] as const) {
      const b = level(), o = drop(b, 600), spec = getItem(id)!.weapon!;
      b.explode(undefined, 600 - 30, o.y, { damage: 1, radius: spec.radius, spec, isSub: true });
      expect(o.burning, id).toBe(burning); expect(o.fuse, id).toBeGreaterThan(0);
    }
  });
  it('barrels close together go off one after the other', () => {
    const b = level(), all = [560, 640, 720, 800].map((x) => drop(b, x));
    for (const o of all) { o.rest = true; }
    all[0].fuse = 0.01; const left: number[] = [];
    run(b, 1.5, () => { if (left.at(-1) !== b.barrels.length) left.push(b.barrels.length); });
    expect(left).toEqual([4, 3, 2, 1, 0]);
  });
});

describe('oil barrel: the explosion', () => {
  it('does its damage to everyone, the owner too, and makes a small crater', () => {
    const b = level(), c = b.current()!, foe = b.chars[1];
    foe.x = c.x + 100; foe.y = c.y; foe.grounded = true;
    const o = addBarrel(b, b.nextId(), c.id, c.x + 50, c.y - 15), hp = [c.hp, foe.hp];
    o.fuse = 0.001; b.update(PHYS.DT);
    expect(hp[0] - c.hp).toBeGreaterThan(15); expect(hp[0] - c.hp).toBeLessThanOrEqual(35);
    expect(hp[1] - foe.hp).toBeGreaterThan(15);
    expect(c.vx).toBeLessThan(0); expect(foe.vx).toBeGreaterThan(0);
    expect(b.isSolid(c.x + 50, c.y + 5)).toBe(false); expect(b.isSolid(c.x + 50, c.y + 35)).toBe(true);
  });
  it('leaves oil that burns 10 a turn for 2 turns, Oiled and Burning', () => {
    const b = level(), c = b.current()!;
    spill(b, c.x, c.y - 5, BARREL.puddle, true, true);
    b.update(PHYS.DT);
    expect(c.statuses.map((s) => s.id).sort()).toEqual(['burning', 'oiled']);
    const start = c.hp, losses: number[] = [];
    for (let turn = 0; turn < 4; turn++) { const n = b.turnNo; b.skipTurn(); while (b.turnNo === n) b.update(PHYS.DT); losses.push(start - c.hp); run(b, 0.1); }
    expect(losses).toEqual([10, 20, 20, 20]);
    expect(b.oils).toHaveLength(0);
  });
  it('burns an enemy twice as well', () => {
    const b = level(); b.sparring = true;
    const foe = b.chars[1]; b.chars.splice(2);
    b.chars[0].ammo = {}; foe.ammo = {}; foe.quickBar = []; b.ai.update = () => {};
    spill(b, foe.x, foe.y - 5, BARREL.puddle, true, true); b.update(PHYS.DT);
    const start = foe.hp; for (let i = 0; i < 8; i++) { const n = b.turnNo; b.skipTurn(); while (b.turnNo === n) b.update(PHYS.DT); }
    expect(start - foe.hp).toBe(20);
  });
  it('counts knock-outs for the achievement, by the blast, the oil or the water', () => {
    const b = new Battle({ mode: 'arena', seed: 5, difficulty: 'easy', bots: 2 }, newProfile());
    run(b, 3); const [hero, a, z] = b.chars;
    a.hp = 1; addBarrel(b, b.nextId(), hero.id, a.x + 30, a.y - 16).fuse = 0.001; b.update(PHYS.DT);
    expect(a.alive).toBe(false); expect(b.stats.barrelKills).toBe(1);
    z.barrelBlown = true; z.grounded = false; z.y = b.waterLevel + 60; b.update(PHYS.DT);
    expect(b.stats.barrelKills).toBe(z.alive ? 1 : 2); expect(z.alive).toBe(false);
    const p = newProfile(); settleBattle(p, b); expect(p.stats.barrelKills).toBe(2);
  });
});

describe('oil barrel: rolling', () => {
  it('stays put on flat ground and rolls down a hill', () => {
    const b = level(), still = drop(b, 200), roll = drop(b, 640);
    run(b, 6);
    expect(Math.abs(still.x - 200)).toBeLessThan(2); expect(still.rest).toBe(true);
    expect(roll.x).toBeGreaterThan(880); expect(roll.rest).toBe(true);
  });
  it('falls when its ground is gone', () => {
    const b = level(), o = drop(b, 200); run(b, 1); const y = o.y;
    b.explode(undefined, 200, 835, { damage: 0, radius: 36, spec: { ...getItem('dynamite')!.weapon!, knockback: 0 }, isSub: true });
    o.fuse = 0; run(b, 2);
    expect(o.y).toBeGreaterThan(y + 15);
  });
  it('an explosion that does not reach it pushes it away', () => {
    const b = level(), o = drop(b, 300 + 90); run(b, 1); const x = o.x;
    b.explode(undefined, x - 75, 810, { damage: 0, radius: 40, spec: getItem('dynamite')!.weapon!, isSub: true });
    expect(o.fuse).toBe(0); run(b, 2); expect(o.x).toBeGreaterThan(x + 5);
  });
  it('wrench and hammer send it flying, without blowing it up', () => {
    for (const id of ['wrench', 'hammer']) {
      const b = level(), c = b.current()!, o = drop(b, c.x + 34); run(b, 0.6);
      b.selectWeapon(id); b.setAim(0.3, 1); expect(b.fire(1)).toBe(true);
      const x = o.x; run(b, 5);
      expect(o.dented).toBe(true); expect(o.x, id).toBeGreaterThan(x + 150);
    }
  });
  it('sinks in water: the oil floats, and fire lights it', () => {
    const b = level(); drop(b, 1975, 1150); run(b, 1.5);
    expect(b.barrels).toHaveLength(0); expect(b.oils).toHaveLength(1);
    const oil = b.oils[0]; expect(oil.lit).toBe(false); expect(oil.pts.every((p) => p.f)).toBe(true);
    const spec = getItem('molotov')!.weapon!, v = launchVelocity(-1.5, 0.3, spec.speed), c = b.current()!;
    b.projectiles.push({ id: b.nextId(), weaponId: 'molotov', spec, ownerId: c.id, x: 1960, y: 1150, vx: v.vx, vy: v.vy, age: 1, fuse: 0, env: { wind: 0, windFactor: 0, gravityFactor: 1 }, damage: 1, radius: 20, isSub: false, resting: false, trail: [], dead: false, maxAge: 9 });
    run(b, 1); expect(oil.lit).toBe(true);
  });
});

describe('oil barrel: everywhere else', () => {
  it('is in the shop under Special, and comes with two uses', () => {
    expect(itemsFor('special').some((i) => i.id === 'oil_barrel')).toBe(true);
    const p = newProfile(); p.coins = 5000; p.level = 5;
    expect(buy(p, 'oil_barrel').ok).toBe(true); expect(weaponUses(p, 'oil_barrel')).toBe(2);
    expect(buy(p, 'oil_barrel').ok).toBe(false);
    expect(unequip(p, 'oil_barrel').ok).toBe(true); expect(equip(p, 'oil_barrel').ok).toBe(true);
    expect(ITEMS.filter((i) => i.category === 'weapon').length).toBeLessThanOrEqual(36); // the inventory cabinet has room for 9 x 4
  });
  it('is saved and compared in co-op', () => {
    const make = () => new Battle({ mode: 'boss', seed: 5, difficulty: 'medium', bossId: 'scientist', coop: { guest: newProfile() } }, newProfile());
    const a = make(), z = make(); run(a, 3);
    const h = a.chars[0]; addBarrel(a, a.nextId(), h.id, h.x + 40, h.y - 60); spill(a, h.x, h.y - 5, 40, true, true); run(a, 0.2);
    z.loadState(a.saveState()); expect(z.stateHash()).toBe(a.stateHash());
    run(a, 2); run(z, 2); expect(z.barrels).toEqual(a.barrels); expect(z.stateHash()).toBe(a.stateHash());
  });
});

describe('oil barrel: bots', () => {
  const duel = () => {
    const b = level(); b.sparring = true; b.chars.splice(2);
    const [hero, bot] = b.chars; hero.x = 420; hero.y = 820; bot.x = 120; bot.y = 820; bot.facing = 1;
    return { b, hero, bot };
  };
  it('shoot a barrel that stands next to an enemy', () => {
    const { b, bot } = duel(); const shots = () => b.ai.scoreOptions(bot).filter((o) => o.kind === 'attack' && o.note.includes('barrel'));
    expect(shots()).toHaveLength(0);
    drop(b, 375); expect(Math.max(...shots().map((o) => o.score))).toBeGreaterThan(15);
  });
  it('but not when it would blow themselves up', () => {
    const { b, bot, hero } = duel(); hero.x = 230; drop(b, 175);
    expect(b.ai.scoreOptions(bot).filter((o) => o.note.includes('barrel') && o.kind === 'attack')).toHaveLength(0);
  });
  it('walk away from a barrel beside them before they attack', () => {
    const { b, bot } = duel(); bot.x = 250; const o = drop(b, 290);
    b.skipTurn(); let far = 0;
    run(b, 12, () => { if (b.currentId === bot.id && b.phase === 'aim') far = Math.max(far, Math.abs(bot.x - o.x)); });
    expect(far).toBeGreaterThan(BARREL.radius + bot.look.size);
  });
});
